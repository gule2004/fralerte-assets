#!/usr/bin/env node
// =========================================================================
// First Responder 112 France — Mise à jour nocturne des établissements de soins
//
// Récupère les capacités & services réels des hôpitaux pour tous les
// départements générés (sauf le Calvados 14, configuré en détail dans data.js)
// depuis les API Open Data officielles françaises (DREES SAE + FINESS)
// avec calibration nationale DREES/FHF/ATIH en repli, et met à jour
// departements/<code>.js + departements/hopitaux-update.json.
//
//   node tools/update-hopitaux-sae.js all --out=/var/www/html/departements
//   node tools/update-hopitaux-sae.js 50 61 --offline
// =========================================================================
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
require("dns").setDefaultResultOrder("ipv4first");

const RMED_SERVICES = [
  "SU", "UHCD", "SAUV", "REA", "USIC", "USC", "BLOC", "CHIR", "MED", "PED", "MAT", "PSY", "BRULES", "SMR", "CSG", "USP", "TECH"
];

const ALL_DEPTS = [
  "01","02","03","04","05","06","07","08","09","10","11","12","13","15","16","17","18","19",
  "2A","2B","21","22","23","24","25","26","27","28","29","30","31","32","33","34","35","36","37","38","39",
  "40","41","42","43","44","45","46","47","48","49","50","51","52","53","54","55","56","57","58","59",
  "60","61","62","63","64","65","66","67","68","69","70","71","72","73","74","75","76","77","78","79",
  "80","81","82","83","84","85","86","87","88","89","90","91","92","93","94","95",
  "971","972","973","974","976"
];

const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), "[hosp-sae]", ...a);

function writeAtomic(filePath, content) {
  const tmp = filePath + ".tmp." + process.pid;
  fs.writeFileSync(tmp, content, "utf8");
  fs.renameSync(tmp, filePath);
}

