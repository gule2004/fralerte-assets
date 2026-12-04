// =========================================================================
// Modes de jeu (BÊTA v4.5)
//  - Assisté (par défaut) : la fiche et les véhicules agissent automatiquement.
//  - Semi-Automatique ("semi") : la fiche se remplit automatiquement (lieu,
//    appelant, victimes, motif, PZC, priorité) mais les véhicules sont gérés
//    manuellement comme en Mode Expert (+15 % de points).
//  - Expert ("expert") : rien ne se remplit tout seul sur la fiche ET les
//    véhicules demandent vos ordres manuels (+25 % de points).
// Chargé en dernier.
// =========================================================================
(function(){
  const getGameMode = () => {
    const gm = (typeof SET !== "undefined" && SET.gameMode) || "assiste";
    return (gm === "expert" || gm === "semi") ? gm : "assiste";
  };
  const expert = () => getGameMode() === "expert";
  const semi = () => getGameMode() === "semi";
  const isFicheExpertMode = it => {
    if (it && typeof it === "object") {
      if (it.gameMode === "expert") return true;
      if (it.gameMode === "semi" || it.gameMode === "assiste") return false;
      if (typeof it.expert === "boolean") return it.expert;
    }
    return expert();
  };
  const isVehicleExpertMode = it => {
    if (it && typeof it === "object") {
      if (typeof it.vehicleExpert === "boolean") return it.vehicleExpert;
      if (it.gameMode === "expert" || it.gameMode === "semi") return true;
      if (it.gameMode === "assiste") return false;
      if (typeof it.expert === "boolean") return it.expert;
    }
    const gm = getGameMode();
    return gm === "expert" || gm === "semi";
  };
  const expertFor = isFicheExpertMode;
  const lc = v => String(v || "").trim().toLowerCase();
  const meName = () => (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "";
  window.getGameMode = getGameMode;
  window.isExpertMode = expert;
  window.isSemiMode = semi;
  window.isFicheExpertMode = isFicheExpertMode;
  window.isVehicleExpertMode = isVehicleExpertMode;

  // Plus de remplissage automatique de la fiche à partir des réponses
  if (typeof reveal === "function") {
    const o = reveal;
    window.reveal = function(it, rv){
      if (!expertFor(it)) return o.apply(this, arguments);
      // seule l'adresse de retour d'un patient (transport programmé) reste gérée, car elle n'a pas de champ à saisir
      const keep = {};
      if (rv && rv.homeAddress) keep.homeAddress = rv.homeAddress;
      return o.call(this, it, keep);
    };
  }
  // Pas de motif ni de PZC suggérés
  ["autoKw", "autoPzc"].forEach(fn => {
    if (typeof window[fn] !== "function") return;
    const o = window[fn];
    window[fn] = function(it){
      if (expertFor(it)) {
        // la position suit tout de même la commune saisie par l'opérateur
        return;
      }
      return o.apply(this, arguments);
    };
  });
  // Décroché : fixe le mode de l'intervention selon le choix du joueur qui décroche
  if (typeof answerCall === "function") {
    const o = answerCall;
    window.answerCall = function(id, opts){
      const it = o.apply(this, arguments);
      if (it) {
        if (opts && opts.isAi) {
          it.gameMode = "assisted";
          it.expert = false;
          it.vehicleExpert = false;
          it.expertAutoArrival = false;
          return it;
        }
        const gm = getGameMode();
        const isExp = gm === "expert";
        const isVehExp = gm === "expert" || gm === "semi";
        it.gameMode = gm;
        it.expert = isExp;
        it.vehicleExpert = isVehExp;
        it.expertAutoArrival = !!(isVehExp && typeof SET !== "undefined" && SET.expertAutoArrival);
        if (isExp && !(it.call && it.call.transport)) {
          (it.victims || []).forEach(v => { v.complaint = ""; v.pzc = ""; });
          if (it.victims && it.victims.length === 1 && !it.victims[0].name) it.victims = [];
          (it.timeline || []).forEach(e => { if (e && e.text) e.text = e.text.replace(/ · Motif préliminaire : .*$/, ""); });
          it.fiche.kw = ""; it.fiche.pzc = "";
          if (it.fiche.auto) { delete it.fiche.auto.kw; delete it.fiche.auto.pzc; }
        }
      }
      return it;
    };
  }
  // Questions proposées : d'après le motif saisi par l'opérateur, jamais d'après le vrai motif
  if (typeof quickFor === "function") {
    const o = quickFor;
    window.quickFor = function(it){
      if (!expertFor(it) || !it || !it.call || it.call.transport) return o.apply(this, arguments);
      const kw = (it.fiche && it.fiche.kw && KW_BY_ID[it.fiche.kw]) || null;
      const fake = Object.assign({}, it, { call: Object.assign({}, it.call, { kw, dossier: Object.assign({}, it.call.dossier || {}, { patients: (it.victims || []).slice() }) }) });
      return o.call(this, fake);
    };
  }
  // État non-spoiler de complétude de la fiche en Mode Expert
  function getExpertFicheStatus(it){
    const f = (it && it.fiche) || {};
    const vics = (it && Array.isArray(it.victims)) ? it.victims : [];
    const hasCommune = !!(f.commune && String(f.commune).trim());
    const hasAddress = !!(
      (f.address && String(f.address).trim()) ||
      (f.streetName && String(f.streetName).trim()) ||
      (it && (it.motorwaySpot || it.waterSpot || it.maritimeSpot))
    );
    const hasCaller = !!((f.callerName && String(f.callerName).trim()) || (f.caller && String(f.caller).trim()) || (f.callerPhone && String(f.callerPhone).trim()));
    const hasKw = !!f.kw;
    const hasPzc = vics.length === 0 || vics.every(v => !!(v && v.pzc));
    const hasVictims = vics.length > 0 && vics.every(v =>
      v && (
        (v.name && String(v.name).trim()) ||
        (v.conscious && String(v.conscious).trim() !== "") ||
        (v.breathing && String(v.breathing).trim() !== "") ||
        (v.complaint && String(v.complaint).trim())
      )
    );
    const hasUnits = !!(it && Array.isArray(it.units) && it.units.length > 0);
    return {
      commune: hasCommune,
      address: hasAddress,
      caller: hasCaller,
      kw: hasKw,
      pzc: hasPzc,
      victims: hasVictims,
      units: hasUnits
    };
  }
  window.getExpertFicheStatus = getExpertFicheStatus;

  function expertScatterOffset(seedStr){
    let h = 2166136261;
    const s = String(seedStr || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const a = ((h >>> 0) % 360) * (Math.PI / 180);
    const r = 0.0018 + (((h >>> 16) & 0xff) / 255) * 0.0032; // ~200-550m déterministe
    return [Math.sin(a) * r, Math.cos(a) * r * 1.45];
  }

  function normLocStr(v){
    return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  }

  // La position de l'intervention suit la commune, l'adresse et le repère saisis à la main
  function syncExpertLocations(){
    if (typeof G === "undefined") return;
    if (typeof sessionActive !== "undefined" && !sessionActive) return;
    if (typeof simPaused !== "undefined" && simPaused) return;
    (G.ints || []).forEach(it => {
      if (it.closed || it.motorwaySpot || it.waterSpot || it.maritimeSpot || !expertFor(it)) return;
      if (typeof syncInterventionLocation === "function") {
        syncInterventionLocation(it, { isExpertSync: true });
        return;
      }
      const f = it.fiche || {};
      const comm = f.commune && typeof COMMUNES !== "undefined" && COMMUNES[f.commune];
      if (!comm) return;
      const addr = String(f.address || "").trim();
      const land = String(f.landmark || "").trim();
      const key = `${f.commune}|${addr}|${land}`;
      if (it._expertLocKey === key) return;
      it._expertLocKey = key;

      const dLoc = (it.dossier && it.dossier.location) || (it.call && it.call.dossier && it.call.dossier.location);
      const commMatch = dLoc && normLocStr(dLoc.commune) === normLocStr(f.commune);
      const addrNorm = normLocStr(addr);
      const dAddrNorm = dLoc ? normLocStr(dLoc.address) : "";
      let nextPos = null;
      if (commMatch && Array.isArray(dLoc.pos) && addrNorm.length >= 4 && dAddrNorm && (addrNorm === dAddrNorm || dAddrNorm.includes(addrNorm) || addrNorm.includes(dAddrNorm))) {
        nextPos = [dLoc.pos[0], dLoc.pos[1]];
      } else {
        const off = expertScatterOffset(`${it.id || ""}|${f.commune}|${addr}`);
        nextPos = [comm[0] + off[0], comm[1] + off[1]];
      }
      if (!it.pos || Math.abs(it.pos[0] - nextPos[0]) > 1e-6 || Math.abs(it.pos[1] - nextPos[1]) > 1e-6) {
        it.pos = nextPos;
      }
    });
  }
  window.syncExpertLocations = syncExpertLocations;
  setInterval(syncExpertLocations, 1000);

  // Pastille du mode dans la barre du haut & sélecteurs personnels (Assisté ↔ Semi-Auto ↔ Expert libre par joueur)
  function syncModeUi(){
    const mode = getGameMode();
    ["set_gameMode", "selPosteGameMode", "selJoinGameMode"].forEach(id => {
      const sel = document.getElementById(id);
      if (sel && sel.value !== mode) sel.value = mode;
    });
    const portalBtn = document.getElementById("btnPortalMode");
    if (portalBtn) {
      portalBtn.innerHTML = mode === "expert"
        ? '<span class="btn-icon">🎓</span> Mode : Expert'
        : (mode === "semi" ? '<span class="btn-icon">🟡</span> Mode : Semi-Auto' : '<span class="btn-icon">🟢</span> Mode : Assisté');
      portalBtn.style.borderColor = mode === "expert" ? "#f59e0b" : (mode === "semi" ? "#38bdf8" : "#22c55e");
      portalBtn.style.color = mode === "expert" ? "#fde68a" : (mode === "semi" ? "#bae6fd" : "#86efac");
    }
    pill();
  }
  window.syncModeUi = syncModeUi;

  function toggleGameMode(forceMode){
    if (typeof SET === "undefined") return "assiste";
    const cur = getGameMode();
    const order = ["assiste", "semi", "expert"];
    const next = (forceMode === "expert" || forceMode === "semi" || forceMode === "assiste")
      ? forceMode
      : order[(order.indexOf(cur) + 1) % order.length];
    SET.gameMode = next;
    if (typeof saveSettings === "function") saveSettings(SET);
    if (typeof G !== "undefined" && G.session && (typeof NET_ROLE === "undefined" || NET_ROLE !== "guest")) {
      G.session.settings = Object.assign({}, SET);
    }
    // Met à jour les interventions ouvertes appartenant au joueur local sans modifier celles des autres joueurs
    if (typeof G !== "undefined" && Array.isArray(G.ints)) {
      const me = lc(meName());
      const solo = (typeof NET_ROLE === "undefined" || NET_ROLE === "solo");
      G.ints.forEach(it => {
        if (!it || it.closed || it.ownerBot) return;
        const own = lc(it.owner);
        if ((solo && (!own || own === me)) || (me && own === me)) {
          it.gameMode = next;
          it.expert = (next === "expert");
          it.vehicleExpert = (next === "expert" || next === "semi");
          it.expertAutoArrival = !!(it.vehicleExpert && SET.expertAutoArrival);
        }
      });
    }
    syncModeUi();
    if (typeof rescheduleCalls === "function") rescheduleCalls();
    if (typeof updateCallEstimate === "function") updateCallEstimate();
    if (typeof logEv === "function") {
      logEv(next === "expert"
        ? "🎓 Mode Expert activé pour votre poste (+25 % pts · fiche manuelle & gestion véhicules)"
        : (next === "semi"
          ? "🟡 Mode Semi-Automatique activé (+15 % pts · fiche auto-remplie, gestion véhicules comme Expert)"
          : "🟢 Mode Assisté activé pour votre poste (fiche & actions véhicules automatiques)"), "ok");
    }
    if (typeof drawTop === "function") drawTop();
    if (typeof draw === "function") draw();
    if (typeof sync === "function") sync();
    return next;
  }
  window.toggleGameMode = toggleGameMode;

  let _lastPillMode = null;
  function bindModeControls(){
    ["selPosteGameMode", "selJoinGameMode"].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el._modeBound) {
        el._modeBound = true;
        el.value = getGameMode();
        el.addEventListener("change", () => toggleGameMode(el.value));
      }
    });
    const pb = document.getElementById("btnPortalMode");
    if (pb && !pb._modeBound) {
      pb._modeBound = true;
      pb.addEventListener("click", () => toggleGameMode());
    }
    syncModeUi();
  }
  window.bindModeControls = bindModeControls;

  function pill(){
    const ref = document.getElementById("pSpd");
    if (!ref) return;
    let p = document.getElementById("pMode");
    if (!p) {
      p = document.createElement("span");
      p.id = "pMode";
      p.className = "pill pill-switch";
      p.style.cursor = "pointer";
      ref.after(p);
      p.title = "Votre mode de jeu personnel : cliquer pour cycler Mode assisté → Mode semi-auto → Mode expert";
      p.addEventListener("click", () => toggleGameMode());
      _lastPillMode = null;
    }
    const mode = getGameMode();
    if (_lastPillMode === mode) return;
    _lastPillMode = mode;
    p.textContent = mode === "expert" ? "🎓 Mode expert" : (mode === "semi" ? "🟡 Mode semi-auto" : "🟢 Mode assisté");
    p.style.color = mode === "expert" ? "#fbbf24" : (mode === "semi" ? "#38bdf8" : "#4ade80");
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindModeControls);
    else bindModeControls();
  }
  setInterval(() => { pill(); bindModeControls(); }, 1500); pill();
})();
