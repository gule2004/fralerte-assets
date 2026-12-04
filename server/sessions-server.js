// =========================================================================
// First Responder 112 France — registre partagé des sessions (bêta)
// Mini-serveur Node.js sans dépendance. Il tient la liste des sessions
// ouvertes pour tous les joueurs, limite leur nombre (10 par défaut) et
// gère l'occupation des 6 postes de chaque session.
//
//   PORT=3112 MAX_SESSIONS=10 node sessions-server.js
//
// Il relaie aussi l'état de jeu partagé (l'hôte simule, les invités envoient
// leurs actions) et stocke les signalements de bugs.
// nginx relaie /api/ vers ce serveur (voir install.sh).
// =========================================================================
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const net = require("net");
const tls = require("tls");
const dns = require("dns");
const { execFile } = require("child_process");

const PORT = +process.env.PORT || 3112;
const HOST = process.env.HOST || "127.0.0.1";
const MAX_SESSIONS = +process.env.MAX_SESSIONS || 10;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "sessions.json");
const SEAT_TIMEOUT_MS = 2 * 60 * 1000;        // poste libéré après 2 min sans signe de vie
// Les sessions restent ouvertes indéfiniment jusqu'à suppression explicite par le créateur ou un administrateur.
const BUGS_FILE = process.env.BUGS_FILE || path.join(path.dirname(DATA_FILE), "bugs.json");
const TOKEN_FILE = process.env.TOKEN_FILE || path.join(path.dirname(DATA_FILE), "admin.token");
const MAX_BODY = 4 * 1024 * 1024;

// Durées de soins Mod-RMED par service (alignées avec alertes-speciales.js : 1 j DMS = 1 h jeu à x5)
const RMED_RECOVERY_SEC_SRV = {
  SU: 480, BLOC: 600, SAUV: 720, TECH: 1800, UHCD: 2880,
  PED: 10800, USC: 12600, USIC: 13680, MAT: 15840, CHIR: 17280,
  MED: 24480, REA: 27000, CSG: 37800, USP: 50400, PSY: 106200,
  SMR: 118800, BRULES: 151200
};

function evaluateDischargeAutonomySrv(p) {
  if (!p || typeof p !== "object") return;
  const ageNum = parseInt(p.age, 10);
  const svc = String(p.service || "SU").toUpperCase();
  const triage = String(p.triage || "EU").toUpperCase();
  const patho = String(p.pathology || "");
  const reasons = [];
  if (!isNaN(ageNum) && ageNum >= 70) reasons.push(`âge élevé (${ageNum} ans)`);
  else if (!isNaN(ageNum) && ageNum > 0 && ageNum < 18) reasons.push(`patient mineur (${ageNum} ans)`);
  if (["REA", "USIC", "SAUV", "BLOC", "CHIR", "BRULES", "MAT", "PED", "PSY", "CSG", "SMR", "USP"].includes(svc)) {
    reasons.push(`sortie post-${svc}`);
  }
  if (triage === "UA") reasons.push("urgence absolue (UA) nécessitant accompagnement");
  if (/fracture|bassin|f[ée]mur|chir|op[ée]r|avc|infarct|cardio|coron|choc|h[ée]morrag|br[ûu]l|acr|arr[êe]t|coma|polytraum|intox|neuro|obst|accouch|psych/i.test(patho)) {
    if (!reasons.length) reasons.push("perte d'autonomie temporaire liée à la pathologie");
  }
  p.canLeaveAlone = reasons.length === 0;
  p.cannotLeaveAloneReason = reasons.join(" · ");
}

function isWeekendClosedFalaiseChirSrv(p, nowTs) {
  if (!p || p.service !== "CHIR") return false;
  const isFal = p.hospId === "h_2232582" || p.hospId === "fal" || /falaise/i.test(String(p.hospName || ""));
  if (!isFal) return false;
  const d = new Date(nowTs || Date.now());
  const day = d.getDay();
  const hm = d.getHours() + d.getMinutes() / 60;
  return (day === 5 && hm >= 18) || day === 6 || day === 0 || (day === 1 && hm < 8);
}

function advanceHospitalPatientsOfflineSrv(state, elapsedSec, nowTs) {
  if (!state || !Array.isArray(state.hospPatients) || !state.hospPatients.length || !elapsedSec || elapsedSec < 1) {
    return { changed: false, progressed: 0, examsDone: 0, postOpReady: 0, readyDischarge: 0 };
  }
  const cappedSec = Math.min(86400 * 7, Math.max(0, Number(elapsedSec) || 0));
  const spdRaw = Number(state.speed) || 5;
  const spd = Math.min(10, Math.max(1, spdRaw));
  const spdScale = Math.max(0.5, Math.min(1.5, 0.5 + 0.5 * (spd / 5)));
  const now = nowTs || Date.now();
  let progressed = 0, examsDone = 0, postOpReady = 0, readyDischarge = 0;

  state.hospPatients.forEach(p => {
    if (!p || p.status === "discharged") return;
    let remSec = cappedSec;
    let touched = false;

    if (p.status === "exam_su") {
      const dur = Math.max(12, Number(p.suExamDurationSec) || 75);
      const curEl = Math.max(0, Number(p.suExamElapsedSec) || 0);
      const remExamWallSec = Math.max(0, dur - curEl) / spdScale;
      if (remSec >= remExamWallSec) {
        remSec = Math.max(0, remSec - remExamWallSec);
        p.suExamElapsedSec = dur;
        p.suExamDone = true;
        p.suExamProgress = 100;
        p.suExamStageLabel = "Bilan & résultats terminés";
        if ((p.hp || 0) < 38) p.hp = 38;
        examsDone++;
        touched = true;
        if (!p.recommendedService || p.recommendedService === "SU") {
          p.status = "in_service";
          p.adapted = true;
          p.bonusAwarded = true;
          p.serviceStartHp = Math.max(10, Math.min(98, Number(p.hp) || p.admitHp || 68));
          p.careProgress = Math.max(p.careProgress || 0, 10);
        } else {
          p.status = "triage_su";
          remSec = 0;
        }
      } else {
        p.suExamElapsedSec = Math.min(dur, +(curEl + remSec * spdScale).toFixed(2));
        const pct = Math.min(99, Math.round((p.suExamElapsedSec / dur) * 100));
        p.suExamProgress = pct;
        if (pct < 45) p.suExamStageLabel = p.bilanLabel || "Bilan clinique & biologie aux Urgences (SU)";
        else if (pct < 90 && p.needsImaging && p.imagingLabel) p.suExamStageLabel = "Imagerie médicale en cours : " + p.imagingLabel;
        else p.suExamStageLabel = "Synthèse médecin urgentiste & préparation des résultats…";
        if ((p.hp || 0) < 38) p.hp = Math.min(38, +((p.hp || 30) + 0.12 * remSec * spdScale).toFixed(1));
        remSec = 0;
        touched = true;
      }
    }

    if (p.status === "in_service" && isWeekendClosedFalaiseChirSrv(p, now)) {
      const hObj = Array.isArray(state.hosp) ? state.hosp.find(h => h && String(h.id) === String(p.hospId)) : null;
      const svcs = hObj && hObj.services && typeof hObj.services === "object" ? hObj.services : null;
      const medSvc = svcs && svcs.MED ? svcs.MED : null;
      const canMed = !medSvc || ((Number(medSvc.load) || 0) < (Number(medSvc.cap) || 12));
      p.movedFromClosedService = p.service;
      if (canMed) {
        if (svcs && svcs.CHIR) svcs.CHIR.load = Math.max(0, (Number(svcs.CHIR.load) || 0) - 1);
        if (svcs && svcs.MED) svcs.MED.load = (Number(svcs.MED.load) || 0) + 1;
        p.service = "MED";
        p.adapted = true;
        p.closedTransferNote = "Transféré(e) en MED (fermeture CHIR ven. 18h / week-end)";
      } else {
        if (svcs && svcs.CHIR) svcs.CHIR.load = Math.max(0, (Number(svcs.CHIR.load) || 0) - 1);
        if (svcs && svcs.SU) svcs.SU.load = (Number(svcs.SU.load) || 0) + 1;
        p.service = "SU";
        p.status = "triage_su";
        p.recommendedService = "CHIR";
        p.closedTransferNote = "Replacé(e) en SU (fermeture CHIR ven. 18h / week-end, MED saturé)";
      }
      touched = true;
    }

    if (p.status === "in_service" && remSec > 0) {
      const baseSec = RMED_RECOVERY_SEC_SRV[p.service] || 210;
      const effSec = p.adapted ? baseSec : baseSec * 3.0;
      const progStep = (100 / effSec) * remSec * spdScale;
      p.careProgress = Math.min(100, +((Number(p.careProgress) || 0) + progStep).toFixed(3));
      const startHp = (typeof p.serviceStartHp === "number" && Number.isFinite(p.serviceStartHp))
        ? p.serviceStartHp
        : (typeof p.admitHp === "number" ? p.admitHp : 45);
      const targetHp = startHp + (100 - startHp) * (p.careProgress / 100);
      p.hp = Math.min(100, Math.max(Number(p.hp) || 10, +targetHp.toFixed(1)));
      touched = true;
      if (p.careProgress >= 100) {
        if (p.service === "BLOC") {
          p.surgeryDone = true;
          p.status = "postop_wait";
          p.hp = Math.min(82, Math.max(Number(p.hp) || 68, 74));
          p.serviceStartHp = p.hp;
          p.careProgress = 0;
          p.recommendedService = "CHIR";
          p.recommendedReason = "Suivi post-opératoire obligatoire en Chirurgie (CHIR) après opération au Bloc";
          p.postOpReadyAt = p.postOpReadyAt || now;
          postOpReady++;
        } else {
          p.hp = 100;
          p.careProgress = 100;
          p.status = "ready_discharge";
          p.readyDischargeAt = p.readyDischargeAt || now;
          evaluateDischargeAutonomySrv(p);
          readyDischarge++;
        }
      }
    }
    if (touched) progressed++;
  });

  return { changed: progressed > 0 || examsDone > 0 || postOpReady > 0 || readyDischarge > 0, progressed, examsDone, postOpReady, readyDischarge };
}

// Clé d'administration du suivi des bugs (créée au premier démarrage — 192 bits)
let ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
if (!ADMIN_TOKEN) {
  try { ADMIN_TOKEN = fs.readFileSync(TOKEN_FILE, "utf8").trim(); } catch (e) {}
  if (!ADMIN_TOKEN) {
    ADMIN_TOKEN = crypto.randomBytes(24).toString("hex");
    try { fs.writeFileSync(TOKEN_FILE, ADMIN_TOKEN + "\n", { mode: 0o600 }); } catch (e) { console.error("token", e.message); }
  }
}

const escHtmlSrv = s => String(s || "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[ch]));

function safeEq(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function clientIp(req) {
  const remote = String((req && req.socket && req.socket.remoteAddress) || "").trim();
  const isLoopRemote = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
  const realIp = isLoopRemote ? String((req && req.headers && req.headers["x-real-ip"]) || "").trim() : "";
  if (realIp) return realIp;
  return remote || "unknown";
}

function loadJsonFileSafe(filePath, fallback, opts) {
  const critical = !!(opts && opts.critical);
  const label = (opts && opts.label) || path.basename(filePath);
  const bakPath = filePath + ".bak";
  let primaryErr = null;
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw);
  } catch (e) {
    if (e && e.code === "ENOENT") {
      if (!fs.existsSync(bakPath)) return fallback;
      primaryErr = e;
    } else {
      primaryErr = e;
    }
  }
  try {
    const rawBak = fs.readFileSync(bakPath, "utf8");
    const parsedBak = JSON.parse(rawBak);
    console.warn(`[recover] ${label} restauré depuis ${path.basename(bakPath)} (${primaryErr && primaryErr.message})`);
    return parsedBak;
  } catch (bakErr) {
    if (critical && fs.existsSync(filePath)) {
      throw new Error(`Fichier critique ${label} corrompu et sauvegarde .bak inutilisable: ${primaryErr && primaryErr.message}`);
    }
    if (primaryErr && primaryErr.code !== "ENOENT") {
      console.error(`[loadJsonFileSafe] Erreur lecture ${label}:`, primaryErr.message);
    }
    return fallback;
  }
}

function writeJsonAtomicWithBak(filePath, dataStr) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = filePath + ".tmp";
  const bakPath = filePath + ".bak";
  fs.writeFileSync(tmpPath, dataStr, { mode: 0o600 });
  if (fs.existsSync(filePath)) {
    try { fs.copyFileSync(filePath, bakPath); fs.chmodSync(bakPath, 0o600); } catch (e) {}
  }
  fs.renameSync(tmpPath, filePath);
}

function pruneRateMap(map, windowMs, maxEntries) {
  const now = Date.now();
  if (map.size > (maxEntries || 4000)) {
    for (const [k, arr] of map) {
      const fresh = Array.isArray(arr) ? arr.filter(t => now - t < windowMs) : [];
      if (!fresh.length) map.delete(k);
      else map.set(k, fresh);
      if (map.size <= (maxEntries || 4000) * 0.75) break;
    }
    while (map.size > (maxEntries || 4000)) {
      const first = map.keys().next().value;
      if (first === undefined) break;
      map.delete(first);
    }
  }
}

function isValidEmailSrv(email) {
  const s = String(email || "").trim();
  if (!s || s.length > 120 || s.includes("..")) return false;
  return /^[^\s,;<>@()\[\]\\"'`]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(s);
}

function parseCoord(val) {
  if (val === null || val === undefined) return NaN;
  const s = String(val).trim();
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

// Sessions fermées récemment (pour prévenir les opérateurs encore connectés)
const closed = new Map(); // id -> { by, reason, at }
function markClosed(id, by, reason){
  closed.set(id, { by: by || null, reason, at: Date.now() });
  for (const [k, v] of closed) if (Date.now() - v.at > 3 * 3600000) closed.delete(k);
}

// Présence globale des joueurs connectés (accueil, choix de poste, solo, multijoueur)
const PRESENCE_TTL_MS = 50 * 1000;
const presenceMap = new Map();
function getOnlineSnapshot(){
  const now = Date.now();
  for (const [k, v] of presenceMap) {
    if (!v || now - (v.lastSeen || 0) > PRESENCE_TTL_MS) presenceMap.delete(k);
  }
  const merged = new Map();
  for (const [k, v] of presenceMap) merged.set(k, Object.assign({}, v));
  for (const s of sessions) {
    for (const pStr of Object.keys(s.seats || {})) {
      const seat = s.seats[pStr];
      if (!seat || !seat.user || now - (seat.lastSeen || 0) > SEAT_TIMEOUT_MS) continue;
      const k = seat.user.toLowerCase();
      const prev = merged.get(k);
      if (!prev || (seat.lastSeen || 0) >= (prev.lastSeen || 0) || prev.status !== "multi") {
        merged.set(k, {
          username: seat.user,
          status: "multi",
          sessionId: s.id,
          sessionName: s.name,
          openedBy: s.openedBy || s.host,
          dept: s.dept || "14",
          poste: +pStr,
          lastSeen: Math.max(seat.lastSeen || 0, prev ? (prev.lastSeen || 0) : 0)
        });
      }
    }
  }
  const players = [];
  for (const entry of merged.values()) {
    const acc = accFind(entry.username);
    const pr = acc ? prestigeOf(acc) : null;
    players.push({
      username: acc ? acc.username : entry.username,
      isAdmin: !!(acc && acc.isAdmin),
      role: acc ? acc.role : "Opérateur",
      rank: pr ? pr.rank : null,
      badgeIcon: pr ? pr.badgeIcon : "",
      titleLabel: pr ? pr.titleLabel : "",
      status: entry.status || "portal",
      sessionId: entry.sessionId || null,
      sessionName: entry.sessionName || null,
      openedBy: entry.openedBy || null,
      dept: entry.dept || null,
      poste: entry.poste || null,
      lastSeen: entry.lastSeen || now
    });
  }
  players.sort((a, b) => {
    const sc = p => p.status === "multi" ? 3 : (p.status === "solo" ? 2 : 1);
    const diff = sc(b) - sc(a);
    if (diff !== 0) return diff;
    return a.username.localeCompare(b.username, "fr");
  });
  return { ok: true, count: players.length, players, sessions: sessions.map(view), maxSessions: MAX_SESSIONS };
}

// État de jeu partagé (en mémoire) : id session -> { rev, state, ops[], opSeq }
const live = new Map();
function liveOf(id){
  if (!live.has(id)) live.set(id, { rev: 0, state: null, ops: [], opSeq: 0, stateAt: 0 });
  return live.get(id);
}

// ---- Sauvegarde sur disque de l'état partagé (v0.77) ----
// Chaque session écrit son état (appels, dossiers, engins…) dans live/<id>.json,
// au plus toutes les 5 s et à l'arrêt du service : une mise à jour ou un
// redémarrage du serveur ne fait plus perdre les interventions en cours.
const LIVE_DIR = process.env.LIVE_DIR || path.join(path.dirname(DATA_FILE), "live");
try { fs.mkdirSync(LIVE_DIR, { recursive: true }); } catch (e) {}
const liveFile = id => path.join(LIVE_DIR, String(id).replace(/[^a-z0-9]/gi, "") + ".json");
const dirtyLive = new Set();
function writeLive(id){
  const L = live.get(id); if (!L || !L.state) return;
  const data = JSON.stringify({ rev: L.rev, opSeq: L.opSeq, chatSeq: L.chatSeq || 0, chat: L.chat || [], stateAt: L.stateAt, state: L.state });
  try { fs.mkdirSync(LIVE_DIR, { recursive: true }); fs.writeFileSync(liveFile(id) + ".tmp", data, { mode: 0o600 }); fs.renameSync(liveFile(id) + ".tmp", liveFile(id)); }
  catch (e) { console.error("live save error", id, e.message); }
}
function flushLive(){ dirtyLive.forEach(id => writeLive(id)); dirtyLive.clear(); }
setInterval(flushLive, 5000);
function dropLive(id){ live.delete(id); dirtyLive.delete(id); try { fs.unlinkSync(liveFile(id)); } catch (e) {} }
function loadLive(){
  let migrated = false;
  sessions.forEach(s => {
    if (!s.createdBy) { s.createdBy = s.openedBy || s.host; migrated = true; }
    if (!s.openedBy) { s.openedBy = s.createdBy; migrated = true; }
    if (s.createdByTokenUid === undefined) {
      s.createdByTokenUid = (sameUser(s.createdBy, s.host) && s.hostTokenUid) ? s.hostTokenUid : null;
      migrated = true;
    }
    try {
      const j = JSON.parse(fs.readFileSync(liveFile(s.id), "utf8"));
      // les compteurs repartent au-dessus des anciens : les postes déjà connectés reçoivent bien la suite
      live.set(s.id, { rev: (j.rev || 0) + 1000, state: j.state || null, ops: [], opSeq: (j.opSeq || 0) + 1000, stateAt: j.stateAt || 0, chat: j.chat || [], chatSeq: (j.chatSeq || 0) + 100 });
    } catch (e) {}
    if (!s.seats || Object.keys(s.seats).length === 0) {
      if (!s.pausedAt && live.has(s.id) && live.get(s.id).state) {
        markSessionAutoPaused(s, s.lastActive || Date.now());
        migrated = true;
      }
      tickEmptySessionHospitals(s, Date.now());
    }
  });
  if (migrated) save();
  // fichiers orphelins
  try { fs.readdirSync(LIVE_DIR).forEach(f => { if (f.endsWith(".json") && !sessions.some(s => liveFile(s.id).endsWith(f))) fs.unlinkSync(path.join(LIVE_DIR, f)); }); } catch (e) {}
}
["SIGTERM", "SIGINT"].forEach(sig => process.on(sig, () => {
  try { save(true); } catch (e) {}
  try { saveAcc(true); } catch (e) {}
  try { saveBugs(true); } catch (e) {}
  try { saveGroupements(true); } catch (e) {}
  try { writeNewsletterCfg(); } catch (e) {}
  try { live.forEach((L, id) => writeLive(id)); } catch (e) {}
  process.exit(0);
}));

function tickEmptySessionHospitals(s, nowTs) {
  if (!s || (s.seats && Object.keys(s.seats).length > 0)) return false;
  const L = live.has(s.id) ? live.get(s.id) : null;
  if (!L || !L.state || !Array.isArray(L.state.hospPatients) || !L.state.hospPatients.length) return false;
  const now = nowTs || Date.now();
  const ref = Number(L.state.hospOfflineTickAt || L.state.pausedAt || s.pausedAt || L.state.savedAt || L.stateAt || 0);
  if (!ref || now - ref < 1000) return false;
  const res = advanceHospitalPatientsOfflineSrv(L.state, (now - ref) / 1000, now);
  L.state.hospOfflineTickAt = now;
  if (res.changed) {
    L.rev = (L.rev || 0) + 1;
    L.stateAt = now;
  }
  dirtyLive.add(s.id);
  return res.changed;
}

setInterval(() => {
  const now = Date.now();
  sessions.forEach(s => tickEmptySessionHospitals(s, now));
}, 30000);

const POSTES = {
  1: "Poste 1 (CTA · Prise d'appels 1)",
  2: "Poste 2 (CTA · Prise d'appels 2)",
  3: "Poste 3 (SAMU · Régulation)",
  4: "Poste 4 (CODIS · Moyens)",
  5: "Poste 5 (Radio · Transmissions)",
  6: "Poste 6 (Superviseur)"
};

const loadedSessionsRaw = loadJsonFileSafe(DATA_FILE, [], { label: "sessions.json" });
let sessions = Array.isArray(loadedSessionsRaw) ? loadedSessionsRaw : [];

let saveTimer = null;
function writeSessionsSync() {
  try { writeJsonAtomicWithBak(DATA_FILE, JSON.stringify(sessions, null, 1)); }
  catch (e) { console.error("save error", e.message); }
}
function save(sync) {
  clearTimeout(saveTimer);
  if (sync) { writeSessionsSync(); return; }
  saveTimer = setTimeout(writeSessionsSync, 200);
}

const sameUser = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const cleanName = (s, max) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);

function markSessionAutoPaused(s, now) {
  if (!s) return;
  const ts = now || Date.now();
  if (!s.pausedAt) s.pausedAt = ts;
  if (live.has(s.id)) {
    const L = live.get(s.id);
    if (L && L.state && typeof L.state === "object") {
      L.state.paused = true;
      L.state.pausedByEmpty = true;
      if (!L.state.pausedAt) L.state.pausedAt = s.pausedAt;
      L.state.savedAt = s.pausedAt;
      if (!L.state.hospOfflineTickAt) L.state.hospOfflineTickAt = ts;
      dirtyLive.add(s.id);
    }
  }
}

function purge() {
  const now = Date.now();
  let changed = false;
  sessions.forEach(s => {
    const hadSeats = Object.keys(s.seats).length > 0;
    Object.keys(s.seats).forEach(p => {
      if (now - s.seats[p].lastSeen > SEAT_TIMEOUT_MS) { delete s.seats[p]; changed = true; }
    });
    if (Object.keys(s.seats).length) {
      s.lastActive = now;
      if (s.pausedAt) { s.pausedAt = 0; changed = true; }
    } else {
      if (hadSeats || (live.has(s.id) && live.get(s.id).state && !s.pausedAt)) {
        markSessionAutoPaused(s, now);
        changed = true;
      }
      tickEmptySessionHospitals(s, now);
    }
  });
  // Les sessions restent ouvertes indéfiniment (aucune suppression automatique par TTL)
  [...live.keys()].forEach(id => { if (!sessions.some(s => s.id === id)) dropLive(id); });
  if (changed) save();
}

function view(s) {
  tickEmptySessionHospitals(s, Date.now());
  const postes = Object.keys(POSTES).map(n => {
    const user = s.seats[n] ? s.seats[n].user : null;
    const acc = (user && typeof accFind === "function") ? accFind(user) : null;
    const pr = acc && typeof prestigeOf === "function" ? prestigeOf(acc) : null;
    const o = { poste: +n, role: POSTES[n], user };
    if (pr) {
      o.rank = pr.rank;
      o.badgeIcon = pr.badgeIcon;
      o.titleLabel = pr.titleLabel;
    }
    return o;
  });
  const connectedUsers = postes.filter(p => p.user).map(p => ({
    user: p.user,
    poste: p.poste,
    role: p.role,
    rank: p.rank || null,
    badgeIcon: p.badgeIcon || ""
  }));
  const L = live.has(s.id) ? live.get(s.id) : null;
  const openIntsCount = (L && L.state && Array.isArray(L.state.ints))
    ? L.state.ints.filter(i => i && !i.closed && i.state !== "closed").length
    : 0;
  const activeCrisesCount = (L && L.state && Array.isArray(L.state.crises))
    ? L.state.crises.filter(c => c && c.stage === "active").length
    : 0;
  const activeHosps = (L && L.state && Array.isArray(L.state.hospPatients))
    ? L.state.hospPatients.filter(p => p && p.status !== "discharged")
    : [];
  const hospTotalCount = activeHosps.length;
  const hospReadyCount = activeHosps.filter(p => p.status === "ready_discharge").length;
  const hospActionCount = activeHosps.filter(p => p.status === "triage_su" || p.status === "postop_wait" || p.status === "ready_discharge").length;
  const hospInCareCount = activeHosps.filter(p => p.status === "exam_su" || p.status === "in_service").length;
  const paused = connectedUsers.length === 0 && !!(s.pausedAt || (L && L.state));
  const creator = s.createdBy || s.openedBy || s.host;
  return {
    id: s.id, name: s.name, host: s.host, createdBy: creator, openedBy: s.openedBy || creator,
    indefinite: true,
    dept: s.dept || "14", createdAt: s.createdAt, lastActive: s.lastActive,
    hostOnline: Object.values(s.seats).some(x => sameUser(x.user, s.host)),
    playersOnline: connectedUsers.length,
    paused,
    pausedAt: paused ? (s.pausedAt || (L && L.state && L.state.pausedAt) || s.lastActive || 0) : 0,
    openIntsCount,
    activeCrisesCount,
    hospTotalCount,
    hospInCareCount,
    hospReadyCount,
    hospActionCount,
    connectedUsers,
    postes, free: postes.filter(p => !p.user).length
  };
}
const listView = () => ({ max: MAX_SESSIONS, count: sessions.length, sessions: sessions.map(view) });

function seatUser(s, user, poste, reqAcc, req) {
  poste = +poste;
  if (!POSTES[poste]) return { status: 400, body: { error: "poste_invalide" } };
  const cur = s.seats[poste];
  if (cur && !sameUser(cur.user, user)) return { status: 409, body: { error: "poste_occupe", session: view(s) } };
  const wasEmpty = Object.keys(s.seats).length === 0;
  const admin = req ? isAdmin(req) : false;
  if (wasEmpty && (s.createdByTokenUid || s.hostTokenUid) && !(reqAcc && sameUser(reqAcc.username, user)) && !admin) {
    return { status: 401, body: { error: "authentification_requise" } };
  }
  const prevPausedAt = s.pausedAt || 0;
  if (wasEmpty) tickEmptySessionHospitals(s, Date.now());
  // un opérateur n'occupe qu'un poste à la fois dans une session
  Object.keys(s.seats).forEach(p => { if (sameUser(s.seats[p].user, user)) delete s.seats[p]; });
  s.seats[poste] = { user, lastSeen: Date.now() };
  s.lastActive = Date.now();
  if (wasEmpty) {
    s.pausedAt = 0;
    // Le premier opérateur qui rouvre une session mise en pause reprend le rôle technique d'hôte de simulation,
    // sans jamais modifier s.createdBy / s.createdByTokenUid (seul le créateur ou l'admin peut supprimer la session).
    if (!sameUser(s.host, user)) {
      s.host = user;
      if (reqAcc && sameUser(reqAcc.username, user)) s.hostTokenUid = reqAcc.username.toLowerCase();
      else s.hostTokenUid = null;
    }
  }
  save();
  const pauseDurationMs = (wasEmpty && prevPausedAt) ? Math.max(0, Date.now() - prevPausedAt) : 0;
  return { status: 200, body: { ok: true, session: view(s), wasEmpty, pausedAt: prevPausedAt, pauseDurationMs } };
}

function allowCorsOrigin(origin) {
  if (!origin) return false;
  if (origin === "https://frresponder112.gulehome.fr") return true;
  if (/^(capacitor|ionic|app|tauri):\/\/localhost(?::\d+)?$/i.test(origin)) return true;
  if (origin === "https://tauri.localhost" || origin === "https://localhost" || origin === "http://localhost") return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(?::\d+)?$/i.test(origin)) return true;
  const extra = String(process.env.FR112_CORS_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  return extra.includes("*") || extra.includes(origin);
}

function applyCors(req, res) {
  const origin = req && req.headers && req.headers.origin;
  if (!allowCorsOrigin(origin)) return;
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Account-Token, X-Admin-Token, X-Admin-Key");
}

function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self), payment=(), usb=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
}

