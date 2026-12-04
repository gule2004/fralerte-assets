// =========================================================================
// MODULES AVANCÉS ALERTES SPÉCIALES (BÊTA v4.0)
//  B1 : Mod-RMED (6 services hospitaliers SU/SAUV/TECH/USC/REA/USIC, lits +1 à 500 €,
//       transferts inter-CH automatiques, HP % & état clinique dynamique X-A-B-C-D-E)
//  B2 : SGA configurable (départs-types personnalisés + groupes d'engins 1-clic)
//  B3 : Chaîne de commandement COS (VLCG / VLCC / VPC / VLDSM / PCM / CU / CG / CO)
//  B4 : Tracteurs + Remorques & Porteurs VPCE + Cellules
//  B5 : Bâtiments évolutifs (XP caserne, places de garage, 7 spécialités dont Atelier 20 000 €)
//       & Énergie / Fatigue des équipages (+ soutien logistique VSA/VSI/VSSE/PLSSE sur zone)
//  B6 : Interventions hostiles graduées (Passif/Agressif/Violent/Armé extrême) & Pannes mécaniques
//  B7 : Vagues ICM météo & Zones blanches radio résolues par VSAT / rSAT / VPC
// =========================================================================
(function () {
  "use strict";

  const _esc = s => (typeof esc === "function" ? esc(s) : String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const _fmtEur = n => (typeof fmtEur === "function" ? fmtEur(n) : (Math.round(Number(n) || 0).toLocaleString("fr-FR") + " €"));
  const _userKey = () => {
    try {
      const u = typeof getCurrentUser === "function" ? getCurrentUser() : "";
      return String(u || "__guest").trim().toLowerCase() || "__guest";
    } catch (_) { return "__guest"; }
  };
  const _lsGet = k => { try { return typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem(k) || "null") : null; } catch (_) { return null; } };
  const _lsSet = (k, v) => { try { if (typeof localStorage !== "undefined") localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const _km = (a, b) => (typeof km === "function" ? km(a, b) : Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 73));

  // =========================================================================
  // B1. MOD-RMED : 17 SERVICES HOSPITALIERS, LITS +1 (500 €) & HP / X-A-B-C-D-E
  // =========================================================================
  const RMED_SERVICES = [
    "SU", "UHCD", "SAUV", "REA", "USIC", "USC",
    "BLOC", "CHIR", "MED", "PED", "MAT", "PSY", "BRULES",
    "SMR", "CSG", "USP", "TECH"
  ];
  const RMED_BED_COST = 500;
  const RMED_SERVICE_LABELS = {
    SU:     { code: "SU",     short: "Urgences SU",         icon: "🏥", col: "#38bdf8" },
    UHCD:   { code: "UHCD",   short: "UHCD (Courte Durée)", icon: "🛌", col: "#06b6d4" },
    SAUV:   { code: "SAUV",   short: "Déchoquage SAUV",     icon: "🚨", col: "#f97316" },
    REA:    { code: "REA",    short: "Réanimation",         icon: "🫁", col: "#ef4444" },
    USIC:   { code: "USIC",   short: "Soins Int. Card.",    icon: "❤️", col: "#ec4899" },
    USC:    { code: "USC",    short: "Surv. Cont. USC",     icon: "💓", col: "#eab308" },
    BLOC:   { code: "BLOC",   short: "Bloc Opératoire",     icon: "⚕️", col: "#dc2626" },
    CHIR:   { code: "CHIR",   short: "Chirurgie / Ortho",   icon: "🦴", col: "#f59e0b" },
    MED:    { code: "MED",    short: "Médecine Générale",   icon: "💊", col: "#10b981" },
    PED:    { code: "PED",    short: "Pédiatrie / Néon.",   icon: "👶", col: "#0ea5e9" },
    MAT:    { code: "MAT",    short: "Maternité / Obst.",   icon: "🤱", col: "#f472b6" },
    PSY:    { code: "PSY",    short: "Psychiatrie",         icon: "🧠", col: "#8b5cf6" },
    BRULES: { code: "BRULES", short: "Grands Brûlés",       icon: "🔥", col: "#fb923c" },
    SMR:    { code: "SMR",    short: "SMR / Réadaptation",  icon: "♿", col: "#14b8a6" },
    CSG:    { code: "CSG",    short: "Court Séjour Gériat.",icon: "👵", col: "#84cc16" },
    USP:    { code: "USP",    short: "Soins Palliatifs USP",icon: "🕊️", col: "#c084fc" },
    TECH:   { code: "TECH",   short: "Plateau Tech",        icon: "🩻", col: "#a855f7" }
  };
  // Durées Moyennes de Séjour (DMS) nationales France (DREES / ATIH PMSI) par service
  const RMED_NATIONAL_DMS = {
    SU:     { days: 0.13, label: "3 h",     source: "DREES (médiane urgences)" },
    BLOC:   { days: 0.13, label: "3 h",     source: "ATIH (bloc + SSPI ➔ CHIR)" },
    SAUV:   { days: 0.17, label: "4 h",     source: "DREES (déchoquage)" },
    TECH:   { days: 0.5,  label: "0,5 j",   source: "ATIH (ambulatoire / tech)" },
    UHCD:   { days: 0.8,  label: "18–24 h", source: "DREES (hospit. courte durée)" },
    PED:    { days: 3.0,  label: "3,0 j",   source: "ATIH / DREES (2–4 j)" },
    USC:    { days: 3.5,  label: "3,5 j",   source: "ATIH / DREES (3–5 j)" },
    USIC:   { days: 3.8,  label: "3,8 j",   source: "ATIH / DREES (3–5 j)" },
    MAT:    { days: 4.4,  label: "4,4 j",   source: "ATIH / DREES (4,1–4,8 j)" },
    CHIR:   { days: 4.8,  label: "4,8 j",   source: "ATIH / DREES (3,5–6,3 j)" },
    MED:    { days: 6.8,  label: "6,8 j",   source: "ATIH / DREES (6,4–7,3 j)" },
    REA:    { days: 7.5,  label: "7,5 j",   source: "ATIH / DREES (6,5–8,5 j)" },
    CSG:    { days: 10.5, label: "10,5 j",  source: "ATIH / DREES (court séjour gériatrique)" },
    USP:    { days: 14.0, label: "14,0 j",  source: "DREES / SFAP (soins palliatifs)" },
    PSY:    { days: 29.5, label: "29,5 j",  source: "DREES (temps complet)" },
    SMR:    { days: 33.0, label: "33,0 j",  source: "DREES / ATIH (réadaptation SMR)" },
    BRULES: { days: 42.0, label: "42 j",    source: "ATIH / CTB (25–60 j)" }
  };
  // Durée adaptée au jeu (en secondes à vitesse x5) : échelle cohérente 1 jour DMS = 1 heure de jeu (3 600 s)
  const RMED_RECOVERY_SEC = {
    SU: 480,       // ~8 min   (DMS 3 h)
    BLOC: 600,     // 10 min   (DMS 3 h bloc + SSPI -> CHIR)
    SAUV: 720,     // 12 min   (DMS 4 h)
    TECH: 1800,    // 30 min   (DMS 0,5 j)
    UHCD: 2880,    // 48 min   (DMS 0,8 j / 18-24 h)
    PED: 10800,    // 3 h      (DMS 3,0 j)
    USC: 12600,    // 3 h 30   (DMS 3,5 j)
    USIC: 13680,   // 3 h 48   (DMS 3,8 j)
    MAT: 15840,    // 4 h 24   (DMS 4,4 j)
    CHIR: 17280,   // 4 h 48   (DMS 4,8 j)
    MED: 24480,    // 6 h 48   (DMS 6,8 j)
    REA: 27000,    // 7 h 30   (DMS 7,5 j)
    CSG: 37800,    // 10 h 30  (DMS 10,5 j)
    USP: 50400,    // 14 h     (DMS 14,0 j)
    PSY: 106200,   // 29 h 30  (DMS 29,5 j)
    SMR: 118800,   // 33 h     (DMS 33,0 j)
    BRULES: 151200 // 42 h / 1 j 18 h (DMS 42,0 j)
  };
  function _fmtHospDur(sec) {
    const s = Math.max(1, Math.ceil(Number(sec) || 0));
    if (s >= 86400) {
      const d = Math.floor(s / 86400);
      const h = Math.floor((s % 86400) / 3600);
      return h > 0 ? `${d} j ${h} h` : `${d} j`;
    }
    if (s >= 3600) {
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      return m > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${h} h`;
    }
    if (s >= 60) {
      const m = Math.floor(s / 60);
      const r = s % 60;
      return r > 0 ? `${m} min ${r} s` : `${m} min`;
    }
    return `${s} s`;
  }

  function _rmedStoreKey() { return "r14_rmed_hosp_" + _userKey(); }
  function ensureRmedStore() {
    if (typeof G === "undefined" || !G) return {};
    if (!G.hospUpgrades || typeof G.hospUpgrades !== "object") {
      const saved = _lsGet(_rmedStoreKey());
      G.hospUpgrades = (saved && typeof saved === "object") ? saved : {};
    }
    return G.hospUpgrades;
  }

  function ensureHospitalRmedServices(h) {
    if (!h) return null;
    const prof = (h.realServices && typeof h.realServices === "object")
      ? { services: h.realServices, sp: h.sp, hasEmergency: h.hasEmergency, source: h.realSource, notes: h.realNotes, serviceSchedules: h.serviceSchedules }
      : ((typeof REAL_HOSP_PROFILES !== "undefined" && REAL_HOSP_PROFILES)
        ? (REAL_HOSP_PROFILES[h.rawId] || REAL_HOSP_PROFILES[h.id] || null)
        : null);
    if (h.services && RMED_SERVICES.every(k => h.services[k] && typeof h.services[k].cap === "number") && (!prof || h._rmedRealVer === 62)) {
      return h.services;
    }
    const name = String(h.n || h.name || "");
    const sp = Array.isArray(h.sp) ? h.sp : [];
    const baseCap = Math.max(4, Number(h.baseCap || h.cap || 10));
    const hasEmerg = !!(h.hasEmergency || sp.includes("urgences"));
    const isChu = h.cat === "chu" || /CHU|Universitaire/i.test(name);
    const isCh = !isChu && (h.cat === "ch" || /^CH\b|Centre Hospitalier/i.test(name));
    const isClinic = h.cat === "clinique" || /Clinique|Polyclinique|Hôpital privé|Hopital prive/i.test(name);
    const isSmr = h.cat === "smr" || sp.includes("smr") || /CMPR|CRF|SMR|Korian|Béthanie|IMPR/i.test(name);
    const isPsySpec = /EPSM|CHS|Psychiatri/i.test(name) || (sp.includes("psychiatrie") && !hasEmerg && !isChu && !isCh);
    const isCardioSpec = /Cardiovasculaire|Cardiologi/i.test(name);
    const isOncoSpec = /Baclesse|Tubiana|CLCC|Cancér|Cancer/i.test(name) || (sp.includes("oncologie") && !isChu && !isCh);
    const hasTrauma = isChu || sp.includes("trauma") || sp.includes("chir") || sp.includes("ortho");
    const hasHeavy = isChu || sp.includes("rea") || sp.includes("cardio") || sp.includes("neuro");

    const caps = (prof && prof.services) ? Object.assign({}, prof.services) : {
      SU:     (isPsySpec || isSmr || isOncoSpec || isCardioSpec) ? 0
                : (hasEmerg || isChu || isCh) ? Math.max(3, Math.round(baseCap * (isChu ? 0.22 : 0.28)))
                : (isClinic ? 2 : 1),
      UHCD:   (isChu || (hasEmerg && isCh)) ? Math.max(2, Math.round(baseCap * 0.08)) : 0,
      SAUV:   (isChu || (hasEmerg && (isCh || hasHeavy))) ? Math.max(1, Math.round(baseCap * 0.10))
                : (isClinic && hasEmerg ? 1 : 0),
      REA:    (isChu || sp.includes("rea") || sp.includes("neuro") || (isCh && hasEmerg && baseCap >= 18))
                ? Math.max(2, Math.round(baseCap * 0.10)) : 0,
      USIC:   (isChu || isCardioSpec || sp.includes("cardio")) ? Math.max(1, Math.round(baseCap * 0.08)) : 0,
      USC:    (isChu || isCh || isClinic || isCardioSpec || isOncoSpec) ? Math.max(1, Math.round(baseCap * 0.10)) : 0,
      BLOC:   (isChu || hasTrauma || isCardioSpec || isOncoSpec || (isCh && hasEmerg) || (isClinic && (hasTrauma || sp.includes("maternite"))))
                ? Math.max(isChu ? 4 : 1, Math.round(baseCap * 0.09)) : 0,
      CHIR:   (isChu || hasTrauma || isOncoSpec || (isCh && hasEmerg) || isClinic)
                ? Math.max(isChu ? 6 : 2, Math.round(baseCap * 0.14)) : 0,
      MED:    (isPsySpec || isSmr) ? 0 : Math.max(isChu ? 8 : 2, Math.round(baseCap * 0.18)),
      PED:    (isChu || sp.includes("pediatrie")) ? Math.max(isChu ? 5 : 2, Math.round(baseCap * 0.10)) : 0,
      MAT:    (isChu || sp.includes("maternite")) ? Math.max(isChu ? 4 : 2, Math.round(baseCap * 0.08)) : 0,
      PSY:    (isChu || isPsySpec || sp.includes("psychiatrie"))
                ? Math.max(isPsySpec ? 8 : 2, Math.round(baseCap * (isPsySpec ? 0.70 : 0.07))) : 0,
      BRULES: (isChu || sp.includes("brules")) ? Math.max(2, Math.round(baseCap * 0.06)) : 0,
      SMR:    isSmr ? Math.max(12, Math.round(baseCap * 0.85)) : (isCh ? Math.max(0, Math.round(baseCap * 0.10)) : 0),
      CSG:    (isChu || (isCh && baseCap >= 18)) ? Math.max(4, Math.round(baseCap * 0.08)) : 0,
      USP:    (isChu || isOncoSpec || (isCh && baseCap >= 18)) ? Math.max(2, Math.round(baseCap * 0.05)) : 0,
      TECH:   (isChu || hasTrauma || isCardioSpec || isOncoSpec || (isCh && hasEmerg))
                ? Math.max(2, Math.round(baseCap * 0.10)) : 0
    };
    const prev = (h.services && typeof h.services === "object") ? h.services : {};
    const svcs = {};
    const upg = ensureRmedStore();
    const hUpg = (upg && upg[h.id]) || {};
    let totalCap = 0;
    let totalLoad = 0;
    const seedBg = !h._rmedBgInit;
    RMED_SERVICES.forEach(k => {
      const extra = Math.max(0, Number(hUpg[k] || 0));
      const c = (Number(caps[k]) || 0) + extra;
      const hadPrev = prev[k] && typeof prev[k].load === "number";
      let loadVal = hadPrev ? prev[k].load : 0;
      if (!hadPrev && c >= 2) {
        const ratio = 0.50 + Math.random() * 0.35;
        loadVal = Math.min(c - 1, Math.max(1, Math.round(c * ratio)));
      } else if (!hadPrev && c === 1) {
        loadVal = 0;
      }
      svcs[k] = { cap: c, load: Math.min(c, Math.max(0, loadVal)) };
      totalCap += c;
      totalLoad += svcs[k].load;
    });
    h.services = svcs;
    if (seedBg && totalCap > 0) {
      h.load = totalLoad;
      h._rmedBgInit = true;
    }
    if (prof && prof.services) {
      h.realServices = Object.assign({}, prof.services);
      if (Array.isArray(prof.sp)) h.sp = prof.sp.slice();
      if (typeof prof.hasEmergency === "boolean") h.hasEmergency = prof.hasEmergency;
      if (prof.source) h.realSource = prof.source;
      if (prof.notes) h.realNotes = prof.notes;
      if (prof.serviceSchedules && typeof prof.serviceSchedules === "object") {
        h.serviceSchedules = JSON.parse(JSON.stringify(prof.serviceSchedules));
      }
      if (!h.planBlanc && totalCap > 0) {
        h.cap = totalCap;
        h.baseCap = totalCap;
      }
      h._rmedRealVer = 62;
    }
    return svcs;
  }

  let _hospBgAccumSec = 0;
  function tickHospitalBackgroundOccupancy(dtSec) {
    if (!dtSec || dtSec <= 0 || typeof G === "undefined" || !Array.isArray(G.hosp) || !G.hosp.length) return 0;
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? Math.min(10, Number(SPEED)) : 5;
    _hospBgAccumSec += dtSec * Math.max(0.5, spd / 5);
    if (_hospBgAccumSec < 15) return 0;
    _hospBgAccumSec = 0;

    const pats = ensureHospPatientsStore();
    let changes = 0;
    const picks = Math.min(2, G.hosp.length);
    for (let n = 0; n < picks; n++) {
      const h = G.hosp[Math.floor(Math.random() * G.hosp.length)];
      if (!h) continue;
      const svcs = ensureHospitalRmedServices(h);
      const openKeys = RMED_SERVICES.filter(k => svcs[k] && svcs[k].cap >= 2 && isHospitalServiceOpen(h, k).open);
      if (!openKeys.length) continue;
      const k = openKeys[Math.floor(Math.random() * openKeys.length)];
      const sv = svcs[k];
      const playerLoad = pats.filter(p => p && p.status !== "discharged" && !p.bedFreed && String(p.hospId) === String(h.id) && p.service === k).length;
      const ratio = sv.cap > 0 ? (sv.load || 0) / sv.cap : 0;
      const minFloor = Math.max(playerLoad, Math.floor(sv.cap * 0.45));
      if (ratio < 0.60 || (ratio < 0.92 && Math.random() < 0.56)) {
        if (sv.load < sv.cap) {
          sv.load++;
          changes++;
        }
      } else if (sv.load > minFloor && (ratio >= 0.95 || Math.random() < 0.45)) {
        sv.load = Math.max(playerLoad, sv.load - 1);
        changes++;
      }
      h.load = RMED_SERVICES.reduce((acc, sk) => acc + ((svcs[sk] && svcs[sk].load) || 0), 0);
    }
    if (changes > 0 && typeof checkHospitalDischargeFullAlerts === "function") {
      checkHospitalDischargeFullAlerts();
    }
    return changes;
  }

  function findAvailableHospitalsForService(reqSvc, opts) {
    opts = opts || {};
    if (typeof G === "undefined" || !Array.isArray(G.hosp)) return [];
    const fromPos = Array.isArray(opts.fromPos) ? opts.fromPos : [49.1829, -0.3707];
    const exId = opts.excludeHospId != null ? String(opts.excludeHospId) : null;
    const key = RMED_SERVICES.includes(reqSvc) ? reqSvc : "SU";
    const out = [];
    G.hosp.forEach(o => {
      if (!o || (exId !== null && String(o.id) === exId)) return;
      const svcs = ensureHospitalRmedServices(o);
      const sv = svcs && svcs[key];
      if (!sv || sv.cap <= 0) return;
      if ((sv.load || 0) >= sv.cap) return;
      if (!isHospitalServiceOpen(o, key, opts.refDate).open) return;
      const free = Math.max(0, sv.cap - (sv.load || 0));
      const d = Math.round(_km(fromPos, o.pos || fromPos));
      out.push({ hosp: o, distKm: d, load: sv.load || 0, cap: sv.cap, free });
    });
    out.sort((a, b) => a.distKm - b.distKm || b.free - a.free);
    return out;
  }

  function activateHospitalPlanBlanc(hospId, opts) {
    opts = opts || {};
    const h = _resolveLiveHosp(hospId);
    if (!h) return { ok: false, error: "Hôpital introuvable." };
    const svcs = ensureHospitalRmedServices(h);
    if (h.planBlanc) {
      if (opts.criseId) h.planBlancCriseId = opts.criseId;
      else h.planBlancManual = true;
      return { ok: true, alreadyActive: true, hosp: h, addedBeds: 0, freedBeds: 0, newCap: h.cap };
    }
    const origCaps = {};
    RMED_SERVICES.forEach(k => { origCaps[k] = svcs[k] ? svcs[k].cap : 0; });
    h._pbOrigCaps = origCaps;
    if (!h.baseCap) h.baseCap = h.cap || 12;

    const pats = ensureHospPatientsStore();
    const boostCfg = {
      SU: [4, 0.50], UHCD: [3, 0.50], SAUV: [2, 0.50], REA: [2, 0.40],
      USIC: [2, 0.30], USC: [2, 0.40], BLOC: [1, 0.25], CHIR: [4, 0.35],
      MED: [6, 0.35], PED: [2, 0.30], MAT: [2, 0.20], PSY: [2, 0.15],
      BRULES: [2, 0.50], SMR: [4, 0.25], CSG: [2, 0.25], USP: [2, 0.25], TECH: [2, 0.25]
    };
    const deprogKeys = new Set(["SU", "CHIR", "MED", "SMR", "UHCD"]);
    let addedBeds = 0;
    let freedBeds = 0;

    RMED_SERVICES.forEach(k => {
      const sv = svcs[k];
      if (!sv || sv.cap <= 0) return;
      const [minAdd, pctAdd] = boostCfg[k] || [2, 0.25];
      const delta = Math.max(minAdd, Math.round(sv.cap * pctAdd));
      sv.cap += delta;
      addedBeds += delta;
      if (deprogKeys.has(k) && sv.load > 0) {
        const playerLoad = pats.filter(p => p && p.status !== "discharged" && !p.bedFreed && String(p.hospId) === String(h.id) && p.service === k).length;
        const bgLoad = Math.max(0, sv.load - playerLoad);
        const drop = Math.min(bgLoad, Math.max(1, Math.floor(bgLoad * 0.22)));
        if (drop > 0) {
          sv.load -= drop;
          freedBeds += drop;
        }
      }
    });

    h.cap = RMED_SERVICES.reduce((acc, k) => acc + (svcs[k] ? svcs[k].cap : 0), 0);
    h.load = RMED_SERVICES.reduce((acc, k) => acc + (svcs[k] ? svcs[k].load : 0), 0);
    h.planBlanc = true;
    h.planBlancManual = opts.criseId ? !!h.planBlancManual : true;
    h.planBlancCriseId = opts.criseId || h.planBlancCriseId || null;
    h.planBlancAt = Date.now();
    h.planBlancAddedBeds = addedBeds;
    h.planBlancFreedBeds = freedBeds;

    if (!opts.silent) {
      if (typeof logEv === "function") {
        logEv(`🚨 PLAN BLANC DÉCLENCHÉ (${h.n}) : +${addedBeds} lits d'urgence ouverts & ${freedBeds} lit(s) libéré(s) par déprogrammation.`, "warn", "p1");
      }
      if (typeof G !== "undefined" && Array.isArray(G.radio)) {
        G.radio.unshift({ t: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), who: "ARS / SAMU", txt: `🏥 Plan Blanc déclenché sur ${h.n} (+${addedBeds} lits ouverts, ${freedBeds} déprogrammé(s)).` });
      }
    }
    if (typeof checkHospitalDischargeFullAlerts === "function") checkHospitalDischargeFullAlerts();
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, hosp: h, addedBeds, freedBeds, newCap: h.cap };
  }

  function deactivateHospitalPlanBlanc(hospId, opts) {
    opts = opts || {};
    const h = _resolveLiveHosp(hospId);
    if (!h) return { ok: false, error: "Hôpital introuvable." };
    const svcs = ensureHospitalRmedServices(h);
    if (!h.planBlanc) return { ok: true, alreadyInactive: true, hosp: h };
    if (opts.criseId && h.planBlancManual) {
      if (String(h.planBlancCriseId || "") === String(opts.criseId)) h.planBlancCriseId = null;
      if (typeof emit === "function") emit();
      if (typeof draw === "function") draw();
      return { ok: true, preservedManual: true, hosp: h };
    }
    if (opts.criseId && h.planBlancCriseId && String(h.planBlancCriseId) !== String(opts.criseId)) {
      return { ok: true, preservedOtherCrise: true, hosp: h };
    }

    const upg = ensureRmedStore();
    const hUpg = (upg && upg[h.id]) || {};
    const pats = ensureHospPatientsStore();
    if (h._pbOrigCaps && typeof h._pbOrigCaps === "object") {
      RMED_SERVICES.forEach(k => {
        if (!svcs[k]) return;
        const baseC = Number(h._pbOrigCaps[k]);
        if (Number.isFinite(baseC)) {
          const playerLoad = pats.filter(p => p && p.status !== "discharged" && !p.bedFreed && String(p.hospId) === String(h.id) && p.service === k).length;
          svcs[k].cap = baseC;
          svcs[k].load = Math.max(playerLoad, Math.min(svcs[k].cap, svcs[k].load || 0));
        }
      });
    } else if (h.baseCap && h.cap > h.baseCap) {
      h.cap = h.baseCap;
    }
    h.planBlanc = false;
    h.planBlancManual = false;
    h.planBlancCriseId = null;
    h._pbOrigCaps = null;
    h.cap = RMED_SERVICES.reduce((acc, k) => acc + (svcs[k] ? svcs[k].cap : 0), 0);
    h.load = RMED_SERVICES.reduce((acc, k) => acc + (svcs[k] ? svcs[k].load : 0), 0);

    if (!opts.silent) {
      if (typeof logEv === "function") logEv(`✅ Plan Blanc levé sur ${h.n} — retour à la capacité nominale (${h.cap} lits).`, "ok", "p2");
      if (typeof G !== "undefined" && Array.isArray(G.radio)) {
        G.radio.unshift({ t: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), who: "ARS / SAMU", txt: `✅ Fin du Plan Blanc sur ${h.n} (${h.cap} lits).` });
      }
    }
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, hosp: h, newCap: h.cap };
  }

  function toggleHospitalPlanBlanc(hospId, forceState) {
    const h = _resolveLiveHosp(hospId);
    if (!h) return { ok: false, error: "Hôpital introuvable." };
    const wantActive = typeof forceState === "boolean" ? forceState : !h.planBlanc;
    return wantActive ? activateHospitalPlanBlanc(h.id) : deactivateHospitalPlanBlanc(h.id);
  }

  function toggleDepartmentPlanBlanc(forceState) {
    if (typeof G === "undefined" || !Array.isArray(G.hosp)) return { ok: false, error: "Aucun hôpital disponible." };
    const targets = G.hosp.filter(h => h && (h.hasEmergency || h.cat === "chu" || h.cat === "ch"));
    const pool = targets.length ? targets : G.hosp;
    const anyActive = pool.some(h => h.planBlanc);
    const wantActive = typeof forceState === "boolean" ? forceState : !anyActive;
    let totalAdded = 0, totalFreed = 0, touched = 0;
    pool.forEach(h => {
      if (wantActive) {
        const r = activateHospitalPlanBlanc(h.id, { silent: true });
        if (r && r.ok && !r.alreadyActive) { touched++; totalAdded += r.addedBeds || 0; totalFreed += r.freedBeds || 0; }
      } else {
        const r = deactivateHospitalPlanBlanc(h.id, { silent: true });
        if (r && r.ok && !r.alreadyInactive) touched++;
      }
    });
    if (typeof logEv === "function") {
      logEv(
        wantActive
          ? `🚨 PLAN BLANC DÉPARTEMENTAL ACTIVÉ sur ${touched} établissement(s) (+${totalAdded} lits, ${totalFreed} déprogrammé(s)) !`
          : `✅ Plan Blanc départemental levé sur ${touched} établissement(s) — retour aux capacités nominales.`,
        wantActive ? "warn" : "ok",
        wantActive ? "p1" : "p2"
      );
    }
    if (typeof G !== "undefined" && Array.isArray(G.radio)) {
      G.radio.unshift({
        t: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
        who: "ARS / PRÉFECTURE",
        txt: wantActive
          ? `🚨 Plan Blanc déclenché sur ${touched} établissements (+${totalAdded} lits ouverts).`
          : `✅ Fin du Plan Blanc départemental (${touched} établissements).`
      });
    }
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, active: wantActive, count: touched, addedBeds: totalAdded, freedBeds: totalFreed };
  }

  function isHospitalServiceOpen(h, svcKey, refDate) {
    if (!h || !svcKey || !h.serviceSchedules || typeof h.serviceSchedules !== "object") return { open: true };
    const sch = h.serviceSchedules[svcKey];
    if (!sch || !sch.weekdayOnly) return { open: true };
    const d = (refDate instanceof Date) ? refDate : new Date();
    const day = d.getDay(); // 0 = dimanche, 5 = vendredi, 6 = samedi, 1 = lundi
    const hm = d.getHours() + (d.getMinutes() / 60);
    const closeDay = Number(sch.closeDay != null ? sch.closeDay : 5);
    const closeHour = Number(sch.closeHour != null ? sch.closeHour : 18);
    const reopenDay = Number(sch.reopenDay != null ? sch.reopenDay : 1);
    const reopenHour = Number(sch.reopenHour != null ? sch.reopenHour : 8);
    const isClosed = (day === closeDay && hm >= closeHour) || day === 6 || day === 0 || (day === reopenDay && hm < reopenHour);
    if (!isClosed) return { open: true };
    return {
      open: false,
      reason: sch.label || `Service ${svcKey} fermé le week-end (ven. ${closeHour}h ➔ lun. ${reopenHour}h)`,
      fallbackService: sch.fallbackService || "MED",
      weekendTransfer: sch.weekendTransfer || "CHU"
    };
  }

  function ensureHospPatientsStore() {
    if (typeof G === "undefined" || !G) return [];
    if (!Array.isArray(G.hospPatients)) G.hospPatients = [];
    return G.hospPatients;
  }

  function _resolveLiveHosp(hOrId) {
    if (!hOrId) return null;
    const id = typeof hOrId === "object" ? hOrId.id : hOrId;
    if (typeof G !== "undefined" && Array.isArray(G.hosp)) {
      const hit = G.hosp.find(x => x && String(x.id) === String(id));
      if (hit) return hit;
    }
    if (typeof HOSPITALS !== "undefined" && Array.isArray(HOSPITALS)) {
      const hit2 = HOSPITALS.find(x => x && String(x.id) === String(id));
      if (hit2) return hit2;
    }
    return typeof hOrId === "object" ? hOrId : null;
  }

  function rmedRecommendForPatient(pzcCode, v, it) {
    const code = String(pzcCode || (v && v.pzc) || (it && it.fiche && it.fiche.pzc) || "").toUpperCase();
    const rawComp = [
      v && v.complaint,
      it && it.truth && it.truth.l,
      it && it.fiche && it.fiche.nat,
      it && it.fiche && it.fiche.kw
    ].filter(Boolean).join(" · ");
    const low = rawComp.toLowerCase();
    const triage = String((v && v.triage) || "").toUpperCase();
    const br = String((v && v.breathing) || "").toLowerCase();
    const cs = String((v && v.conscious) || "").toLowerCase();
    const hp = (v && typeof v.hp === "number") ? v.hp : null;
    const ageNum = parseInt(v && v.age, 10);
    const isChild = !isNaN(ageNum) && ageNum >= 0 && ageNum < 16;
    const pathology = (v && v.complaint) || (it && it.truth && it.truth.l) || (it && it.fiche && it.fiche.nat) || "Pathologie d'urgence";

    if (/^(C02|R01)/.test(code) || br === "non" || (v && (v.deterioratedToAcr || (v.postAcr && !v.resuscitated) || v.inCardiacArrest)) || /acr|arrêt cardio|pendaison|noyade|coma/.test(low) || (hp !== null && hp < 28)) {
      return { service: "REA", pathology, reason: "Détresse vitale / Réanimation requise" };
    }
    if (/^B01/.test(code) || /grand\s+br[ûu]l/.test(low) || (/br[ûu]l[eé]|br[ûu]lure/.test(low) && (triage === "UA" || (hp !== null && hp < 75) || /grave|étendu|etendu|3e|visage|explosion|fum[ée]e|inhal/.test(low)))) {
      return { service: "BRULES", pathology, reason: "Brûlure grave / Unité Grands Brûlés requise" };
    }
    if (/^(C01|C03)/.test(code) || /infarctus|cardiaque|coron|thorac|douleur_tho|arythmie/.test(low)) {
      return { service: "USIC", pathology, reason: "Surveillance cardiologique intensive" };
    }
    if (/^G01/.test(code) || /accouchement|grossesse|enceinte|maternit|obstétri|obstetri|contraction|poche des eaux/.test(low)) {
      return { service: "MAT", pathology, reason: "Prise en charge obstétricale & maternité" };
    }
    if (/^P01/.test(code) || isChild || /pédiatri|pediatri|nourrisson|nouveau-né|nouveau ne|néonat|neonat|enfant|bébé|bebe|convulsion.*f[eé]brile/.test(low)) {
      return { service: "PED", pathology, reason: "Surveillance et soins pédiatriques spécialisés" };
    }
    if (/h[eé]morrag|arme blanche|arme [aà] feu|plaie.*grave|[eé]visc[eé]r|amput|[eé]crasement|fracture ouverte|polytraum|h[eé]morragie interne/.test(low) || (/^(U05|T01)/.test(code) && (triage === "UA" || (hp !== null && hp < 50)))) {
      return { service: "BLOC", pathology, reason: "Intervention chirurgicale urgente au Bloc Opératoire" };
    }
    if (/^(U03|U06|U3|N01)/.test(code) || triage === "UA" || cs === "non" || /avc|anaph|allergie|detresse_resp|detresse_respi|choc/.test(low) || (hp !== null && hp < 45)) {
      return { service: "SAUV", pathology, reason: "Déchoquage / Urgence absolue" };
    }
    if (/soin[s]?\s+palliatif|fin de vie|accompagnement terminal/i.test(low)) {
      return { service: "USP", pathology, reason: "Unité de Soins Palliatifs (USP)" };
    }
    if (/^(U07|U08|T02|T03)/.test(code) || /fracture|traumatisme|plaie|avp|desincarceration|accident_travail|chute|entorse grave|luxation|appendic|abdom/.test(low)) {
      if (!isNaN(ageNum) && ageNum >= 75 && /chute|malaise|alt[ée]ration|d[ée]shydrat|confusion/i.test(low) && !/fracture|plaie|h[ée]morrag/i.test(low)) {
        return { service: "CSG", pathology, reason: "Court Séjour Gériatrique (CSG) adapté" };
      }
      return { service: "CHIR", pathology, reason: "Hospitalisation en Chirurgie / Orthopédie" };
    }
    if (/suicide|psychiatr|d[eé]lir|agitation.*psy|schizo|d[eé]compensation|\bts\b|tentative de suicide/.test(low)) {
      return { service: "PSY", pathology, reason: "Prise en charge psychiatrique spécialisée" };
    }
    if (!isNaN(ageNum) && ageNum >= 75 && /chute|malaise|alt[ée]ration|d[ée]shydrat|confusion|fatigue|ehpad/i.test(low) && triage !== "UA") {
      return { service: "CSG", pathology, reason: "Court Séjour Gériatrique (CSG) indiqué" };
    }
    if (/r[ée][ée]duc|r[ée]adapt|smr|convalesc/.test(low)) {
      return { service: "SMR", pathology, reason: "Soins Médicaux et de Réadaptation (SMR)" };
    }
    if (/diab|hypoglyc|malaise|intox|monoxyde|\bco\b|fi[eè]vre|infection|colique|d[eé]shydrat|chaleur|hypotherm|g[eé]riatr|pneumo|asthme/.test(low) && br !== "difficile") {
      return { service: "MED", pathology, reason: "Hospitalisation en service de Médecine" };
    }
    if (/ivresse|alcool|vagal|syncope|observation|tc l[ée]ger/.test(low)) {
      return { service: "UHCD", pathology, reason: "Surveillance courte en UHCD (18–24 h)" };
    }
    if (/^(U09|U10|C04)/.test(code) || br === "difficile" || /convulsion|asthme|intox|surveillance/.test(low)) {
      return { service: "USC", pathology, reason: "Surveillance continue & monitorage" };
    }
    if (/ophtalm|orl|corps [eé]tranger|endoscop|urolog/.test(low)) {
      return { service: "TECH", pathology, reason: "Acte médico-technique / Imagerie spécialisée" };
    }
    return { service: "SU", pathology, reason: "Prise en charge urgences générales" };
  }

  function rmedRequiredServiceForPzc(pzcCode, v, it) {
    return rmedRecommendForPatient(pzcCode, v, it).service;
  }

  function buildHospitalSuExamPlan(rec, v, it) {
    const svc = (rec && rec.service) || "SU";
    const patho = String((rec && rec.pathology) || (v && v.complaint) || (it && it.truth && it.truth.l) || "").toLowerCase();
    const pzc = String((v && v.pzc) || (it && it.fiche && it.fiche.pzc) || "").toUpperCase();
    const cs = String((v && v.conscious) || "").toLowerCase();
    const br = String((v && v.breathing) || "").toLowerCase();
    const hp = (v && typeof v.hp === "number" && Number.isFinite(v.hp)) ? v.hp : 68;

    if (svc === "REA") {
      const isAcrOrCo = /acr|arrêt|noyade|pendaison|monoxyde|intoxication_co|coma/.test(patho) || /^(C02|R01)/.test(pzc);
      return {
        needsImaging: true,
        imagingLabel: isAcrOrCo ? "ECG 18 dériv. + Scanner cérébral / thoracique" : "Scanner corps entier (Body-TDM) & Gazométrie artérielle",
        bilanLabel: "Bilan vital complet, gaz du sang & biologie d'urgence",
        durationSec: 165,
        examSummary: "Bilan vital & imagerie : détresse organique sévère — Mutation en Réanimation (REA) proposée."
      };
    }
    if (svc === "BRULES") {
      return {
        needsImaging: true,
        imagingLabel: "Bilan d'extension brûlures & Fibroscopie / Radio thorax",
        bilanLabel: "Calcul surface brûlée (Wallace), remplissage & biologie",
        durationSec: 150,
        examSummary: "Surface & gravité confirmées — Mutation en Centre Grands Brûlés (BRULES) proposée."
      };
    }
    if (svc === "BLOC") {
      return {
        needsImaging: true,
        imagingLabel: "Body-TDM d'urgence & Échographie FAST pré-opératoire",
        bilanLabel: "Bilan pré-opératoire, groupe/RAI & préparation bloc",
        durationSec: 140,
        examSummary: "Imagerie & bilan pré-opératoire : lésion chirurgicale urgente confirmée — Transfert au Bloc Opératoire (BLOC) proposé."
      };
    }
    if (svc === "USIC") {
      return {
        needsImaging: true,
        imagingLabel: "ECG 18 dérivations & Échographie cardiaque (ETT)",
        bilanLabel: "Cycle Troponines, bilan cardiaque & scopage continu",
        durationSec: 145,
        examSummary: "ECG & troponines positives : atteinte coronarienne / rythmique confirmée — Mutation en USIC proposée."
      };
    }
    if (svc === "SAUV") {
      const isNeuro = cs === "non" || /avc|convulsion|crân|cran|inconscient|coma/.test(patho);
      return {
        needsImaging: true,
        imagingLabel: isNeuro ? "Scanner cérébral / IRM d'urgence" : "Body-TDM & Échographie FAST",
        bilanLabel: "Bilan déchoquage, NFS / groupe sanguin & constantes",
        durationSec: 150,
        examSummary: "Imagerie & bilan déchoquage : lésions aiguës nécessitant surveillance rapprochée — Mutation en SAUV proposée."
      };
    }
    if (svc === "CHIR") {
      return {
        needsImaging: true,
        imagingLabel: "Radiographie osseuse ciblée & Scanner / Échographie lésionnelle",
        bilanLabel: "Bilan traumatologique, antalgie & avis chirurgien",
        durationSec: 125,
        examSummary: "Imagerie confirmée : lésion traumatique ou orthopédique — Mutation en Chirurgie (CHIR) proposée."
      };
    }
    if (svc === "TECH") {
      return {
        needsImaging: true,
        imagingLabel: "Imagerie spécialisée & Endoscopie / Échographie ciblée",
        bilanLabel: "Bilan lésionnel complet & préparation plateau technique",
        durationSec: 120,
        examSummary: "Imagerie confirmée : acte technique indiqué — Mutation au Plateau Technique (TECH) proposée."
      };
    }
    if (svc === "PED") {
      const needsImg = /traum|chute|fract|resp|asthme|convuls/.test(patho) || hp < 60;
      return {
        needsImaging: needsImg,
        imagingLabel: needsImg ? "Radiographie / Échographie pédiatrique" : "",
        bilanLabel: "Examen pédiatrique complet, constantes & bilan biologique",
        durationSec: needsImg ? 115 : 95,
        examSummary: "Bilan pédiatrique terminé : surveillance et soins adaptés à l'enfant requis — Mutation en Pédiatrie (PED) proposée."
      };
    }
    if (svc === "MAT") {
      return {
        needsImaging: true,
        imagingLabel: "Échographie obstétricale & Monitoring fœtal (RCF)",
        bilanLabel: "Examen obstétrical & bilan materno-fœtal",
        durationSec: 105,
        examSummary: "Monitoring & échographie obstétricale réalisés — Mutation en Maternité (MAT) proposée."
      };
    }
    if (svc === "MED") {
      const needsImg = /resp|asthme|co\b|monoxyde|intox|abdo|pneumo|fi[eè]vre/.test(patho) || hp < 60;
      return {
        needsImaging: needsImg,
        imagingLabel: needsImg ? "Radiographie thoracique / Échographie abdominale" : "",
        bilanLabel: "Bilan médecine interne, NFS, ionogramme & constantes",
        durationSec: needsImg ? 120 : 95,
        examSummary: "Bilan biologique & clinique : hospitalisation médicale indiquée — Mutation en Médecine (MED) proposée."
      };
    }
    if (svc === "PSY") {
      return {
        needsImaging: false,
        imagingLabel: "",
        bilanLabel: "Entretien médico-psychologique d'urgence & bilan somatique",
        durationSec: 100,
        examSummary: "Évaluation psychiatrique terminée — Mutation en Psychiatrie (PSY) proposée."
      };
    }
    if (svc === "USC") {
      const needsImg = br === "difficile" || hp < 60 || /asthme|resp|intox|convulsion|abdo|chute/.test(patho);
      return {
        needsImaging: needsImg,
        imagingLabel: needsImg ? (/asthme|resp|intox/.test(patho) ? "Radiographie thoracique & Bilan biologique" : "Échographie ciblée & Bilan biologique") : "",
        bilanLabel: "Bilan clinique complet, ionogramme & constantes",
        durationSec: needsImg ? 125 : 100,
        examSummary: "Bilan biologique & clinique : surveillance continue nécessaire — Mutation en USC proposée."
      };
    }
    if (svc === "UHCD") {
      return {
        needsImaging: false,
        imagingLabel: "",
        bilanLabel: "Surveillance initiale SU, constantes & biologie de débrouillage",
        durationSec: 85,
        examSummary: "Bilan SU terminé — Mise en observation 18–24 h en UHCD proposée."
      };
    }
    if (svc === "CSG") {
      return {
        needsImaging: true,
        imagingLabel: "Radio thorax / bilan chute & évaluation gériatrique",
        bilanLabel: "Bilan biologique gériatrique, hydratation & autonomie",
        durationSec: 110,
        examSummary: "Bilan gériatrique terminé — Mutation en Court Séjour Gériatrique (CSG) proposée."
      };
    }
    if (svc === "SMR") {
      return {
        needsImaging: false,
        imagingLabel: "",
        bilanLabel: "Évaluation fonctionnelle & projet de réadaptation",
        durationSec: 100,
        examSummary: "Bilan fonctionnel terminé — Orientation vers SMR / Réadaptation proposée."
      };
    }
    if (svc === "USP") {
      return {
        needsImaging: false,
        imagingLabel: "",
        bilanLabel: "Évaluation antalgique, confort & équipe mobile soins palliatifs",
        durationSec: 95,
        examSummary: "Évaluation terminée — Mutation en Unité de Soins Palliatifs (USP) proposée."
      };
    }
    return {
      needsImaging: false,
      imagingLabel: "",
      bilanLabel: "Examen clinique complet & contrôle des constantes",
      durationSec: 75,
      examSummary: "Bilan clinique rassurant (aucune lésion grave) — Fin des soins aux Urgences (SU) puis sortie à 100 %."
    };
  }

  function buyHospitalBed(hospId, svcKey) {
    if (typeof G === "undefined" || !Array.isArray(G.hosp)) return { ok: false, error: "Aucun hôpital disponible." };
    const h = G.hosp.find(x => x && x.id === hospId);
    if (!h) return { ok: false, error: "Hôpital introuvable." };
    const key = RMED_SERVICES.includes(svcKey) ? svcKey : "SU";
    ensureHospitalRmedServices(h);
    const okSpend = typeof spendMoney === "function"
      ? spendMoney(RMED_BED_COST, `Extension Mod-RMED (+1 lit ${key} · ${h.n})`)
      : ((G.money || 0) >= RMED_BED_COST && ((G.money -= RMED_BED_COST), true));
    if (!okSpend) {
      if (typeof logEv === "function") logEv(`💶 Budget insuffisant (${_fmtEur(RMED_BED_COST)} requis) pour ajouter 1 lit ${key} à ${h.n}`, "bad");
      return { ok: false, error: "Budget insuffisant (500 € requis)." };
    }
    h.services[key].cap = (h.services[key].cap || 0) + 1;
    h.cap = (h.cap || 0) + 1;
    h.baseCap = (h.baseCap || (h.cap - 1)) + 1;
    if (h._pbOrigCaps && typeof h._pbOrigCaps === "object" && Number.isFinite(Number(h._pbOrigCaps[key]))) {
      h._pbOrigCaps[key] = Number(h._pbOrigCaps[key]) + 1;
    }
    const upg = ensureRmedStore();
    if (!upg[h.id]) upg[h.id] = {};
    upg[h.id][key] = (upg[h.id][key] || 0) + 1;
    _lsSet(_rmedStoreKey(), upg);
    if (typeof logEv === "function") logEv(`🏥 Mod-RMED · +1 lit ${key} ouvert à ${h.n} (${_fmtEur(RMED_BED_COST)})`, "ok", "p2");
    if (typeof passTrackEvent === "function") passTrackEvent("hosp_bed", 1);
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, hosp: h, service: key, newCap: h.services[key].cap };
  }

  function evaluatePatientDischargeAutonomy(p) {
    if (!p) return { canLeaveAlone: true, reason: "" };
    const ageNum = parseInt(p.age, 10);
    const svc = String(p.service || "SU").toUpperCase();
    const triage = String(p.triage || "").toUpperCase();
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
    return { canLeaveAlone: p.canLeaveAlone, reason: p.cannotLeaveAloneReason };
  }

  function _resolveHomeReturnDestination(p, fromH) {
    const hPos = (fromH && Array.isArray(fromH.pos) && fromH.pos.length === 2) ? fromH.pos : [49.1829, -0.3707];
    if (p && Array.isArray(p.homePos) && p.homePos.length === 2 && Number.isFinite(p.homePos[0]) && Number.isFinite(p.homePos[1])) {
      return {
        label: p.homeAddress || p.homeCommune || `Domicile (${p.name})`,
        pos: p.homePos.slice()
      };
    }
    const cMap = (typeof COMMUNES !== "undefined" && COMMUNES) ? COMMUNES : null;
    if (cMap && p && p.homeCommune && Array.isArray(cMap[p.homeCommune])) {
      return {
        label: p.homeAddress || `Domicile · ${p.homeCommune}`,
        pos: cMap[p.homeCommune].slice()
      };
    }
    if (cMap) {
      const names = (typeof REAL_COMMUNES !== "undefined" && Array.isArray(REAL_COMMUNES) && REAL_COMMUNES.length)
        ? REAL_COMMUNES
        : Object.keys(cMap).filter(k => !/^(CSP|CIS|CPI|SMUR|Ambulances|Commissariat|Brigade|Centre|Agence)/i.test(k));
      const cands = names.filter(k => Array.isArray(cMap[k])).map(k => ({ k, pos: cMap[k], d: _km(hPos, cMap[k]) }))
        .filter(x => x.d >= 1.5 && x.d <= 25)
        .sort((a, b) => a.d - b.d);
      if (cands.length) {
        const idx = Math.abs(String(p ? p.id : "").split("").reduce((a, ch) => a + ch.charCodeAt(0), 0)) % Math.min(5, cands.length);
        const pick = cands[idx] || cands[0];
        return { label: `Domicile · ${pick.k}`, pos: pick.pos.slice() };
      }
    }
    return {
      label: (p && p.homeAddress) ? p.homeAddress : `Domicile (${p && p.homeCommune ? p.homeCommune : (fromH ? fromH.c || "secteur" : "secteur")})`,
      pos: [+(hPos[0] + 0.022).toFixed(5), +(hPos[1] - 0.026).toFixed(5)]
    };
  }

  function admitPatientToHospitalRmed(h, it, v) {
    const liveH = _resolveLiveHosp(h);
    if (!liveH) return null;
    ensureHospitalRmedServices(liveH);
    const pzc = (v && v.pzc) || (it && it.fiche && it.fiche.pzc) || "";
    const rec = rmedRecommendForPatient(pzc, v, it);
    const examPlan = buildHospitalSuExamPlan(rec, v, it);
    const list = ensureHospPatientsStore();
    const existing = list.find(p => p && p.status !== "discharged" && p.hospId === liveH.id && (it ? String(p.intId) === String(it.id) : true) && (v ? String(p.victimId) === String(v.id) : false));
    if (existing) return existing;

    // Tout patient déposé par les secours arrive d'abord aux Urgences (SU) pour bilan complet (+ imagerie si besoin), puis mutation proposée
    if (liveH.services.SU) {
      liveH.services.SU.load = Math.min(liveH.services.SU.cap + 8, (liveH.services.SU.load || 0) + 1);
      liveH.load = RMED_SERVICES.reduce((acc, sk) => acc + ((liveH.services[sk] && liveH.services[sk].load) || 0), 0);
    }
    if (v) v.admittedService = "SU";

    const patHp = (v && typeof v.hp === "number" && Number.isFinite(v.hp)) ? Math.max(10, Math.min(95, Math.round(v.hp))) : 68;
    const triage = String((v && v.triage) || (["REA", "USIC", "SAUV", "BLOC", "BRULES"].includes(rec.service) || patHp < 50 ? "UA" : "UR")).toUpperCase();
    const patName = (v && v.name) ? String(v.name) : ("Patient #" + (it ? it.id : "H") + (v && v.id ? "-" + v.id : ""));
    const isSeaOrigin = !!(it && typeof isMaritimeInt === "function" && isMaritimeInt(it));
    const homeCommune = (it && it.fiche && it.fiche.commune) ? String(it.fiche.commune) : "";
    const homeAddress = (it && it.fiche && it.fiche.address) ? String(it.fiche.address) : homeCommune;
    const homePos = (!isSeaOrigin && it && Array.isArray(it.pos) && it.pos.length === 2 && Number.isFinite(it.pos[0]) && Number.isFinite(it.pos[1]))
      ? it.pos.slice()
      : null;

    const pat = {
      id: "HP-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      hospId: liveH.id,
      hospName: liveH.n,
      intId: it ? it.id : null,
      victimId: v ? v.id : null,
      name: patName,
      age: (v && v.age) ? String(v.age) : "",
      sex: (v && v.sex) ? String(v.sex) : "",
      pathology: rec.pathology,
      pzc: String(pzc || ""),
      triage,
      hp: patHp,
      admitHp: patHp,
      serviceStartHp: patHp,
      service: "SU",
      recommendedService: rec.service,
      recommendedReason: rec.reason,
      status: "exam_su",
      adapted: false,
      careProgress: 0,
      suExamDone: false,
      suExamElapsedSec: 0,
      suExamDurationSec: examPlan.durationSec,
      suExamProgress: 0,
      needsImaging: !!examPlan.needsImaging,
      imagingLabel: examPlan.imagingLabel || "",
      bilanLabel: examPlan.bilanLabel,
      suExamStageLabel: examPlan.bilanLabel,
      examSummary: examPlan.examSummary,
      homeCommune,
      homeAddress,
      homePos,
      bedFreed: false,
      canLeaveAlone: null,
      cannotLeaveAloneReason: "",
      familyCheckStatus: "none",
      familyContactText: "",
      dischargeMethod: null,
      dischargeSecId: null,
      dischargeDestName: "",
      admittedAt: Date.now(),
      mutatedAt: 0,
      dischargedAt: 0,
      bonusAwarded: false,
      dischargeBonusAwarded: false
    };
    list.unshift(pat);
    if (list.length > 60) {
      const activePats = list.filter(x => x && x.status !== "discharged");
      const dischPats = list.filter(x => x && x.status === "discharged").slice(0, 20);
      list.length = 0;
      activePats.concat(dischPats).forEach(x => list.push(x));
    }
    if (typeof logEv === "function") {
      logEv(`🏥 ${patName} admis aux Urgences (SU · ${liveH.n}) — Bilan complet${examPlan.needsImaging ? ` + ${examPlan.imagingLabel}` : ""} en cours (~${_fmtHospDur(examPlan.durationSec)})`, "p2");
    }
    if (typeof checkHospitalDischargeFullAlerts === "function") checkHospitalDischargeFullAlerts();
    if (typeof emit === "function") emit();
    return pat;
  }

  function mutateHospitalPatient(patientId, targetSvc, opts) {
    opts = opts || {};
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(patientId) && x.status !== "discharged");
    if (!p) return { ok: false, error: "Patient introuvable ou déjà sorti." };
    if (p.bedFreed || ["awaiting_transfer", "discharge_transport", "ready_discharge"].includes(p.status)) {
      return { ok: false, error: "Patient en cours de transfert ou de sortie." };
    }
    if (p.status === "exam_su" && !p.suExamDone) {
      if (typeof logEv === "function") logEv(`🔬 ${p.name} : bilan & imagerie aux Urgences (SU) encore en cours — attendez les résultats avant de muter.`, "warn");
      return { ok: false, examInProgress: true, error: "Bilan & imagerie aux Urgences (SU) encore en cours — attendez les résultats avant de muter." };
    }
    const key = RMED_SERVICES.includes(targetSvc) ? targetSvc : "SU";
    const h = _resolveLiveHosp(p.hospId);
    if (!h) return { ok: false, error: "Hôpital introuvable." };
    ensureHospitalRmedServices(h);
    const openState = isHospitalServiceOpen(h, key, opts.refDate);
    if (!openState.open) {
      const msg = `${h.n} — ${openState.reason} : transférez le patient au CHU ou orientez en ${openState.fallbackService || "MED"}.`;
      if (typeof logEv === "function") logEv(`🔒 ${msg}`, "warn");
      return { ok: false, serviceClosed: true, fallbackService: openState.fallbackService || "MED", weekendTransfer: openState.weekendTransfer || "CHU", error: msg };
    }
    const dst = h.services[key];
    if (!dst || dst.cap <= 0) {
      if (typeof logEv === "function") logEv(`⚠️ ${h.n} ne dispose pas du service ${key} : ouvrez +1 lit (500 €) ou transférez le patient vers un CHU.`, "warn");
      return { ok: false, error: `Service ${key} absent à ${h.n}.`, needBed: true };
    }
    if (p.service !== key && (dst.load || 0) >= dst.cap) {
      if (typeof logEv === "function") logEv(`🔴 Service ${key} complet à ${h.n} (${dst.load}/${dst.cap}) : ouvrez +1 lit pour 500 € ou transférez vers un CHU.`, "warn");
      return { ok: false, error: `Service ${key} saturé (${dst.load}/${dst.cap}).`, full: true };
    }
    if (p.service && h.services[p.service] && p.service !== key) {
      h.services[p.service].load = Math.max(0, (h.services[p.service].load || 0) - 1);
    }
    if (p.service !== key) {
      dst.load = (dst.load || 0) + 1;
    }
    const prevSvc = p.service || "SU";
    const fromBlocPostOp = (prevSvc === "BLOC" || p.status === "postop_wait" || !!p.surgeryDone) && key !== "BLOC";
    p.service = key;
    p.mutatedAt = Date.now();
    p.status = "in_service";
    if (fromBlocPostOp || !p.careProgress || p.careProgress <= 0) {
      p.careProgress = 0;
      p.serviceStartHp = Math.max(10, Math.min(95, Number(p.hp) || p.admitHp || 65));
    }
    const adapted = fromBlocPostOp
      ? (key === "CHIR" || ["REA", "USC", "PED"].includes(key))
      : ((key === p.recommendedService)
        || (key === "REA" && ["SAUV", "USC", "BRULES"].includes(p.recommendedService))
        || (key === "SAUV" && p.recommendedService === "USC")
        || (key === "BLOC" && ["CHIR", "TECH"].includes(p.recommendedService))
        || (key === "CHIR" && ["BLOC", "TECH"].includes(p.recommendedService))
        || (key === "USC" && p.recommendedService === "MED")
        || (key === "MED" && ["USC", "CSG", "UHCD", "USP", "SMR"].includes(p.recommendedService))
        || (key === "CSG" && ["MED", "SMR"].includes(p.recommendedService))
        || (key === "UHCD" && ["SU", "MED"].includes(p.recommendedService))
        || (key === "SMR" && ["MED", "CHIR", "CSG"].includes(p.recommendedService)));
    p.adapted = adapted;

    // Synchroniser aussi la fiche victime d'origine
    if (typeof G !== "undefined" && Array.isArray(G.ints) && p.intId) {
      const srcInt = G.ints.find(i => i && String(i.id) === String(p.intId));
      const srcVic = srcInt && Array.isArray(srcInt.victims) ? srcInt.victims.find(vx => vx && String(vx.id) === String(p.victimId)) : null;
      if (srcVic) srcVic.admittedService = key;
    }

    if (fromBlocPostOp && adapted && !p.postOpBonusAwarded) {
      p.postOpBonusAwarded = true;
      if (typeof awardMoney === "function") awardMoney(100, `Mutation post-opératoire (BLOC ➔ ${key})`);
      if (typeof G !== "undefined" && G) G.score = (G.score || 0) + 5;
    } else if (adapted && !p.bonusAwarded) {
      p.bonusAwarded = true;
      if (typeof awardMoney === "function") awardMoney(150, `Mutation hospitalière adaptée (${prevSvc} ➔ ${key})`);
      if (typeof G !== "undefined" && G) G.score = (G.score || 0) + 10;
    }
    const lbl = (RMED_SERVICE_LABELS[key] && RMED_SERVICE_LABELS[key].short) || key;
    if (typeof logEv === "function") {
      logEv(
        adapted
          ? `🏥 Mutation : ${p.name} (${prevSvc} ➔ ${key} · ${lbl}) à ${h.n} — soins spécialisés en cours${p.bonusAwarded ? " (+150 €)" : ""}`
          : `⚠️ ${p.name} muté en ${key} à ${h.n} (service recommandé : ${p.recommendedService}) — prise en charge ralentie`,
        adapted ? "ok" : "warn",
        adapted ? "p2" : undefined
      );
    }
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, patient: p, adapted, service: key };
  }

  function transferHospitalPatientInterHosp(patientId, targetHospId, opts) {
    opts = opts || {};
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(patientId) && x.status !== "discharged");
    if (!p) return { ok: false, error: "Patient introuvable." };
    if (p.bedFreed || p.status === "exam_su" || p.status === "discharge_transport") {
      return { ok: false, error: "Transfert impossible dans l'état actuel du patient." };
    }
    if (p.status === "awaiting_transfer" && p.transferSecId && Array.isArray(G.secondary)) {
      const existingSec = G.secondary.find(s => s && s.id === p.transferSecId && s.status !== "done" && s.status !== "canceled");
      if (existingSec) return { ok: false, alreadyPending: true, error: "Demande de transfert déjà en cours." };
    }
    const fromH = _resolveLiveHosp(p.hospId);
    if (!fromH || typeof G === "undefined" || !Array.isArray(G.hosp)) return { ok: false, error: "Hôpital introuvable." };
    const reqSvc = p.recommendedService || "REA";
    let targetH = null;
    if (targetHospId) {
      const cand = _resolveLiveHosp(targetHospId);
      if (!cand) return { ok: false, error: "Établissement cible introuvable." };
      const cSv = ensureHospitalRmedServices(cand)[reqSvc];
      if (!cSv || cSv.cap <= 0) {
        return { ok: false, noService: true, error: `${cand.n} ne dispose pas du service ${reqSvc}.` };
      }
      if (!isHospitalServiceOpen(cand, reqSvc, opts.refDate).open) {
        return { ok: false, serviceClosed: true, error: `Le service ${reqSvc} de ${cand.n} est actuellement fermé.` };
      }
      if ((cSv.load || 0) >= cSv.cap) {
        if (typeof logEv === "function") logEv(`🔴 Transfert impossible vers ${cand.n} : ${reqSvc} complet (${cSv.load}/${cSv.cap}).`, "warn");
        return { ok: false, targetFull: true, error: `Service ${reqSvc} complet à ${cand.n} (${cSv.load}/${cSv.cap}).` };
      }
      targetH = cand;
    } else {
      const avail = findAvailableHospitalsForService(reqSvc, {
        excludeHospId: fromH.id,
        fromPos: fromH.pos,
        refDate: opts.refDate
      });
      targetH = avail.length ? avail[0].hosp : null;
    }
    if (!targetH) {
      const anyEquipped = G.hosp.some(o => o && o.id !== fromH.id && (ensureHospitalRmedServices(o)[reqSvc]?.cap || 0) > 0 && isHospitalServiceOpen(o, reqSvc, opts.refDate).open);
      const errMsg = anyEquipped
        ? `Tous les services ${reqSvc} ouverts sont complets — déclenchez le Plan Blanc ou ouvrez +1 lit.`
        : `Aucun autre établissement ouvert ne dispose du service ${reqSvc}.`;
      if (typeof logEv === "function") logEv(`⚠️ ${errMsg}`, "warn");
      return { ok: false, allFull: anyEquipped, error: errMsg };
    }

    if (!Array.isArray(G.secondary)) G.secondary = [];
    const secId = "SEC-" + (G.nextSecId ? G.nextSecId++ : Math.floor(Date.now() % 100000));
    const reqObj = {
      id: secId,
      type: "transfert_rea",
      unitReq: "UMH_OR_AMB_SMUR",
      requiresMedical: true,
      requiresTransport: true,
      isRmedTransfer: true,
      hospPatientId: p.id,
      badge: `🏥 MUTATION ${reqSvc}`,
      title: `Transfert inter-hospitalier (${reqSvc}) · ${fromH.n} ➔ ${targetH.n}`,
      patient: `${p.name}${p.age ? " (" + p.age + " ans)" : ""} (${p.pathology} ➔ ${reqSvc})`,
      condition: `${p.pathology}${p.recommendedReason ? " — " + p.recommendedReason : ""} · UMH/AR autonome ou AMB/VSAV + SMUR`,
      orig: fromH.n,
      origPos: (fromH.pos || [49.1829, -0.3707]).slice(),
      dest: targetH.n,
      destHospId: targetH.id,
      destPos: (targetH.pos || [49.1829, -0.3707]).slice(),
      status: "pending",
      assignedUnit: null,
      assignedUnitIds: [],
      born: Date.now(),
      createdAt: Date.now()
    };
    G.secondary.unshift(reqObj);
    p.status = "awaiting_transfer";
    p.transferDestName = targetH.n;
    p.transferSecId = secId;
    if (typeof logEv === "function") logEv(`🚑 Mutation inter-hôpitaux préparée pour ${p.name} (${fromH.n} ➔ ${targetH.n} · ${reqSvc}) — engagez UMH/AR ou AMB/VSAV + SMUR.`, "warn", "p2");
    if (typeof notifySecondaryRequestAlert === "function") notifySecondaryRequestAlert(reqObj);
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, req: reqObj, targetH };
  }

  function onRmedSecondaryTransferDone(sec) {
    if (!sec || !sec.hospPatientId) return false;
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(sec.hospPatientId) && x.status === "awaiting_transfer");
    if (!p) return false;
    const oldH = _resolveLiveHosp(p.hospId);
    if (oldH) {
      ensureHospitalRmedServices(oldH);
      if (p.service && oldH.services[p.service] && oldH.services[p.service].load > 0) oldH.services[p.service].load--;
      if ((oldH.load || 0) > 0) oldH.load--;
    }
    const newH = (sec.destHospId ? _resolveLiveHosp(sec.destHospId) : null) || ((typeof G !== "undefined" && Array.isArray(G.hosp)) ? G.hosp.find(x => x && x.n === sec.dest) : null);
    if (newH) {
      ensureHospitalRmedServices(newH);
      const recSvc = p.recommendedService;
      const recOpen = !!(recSvc && newH.services[recSvc] && newH.services[recSvc].cap > 0 && isHospitalServiceOpen(newH, recSvc).open);
      const targetSvc = recOpen ? recSvc : ((newH.services.MED && newH.services.MED.cap > 0 && isHospitalServiceOpen(newH, "MED").open) ? "MED" : "SU");
      p.hospId = newH.id;
      p.hospName = newH.n;
      p.service = targetSvc;
      p.adapted = (targetSvc === p.recommendedService);
      p.status = targetSvc === p.recommendedService ? "in_service" : "triage_su";
      p.serviceStartHp = Math.max(10, Math.min(98, Number(p.hp) || p.admitHp || 45));
      p.careProgress = Math.max(p.careProgress || 0, 8);
      if (newH.services[targetSvc]) newH.services[targetSvc].load = (newH.services[targetSvc].load || 0) + 1;
      newH.load = (newH.load || 0) + 1;
      if (typeof logEv === "function") {
        logEv(`🏥 ${p.name} transféré à ${newH.n} (${targetSvc}) — prise en charge démarrée.`, "ok", "p2");
      }
    } else {
      p.status = "ready_discharge";
      evaluatePatientDischargeAutonomy(p);
    }
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return true;
  }

  function preparePatientDischarge(patientId) {
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(patientId) && x.status !== "discharged");
    if (!p) return { ok: false, error: "Patient introuvable." };
    if (["exam_su", "awaiting_transfer", "discharge_transport"].includes(p.status)) {
      return { ok: false, error: "Action impossible pendant un examen aux urgences ou un transport déjà programmé." };
    }
    if (p.service === "BLOC" || p.status === "postop_wait") {
      const msg = "Sortie directe impossible depuis le Bloc Opératoire : le patient doit d'abord passer en service de Chirurgie (CHIR) en post-opératoire.";
      if (typeof logEv === "function") logEv(`⚠️ ${p.name} : ${msg}`, "warn");
      return { ok: false, postOpRequired: true, error: msg };
    }
    p.status = "ready_discharge";
    if (!p.readyDischargeAt) p.readyDischargeAt = Date.now();
    evaluatePatientDischargeAutonomy(p);
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, patient: p };
  }

  function askPatientFamilyPickup(patientId, opts) {
    opts = opts || {};
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(patientId) && x.status !== "discharged");
    if (!p) return { ok: false, error: "Patient introuvable." };
    evaluatePatientDischargeAutonomy(p);
    if (typeof opts.forceAvailable !== "boolean" && (p.familyCheckStatus === "available" || p.familyCheckStatus === "unavailable")) {
      return { ok: true, available: p.familyCheckStatus === "available", patient: p, cached: true };
    }
    const ageNum = parseInt(p.age, 10);
    const svc = String(p.service || "SU").toUpperCase();
    const patho = String(p.pathology || "");
    const heavyStay = ["REA", "USIC", "BRULES", "CSG", "SMR", "USP"].includes(svc)
      || /bassin|f[ée]mur|rachis|colonne|polytraum|avc|br[ûu]l|post.?acr|coma/i.test(patho);
    const isElderly = !isNaN(ageNum) && ageNum >= 75;

    let available;
    if (typeof opts.forceAvailable === "boolean") {
      available = opts.forceAvailable;
    } else {
      const hour = (opts.refDate instanceof Date ? opts.refDate : new Date()).getHours();
      const isNight = hour >= 21 || hour < 7;
      const prob = heavyStay ? 0.15 : ((isElderly || isNight) ? 0.25 : 0.38);
      const consec = (typeof G !== "undefined" && G && typeof G._consecFamilyAvail === "number") ? G._consecFamilyAvail : 0;
      available = consec >= 2 ? false : (Math.random() < prob);
      if (typeof G !== "undefined" && G) {
        G._consecFamilyAvail = available ? (consec + 1) : 0;
      }
    }
    p.familyCheckStatus = available ? "available" : "unavailable";
    if (available) {
      p.familyContactText = "Un proche (famille / aidant) est joignable et se présente à l'accueil pour raccompagner le patient.";
    } else if (heavyStay) {
      p.familyContactText = `Transport allongé / assisté nécessaire (${svc}) — un véhicule personnel ne convient pas, demandez un transport sanitaire (Ambulance / VSL).`;
    } else if (isElderly) {
      p.familyContactText = "Personne âgée isolée ou proche injoignable — un transport sanitaire retour à domicile (VSL / Ambulance) est requis.";
    } else {
      p.familyContactText = "Aucun proche disponible actuellement (famille empêchée / hors horaires) — demandez un transport retour à domicile (VSL / Ambulance).";
    }
    if (typeof logEv === "function") {
      logEv(
        available
          ? `👨‍👩‍👧 ${p.name} : un proche est disponible pour venir chercher le patient (${p.hospName}).`
          : `📞 ${p.name} : transport retour à domicile requis (${heavyStay ? "médicalisé/allongé" : (isElderly ? "patient âgé" : "aucun proche disponible")}) — engagez VSL / AMB.`,
        available ? "ok" : "warn"
      );
    }
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, available, patient: p };
  }

  function requestPatientHomeReturnTransport(patientId, opts) {
    opts = opts || {};
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(patientId) && x.status !== "discharged");
    if (!p) return { ok: false, error: "Patient introuvable." };
    if (p.status === "discharge_transport" && p.dischargeSecId && typeof G !== "undefined" && Array.isArray(G.secondary)) {
      const curSec = G.secondary.find(s => s && s.id === p.dischargeSecId && s.status !== "done" && s.status !== "canceled");
      if (curSec) return { ok: true, req: curSec, patient: p, existing: true };
    }
    const fromH = _resolveLiveHosp(p.hospId);
    const homeDest = _resolveHomeReturnDestination(p, fromH);
    if (!Array.isArray(G.secondary)) G.secondary = [];
    const secId = "SEC-" + (G.nextSecId ? G.nextSecId++ : Math.floor(Date.now() % 100000));
    const reqObj = {
      id: secId,
      type: "retour_domicile",
      unitReq: "VSL_OR_AMB",
      requiresMedical: false,
      requiresTransport: true,
      isHospDischargeReturn: true,
      hospPatientId: p.id,
      badge: "🏠 RETOUR DOMICILE",
      title: `Retour à domicile (Sortie) · ${fromH ? fromH.n : p.hospName} ➔ ${homeDest.label}`,
      patient: `${p.name}${p.age ? " (" + p.age + " ans)" : ""} — Sortie ${p.service || "SU"}`,
      condition: `Sortie d'hospitalisation · Transport retour à domicile (VSL ou Ambulance/VSAV)`,
      orig: fromH ? fromH.n : p.hospName,
      origPos: (fromH && Array.isArray(fromH.pos) ? fromH.pos : [49.1829, -0.3707]).slice(),
      dest: homeDest.label,
      destPos: homeDest.pos.slice(),
      status: "pending",
      assignedUnit: null,
      assignedUnitIds: [],
      born: Date.now(),
      createdAt: Date.now()
    };
    G.secondary.unshift(reqObj);
    p.status = "discharge_transport";
    p.dischargeMethod = "transport_home";
    p.dischargeSecId = secId;
    p.dischargeDestName = homeDest.label;
    if (opts.autoDispatch && typeof dispatchSecondaryAuto === "function") {
      dispatchSecondaryAuto(secId);
    }
    if (typeof logEv === "function") {
      logEv(`🚐 Demande de transport retour à domicile créée pour ${p.name} (${fromH ? fromH.n : p.hospName} ➔ ${homeDest.label})`, "p2");
    }
    if (!opts.autoDispatch && typeof notifySecondaryRequestAlert === "function") notifySecondaryRequestAlert(reqObj);
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, req: reqObj, patient: p };
  }

  function onHospReturnHomeDeparted(sec) {
    if (!sec || !sec.hospPatientId) return false;
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(sec.hospPatientId) && x.status !== "discharged");
    if (!p || p.bedFreed) return false;
    const h = _resolveLiveHosp(p.hospId);
    if (h) {
      ensureHospitalRmedServices(h);
      if (p.service && h.services[p.service] && h.services[p.service].load > 0) {
        h.services[p.service].load = Math.max(0, h.services[p.service].load - 1);
      }
      if ((h.load || 0) > 0) h.load = Math.max(0, h.load - 1);
    }
    p.bedFreed = true;
    if (typeof logEv === "function") {
      logEv(`🛏️ ${p.name} quitte ${h ? h.n : p.hospName} en transport retour domicile — lit libéré.`, "ok");
    }
    return true;
  }

  function onHospReturnHomeDone(sec) {
    if (!sec || !sec.hospPatientId) return false;
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(sec.hospPatientId) && x.status !== "discharged");
    if (!p) return false;
    return dischargeHospitalPatient(p.id, {
      cured: p.hp >= 100 || p.careProgress >= 100,
      method: "transport_home",
      skipBedRelease: !!p.bedFreed
    });
  }

  function choosePatientDischargeMethod(patientId, method, opts) {
    opts = opts || {};
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(patientId) && x.status !== "discharged");
    if (!p) return { ok: false, error: "Patient introuvable ou déjà sorti." };
    if (p.service === "BLOC" || p.status === "postop_wait") {
      const msg = "Sortie directe impossible depuis le Bloc Opératoire : le patient doit d'abord passer en service de Chirurgie (CHIR) en post-opératoire.";
      if (typeof logEv === "function") logEv(`⚠️ ${p.name} : ${msg}`, "warn");
      return { ok: false, postOpRequired: true, error: msg };
    }
    evaluatePatientDischargeAutonomy(p);
    const isCured = p.hp >= 100 || p.careProgress >= 100 || p.status === "ready_discharge";
    if (method === "autonomous") {
      if (!p.canLeaveAlone) {
        const msg = `${p.name} ne peut pas rentrer seul(e) (${p.cannotLeaveAloneReason || "sortie assistée requise"}) — vérifiez un proche ou demandez un transport retour domicile.`;
        if (typeof logEv === "function") logEv(`⚠️ Sortie autonome refusée : ${msg}`, "warn");
        return { ok: false, cannotLeaveAlone: true, error: msg };
      }
      return dischargeHospitalPatient(p.id, { cured: isCured, method: "autonomous" });
    }
    if (method === "family") {
      if (p.familyCheckStatus !== "available") {
        const msg = "Demandez d'abord si un proche est disponible pour venir chercher le patient.";
        if (typeof logEv === "function") logEv(`⚠️ ${p.name} : ${msg}`, "warn");
        return { ok: false, needFamilyCheck: true, error: msg };
      }
      return dischargeHospitalPatient(p.id, { cured: isCured, method: "family" });
    }
    if (method === "transport_home") {
      return requestPatientHomeReturnTransport(p.id, opts);
    }
    return { ok: false, error: "Méthode de sortie inconnue." };
  }

  function dischargeHospitalPatient(patientId, opts) {
    opts = opts || {};
    const list = ensureHospPatientsStore();
    const p = list.find(x => x && String(x.id) === String(patientId) && x.status !== "discharged");
    if (!p) return { ok: false };
    const h = _resolveLiveHosp(p.hospId);
    if (h && !opts.skipBedRelease && !p.bedFreed) {
      ensureHospitalRmedServices(h);
      if (p.service && h.services[p.service] && h.services[p.service].load > 0) {
        h.services[p.service].load = Math.max(0, h.services[p.service].load - 1);
      }
      if ((h.load || 0) > 0) h.load = Math.max(0, h.load - 1);
    }
    p.bedFreed = true;
    p.status = "discharged";
    p.hp = 100;
    p.careProgress = 100;
    p.dischargedAt = Date.now();
    p.dischargeMethod = opts.method || p.dischargeMethod || "manual";
    if (opts.cured && !p.dischargeBonusAwarded && typeof awardMoney === "function") {
      p.dischargeBonusAwarded = true;
      awardMoney(100, `Patient guéri & sorti (${p.service} · ${h ? h.n : p.hospName})`);
    }
    const methodLabel = p.dischargeMethod === "family"
      ? "avec un proche"
      : (p.dischargeMethod === "transport_home"
        ? "par transport retour à domicile"
        : (p.dischargeMethod === "autonomous" ? "en sortie autonome" : ""));
    if (typeof logEv === "function") {
      logEv(`🏠 ${p.name} ${opts.cured ? "guéri (100 %) et sorti" : "sorti"}${methodLabel ? " " + methodLabel : ""} de ${p.service} (${h ? h.n : p.hospName})`, "ok");
    }
    if (typeof checkHospitalDischargeFullAlerts === "function") checkHospitalDischargeFullAlerts();
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, patient: p };
  }

  function getHospitalDischargeAlerts() {
    const empty = { fullAlerts: [], totalReadyDischarge: 0, totalWaitingMut: 0, totalPostOpWait: 0, hasCriticalFull: false };
    if (typeof G === "undefined" || !Array.isArray(G.hosp)) return empty;
    const allPats = ensureHospPatientsStore().filter(p => p && p.status !== "discharged");
    const totalReadyDischarge = allPats.filter(p => p.status === "ready_discharge").length;
    const totalPostOpWait = allPats.filter(p => p.status === "postop_wait").length;
    const totalWaitingMut = allPats.filter(p => p.status === "triage_su" || p.status === "postop_wait").length;
    const fullAlerts = [];

    G.hosp.forEach(h => {
      if (!h) return;
      const svcs = ensureHospitalRmedServices(h);
      const hospPats = allPats.filter(p => String(p.hospId) === String(h.id));
      const readyPats = hospPats.filter(p => p.status === "ready_discharge");
      if (!readyPats.length) return;
      const readySvcSet = new Set(readyPats.map(p => String(p.service || "SU")));
      const fullSvcs = [];
      RMED_SERVICES.forEach(k => {
        const d = svcs[k];
        if (d && d.cap > 0 && (d.load || 0) >= d.cap && readySvcSet.has(k)) {
          fullSvcs.push(k);
        }
      });
      const globalFull = (h.load || 0) >= (h.cap || 12);
      if (globalFull || fullSvcs.length > 0) {
        fullAlerts.push({
          hospId: h.id,
          hospName: h.n,
          load: h.load || 0,
          cap: h.cap || 12,
          globalFull,
          fullSvcs,
          readyCount: readyPats.length,
          readyNames: readyPats.slice(0, 3).map(p => p.name)
        });
      }
    });

    return {
      fullAlerts,
      totalReadyDischarge,
      totalWaitingMut,
      totalPostOpWait,
      hasCriticalFull: fullAlerts.length > 0
    };
  }

  function checkHospitalDischargeFullAlerts() {
    const alerts = getHospitalDischargeAlerts();
    if (typeof window === "undefined") return alerts;
    if (!window._hospFullNotified || typeof window._hospFullNotified !== "object") {
      window._hospFullNotified = {};
    }
    const now = Date.now();
    const activeIds = new Set(alerts.fullAlerts.map(a => String(a.hospId)));
    Object.keys(window._hospFullNotified).forEach(k => {
      if (!activeIds.has(k)) delete window._hospFullNotified[k];
    });
    alerts.fullAlerts.forEach(a => {
      const k = String(a.hospId);
      const lastAt = window._hospFullNotified[k] || 0;
      if (now - lastAt < 90000) return;
      window._hospFullNotified[k] = now;
      const svcInfo = a.fullSvcs.length ? ` (service(s) ${a.fullSvcs.join(", ")} complet(s))` : ` (${a.load}/${a.cap} lits)`;
      if (typeof playOpAlertBeep === "function") playOpAlertBeep("hosp_full");
      if (window.R14Rewards && typeof window.R14Rewards.showRewardToast === "function") {
        window.R14Rewards.showRewardToast(
          `🚨 Hôpital plein : ${a.hospName}`,
          `${a.readyCount} sortie(s) patient à valider${svcInfo} pour libérer les lits !`,
          "🏥"
        );
      }
      if (typeof logEv === "function") {
        logEv(`🚨 HÔPITAL PLEIN · ${a.hospName}${svcInfo} : ${a.readyCount} patient(s) prêt(s) bloquent des lits — validez les sorties !`, "bad", "p1");
      }
    });
    return alerts;
  }

  function renderHospFullBannerHtml() {
    const alerts = getHospitalDischargeAlerts();
    if (alerts.hasCriticalFull) {
      const first = alerts.fullAlerts[0];
      const svcTxt = first.fullSvcs.length ? ` · Services saturés : ${first.fullSvcs.join(", ")}` : ` · ${first.load}/${first.cap} lits`;
      return `
        <div class="hosp-full-top-alert" data-open-hosp-alerts="${_esc(first.hospId)}" title="Un hôpital est saturé car des sorties n'ont pas été effectuées — cliquer pour gérer les sorties">
          <div class="hfta-left">
            <span class="hfta-badge">🚨 HÔPITAL PLEIN · SORTIES REQUISES</span>
            <b>🏥 ${_esc(first.hospName)}</b>
            <span class="hfta-meta">${first.readyCount} sortie(s) en attente${_esc(svcTxt)}${alerts.fullAlerts.length > 1 ? ` · +${alerts.fullAlerts.length - 1} autre(s) hôpital(aux)` : ""}</span>
          </div>
          <div class="hfta-actions">
            <button type="button" class="btn btn-sm acc" data-open-hosp-alerts="${_esc(first.hospId)}">🏥 Gérer les sorties</button>
          </div>
        </div>
      `;
    }
    if (alerts.totalReadyDischarge > 0) {
      return `<button type="button" class="hosp-ready-top-pill" data-open-hosp-alerts="" title="Des patients ont fini leurs soins (100 %) et attendent votre décision de sortie">✅ ${alerts.totalReadyDischarge} sortie(s) patient à valider (Hôpitaux)</button>`;
    }
    return "";
  }

  function applyHospitalServiceClosures(refDate) {
    if (typeof G === "undefined" || !Array.isArray(G.hospPatients)) return 0;
    let moved = 0;
    G.hospPatients.forEach(p => {
      if (!p || p.status !== "in_service" || !p.service) return;
      const h = _resolveLiveHosp(p.hospId);
      if (!h) return;
      ensureHospitalRmedServices(h);
      const st = isHospitalServiceOpen(h, p.service, refDate);
      if (st.open) return;
      const prevSvc = p.service;
      const fb = st.fallbackService || "MED";
      const fbBox = h.services[fb];
      if (fbBox && fbBox.cap > 0 && (fbBox.load || 0) < fbBox.cap) {
        if (h.services[prevSvc] && h.services[prevSvc].load > 0) h.services[prevSvc].load--;
        fbBox.load = (fbBox.load || 0) + 1;
        p.service = fb;
        p.adapted = true;
        p.movedFromClosedService = prevSvc;
        p.closedTransferNote = `Transféré(e) en ${fb} (fermeture ${prevSvc} ven. 18h / week-end)`;
        if (typeof logEv === "function") {
          logEv(`🏥 Fermeture ${prevSvc} de semaine (${h.n} · ven. 18h / week-end) : ${p.name} transféré(e) en ${fb}.`, "warn", "p2");
        }
        moved++;
      } else {
        const suBox = h.services.SU;
        if (suBox) {
          if (h.services[prevSvc] && h.services[prevSvc].load > 0) h.services[prevSvc].load--;
          suBox.load = (suBox.load || 0) + 1;
          p.service = "SU";
        }
        p.status = "triage_su";
        p.recommendedService = prevSvc;
        p.recommendedReason = `${prevSvc} fermé le week-end et ${fb} complet — transfert au CHU requis`;
        if (typeof logEv === "function") {
          logEv(`🚑 ${h.n} : ${prevSvc} fermé le week-end et ${fb} complet — transférez ${p.name} au CHU.`, "warn", "p2");
        }
        moved++;
      }
    });
    if (moved > 0 && typeof emit === "function") emit();
    return moved;
  }

  function tickHospitalPatients(dtSec) {
    if (!dtSec || dtSec <= 0 || typeof G === "undefined" || !Array.isArray(G.hospPatients)) return;
    applyHospitalServiceClosures();
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? Math.min(10, SPEED) : 5;
    const spdScale = Math.max(0.5, Math.min(1.5, 0.5 + 0.5 * (spd / 5)));
    const now = Date.now();
    G.hospPatients.forEach(p => {
      if (!p || p.status === "discharged") return;
      if (p.status === "exam_su") {
        const dur = Math.max(12, Number(p.suExamDurationSec) || 75);
        p.suExamElapsedSec = Math.min(dur, +((Number(p.suExamElapsedSec) || 0) + dtSec * spdScale).toFixed(2));
        const pct = Math.min(100, Math.round((p.suExamElapsedSec / dur) * 100));
        p.suExamProgress = pct;
        if (pct < 45) {
          p.suExamStageLabel = p.bilanLabel || "Bilan clinique & biologie aux Urgences (SU)";
        } else if (pct < 90 && p.needsImaging && p.imagingLabel) {
          p.suExamStageLabel = "Imagerie médicale en cours : " + p.imagingLabel;
        } else {
          p.suExamStageLabel = "Synthèse médecin urgentiste & préparation des résultats…";
        }
        if ((p.hp || 0) < 38) {
          p.hp = Math.min(38, +((p.hp || 30) + 0.12 * dtSec * spdScale).toFixed(1));
        }
        if (p.suExamElapsedSec >= dur) {
          p.suExamDone = true;
          p.suExamProgress = 100;
          p.suExamStageLabel = "Bilan & résultats terminés";
          if (!p.recommendedService || p.recommendedService === "SU") {
            p.status = "in_service";
            p.adapted = true;
            p.bonusAwarded = true;
            p.serviceStartHp = Math.max(10, Math.min(98, Number(p.hp) || p.admitHp || 68));
            p.careProgress = Math.max(p.careProgress || 0, 10);
            if (typeof logEv === "function") {
              logEv(`📋 Résultats SU (${p.name} · ${p.hospName}) : bilan rassurant — poursuite des soins aux Urgences (SU) jusqu'à décision de sortie.`, "ok");
            }
          } else {
            p.status = "triage_su";
            if (typeof logEv === "function") {
              logEv(`📋 Résultats SU (${p.name} · ${p.hospName}) : ${p.examSummary || p.pathology} ➔ Service proposé : ${p.recommendedService}`, "p2");
            }
          }
          if (typeof emit === "function") emit();
        }
        return;
      }
      if (p.status === "awaiting_transfer" && p.transferSecId && Array.isArray(G.secondary)) {
        const sec = G.secondary.find(s => s && s.id === p.transferSecId);
        if (sec && sec.status === "done") {
          onRmedSecondaryTransferDone(sec);
          return;
        }
      }
      if (p.status === "discharge_transport") {
        const secRet = (p.dischargeSecId && Array.isArray(G.secondary)) ? G.secondary.find(s => s && s.id === p.dischargeSecId) : null;
        if (secRet && secRet.status === "done") {
          onHospReturnHomeDone(secRet);
          return;
        }
        if (!secRet || (secRet.status === "canceled" && !secRet.assignedUnit)) {
          p.status = "ready_discharge";
          p.dischargeSecId = null;
          if (typeof emit === "function") emit();
        }
      }
      if (p.status !== "in_service") return;
      // Progression réaliste des soins hospitaliers jusqu'à guérison complète (100 %) -> décision manuelle de sortie
      const baseSec = RMED_RECOVERY_SEC[p.service] || 210;
      const effSec = p.adapted ? baseSec : baseSec * 3.0;
      const progStep = (100 / effSec) * dtSec * spdScale;
      p.careProgress = Math.min(100, +((Number(p.careProgress) || 0) + progStep).toFixed(3));
      const startHp = (typeof p.serviceStartHp === "number" && Number.isFinite(p.serviceStartHp))
        ? p.serviceStartHp
        : (typeof p.admitHp === "number" ? p.admitHp : 45);
      const targetHp = startHp + (100 - startHp) * (p.careProgress / 100);
      p.hp = Math.min(100, Math.max(Number(p.hp) || 10, +targetHp.toFixed(1)));
      if (p.careProgress >= 100) {
        if (p.service === "BLOC") {
          p.surgeryDone = true;
          p.status = "postop_wait";
          p.hp = Math.min(82, Math.max(Number(p.hp) || 68, 74));
          p.serviceStartHp = p.hp;
          p.careProgress = 0;
          p.recommendedService = "CHIR";
          p.recommendedReason = "Suivi post-opératoire obligatoire en Chirurgie (CHIR) après opération au Bloc";
          p.postOpReadyAt = now;
          if (typeof logEv === "function") {
            logEv(`🔪 Opération terminée au Bloc (${p.name} · ${p.hospName}) — mutation post-opératoire obligatoire vers Chirurgie (CHIR) avant toute sortie !`, "warn", "p2");
          }
          if (typeof emit === "function") emit();
          return;
        }
        p.hp = 100;
        p.careProgress = 100;
        p.status = "ready_discharge";
        p.readyDischargeAt = now;
        evaluatePatientDischargeAutonomy(p);
        if (typeof logEv === "function") {
          logEv(
            p.canLeaveAlone
              ? `✅ ${p.name} (${p.service} · ${p.hospName}) : soins terminés (100 %) — choisissez la méthode de sortie.`
              : `⚠️ ${p.name} (${p.service} · ${p.hospName}) : soins terminés (100 %) mais ne peut pas rentrer seul(e) (${p.cannotLeaveAloneReason}) — vérifiez un proche ou demandez un transport.`,
            "warn", "p2"
          );
        }
        if (typeof emit === "function") emit();
      }
    });
    checkHospitalDischargeFullAlerts();
    // Nettoyer les patients sortis anciens (> 4 min)
    if (G.hospPatients.some(p => p && p.status === "discharged" && p.dischargedAt && (now - p.dischargedAt > 240000))) {
      G.hospPatients = G.hospPatients.filter(p => p && (p.status !== "discharged" || !p.dischargedAt || (now - p.dischargedAt <= 240000)));
    }
  }

  // Poursuite déterministe du cycle d'hospitalisation pendant qu'une session est vide / en pause
  function advanceHospitalPatientsOffline(elapsedSec, opts) {
    const out = { progressed: 0, examsDone: 0, postOpReady: 0, readyDischarge: 0 };
    if (!elapsedSec || elapsedSec < 1 || typeof G === "undefined" || !Array.isArray(G.hospPatients) || !G.hospPatients.length) {
      return out;
    }
    opts = opts || {};
    applyHospitalServiceClosures(opts.refDate);
    const cappedSec = Math.min(86400 * 7, Math.max(0, Number(elapsedSec) || 0));
    const spdRaw = Number(opts.speed) || (typeof SPEED !== "undefined" ? Number(SPEED) : 5) || 5;
    const spd = Math.min(10, Math.max(1, spdRaw));
    const spdScale = Math.max(0.5, Math.min(1.5, 0.5 + 0.5 * (spd / 5)));
    const now = Date.now();

    G.hospPatients.forEach(p => {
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
          out.examsDone++;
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

      if (p.status === "in_service" && remSec > 0) {
        const baseSec = RMED_RECOVERY_SEC[p.service] || 210;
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
            out.postOpReady++;
          } else {
            p.hp = 100;
            p.careProgress = 100;
            p.status = "ready_discharge";
            p.readyDischargeAt = p.readyDischargeAt || now;
            evaluatePatientDischargeAutonomy(p);
            out.readyDischarge++;
          }
        }
      }
      if (touched) out.progressed++;
    });

    if (out.progressed > 0 || out.readyDischarge > 0 || out.postOpReady > 0) {
      checkHospitalDischargeFullAlerts();
      if (typeof emit === "function") emit();
    }
    return out;
  }

  function renderHospPatientsPanelHtml(filterHospId) {
    const all = ensureHospPatientsStore().filter(p => p && p.status !== "discharged");
    const examAll = all.filter(p => p.status === "exam_su").length;
    const waitingAll = all.filter(p => p.status === "triage_su").length;
    const postOpAll = all.filter(p => p.status === "postop_wait").length;
    const transferAll = all.filter(p => p.status === "awaiting_transfer").length;
    const readyAll = all.filter(p => p.status === "ready_discharge" || p.status === "discharge_transport").length;
    const filtered = filterHospId ? all.filter(p => String(p.hospId) === String(filterHospId)) : all;
    const hosps = (typeof G !== "undefined" && Array.isArray(G.hosp)) ? G.hosp : [];
    const secList = (typeof G !== "undefined" && Array.isArray(G.secondary)) ? G.secondary : [];

    const filterSelect = filterHospId && !window._hospPatShowFilter ? "" : `
      <select class="hosp-filter-select" data-hosp-patient-filter="1" title="Filtrer par hôpital">
        <option value="">Tous les hôpitaux (${all.length})</option>
        ${hosps.map(h => {
          const cnt = all.filter(p => String(p.hospId) === String(h.id)).length;
          if (!cnt && String(h.id) !== String(filterHospId || "")) return "";
          return `<option value="${_esc(h.id)}"${String(h.id) === String(filterHospId || "") ? " selected" : ""}>${_esc(h.n)} (${cnt})</option>`;
        }).join("")}
      </select>`;

    if (!filtered.length) {
      return `
        <div class="hosp-patients-panel">
          <div class="hosp-pat-head-bar">
            <h4>🛏️ Patients hospitalisés (Urgences SU &amp; Mutations par pathologie)</h4>
            ${filterSelect}
          </div>
          <div class="mut" style="font-size:12px">Aucun patient en cours de bilan ou d'hospitalisation${filterHospId ? " dans cet établissement" : ""}. Dès qu'un VSAV, une ambulance ou un SMUR dépose une victime aux Urgences (<code>SU</code>), elle passe un bilan complet (+ imagerie si nécessaire) avant proposition du service de mutation.</div>
        </div>`;
    }

    const cards = filtered.map(p => {
      const h = _resolveLiveHosp(p.hospId);
      const svcs = h ? ensureHospitalRmedServices(h) : {};
      const recMeta = RMED_SERVICE_LABELS[p.recommendedService] || RMED_SERVICE_LABELS.SU;
      const curMeta = RMED_SERVICE_LABELS[p.service] || RMED_SERVICE_LABELS.SU;
      const hp = Math.max(0, Math.min(100, Math.round(p.hp || 0)));
      const hpCol = hp >= 75 ? "#22c55e" : (hp >= 50 ? "#f59e0b" : "#ef4444");
      const prog = Math.max(0, Math.min(100, Math.round(p.careProgress || 0)));
      const isExam = p.status === "exam_su";
      const isWaiting = p.status === "triage_su";
      const isPostOp = p.status === "postop_wait";
      const isTransfer = p.status === "awaiting_transfer";
      const isReadyDisch = p.status === "ready_discharge";
      const isDischTrans = p.status === "discharge_transport";
      const dmsMeta = RMED_NATIONAL_DMS[p.service] || RMED_NATIONAL_DMS.SU;
      const examPct = Math.max(0, Math.min(100, Math.round(p.suExamProgress || 0)));
      const examDur = Math.max(12, Number(p.suExamDurationSec) || 75);
      const remSec = Math.max(1, Math.ceil(examDur - (Number(p.suExamElapsedSec) || 0)));
      const recCap = svcs[p.recommendedService] ? svcs[p.recommendedService].cap : 0;
      const baseCareSec = RMED_RECOVERY_SEC[p.service] || 210;
      const effCareSec = p.adapted ? baseCareSec : baseCareSec * 3.0;
      const remCareSec = Math.max(1, Math.ceil(effCareSec * (1 - (Number(p.careProgress) || 0) / 100)));

      if (isReadyDisch && p.canLeaveAlone === null) evaluatePatientDischargeAutonomy(p);

      const transferSec = isTransfer && p.transferSecId ? secList.find(s => s && String(s.id) === String(p.transferSecId)) : null;
      if (transferSec && transferSec.status === "canceled" && typeof getSecReadiness === "function" && getSecReadiness(transferSec).units.length === 0) {
        transferSec.status = "pending";
      }
      const dischSec = isDischTrans && p.dischargeSecId ? secList.find(s => s && String(s.id) === String(p.dischargeSecId)) : null;
      if (dischSec && dischSec.status === "canceled" && typeof getSecReadiness === "function" && getSecReadiness(dischSec).units.length === 0) {
        dischSec.status = "pending";
      }

      const orderedSvcs = RMED_SERVICES
        .filter(k => {
          if (p.service === k || p.recommendedService === k) return true;
          const d = svcs[k];
          return k !== "SU" && d && d.cap > 0;
        })
        .sort((a, b) => {
          const rank = k => (k === p.recommendedService ? 0 : (k === p.service ? 1 : 2));
          return rank(a) - rank(b);
        });

      const svcButtons = (isExam || isTransfer || isReadyDisch || isDischTrans)
        ? (isExam
          ? `<span class="badge acc-blue">🔬 Bilan &amp; imagerie en cours (${examPct} %) — proposition de mutation après résultats</span>`
          : "")
        : orderedSvcs.map(k => {
            const d = svcs[k] || { load: 0, cap: 0 };
            const m = RMED_SERVICE_LABELS[k];
            const isCur = p.service === k;
            const isRec = p.recommendedService === k;
            if (isCur) {
              return `<span class="btn-mutate-svc current">${m.icon} En ${k}</span>`;
            }
            if (d.cap <= 0) {
              if (!isRec) return "";
              return `<button type="button" class="btn-mutate-svc warn" data-buy-hosp-bed="${_esc(p.hospId)}:${k}" title="Ouvrir +1 lit ${k} (${_fmtEur(RMED_BED_COST)})">➕ Ouvrir ${k} (500 €)</button>`;
            }
            const svcOpenSt = h ? isHospitalServiceOpen(h, k) : { open: true };
            if (!svcOpenSt.open) {
              return `<span class="badge warn" title="${_esc(svcOpenSt.reason)}">🔒 ${k} fermé WE</span>`;
            }
            const full = (Number(d.load) || 0) >= (Number(d.cap) || 0);
            if (full) {
              return `<button type="button" class="btn-mutate-svc warn" data-buy-hosp-bed="${_esc(p.hospId)}:${_esc(k)}" title="${_esc(k)} complet (${Number(d.load)||0}/${Number(d.cap)||0}) — ouvrir +1 lit (500 €)">🛏️ ${_esc(k)} plein (+1 lit 500 €)</button>`;
            }
            return `<button type="button" class="btn-mutate-svc ${isRec ? "btn-mutate-rec" : ""}" data-mutate-hosp-patient="${_esc(p.id)}:${_esc(k)}" title="Muter vers ${_esc(m.short)} (${Number(d.load)||0}/${Number(d.cap)||0})">${isRec ? "⭐ Muter ➔ " : "➔ "}${m.icon} ${_esc(k)} (${Number(d.load)||0}/${Number(d.cap)||0})</button>`;
          }).join("");

      const recOpenSt = h && p.recommendedService ? isHospitalServiceOpen(h, p.recommendedService) : { open: true };
      const recObj = svcs[p.recommendedService] || { load: 0, cap: 0 };
      const recAbsent = recCap <= 0;
      const recClosed = !recAbsent && !recOpenSt.open;
      const recFull = !recAbsent && !recClosed && (recObj.load || 0) >= recObj.cap;
      const needExternalTransfer = !isExam && !isTransfer && !isReadyDisch && !isDischTrans && p.recommendedService !== "SU" && (recAbsent || recClosed || recFull);
      let transferBtn = "";
      if (needExternalTransfer) {
        const availTargets = findAvailableHospitalsForService(p.recommendedService, {
          excludeHospId: h ? h.id : null,
          fromPos: (h && h.pos) || [49.1829, -0.3707]
        });
        if (availTargets.length > 0) {
          transferBtn = availTargets.slice(0, 2).map(a =>
            `<button type="button" class="btn-mutate-svc warn" data-transfer-hosp-patient="${_esc(p.id)}" data-transfer-target="${_esc(a.hosp.id)}" title="Service ${_esc(p.recommendedService)} (${Number(a.load)||0}/${Number(a.cap)||0} · ${Number(a.free)||0} place(s) libre(s))">🚑 Transférer ➔ ${_esc(a.hosp.n)} (${Number(a.free)||0} libre${(Number(a.free)||0) > 1 ? "s" : ""} · ${Number(a.distKm)||0} km)</button>`
          ).join("");
        } else {
          transferBtn = `<span class="badge bad">🔴 Aucun lit ${_esc(p.recommendedService)} libre</span>` +
            (h ? `<button type="button" class="btn-mutate-svc warn" data-hosp-plan-blanc="${_esc(h.id)}">🚨 Plan Blanc (${_esc(h.n)})</button>` : "");
        }
      }

      const transferBoxHtml = isTransfer
        ? (transferSec && typeof renderSecTransferProgressHtml === "function"
          ? renderSecTransferProgressHtml(transferSec)
          : `<div class="hosp-pat-transfer-box"><div class="hosp-pat-veh-empty">🚑 Transfert vers ${_esc(p.transferDestName || "CHU")} · demande interrompue</div><div class="hosp-pat-actions" style="margin-top:4px"><button type="button" class="btn-mutate-svc btn-mutate-rec" data-transfer-hosp-patient="${_esc(p.id)}">🔄 Relancer la demande de transfert</button></div></div>`)
        : "";

      const dischTransportBoxHtml = isDischTrans
        ? (dischSec && typeof renderSecTransferProgressHtml === "function"
          ? renderSecTransferProgressHtml(dischSec)
          : `<div class="hosp-pat-transfer-box"><div class="hosp-pat-veh-empty">🚐 En attente de véhicule retour domicile (${_esc(p.dischargeDestName || "Domicile")})</div><div class="hosp-pat-actions" style="margin-top:4px"><button type="button" class="btn-mutate-svc btn-mutate-rec" data-hosp-discharge-method="${_esc(p.id)}:transport_home">🔄 Relancer la demande retour</button></div></div>`)
        : "";

      const dischargeDecisionHtml = isReadyDisch ? `
        <div class="hosp-pat-discharge-box">
          <div class="hosp-pat-autonomy ${p.canLeaveAlone ? "ok" : "warn"}">
            ${p.canLeaveAlone
              ? "✅ <b>Autonomie validée :</b> ce patient peut quitter l'établissement seul ou accompagné."
              : `⚠️ <b>Ne peut pas rentrer seul(e) :</b> ${_esc(p.cannotLeaveAloneReason || "sortie assistée obligatoire")}`}
          </div>
          ${p.familyCheckStatus === "available"
            ? `<div class="hosp-pat-family-res ok">👨‍👩‍👧 <b>Proche disponible :</b> ${_esc(p.familyContactText)}</div>`
            : (p.familyCheckStatus === "unavailable"
              ? `<div class="hosp-pat-family-res ko">❌ <b>Proche indisponible :</b> ${_esc(p.familyContactText)}</div>`
              : "")}
          <div class="hosp-pat-actions" style="margin-top:4px">
            ${p.familyCheckStatus === "none" ? `<button type="button" class="btn-mutate-svc btn-mutate-rec" data-hosp-ask-family="${_esc(p.id)}">📞 Demander si un proche peut venir</button>` : ""}
            ${p.familyCheckStatus === "available" ? `<button type="button" class="btn-mutate-svc btn-mutate-rec" data-hosp-discharge-method="${_esc(p.id)}:family">👨‍👩‍👧 Valider sortie avec proche</button>` : ""}
            <button type="button" class="btn-mutate-svc ${(!p.canLeaveAlone && p.familyCheckStatus === "unavailable") ? "btn-mutate-rec" : "warn"}" data-hosp-discharge-method="${_esc(p.id)}:transport_home">🚐 Demander transport retour domicile</button>
            ${p.canLeaveAlone
              ? `<button type="button" class="btn-mutate-svc" data-hosp-discharge-method="${_esc(p.id)}:autonomous">🚶 Sortie autonome (seul)</button>`
              : `<button type="button" class="btn-mutate-svc" disabled title="${_esc("Sortie seul impossible : " + (p.cannotLeaveAloneReason || "accompagnement requis"))}">🚫 Rentrer seul impossible</button>`}
          </div>
        </div>` : "";

      const metaLine = isExam
        ? `<span>🔬 <b>Bilan aux Urgences (SU) :</b> ${_esc(p.suExamStageLabel || p.bilanLabel || "Examen clinique en cours")}</span><span>${p.needsImaging && p.imagingLabel ? `🩻 <b>Imagerie prescrite :</b> ${_esc(p.imagingLabel)}` : "📋 <b>Examen :</b> bilan clinique &amp; biologie"} · ⏱️ Résultats dans ~${_fmtHospDur(remSec)}</span>`
        : (isWaiting
          ? `<div class="hosp-pat-results">📋 <b>Résultats SU${p.needsImaging && p.imagingLabel ? ` (${_esc(p.imagingLabel)} ✓)` : ""} :</b> ${_esc(p.examSummary || recMeta.short)}</div><span>⭐ <b>Proposition de mutation : ${recMeta.icon} ${_esc(p.recommendedService)}</b> (${_esc(recMeta.short)})</span>`
          : (isPostOp
            ? `<div class="hosp-pat-results">🔪 <b>Opération terminée au Bloc Opératoire :</b> sortie directe impossible — transfert post-opératoire obligatoire en <b>Chirurgie (CHIR)</b>.</div><span>⭐ <b>Service post-opératoire requis : 🦴 CHIR</b> (DMS nat. ${_esc(RMED_NATIONAL_DMS.CHIR.label)})</span>`
            : (isTransfer
              ? `<span>🚑 <b>Mutation inter-hôpital en attente</b> vers <b>${_esc(p.transferDestName || "CHU")}</b> (service ${_esc(p.recommendedService)})</span>`
              : (isReadyDisch
                ? `<span>✅ <b>Soins terminés à 100 % en ${_esc(p.service)}</b> — choisissez la méthode de sortie du patient.</span>`
                : (isDischTrans
                  ? `<span>🚐 <b>Retour à domicile programmé</b> vers <b>${_esc(p.dischargeDestName || "Domicile")}</b></span>`
                  : `<span>${p.adapted ? `✅ Soins hospitaliers en ${_esc(p.service)} en cours jusqu'à 100 %` : `⚠️ Hospitalisé en ${_esc(p.service)} (recommandé : ${_esc(p.recommendedService)})`} · 📅 DMS nat. <b>${_esc(dmsMeta.label)}</b> <small class="mut">(${_esc(dmsMeta.source)})</small></span>`)))));

      const cardCls = isExam ? "exam-su"
        : (isWaiting ? "waiting-su"
          : (isPostOp ? "postop-wait"
            : (isReadyDisch ? "ready-discharge"
              : (isDischTrans ? "discharge-transport"
                : (p.adapted ? "adapted" : "")))));
      const headBadge = isExam ? `🔬 Bilan SU (${examPct}%)`
        : (isPostOp ? "🔪 Post-op ➔ CHIR"
          : (isReadyDisch ? "✅ Prêt pour sortie"
            : (isDischTrans ? "🚐 Retour domicile"
              : (isTransfer ? "🚑 En transfert" : `${curMeta.icon} ${_esc(curMeta.short)}`))));
      const barNote = isExam ? "Examens SU"
        : (isPostOp ? "Opéré · Attend CHIR"
          : (isReadyDisch ? "Soins terminés (100 %)"
            : (isDischTrans ? "Transport domicile"
              : (isTransfer ? "Transfert inter-CH"
                : (p.status === "in_service" ? `Soins ${prog}% · ~${_fmtHospDur(remCareSec)}` : "Résultats prêts")))));

      return `
        <div class="hosp-pat-card ${cardCls}">
          <div class="hosp-pat-head">
            <div>
              <span class="hosp-pat-name">${_esc(p.name)}</span>
              ${p.age ? `<small class="mut">(${_esc(p.age)})</small>` : ""}
              <span class="hosp-pat-triage ${p.triage === "UA" ? "ua" : "ur"}">${_esc(p.triage)}</span>
            </div>
            <span class="badge ${isReadyDisch ? "acc-green" : (isWaiting || isTransfer ? "acc-amber" : "acc-blue")}">${headBadge}</span>
          </div>
          <div class="hosp-pat-meta">
            <span>🏥 <b>${_esc(h ? h.n : p.hospName)}</b>${p.intId ? ` · Inter #${_esc(p.intId)}` : ""}</span>
            <span class="hosp-pat-patho">🩺 ${_esc(p.pathology)}</span>
            ${metaLine}
          </div>
          <div class="hosp-pat-bars">
            <div class="hosp-pat-bar-row">
              <b>❤️ ${hp}%</b>
              <div class="hosp-pat-bar"><i style="width:${hp}%;background:${hpCol}"></i></div>
              <small class="mut">${barNote}</small>
            </div>
            ${isExam ? `
            <div class="hosp-pat-bar-row">
              <b>🔬 ${examPct}%</b>
              <div class="hosp-pat-bar"><i style="width:${examPct}%;background:#38bdf8"></i></div>
              <small class="mut">~${_fmtHospDur(remSec)}</small>
            </div>` : ""}
          </div>
          ${transferBoxHtml}
          ${dischTransportBoxHtml}
          ${dischargeDecisionHtml}
          ${(!isReadyDisch && !isDischTrans && !isTransfer) ? `
          <div class="hosp-pat-actions">
            ${svcButtons}
            ${transferBtn}
            ${(p.service === "BLOC" || isPostOp)
              ? `<span class="badge mut" title="Un patient opéré au Bloc Opératoire ne sort jamais directement : passez d'abord en service de Chirurgie (CHIR)">🔒 Sortie après passage en CHIR</span>`
              : `<button type="button" class="btn-mutate-svc" data-hosp-prepare-discharge="${_esc(p.id)}" title="Préparer la sortie et choisir la méthode">🚪 Organiser sortie</button>`}
          </div>` : ""}
        </div>`;
    }).join("");

    return `
      <div class="hosp-patients-panel">
        <div class="hosp-pat-head-bar">
          <h4>
            🛏️ Patients aux Urgences &amp; Services (${filtered.length})
            ${examAll > 0 ? `<span class="hosp-pat-exam-pill">🔬 ${examAll} en bilan SU</span>` : ""}
            ${waitingAll > 0 ? `<span class="hosp-pat-alert-pill">⏳ ${waitingAll} à muter depuis SU</span>` : ""}
            ${postOpAll > 0 ? `<span class="hosp-pat-alert-pill">🔪 ${postOpAll} post-op ➔ CHIR</span>` : ""}
            ${transferAll > 0 ? `<span class="hosp-pat-alert-pill">🚑 ${transferAll} en transfert</span>` : ""}
            ${readyAll > 0 ? `<span class="hosp-pat-ready-pill">✅ ${readyAll} prêt(s) pour sortie</span>` : ""}
          </h4>
          ${filterSelect}
        </div>
        <div class="hosp-pat-grid">${cards}</div>
      </div>`;
  }

  function _victimSeedOffset(v, it, mod) {
    const str = `${it && it.id ? it.id : "0"}|${v && v.id ? v.id : "1"}|${v && v.slot ? v.slot : "0"}|${v && v.name ? v.name : ""}|${v && v.age ? v.age : ""}`;
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const val = (h >>> 0) % (mod || 15);
    return val;
  }

  function isVictimCardiacArrest(v) {
    if (!v || typeof v !== "object") return false;
    if (v.status === "decede" || String(v.triage || "").toUpperCase() === "DCD") return false;
    const cs = String(v.conscious || "").toLowerCase();
    const br = String(v.breathing || "").toLowerCase();
    const hpNum = (typeof v.hp === "number" && Number.isFinite(v.hp)) ? v.hp : null;
    if (cs === "oui" && br === "oui" && !v.deterioratedToAcr && !(hpNum !== null && hpNum < 5)) return false;
    if (v.resuscitated && v.smurCared && hpNum !== null && hpNum >= 30 && !v.inCardiacArrest && br !== "non") return false;
    return !!(
      v.inCardiacArrest ||
      v.needsResuscitation ||
      (v.postAcr && (!v.smurCared || (hpNum !== null && hpNum < 30))) ||
      (v.deterioratedToAcr && (!v.resuscitated || !v.smurCared || (hpNum !== null && hpNum < 30))) ||
      v.clinicalTier === "ua_acr" ||
      br === "non" ||
      (hpNum !== null && hpNum < 5)
    );
  }

  function ensureVictimClinicalState(v, it) {
    if (!v || typeof v !== "object") return v;
    const kwId = (it && ((it.truth && it.truth.id) || (it.fiche && it.fiche.kw))) || "";
    const kwPr = (it && it.truth && Number(it.truth.pr)) || 0;
    const pzc = String(v.pzc || (it && it.fiche && it.fiche.pzc) || "").toUpperCase();
    const triage = String(v.triage || "").toUpperCase();
    const br = String(v.breathing || "").toLowerCase();
    const cs = String(v.conscious || "").toLowerCase();
    const compLow = String(v.complaint || "").toLowerCase();
    const vidNum = Number(v.id || 1);

    if (v.status === "decede" || triage === "DCD") {
      v.hp = 0;
      v.clinicalTier = "dcd";
      v._clinSig = "dcd";
      v.inCardiacArrest = false;
      v.needsResuscitation = false;
      v.criticalUnder20 = false;
      v.criticalUnder30 = false;
      if (!v.xabcde) v.xabcde = { X: "crit", A: "crit", B: "crit", C: "crit", D: "crit", E: "warn" };
      return v;
    }

    // Ne jamais recalculer / écraser la jauge ni X-A-B-C-D-E lors d'un appel d'affichage sans contexte intervention `it`
    if (!it && typeof v.hp === "number" && Number.isFinite(v.hp) && v._clinSig) {
      if (v.hp >= 30 && !isVictimCardiacArrest(v)) {
        v.criticalUnder20 = false;
        v.criticalUnder30 = false;
      }
      if (v.stabilized === undefined) v.stabilized = false;
      return v;
    }

    // Dossier patient source (per-victim individuality on multi-victim incidents!)
    let dossierPat = null;
    if (it && it.call && it.call.dossier && Array.isArray(it.call.dossier.patients)) {
      const idx = Math.max(0, (typeof v.slot === "number" ? v.slot : (vidNum - 1)));
      dossierPat = it.call.dossier.patients[idx] || null;
    }
    const effBr = br || (dossierPat && String(dossierPat.breathing || "").toLowerCase()) || "";
    const effCs = cs || (dossierPat && String(dossierPat.conscious || "").toLowerCase()) || "";
    const isConsciousBreathing = (effCs === "oui" && effBr === "oui");

    // Auto-réparation d'un dossier ou sauvegarde faussement classé ACR/RCP alors que le patient est conscient et respire
    const hadFalseAcr = isConsciousBreathing && !v.deterioratedToAcr && !v.resuscitated && (
      v.inCardiacArrest || v.needsResuscitation || v.cprActive || v.postAcr ||
      v.clinicalTier === "ua_acr" || v.stabilizedLevel === "rcp" ||
      (typeof v.hp === "number" && Number.isFinite(v.hp) && v.hp < 5)
    );
    if (hadFalseAcr) {
      v.inCardiacArrest = false;
      v.needsResuscitation = false;
      v.cprActive = false;
      v.postAcr = false;
      v.criticalUnder20 = false;
      v.criticalUnder30 = false;
      if (v.stabilizedLevel === "rcp") {
        v.stabilizedLevel = null;
        v.stabilized = false;
      }
    }

    const isPrimary = vidNum === 1 && (!it || !Array.isArray(it.victims) || it.victims.length <= 1);
    const hasExplicitNonAcr = effBr === "oui" || effBr === "difficile" || (pzc && !/^(C02|R01)/.test(pzc));
    const isUaAcr = !isConsciousBreathing && (
      effBr === "non" ||
      /^(C02|R01)/.test(pzc) ||
      !!v.deterioratedToAcr ||
      !!v.inCardiacArrest ||
      (!!v.postAcr && !v.resuscitated) ||
      (!hasExplicitNonAcr && (isPrimary || /acr|arrêt|pendaison|noyade/.test(compLow)) && /acr|pendaison/.test(kwId))
    );
    const isPrio3 = kwPr >= 3;
    const isPzcUaCond = /^(U01|U02|U03|T01|B01|P01)/.test(pzc) && (triage === "UA" || effCs === "non" || effBr === "difficile" || effBr === "non" || isPrio3);
    const isU04Ua = pzc === "U04" && (triage === "UA" || effCs === "non");
    const isUaExplicit = triage === "UA" || effCs === "non" || /^(C01|C03|N01)/.test(pzc) || isPzcUaCond || isU04Ua ||
      /hemorrag|infarctus|avc|detresse_vitale|polytraum|choc/.test(compLow) ||
      (isPrimary && /hemorragie|noyade|infarctus|avc/.test(kwId));
    // Sur multi-victimes sans données individuelles renseignées, répartir réalistement la sévérité par victime (UA / UR / impliqué) au lieu de cloner !
    const multiSlotSeed = (!isPrimary && !triage && !effBr && !effCs && !/^(U0|C0|T0)/.test(pzc))
      ? ((_victimSeedOffset(v, it, 10) + vidNum * 3) % 10)
      : -1;
    const isUr = !isUaAcr && !isUaExplicit && (
      triage === "UR" || effBr === "difficile" ||
      pzc === "G01" ||
      (pzc === "U01" && kwPr !== 1 && !/crise_angoisse|colique_renale/.test(kwId)) ||
      (/^(U02|U03|U05|U06|U07|U08|T01|T02|T03|P01|B01)/.test(pzc) && kwPr !== 1) ||
      /detresse|brulure|chute|avp|intoxication|fracture|plaie|traumatisme|convulsions|asthme|malaise|abdom|enceinte|accouch|hypoglyc|chaleur/.test(compLow) ||
      (multiSlotSeed >= 3) || (multiSlotSeed === -1 && /detresse|brulure|chute|avp|intoxication|blessure|rixe|accident|douleur_abdo|accouchement|hypoglycemie|coup_chaleur|fausse_route/.test(kwId))
    );
    const isMultiUa = multiSlotSeed >= 0 && multiSlotSeed <= 2 && /avp|effondrement|incendie|attentat|ferroviaire|rixe|noyade/.test(kwId);

    const nextTier = isUaAcr ? "ua_acr" : ((isUaExplicit || isMultiUa) ? "ua" : (isUr ? "ur" : "light"));
    const nextSig = [triage, effCs, effBr, pzc, nextTier].join("|");

    // Calculer ou recalibrer la jauge avant stabilisation si la signature clinique évolue (ex: révélation appelant "inconscient" / PZC UA)
    const sigChanged = !!(v._clinSig && v._clinSig !== nextSig && !v.stabilized);
    const needsInit = (typeof v.hp !== "number" || !Number.isFinite(v.hp));
    if (needsInit || sigChanged || hadFalseAcr) {
      let baseHp;
      if (nextTier === "ua_acr") {
        baseHp = 3 + (_victimSeedOffset(v, it, 6) % 2); // 3 % - 4 % (< 5 % -> ACR actif / réanimation requise d'emblée)
      } else if (nextTier === "ua") {
        baseHp = 24 + _victimSeedOffset(v, it, 22); // 24 % - 45 % (strictement < 50 %)
      } else if (nextTier === "ur") {
        baseHp = 52 + _victimSeedOffset(v, it, 23); // 52 % - 74 %
      } else {
        baseHp = 76 + _victimSeedOffset(v, it, 15); // 76 % - 90 %
      }
      // Éviter toute égalité stricte avec une autre victime déjà présente sur le même dossier
      if (it && Array.isArray(it.victims)) {
        const usedHps = new Set(it.victims.filter(o => o && o !== v && typeof o.hp === "number").map(o => Math.round(o.hp)));
        let tries = 0;
        const maxHi = nextTier === "ua_acr" ? 4.9 : (nextTier === "ua" ? 47 : (nextTier === "ur" ? 75 : 92));
        const minLo = nextTier === "ua_acr" ? 1 : (nextTier === "ua" ? 20 : (nextTier === "ur" ? 50 : 74));
        while (usedHps.has(Math.round(baseHp)) && tries < 12) {
          if (nextTier === "ua_acr") {
            baseHp = (baseHp <= 2) ? 4 : baseHp - 1;
          } else {
            baseHp = (baseHp + 3 <= maxHi) ? (baseHp + 3) : Math.max(minLo, baseHp - 2);
          }
          tries++;
        }
      }
      const preserveExistingUnder30 = sigChanged && !needsInit && !hadFalseAcr && (v.criticalUnder20 || v.criticalUnder30 || (typeof v.hp === "number" && v.hp < 30)) && baseHp >= 30;
      if (!preserveExistingUnder30) {
        v.hp = baseHp;
        v.initialHp = baseHp;
      }
    } else if (!v.stabilized && nextTier === "ua" && v.hp >= 50 && v._clinSig) {
      // Garde stricte : aucune détresse absolue non stabilisée ne doit rester >= 50 %
      v.hp = 24 + _victimSeedOffset(v, it, 22);
    }
    if (v.initialHp === undefined) v.initialHp = v.hp;
    v.clinicalTier = nextTier;
    v._clinSig = nextSig;

    if (typeof v.hp === "number" && Number.isFinite(v.hp) && v.hp >= 30 && !isVictimCardiacArrest(v)) {
      v.criticalUnder20 = false;
      v.criticalUnder30 = false;
    }

    if (!isUaAcr && !v.deterioratedToAcr && !v.resuscitated) {
      v.inCardiacArrest = false;
      v.needsResuscitation = false;
      v.cprActive = false;
      v.postAcr = false;
    }

    if ((nextTier === "ua_acr" || effBr === "non" || (typeof v.hp === "number" && v.hp < 5)) && (!isConsciousBreathing || v.deterioratedToAcr) && !v.smurCared && !v.resuscitated) {
      v.inCardiacArrest = true;
      v.needsResuscitation = true;
      v.postAcr = true;
    }

    if (!v.xabcde || typeof v.xabcde !== "object" || sigChanged || hadFalseAcr) {
      v.xabcde = {
        X: (/hemorrag|tentative_homicide|plaie_grave|avp_desincarceration/.test(compLow) || (nextTier === "ua" && /hemorragie/.test(kwId))) ? "crit" : "ok",
        A: (effCs === "non" || /fausse_route|pendaison/.test(compLow || kwId)) ? "warn" : "ok",
        B: effBr === "non" || v.inCardiacArrest ? "crit" : (effBr === "difficile" || /detresse|asthme|noyade|intoxication_co/.test(compLow || kwId) ? "warn" : "ok"),
        C: (nextTier === "ua_acr" || v.inCardiacArrest || /acr|infarctus|thorax/.test(compLow)) ? "crit" : (nextTier === "ua" ? "warn" : "ok"),
        D: (effCs === "non" || v.inCardiacArrest || /avc|convulsions|inconscient/.test(compLow)) ? "warn" : "ok",
        E: /(?:brulure|coup_chaleur|sauvetage[_ ]?(?:en[_ ]?)?mer|hypothermie|noyade)/i.test(compLow + " " + kwId) ? "warn" : "ok"
      };
    }
    if (v.stabilized === undefined) v.stabilized = false;
    return v;
  }

  function getPreHospitalHpCap(v, isMedical) {
    const tier = (v && v.clinicalTier) || "ur";
    const init = (v && typeof v.initialHp === "number") ? v.initialHp : (v && typeof v.hp === "number" ? v.hp : 65);
    if (tier === "dcd") return 0;
    if (isVictimCardiacArrest(v)) {
      // Sans SMUR, la réa secouriste maintient sous 20 % (max 18 %) ; le SMUR seul permet de franchir 20 % et stabiliser jusqu'à 62 %
      return (isMedical || (v && v.smurCared)) ? Math.max(init, 62) : 18;
    }
    if (tier === "ua") return Math.max(init, isMedical ? 68 : 56);
    if (tier === "ur") return Math.max(init, isMedical ? 82 : 76);
    // Blessé léger : petit soutien/constantes, jamais 100 % avant arrivée à l'hôpital
    return Math.min(92, Math.max(init, isMedical ? 89 : 86));
  }

  function markVictimDeceasedFromAcr(it, v, reason) {
    if (!v) return false;
    if (v.status === "decede" && String(v.triage || "").toUpperCase() === "DCD") return false;
    v.status = "decede";
    v.triage = "DCD";
    v.hp = 0;
    v.clinicalTier = "dcd";
    v._clinSig = "dcd";
    v.pzc = "D01";
    v.inCardiacArrest = false;
    v.needsResuscitation = false;
    v.cprActive = false;
    v.resuscitated = false;
    v.resusFailed = true;
    v.pfRequired = true;
    v.deathReason = reason || "Arrêt cardiaque prolongé (échec réanimation)";
    v.xabcde = { X: "crit", A: "crit", B: "crit", C: "crit", D: "crit", E: "warn" };
    if (it) {
      if (v.id === 1 && it.fiche) {
        it.fiche.conscious = "non";
        it.fiche.breathing = "non";
        it.fiche.pzc = "D01";
      }
      if (typeof recordReinforcementRequest === "function") {
        const hasPf = Array.isArray(it.units) && it.units.some(u => u && u.t === "PF" && u.phase !== "back" && u.status !== 2);
        const alreadyPf = it.requestedReinforcements && it.requestedReinforcements.PF > 0;
        if (!hasPf && !alreadyPf) {
          recordReinforcementRequest(it, { PF: 1 });
        }
      }
      if (Array.isArray(it.units)) {
        it.units.forEach(w => {
          if (!w || w.phase !== "scene") return;
          if (w.waitingFor === "SMUR") {
            w.waitingFor = null;
            w.waitingForReinforcement = false;
          }
          if (typeof expertControlOn === "function" && expertControlOn(w) && typeof expertPromptUnit === "function" && w.expertStage === "scene_done") {
            expertPromptUnit(w, "scene_done", Date.now());
          }
        });
      }
      const vLabel = v.name || ("Victime #" + v.id);
      if (typeof addIntLog === "function") {
        addIntLog(it, `🕊️ DÉCÈS CONSTATÉ (${vLabel}) : ${v.deathReason} — Réquisition Pompes Funèbres (PF · IML) recommandée (aucun transport ambulance/VSAV).`, "🕊️");
      }
      if (typeof logEv === "function") {
        logEv(`🕊️ Décès constaté (${vLabel} · #${it.id}) · Réquisition PF · IML`, "warn", "p2");
      }
      if (typeof emit === "function") emit();
    }
    return true;
  }

  function stabilizeVictimClinical(v, boost, opts) {
    if (!v) return false;
    ensureVictimClinicalState(v, opts && opts.it);
    if (v.status === "decede" || v.triage === "DCD") return false;
    const isMedical = !!(opts && opts.medical) || (Number(boost) >= 24);
    const isResus = !!(opts && opts.resuscitate);
    const cap = getPreHospitalHpCap(v, isMedical);
    const curHp = (typeof v.hp === "number" && Number.isFinite(v.hp)) ? v.hp : 50;

    if (!isMedical) {
      if (isVictimCardiacArrest(v)) {
        // Secouristes seuls (VSAV / AMB) : maintiennent la vie par RCP (< 30 %), attente SMUR obligatoire !
        v.postAcr = true;
        v.cprActive = true;
        v.inCardiacArrest = true;
        v.needsResuscitation = true;
        v.resuscitated = false;
        v.criticalUnder30 = true;
        v.stabilized = false;
        v.stabilizedLevel = "rcp";
        const gain = isResus ? 8 : 5;
        v.hp = Math.min(15, Math.max(curHp, Math.min(curHp + gain, 15)));
        return true;
      }
      if (curHp < 30) {
        // Maintien en vie seul sous 30 % : aucune remontée de jauge ni transport sans SMUR !
        v.hp = curHp;
        if (curHp < 20) v.criticalUnder20 = true;
        v.criticalUnder30 = true;
        v.stabilized = false;
        v.stabilizedLevel = "maintien";
        return true;
      }
      // Secouristes seuls (VSAV / AMB) à ≥ 30 % : soins de base sans faire monter la jauge, patient transportable vers l'hôpital
      v.hp = curHp;
      v.criticalUnder20 = false;
      v.criticalUnder30 = false;
      v.stabilized = true;
      v.stabilizedLevel = curHp > 50 ? "soins_base" : "secouriste";
      v.deterioratedToAcr = false;
    } else if (isVictimCardiacArrest(v)) {
      v.postAcr = true;
      // Risque d'échec réaliste en cas de no-flow prolongé avant arrivée des secours
      const nf = Number(v.acrNoFlowSec || 0);
      const nfReq = v.bystanderCpr ? 180 : 120;
      const shouldFail = (opts && opts.forceFail === true) || (!(opts && opts.forceSuccess === true) && nf >= nfReq && Math.random() < (nf >= 180 ? 0.50 : 0.22));
      if (shouldFail) {
        markVictimDeceasedFromAcr(opts && opts.it, v, "Échec de la réanimation médicalisée SMUR (asystolie réfractaire après arrêt prolongé)");
        return false;
      }
      // Soins SMUR + réanimation : reprise circulatoire ≥ 30 % (plafonné à 62 % en pré-hospitalier) -> transportable !
      v.smurCared = true;
      v.criticalUnder20 = false;
      v.criticalUnder30 = false;
      v.inCardiacArrest = false;
      v.needsResuscitation = false;
      v.cprActive = false;
      v.resuscitated = true;
      v.deterioratedToAcr = true;
      v.stabilized = true;
      v.stabilizedLevel = "smur";
      if (String(v.breathing || "").toLowerCase() === "non") v.breathing = "oui";
      v.hp = Math.min(cap, Math.max(32, curHp + (Number(boost) || 28)));
    } else {
      const rawGain = Number(boost) > 0 ? Math.min(18, Math.round(Number(boost) * 0.48)) : 14;
      const floorHp = (curHp < 30 || v.criticalUnder20 || v.criticalUnder30) ? 32 : curHp;
      const nextHp = Math.min(92, Math.min(cap, Math.max(floorHp, curHp + Math.max(4, rawGain))));
      v.hp = Math.max(curHp, Math.round(nextHp));
      v.smurCared = true;
      v.criticalUnder20 = false;
      v.criticalUnder30 = false;
      v.stabilized = true;
      v.stabilizedLevel = "smur";
      v.deterioratedToAcr = false;
    }

    if (v.xabcde) {
      // Les secours stabilisent les fonctions vitales sans guérir intégralement : crit -> warn ; seul SMUR améliore certains warn en ok
      ["X", "A", "B", "C", "D", "E"].forEach(k => {
        if (v.xabcde[k] === "crit") v.xabcde[k] = "warn";
        else if (isMedical && v.xabcde[k] === "warn" && (k === "X" || k === "A" || k === "E")) v.xabcde[k] = "ok";
      });
    }
    return true;
  }

  function tickVictimsClinicalHp(dtSec) {
    if (typeof G === "undefined" || !Array.isArray(G.ints) || !dtSec || dtSec <= 0) return;
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? Math.min(10, SPEED) : 5;
    const spdScale = Math.max(0.4, Math.min(1.6, 0.5 + 0.5 * (spd / 5)));
    const now = Date.now();
    G.ints.forEach(it => {
      if (!it || it.closed || it.isSecondary || it.isEnquete || !Array.isArray(it.victims)) return;
      const units = Array.isArray(it.units) ? it.units : [];
      const activeScene = units.filter(u => u && u.phase === "scene" && !u.brokenDown && !u.hostileWaiting);
      const hasSmur = activeScene.some(u => typeof isMedicalUnit === "function" && isMedicalUnit(u));
      const hasCare = hasSmur || activeScene.some(u => typeof isTransportUnit === "function" && isTransportUnit(u));
      const callOnLine = !!(it.state === "open" || (it.call && !it.hung));
      const hasEnRoute = units.some(u => u && (u.phase === "alert" || u.phase === "go") && ((typeof isTransportUnit === "function" && isTransportUnit(u)) || (typeof isMedicalUnit === "function" && isMedicalUnit(u))));
      const hasSmurEnRoute = units.some(u => u && (u.phase === "alert" || u.phase === "go") && typeof isMedicalUnit === "function" && isMedicalUnit(u));
      const waitElapsedSec = it.t0 ? Math.max(0, (now - it.t0) / 1000) : 0;
      const longDelay = waitElapsedSec >= (120 / spdScale);

      it.victims.forEach(v => {
        if (!v) return;
        ensureVictimClinicalState(v, it);
        if (v.status !== "sur_place") return;
        const vLabel = v.name || ("Victime #" + v.id);
        if (hasCare) {
          const cap = getPreHospitalHpCap(v, hasSmur);
          if (!hasSmur && !v.smurCared) {
            // Secouristes seuls (VSAV / AMB) sans SMUR : maintien sans jamais faire monter la jauge sous 30 % ni à ≥ 30 %
            if (isVictimCardiacArrest(v)) {
              v.cprActive = true;
              v.criticalUnder30 = true;
              if (v.hp < 12) v.hp = Math.min(12, +(v.hp + 0.15 * dtSec).toFixed(2));
              v.acrLowFlowSec = (v.acrLowFlowSec || 0) + dtSec * spdScale * (hasSmurEnRoute ? 0.4 : 1);
              if (v.acrLowFlowSec >= 180 && !v._acrLowFlowWarned) {
                v._acrLowFlowWarned = true;
                if (typeof addIntLog === "function") addIntLog(it, `⚠️ ${vLabel} : RCP secouriste prolongée sans SMUR — médicalisation urgente nécessaire !`, "🫀");
              }
              if (v.acrLowFlowSec >= 360) {
                markVictimDeceasedFromAcr(it, v, "Échec de réanimation prolongée sans médicalisation SMUR");
              }
              return;
            }
            if (v.hp < 30) {
              if (v.hp < 20) v.criticalUnder20 = true;
              v.criticalUnder30 = true;
              v.stabilized = false;
              v.stabilizedLevel = "maintien";
              return;
            }
            // ≥ 30 % avec secouristes seuls : maintien stable (zéro hausse passive sans SMUR)
            return;
          }
          if (hasSmur && isVictimCardiacArrest(v)) {
            v.cprActive = false;
            if (v.hp < cap) {
              v.hp = Math.min(cap, +(v.hp + 0.65 * dtSec).toFixed(2));
            }
            if (v.hp >= 30) {
              const nf = Number(v.acrNoFlowSec || 0);
              const nfReqTick = v.bystanderCpr ? 180 : 120;
              if (nf >= nfReqTick && !v._acrSmurOutcomeRolled) {
                v._acrSmurOutcomeRolled = true;
                if (Math.random() < (nf >= 180 ? 0.50 : 0.22)) {
                  markVictimDeceasedFromAcr(it, v, "Échec de la réanimation médicalisée SMUR (arrêt cardiaque prolongé)");
                  return;
                }
              }
              v.smurCared = true;
              v.criticalUnder20 = false;
              v.criticalUnder30 = false;
              v.inCardiacArrest = false;
              v.needsResuscitation = false;
              v.resuscitated = true;
              v.stabilized = true;
              v.stabilizedLevel = "smur";
            }
            return;
          }
          if (hasSmur && (v.hp < 30 || v.criticalUnder20 || v.criticalUnder30)) {
            if (v.hp < cap) {
              v.hp = Math.min(cap, +(v.hp + 0.55 * dtSec).toFixed(2));
            }
            if (v.hp >= 30) {
              v.smurCared = true;
              v.criticalUnder20 = false;
              v.criticalUnder30 = false;
              v.stabilized = true;
              v.stabilizedLevel = "smur";
            }
            return;
          }
          if (hasSmur && v.hp < cap) {
            v.hp = Math.min(cap, +(v.hp + 0.35 * dtSec).toFixed(2));
          }
          return;
        }
        if (v.stabilized) return;

        // Tant que l'opérateur est encore en ligne avec l'appelant (ou fiche non engagée), aucune dégradation ni décès prématuré
        if (callOnLine) return;

        // Si déjà en arrêt cardiaque sans secours (no-flow ou MCE guidé par l'opérateur au téléphone)
        if (v.inCardiacArrest) {
          if (v.bystanderCpr || it.bystanderCpr) {
            v.bystanderCpr = true;
            v.cprActive = true;
            v.hp = Math.min(8, Math.max(typeof v.hp === "number" ? v.hp : 4, 6));
            v.acrBystanderSec = (v.acrBystanderSec || 0) + dtSec * spdScale * (hasEnRoute ? 0.35 : 0.75) * (it.bystanderDae ? 0.8 : 1);
            if (v.acrBystanderSec >= 240 && !v._acrBystanderWarned) {
              v._acrBystanderWarned = true;
              if (typeof addIntLog === "function") addIntLog(it, `⚠️ ${vLabel} : l'appelant fatigue sur le MCE témoin — arrivée des secours urgente !`, "🫀");
            }
            if (v.acrBystanderSec >= 480) {
              markVictimDeceasedFromAcr(it, v, "Arrêt cardiaque prolongé malgré MCE témoin guidé (secours trop tardifs)");
            }
            return;
          }
          v.acrNoFlowSec = (v.acrNoFlowSec || 0) + dtSec * spdScale * (hasEnRoute ? 0.35 : 1);
          if (v.acrNoFlowSec >= 120 && !v._acrNoFlowWarned) {
            v._acrNoFlowWarned = true;
            if (typeof addIntLog === "function") addIntLog(it, `⚠️ ${vLabel} en arrêt cardiaque sans RCP — pronostic vital gravement menacé !`, "🫀");
          }
          if (v.acrNoFlowSec >= 240) {
            markVictimDeceasedFromAcr(it, v, "Arrêt cardiaque prolongé sans réanimation (no-flow dépassé)");
            return;
          }
        }

        const x = v.xabcde || {};
        const crits = ["X", "A", "B", "C", "D", "E"].filter(k => x[k] === "crit").length;
        const warns = ["X", "A", "B", "C", "D", "E"].filter(k => x[k] === "warn").length;
        const isAbsDistress = v.clinicalTier === "ua" || v.clinicalTier === "ua_acr" || String(v.triage || "").toUpperCase() === "UA" || v.hp < 50;

        let rate = 0;
        if (isAbsDistress) {
          rate = Math.max(0.09, crits * 0.065 + warns * 0.025) * spdScale;
        } else if (longDelay) {
          rate = (v.clinicalTier === "ur" ? Math.max(0.05, crits * 0.04 + warns * 0.015) : 0.025) * spdScale;
        } else if (crits > 0 || warns > 0) {
          rate = (crits * 0.035 + warns * 0.012) * spdScale;
        }
        if (hasEnRoute) rate *= 0.55;
        if (rate <= 0) return;

        v.hp = Math.max(1, +(v.hp - rate * dtSec).toFixed(2));
        if (v.hp < 20 && !v.smurCared) v.criticalUnder20 = true;
        if (v.hp < 30 && !v.smurCared) v.criticalUnder30 = true;
        if (v.hp < 50 && v.clinicalTier !== "ua" && v.clinicalTier !== "ua_acr") {
          v.clinicalTier = "ua";
          v.triage = "UA";
          let effCs = String(v.conscious || "").toLowerCase();
          let effBr = String(v.breathing || "").toLowerCase();
          if ((!effCs || !effBr) && it.call && it.call.dossier && Array.isArray(it.call.dossier.patients)) {
            const dp = it.call.dossier.patients[Math.max(0, typeof v.slot === "number" ? v.slot : (Number(v.id || 1) - 1))] || null;
            if (!effCs && dp && dp.conscious) effCs = String(dp.conscious).toLowerCase();
            if (!effBr && dp && dp.breathing) effBr = String(dp.breathing).toLowerCase();
          }
          const effPzc = String(v.pzc || (it.fiche && it.fiche.pzc) || "").toUpperCase();
          v._clinSig = [v.triage, effCs, effBr, effPzc, "ua"].join("|");
        }
        if (v.hp < 5 && !v.inCardiacArrest) {
          v.inCardiacArrest = true;
          v.needsResuscitation = true;
          v.deterioratedToAcr = true;
          v.postAcr = true;
          v.smurCared = false;
          v.clinicalTier = "ua_acr";
          v.triage = "UA";
          v.conscious = "non";
          v.breathing = "non";
          v.pzc = "C02";
          v._clinSig = ["UA", "non", "non", "C02", "ua_acr"].join("|");
          v.xabcde.B = "crit";
          v.xabcde.C = "crit";
          v.xabcde.D = "crit";
          if (v.id === 1 && it.fiche) {
            it.fiche.conscious = "non";
            it.fiche.breathing = "non";
            it.fiche.pzc = "C02";
          }
          if (typeof refreshAutoPriority === "function") refreshAutoPriority(it, false);
          if (typeof addIntLog === "function") {
            addIntLog(it, `🫀 ARRÊT CARDIAQUE (${vLabel}) : jauge < 5 % — Réanimation (RCP/DSA) en 1er soin & SMUR obligatoire avant transport !`, "🫀");
          }
          if (typeof logEv === "function") {
            logEv(`🫀 ACR (${vLabel} · #${it.id}) : jauge < 5 % · Réanimation & SMUR requis`, "bad", "p1");
          }
        }
      });
    });
  }

  function renderVictimXabcdeHtml(v, it) {
    if (!v) return "";
    ensureVictimClinicalState(v, it);
    if (v.status === "decede" || String(v.triage || "").toUpperCase() === "DCD") {
      return `
        <div class="as-xabcde-row">
          <div class="as-hp-wrap" title="${_esc(v.deathReason || "Décès constaté — Réquisition PF · IML")}">
            <span>🕊️ <b style="color:#fda4af">DÉCÉDÉ (DCD) · 0%</b> <small style="color:#cbd5e1">· PF / IML</small></span>
            <div class="as-hp-bar"><i style="width:0%;background:#64748b"></i></div>
          </div>
        </div>
      `;
    }
    const hp = Math.max(0, Math.min(100, Math.round(v.hp || 0)));
    const hpCol = hp >= 75 ? "#22c55e" : (hp >= 50 ? "#f59e0b" : "#ef4444");
    const x = v.xabcde || { X: "ok", A: "ok", B: "ok", C: "ok", D: "ok", E: "ok" };
    const badgeTitles = { X: "Hémorragie (X)", A: "Voies aériennes (A)", B: "Respiration (B)", C: "Circulation (C)", D: "Neurologie (D)", E: "Exposition (E)" };
    const needsAcrGate = v.status === "sur_place" && (v.inCardiacArrest || v.needsResuscitation || (v.postAcr && (!v.smurCared || v.hp < 30)));
    const needsUnder30Gate = !needsAcrGate && v.status === "sur_place" && (v.hp < 30);
    const stabLbl = needsAcrGate
      ? ` <small style="color:#fca5a5;font-weight:700">${(v.bystanderCpr && !v.smurCared && hp < 10) ? "🫀 MCE témoin (tél.) · SMUR ≥30% requis" : (v.cprActive ? "🫀 RCP · SMUR ≥30% requis" : "🫀 ACR · Réa & SMUR ≥30%")}</small>`
      : (needsUnder30Gate
        ? ` <small style="color:#fca5a5;font-weight:700">⚠️ Maintien en vie · SMUR ≥30% requis</small>`
        : ((v.status === "sur_place" && hp >= 30 && hp <= 50 && (v.stabilized || v.smurCared))
          ? ` <small style="color:#86efac">✓ Transportable (≥30%) · Fin soins hôpital</small>`
          : (v.stabilized ? ` <small style="color:#86efac">✓ ${v.stabilizedLevel === "smur" ? "Stab. SMUR" : (hp > 50 ? "Soins de base · Transport hôpital" : "Stab.")}</small>` : "")));
    return `
      <div class="as-xabcde-row">
        <div class="as-hp-wrap" title="État clinique pré-hospitalier : ${hp}%${v.stabilized ? " (Stabilisé — guérison complète à l'hôpital)" : ""}">
          <span>❤️ <b>${hp}%</b>${stabLbl}</span>
          <div class="as-hp-bar"><i style="width:${hp}%;background:${hpCol}"></i></div>
        </div>
        <div class="as-xabcde-pills">
          ${["X", "A", "B", "C", "D", "E"].map(k => {
            const st = x[k] || "ok";
            return `<span class="as-xp as-xp-${st}" title="${_esc(badgeTitles[k])} : ${st}">${k}</span>`;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderHospRmedCellsHtml(h, opts) {
    if (!h) return "";
    const svcs = ensureHospitalRmedServices(h);
    const canBuy = !(opts && opts.readonly);
    return `<div class="rmed-svc-grid">${RMED_SERVICES.map(k => {
      const m = RMED_SERVICE_LABELS[k];
      const d = svcs[k] || { load: 0, cap: 0 };
      const absent = d.cap <= 0;
      const openSt = !absent ? isHospitalServiceOpen(h, k) : { open: true };
      const closedWe = !absent && !openSt.open;
      const full = !absent && !closedWe && d.load >= d.cap;
      const dms = RMED_NATIONAL_DMS[k];
      const durStr = _fmtHospDur(RMED_RECOVERY_SEC[k] || 210);
      const dmsTxt = dms ? ` · DMS nat. ${dms.label} (~${durStr} en jeu)` : "";
      const schTxt = closedWe ? ` · ${openSt.reason}` : "";
      const accentStyle = !absent && m.col ? ` style="border-left:3px solid ${m.col}"` : "";
      return `<span class="rmed-svc-pill ${absent ? "absent" : (closedWe ? "full" : (full ? "full" : "ok"))}"${accentStyle} title="${_esc(m.short)} : ${Number(d.load)||0}/${Number(d.cap)||0} lits${_esc(dmsTxt)}${_esc(schTxt)}">
        ${m.icon} <b>${_esc(k)}</b> ${absent ? "0" : (closedWe ? `🔒 ${Number(d.load)||0}/${Number(d.cap)||0}` : `${Number(d.load)||0}/${Number(d.cap)||0}`)}
        ${canBuy ? `<button type="button" class="btn-rmed-bed" data-buy-hosp-bed="${_esc(h.id)}:${_esc(k)}" title="Ouvrir +1 lit ${_esc(k)} (${_fmtEur(RMED_BED_COST)})">+1</button>` : ""}
      </span>`;
    }).join("")}</div>`;
  }

  // =========================================================================
  // B2. SGA CONFIGURABLE (DÉPARTS-TYPES & GROUPES 1-CLIC)
  // =========================================================================
  const SGA_DEFAULT_GROUPS = [
    { id: "giff_fdf", name: "🌲 GIFF Feu de Forêt", types: ["CCF", "CCF", "CCFS", "VLCG"], color: "#ea580c" },
    { id: "grp_sr", name: "🚗 Secours Routier", types: ["FPTSR", "VSR", "VSAV", "SMUR"], color: "#2563eb" },
    { id: "col_novi", name: "⛺ Colonne NOVI / PMA", types: ["PCM", "VLDSM", "VSAV", "VSAV", "UMH"], color: "#dc2626" },
    { id: "disp_mo", name: "🛡️ Maintien d'Ordre", types: ["POLICE", "VMO", "BAC", "CU"], color: "#1d4ed8" },
    { id: "cel_nrbc", name: "☣️ Cellule NRBC", types: ["CMIC", "CE_RCH", "FPT", "VPC"], color: "#7c3aed" }
  ];

  function _sgaStoreKey() { return "r14_sga_config_" + _userKey(); }
  function loadSgaConfig() {
    if (typeof G !== "undefined" && G && G.sgaConfig && typeof G.sgaConfig === "object") {
      if (!Array.isArray(G.sgaConfig.groups)) G.sgaConfig.groups = SGA_DEFAULT_GROUPS.map(g => Object.assign({}, g, { types: g.types.slice() }));
      if (!G.sgaConfig.departTypes) G.sgaConfig.departTypes = {};
      return G.sgaConfig;
    }
    const saved = _lsGet(_sgaStoreKey());
    const cfg = (saved && typeof saved === "object")
      ? {
          departTypes: (saved.departTypes && typeof saved.departTypes === "object") ? saved.departTypes : {},
          groups: (Array.isArray(saved.groups) && saved.groups.length) ? saved.groups : SGA_DEFAULT_GROUPS.map(g => Object.assign({}, g, { types: g.types.slice() }))
        }
      : {
          departTypes: {},
          groups: SGA_DEFAULT_GROUPS.map(g => Object.assign({}, g, { types: g.types.slice() }))
        };
    if (typeof G !== "undefined" && G) G.sgaConfig = cfg;
    return cfg;
  }

  function saveSgaConfig() {
    const cfg = loadSgaConfig();
    _lsSet(_sgaStoreKey(), cfg);
    return cfg;
  }

  function sgaSetDepartType(kwId, spec) {
    if (!kwId) return false;
    const cfg = loadSgaConfig();
    const map = {};
    if (Array.isArray(spec)) {
      spec.forEach(item => {
        if (!item) return;
        const t = typeof item === "string" ? item.trim().toUpperCase() : String(item.type || item.t || "").trim().toUpperCase();
        const cnt = typeof item === "string" ? 1 : Math.max(0, Math.min(8, Number(item.count != null ? item.count : 1)));
        if (t && cnt > 0) map[t] = (map[t] || 0) + cnt;
      });
    } else if (spec && typeof spec === "object") {
      Object.entries(spec).forEach(([t, cnt]) => {
        const k = String(t || "").trim().toUpperCase();
        const n = Math.max(0, Math.min(8, Number(cnt) || 0));
        if (k && n > 0) map[k] = n;
      });
    }
    if (!Object.keys(map).length) {
      delete cfg.departTypes[kwId];
    } else {
      cfg.departTypes[kwId] = map;
    }
    saveSgaConfig();
    if (typeof emit === "function") emit();
    return true;
  }

  function sgaResetDepartType(kwId) {
    const cfg = loadSgaConfig();
    if (cfg.departTypes && cfg.departTypes[kwId]) {
      delete cfg.departTypes[kwId];
      saveSgaConfig();
      if (typeof emit === "function") emit();
    }
    return true;
  }

  function sgaGetDepartTypeMap(kwId) {
    if (!kwId) return null;
    const cfg = loadSgaConfig();
    const d = cfg.departTypes && cfg.departTypes[kwId];
    return (d && typeof d === "object" && Object.keys(d).length) ? Object.assign({}, d) : null;
  }

  function sgaSaveGroup(grp) {
    if (!grp || !grp.name) return false;
    const cfg = loadSgaConfig();
    const types = (Array.isArray(grp.types) ? grp.types : String(grp.types || "").split(/[,;\s]+/))
      .map(s => String(s || "").trim().toUpperCase()).filter(Boolean).slice(0, 8);
    if (!types.length) return false;
    const id = grp.id || ("grp_" + Date.now());
    const item = { id, name: String(grp.name).trim(), types, color: grp.color || "#0ea5e9" };
    const idx = cfg.groups.findIndex(g => g.id === id);
    if (idx >= 0) cfg.groups[idx] = item;
    else cfg.groups.push(item);
    saveSgaConfig();
    if (typeof emit === "function") emit();
    return item;
  }

  function sgaDeleteGroup(groupId) {
    const cfg = loadSgaConfig();
    cfg.groups = (cfg.groups || []).filter(g => g.id !== groupId);
    saveSgaConfig();
    if (typeof emit === "function") emit();
    return true;
  }

  function sgaDispatchGroup(groupId, itOrCrise) {
    const cfg = loadSgaConfig();
    const grp = (cfg.groups || []).find(g => g.id === groupId);
    if (!grp || !Array.isArray(grp.types) || !grp.types.length) return { engaged: 0, units: [] };
    const it = itOrCrise || (typeof curInt === "function" ? curInt() : null);
    if (!it) {
      if (typeof logEv === "function") logEv("⚠️ Sélectionnez d'abord une fiche d'intervention pour engager le groupe " + grp.name, "warn");
      return { engaged: 0, units: [] };
    }
    const p = typeof locOf === "function" ? locOf(it) : it.pos;
    if (!p || typeof G === "undefined" || !Array.isArray(G.units)) return { engaged: 0, units: [] };

    const used = new Set((it.units || []).map(u => u.id));
    const chosen = [];
    grp.types.forEach(tCode => {
      const cand = G.units
        .filter(u => u && !used.has(u.id) && (typeof unitFree === "function" ? unitFree(u) : (u.status === 2 || u.status === 1)) && !u.brokenDown && (u.t === tCode || (typeof unitMatchesNeedType === "function" && unitMatchesNeedType(u, tCode))))
        .sort((a, b) => (a.t === tCode ? 0 : 1) - (b.t === tCode ? 0 : 1) || (_km(a.pos || p, p) - _km(b.pos || p, p)))[0];
      if (cand) {
        used.add(cand.id);
        chosen.push(cand);
      }
    });
    let engaged = 0;
    const engagedUnits = [];
    if (typeof engage === "function") {
      chosen.forEach(u => {
        if (engage(it, u)) { engaged++; engagedUnits.push(u); }
      });
    }
    if (typeof logEv === "function") {
      logEv(engaged > 0
        ? `🎛️ Groupe SGA « ${grp.name} » déclenché sur #${it.id} (${engaged}/${grp.types.length} engin(s))`
        : `⚠️ Aucun moyen libre pour le groupe SGA « ${grp.name} »`, engaged > 0 ? "ok" : "warn");
    }
    if (typeof sync === "function") sync();
    return { engaged, units: engagedUnits, group: grp };
  }

  function renderSgaQuickStripHtml(it) {
    if (!it) return "";
    const cfg = loadSgaConfig();
    const groups = (cfg.groups || []).slice(0, 6);
    if (!groups.length) return "";
    const isCustom = !!(it.fiche && it.fiche.kw && sgaGetDepartTypeMap(it.fiche.kw));
    return `
      <div class="as-sga-strip">
        <span class="as-sga-lbl">🎛️ Groupes SGA 1-clic :</span>
        <div class="as-sga-btns">
          ${groups.map(g => `<button type="button" class="btn btn-sm as-sga-btn" data-sga-dispatch="${_esc(g.id)}:${it.id}" title="Engager ${_esc(g.types.join(', '))}">${_esc(g.name)}</button>`).join("")}
          ${isCustom ? `<span class="as-sga-custom-tag" title="Ce mot-clé utilise votre départ-type personnalisé">★ Départ-type perso</span>` : ""}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // B3. CHAÎNE DE COMMANDEMENT (COS / VLCG / VLCC / VPC / VLDSM / CU / CG / CO)
  //     & RENFORT NUMÉRIQUE MÊME TYPE / RÔLE OPÉRATIONNEL
  // =========================================================================
  const CMD_CDG = new Set(["VL", "VLCG", "VLHR", "VLCC", "VPC", "PCC", "PCC_FDF", "CE_PC", "VLCM", "VCOM"]);
  const CMD_COL = new Set(["VLCC", "VPC", "PCC", "PCC_FDF", "CE_PC", "VLCM"]);
  const CMD_DSM = new Set(["VLDSM", "PCM", "VL3SM", "VLI", "VLM", "UMM", "PMA_BUS"]);
  const CMD_FDO = new Set(["CU", "CG", "CO", "VCT", "VBC", "VL_GN", "VL_PN", "OPJ"]);

  const FIRE_CMD_LVL1 = new Set(["VL", "VLCG", "VLHR", "VCOM"]);
  const FIRE_CMD_LVL2 = new Set(["VLCC", "VPC", "PCC", "PCC_FDF", "CE_PC", "VLCM"]);
  const HEALTH_CMD_LVL1 = new Set(["VLDSM", "VL3SM", "VLI", "VLM"]);
  const HEALTH_CMD_LVL2 = new Set(["PCM", "UMM", "PMA_BUS"]);
  const FDO_CMD_LVL1 = new Set(["CU", "CG", "VCT", "OPJ", "VL_GN", "VL_PN"]);
  const FDO_CMD_LVL2 = new Set(["CO", "VBC"]);

  const VSAV_CARE_TYPES = new Set(["VSAV", "VSAVHR", "VSAV_BARI"]);
  const HEALTH_UNIT_TYPES = new Set([
    "SMUR", "SMUR_PED", "SMUR_MOTO", "UMH", "AR", "AR_NEO", "AMB", "ASSU", "VSL", "VPSP",
    "VSM", "HELISMUR", "DRAGON", "AVION_EVASAN", "V_EFS", "PCM", "VLDSM", "VL3SM", "VLI", "VLM",
    "UMM", "PMA_BUS", "PLSSE", "VSSE"
  ]);
  const SERVICE_UNIT_TYPES = new Set([
    "DEP", "DUP", "DEP_PL", "FOURRIERE", "DIRNO", "DIR", "TMA", "VBAL", "VTUBAL", "BALAY",
    "SALEUSE", "DENEIG", "ENEDIS", "GAZ", "EAU", "GRUE", "HYDROC", "VDEP", "SNCF_INFRA",
    "ELAGUEUSE", "GROUPE_ELEC", "FOURGON_ANIM", "NACELLE", "PF", "SOS"
  ]);

  function getCommandUnitDomain(u) {
    if (!u || !u.t) return null;
    const t = String(u.t);
    if (FIRE_CMD_LVL2.has(t)) return { domain: "fire", level: 2, factor: 0.72, pctSaved: 28, label: "Pompiers / COS PC" };
    if (FIRE_CMD_LVL1.has(t)) return { domain: "fire", level: 1, factor: 0.80, pctSaved: 20, label: "Pompiers / Chef de Groupe" };
    if (HEALTH_CMD_LVL2.has(t)) return { domain: "health", level: 2, factor: 0.72, pctSaved: 28, label: "Médical / PMA-DSM" };
    if (HEALTH_CMD_LVL1.has(t)) return { domain: "health", level: 1, factor: 0.80, pctSaved: 20, label: "Médical / DSM" };
    if (FDO_CMD_LVL2.has(t)) return { domain: "police", level: 2, factor: 0.72, pctSaved: 28, label: "FDO / PC Tactique" };
    if (FDO_CMD_LVL1.has(t)) return { domain: "police", level: 1, factor: 0.80, pctSaved: 20, label: "FDO / Commandement" };
    return null;
  }

  function getUnitCommandDomains(u) {
    if (!u || !u.t) return ["fire"];
    const t = String(u.t);
    if (VSAV_CARE_TYPES.has(t)) return ["fire", "health"];
    if (FDO_TYPES_HOSTILE.has(t) || FDO_CMD_LVL1.has(t) || FDO_CMD_LVL2.has(t)) return ["police"];
    if (HEALTH_UNIT_TYPES.has(t)) return ["health"];
    if (SERVICE_UNIT_TYPES.has(t)) return ["services"];
    const meta = (typeof TYPES !== "undefined" && TYPES[t]) ? TYPES[t] : null;
    if (meta && meta.cat === "police") return ["police"];
    if (meta && meta.cat === "health") return ["health"];
    if (meta && meta.cat === "services") return ["services"];
    return ["fire"];
  }

  function getCommandDurationFactor(it, u) {
    const neutral = { factor: 1.0, cmdUnit: null, domain: null, level: 0, pctSaved: 0 };
    if (!it || !u || !Array.isArray(it.units) || it.isSecondary || it.isEnquete) return neutral;
    const domains = getUnitCommandDomains(u);
    let best = neutral;
    it.units.forEach(x => {
      if (!x || x.id === u.id || x.brokenDown) return;
      if (x.phase !== "scene" && x.status !== 4) return;
      const info = getCommandUnitDomain(x);
      if (!info) return;
      if (domains.includes(info.domain)) {
        if (info.factor < best.factor) {
          best = { factor: info.factor, cmdUnit: x, domain: info.domain, level: info.level, pctSaved: info.pctSaved };
        }
      } else if (domains.includes("services") && info.domain === "fire" && info.level >= 2) {
        if (0.90 < best.factor) {
          best = { factor: 0.90, cmdUnit: x, domain: "services", level: 1, pctSaved: 10 };
        }
      }
    });
    return best;
  }

  const SUPPORT_GROUPS = [
    ["care_transport", new Set(["VSAV", "VSAVHR", "VSAV_BARI", "AMB", "ASSU", "VPSP"])],
    ["medical", new Set(["SMUR", "SMUR_PED", "SMUR_MOTO", "UMH", "AR", "AR_NEO", "HELISMUR", "VSM", "AVION_EVASAN"])],
    ["extrication", new Set(["VSR", "VSRL", "VSRS", "FPTSR", "FPTSR_RR", "CCRMSR"])],
    ["fire_pump", new Set(["FPT", "FPTL", "FPTGP", "CCRM", "CCF", "CCFS", "CCFL", "CCFM", "CCFP", "CCFS13", "CCFU", "CCGC", "FMOGP", "VMA", "BATEAU_POMPE"])],
    ["aerial", new Set(["EPA", "EPA_42", "BEA", "EPC"])],
    ["fdo", new Set(["POLICE", "GEND", "PM", "MOTO", "MOTOPN", "VRI", "BAC", "PSIG", "CRS", "GIGN", "RAID", "ERIS", "GMAR", "BFL", "SUGE", "CENTAURE", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE"])],
    ["towing", new Set(["DEP", "DUP", "DEP_PL", "FOURRIERE"])],
    ["road_signaling", new Set(["DIRNO", "DIR", "TMA", "VBAL", "VTUBAL", "BALAY", "SALEUSE", "DENEIG"])],
    ["tech_div", new Set(["VTU", "VPRO", "VEX", "MPR", "V_POMP_GD", "HYDROC", "VDEP"])],
    ["grimp_usar", new Set(["GRIMP", "FSD", "PELLE_SD", "CE_SD", "VCH", "CHENILLETTE"])],
    ["cyno", new Set(["CYNO", "CYNOFDO", "V_CYNO_EXPLO"])],
    ["nrbc", new Set(["CMIC", "UMDH", "CE_RCH", "CE_RAD", "CE_LP", "POLMAR"])],
    ["sea_rescue", new Set(["SNSM", "BLS", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "SAV", "VPL", "V_SONAR"])]
  ];
  const SAME_TYPE_FACTORS = [1.0, 1.0, 0.78, 0.64, 0.55, 0.50];

  function getUnitSupportGroup(u) {
    if (!u || !u.t) return "unknown";
    const t = String(u.t);
    for (let i = 0; i < SUPPORT_GROUPS.length; i++) {
      if (SUPPORT_GROUPS[i][1].has(t)) return SUPPORT_GROUPS[i][0];
    }
    return t;
  }

  function getSameTypeSupportFactor(it, u) {
    const group = getUnitSupportGroup(u);
    if (!it || !u || !Array.isArray(it.units) || it.isSecondary || it.isEnquete) {
      return { count: 1, group, factor: 1.0, pctSaved: 0 };
    }
    if (getCommandUnitDomain(u)) {
      return { count: 1, group, factor: 1.0, pctSaved: 0 };
    }
    let count = 1;
    it.units.forEach(x => {
      if (!x || x.id === u.id || x.brokenDown) return;
      if (x.phase !== "scene" && x.status !== 4) return;
      if (getUnitSupportGroup(x) === group) count++;
    });
    const idx = Math.min(SAME_TYPE_FACTORS.length - 1, Math.max(1, count));
    const factor = SAME_TYPE_FACTORS[idx];
    return { count, group, factor, pctSaved: Math.round((1 - factor) * 100) };
  }

  function _rescaleActiveUnitTimer(x, it, ratio, now, scaleRescue) {
    if (!x || x.phase !== "scene" || x.hold || x.brokenDown) return false;
    if (!(ratio > 0 && ratio < 0.999)) return false;
    let changed = false;
    if (x.sceneAt && x.sceneDur > 0 && x.sceneDur < 43200000) {
      const endAt = x.sceneAt + x.sceneDur;
      if (endAt > now) {
        const remMs = endAt - now;
        const newRem = Math.max(3000, Math.round(remMs * ratio));
        x.sceneDur = Math.max(3000, Math.round((now - x.sceneAt) + newRem));
        if (x.reportAt && x.reportAt > now) {
          x.reportAt = now + Math.max(800, Math.round((x.reportAt - now) * ratio));
        }
        changed = true;
      }
    }
    if (scaleRescue && x.intRescueEndAt && x.intRescueEndAt > now) {
      x.intRescueEndAt = now + Math.max(2000, Math.round((x.intRescueEndAt - now) * ratio));
      if (it && Array.isArray(it.victims)) {
        it.victims.forEach(v => {
          if (v && v.rescueStatus === "en_securisation" && v.rescueUnitId === x.id && v.rescueEndAt > now) {
            v.rescueEndAt = now + Math.max(2000, Math.round((v.rescueEndAt - now) * ratio));
          }
        });
      }
      changed = true;
    }
    return changed;
  }

  function applyCommandArrivalBoost(it, cmdUnit, now) {
    if (!it || !cmdUnit || !Array.isArray(it.units) || it.isSecondary || it.isEnquete || it.isCrise) return 0;
    const cmdInfo = getCommandUnitDomain(cmdUnit);
    if (!cmdInfo) return 0;
    const tNow = now || Date.now();
    let boosted = 0;
    it.units.forEach(x => {
      if (!x || x.id === cmdUnit.id || x.brokenDown || x.phase !== "scene") return;
      const doms = getUnitCommandDomains(x);
      if (!doms.includes(cmdInfo.domain)) return;
      const prevF = (typeof x._cmdDurationFactor === "number" && x._cmdDurationFactor > 0) ? x._cmdDurationFactor : 1.0;
      if (cmdInfo.factor < prevF - 0.001) {
        if (_rescaleActiveUnitTimer(x, it, cmdInfo.factor / prevF, tNow, cmdInfo.domain === "fire")) {
          boosted++;
        }
        x._cmdDurationFactor = cmdInfo.factor;
      }
    });
    if (it.timeline && typeof addIntLog === "function") {
      addIntLog(it, `🎖️ Commandement ${cmdInfo.label} sur place (${cmdUnit.name}) : coordination active (-${cmdInfo.pctSaved} % durée sur le domaine)`, "🎖️");
    }
    return boosted;
  }

  function applySameTypeArrivalBoost(it, arrivedUnit, now) {
    if (!it || !arrivedUnit || !Array.isArray(it.units) || it.isSecondary || it.isEnquete || it.isCrise) return 0;
    if (getCommandUnitDomain(arrivedUnit)) return 0;
    const info = getSameTypeSupportFactor(it, arrivedUnit);
    if (info.count < 2) return 0;
    const tNow = now || Date.now();
    const sameGrp = info.group;
    let boosted = 0;
    it.units.forEach(x => {
      if (!x || x.id === arrivedUnit.id || x.brokenDown || x.phase !== "scene") return;
      if (getUnitSupportGroup(x) !== sameGrp) return;
      const prevF = (typeof x._sameTypeDurationFactor === "number" && x._sameTypeDurationFactor > 0) ? x._sameTypeDurationFactor : 1.0;
      if (info.factor < prevF - 0.001) {
        if (_rescaleActiveUnitTimer(x, it, info.factor / prevF, tNow, sameGrp === "extrication" || sameGrp === "fire_pump" || sameGrp === "grimp_usar")) {
          boosted++;
        }
        x._sameTypeDurationFactor = info.factor;
      }
    });
    arrivedUnit._sameTypeDurationFactor = info.factor;
    if (boosted > 0 && it.timeline && typeof addIntLog === "function") {
      addIntLog(it, `🤝 Renfort ${arrivedUnit.name} sur place (${info.count} engins du même rôle) : temps d'exécution réduit (-${info.pctSaved} %)`, "🤝");
    }
    return boosted;
  }

  function asEvaluateCommandChain(it) {
    if (!it || !Array.isArray(it.units)) {
      return { required: [], missing: [], covered: [], satisfied: true, efficiencyMult: 1.0, scoreBonus: 0 };
    }
    const active = it.units.filter(u => u && u.phase !== "back");
    const fireCnt = active.filter(u => (typeof TYPES !== "undefined" && TYPES[u.t] && TYPES[u.t].cat === "fire")).length;
    const medCnt = active.filter(u => u.t === "VSAV" || u.t === "VSAVHR" || (typeof TYPES !== "undefined" && TYPES[u.t] && TYPES[u.t].cat === "health")).length;
    const fdoCnt = active.filter(u => (typeof TYPES !== "undefined" && TYPES[u.t] && TYPES[u.t].cat === "police")).length;

    const required = [];
    if (fireCnt >= 4) required.push({ role: "CDG", label: "Chef de Groupe (VL / VLCG)", types: ["VLCG", "VL", "VLCC", "VPC"], test: u => CMD_CDG.has(u.t) });
    if (fireCnt >= 7) required.push({ role: "CDC", label: "Chef de Colonne / PC (VLCC / VPC)", types: ["VLCC", "VPC", "PCC", "CE_PC"], test: u => CMD_COL.has(u.t) });
    if (medCnt >= 3) required.push({ role: "DSM", label: "Commandement Médical (VLDSM / PCM)", types: ["VLDSM", "PCM", "VLI"], test: u => CMD_DSM.has(u.t) });
    if (fdoCnt >= 4) required.push({ role: "FDO_CMD", label: "Commandement FDO (CU / CG / VCT / VBC)", types: ["VCT", "CU", "CG", "CO", "VBC", "OPJ"], test: u => CMD_FDO.has(u.t) });

    if (!required.length) {
      return { required: [], missing: [], covered: [], satisfied: true, efficiencyMult: 1.0, scoreBonus: 0 };
    }
    const covered = [];
    const missing = [];
    required.forEach(req => {
      const hit = active.find(req.test);
      if (hit) covered.push(Object.assign({}, req, { unit: hit }));
      else missing.push(req);
    });
    const satisfied = missing.length === 0;
    return {
      required,
      missing,
      covered,
      satisfied,
      efficiencyMult: satisfied ? 1.2 : 0.85,
      scoreBonus: satisfied ? 25 : 0
    };
  }

  function asDispatchMissingCommand(intId) {
    if (typeof G === "undefined" || !Array.isArray(G.ints) || !Array.isArray(G.units)) return 0;
    const it = G.ints.find(i => i && String(i.id) === String(intId));
    if (!it) return 0;
    const ev = asEvaluateCommandChain(it);
    if (!ev.missing.length) return 0;
    const p = typeof locOf === "function" ? locOf(it) : it.pos;
    let count = 0;
    ev.missing.forEach(req => {
      const cand = G.units
        .filter(u => u && (typeof unitFree === "function" ? unitFree(u) : u.status === 2) && !u.brokenDown && req.types.includes(u.t))
        .sort((a, b) => (req.types.indexOf(a.t) - req.types.indexOf(b.t)) || (_km(a.pos || p, p) - _km(b.pos || p, p)))[0];
      if (cand && typeof engage === "function" && engage(it, cand)) count++;
    });
    if (typeof sync === "function") sync();
    return count;
  }

  function renderCommandChainBannerHtml(it) {
    const ev = asEvaluateCommandChain(it);
    const sceneCmds = (it && Array.isArray(it.units))
      ? it.units.map(u => (u && !u.brokenDown && (u.phase === "scene" || u.status === 4)) ? { u, info: getCommandUnitDomain(u) } : null).filter(x => x && x.info)
      : [];
    if (!ev.required.length) {
      if (!sceneCmds.length) return "";
      const txt = sceneCmds.map(c => `${c.u.name} (${c.info.label} -${c.info.pctSaved} %)`).join(" · ");
      return `<div class="as-cmd-banner ok">
        <span>🎖️ <b>Commandement sur place :</b> ${_esc(txt)}</span>
        <span class="as-cmd-pill">Coordination domaine active</span>
      </div>`;
    }
    if (ev.satisfied) {
      const domTxt = sceneCmds.length
        ? sceneCmds.map(c => `${c.info.domain.toUpperCase()}: ${c.u.name} (-${c.info.pctSaved} %)`).join(" · ")
        : ev.covered.map(c => c.role + ": " + c.unit.name).join(" · ");
      return `<div class="as-cmd-banner ok">
        <span>🎖️ <b>Chaîne de commandement COS active</b> (${_esc(domTxt)})</span>
        <span class="as-cmd-pill">+20 % efficacité · +25 pts</span>
      </div>`;
    }
    return `<div class="as-cmd-banner warn">
      <div>
        <b>🎖️ Commandement COS requis :</b> ${_esc(ev.missing.map(m => m.label).join(" + "))}
        <small style="display:block;color:#fde68a">Sans officier COS sur place, l'efficacité est réduite (-15 %).</small>
      </div>
      <button type="button" class="btn btn-sm acc" data-as-dispatch-cmd="${_esc(it.id)}">🚨 Engager commandement</button>
    </div>`;
  }

  // =========================================================================
  // B4. TRACTEURS + REMORQUES & PORTEURS VPCE + CELLULES
  // =========================================================================
  const TRAILER_TYPES = new Set(["MPR", "EMB", "R_VEN", "R_SR", "R_LC", "R_ATELIER", "R_SAT", "R_BP", "R_MOUSSE", "R_ECL", "R_EAU", "R_DEPOLL"]);
  const TRACTOR_TYPES = ["VTU", "VLTT", "VLTT_SP", "VSN", "UTIL_GN", "FPT", "CCF", "VLHR", "VPI", "POLICE", "GEND"];
  const CARRIER_TYPES = ["VPCE", "VPCEG"];

  function asIsCellType(t) { return /^CE_/i.test(String(t || "")); }
  function asIsTrailerUnit(u) {
    if (!u) return false;
    return !!(u.isTrailer || TRAILER_TYPES.has(u.t) || (typeof TYPES !== "undefined" && TYPES[u.t] && TYPES[u.t].isTrailer));
  }

  function asTryAttachCarrierOrTractor(u, it) {
    if (!u || !it || typeof G === "undefined" || !Array.isArray(G.units)) return { paired: false, reason: "none" };
    const needCellCarrier = asIsCellType(u.t);
    const needTractor = !needCellCarrier && asIsTrailerUnit(u);
    if (!needCellCarrier && !needTractor) {
      u.attelageOk = true;
      return { paired: false, notNeeded: true };
    }
    const wantTypes = needCellCarrier ? CARRIER_TYPES : TRACTOR_TYPES;
    const isSameSt = c => (u.stId && c.stId === u.stId) || (u.st && c.st === u.st);
    const candidates = G.units.filter(c =>
      c && c.id !== u.id &&
      !c.brokenDown && !c.carryingUnitId &&
      wantTypes.includes(c.t) &&
      (typeof unitFree === "function" ? unitFree(c) : (c.status === 2 || c.status === 1))
    ).sort((a, b) => (isSameSt(b) - isSameSt(a)) || (wantTypes.indexOf(a.t) - wantTypes.indexOf(b.t)));

    const carrier = candidates[0] || null;
    if (!carrier) {
      // Ne bloque jamais l'engagement ni les tests : léger ajustement transit + note informative
      u.attelageOk = false;
      u.pairedCarrierId = null;
      if (u.legDur) u.legDur = Math.round(u.legDur * 1.1);
      if (it.timeline && typeof addIntLog === "function") {
        addIntLog(it, `ℹ️ ${u.name} acheminé via navette SDIS de secteur (aucun ${needCellCarrier ? "VPCE" : "tracteur"} libre en remise)`, "🚛");
      }
      return { paired: false, fallback: true };
    }
    u.pairedCarrierId = carrier.id;
    u.attelageOk = true;
    carrier.carryingUnitId = u.id;
    if (typeof engage === "function") {
      const okCarrier = engage(it, carrier, { _asPaired: true });
      if (!okCarrier) {
        u.pairedCarrierId = null;
        u.attelageOk = false;
        carrier.carryingUnitId = null;
        if (u.legDur) u.legDur = Math.round(u.legDur * 1.1);
        return { paired: false, carrier: null };
      }
    }
    if (it.timeline && typeof addIntLog === "function") {
      addIntLog(it, `🚛 Attelage / Portage : ${carrier.name} prend en charge ${u.name}`, "🔗");
    }
    return { paired: true, carrier };
  }

  function asReleasePairedCarrier(u) {
    if (!u || typeof G === "undefined" || !Array.isArray(G.units)) return;
    if (u.pairedCarrierId) {
      const carrier = G.units.find(x => x && x.id === u.pairedCarrierId);
      u.pairedCarrierId = null;
      if (carrier) {
        carrier.carryingUnitId = null;
        if (carrier.mission && carrier.phase !== "back" && carrier.status !== 2 && typeof returnToCaserne === "function") {
          returnToCaserne(carrier, { skipCarrierRelease: true });
        }
      }
    }
    if (u.carryingUnitId) {
      const payload = G.units.find(x => x && x.id === u.carryingUnitId);
      u.carryingUnitId = null;
      if (payload && payload.pairedCarrierId === u.id) {
        payload.pairedCarrierId = null;
        if (payload.mission && !payload.mission.closed && payload.phase !== "scene" && payload.phase !== "back" && payload.status !== 2 && typeof returnToCaserne === "function") {
          returnToCaserne(payload, { skipCarrierRelease: true });
        }
      }
    }
  }

  // =========================================================================
  // B5. BÂTIMENTS ÉVOLUTIFS (XP, PLACES GARAGE, SPÉCIALITÉS DONT ATELIER 20 000 €)
  //     & ÉNERGIE / FATIGUE ÉQUIPAGES (+ SOUTIEN VSA/VSI/VSSE/PLSSE)
  // =========================================================================
  const AS_STATION_SPECIALTIES = {
    atelier:      { key: "atelier",      name: "Atelier Mécanique (Pannes & Entretien)", cost: 20000, icon: "🔧", desc: "Répare gratuitement les avaries mécaniques (-50 % usure flotte).", isAtelier: true },
    sr:           { key: "sr",           name: "Secours Routier (SR / Désincarcération)", cost: 12000, icon: "🚗", desc: "+10 XP bonus sur interventions routières." },
    fdf:          { key: "fdf",          name: "Feux de Forêt (FDF)",                    cost: 15000, icon: "🌲", desc: "+15 % efficacité eau/extinction hors agglomération." },
    nrbc:         { key: "nrbc",         name: "Risques Technologiques NRBC",             cost: 18000, icon: "☣️", desc: "Accélère les reconnaissances & dépollutions NRBC." },
    nautique:     { key: "nautique",     name: "Sauvetage Aquatique & Nautique",          cost: 15000, icon: "⚓", desc: "Appui nautique et mise à l'eau accélérée." },
    commandement: { key: "commandement", name: "Poste Commandement Mobile COS",           cost: 14000, icon: "🎖️", desc: "Renforce la coordination COS." },
    sse:          { key: "sse",          name: "Logistique & Récupération SSE",           cost: 12000, icon: "🥪", desc: "Double la récupération d'énergie des équipages en caserne.", isRest: true }
  };
  const AS_LOGISTICS_SUPPORT_TYPES = ["VSA", "VSI", "VTP", "VTMR", "VSSE", "PLSSE", "CE_LOG", "VLOG", "VPC", "VSS", "BERCE_CARB"];

  function _stStoreKey() { return "r14_stations_v4_" + _userKey(); }
  function ensureStationsStore() {
    if (typeof G === "undefined" || !G) return {};
    if (!G.stationProg || typeof G.stationProg !== "object") {
      const saved = _lsGet(_stStoreKey());
      G.stationProg = (saved && typeof saved === "object") ? saved : {};
    }
    return G.stationProg;
  }

  function _baseSlotsForStation(stId) {
    if (typeof G === "undefined" || !Array.isArray(G.units)) return 6;
    const cnt = G.units.filter(u => u && (u.stId === stId || u.st === stId || ("st_" + u.stId) === stId) && !u.customBought).length;
    return Math.max(4, cnt + 3);
  }

  function getStationProg(stId) {
    const store = ensureStationsStore();
    const k = String(stId || "default");
    if (!store[k]) {
      store[k] = { xp: 0, level: 1, extraSlots: 0, specs: [] };
    }
    const st = store[k];
    if (!Array.isArray(st.specs)) st.specs = [];
    st.level = Math.max(1, st.level || 1);
    st.extraSlots = Math.max(0, st.extraSlots || 0);
    return st;
  }

  function saveStationsStore() {
    const store = ensureStationsStore();
    _lsSet(_stStoreKey(), store);
  }

  function getStationCapacity(stId) {
    const prog = getStationProg(stId);
    const base = _baseSlotsForStation(stId);
    const maxSlots = base + prog.extraSlots + Math.max(0, prog.level - 1);
    const used = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.filter(u => u && (u.stId === stId || u.st === stId || ("st_" + u.stId) === stId)).length
      : 0;
    return { used, max: maxSlots, free: Math.max(0, maxSlots - used), prog };
  }

  function awardStationXp(stId, xpGain) {
    if (!stId || !(xpGain > 0)) return null;
    const prog = getStationProg(stId);
    prog.xp += Math.round(xpGain);
    let leveledUp = false;
    while (prog.xp >= prog.level * 200) {
      prog.xp -= prog.level * 200;
      prog.level++;
      leveledUp = true;
      if (typeof logEv === "function") logEv(`🏢 Caserne ${stId} passe Niveau ${prog.level} (+1 place de garage offerte) !`, "ok", "p2");
    }
    saveStationsStore();
    return { prog, leveledUp };
  }

  function buyStationGarageSlot(stId) {
    const cost = 5000;
    const okSpend = typeof spendMoney === "function"
      ? spendMoney(cost, `Extension +1 place garage (${stId})`)
      : ((typeof G !== "undefined" && (G.money || 0) >= cost) && ((G.money -= cost), true));
    if (!okSpend) {
      if (typeof logEv === "function") logEv(`💶 Budget insuffisant (${_fmtEur(cost)}) pour agrandir le garage de ${stId}.`, "bad");
      return { ok: false, error: "Budget insuffisant (5 000 €)." };
    }
    const prog = getStationProg(stId);
    prog.extraSlots++;
    saveStationsStore();
    if (typeof logEv === "function") logEv(`🏗️ +1 place de garage ajoutée à ${stId} (${_fmtEur(cost)})`, "ok", "p2");
    if (typeof draw === "function") draw();
    return { ok: true, prog };
  }

  // -------------------------------------------------------------------------
  // v4.4 : TOUS les types de bâtiments (casernes, hôpitaux, SMUR, ambulances, FDO,
  //        bases maritimes, services publics, tribunaux, prisons) + évolutions dédiées
  // -------------------------------------------------------------------------
  const AS_BUILDING_TYPES = {
    fire:     { id: "fire",     label: "Casernes SDIS",              icon: "🚒", hasGarage: true,  slotLabel: "+1 Place Garage (5 000 €)" },
    hospital: { id: "hospital", label: "Hôpitaux & Cliniques",       icon: "🏥", hasGarage: false, slotLabel: "+1 Lit Urgences SU (500 €)" },
    smur:     { id: "smur",     label: "Bases SAMU / SMUR",          icon: "🩺", hasGarage: true,  slotLabel: "+1 Place Garage SMUR (5 000 €)" },
    amb:      { id: "amb",      label: "Ambulances & SOS",           icon: "🚑", hasGarage: true,  slotLabel: "+1 Place Garage Ambulance (5 000 €)" },
    police:   { id: "police",   label: "Police, Gend. & PM",         icon: "🚓", hasGarage: true,  slotLabel: "+1 Place Garage FDO (5 000 €)" },
    maritime: { id: "maritime", label: "Bases Maritimes & SNSM",     icon: "⚓", hasGarage: true,  slotLabel: "+1 Anneau / Quai Nautique (5 000 €)" },
    services: { id: "services", label: "Services Publics & Voirie",  icon: "🛠️", hasGarage: true,  slotLabel: "+1 Place Parc Technique (5 000 €)" },
    court:    { id: "court",    label: "Tribunaux & Parquets",       icon: "⚖️", hasGarage: false, slotLabel: "+1 Salle d'Audience (5 000 €)" },
    prison:   { id: "prison",   label: "Prisons & Pénitentiaire",    icon: "⛓️", hasGarage: false, slotLabel: "+4 Cellules Sécurisées (12 000 €)" }
  };

  const _specMap = (bType, arr) => {
    const out = {};
    arr.forEach(([key, icon, name, cost, desc, extra]) => {
      out[key] = Object.assign({ key, name, cost, icon, desc, bType }, extra || {});
    });
    return out;
  };

  const AS_BUILDING_SPECIALTIES = {
    fire: AS_STATION_SPECIALTIES,
    hospital: _specMap("hospital", [
      ["hosp_heliport",    "🚁", "Plateforme Héliport / DZ HéliSMUR",       22000, "Réception directe des hélicoptères : +1 lit de déchoquage SAUV."],
      ["hosp_sauv_rea",    "🚨", "Extension Déchoquage SAUV & Réanimation", 16000, "+2 lits SAUV et +1 lit REA immédiatement ouverts."],
      ["hosp_plan_blanc",  "🏥", "Module Plan Blanc & PSM SSE",             18000, "+4 lits d'urgences SU mobilisables en situation sanitaire exceptionnelle."],
      ["hosp_trauma_tech", "🩻", "Plateau Technique & Imagerie H24",        15000, "+2 lits TECH, +1 BLOC, +1 CHIR et +1 lit USC."],
      ["hosp_bloc_chir",   "⚕️", "Extension Bloc Opératoire & Chirurgie",   18000, "+2 salles BLOC et +3 lits CHIR ouverts."],
      ["hosp_med_ped",     "👶", "Pôle Médecine, Pédiatrie & Maternité",    16000, "+3 lits MED, +2 lits PED et +1 lit MAT ouverts."],
      ["hosp_cump",        "🧠", "Cellule CUMP Médico-Psychologique",       12000, "Soutien psychologique des victimes (+2 lits PSY) lors des crises."]
    ]),
    smur: _specMap("smur", [
      ["atelier_smur",   "🔧", "Atelier Maintenance SMUR / VLM",        20000, "Répare gratuitement les avaries mécaniques (-50 % usure flotte).", { isAtelier: true }],
      ["smur_rea_mobile","🩺", "Unité Réanimation & Damage Control",    16000, "Matériel de réanimation lourde embarqué pour les détresses vitales."],
      ["smur_pcm_novi",  "⛺", "Module PCM / Poste Sanitaire Mobile",    18000, "Montée en puissance NOVI : PMA et triage plus rapides."],
      ["smur_repos",     "☕", "Salle de Garde & Repos SMUR",            12000, "Double la récupération d'énergie des équipages en base.", { isRest: true }]
    ]),
    amb: _specMap("amb", [
      ["atelier_amb", "🔧", "Atelier Flotte Sanitaire Privée",     20000, "Répare gratuitement les avaries mécaniques (-50 % usure flotte).", { isAtelier: true }],
      ["amb_atsu",    "🚑", "Pôle Urgence ATSU & Soins",           14000, "Ambulanciers formés aux gestes d'urgence (ATSU)."],
      ["amb_regul",   "📋", "Régulation Transports Secondaires",   12000, "Optimise les transferts inter-hospitaliers et sorties d'hospitalisation."],
      ["amb_repos",   "☕", "Base de Repos Ambulanciers",          10000, "Double la récupération d'énergie des équipages en base.", { isRest: true }]
    ]),
    police: _specMap("police", [
      ["atelier_fdo",     "🔧", "Atelier Mécanique FDO",                    20000, "Répare gratuitement les avaries mécaniques (-50 % usure flotte).", { isAtelier: true }],
      ["fdo_opj_pts",     "🔍", "Cellule Enquête Judiciaire OPJ / PTS",     16000, "Moyens d'investigation renforcés pour les enquêtes judiciaires."],
      ["fdo_intervention","⚡", "Brigade Intervention Rapide (BAC / PSIG)", 15000, "Primo-intervention rapide sur individus armés et violences."],
      ["fdo_mo_vip",      "🛡️", "Pôle Maintien d'Ordre & Escorte VIP",      18000, "Dispositifs de maintien de l'ordre, barriérage et escortes officielles."],
      ["fdo_gav",         "🚔", "Locaux Garde-à-Vue Sécurisés",             14000, "Cellules de garde à vue supplémentaires avant transfert au tribunal."],
      ["fdo_repos",       "☕", "Salle de Repos Équipages FDO",             10000, "Double la récupération d'énergie des équipages en base.", { isRest: true }]
    ]),
    maritime: _specMap("maritime", [
      ["atelier_nautic", "🔧", "Hangar Maintenance Navires & Moteurs",       20000, "Répare gratuitement les avaries mécaniques (-50 % usure flotte).", { isAtelier: true }],
      ["mar_slipway",    "🚤", "Cale de Mise à l'Eau Rapide / Slipway",      16000, "Mise à l'eau accélérée des embarcations de sauvetage."],
      ["mar_polmar",     "🛢️", "Module Anti-Pollution POLMAR & NRBC Mer",    18000, "Barrages flottants et matériel de dépollution maritime."],
      ["mar_cross",      "📡", "Station Veille CROSS & Radar Littoral",      15000, "Détection précoce des navires en détresse sur la zone côtière."]
    ]),
    services: _specMap("services", [
      ["atelier_tech",  "🔧", "Atelier Engins Techniques & Nacelles",         20000, "Répare gratuitement les avaries mécaniques (-50 % usure flotte).", { isAtelier: true }],
      ["srv_hiver",     "❄️", "Dépôt Viabilité Hivernale (Sel / Déneigement)", 14000, "Stock de sel et lames de déneigement pour verglas et neige."],
      ["srv_astreinte", "⚡", "Équipe Astreinte H24 Réseaux",                  15000, "Astreinte permanente : double la récupération d'énergie des équipes.", { isRest: true }],
      ["srv_balisage",  "🚧", "Stock Balisage, Pompage & Dépollution",         12000, "Matériel de balisage, d'épuisement et d'absorbants routiers."]
    ]),
    court: _specMap("court", [
      ["court_comp_imm",  "⚖️", "Chambre Comparution Immédiate",         16000, "Audiences accélérées pour les prévenus en garde à vue."],
      ["court_greffe",    "📂", "Greffe Numérique & Parquet Renforcé",   14000, "Traitement numérique des dossiers et parquet renforcé."],
      ["court_depot",     "🚐", "Dépôt & Escorte Sécurisée TPI",         15000, "Dépôt sécurisé et escortes de détenus vers le tribunal."],
      ["court_expertise", "🏛️", "Pôle Expertise COD & Enquêtes Crises",  18000, "Expertise judiciaire dédiée aux catastrophes et enquêtes d'origine."]
    ]),
    prison: _specMap("prison", [
      ["prison_qhs_eris", "🛡️", "Quartier Haute Sécurité & Antenne ERIS", 20000, "+2 places Haute Sécurité et -25 % de tension interne."],
      ["prison_wing_ext", "🏗️", "Extension Aile +4 Cellules Sécurisées",  15000, "+2 cellules Basse Sécurité et +2 Haute Sécurité."],
      ["prison_tppen",    "⛓️", "Unité Transfèrement Blindé TP_PEN",       14000, "Fourgon cellulaire blindé dédié aux transfèrements."],
      ["prison_ucsa",     "🩺", "Infirmerie Pénitentiaire (UCSA)",         12000, "Soins aux détenus : -10 % de tension interne."]
    ])
  };

  const AS_ALL_SPECIALTIES = {};
  Object.values(AS_BUILDING_SPECIALTIES).forEach(group => Object.assign(AS_ALL_SPECIALTIES, group));

  function _progHasRest(prog) {
    return !!(prog && Array.isArray(prog.specs) && prog.specs.some(k => k === "sse" || (AS_ALL_SPECIALTIES[k] && AS_ALL_SPECIALTIES[k].isRest)));
  }

  function classifyStationBuildingType(st) {
    if (!st) return "fire";
    const t = String(st.type || "");
    if (st.sea || ["snsm", "nautic", "nautic_med", "gmar", "bfl"].includes(t)) return "maritime";
    if (st.cat === "police" || ["police", "gend", "pm"].includes(t)) return "police";
    if (st.cat === "services" || ["dirno", "enedis", "gaz", "eau", "dep"].includes(t)) return "services";
    if (t === "smur") return "smur";
    if (st.cat === "health" || ["amb", "sos"].includes(t)) return "amb";
    return "fire";
  }

  function getAllEvolvableBuildings() {
    const out = [];
    const seen = new Set();
    const push = b => {
      if (!b || !b.key || seen.has(b.key)) return;
      seen.add(b.key);
      b.bTypeLabel = (AS_BUILDING_TYPES[b.bType] || {}).label || "Bâtiment";
      out.push(b);
    };
    if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
      ALL_STATIONS.forEach(st => {
        if (!st) return;
        push({
          key: String(st.rawId || st.id || st.name), rawId: st.rawId || st.id || st.name, stationId: st.id,
          name: st.name, city: st.city || "", pos: Array.isArray(st.pos) ? st.pos.slice() : null,
          bType: classifyStationBuildingType(st), source: "station", raw: st
        });
      });
    }
    const hospList = (typeof G !== "undefined" && G && Array.isArray(G.hosp) && G.hosp.length)
      ? G.hosp
      : ((typeof HOSPITALS !== "undefined" && Array.isArray(HOSPITALS)) ? HOSPITALS : []);
    hospList.forEach(h => {
      if (!h) return;
      push({ key: "hosp:" + h.id, rawId: h.id, name: h.n, city: h.c || "", pos: Array.isArray(h.pos) ? h.pos.slice() : null, bType: "hospital", source: "hospital", raw: h });
    });
    if (typeof getCourts === "function") {
      getCourts().forEach(c => {
        if (!c) return;
        push({ key: "court:" + c.id, rawId: c.id, name: c.name, city: c.commune || "", pos: Array.isArray(c.pos) ? c.pos.slice() : null, bType: "court", source: "court", raw: c });
      });
    }
    if (typeof getPrisons === "function") {
      getPrisons().forEach(p => {
        if (!p) return;
        push({ key: "prison:" + p.id, rawId: p.id, name: p.name, city: p.commune || "", pos: Array.isArray(p.pos) ? p.pos.slice() : null, bType: "prison", source: "prison", raw: p });
      });
    }
    return out;
  }

  function resolveBuildingForEvolution(kindOrKey, id) {
    const all = getAllEvolvableBuildings();
    const sid = (id === undefined || id === null) ? "" : String(id);
    if (id === undefined || id === null) {
      const k = String(kindOrKey || "");
      return all.find(b => b.key === k) || all.find(b => String(b.rawId) === k || String(b.stationId) === k || b.name === k) || null;
    }
    if (kindOrKey === "hospital") return all.find(b => b.bType === "hospital" && (b.key === "hosp:" + sid || String(b.rawId) === sid)) || null;
    if (kindOrKey === "court") return all.find(b => b.bType === "court" && (b.key === "court:" + sid || String(b.rawId) === sid)) || null;
    if (kindOrKey === "prison") return all.find(b => b.bType === "prison" && (b.key === "prison:" + sid || String(b.rawId) === sid)) || null;
    return all.find(b => b.source === "station" && (b.key === sid || String(b.rawId) === sid || String(b.stationId) === sid || b.name === sid)) || null;
  }

  function getSpecialtiesForBuilding(buildingOrKey) {
    const b = (buildingOrKey && typeof buildingOrKey === "object") ? buildingOrKey : resolveBuildingForEvolution(buildingOrKey);
    const group = (b && AS_BUILDING_SPECIALTIES[b.bType]) || AS_STATION_SPECIALTIES;
    return Object.values(group);
  }

  function selectBuildingForEvolution(kindOrKey, id) {
    const b = resolveBuildingForEvolution(kindOrKey, id);
    if (!b) return null;
    window._asSelectedStationId = b.key;
    window._asSelectedBuildingCat = b.bType;
    return b;
  }

  function _hospAddBeds(h, adds) {
    if (!h) return;
    ensureHospitalRmedServices(h);
    const upg = ensureRmedStore();
    if (!upg[h.id]) upg[h.id] = {};
    let total = 0;
    Object.keys(adds).forEach(k => {
      const n = adds[k];
      if (!h.services[k]) h.services[k] = { cap: 0, load: 0 };
      h.services[k].cap = (h.services[k].cap || 0) + n;
      upg[h.id][k] = (upg[h.id][k] || 0) + n;
      if (h._pbOrigCaps && typeof h._pbOrigCaps === "object" && Number.isFinite(Number(h._pbOrigCaps[k]))) {
        h._pbOrigCaps[k] = Number(h._pbOrigCaps[k]) + n;
      }
      total += n;
    });
    h.cap = (h.cap || 0) + total;
    h.baseCap = (h.baseCap || (h.cap - total)) + total;
    _lsSet(_rmedStoreKey(), upg);
  }

  function _applyBuildingSpecialtyEffect(b, specKey) {
    if (!b) return;
    if (b.bType === "hospital") {
      const h = (typeof G !== "undefined" && G && Array.isArray(G.hosp)) ? G.hosp.find(x => x && x.id === b.rawId) : null;
      if (!h) return;
      if (specKey === "hosp_heliport") _hospAddBeds(h, { SAUV: 1 });
      else if (specKey === "hosp_sauv_rea") _hospAddBeds(h, { SAUV: 2, REA: 1 });
      else if (specKey === "hosp_plan_blanc") _hospAddBeds(h, { SU: 4 });
      else if (specKey === "hosp_trauma_tech") _hospAddBeds(h, { TECH: 2, BLOC: 1, CHIR: 1, USC: 1 });
      else if (specKey === "hosp_bloc_chir") _hospAddBeds(h, { BLOC: 2, CHIR: 3 });
      else if (specKey === "hosp_med_ped") _hospAddBeds(h, { MED: 3, PED: 2, MAT: 1 });
      else if (specKey === "hosp_cump") _hospAddBeds(h, { PSY: 2 });
    } else if (b.bType === "prison" && typeof getPrisonState === "function") {
      const p = getPrisonState(b.rawId);
      if (!p) return;
      p._appliedSpecs = p._appliedSpecs || {};
      if (specKey === "prison_wing_ext" && !p._appliedSpecs.prison_wing_ext) { p._appliedSpecs.prison_wing_ext = true; p.capLow = (p.capLow || 8) + 2; p.capHigh = (p.capHigh || 4) + 2; }
      else if (specKey === "prison_qhs_eris" && !p._appliedSpecs.prison_qhs_eris) { p._appliedSpecs.prison_qhs_eris = true; p.capHigh = (p.capHigh || 4) + 2; p.tensionRelief = (p.tensionRelief || 0) + 25; }
      else if (specKey === "prison_ucsa" && !p._appliedSpecs.prison_ucsa) { p._appliedSpecs.prison_ucsa = true; p.tensionRelief = (p.tensionRelief || 0) + 10; }
    }
  }

  function buyStationSpecialty(stId, specKey) {
    const spec = AS_ALL_SPECIALTIES[specKey];
    if (!spec) return { ok: false, error: "Spécialité inconnue." };
    const b = resolveBuildingForEvolution(stId);
    if (b && spec.bType && spec.bType !== "fire" && spec.bType !== b.bType) {
      return { ok: false, error: "Cette évolution n'est pas disponible pour ce type de bâtiment." };
    }
    const prog = getStationProg(stId);
    if (prog.specs.includes(specKey)) return { ok: false, error: "Spécialité déjà acquise." };
    const okSpend = typeof spendMoney === "function"
      ? spendMoney(spec.cost, `Spécialité ${spec.name} (${stId})`)
      : ((typeof G !== "undefined" && (G.money || 0) >= spec.cost) && ((G.money -= spec.cost), true));
    if (!okSpend) {
      if (typeof logEv === "function") logEv(`💶 Budget insuffisant (${_fmtEur(spec.cost)}) pour ${spec.name}.`, "bad");
      return { ok: false, error: `Budget insuffisant (${_fmtEur(spec.cost)}).` };
    }
    prog.specs.push(specKey);
    saveStationsStore();
    _applyBuildingSpecialtyEffect(b, specKey);
    if (spec.bType && spec.bType !== "fire") awardStationXp(stId, 100);
    if (typeof logEv === "function") logEv(`${spec.icon} Spécialité « ${spec.name} » débloquée pour ${(b && b.name) || stId} (${_fmtEur(spec.cost)}) !`, "ok", "p1");
    if (typeof passTrackEvent === "function") passTrackEvent("station_spec", 1);
    if (typeof draw === "function") draw();
    return { ok: true, prog, spec };
  }

  function hasAnyStationSpecialty(specKey) {
    const store = ensureStationsStore();
    const matches = k => k === specKey
      || (specKey === "atelier" && AS_ALL_SPECIALTIES[k] && AS_ALL_SPECIALTIES[k].isAtelier)
      || (specKey === "sse" && AS_ALL_SPECIALTIES[k] && AS_ALL_SPECIALTIES[k].isRest);
    return Object.values(store).some(p => p && Array.isArray(p.specs) && p.specs.some(matches));
  }

  function tickUnitsEnergy(dtSec) {
    if (typeof G === "undefined" || !Array.isArray(G.units) || !dtSec || dtSec <= 0) return;
    const spd = Math.max(1, Math.min(10, (typeof SPEED === "number" && Number.isFinite(SPEED)) ? SPEED : 1));
    const dtGameSec = dtSec * spd;
    const supportMissions = new Set();
    G.units.forEach(u => {
      if (u && u.phase === "scene" && !u.brokenDown && AS_LOGISTICS_SUPPORT_TYPES.includes(u.t) && u.mission && u.mission.id != null) {
        supportMissions.add(String(u.mission.id));
      }
    });
    G.units.forEach(u => {
      if (!u) return;
      if (typeof u.energy !== "number" || !Number.isFinite(u.energy)) u.energy = 100;
      if (u.status === 2) {
        const prog = getStationProg(u.stId || u.st);
        const recRate = _progHasRest(prog) ? 2.5 : 1.2;
        u.energy = Math.min(100, +(u.energy + recRate * dtSec).toFixed(4));
      } else if (u.mission && u.mission.id != null && supportMissions.has(String(u.mission.id)) && (u.phase === "scene" || u.status === 4)) {
        u.energy = Math.min(100, +(u.energy + 3.0 * dtSec).toFixed(4));
      } else if (u.phase === "scene") {
        // Intervention active : ~15 % par heure de jeu (~6 h d'intervention continue avant épuisement 10 %)
        // Majoré ×1,35 (~20 %/h) uniquement lors d'une attaque incendie active ou catastrophe COD
        const intense = !!(u.fireAttacking || (u.mission && u.mission.isCrise));
        const ratePerGameSec = (15 / 3600) * (intense ? 1.35 : 1);
        u.energy = Math.max(10, +(u.energy - ratePerGameSec * dtGameSec).toFixed(4));
      } else if (u.phase === "go" || u.phase === "toHosp" || u.phase === "toGarage") {
        // Trajet routier / évacuation / remorquage : ~6 % par heure de jeu
        const ratePerGameSec = 6 / 3600;
        u.energy = Math.max(10, +(u.energy - ratePerGameSec * dtGameSec).toFixed(4));
      }
    });
  }

  function renderUnitEnergyHtml(u) {
    if (!u) return "";
    const en = typeof u.energy === "number" ? Math.max(0, Math.min(100, Math.round(u.energy))) : 100;
    const col = en >= 60 ? "#22c55e" : (en >= 30 ? "#f59e0b" : "#ef4444");
    return `<span class="as-energy-pill" style="border-color:${col};color:${col}" title="Énergie équipage : ${en}% (~6 h d'intervention continue en temps de jeu · régénérée en caserne ou sur place par VSA / VSI / VSSE / PLSSE)">⚡ ${en}%</span>`;
  }

  // =========================================================================
  // B6. INTERVENTIONS HOSTILES GRADUÉES & PANNES MÉCANIQUES
  // =========================================================================
  const AS_HOSTILE_LEVELS = {
    0: { id: "passif",       label: "Passif",       tier: "",                   col: "#22c55e" },
    1: { id: "agressif",     label: "Agressif",     tier: "Interpellation I",   col: "#eab308" },
    2: { id: "violent",      label: "Violent",      tier: "Interpellation II",  col: "#f97316" },
    3: { id: "arme_extreme", label: "Armé extrême", tier: "Interpellation III", col: "#ef4444" }
  };
  const FDO_TYPES_HOSTILE = new Set(["POLICE", "GEND", "PM", "BAC", "PSIG", "GIGN", "RAID", "OPJ", "PVP", "VAAT", "VA_INT", "VBC", "VCT", "CU", "CG", "CO", "GMAR", "BFL", "VMO", "VBMO", "VR", "VRI", "MOTO", "MOTOPN", "ERIS", "SUGE", "V_SONAR"]);

  function asIsFdoUnit(u) { return !!(u && FDO_TYPES_HOSTILE.has(u.t)); }

  function asAssignHostileLevel(it) {
    if (!it || it.isSecondary || it.isEnquete) return 0;
    const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
    let lvl = 0;
    if (/fusillade|attentat|terroris|prise_otage|agression_armee|tentative_homicide|individu_arme|operation_tactique_fdo/.test(kwId)) lvl = 3;
    else if (/emeute|braquage|rixe|vol_violence|maintien_ordre_barrage/.test(kwId)) lvl = 2;
    else if (/violences_conjugales|refus_obtemperer|trouble_ordre_public|delit_fuite/.test(kwId)) lvl = 1;
    it.hostileLevel = lvl;
    it.hostileMeta = AS_HOSTILE_LEVELS[lvl] || AS_HOSTILE_LEVELS[0];
    it.hostileCleared = lvl === 0;
    return lvl;
  }

  function asClearHostileZone(intId, byUnitName) {
    if (typeof G === "undefined" || !Array.isArray(G.ints)) return false;
    const it = G.ints.find(i => i && String(i.id) === String(intId));
    if (!it || it.hostileCleared) return false;
    it.hostileCleared = true;
    (it.units || []).forEach(u => { if (u) u.hostileWaiting = false; });
    if (it.timeline && typeof addIntLog === "function") {
      addIntLog(it, `🛡️ Périmètre sécurisé par les Forces de l'Ordre${byUnitName ? " (" + byUnitName + ")" : ""} — accès secours ouvert !`, "🛡️");
    }
    if (typeof logEv === "function") logEv(`🛡️ Zone sécurisée sur #${it.id} · secours autorisés à intervenir`, "ok", "p2");
    if (typeof emit === "function") emit();
    return true;
  }

  function asTickHostilePerimeter(it, now) {
    if (!it || it.closed || !(it.hostileLevel >= 1) || it.hostileCleared) return false;
    const units = Array.isArray(it.units) ? it.units : [];
    if (!units.length) return false;
    const fdoUnits = units.filter(asIsFdoUnit);
    const fdoScene = fdoUnits.find(u => u.phase === "scene" && !u.brokenDown && !(u.hold && u.talk && u.talk.expertAction));
    if (fdoScene && fdoScene.sceneAt && (now - fdoScene.sceneAt) >= 2000) {
      return asClearHostileZone(it.id, fdoScene.name);
    }
    // Sécurité anti-deadlock : 90s après première arrivée sur place (ou 0 FDO dispo dans le dép.)
    const hasAnyFdoInDept = typeof G !== "undefined" && Array.isArray(G.units) && G.units.some(asIsFdoUnit);
    if (!hasAnyFdoInDept || (it.firstArrival && (now - it.firstArrival) >= 90000)) {
      return asClearHostileZone(it.id, "Autorité / Relève périmètre");
    }
    // Sinon maintenir les unités non-FDO sur place en attente de sécurisation FDO (quand FDO engagé ou requis sur lvl >= 2)
    const nMap = typeof needsOf === "function" ? needsOf(it) : {};
    const requiresFdo = !!(fdoUnits.length || (nMap && (nMap.POLICE || nMap.GEND || nMap.PM || nMap.FDO || nMap.BAC || nMap.GIGN || nMap.RAID)));
    if (!requiresFdo) {
      return asClearHostileZone(it.id);
    }
    units.forEach(u => {
      if (!u || asIsFdoUnit(u) || u.phase !== "scene") return;
      u.hostileWaiting = true;
      if (u.sceneAt) u.sceneDur = Math.max(u.sceneDur || 0, (now - u.sceneAt) + 6000);
    });
    return false;
  }

  function renderHostileBannerHtml(it) {
    if (!it || !(it.hostileLevel >= 1)) return "";
    const m = AS_HOSTILE_LEVELS[it.hostileLevel] || AS_HOSTILE_LEVELS[1];
    if (it.hostileCleared) {
      return `<div class="as-hostile-banner cleared"><span>🛡️ Menace <b>${_esc(m.label)}</b> maîtrisée — zone sécurisée par FDO</span></div>`;
    }
    return `<div class="as-hostile-banner lvl-${it.hostileLevel}" style="border-color:${m.col}">
      <span>⚠️ <b>Zone hostile · Niveau ${_esc(m.label)}</b> (${_esc(m.tier)}) — Les secours médicalisés/incendie patientent en périmètre tant que les FDO n'ont pas sécurisé.</span>
      <button type="button" class="btn btn-sm" data-as-clear-hostile="${it.id}">🛡️ Forcer sécurisation</button>
    </div>`;
  }

  function triggerVehicleBreakdown(uOrId, reason) {
    const u = (typeof uOrId === "object") ? uOrId : (typeof G !== "undefined" && Array.isArray(G.units) ? G.units.find(x => String(x.id) === String(uOrId)) : null);
    if (!u || u.brokenDown) return false;
    u.brokenDown = true;
    u.breakdownReason = String(reason || "Avarie moteur / panne mécanique immobilisante");
    if (u.mission && u.mission.timeline && typeof addIntLog === "function") {
      addIntLog(u.mission, `🔧 PANNE MÉCANIQUE : ${u.name} immobilisé (${u.breakdownReason}) — envoyez VAT / rATELIER / DEP`, "🔧");
    }
    if (typeof logEv === "function") logEv(`🔧 PANNE MÉCANIQUE : ${u.name} (${u.breakdownReason})`, "bad", "p1");
    if (typeof emit === "function") emit();
    return true;
  }

  function tickVehicleWearAndBreakdowns(dtSec) {
    if (typeof G === "undefined" || !Array.isArray(G.units) || !dtSec || dtSec <= 0) return;
    const spd = Math.max(1, Math.min(10, (typeof SPEED === "number" && Number.isFinite(SPEED)) ? SPEED : 1));
    const dtGameSec = dtSec * spd;
    const hasAt = hasAnyStationSpecialty("atelier");
    G.units.forEach(u => {
      if (!u || u.brokenDown || u._noBreakdown) return;
      if (typeof u.wear !== "number") u.wear = 0;
      if (u.phase === "go" || u.phase === "toHosp" || u.phase === "back") {
        // Usure mécanique réaliste indexée sur le temps de route simulé (~12 %/h sans Atelier, ~5 %/h avec Atelier)
        const wearRatePerGameSec = (hasAt || getStationProg(u.stId || u.st).specs.includes("atelier")) ? (5 / 3600) : (12 / 3600);
        u.wear = Math.min(100, +(u.wear + wearRatePerGameSec * dtGameSec).toFixed(4));
        if (u.wear >= 95 && Math.random() < 0.05) {
          triggerVehicleBreakdown(u, "Usure mécanique critique");
        }
      } else if (u.status === 2 && u.wear > 0) {
        u.wear = Math.max(0, +(u.wear - 0.5 * dtSec).toFixed(2));
      }
    });
  }

  function instantRepairVehicle(unitId, opts) {
    if (typeof G === "undefined" || !Array.isArray(G.units)) return { ok: false };
    const u = G.units.find(x => String(x.id) === String(unitId));
    if (!u) return { ok: false, error: "Engin introuvable." };
    const freeAtelier = !!(opts && opts.free) || hasAnyStationSpecialty("atelier") || getStationProg(u.stId || u.st).specs.includes("atelier");
    const cost = freeAtelier ? 0 : 500;
    if (cost > 0) {
      const okSpend = typeof spendMoney === "function" ? spendMoney(cost, `Dépannage atelier (${u.name})`) : ((G.money || 0) >= cost && ((G.money -= cost), true));
      if (!okSpend) {
        if (typeof logEv === "function") logEv(`💶 ${cost} € requis pour réparer ${u.name} (ou débloquez l'Atelier 20 000 €).`, "bad");
        return { ok: false, error: "Budget insuffisant." };
      }
    }
    u.brokenDown = false;
    u.breakdownReason = "";
    u.wear = 0;
    if (u.legStart && u.legDur) u.legStart = Date.now() - Math.round(u.legDur * 0.5);
    if (typeof logEv === "function") logEv(`🔧 ${u.name} dépanné et remis en service (${freeAtelier ? "Gratuit · Spécialité Atelier" : _fmtEur(cost)})`, "ok", "p2");
    if (typeof passTrackEvent === "function") passTrackEvent("repair", 1);
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, free: freeAtelier, cost };
  }

  function dispatchBreakdownRepair(brokenUnitId) {
    if (typeof G === "undefined" || !Array.isArray(G.units)) return { ok: false };
    const u = G.units.find(x => String(x.id) === String(brokenUnitId));
    if (!u) return { ok: false };
    const p = u.pos || u.homePos || [49.1829, -0.3707];
    const repairVec = G.units
      .filter(r => r && r.id !== u.id && !r.brokenDown && ["VAT", "R_ATELIER", "DEP", "VTU"].includes(r.t) && (typeof unitFree === "function" ? unitFree(r) : r.status === 2))
      .sort((a, b) => {
        const prA = ["VAT", "R_ATELIER", "DEP", "VTU"].indexOf(a.t);
        const prB = ["VAT", "R_ATELIER", "DEP", "VTU"].indexOf(b.t);
        return (prA - prB) || (_km(a.pos || p, p) - _km(b.pos || p, p));
      })[0];
    if (repairVec && u.mission && !u.mission.closed && typeof engage === "function") {
      engage(u.mission, repairVec);
    }
    const res = instantRepairVehicle(u.id, { free: !!repairVec });
    if (res.ok && typeof logEv === "function" && repairVec) {
      logEv(`🛠️ Dépannage ${u.name} effectué par ${repairVec.name} !`, "ok", "p2");
    }
    return Object.assign({}, res, { repairUnit: repairVec || null });
  }

  // =========================================================================
  // B7. VAGUES ICM MÉTÉO & ZONES BLANCHES RADIO (VSAT / rSAT)
  // =========================================================================
  const ICM_TEMPLATES = {
    storm: { label: "Tempête & Rafales violentes", kws: ["arbre", "electrique", "inondation", "avp"] },
    flood: { label: "Crues & Inondations majeures", kws: ["inondation", "inondation_pompage", "eau_fuite", "avp"] },
    rain:  { label: "Épisode pluvieux & Inondations", kws: ["inondation", "inondation_pompage", "eau_fuite", "avp"] },
    snow:  { label: "Vague Neige & Verglas", kws: ["verglas_neige", "avp_voie_rapide", "chute", "intoxication_co"] },
    heat:  { label: "Canicule & Feux d'espaces naturels", kws: ["vegetation", "coup_chaleur", "malaise", "vegetation"] }
  };

  function triggerWeatherIcmWave(kindOverride) {
    if (typeof G === "undefined" || !G) return null;
    const wCond = (typeof window !== "undefined" && window.FR112Weather && window.FR112Weather.current && window.FR112Weather.current.condition) || "storm";
    const kind = ICM_TEMPLATES[kindOverride] ? kindOverride : (ICM_TEMPLATES[wCond] ? wCond : "storm");
    const tpl = ICM_TEMPLATES[kind];
    const waveId = "ICM-" + Date.now().toString(36).toUpperCase();
    const createdIds = [];

    G.ints = G.ints || [];
    if (typeof G.nextInt !== "number") G.nextInt = 1;
    for (let i = 0; i < 4; i++) {
      const kwId = tpl.kws[i % tpl.kws.length];
      let comm = (typeof REAL_COMMUNES !== "undefined" && REAL_COMMUNES.length)
        ? REAL_COMMUNES[(i + 1) % REAL_COMMUNES.length]
        : (typeof COMMUNES !== "undefined" ? Object.keys(COMMUNES)[0] || "Caen" : "Caen");
      let pos = (typeof COMMUNES !== "undefined" && COMMUNES[comm]) ? COMMUNES[comm].slice() : [49.1829, -0.3707];
      let motorwaySpot = null;
      let addr = "Axe principal · " + comm;
      if (kwId === "avp_voie_rapide" && typeof MOTORWAY_SPOTS !== "undefined" && MOTORWAY_SPOTS.length) {
        motorwaySpot = MOTORWAY_SPOTS[i % MOTORWAY_SPOTS.length];
        comm = motorwaySpot.commune || comm;
        pos = Array.isArray(motorwaySpot.pos) ? motorwaySpot.pos.slice() : pos;
        addr = motorwaySpot.axis || motorwaySpot.addr || addr;
      }
      const postalCode = (typeof lookupPostalCodeSync === "function" ? lookupPostalCodeSync(comm) : "") || "";
      const kwObj = (typeof KW_BY_ID !== "undefined" && KW_BY_ID[kwId]) || { id: kwId, l: tpl.label, n: { FPT: 1 }, pr: 2 };
      const defaultPzc = (typeof KW_PZC !== "undefined" && KW_PZC[kwObj.id]) || "";
      const isMed = !!(kwObj.sp || ["avp", "avp_voie_rapide", "chute", "coup_chaleur", "malaise", "intoxication_co"].includes(kwObj.id));
      const itObj = {
        id: G.nextInt++,
        owner: (typeof getCurrentUser === "function" ? getCurrentUser() : null),
        call: { id: (G.nextCall || 1) + i, kw: kwObj, commune: comm, motorwaySpot, state: "answered" },
        fiche: Object.assign(typeof emptyFiche === "function" ? emptyFiche() : {}, {
          kw: kwObj.id,
          commune: comm,
          postalCode,
          address: addr,
          landmark: `${tpl.label}`,
          pzc: defaultPzc,
          auto: {}
        }),
        chat: [{ who: "ap", t: `⛈️ ${tpl.label} : ${kwObj.l || "Incident météo"} signalé sur ${comm}.` }],
        state: "open",
        closed: false,
        hung: false,
        unreadUpdates: 0,
        units: [],
        truth: kwObj,
        pos,
        motorwaySpot,
        t0: Date.now(),
        timeline: [],
        victims: isMed ? [{
          id: 1, name: "Victime ICM #" + (i + 1), age: "Adulte", sex: "", conscious: "Oui", breathing: "Oui",
          complaint: kwObj.l || tpl.label, pzc: defaultPzc || "P2", dest: "", status: "sur_place",
          transportUnitId: null, hospitalId: null, ta: "", fc: "", spo2: "", fr: "", gly: "", gcs: "", temp: "", eva: "", gestes: "", med: ""
        }] : []
      };
      if (typeof ensureFireState === "function") ensureFireState(itObj);
      asAssignHostileLevel(itObj);
      (itObj.victims || []).forEach(v => ensureVictimClinicalState(v, itObj));
      itObj.icmWaveId = waveId;
      G.ints.unshift(itObj);
      if (typeof addIntLog === "function") {
        addIntLog(itObj, `⛈️ Vague ICM (${tpl.label}) — ${kwObj.l} à ${comm}`, "⛈️");
      }
      createdIds.push(itObj.id);
    }
    G.activeIcmWave = { id: waveId, kind, label: tpl.label, total: createdIds.length, closed: 0, intIds: createdIds, completed: false, startedAt: Date.now() };
    if (typeof logEv === "function") logEv(`⛈️ ALERTE ICM MÉTÉO (${tpl.label}) : ${createdIds.length} interventions simultanées générées ! Prime +1 500 €`, "warn", "p1");
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return G.activeIcmWave;
  }

  function onIcmInterventionClosed(it) {
    if (!it || !it.icmWaveId || typeof G === "undefined" || !G.activeIcmWave) return false;
    const w = G.activeIcmWave;
    if (w.id !== it.icmWaveId || w.completed) return false;
    const closedCount = (G.ints || []).filter(x => x && x.icmWaveId === w.id && x.closed).length;
    w.closed = closedCount;
    if (closedCount >= w.total) {
      w.completed = true;
      if (typeof awardMoney === "function") awardMoney(1500, `Vague ICM Météo maîtrisée (${w.label})`, { silent: false });
      if (typeof addScore === "function") addScore(100, `Vague ICM maîtrisée (${w.label})`);
      if (typeof passTrackEvent === "function") passTrackEvent("icm_wave", 1);
      if (typeof logEv === "function") logEv(`⛈️ VAGUE ICM MAÎTRISÉE (${w.label}) : +1 500 € & +100 pts !`, "ok", "p1");
    }
    return true;
  }

  const SAT_RELIEF_TYPES = new Set(["VSAT", "R_SAT", "VPC", "PCC", "CE_PC", "DRAGON"]);

  function setInterventionRadioDeadZone(itOrId, active) {
    const it = (typeof itOrId === "object") ? itOrId : (typeof G !== "undefined" && Array.isArray(G.ints) ? G.ints.find(i => i && String(i.id) === String(itOrId)) : null);
    if (!it) return false;
    it.radioDeadZone = active !== false;
    if (it.radioDeadZone && it.timeline && typeof addIntLog === "function") {
      addIntLog(it, "📡 Zone blanche radio détectée : engagez VSAT / rSAT / VPC pour rétablir les transmissions", "📡");
    }
    if (typeof emit === "function") emit();
    return it.radioDeadZone;
  }

  function tickRadioDeadZones() {
    if (typeof G === "undefined" || !Array.isArray(G.ints)) return 0;
    let resolved = 0;
    G.ints.forEach(it => {
      if (!it || it.closed || !it.radioDeadZone) return;
      const satOnScene = (it.units || []).find(u => u && u.phase === "scene" && !u.brokenDown && SAT_RELIEF_TYPES.has(u.t));
      if (satOnScene) {
        it.radioDeadZone = false;
        resolved++;
        if (it.timeline && typeof addIntLog === "function") {
          addIntLog(it, `📡 Liaison satellite rétablie par ${satOnScene.name} (+250 € · +15 pts) !`, "✅");
        }
        if (typeof awardMoney === "function") awardMoney(250, `Rétablissement zone blanche (${satOnScene.name})`, { silent: true });
        if (typeof addScore === "function") addScore(15, "Couverture satellite VSAT");
      }
    });
    return resolved;
  }

  function renderRadioDeadZoneBannerHtml(it) {
    if (!it || !it.radioDeadZone) return "";
    return `<div class="as-sat-banner">
      <span>📡 <b>Zone blanche radio :</b> Couverture dégradée sur ce secteur — engagez un <b>VSAT</b>, <b>rSAT</b> ou <b>VPC</b> (+250 € &amp; +15 pts).</span>
    </div>`;
  }

  // Exports globaux window.*
  const exportsMap = {
    RMED_SERVICES, RMED_SERVICE_LABELS, RMED_BED_COST, RMED_NATIONAL_DMS, RMED_RECOVERY_SEC,
    ensureHospPatientsStore, ensureHospitalRmedServices, isHospitalServiceOpen, applyHospitalServiceClosures,
    tickHospitalBackgroundOccupancy, findAvailableHospitalsForService,
    activateHospitalPlanBlanc, deactivateHospitalPlanBlanc, toggleHospitalPlanBlanc, toggleDepartmentPlanBlanc,
    rmedRecommendForPatient, rmedRequiredServiceForPzc, buildHospitalSuExamPlan,
    buyHospitalBed, admitPatientToHospitalRmed, mutateHospitalPatient, transferHospitalPatientInterHosp,
    onRmedSecondaryTransferDone, evaluatePatientDischargeAutonomy, preparePatientDischarge,
    askPatientFamilyPickup, requestPatientHomeReturnTransport, onHospReturnHomeDeparted, onHospReturnHomeDone,
    choosePatientDischargeMethod, dischargeHospitalPatient, tickHospitalPatients, advanceHospitalPatientsOffline, renderHospPatientsPanelHtml,
    getHospitalDischargeAlerts, checkHospitalDischargeFullAlerts, renderHospFullBannerHtml,
    getPreHospitalHpCap, isVictimCardiacArrest, markVictimDeceasedFromAcr, ensureVictimClinicalState, stabilizeVictimClinical, tickVictimsClinicalHp, renderVictimXabcdeHtml, renderHospRmedCellsHtml,
    SGA_DEFAULT_GROUPS, loadSgaConfig, saveSgaConfig, sgaSetDepartType, sgaResetDepartType, sgaGetDepartTypeMap,
    sgaSaveGroup, sgaDeleteGroup, sgaDispatchGroup, renderSgaQuickStripHtml,
    asEvaluateCommandChain, asDispatchMissingCommand, renderCommandChainBannerHtml,
    getCommandUnitDomain, getUnitCommandDomains, getCommandDurationFactor,
    getUnitSupportGroup, getSameTypeSupportFactor,
    applyCommandArrivalBoost, applySameTypeArrivalBoost,
    asIsCellType, asIsTrailerUnit, asTryAttachCarrierOrTractor, asReleasePairedCarrier,
    AS_STATION_SPECIALTIES, AS_BUILDING_TYPES, AS_BUILDING_SPECIALTIES, AS_ALL_SPECIALTIES,
    classifyStationBuildingType, getAllEvolvableBuildings, resolveBuildingForEvolution, getSpecialtiesForBuilding, selectBuildingForEvolution,
    AS_LOGISTICS_SUPPORT_TYPES, getStationProg, saveStationsStore,
    awardStationXp, buyStationGarageSlot, buyStationSpecialty, getStationCapacity, hasAnyStationSpecialty,
    tickUnitsEnergy, renderUnitEnergyHtml,
    AS_HOSTILE_LEVELS, asIsFdoUnit, asAssignHostileLevel, asClearHostileZone, asTickHostilePerimeter, renderHostileBannerHtml,
    triggerVehicleBreakdown, tickVehicleWearAndBreakdowns, instantRepairVehicle, dispatchBreakdownRepair,
    triggerWeatherIcmWave, onIcmInterventionClosed, setInterventionRadioDeadZone, tickRadioDeadZones, renderRadioDeadZoneBannerHtml
  };
  Object.assign(window, exportsMap);
  window.AS = Object.assign(window.AS || {}, exportsMap);
  if (typeof G !== "undefined" && Array.isArray(G.hosp)) {
    G.hosp.forEach(h => { if (h) ensureHospitalRmedServices(h); });
  }
})();
