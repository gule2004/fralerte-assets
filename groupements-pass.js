// =========================================================================
// First Responder 112 France — Alertes Spéciales Hub (BÊTA v4.0)
// B8. Groupements, Missions Coopératives Multi-Vagues, Mode Opérations,
//     Bourse d'échanges (0% interne / 10% externe), Pass Opérations (10 paliers),
//     Mode Histoire (5 campagnes scénarisées) & Panneau unifié ⭐ Opérations & Groupement
// =========================================================================
(function () {
  "use strict";

  const LS_GRP_CACHE = "r14_groupements_local_v4";
  const LS_GRP_USER_PREFIX = "r14_my_grp_v4_";
  const LS_PASS_PREFIX = "r14_pass_ops_v4_";
  const LS_STORY_PREFIX = "r14_story_v4_";

  function _user() {
    try {
      if (typeof getCurrentUser === "function") {
        const u = getCurrentUser();
        if (u) return String(u).trim();
      }
    } catch (e) {}
    return "Opérateur";
  }

  function _userKey() {
    return _user().toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "operateur";
  }

  function _dept() {
    try {
      if (typeof DEPT !== "undefined" && DEPT && DEPT.code) return String(DEPT.code);
    } catch (e) {}
    return "14";
  }

  function _esc(s) {
    if (typeof esc === "function") return esc(s);
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function _fmtEur(n) {
    if (typeof fmtEur === "function") return fmtEur(n);
    return (Math.round(Number(n) || 0)).toLocaleString("fr-FR") + " €";
  }

  function _lsGet(key, fallback) {
    try {
      if (typeof localStorage === "undefined") return fallback;
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  function _lsSet(key, val) {
    try {
      if (typeof localStorage === "undefined") return false;
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  function _accToken() {
    try {
      return (typeof localStorage !== "undefined" && localStorage.getItem("r14_acc_token")) || "";
    } catch (e) {
      return "";
    }
  }

  function _sameUser(a, b) {
    return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  }

  function _toast(title, body, icon) {
    try {
      if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.showToast === "function") {
        window.R14Rewards.showToast(title, body, icon || "⭐");
      }
    } catch (e) {}
  }

  function _award(amount, reason) {
    if (!(amount > 0)) return false;
    if (typeof awardMoney === "function") return awardMoney(amount, reason, { silent: true });
    if (typeof G !== "undefined" && G) {
      G.money = (Number(G.money) || 0) + amount;
      return true;
    }
    return false;
  }

  function _spend(amount, reason) {
    const raw = Number(amount);
    if (!Number.isFinite(raw) || raw <= 0) return false;
    if (typeof spendMoney === "function") return spendMoney(raw, reason);
    if (typeof G !== "undefined" && G && (Number(G.money) || 0) >= raw) {
      G.money = Number(G.money) - raw;
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // C1. GROUPEMENTS, MISSIONS COOPÉRATIVES, MODE OPÉRATIONS & BOURSE
  // -------------------------------------------------------------------------
  function _defaultGrpDb() {
    const now = Date.now();
    return {
      synced: false,
      groupements: [
        {
          id: "grp-normandie",
          name: "Groupement Opérationnel Normandie (14/76)",
          dept: "14",
          motto: "Coordination SDIS, SAMU & moyens maritimes de la Manche",
          leader: "CODIS-14",
          isStarter: true,
          createdAt: now - 86400000,
          xp: 350,
          level: 1,
          members: [{ user: "CODIS-14", role: "chef", dept: "14", joinedAt: now - 86400000, points: 350 }],
          missions: [
            {
              id: "mis-norm-1",
              title: "Plan Orsec Littoral : Feu de cargo & marée noire",
              kind: "maritime_polmar",
              starter: "CODIS-14",
              createdAt: now - 3600000,
              totalWaves: 3,
              currentWave: 1,
              status: "active",
              requiredPower: 8,
              currentPower: 2,
              rewardBudget: 40000,
              rewardXp: 300,
              commitments: [{ user: "CODIS-14", vehicleType: "BATEAU_POMPE", vehicleName: "Bateau-Pompe Caen", power: 2, wave: 1, at: now - 1800000 }]
            }
          ],
          sharedVehicles: [
            { id: "ops-norm-1", vehicleId: "starter-vlcc-14", type: "VLCC", name: "VLCC Commandant de Colonne 14", owner: "CODIS-14", dept: "14", sharedAt: now - 7200000 },
            { id: "ops-norm-2", vehicleId: "starter-vsat-14", type: "VSAT", name: "VSAT Liaison Satellite Régional", owner: "CODIS-14", dept: "14", sharedAt: now - 7200000 }
          ]
        },
        {
          id: "grp-idf",
          name: "Alliance Secours Grand Paris (75/92/93/94)",
          dept: "75",
          motto: "Renforts multi-départements rapides & Cellules NRBC",
          leader: "BSPP-PC",
          isStarter: true,
          createdAt: now - 86400000,
          xp: 600,
          level: 2,
          members: [{ user: "BSPP-PC", role: "chef", dept: "75", joinedAt: now - 86400000, points: 600 }],
          missions: [],
          sharedVehicles: [
            { id: "ops-idf-1", vehicleId: "starter-cmic-75", type: "CMIC", name: "CMIC Cellule Chimique Paris", owner: "BSPP-PC", dept: "75", sharedAt: now - 5400000 }
          ]
        }
      ],
      bourse: [
        {
          id: "brs-seed-1",
          seller: "CODIS-14",
          groupementId: "grp-normandie",
          groupementName: "Groupement Opérationnel Normandie (14/76)",
          type: "VPCE",
          name: "VPCE Porte-Cellule Occasion SDIS 14",
          dept: "14",
          stName: "CSP Caen",
          price: 18500,
          km: 14200,
          condition: 94,
          createdAt: now - 7200000
        },
        {
          id: "brs-seed-2",
          seller: "BSPP-PC",
          groupementId: "grp-idf",
          groupementName: "Alliance Secours Grand Paris (75/92/93/94)",
          type: "VSAT",
          name: "VSAT Transmissions Mobiles Occasion",
          dept: "75",
          stName: "CSP Champerret",
          price: 22000,
          km: 8400,
          condition: 98,
          createdAt: now - 5400000
        }
      ]
    };
  }

  let _grpCache = null;

  function loadGroupementsDb() {
    if (_grpCache && Array.isArray(_grpCache.groupements)) return _grpCache;
    const saved = _lsGet(LS_GRP_CACHE, null);
    if (saved && Array.isArray(saved.groupements) && saved.groupements.length) {
      if (!Array.isArray(saved.bourse)) saved.bourse = [];
      _grpCache = saved;
      return _grpCache;
    }
    _grpCache = _defaultGrpDb();
    _lsSet(LS_GRP_CACHE, _grpCache);
    return _grpCache;
  }

  function saveGroupementsDb(db) {
    _grpCache = db || loadGroupementsDb();
    _lsSet(LS_GRP_CACHE, _grpCache);
    return _grpCache;
  }

  function getMyGroupement(db) {
    const store = db || loadGroupementsDb();
    const u = _user();
    let g = (store.groupements || []).find(x => (x.members || []).some(m => _sameUser(m.user, u)));
    if (!g) {
      const rememberedId = _lsGet(LS_GRP_USER_PREFIX + _userKey(), null);
      if (rememberedId) {
        g = (store.groupements || []).find(x => x.id === rememberedId) || null;
      }
    }
    return g || null;
  }

  function _rememberMyGrp(gid) {
    _lsSet(LS_GRP_USER_PREFIX + _userKey(), gid || null);
  }

  function _applyServerPayload(data) {
    if (!data || typeof data !== "object") return;
    const db = loadGroupementsDb();
    if (Array.isArray(data.groupements)) db.groupements = data.groupements;
    if (Array.isArray(data.bourse)) db.bourse = data.bourse;
    if (Array.isArray(data.listings)) db.bourse = data.listings;
    if (data.groupement && data.groupement.id) {
      const idx = db.groupements.findIndex(x => x.id === data.groupement.id);
      if (idx >= 0) db.groupements[idx] = data.groupement;
      else db.groupements.unshift(data.groupement);
    }
    if (data.listing && data.listing.id && !data.taxAmount && !data.canceledId) {
      const idx = db.bourse.findIndex(x => x.id === data.listing.id);
      if (idx >= 0) db.bourse[idx] = data.listing;
      else db.bourse.unshift(data.listing);
    }
    db.synced = true;
    saveGroupementsDb(db);
    const myG = getMyGroupement(db);
    _rememberMyGrp(myG ? myG.id : null);
  }

  async function _apiFetch(method, path, body) {
    try {
      if (typeof fetch !== "function") return null;
      if (typeof window !== "undefined" && window.location && window.location.protocol === "file:") return null;
      const headers = { "Content-Type": "application/json" };
      const tok = _accToken();
      if (tok) headers["X-Account-Token"] = tok;
      const opts = { method, headers };
      if (body && method !== "GET") opts.body = JSON.stringify(body);
      const r = await fetch("/api/groupements" + path, opts);
      let data = {};
      try { data = await r.json(); } catch (e) {}
      return { ok: r.ok, status: r.status, data };
    } catch (e) {
      return null;
    }
  }

  async function refreshGroupementsFromServer() {
    const r = await _apiFetch("GET", "?user=" + encodeURIComponent(_user()));
    if (r && r.ok && r.data) {
      _applyServerPayload(r.data);
      if (typeof draw === "function") draw();
      return { ok: true, db: loadGroupementsDb() };
    }
    return { ok: false, offline: true, db: loadGroupementsDb() };
  }

  function _removeUserLocal(db, username) {
    (db.groupements || []).forEach(g => {
      g.members = (g.members || []).filter(m => !_sameUser(m.user, username));
      g.sharedVehicles = (g.sharedVehicles || []).filter(sv => !_sameUser(sv.owner, username));
      if (_sameUser(g.leader, username) && g.members.length) {
        g.leader = g.members[0].user;
        g.members[0].role = "chef";
      }
    });
  }

  function createGroupement(opts) {
    opts = opts || {};
    const name = String(opts.name || "").trim();
    if (name.length < 3) return { ok: false, error: "Le nom du groupement doit contenir au moins 3 caractères." };
    const db = loadGroupementsDb();
    if ((db.groupements || []).some(g => _sameUser(g.name, name))) {
      return { ok: false, error: "Un groupement porte déjà ce nom." };
    }
    const u = _user();
    const dept = String(opts.dept || _dept()).slice(0, 6);
    const motto = String(opts.motto || "Solidarité & Coordination Inter-Centres").trim().slice(0, 160);
    _removeUserLocal(db, u);
    const g = {
      id: "grp-" + Date.now().toString(36),
      name,
      dept,
      motto,
      leader: u,
      createdAt: Date.now(),
      xp: 0,
      level: 1,
      members: [{ user: u, role: "chef", dept, joinedAt: Date.now(), points: 0 }],
      missions: [],
      sharedVehicles: []
    };
    db.groupements.unshift(g);
    saveGroupementsDb(db);
    _rememberMyGrp(g.id);
    if (typeof logEv === "function") logEv(`🤝 Groupement créé : « ${name} » (Chef : ${u})`, "ok", "p2");
    _apiFetch("POST", "", { user: u, name, dept, motto }).then(res => {
      if (res && res.ok && res.data && res.data.groupement) {
        db.groupements = db.groupements.filter(x => x.id !== g.id);
        _applyServerPayload(res.data);
        if (typeof draw === "function") draw();
      }
    });
    if (typeof draw === "function") draw();
    return { ok: true, groupement: g };
  }

  function joinGroupement(gid) {
    const db = loadGroupementsDb();
    const g = (db.groupements || []).find(x => x.id === gid);
    if (!g) return { ok: false, error: "Groupement introuvable." };
    const u = _user();
    if (!(g.members || []).some(m => _sameUser(m.user, u))) {
      _removeUserLocal(db, u);
      g.members = g.members || [];
      g.members.push({ user: u, role: "membre", dept: _dept(), joinedAt: Date.now(), points: 0 });
    }
    saveGroupementsDb(db);
    _rememberMyGrp(g.id);
    if (typeof logEv === "function") logEv(`🤝 Vous avez rejoint le groupement « ${g.name} » !`, "ok", "p2");
    _apiFetch("POST", "/" + encodeURIComponent(gid) + "/join", { user: u, dept: _dept() }).then(res => {
      if (res && res.ok && res.data) { _applyServerPayload(res.data); if (typeof draw === "function") draw(); }
    });
    if (typeof draw === "function") draw();
    return { ok: true, groupement: g };
  }

  function leaveGroupement(gid) {
    const db = loadGroupementsDb();
    const g = (db.groupements || []).find(x => x.id === gid) || getMyGroupement(db);
    if (!g) return { ok: false, error: "Aucun groupement rejoint." };
    const u = _user();
    _removeUserLocal(db, u);
    saveGroupementsDb(db);
    _rememberMyGrp(null);
    if (typeof logEv === "function") logEv(`🚪 Vous avez quitté le groupement « ${g.name} ».`, "info");
    _apiFetch("POST", "/" + encodeURIComponent(g.id) + "/leave", { user: u }).then(res => {
      if (res && res.ok) refreshGroupementsFromServer();
    });
    if (typeof draw === "function") draw();
    return { ok: true };
  }

  function startGroupementMission(gid, opts) {
    opts = opts || {};
    const db = loadGroupementsDb();
    const g = gid ? db.groupements.find(x => x.id === gid) : getMyGroupement(db);
    if (!g) return { ok: false, error: "Rejoignez d'abord un groupement." };
    const u = _user();
    if (!(g.members || []).some(m => _sameUser(m.user, u))) {
      return { ok: false, error: "Vous devez être membre de ce groupement." };
    }
    if (g._lastMissionStartAt && (Date.now() - g._lastMissionStartAt) < 300000) {
      return { ok: false, error: "Patientez 5 minutes entre deux missions coopératives." };
    }
    g._lastMissionStartAt = Date.now();
    const m = {
      id: "mis-" + Date.now().toString(36),
      title: String(opts.title || "Plan Orsec Coopératif Multi-Vagues").trim(),
      kind: opts.kind || "renfort_interdepartemental",
      starter: u,
      createdAt: Date.now(),
      totalWaves: Math.max(1, Math.min(5, Number(opts.waves) || 3)),
      currentWave: 1,
      status: "active",
      requiredPower: Math.max(2, Number(opts.requiredPower) || 6),
      currentPower: 0,
      rewardBudget: Math.max(2000, Number(opts.rewardBudget) || 30000),
      rewardXp: Math.max(50, Number(opts.rewardXp) || 250),
      commitments: []
    };
    g.missions = [m].concat(g.missions || []).slice(0, 20);
    saveGroupementsDb(db);
    if (typeof logEv === "function") logEv(`🌊 Mission coopérative lancée (${g.name}) : ${m.title} (${m.totalWaves} vagues)`, "ok", "p1");
    _apiFetch("POST", "/" + encodeURIComponent(g.id) + "/missions/start", {
      user: u, title: m.title, kind: m.kind, waves: m.totalWaves, requiredPower: m.requiredPower, rewardBudget: m.rewardBudget
    }).then(res => {
      if (res && res.ok && res.data) { _applyServerPayload(res.data); if (typeof draw === "function") draw(); }
    });
    if (typeof draw === "function") draw();
    return { ok: true, mission: m, groupement: g };
  }

  function commitToGroupementMission(gid, mid, vehicleSpec) {
    const db = loadGroupementsDb();
    const g = gid ? db.groupements.find(x => x.id === gid) : getMyGroupement(db);
    if (!g) return { ok: false, error: "Groupement introuvable." };
    const m = (g.missions || []).find(x => x.id === mid);
    if (!m) return { ok: false, error: "Mission introuvable." };
    if (m.status === "completed") return { ok: false, error: "Mission déjà achevée." };
    const u = _user();
    if (!(g.members || []).some(x => _sameUser(x.user, u))) return { ok: false, error: "Membre requis." };
    if ((m.commitments || []).some(c => c && c.wave === m.currentWave && _sameUser(c.user, u))) {
      return { ok: false, error: "Vous avez déjà engagé un moyen sur cette vague." };
    }

    const nowTs = Date.now();
    let unitObj = null;
    if (vehicleSpec && vehicleSpec.unitId && typeof G !== "undefined" && Array.isArray(G.units)) {
      unitObj = G.units.find(x => x && String(x.id) === String(vehicleSpec.unitId));
      if (!unitObj || unitObj.status !== 2 || unitObj.mission || unitObj.brokenDown || (unitObj._coopLockedUntil && nowTs < unitObj._coopLockedUntil)) {
        return { ok: false, error: "Ce véhicule n'est pas disponible." };
      }
    } else if (typeof G !== "undefined" && Array.isArray(G.units) && G.units.length) {
      const wantType = vehicleSpec && vehicleSpec.type;
      unitObj = G.units.find(x => x && (!wantType || x.t === wantType) && x.status === 2 && !x.mission && !x.brokenDown && !(x._coopLockedUntil && nowTs < x._coopLockedUntil))
        || G.units.find(x => x && x.status === 2 && !x.mission && !x.brokenDown && !(x._coopLockedUntil && nowTs < x._coopLockedUntil));
      if (!unitObj && !vehicleSpec) {
        return { ok: false, error: "Aucun véhicule disponible à engager." };
      }
    }
    if (unitObj) unitObj._coopLockedUntil = nowTs + 300000;
    const vType = (vehicleSpec && vehicleSpec.type) || (unitObj && unitObj.t) || "FPT";
    const vName = (vehicleSpec && vehicleSpec.name) || (unitObj && unitObj.name) || (vType + " Engagé");
    const power = Math.max(1, Math.min(10, Number((vehicleSpec && vehicleSpec.power) || 2)));

    m.commitments = m.commitments || [];
    m.commitments.push({ user: u, vehicleType: vType, vehicleName: vName, power, wave: m.currentWave, at: Date.now() });
    m.currentPower = (m.currentPower || 0) + power;
    let completed = false;
    if (m.currentPower >= m.requiredPower) {
      if (m.currentWave < m.totalWaves) {
        m.currentWave += 1;
        m.currentPower = 0;
        if (typeof logEv === "function") logEv(`🌊 Vague ${m.currentWave - 1} validée sur « ${m.title} » ! Passage à la vague ${m.currentWave}/${m.totalWaves}.`, "ok", "p2");
      } else {
        m.status = "completed";
        m.completedAt = Date.now();
        completed = true;
        g.xp = (g.xp || 0) + (m.rewardXp || 250);
        g.level = 1 + Math.floor(g.xp / 500);
        const shareReward = Math.round((m.rewardBudget || 30000) / Math.max(1, (g.members || []).length));
        _award(shareReward, `Mission coopérative « ${m.title} »`);
        if (typeof addScore === "function") addScore(80, `Mission coopérative (${m.title})`);
        passTrackEvent("coop_mission", 1);
        _toast("Mission coopérative réussie !", `${m.title} · Part de prime : +${_fmtEur(shareReward)}`, "🤝");
        if (typeof logEv === "function") logEv(`🏆 Mission coopérative « ${m.title} » terminée ! Prime versée : +${_fmtEur(shareReward)}`, "ok", "p1");
      }
    }
    saveGroupementsDb(db);
    _apiFetch("POST", `/${encodeURIComponent(g.id)}/missions/${encodeURIComponent(mid)}/commit`, {
      user: u, vehicleType: vType, vehicleName: vName, power
    }).then(res => {
      if (res && res.ok && res.data) { _applyServerPayload(res.data); if (typeof draw === "function") draw(); }
    });
    if (typeof draw === "function") draw();
    return { ok: true, mission: m, completed };
  }

  function shareVehicleModeOps(unitId) {
    const db = loadGroupementsDb();
    const g = getMyGroupement(db);
    if (!g) return { ok: false, error: "Rejoignez d'abord un groupement pour partager un véhicule." };
    const u = _user();
    const unit = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.find(x => x && String(x.id) === String(unitId))
      : null;
    if (!unit) return { ok: false, error: "Véhicule introuvable dans votre flotte." };
    g.sharedVehicles = (g.sharedVehicles || []).filter(sv => !( _sameUser(sv.owner, u) && String(sv.vehicleId) === String(unit.id) ));
    const sv = {
      id: "ops-" + Date.now().toString(36),
      vehicleId: String(unit.id),
      type: unit.t,
      name: unit.name,
      owner: u,
      dept: unit.dept || _dept(),
      sharedAt: Date.now()
    };
    g.sharedVehicles.unshift(sv);
    unit.sharedInGroupement = g.id;
    saveGroupementsDb(db);
    if (typeof logEv === "function") logEv(`🔄 Mode Opérations : ${unit.name} partagé au groupement « ${g.name} » (sans délai de trajet)`, "ok", "p2");
    _apiFetch("POST", `/${encodeURIComponent(g.id)}/ops/share`, {
      user: u, vehicleId: sv.vehicleId, type: sv.type, name: sv.name, dept: sv.dept
    }).then(res => {
      if (res && res.ok && res.data) { _applyServerPayload(res.data); if (typeof draw === "function") draw(); }
    });
    if (typeof draw === "function") draw();
    return { ok: true, sharedVehicle: sv };
  }

  function unshareVehicleModeOps(svId) {
    const db = loadGroupementsDb();
    const g = getMyGroupement(db);
    if (!g) return { ok: false, error: "Aucun groupement actif." };
    const target = (g.sharedVehicles || []).find(sv => sv.id === svId || String(sv.vehicleId) === String(svId));
    g.sharedVehicles = (g.sharedVehicles || []).filter(sv => sv.id !== svId && String(sv.vehicleId) !== String(svId));
    if (target && typeof G !== "undefined" && Array.isArray(G.units)) {
      const u = G.units.find(x => x && String(x.id) === String(target.vehicleId));
      if (u) u.sharedInGroupement = null;
    }
    saveGroupementsDb(db);
    _apiFetch("POST", `/${encodeURIComponent(g.id)}/ops/unshare`, { user: _user(), id: svId });
    if (typeof draw === "function") draw();
    return { ok: true };
  }

  function deploySharedGroupementVehicle(svId, intId) {
    const db = loadGroupementsDb();
    const g = getMyGroupement(db);
    if (!g) return { ok: false, error: "Rejoignez un groupement pour mobiliser un engin mutualisé." };
    const sv = (g.sharedVehicles || []).find(x => x.id === svId);
    if (!sv) return { ok: false, error: "Moyen mutualisé introuvable." };
    if (typeof G === "undefined" || !Array.isArray(G.ints)) return { ok: false, error: "Partie inactive." };
    const it = intId ? G.ints.find(x => x && String(x.id) === String(intId) && !x.closed) : G.ints.find(x => x && !x.closed);
    if (!it) return { ok: false, error: "Aucune intervention ouverte pour engager ce moyen mutualisé." };
    if (Array.isArray(G.units) && G.units.some(x => x && x.groupementBorrowed && x.sharedVehicleId === sv.id && x.mission && !x.mission.closed && x.phase !== "back")) {
      return { ok: false, error: "Ce moyen mutualisé est déjà déployé sur une intervention." };
    }

    const meta = (typeof TYPES !== "undefined" && TYPES[sv.type]) || (typeof VEH_META !== "undefined" && VEH_META[sv.type]) || { n: sv.type, c: "#3b82f6", cat: "pompiers", spd: 1.0 };
    const tempId = "GRPOPS_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    const pos = it.pos ? it.pos.slice() : [49.18, -0.37];
    const nowTs = Date.now();
    const isAir = (typeof window !== "undefined" && Array.isArray(window.AIR_TYPES)) ? window.AIR_TYPES.includes(sv.type) : false;
    const isSea = (typeof window !== "undefined" && Array.isArray(window.SEA_TYPES)) ? window.SEA_TYPES.includes(sv.type) : false;
    const u = {
      id: tempId,
      sharedVehicleId: sv.id,
      name: `${sv.name} [Grp ${g.dept}]`,
      t: sv.type,
      st: "Groupement · " + sv.owner,
      stId: "grp_ops",
      dept: sv.dept || g.dept,
      cat: meta.cat || "pompiers",
      c: meta.c || "#3b82f6",
      spd: meta.spd || 1.0,
      air: isAir,
      sea: isSea,
      status: 4,
      phase: "scene",
      mission: it,
      pos: pos.slice(),
      homePos: pos.slice(),
      sceneAt: nowTs,
      sceneDur: (typeof sceneDurationRealSec === "function" ? sceneDurationRealSec({ t: sv.type }) : 20) * 1000,
      reportAt: 0,
      arrAt: nowTs,
      onSceneSince: nowTs,
      waterCap: 0,
      waterLevel: 0,
      energy: 100,
      groupementBorrowed: true,
      noDelayModeOps: true
    };
    if (typeof initUnitWaterTank === "function") initUnitWaterTank(u, true);
    G.units.push(u);
    it.units = it.units || [];
    it.units.push(u);
    if (typeof ensureUnitOnMission === "function") {
      try { ensureUnitOnMission(u, it); } catch (e) {}
    }
    if (typeof addIntLog === "function") {
      addIntLog(it, `🤝 Mode Opérations : ${u.name} engagé directement sur zone (0 délai de trajet)`, "⚡");
    }
    if (typeof logEv === "function") logEv(`⚡ Mode Opérations : ${u.name} arrivé immédiatement sur #${it.id}`, "ok", "p1");
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    return { ok: true, unit: u, intervention: it };
  }

  function listVehicleOnBourse(unitIdOrSpec, priceArg) {
    const db = loadGroupementsDb();
    const g = getMyGroupement(db);
    const u = _user();
    let unit = null;
    if (typeof unitIdOrSpec === "string" || typeof unitIdOrSpec === "number") {
      unit = (typeof G !== "undefined" && Array.isArray(G.units))
        ? G.units.find(x => x && String(x.id) === String(unitIdOrSpec))
        : null;
    } else if (unitIdOrSpec && typeof unitIdOrSpec === "object") {
      unit = unitIdOrSpec;
    }
    if (!unit) return { ok: false, error: "Véhicule introuvable." };
    if (!unit.customBought) {
      return { ok: false, error: "Seuls les véhicules achetés dans votre flotte personnelle peuvent être mis en bourse." };
    }
    if (unit.mission || (unit.status != null && unit.status !== 2)) {
      return { ok: false, error: "Le véhicule doit être libre en caserne (Statut 2) pour être mis en bourse." };
    }
    const price = Math.max(1000, Math.round(Number(priceArg || (unit.boughtPrice ? unit.boughtPrice * 0.85 : 15000))));
    const savedSpec = {
      id: unit.id,
      t: unit.t,
      dept: unit.dept || _dept(),
      stId: unit.stId || unit.st || "caserne_1",
      st: unit.st || "Centre de secours",
      name: unit.name,
      homePos: Array.isArray(unit.homePos) ? unit.homePos.slice() : [49.18, -0.37],
      boughtPrice: unit.boughtPrice || price,
      boughtAt: unit.boughtAt || Date.now(),
      missionsDone: unit.missionsDone || 0
    };
    const listing = {
      id: "brs-" + Date.now().toString(36),
      seller: u,
      groupementId: g ? g.id : null,
      groupementName: g ? g.name : null,
      type: unit.t,
      name: unit.name,
      dept: unit.dept || _dept(),
      stName: unit.st || "Centre de secours",
      price,
      km: Math.round(unit.wearKm || (unit.missionsDone || 0) * 18 || 0),
      condition: Math.max(25, Math.round(unit.condition != null ? unit.condition : 95)),
      localUnitId: unit.id,
      spec: savedSpec,
      createdAt: Date.now()
    };
    db.bourse = db.bourse || [];
    db.bourse.unshift(listing);
    // Retirer le véhicule cédé de la flotte locale (et ses marqueurs carte éventuels)
    if (typeof G !== "undefined") {
      try {
        const mRef = (typeof window !== "undefined" && window.map) || (typeof map !== "undefined" ? map : null);
        if (mRef && typeof mRef.removeLayer === "function") {
          if (unit.mk) mRef.removeLayer(unit.mk);
          if (unit.routeLine) mRef.removeLayer(unit.routeLine);
          if (typeof unitMarkers !== "undefined" && unitMarkers && unitMarkers[unit.id]) { mRef.removeLayer(unitMarkers[unit.id]); delete unitMarkers[unit.id]; }
          if (typeof unitRouteLayers !== "undefined" && unitRouteLayers && unitRouteLayers[unit.id]) { mRef.removeLayer(unitRouteLayers[unit.id]); delete unitRouteLayers[unit.id]; }
        }
      } catch (_) {}
      G.units = (G.units || []).filter(x => x && String(x.id) !== String(unit.id));
      G.customUnits = (G.customUnits || []).filter(s => s && String(s.id) !== String(unit.id));
      if (typeof savePlayerFleetToAccount === "function") savePlayerFleetToAccount();
    }
    saveGroupementsDb(db);
    if (typeof logEv === "function") logEv(`🏛️ Bourse d'échanges : ${listing.name} proposé à ${_fmtEur(price)}`, "ok", "p2");
    _apiFetch("POST", "/bourse/list", {
      user: u, type: listing.type, name: listing.name, price: listing.price, dept: listing.dept, stName: listing.stName, km: listing.km, condition: listing.condition, groupementId: listing.groupementId
    }).then(res => {
      if (res && res.ok && res.data && res.data.listing) {
        db.bourse = db.bourse.filter(x => x.id !== listing.id);
        _applyServerPayload(res.data);
        if (typeof draw === "function") draw();
      }
    });
    if (typeof draw === "function") draw();
    return { ok: true, listing };
  }

  function buyBourseVehicle(listingId, stationKey) {
    const db = loadGroupementsDb();
    const idx = (db.bourse || []).findIndex(x => x.id === listingId);
    if (idx < 0) return { ok: false, error: "Offre introuvable sur la bourse." };
    const listing = db.bourse[idx];
    const buyer = _user();
    if (_sameUser(listing.seller, buyer)) return { ok: false, error: "Vous ne pouvez pas acheter votre propre véhicule." };
    const rawPrice = Number(listing.price);
    if (!Number.isFinite(rawPrice) || rawPrice < 500) return { ok: false, error: "Prix d'offre invalide." };

    const buyerGrp = getMyGroupement(db);
    const sameGroupement = !!(listing.groupementId && buyerGrp && listing.groupementId === buyerGrp.id);
    const taxRate = sameGroupement ? 0 : 0.10;
    const taxAmount = Math.round(rawPrice * taxRate);
    const totalCost = Math.round(rawPrice) + taxAmount;

    const currentMoney = (typeof G !== "undefined" && G) ? Number(G.money || 0) : 0;
    if (currentMoney < totalCost) {
      return { ok: false, error: `Budget insuffisant (${_fmtEur(currentMoney)} pour ${_fmtEur(totalCost)} TTC requis).` };
    }
    if (!_spend(totalCost, `Achat Bourse : ${listing.name} (taxe ${Math.round(taxRate * 100)} %)`)) {
      return { ok: false, error: "Paiement refusé." };
    }

    let station = null;
    if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS) && ALL_STATIONS.length) {
      station = (stationKey && ALL_STATIONS.find(s => s && (s.id === stationKey || s.rawId === stationKey || s.name === stationKey)))
        || ALL_STATIONS.find(s => s && !s.sea) || ALL_STATIONS[0];
    }
    let newId = 100000 + Math.floor(Date.now() % 800000) + Math.floor(Math.random() * 999);
    if (typeof G !== "undefined" && Array.isArray(G.units)) {
      while (G.units.some(x => x && x.id === newId)) newId++;
    }
    const spec = {
      id: newId,
      t: listing.type,
      dept: _dept(),
      stId: (station && (station.rawId || station.id)) || "caserne_1",
      st: (station && station.name) || "Centre Principal",
      name: listing.name,
      homePos: (station && station.pos ? station.pos.slice() : [49.18, -0.37]),
      boughtPrice: totalCost,
      boughtAt: Date.now(),
      missionsDone: 0
    };
    if (typeof G !== "undefined" && G) {
      G.customUnits = G.customUnits || [];
      G.customUnits.push(spec);
      let newUnit = null;
      if (typeof window !== "undefined" && typeof window.buildCustomUnitFromSpec === "function") {
        newUnit = window.buildCustomUnitFromSpec(spec);
      } else {
        const meta = (typeof TYPES !== "undefined" && TYPES[spec.t]) || (typeof VEH_META !== "undefined" && VEH_META[spec.t]) || { c: "#3b82f6", cat: "pompiers", spd: 1 };
        newUnit = {
          id: spec.id, t: spec.t, name: spec.name, st: spec.st, stId: spec.stId, dept: spec.dept,
          cat: meta.cat || "pompiers", c: meta.c || "#3b82f6", spd: meta.spd || 1,
          pos: spec.homePos.slice(), homePos: spec.homePos.slice(), status: 2, phase: "idle",
          customBought: true, boughtPrice: spec.boughtPrice, energy: 100
        };
      }
      if (newUnit) {
        if (typeof initUnitWaterTank === "function") initUnitWaterTank(newUnit, true);
        G.units.push(newUnit);
      }
      if (typeof savePlayerFleetToAccount === "function") savePlayerFleetToAccount();
    }
    db.bourse.splice(idx, 1);
    saveGroupementsDb(db);
    const taxMsg = sameGroupement ? "0 % interne au groupement" : `10 % externe (+${_fmtEur(taxAmount)})`;
    if (typeof logEv === "function") logEv(`🏛️ Véhicule acquis en Bourse : ${listing.name} pour ${_fmtEur(totalCost)} (${taxMsg})`, "ok", "p1");
    _apiFetch("POST", `/bourse/${encodeURIComponent(listingId)}/buy`, { user: buyer }).then(res => {
      if (res && !res.offline && !res.ok && [401, 404, 409].includes(res.status)) {
        _award(totalCost, `Remboursement Bourse (${listing.name} indisponible)`);
        if (typeof G !== "undefined" && G) {
          G.units = (G.units || []).filter(x => x && x.id !== newId);
          G.customUnits = (G.customUnits || []).filter(s => s && s.id !== newId);
          if (typeof savePlayerFleetToAccount === "function") savePlayerFleetToAccount();
        }
        if (typeof logEv === "function") logEv(`⚠️ Achat Bourse refusé par le serveur (${listing.name}) — montant remboursé.`, "warn");
        if (typeof draw === "function") draw();
      }
    });
    if (typeof draw === "function") draw();
    return { ok: true, listing, sameGroupement, taxRate, taxAmount, totalCost };
  }

  function cancelBourseListing(listingId) {
    const db = loadGroupementsDb();
    const l = (db.bourse || []).find(x => x.id === listingId);
    if (!l) return { ok: false, error: "Annonce introuvable." };
    if (!_sameUser(l.seller, _user())) return { ok: false, error: "Action réservée au vendeur." };
    db.bourse = (db.bourse || []).filter(x => x.id !== listingId);
    saveGroupementsDb(db);
    if (l.spec && typeof G !== "undefined" && G) {
      G.customUnits = G.customUnits || [];
      if (!G.customUnits.some(s => s && String(s.id) === String(l.spec.id))) {
        G.customUnits.push(Object.assign({}, l.spec));
      }
      if (typeof window !== "undefined" && typeof window.restoreCustomUnitsIntoFleet === "function") {
        window.restoreCustomUnitsIntoFleet(G.customUnits);
      } else if (typeof window !== "undefined" && typeof window.buildCustomUnitFromSpec === "function") {
        if (!Array.isArray(G.units)) G.units = [];
        if (!G.units.some(u => u && String(u.id) === String(l.spec.id))) G.units.push(window.buildCustomUnitFromSpec(l.spec));
      }
      if (typeof savePlayerFleetToAccount === "function") savePlayerFleetToAccount();
    }
    _apiFetch("POST", `/bourse/${encodeURIComponent(listingId)}/cancel`, { user: _user() });
    if (typeof draw === "function") draw();
    return { ok: true };
  }

  // -------------------------------------------------------------------------
  // C2. PASS OPÉRATIONS (10 PALIERS + QUÊTES QUOTIDIENNES & HEBDOMADAIRES)
  // -------------------------------------------------------------------------
  const PASS_TIERS = [
    { tier: 1, xp: 100, rewardEur: 2500, rewardPts: 20, label: "Dotation Initiale", icon: "🎖️" },
    { tier: 2, xp: 200, rewardEur: 3500, rewardPts: 25, label: "Prime Logistique", icon: "🧰" },
    { tier: 3, xp: 300, rewardEur: 4000, rewardPts: 40, label: "Insigne Régulation", icon: "📞" },
    { tier: 4, xp: 400, rewardEur: 5000, rewardPts: 45, label: "Prime Sécurité Routière", icon: "🚓" },
    { tier: 5, xp: 500, rewardEur: 6500, rewardPts: 60, label: "Galon COS", icon: "🪖" },
    { tier: 6, xp: 600, rewardEur: 7500, rewardPts: 70, label: "Subvention Atelier", icon: "🔧" },
    { tier: 7, xp: 700, rewardEur: 8500, rewardPts: 80, label: "Médaille Maritime & NRBC", icon: "⚓" },
    { tier: 8, xp: 800, rewardEur: 10000, rewardPts: 95, label: "Renfort Inter-SDIS", icon: "🚒" },
    { tier: 9, xp: 900, rewardEur: 12000, rewardPts: 110, label: "Prime Vigilance ICM", icon: "⛈️" },
    { tier: 10, xp: 1000, rewardEur: 18000, rewardPts: 200, label: "Commandeur Alertes Spéciales", icon: "🏆" }
  ];

  function _dayKey() {
    const d = new Date();
    return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
  }

  function _weekKey() {
    const d = new Date();
    const jan1 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const wk = Math.ceil((((d - jan1) / 86400000) + jan1.getUTCDay() + 1) / 7);
    return d.getUTCFullYear() + "-W" + String(wk).padStart(2, "0");
  }

  function _defaultQuests() {
    return {
      dailyKey: _dayKey(),
      weeklyKey: _weekKey(),
      daily: [
        { id: "dq_close", label: "Clôturer 5 interventions", event: "int_closed", target: 5, progress: 0, xp: 60, done: false },
        { id: "dq_med", label: "Prendre en charge 4 victimes", event: "victim_treated", target: 4, progress: 0, xp: 50, done: false },
        { id: "dq_fire", label: "Maîtriser 2 incendies", event: "fire_extinguished", target: 2, progress: 0, xp: 70, done: false }
      ],
      weekly: [
        { id: "wq_close", label: "Clôturer 20 interventions cette semaine", event: "int_closed", target: 20, progress: 0, xp: 180, done: false },
        { id: "wq_icm", label: "Résoudre 2 vagues météo ICM", event: "icm_wave", target: 2, progress: 0, xp: 200, done: false },
        { id: "wq_story", label: "Valider 3 étapes du Mode Histoire", event: "story_stage", target: 3, progress: 0, xp: 220, done: false }
      ]
    };
  }

  function loadPassState() {
    const key = LS_PASS_PREFIX + _userKey();
    let st = (typeof G !== "undefined" && G && G.passOps) ? G.passOps : _lsGet(key, null);
    if (!st || typeof st !== "object") {
      st = Object.assign({ xp: 0, claimedTiers: [], events: {} }, _defaultQuests());
    }
    const def = _defaultQuests();
    if (st.dailyKey !== def.dailyKey || !Array.isArray(st.daily) || st.daily.length < 3) {
      st.dailyKey = def.dailyKey;
      st.daily = def.daily;
    }
    if (st.weeklyKey !== def.weeklyKey || !Array.isArray(st.weekly) || st.weekly.length < 3) {
      st.weeklyKey = def.weeklyKey;
      st.weekly = def.weekly;
    }
    if (!Array.isArray(st.claimedTiers)) st.claimedTiers = [];
    if (!st.events) st.events = {};
    st.xp = Math.max(0, Number(st.xp) || 0);
    if (typeof G !== "undefined" && G) G.passOps = st;
    return st;
  }

  function savePassState(st) {
    const s = st || loadPassState();
    if (typeof G !== "undefined" && G) G.passOps = s;
    _lsSet(LS_PASS_PREFIX + _userKey(), s);
    return s;
  }

  function getPassUnlockedTier(st) {
    const s = st || loadPassState();
    let unlocked = 0;
    PASS_TIERS.forEach(t => { if (s.xp >= t.xp) unlocked = t.tier; });
    return unlocked;
  }

  function passTrackEvent(eventType, amount) {
    if (!eventType) return null;
    const inc = Math.max(1, Math.round(Number(amount) || 1));
    const st = loadPassState();
    st.events[eventType] = (st.events[eventType] || 0) + inc;

    const baseXpMap = {
      int_closed: 35,
      fire_extinguished: 25,
      victim_treated: 15,
      icm_wave: 90,
      story_stage: 75,
      story_complete: 150,
      coop_mission: 110,
      station_spec: 50
    };
    let xpEarned = (baseXpMap[eventType] || 20) * inc;

    [].concat(st.daily || [], st.weekly || []).forEach(q => {
      if (!q || q.done || q.event !== eventType) return;
      q.progress = Math.min(q.target, (q.progress || 0) + inc);
      if (q.progress >= q.target) {
        q.done = true;
        xpEarned += (q.xp || 50);
        if (typeof logEv === "function") logEv(`🎫 Quête Pass Opérations accomplie : ${q.label} (+${q.xp} XP)`, "ok", "p2");
      }
    });

    const prevTier = getPassUnlockedTier(st);
    st.xp += xpEarned;
    const newTier = getPassUnlockedTier(st);
    if (newTier > prevTier) {
      _toast("Pass Opérations", `Palier ${newTier} débloqué ! Récupérez votre récompense.`, "🎫");
      if (typeof logEv === "function") logEv(`🎫 Pass Opérations : Palier ${newTier}/10 débloqué !`, "ok", "p1");
    }
    savePassState(st);
    return { xpEarned, tier: newTier, state: st };
  }

  function claimPassTierReward(tierNum) {
    const tNum = Math.round(Number(tierNum) || 0);
    const tier = PASS_TIERS.find(t => t.tier === tNum);
    if (!tier) return { ok: false, error: "Palier introuvable." };
    const st = loadPassState();
    if (st.xp < tier.xp) return { ok: false, error: `XP insuffisante (${st.xp}/${tier.xp} XP requises).` };
    if (st.claimedTiers.includes(tNum)) return { ok: false, error: "Récompense déjà récupérée." };
    st.claimedTiers.push(tNum);
    savePassState(st);
    _award(tier.rewardEur, `Pass Opérations Palier ${tNum} (${tier.label})`);
    if (typeof addScore === "function" && tier.rewardPts) addScore(tier.rewardPts, `Pass Palier ${tNum}`);
    _toast("Récompense Pass récupérée !", `${tier.icon} Palier ${tNum} : +${_fmtEur(tier.rewardEur)} · +${tier.rewardPts} pts`, "🎁");
    if (typeof logEv === "function") logEv(`🎁 Pass Palier ${tNum} (${tier.label}) réclamé : +${_fmtEur(tier.rewardEur)}`, "ok", "p1");
    if (typeof draw === "function") draw();
    return { ok: true, tier, state: st };
  }

  // -------------------------------------------------------------------------
  // C3. MODE HISTOIRE (5 CAMPAGNES SCÉNARISÉES DE 3 ÉTAPES)
  // -------------------------------------------------------------------------
  const STORY_CAMPAIGNS = [
    {
      id: "tempete_manche",
      title: "Tempête sur le Littoral : Opération Borée",
      icon: "🌪️",
      theme: "Météo extrême & ruptures de réseaux",
      rewardEur: 12000,
      rewardPts: 150,
      stages: [
        {
          title: "Étape 1 : Chutes d'arbres & lignes sectionnées",
          kws: ["electrique", "arbre"],
          zone: "littoral",
          addrHint: "Route Côtière / Front de mer",
          buildingType: "voie_publique",
          desc: "Dégagez les axes côtiers critiques et sécurisez les câbles sous tension.",
          briefing: "CODIS / Enedis : de violentes rafales littorales viennent de coucher des arbres sur une ligne électrique haute tension près du front de mer. Chaussée bloquée et câbles au sol !"
        },
        {
          title: "Étape 2 : Carambolage sur axe saturé",
          kws: ["avp_voie_rapide", "avp_desincarceration", "avp"],
          zone: "motorway",
          addrHint: "Axe rapide / Autoroute",
          buildingType: "voie_publique",
          desc: "Chaîne de commandement et prise en charge multi-victimes.",
          briefing: "Plusieurs véhicules impliqués dans un carambolage sur l'axe rapide sous de fortes bourrasques. Plusieurs blessés signalés sur la chaussée !"
        },
        {
          title: "Étape 3 : Sauvetage côtier par forte houle",
          kws: ["sauvetage_mer", "embarcation_derive_lac", "noyade"],
          zone: "maritime",
          addrHint: "Zone côtière / Au large",
          desc: "Engagement nautique & aéromobile en coordination.",
          briefing: "CROSS / Veille littorale : une embarcation est en détresse dans la houle au large et l'équipage demande un sauvetage immédiat !"
        }
      ]
    },
    {
      id: "nrbc_portuaire",
      title: "Protocole Seveso : Alerte Chimique Portuaire",
      icon: "☣️",
      theme: "Risques Technologiques & NRBC",
      rewardEur: 15000,
      rewardPts: 180,
      stages: [
        {
          title: "Étape 1 : Fuite suspecte en zone industrielle",
          kws: ["gaz", "gaz_odeur", "intoxication_co"],
          zone: "port",
          addrHint: "Quai de la Zone Portuaire & Industrielle",
          buildingType: "entreprise",
          desc: "Périmètre de sécurité et relevés gaz / NRBC.",
          briefing: "Site industriel portuaire : forte odeur et fuite de gaz sur une canalisation haute pression près des quais. Périmètre d'évacuation demandé !"
        },
        {
          title: "Étape 2 : Embrasement de cuve & panache toxique",
          kws: ["feu_industriel", "incendie_immeuble", "incendie"],
          zone: "port",
          addrHint: "Dépôt d'hydrocarbures · Bassin Portuaire",
          buildingType: "entreprise",
          desc: "Attaque incendie lourde + alimentation CCGC.",
          briefing: "Embrasement généralisé d'un entrepôt / cuve sur la zone portuaire avec important panache toxique. Engins mousse et grande puissance requis !"
        },
        {
          title: "Étape 3 : Décontamination & évacuation PMA",
          kws: ["detresse_resp", "brulure", "malaise"],
          zone: "port",
          addrHint: "Terminal Portuaire — Poste d'accueil",
          desc: "Tri X-A-B-C-D-E et orientation RMED.",
          briefing: "Plusieurs intervenants exposés aux fumées toxiques présentent une détresse respiratoire aiguë sur le terminal portuaire."
        }
      ]
    },
    {
      id: "canal_securite",
      title: "Plan Orsec Manche : Opération Haute Mer",
      icon: "⚓",
      theme: "Secours Maritime & Sauvetage en Mer",
      rewardEur: 14000,
      rewardPts: 165,
      stages: [
        {
          title: "Étape 1 : Embarcation en avarie & homme à la mer",
          kws: ["sauvetage_mer", "embarcation_derive_lac", "noyade"],
          zone: "maritime",
          addrHint: "Large des côtes",
          desc: "Déclenchement vedette SNSM / DRAGON.",
          briefing: "Mayday VHF canal 16 : plaisancier tombé à la mer depuis une embarcation en avarie de propulsion au large !"
        },
        {
          title: "Étape 2 : Début d'incendie sur navire marchand",
          kws: ["navire_detresse", "sauvetage_mer", "incendie"],
          zone: "maritime",
          addrHint: "Chenal maritime / Au large",
          desc: "Action Bateau-Pompe & relève équipes.",
          briefing: "Alerte CROSS : incendie déclaré en salle des machines sur un navire en mer, voie d'eau signalée, équipage en péril."
        },
        {
          title: "Étape 3 : Confinement hydrocarbures POLMAR",
          kws: ["pollution_maritime", "hydro"],
          zone: "maritime",
          addrHint: "Zone maritime — Nappe d'hydrocarbures",
          desc: "Dépollution POLMAR & surveillance littoral.",
          briefing: "Nappe d'hydrocarbures repérée en dérive vers les plages : engagement POLMAR / GMAR / moyens anti-pollution nécessaire."
        }
      ]
    },
    {
      id: "cyber_hopital",
      title: "Blackout Réseau : Crise Transmissions & Zones Blanches",
      icon: "📡",
      theme: "Transmissions VSAT & Transferts RMED",
      rewardEur: 13500,
      rewardPts: 160,
      stages: [
        {
          title: "Étape 1 : Détresse respiratoire en secteur isolé",
          kws: ["detresse_resp", "thorax", "malaise"],
          zone: "rural",
          addrHint: "Route Départementale — Lieu-dit isolé",
          desc: "Régulation médicale et évacuation vers SAUV/REA.",
          briefing: "Appel d'urgence depuis un secteur rural isolé : patient en détresse respiratoire sévère nécessitant médicalisation rapide."
        },
        {
          title: "Étape 2 : Rupture relais radio en zone rurale (Zone Blanche)",
          kws: ["avp_desincarceration", "avp"],
          zone: "rural",
          forceDeadZone: true,
          addrHint: "Route Départementale — Secteur hors couverture",
          buildingType: "voie_publique",
          desc: "Déployez VSAT/rSAT/VPC pour lever la zone blanche !",
          briefing: "Accident grave avec victime incarcérée dans une zone sans couverture radio : engagez un relais VSAT / rSAT / VPC en plus des secours !"
        },
        {
          title: "Étape 3 : Sinistre électrique en établissement sensible",
          kws: ["incendie_immeuble", "electrique", "incendie"],
          zone: "urban",
          addrHint: "Avenue des Services Publics",
          buildingType: "erp",
          desc: "Soutien logistique et relève d'équipes.",
          briefing: "Départ d'incendie sur un poste électrique d'un établissement recevant du public avec évacuation en cours."
        }
      ]
    },
    {
      id: "grand_rassemblement",
      title: "Dispositif Grande Envergure : Sécurisation & Hostiles",
      icon: "🛡️",
      theme: "Ordre Public, COS & Prise en Charge Multiple",
      rewardEur: 16000,
      rewardPts: 200,
      stages: [
        {
          title: "Étape 1 : Rixe urbaine & zone hostile",
          kws: ["rixe", "vol_violence"],
          zone: "urban",
          addrHint: "Place du Centre-Ville",
          buildingType: "voie_publique",
          desc: "Dégagement FDO obligatoire avant intervention sanitaire.",
          briefing: "Rixe violente impliquant plusieurs individus près de la fan-zone : sécurisation Forces de l'Ordre prioritaire avant accès secours !"
        },
        {
          title: "Étape 2 : Mouvement de foule & malaises multiples",
          kws: ["trouble_ordre_public", "malaise"],
          zone: "urban",
          addrHint: "Esplanade du Parc des Expositions",
          buildingType: "erp",
          desc: "Activation VLCG/VLDSM pour le bonus COS +20 %.",
          briefing: "Mouvement de foule important sur le site du rassemblement avec plusieurs personnes blessées ou prises de malaise."
        },
        {
          title: "Étape 3 : Crise majeure sous commandement unifié",
          kws: ["effondrement", "avp_bus", "brulure", "incendie_immeuble"],
          zone: "urban",
          addrHint: "Boulevard Principal — Secteur Événementiel",
          desc: "Coordination globale COS + services hospitaliers.",
          briefing: "Effondrement d'une tribune / structure sur le secteur événementiel avec victimes potentielles sous décombres : coordination COS requise !"
        }
      ]
    }
  ];

  function getStoryState() {
    const key = LS_STORY_PREFIX + _userKey();
    let st = (typeof G !== "undefined" && G && G.storyState) ? G.storyState : _lsGet(key, null);
    if (!st || typeof st !== "object") st = { campaigns: {}, activeCampaignId: null };
    if (!st.campaigns) st.campaigns = {};
    if (typeof G !== "undefined" && G) G.storyState = st;
    return st;
  }

  function saveStoryState(st) {
    const s = st || getStoryState();
    if (typeof G !== "undefined" && G) G.storyState = s;
    _lsSet(LS_STORY_PREFIX + _userKey(), s);
    return s;
  }

  function _pickStageKw(stage) {
    const coastal = (typeof IS_COASTAL_DEPT === "undefined") ? true : !!IS_COASTAL_DEPT;
    const maritimeOnly = new Set(["sauvetage_mer", "navire_detresse", "pollution_maritime"]);
    if (typeof KW_BY_ID !== "undefined" && KW_BY_ID) {
      for (const kid of (stage.kws || [])) {
        if (!coastal && maritimeOnly.has(kid)) continue;
        if (KW_BY_ID[kid]) return KW_BY_ID[kid];
      }
      const vals = Object.values(KW_BY_ID);
      if (vals.length) return vals[0];
    }
    return { id: (stage.kws && stage.kws[0]) || "incendie", l: stage.title, pr: 2, n: { FPT: 1, VSAV: 1 } };
  }

  function _pickStoryLocation(stage, kwObj, stageIdx) {
    const realComms = (typeof REAL_COMMUNES !== "undefined" && Array.isArray(REAL_COMMUNES) && REAL_COMMUNES.length)
      ? REAL_COMMUNES
      : (typeof COMMUNES !== "undefined" ? Object.keys(COMMUNES) : ["Caen"]);
    const zone = stage.zone || "urban";
    const coastal = (typeof IS_COASTAL_DEPT === "undefined") ? true : !!IS_COASTAL_DEPT;
    const merSpots = (typeof WATER_SPOTS !== "undefined" && Array.isArray(WATER_SPOTS))
      ? WATER_SPOTS.filter(w => w && w.type === "mer")
      : [];
    const allWater = (typeof WATER_SPOTS !== "undefined" && Array.isArray(WATER_SPOTS)) ? WATER_SPOTS : [];
    const seaSpots = (coastal && typeof MARITIME_SPOTS !== "undefined" && Array.isArray(MARITIME_SPOTS)) ? MARITIME_SPOTS : [];
    const mwaySpots = (typeof MOTORWAY_SPOTS !== "undefined" && Array.isArray(MOTORWAY_SPOTS)) ? MOTORWAY_SPOTS : [];

    let comm = realComms[0] || "Caen";
    let pos = null;
    let addr = stage.addrHint || "Voie publique";
    let motorwaySpot = null;
    let maritimeSpot = null;
    let waterSpot = null;

    if (zone === "motorway" && mwaySpots.length) {
      motorwaySpot = mwaySpots[stageIdx % mwaySpots.length];
      comm = motorwaySpot.commune || comm;
      pos = Array.isArray(motorwaySpot.pos) ? motorwaySpot.pos.slice() : null;
      addr = motorwaySpot.axis || motorwaySpot.addr || stage.addrHint || "Axe rapide";
    } else if (zone === "maritime" && seaSpots.length) {
      maritimeSpot = seaSpots[stageIdx % seaSpots.length];
      comm = maritimeSpot.commune || comm;
      pos = Array.isArray(maritimeSpot.pos) ? maritimeSpot.pos.slice() : null;
      addr = maritimeSpot.zone || maritimeSpot.addr || stage.addrHint || "Zone maritime";
    } else if ((zone === "maritime" || zone === "littoral" || zone === "port") && (merSpots.length || seaSpots.length)) {
      const refList = merSpots.length ? merSpots : seaSpots;
      const ref = refList[stageIdx % refList.length];
      comm = ref.commune || comm;
      // Pour littoral/port : placer l'intervention a terre dans la commune cotiere (pas en pleine mer ni dans le chef-lieu interieur)
      if (zone === "maritime") {
        waterSpot = ref;
        pos = Array.isArray(ref.pos) ? ref.pos.slice() : null;
      } else {
        pos = (typeof COMMUNES !== "undefined" && COMMUNES[comm]) ? COMMUNES[comm].slice() : (Array.isArray(ref.pos) ? ref.pos.slice() : null);
      }
      addr = ref.addr || stage.addrHint || "Boulevard Maritime";
    } else if (zone === "maritime" && allWater.length) {
      waterSpot = allWater[stageIdx % allWater.length];
      comm = waterSpot.commune || comm;
      pos = Array.isArray(waterSpot.pos) ? waterSpot.pos.slice() : null;
      addr = waterSpot.addr || stage.addrHint || "Plan d'eau / Rivière";
    } else if (zone === "rural" && realComms.length > 2) {
      const startOff = Math.floor(realComms.length / 2);
      comm = realComms[(startOff + stageIdx) % realComms.length];
      addr = stage.addrHint || "Route Départementale";
    } else {
      comm = realComms[stageIdx % realComms.length] || comm;
      addr = stage.addrHint || "Voie publique";
    }

    if (!pos) {
      pos = (typeof COMMUNES !== "undefined" && COMMUNES[comm]) ? COMMUNES[comm].slice() : [49.1829, -0.3707];
    }
    const postalCode = (typeof lookupPostalCodeSync === "function" ? lookupPostalCodeSync(comm) : "") || "";
    return { commune: comm, postalCode, address: addr, pos, motorwaySpot, maritimeSpot, waterSpot };
  }

  function _spawnStoryStageIntervention(campaign, stageIdx) {
    const stage = campaign.stages[stageIdx];
    if (!stage || typeof G === "undefined" || !G) return null;
    const kwObj = _pickStageKw(stage);
    G.ints = G.ints || [];
    if (typeof G.nextInt !== "number") G.nextInt = 1;
    const loc = _pickStoryLocation(stage, kwObj, stageIdx);
    const defaultPzc = (typeof KW_PZC !== "undefined" && KW_PZC[kwObj.id]) || "";
    const isMed = !!(kwObj.sp || (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[kwObj.id] === "medical")
      || ["avp", "avp_voie_rapide", "avp_desincarceration", "avp_bus", "effondrement", "noyade", "rixe", "vol_violence", "detresse_resp", "brulure", "malaise", "thorax"].includes(kwObj.id));

    const fiche = Object.assign(typeof emptyFiche === "function" ? emptyFiche() : {}, {
      kw: kwObj.id,
      commune: loc.commune,
      postalCode: loc.postalCode,
      address: loc.address,
      landmark: `${campaign.icon} ${campaign.title} · ${stage.title}`,
      buildingType: stage.buildingType || "",
      pzc: defaultPzc,
      remarks: stage.desc,
      auto: {}
    });

    const itObj = {
      id: G.nextInt++,
      owner: _user(),
      call: {
        id: (G.nextCall || 1),
        kw: kwObj,
        commune: loc.commune,
        waterSpot: loc.waterSpot,
        motorwaySpot: loc.motorwaySpot,
        maritimeSpot: loc.maritimeSpot,
        state: "answered"
      },
      fiche,
      chat: [{ who: "ap", t: stage.briefing || `${stage.title} — ${stage.desc}` }],
      state: "open",
      closed: false,
      hung: false,
      unreadUpdates: 0,
      units: [],
      truth: kwObj,
      pos: loc.pos,
      waterSpot: loc.waterSpot,
      motorwaySpot: loc.motorwaySpot,
      maritimeSpot: loc.maritimeSpot,
      t0: Date.now(),
      timeline: [],
      victims: isMed ? [{
        id: 1, name: "Victime signalée", age: "Adulte", sex: "", conscious: "Oui", breathing: "Oui",
        complaint: kwObj.l || stage.title, pzc: defaultPzc || "P2", dest: "", status: "sur_place",
        transportUnitId: null, hospitalId: null, ta: "", fc: "", spo2: "", fr: "", gly: "", gcs: "", temp: "", eva: "", gestes: "", med: ""
      }] : []
    };

    if (typeof ensureFireState === "function") ensureFireState(itObj);
    if (typeof asAssignHostileLevel === "function") asAssignHostileLevel(itObj);
    (itObj.victims || []).forEach(v => {
      if (typeof ensureVictimClinicalState === "function") ensureVictimClinicalState(v, itObj);
    });
    itObj.storyCampaignId = campaign.id;
    itObj.storyStageIdx = stageIdx;
    G.ints.unshift(itObj);
    if (typeof addIntLog === "function") {
      addIntLog(itObj, `📖 Mode Histoire [${campaign.title}] — ${stage.title} (${loc.commune})`, "📖");
    }
    if (stage.forceDeadZone && typeof setInterventionRadioDeadZone === "function") {
      setInterventionRadioDeadZone(itObj, true);
    }
    if (typeof logEv === "function") {
      logEv(`📖 Mode Histoire [${campaign.title}] — ${stage.title} à ${loc.commune} (Inter #${itObj.id})`, "ok", "p1");
    }
    if (typeof emit === "function") emit();
    return itObj;
  }

  function startStoryCampaign(campaignId, opts) {
    const campaign = STORY_CAMPAIGNS.find(c => c.id === campaignId);
    if (!campaign) return { ok: false, error: "Campagne inconnue." };
    const st = getStoryState();
    const prog = st.campaigns[campaign.id] || { stageIdx: 0, completed: false, activeIntId: null };
    if (prog.completed) {
      prog.stageIdx = 0;
      prog.completed = false;
      prog.activeIntId = null;
    }
    st.activeCampaignId = campaign.id;
    st.campaigns[campaign.id] = prog;

    let it = (prog.activeIntId && typeof G !== "undefined" && Array.isArray(G.ints))
      ? G.ints.find(x => x && !x.closed && String(x.id) === String(prog.activeIntId))
      : null;
    if (!it) {
      it = _spawnStoryStageIntervention(campaign, prog.stageIdx);
      if (it) prog.activeIntId = it.id;
    }
    saveStoryState(st);

    if (it) {
      if (typeof selectIntervention === "function") {
        selectIntervention(it.id, { keepModal: !!(opts && opts.keepModal) });
      } else {
        if (typeof cur !== "undefined") cur = it.id;
        if (typeof curCrise !== "undefined") curCrise = null;
        if (typeof closePaneModal === "function" && !(opts && opts.keepModal)) closePaneModal();
        if (typeof sync === "function") sync();
        else if (typeof draw === "function") draw();
      }
    }
    return { ok: true, campaign, stageIdx: prog.stageIdx, intervention: it };
  }

  function onStoryInterventionClosed(it) {
    if (!it || !it.storyCampaignId) return false;
    const campaign = STORY_CAMPAIGNS.find(c => c.id === it.storyCampaignId);
    if (!campaign) return false;
    const st = getStoryState();
    const prog = st.campaigns[campaign.id] || { stageIdx: 0, completed: false };
    if (prog.completed) return false;

    const doneIdx = Math.max(0, Number(it.storyStageIdx != null ? it.storyStageIdx : prog.stageIdx));
    passTrackEvent("story_stage", 1);

    if (doneIdx + 1 < campaign.stages.length) {
      prog.stageIdx = doneIdx + 1;
      prog.activeIntId = null;
      const nextStage = campaign.stages[prog.stageIdx];
      _award(2000, `Étape Mode Histoire (${campaign.title})`);
      _toast("Étape Histoire validée !", `${campaign.icon} ${nextStage.title} est prête.`, "📖");
      if (typeof logEv === "function") {
        logEv(`📖 ${campaign.title} : Étape ${doneIdx + 1}/3 validée (+2 000 €) ! Lancez l'étape ${doneIdx + 2}/3 depuis ⭐ Opérations & Groupement.`, "ok", "p1");
      }
      saveStoryState(st);
      return { advanced: true, completed: false, nextStageIdx: prog.stageIdx };
    }

    prog.completed = true;
    prog.stageIdx = campaign.stages.length;
    prog.completedAt = Date.now();
    prog.activeIntId = null;
    st.campaigns[campaign.id] = prog;
    saveStoryState(st);

    _award(campaign.rewardEur, `Campagne Mode Histoire terminée (${campaign.title})`);
    if (typeof addScore === "function") addScore(campaign.rewardPts, `Campagne Histoire : ${campaign.title}`);
    passTrackEvent("story_complete", 1);
    _toast("Campagne Mode Histoire terminée !", `${campaign.icon} ${campaign.title} : +${_fmtEur(campaign.rewardEur)} · +${campaign.rewardPts} pts`, "🏆");
    if (typeof logEv === "function") {
      logEv(`🏆 Campagne Mode Histoire « ${campaign.title} » achevée ! +${_fmtEur(campaign.rewardEur)} · +${campaign.rewardPts} pts`, "ok", "p1");
    }
    return { advanced: true, completed: true };
  }

  // -------------------------------------------------------------------------
  // C4. HUB UNIFIÉ : ⭐ Opérations & Groupement (6 SOUS-ONGLETS)
  // -------------------------------------------------------------------------
  function asHubBadgeCount() {
    let n = 0;
    try {
      const p = loadPassState();
      PASS_TIERS.forEach(t => { if (p.xp >= t.xp && !p.claimedTiers.includes(t.tier)) n++; });
      if (typeof G !== "undefined" && G) {
        n += (G.units || []).filter(u => u && u.brokenDown).length;
        n += (G.ints || []).filter(i => i && !i.closed && i.radioDeadZone).length;
        if (G.activeIcmWave && !G.activeIcmWave.completed) n++;
      }
    } catch (e) {}
    return n;
  }

  function _renderSgaSub() {
    const cfg = typeof loadSgaConfig === "function" ? loadSgaConfig() : { departTypes: {}, groups: [] };
    const kws = (typeof KEYWORDS !== "undefined" && Array.isArray(KEYWORDS)) ? KEYWORDS : Object.values((typeof KW_BY_ID !== "undefined" && KW_BY_ID) || {});
    const overrides = cfg.departTypes || {};
    const openInt = (typeof G !== "undefined" && Array.isArray(G.ints)) ? G.ints.find(i => i && !i.closed) : null;

    const kwOpts = kws.slice(0, 80).map(k => `<option value="${_esc(k.id)}">${_esc(k.l || k.id)}</option>`).join("");
    const overrideRows = Object.entries(overrides).map(([kid, map]) => {
      const kLabel = (typeof KW_BY_ID !== "undefined" && KW_BY_ID[kid]) ? KW_BY_ID[kid].l : kid;
      const spec = Object.entries(map || {}).map(([t, c]) => `${t}:${c}`).join(", ");
      return `<div class="as-hub-row">
        <div><b>${_esc(kLabel)}</b> <span class="mut">(${_esc(kid)})</span><br><code>${_esc(spec)}</code></div>
        <button type="button" class="btn btn-sm" data-as-sga-reset="${_esc(kid)}">↺ Défaut</button>
      </div>`;
    }).join("") || `<div class="mut" style="padding:8px">Aucun départ-type personnalisé actif. Les besoins par défaut du code opérationnel s'appliquent.</div>`;

    const groupRows = (cfg.groups || []).map(grp => `
      <div class="as-hub-row">
        <div>
          <span class="badge" style="background:${_esc(grp.color || "#0ea5e9")};color:#fff">${_esc(grp.name)}</span>
          <div class="mut" style="margin-top:3px">Engins : ${(grp.types || []).map(_esc).join(" · ")}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${openInt ? `<button type="button" class="btn btn-sm acc-green" data-as-sga-dispatch-id="${_esc(grp.id)}" data-as-sga-int="${openInt.id}">⚡ Engager #${openInt.id}</button>` : ""}
          <button type="button" class="btn btn-sm" data-as-sga-del-grp="${_esc(grp.id)}">🗑️</button>
        </div>
      </div>`).join("");

    return `<div class="as-hub-grid">
      <div class="as-hub-card">
        <h4>📋 Départs-Types Personnalisés par Motif</h4>
        <p class="mut">Redéfinissez exactement quels engins sont requis pour un motif (ex: <code>FPT:1, VSAV:2, VLCG:1</code>).</p>
        <div class="as-form-row">
          <select id="asSgaKwSel" class="inp">${kwOpts}</select>
          <input id="asSgaSpecInp" class="inp" type="text" placeholder="Ex: FPT:1, VSAV:2, VLCG:1">
          <button type="button" class="btn acc-blue" data-as-sga-save-dt="1">💾 Enregistrer</button>
        </div>
        <div class="as-hub-list">${overrideRows}</div>
      </div>
      <div class="as-hub-card">
        <h4>🚒 Groupes d'Engagement Rapide (1 clic)</h4>
        <p class="mut">Créez des colonnes pré-armées accessibles directement depuis le bandeau des ressources d'une intervention.</p>
        <div class="as-form-row">
          <input id="asSgaGrpName" class="inp" type="text" placeholder="Nom du groupe (ex: Colonne Feu Urbain)">
          <input id="asSgaGrpTypes" class="inp" type="text" placeholder="Engins séparés par virgule (FPT, EPA, VSAV, VLCG)">
          <button type="button" class="btn acc-green" data-as-sga-add-grp="1">➕ Créer groupe</button>
        </div>
        <div class="as-hub-list">${groupRows}</div>
      </div>
    </div>`;
  }

  function _renderStationsSub() {
    const types = window.AS_BUILDING_TYPES || {};
    const all = (typeof getAllEvolvableBuildings === "function") ? getAllEvolvableBuildings() : [];
    const counts = {};
    all.forEach(b => { counts[b.bType] = (counts[b.bType] || 0) + 1; });
    let activeCat = window._asSelectedBuildingCat || "all";
    if (activeCat !== "all" && !counts[activeCat]) activeCat = "all";
    const pool = activeCat === "all" ? all : all.filter(b => b.bType === activeCat);
    let selB = all.find(b => b.key === window._asSelectedStationId);
    if (!selB || (activeCat !== "all" && selB.bType !== activeCat)) selB = pool[0] || all[0] || null;
    if (!selB) {
      return `<div class="as-hub-card"><div class="mut">Aucun bâtiment évolutif disponible sur ce département.</div></div>`;
    }
    const stId = selB.key;
    const bt = types[selB.bType] || { id: selB.bType, label: "Bâtiment", icon: "🏢", hasGarage: true, slotLabel: "+1 Place Garage (5 000 €)" };
    const prog = (typeof getStationProg === "function") ? getStationProg(stId) : { xp: 0, level: 1, extraSlots: 0, specs: [] };
    const nextXp = prog.level * 200;
    const byName = (a, b) => String(a.name).localeCompare(String(b.name), "fr");

    const catBtn = (id, icon, label, n) =>
      `<button type="button" class="as-bcat-btn ${activeCat === id ? "active" : ""}" data-as-bcat="${_esc(id)}">${icon} ${_esc(label)} <b>${n}</b></button>`;
    const catBar = catBtn("all", "🏢", "Tous", all.length)
      + Object.values(types).filter(t => counts[t.id]).map(t => catBtn(t.id, t.icon, t.label, counts[t.id])).join("");

    const optHtml = b => `<option value="${_esc(b.key)}" ${b.key === stId ? "selected" : ""}>${_esc(b.name)}${b.city && b.city !== b.name ? " · " + _esc(b.city) : ""}</option>`;
    const stOptions = activeCat === "all"
      ? Object.values(types).filter(t => counts[t.id]).map(t =>
          `<optgroup label="${_esc(t.icon + " " + t.label)}">${all.filter(b => b.bType === t.id).sort(byName).map(optHtml).join("")}</optgroup>`).join("")
      : pool.slice().sort(byName).map(optHtml).join("");

    let infoHtml = "";
    let actionHtml = "";
    if (selB.bType === "hospital") {
      const h = (typeof G !== "undefined" && G && Array.isArray(G.hosp)) ? G.hosp.find(x => x && x.id === selB.rawId) : null;
      infoHtml = `XP Niveau ${prog.level} (${prog.xp}/${nextXp} XP) · Capacité : <b>${h ? (h.load || 0) : 0} / ${h ? (h.cap || 0) : 0}</b> lits`;
      actionHtml = `<button type="button" class="btn acc-green" data-buy-hosp-bed="${_esc(selB.rawId)}:SU">🏥 ${_esc(bt.slotLabel)}</button>`;
    } else if (selB.bType === "prison") {
      const ps = (typeof getPrisonStats === "function") ? getPrisonStats(selB.rawId) : null;
      infoHtml = `XP Niveau ${prog.level} (${prog.xp}/${nextXp} XP) · Occupation : <b>${ps ? ps.used : 0} / ${ps ? ps.cap : 0}</b> détenus · Tension : <b>${ps ? ps.tension : 0} %</b>`;
      actionHtml = `<button type="button" class="btn acc-green" data-prison-expand="${_esc(selB.rawId)}">⛓️ ${_esc(bt.slotLabel)}</button>`;
    } else if (selB.bType === "court") {
      infoHtml = `XP Niveau ${prog.level} (${prog.xp}/${nextXp} XP) · Salles d'audience : <b>${1 + (prog.extraSlots || 0)}</b>`;
      actionHtml = `<button type="button" class="btn acc-green" data-as-st-slot="${_esc(stId)}">⚖️ ${_esc(bt.slotLabel)}</button>`;
    } else {
      const cap = (typeof getStationCapacity === "function")
        ? getStationCapacity(stId)
        : { used: 0, max: 6, free: 6, prog };
      infoHtml = `XP Niveau ${prog.level} (${prog.xp}/${nextXp} XP) · Places utilisées : <b>${cap.used} / ${cap.max}</b> (${cap.free} libres)`;
      actionHtml = `<button type="button" class="btn acc-green" data-as-st-slot="${_esc(stId)}">🏗️ ${_esc(bt.slotLabel)}</button>`;
    }

    const specs = (typeof getSpecialtiesForBuilding === "function") ? getSpecialtiesForBuilding(selB) : [];
    const allSpecs = window.AS_ALL_SPECIALTIES || {};
    const specCards = specs.map(sp => {
      const owned = (prog.specs || []).includes(sp.key);
      return `<div class="as-spec-card ${owned ? "owned" : ""}">
        <div><b>${_esc(sp.icon)} ${_esc(sp.name)}</b><div class="mut">${_esc(sp.desc)}</div></div>
        ${owned
          ? `<span class="badge acc-green">✅ Acquise</span>`
          : `<button type="button" class="btn btn-sm acc-amber" data-as-st-spec="${_esc(sp.key)}" data-as-st-id="${_esc(stId)}">${_fmtEur(sp.cost)}</button>`}
      </div>`;
    }).join("");
    const ownedOther = (prog.specs || []).filter(k => allSpecs[k] && !specs.some(s => s.key === k));
    const ownedOtherHtml = ownedOther.length
      ? `<div class="mut" style="margin-top:8px">Autres évolutions acquises : ${ownedOther.map(k => _esc(allSpecs[k].icon + " " + allSpecs[k].name)).join(" · ")}</div>`
      : "";

    const brokenOrTired = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.filter(u => u && (u.brokenDown || (u.energy != null && u.energy < 60)))
      : [];
    const fleetAlertsHtml = brokenOrTired.length
      ? brokenOrTired.map(u => `
        <div class="as-hub-row">
          <div>
            <b>${_esc(u.name)}</b> <span class="mut">(${_esc(u.st || "")})</span>
            ${u.brokenDown ? `<span class="as-broken-pill">🔧 PANNE MÉCANIQUE${u.breakdownReason ? " · " + _esc(u.breakdownReason) : ""}</span>` : ""}
            ${u.energy != null && u.energy < 60 ? `<span class="as-energy-pill">⚡ Énergie ${Math.round(u.energy)}%</span>` : ""}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${u.brokenDown ? `<button type="button" class="btn btn-sm acc-green" data-as-instant-repair="${_esc(u.id)}">🔧 Réparer (${typeof hasAnyStationSpecialty === "function" && hasAnyStationSpecialty("atelier") ? "Gratuit Atelier" : "500 €"})</button>` : ""}
            ${u.brokenDown ? `<button type="button" class="btn btn-sm acc-amber" data-as-dispatch-repair="${_esc(u.id)}">🛠️ Envoyer VAT/DEP</button>` : ""}
          </div>
        </div>`).join("")
      : `<div class="mut" style="padding:8px">✅ Aucune avarie mécanique ni fatigue critique sur la flotte active.</div>`;

    return `<div class="as-hub-card">
      <div class="as-bcat-bar">${catBar}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px">
        <div>
          <h4 style="margin:0">${bt.icon} ${_esc(selB.name)} <span class="badge acc-blue">${_esc(bt.label)}</span></h4>
          <div class="mut">${_esc(selB.city || "")} · ${infoHtml}</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <select id="asStationSelect" class="inp">${stOptions}</select>
          ${actionHtml}
          <button type="button" class="btn btn-sm" data-as-focus-bldg="${_esc(stId)}">📍 Centrer sur la carte</button>
        </div>
      </div>
      <div class="as-spec-grid" style="margin-top:12px">${specCards}</div>
      ${ownedOtherHtml}
    </div>
    <div class="as-hub-card" style="margin-top:12px">
      <h4>🔧 Suivi Mécanique &amp; Énergie des Équipages</h4>
      <p class="mut">Débloquez un <b>Atelier (20 000 €)</b> sur un bâtiment pour réparer gratuitement vos pannes et réduire l'usure de 50 %. Les VSA/VSI/VSSE/PLSSE et les salles de repos rechargent les équipages.</p>
      <div class="as-hub-list">${fleetAlertsHtml}</div>
    </div>`;
  }

  function _renderStationsSubLegacy() {
    const specsObj = (typeof AS_STATION_SPECIALTIES !== "undefined" && AS_STATION_SPECIALTIES) || {};
    const stations = (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS))
      ? ALL_STATIONS.filter(s => s && !s.sea).slice(0, 18)
      : [];
    const selKey = window._asSelectedStationId || (stations[0] && (stations[0].rawId || stations[0].id)) || "default";
    const selSt = stations.find(s => (s.rawId || s.id) === selKey || s.name === selKey) || stations[0];
    const stId = selSt ? (selSt.rawId || selSt.id) : selKey;
    const cap = typeof getStationCapacity === "function"
      ? getStationCapacity(stId)
      : { used: 0, max: 6, free: 6, prog: { xp: 0, level: 1, extraSlots: 0, specs: [] } };
    const prog = cap.prog || { xp: 0, level: 1, extraSlots: 0, specs: [] };
    const nextXp = prog.level * 200;

    const brokenOrTired = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.filter(u => u && (u.brokenDown || (u.energy != null && u.energy < 60)))
      : [];

    const stOptions = stations.map(s => {
      const k = s.rawId || s.id;
      return `<option value="${_esc(k)}" ${k === stId ? "selected" : ""}>${_esc(s.name)} (${_esc(s.type || s.cat || "SDIS")})</option>`;
    }).join("");

    const specCards = Object.values(specsObj).map(sp => {
      const owned = (prog.specs || []).includes(sp.key);
      return `<div class="as-spec-card ${owned ? "owned" : ""}">
        <div><b>${_esc(sp.icon)} ${_esc(sp.name)}</b><div class="mut">${_esc(sp.desc)}</div></div>
        ${owned
          ? `<span class="badge acc-green">✅ Acquise</span>`
          : `<button type="button" class="btn btn-sm acc-amber" data-as-st-spec="${_esc(sp.key)}" data-as-st-id="${_esc(stId)}">${_fmtEur(sp.cost)}</button>`}
      </div>`;
    }).join("");

    const fleetAlertsHtml = brokenOrTired.length
      ? brokenOrTired.map(u => `
        <div class="as-hub-row">
          <div>
            <b>${_esc(u.name)}</b> <span class="mut">(${_esc(u.st || "")})</span>
            ${u.brokenDown ? `<span class="as-broken-pill">🔧 PANNE MÉCANIQUE${u.breakdownReason ? " · " + _esc(u.breakdownReason) : ""}</span>` : ""}
            ${u.energy != null && u.energy < 60 ? `<span class="as-energy-pill">⚡ Énergie ${Math.round(u.energy)}%</span>` : ""}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${u.brokenDown ? `<button type="button" class="btn btn-sm acc-green" data-as-instant-repair="${_esc(u.id)}">🔧 Réparer (${typeof hasAnyStationSpecialty === "function" && hasAnyStationSpecialty("atelier") ? "Gratuit Atelier" : "500 €"})</button>` : ""}
            ${u.brokenDown ? `<button type="button" class="btn btn-sm acc-amber" data-as-dispatch-repair="${_esc(u.id)}">🛠️ Envoyer VAT/DEP</button>` : ""}
          </div>
        </div>`).join("")
      : `<div class="mut" style="padding:8px">✅ Aucune avarie mécanique ni fatigue critique sur la flotte active.</div>`;

    return `<div class="as-hub-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div>
          <h4 style="margin:0">🏢 Bâtiments Évolutifs, Places de Garage & Atelier (20 000 €)</h4>
          <div class="mut">XP Niveau ${prog.level} (${prog.xp}/${nextXp} XP) · Places utilisées : <b>${cap.used} / ${cap.max}</b> (${cap.free} libres)</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <select id="asStationSelect" class="inp">${stOptions}</select>
          <button type="button" class="btn acc-green" data-as-st-slot="${_esc(stId)}">🏗️ +1 Place Garage (5 000 €)</button>
        </div>
      </div>
      <div class="as-spec-grid" style="margin-top:12px">${specCards}</div>
    </div>
    <div class="as-hub-card" style="margin-top:12px">
      <h4>🔧 Suivi Mécanique & Énergie des Équipages</h4>
      <p class="mut">Débloquez l'<b>Atelier Mécanique (20 000 €)</b> sur une caserne pour réparer gratuitement vos pannes et réduire l'usure de 50 %. Les VSA/VSI/VSSE/PLSSE rechargent les équipages directement sur intervention.</p>
      <div class="as-hub-list">${fleetAlertsHtml}</div>
    </div>`;
  }

  function _renderGroupementsSub() {
    const db = loadGroupementsDb();
    const myG = getMyGroupement(db);
    const u = _user();
    const freeUnits = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.filter(x => x && x.status === 2 && !x.mission).slice(0, 35)
      : [];
    const sellableUnits = freeUnits.filter(x => x.customBought);
    const openInt = (typeof G !== "undefined" && Array.isArray(G.ints)) ? G.ints.find(i => i && !i.closed) : null;

    const myPanel = myG ? `
      <div class="as-hub-card" style="border-color:#22c55e">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <div>
            <h4 style="margin:0">🤝 Mon Groupement : ${_esc(myG.name)} <span class="badge acc-blue">Niv. ${Number(myG.level) || 1}</span></h4>
            <div class="mut">${_esc(myG.motto || "")} · ${(myG.members || []).length} membre(s) · ${Number(myG.xp) || 0} XP</div>
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn btn-sm" data-as-grp-refresh="1">🔄 Actualiser</button>
            <button type="button" class="btn btn-sm acc-red" data-as-grp-leave="${_esc(myG.id)}">🚪 Quitter</button>
          </div>
        </div>
        <div class="as-hub-grid" style="margin-top:10px">
          <div class="as-subpanel">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
              <b>🌊 Missions Coopératives Multi-Vagues</b>
              <button type="button" class="btn btn-sm acc-blue" data-as-grp-start-mission="${_esc(myG.id)}">➕ Nouvelle mission</button>
            </div>
            ${(myG.missions || []).map(m => `
              <div class="as-hub-row">
                <div>
                  <b>${_esc(m.title)}</b>
                  <div class="mut">Vague ${Number(m.currentWave) || 1}/${Number(m.totalWaves) || 1} · Puissance ${Number(m.currentPower) || 0}/${Number(m.requiredPower) || 1} · Prime ${_fmtEur(m.rewardBudget)}</div>
                </div>
                ${m.status === "completed"
                  ? `<span class="badge acc-green">✅ Terminée</span>`
                  : `<button type="button" class="btn btn-sm acc-green" data-as-grp-commit="${_esc(myG.id)}|${_esc(m.id)}">🚒 Engager renfort</button>`}
              </div>`).join("") || `<div class="mut">Aucune mission coopérative active.</div>`}
          </div>
          <div class="as-subpanel">
            <b>⚡ Mode Opérations : Moyens Mutualisés (0 délai)</b>
            <div class="as-form-row" style="margin:6px 0">
              <select id="asOpsShareSel" class="inp">${freeUnits.map(x => `<option value="${_esc(x.id)}">${_esc(x.name)} (${_esc(x.t)})</option>`).join("")}</select>
              <button type="button" class="btn btn-sm acc-blue" data-as-grp-share="1">📤 Mutualiser</button>
            </div>
            ${(myG.sharedVehicles || []).map(sv => `
              <div class="as-hub-row">
                <div><b>${_esc(sv.name)}</b> <span class="badge">${_esc(sv.type)}</span> <span class="mut">par ${_esc(sv.owner)}</span></div>
                <div style="display:flex;gap:5px">
                  ${openInt ? `<button type="button" class="btn btn-sm acc-green" data-as-grp-deploy="${_esc(sv.id)}|${_esc(openInt.id)}">⚡ Sur #${_esc(openInt.id)}</button>` : ""}
                  ${_sameUser(sv.owner, u) ? `<button type="button" class="btn btn-sm" data-as-grp-unshare="${_esc(sv.id)}">Retirer</button>` : ""}
                </div>
              </div>`).join("") || `<div class="mut">Aucun véhicule mutualisé dans ce groupement.</div>`}
          </div>
        </div>
      </div>` : `
      <div class="as-hub-card">
        <h4>🤝 Rejoindre ou Créer un Groupement</h4>
        <p class="mut">Mutualisez vos engins en Mode Opérations (0 délai de trajet), lancez des missions multi-vagues et profitez de 0 % de taxe interne à la Bourse d'échanges.</p>
        <div class="as-form-row">
          <input id="asGrpCreateName" class="inp" type="text" placeholder="Nom du nouveau groupement">
          <input id="asGrpCreateMotto" class="inp" type="text" placeholder="Devise / secteur">
          <button type="button" class="btn acc-green" data-as-grp-create="1">➕ Créer</button>
          <button type="button" class="btn" data-as-grp-refresh="1">🔄 Sync serveur</button>
        </div>
        <div class="as-hub-list" style="margin-top:8px">
          ${(db.groupements || []).map(g => `
            <div class="as-hub-row">
              <div><b>${_esc(g.name)}</b> <span class="badge">Dept ${_esc(g.dept)}</span><div class="mut">${_esc(g.motto || "")} · ${(g.members || []).length} membres</div></div>
              <button type="button" class="btn btn-sm acc-blue" data-as-grp-join="${_esc(g.id)}">Rejoindre</button>
            </div>`).join("")}
        </div>
      </div>`;

    const bourseRows = (db.bourse || []).map(l => {
      const sameGrp = !!(l.groupementId && myG && l.groupementId === myG.id);
      const taxPct = sameGrp ? 0 : 10;
      const ttc = l.price + Math.round(l.price * (taxPct / 100));
      const mine = _sameUser(l.seller, u);
      return `<div class="as-hub-row">
        <div>
          <b>${_esc(l.name)}</b> <span class="badge">${_esc(l.type)}</span>
          <span class="badge ${sameGrp ? "acc-green" : "acc-amber"}">${sameGrp ? "0 % taxe groupement" : "10 % taxe externe"}</span>
          <div class="mut">Vendeur : ${_esc(l.seller)} · ${_esc(l.stName)} (${_esc(l.dept)}) · ${Number(l.km) || 0} km · État ${Number(l.condition) || 95}%</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <b>${_fmtEur(ttc)}</b>
          ${mine
            ? `<button type="button" class="btn btn-sm" data-as-brs-cancel="${_esc(l.id)}">Annuler</button>`
            : `<button type="button" class="btn btn-sm acc-green" data-as-brs-buy="${_esc(l.id)}">💳 Acheter</button>`}
        </div>
      </div>`;
    }).join("") || `<div class="mut">Aucune offre sur la bourse d'échanges pour l'instant.</div>`;

    return `${myPanel}
      <div class="as-hub-card" style="margin-top:12px">
        <h4>🏛️ Bourse d'Échanges Inter-Centres (0 % même groupement · 10 % hors groupement)</h4>
        <div class="as-form-row" style="margin:6px 0">
          <select id="asBrsSellUnit" class="inp">${sellableUnits.map(x => `<option value="${_esc(x.id)}">${_esc(x.name)} (${_esc(x.t)})</option>`).join("")}</select>
          <input id="asBrsSellPrice" class="inp" type="number" min="1000" step="500" value="15000" placeholder="Prix €">
          <button type="button" class="btn acc-amber" data-as-brs-sell="1">🏷️ Mettre en bourse</button>
        </div>
        <div class="as-hub-list">${bourseRows}</div>
      </div>`;
  }

  function _renderPassSub() {
    const st = loadPassState();
    const tierNow = getPassUnlockedTier(st);
    const maxXp = PASS_TIERS[PASS_TIERS.length - 1].xp;
    const pct = Math.min(100, Math.round((st.xp / maxXp) * 100));

    const tiersHtml = PASS_TIERS.map(t => {
      const unlocked = st.xp >= t.xp;
      const claimed = st.claimedTiers.includes(t.tier);
      return `<div class="as-pass-tier ${unlocked ? "unlocked" : ""} ${claimed ? "claimed" : ""}">
        <div class="apt-head">${t.icon} Palier ${t.tier} <span class="mut">${t.xp} XP</span></div>
        <div class="apt-title">${_esc(t.label)}</div>
        <div class="apt-rew">+${_fmtEur(t.rewardEur)} · +${t.rewardPts} pts</div>
        ${claimed
          ? `<span class="badge acc-green">✅ Récupéré</span>`
          : (unlocked
            ? `<button type="button" class="btn btn-sm acc-green" data-as-pass-claim="${t.tier}">🎁 Récupérer</button>`
            : `<span class="mut">🔒 Verrouillé</span>`)}
      </div>`;
    }).join("");

    const renderQList = (arr, title) => `
      <div class="as-hub-card">
        <h4>${title}</h4>
        <div class="as-hub-list">${(arr || []).map(q => `
          <div class="as-hub-row">
            <div><b>${_esc(q.label)}</b><div class="mut">${q.progress}/${q.target} · Récompense +${q.xp} XP</div></div>
            <span class="badge ${q.done ? "acc-green" : "acc-blue"}">${q.done ? "✅ Accomplie" : `${q.progress}/${q.target}`}</span>
          </div>`).join("")}
        </div>
      </div>`;

    return `<div class="as-hub-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <div>
          <h4 style="margin:0">🎫 Pass Opérations Alertes Spéciales — Palier ${tierNow}/10</h4>
          <div class="mut">${st.xp} / ${maxXp} XP cumulées (${pct} %) · Progresse automatiquement via interventions, quêtes & campagnes.</div>
        </div>
      </div>
      <div class="fsc-bar" style="margin-top:8px"><div class="fsc-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,#3b82f6,#22c55e)"></div></div>
      <div class="as-pass-grid">${tiersHtml}</div>
    </div>
    <div class="as-hub-grid" style="margin-top:12px">
      ${renderQList(st.daily, "📅 Quêtes Quotidiennes (" + _esc(st.dailyKey) + ")")}
      ${renderQList(st.weekly, "📆 Quêtes Hebdomadaires (" + _esc(st.weeklyKey) + ")")}
    </div>`;
  }

  function _renderStorySub() {
    const st = getStoryState();
    const cards = STORY_CAMPAIGNS.map(c => {
      const prog = st.campaigns[c.id] || { stageIdx: 0, completed: false };
      const curIdx = Math.min(prog.stageIdx || 0, c.stages.length);
      const stagesHtml = c.stages.map((s, idx) => {
        const stateCls = prog.completed || idx < curIdx ? "done" : (idx === curIdx ? "cur" : "lock");
        const icon = stateCls === "done" ? "✅" : (stateCls === "cur" ? "🎯" : "⏳");
        return `<div class="as-story-stage ${stateCls}">${icon} <b>${_esc(s.title)}</b><div class="mut">${_esc(s.desc)}</div></div>`;
      }).join("");
      const activeInt = (!prog.completed && prog.activeIntId && typeof G !== "undefined" && Array.isArray(G.ints))
        ? G.ints.find(i => i && !i.closed && String(i.id) === String(prog.activeIntId))
        : null;
      const btnLabel = prog.completed
        ? "🔄 Rejouer la campagne"
        : (activeInt ? `🎯 Ouvrir l'intervention en cours (#${activeInt.id})` : (curIdx > 0 ? `▶️ Lancer étape ${curIdx + 1}/3` : "▶️ Démarrer l'opération"));
      return `<div class="as-hub-card ${prog.completed ? "as-story-done" : ""}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div>
            <h4 style="margin:0">${c.icon} ${_esc(c.title)}</h4>
            <div class="mut">${_esc(c.theme)} · Récompense finale : +${_fmtEur(c.rewardEur)} · +${c.rewardPts} pts</div>
          </div>
          <button type="button" class="btn acc-blue" data-as-story-start="${_esc(c.id)}">${btnLabel}</button>
        </div>
        <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">${stagesHtml}</div>
      </div>`;
    }).join("");
    return `<div style="display:flex;flex-direction:column;gap:12px">${cards}</div>`;
  }

  function _renderIcmSub() {
    const wave = (typeof G !== "undefined" && G) ? G.activeIcmWave : null;
    const deadInts = (typeof G !== "undefined" && Array.isArray(G.ints)) ? G.ints.filter(i => i && !i.closed && i.radioDeadZone) : [];
    const openInt = (typeof G !== "undefined" && Array.isArray(G.ints)) ? G.ints.find(i => i && !i.closed) : null;

    return `<div class="as-hub-grid">
      <div class="as-hub-card">
        <h4>⛈️ Vagues Météo ICM (Incidents Corrélés Multiples)</h4>
        <p class="mut">Déclenchez une alerte météorologique générant 4 appels corrélés. Clôturez toute la vague pour décrocher <b>+1 500 €</b> & <b>+100 pts</b>.</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
          <button type="button" class="btn acc-amber" data-as-icm-wave="storm">⛈️ Tempête</button>
          <button type="button" class="btn acc-blue" data-as-icm-wave="flood">🌊 Crues</button>
          <button type="button" class="btn" data-as-icm-wave="snow">❄️ Neige / Verglas</button>
          <button type="button" class="btn acc-red" data-as-icm-wave="heat">🔥 Canicule</button>
        </div>
        ${wave ? `<div class="as-hub-row"><div><b>Vague active : ${_esc(wave.label)}</b><div class="mut">Progression : ${wave.closed || 0} / ${wave.total} clôturées</div></div><span class="badge ${wave.completed ? "acc-green" : "acc-amber"}">${wave.completed ? "✅ Maîtrisée" : "En cours"}</span></div>` : `<div class="mut">Aucune vague ICM active actuellement.</div>`}
      </div>
      <div class="as-hub-card">
        <h4>📡 Zones Blanches Radio & Relais Satellite (VSAT / rSAT / VPC)</h4>
        <p class="mut">Lorsqu'une intervention tombe en zone blanche radio, engagez un moyen de transmission satellite (<b>VSAT</b>, <b>R_SAT</b>, <b>VPC</b>, <b>PCC</b>, <b>CE_PC</b>, <b>DRAGON</b>) pour rétablir le réseau (+250 €).</p>
        ${openInt ? `<button type="button" class="btn btn-sm acc-amber" data-as-icm-deadzone="${openInt.id}">📡 Simuler Zone Blanche sur #${openInt.id}</button>` : ""}
        <div class="as-hub-list" style="margin-top:8px">
          ${deadInts.map(it => `<div class="as-hub-row"><div><b>Intervention #${it.id}</b> — ${_esc(it.fiche?.commune || "")}</div><button type="button" class="btn btn-sm acc-blue" data-open-int="${it.id}">Ouvrir</button></div>`).join("") || `<div class="mut">✅ Toutes les interventions disposent d'une couverture radio normale.</div>`}
        </div>
      </div>
    </div>`;
  }

  function renderAsHubPane() {
    const sub = window._asHubSub || "groupements";
    const tabs = [
      ["groupements", "🤝 Groupements & Bourse"],
      ["sga", "⚙️ SGA & Départs-Types"],
      ["stations", "🏢 Bâtiments & Évolutions"],
      ["pass", "🎫 Pass Opérations"],
      ["story", "📖 Mode Histoire"],
      ["icm", "⛈️ Météo ICM & Sat"]
    ];
    let body = "";
    if (sub === "sga") body = _renderSgaSub();
    else if (sub === "stations") body = _renderStationsSub();
    else if (sub === "pass") body = _renderPassSub();
    else if (sub === "story") body = _renderStorySub();
    else if (sub === "icm") body = _renderIcmSub();
    else body = _renderGroupementsSub();

    return `<div class="as-hub-wrap">
      <div class="as-hub-head">
        <div>
          <h3 style="margin:0;color:#fff">⭐ Opérations, Groupements & Alertes Spéciales</h3>
          <div class="mut">SGA configurable, bâtiments évolutifs, Atelier 20 000 €, Pass 10 paliers, Mode Histoire & Coopération</div>
        </div>
      </div>
      <div class="as-hub-subtabs">
        ${tabs.map(([id, lbl]) => `<button type="button" class="as-subtab-btn ${sub === id ? "active" : ""}" data-as-hub-sub="${id}">${lbl}</button>`).join("")}
      </div>
      <div class="as-hub-body">${body}</div>
    </div>`;
  }

  function _notify(res, okFallback) {
    if (!res) return;
    if (res.error) {
      if (typeof logEv === "function") logEv("⚠️ " + res.error, "bad");
      if (typeof alert === "function" && typeof document !== "undefined") {
        _toast("Information", res.error, "⚠️");
      }
    } else if (okFallback && typeof logEv === "function") {
      logEv(okFallback, "ok");
    }
  }

  function bindHubEvents() {
    if (typeof document === "undefined" || window._asHubEventsBound) return;
    window._asHubEventsBound = true;

    document.addEventListener("change", e => {
      const stSel = e.target.closest && e.target.closest("#asStationSelect");
      if (stSel) {
        window._asSelectedStationId = stSel.value;
        if (typeof draw === "function") draw();
      }
    });

    document.addEventListener("click", e => {
      const subBtn = e.target.closest("[data-as-hub-sub]");
      if (subBtn) {
        window._asHubSub = subBtn.getAttribute("data-as-hub-sub");
        if (window._asHubSub === "groupements") refreshGroupementsFromServer();
        if (typeof draw === "function") draw();
        return;
      }
      if (e.target.closest("[data-as-sga-save-dt]")) {
        const kw = (document.getElementById("asSgaKwSel") || {}).value;
        const raw = String((document.getElementById("asSgaSpecInp") || {}).value || "").trim();
        if (!raw) return;
        const map = {};
        raw.split(/[,;\n]+/).forEach(part => {
          const m = part.trim().match(/^([A-Za-z0-9_]+)\s*(?::|\*|x|=|\s)\s*(\d+)$/);
          if (m) map[m[1].toUpperCase()] = Number(m[2]);
          else if (/^[A-Za-z0-9_]+$/.test(part.trim())) {
            const k = part.trim().toUpperCase();
            map[k] = (map[k] || 0) + 1;
          }
        });
        if (typeof sgaSetDepartType === "function") sgaSetDepartType(kw, map);
        if (typeof draw === "function") draw();
        return;
      }
      const rDt = e.target.closest("[data-as-sga-reset]");
      if (rDt) {
        if (typeof sgaResetDepartType === "function") sgaResetDepartType(rDt.getAttribute("data-as-sga-reset"));
        if (typeof draw === "function") draw();
        return;
      }
      if (e.target.closest("[data-as-sga-add-grp]")) {
        const name = String((document.getElementById("asSgaGrpName") || {}).value || "").trim();
        const types = String((document.getElementById("asSgaGrpTypes") || {}).value || "").trim();
        if (name && types && typeof sgaSaveGroup === "function") {
          sgaSaveGroup({ name, types });
          if (typeof draw === "function") draw();
        }
        return;
      }
      const dGrp = e.target.closest("[data-as-sga-del-grp]");
      if (dGrp) {
        if (typeof sgaDeleteGroup === "function") sgaDeleteGroup(dGrp.getAttribute("data-as-sga-del-grp"));
        if (typeof draw === "function") draw();
        return;
      }
      const dispGrp = e.target.closest("[data-as-sga-dispatch-id]");
      if (dispGrp && typeof sgaDispatchGroup === "function") {
        const gid = dispGrp.getAttribute("data-as-sga-dispatch-id");
        const iid = dispGrp.getAttribute("data-as-sga-int");
        const targetIt = (typeof G !== "undefined" && Array.isArray(G.ints)) ? (G.ints.find(x => x && String(x.id) === String(iid)) || null) : null;
        if (targetIt) sgaDispatchGroup(gid, targetIt);
        if (typeof draw === "function") draw();
        return;
      }
      const bcat = e.target.closest("[data-as-bcat]");
      if (bcat) {
        const cat = bcat.getAttribute("data-as-bcat");
        window._asSelectedBuildingCat = cat;
        if (cat !== "all" && typeof getAllEvolvableBuildings === "function") {
          const list = getAllEvolvableBuildings().filter(b => b.bType === cat);
          if (list.length && !list.some(b => b.key === window._asSelectedStationId)) window._asSelectedStationId = list[0].key;
        }
        if (typeof draw === "function") draw();
        return;
      }
      const focBld = e.target.closest("[data-as-focus-bldg]");
      if (focBld && typeof resolveBuildingForEvolution === "function") {
        const bld = resolveBuildingForEvolution(focBld.getAttribute("data-as-focus-bldg"));
        const mRef = window.map || (typeof map !== "undefined" ? map : null);
        if (bld && bld.pos && mRef && typeof mRef.setView === "function") {
          if (typeof closePaneModal === "function") closePaneModal();
          mRef.setView(bld.pos, 15);
        }
        return;
      }
      const openEvol = e.target.closest("[data-open-building-evol]");
      if (openEvol && typeof selectBuildingForEvolution === "function") {
        selectBuildingForEvolution(openEvol.getAttribute("data-open-building-evol"));
        if (typeof closeMapInspector === "function") closeMapInspector();
        window._asHubSub = "stations";
        if (typeof openPaneModal === "function") openPaneModal("as_hub");
        return;
      }
      const stSlot = e.target.closest("[data-as-st-slot]");
      if (stSlot && typeof buyStationGarageSlot === "function") {
        _notify(buyStationGarageSlot(stSlot.getAttribute("data-as-st-slot")));
        if (typeof draw === "function") draw();
        return;
      }
      const stSpec = e.target.closest("[data-as-st-spec]");
      if (stSpec && typeof buyStationSpecialty === "function") {
        _notify(buyStationSpecialty(stSpec.getAttribute("data-as-st-id"), stSpec.getAttribute("data-as-st-spec")));
        if (typeof draw === "function") draw();
        return;
      }
      const repBtn = e.target.closest("[data-as-instant-repair]");
      if (repBtn && typeof instantRepairVehicle === "function") {
        _notify(instantRepairVehicle(repBtn.getAttribute("data-as-instant-repair")));
        if (typeof draw === "function") draw();
        return;
      }
      const depRepBtn = e.target.closest("[data-as-dispatch-repair]");
      if (depRepBtn && typeof dispatchBreakdownRepair === "function") {
        _notify(dispatchBreakdownRepair(depRepBtn.getAttribute("data-as-dispatch-repair")));
        if (typeof draw === "function") draw();
        return;
      }
      if (e.target.closest("[data-as-grp-refresh]")) { refreshGroupementsFromServer(); return; }
      if (e.target.closest("[data-as-grp-create]")) {
        const name = String((document.getElementById("asGrpCreateName") || {}).value || "").trim();
        const motto = String((document.getElementById("asGrpCreateMotto") || {}).value || "").trim();
        _notify(createGroupement({ name, motto }));
        return;
      }
      const jBtn = e.target.closest("[data-as-grp-join]");
      if (jBtn) { _notify(joinGroupement(jBtn.getAttribute("data-as-grp-join"))); return; }
      const lBtn = e.target.closest("[data-as-grp-leave]");
      if (lBtn) { _notify(leaveGroupement(lBtn.getAttribute("data-as-grp-leave"))); return; }
      const smBtn = e.target.closest("[data-as-grp-start-mission]");
      if (smBtn) { _notify(startGroupementMission(smBtn.getAttribute("data-as-grp-start-mission"))); return; }
      const cmBtn = e.target.closest("[data-as-grp-commit]");
      if (cmBtn) {
        const [gid, mid] = cmBtn.getAttribute("data-as-grp-commit").split("|");
        _notify(commitToGroupementMission(gid, mid));
        return;
      }
      if (e.target.closest("[data-as-grp-share]")) {
        const uid = (document.getElementById("asOpsShareSel") || {}).value;
        if (uid) _notify(shareVehicleModeOps(uid));
        return;
      }
      const unshBtn = e.target.closest("[data-as-grp-unshare]");
      if (unshBtn) { _notify(unshareVehicleModeOps(unshBtn.getAttribute("data-as-grp-unshare"))); return; }
      const depBtn = e.target.closest("[data-as-grp-deploy]");
      if (depBtn) {
        const [svId, intId] = depBtn.getAttribute("data-as-grp-deploy").split("|");
        _notify(deploySharedGroupementVehicle(svId, intId));
        return;
      }
      if (e.target.closest("[data-as-brs-sell]")) {
        const uid = (document.getElementById("asBrsSellUnit") || {}).value;
        const price = Number((document.getElementById("asBrsSellPrice") || {}).value || 15000);
        if (uid) _notify(listVehicleOnBourse(uid, price));
        return;
      }
      const buyBtn = e.target.closest("[data-as-brs-buy]");
      if (buyBtn) { _notify(buyBourseVehicle(buyBtn.getAttribute("data-as-brs-buy"))); return; }
      const canBtn = e.target.closest("[data-as-brs-cancel]");
      if (canBtn) { _notify(cancelBourseListing(canBtn.getAttribute("data-as-brs-cancel"))); return; }
      const passBtn = e.target.closest("[data-as-pass-claim]");
      if (passBtn) { _notify(claimPassTierReward(passBtn.getAttribute("data-as-pass-claim"))); return; }
      const stBtn = e.target.closest("[data-as-story-start]");
      if (stBtn) { _notify(startStoryCampaign(stBtn.getAttribute("data-as-story-start"))); return; }
      const icmBtn = e.target.closest("[data-as-icm-wave]");
      if (icmBtn && typeof triggerWeatherIcmWave === "function") {
        const wave = triggerWeatherIcmWave(icmBtn.getAttribute("data-as-icm-wave"));
        if (wave && Array.isArray(wave.intIds) && wave.intIds.length) {
          if (typeof selectIntervention === "function") selectIntervention(wave.intIds[0]);
        } else {
          if (typeof draw === "function") draw();
        }
        return;
      }
      const dzBtn = e.target.closest("[data-as-icm-deadzone]");
      if (dzBtn && typeof setInterventionRadioDeadZone === "function") {
        setInterventionRadioDeadZone(dzBtn.getAttribute("data-as-icm-deadzone"), true);
        if (typeof draw === "function") draw();
      }
    });
  }

  bindHubEvents();

  if (typeof window !== "undefined") {
    Object.assign(window, {
      PASS_TIERS,
      STORY_CAMPAIGNS,
      loadGroupementsDb,
      saveGroupementsDb,
      getMyGroupement,
      refreshGroupementsFromServer,
      createGroupement,
      joinGroupement,
      leaveGroupement,
      startGroupementMission,
      commitToGroupementMission,
      shareVehicleModeOps,
      unshareVehicleModeOps,
      deploySharedGroupementVehicle,
      listVehicleOnBourse,
      buyBourseVehicle,
      cancelBourseListing,
      loadPassState,
      savePassState,
      getPassUnlockedTier,
      passTrackEvent,
      claimPassTierReward,
      getStoryState,
      saveStoryState,
      startStoryCampaign,
      onStoryInterventionClosed,
      asHubBadgeCount,
      renderAsHubPane
    });
  }
})();