function send(res, status, body) {
  const data = JSON.stringify(body);
  applySecurityHeaders(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(data);
}

function readBody(req) {
  return new Promise(resolve => {
    const chunks = [];
    let total = 0;
    let settled = false;
    const finish = val => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    req.on("data", chunk => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > MAX_BODY) {
        finish({ _tooLarge: true });
        try { req.destroy(); } catch (e) {}
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => {
      if (settled) return;
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return finish({});
      const ct = String((req.headers && req.headers["content-type"]) || "").toLowerCase();
      if (ct.includes("application/x-www-form-urlencoded")) {
        try { return finish(Object.fromEntries(new URLSearchParams(raw))); } catch (e) { return finish({}); }
      }
      try { finish(JSON.parse(raw)); } catch (e) { finish({}); }
    });
    req.on("error", () => finish({}));
    req.on("aborted", () => finish({}));
    req.on("close", () => finish({}));
  });
}

// =========================================================================
// SUIVI DES BUGS
// =========================================================================
const loadedBugsRaw = loadJsonFileSafe(BUGS_FILE, [], { label: "bugs.json" });
let bugs = Array.isArray(loadedBugsRaw) ? loadedBugsRaw : [];
let bugTimer = null;
function writeBugsSync(){
  try { writeJsonAtomicWithBak(BUGS_FILE, JSON.stringify(bugs, null, 1)); }
  catch (e) { console.error("bugs save error", e.message); }
}
function saveBugs(sync){
  clearTimeout(bugTimer);
  if (sync) { writeBugsSync(); return; }
  bugTimer = setTimeout(writeBugsSync, 200);
}
const BUG_STATUS = ["nouveau", "confirme", "en_cours", "corrige", "rejete"];
const BUG_CAT = ["affichage", "appel_ia", "carte", "engins_radio", "fiche", "sessions", "comptes", "autre"];
const BUG_SEV = ["mineur", "genant", "bloquant"];
const rate = new Map(); // ip -> [timestamps]
function rateOk(ip, maxPerHour){
  const now = Date.now();
  const lim = maxPerHour || 15;
  pruneRateMap(rate, 3600000, 4000);
  const arr = (rate.get(ip) || []).filter(t => now - t < 3600000);
  if (arr.length >= lim) { rate.set(ip, arr); return false; }
  arr.push(now); rate.set(ip, arr); return true;
}
// Administrateur : clé d'administration OU compte administrateur connecté (jeton de compte)
const isAdmin = req => {
  const t = req && req.headers ? req.headers["x-admin-token"] : "";
  if (typeof t === "string" && t && safeEq(t, ADMIN_TOKEN)) return true;
  try { const a = accFromReq(req); return !!(a && a.isAdmin); } catch (e) { return false; }
};
const bugView = (b, admin) => {
  const o = Object.assign({}, b, { votes: (b.voters || []).length });
  delete o.voters; if (!admin) delete o.ip;
  return o;
};

async function handleBugs(req, res, parts, url){
  const admin = isAdmin(req);
  // GET /api/bugs
  if (parts.length === 2 && req.method === "GET") {
    return send(res, 200, { admin, bugs: bugs.slice().sort((a, b) => b.createdAt - a.createdAt).map(b => bugView(b, admin)) });
  }
  // GET /api/bugs/admin-check
  if (parts[2] === "admin-check" && req.method === "GET") return send(res, admin ? 200 : 403, { admin });
  const body = await readBody(req);
  if (body && body._tooLarge) return send(res, 413, { error: "payload_trop_volumineux" });
  const reqAcc = accFromReq(req);
  const rawUser = reqAcc ? reqAcc.username : cleanName(body.user, 40);
  const user = rawUser || "Anonyme";
  if (rawUser && !canActAsUser(rawUser, reqAcc, req)) {
    return send(res, 401, { error: "authentification_requise" });
  }
  const ip = clientIp(req);
  // POST /api/bugs  {user, title, desc, category, severity, context}
  if (parts.length === 2 && req.method === "POST") {
    if (!admin && !rateOk("post:" + ip, 15)) return send(res, 429, { error: "trop_de_signalements" });
    if (bugs.length >= 2000) return send(res, 400, { error: "liste_bugs_saturee" });
    const title = cleanName(body.title, 120), desc = String(body.desc || "").replace(/[\u0000-\u0008]/g, "").trim().slice(0, 4000);
    if (title.length < 4) return send(res, 400, { error: "titre_trop_court" });
    const b = {
      id: (bugs.reduce((m, x) => Math.max(m, x.id), 0) || 0) + 1,
      title, desc,
      category: BUG_CAT.includes(body.category) ? body.category : "autre",
      severity: BUG_SEV.includes(body.severity) ? body.severity : "genant",
      status: "nouveau", user, createdAt: Date.now(), updatedAt: Date.now(),
      context: cleanName(body.context, 400), ip, voters: [user.toLowerCase()], comments: []
    };
    bugs.push(b); saveBugs();
    return send(res, 201, { ok: true, bug: bugView(b, admin) });
  }
  const b = bugs.find(x => x.id === +parts[2]);
  if (!b) return send(res, 404, { error: "bug_inconnu" });
  // POST /api/bugs/:id/vote {user}
  if (parts[3] === "vote" && req.method === "POST") {
    if (!admin && !rateOk("vote:" + ip, 60)) return send(res, 429, { error: "trop_de_requetes" });
    if (!rawUser) return send(res, 401, { error: "authentification_requise" });
    b.voters = b.voters || [];
    const k = user.toLowerCase();
    const i = b.voters.indexOf(k);
    if (i >= 0) b.voters.splice(i, 1);
    else {
      if (b.voters.length >= 5000) return send(res, 400, { error: "trop_de_votes" });
      b.voters.push(k);
    }
    saveBugs();
    return send(res, 200, { ok: true, bug: bugView(b, admin) });
  }
  // POST /api/bugs/:id/comment {user, text}
  if (parts[3] === "comment" && req.method === "POST") {
    if (!admin && !rateOk("cmt:" + ip, 30)) return send(res, 429, { error: "trop_de_requetes" });
    const text = String(body.text || "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, 2000);
    if (!text) return send(res, 400, { error: "commentaire_vide" });
    if ((b.comments || []).length >= 100) return send(res, 400, { error: "trop_de_commentaires" });
    b.comments = b.comments || [];
    b.comments.push({ user, text, admin, at: Date.now() });
    b.updatedAt = Date.now(); saveBugs();
    return send(res, 200, { ok: true, bug: bugView(b, admin) });
  }
  // PATCH /api/bugs/:id {status}  (admin)   DELETE /api/bugs/:id (admin)
  if (!admin) return send(res, 403, { error: "reserve_admin" });
  if (parts.length === 3 && req.method === "PATCH") {
    if (BUG_STATUS.includes(body.status)) b.status = body.status;
    if (BUG_SEV.includes(body.severity)) b.severity = body.severity;
    b.updatedAt = Date.now(); saveBugs();
    return send(res, 200, { ok: true, bug: bugView(b, admin) });
  }
  if (parts.length === 3 && req.method === "DELETE") {
    bugs = bugs.filter(x => x !== b); saveBugs();
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "not_found" });
}


// =========================================================================
// GROUPEMENTS DE JOUEURS, MISSIONS COOPÉRATIVES, MODE OPÉRATIONS & BOURSE
// =========================================================================
const GROUPEMENTS_FILE = process.env.GROUPEMENTS_FILE || path.join(path.dirname(DATA_FILE), "groupements.json");
const loadedGrpRaw = loadJsonFileSafe(GROUPEMENTS_FILE, { groupements: [], bourse: [] }, { label: "groupements.json" });
let groupementsDb = {
  groupements: (loadedGrpRaw && Array.isArray(loadedGrpRaw.groupements)) ? loadedGrpRaw.groupements : [],
  bourse: (loadedGrpRaw && Array.isArray(loadedGrpRaw.bourse)) ? loadedGrpRaw.bourse : []
};
const grpRate = new Map();
function grpRateOk(key, maxPerMin) {
  const now = Date.now();
  pruneRateMap(grpRate, 60000, 3000);
  const arr = (grpRate.get(key) || []).filter(t => now - t < 60000);
  if (arr.length >= (maxPerMin || 45)) { grpRate.set(key, arr); return false; }
  arr.push(now); grpRate.set(key, arr); return true;
}
if (!groupementsDb.groupements.length) {
  groupementsDb.groupements.push(
    {
      id: "grp-normandie",
      name: "Groupement Opérationnel Normandie (14/76)",
      dept: "14",
      motto: "Coordination SDIS, SAMU & moyens maritimes de la Manche",
      leader: "CODIS-14",
      isStarter: true,
      createdAt: Date.now() - 86400000,
      xp: 350,
      level: 1,
      members: [{ user: "CODIS-14", role: "chef", dept: "14", joinedAt: Date.now() - 86400000, points: 350 }],
      missions: [
        {
          id: "mis-norm-1",
          title: "Plan Orsec Littoral : Feu de cargo & marée noire",
          kind: "maritime_polmar",
          starter: "CODIS-14",
          createdAt: Date.now() - 3600000,
          totalWaves: 3,
          currentWave: 1,
          status: "active",
          requiredPower: 8,
          currentPower: 2,
          rewardBudget: 40000,
          rewardXp: 300,
          commitments: [{ user: "CODIS-14", vehicleType: "BATEAU_POMPE", vehicleName: "Bateau-Pompe Caen", power: 2, wave: 1, at: Date.now() - 1800000 }]
        }
      ],
      sharedVehicles: [
        { id: "ops-norm-1", vehicleId: "starter-vlcc-14", type: "VLCC", name: "VLCC Commandant de Colonne 14", owner: "CODIS-14", dept: "14", sharedAt: Date.now() - 7200000 },
        { id: "ops-norm-2", vehicleId: "starter-vsat-14", type: "VSAT", name: "VSAT Liaison Satellite Régional", owner: "CODIS-14", dept: "14", sharedAt: Date.now() - 7200000 }
      ]
    },
    {
      id: "grp-idf",
      name: "Alliance Secours Grand Paris (75/92/93/94)",
      dept: "75",
      motto: "Renforts multi-départements rapides & Cellules NRBC",
      leader: "BSPP-PC",
      isStarter: true,
      createdAt: Date.now() - 86400000,
      xp: 600,
      level: 2,
      members: [{ user: "BSPP-PC", role: "chef", dept: "75", joinedAt: Date.now() - 86400000, points: 600 }],
      missions: [],
      sharedVehicles: [
        { id: "ops-idf-1", vehicleId: "starter-cmic-75", type: "CMIC", name: "CMIC Cellule Chimique Paris", owner: "BSPP-PC", dept: "75", sharedAt: Date.now() - 5400000 }
      ]
    }
  );
}
let groupementsTimer = null;
function writeGroupementsSync(){
  try {
    writeJsonAtomicWithBak(GROUPEMENTS_FILE, JSON.stringify(groupementsDb, null, 1));
  } catch (e) { console.error("groupements save error", e.message); }
}
function saveGroupements(sync){
  clearTimeout(groupementsTimer);
  if (sync) { writeGroupementsSync(); return; }
  groupementsTimer = setTimeout(writeGroupementsSync, 150);
}
function findUserGroupement(username){
  if (!username) return null;
  return groupementsDb.groupements.find(g => (g.members || []).some(m => sameUser(m.user, username))) || null;
}
function removeUserFromGroupements(username){
  if (!username) return false;
  let touched = false;
  for (let i = groupementsDb.groupements.length - 1; i >= 0; i--) {
    const g = groupementsDb.groupements[i];
    const before = (g.members || []).length;
    g.members = (g.members || []).filter(m => !sameUser(m.user, username));
    g.sharedVehicles = (g.sharedVehicles || []).filter(v => !sameUser(v.owner, username));
    if (g.members.length !== before) {
      touched = true;
      if (sameUser(g.leader, username) && g.members.length > 0) {
        g.leader = g.members[0].user;
        g.members[0].role = "chef";
      }
      if (g.members.length === 0 && !g.isStarter) {
        groupementsDb.groupements.splice(i, 1);
      }
    }
  }
  return touched;
}

async function handleGroupements(req, res, parts, url){
  const admin = isAdmin(req);
  const reqAcc = accFromReq(req);
  if (parts.length === 2 && req.method === "GET") {
    const qUser = (reqAcc && reqAcc.username) || cleanName(url.searchParams.get("user"), 40) || "";
    const myG = findUserGroupement(qUser);
    return send(res, 200, {
      ok: true,
      myGroupementId: myG ? myG.id : null,
      groupements: groupementsDb.groupements,
      bourse: groupementsDb.bourse,
      serverTime: Date.now()
    });
  }
  if (parts[2] === "bourse" && (parts.length === 3 || (parts.length === 4 && parts[3] === "list")) && req.method === "GET") {
    return send(res, 200, { ok: true, listings: groupementsDb.bourse });
  }
  const body = req.method === "GET" ? {} : await readBody(req);
  if (body && body._tooLarge) return send(res, 413, { error: "payload_trop_volumineux" });
  if (req.method !== "GET") {
    if (!reqAcc && !admin) return send(res, 401, { error: "authentification_requise" });
    if (!admin && !grpRateOk("grp:" + (reqAcc ? reqAcc.username.toLowerCase() : clientIp(req)), 45)) {
      return send(res, 429, { error: "trop_de_requetes" });
    }
  }
  const user = (reqAcc && reqAcc.username) || (admin && cleanName(body.user || url.searchParams.get("user"), 40)) || "";
  if (req.method !== "GET" && !user) return send(res, 401, { error: "authentification_requise" });

  // POST /api/groupements -> créer un groupement
  if (parts.length === 2 && req.method === "POST") {
    const name = cleanName(body.name, 60);
    if (name.length < 3) return send(res, 400, { error: "nom_trop_court" });
    if (groupementsDb.groupements.some(g => sameUser(g.name, name))) return send(res, 409, { error: "nom_deja_pris" });
    if (groupementsDb.groupements.length >= 200) return send(res, 400, { error: "trop_de_groupements" });
    removeUserFromGroupements(user);
    const dept = cleanName(body.dept, 6) || "14";
    const g = {
      id: "grp-" + crypto.randomBytes(4).toString("hex"),
      name,
      dept,
      motto: cleanName(body.motto, 160) || "Solidarité & Coordination Inter-Centres",
      leader: user,
      createdAt: Date.now(),
      xp: 0,
      level: 1,
      members: [{ user, role: "chef", dept, joinedAt: Date.now(), points: 0 }],
      missions: [],
      sharedVehicles: []
    };
    groupementsDb.groupements.unshift(g);
    saveGroupements();
    return send(res, 201, { ok: true, groupement: g });
  }

  // Bourse d'échanges : /api/groupements/bourse/*
  if (parts[2] === "bourse") {
    if ((parts.length === 3 || (parts.length === 4 && parts[3] === "list")) && req.method === "POST") {
      const vType = cleanName(body.type, 24);
      const price = Math.round(Number(body.price) || 0);
      if (!vType) return send(res, 400, { error: "type_vehicule_requis" });
      if (!Number.isFinite(price) || price < 500 || price > 5000000) return send(res, 400, { error: "prix_invalide" });
      if (groupementsDb.bourse.length >= 300) return send(res, 400, { error: "bourse_saturee" });
      const sellerGrp = findUserGroupement(user);
      const listing = {
        id: "brs-" + crypto.randomBytes(4).toString("hex"),
        seller: user,
        groupementId: sellerGrp ? sellerGrp.id : null,
        groupementName: sellerGrp ? sellerGrp.name : null,
        type: vType,
        name: cleanName(body.name, 60) || vType,
        dept: cleanName(body.dept, 6) || "14",
        stName: cleanName(body.stName, 60) || "Centre de secours",
        price,
        km: Math.max(0, Math.round(Number(body.km) || 0)),
        condition: Math.max(10, Math.min(100, Math.round(Number(body.condition) || 95))),
        createdAt: Date.now()
      };
      groupementsDb.bourse.unshift(listing);
      saveGroupements();
      return send(res, 201, { ok: true, listing });
    }
    const lid = parts[3];
    const listing = groupementsDb.bourse.find(x => x.id === lid);
    if (!listing) return send(res, 404, { error: "offre_introuvable" });
    if (parts[4] === "buy" && req.method === "POST") {
      if (sameUser(listing.seller, user)) return send(res, 400, { error: "achat_propre_vehicule" });
      const buyerGrp = findUserGroupement(user);
      const sameGrp = !!(listing.groupementId && buyerGrp && listing.groupementId === buyerGrp.id);
      const taxRate = sameGrp ? 0 : 0.10;
      const taxAmount = Math.round(listing.price * taxRate);
      const totalPrice = listing.price + taxAmount;
      groupementsDb.bourse = groupementsDb.bourse.filter(x => x.id !== lid);
      saveGroupements();
      // Créditer le compte du vendeur sur le serveur
      const sellerAcc = accFind(listing.seller);
      if (sellerAcc) {
        const curMoney = (typeof sellerAcc.money === "number" && Number.isFinite(sellerAcc.money)) ? Math.max(0, Math.round(sellerAcc.money)) : 25000;
        sellerAcc.money = Math.min(1000000000, curMoney + listing.price);
        sellerAcc.fleetUpdatedAt = Date.now();
        sellerAcc.moneyHistory = sanitizeMoneyHistoryList([{
          t: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
          at: Date.now(),
          amount: listing.price,
          reason: `Vente Bourse (${listing.name}) à ${user}`
        }].concat(Array.isArray(sellerAcc.moneyHistory) ? sellerAcc.moneyHistory : []));
        saveAcc();
      }
      return send(res, 200, { ok: true, listing, sameGroupement: sameGrp, taxRate, taxAmount, totalPrice });
    }
    if ((parts[4] === "cancel" && req.method === "POST") || (parts.length === 4 && req.method === "DELETE")) {
      if (!sameUser(listing.seller, user) && !admin) return send(res, 403, { error: "non_autorise" });
      groupementsDb.bourse = groupementsDb.bourse.filter(x => x.id !== lid);
      saveGroupements();
      return send(res, 200, { ok: true, canceledId: lid, listing });
    }
    return send(res, 404, { error: "not_found" });
  }

  const g = groupementsDb.groupements.find(x => x.id === parts[2]);
  if (!g) return send(res, 404, { error: "groupement_inconnu" });
  if (parts.length === 3 && req.method === "GET") return send(res, 200, { ok: true, groupement: g });

  if (parts[3] === "join" && req.method === "POST") {
    const already = (g.members || []).some(m => sameUser(m.user, user));
    if (!already) {
      removeUserFromGroupements(user);
      g.members = g.members || [];
      if (g.members.length >= 60) return send(res, 400, { error: "groupement_complet" });
      g.members.push({ user, role: "membre", dept: cleanName(body.dept, 6) || g.dept || "14", joinedAt: Date.now(), points: 0 });
      saveGroupements();
    }
    return send(res, 200, { ok: true, groupement: g });
  }

  if (parts[3] === "leave" && req.method === "POST") {
    const wasIn = (g.members || []).some(m => sameUser(m.user, user));
    if (!wasIn) return send(res, 400, { error: "non_membre" });
    removeUserFromGroupements(user);
    saveGroupements();
    return send(res, 200, { ok: true, left: true, groupementId: g.id });
  }

  const isMember = (g.members || []).some(m => sameUser(m.user, user));
  if (!isMember) return send(res, 403, { error: "non_membre" });

  // Missions coopératives multi-vagues
  if (parts[3] === "missions") {
    if (parts[4] === "start" && req.method === "POST") {
      const nowMs = Date.now();
      if (!admin && g._lastMissionStartAt && nowMs - g._lastMissionStartAt < 300000) {
        return send(res, 429, { error: "delai_nouvelle_mission" });
      }
      g._lastMissionStartAt = nowMs;
      const m = {
        id: "mis-" + crypto.randomBytes(4).toString("hex"),
        title: cleanName(body.title, 100) || "Opération Coopérative Multi-Vagues",
        kind: cleanName(body.kind, 40) || "renfort_interdepartemental",
        starter: user,
        createdAt: nowMs,
        totalWaves: Math.max(1, Math.min(5, Math.round(Number(body.waves) || 3))),
        currentWave: 1,
        status: "active",
        requiredPower: Math.max(2, Math.min(40, Math.round(Number(body.requiredPower) || 6))),
        currentPower: 0,
        rewardBudget: Math.max(2000, Math.min(200000, Math.round(Number(body.rewardBudget) || 30000))),
        rewardXp: Math.max(50, Math.min(5000, Math.round(Number(body.rewardXp) || 250))),
        commitments: []
      };
      g.missions = [m].concat(g.missions || []).slice(0, 20);
      saveGroupements();
      return send(res, 201, { ok: true, mission: m, groupement: g });
    }
    if (parts[5] === "commit" && req.method === "POST") {
      const m = (g.missions || []).find(x => x.id === parts[4]);
      if (!m) return send(res, 404, { error: "mission_inconnue" });
      if (m.status === "completed") return send(res, 400, { error: "mission_deja_terminee" });
      m.commitments = m.commitments || [];
      if (m.commitments.some(c => c.wave === m.currentWave && sameUser(c.user, user))) {
        return send(res, 429, { error: "deja_engage_vague" });
      }
      const power = Math.max(1, Math.min(10, Math.round(Number(body.power) || 2)));
      m.commitments.push({
        user,
        vehicleType: cleanName(body.vehicleType, 24) || "FPT",
        vehicleName: cleanName(body.vehicleName, 60) || "Renfort engagé",
        power,
        wave: m.currentWave,
        at: Date.now()
      });
      m.currentPower = (m.currentPower || 0) + power;
      let waveCleared = false;
      if (m.currentPower >= m.requiredPower) {
        waveCleared = true;
        if (m.currentWave < m.totalWaves) {
          m.currentWave += 1;
          m.currentPower = 0;
        } else {
          m.status = "completed";
          m.completedAt = Date.now();
          g.xp = (g.xp || 0) + (m.rewardXp || 250);
          g.level = 1 + Math.floor(g.xp / 500);
          (m.commitments || []).forEach(c => {
            const mem = (g.members || []).find(x => sameUser(x.user, c.user));
            if (mem) mem.points = (mem.points || 0) + 50;
          });
        }
      }
      saveGroupements();
      return send(res, 200, { ok: true, mission: m, groupement: g, waveCleared, completed: m.status === "completed" });
    }
    return send(res, 404, { error: "not_found" });
  }

  // Mode Opérations : véhicules partagés sans délai de trajet
  if (parts[3] === "ops") {
    if (parts[4] === "share" && req.method === "POST") {
      const vType = cleanName(body.type, 24);
      if (!vType) return send(res, 400, { error: "type_vehicule_requis" });
      g.sharedVehicles = g.sharedVehicles || [];
      const vehicleId = cleanName(body.vehicleId, 48);
      if (vehicleId) {
        g.sharedVehicles = g.sharedVehicles.filter(sv => !(sameUser(sv.owner, user) && sv.vehicleId === vehicleId));
      }
      if (g.sharedVehicles.length >= 40) return send(res, 400, { error: "parc_mutualise_plein" });
      const sv = {
        id: "ops-" + crypto.randomBytes(4).toString("hex"),
        vehicleId,
        type: vType,
        name: cleanName(body.name, 60) || (vType + " Mutualisé"),
        owner: user,
        dept: cleanName(body.dept, 6) || g.dept || "14",
        sharedAt: Date.now()
      };
      g.sharedVehicles.unshift(sv);
      saveGroupements();
      return send(res, 200, { ok: true, sharedVehicle: sv, groupement: g });
    }
    if (parts[4] === "unshare" && req.method === "POST") {
      const before = (g.sharedVehicles || []).length;
      const targetId = cleanName(body.id, 48);
      const targetVehId = cleanName(body.vehicleId, 48);
      g.sharedVehicles = (g.sharedVehicles || []).filter(sv => {
        const match = (targetId && sv.id === targetId) || (targetVehId && sv.vehicleId === targetVehId);
        if (!match) return true;
        if (sameUser(sv.owner, user) || sameUser(g.leader, user) || admin) return false;
        return true;
      });
      if (g.sharedVehicles.length !== before) saveGroupements();
      return send(res, 200, { ok: true, groupement: g });
    }
    return send(res, 404, { error: "not_found" });
  }

  return send(res, 404, { error: "not_found" });
}


// =========================================================================
// COMPTES OPÉRATEURS (registre central, mots de passe hachés scrypt)
// =========================================================================
const ACC_FILE = process.env.ACC_FILE || path.join(path.dirname(DATA_FILE), "accounts.json");
const loadedAccRaw = loadJsonFileSafe(ACC_FILE, { accounts: [], tokens: {}, secTokens: [], appliedResets: [] }, { critical: true, label: "accounts.json" });
let accDb = {
  accounts: (loadedAccRaw && Array.isArray(loadedAccRaw.accounts)) ? loadedAccRaw.accounts : [],
  tokens: (loadedAccRaw && loadedAccRaw.tokens && typeof loadedAccRaw.tokens === "object") ? loadedAccRaw.tokens : {},
  secTokens: (loadedAccRaw && Array.isArray(loadedAccRaw.secTokens)) ? loadedAccRaw.secTokens : [],
  appliedResets: (loadedAccRaw && Array.isArray(loadedAccRaw.appliedResets)) ? loadedAccRaw.appliedResets : []
};
let accTimer = null;
function writeAccSync(){
  try { writeJsonAtomicWithBak(ACC_FILE, JSON.stringify(accDb)); }
  catch (e) { console.error("accounts save error", e.message); }
}
function saveAcc(sync){
  clearTimeout(accTimer);
  if (sync) { writeAccSync(); return; }
  accTimer = setTimeout(writeAccSync, 150);
}
const MAX_PASS_LEN = 128;
const hashPass = (pass, salt) => crypto.scryptSync(String(pass).slice(0, MAX_PASS_LEN), salt, 32).toString("hex");
function hashPassAsync(pass, salt){
  return new Promise((resolve, reject) => {
    crypto.scrypt(String(pass).slice(0, MAX_PASS_LEN), salt, 32, (err, key) => {
      if (err) reject(err); else resolve(key.toString("hex"));
    });
  });
}
async function verifyPassAsync(pass, salt, expectedHex){
  if (typeof pass !== "string" || pass.length > MAX_PASS_LEN) return false;
  const h = await hashPassAsync(pass, salt);
  return safeEq(h, String(expectedHex || ""));
}
const accFind = id => { const k = String(id || "").trim().toLowerCase(); return k ? accDb.accounts.find(a => a.username.toLowerCase() === k || (a.email && a.email.toLowerCase() === k)) : null; };

const REWARD_RANKS = [
  { id: "caporal", name: "Caporal", icon: "🪖", xp: 0, handled: 0 },
  { id: "caporal_chef", name: "Caporal-chef", icon: "🪖", xp: 120, handled: 3 },
  { id: "sergent", name: "Sergent", icon: "🎖️", xp: 250, handled: 8 },
  { id: "sergent_chef", name: "Sergent-chef", icon: "🎖️", xp: 450, handled: 14 },
  { id: "adjudant_chef", name: "Adjudant-chef", icon: "⭐", xp: 750, handled: 22 },
  { id: "lieutenant", name: "Lieutenant", icon: "⭐", xp: 1200, handled: 35 },
  { id: "capitaine", name: "Capitaine", icon: "🌟", xp: 1900, handled: 55 },
  { id: "commandant", name: "Commandant", icon: "👑", xp: 3000, handled: 85 }
];
const REWARD_MEDALS = {
  reg_parfaite: { name: "Brevet Régulation 100 %", icon: "📋", metric: "perfectCalls", thresholds: [3, 12, 30] },
  sang_froid:   { name: "Sang-froid P1",           icon: "⚡", metric: "fastP1",       thresholds: [3, 10, 25] },
  interservices:{ name: "Chef de Salle Interservices", icon: "🤝", metric: "interservices", thresholds: [3, 12, 30] },
  enquetes:     { name: "Maître d'Enquête",        icon: "⚖️", metric: "enquetesSolved",thresholds: [2, 6, 15] },
  expert:       { name: "Major Mode Expert",       icon: "🎓", metric: "expertSuccess",thresholds: [3, 10, 25] },
  sans_faute:   { name: "Régulateur Sans-Faute",   icon: "🔥", metric: "bestStreak",   thresholds: [3, 6, 12] },
  cellule_crise:{ name: "Commandant Plan ORSEC",   icon: "🏛️", metric: "crisesSolved", thresholds: [1, 4, 10] }
};
const REWARD_TITLES = {
  operateur:    { label: "Opérateur CTA",               check: () => true },
  reg_confirme: { label: "Régulateur Confirmé",         check: (a, rIdx) => (a.handled || 0) >= 3 || rIdx >= 1 },
  ref_p1:       { label: "Référent Urgences Vitales",   check: (a, rIdx, m) => (m.sang_froid || 0) >= 1 },
  ref_inter:    { label: "Officier Interservices",      check: (a, rIdx, m) => (m.interservices || 0) >= 1 },
  opj:          { label: "Référent Judiciaire",         check: (a, rIdx, m) => (m.enquetes || 0) >= 1 },
  cmdt_cod:     { label: "Commandant COD · Plan ORSEC", check: (a, rIdx, m) => (m.cellule_crise || 0) >= 1 },
  ref_reg:      { label: "Référent Régulation",         check: (a, rIdx, m) => (m.reg_parfaite || 0) >= 2 || rIdx >= 4 },
  major_expert: { label: "Major Mode Expert",           check: (a, rIdx, m) => (m.expert || 0) >= 1 },
  chef_salle:   { label: "Chef de Salle Opérationnelle",check: (a, rIdx, m) => rIdx >= 5 || Object.values(m).filter(t => t >= 1).length >= 4 }
};
const STAT_KEYS = [
  "perfectCalls", "fastP1", "interservices", "enquetesSolved", "expertSuccess",
  "bestStreak", "goodHospitals", "totalHospitals", "goodKw", "totalClosed", "challengesDone", "crisesSolved"
];
const clampInt = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const tierFor = (thresholds, v) => thresholds.reduce((t, th, i) => ((Number(v) || 0) >= th ? i + 1 : t), 0);
const opRankIdx = (xp, handled) => {
  let idx = 0;
  for (let i = 0; i < REWARD_RANKS.length; i++) {
    if ((xp || 0) >= REWARD_RANKS[i].xp && (handled || 0) >= REWARD_RANKS[i].handled) idx = i;
  }
  return idx;
};
function sanitizeRewards(raw, acc){
  const r = (raw && typeof raw === "object") ? raw : {};
  const stats = {};
  const rawS = (r.stats && typeof r.stats === "object") ? r.stats : {};
  STAT_KEYS.forEach(k => { stats[k] = clampInt(rawS[k], 0, 1000000); });
  const handled = clampInt(acc && acc.handled, 0, 1000000);
  const score = Math.max(0, Number(acc && acc.score) || 0);
  const xp = (r.xp !== undefined && r.xp !== null) ? clampInt(r.xp, 0, 100000000) : Math.max(0, Math.round(score), handled * 40);
  const unlockedMedals = {};
  const rawM = (r.unlockedMedals && typeof r.unlockedMedals === "object") ? r.unlockedMedals : {};
  for (const id of Object.keys(REWARD_MEDALS)) {
    const def = REWARD_MEDALS[id];
    const t = Math.max(tierFor(def.thresholds, stats[def.metric]), clampInt(rawM[id], 0, 3));
    if (t > 0) unlockedMedals[id] = t;
  }
  const rIdx = opRankIdx(xp, handled);
  const favKey = typeof r.favoriteMedal === "string" && Object.prototype.hasOwnProperty.call(REWARD_MEDALS, r.favoriteMedal) ? r.favoriteMedal : "";
  const fav = favKey && (unlockedMedals[favKey] || 0) > 0 ? favKey : "";
  const titleKey = typeof r.selectedTitle === "string" && Object.prototype.hasOwnProperty.call(REWARD_TITLES, r.selectedTitle) ? r.selectedTitle : "";
  const tDef = titleKey ? REWARD_TITLES[titleKey] : null;
  const selectedTitle = (tDef && tDef.check(acc || {}, rIdx, unlockedMedals)) ? titleKey : "operateur";
  return {
    xp,
    bestScore: clampInt(r.bestScore, 0, 10000000),
    favoriteMedal: fav,
    selectedTitle,
    prefUpdatedAt: clampInt(r.prefUpdatedAt, 0, 9999999999999),
    stats,
    unlockedMedals
  };
}
function mergeRewards(prevRaw, incRaw, acc){
  const a = sanitizeRewards(prevRaw, acc);
  if (!incRaw || typeof incRaw !== "object") return a;
  const b = sanitizeRewards(incRaw, acc);
  const stats = {};
  STAT_KEYS.forEach(k => { stats[k] = Math.max(a.stats[k], b.stats[k]); });
  const unlockedMedals = {};
  for (const id of Object.keys(REWARD_MEDALS)) {
    const def = REWARD_MEDALS[id];
    const t = Math.max(a.unlockedMedals[id] || 0, b.unlockedMedals[id] || 0, tierFor(def.thresholds, stats[def.metric]));
    if (t > 0) unlockedMedals[id] = t;
  }
  const xp = Math.max(a.xp, b.xp);
  const useB = (b.prefUpdatedAt || 0) >= (a.prefUpdatedAt || 0) && (b.prefUpdatedAt || 0) > 0;
  return sanitizeRewards({
    xp,
    bestScore: Math.max(a.bestScore, b.bestScore),
    favoriteMedal: useB ? (b.favoriteMedal || "") : (a.favoriteMedal || b.favoriteMedal || ""),
    selectedTitle: useB ? (b.selectedTitle || "operateur") : (a.selectedTitle || b.selectedTitle || "operateur"),
    prefUpdatedAt: Math.max(a.prefUpdatedAt || 0, b.prefUpdatedAt || 0),
    stats,
    unlockedMedals
  }, Object.assign({}, acc || {}, { rewards: { xp, unlockedMedals } }));
}
function rankOf(a){
  if (a.isAdmin) return "Commandant";
  const r = sanitizeRewards(a.rewards, a);
  return REWARD_RANKS[opRankIdx(r.xp, a.handled || 0)].name;
}
function prestigeOf(a, preRw, preRank){
  const r = preRw || sanitizeRewards(a.rewards, a);
  const rank = preRank || rankOf(a);
  const tierIcons = ["", "🥉", "🥈", "🥇"];
  const tierNames = ["", "Bronze", "Argent", "Or"];
  const fav = r.favoriteMedal && Object.prototype.hasOwnProperty.call(REWARD_MEDALS, r.favoriteMedal) ? REWARD_MEDALS[r.favoriteMedal] : null;
  const favTier = fav ? (r.unlockedMedals[r.favoriteMedal] || 0) : 0;
  const rankObj = REWARD_RANKS.find(x => x.name === rank) || REWARD_RANKS[opRankIdx(r.xp, a.handled || 0)];
  const titleObj = (r.selectedTitle && Object.prototype.hasOwnProperty.call(REWARD_TITLES, r.selectedTitle)) ? REWARD_TITLES[r.selectedTitle] : REWARD_TITLES.operateur;
  return {
    rank,
    rankIcon: rankObj ? rankObj.icon : "🪖",
    badgeIcon: (fav && favTier > 0) ? (tierIcons[favTier] + fav.icon) : (rankObj ? rankObj.icon : "🪖"),
    badgeLabel: (fav && favTier > 0) ? `${fav.name} (${tierNames[favTier]})` : rank,
    titleLabel: titleObj.label,
    xp: r.xp
  };
}
function sanitizeCustomUnitsList(raw){
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const s of raw.slice(0, 300)) {
    if (!s || typeof s !== "object" || !s.t) continue;
    const id = Math.max(100000, Math.round(Number(s.id) || (100001 + out.length)));
    if (seen.has(id)) continue;
    seen.add(id);
    const hp = Array.isArray(s.homePos) && s.homePos.length === 2 && Number.isFinite(+s.homePos[0]) && Number.isFinite(+s.homePos[1])
      ? [+s.homePos[0], +s.homePos[1]]
      : [49.1829, -0.3707];
    out.push({
      id,
      t: String(s.t).slice(0, 24),
      dept: String(s.dept || "14").slice(0, 8),
      stId: String(s.stId || s.st || "st_1").slice(0, 80),
      st: String(s.st || "Caserne").slice(0, 80),
      name: String(s.name || s.t).slice(0, 60),
      homePos: hp,
      boughtPrice: Math.max(0, Math.min(10000000, Math.round(Number(s.boughtPrice) || 15000))),
      boughtAt: Math.max(0, Math.round(Number(s.boughtAt) || Date.now())),
      missionsDone: Math.max(0, Math.min(1000000, Math.round(Number(s.missionsDone) || 0)))
    });
  }
  return out;
}
function sanitizeMoneyHistoryList(raw){
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 35).filter(e => e && typeof e === "object").map(e => ({
    t: String(e.t || "--:--").slice(0, 8),
    at: Math.max(0, Math.round(Number(e.at) || Date.now())),
    amount: Math.max(-100000000, Math.min(100000000, Math.round(Number(e.amount) || 0))),
    reason: String(e.reason || "").slice(0, 140)
  }));
}
function resetAccountProgression(a, now){
  if (!a || typeof a !== "object") return a;
  const ts = Math.max(1, Math.round(Number(now) || Date.now()));
  a.handled = 0;
  a.score = 0;
  a.money = 25000;
  a.customUnits = [];
  a.moneyHistory = [];
  a.rewards = sanitizeRewards(null, a);
  a.rank = rankOf(a);
  a.fleetUpdatedAt = ts;
  a.progressionResetAt = ts;
  return a;
}
const FRESH_START_RESET_ID = "v43_fresh_start";
if (!Array.isArray(accDb.appliedResets)) accDb.appliedResets = [];
if (!accDb.appliedResets.includes(FRESH_START_RESET_ID)) {
  const resetNow = Date.now();
  for (const a of accDb.accounts) {
    if (a && typeof a === "object") resetAccountProgression(a, resetNow);
  }
  accDb.appliedResets.push(FRESH_START_RESET_ID);
  if (accDb.accounts.length > 0 || fs.existsSync(ACC_FILE)) saveAcc(true);
}
const accView = (a, full) => {
  const rewards = sanitizeRewards(a.rewards, a);
  const rank = rankOf(a);
  const money = (typeof a.money === "number" && Number.isFinite(a.money)) ? Math.max(0, Math.round(a.money)) : 25000;
  const customUnits = sanitizeCustomUnitsList(a.customUnits);
  const pres = (typeof presenceMap !== "undefined" && a && a.username) ? presenceMap.get(String(a.username).toLowerCase()) : null;
  const isOnline = !!(pres && (Date.now() - (pres.lastSeen || 0)) < (typeof PRESENCE_TTL_MS === "number" ? PRESENCE_TTL_MS : 65000));
  const lastLoginTs = Math.max(Number(a.lastLogin) || 0, Number(pres && pres.lastSeen) || 0) || Number(a.created) || null;
  const o = {
    username: a.username, role: a.role, isAdmin: !!a.isAdmin, rank,
    handled: a.handled || 0, score: a.score || 0,
    playTimeSec: Math.max(0, Math.round(+a.playTimeSec || 0)),
    money,
    customUnits,
    fleetUpdatedAt: Math.max(0, Math.round(+a.fleetUpdatedAt || 0)),
    progressionResetAt: Math.max(0, Math.round(+a.progressionResetAt || 0)),
    rewards, prestige: prestigeOf(a, rewards, rank),
    created: a.created, lastLogin: lastLoginTs, online: isOnline, emailVerified: !!a.emailVerified
  };
  if (full) {
    o.email = a.email || "";
    o.notifyUpdates = a.notifyUpdates !== false;
    o.moneyHistory = sanitizeMoneyHistoryList(a.moneyHistory);
  }
  return o;
};
const sha256Hex = s => crypto.createHash("sha256").update(String(s)).digest("hex");
const TOKEN_TTL_MS = 90 * 86400000;
const tokenStoreKey = raw => "sha256:" + sha256Hex(raw);
const accRate = new Map();
function accRateOk(ip, max){
  const now = Date.now();
  pruneRateMap(accRate, 600000, 5000);
  const arr = (accRate.get(ip) || []).filter(t => now - t < 600000);
  if (arr.length >= max) { accRate.set(ip, arr); return false; }
  arr.push(now); accRate.set(ip, arr); return true;
}
function newToken(a){
  const t = crypto.randomBytes(24).toString("hex");
  const k = tokenStoreKey(t);
  const uname = a.username.toLowerCase();
  const now = Date.now();
  accDb.tokens[k] = { u: uname, at: now };
  // purge des jetons > 90 jours + plafond à 10 sessions actives par compte
  const lim = now - TOKEN_TTL_MS;
  const mine = [];
  for (const key in accDb.tokens) {
    if (!Object.prototype.hasOwnProperty.call(accDb.tokens, key)) continue;
    const entry = accDb.tokens[key];
    if (!entry || entry.at < lim) {
      delete accDb.tokens[key];
    } else if (entry.u === uname) {
      mine.push([key, entry.at || 0]);
    }
  }
  if (mine.length > 10) {
    mine.sort((x, y) => x[1] - y[1]);
    mine.slice(0, mine.length - 10).forEach(([oldK]) => { delete accDb.tokens[oldK]; });
  }
  return t;
}
function lookupTokenKey(raw){
  if (!raw || typeof raw !== "string") return null;
  const hk = tokenStoreKey(raw);
  if (Object.prototype.hasOwnProperty.call(accDb.tokens, hk)) return hk;
  if (Object.prototype.hasOwnProperty.call(accDb.tokens, raw)) return raw; // rétrocompatibilité anciens jetons en clair
  return null;
}
function accFromReq(req){
  const t = String((req && req.headers && req.headers["x-account-token"]) || "");
  if (!t) return null;
  const k = lookupTokenKey(t);
  if (!k) return null;
  const e = accDb.tokens[k];
  if (!e || typeof e !== "object") return null;
  if (Date.now() - (e.at || 0) > TOKEN_TTL_MS) {
    delete accDb.tokens[k];
    saveAcc();
    return null;
  }
  const found = accDb.accounts.find(a => a.username.toLowerCase() === e.u) || null;
  if (found) {
    const now = Date.now();
    const prevSaved = Number(found._lastLoginSavedAt) || Number(found.lastLogin) || 0;
    found.lastLogin = now;
    if (now - prevSaved > 60000) {
      found._lastLoginSavedAt = now;
      saveAcc();
    }
  }
  return found;
}
function revokeUserTokens(username, exceptRawToken){
  const targetU = String(username || "").toLowerCase();
  const keepKey = exceptRawToken ? lookupTokenKey(exceptRawToken) : null;
  for (const k in accDb.tokens) {
    if (!Object.prototype.hasOwnProperty.call(accDb.tokens, k)) continue;
    if (accDb.tokens[k] && accDb.tokens[k].u === targetU && k !== keepKey) delete accDb.tokens[k];
  }
}
const adminCount = () => accDb.accounts.filter(a => a.isAdmin).length;

