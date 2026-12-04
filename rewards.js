// =========================================================================
// SYSTÈME DE RÉCOMPENSES JOUEUR (v1.26)
// 1. Carrière & Jauge d'XP (8 grades CTA / Sécurité civile)
// 2. Médailles & Brevets opérationnels (Bronze / Argent / Or)
// 3. Séries sans-faute & Ordres de mission de garde (3 défis par garde)
// 4. Prestige & Immersion (titre honorifique, médaille épinglée, tchat & profil)
// =========================================================================
(function(){
  const MEDAL_TIER_NAMES = ["Non obtenue", "Bronze", "Argent", "Or"];
  const MEDAL_TIER_ICONS = ["", "🥉", "🥈", "🥇"];
  const MEDAL_TIER_XP = [0, 30, 75, 150];

  const REWARD_RANKS = [
    { id: "caporal",       name: "Caporal",       icon: "🪖", stripe: "▪",   xp: 0,    handled: 0 },
    { id: "caporal_chef",  name: "Caporal-chef",  icon: "🪖", stripe: "▪▪",  xp: 120,  handled: 3 },
    { id: "sergent",       name: "Sergent",       icon: "🎖️", stripe: "▲",   xp: 250,  handled: 8 },
    { id: "sergent_chef",  name: "Sergent-chef",  icon: "🎖️", stripe: "▲▲",  xp: 450,  handled: 14 },
    { id: "adjudant_chef", name: "Adjudant-chef", icon: "⭐", stripe: "▬",   xp: 750,  handled: 22 },
    { id: "lieutenant",    name: "Lieutenant",    icon: "⭐", stripe: "✦",   xp: 1200, handled: 35 },
    { id: "capitaine",     name: "Capitaine",     icon: "🌟", stripe: "✦✦",  xp: 1900, handled: 55 },
    { id: "commandant",    name: "Commandant",    icon: "👑", stripe: "✦✦✦", xp: 3000, handled: 85 }
  ];

  const REWARD_MEDALS = [
    {
      id: "reg_parfaite",
      name: "Brevet Régulation 100 %",
      icon: "📋",
      metric: "perfectCalls",
      thresholds: [3, 12, 30],
      desc: "Clôturer avec bon mot-clé, fiche 4/4, dotation complète et hôpital adapté."
    },
    {
      id: "sang_froid",
      name: "Sang-froid P1",
      icon: "⚡",
      metric: "fastP1",
      thresholds: [3, 10, 25],
      desc: "Traiter des urgences vitales P1 avec 1er moyen sur place en < 15 min sim."
    },
    {
      id: "interservices",
      name: "Chef de Salle Interservices",
      icon: "🤝",
      metric: "interservices",
      thresholds: [3, 12, 30],
      desc: "Coordonner efficacement au moins 2 corps (SDIS, Santé, FDO, Réseaux/Mer)."
    },
    {
      id: "enquetes",
      name: "Maître d'Enquête",
      icon: "⚖️",
      metric: "enquetesSolved",
      thresholds: [2, 6, 15],
      desc: "Mener des dossiers judiciaires jusqu'au jugement ou à la mise sous écrou."
    },
    {
      id: "expert",
      name: "Major Mode Expert",
      icon: "🎓",
      metric: "expertSuccess",
      thresholds: [3, 10, 25],
      desc: "Clôturer avec brio des interventions complètes en Mode Expert."
    },
    {
      id: "sans_faute",
      name: "Régulateur Sans-Faute",
      icon: "🔥",
      metric: "bestStreak",
      thresholds: [3, 6, 12],
      desc: "Enchaîner des interventions d'affilée sans aucune erreur ni pénalité."
    },
    {
      id: "cellule_crise",
      name: "Commandant Plan ORSEC",
      icon: "🏛️",
      metric: "crisesSolved",
      thresholds: [1, 4, 10],
      desc: "Mener à bien des opérations de Cellule de Crise et escortes officielles activées par le Préfet."
    }
  ];

  const REWARD_TITLES = [
    { id: "operateur",    label: "Opérateur CTA",               unlockText: "Débloqué dès la prise de poste",          check: () => true },
    { id: "reg_confirme", label: "Régulateur Confirmé",         unlockText: "3 interventions traitées",                 check: (acc, st) => (acc.handled || 0) >= 3 || st.rankIdx >= 1 },
    { id: "ref_p1",       label: "Référent Urgences Vitales",   unlockText: "Médaille Sang-froid P1 (Bronze)",          check: (acc, st) => (st.unlockedMedals.sang_froid || 0) >= 1 },
    { id: "ref_inter",    label: "Officier Interservices",      unlockText: "Médaille Interservices (Bronze)",          check: (acc, st) => (st.unlockedMedals.interservices || 0) >= 1 },
    { id: "opj",          label: "Référent Judiciaire",         unlockText: "Médaille Maître d'Enquête (Bronze)",       check: (acc, st) => (st.unlockedMedals.enquetes || 0) >= 1 },
    { id: "cmdt_cod",     label: "Directeur des Opérations COD",unlockText: "Médaille Commandant Plan ORSEC (Bronze)",  check: (acc, st) => (st.unlockedMedals.cellule_crise || 0) >= 1 },
    { id: "ref_reg",      label: "Référent Régulation",         unlockText: "Brevet Régulation Argent ou Adjudant-chef", check: (acc, st) => (st.unlockedMedals.reg_parfaite || 0) >= 2 || st.rankIdx >= 4 },
    { id: "major_expert", label: "Major Mode Expert",           unlockText: "Médaille Mode Expert (Bronze)",            check: (acc, st) => (st.unlockedMedals.expert || 0) >= 1 },
    { id: "chef_salle",   label: "Chef de Salle Opérationnelle",unlockText: "Grade Lieutenant ou 4 médailles",          check: (acc, st) => st.rankIdx >= 5 || Object.values(st.unlockedMedals).filter(t => t >= 1).length >= 4 }
  ];

  const SHIFT_CHALLENGE_POOL = [
    { id: "perfect_calls",  icon: "📋", label: "Régulation précise (fiches 4/4 + bon motif + bon CH)", metric: "perfectCalls", target: 3, rewardPts: 40, rewardXp: 50 },
    { id: "good_hospitals", icon: "🏥", label: "Orientation hospitalière adaptée",                      metric: "goodHospitals", target: 2, rewardPts: 35, rewardXp: 45 },
    { id: "fast_p1",        icon: "⚡", label: "Réactivité P1 (1er engin sur place < 15 min)",           metric: "fastP1", target: 2, rewardPts: 40, rewardXp: 50 },
    { id: "interservices",  icon: "🤝", label: "Coordination interservices réussie",                   metric: "interservices", target: 2, rewardPts: 35, rewardXp: 45 },
    { id: "streak_3",       icon: "🔥", label: "Garde sans faute (série de 3 d'affilée)",               metric: "streak", target: 3, rewardPts: 45, rewardXp: 60 },
    { id: "close_5",        icon: "🏁", label: "Endurance CTA (clôturer 5 interventions)",              metric: "closedCalls", target: 5, rewardPts: 40, rewardXp: 50 },
    { id: "expert_calls",   icon: "🎓", label: "Sang-froid en Mode Expert",                            metric: "expertSuccess", target: 2, rewardPts: 60, rewardXp: 75 },
    { id: "crise_1",        icon: "🏛️", label: "Cellule de Crise Préfet (clôturer 1 plan COD)",       metric: "crisesSolved", target: 1, rewardPts: 70, rewardXp: 85 }
  ];

  const STAT_KEYS = [
    "perfectCalls", "fastP1", "interservices", "enquetesSolved", "crisesSolved", "expertSuccess",
    "bestStreak", "goodHospitals", "totalHospitals", "goodKw", "totalClosed", "challengesDone"
  ];

  const MEDAL_BY_ID = Object.fromEntries(REWARD_MEDALS.map(m => [m.id, m]));
  const TITLE_BY_ID = Object.fromEntries(REWARD_TITLES.map(t => [t.id, t]));

  const clamp = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function emptyStats(){
    const s = {};
    STAT_KEYS.forEach(k => { s[k] = 0; });
    return s;
  }

  function medalTierForValue(medal, val){
    if (!medal) return 0;
    const v = Number(val) || 0;
    let t = 0;
    for (let i = 0; i < medal.thresholds.length; i++) {
      if (v >= medal.thresholds[i]) t = i + 1;
    }
    return t;
  }

  function normalizeRewards(raw, acc){
    const r = (raw && typeof raw === "object") ? raw : {};
    const stats = emptyStats();
    const rawStats = (r.stats && typeof r.stats === "object") ? r.stats : {};
    STAT_KEYS.forEach(k => { stats[k] = clamp(rawStats[k], 0, 1000000); });
    const handled = clamp(acc && acc.handled, 0, 1000000);
    const legacyScore = Math.max(0, Number(acc && acc.score) || 0);
    // Compatibilité rétroactive : si un compte d'avant la v1.26 n'a pas encore d'XP enregistrée,
    // on déduit une base réaliste depuis son score et son volume d'interventions.
    const baselineXp = (r.xp !== undefined && r.xp !== null) ? clamp(r.xp, 0, 100000000) : Math.max(0, Math.round(legacyScore), handled * 40);
    const unlockedMedals = {};
    const rawMedals = (r.unlockedMedals && typeof r.unlockedMedals === "object") ? r.unlockedMedals : {};
    REWARD_MEDALS.forEach(m => {
      const computed = medalTierForValue(m, stats[m.metric]);
      const stored = clamp(rawMedals[m.id], 0, 3);
      const best = Math.max(computed, stored);
      if (best > 0) unlockedMedals[m.id] = best;
    });
    const bestScore = clamp(Math.max(Number(r.bestScore) || 0, 0), 0, 10000000);
    const fav = MEDAL_BY_ID[r.favoriteMedal] && (unlockedMedals[r.favoriteMedal] || 0) > 0 ? String(r.favoriteMedal) : "";
    const rankIdx = computeOperationalRankIndex(baselineXp, handled);
    const ctxState = { rankIdx, unlockedMedals };
    const candidateTitle = TITLE_BY_ID[r.selectedTitle] && TITLE_BY_ID[r.selectedTitle].check(acc || {}, ctxState) ? String(r.selectedTitle) : "operateur";
    return {
      xp: baselineXp,
      bestScore,
      favoriteMedal: fav,
      selectedTitle: candidateTitle,
      prefUpdatedAt: clamp(r.prefUpdatedAt, 0, 9999999999999),
      stats,
      unlockedMedals
    };
  }

  function mergeRewards(baseRaw, incRaw, acc){
    const a = normalizeRewards(baseRaw, acc);
    const b = normalizeRewards(incRaw, acc);
    const stats = emptyStats();
    STAT_KEYS.forEach(k => { stats[k] = Math.max(a.stats[k], b.stats[k]); });
    const unlockedMedals = {};
    REWARD_MEDALS.forEach(m => {
      const t = Math.max(a.unlockedMedals[m.id] || 0, b.unlockedMedals[m.id] || 0, medalTierForValue(m, stats[m.metric]));
      if (t > 0) unlockedMedals[m.id] = t;
    });
    const xp = Math.max(a.xp, b.xp);
    const bestScore = Math.max(a.bestScore, b.bestScore);
    const useB = (b.prefUpdatedAt || 0) >= (a.prefUpdatedAt || 0) && (b.prefUpdatedAt || 0) > 0;
    const rawFav = useB ? (b.favoriteMedal || "") : (a.favoriteMedal || b.favoriteMedal || "");
    const rawTitle = useB ? (b.selectedTitle || "operateur") : (a.selectedTitle || b.selectedTitle || "operateur");
    return normalizeRewards({
      xp,
      bestScore,
      favoriteMedal: rawFav,
      selectedTitle: rawTitle,
      prefUpdatedAt: Math.max(a.prefUpdatedAt || 0, b.prefUpdatedAt || 0),
      stats,
      unlockedMedals
    }, Object.assign({}, acc || {}, { rewards: { xp, unlockedMedals } }));
  }

  function computeOperationalRankIndex(xp, handled){
    let idx = 0;
    for (let i = 0; i < REWARD_RANKS.length; i++) {
      const rk = REWARD_RANKS[i];
      if ((xp || 0) >= rk.xp && (handled || 0) >= rk.handled) idx = i;
    }
    return idx;
  }

  function getRankProgress(acc){
    const handled = Math.max(0, Number(acc && acc.handled) || 0);
    const r = normalizeRewards(acc && acc.rewards, acc);
    const rankIdx = computeOperationalRankIndex(r.xp, handled);
    const current = REWARD_RANKS[rankIdx] || REWARD_RANKS[0];
    const next = REWARD_RANKS[rankIdx + 1] || null;
    const isAdmin = !!(acc && (acc.isAdmin || acc.role === "Administrateur" || acc.role === "admin"));
    const officialRank = isAdmin ? "Commandant" : current.name;
    let progressPct = 100;
    let xpMissing = 0;
    let handledMissing = 0;
    if (next) {
      const xpSpan = Math.max(1, next.xp - current.xp);
      const xpPct = Math.max(0, Math.min(1, (r.xp - current.xp) / xpSpan));
      const hSpan = Math.max(1, next.handled - current.handled);
      const hPct = Math.max(0, Math.min(1, (handled - current.handled) / hSpan));
      // La progression globale reflète l'avancement combiné XP + interventions
      if (r.xp <= current.xp && handled <= current.handled) progressPct = 0;
      else progressPct = Math.max(4, Math.min(99, Math.round(Math.min(xpPct, hPct) * 100 || (((xpPct + hPct) / 2) * 100))));
      xpMissing = Math.max(0, next.xp - r.xp);
      handledMissing = Math.max(0, next.handled - handled);
      if (xpMissing > 0 || handledMissing > 0) progressPct = Math.min(99, progressPct);
    }
    const favMedal = r.favoriteMedal && MEDAL_BY_ID[r.favoriteMedal] ? MEDAL_BY_ID[r.favoriteMedal] : null;
    const favTier = favMedal ? (r.unlockedMedals[favMedal.id] || 0) : 0;
    const badgeIcon = (favMedal && favTier > 0) ? (MEDAL_TIER_ICONS[favTier] + favMedal.icon) : current.icon;
    const badgeLabel = (favMedal && favTier > 0) ? `${favMedal.name} (${MEDAL_TIER_NAMES[favTier]})` : officialRank;
    const titleObj = TITLE_BY_ID[r.selectedTitle] || REWARD_TITLES[0];
    return {
      officialRank,
      operationalRank: current.name,
      rankIdx,
      current,
      next,
      xp: r.xp,
      handled,
      bestScore: r.bestScore,
      progressPct,
      xpMissing,
      handledMissing,
      badgeIcon,
      badgeLabel,
      favoriteMedal: r.favoriteMedal,
      selectedTitle: titleObj.id,
      titleLabel: titleObj.label,
      stats: r.stats,
      unlockedMedals: r.unlockedMedals,
      rewards: r
    };
  }

  function getUnlockedTitles(acc){
    const info = getRankProgress(acc);
    return REWARD_TITLES.map(t => Object.assign({}, t, {
      unlocked: !!t.check(acc || {}, { rankIdx: info.rankIdx, unlockedMedals: info.unlockedMedals })
    }));
  }

  function getCurrentAccountObj(){
    try {
      if (typeof getCurrentUser !== "function" || typeof getAccounts !== "function") return null;
      const u = getCurrentUser();
      if (!u) return null;
      const list = getAccounts();
      return list.find(a => a && a.username && a.username.toLowerCase() === u.toLowerCase()) || null;
    } catch (e) { return null; }
  }

  function saveCurrentAccountRewards(rewards, opts){
    if (typeof getCurrentUser !== "function" || typeof getAccounts !== "function" || typeof saveAccounts !== "function") return null;
    const u = getCurrentUser();
    if (!u) return null;
    const accs = getAccounts();
    const acc = accs.find(a => a && a.username && a.username.toLowerCase() === u.toLowerCase());
    if (!acc) return null;
    acc.rewards = normalizeRewards(rewards, acc);
    const rp = getRankProgress(acc);
    acc.rank = rp.officialRank;
    saveAccounts(accs);
    if (opts && opts.syncNow && typeof window.syncAccountRewardsNow === "function") {
      try { window.syncAccountRewardsNow(); } catch (e) {}
    } else if (typeof window.scheduleAccountStatsSync === "function") {
      try { window.scheduleAccountStatsSync(); } catch (e) {}
    }
    return acc;
  }

  function getOperatorPrestige(username){
    try {
      if (!username || typeof getAccounts !== "function") return null;
      const acc = getAccounts().find(a => a && a.username && a.username.toLowerCase() === String(username).toLowerCase());
      if (!acc) return null;
      const p = getRankProgress(acc);
      return {
        username: acc.username,
        rank: p.officialRank,
        rankIcon: p.current.icon,
        stripe: p.current.stripe,
        badgeIcon: p.badgeIcon,
        badgeLabel: p.badgeLabel,
        titleLabel: p.titleLabel,
        xp: p.xp
      };
    } catch (e) { return null; }
  }

  // ---------- Ordres de mission de garde (3 défis par session) ----------
  function ensureShiftChallenges(forceNew){
    if (typeof G === "undefined") return [];
    if (!forceNew && Array.isArray(G.shiftChallenges) && G.shiftChallenges.length === 3) {
      return G.shiftChallenges;
    }
    const isExpert = typeof SET !== "undefined" && SET.gameMode === "expert";
    let pool = SHIFT_CHALLENGE_POOL.slice();
    const picked = [];
    if (isExpert) {
      const exp = pool.find(x => x.id === "expert_calls");
      if (exp) picked.push(Object.assign({}, exp, { progress: 0, done: false }));
      pool = pool.filter(x => x.id !== "expert_calls");
    } else {
      pool = pool.filter(x => x.id !== "expert_calls");
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    while (picked.length < 3 && pool.length) {
      const tpl = pool.shift();
      picked.push(Object.assign({}, tpl, { progress: 0, done: false }));
    }
    G.shiftChallenges = picked;
    if (typeof G.streak !== "number") G.streak = 0;
    return G.shiftChallenges;
  }

  function rerollShiftChallengesIfAllDone(){
    if (typeof G === "undefined") return false;
    const cur = ensureShiftChallenges(false);
    if (!cur.length || !cur.every(c => c.done)) return false;
    ensureShiftChallenges(true);
    if (typeof saveSession === "function") saveSession();
    drawRewardHUD();
    renderProfileRewards();
    showRewardToast("Nouveaux ordres de garde reçus !", "3 nouveaux objectifs opérationnels actifs pour cette garde.", "🎯");
    return true;
  }

  // ---------- Analyse des forces engagées ----------
  const BUCKET_SDIS = new Set(["VSAV", "VSAVHR", "VSAVH", "PSE", "FPT", "FPTL", "FPTGP", "FPTSR", "FPTSR_RR", "VTU", "VTUBAL", "VBAL", "EPA", "BEA", "MAH", "CCF", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCFU", "CCGC", "CCI", "CCRM", "CCRL", "CCRMSR", "CDHR", "DA", "FDGP", "FMOGP", "VIM", "VIML", "FSD", "VPCE", "VPCEG", "CLOG", "VLOG", "COGEFFO", "VFT", "VARE", "VAT", "VEC", "VELD", "VIMP", "VL", "VLHR", "VLI", "VLM", "VRM", "VLCC", "VLCG", "VLCM", "VLTT_SP", "VLRV", "VNOVI", "VSAT", "VSI", "VSN", "VSRL", "VSRS", "VRAN", "VIRT", "LORRY", "MOTO", "BLS", "VTP", "VPC", "PCC", "PCM", "QUAD", "VRP", "VSR", "VPI", "CMIC", "CMIR", "NRBC", "GRIMP", "CYNO", "USAR", "SD", "DRAGON", "DRAG", "DRONE", "CANADAIR", "DASH", "HBE", "ABE", "ROBOT_SP", "REX", "VPL", "SAV", "TRACTO", "UFR", "VDIP", "VTMR", "MPR", "R_VEN", "EMB", "R_LC", "R_SR", "R_ATELIER", "R_SAT", "DEV_BAL", "ULS", "CE_EMUL", "CE_RCH", "CE_SD", "CE_NOVI", "CE_REV", "CE_DEV", "CE_RAD", "CE_LP", "CE_PC", "CE_SR", "CE_ELD", "CE_LOG", "CE_CI", "CE_COGEFFO", "CE_EMB"]);
  const BUCKET_SANTE = new Set(["SMUR", "UMH", "UHM", "AR", "AMB", "AMBU", "HELI", "HELISMUR", "VSL", "SOS", "VLSMUR", "VLDSM", "VSM", "PMA_BUS", "PLSSE", "VSSE", "CUMP", "R_SSE"]);
  const BUCKET_FDO = new Set(["POLICE", "GEND", "BAC", "CRS", "PSIG", "MOTOPN", "TM_PN", "VRI", "GMAR", "OPJ", "PTS", "MOBILAB", "GIGN", "RAID", "BRI", "NEGO", "ELE", "VBMO", "VMO", "VR", "VSA", "R_BP", "TPI", "ERIS", "TP_PEN", "PVP", "VCT", "VBC", "VAAT", "VA_INT", "VID", "VIS", "CG", "CO", "CU", "TC_PN", "TV_PN", "UTIL_GN", "VLTT", "VLTT_PN", "VLTP", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN", "CYNOFDO", "HELIGEND"]);
  const BUCKET_SPEC = new Set(["SNSM", "DIRNO", "DIR", "ENEDIS", "NACELLE", "GAZ", "EAU", "MAIRIE", "ASP", "ONF", "DEP", "PF", "SALEUSE", "DENEIG", "BALAY", "HYDROC", "VDEP"]);

  function countServiceBuckets(units){
    const seen = new Set();
    (units || []).forEach(u => {
      if (!u || !u.t) return;
      if (BUCKET_FDO.has(u.t)) seen.add("FDO");
      else if (BUCKET_SANTE.has(u.t)) seen.add("SANTE");
      else if (BUCKET_SPEC.has(u.t)) seen.add("SPEC");
      else if (BUCKET_SDIS.has(u.t)) seen.add("SDIS");
      else seen.add("AUTRE");
    });
    return seen;
  }

  function isPersonalActionForInt(it){
    if (!it) return false;
    const bot = !!(it.ownerBot || (typeof isAiOwner === "function" && isAiOwner(it.owner)));
    if (bot) return false;
    if (typeof window !== "undefined" && window.R14Salle && window.R14Salle.multi() && it.owner && !window.R14Salle.isMine(it)) {
      return false;
    }
    return true;
  }

  // ---------- Toasts discrets de récompense ----------
  const toastQueue = [];
  let toastBusy = false;
  function showRewardToast(title, sub, icon){
    if (typeof document === "undefined" || !document.body) return;
    toastQueue.push({ title, sub, icon: icon || "🏅" });
    if (!toastBusy) pumpToastQueue();
  }
  function pumpToastQueue(){
    if (!toastQueue.length) { toastBusy = false; return; }
    toastBusy = true;
    const item = toastQueue.shift();
    let el = document.getElementById("rewardToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "rewardToast";
      el.className = "reward-toast";
      el.addEventListener("click", () => {
        el.classList.remove("show");
        if (typeof showAuthModal === "function" && typeof isUserLoggedIn === "function" && isUserLoggedIn()) {
          showAuthModal("profile");
        }
      });
      document.body.appendChild(el);
    }
    el.innerHTML = `<div class="rt-ico">${esc(item.icon)}</div><div class="rt-body"><div class="rt-title">${esc(item.title)}</div><div class="rt-sub">${esc(item.sub)}</div></div>`;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => {
      el.classList.remove("show");
      setTimeout(pumpToastQueue, 260);
    }, 4500);
  }

  // ---------- Évaluation à la clôture d'une intervention ----------
  function evaluateCloseIntRewards(it, helpers){
    helpers = helpers || {};
    if (!it || !isPersonalActionForInt(it)) return null;
    if (it._rewardEvaluated) return it.rewardSummary || null;
    it._rewardEvaluated = true;

    ensureShiftChallenges(false);
    const t = it.truth || (typeof KEYWORDS !== "undefined" && KEYWORDS[0]) || {};
    const f = it.fiche || {};
    const details = Array.isArray(it.scoreDetails) ? it.scoreDetails : [];

    const kwOk = !!(f.kw && t.id && f.kw === t.id);
    const filled = ["callerName", "callerPhone", "address", "commune"].filter(k => f[k] || (k === "address" && f.streetName)).length;
    const noPenalty = !details.some(d => (Number(d && d.n) || 0) < 0);
    const hasUnits = Array.isArray(it.units) && it.units.length > 0;
    const isP1 = typeof getIntPriority === "function"
      ? getIntPriority(it) === 3
      : (Number(f.pr) === 3 || Number(t.pr) === 3 || Number(f.p) === 1 || Number(t.p) === 1);
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 5;
    const dt = it.firstArrival ? (it.firstArrival - (it.t0 || Date.now())) / 1000 : 9999;
    const fastP1 = isP1 && kwOk && hasUnits && (dt * spd < 900);
    const buckets = countServiceBuckets(it.units);
    const interservices = kwOk && buckets.size >= 2;
    const isExpert = (typeof isFicheExpertMode === "function" && isFicheExpertMode(it))
      || (it && typeof it.expert === "boolean" && it.expert)
      || (typeof SET !== "undefined" && SET.gameMode === "expert");
    const isSemi = !isExpert && ((typeof expertControlOn === "function" && expertControlOn(it)) || (typeof SET !== "undefined" && SET.gameMode === "semi"));

    // Hôpitaux adaptés
    let goodHosp = 0, badHosp = 0;
    details.forEach(d => {
      if (!d || typeof d.why !== "string") return;
      if (d.why.startsWith("Hôpital adapté") && d.n > 0) goodHosp++;
      if (d.why.startsWith("Hôpital inadapté") && d.n < 0) badHosp++;
    });

    const unitNeedsComplete = !helpers.needMissing && hasUnits;
    const perfectCall = kwOk && filled === 4 && noPenalty && badHosp === 0 && unitNeedsComplete;

    // 1. Série sans-faute
    if (noPenalty && kwOk && hasUnits) G.streak = (G.streak || 0) + 1;
    else G.streak = 0;

    let streakBonusPts = 0;
    if (G.streak >= 2) {
      const pct = G.streak >= 5 ? 0.20 : (G.streak >= 3 ? 0.10 : 0.05);
      const posPts = details.filter(x => x.n > 0).reduce((a, x) => a + x.n, 0);
      streakBonusPts = Math.round(posPts * pct);
      if (streakBonusPts > 0 && typeof helpers.addPt === "function") {
        helpers.addPt(streakBonusPts, `Bonus série sans-faute (${G.streak}x · +${Math.round(pct * 100)} %)`);
      }
    }

    const baseTotalScore = details.reduce((acc, x) => acc + (Number(x.n) || 0), 0);
    const expertSuccess = isExpert && kwOk && baseTotalScore >= 50;

    // 2. Défis de la garde en cours
    let challengeXp = 0;
    let challengePts = 0;
    const completedNames = [];
    const curChallenges = ensureShiftChallenges(false);
    curChallenges.forEach(c => {
      if (c.done) return;
      if (c.metric === "perfectCalls" && perfectCall) c.progress++;
      else if (c.metric === "goodHospitals" && goodHosp > 0) c.progress += goodHosp;
      else if (c.metric === "fastP1" && fastP1) c.progress++;
      else if (c.metric === "interservices" && interservices) c.progress++;
      else if (c.metric === "streak") c.progress = Math.max(c.progress || 0, Math.min(c.target, G.streak || 0));
      else if (c.metric === "closedCalls" && hasUnits) c.progress++;
      else if (c.metric === "expertSuccess" && expertSuccess) c.progress++;

      if (c.progress >= c.target) {
        c.progress = c.target;
        c.done = true;
        c.completedAt = Date.now();
        challengePts += c.rewardPts || 0;
        challengeXp += c.rewardXp || 0;
        completedNames.push(c);
        if (c.rewardPts && typeof addScore === "function") {
          addScore(c.rewardPts, `🎯 Défi de garde accompli : ${c.label}`);
        }
        if (typeof awardMoney === "function") {
          awardMoney(2000, `Défi de garde accompli : ${c.label}`);
        }
      }
    });

    // 3. Mise à jour du profil joueur & calcul XP / Médailles / Grades
    const acc = getCurrentAccountObj();
    let xpGain = Math.max(hasUnits ? 5 : 0, baseTotalScore) + challengeXp;
    const badges = [];
    if (filled === 4) badges.push("📋 4/4");
    if (goodHosp > 0 && badHosp === 0) badges.push("🏥 Bon CH");
    if (fastP1) badges.push("⚡ P1 <15m");
    if (interservices) badges.push("🤝 Interservices");
    if (isExpert) badges.push("🎓 Expert");
    else if (isSemi) badges.push("🟡 Semi-Auto");
    if (G.streak >= 2) badges.push(`🔥 Série x${G.streak}`);

    if (acc) {
      const prevInfo = getRankProgress(acc);
      const r = normalizeRewards(acc.rewards, acc);
      r.stats.totalClosed++;
      if (kwOk) r.stats.goodKw++;
      if (filled === 4 && perfectCall) r.stats.perfectCalls++;
      if (fastP1) r.stats.fastP1++;
      if (interservices) r.stats.interservices++;
      if (expertSuccess) r.stats.expertSuccess++;
      if (goodHosp > 0 || badHosp > 0) {
        r.stats.goodHospitals += goodHosp;
        r.stats.totalHospitals += goodHosp + badHosp;
      }
      if ((G.streak || 0) > r.stats.bestStreak) r.stats.bestStreak = G.streak;
      r.stats.challengesDone += completedNames.length;
      if ((G.score || 0) > r.bestScore) r.bestScore = G.score;

      // Médailles débloquées & bonus XP de palier
      let medalXp = 0;
      const unlockedList = [];
      REWARD_MEDALS.forEach(m => {
        const oldTier = r.unlockedMedals[m.id] || 0;
        const newTier = Math.max(oldTier, medalTierForValue(m, r.stats[m.metric]));
        if (newTier > oldTier) {
          r.unlockedMedals[m.id] = newTier;
          const bonus = MEDAL_TIER_XP[newTier] || 0;
          medalXp += bonus;
          unlockedList.push({ medal: m, tier: newTier, xp: bonus });
        }
      });

      r.xp += xpGain + medalXp;
      xpGain += medalXp;
      saveCurrentAccountRewards(r, { syncNow: completedNames.length > 0 || unlockedList.length > 0 });

      const updatedAcc = getCurrentAccountObj() || acc;
      const nextInfo = getRankProgress(updatedAcc);

      if (nextInfo.rankIdx > prevInfo.rankIdx) {
        showRewardToast(
          `Promotion : ${nextInfo.operationalRank} !`,
          `Félicitations ! Vous atteignez le grade ${nextInfo.operationalRank} (${nextInfo.xp} XP).`,
          nextInfo.current.icon
        );
        if (typeof logEv === "function") logEv(`${nextInfo.current.icon} Promotion au grade de ${nextInfo.operationalRank} !`, "ok");
      }
      unlockedList.forEach(u => {
        showRewardToast(
          `Médaille ${MEDAL_TIER_NAMES[u.tier]} : ${u.medal.name}`,
          `Palier ${MEDAL_TIER_NAMES[u.tier]} débloqué (+${u.xp} XP)`,
          MEDAL_TIER_ICONS[u.tier] + u.medal.icon
        );
        if (typeof logEv === "function") logEv(`${MEDAL_TIER_ICONS[u.tier]} Médaille débloquée : ${u.medal.name} (${MEDAL_TIER_NAMES[u.tier]})`, "ok");
      });
    }

    completedNames.forEach(c => {
      showRewardToast(
        `Ordre de garde accompli !`,
        `${c.label} (+${c.rewardPts} pts · +${c.rewardXp} XP)`,
        c.icon
      );
    });

    it.rewardSummary = {
      xpGain,
      streak: G.streak || 0,
      streakBonusPts,
      challengePts,
      badges
    };

    drawRewardHUD();
    renderProfileRewards();
    return it.rewardSummary;
  }

  function recordPenaltyStreakReset(reason){
    const hadStreak = (typeof G !== "undefined" && G.streak) ? G.streak : 0;
    if (typeof G !== "undefined") G.streak = 0;
    drawRewardHUD();
    renderProfileRewards();
    if (reason && typeof logEv === "function" && hadStreak > 0) {
      logEv(`Série sans-faute (${hadStreak}x) réinitialisée (${reason})`, "warn");
    }
  }

  function evaluateCriseReward(crise){
    if (!crise) return null;
    const acc = getCurrentAccountObj();
    if (!acc) return null;

    const r = normalizeRewards(acc.rewards, acc);
    const prevInfo = getRankProgress(acc);
    let xpGain = Math.max(30, Number(crise.baseXp) || 60);
    r.stats.crisesSolved++;

    let challengePts = 0;
    const completedChallenges = [];
    const challenges = ensureShiftChallenges(false);
    challenges.forEach(ch => {
      if (ch.done || ch.metric !== "crisesSolved") return;
      ch.progress = Math.min(ch.target, (ch.progress || 0) + 1);
      if (ch.progress >= ch.target) {
        ch.done = true;
        ch.completedAt = Date.now();
        challengePts += ch.rewardPts || 0;
        xpGain += ch.rewardXp || 0;
        completedChallenges.push(ch);
      }
    });
    if (challengePts > 0) {
      if (typeof addScore === "function") addScore(challengePts, `🎯 Défi de garde accompli : Cellule de Crise`);
      else if (typeof G !== "undefined") G.score = (G.score || 0) + challengePts;
    }
    if (completedChallenges.length && typeof awardMoney === "function") {
      awardMoney(completedChallenges.length * 2000, `🎯 Ordre de garde accompli (${completedChallenges.map(c => c.label).join(", ")})`);
    }
    r.stats.challengesDone += completedChallenges.length;
    if (typeof G !== "undefined" && (G.score || 0) > r.bestScore) r.bestScore = G.score;

    let medalXp = 0;
    const unlockedList = [];
    REWARD_MEDALS.forEach(m => {
      const oldTier = r.unlockedMedals[m.id] || 0;
      const newTier = Math.max(oldTier, medalTierForValue(m, r.stats[m.metric]));
      if (newTier > oldTier) {
        r.unlockedMedals[m.id] = newTier;
        const b = MEDAL_TIER_XP[newTier] || 0;
        medalXp += b;
        unlockedList.push({ medal: m, tier: newTier, xp: b });
      }
    });
    r.xp += xpGain + medalXp;
    saveCurrentAccountRewards(r, { syncNow: true });

    const nextInfo = getRankProgress(getCurrentAccountObj() || acc);
    if (nextInfo.rankIdx > prevInfo.rankIdx) {
      showRewardToast(`Promotion : ${nextInfo.operationalRank} !`, `Votre commandement en Cellule de Crise vous fait passer ${nextInfo.operationalRank}.`, nextInfo.current.icon);
    }
    unlockedList.forEach(u => {
      showRewardToast(`Médaille ${MEDAL_TIER_NAMES[u.tier]} : ${u.medal.name}`, `Palier débloqué (+${u.xp} XP)`, MEDAL_TIER_ICONS[u.tier] + u.medal.icon);
    });
    completedChallenges.forEach(c => {
      showRewardToast(`Ordre de garde accompli !`, `${c.label} (+${c.rewardPts} pts · +${c.rewardXp} XP)`, c.icon);
    });
    drawRewardHUD();
    renderProfileRewards();
    return { xpGain: xpGain + medalXp, challengePts };
  }

  function evaluateEnqueteReward(enq, source){
    if (!enq) return null;
    if (source === "trial" && enq.verdict && enq.verdict.outcome === "relaxe") return null;
    if (enq._rewardCaseCounted && source !== "ecrou") return null;
    const acc = getCurrentAccountObj();
    if (!acc) return null;

    const firstResolution = !enq._rewardCaseCounted;
    enq._rewardCaseCounted = true;

    const r = normalizeRewards(acc.rewards, acc);
    const prevInfo = getRankProgress(acc);
    let xpGain = source === "ecrou" ? 20 : 25;
    if (firstResolution) r.stats.enquetesSolved++;

    let medalXp = 0;
    const unlockedList = [];
    REWARD_MEDALS.forEach(m => {
      const oldTier = r.unlockedMedals[m.id] || 0;
      const newTier = Math.max(oldTier, medalTierForValue(m, r.stats[m.metric]));
      if (newTier > oldTier) {
        r.unlockedMedals[m.id] = newTier;
        const b = MEDAL_TIER_XP[newTier] || 0;
        medalXp += b;
        unlockedList.push({ medal: m, tier: newTier, xp: b });
      }
    });
    r.xp += xpGain + medalXp;
    saveCurrentAccountRewards(r, { syncNow: unlockedList.length > 0 || firstResolution });

    const nextInfo = getRankProgress(getCurrentAccountObj() || acc);
    if (nextInfo.rankIdx > prevInfo.rankIdx) {
      showRewardToast(`Promotion : ${nextInfo.operationalRank} !`, `Votre dossier judiciaire vous fait passer ${nextInfo.operationalRank}.`, nextInfo.current.icon);
    }
    unlockedList.forEach(u => {
      showRewardToast(`Médaille ${MEDAL_TIER_NAMES[u.tier]} : ${u.medal.name}`, `Palier débloqué (+${u.xp} XP)`, MEDAL_TIER_ICONS[u.tier] + u.medal.icon);
    });
    drawRewardHUD();
    renderProfileRewards();
    return { xpGain: xpGain + medalXp };
  }

  function setFavoriteMedal(medalId){
    const acc = getCurrentAccountObj();
    if (!acc) return false;
    const r = normalizeRewards(acc.rewards, acc);
    if (medalId && (!MEDAL_BY_ID[medalId] || !(r.unlockedMedals[medalId] > 0))) return false;
    r.favoriteMedal = r.favoriteMedal === medalId ? "" : String(medalId || "");
    r.prefUpdatedAt = Date.now();
    saveCurrentAccountRewards(r, { syncNow: true });
    drawRewardHUD();
    if (typeof updateUserUI === "function") updateUserUI();
    renderProfileRewards();
    return true;
  }

  function setSelectedTitle(titleId){
    const acc = getCurrentAccountObj();
    if (!acc) return false;
    const titles = getUnlockedTitles(acc);
    const chosen = titles.find(t => t.id === titleId && t.unlocked);
    if (!chosen) return false;
    const r = normalizeRewards(acc.rewards, acc);
    r.selectedTitle = chosen.id;
    r.prefUpdatedAt = Date.now();
    saveCurrentAccountRewards(r, { syncNow: true });
    drawRewardHUD();
    if (typeof updateUserUI === "function") updateUserUI();
    renderProfileRewards();
    return true;
  }

  // ---------- Rendu barre du haut & portail ----------
  function drawRewardHUD(){
    if (typeof document === "undefined") return;
    const acc = getCurrentAccountObj();
    const pRew = document.getElementById("pRewardsTop");
    const pUserTop = document.getElementById("pUserTop");
    const portalName = document.getElementById("portalUserName");
    const portalRank = document.getElementById("portalRankPill");

    if (!acc) {
      if (pRew) pRew.style.display = "none";
      if (portalRank) portalRank.style.display = "none";
      return;
    }

    const info = getRankProgress(acc);
    const streak = (typeof G !== "undefined" && G.streak) ? G.streak : 0;
    const challs = (typeof G !== "undefined" && Array.isArray(G.shiftChallenges)) ? G.shiftChallenges : [];
    const doneCount = challs.filter(c => c.done).length;

    if (pUserTop) {
      const adm = (typeof isCurrentUserAdmin === "function" && isCurrentUserAdmin()) ? " (Admin)" : "";
      pUserTop.textContent = `${info.badgeIcon} ${acc.username}${adm}`;
      pUserTop.title = `${info.officialRank} · ${info.titleLabel} · ${info.xp} XP · Cliquer pour ouvrir Carrière & Médailles`;
    }
    if (portalName) {
      portalName.textContent = `${info.badgeIcon} ${acc.username}`;
    }
    if (portalRank) {
      portalRank.style.display = "inline-flex";
      portalRank.textContent = `${info.current.icon} ${info.officialRank} · ${info.xp} XP · ${info.titleLabel}`;
    }
    if (pRew) {
      pRew.style.display = "inline-flex";
      const challTxt = challs.length ? ` · 🎯 ${doneCount}/${challs.length}` : "";
      pRew.innerHTML = `${info.badgeIcon} <b>${esc(info.operationalRank)}</b> · ${info.xp} XP · 🔥 ${streak}${challTxt}`;
      pRew.title = `Carrière (${info.progressPct}% vers le prochain grade) · Série sans-faute : ${streak} · Cliquer pour voir médailles & ordres de garde`;
    }
  }

  // ---------- Rendu du Carnet de Récompenses dans la modale Profil ----------
  function renderProfileRewards(){
    if (typeof document === "undefined") return;
    const box = document.getElementById("profRewardsPanel");
    if (!box) return;
    const acc = getCurrentAccountObj();
    if (!acc) { box.innerHTML = ""; return; }

    const info = getRankProgress(acc);
    const titles = getUnlockedTitles(acc);
    const st = info.stats;
    const regRate = st.totalClosed ? Math.round((st.goodKw / st.totalClosed) * 100) : 0;
    const hospRate = st.totalHospitals ? Math.round((st.goodHospitals / st.totalHospitals) * 100) : 0;
    const challs = (typeof G !== "undefined") ? ensureShiftChallenges(false) : [];
    const allChDone = challs.length > 0 && challs.every(c => c.done);
    const curStreak = (typeof G !== "undefined" && G.streak) ? G.streak : 0;

    // Mettre à jour l'en-tête du profil
    const av = document.getElementById("profAvatarBig");
    if (av) av.textContent = info.badgeIcon || "👤";
    const tPill = document.getElementById("profTitleBadge");
    if (tPill) tPill.textContent = `${info.current.stripe} ${info.titleLabel}`;
    const rEl = document.getElementById("profRank");
    if (rEl) rEl.textContent = info.officialRank;

    const nextText = info.next
      ? `Prochain grade : <b>${esc(info.next.icon)} ${esc(info.next.name)}</b> (${[info.xpMissing > 0 ? `${info.xpMissing} XP` : "", info.handledMissing > 0 ? `${info.handledMissing} interv.` : ""].filter(Boolean).join(" et ") || "Imminent !"})`
      : `<b>Grade maximal opérationnel atteint !</b>`;

    const medalsHtml = REWARD_MEDALS.map(m => {
      const val = st[m.metric] || 0;
      const tier = info.unlockedMedals[m.id] || 0;
      const nextThresh = m.thresholds[tier] || m.thresholds[m.thresholds.length - 1];
      const pct = Math.min(100, Math.round((val / nextThresh) * 100));
      const isFav = info.favoriteMedal === m.id;
      const tierLabel = MEDAL_TIER_NAMES[tier];
      const tierIcon = tier > 0 ? MEDAL_TIER_ICONS[tier] : "🔒";
      return `<div class="rw-medal-card tier-${tier}${isFav ? " fav" : ""}">
        <div class="rw-medal-top">
          <span class="rw-medal-ico">${tierIcon} ${m.icon}</span>
          <div class="rw-medal-meta">
            <b>${esc(m.name)}</b>
            <small>${tier > 0 ? `Palier ${tierLabel} (${val}/${nextThresh})` : `Verrouillée (${val}/${m.thresholds[0]})`}</small>
          </div>
          ${tier > 0 ? `<button type="button" class="rw-pin-btn${isFav ? " on" : ""}" data-fav-medal="${esc(m.id)}" title="${isFav ? "Retirer de mon pseudo" : "Épingler sur mon pseudo"}">${isFav ? "📌 Épinglée" : "📌 Épingler"}</button>` : ""}
        </div>
        <div class="rw-medal-desc">${esc(m.desc)}</div>
        <div class="rw-bar"><i style="width:${pct}%"></i></div>
      </div>`;
    }).join("");

    const challsHtml = challs.map(c => {
      const pct = Math.min(100, Math.round(((c.progress || 0) / Math.max(1, c.target)) * 100));
      return `<div class="rw-chall-item${c.done ? " done" : ""}">
        <div class="rw-chall-top">
          <span>${esc(c.icon)} <b>${esc(c.label)}</b></span>
          <span class="rw-chall-prog">${c.done ? "✅ Accompli" : `${c.progress || 0}/${c.target}`} · <small>+${c.rewardPts} pts / +${c.rewardXp} XP</small></span>
        </div>
        <div class="rw-bar"><i style="width:${pct}%"></i></div>
      </div>`;
    }).join("");

    box.innerHTML = `
      <div class="rw-xp-box">
        <div class="rw-xp-head">
          <span>${esc(info.current.icon)} Échelon opérationnel : <b>${esc(info.operationalRank)}</b> (${info.xp} XP)</span>
          <span class="rw-streak-pill">🔥 Série actuelle : <b>${curStreak}</b></span>
        </div>
        <div class="rw-bar big"><i style="width:${info.progressPct}%"></i></div>
        <div class="rw-xp-foot"><span>${nextText}</span><span>${info.progressPct} %</span></div>
      </div>

      <div class="rw-section">
        <div class="rw-sec-head">
          <h4>🎖️ Identité & Titre honorifique</h4>
          <span class="rw-hint">Affiché sur votre pseudo et dans le 💬 Chat</span>
        </div>
        <div class="rw-title-row">
          <select id="selRewardTitle" class="rw-select">
            ${titles.map(t => `<option value="${esc(t.id)}" ${t.id === info.selectedTitle ? "selected" : ""} ${t.unlocked ? "" : "disabled"}>${t.unlocked ? "✅" : "🔒"} ${esc(t.label)}${t.unlocked ? "" : ` (${esc(t.unlockText)})`}</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="rw-section">
        <div class="rw-sec-head">
          <h4>🎯 Ordres de mission de la garde</h4>
          ${allChDone ? `<button type="button" class="btn btn-sm acc" id="btnRerollChallenges">🔄 Nouveaux ordres</button>` : `<span class="rw-hint">Primes de garde actives</span>`}
        </div>
        <div class="rw-chall-list">${challsHtml || '<div class="rw-hint">Démarrez une garde pour recevoir vos 3 ordres de mission.</div>'}</div>
      </div>

      <div class="rw-section">
        <div class="rw-sec-head">
          <h4>🏅 Médailles & Brevets opérationnels</h4>
          <span class="rw-hint">Bronze · Argent · Or</span>
        </div>
        <div class="rw-medals-grid">${medalsHtml}</div>
      </div>

      <div class="rw-section">
        <div class="rw-sec-head"><h4>📊 Records & Précision CTA</h4></div>
        <div class="rw-records-grid">
          <div><small>Meilleur score garde</small><b>${info.bestScore} pts</b></div>
          <div><small>Meilleure série</small><b>${st.bestStreak} d'affilée</b></div>
          <div><small>Justesse motif</small><b>${regRate} % (${st.goodKw}/${st.totalClosed})</b></div>
          <div><small>Justesse hôpital</small><b>${hospRate} % (${st.goodHospitals}/${st.totalHospitals})</b></div>
          <div><small>Enquêtes bouclées</small><b>${st.enquetesSolved}</b></div>
          <div><small>Mode Expert réussis</small><b>${st.expertSuccess}</b></div>
        </div>
      </div>
    `;
  }

  if (typeof document !== "undefined") {
    document.addEventListener("click", e => {
      const pinBtn = e.target && e.target.closest && e.target.closest("[data-fav-medal]");
      if (pinBtn) {
        setFavoriteMedal(pinBtn.getAttribute("data-fav-medal"));
        return;
      }
      if (e.target && e.target.closest && e.target.closest("#btnRerollChallenges")) {
        rerollShiftChallengesIfAllDone();
      }
    });
    document.addEventListener("change", e => {
      if (e.target && e.target.id === "selRewardTitle") {
        setSelectedTitle(e.target.value);
      }
    });
    document.addEventListener("DOMContentLoaded", () => {
      const pRew = document.getElementById("pRewardsTop");
      if (pRew) {
        pRew.addEventListener("click", () => {
          if (typeof showAuthModal === "function" && typeof isUserLoggedIn === "function") {
            showAuthModal(isUserLoggedIn() ? "profile" : "login");
          }
        });
      }
      drawRewardHUD();
    });
  }

  const API = {
    REWARD_RANKS,
    REWARD_MEDALS,
    REWARD_TITLES,
    SHIFT_CHALLENGE_POOL,
    MEDAL_TIER_NAMES,
    MEDAL_TIER_ICONS,
    normalizeRewards,
    mergeRewards,
    getRankProgress,
    getUnlockedTitles,
    getOperatorPrestige,
    ensureShiftChallenges,
    rerollShiftChallengesIfAllDone,
    evaluateCloseIntRewards,
    recordPenaltyStreakReset,
    evaluateEnqueteReward,
    evaluateCriseReward,
    setFavoriteMedal,
    setSelectedTitle,
    drawRewardHUD,
    renderProfileRewards,
    showRewardToast,
    showToast: showRewardToast
  };

  if (typeof window !== "undefined") window.R14Rewards = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})();
