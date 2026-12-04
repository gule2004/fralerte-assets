// =========================================================================
// MULTIJOUEUR : état partagé entre les opérateurs d'une même session
//
// - L'HÔTE fait tourner la simulation (appels, déplacements, hôpitaux…).
//   Toutes les 2 s il publie l'état sur le serveur et applique les actions
//   envoyées par les invités.
// - Les INVITÉS ne simulent rien : ils reçoivent l'état, jouent normalement
//   (décrocher, questionner l'appelant, remplir la fiche, engager…) et leurs
//   modifications sont envoyées à l'hôte sous forme d'actions.
// - Si l'hôte quitte la session, un invité reprend automatiquement la main.
// Hors session partagée (serveur injoignable), rien ne change : mode solo.
// =========================================================================
(function(){
  const API = "api/sessions/";
  const PERIOD_MS = 1500;
  const TAKEOVER_AFTER_MS = 20000;

  const NET = window.NET = {
    role: "solo",          // "solo" | "host" | "guest"
    rev: 0,                // dernière révision d'état reçue (invité)
    opSeq: 0,              // dernière action appliquée (hôte)
    n: 0,                  // compteur d'actions envoyées (invité)
    acks: {},              // hôte : dernière action appliquée par opérateur
    pending: { calls: new Map(), ints: new Map(), units: new Map(), sec: new Map(), enq: new Map(), crises: new Map() },
    pendingDeltas: [],     // invité : {n, score, handled, missed}
    pendingRadio: [], pendingLog: [],
    outbox: [],            // invité : actions pas encore envoyées
    base: null,            // invité : empreinte de l'état reçu
    routeSig: new Map(),   // hôte : signatures des tracés déjà publiés
    hostAwaySince: 0,
    busy: false,
    lastPush: 0,
    lastStateAt: 0
  };
  window.NET_ROLE = "solo";

  const me = () => (typeof getCurrentUser === "function" ? getCurrentUser() : null);
  const regId = () => (G.session && G.session.regId) || null;
  const lc = s => String(s || "").trim().toLowerCase();

  async function call(method, path, body){
    try{
      const accTok = (() => { try { return localStorage.getItem("r14_acc_token") || ""; } catch (e) { return ""; } })();
      const headers = Object.assign({}, body ? { "Content-Type": "application/json" } : {}, accTok ? { "X-Account-Token": accTok } : {});
      const r = await fetch(API + path, {
        method, cache: "no-store",
        headers: Object.keys(headers).length ? headers : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
      if(!(r.headers.get("content-type") || "").includes("application/json")) return { offline: true };
      return { status: r.status, data: await r.json() };
    }catch(e){ return { offline: true }; }
  }

  function setRole(role){
    if(NET.role === role) return;
    const prev = NET.role;
    NET.role = role;
    window.NET_ROLE = role;
    if(role === "host"){
      NET.routeSig.clear();
      NET.lastPush = 0;
      if(prev === "guest" && typeof logEv === "function"){
        logEv("Vous reprenez la main sur la simulation de la session (l'hôte est parti).", "warn");
      }
      if(typeof scheduleNextCall === "function") scheduleNextCall();
    }
    if(role === "guest"){
      if(typeof callTimer !== "undefined" && callTimer){ clearTimeout(callTimer); }
      NET.base = null;
    }
    updateBadge();
    showSharedSpeed();
  }

  // Vitesse commune : celle de l'hôte, affichée chez tous les joueurs
  function showSharedSpeed(){
    const b = document.getElementById("pSpd");
    if(!b || typeof SPEED === "undefined") return;
    const guest = NET.role === "guest";
    b.textContent = "Vitesse : x" + SPEED + (guest ? " 🔒" : (SPEED === 5 ? " (recommandé)" : (SPEED === 1 ? " (temps réel)" : "")));
    b.title = guest ? "Vitesse commune à toute la session, réglée par l'hôte (" + ((G.session && G.session.host) || "?") + ")" : "Changer la vitesse du jeu (appliquée à tous les joueurs de la session)";
    b.classList.toggle("locked", guest);
  }
  window.showSharedSpeed = showSharedSpeed;

  // -------------------------------------------------------------------
  // Badge de rôle dans la console
  // -------------------------------------------------------------------
  function updateBadge(){
    let b = document.getElementById("netRoleBadge");
    const anchor = document.getElementById("pPoste");
    if(!b && anchor){
      b = document.createElement("span");
      b.id = "netRoleBadge";
      b.className = "pill net-pill";
      anchor.parentNode.insertBefore(b, anchor);
    }
    if(!b) return;
    if(NET.role === "solo"){ b.style.display = "none"; return; }
    b.style.display = "";
    const host = (G.session && G.session.host) || "?";
    if(NET.role === "host"){
      b.textContent = "🛰 Hôte de la session";
      b.title = "Votre navigateur fait tourner la simulation pour toute la session";
      b.dataset.role = "host";
    }else{
      const stale = NET.lastStateAt && Date.now() - NET.lastStateAt > 8000;
      b.textContent = stale ? "⏳ Connexion à l'hôte…" : "🔗 Session de " + host;
      b.title = "Les appels, fiches et engins sont partagés avec les autres opérateurs";
      b.dataset.role = stale ? "wait" : "guest";
    }
  }

  // -------------------------------------------------------------------
  // HÔTE
  // -------------------------------------------------------------------
  function netSnapshot(full){
    const snap = buildSnapshot();
    delete snap.session;
    snap.acks = NET.acks;
    snap.paused = !!simPaused;
    snap.callsPaused = !!(typeof callsPaused !== "undefined" && callsPaused);
    // Engins au repos en caserne : simple liste d'identifiants
    const idle = [];
    const nextRouteSig = new Map(NET.routeSig);
    snap.units = snap.units.filter(u => {
      const isIdle = u.status === 2 && !u.missionId && !u.phase && !u.talk && !u.hold;
      if(isIdle){ idle.push(u.id); nextRouteSig.delete(u.id); }
      return !isIdle;
    });
    snap.idle = idle;
    // Tracés : envoyés seulement quand ils changent (commit routeSig uniquement après HTTP 200)
    snap.units.forEach(u => {
      const r = u.route;
      const sig = Array.isArray(r) && r.length ? r.length + ":" + JSON.stringify(r[0]) + JSON.stringify(r[r.length - 1]) : "-";
      if(!full && NET.routeSig.get(u.id) === sig) u.route = "__same__";
      else nextRouteSig.set(u.id, sig);
    });
    return { snap, nextRouteSig };
  }

  async function hostStep(){
    // 1. Actions des invités
    const r = await call("GET", encodeURIComponent(regId()) + "/ops?since=" + NET.opSeq);
    if(r.status === 404 || r.status === 410){ NET.closedInfo = r.data || {}; return "gone"; }
    if(r.status === 200 && r.data){
      if(r.data.seq < NET.opSeq) NET.opSeq = 0; // serveur redémarré
      let changed = false;
      (r.data.ops || []).forEach(batch => {
        if(batch.seq <= NET.opSeq) return;
        NET.opSeq = batch.seq;
        if(lc(batch.user) === lc(me())) return;
        try{ applyOps(batch.ops, batch.user); changed = true; }catch(e){ console.error("[net] ops", e); }
        NET.acks[batch.user] = Math.max(NET.acks[batch.user] || 0, batch.n || 0);
      });
      if(changed){ emit(); if(typeof draw === "function") draw(); }
    }
    // 2. Publication de l'état
    if(Date.now() - NET.lastPush >= 1900){
      NET.lastPush = Date.now();
      const full = NET.routeSig.size === 0;
      const built = netSnapshot(full);
      const p = await call("PUT", encodeURIComponent(regId()) + "/state", { user: me(), state: built.snap });
      if(p.status === 200){
        NET.routeSig = built.nextRouteSig;
        if(p.data && p.data.needFull) NET.routeSig.clear();
      }
      if(p.status === 403){
        if(G.session && p.data && p.data.host) G.session.host = p.data.host;
        return "lost_host";
      }
    }
  }

  // Applique les actions d'un invité sur l'état de l'hôte
  function applyOps(ops, user){
    const remap = new Map();
    ops.forEach(op => {
      if(!op || typeof op !== "object") return;
      if(op.k === "call" && op.d && typeof op.d === "object"){
        const old = G.calls.find(c => c.id === op.d.id);
        // appel déjà décroché par un autre opérateur : empêcher toute réappropriation ou effacement de takenBy
        if(old && old.takenBy && (!op.d.takenBy || lc(old.takenBy) !== lc(op.d.takenBy))) return;
        const fresh = restCall(op.d);
        if(old) mergeInto(old, fresh); else G.calls.push(fresh);
      }
      else if(op.k === "int" && op.d && typeof op.d === "object"){
        const d = op.d;
        let old = G.ints.find(i => i.id === d.id);
        const sameCall = old && ((old.call && old.call.id) === (d.call && d.call.id));
        if(old && !sameCall){ // collision d'identifiant : nouvelle intervention
          const nid = G.nextInt++;
          remap.set(d.id, nid);
          d.id = nid;
          old = null;
        }
        if(!old && d.call && G.ints.some(i => i.call && i.call.id === d.call.id && lc(i.owner) !== lc(d.owner))) return; // doublon sur un même appel
        if(old && old.owner && d.owner && lc(old.owner) !== lc(d.owner) && lc(d.owner) !== lc(user)) return;
        const fresh = restInt(d);
        if(old){ fresh.units = old.units; mergeInto(old, fresh); }
        else { G.ints.push(fresh); if(G.nextInt <= fresh.id && fresh.id - G.nextInt < 500) G.nextInt = fresh.id + 1; }
      }
      else if(op.k === "unit" && op.d && typeof op.d === "object"){
        const u = G.units.find(x => x.id === op.d.id);
        if(!u) return;
        if(op.d.missionId && remap.has(op.d.missionId)) op.d.missionId = remap.get(op.d.missionId);
        restUnit(u, op.d);
      }
      else if(op.k === "sec" && op.d && typeof op.d === "object"){
        G.secondary = G.secondary || [];
        const i = G.secondary.findIndex(s => s.id === op.d.id);
        if(i >= 0) G.secondary[i] = op.d; else G.secondary.unshift(op.d);
      }
      else if(op.k === "enq" && op.d && typeof op.d === "object"){
        G.enquetes = G.enquetes || [];
        const i = G.enquetes.findIndex(e => e.id === op.d.id);
        if(i >= 0) G.enquetes[i] = op.d; else G.enquetes.unshift(op.d);
      }
      else if(op.k === "crise" && op.d && typeof op.d === "object"){
        G.crises = G.crises || [];
        const i = G.crises.findIndex(c => c.id === op.d.id);
        if(i >= 0) G.crises[i] = op.d; else G.crises.unshift(op.d);
      }
      else if(op.k === "delta"){
        const clamp = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
        G.score += clamp(op.score, -500, 500);
        G.handled += clamp(op.handled, 0, 5);
        G.missed += clamp(op.missed, 0, 5);
        if(op.money) G.money = Math.max(0, (G.money || 0) + clamp(op.money, -200000, 200000));
      }
      else if(op.k === "prisons"){
        if(Array.isArray(op.d)) G.prisons = op.d;
      }
      else if(op.k === "customUnits"){
        if(Array.isArray(op.d)){
          const cur = Array.isArray(G.customUnits) ? G.customUnits.slice() : [];
          const byId = new Map(cur.map(x => [x && x.id, x]));
          op.d.forEach(x => { if (x && x.id != null) byId.set(x.id, x); });
          G.customUnits = Array.from(byId.values());
          if(typeof restoreCustomUnitsIntoFleet === "function") restoreCustomUnitsIntoFleet(G.customUnits);
        }
      }
      else if(op.k === "radio"){
        const safeRadio = (Array.isArray(op.e) ? op.e : []).slice(0, 40).filter(m => m && typeof m === "object").map(m => ({
          id: m.id != null ? String(m.id).slice(0, 40) : null,
          t: String(m.t || "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 12),
          dir: m.dir === "out" ? "out" : "in",
          u: String(m.u || user || "").replace(/[\u0000-\u001f]/g, "").slice(0, 60),
          text: String(m.text || "").replace(/[\u0000-\u001f]/g, " ").slice(0, 400)
        }));
        G.radio = safeRadio.concat(G.radio || []).slice(0, 250);
      }
      else if(op.k === "log"){
        const okCls = ["ok", "warn", "bad", "info", ""];
        const okPrio = ["p1", "p2", "p3", ""];
        const safeLogs = (Array.isArray(op.e) ? op.e : []).slice(0, 40).filter(x => x && typeof x === "object").map(x => ({
          t: String(x.t || "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 12),
          cls: okCls.includes(x.cls) ? x.cls : "info",
          prio: okPrio.includes(x.prio) ? x.prio : "",
          msg: "[" + String(user || "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 32) + "] " + String(x.msg || "").replace(/[\u0000-\u001f]/g, " ").slice(0, 300)
        }));
        G.log = safeLogs.concat(G.log || []).slice(0, 120);
      }
    });
    relinkUnits();
  }

  // -------------------------------------------------------------------
  // INVITÉ
  // -------------------------------------------------------------------
  const UNIT_KEYS = u => JSON.stringify([u.status, u.phase, u.mission ? u.mission.id : null, u.mission && u.mission.isEnquete ? u.mission.enqAct || null : null, u.mission && u.mission.isEnquete ? !!u.mission.enqDone : false, u.mission && u.mission.isCrise ? u.mission.slotId || null : null, u.mission && u.mission.isCrise ? !!u.mission.criseDone : false, u.mission && u.mission.isCrise ? !!u.mission.isCriseEvac : false, u.mission && u.mission.isCrise ? !!u.mission.isCriseEvacQueued : false, u.mission && u.mission.isCrise ? (u.mission.victimId || null) : null, Array.isArray(u.criseShuttleVictimIds) ? u.criseShuttleVictimIds : null, u.transportVictimId || null, u.hosp ? u.hosp.id : null, u.waitingFor || null, !!u.waitingForReinforcement, !!u.smurRequested, !!u.smurDenied, !!u.smurExamDone, !!u.smurRelay, u.expertStage || null, !!u.expertEscort, u.expertActionLabel || null, u.asCurrentActionId || null, !!u.fireAttacking, !!u.fireSupplying, u.refillStationName || null, !!u._returningFromRefill, Math.round(u.waterLevel || 0), Math.round(u.energy || 100), !!u.brokenDown, u.pairedCarrierId || null, u.carryingUnitId || null, !!u.hostileWaiting, !!u.releasedByCta, !!u.hold, u.talk || null, u.to || null, u.legStart || 0, u.legDur || 0, u.alertAt || 0, u.alertDur || 0, u.alertUntil || 0, Array.isArray(u.route) ? u.route.length : 0]);
  const entryKey = e => JSON.stringify(e);

  function fingerprint(){
    const f = { calls: new Map(), ints: new Map(), units: new Map(), sec: new Map(), enq: new Map(), crises: new Map(), radio: new Set(), log: new Set(),
      score: G.score, handled: G.handled, missed: G.missed, money: G.money || 0,
      prisons: JSON.stringify(G.prisons || []), customUnits: JSON.stringify(G.customUnits || []) };
    G.calls.forEach(c => f.calls.set(c.id, JSON.stringify(snapCall(c))));
    G.ints.forEach(i => f.ints.set(i.id, JSON.stringify(snapInt(i))));
    G.units.forEach(u => f.units.set(u.id, UNIT_KEYS(u)));
    (G.secondary || []).forEach(s => f.sec.set(s.id, JSON.stringify(s)));
    (G.enquetes || []).forEach(e => f.enq.set(e.id, JSON.stringify(e)));
    (G.crises || []).forEach(c => f.crises.set(c.id, JSON.stringify(c)));
    (G.radio || []).slice(0, 60).forEach(e => f.radio.add(entryKey(e)));
    (G.log || []).slice(0, 60).forEach(e => f.log.add(entryKey(e)));
    return f;
  }

  // Repère les modifications faites par l'invité depuis le dernier état reçu
  function collectGuestOps(){
    if(!NET.base) return;
    const b = NET.base, ops = [];
    const n = NET.n + 1;
    G.calls.forEach(c => { const j = JSON.stringify(snapCall(c)); if(b.calls.get(c.id) !== j){ ops.push({ k: "call", d: JSON.parse(j) }); b.calls.set(c.id, j); NET.pending.calls.set(c.id, n); } });
    G.ints.forEach(i => { const j = JSON.stringify(snapInt(i)); if(b.ints.get(i.id) !== j){ ops.push({ k: "int", d: JSON.parse(j) }); b.ints.set(i.id, j); NET.pending.ints.set(i.id, n); } });
    G.units.forEach(u => { const k = UNIT_KEYS(u); if(b.units.get(u.id) !== k){ ops.push({ k: "unit", d: snapUnit(u) }); b.units.set(u.id, k); NET.pending.units.set(u.id, n); } });
    (G.secondary || []).forEach(s => { const j = JSON.stringify(s); if(b.sec.get(s.id) !== j){ ops.push({ k: "sec", d: s }); b.sec.set(s.id, j); NET.pending.sec.set(s.id, n); } });
    (G.enquetes || []).forEach(e => { const j = JSON.stringify(e); if(!b.enq || b.enq.get(e.id) !== j){ ops.push({ k: "enq", d: e }); if(!b.enq) b.enq = new Map(); b.enq.set(e.id, j); NET.pending.enq.set(e.id, n); } });
    (G.crises || []).forEach(c => { const j = JSON.stringify(c); if(!b.crises || b.crises.get(c.id) !== j){ ops.push({ k: "crise", d: c }); if(!b.crises) b.crises = new Map(); b.crises.set(c.id, j); if(!NET.pending.crises) NET.pending.crises = new Map(); NET.pending.crises.set(c.id, n); } });
    const pJson = JSON.stringify(G.prisons || []);
    if(b.prisons !== pJson){ ops.push({ k: "prisons", d: JSON.parse(pJson) }); b.prisons = pJson; }
    const cuJson = JSON.stringify(G.customUnits || []);
    if(b.customUnits !== cuJson){ ops.push({ k: "customUnits", d: JSON.parse(cuJson) }); b.customUnits = cuJson; }
    const dScore = G.score - b.score, dH = G.handled - b.handled, dM = G.missed - b.missed, dMoney = (G.money || 0) - (b.money || 0);
    if(dScore || dH || dM || dMoney){
      ops.push({ k: "delta", score: dScore, handled: dH, missed: dM, money: dMoney });
      NET.pendingDeltas.push({ n, score: dScore, handled: dH, missed: dM, money: dMoney });
      b.score = G.score; b.handled = G.handled; b.missed = G.missed; b.money = G.money || 0;
    }
    const newRadio = (G.radio || []).slice(0, 60).filter(e => !b.radio.has(entryKey(e)));
    if(newRadio.length){ ops.push({ k: "radio", e: newRadio }); newRadio.forEach(e => { b.radio.add(entryKey(e)); NET.pendingRadio.push({ n, e }); }); }
    const newLog = (G.log || []).slice(0, 60).filter(e => !b.log.has(entryKey(e)));
    if(newLog.length){ ops.push({ k: "log", e: newLog }); newLog.forEach(e => { b.log.add(entryKey(e)); NET.pendingLog.push({ n, e }); }); }
    if(ops.length){ NET.n = n; NET.outbox.push({ n, ops }); }
  }

  function applyRemoteState(st){
    const ack = (st.acks && (st.acks[me()] || st.acks[Object.keys(st.acks).find(k => lc(k) === lc(me()))])) || 0;
    // Les modifications locales acquittées par l'hôte ne sont plus protégées
    ["calls", "ints", "units", "sec", "enq", "crises"].forEach(k => {
      if(NET.pending[k]) NET.pending[k].forEach((n, id) => { if(n <= ack) NET.pending[k].delete(id); });
    });
    NET.pendingDeltas = NET.pendingDeltas.filter(d => d.n > ack);
    NET.pendingRadio = NET.pendingRadio.filter(d => d.n > ack);
    NET.pendingLog = NET.pendingLog.filter(d => d.n > ack);
    // Les actions encore dans la boîte d'envoi sont protégées aussi
    const keep = { calls: new Set(NET.pending.calls.keys()), ints: new Set(NET.pending.ints.keys()),
                   units: new Set(NET.pending.units.keys()), sec: new Set(NET.pending.sec.keys()), enq: new Set(NET.pending.enq.keys()), crises: new Set(NET.pending.crises ? NET.pending.crises.keys() : []) };

    const myNextInt = G.nextInt;
    applySnapshot(st, { network: true, keep });
    // Engins au repos
    (st.idle || []).forEach(id => {
      if(keep.units.has(id)) return;
      const u = G.units.find(x => x.id === id);
      if(u && (u.status !== 2 || u.mission || u.phase)){ restUnit(u, { status: 2 }); u.mission = null; }
    });
    relinkUnits();
    // Compteurs : état de l'hôte + nos variations pas encore prises en compte
    NET.pendingDeltas.forEach(d => { G.score += d.score; G.handled += d.handled; G.missed += d.missed; if(d.money) G.money = Math.max(0, (G.money || 0) + d.money); });
    G.radio = NET.pendingRadio.map(x => x.e).concat(G.radio);
    G.log = NET.pendingLog.map(x => x.e).concat(G.log);
    // Plage de numéros propre à chaque poste pour éviter les doublons d'intervention
    G.nextInt = Math.max(myNextInt, (st.nextInt || 0) + (curPoste || 1) * 1000);
    if(typeof simPaused !== "undefined"){ simPaused = !!st.paused; window.simPaused = simPaused; if(typeof updatePauseUI === "function") updatePauseUI(); }
    if(typeof callsPaused !== "undefined") { callsPaused = !!st.callsPaused; window.callsPaused = callsPaused; }
    NET.base = fingerprint();
    NET.lastStateAt = Date.now();
    showSharedSpeed();

    // Rafraîchissement sans écraser un champ en cours de saisie
    emit();
    const a = document.activeElement;
    const typing = a && a.matches && a.matches("input,select,textarea");
    try{ if(typing){ if(typeof draw === "function") draw(); } else if(typeof sync === "function") sync(); }catch(e){}
  }

  async function guestStep(){
    collectGuestOps();
    // Envoi des actions (éliminer les lots définitivement rejetés en 400/401/403 pour ne pas bloquer l'outbox)
    while(NET.outbox.length){
      const batch = NET.outbox[0];
      const r = await call("POST", encodeURIComponent(regId()) + "/ops", { user: me(), n: batch.n, ops: batch.ops });
      if(r.status === 200){ NET.outbox.shift(); }
      else if(r.status === 400 || r.status === 401 || r.status === 403){
        console.warn("[net] lot ops rejeté (" + r.status + "), ignoré pour éviter blocage");
        NET.outbox.shift();
        if(r.status === 403) break;
      }else break;
    }
    // Réception de l'état
    const r = await call("GET", encodeURIComponent(regId()) + "/state?since=" + NET.rev);
    if(r.status === 404 || r.status === 410){ NET.closedInfo = r.data || {}; return "gone"; }
    if(r.status !== 200 || !r.data) return;
    const d = r.data;
    if(typeof d.opSeq === "number" && d.opSeq > NET.opSeq) NET.opSeq = d.opSeq;
    if(G.session && d.host) G.session.host = d.host;
    if(lc(d.host) === lc(me())) return "now_host";
    if(d.rev < NET.rev) NET.rev = 0; // l'hôte a redémarré le serveur
    if(d.state && d.rev > NET.rev){
      NET.rev = d.rev;
      try{ applyRemoteState(d.state); }catch(e){ console.error("[net] état", e); }
    }
    // Hôte absent : reprise de la simulation par le premier invité présent
    if(!d.hostOnline){
      if(!NET.hostAwaySince) NET.hostAwaySince = Date.now();
      if(Date.now() - NET.hostAwaySince > TAKEOVER_AFTER_MS + (curPoste || 1) * 1500){
        const t = await call("POST", encodeURIComponent(regId()) + "/takeover", { user: me() });
        if(t.status === 200){
          G.session.host = me();
          NET.hostAwaySince = 0;
          if(t.data && typeof t.data.opSeq === "number") NET.opSeq = Math.max(NET.opSeq, t.data.opSeq);
          return "now_host";
        }
      }
    }else NET.hostAwaySince = 0;
  }

  // -------------------------------------------------------------------
  // Boucle principale
  // -------------------------------------------------------------------
  async function loop(){
    if(NET.busy) return;
    NET.busy = true;
    try{
      if(!sessionActive || sessionDeleted || !regId() || !me()){
        setRole("solo");
        return;
      }
      const host = G.session && G.session.host;
      setRole(host && lc(host) !== lc(me()) ? "guest" : "host");
      if(NET.role === "host"){
        const res = await hostStep();
        if(res === "lost_host"){ setRole("guest"); NET.rev = 0; }
        if(res === "gone"){ setRole("solo"); if(window.sessionClosed) sessionClosed(NET.closedInfo); }
      }else{
        if(!NET.base) NET.base = fingerprint();
        const res = await guestStep();
        if(res === "now_host"){ setRole("host"); }
        if(res === "gone"){ setRole("solo"); if(window.sessionClosed) sessionClosed(NET.closedInfo); else delete G.session.regId; }
      }
      updateBadge();
    }finally{ NET.busy = false; }
  }
  setInterval(loop, PERIOD_MS);

  function formatPauseGapFr(ms){
    const sec = Math.max(1, Math.round((Number(ms) || 0) / 1000));
    if(sec < 60) return sec + " s";
    const min = Math.floor(sec / 60);
    if(min < 60) return min + " min";
    const h = Math.floor(min / 60);
    const remM = min % 60;
    return remM ? (h + " h " + String(remM).padStart(2, "0") + " min") : (h + " h");
  }

  // Construit un instantané complet figé à envoyer au serveur lors du départ d'un opérateur
  window.netBuildLeaveState = function(asPaused){
    if(typeof buildSnapshot !== "function") return null;
    try{
      const built = netSnapshot(true);
      const snap = built.snap;
      const now = Date.now();
      snap.savedAt = now;
      if(asPaused){
        snap.paused = true;
        snap.pausedByEmpty = true;
        snap.pausedAt = (typeof pauseStartedAt === "number" && pauseStartedAt > 0) ? pauseStartedAt : now;
      } else {
        snap.paused = false;
        snap.pausedByEmpty = false;
        snap.pausedAt = 0;
      }
      return snap;
    }catch(e){
      console.warn("[net] netBuildLeaveState:", e);
      return null;
    }
  };
  window.netBuildPausedLeaveState = function(){ return window.netBuildLeaveState(true); };

  // Reprise de l'état partagé (hôte qui revient OU premier joueur rouvrant une session en pause)
  window.netApplyState = function(st, meta){
    if(!st || typeof st !== "object") return;
    meta = meta || {};
    applyRemoteState(st);
    if(st.nextInt) G.nextInt = st.nextInt;
    const refTs = Number(meta.pausedAt || st.pausedAt || st.savedAt || meta.stateAt || 0);
    const gapMs = refTs > 0 ? Math.max(0, Date.now() - refTs) : 0;
    if(gapMs > 2000 && typeof shiftAllSimTimers === "function"){
      shiftAllSimTimers(gapMs);
    }
    // Les patients hospitalisés continuent leur cycle d'hospitalisation même quand personne n'était en session
    const hospRefTs = Number(st.hospOfflineTickAt || refTs || 0);
    const hospGapSec = hospRefTs > 0 ? Math.max(0, (Date.now() - hospRefTs) / 1000) : 0;
    let hospRes = null;
    if(hospGapSec >= 1 && typeof advanceHospitalPatientsOffline === "function"){
      hospRes = advanceHospitalPatientsOffline(hospGapSec, { speed: st.speed });
    }
    const wasAutoPaused = !!(st.pausedByEmpty || meta.wasEmpty || st.paused);
    if(wasAutoPaused){
      if(typeof simPaused !== "undefined"){ simPaused = false; window.simPaused = false; }
      if(typeof pauseStartedAt !== "undefined"){ pauseStartedAt = 0; window.pauseStartedAt = 0; }
      window._pausedByEmpty = false;
      if(typeof updatePauseUI === "function") updatePauseUI();
      const openCount = (G.ints || []).filter(i => i && !i.closed).length;
      const openCrises = (G.crises || []).filter(c => c && c.stage === "active").length;
      const activeHosps = (G.hospPatients || []).filter(p => p && p.status !== "discharged");
      if((openCount > 0 || openCrises > 0 || activeHosps.length > 0 || gapMs > 5000) && typeof logEv === "function"){
        const parts = [];
        if(openCount > 0) parts.push(openCount + " intervention(s) en cours");
        if(openCrises > 0) parts.push(openCrises + " cellule(s) de crise");
        const detail = parts.length ? (" : " + parts.join(" et ") + " restaurée(s) sans clôture.") : " : état de garde restauré.";
        logEv("▶ Session reprise après " + formatPauseGapFr(gapMs) + " de pause" + detail, "ok");
        if(activeHosps.length > 0){
          const readyCnt = activeHosps.filter(p => p.status === "ready_discharge").length;
          const postOpCnt = activeHosps.filter(p => p.status === "postop_wait").length;
          const triageCnt = activeHosps.filter(p => p.status === "triage_su").length;
          const sub = [];
          if(readyCnt) sub.push(readyCnt + " prêt(s) pour sortie");
          if(postOpCnt) sub.push(postOpCnt + " post-op BLOC ➔ CHIR");
          if(triageCnt) sub.push(triageCnt + " à muter depuis SU");
          logEv("🏥 Cycle hospitalier poursuivi hors-ligne (" + activeHosps.length + " patient(s)" + (sub.length ? " · " + sub.join(", ") : "") + ").", "p2");
        }
      }
    }
    NET.base = null;
    NET.routeSig.clear();
    NET.lastPush = 0;
  };

  // Quand on rejoint une session : repartir d'un état propre
  window.netReset = function(){
    NET.rev = 0; NET.opSeq = 0; NET.base = null; NET.outbox = []; NET.n = 0; NET.acks = {};
    Object.values(NET.pending).forEach(m => m.clear());
    NET.pendingDeltas = []; NET.pendingRadio = []; NET.pendingLog = [];
    NET.routeSig.clear(); NET.hostAwaySince = 0;
  };
})();