// =========================================================================
// SERVEUR D'EXPÉDITION SMTP INTÉGRÉ & JETONS DE SÉCURITÉ SERVEUR (v2.0)
// Expéditeur officiel sans boîte de réception :
//   webmaster.frresponder112@gulehome.fr
// Priorité d'envoi :
//  1) Relais SMTP configuré (si défini dans smtp.json)
//  2) Serveur SMTP Postfix local sur CT 101 (127.0.0.1:25 ou /usr/sbin/sendmail)
//  3) Livraison SMTP Direct-MX vers le serveur mail du destinataire (STARTTLS)
//  4) Webhook optionnel en parallèle (si défini)
// =========================================================================
const SMTP_FILE = process.env.SMTP_FILE || path.join(path.dirname(DATA_FILE), "smtp.json");
const SMTP_BAK_FILE = SMTP_FILE + ".bak";
const DEFAULT_FROM_EMAIL = "webmaster.frresponder112@gulehome.fr";
const DEFAULT_FROM_NAME = "First Responder 112 France (Ne pas répondre)";
const DEFAULT_HELO_HOST = "frresponder112.gulehome.fr";
const DEFAULT_PUBLIC_URL = "https://frresponder112.gulehome.fr/";

function loadSmtpCfg(){
  const def = {
    enabled: true,
    mode: "auto", // "auto" | "local" | "direct" | "relay"
    fromEmail: DEFAULT_FROM_EMAIL,
    fromName: DEFAULT_FROM_NAME,
    heloHost: DEFAULT_HELO_HOST,
    publicUrl: DEFAULT_PUBLIC_URL,
    localPort: +process.env.LOCAL_SMTP_PORT || 25,
    relayHost: "",
    relayPort: 587,
    relayUser: "",
    relayPass: "",
    relaySecure: false,
    webhookUrl: "",
    updatedAt: 0
  };
  for (const p of [SMTP_FILE, SMTP_BAK_FILE]) {
    try {
      const j = JSON.parse(fs.readFileSync(p, "utf8"));
      if (j && typeof j === "object") return Object.assign({}, def, j, { fromEmail: j.fromEmail || DEFAULT_FROM_EMAIL });
    } catch (e) {}
  }
  return def;
}
let smtpCfg = loadSmtpCfg();
function writeSmtpCfg(){
  const raw = JSON.stringify(smtpCfg, null, 2);
  try {
    fs.writeFileSync(SMTP_FILE + ".tmp", raw, { mode: 0o600 });
    fs.renameSync(SMTP_FILE + ".tmp", SMTP_FILE);
    try { fs.writeFileSync(SMTP_BAK_FILE, raw, { mode: 0o600 }); } catch (e) {}
  } catch (e) {
    try { fs.writeFileSync(SMTP_FILE, raw, { mode: 0o600 }); } catch (e2) {}
  }
}

function maskEmailSrv(email){
  const s = String(email || "").trim();
  if (!s.includes("@")) return s;
  const [name, dom] = s.split("@");
  if (name.length <= 2) return (name[0] || "*") + "***@" + dom;
  return name[0] + "***" + name[name.length - 1] + "@" + dom;
}

function isPrivateOrLoopbackIp(ipStr){
  const raw = String(ipStr || "").trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (!raw) return true;
  if (raw === "::1" || raw === "::" || raw === "localhost") return true;
  if (raw.startsWith("::ffff:")) {
    const tail = raw.slice(7);
    const hexM = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(tail);
    if (hexM) {
      const hi = parseInt(hexM[1], 16), lo = parseInt(hexM[2], 16);
      return isPrivateOrLoopbackIp(`${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`);
    }
    return isPrivateOrLoopbackIp(tail);
  }
  if (/^64:ff9b:/i.test(raw)) return true;
  if (/^(fc|fd)[0-9a-f]{2}:/i.test(raw) || /^fe[89ab][0-9a-f]:/i.test(raw)) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(raw);
  if (!m) return false;
  const a = +m[1], b = +m[2], c = +m[3], d = +m[4];
  if (a > 255 || b > 255 || c > 255 || d > 255) return true;
  if (a === 127 || a === 10 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

async function assertPublicHost(hostname){
  const h = String(hostname || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h === "metadata.google.internal" || h.endsWith(".local") || h.endsWith(".internal")) {
    throw new Error("Hôte privé ou réservé bloqué");
  }
  if (net.isIP(h)) {
    if (isPrivateOrLoopbackIp(h)) throw new Error("Adresse IP privée/loopback bloquée");
    return;
  }
  const addrs = await dns.promises.lookup(h, { all: true });
  if (!addrs || !addrs.length) throw new Error("Résolution DNS impossible");
  for (const a of addrs) {
    if (isPrivateOrLoopbackIp(a.address)) throw new Error("Hôte résolu vers une IP privée/loopback bloqué");
  }
}

function purgeUserSecTokens(username, action){
  const uk = String(username || "").trim().toLowerCase();
  if (!uk || !Array.isArray(accDb.secTokens)) return;
  accDb.secTokens = accDb.secTokens.filter(t => t && !(String(t.u || "").toLowerCase() === uk && (!action || t.act === action)));
}

function createServerSecToken(action, acc, ttlMs){
  accDb.secTokens = Array.isArray(accDb.secTokens) ? accDb.secTokens : [];
  const now = Date.now();
  const uk = acc.username.toLowerCase();
  // Purge des jetons expirés/utilisés et des anciens jetons de même action pour ce compte
  accDb.secTokens = accDb.secTokens.filter(t => t && t.exp > now && !t.used && !(String(t.u || "").toLowerCase() === uk && t.act === action));
  const rawToken = "srv112_" + crypto.randomBytes(32).toString("hex");
  accDb.secTokens.push({
    th: sha256Hex(rawToken),
    act: action,
    u: uk,
    e: acc.email || "",
    c: Number(acc.created) || 0,
    at: now,
    exp: now + (ttlMs || 3600000),
    used: false
  });
  if (accDb.secTokens.length > 1000) accDb.secTokens.splice(0, accDb.secTokens.length - 1000);
  saveAcc();
  return rawToken;
}

function verifyServerSecToken(action, rawToken, consume){
  const tok = String(rawToken || "").trim();
  if (!tok) return { ok: false, error: "Lien de sécurité manquant ou invalide." };
  accDb.secTokens = Array.isArray(accDb.secTokens) ? accDb.secTokens : [];
  const now = Date.now();
  const th = sha256Hex(tok);
  const entry = accDb.secTokens.find(t => t && t.th === th);
  if (!entry) return { ok: false, error: "Ce lien de sécurité est invalide ou introuvable." };
  if (entry.used) return { ok: false, error: "Ce lien de sécurité à usage unique a déjà été utilisé." };
  if (entry.exp < now) return { ok: false, error: "Ce lien sécurisé a expiré. Veuillez effectuer une nouvelle demande." };
  if (action && entry.act !== action) return { ok: false, error: "Type de jeton de sécurité non concordant." };
  const acc = accFind(entry.u);
  if (!acc) return { ok: false, error: "Compte opérateur introuvable." };
  if (entry.c && Number(acc.created) && Number(entry.c) !== Number(acc.created)) {
    return { ok: false, error: "Ce lien de sécurité ne correspond plus à ce compte." };
  }
  if (entry.e && acc.email && String(entry.e).toLowerCase() !== String(acc.email).toLowerCase()) {
    return { ok: false, error: "Ce lien de sécurité ne correspond plus à l'adresse email actuelle." };
  }
  if (consume) {
    entry.used = true;
    entry.usedAt = now;
    saveAcc();
  }
  return { ok: true, account: acc, entry };
}

function encodeRfc2047(str){
  const s = String(str || "");
  if (/^[\x20-\x7E]*$/.test(s)) return s;
  return "=?UTF-8?B?" + Buffer.from(s, "utf8").toString("base64") + "?=";
}

function wrapBase64Mime(str){
  const b64 = Buffer.from(String(str || ""), "utf8").toString("base64");
  return b64.replace(/(.{76})/g, "$1\r\n");
}

function buildMimeEmail({ fromEmail, fromName, to, subject, textBody, htmlBody, heloHost, headers }){
  const boundary = "----=_Part_FR112_" + crypto.randomBytes(12).toString("hex");
  const msgId = `<${Date.now()}.${crypto.randomBytes(8).toString("hex")}@${heloHost || DEFAULT_HELO_HOST}>`;
  const dateStr = new Date().toUTCString();
  const cleanTo = String(to || "").replace(/[\r\n<>]/g, "").trim();
  const cleanFrom = String(fromEmail || DEFAULT_FROM_EMAIL).replace(/[\r\n<>]/g, "").trim();
  const footerNoteTxt = `\n\n------------------------------------------------------------------------\nNOTE : Cet email est envoyé automatiquement par ${cleanFrom}.\nCette adresse d'expédition ne reçoit aucun email : merci de ne pas y répondre.`;
  const footerNoteHtml = `<div style="margin-top:18px;padding-top:12px;border-top:1px solid #1e3a5f;font-size:11px;color:#94a3b8;line-height:1.45">📭 <b>Adresse d'émission uniquement :</b> cet email automatique est expédié par <code>${escHtmlSrv(cleanFrom)}</code>. Cette boîte ne reçoit aucun message entrant, merci de ne pas y répondre.</div>`;

  const fullText = String(textBody || "") + footerNoteTxt;
  const fullHtml = String(htmlBody || `<pre>${escHtmlSrv(String(textBody || ""))}</pre>`) + footerNoteHtml;
  const extraHdrs = Array.isArray(headers)
    ? headers.map(h => String(h || "").replace(/[\r\n]+/g, " ").trim()).filter(Boolean)
    : [];

  const lines = [
    `From: ${encodeRfc2047(fromName || DEFAULT_FROM_NAME)} <${cleanFrom}>`,
    `To: <${cleanTo}>`,
    `Reply-To: ${encodeRfc2047("Ne pas répondre - First Responder 112")} <${cleanFrom}>`,
    `Subject: ${encodeRfc2047(subject)}`,
    `Date: ${dateStr}`,
    `Message-ID: ${msgId}`,
    `MIME-Version: 1.0`,
    `Auto-Submitted: auto-generated`,
    `X-Auto-Response-Suppress: All`,
    `Precedence: bulk`,
    `X-Mailer: FirstResponder112-France-SMTP/2.0`,
    ...extraHdrs,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ``,
    `--${boundary}`,
    `Content-Type: text/plain; charset=UTF-8`,
    `Content-Transfer-Encoding: base64`,
    ``,
    wrapBase64Mime(fullText),
    ``,
    `--${boundary}`,
    `Content-Type: text/html; charset=UTF-8`,
    `Content-Transfer-Encoding: base64`,
    ``,
    wrapBase64Mime(fullHtml),
    ``,
    `--${boundary}--`,
    ``
  ];
  return lines.join("\r\n");
}

function smtpSendSocket({ host, port, secure, starttls, allowInsecureTls, user, pass, helo, from, to, rawMime, timeoutMs }){
  return new Promise((resolve, reject) => {
    let sock = null;
    let settled = false;
    let buf = "";
    let waiting = null;
    const pendingLines = [];
    const ms = timeoutMs || 12000;
    const timer = setTimeout(() => {
      finish(new Error(`Délai SMTP dépassé (${host}:${port})`));
    }, ms);

    function finish(err, res){
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { if (sock) sock.destroy(); } catch (e) {}
      if (err) reject(err); else resolve(res);
    }

    function deliverLine(l){
      if (!waiting) {
        if (pendingLines.length < 100) pendingLines.push(l);
        return false;
      }
      waiting.lines.push(l);
      if (waiting.lines.length > 100) {
        finish(new Error("Réponse SMTP trop volumineuse"));
        return true;
      }
      if (/^\d{3} /.test(l)) {
        const w = waiting;
        waiting = null;
        w.cb(Number(l.slice(0, 3)), w.lines.join("\n"));
        return true;
      }
      return false;
    }

    function drainPending(){
      while (waiting && pendingLines.length) {
        const l = pendingLines.shift();
        if (deliverLine(l)) break;
      }
    }

    function onData(chunk){
      buf += chunk.toString("utf8");
      if (buf.length > 16384) {
        finish(new Error("Ligne SMTP trop longue"));
        return;
      }
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const l of lines) {
        if (settled) break;
        deliverLine(l);
      }
    }

    function readResp(){
      return new Promise((res) => {
        waiting = {
          lines: [],
          cb(code, text) { res({ code, text }); }
        };
        drainPending();
      });
    }

    function writeCmd(cmd){
      sock.write(cmd + "\r\n");
      return readResp();
    }

    function attachListeners(s){
      s.on("data", onData);
      s.on("error", err => finish(err));
      s.on("close", () => { if (!settled) finish(new Error(`Connexion SMTP fermée prématurément par ${host}:${port}`)); });
    }

    async function runSession(){
      try {
        const greet = await readResp();
        if (greet.code !== 220) throw new Error(`Salutation SMTP invalide (${greet.code}) : ${greet.text}`);

        let ehlo = await writeCmd(`EHLO ${helo || DEFAULT_HELO_HOST}`);
        if (ehlo.code !== 250) {
          ehlo = await writeCmd(`HELO ${helo || DEFAULT_HELO_HOST}`);
          if (ehlo.code !== 250) throw new Error(`EHLO/HELO refusé (${ehlo.code}) : ${ehlo.text}`);
        }

        if (!secure && starttls !== false && /STARTTLS/i.test(ehlo.text)) {
          const st = await writeCmd("STARTTLS");
          if (st.code === 220) {
            const plainSock = sock;
            plainSock.removeAllListeners("data");
            plainSock.removeAllListeners("close");
            plainSock.removeAllListeners("error");
            plainSock.on("error", err => finish(err));
            sock = await new Promise((resTls, rejTls) => {
              const tlsSock = tls.connect({ socket: plainSock, servername: host, rejectUnauthorized: !allowInsecureTls }, () => {
                plainSock.removeAllListeners("error");
                resTls(tlsSock);
              });
              sock = tlsSock;
              tlsSock.once("error", err => {
                plainSock.removeAllListeners("error");
                rejTls(err);
              });
            });
            buf = "";
            pendingLines.length = 0;
            attachListeners(sock);
            ehlo = await writeCmd(`EHLO ${helo || DEFAULT_HELO_HOST}`);
            if (ehlo.code !== 250) throw new Error(`EHLO post-STARTTLS refusé (${ehlo.code})`);
          }
        }

        if (user && pass) {
          const authStart = await writeCmd("AUTH LOGIN");
          if (authStart.code !== 334) throw new Error(`AUTH LOGIN refusé (${authStart.code}) : ${authStart.text}`);
          const uResp = await writeCmd(Buffer.from(String(user), "utf8").toString("base64"));
          if (uResp.code !== 334) throw new Error(`Identifiant SMTP refusé (${uResp.code})`);
          const pResp = await writeCmd(Buffer.from(String(pass), "utf8").toString("base64"));
          if (pResp.code !== 235) throw new Error(`Mot de passe SMTP refusé (${pResp.code}) : ${pResp.text}`);
        }

        const mf = await writeCmd(`MAIL FROM:<${from}>`);
        if (mf.code !== 250) throw new Error(`MAIL FROM refusé (${mf.code}) : ${mf.text}`);

        const rt = await writeCmd(`RCPT TO:<${to}>`);
        if (rt.code !== 250 && rt.code !== 251) throw new Error(`RCPT TO refusé (${rt.code}) : ${rt.text}`);

        const dt = await writeCmd("DATA");
        if (dt.code !== 354) throw new Error(`DATA refusé (${dt.code}) : ${dt.text}`);

        const stuffed = String(rawMime).replace(/\r?\n\./g, "\r\n..");
        const endData = await writeCmd(stuffed + "\r\n.");
        if (endData.code !== 250) throw new Error(`Message rejeté après DATA (${endData.code}) : ${endData.text}`);

        try { sock.write("QUIT\r\n"); } catch (e) {}
        finish(null, { ok: true, host, port, response: endData.text });
      } catch (err) {
        finish(err);
      }
    }

    try {
      if (secure) {
        sock = tls.connect({ host, port, servername: host, rejectUnauthorized: !allowInsecureTls });
      } else {
        sock = net.createConnection({ host, port });
      }
      attachListeners(sock);
      runSession();
    } catch (e) {
      finish(e);
    }
  });
}

function sendmailPipe({ from, rawMime }){
  return new Promise((resolve, reject) => {
    const bin = "/usr/sbin/sendmail";
    if (!fs.existsSync(bin)) return reject(new Error("/usr/sbin/sendmail non installé"));
    const child = execFile(bin, ["-t", "-i", "-f", from], { timeout: 10000 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve({ ok: true, method: "sendmail-local" });
    });
    if (child.stdin) {
      child.stdin.on("error", () => {});
      child.stdin.write(rawMime);
      child.stdin.end();
    }
  });
}

async function sendSystemEmailServer({ to, username, subject, textBody, htmlBody, link, action, headers }){
  const cleanTo = String(to || "").trim();
  if (!cleanTo || !cleanTo.includes("@") || cleanTo.endsWith("@local.invalid")) {
    return { ok: false, method: "skipped", error: "Adresse email non routable" };
  }
  const fromEmail = smtpCfg.fromEmail || DEFAULT_FROM_EMAIL;
  const fromName = smtpCfg.fromName || DEFAULT_FROM_NAME;
  const heloHost = smtpCfg.heloHost || DEFAULT_HELO_HOST;
  const rawMime = buildMimeEmail({ fromEmail, fromName, to: cleanTo, subject, textBody, htmlBody, heloHost, headers });

  const errors = [];
  const mode = smtpCfg.mode || "auto";

  // 1. Relais SMTP explicite (si configuré)
  if ((mode === "relay" || mode === "auto") && smtpCfg.relayHost) {
    try {
      const rHost = String(smtpCfg.relayHost || "").trim();
      if (rHost !== "127.0.0.1" && rHost.toLowerCase() !== "localhost") {
        await assertPublicHost(rHost);
      }
      const rPort = +smtpCfg.relayPort || 587;
      const r = await smtpSendSocket({
        host: rHost,
        port: rPort,
        secure: rPort === 465 || !!smtpCfg.relaySecure,
        starttls: rPort !== 465,
        user: smtpCfg.relayUser || "",
        pass: smtpCfg.relayPass || "",
        helo: heloHost,
        from: fromEmail,
        to: cleanTo,
        rawMime,
        timeoutMs: 12000
      });
      return { ok: true, method: `smtp-relay (${rHost}:${rPort})`, detail: r.response };
    } catch (e) {
      errors.push(`Relais SMTP (${smtpCfg.relayHost}): ${e.message}`);
      if (mode === "relay") return { ok: false, method: "relay", error: errors.join(" | ") };
    }
  }

  // 2. Serveur SMTP Postfix local sur la VM/CT 101 (127.0.0.1:25 ou /usr/sbin/sendmail)
  if (mode === "auto" || mode === "local") {
    const localPort = +smtpCfg.localPort || 25;
    try {
      const r = await smtpSendSocket({
        host: "127.0.0.1",
        port: localPort,
        secure: false,
        starttls: false,
        helo: heloHost,
        from: fromEmail,
        to: cleanTo,
        rawMime,
        timeoutMs: 6000
      });
      return { ok: true, method: `postfix-local (127.0.0.1:${localPort})`, detail: r.response };
    } catch (e) {
      errors.push(`SMTP local 127.0.0.1:${localPort}: ${e.message}`);
    }
    try {
      await sendmailPipe({ from: fromEmail, rawMime });
      return { ok: true, method: "sendmail-local (/usr/sbin/sendmail)", detail: "Queued via local sendmail" };
    } catch (e) {
      errors.push(`Sendmail: ${e.message}`);
      if (mode === "local") return { ok: false, method: "local", error: errors.join(" | ") };
    }
  }

  // 3. Livraison directe aux serveurs MX du destinataire (sans Postfix)
  if (mode === "auto" || mode === "direct") {
    try {
      const domain = cleanTo.split("@")[1];
      const mxRecords = await dns.promises.resolveMx(domain);
      mxRecords.sort((a, b) => a.priority - b.priority);
      for (const mx of mxRecords.slice(0, 3)) {
        try {
          await assertPublicHost(mx.exchange);
          const r = await smtpSendSocket({
            host: mx.exchange,
            port: 25,
            secure: false,
            starttls: true,
            allowInsecureTls: false,
            helo: heloHost,
            from: fromEmail,
            to: cleanTo,
            rawMime,
            timeoutMs: 10000
          });
          return { ok: true, method: `direct-mx (${mx.exchange}:25)`, detail: r.response };
        } catch (mxErr) {
          errors.push(`MX ${mx.exchange}:25: ${mxErr.message}`);
        }
      }
    } catch (dnsErr) {
      errors.push(`DNS MX: ${dnsErr.message}`);
    }
  }

  // 4. Repli Webhook HTTP (si configuré)
  if (smtpCfg.webhookUrl && /^https?:\/\//i.test(smtpCfg.webhookUrl)) {
    try {
      const whUrl = new URL(smtpCfg.webhookUrl);
      await assertPublicHost(whUrl.hostname);
      const r = await fetch(smtpCfg.webhookUrl, {
        method: "POST",
        redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: fromEmail, to: cleanTo, username, subject, text: textBody, html: htmlBody, link, action }),
        signal: AbortSignal.timeout(8000)
      });
      if (r.ok) return { ok: true, method: "webhook", detail: `HTTP ${r.status}` };
      errors.push(`Webhook HTTP ${r.status}`);
    } catch (wErr) {
      errors.push(`Webhook: ${wErr.message}`);
    }
  }

  return { ok: false, method: "failed", error: errors.join(" ; ") || "Aucun transport SMTP disponible" };
}