function normalizeName(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(centre hospitalier universitaire|centre hospitalier regional universitaire|chru|chu)\b/g, " chu ")
    .replace(/\b(centre hospitalier intercommunal|centre hospitalier|hopital local|hopital)\b/g, " ch ")
    .replace(/\b(clinique|polyclinique|etablissement|sante|priv[e]?|de|du|des|la|le|les|l)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function zeroServices() {
  const svcs = {};
  RMED_SERVICES.forEach(k => { svcs[k] = 0; });
  return svcs;
}

function buildSpList(svcs, cat, name, hasEmergency) {
  const sp = new Set();
  if (hasEmergency || svcs.SU > 0) sp.add("urgences");
  if (svcs.SAUV > 0 || svcs.BLOC > 0 || svcs.CHIR > 0 || svcs.REA > 0) sp.add("trauma");
  if (svcs.USIC > 0 || /cardio/i.test(name)) sp.add("cardio");
  if (cat === "chu" || svcs.REA >= 10 || /neuro/i.test(name)) sp.add("neuro");
  if (svcs.PED > 0) sp.add("pediatrie");
  if (svcs.MAT > 0) sp.add("maternite");
  if (svcs.PSY > 0) sp.add("psychiatrie");
  if (svcs.BRULES > 0) sp.add("brules");
  if (/cancer|oncol|baclesse|curie|gustave|leon berard|clcc/i.test(name)) sp.add("oncologie");
  if (cat === "smr" || /smr|ssr|reeduc|convalesc|cmpr|crf/i.test(name)) {
    sp.add("smr");
    sp.add("reeduc");
  }
  return Array.from(sp);
}

function normalizeTupleEntry(hEntry, townPopFallback) {
  if (Array.isArray(hEntry)) {
    return {
      rawId: hEntry[0],
      name: String(hEntry[1] || "Établissement de santé"),
      lat: Number(hEntry[2]) || 0,
      lon: Number(hEntry[3]) || 0,
      rawSp: String(hEntry[4] || ""),
      hasEmergencyFlag: hEntry[5] === 1 || hEntry[5] === true,
      town: String(hEntry[6] || ""),
      cat: String(hEntry[7] || "ch"),
      baseCap: Math.max(4, Number(hEntry[8]) || 12),
      pop: Number(townPopFallback) || 0,
      prevProfile: (hEntry[9] && typeof hEntry[9] === "object") ? hEntry[9] : null
    };
  }
  return Object.assign({
    rawId: hEntry && hEntry.id,
    name: String((hEntry && (hEntry.n || hEntry.name)) || "Établissement de santé"),
    rawSp: Array.isArray(hEntry && hEntry.sp) ? hEntry.sp.join(",") : String((hEntry && hEntry.rawSp) || ""),
    hasEmergencyFlag: !!(hEntry && hEntry.hasEmergency),
    town: String((hEntry && (hEntry.c || hEntry.town)) || ""),
    cat: String((hEntry && hEntry.cat) || "ch"),
    baseCap: Math.max(4, Number(hEntry && hEntry.cap) || 12),
    pop: Number((hEntry && hEntry.pop) || townPopFallback || 0),
    prevProfile: null
  }, hEntry || {});
}

function calibrateFallbackProfile(entry, townPop) {
  const e = normalizeTupleEntry(entry, townPop);
  const name = e.name;
  const rawSp = e.rawSp.toLowerCase();
  const pop = Math.max(0, Number(e.pop) || 0);
  const today = new Date().toISOString().slice(0, 10);

  const isChu = e.cat === "chu" || /\b(chu|chru|ap-hp|hcl|ap-hm|universitaire)\b/i.test(name);
  const isPsySpec = /\b(epsm|chs|cpa)\b|psychiatr|sant[eé] mentale/i.test(name) && !isChu;
  const isOncoSpec = /\b(clcc|iuc|icm)\b|canc[eé]r|oncolog/i.test(name) && !isChu;
  const isSmr = e.cat === "smr" || /\b(smr|ssr|cmpr|crf|impr)\b|r[eé][eé]duc|convalesc|r[eé]adaptation|korian|orpea|clinea/i.test(name);
  const isMatSpec = /maternit[eé]|p[oô]le m[eè]re[- ]enfant|gyn[eé]co/i.test(name) && !isChu && !/centre hospitalier|\bch\b/i.test(name);
  const isClinic = !isChu && !isPsySpec && !isOncoSpec && !isSmr &&
    (e.cat === "clinique" || /clinique|polyclinique|h[oô]pital priv[eé]|mutualiste|elsan|ramsay|vivalto/i.test(name));
  const isCardioSpec = /cardiolog|cardiovascul|institut du coeur/i.test(name) && !isChu;

  let cat = isChu ? "chu" : (isSmr ? "smr" : (isPsySpec || isOncoSpec || isCardioSpec ? "spec" : (isClinic ? "clinique" : "ch")));
  const hasEmerg = !isSmr && !isPsySpec && !isOncoSpec && !isCardioSpec &&
    (isChu || e.hasEmergencyFlag || rawSp.includes("emergencydepartment"));

  const svcs = zeroServices();

  if (isChu) {
    const bigChu = pop >= 120000 || /\b(ap-hp|hcl|ap-hm|lyon|marseille|toulouse|bordeaux|lille|nantes|strasbourg|montpellier|rennes|nice|grenoble|rouen|caen|tours|nancy|reims|dijon|angers|st[- ]etienne|brest|clermont|limoges|poitiers|amiens|besancon|nimes)\b/i.test(name);
    svcs.SU = bigChu ? 24 : 18;
    svcs.UHCD = bigChu ? 18 : 12;
    svcs.SAUV = bigChu ? 8 : 6;
    svcs.REA = bigChu ? 42 : 28;
    svcs.USIC = bigChu ? 18 : 14;
    svcs.USC = bigChu ? 32 : 22;
    svcs.BLOC = bigChu ? 24 : 16;
    svcs.CHIR = bigChu ? 210 : 145;
    svcs.MED = bigChu ? 290 : 195;
    svcs.PED = bigChu ? 75 : 48;
    svcs.MAT = bigChu ? 62 : 42;
    svcs.PSY = bigChu ? 40 : 28;
    svcs.BRULES = (rawSp.includes("burn") || bigChu) ? 12 : 0;
    svcs.CSG = bigChu ? 42 : 28;
    svcs.USP = bigChu ? 16 : 10;
    svcs.TECH = bigChu ? 65 : 44;
  } else if (isPsySpec) {
    svcs.PSY = pop >= 50000 ? 180 : 110;
    svcs.TECH = 4;
  } else if (isOncoSpec) {
    svcs.MED = 95;
    svcs.CHIR = 42;
    svcs.BLOC = 8;
    svcs.USC = 12;
    svcs.USP = 12;
    svcs.TECH = 35;
  } else if (isSmr) {
    svcs.SMR = pop >= 30000 ? 85 : 58;
    svcs.TECH = 4;
  } else if (isCardioSpec) {
    svcs.USIC = 16;
    svcs.USC = 16;
    svcs.BLOC = 6;
    svcs.CHIR = 38;
    svcs.MED = 48;
    svcs.TECH = 14;
  } else if (isMatSpec) {
    svcs.MAT = 42;
    svcs.BLOC = 4;
    svcs.PED = 12;
    svcs.TECH = 4;
  } else if (isClinic) {
    const largeClinic = pop >= 60000 || rawSp.includes("cardio") || /polyclinique|h[oô]pital priv[eé]/i.test(name);
    svcs.SU = hasEmerg ? (largeClinic ? 12 : 8) : 0;
    svcs.UHCD = hasEmerg && largeClinic ? 6 : 0;
    svcs.SAUV = hasEmerg && largeClinic ? 2 : 0;
    svcs.USC = largeClinic ? 14 : 8;
    svcs.USIC = rawSp.includes("cardio") ? 8 : 0;
    svcs.BLOC = largeClinic ? 14 : 8;
    svcs.CHIR = largeClinic ? 95 : 56;
    svcs.MED = largeClinic ? 68 : 34;
    svcs.MAT = rawSp.includes("delivery") ? 28 : 0;
    svcs.TECH = largeClinic ? 38 : 22;
  } else {
    // Centre Hospitalier public (CH / CHI / Hôpital de proximité)
    if (hasEmerg) {
      const largeCh = pop >= 25000 || rawSp.includes("strokeunit");
      const medCh = pop >= 10000;
      svcs.SU = largeCh ? 14 : 10;
      svcs.UHCD = largeCh ? 8 : 6;
      svcs.SAUV = largeCh ? 4 : 2;
      svcs.REA = largeCh ? 12 : (medCh ? 6 : 0);
      svcs.USIC = (largeCh || rawSp.includes("cardio")) ? 8 : 0;
      svcs.USC = largeCh ? 14 : 8;
      svcs.BLOC = largeCh ? 10 : (medCh ? 6 : 0);
      svcs.CHIR = largeCh ? 64 : (medCh ? 34 : 0);
      svcs.MED = largeCh ? 128 : (medCh ? 78 : 48);
      svcs.PED = (largeCh || rawSp.includes("pediatri")) ? 22 : (medCh ? 10 : 0);
      svcs.MAT = (largeCh || rawSp.includes("delivery")) ? 26 : 0;
      svcs.PSY = rawSp.includes("psychiatr") ? 20 : 0;
      svcs.SMR = largeCh ? 30 : 20;
      svcs.CSG = largeCh ? 20 : 12;
      svcs.USP = largeCh ? 10 : (medCh ? 8 : 0);
      svcs.TECH = largeCh ? 22 : (medCh ? 12 : 4);
    } else {
      // Hôpital de proximité / CH sans service d'urgences
      svcs.MED = pop >= 12000 ? 44 : 28;
      svcs.SMR = pop >= 12000 ? 24 : 16;
      svcs.TECH = 4;
    }
  }

  const totalCap = RMED_SERVICES.reduce((acc, k) => acc + (svcs[k] || 0), 0);
  const sp = buildSpList(svcs, cat, name, hasEmerg);
  const activeServicesCount = RMED_SERVICES.filter(k => svcs[k] > 0).length;

  return {
    sp,
    hasEmergency: hasEmerg,
    cat,
    totalCap,
    services: svcs,
    source: "Calibration nationale DREES/FHF + OSM (MAJ auto)",
    notes: `${totalCap} lits & places estimés sur ${activeServicesCount} service(s) actif(s) (calibration nationale DREES SAE)`,
    updatedAt: today
  };
}

function readNumField(rec, candidates) {
  if (!rec || typeof rec !== "object") return 0;
  for (const key of candidates) {
    if (rec[key] !== undefined && rec[key] !== null && rec[key] !== "") {
      const n = Number(rec[key]);
      if (Number.isFinite(n) && n >= 0) return Math.round(n);
    }
  }
  return 0;
}

function mapSaeRecordToProfile(rec, entry) {
  const base = calibrateFallbackProfile(entry);
  if (!rec || typeof rec !== "object") return base;

  const med = readNumField(rec, ["lit_med", "lits_med", "mco_med", "lits_medecine", "med_lit", "cap_med"]);
  const chir = readNumField(rec, ["lit_chi", "lits_chir", "mco_chi", "lits_chirurgie", "chi_lit", "cap_chir"]);
  const obs = readNumField(rec, ["lit_obs", "lits_obs", "mco_obs", "lits_obstetrique", "lit_mat", "cap_obs"]);
  const rea = readNumField(rec, ["lit_rea", "lits_rea", "rea_lit", "cap_rea", "lit_sc_rea"]);
  const usic = readNumField(rec, ["lit_usic", "lits_usic", "cap_usic", "lit_si_card"]);
  const usc = readNumField(rec, ["lit_usc", "lits_usc", "lit_si", "cap_usc"]);
  const psy = readNumField(rec, ["lit_psy", "lits_psy", "psy_lit", "cap_psy"]);
  const smr = readNumField(rec, ["lit_smr", "lits_smr", "lit_ssr", "lits_ssr", "ssr_lit", "smr_lit"]);
  const bloc = readNumField(rec, ["nb_salles_bloc", "salles_bloc", "bloc_salles", "cap_bloc"]);
  const urgPassages = readNumField(rec, ["urg_pass", "pass_urg", "nb_passages_urg", "passages_urgences"]);
  const hasUrgFlag = !!(rec.urgences === 1 || rec.urgences === true || rec.su === 1 || urgPassages > 0);
  const mcoTotal = readNumField(rec, ["lit_mco", "lits_mco", "total_lits_mco"]);

  const explicitSum = med + chir + obs + rea + usic + usc + psy + smr + mcoTotal;
  if (explicitSum <= 0 && !bloc && !hasUrgFlag) {
    // Enregistrement sans données capacitaires exploitables -> garder calibration avec source FINESS/SAE
    const rs = String(rec.rs || rec.raison_sociale || rec.nofinesset || "");
    if (rs) {
      base.finess = String(rec.finess || rec.nofinesset || rec.fi || "");
      base.source = "DREES SAE / FINESS (MAJ auto)";
    }
    return base;
  }

  const svcs = zeroServices();
  const isSmrOnly = smr > 0 && med === 0 && chir === 0 && obs === 0 && !hasUrgFlag;
  const isPsyOnly = psy > 0 && med === 0 && chir === 0 && obs === 0 && !hasUrgFlag;

  if (med > 0) svcs.MED = Math.max(4, med);
  else if (mcoTotal > 0) svcs.MED = Math.max(6, Math.round(mcoTotal * 0.52));

  if (smr > 0) svcs.SMR = smr;
  else if (base.services.SMR > 0 && !isSmrOnly && !isPsyOnly) svcs.SMR = base.services.SMR;

  if (chir > 0) svcs.CHIR = chir;
  else if (mcoTotal > 0 && !isSmrOnly && !isPsyOnly) svcs.CHIR = Math.max(4, Math.round(mcoTotal * 0.32));

  if (obs > 0) svcs.MAT = obs;
  if (rea > 0) svcs.REA = rea;
  if (usic > 0) svcs.USIC = usic;
  if (usc > 0) svcs.USC = usc;
  if (psy > 0) svcs.PSY = psy;

  if (bloc > 0) svcs.BLOC = bloc;
  else if (svcs.CHIR > 0 || svcs.MAT > 0) svcs.BLOC = Math.max(2, Math.round((svcs.CHIR + svcs.MAT) / 8));

  const emerg = !isSmrOnly && !isPsyOnly && (hasUrgFlag || base.hasEmergency);
  if (emerg) {
    svcs.SU = urgPassages >= 60000 ? 22 : urgPassages >= 25000 ? 14 : (base.svcs ? base.svcs.SU : base.services.SU) || 10;
    svcs.SAUV = (rea > 0 || urgPassages >= 30000) ? Math.max(2, Math.round(svcs.SU * 0.3)) : 2;
  }
  if ((svcs.CHIR > 0 || svcs.MED >= 30 || svcs.SU > 0) && svcs.TECH === 0) {
    svcs.TECH = Math.max(4, Math.round((svcs.MED + svcs.CHIR) * 0.12));
  }
  if (base.services.PED > 0 && !isSmrOnly && !isPsyOnly && (svcs.MED >= 60 || svcs.MAT > 0)) {
    svcs.PED = Math.max(8, Math.round(svcs.MED * 0.16));
  }
  if (base.services.BRULES > 0) svcs.BRULES = base.services.BRULES;

  const totalCap = RMED_SERVICES.reduce((acc, k) => acc + (svcs[k] || 0), 0);
  if (totalCap <= 0) return base;

  const finessId = String(rec.finess || rec.nofinesset || rec.fi || "").trim();
  const cat = base.cat;
  const name = normalizeTupleEntry(entry).name;
  const sp = buildSpList(svcs, cat, name, emerg);
  const activeServicesCount = RMED_SERVICES.filter(k => svcs[k] > 0).length;

  return {
    sp,
    hasEmergency: emerg,
    cat,
    totalCap,
    services: svcs,
    finess: finessId || undefined,
    source: finessId ? `DREES SAE / FINESS ${finessId} (MAJ auto)` : "DREES SAE / FINESS (MAJ auto)",
    notes: `${totalCap} lits & places officiels sur ${activeServicesCount} service(s) (DREES SAE)`,
    updatedAt: new Date().toISOString().slice(0, 10)
  };
}

function findMatchingSaeRecord(entry, saeRecords) {
  if (!Array.isArray(saeRecords) || !saeRecords.length) return null;
  const e = normalizeTupleEntry(entry);
  const normTarget = normalizeName(e.name);
  const normTown = normalizeName(e.town);
  if (!normTarget) return null;

  let best = null;
  let bestScore = 0;
  const targetTokens = new Set(normTarget.split(" ").filter(t => t.length >= 2));

  for (const rec of saeRecords) {
    const rs = normalizeName(rec.rs || rec.raison_sociale || rec.nom || rec.libelle || rec.etablissement || "");
    const com = normalizeName(rec.commune || rec.libc || rec.ville || rec.com_nom || "");
    if (!rs) continue;
    let score = 0;
    if (rs === normTarget) score += 100;
    else if (rs.includes(normTarget) || normTarget.includes(rs)) score += 70;
    else {
      const recTokens = rs.split(" ").filter(t => t.length >= 2);
      let hits = 0;
      for (const t of recTokens) if (targetTokens.has(t)) hits++;
      if (hits >= 2) score += hits * 18;
      else if (hits === 1 && recTokens.length <= 2) score += 20;
    }
    if (normTown && com && (com === normTown || com.includes(normTown) || normTown.includes(com))) {
      score += 25;
    }
    if (score > bestScore) {
      bestScore = score;
      best = rec;
    }
  }
  return bestScore >= 40 ? best : null;
}

function enrichHospitalEntry(hEntry, saeRecords, opts) {
  opts = opts || {};
  const arr = Array.isArray(hEntry) ? hEntry.slice(0, 9) : [];
  while (arr.length < 9) arr.push("");
  const normEntry = normalizeTupleEntry(hEntry, opts.townPop);
  const match = findMatchingSaeRecord(normEntry, saeRecords);
  const prof = match ? mapSaeRecordToProfile(match, normEntry) : calibrateFallbackProfile(normEntry, opts.townPop);

  const nextTuple = [
    arr[0],
    arr[1],
    arr[2],
    arr[3],
    arr[4],
    prof.hasEmergency ? 1 : 0,
    arr[6],
    prof.cat || arr[7] || "ch",
    prof.totalCap,
    {
      sp: prof.sp,
      hasEmergency: prof.hasEmergency,
      services: prof.services,
      source: prof.source,
      notes: prof.notes,
      updatedAt: prof.updatedAt,
      finess: prof.finess || undefined
    }
  ];
  return { tuple: nextTuple, matchedSae: !!match, profile: nextTuple[9] };
}

async function fetchJsonSafe(url, timeoutMs = 12000) {
  const r = await fetch(url, {
    headers: { "User-Agent": "FR112-HospUpdater/1.0 (simulation)" },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return await r.json();
}

async function fetchSaeRecordsForDept(code) {
  const endpoints = [
    `https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/catalog/datasets/708_bases-statistiques-sae/records?limit=100&refine=departement%3A%22${encodeURIComponent(code)}%22`,
    `https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/catalog/datasets/bases-statistiques-sae/records?limit=100&refine=departement%3A%22${encodeURIComponent(code)}%22`
  ];
  for (const url of endpoints) {
    try {
      const data = await fetchJsonSafe(url, 12000);
      if (data && Array.isArray(data.results) && data.results.length) {
        return data.results;
      }
    } catch (e) {}
  }
  return [];
}

function loadDeptJsIsolated(codeText) {
  const ctx = {};
  vm.createContext(ctx);
  const res = vm.runInContext(
    codeText + "\n;({ CAEN: (typeof CAEN !== 'undefined' ? CAEN : null), DEPT_EXTRA: (typeof DEPT_EXTRA !== 'undefined' ? DEPT_EXTRA : null) });",
    ctx,
    { timeout: 2000 }
  );
  return res || { CAEN: null, DEPT_EXTRA: null };
}

function updateDeptFile(filePath, code, opts) {
  opts = opts || {};
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = loadDeptJsIsolated(raw);
  if (!parsed.CAEN || !Array.isArray(parsed.CAEN.h) || !parsed.DEPT_EXTRA) {
    throw new Error(`Structure CAEN/DEPT_EXTRA invalide pour ${code}`);
  }
  const saeRecords = Array.isArray(opts.saeRecords) ? opts.saeRecords : [];
  let matchedSae = 0;
  let calibrated = 0;
  const updatedH = parsed.CAEN.h.map(entry => {
    const res = enrichHospitalEntry(entry, saeRecords, opts);
    if (res.matchedSae) matchedSae++;
    else calibrated++;
    return res.tuple;
  });

  parsed.CAEN.h = updatedH;
  parsed.CAEN.hospUpdatedAt = new Date().toISOString();
  parsed.CAEN.hospSource = matchedSae > 0
    ? "DREES SAE / FINESS + Calibration nationale"
    : "Calibration nationale DREES/FHF + OpenStreetMap";

  const header = `// Département ${code} — généré / mis à jour le ${new Date().toISOString().slice(0, 10)} (OpenStreetMap, geo.api.gouv.fr, DREES SAE).\n`;
  const outCode = header +
    "const CAEN = " + JSON.stringify(parsed.CAEN) + ";\n" +
    "const DEPT_EXTRA = " + JSON.stringify(parsed.DEPT_EXTRA) + ";\n";
  writeAtomic(filePath, outCode);

  // Mettre à jour <code >.meta.json si présent (sans toucher au reste)
  const metaPath = path.join(path.dirname(filePath), code + ".meta.json");
  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      meta.hospUpdatedAt = new Date().toISOString().slice(0, 10);
      if (meta.stats) meta.stats.hopitaux = updatedH.length;
      writeAtomic(metaPath, JSON.stringify(meta));
    } catch (e) {}
  }

  return {
    code,
    totalHospitals: updatedH.length,
    matchedSae,
    calibrated
  };
}

async function runNightlyUpdate(options) {
  options = options || {};
  const outDir = options.outDir || path.join(__dirname, "..", "departements");
  const offline = !!options.offline;
  const statusFile = path.join(outDir, "hopitaux-update.json");

  fs.mkdirSync(outDir, { recursive: true });
  let targets = Array.isArray(options.codes) && options.codes.length
    ? options.codes.slice()
    : fs.readdirSync(outDir)
        .filter(f => /^[0-9AB]{2,3}\.js$/i.test(f) && f !== "index.js")
        .map(f => f.replace(/\.js$/i, ""));

  targets = targets.filter(c => c !== "14");
  const startedAt = Date.now();
  const report = {
    running: true,
    startedAt,
    finishedAt: null,
    lastRunAt: null,
    offline,
    totalDepts: targets.length,
    updatedDepts: 0,
    totalHospitals: 0,
    matchedSaeCount: 0,
    calibratedCount: 0,
    errors: []
  };
  try { writeAtomic(statusFile, JSON.stringify(report)); } catch (e) {}

  for (const code of targets) {
    const filePath = path.join(outDir, code + ".js");
    if (!fs.existsSync(filePath)) continue;
    try {
      const saeRecords = offline ? [] : await fetchSaeRecordsForDept(code);
      const r = updateDeptFile(filePath, code, { saeRecords });
      report.updatedDepts++;
      report.totalHospitals += r.totalHospitals;
      report.matchedSaeCount += r.matchedSae;
      report.calibratedCount += r.calibrated;
      log(code, `OK (${r.totalHospitals} étab., ${r.matchedSae} SAE, ${r.calibrated} calibrés)`);
    } catch (e) {
      report.errors.push({ code, error: e.message });
      log(code, "ERREUR:", e.message);
    }
    if (!offline) await sleep(600);
  }

  report.running = false;
  report.finishedAt = Date.now();
  report.lastRunAt = report.finishedAt;
  try { writeAtomic(statusFile, JSON.stringify(report)); } catch (e) {}
  log(`TERMINÉ : ${report.updatedDepts}/${report.totalDepts} dépt(s), ${report.totalHospitals} établissement(s) (${report.matchedSaeCount} SAE, ${report.calibratedCount} calibrés)`);
  return report;
}

module.exports = {
  RMED_SERVICES,
  ALL_DEPTS,
  normalizeName,
  mapSaeRecordToProfile,
  calibrateFallbackProfile,
  enrichHospitalEntry,
  updateDeptFile,
  runNightlyUpdate
};

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = k => {
    const a = args.find(x => x.startsWith("--" + k + "="));
    return a ? a.split("=")[1] : null;
  };
  const outDir = opt("out") || path.join(__dirname, "..", "departements");
  const offline = args.includes("--offline");
  let codes = args.filter(a => !a.startsWith("--"));
  if (!codes.length || codes[0] === "all") codes = [];
  runNightlyUpdate({ outDir, codes, offline }).catch(err => {
    console.error("[hosp-sae] Erreur fatale:", err);
    process.exit(1);
  });
}