function buildAccountEmailContent(action, acc, rawToken){
  const baseUrl = (smtpCfg.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/+$/, "") + "/";
  const link = `${baseUrl}?action=${encodeURIComponent(action)}&token=${encodeURIComponent(rawToken)}`;
  const escUser = escHtmlSrv(acc.username);
  const escRole = escHtmlSrv(acc.role);
  const escRank = escHtmlSrv(acc.rank);
  const escLink = escHtmlSrv(link);
  if (action === "confirm_email") {
    const subject = `[First Responder 112] Confirmation de votre compte opérateur (${acc.username})`;
    const textBody =
`Bonjour ${acc.username},

Bienvenue sur le simulateur opérationnel First Responder 112 France (Régulation 18/112 · SAMU 15 · Police/Gendarmerie 17 · Cellule de Crise Préfet).

Votre compte opérateur a été enregistré sur le serveur :
- Identifiant : ${acc.username}
- Fonction : ${acc.role} (${acc.rank})

Pour confirmer la validité de votre adresse email et certifier votre compte (valable 24 heures) :
${link}

À très bientôt en salle de régulation !`;
    const htmlBody = `
      <div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;background:#061428;color:#f1f5f9;padding:24px;border-radius:10px;border:1px solid #1e3a5f;max-width:600px;margin:0 auto;line-height:1.6">
        <h3 style="color:#38bdf8;margin:0 0 12px 0">Bienvenue sur First Responder 112 France</h3>
        <p style="color:#f1f5f9;margin:0 0 10px 0">Bonjour <b style="color:#ffffff">${escUser}</b>,</p>
        <p style="color:#cbd5e1;margin:0 0 12px 0">Votre compte opérateur a été créé avec succès sur le serveur officiel 18/112, SAMU 15, Police/Gendarmerie 17 &amp; Cellule de Crise.</p>
        <div style="background:#0a2240;border-left:4px solid #38bdf8;padding:12px 16px;border-radius:6px;margin:14px 0;color:#f1f5f9">
          <p style="margin:0;color:#f1f5f9"><b>Identifiant :</b> ${escUser}</p>
          <p style="margin:4px 0 0;color:#f1f5f9"><b>Fonction :</b> ${escRole} (${escRank})</p>
        </div>
        <p style="color:#cbd5e1;margin:0 0 14px 0">Pour certifier votre adresse email, cliquez sur le bouton sécurisé ci-dessous :</p>
        <div style="text-align:center;margin:20px 0">
          <a href="${escLink}" style="background:#0284c7;color:#ffffff;font-weight:700;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block">✅ Confirmer mon adresse email</a>
        </div>
        <p style="font-size:12px;color:#94a3b8;margin:14px 0 0 0">Lien valable 24 heures :<br><a href="${escLink}" style="color:#60a5fa;word-break:break-all">${escLink}</a></p>
      </div>`;
    return { subject, textBody, htmlBody, link };
  }
  const subject = `[First Responder 112] Réinitialisation de votre mot de passe (${acc.username})`;
  const textBody =
`Bonjour ${acc.username},

Une demande de réinitialisation de mot de passe a été effectuée pour votre compte opérateur sur First Responder 112 France.

Pour choisir un nouveau mot de passe en toute sécurité, cliquez sur ce lien unique (valable 1 heure) :
${link}

Si vous n'êtes pas à l'origine de cette demande, ignorez simplement ce message : votre mot de passe actuel reste inchangé.`;
  const htmlBody = `
    <div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;background:#061428;color:#f1f5f9;padding:24px;border-radius:10px;border:1px solid #1e3a5f;max-width:600px;margin:0 auto;line-height:1.6">
      <h3 style="color:#fbbf24;margin:0 0 12px 0">Réinitialisation de votre mot de passe</h3>
      <p style="color:#f1f5f9;margin:0 0 10px 0">Bonjour <b style="color:#ffffff">${escUser}</b>,</p>
      <p style="color:#cbd5e1;margin:0 0 12px 0">Une demande de réinitialisation de mot de passe a été reçue pour votre compte sur <b>First Responder 112 France</b>.</p>
      <div style="text-align:center;margin:20px 0">
        <a href="${escLink}" style="background:#f59e0b;color:#0b1a30;font-weight:700;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block">🔒 Choisir un nouveau mot de passe</a>
      </div>
      <p style="font-size:12px;color:#94a3b8;margin:14px 0 0 0">Ce lien à usage unique est valable <b>1 heure</b> :<br><a href="${escLink}" style="color:#60a5fa;word-break:break-all">${escLink}</a></p>
    </div>`;
  return { subject, textBody, htmlBody, link };
}

async function notifyAdminsNewAccount(acc, opts){
  opts = opts || {};
  if (!acc || !acc.username) return [];
  const baseUrl = (smtpCfg.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/+$/, "") + "/";
  const admins = [];
  const seenEmails = new Set();
  for (const a of (accDb.accounts || [])) {
    if (!a || !a.isAdmin || !a.email || !a.email.includes("@") || a.email.endsWith("@local.invalid")) continue;
    if (a.username.toLowerCase() === acc.username.toLowerCase()) continue;
    const ek = a.email.trim().toLowerCase();
    if (seenEmails.has(ek)) continue;
    seenEmails.add(ek);
    admins.push(a);
  }
  if (!admins.length) return [];
  const createdStr = new Date(acc.created || Date.now()).toLocaleString("fr-FR");
  const modeStr = opts.byAdmin
    ? `Créé depuis l'administration${opts.createdBy ? " par " + opts.createdBy : ""}`
    : "Inscription directe sur le simulateur";
  const subject = `[First Responder 112] Nouveau compte créé : ${acc.username}`;
  const textBody =
`Bonjour Administrateur,

Un nouveau compte opérateur vient d'être créé sur First Responder 112 France :
- Pseudo : ${acc.username}
- Email : ${acc.email || "Non renseigné"}
- Rôle / Grade : ${acc.role} (${acc.rank || "Caporal"})${acc.isAdmin ? " · Droits Administrateur" : ""}
- Mode : ${modeStr}
- Date d'inscription : ${createdStr}
- Total comptes enregistrés : ${(accDb.accounts || []).length}

Superviser les comptes et réglages : ${baseUrl}`;
  const htmlBody = `
    <div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;background:#061428;color:#f1f5f9;padding:24px;border-radius:10px;border:1px solid #1e3a5f;max-width:600px;margin:0 auto;line-height:1.6">
      <h3 style="color:#38bdf8;margin:0 0 12px 0">🆕 Nouveau compte créé — First Responder 112 France</h3>
      <p style="color:#cbd5e1;margin:0 0 12px 0">Un nouvel opérateur vient de rejoindre le serveur de régulation :</p>
      <div style="background:#0a2240;border-left:4px solid #22c55e;padding:12px 16px;border-radius:6px;margin:14px 0;color:#f1f5f9">
        <p style="margin:0;color:#f1f5f9"><b>Pseudo :</b> ${escHtmlSrv(acc.username)}</p>
        <p style="margin:4px 0 0;color:#f1f5f9"><b>Email :</b> ${escHtmlSrv(acc.email || "Non renseigné")}</p>
        <p style="margin:4px 0 0;color:#f1f5f9"><b>Rôle &amp; Grade :</b> ${escHtmlSrv(acc.role)} (${escHtmlSrv(acc.rank || "Caporal")})${acc.isAdmin ? " · 👑 Admin" : ""}</p>
        <p style="margin:4px 0 0;color:#93c5fd"><b>Origine :</b> ${escHtmlSrv(modeStr)}</p>
        <p style="margin:4px 0 0;color:#94a3b8;font-size:12px"><b>Inscrit le :</b> ${escHtmlSrv(createdStr)} · <b>Total serveur :</b> ${(accDb.accounts || []).length} compte(s)</p>
      </div>
      <div style="text-align:center;margin:18px 0 6px">
        <a href="${baseUrl}" style="background:#0284c7;color:#ffffff;font-weight:700;padding:10px 22px;border-radius:6px;text-decoration:none;display:inline-block">👥 Ouvrir First Responder 112</a>
      </div>
    </div>`;
  const results = [];
  for (const adm of admins) {
    try {
      const r = await sendSystemEmailServer({
        to: adm.email,
        username: adm.username,
        subject,
        textBody,
        htmlBody,
        link: baseUrl,
        action: "admin_new_account"
      });
      results.push(Object.assign({ to: adm.email }, r));
    } catch (e) {
      results.push({ to: adm.email, ok: false, error: e.message });
    }
  }
  return results;
}

async function diagnoseSmtpServer(){
  const localPort = +smtpCfg.localPort || 25;
  const localPostfix = await new Promise(res => {
    const s = net.createConnection({ host: "127.0.0.1", port: localPort });
    const t = setTimeout(() => { s.destroy(); res(false); }, 1500);
    s.once("connect", () => { clearTimeout(t); s.destroy(); res(true); });
    s.once("error", () => { clearTimeout(t); res(false); });
  });
  const sendmailBin = fs.existsSync("/usr/sbin/sendmail");
  let spfOk = false, dmarcOk = false, dkimOk = false;
  try {
    const txts = await dns.promises.resolveTxt("gulehome.fr");
    spfOk = txts.some(r => r.join("").includes("v=spf1"));
  } catch (e) {}
  try {
    const dm = await dns.promises.resolveTxt("_dmarc.gulehome.fr");
    dmarcOk = dm.some(r => r.join("").includes("v=DMARC1"));
  } catch (e) {}
  try {
    const dk = await dns.promises.resolveTxt("fr112._domainkey.gulehome.fr");
    dkimOk = dk.some(r => r.join("").includes("v=DKIM1"));
  } catch (e) {}
  return {
    fromEmail: smtpCfg.fromEmail || DEFAULT_FROM_EMAIL,
    heloHost: smtpCfg.heloHost || DEFAULT_HELO_HOST,
    mode: smtpCfg.mode || "auto",
    localPostfix,
    localPort,
    sendmailBin,
    relayConfigured: !!smtpCfg.relayHost,
    relayHost: smtpCfg.relayHost || "",
    relayPort: smtpCfg.relayPort || 587,
    relayUser: smtpCfg.relayUser || "",
    webhookUrl: smtpCfg.webhookUrl || "",
    dns: { spfOk, dkimOk, dmarcOk }
  };
}

// =========================================================================
// BULLETIN DES MISES À JOUR & DIFFUSION EMAIL AUX JOUEURS INSCRITS (v2.4)
// =========================================================================
const NEWSLETTER_FILE = process.env.NEWSLETTER_FILE || path.join(path.dirname(DATA_FILE), "newsletter.json");
const NEWSLETTER_BAK_FILE = NEWSLETTER_FILE + ".bak";

function loadNewsletterCfg(){
  const def = {
    autoSendOnUpdate: true,
    audience: "all_valid", // "all_valid" | "verified"
    unsubSecret: "",
    sentVersions: Object.create(null),
    history: []
  };
  for (const p of [NEWSLETTER_FILE, NEWSLETTER_BAK_FILE]) {
    try {
      const j = JSON.parse(fs.readFileSync(p, "utf8"));
      if (j && typeof j === "object") {
        const sv = Object.create(null);
        if (j.sentVersions && typeof j.sentVersions === "object") {
          for (const k of Object.keys(j.sentVersions)) {
            if (/^[0-9A-Za-z._-]{1,24}$/.test(k) && k !== "__proto__" && k !== "constructor" && k !== "prototype") {
              sv[k] = j.sentVersions[k];
            }
          }
        }
        return {
          autoSendOnUpdate: j.autoSendOnUpdate === undefined ? true : !!j.autoSendOnUpdate,
          audience: j.audience === "verified" ? "verified" : "all_valid",
          unsubSecret: String(j.unsubSecret || ""),
          sentVersions: sv,
          history: Array.isArray(j.history) ? j.history.slice(0, 30) : []
        };
      }
    } catch (e) {}
  }
  return def;
}
let nlCfg = loadNewsletterCfg();
function writeNewsletterCfg(){
  const raw = JSON.stringify(nlCfg, null, 2);
  try {
    fs.mkdirSync(path.dirname(NEWSLETTER_FILE), { recursive: true });
    fs.writeFileSync(NEWSLETTER_FILE + ".tmp", raw, { mode: 0o600 });
    fs.renameSync(NEWSLETTER_FILE + ".tmp", NEWSLETTER_FILE);
    try { fs.writeFileSync(NEWSLETTER_BAK_FILE, raw, { mode: 0o600 }); } catch (e) {}
  } catch (e) {
    try { fs.writeFileSync(NEWSLETTER_FILE, raw, { mode: 0o600 }); } catch (e2) {}
  }
}
function ensureUnsubSecret(){
  if (!nlCfg.unsubSecret) {
    nlCfg.unsubSecret = crypto.randomBytes(24).toString("hex");
    writeNewsletterCfg();
  }
  return nlCfg.unsubSecret;
}
const toB64Url = buf => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64Url = s => {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  return Buffer.from(String(s || "").replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
};
function createUnsubToken(acc){
  const secret = ensureUnsubSecret();
  const bodyB64 = toB64Url(JSON.stringify({ u: acc.username.toLowerCase(), t: Date.now() }));
  const sig = toB64Url(crypto.createHmac("sha256", secret).update(bodyB64).digest());
  return `unsub112_${bodyB64}.${sig}`;
}
function verifyUnsubToken(rawToken){
  const tok = String(rawToken || "").trim();
  if (!tok.startsWith("unsub112_")) return { ok: false, error: "Lien de désinscription non reconnu." };
  const dot = tok.indexOf(".");
  if (dot < 10) return { ok: false, error: "Jeton de désinscription invalide." };
  const bodyB64 = tok.slice(9, dot);
  const sigB64 = tok.slice(dot + 1);
  const secret = ensureUnsubSecret();
  const expectedSig = toB64Url(crypto.createHmac("sha256", secret).update(bodyB64).digest());
  if (!safeEq(sigB64, expectedSig)) {
    return { ok: false, error: "Signature de désinscription invalide." };
  }
  let payload;
  try { payload = JSON.parse(fromB64Url(bodyB64).toString("utf8")); } catch (e) {
    return { ok: false, error: "Contenu de désinscription corrompu." };
  }
  const acc = payload && payload.u ? accFind(payload.u) : null;
  if (!acc) return { ok: false, error: "Compte opérateur introuvable." };
  return { ok: true, account: acc };
}

function loadChangelogData(){
  const candidates = [
    process.env.CHANGELOG_FILE,
    path.join(__dirname, "changelog.json"),
    path.join(__dirname, "..", "changelog.json"),
    "/opt/fr112-sessions/changelog.json",
    "/var/www/html/changelog.json"
  ].filter(Boolean);
  for (const p of candidates) {
    try {
      const raw = JSON.parse(fs.readFileSync(p, "utf8"));
      if (raw && Array.isArray(raw.releases) && raw.releases.length) {
        const curVer = String(raw.currentVersion || raw.releases[0].version || "").trim();
        const curRel = raw.releases.find(r => String(r.version) === curVer) || raw.releases[0];
        return { source: p, currentVersion: curVer, currentRelease: curRel, releases: raw.releases };
      }
    } catch (e) {}
  }
  return {
    source: null,
    currentVersion: "2.13",
    currentRelease: {
      version: "2.13",
      date: new Date().toLocaleDateString("fr-FR"),
      title: "Mise à jour de First Responder 112 France",
      summary: "Une nouvelle version du simulateur vient d'être déployée.",
      highlights: []
    },
    releases: []
  };
}
function normalizeHighlights(raw){
  if (typeof raw === "string") {
    return raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 14).map(line => {
      const cleaned = line.replace(/^[\-\*•✅🚒📣]\s*/, "").trim();
      const sep = cleaned.indexOf(" : ");
      const colon = sep > 0 ? sep : cleaned.indexOf(":");
      if (colon > 2 && colon < 70) {
        return { title: cleaned.slice(0, colon).trim().slice(0, 120), desc: cleaned.slice(colon + (sep > 0 ? 3 : 1)).trim().slice(0, 600) };
      }
      return { title: cleaned.slice(0, 120), desc: "" };
    });
  }
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 14).map(item => {
    if (typeof item === "string") return { title: item.trim().slice(0, 120), desc: "" };
    if (item && typeof item === "object") {
      return {
        title: String(item.title || "").trim().slice(0, 120),
        desc: String(item.desc || item.description || "").trim().slice(0, 600)
      };
    }
    return null;
  }).filter(x => x && (x.title || x.desc));
}
function normalizeReleaseData(raw, fallbackData){
  const fb = (fallbackData && fallbackData.currentRelease) || {};
  const r = (raw && typeof raw === "object") ? raw : {};
  let ver = cleanName(r.version || fb.version || "6.9", 24) || "6.9";
  if (!/^[0-9A-Za-z._-]{1,24}$/.test(ver) || ver === "__proto__" || ver === "constructor" || ver === "prototype") {
    ver = (/^[0-9A-Za-z._-]{1,24}$/.test(String(fb.version || "")) ? String(fb.version) : "6.9");
  }
  const matchedFb = (fallbackData && Array.isArray(fallbackData.releases) && fallbackData.releases.find(x => String(x.version) === ver)) || fb;
  const date = cleanName(r.date || matchedFb.date || new Date().toLocaleDateString("fr-FR"), 24);
  const title = String(r.title || matchedFb.title || `Nouveautés BÊTA v${ver}`).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 160);
  const summary = String(r.summary !== undefined ? r.summary : (matchedFb.summary || "")).replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, 1500);
  const highlights = r.highlights !== undefined ? normalizeHighlights(r.highlights) : normalizeHighlights(matchedFb.highlights || []);
  return { version: ver, date, title, summary, highlights };
}

function isValidNewsletterEmail(email){
  const e = String(email || "").trim().toLowerCase();
  return !!(e && e.includes("@") && e.includes(".") && !e.endsWith("@local.invalid"));
}
function getNewsletterStats(){
  let totalAccounts = accDb.accounts.length, validEmails = 0, verifiedEmails = 0, subscribedValid = 0, subscribedVerified = 0;
  const seenAll = new Set(), seenVer = new Set();
  for (const a of accDb.accounts) {
    if (!isValidNewsletterEmail(a.email)) continue;
    const em = a.email.trim().toLowerCase();
    if (!seenAll.has(em)) {
      seenAll.add(em);
      validEmails++;
      if (a.notifyUpdates !== false) subscribedValid++;
    }
    if (a.emailVerified && !seenVer.has(em)) {
      seenVer.add(em);
      verifiedEmails++;
      if (a.notifyUpdates !== false) subscribedVerified++;
    }
  }
  return { totalAccounts, validEmails, verifiedEmails, subscribedValid, subscribedVerified };
}
function getNewsletterTargets(version, audience, force){
  const aud = audience === "verified" ? "verified" : "all_valid";
  const verEntry = nlCfg.sentVersions[version] || null;
  const sentMap = (verEntry && verEntry.recipients && typeof verEntry.recipients === "object") ? verEntry.recipients : {};
  const targets = [];
  const seenEmails = new Set();
  let skippedUnsub = 0, skippedUnverified = 0, skippedInvalid = 0, skippedAlreadySent = 0;
  for (const a of accDb.accounts) {
    if (!isValidNewsletterEmail(a.email)) { skippedInvalid++; continue; }
    const em = a.email.trim().toLowerCase();
    if (seenEmails.has(em)) continue;
    seenEmails.add(em);
    if (a.notifyUpdates === false) { skippedUnsub++; continue; }
    if (aud === "verified" && !a.emailVerified) { skippedUnverified++; continue; }
    const uKey = a.username.toLowerCase();
    if (!force && (sentMap[uKey] || a.lastNotifiedVersion === version)) {
      skippedAlreadySent++;
      continue;
    }
    targets.push(a);
  }
  return { targets, skippedUnsub, skippedUnverified, skippedInvalid, skippedAlreadySent };
}

function buildUpdateNewsletterEmail(release, acc, unsubUrl, apiUnsubUrl){
  const baseUrl = (smtpCfg.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/+$/, "") + "/";
  const playUrl = `${baseUrl}?utm_source=update_mail&utm_medium=email&utm_campaign=v${encodeURIComponent(release.version)}`;
  const verLabel = `BÊTA v${release.version}`;
  const subj = `[First Responder 112] 🎉 Nouveautés ${verLabel}${release.title ? " — " + release.title : ""}`;
  const uname = acc && acc.username ? acc.username : "Opérateur";
  const hlTxt = (release.highlights || []).map((h, i) =>
    `${i + 1}. ${h.title}${h.desc ? "\n   " + h.desc : ""}`
  ).join("\n\n");
  const textBody =
`Bonjour ${uname},

Une nouvelle mise à jour de First Responder 112 France est en ligne : ${verLabel}${release.date ? " (" + release.date + ")" : ""} !
${release.title ? "\n" + release.title + "\n" : ""}${release.summary ? "\n" + release.summary + "\n" : ""}
--- NOUVEAUTÉS PRINCIPALES ---
${hlTxt || "• Améliorations générales et corrections de stabilité."}

Accéder au simulateur (pensez à recharger avec Ctrl+F5 si besoin) :
${playUrl}

------------------------------------------------------------------------
Vous recevez cet email car vous êtes inscrit sur First Responder 112 France.
Pour ne plus recevoir les annonces de mise à jour (désinscription en 1 clic) :
${unsubUrl}`;

  const hlHtml = (release.highlights || []).map(h => `
      <div style="background:#0a2240;border-left:4px solid #38bdf8;padding:11px 14px;border-radius:6px;margin:0 0 10px 0">
        <div style="color:#f8fafc;font-weight:700;font-size:14px;margin:0 0 3px 0">🔹 ${escHtmlSrv(h.title || "Nouveauté")}</div>
        ${h.desc ? `<div style="color:#cbd5e1;font-size:13px;line-height:1.5;margin:0">${escHtmlSrv(h.desc)}</div>` : ""}
      </div>`).join("");

  const htmlBody = `
    <div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;background:#061428;color:#f1f5f9;padding:24px;border-radius:10px;border:1px solid #1e3a5f;max-width:620px;margin:0 auto;line-height:1.6">
      <div style="display:flex;align-items:center;gap:8px;margin:0 0 12px 0">
        <span style="display:inline-block;background:#0284c7;color:#ffffff;font-size:11px;font-weight:700;padding:3px 10px;border-radius:999px;letter-spacing:0.4px">🚒 MISE À JOUR ${escHtmlSrv(verLabel)}${release.date ? " · " + escHtmlSrv(release.date) : ""}</span>
      </div>
      <h2 style="color:#38bdf8;margin:0 0 8px 0;font-size:20px">${escHtmlSrv(release.title || ("Nouveautés " + verLabel))}</h2>
      <p style="color:#f1f5f9;margin:0 0 10px 0">Bonjour <b style="color:#ffffff">${escHtmlSrv(uname)}</b>,</p>
      <p style="color:#cbd5e1;margin:0 0 16px 0">${escHtmlSrv(release.summary || "Une nouvelle mise à jour vient d'être déployée sur First Responder 112 France.")}</p>
      ${hlHtml || `<div style="background:#0a2240;border-left:4px solid #38bdf8;padding:11px 14px;border-radius:6px;margin:0 0 12px 0;color:#cbd5e1">Nouveautés et améliorations générales de la salle de régulation.</div>`}
      <div style="text-align:center;margin:22px 0 14px 0">
        <a href="${escHtmlSrv(playUrl)}" style="background:#0284c7;color:#ffffff;font-weight:700;padding:12px 26px;border-radius:6px;text-decoration:none;display:inline-block;font-size:14px">🚨 Lancer ${escHtmlSrv(verLabel)}</a>
      </div>
      <p style="font-size:11.5px;color:#94a3b8;margin:12px 0 0 0;text-align:center">
        Astuce : si l'ancien numéro de version reste visible dans votre navigateur, actualisez avec <b>Ctrl + F5</b>.<br>
        Vous ne souhaitez plus recevoir les notes de mise à jour ? <a href="${escHtmlSrv(unsubUrl)}" style="color:#60a5fa;text-decoration:underline">Me désabonner en 1 clic</a>
      </p>
    </div>`;

  const headers = [];
  if (apiUnsubUrl || unsubUrl) {
    const listTarget = apiUnsubUrl || unsubUrl;
    headers.push(`List-Unsubscribe: <${listTarget}>`);
    if (apiUnsubUrl) headers.push(`List-Unsubscribe-Post: List-Unsubscribe=One-Click`);
  }
  return { subject: subj, textBody, htmlBody, link: playUrl, headers };
}

let newsletterJob = {
  id: null,
  version: "",
  title: "",
  audience: "all_valid",
  trigger: "manual",
  byUser: "",
  running: false,
  startedAt: 0,
  finishedAt: 0,
  total: 0,
  processed: 0,
  sent: 0,
  failed: 0,
  skipped: 0,
  lastMethod: "",
  errors: []
};
function publicNewsletterJob(){
  return Object.assign({}, newsletterJob, { errors: (newsletterJob.errors || []).slice(0, 10) });
}
function startNewsletterDispatch({ release, audience, force, trigger, byUser }){
  if (newsletterJob.running) return { ok: false, conflict: true, error: "Une diffusion des nouveautés est déjà en cours.", job: publicNewsletterJob() };
  const aud = audience === "verified" ? "verified" : "all_valid";
  const plan = getNewsletterTargets(release.version, aud, !!force);
  if (!plan.targets.length) {
    return {
      ok: true,
      started: false,
      reason: plan.skippedAlreadySent > 0 ? "deja_envoyee" : "aucun_destinataire",
      plan: { skippedUnsub: plan.skippedUnsub, skippedUnverified: plan.skippedUnverified, skippedInvalid: plan.skippedInvalid, skippedAlreadySent: plan.skippedAlreadySent },
      job: publicNewsletterJob()
    };
  }
  const skippedTotal = plan.skippedUnsub + plan.skippedUnverified + plan.skippedInvalid + plan.skippedAlreadySent;
  const baseUrl = (smtpCfg.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/+$/, "") + "/";
  const jobId = crypto.randomBytes(6).toString("hex");
  newsletterJob = {
    id: jobId,
    version: release.version,
    title: release.title,
    audience: aud,
    trigger: trigger || "manual",
    byUser: byUser || "admin",
    running: true,
    startedAt: Date.now(),
    finishedAt: 0,
    total: plan.targets.length,
    processed: 0,
    sent: 0,
    failed: 0,
    skipped: skippedTotal,
    lastMethod: "",
    errors: []
  };
  if (!/^[0-9A-Za-z._-]{1,24}$/.test(release.version) || ["__proto__", "constructor", "prototype"].includes(release.version)) {
    return { ok: false, error: "version_invalide", job: publicNewsletterJob() };
  }
  if (!Object.prototype.hasOwnProperty.call(nlCfg.sentVersions, release.version) || !nlCfg.sentVersions[release.version] || typeof nlCfg.sentVersions[release.version] !== "object") {
    nlCfg.sentVersions[release.version] = { version: release.version, title: release.title, at: Date.now(), sent: 0, failed: 0, skipped: skippedTotal, recipients: Object.create(null), trigger: trigger || "manual" };
  }
  const verEntry = nlCfg.sentVersions[release.version];
  verEntry.recipients = verEntry.recipients || Object.create(null);
  verEntry.title = release.title;
  verEntry.trigger = trigger || verEntry.trigger || "manual";

  const delayMs = process.env.FR112_MAIL_DELAY_MS !== undefined ? Math.max(0, +process.env.FR112_MAIL_DELAY_MS || 0) : 450;
  (async () => {
    try {
      for (let i = 0; i < plan.targets.length; i++) {
        const acc = plan.targets[i];
        const liveAcc = accFind(acc.username);
        if (!liveAcc || liveAcc.notifyUpdates === false) {
          newsletterJob.skipped++;
          newsletterJob.processed++;
          continue;
        }
        const unsubTok = createUnsubToken(liveAcc);
        const unsubUrl = `${baseUrl}?action=unsubscribe_updates&token=${encodeURIComponent(unsubTok)}`;
        const apiUnsubUrl = `${baseUrl}api/accounts/unsubscribe-updates?token=${encodeURIComponent(unsubTok)}`;
        const mail = buildUpdateNewsletterEmail(release, liveAcc, unsubUrl, apiUnsubUrl);
        let resMail;
        try {
          resMail = await sendSystemEmailServer({
            to: liveAcc.email,
            username: liveAcc.username,
            subject: mail.subject,
            textBody: mail.textBody,
            htmlBody: mail.htmlBody,
            link: mail.link,
            action: "update_newsletter",
            headers: mail.headers
          });
        } catch (err) {
          resMail = { ok: false, error: err && err.message ? err.message : "Erreur SMTP" };
        }
        newsletterJob.processed++;
        if (resMail && resMail.ok) {
          newsletterJob.sent++;
          newsletterJob.lastMethod = resMail.method || "smtp";
          verEntry.recipients[liveAcc.username.toLowerCase()] = Date.now();
          liveAcc.lastNotifiedVersion = release.version;
        } else {
          newsletterJob.failed++;
          newsletterJob.errors.push(`${liveAcc.username} (${maskEmailSrv(liveAcc.email)}) : ${(resMail && resMail.error) || "Échec"}`);
        }
        if ((i + 1) % 5 === 0) {
          verEntry.sent = Object.keys(verEntry.recipients).length;
          verEntry.at = Date.now();
          writeNewsletterCfg();
          saveAcc();
        }
        if (delayMs > 0 && i + 1 < plan.targets.length) {
          await new Promise(r => setTimeout(r, delayMs));
        }
      }
    } finally {
      newsletterJob.running = false;
      newsletterJob.finishedAt = Date.now();
      verEntry.at = newsletterJob.finishedAt;
      verEntry.sent = Object.keys(verEntry.recipients).length;
      verEntry.failed = newsletterJob.failed;
      verEntry.skipped = newsletterJob.skipped;
      nlCfg.history = Array.isArray(nlCfg.history) ? nlCfg.history : [];
      nlCfg.history.unshift({
        id: jobId,
        version: release.version,
        title: release.title,
        audience: aud,
        trigger: trigger || "manual",
        byUser: byUser || "admin",
        startedAt: newsletterJob.startedAt,
        finishedAt: newsletterJob.finishedAt,
        total: newsletterJob.total,
        sent: newsletterJob.sent,
        failed: newsletterJob.failed,
        skipped: newsletterJob.skipped
      });
      nlCfg.history = nlCfg.history.slice(0, 20);
      writeNewsletterCfg();
      saveAcc();
    }
  })().catch(err => {
    newsletterJob.running = false;
    console.error("newsletter dispatch fatal error:", err && err.message ? err.message : err);
  });
  return { ok: true, started: true, job: publicNewsletterJob() };
}

function triggerAutoUpdateNewsletter({ dryRun } = {}){
  if (!nlCfg.autoSendOnUpdate) {
    return { ok: true, triggered: false, reason: "auto_desactive" };
  }
  const cl = loadChangelogData();
  const rel = normalizeReleaseData(cl.currentRelease, cl);
  if (nlCfg.sentVersions[rel.version] && nlCfg.sentVersions[rel.version].sent > 0) {
    return { ok: true, triggered: false, version: rel.version, reason: "deja_envoyee", sentInfo: nlCfg.sentVersions[rel.version] };
  }
  if (dryRun) {
    const plan = getNewsletterTargets(rel.version, nlCfg.audience, false);
    return { ok: true, triggered: false, dryRun: true, version: rel.version, eligible: plan.targets.length };
  }
  const d = startNewsletterDispatch({ release: rel, audience: nlCfg.audience, force: false, trigger: "auto_deploy", byUser: "install.sh" });
  return Object.assign({ version: rel.version }, d);
}

async function handleAccounts(req, res, parts, reqUrl){
  const urlObj = reqUrl || new URL(req.url, "http://x");
  const ip = clientIp(req);
  const me = accFromReq(req);
  const masterAdmin = isAdmin(req);
  const asAdmin = masterAdmin || !!(me && me.isAdmin);
  const body = req.method === "GET" ? {} : await readBody(req);
  if (body && body._tooLarge) return send(res, 413, { error: "payload_trop_volumineux" });

  // GET /api/accounts  (admin) -> liste complète
  if (parts.length === 2 && req.method === "GET") {
    if (!asAdmin) return send(res, 403, { error: "admin_requis" });
    return send(res, 200, { accounts: accDb.accounts.slice().sort((a, b) => (a.created || 0) - (b.created || 0)).map(a => accView(a, true)) });
  }
const RESERVED_USERNAMES = new Set(["me", "login", "register", "logout", "admin", "newsletter", "smtp-config", "smtp-test", "verify-token", "reset-password", "confirm-email", "resend-confirmation", "unsubscribe-updates", "forgot-password", "anonyme", "anonymous", "system", "système", "operateur", "opérateur", "__proto__", "constructor", "prototype"]);
  // POST /api/accounts/register {username,email,pass,role,isAdmin?,migrate?,notifyUpdates?}
  if (parts[2] === "register" && req.method === "POST") {
    if (!asAdmin && !accRateOk(ip, 12)) return send(res, 429, { error: "trop_de_tentatives" });
    const username = cleanName(body.username, 32), email = cleanName(body.email, 120), pass = String(body.pass || "");
    const allowMigrate = asAdmin && !!body.migrate;
    if (username.length < 3) return send(res, 400, { error: "nom_trop_court" });
    if (RESERVED_USERNAMES.has(username.toLowerCase())) return send(res, 400, { error: "nom_reserve" });
    if (!isValidEmailSrv(email)) return send(res, 400, { error: "email_invalide" });
    if (pass.length < (allowMigrate ? 1 : 3)) return send(res, 400, { error: "mdp_trop_court" });
    if (pass.length > MAX_PASS_LEN) return send(res, 400, { error: "mdp_trop_long" });
    if (accFind(username)) return send(res, 409, { error: "nom_pris" });
    if (accFind(email)) return send(res, 409, { error: "email_pris" });
    const first = accDb.accounts.length === 0;
    // Droits admin : 1er compte du serveur ou création explicite par un administrateur authentifié
    const adm = first || (asAdmin && !!body.isAdmin);
    const cleanedRole = cleanName(body.role, 60);
    const safeRole = adm ? "Administrateur" : (cleanedRole && !/admin/i.test(cleanedRole) ? cleanedRole : "Opérateur CTA 18/112");
    const salt = crypto.randomBytes(12).toString("hex");
    const hashedPass = await hashPassAsync(pass, salt);
    const a = {
      username, email, salt, hash: hashedPass,
      role: safeRole,
      isAdmin: adm, rank: adm ? "Commandant" : "Caporal",
      handled: asAdmin ? Math.max(0, Math.min(100000, +body.handled || 0)) : 0,
      score: asAdmin ? Math.max(0, Math.min(10000000, +body.score || 0)) : 0,
      playTimeSec: asAdmin ? Math.max(0, Math.min(100000000, Math.round(+body.playTimeSec || 0))) : 0,
      notifyUpdates: body.notifyUpdates === undefined ? true : !!body.notifyUpdates,
      emailVerified: asAdmin ? !!body.emailVerified : false,
      created: (allowMigrate && +body.created) ? +body.created : Date.now(),
      createdBy: asAdmin ? ((me && me.username) || "admin") : null
    };
    if (asAdmin && body.rewards && typeof body.rewards === "object") a.rewards = sanitizeRewards(body.rewards, a);
    else a.rewards = sanitizeRewards(null, a);
    a.rank = rankOf(a);
    accDb.accounts.push(a);
    // Si c'est l'utilisateur lui-même qui s'inscrit, on lui ouvre une session
    const byAdminFlag = asAdmin && !!body.byAdmin;
    const self = !(me && me.username.toLowerCase() !== username.toLowerCase()) && !byAdminFlag;
    let token = null;
    if (self) { token = newToken(a); a.lastLogin = Date.now(); }
    saveAcc();
    let mailDispatched = false;
    let mailResult = null;
    let adminMailResults = null;
    let adminNotifiedCount = 0;
    const tasks = [];
    if (!allowMigrate && !a.emailVerified && a.email && !a.email.endsWith("@local.invalid")) {
      const confirmTok = createServerSecToken("confirm_email", a, 24 * 3600 * 1000);
      const content = buildAccountEmailContent("confirm_email", a, confirmTok);
      mailDispatched = true;
      tasks.push(sendSystemEmailServer({
        to: a.email,
        username: a.username,
        subject: content.subject,
        textBody: content.textBody,
        htmlBody: content.htmlBody,
        link: content.link,
        action: "confirm_email"
      }).catch(e => ({ ok: false, error: e.message })).then(r => { mailResult = r; }));
    }
    if (!allowMigrate) {
      tasks.push(notifyAdminsNewAccount(a, { byAdmin: byAdminFlag, createdBy: a.createdBy }).catch(() => []).then(resArr => {
        adminMailResults = resArr || [];
        adminNotifiedCount = adminMailResults.filter(x => x && x.ok).length;
      }));
    }
    if (body.waitForEmail && tasks.length) await Promise.all(tasks);
    const respMailResult = mailResult ? (asAdmin ? mailResult : { ok: !!mailResult.ok, method: (mailResult.method || "smtp").split(" ")[0] }) : null;
    return send(res, 201, {
      ok: true, token, account: accView(a, true), mailDispatched,
      mailResult: respMailResult,
      adminNotifiedCount,
      adminMailResults: asAdmin ? adminMailResults : undefined
    });
  }
  // POST /api/accounts/forgot-password {identifier}
  if (parts[2] === "forgot-password" && req.method === "POST") {
    if (!accRateOk("fp:" + ip, 10)) return send(res, 429, { error: "trop_de_tentatives" });
    const identifier = String(body.identifier || "").trim();
    if (!identifier) return send(res, 400, { error: "identifiant_requis" });
    const a = accFind(identifier);
    if (!a) return send(res, 404, { error: "compte_inconnu" });
    if (!a.email || !isValidEmailSrv(a.email) || a.email.endsWith("@local.invalid")) {
      return send(res, 400, { error: "email_invalide" });
    }
    const resetTok = createServerSecToken("reset_password", a, 3600 * 1000);
    const content = buildAccountEmailContent("reset_password", a, resetTok);
    const mailRes = await sendSystemEmailServer({
      to: a.email,
      username: a.username,
      subject: content.subject,
      textBody: content.textBody,
      htmlBody: content.htmlBody,
      link: content.link,
      action: "reset_password"
    });
    const resp = {
      ok: true,
      username: a.username,
      maskedEmail: maskEmailSrv(a.email),
      fromEmail: smtpCfg.fromEmail || DEFAULT_FROM_EMAIL,
      mailSent: !!mailRes.ok,
      mailMethod: asAdmin ? (mailRes.method || "smtp") : (mailRes.method || "smtp").split(" ")[0],
      mailError: mailRes.ok ? null : (asAdmin ? (mailRes.error || "Échec d'envoi SMTP") : "Échec d'envoi SMTP")
    };
    if (asAdmin) resp.adminResetLink = content.link;
    return send(res, 200, resp);
  }
  // POST /api/accounts/verify-token {action, token}
  if (parts[2] === "verify-token" && req.method === "POST") {
    if (!accRateOk("vt:" + ip, 30)) return send(res, 429, { error: "trop_de_tentatives" });
    const v = verifyServerSecToken(body.action || "", body.token || "", false);
    if (!v.ok) return send(res, 400, { ok: false, error: v.error });
    return send(res, 200, {
      ok: true,
      action: v.entry.act,
      username: v.account.username,
      maskedEmail: maskEmailSrv(v.account.email)
    });
  }
  // POST /api/accounts/reset-password {token, pass}
  if (parts[2] === "reset-password" && req.method === "POST") {
    if (!accRateOk("rp:" + ip, 15)) return send(res, 429, { error: "trop_de_tentatives" });
    const pass = String(body.pass || body.newPass || "");
    if (pass.length < 3) return send(res, 400, { error: "mdp_trop_court" });
    if (pass.length > MAX_PASS_LEN) return send(res, 400, { error: "mdp_trop_long" });
    const v = verifyServerSecToken("reset_password", body.token || "", true);
    if (!v.ok) return send(res, 400, { ok: false, error: v.error });
    const targetAcc = v.account;
    targetAcc.salt = crypto.randomBytes(12).toString("hex");
    targetAcc.hash = await hashPassAsync(pass, targetAcc.salt);
    targetAcc.emailVerified = true;
    targetAcc.lastLogin = Date.now();
    // Révoquer tous les anciens jetons de session et jetons de sécurité du compte
    revokeUserTokens(targetAcc.username);
    purgeUserSecTokens(targetAcc.username, "reset_password");
    const newSessionToken = newToken(targetAcc);
    saveAcc();
    return send(res, 200, { ok: true, token: newSessionToken, account: accView(targetAcc, true) });
  }
  // POST /api/accounts/confirm-email {token}
  if (parts[2] === "confirm-email" && req.method === "POST") {
    if (!accRateOk("ce:" + ip, 25)) return send(res, 429, { error: "trop_de_tentatives" });
    const v = verifyServerSecToken("confirm_email", body.token || "", true);
    if (!v.ok) return send(res, 400, { ok: false, error: v.error });
    v.account.emailVerified = true;
    purgeUserSecTokens(v.account.username, "confirm_email");
    saveAcc();
    return send(res, 200, { ok: true, account: accView(v.account, false) });
  }
  // POST /api/accounts/resend-confirmation {identifier?}
  if (parts[2] === "resend-confirmation" && req.method === "POST") {
    if (!accRateOk("rc:" + ip, 10)) return send(res, 429, { error: "trop_de_tentatives" });
    const targetAcc = me || accFind(body.identifier || "");
    if (!targetAcc) return send(res, 404, { error: "compte_inconnu" });
    if (targetAcc.emailVerified) {
      return send(res, 200, { ok: true, alreadyVerified: true, maskedEmail: maskEmailSrv(targetAcc.email), mailSent: false });
    }
    if (!targetAcc.email || !isValidEmailSrv(targetAcc.email)) return send(res, 400, { error: "email_invalide" });
    const confirmTok = createServerSecToken("confirm_email", targetAcc, 24 * 3600 * 1000);
    const content = buildAccountEmailContent("confirm_email", targetAcc, confirmTok);
    const mailRes = await sendSystemEmailServer({
      to: targetAcc.email,
      username: targetAcc.username,
      subject: content.subject,
      textBody: content.textBody,
      htmlBody: content.htmlBody,
      link: content.link,
      action: "confirm_email"
    });
    return send(res, 200, {
      ok: true,
      maskedEmail: maskEmailSrv(targetAcc.email),
      fromEmail: smtpCfg.fromEmail || DEFAULT_FROM_EMAIL,
      mailSent: !!mailRes.ok,
      mailMethod: asAdmin ? (mailRes.method || "smtp") : (mailRes.method || "smtp").split(" ")[0],
      mailError: mailRes.ok ? null : (asAdmin ? (mailRes.error || "Échec d'envoi SMTP") : "Échec d'envoi SMTP")
    });
  }
  // GET / PUT /api/accounts/smtp-config & POST /api/accounts/smtp-test (admin uniquement)
  if (parts[2] === "smtp-config") {
    if (!asAdmin) return send(res, 403, { error: "admin_requis" });
    if (req.method === "GET") {
      const diag = await diagnoseSmtpServer();
      return send(res, 200, { ok: true, config: diag });
    }
    if (req.method === "PUT") {
      if (body.fromEmail !== undefined) smtpCfg.fromEmail = cleanName(body.fromEmail, 120) || DEFAULT_FROM_EMAIL;
      if (body.fromName !== undefined) smtpCfg.fromName = cleanName(body.fromName, 100) || DEFAULT_FROM_NAME;
      if (body.heloHost !== undefined) smtpCfg.heloHost = cleanName(body.heloHost, 120) || DEFAULT_HELO_HOST;
      if (body.mode && ["auto", "local", "direct", "relay"].includes(body.mode)) smtpCfg.mode = body.mode;
      if (body.localPort !== undefined) smtpCfg.localPort = Math.max(1, Math.min(65535, +body.localPort || 25));
      if (body.relayHost !== undefined) smtpCfg.relayHost = cleanName(body.relayHost, 120);
      if (body.relayPort !== undefined) smtpCfg.relayPort = Math.max(1, Math.min(65535, +body.relayPort || 587));
      if (body.relayUser !== undefined) smtpCfg.relayUser = cleanName(body.relayUser, 120);
      if (body.relayPass !== undefined && body.relayPass !== "********") smtpCfg.relayPass = String(body.relayPass || "").slice(0, 200);
      if (body.relaySecure !== undefined) smtpCfg.relaySecure = !!body.relaySecure;
      if (body.webhookUrl !== undefined) smtpCfg.webhookUrl = String(body.webhookUrl || "").trim().slice(0, 400);
      smtpCfg.updatedAt = Date.now();
      writeSmtpCfg();
      const diag = await diagnoseSmtpServer();
      return send(res, 200, { ok: true, config: diag });
    }
  }
  if (parts[2] === "smtp-test" && req.method === "POST") {
    if (!asAdmin) return send(res, 403, { error: "admin_requis" });
    const to = cleanName(body.to || (me && me.email) || "", 120);
    if (!isValidEmailSrv(to)) return send(res, 400, { error: "email_invalide" });
    const fromAddr = smtpCfg.fromEmail || DEFAULT_FROM_EMAIL;
    const subject = `[Test SMTP First Responder 112] Vérification du serveur mail (${fromAddr})`;
    const textBody = `Bonjour,\n\nCet email confirme que le serveur SMTP de First Responder 112 France (VM/CT 101) fonctionne correctement.\n\nExpéditeur officiel : ${fromAddr}\nDestinataire du test : ${to}\nDate : ${new Date().toLocaleString("fr-FR")}`;
    const htmlBody = `<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;background:#061428;color:#f1f5f9;padding:22px;border-radius:10px;border:1px solid #1e3a5f;max-width:580px"><h3 style="color:#38bdf8;margin:0 0 10px">✅ Test SMTP réussi — First Responder 112 France</h3><p style="color:#cbd5e1">Cet email confirme que votre serveur d'expédition sur la VM/CT 101 envoie bien les messages aux opérateurs.</p><p style="color:#93c5fd;font-size:13px"><b>Expéditeur :</b> ${escHtmlSrv(fromAddr)}<br><b>Destinataire :</b> ${escHtmlSrv(to)}</p></div>`;
    const mailRes = await sendSystemEmailServer({ to, username: (me && me.username) || "Admin", subject, textBody, htmlBody, link: DEFAULT_PUBLIC_URL, action: "test_email" });
    const diag = await diagnoseSmtpServer();
    return send(res, 200, { ok: mailRes.ok, method: mailRes.method, detail: mailRes.detail || null, error: mailRes.error || null, config: diag });
  }
  // POST /api/accounts/login {identifier, pass}
  if (parts[2] === "login" && req.method === "POST") {
    if (!accRateOk(ip, 40)) return send(res, 429, { error: "trop_de_tentatives" });
    const a = accFind(body.identifier || body.username);
    if (!a) return send(res, 404, { error: "compte_inconnu" });
    const okPass = await verifyPassAsync(String(body.pass || ""), a.salt, a.hash);
    if (!okPass) return send(res, 401, { error: "mdp_incorrect" });
    a.lastLogin = Date.now();
    const token = newToken(a); saveAcc();
    return send(res, 200, { ok: true, token, account: accView(a, true) });
  }
  // GET /api/accounts/me   POST /api/accounts/me/stats {handled,score}   POST /api/accounts/me/logout
  if (parts[2] === "me") {
    if (!me) return send(res, 401, { error: "non_connecte" });
    if (parts.length === 3 && req.method === "GET") return send(res, 200, { account: accView(me, true) });
    if (parts[3] === "stats" && req.method === "POST") {
      const srvResetAt = Math.max(0, Math.round(+me.progressionResetAt || 0));
      const cliResetAt = Math.max(0, Math.round(+body.progressionResetAt || 0));
      if (srvResetAt > 0 && cliResetAt < srvResetAt) {
        return send(res, 200, { ok: true, resetRequired: true, account: accView(me, true) });
      }
      me.handled = Math.max(me.handled || 0, Math.min(100000, +body.handled || 0));
      me.score = Math.max(0, Math.min(10000000, +body.score || 0));
      const prevPt = Math.max(0, Math.round(+me.playTimeSec || 0));
      const absPt = Math.max(0, Math.min(100000000, Math.round(+body.playTimeSec || 0)));
      const deltaPt = Math.max(0, Math.min(300, Math.round(+body.playTimeDelta || 0)));
      me.playTimeSec = Math.max(prevPt + deltaPt, absPt);
      if (body.rewards && typeof body.rewards === "object") me.rewards = mergeRewards(me.rewards, body.rewards, me);
      else me.rewards = sanitizeRewards(me.rewards, me);
      if (typeof body.money === "number" && Number.isFinite(body.money)) {
        me.money = Math.max(0, Math.min(1000000000, Math.round(body.money)));
      }
      if (Array.isArray(body.customUnits)) {
        me.customUnits = sanitizeCustomUnitsList(body.customUnits);
      }
      if (Array.isArray(body.moneyHistory)) {
        me.moneyHistory = sanitizeMoneyHistoryList(body.moneyHistory);
      }
      if (typeof body.money === "number" || Array.isArray(body.customUnits)) {
        me.fleetUpdatedAt = Math.max(Math.round(+me.fleetUpdatedAt || 0), Math.round(+body.fleetUpdatedAt || Date.now()));
      }
      me.rank = rankOf(me); saveAcc();
      return send(res, 200, { ok: true, account: accView(me, true) });
    }
    if (parts[3] === "rewards" && req.method === "POST") {
      const inc = (body.rewards && typeof body.rewards === "object") ? Object.assign({}, body.rewards) : Object.assign({}, sanitizeRewards(me.rewards, me));
      if (body.favoriteMedal !== undefined) { inc.favoriteMedal = String(body.favoriteMedal || ""); inc.prefUpdatedAt = Math.max(+inc.prefUpdatedAt || 0, Date.now()); }
      if (body.selectedTitle !== undefined) { inc.selectedTitle = String(body.selectedTitle || ""); inc.prefUpdatedAt = Math.max(+inc.prefUpdatedAt || 0, Date.now()); }
      me.rewards = mergeRewards(me.rewards, inc, me);
      me.rank = rankOf(me); saveAcc();
      return send(res, 200, { ok: true, account: accView(me, true) });
    }
    if (parts[3] === "email-prefs" && req.method === "POST") {
      me.notifyUpdates = body.notifyUpdates === undefined ? !me.notifyUpdates : !!body.notifyUpdates;
      saveAcc();
      return send(res, 200, { ok: true, account: accView(me, true) });
    }
    if (parts[3] === "password" && req.method === "POST") {
      if (!accRateOk("pw:" + ip, 15)) return send(res, 429, { error: "trop_de_tentatives" });
      const okOld = await verifyPassAsync(String(body.oldPass || ""), me.salt, me.hash);
      if (!okOld) return send(res, 401, { error: "mdp_incorrect" });
      const newPass = String(body.pass || "");
      if (newPass.length < 3) return send(res, 400, { error: "mdp_trop_court" });
      if (newPass.length > MAX_PASS_LEN) return send(res, 400, { error: "mdp_trop_long" });
      me.salt = crypto.randomBytes(12).toString("hex");
      me.hash = await hashPassAsync(newPass, me.salt);
      // Révoquer toutes les autres sessions actives de ce compte (conserve uniquement le jeton courant)
      revokeUserTokens(me.username, String(req.headers["x-account-token"] || ""));
      saveAcc();
      return send(res, 200, { ok: true });
    }
    if (parts[3] === "logout" && req.method === "POST") {
      presenceMap.delete(me.username.toLowerCase());
      const rawTok = String(req.headers["x-account-token"] || "");
      const tk = lookupTokenKey(rawTok);
      if (tk) delete accDb.tokens[tk];
      if (Object.prototype.hasOwnProperty.call(accDb.tokens, rawTok)) delete accDb.tokens[rawTok];
      saveAcc();
      return send(res, 200, { ok: true });
    }
    if ((parts.length === 3 && req.method === "DELETE") || (parts[3] === "delete" && req.method === "POST")) {
      if (!accRateOk("delme:" + ip, 10)) return send(res, 429, { error: "trop_de_tentatives" });
      const okPass = await verifyPassAsync(String(body.pass || ""), me.salt, me.hash);
      if (!okPass) return send(res, 401, { error: "mdp_incorrect" });
      if (me.isAdmin && adminCount() <= 1) return send(res, 409, { error: "dernier_admin" });
      const uname = me.username;
      accDb.accounts = accDb.accounts.filter(a => a !== me);
      revokeUserTokens(uname);
      purgeUserSecTokens(uname);
      presenceMap.delete(uname.toLowerCase());
      if (removeUserFromGroupements(uname)) saveGroupements();
      let seatsTouched = false;
      sessions.forEach(s => {
        Object.keys(s.seats || {}).forEach(p => {
          if (sameUser(s.seats[p].user, uname)) { delete s.seats[p]; seatsTouched = true; }
        });
      });
      if (seatsTouched) save();
      saveAcc();
      return send(res, 200, { ok: true, deleted: true });
    }
    return send(res, 404, { error: "not_found" });
  }
  // POST / GET /api/accounts/unsubscribe-updates (désinscription protégée contre les scanners GET)
  if (parts[2] === "unsubscribe-updates" && (req.method === "POST" || req.method === "GET")) {
    if (!accRateOk("unsub:" + ip, 30)) return send(res, 429, { error: "trop_de_tentatives" });
    const rawTok = String((body && body.token) || urlObj.searchParams.get("token") || "").trim();
    const v = verifyUnsubToken(rawTok);
    if (!v.ok) {
      if (req.method === "GET" && !String(req.headers.accept || "").includes("application/json")) {
        applySecurityHeaders(res);
        res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(`<!DOCTYPE html><html lang="fr"><body style="font-family:sans-serif;background:#061428;color:#f8fafc;padding:40px;text-align:center"><h2>Lien invalide</h2><p>${escHtmlSrv(v.error)}</p><a href="/" style="color:#38bdf8">Retour au simulateur</a></body></html>`);
      }
      return send(res, 400, { ok: false, error: v.error });
    }
    // Un simple GET HTML affiche un bouton de confirmation POST pour éviter les désinscriptions involontaires par scanners anti-phishing
    if (req.method === "GET" && !String(req.headers.accept || "").includes("application/json") && urlObj.searchParams.get("format") !== "json") {
      applySecurityHeaders(res);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(`<!DOCTYPE html><html lang="fr"><body style="font-family:Segoe UI,sans-serif;background:#061428;color:#f8fafc;padding:40px;text-align:center"><div style="max-width:520px;margin:0 auto;background:#0a2240;border:1px solid #1e3a5f;border-radius:12px;padding:28px"><h2 style="color:#38bdf8;margin-top:0">Confirmer la désinscription</h2><p>Souhaitez-vous désactiver les emails d'annonces de mise à jour pour le compte <b>${escHtmlSrv(v.account.username)}</b> (${escHtmlSrv(maskEmailSrv(v.account.email))}) ?</p><form method="POST" action="/api/accounts/unsubscribe-updates" style="margin:18px 0"><input type="hidden" name="token" value="${escHtmlSrv(rawTok)}"><button type="submit" style="background:#ef4444;color:#fff;border:none;padding:11px 22px;border-radius:6px;font-weight:700;cursor:pointer">✅ Confirmer la désinscription</button></form><a href="/" style="color:#93c5fd;font-size:13px">Annuler et retourner au simulateur</a></div></body></html>`);
    }
    v.account.notifyUpdates = false;
    saveAcc();
    if (req.method === "POST" && String(req.headers["content-type"] || "").toLowerCase().includes("application/x-www-form-urlencoded")) {
      applySecurityHeaders(res);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(`<!DOCTYPE html><html lang="fr"><body style="font-family:Segoe UI,sans-serif;background:#061428;color:#f8fafc;padding:40px;text-align:center"><div style="max-width:520px;margin:0 auto;background:#0a2240;border:1px solid #1e3a5f;border-radius:12px;padding:28px"><h2 style="color:#34d399;margin-top:0">✅ Désinscription confirmée</h2><p>Le compte <b>${escHtmlSrv(v.account.username)}</b> (${escHtmlSrv(maskEmailSrv(v.account.email))}) ne recevra plus les emails d'annonces de mise à jour de First Responder 112 France.</p><p style="font-size:13px;color:#94a3b8">Vous pourrez réactiver ces notifications à tout moment depuis « Mon profil ».</p><a href="/" style="display:inline-block;margin-top:12px;background:#0284c7;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:700">🚒 Retour au simulateur</a></div></body></html>`);
    }
    return send(res, 200, { ok: true, username: v.account.username, maskedEmail: maskEmailSrv(v.account.email), notifyUpdates: false });
  }
  // GET / PUT / POST /api/accounts/newsletter[/test|/send|/auto-update] (admin uniquement)
  if (parts[2] === "newsletter") {
    if (!asAdmin) return send(res, 403, { error: "admin_requis" });
    const cl = loadChangelogData();
    if (parts.length === 3 && req.method === "GET") {
      return send(res, 200, {
        ok: true,
        config: { autoSendOnUpdate: !!nlCfg.autoSendOnUpdate, audience: nlCfg.audience },
        changelog: cl,
        sentVersions: Object.fromEntries(Object.entries(nlCfg.sentVersions || {}).map(([k, v]) => [k, {
          version: v.version, title: v.title, at: v.at, sent: v.sent || 0, failed: v.failed || 0, skipped: v.skipped || 0, trigger: v.trigger || "manual",
          recipientsCount: v.recipients ? Object.keys(v.recipients).length : (v.sent || 0)
        }])),
        stats: getNewsletterStats(),
        job: publicNewsletterJob(),
        history: (nlCfg.history || []).slice(0, 10)
      });
    }
    if (parts.length === 3 && req.method === "PUT") {
      if (body.autoSendOnUpdate !== undefined) nlCfg.autoSendOnUpdate = !!body.autoSendOnUpdate;
      if (body.audience === "verified" || body.audience === "all_valid") nlCfg.audience = body.audience;
      writeNewsletterCfg();
      return send(res, 200, {
        ok: true,
        config: { autoSendOnUpdate: !!nlCfg.autoSendOnUpdate, audience: nlCfg.audience },
        stats: getNewsletterStats(),
        job: publicNewsletterJob()
      });
    }
    if (parts[3] === "test" && req.method === "POST") {
      const to = cleanName(body.to || (me && me.email) || "", 120);
      if (!isValidNewsletterEmail(to)) return send(res, 400, { error: "email_invalide" });
      const rel = normalizeReleaseData(body.release || body, cl);
      const mockAcc = me || { username: "Administrateur", email: to };
      const baseUrl = (smtpCfg.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/+$/, "") + "/";
      const fakeTok = mockAcc.username && accFind(mockAcc.username) ? createUnsubToken(accFind(mockAcc.username)) : "apercu_test";
      const unsubUrl = `${baseUrl}?action=unsubscribe_updates&token=${encodeURIComponent(fakeTok)}`;
      const apiUnsubUrl = `${baseUrl}api/accounts/unsubscribe-updates?token=${encodeURIComponent(fakeTok)}`;
      const mail = buildUpdateNewsletterEmail(rel, Object.assign({}, mockAcc, { email: to }), unsubUrl, apiUnsubUrl);
      const rMail = await sendSystemEmailServer({
        to,
        username: mockAcc.username || "Admin",
        subject: "[TEST] " + mail.subject,
        textBody: mail.textBody,
        htmlBody: mail.htmlBody,
        link: mail.link,
        action: "update_newsletter_test",
        headers: mail.headers
      });
      return send(res, 200, { ok: !!rMail.ok, method: rMail.method, detail: rMail.detail || null, error: rMail.error || null, to, version: rel.version });
    }
    if (parts[3] === "send" && req.method === "POST") {
      const rel = normalizeReleaseData(body.release || body, cl);
      const aud = (body.audience === "verified" || body.audience === "all_valid") ? body.audience : nlCfg.audience;
      const d = startNewsletterDispatch({
        release: rel,
        audience: aud,
        force: !!body.force,
        trigger: "manual",
        byUser: (me && me.username) || "admin"
      });
      if (d.conflict) return send(res, 409, d);
      return send(res, d.started ? 202 : 200, Object.assign({ version: rel.version, stats: getNewsletterStats() }, d));
    }
    if (parts[3] === "auto-update" && req.method === "POST") {
      const d = triggerAutoUpdateNewsletter({ dryRun: !!body.dryRun });
      return send(res, d.started ? 202 : 200, Object.assign({ stats: getNewsletterStats() }, d));
    }
    return send(res, 404, { error: "not_found" });
  }
  // POST /api/accounts/admin/reset-progression {scope: "self"|"all"|"user", username?} (admin uniquement)
  if (parts[2] === "admin" && parts[3] === "reset-progression" && req.method === "POST") {
    if (!asAdmin) return send(res, 403, { error: "admin_requis" });
    const scope = String(body.scope || "self").trim().toLowerCase();
    const now = Date.now();
    if (scope === "all") {
      for (const a of accDb.accounts) {
        if (a && typeof a === "object") resetAccountProgression(a, now);
      }
      saveAcc(true);
      return send(res, 200, {
        ok: true,
        scope: "all",
        count: accDb.accounts.length,
        resetAt: now,
        account: me ? accView(me, true) : null
      });
    }
    if (scope === "self" || scope === "user") {
      const tgt = scope === "self" ? (me || (body.username ? accFind(body.username) : null)) : accFind(body.username || "");
      if (!tgt) return send(res, 404, { error: "compte_inconnu" });
      resetAccountProgression(tgt, now);
      saveAcc(true);
      return send(res, 200, {
        ok: true,
        scope,
        count: 1,
        resetAt: now,
        account: accView(tgt, true)
      });
    }
    return send(res, 400, { error: "scope_invalide" });
  }
  // Actions d'administration sur un compte : /api/accounts/:username[/admin|/password]
  if (!asAdmin) return send(res, 403, { error: "admin_requis" });
  let decodedTarget = "";
  try { decodedTarget = decodeURIComponent(parts[2] || ""); } catch (e) { return send(res, 400, { error: "parametre_invalide" }); }
  const target = accFind(decodedTarget);
  if (!target) return send(res, 404, { error: "compte_inconnu" });
  if (parts[3] === "admin" && req.method === "POST") {
    const make = !!body.admin;
    if (!make && target.isAdmin && adminCount() <= 1) return send(res, 409, { error: "dernier_admin" });
    target.isAdmin = make;
    target.role = make ? "Administrateur" : "Opérateur CTA 18/112";
    target.rank = make ? "Commandant" : rankOf(target);
    saveAcc();
    return send(res, 200, { ok: true, account: accView(target, true) });
  }
  if (parts[3] === "password" && req.method === "POST") {
    const newPass = String(body.pass || "");
    if (newPass.length < 3) return send(res, 400, { error: "mdp_trop_court" });
    if (newPass.length > MAX_PASS_LEN) return send(res, 400, { error: "mdp_trop_long" });
    target.salt = crypto.randomBytes(12).toString("hex"); target.hash = await hashPassAsync(newPass, target.salt);
    revokeUserTokens(target.username);
    purgeUserSecTokens(target.username);
    saveAcc();
    return send(res, 200, { ok: true });
  }
  if (parts.length === 3 && req.method === "DELETE") {
    if (me && me === target) return send(res, 409, { error: "soi_meme" });
    if (target.isAdmin && adminCount() <= 1) return send(res, 409, { error: "dernier_admin" });
    accDb.accounts = accDb.accounts.filter(a => a !== target);
    revokeUserTokens(target.username);
    purgeUserSecTokens(target.username);
    presenceMap.delete(target.username.toLowerCase());
    if (removeUserFromGroupements(target.username)) saveGroupements();
    let seatsTouched = false;
    sessions.forEach(s => {
      Object.keys(s.seats || {}).forEach(p => {
        if (sameUser(s.seats[p].user, target.username)) { delete s.seats[p]; seatsTouched = true; }
      });
    });
    if (seatsTouched) save();
    saveAcc();
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "not_found" });
}

// =========================================================================
// RELAIS LLM LOCAL (v0.96)
// Le jeu est servi en HTTPS : le navigateur refuse d'appeler directement un
// serveur LLM en http:// sur le réseau local (contenu mixte + accès réseau privé).
// Le serveur du jeu, lui, est sur le réseau local : il relaie les requêtes.
// L'adresse du LLM est fixée par un administrateur (pas d'adresse fournie par le joueur).
// Formats acceptés : API compatible OpenAI (URL se terminant par /v1) ou Ollama natif.
// =========================================================================
const LLM_FILE = process.env.LLM_FILE || path.join(path.dirname(DATA_FILE), "llm.json");
const LLM_BAK_FILE = LLM_FILE + ".bak";
let llmCfg = {};
function loadLlmCfg(){
  for (const p of [LLM_FILE, LLM_BAK_FILE]) {
    try {
      const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
      if (parsed && typeof parsed === "object" && (parsed.url || parsed.provider || parsed.model)) return parsed;
    } catch (e) {}
  }
  return {};
}
function writeLlmCfg(){
  const raw = JSON.stringify(llmCfg, null, 2);
  try {
    fs.mkdirSync(path.dirname(LLM_FILE), { recursive: true });
    const tmp = LLM_FILE + ".tmp";
    fs.writeFileSync(tmp, raw, { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmp, LLM_FILE);
    try { fs.writeFileSync(LLM_BAK_FILE, raw, { encoding: "utf8", mode: 0o600 }); } catch (e) {}
  } catch (e) {
    try { fs.writeFileSync(LLM_FILE, raw, { encoding: "utf8", mode: 0o600 }); } catch (e2) {}
  }
}
llmCfg = loadLlmCfg();
const llmRate = new Map();
const okUrl = u => {
  try {
    const x = new URL(u);
    if (x.protocol !== "http:" && x.protocol !== "https:") return false;
    const h = x.hostname.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
    if (!h || h === "metadata.google.internal" || h === "metadata" || h === "0.0.0.0" || h === "::") return false;
    if (isPrivateOrLoopbackIp(h)) {
      const isPureLoop = h === "localhost" || h === "::1" || /^127\./.test(h) || /^::ffff:127\./i.test(h) || /^::ffff:7f[0-9a-f]{2}:/i.test(h);
      const isPrivateLan = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || /^::ffff:(a|c0a8|ac1[0-9a-f]):/i.test(h) || /^(fc|fd)[0-9a-f]{2}:/i.test(h);
      if (!isPureLoop && !isPrivateLan) return false;
      const p = +(x.port || (x.protocol === "https:" ? 443 : 80));
      if (isPureLoop && (p === PORT || p === 22 || p === 25 || p === 80 || p === 443)) return false;
    }
    return true;
  } catch (e) {
    return false;
  }
};
async function assertSafeLlmUrl(u){
  if (!okUrl(u)) return false;
  try {
    const x = new URL(u);
    const h = x.hostname.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
    if (net.isIP(h) || h === "localhost") return okUrl(u);
    const addrs = await dns.promises.lookup(h, { all: true });
    if (!addrs || !addrs.length) return false;
    const p = +(x.port || (x.protocol === "https:" ? 443 : 80));
    for (const a of addrs) {
      const ip = String(a.address || "").toLowerCase();
      if (isPrivateOrLoopbackIp(ip)) {
        const isPureLoop = ip === "::1" || /^127\./.test(ip) || /^::ffff:127\./i.test(ip) || /^::ffff:7f[0-9a-f]{2}:/i.test(ip);
        if (!isPureLoop) {
          // autorise LAN privé (10/8, 192.168/16, 172.16/12, fc00::/7), bloque 169.254/16, 0/8, 100.64/10, fe80::
          const isLan = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) || /^(fc|fd)[0-9a-f]{2}:/i.test(ip);
          if (!isLan) return false;
        } else if (p === PORT || p === 22 || p === 25 || p === 80 || p === 443) {
          return false;
        }
      }
    }
    return true;
  } catch (e) {
    return true; // domaine local non résolu au test DNS ne bloque pas si okUrl(u) OK
  }
}
const isLocalHostUrl = u => { try { const h = new URL(u).hostname.toLowerCase().replace(/^\[|\]$/g, ""); return h === "localhost" || h === "::1" || /^127\./.test(h); } catch (e) { return false; } };
const isOpenAI = u => /\/v\d+\/?$/.test(new URL(u).pathname);
async function llmFetch(url, init, ms){
  const r = await fetch(url, Object.assign({}, init, { redirect: "error", signal: AbortSignal.timeout(ms || 30000) }));
  const txt = await r.text();
  let j = null; try { j = JSON.parse(txt); } catch (e) {}
  return { status: r.status, ok: r.ok, j, txt };
}
async function llmModels(base, key){
  base = base.replace(/\/+$/, "");
  if (isOpenAI(base)) {
    const r = await llmFetch(base + "/models", { headers: { Authorization: "Bearer " + (key || "sk-local") } }, 10000);
    if (!r.ok) throw new Error("HTTP " + r.status + " " + r.txt.slice(0, 100));
    return ((r.j && r.j.data) || []).map(m => m.id);
  }
  const r = await llmFetch(base + "/api/tags", {}, 10000);
  if (!r.ok) throw new Error("HTTP " + r.status + " " + r.txt.slice(0, 100));
  return ((r.j && r.j.models) || []).map(m => m.name);
}
async function llmChat(base, key, model, messages, ms){
  base = base.replace(/\/+$/, "");
  if (isOpenAI(base)) {
    // « stream: true » : les proxys pour Frigate (frigate_llm_proxy) ne laissent passer une requête
    // sans réécrire la réponse que si elle est en streaming (sinon ils l'aplatissent en texte brut).
    const call = withFormat => llmFetch(base + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (key || "sk-local"), Accept: "text/event-stream, application/json" },
      body: JSON.stringify(Object.assign({ model, messages, temperature: 0.8, stream: true }, withFormat ? { response_format: { type: "json_object" } } : {}))
    }, ms);
    let r = await call(true);
    if (r.status === 400 || r.status === 422) r = await call(false);   // certains serveurs refusent response_format
    if (!r.ok) throw new Error("HTTP " + r.status + " " + r.txt.slice(0, 160));
    let c = r.j && r.j.choices && r.j.choices[0] && r.j.choices[0].message && r.j.choices[0].message.content;
    if (!c && /^\s*data:/m.test(r.txt)) {                                 // réponse en flux SSE : on recolle les morceaux
      c = r.txt.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trim()).filter(l => l && l !== "[DONE]")
        .map(l => { try { const d = JSON.parse(l); const ch = d.choices && d.choices[0]; return (ch && ((ch.delta && ch.delta.content) || (ch.message && ch.message.content))) || ""; } catch (e) { return ""; } }).join("");
    }
    if (!c) throw new Error("réponse vide");
    return c;
  }
  const r = await llmFetch(base + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model, messages, stream: false, format: "json" }) }, ms);
  if (!r.ok) throw new Error("HTTP " + r.status + " " + r.txt.slice(0, 160));
  const c = r.j && r.j.message && r.j.message.content;
  if (!c) throw new Error("réponse vide");
  return c;
}
async function handleLlm(req, res, parts, url){
  const admin = isAdmin(req);
  const acc = accFromReq(req);
  if (parts[2] === "config") {
    const effProvider = llmCfg.provider || (llmCfg.url ? "ollama" : "none");
    if (req.method === "GET") {
      return send(res, 200, {
        configured: !!llmCfg.url,
        provider: effProvider,
        model: llmCfg.model || "",
        enableUnitsAI: llmCfg.enableUnitsAI !== false,
        updatedAt: llmCfg.updatedAt || 0,
        url: admin ? (llmCfg.url || "") : undefined
      });
    }
    if (req.method === "PUT") {
      if (!admin) return send(res, 403, { error: "admin_requis" });
      const b = await readBody(req);
      if (b && b._tooLarge) return send(res, 413, { error: "payload_trop_volumineux" });
      if (b.url && !(await assertSafeLlmUrl(b.url))) return send(res, 400, { error: "url_invalide" });
      const nextProv = ["none", "gemini", "ollama"].includes(b.provider)
        ? b.provider
        : (llmCfg.provider || ((b.url || llmCfg.url) ? "ollama" : "none"));
      const rawUrl = b.url != null ? String(b.url).trim() : "";
      let nextUrl = llmCfg.url || "";
      if (b.clearUrl === true) {
        nextUrl = "";
      } else if (rawUrl) {
        // Protège une adresse réseau local déjà mémorisée contre un écrasement involontaire par localhost
        if (!nextUrl || !isLocalHostUrl(rawUrl) || isLocalHostUrl(nextUrl) || b.forceLocalhost === true) {
          nextUrl = rawUrl;
        }
      }
      const nextModel = (b.model != null && String(b.model).trim())
        ? String(b.model).trim().slice(0, 120)
        : (llmCfg.model || "");
      const nextKey = b.key != null ? String(b.key).slice(0, 200) : (llmCfg.key || "");
      const nextUnits = b.enableUnitsAI != null ? !!b.enableUnitsAI : (llmCfg.enableUnitsAI !== false);
      llmCfg = {
        provider: nextProv,
        url: nextUrl,
        model: nextModel,
        key: nextKey,
        enableUnitsAI: nextUnits,
        updatedAt: Date.now()
      };
      writeLlmCfg();
      return send(res, 200, {
        ok: true,
        configured: !!llmCfg.url,
        provider: llmCfg.provider,
        model: llmCfg.model,
        enableUnitsAI: llmCfg.enableUnitsAI,
        updatedAt: llmCfg.updatedAt,
        url: llmCfg.url
      });
    }
  }
  if (parts[2] === "models" && req.method === "GET") {
    if (!admin && !acc) return send(res, 401, { error: "connexion_requise" });
    // tester une autre adresse : administrateurs seulement, sans jamais envoyer la clé API enregistrée vers une URL tierce
    const customUrl = url.searchParams.get("url");
    const target = customUrl || llmCfg.url;
    const isCustom = !!(customUrl && customUrl !== llmCfg.url);
    if (isCustom && !admin) return send(res, 403, { error: "admin_requis" });
    if (!target || !(await assertSafeLlmUrl(target))) return send(res, 400, { error: "url_invalide" });
    const t0 = Date.now();
    try { return send(res, 200, { models: await llmModels(target, isCustom ? "" : llmCfg.key), ms: Date.now() - t0, format: isOpenAI(target) ? "openai" : "ollama" }); }
    catch (e) { return send(res, 502, { error: "injoignable", detail: admin ? String(e.message || e).slice(0, 200) : "Relais IA indisponible" }); }
  }
  if (parts[2] === "chat" && req.method === "POST") {
    if (!acc && !admin) return send(res, 401, { error: "connexion_requise" });
    if (!llmCfg.url) return send(res, 409, { error: "relais_non_configure" });
    const who = acc ? acc.username.toLowerCase() : "admin";
    pruneRateMap(llmRate, 60000, 2000);
    const now = Date.now(), list = (llmRate.get(who) || []).filter(t => now - t < 60000);
    if (list.length >= 60) return send(res, 429, { error: "trop_de_requetes" });
    list.push(now); llmRate.set(who, list);
    const b = await readBody(req);
    if (b && b._tooLarge) return send(res, 413, { error: "payload_trop_volumineux" });
    const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-40).map(m => ({ role: ["system", "user", "assistant"].includes(m.role) ? m.role : "user", content: String(m.content || "").slice(0, 12000) }));
    if (!msgs.length) return send(res, 400, { error: "messages_vides" });
    try { return send(res, 200, { content: await llmChat(llmCfg.url, llmCfg.key, String(b.model || llmCfg.model || "llama3.1").slice(0, 120), msgs, Math.min(60000, +b.timeoutMs || 30000)) }); }
    catch (e) { return send(res, 502, { error: "llm_erreur", detail: admin ? String(e.message || e).slice(0, 200) : "Relais IA indisponible" }); }
  }
  return send(res, 404, { error: "not_found" });
}

// =========================================================================
// GÉOCODAGE & REPÈRES COMMUNAUX MIS EN CACHE (v1.27)
// Résout les adresses et points d'intérêt (POI : Super U, gare, mairie,
// collège…) via Géoplateforme/BAN, Photon et Nominatim/Overpass avec cache LRU.
// =========================================================================
const GEO_CACHE_MAX = 800;
const COMMUNE_CACHE_MAX = 300;
const GEO_TTL_OK_MS = 24 * 3600 * 1000;
const GEO_TTL_MISS_MS = 5 * 60 * 1000;
const geoCacheSrv = new Map();
const communeFeatCacheSrv = new Map();
const postalCommuneCacheSrv = new Map();
const communeCpCacheSrv = new Map();
const addrSuggestCacheSrv = new Map();
const inflightGeoSrv = new Map();
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];

function geoLruGet(map, key){
  const e = map.get(key);
  if (!e) return undefined;
  if (Date.now() > e.exp) { map.delete(key); return undefined; }
  return e.val;
}
function geoLruSet(map, max, key, val, ok){
  if (map.size >= max && !map.has(key)) {
    const first = map.keys().next().value;
    if (first !== undefined) map.delete(first);
  }
  map.set(key, { val, exp: Date.now() + (ok ? GEO_TTL_OK_MS : GEO_TTL_MISS_MS) });
}
function geoNormSrv(s){
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`-]/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
function geoTokensSrv(s){
  return geoNormSrv(s).split(" ").filter(w => w && (w.length >= 2 || w === "u"));
}
function haversineKmSrv(a, b){
  const R = 6371;
  const dLat = (b[0] - a[0]) * Math.PI / 180;
  const dLon = (b[1] - a[1]) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
const proxyRate = new Map();
function proxyRateOk(ip, maxPerMin) {
  const now = Date.now();
  pruneRateMap(proxyRate, 60000, 3000);
  const arr = (proxyRate.get(ip) || []).filter(t => now - t < 60000);
  if (arr.length >= (maxPerMin || 90)) { proxyRate.set(ip, arr); return false; }
  arr.push(now); proxyRate.set(ip, arr); return true;
}
let proxyInflightCount = 0;
const MAX_PROXY_INFLIGHT = 12;
const MAX_PROXY_BYTES = 2 * 1024 * 1024;
async function fetchJsonTimed(targetUrl, init, ms){
  if (proxyInflightCount >= MAX_PROXY_INFLIGHT) throw new Error("proxy_busy");
  proxyInflightCount++;
  try {
    const opts = Object.assign({ headers: { "User-Agent": "FR112-France/1.27 (https://frresponder112.gulehome.fr)" } }, init || {});
    opts.headers = Object.assign({ "User-Agent": "FR112-France/1.27 (https://frresponder112.gulehome.fr)" }, (init && init.headers) || {});
    opts.signal = AbortSignal.timeout(ms || 4500);
    const r = await fetch(targetUrl, opts);
    if (!r.ok) throw new Error("HTTP " + r.status);
    if (typeof r.text === "function") {
      const txt = await r.text();
      if (Buffer.byteLength(txt, "utf8") > MAX_PROXY_BYTES) throw new Error("response_too_large");
      return JSON.parse(txt);
    }
    return await r.json();
  } finally {
    proxyInflightCount = Math.max(0, proxyInflightCount - 1);
  }
}
function scoreGeoCandidate(cand, biasPos, coreTokens, communeNorm, kind){
  if (!cand || !Array.isArray(cand.pos) || !Number.isFinite(cand.pos[0]) || !Number.isFinite(cand.pos[1])) return -1;
  const d = biasPos ? haversineKmSrv(biasPos, cand.pos) : 0;
  const hay = geoNormSrv([cand.name, cand.street, cand.label, cand.city, cand.osmTag].filter(Boolean).join(" "));
  const coreOnly = coreTokens.filter(t => !communeNorm || !communeNorm.split(" ").includes(t));
  const checkTokens = coreOnly.length ? coreOnly : coreTokens;
  let matched = 0;
  for (const t of checkTokens) if (hay.includes(t)) matched++;
  if (checkTokens.length && matched === 0) return -1; // évite qu'un match sur la seule commune ne passe pour le POI/la rue
  let sc = (matched / Math.max(1, checkTokens.length)) * 100;
  const fullCore = geoNormSrv(checkTokens.join(" "));
  if (fullCore && cand.name && geoNormSrv(cand.name).includes(fullCore)) sc += 35;
  if (communeNorm && hay.includes(communeNorm)) sc += 15;
  if (kind === "poi" && cand.kind === "poi") sc += 20;
  if (cand.kind === "housenumber") sc += 15;
  sc -= Math.min(40, d * 2.5);
  return sc;
}
async function geocodeServer(opts){
  const q = String(opts.q || "").trim().slice(0, 180);
  const commune = String(opts.commune || "").trim().slice(0, 80);
  const kind = opts.kind === "poi" || opts.kind === "address" ? opts.kind : "any";
  const maxKm = Math.min(35, Math.max(2, +opts.maxKm || 12));
  const lat = parseCoord(opts.lat), lon = parseCoord(opts.lon);
  const biasPos = (Number.isFinite(lat) && Number.isFinite(lon)) ? [lat, lon] : null;
  if (q.length < 2) return null;

  const key = [geoNormSrv(q), geoNormSrv(commune), kind, biasPos ? biasPos[0].toFixed(2) + "," + biasPos[1].toFixed(2) : "", maxKm].join("|");
  const cached = geoLruGet(geoCacheSrv, key);
  if (cached !== undefined) return cached;
  if (inflightGeoSrv.has(key)) return inflightGeoSrv.get(key);

  const task = (async () => {
    const fullQ = commune && !geoNormSrv(q).includes(geoNormSrv(commune)) ? `${q}, ${commune}` : q;
    const coreTokens = geoTokensSrv(q);
    const commNorm = geoNormSrv(commune);
    const candidates = [];

    const tasks = [];
    if (kind === "address" || kind === "any") {
      const uBan = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(fullQ) + "&index=address&limit=6"
        + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "");
      tasks.push(fetchJsonTimed(uBan, {}, 4000).then(j => {
        for (const f of (j && j.features) || []) {
          const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) continue;
          if (pr.type === "municipality") continue;
          candidates.push({ pos: [+coords[1].toFixed(6), +coords[0].toFixed(6)], label: pr.label || pr.name || "", name: pr.name || "", street: pr.street || "", city: pr.city || "", kind: pr.type || "street", provider: "ban" });
        }
      }).catch(() => {}));
    }
    if (kind === "poi" || kind === "any") {
      const uPh = "https://photon.komoot.io/api/?q=" + encodeURIComponent(fullQ) + "&limit=8&lang=fr"
        + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "");
      tasks.push(fetchJsonTimed(uPh, {}, 4000).then(j => {
        for (const f of (j && j.features) || []) {
          const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) continue;
          if (pr.osm_value === "administrative" || pr.osm_value === "village" || pr.osm_value === "town" || pr.osm_value === "city") continue;
          const isStreet = !!pr.street || pr.osm_key === "highway";
          const cKind = pr.housenumber ? "housenumber" : (isStreet && !pr.name ? "street" : "poi");
          candidates.push({ pos: [+coords[1].toFixed(6), +coords[0].toFixed(6)], label: [pr.name, pr.street, pr.city].filter(Boolean).join(", "), name: pr.name || pr.street || "", street: pr.street || "", city: pr.city || pr.town || pr.village || "", osmTag: [pr.osm_key, pr.osm_value].filter(Boolean).join("="), kind: cKind, provider: "photon" });
        }
      }).catch(() => {}));

      const uIgnPoi = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(fullQ) + "&index=poi&limit=6"
        + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "");
      tasks.push(fetchJsonTimed(uIgnPoi, {}, 4000).then(j => {
        for (const f of (j && j.features) || []) {
          const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) continue;
          const nm = Array.isArray(pr.toponym) ? pr.toponym[0] : (pr.toponym || pr.name || "");
          const cCity = Array.isArray(pr.city) ? pr.city[0] : (pr.city || "");
          candidates.push({ pos: [+coords[1].toFixed(6), +coords[0].toFixed(6)], label: [nm, cCity].filter(Boolean).join(", "), name: nm, street: "", city: cCity, osmTag: Array.isArray(pr.category) ? pr.category.join(" ") : (pr.category || ""), kind: "poi", provider: "geopf-poi" });
        }
      }).catch(() => {}));
    }

    await Promise.all(tasks);

    let best = null, bestScore = -1;
    const evaluateList = list => {
      for (const c of list) {
        if (biasPos && haversineKmSrv(biasPos, c.pos) > maxKm) continue;
        const sc = scoreGeoCandidate(c, biasPos, coreTokens, commNorm, kind);
        if (sc > bestScore) { bestScore = sc; best = c; }
      }
    };
    evaluateList(candidates);

    if (!best) {
      try {
        const vb = biasPos ? `&viewbox=${(biasPos[1] - 0.15).toFixed(4)},${(biasPos[0] + 0.12).toFixed(4)},${(biasPos[1] + 0.15).toFixed(4)},${(biasPos[0] - 0.12).toFixed(4)}&bounded=0` : "";
        const uNom = "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=fr&limit=5&q=" + encodeURIComponent(fullQ) + vb;
        const arr = await fetchJsonTimed(uNom, {}, 4500);
        const nomList = (Array.isArray(arr) ? arr : []).filter(r => r.class !== "boundary").map(r => ({
          pos: [+(+r.lat).toFixed(6), +(+r.lon).toFixed(6)],
          label: r.display_name || "",
          name: r.name || (r.display_name ? r.display_name.split(",")[0] : ""),
          street: (r.address && (r.address.road || r.address.pedestrian)) || "",
          city: (r.address && (r.address.city || r.address.town || r.address.village)) || "",
          osmTag: [r.class, r.type].filter(Boolean).join("="),
          kind: r.class === "highway" ? "street" : (r.address && r.address.house_number ? "housenumber" : "poi"),
          provider: "nominatim"
        }));
        evaluateList(nomList);
      } catch (e) {}
    }

    geoLruSet(geoCacheSrv, GEO_CACHE_MAX, key, best, !!best);
    return best;
  })().finally(() => inflightGeoSrv.delete(key));

  inflightGeoSrv.set(key, task);
  return task;
}

async function fetchBanStreetsServer(commune, lat, lon, limit){
  const comm = String(commune || "").trim();
  if (!comm) return [];
  const lim = Math.min(40, Math.max(10, +limit || 30));
  const commNorm = geoNormSrv(comm);
  const out = [];
  const seen = new Set();
  try {
    const u = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(comm)
      + "&index=address&type=street&limit=" + lim
      + (Number.isFinite(lat) && Number.isFinite(lon) ? `&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}` : "");
    const j = await fetchJsonTimed(u, {}, 2600);
    for (const f of (j && j.features) || []) {
      const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      if (pr.type === "municipality") continue;
      const pLat = +coords[1].toFixed(6), pLon = +coords[0].toFixed(6);
      const cityNorm = geoNormSrv(pr.city || "");
      if (cityNorm && commNorm && cityNorm !== commNorm && !cityNorm.includes(commNorm) && !commNorm.includes(cityNorm)) continue;
      if (Number.isFinite(lat) && Number.isFinite(lon) && haversineKmSrv([lat, lon], [pLat, pLon]) > 12) continue;
      const rawName = String(pr.street || pr.name || "").trim();
      const parsed = splitAddressSrv(rawName);
      const stName = String(pr.street || parsed.streetName || rawName).trim();
      if (!stName) continue;
      const nk = geoNormSrv(stName);
      if (seen.has(nk)) continue;
      seen.add(nk);
      out.push({ name: stName, pos: [pLat, pLon], postalCode: pr.postcode || "", source: "ban" });
    }
  } catch (e) {}
  return out;
}

async function fetchCommuneFeaturesServer(commune, lat, lon){
  const comm = String(commune || "").trim().slice(0, 80);
  if (!comm || !Number.isFinite(lat) || !Number.isFinite(lon)) return { streets: [], pois: [] };
  const key = `${geoNormSrv(comm)}|${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = geoLruGet(communeFeatCacheSrv, key);
  if (cached !== undefined) return cached;
  if (inflightGeoSrv.has("cf:" + key)) return inflightGeoSrv.get("cf:" + key);

  const task = (async () => {
    const query = `[out:json][timeout:3];(
      way["highway"~"^(residential|living_street|unclassified|tertiary|secondary|pedestrian)$"]["name"](around:1100,${lat.toFixed(5)},${lon.toFixed(5)});
      node["name"]["shop"~"^(supermarket|convenience|bakery|pharmacy|mall|doityourself)$"](around:1700,${lat.toFixed(5)},${lon.toFixed(5)});
      way["name"]["shop"~"^(supermarket|convenience|mall|doityourself)$"](around:1700,${lat.toFixed(5)},${lon.toFixed(5)});
      node["name"]["amenity"~"^(school|college|police|townhall|place_of_worship|fuel|pharmacy|hospital|clinic|community_centre|post_office)$"](around:1700,${lat.toFixed(5)},${lon.toFixed(5)});
      way["name"]["amenity"~"^(school|college|police|townhall|hospital|clinic|community_centre)$"](around:1700,${lat.toFixed(5)},${lon.toFixed(5)});
      node["name"]["railway"="station"](around:2000,${lat.toFixed(5)},${lon.toFixed(5)});
    );out center 80;`;

    // Interroger BAN (rues réelles ~100ms) en parallèle du premier miroir Overpass (POIs + rues OSM)
    const banPromise = fetchBanStreetsServer(comm, lat, lon, 30);
    let data = null;
    for (let i = 0; i < OVERPASS_URLS.length; i++) {
      try {
        data = await fetchJsonTimed(OVERPASS_URLS[i], { method: "POST", body: "data=" + encodeURIComponent(query), headers: { "Content-Type": "application/x-www-form-urlencoded" } }, 2800);
        if (data && Array.isArray(data.elements)) break;
      } catch (e) {}
      if (i === 0) {
        const earlyBan = await banPromise;
        if (earlyBan.length > 0) break; // BAN a déjà répondu avec des rues réelles : ne pas dépasser le timeout client
      }
    }
    const banStreets = await banPromise;

    const streets = [], seenSt = new Set();
    const pois = [], seenPoi = new Set();
    for (const bs of banStreets) {
      const nk = geoNormSrv(bs.name);
      if (nk && !seenSt.has(nk) && streets.length < 45) {
        seenSt.add(nk);
        streets.push({ name: bs.name, pos: bs.pos, postalCode: bs.postalCode || "" });
      }
    }
    for (const el of (data && data.elements) || []) {
      const tags = el.tags || {};
      const name = String(tags.name || "").trim();
      if (!name) continue;
      const pLat = el.lat != null ? el.lat : (el.center && el.center.lat);
      const pLon = el.lon != null ? el.lon : (el.center && el.center.lon);
      if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) continue;
      if (tags.highway && !tags.shop && !tags.amenity && !tags.railway) {
        const nk = geoNormSrv(name);
        if (!seenSt.has(nk) && streets.length < 45) {
          seenSt.add(nk);
          streets.push({ name, pos: [+pLat.toFixed(6), +pLon.toFixed(6)] });
        }
      } else if (tags.shop || tags.amenity || tags.railway) {
        const nk = geoNormSrv(name);
        if (!seenPoi.has(nk) && pois.length < 35) {
          seenPoi.add(nk);
          pois.push({
            name,
            kind: tags.shop || tags.amenity || tags.railway || "poi",
            street: tags["addr:street"] || "",
            housenumber: tags["addr:housenumber"] || "",
            pos: [+pLat.toFixed(6), +pLon.toFixed(6)]
          });
        }
      }
    }
    const out = { commune: comm, streets, pois };
    geoLruSet(communeFeatCacheSrv, COMMUNE_CACHE_MAX, key, out, streets.length > 0 || pois.length > 0);
    return out;
  })().finally(() => inflightGeoSrv.delete("cf:" + key));

  inflightGeoSrv.set("cf:" + key, task);
  return task;
}

function splitAddressSrv(rawAddr){
  const s = String(rawAddr || "").trim();
  if (!s || /^(a|rn|n|d|autoroute|pk)\s*\d/i.test(s)) return { streetNum: "", streetName: s };
  const m = /^\s*(\d{1,5}(?:\s*(?:bis|ter|quater|[a-d]))?(?:[-\/]\d{1,5}[a-z]?)?)[,\s]+(.+?)\s*$/i.exec(s);
  if (m && /[a-zà-ÿ]/i.test(m[2])) return { streetNum: m[1].replace(/\s+/g, " ").trim(), streetName: m[2].trim() };
  return { streetNum: "", streetName: s };
}

async function fetchCommunesByPostalCodeServer(cp){
  const cleanCp = String(cp || "").replace(/\D/g, "").slice(0, 5);
  if (!/^\d{5}$/.test(cleanCp)) return [];
  const cached = geoLruGet(postalCommuneCacheSrv, cleanCp);
  if (cached !== undefined) return cached;
  if (inflightGeoSrv.has("cp:" + cleanCp)) return inflightGeoSrv.get("cp:" + cleanCp);

  const task = (async () => {
    const out = [];
    const seen = new Set();
    const pushItem = (name, codeInsee, pos) => {
      const cleanName = String(name || "").trim();
      if (!cleanName) return;
      const k = geoNormSrv(cleanName);
      if (seen.has(k)) return;
      seen.add(k);
      out.push({
        name: cleanName,
        codeInsee: codeInsee || "",
        postalCode: cleanCp,
        pos: (Array.isArray(pos) && Number.isFinite(pos[0]) && Number.isFinite(pos[1])) ? [+pos[0].toFixed(6), +pos[1].toFixed(6)] : null
      });
    };
    try {
      const u = "https://geo.api.gouv.fr/communes?codePostal=" + encodeURIComponent(cleanCp) + "&fields=nom,code,codesPostaux,centre&format=json&geometry=centre";
      const arr = await fetchJsonTimed(u, {}, 4000);
      if (Array.isArray(arr)) {
        for (const c of arr) {
          const coords = c.centre && Array.isArray(c.centre.coordinates) ? c.centre.coordinates : null;
          pushItem(c.nom, c.code, coords && coords.length >= 2 ? [coords[1], coords[0]] : null);
        }
      }
    } catch (e) {}

    if (!out.length) {
      try {
        const uBan = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(cleanCp) + "&postcode=" + encodeURIComponent(cleanCp) + "&type=municipality&limit=20";
        const j = await fetchJsonTimed(uBan, {}, 4000);
        for (const f of (j && j.features) || []) {
          const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
          pushItem(pr.city || pr.name, pr.citycode, (Array.isArray(coords) && coords.length >= 2) ? [coords[1], coords[0]] : null);
        }
      } catch (e) {}
    }

    out.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    geoLruSet(postalCommuneCacheSrv, GEO_CACHE_MAX, cleanCp, out, out.length > 0);
    return out;
  })().finally(() => inflightGeoSrv.delete("cp:" + cleanCp));

  inflightGeoSrv.set("cp:" + cleanCp, task);
  return task;
}

async function fetchPostalCodeForCommuneServer(commune, lat, lon){
  const comm = String(commune || "").trim().slice(0, 80);
  if (comm.length < 2) return null;
  const biasPos = (Number.isFinite(lat) && Number.isFinite(lon)) ? [lat, lon] : null;
  const key = geoNormSrv(comm) + "|" + (biasPos ? `${biasPos[0].toFixed(2)},${biasPos[1].toFixed(2)}` : "");
  const cached = geoLruGet(communeCpCacheSrv, key);
  if (cached !== undefined) return cached;
  if (inflightGeoSrv.has("ccp:" + key)) return inflightGeoSrv.get("ccp:" + key);

  const task = (async () => {
    let best = null;
    try {
      const u = "https://geo.api.gouv.fr/communes?nom=" + encodeURIComponent(comm) + "&boost=population&limit=8&fields=nom,code,codesPostaux,centre";
      const arr = await fetchJsonTimed(u, {}, 3800);
      if (Array.isArray(arr) && arr.length) {
        const targetNorm = geoNormSrv(comm);
        let bestSc = -1e9;
        for (const c of arr) {
          const cps = Array.isArray(c.codesPostaux) ? c.codesPostaux.filter(x => /^\d{5}$/.test(x)) : [];
          if (!cps.length) continue;
          const coords = c.centre && Array.isArray(c.centre.coordinates) ? c.centre.coordinates : null;
          const pos = (coords && coords.length >= 2) ? [coords[1], coords[0]] : null;
          const d = (biasPos && pos) ? haversineKmSrv(biasPos, pos) : 0;
          if (biasPos && pos && d > 35) continue;
          let sc = geoNormSrv(c.nom) === targetNorm ? 100 : (geoNormSrv(c.nom).startsWith(targetNorm) ? 60 : 20);
          sc -= d * 3;
          if (sc > bestSc) {
            bestSc = sc;
            best = { commune: c.nom, postalCode: cps[0], postalCodes: cps, pos };
          }
        }
      }
    } catch (e) {}
    if (!best) {
      try {
        const uBan = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(comm) + "&type=municipality&limit=5" + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "");
        const j = await fetchJsonTimed(uBan, {}, 3800);
        for (const f of (j && j.features) || []) {
          const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
          if (!pr.postcode) continue;
          const pos = (Array.isArray(coords) && coords.length >= 2) ? [+coords[1].toFixed(6), +coords[0].toFixed(6)] : null;
          if (biasPos && pos && haversineKmSrv(biasPos, pos) > 35) continue;
          best = { commune: pr.city || pr.name || comm, postalCode: String(pr.postcode), postalCodes: [String(pr.postcode)], pos };
          break;
        }
      } catch (e) {}
    }
    geoLruSet(communeCpCacheSrv, COMMUNE_CACHE_MAX, key, best, !!best);
    return best;
  })().finally(() => inflightGeoSrv.delete("ccp:" + key));

  inflightGeoSrv.set("ccp:" + key, task);
  return task;
}

const STREET_STOPWORDS_SRV = new Set([
  "rue","r","avenue","av","boulevard","bd","blvd","chemin","chem","ch",
  "impasse","imp","route","rte","allee","allees","place","pl","cours",
  "quai","passage","pass","square","sq","sentier","voie","cite",
  "lotissement","lot","residence","res","hameau","ham","lieudit","lieu","dit",
  "faubourg","fg","de","du","des","d","la","le","les","l","a","au","aux","en","et","sur","sous"
]);

function extractCoreStreetTokensSrv(raw){
  const toks = geoNormSrv(raw).split(" ").filter(Boolean);
  const nonStop = toks.filter(w => !STREET_STOPWORDS_SRV.has(w));
  const core = nonStop.filter((w, i) => w.length >= 2 || (nonStop.length === 1 && i === 0));
  return { allTokens: toks, coreTokens: core };
}

function scoreStreetMatchSrv(streetText, labelText, qNorm, allTokens, coreTokens){
  const stNorm = geoNormSrv(streetText);
  const stWords = stNorm.split(" ").filter(Boolean);
  const lbWords = geoNormSrv(labelText).split(" ").filter(Boolean);
  if (coreTokens.length > 0) {
    let hits = 0;
    for (const cw of coreTokens) {
      const cwSing = (cw.length >= 5 && cw.endsWith("s")) ? cw.slice(0, -1) : "";
      const matched = stWords.some(tw => tw.startsWith(cw) || (cw.length >= 4 && tw.includes(cw)) || (cwSing && tw.startsWith(cwSing)))
        || lbWords.some(lw => lw.startsWith(cw) || (cwSing && lw.startsWith(cwSing)));
      if (matched) hits++;
    }
    if (hits === 0) return -1;
    let sc = hits * 80;
    if (hits === coreTokens.length) sc += 100;
    if (qNorm && stNorm.startsWith(qNorm)) sc += 70;
    else if (qNorm && stNorm.includes(qNorm)) sc += 35;
    if (allTokens.length && allTokens.every(w => stWords.some(tw => tw.startsWith(w)))) sc += 30;
    return sc;
  }
  let sc = 0;
  if (qNorm && stNorm.startsWith(qNorm)) sc += 60;
  else if (qNorm && stNorm.includes(qNorm)) sc += 30;
  else if (allTokens.length && allTokens.every(w => stWords.some(tw => tw.startsWith(w)))) sc += 20;
  else if (allTokens.length) return -1;
  return sc;
}

async function suggestAddressesServer(opts){
  const qRaw = String(opts.q || "").trim().slice(0, 140);
  const numRaw = String(opts.streetNum || "").trim().slice(0, 20);
  const streetRaw = String(opts.streetName || qRaw).trim().slice(0, 120);
  const commune = String(opts.commune || "").trim().slice(0, 80);
  const cp = /^\d{5}$/.test(String(opts.cp || "").trim()) ? String(opts.cp).trim() : "";
  const lat = parseCoord(opts.lat), lon = parseCoord(opts.lon);
  const biasPos = (Number.isFinite(lat) && Number.isFinite(lon)) ? [lat, lon] : null;
  const limit = Math.min(12, Math.max(3, +opts.limit || 8));
  const baseQ = ([numRaw, streetRaw].filter(Boolean).join(" ").trim() || qRaw);
  if (baseQ.length < 2) return [];

  const key = [geoNormSrv(baseQ), geoNormSrv(commune), cp, biasPos ? `${biasPos[0].toFixed(2)},${biasPos[1].toFixed(2)}` : "", limit].join("|");
  const cached = geoLruGet(addrSuggestCacheSrv, key);
  if (cached !== undefined) return cached;
  if (inflightGeoSrv.has("as:" + key)) return inflightGeoSrv.get("as:" + key);

  const task = (async () => {
    const banLimit = Math.min(24, Math.max(limit * 2, 16));
    const queryBanQ = async (rawTerm, withPostcode) => {
      const sq = commune && !geoNormSrv(rawTerm).includes(geoNormSrv(commune)) ? `${rawTerm} ${commune}` : rawTerm;
      const u = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(sq)
        + "&index=address&autocomplete=1&limit=" + banLimit
        + (withPostcode && cp ? "&postcode=" + encodeURIComponent(cp) : "")
        + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "");
      return await fetchJsonTimed(u, {}, 3800);
    };

    const qNorm = geoNormSrv(streetRaw || baseQ);
    const commNorm = geoNormSrv(commune);
    const { allTokens, coreTokens } = extractCoreStreetTokensSrv(streetRaw || baseQ);
    const out = [];
    const seen = new Set();

    const collectFeatures = (json) => {
      for (const f of (json && json.features) || []) {
        const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) continue;
        if (pr.type === "municipality") continue;
        const pos = [+coords[1].toFixed(6), +coords[0].toFixed(6)];
        const parsed = splitAddressSrv(pr.name || "");
        const sNum = pr.housenumber || parsed.streetNum || (pr.type === "street" ? numRaw : "");
        const sName = pr.street || parsed.streetName || pr.name || "";
        const sCp = pr.postcode || cp || "";
        const sComm = pr.city || commune || "";
        if (!sName) continue;
        if (biasPos && commNorm && geoNormSrv(sComm) !== commNorm && haversineKmSrv(biasPos, pos) > 25) continue;
        const matchSc = scoreStreetMatchSrv(sName, pr.label || "", qNorm, allTokens, coreTokens);
        if (matchSc < 0) continue; // écarter les rues hors sujet (ex. « Rue de la Libération » quand on cherche « rue de la fontaine »)
        const dedup = `${geoNormSrv(sNum)}|${geoNormSrv(sName)}|${sCp}|${geoNormSrv(sComm)}`;
        if (seen.has(dedup)) continue;
        seen.add(dedup);
        let sc = (pr.score ? (+pr.score * 50) : 25) + matchSc;
        if (commNorm && geoNormSrv(sComm) === commNorm) sc += 45;
        if (cp && sCp === cp) sc += 35;
        if (pr.housenumber && numRaw && geoNormSrv(pr.housenumber).startsWith(geoNormSrv(numRaw))) sc += 30;
        if (biasPos) sc -= Math.min(35, haversineKmSrv(biasPos, pos) * 2);
        out.push({
          label: pr.label || [sNum, sName, sCp, sComm].filter(Boolean).join(" "),
          streetNum: sNum,
          streetName: sName,
          postalCode: sCp,
          commune: sComm,
          type: pr.type || "street",
          pos,
          source: "ban",
          _sc: sc
        });
      }
    };

    let json = null;
    try { json = await queryBanQ(baseQ, true); } catch (e) {}
    if (cp && (!json || !Array.isArray(json.features) || json.features.length === 0)) {
      try { json = await queryBanQ(baseQ, false); } catch (e) {}
    }
    collectFeatures(json);

    // Si la requête complète ("rue de la fontaine") a saturé BAN sur des préfixes ("rue de la ..."), relancer sur les mots distinctifs ("fontaine")
    if (out.length === 0 && coreTokens.length > 0) {
      const coreQ = coreTokens.join(" ").trim();
      if (coreQ && geoNormSrv(coreQ) !== geoNormSrv(baseQ)) {
        let json2 = null;
        try { json2 = await queryBanQ(coreQ, true); } catch (e) {}
        if (cp && (!json2 || !Array.isArray(json2.features) || json2.features.length === 0)) {
          try { json2 = await queryBanQ(coreQ, false); } catch (e) {}
        }
        collectFeatures(json2);
      }
    }

    out.sort((a, b) => b._sc - a._sc);
    const trimmed = out.slice(0, limit).map(({ _sc, ...rest }) => rest);
    geoLruSet(addrSuggestCacheSrv, GEO_CACHE_MAX, key, trimmed, trimmed.length > 0);
    return trimmed;
  })().finally(() => inflightGeoSrv.delete("as:" + key));

  inflightGeoSrv.set("as:" + key, task);
  return task;
}

// =========================================================================
// MÉTÉO EN DIRECT (Open-Meteo gratuit sans clé, cache 10 min)
// =========================================================================
const weatherCacheSrv = new Map();
const inflightWeatherSrv = new Map();
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const WEATHER_CACHE_MAX = 64;
const WEATHER_API_BASE = process.env.WEATHER_API_BASE || "https://api.open-meteo.com/v1/forecast";

function mapWmoWeatherSrv(code, isDay, tempC, windKmh, gustKmh, precipMm){
  const c = +code || 0;
  let condition = "clear";
  let label = isDay ? "Ciel dégagé" : "Nuit claire";
  let icon = isDay ? "☀️" : "🌙";
  if (c === 1 || c === 2) { condition = "cloudy"; label = "Peu nuageux"; icon = isDay ? "🌤️" : "☁️"; }
  else if (c === 3) { condition = "cloudy"; label = "Couvert"; icon = "☁️"; }
  else if (c === 45 || c === 48) { condition = "fog"; label = c === 48 ? "Brouillard givrant" : "Brouillard"; icon = "🌫️"; }
  else if (c >= 51 && c <= 57) { condition = "rain"; label = (c === 56 || c === 57) ? "Bruine verglaçante" : "Bruine"; icon = "🌦️"; }
  else if (c >= 61 && c <= 65) { condition = "rain"; label = c >= 65 ? "Pluie forte" : (c >= 63 ? "Pluie modérée" : "Pluie faible"); icon = "🌧️"; }
  else if (c === 66 || c === 67) { condition = "snow"; label = "Pluie verglaçante"; icon = "🧊"; }
  else if (c >= 71 && c <= 77) { condition = "snow"; label = c >= 75 ? "Neige forte" : "Chutes de neige"; icon = "❄️"; }
  else if (c >= 80 && c <= 82) { condition = "rain"; label = c >= 82 ? "Fortes averses" : "Averses"; icon = "🌧️"; }
  else if (c === 85 || c === 86) { condition = "snow"; label = "Averses de neige"; icon = "🌨️"; }
  else if (c >= 95 && c <= 99) { condition = "storm"; label = c >= 96 ? "Orage violent / Grêle" : "Orage"; icon = "⛈️"; }

  const gust = Math.max(+windKmh || 0, +gustKmh || 0);
  if (condition === "clear" && tempC >= 28) {
    condition = "heat";
    label = tempC >= 33 ? "Forte chaleur / Canicule" : "Temps chaud et sec";
    icon = "🔥";
  } else if (gust >= 75 && condition !== "storm" && condition !== "snow") {
    condition = "storm";
    label = "Coup de vent / Rafales";
    icon = "💨";
  }

  let vigilance = "verte";
  let impact = "Conditions normales · Circulation fluide";
  if (condition === "storm" || gust >= 85 || (condition === "rain" && precipMm >= 6) || tempC >= 34 || c === 66 || c === 67) {
    vigilance = "orange";
    if (condition === "storm" || gust >= 85) impact = "Vigilance vent/orage : vitesse routière -10 %, hausse AVP, chutes d'arbres et inondations";
    else if (tempC >= 34) impact = "Vigilance canicule : hausse feux de végétation/forêt et coups de chaleur";
    else impact = "Vigilance intempéries : vitesse routière -10 %, risque verglas/inondation";
  } else if (condition === "snow" || condition === "fog" || (condition === "rain" && precipMm >= 1.5) || gust >= 55 || tempC <= 0 || tempC >= 28) {
    vigilance = "jaune";
    if (condition === "snow" || tempC <= 0) impact = "Chaussée glissante (-10 % vitesse) · Hausse verglas, salage et AVP";
    else if (condition === "fog") impact = "Visibilité réduite · Hausse AVP sur voies rapides";
    else if (tempC >= 28) impact = "Temps chaud et sec · Risque accru feux de végétation & malaises";
    else impact = "Chaussée humide · Risque accru AVP et pompages";
  }

  return { condition, label, icon, vigilance, impact };
}

async function fetchWeatherServer(latRaw, lonRaw){
  if (Number.isFinite(latRaw) && (latRaw < -90 || latRaw > 90)) return null;
  if (Number.isFinite(lonRaw) && (lonRaw < -180 || lonRaw > 180)) return null;
  const lat = Number.isFinite(latRaw) ? latRaw : 49.1829;
  const lon = Number.isFinite(lonRaw) ? lonRaw : -0.3707;
  const key = `${lat.toFixed(1)},${lon.toFixed(1)}`;
  const now = Date.now();
  const cached = weatherCacheSrv.get(key);
  if (cached && (now - cached.at) < WEATHER_CACHE_TTL_MS) {
    return Object.assign({ cached: true }, cached.data);
  }
  if (inflightWeatherSrv.has(key)) return inflightWeatherSrv.get(key);
  const task = (async () => {
    const u = `${WEATHER_API_BASE}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}`
      + "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m"
      + "&timezone=Europe%2FParis";
    const j = await fetchJsonTimed(u, {}, 4500);
    const cur = j && j.current;
    if (!cur || typeof cur.temperature_2m !== "number") return null;
    const tempC = Math.round(cur.temperature_2m * 10) / 10;
    const feelsC = typeof cur.apparent_temperature === "number" ? Math.round(cur.apparent_temperature * 10) / 10 : tempC;
    const humidity = Math.round(+cur.relative_humidity_2m || 0);
    const windKmh = Math.round(+cur.wind_speed_10m || 0);
    const gustKmh = Math.round(+cur.wind_gusts_10m || windKmh);
    const precipMm = Math.round((+cur.precipitation || 0) * 10) / 10;
    const cloudPct = Math.round(+cur.cloud_cover || 0);
    const isDay = cur.is_day !== 0;
    const code = +cur.weather_code || 0;
    const mapped = mapWmoWeatherSrv(code, isDay, tempC, windKmh, gustKmh, precipMm);
    const data = {
      lat: +lat.toFixed(4),
      lon: +lon.toFixed(4),
      tempC,
      feelsC,
      humidity,
      windKmh,
      gustKmh,
      precipMm,
      cloudPct,
      isDay,
      weatherCode: code,
      condition: mapped.condition,
      label: mapped.label,
      icon: mapped.icon,
      vigilance: mapped.vigilance,
      impact: mapped.impact,
      source: "open-meteo",
      updatedAt: Date.now()
    };
    weatherCacheSrv.set(key, { at: Date.now(), data });
    if (weatherCacheSrv.size > WEATHER_CACHE_MAX) {
      const oldest = weatherCacheSrv.keys().next().value;
      if (oldest !== undefined) weatherCacheSrv.delete(oldest);
    }
    return Object.assign({ cached: false }, data);
  })().finally(() => inflightWeatherSrv.delete(key));
  inflightWeatherSrv.set(key, task);
  return task;
}

function canActAsUser(user, reqAcc, req) {
  if (!user) return false;
  if (isAdmin(req)) return true;
  if (reqAcc) return sameUser(reqAcc.username, user);
  // Si un compte enregistré porte ce pseudo, interdire toute usurpation sans jeton X-Account-Token
  return !accFind(user);
}

const server = http.createServer(async (req, res) => {
 try {
  purge();
  applyCors(req, res);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, "http://x");
  const parts = url.pathname.replace(/\/+$/, "").split("/").filter(Boolean); // ["api","sessions",id,action]
  if (parts[0] !== "api") return send(res, 404, { error: "not_found" });

  if (parts[1] === "health") {
    const mem = process.memoryUsage();
    return send(res, 200, {
      ok: true,
      sessions: sessions.length,
      max: MAX_SESSIONS,
      liveStates: live.size,
      onlinePlayers: getOnlineSnapshot().count,
      rssMB: Math.round(mem.rss / 1048576),
      heapUsedMB: Math.round(mem.heapUsed / 1048576),
      uptimeSec: Math.round(process.uptime())
    });
  }
  if (parts[1] === "weather" && req.method === "GET") {
    if (!proxyRateOk(clientIp(req), 90)) return send(res, 429, { ok: false, error: "trop_de_requetes" });
    try {
      const latQ = parseCoord(url.searchParams.get("lat"));
      const lonQ = parseCoord(url.searchParams.get("lon"));
      if ((Number.isFinite(latQ) && (latQ < -90 || latQ > 90)) || (Number.isFinite(lonQ) && (lonQ < -180 || lonQ > 180))) {
        return send(res, 400, { ok: false, error: "coordonnees_invalides" });
      }
      const w = await fetchWeatherServer(latQ, lonQ);
      if (!w) return send(res, 200, { ok: false, error: "weather_unavailable" });
      return send(res, 200, Object.assign({ ok: true }, w));
    } catch (e) {
      return send(res, 200, { ok: false, error: "weather_unavailable" });
    }
  }
  if (parts[1] === "geocode" && req.method === "GET") {
    if (!proxyRateOk(clientIp(req), 90)) return send(res, 429, { ok: false, hit: null, error: "trop_de_requetes" });
    try {
      const hit = await geocodeServer({
        q: url.searchParams.get("q") || "",
        commune: url.searchParams.get("commune") || "",
        kind: url.searchParams.get("kind") || "any",
        lat: url.searchParams.get("lat"),
        lon: url.searchParams.get("lon"),
        maxKm: url.searchParams.get("maxKm")
      });
      return send(res, 200, { ok: true, hit });
    } catch (e) {
      return send(res, 200, { ok: false, hit: null });
    }
  }
  if (parts[1] === "commune-features" && req.method === "GET") {
    if (!proxyRateOk(clientIp(req), 90)) return send(res, 429, { ok: false, streets: [], pois: [], error: "trop_de_requetes" });
    try {
      const data = await fetchCommuneFeaturesServer(
        url.searchParams.get("commune") || "",
        parseCoord(url.searchParams.get("lat")),
        parseCoord(url.searchParams.get("lon"))
      );
      return send(res, 200, Object.assign({ ok: true }, data));
    } catch (e) {
      return send(res, 200, { ok: false, streets: [], pois: [] });
    }
  }
  if (parts[1] === "postal-communes" && req.method === "GET") {
    if (!proxyRateOk(clientIp(req), 90)) return send(res, 429, { ok: false, communes: [], error: "trop_de_requetes" });
    try {
      const communes = await fetchCommunesByPostalCodeServer(url.searchParams.get("cp") || "");
      return send(res, 200, { ok: true, communes });
    } catch (e) {
      return send(res, 200, { ok: false, communes: [] });
    }
  }
  if (parts[1] === "commune-cp" && req.method === "GET") {
    if (!proxyRateOk(clientIp(req), 90)) return send(res, 429, { ok: false, postalCode: "", postalCodes: [], error: "trop_de_requetes" });
    try {
      const hit = await fetchPostalCodeForCommuneServer(
        url.searchParams.get("commune") || "",
        parseCoord(url.searchParams.get("lat")),
        parseCoord(url.searchParams.get("lon"))
      );
      return send(res, 200, Object.assign({ ok: !!hit }, hit || { postalCode: "", postalCodes: [] }));
    } catch (e) {
      return send(res, 200, { ok: false, postalCode: "", postalCodes: [] });
    }
  }
  if (parts[1] === "address-suggest" && req.method === "GET") {
    if (!proxyRateOk(clientIp(req), 90)) return send(res, 429, { ok: false, suggestions: [], error: "trop_de_requetes" });
    try {
      const suggestions = await suggestAddressesServer({
        q: url.searchParams.get("q") || "",
        streetNum: url.searchParams.get("num") || "",
        streetName: url.searchParams.get("street") || "",
        commune: url.searchParams.get("commune") || "",
        cp: url.searchParams.get("cp") || "",
        lat: url.searchParams.get("lat"),
        lon: url.searchParams.get("lon"),
        limit: url.searchParams.get("limit")
      });
      return send(res, 200, { ok: true, suggestions });
    } catch (e) {
      return send(res, 200, { ok: false, suggestions: [] });
    }
  }
  if (parts[1] === "bugs") return await handleBugs(req, res, parts, url);
  if (parts[1] === "accounts") return await handleAccounts(req, res, parts, url);
  if (parts[1] === "llm") return await handleLlm(req, res, parts, url);
  if (parts[1] === "groupements") return await handleGroupements(req, res, parts, url);
  if (parts[1] === "presence") {
    const pAcc = accFromReq(req);
    if (req.method === "GET") {
      return send(res, 200, getOnlineSnapshot());
    }
    if (req.method === "POST") {
      if (parts[2] === "leave") {
        if (pAcc) presenceMap.delete(pAcc.username.toLowerCase());
        return send(res, 200, { ok: true });
      }
      if (!pAcc) return send(res, 200, Object.assign({ unauthenticated: true }, getOnlineSnapshot()));
      const pBody = await readBody(req);
      if (pBody && pBody._tooLarge) return send(res, 413, { error: "payload_trop_volumineux" });
      const st = ["portal", "postes", "solo", "multi"].includes(pBody.status) ? pBody.status : "portal";
      const sId = pBody.sessionId ? cleanName(pBody.sessionId, 32) : null;
      const sessObj = sId ? sessions.find(x => x.id === sId) : null;
      const nowP = Date.now();
      presenceMap.set(pAcc.username.toLowerCase(), {
        username: pAcc.username,
        status: st,
        sessionId: sId,
        sessionName: (sessObj && sessObj.name) || cleanName(pBody.sessionName, 60) || null,
        openedBy: (sessObj && (sessObj.openedBy || sessObj.host)) || null,
        dept: (sessObj && sessObj.dept) || (pBody.dept ? cleanName(pBody.dept, 4) : null),
        poste: pBody.poste ? Math.max(1, Math.min(6, +pBody.poste || 1)) : null,
        lastSeen: nowP
      });
      const prevLogin = Number(pAcc.lastLogin) || 0;
      pAcc.lastLogin = nowP;
      if (nowP - prevLogin > 60000) {
        pAcc._lastLoginSavedAt = nowP;
        saveAcc();
      }
      return send(res, 200, { ok: true, onlineCount: getOnlineSnapshot().count });
    }
    return send(res, 405, { error: "method_not_allowed" });
  }
  if (parts[1] !== "sessions") return send(res, 404, { error: "not_found" });

  const body = req.method === "GET" ? {} : await readBody(req);
  if (body && body._tooLarge) return send(res, 413, { error: "payload_trop_volumineux" });
  const reqAcc = accFromReq(req);
  // L'identité authentifiée (X-Account-Token) prime toujours sur body.user
  const user = reqAcc ? reqAcc.username : cleanName(body.user || url.searchParams.get("user"), 40);

  // GET /api/sessions
  if (parts.length === 2 && req.method === "GET") return send(res, 200, listView());

  // POST /api/sessions  {name, user, poste}
  if (parts.length === 2 && req.method === "POST") {
    if (!isAdmin(req) && !proxyRateOk("sess:" + clientIp(req), 20)) return send(res, 429, { error: "trop_de_requetes" });
    if (!user) return send(res, 400, { error: "utilisateur_requis" });
    if (!canActAsUser(user, reqAcc, req)) return send(res, 401, { error: "authentification_requise" });
    const reqPoste = +(body.poste || 1);
    if (!POSTES[reqPoste]) return send(res, 400, { error: "poste_invalide" });
    const mine = sessions.find(s => sameUser(s.createdBy || s.openedBy || s.host, user));
    if (mine) { // le créateur retrouve sa session au lieu d'en ouvrir une deuxième
      if (!mine.createdBy) mine.createdBy = user;
      if (!mine.openedBy) mine.openedBy = mine.createdBy;
      if (mine.createdByTokenUid === undefined) {
        mine.createdByTokenUid = (reqAcc && sameUser(reqAcc.username, user)) ? reqAcc.username.toLowerCase() : null;
      }
      if (sameUser(mine.host, user) && reqAcc && sameUser(reqAcc.username, user)) {
        mine.hostTokenUid = reqAcc.username.toLowerCase();
      }
      const r = seatUser(mine, user, reqPoste, reqAcc, req);
      if (r.status === 200) r.body.reused = true;
      return send(res, r.status, r.body);
    }
    if (sessions.length >= MAX_SESSIONS) return send(res, 409, Object.assign({ error: "quota" }, listView()));
    const tokUid = (reqAcc && sameUser(reqAcc.username, user)) ? reqAcc.username.toLowerCase() : null;
    const s = {
      id: crypto.randomBytes(6).toString("hex"),
      name: cleanName(body.name, 60) || "SDIS 14 - Garde opérationnelle",
      host: user,
      createdBy: user,
      openedBy: user,
      createdByTokenUid: tokUid,
      hostTokenUid: tokUid,
      dept: cleanName(body.dept, 4) || "14", createdAt: Date.now(), lastActive: Date.now(), seats: {}
    };
    const r = seatUser(s, user, reqPoste, reqAcc, req);
    if (r.status !== 200) return send(res, r.status, r.body);
    sessions.push(s);
    save();
    return send(res, 201, r.body);
  }

  const s = sessions.find(x => x.id === parts[2]);
  if (!s) {
    const c = closed.get(parts[2]);
    if (c) return send(res, 410, { error: "session_fermee", by: c.by, reason: c.reason });
    return send(res, 404, { error: "session_inconnue" });
  }

  // DELETE /api/sessions/:id  {user, force?}  (UNIQUEMENT le joueur ayant créé la session, ou un administrateur)
  if (parts.length === 3 && req.method === "DELETE") {
    const admin = isAdmin(req);
    const creator = s.createdBy || s.openedBy || s.host;
    const creatorUid = s.createdByTokenUid || (sameUser(creator, s.host) ? s.hostTokenUid : null);
    const creatorVerified = sameUser(creator, user)
      && canActAsUser(user, reqAcc, req)
      && (!creatorUid || (reqAcc && sameUser(reqAcc.username, creatorUid)));
    if (!creatorVerified && !admin) {
      return send(res, 403, { error: "reserve_au_createur_ou_admin", createdBy: creator });
    }
    const allOnline = Object.values(s.seats || {}).filter(x => x && x.user).map(x => x.user);
    const otherOnline = allOnline.filter(u => !sameUser(u, user));
    const force = !!(body.force || url.searchParams.get("force") === "1");
    if (otherOnline.length > 0 && !force) {
      return send(res, 409, {
        error: "joueurs_connectes",
        count: allOnline.length,
        otherCount: otherOnline.length,
        players: allOnline,
        otherPlayers: otherOnline,
        session: view(s)
      });
    }
    sessions = sessions.filter(x => x !== s); save();
    markClosed(s.id, creatorVerified ? user : (user || "un administrateur") + " (administrateur)", admin && !creatorVerified ? "admin" : "supprimee");
    dropLive(s.id);
    return send(res, 200, { ok: true });
  }
  // GET /api/sessions/:id/state?since=rev  (invités & reprise après pause)
  if (parts[3] === "state" && req.method === "GET") {
    tickEmptySessionHospitals(s, Date.now());
    const L = liveOf(s.id);
    const since = +url.searchParams.get("since") || 0;
    const out = {
      rev: L.rev,
      opSeq: L.opSeq || 0,
      host: s.host,
      createdBy: s.createdBy || s.openedBy || s.host,
      hostOnline: view(s).hostOnline,
      paused: Object.keys(s.seats).length === 0 && !!s.pausedAt,
      pausedAt: s.pausedAt || (L.state && L.state.pausedAt) || 0,
      stateAt: L.stateAt
    };
    if (L.state && L.rev > since) out.state = L.state;
    return send(res, 200, out);
  }
  // Messagerie de la salle : GET /api/sessions/:id/chat?since=n   POST {user, text}
  if (parts[3] === "chat") {
    const L = liveOf(s.id);
    L.chat = L.chat || []; L.chatSeq = L.chatSeq || 0;
    if (req.method === "GET") {
      const since = +url.searchParams.get("since") || 0;
      return send(res, 200, { seq: L.chatSeq, messages: L.chat.filter(m => m.n > since) });
    }
    if (req.method === "POST") {
      if (!canActAsUser(user, reqAcc, req)) return send(res, 401, { error: "authentification_requise" });
      const seat = Object.keys(s.seats).find(p => sameUser(s.seats[p].user, user));
      if (!user || !seat) return send(res, 403, { error: "pas_dans_la_session" });
      const text = String(body.text || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 400);
      if (!text) return send(res, 400, { error: "message_vide" });
      const rawBot = sameUser(s.host, user) ? String(body.asBot || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40) : "";
      const asBot = rawBot || "";
      const rateKey = (asBot || user).toLowerCase();
      const now = Date.now();
      if (!L.chatLast || Object.getPrototypeOf(L.chatLast) !== null) {
        L.chatLast = Object.assign(Object.create(null), L.chatLast || {});
      }
      if (Object.keys(L.chatLast).length > 500) L.chatLast = Object.create(null);
      if (now - (L.chatLast[rateKey] || 0) < (asBot ? 300 : 600)) return send(res, 429, { error: "trop_rapide" });
      L.chatLast[rateKey] = now;
      const botPoste = Math.max(1, Math.min(6, parseInt(body.botPoste, 10) || 2));
      const senderAcc = !asBot ? accFind(user) : null;
      const pr = senderAcc ? prestigeOf(senderAcc) : null;
      const m = { n: ++L.chatSeq, at: now, user: asBot || user, poste: asBot ? botPoste : +seat, isAi: !!asBot, text };
      if (pr) {
        m.rank = pr.rank;
        m.badgeIcon = pr.badgeIcon;
        m.badgeLabel = pr.badgeLabel;
        m.titleLabel = pr.titleLabel;
      }
      L.chat.push(m); if (L.chat.length > 200) L.chat.splice(0, L.chat.length - 200); dirtyLive.add(s.id);
      s.seats[seat].lastSeen = now;
      return send(res, 201, { ok: true, message: m });
    }
  }
  // GET /api/sessions/:id/ops?since=seq  (hôte)
  if (parts[3] === "ops" && req.method === "GET") {
    const L = liveOf(s.id);
    const since = +url.searchParams.get("since") || 0;
    return send(res, 200, { seq: L.opSeq, ops: L.ops.filter(o => o.seq > since) });
  }
  // PUT /api/sessions/:id/state  {user, state}  (hôte uniquement)
  if (parts[3] === "state" && req.method === "PUT") {
    const hostVerified = sameUser(s.host, user) && canActAsUser(user, reqAcc, req) && (!s.hostTokenUid || (reqAcc && sameUser(reqAcc.username, s.hostTokenUid)) || isAdmin(req));
    if (!hostVerified) return send(res, 403, { error: "reserve_a_l_hote", host: s.host });
    const L = liveOf(s.id);
    const st = body.state;
    if (!st || typeof st !== "object") return send(res, 400, { error: "etat_invalide" });
    let needFull = false;
    // Les tracés d'itinéraire inchangés arrivent sous la forme "__same__" : on reprend le précédent
    if (Array.isArray(st.units)) {
      const prev = new Map(((L.state && L.state.units) || []).map(u => [u.id, u]));
      st.units.forEach(u => {
        if (u.route === "__same__") {
          const p = prev.get(u.id);
          if (p && p.route !== undefined) u.route = p.route; else { u.route = null; needFull = true; }
        }
      });
    }
    if (!st.hospOfflineTickAt) st.hospOfflineTickAt = Date.now();
    L.state = st; L.rev++; L.stateAt = Date.now(); dirtyLive.add(s.id);
    return send(res, 200, { ok: true, rev: L.rev, needFull });
  }
  if (req.method !== "POST" || !user) return send(res, 400, { error: "requete_invalide" });
  if (!canActAsUser(user, reqAcc, req)) return send(res, 401, { error: "authentification_requise" });

  switch (parts[3]) {
    case "join": { const r = seatUser(s, user, body.poste, reqAcc, req); return send(res, r.status, r.body); }
    case "heartbeat": {
      const p = Object.keys(s.seats).find(k => sameUser(s.seats[k].user, user));
      if (!p) return send(res, 410, { error: "poste_perdu", session: view(s) });
      s.seats[p].lastSeen = Date.now(); s.lastActive = Date.now();
      return send(res, 200, { ok: true, players: Object.keys(s.seats).length });
    }
    case "leave": {
      const now = Date.now();
      const seatedBefore = Object.values(s.seats).filter(x => x && x.user).map(x => x.user);
      const wasSeated = seatedBefore.some(u => sameUser(u, user));
      const hostVerified = sameUser(s.host, user) && (!s.hostTokenUid || (reqAcc && sameUser(reqAcc.username, s.hostTokenUid)) || isAdmin(req));
      const isLastPlayer = wasSeated && seatedBefore.every(u => sameUser(u, user));
      // Si l'hôte vérifié ou le dernier opérateur assis envoie un instantané final en quittant, on le fige sur le serveur
      if (body.state && typeof body.state === "object" && wasSeated && (hostVerified || isLastPlayer)) {
        const L = liveOf(s.id);
        const st = body.state;
        if (Array.isArray(st.units)) {
          const prev = new Map(((L.state && L.state.units) || []).map(u => [u.id, u]));
          st.units.forEach(u => {
            if (u && u.route === "__same__") {
              const p = prev.get(u.id);
              u.route = (p && p.route !== undefined) ? p.route : null;
            }
          });
        }
        if (!st.hospOfflineTickAt) st.hospOfflineTickAt = now;
        L.state = st;
        L.rev++;
        L.stateAt = now;
        dirtyLive.add(s.id);
      }
      Object.keys(s.seats).forEach(p => { if (sameUser(s.seats[p].user, user)) delete s.seats[p]; });
      const pk = user.toLowerCase();
      if (presenceMap.has(pk)) {
        const pe = presenceMap.get(pk);
        if (pe.sessionId === s.id) Object.assign(pe, { status: "portal", sessionId: null, sessionName: null, poste: null, lastSeen: now });
      }
      const nowEmpty = Object.keys(s.seats).length === 0;
      if (nowEmpty) {
        markSessionAutoPaused(s, now);
      } else {
        const L = live.get(s.id);
        if (L && L.state && L.state.pausedByEmpty) {
          L.state.paused = false;
          L.state.pausedByEmpty = false;
          L.state.pausedAt = 0;
          dirtyLive.add(s.id);
        }
      }
      s.lastActive = now; save();
      return send(res, 200, { ok: true, paused: nowEmpty, pausedAt: s.pausedAt || 0 });
    }
    case "ops": { // actions d'un invité, relayées à l'hôte
      if (!Object.values(s.seats).some(x => sameUser(x.user, user))) return send(res, 403, { error: "pas_de_poste" });
      if (!proxyRateOk(`ops:${s.id}:${user.toLowerCase()}`, 120)) return send(res, 429, { error: "trop_d_actions" });
      const rawOps = Array.isArray(body.ops) ? body.ops.slice(0, 200) : [];
      const listBytes = Buffer.byteLength(JSON.stringify(rawOps), "utf8");
      if (listBytes > 128 * 1024) return send(res, 413, { error: "ops_trop_volumineux" });
      const L = liveOf(s.id);
      if (rawOps.length) {
        L.opSeq++;
        const entry = { seq: L.opSeq, user, n: +body.n || 0, ops: rawOps, at: Date.now(), _bytes: listBytes };
        L.ops.push(entry);
        L._opsBytes = (L._opsBytes || 0) + listBytes;
        while (L.ops.length > 300 || (L._opsBytes > 2 * 1024 * 1024 && L.ops.length > 1)) {
          const evicted = L.ops.shift();
          L._opsBytes = Math.max(0, (L._opsBytes || 0) - (evicted._bytes || 0));
        }
      }
      return send(res, 200, { ok: true, seq: L.opSeq });
    }
    case "claim": { // un appel ne peut être décroché que par un seul opérateur (ou collègue IA de l'hôte)
      if (!Object.values(s.seats).some(x => sameUser(x.user, user))) return send(res, 403, { error: "pas_de_poste" });
      const L = liveOf(s.id);
      if (!L.claims || Object.getPrototypeOf(L.claims) !== null) {
        L.claims = Object.assign(Object.create(null), L.claims || {});
      }
      const key = String(body.callId || "").slice(0, 64);
      if (!key || key === "__proto__" || key === "constructor" || key === "prototype") return send(res, 400, { error: "appel_requis" });
      const botUser = (body.isAiBot && body.user && sameUser(s.host, user)) ? cleanName(body.user, 40) : null;
      const claimer = botUser || user;
      const by = Object.prototype.hasOwnProperty.call(L.claims, key) ? L.claims[key] : null;
      if (by && !sameUser(by, claimer)) return send(res, 409, { error: "deja_pris", by });
      L.claims[key] = claimer;
      const keys = Object.keys(L.claims);
      if (keys.length > 2000) keys.slice(0, keys.length - 2000).forEach(k => delete L.claims[k]);
      return send(res, 200, { ok: true });
    }
    case "takeover": { // l'hôte est parti : un opérateur présent reprend la simulation
      if (s.hostTokenUid && !reqAcc && !isAdmin(req)) return send(res, 401, { error: "authentification_requise" });
      const hostSeated = Object.values(s.seats).some(x => sameUser(x.user, s.host));
      if (hostSeated && !sameUser(s.host, user)) return send(res, 409, { error: "hote_present", host: s.host });
      if (!Object.values(s.seats).some(x => sameUser(x.user, user))) return send(res, 403, { error: "pas_de_poste" });
      s.host = user;
      s.hostTokenUid = (reqAcc && sameUser(reqAcc.username, user)) ? reqAcc.username.toLowerCase() : null;
      s.lastActive = Date.now(); save();
      return send(res, 200, { ok: true, opSeq: liveOf(s.id).opSeq || 0, session: view(s) });
    }
    default: return send(res, 404, { error: "not_found" });
  }
 } catch (err) {
  console.error("HTTP handler error:", err && err.stack ? err.stack : err);
  try {
    if (!res.headersSent) send(res, 500, { error: "erreur_interne" });
    else res.end();
  } catch (e) {}
 }
});

loadLive();
server.headersTimeout = 15000;
server.requestTimeout = 80000;
server.keepAliveTimeout = 65000;
server.listen(PORT, HOST, () => console.log(`Registre des sessions FR112 sur http://${HOST}:${PORT} (max ${MAX_SESSIONS})`));
