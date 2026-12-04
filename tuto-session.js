// =========================================================================
// Tutoriel interactif en session & Mission Test guidée (BÊTA v5.7)
//  - Affiché aux nouveaux et anciens joueurs au démarrage d'une session tant
//    qu'ils n'ont pas terminé le tutoriel ou coché la case « Ne plus afficher ».
//  - Parcours détaillé selon le mode : Automatique (Assisté), Semi-Auto, Expert.
//  - Passable et relançable à tout moment depuis le bouton « 🎓 Tuto ».
// =========================================================================
(function(){
  const TUTO_STORAGE_PREFIX = "r14_tuto_session_v1_";

  function _esc(v){
    if (typeof esc === "function") return esc(v);
    return String(v == null ? "" : v).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function _userKey(){
    const u = (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "guest";
    return TUTO_STORAGE_PREFIX + String(u).trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
  }

  function getSessionTutoState(){
    const def = { dismissed: false, completed: false, completedModes: [], lastMode: "assiste", updatedAt: 0 };
    try {
      if (typeof localStorage === "undefined") return def;
      const raw = localStorage.getItem(_userKey());
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return Object.assign({}, def, parsed && typeof parsed === "object" ? parsed : {});
    } catch (e) {
      return def;
    }
  }

  function saveSessionTutoState(st){
    try {
      if (typeof localStorage === "undefined") return;
      const clean = Object.assign({ dismissed: false, completed: false, completedModes: [], lastMode: "assiste" }, st || {}, { updatedAt: Date.now() });
      localStorage.setItem(_userKey(), JSON.stringify(clean));
    } catch (e) {}
  }

  function setSessionTutoDismissed(flag){
    const st = getSessionTutoState();
    st.dismissed = !!flag;
    if (!flag) st.completed = false;
    saveSessionTutoState(st);
    refreshSessionTutorialUi();
    return st;
  }

  function markSessionTutoCompleted(mode){
    const st = getSessionTutoState();
    st.completed = true;
    st.dismissed = true;
    st.lastMode = mode || (typeof getGameMode === "function" ? getGameMode() : "assiste");
    if (!Array.isArray(st.completedModes)) st.completedModes = [];
    if (st.lastMode && !st.completedModes.includes(st.lastMode)) st.completedModes.push(st.lastMode);
    saveSessionTutoState(st);
    refreshSessionTutorialUi();
    return st;
  }

  function shouldAutoOpenSessionTutorial(){
    if (typeof window !== "undefined" && window._tutoHiddenThisSession) return false;
    const st = getSessionTutoState();
    return !st.dismissed && !st.completed;
  }

  const SESSION_TUTO_MODES = {
    assiste: {
      id: "assiste",
      badge: "🟢 Mode Automatique (Assisté)",
      title: "Automatique (Assisté)",
      subtitle: "Idéal pour débuter : la fiche 112 se remplit automatiquement lors des questions et les secours enchaînent leurs gestes sur place.",
      steps: [
        {
          title: "1. Lancer et décrocher la Mission Test",
          goal: "Cliquez sur « 🚨 Lancer la Mission Test » ci-dessus, puis cliquez sur « 📞 Prendre l'appel suivant » (ou sur l'appel vert qui sonne en haut).",
          detail: "En Mode Automatique (Assisté), les lignes d'appel apparaissent dans la barre du haut avec le délai avant appel manqué (aucune pénalité sur la mission test). Décrochez pour ouvrir le dialogue avec l'appelant.",
          tip: "Raccourci : la barre d'outils en haut vous permet aussi de mettre en pause (⏸ Pause) à tout moment."
        },
        {
          title: "2. Interroger l'appelant (remplissage automatique)",
          goal: "Posez 3 ou 4 questions rapides (Localisation, Que se passe-t-il ?, Identité, Conscience/Respiration) en bas à gauche.",
          detail: "À chaque réponse de l'appelant, la Fiche d'intervention au centre se remplit automatiquement (commune, adresse, motif, victime, PZC) et la carte zoome sur le lieu exact.",
          tip: "Pour un arrêt cardiaque (ACR), utilisez le guidage MCE au téléphone pour maintenir la victime en vie avant l'arrivée du VSAV."
        },
        {
          title: "3. Rassurer et déclencher les secours",
          goal: "Cliquez sur « J'envoie les secours », puis « ⚡ Déclencher les secours les plus proches » (ou ouvrez l'onglet « 🚒 Ressources » pour choisir librement un véhicule).",
          detail: "Les moyens proposés correspondent au motif (ex. VSAV pour malaise). Vous pouvez aussi à tout moment rechercher, filtrer par corps et engager n'importe quel véhicule libre dans Ressources, même avant d'avoir renseigné un mot-clé.",
          tip: "Les bateaux (SNSM, BLS, VSM, BFL…) restent exclusivement sur l'eau et les engagements sur la terre ferme ou un autre bassin sont bloqués."
        },
        {
          title: "4. Suivre l'intervention & orienter vers un hôpital",
          goal: "Observez le véhicule sur la carte : sur place (Statut 4), les soins démarrent automatiquement, puis l'équipage vous appelle en Radio (Statut 5).",
          detail: "Cliquez sur l'alerte Radio ou dans la fiche victime pour choisir l'hôpital d'accueil (les pastilles vertes indiquent un service adapté et des lits libres). L'ambulance ou le VSAV part ensuite en Statut 7 vers l'hôpital.",
          tip: "Si la victime passe sous 30 % de santé, un SMUR est demandé : le VSAV ne transporte qu'une fois la victime stabilisée ≥ 30 %."
        },
        {
          title: "5. Hôpitaux : bilan SU, mutations & alertes hôpital plein",
          goal: "Ouvrez l'onglet « 🏥 Hôpitaux » : le patient passe un bilan SU (+ imagerie si besoin), puis vous le mutez vers le service proposé (ou CH équipé).",
          detail: "Important : quand les soins atteignent 100 %, les patients ne sortent PLUS automatiquement ! Si le patient ne peut pas rentrer seul, cliquez « 📞 Demander si un proche peut venir » puis validez la sortie ou demandez un « 🚐 Transport retour domicile » (VSL / AMB). Si un hôpital devient plein à cause de sorties non faites, une alerte rouge + bip sonore vous prévient en haut.",
          tip: "Pour une mutation inter-hôpitaux : un SMUR seul ne transporte jamais ! Il faut une UMH / AR autonome, ou un binôme Ambulance/VSAV + SMUR (qui attend l'arrivée des deux véhicules)."
        },
        {
          title: "6. Alertes Transports & SOS + Clôturer la fiche",
          goal: "Surveillez le bandeau et les alertes « 🚑 Transports & SOS » en haut, et clôturez la fiche une fois l'équipage revenu en caserne.",
          detail: "Dès qu'une demande hors régulation (Transfert CH, Retour domicile ou Visite SOS Médecins) arrive, une alerte sonore, un toast et un bandeau avec bouton « ⚡ Engager » s'affichent pour ne jamais en louper.",
          tip: "Cochez la case ci-dessous si vous maîtrisez ce mode, ou changez d'onglet en haut de cette fenêtre pour découvrir Semi-Automatique et Expert."
        }
      ]
    },
    semi: {
      id: "semi",
      badge: "🟡 Mode Semi-Automatique (+15 % pts)",
      title: "Semi-Automatique (+15 %)",
      subtitle: "Compromis tactique : la fiche se remplit toute seule pendant l'appel, mais vous commandez manuellement chaque véhicule sur le terrain.",
      steps: [
        {
          title: "1. Lancer et décrocher la Mission Test",
          goal: "Cliquez sur « 🚨 Lancer la Mission Test » puis décrochez la ligne. Vérifiez que votre pastille en haut affiche « 🟡 Mode semi-auto ».",
          detail: "Le mode est personnel à votre poste (vous pouvez le basculer à tout moment en cliquant sur la pastille Mode en barre du haut ou via le bouton « Activer ce mode » ci-dessus).",
          tip: "Le mode Semi-Automatique accorde un bonus de +15 % de points à la clôture."
        },
        {
          title: "2. Interroger l'appelant (fiche auto-remplie)",
          goal: "Posez les questions rapides d'adresse, motif et bilan victime : la fiche se remplit automatiquement comme en mode Assisté.",
          detail: "Vérifiez bien la commune, le motif et l'état de la victime (Conscient / Respire / PZC) avant de raccrocher et d'engager les moyens.",
          tip: "Vous gagnez du temps à la prise d'appel tout en gardant la main sur toutes les opérations terrain."
        },
        {
          title: "3. Engager les secours",
          goal: "Cliquez sur « ⚡ Déclencher les secours les plus proches » ou choisissez manuellement vos moyens dans Ressources.",
          detail: "Un VSAV part vers le lieu de prise en charge. Pendant son trajet (Statut 3), suivez sa trajectoire OSRM en temps réel sur la carte.",
          tip: "Vous pouvez engager plusieurs moyens si besoin (SMUR si détresse vitale, FPT pour incendie/désincarcération, etc.)."
        },
        {
          title: "4. Commander manuellement l'action sur place (Statut 4)",
          goal: "À l'arrivée du véhicule, cliquez sur l'alerte « 🎓 Action demandée » (barre haute ou Suivi d'intervention) et ordonnez le bilan / les soins.",
          detail: "Contrairement au mode Automatique, aucun véhicule n'agit sans votre ordre ! À chaque étape (arrivée puis fin d'opération), choisissez l'action métier dans le menu contextuel.",
          tip: "Astuce : l'option « Validation auto à l'arrivée » dans ⚙ Paramètres permet de lancer la première action automatiquement si vous le préférez."
        },
        {
          title: "5. Choisir l'hôpital et ordonner l'évacuation (Statut 7)",
          goal: "Une fois le bilan terminé, sélectionnez l'hôpital d'accueil dans la carte d'action de l'équipage et ordonnez le départ en transport.",
          detail: "S'il s'agit d'un renfort SMUR demandé par radio, le VSAV attend que le médecin SMUR ait terminé son examen avant de pouvoir évacuer.",
          tip: "À l'arrivée aux urgences (Statut 8), confirmez le retour disponible en caserne une fois la transmission terminée."
        },
        {
          title: "6. Hôpitaux, Mutations inter-CH & Transports / SOS",
          goal: "Gérez les patients aux Urgences (« 🏥 Hôpitaux »), les mutations en binôme AMB/VSAV + SMUR (ou UMH) et les sorties manuelles.",
          detail: "Sur une mutation inter-hôpitaux ou un retour à domicile, une barre de progression suit chaque véhicule engagé en direct. Ne laissez pas un hôpital se remplir : contactez un proche ou commandez un VSL/AMB.",
          tip: "Les demandes Transports & SOS déclenchent une alerte en haut avec engagement direct en 1 clic."
        },
        {
          title: "7. Libérer les engins & Clôturer la fiche",
          goal: "Ordonnez « 🔄 Retour disponible en caserne » puis cliquez sur « Clôturer » (ou laissez la clôture finale).",
          detail: "Votre mission test est validée avec le bonus +15 % Semi-Automatique.",
          tip: "Prêt pour plus de réalisme ? Essayez l'onglet 🎓 Expert !"
        }
      ]
    },
    expert: {
      id: "expert",
      badge: "🎓 Mode Expert (+25 % pts)",
      title: "Expert (+25 %)",
      subtitle: "Simulation intégrale 112/15/17 : saisie 100 % manuelle de la fiche pendant l'appel + commandement complet de tous les véhicules.",
      steps: [
        {
          title: "1. Passer en Mode Expert & Lancer la Mission Test",
          goal: "Activez « 🎓 Mode expert » (bouton « Activer ce mode » ci-dessus si nécessaire), lancez la Mission Test et décrochez la ligne.",
          detail: "En Mode Expert (+25 % pts), rien ne s'écrit tout seul sur la fiche : vous écoutez l'appelant et renseignez chaque champ comme un véritable opérateur CTA/SAMU.",
          tip: "Rassurez-vous : en cas de blocage sur une ancienne fiche, un outil admin ou le passage de mode reste disponible sans perte de session."
        },
        {
          title: "2. Interroger et remplir la Fiche manuellement",
          goal: "Posez toutes les questions clés puis remplissez à la main : Commune (avec code postal), Adresse, Motif (PZC), Identité & Bilan victime (Conscient / Respire).",
          detail: "Utilisez la barre de recherche dans « Motif » (ex: malaise, douleur, chute) et vérifiez la saisie d'adresse avec la Base Adresse Nationale (BAN) pour placer exactement le marqueur sur la carte.",
          tip: "En mode Expert, les questions suggérées s'adaptent au motif que VOUS avez sélectionné, sans spoiler."
        },
        {
          title: "3. Dimensionner et engager vos moyens",
          goal: "Raccrochez avec « J'envoie les secours » et engagez les véhicules depuis « 🚒 Ressources » ou la dotation proposée.",
          detail: "Sans mot-clé choisi au préalable, l'onglet Ressources reste malgré tout accessible avec recherche tolérante aux fautes de frappe et filtres par service.",
          tip: "Si vous transférez un patient grave entre deux hôpitaux, n'oubliez pas : un SMUR seul ne transporte pas — associez AMB/VSAV + SMUR ou envoyez une UMH/AR."
        },
        {
          title: "4. Piloter les actions terrain des véhicules (Statut 4)",
          goal: "À l'arrivée sur zone, ouvrez l'alerte « 🎓 » de l'engin et sélectionnez manuellement l'action adaptée (Bilan X-A-B-C-D-E, Sécurisation, Extinction, etc.).",
          detail: "Chaque catégorie de véhicule dispose de ses actions officielles Alertes Spéciales. En présence d'une victime en ACR, lancez immédiatement Réanimation + demande SMUR.",
          tip: "En Cellule de Crise COD, les demandes d'ordre s'affichent aussi directement dans la Fiche Catastrophe."
        },
        {
          title: "5. Réguler l'évacuation & la transmission hospitalière",
          goal: "Choisissez l'hôpital adapté au PZC, validez le départ Statut 7, puis libérez l'équipage après la transmission aux Urgences (Statut 8).",
          detail: "Si un véhicule Technique/FDO ou Ambulance attend un partenaire (SMUR, dépanneuse, renfort), le motif de retenue est affiché clairement dans sa carte d'ordre.",
          tip: "La pastille Statut 8 vous permet aussi de maintenir un équipage en standby sur secteur hôpital si besoin."
        },
        {
          title: "6. Hôpitaux (SU -> Mutation -> Sortie) & Alertes Secondaires",
          goal: "Suivez l'examen SU, validez la mutation vers le service cible (ou transfert inter-CHU synchro), puis gérez manuellement la sortie à 100 %.",
          detail: "Aucune sortie n'est automatique : un patient âgé, UA ou opéré ne peut pas rentrer seul (demandez un proche ou un VSL/AMB retour domicile). Répondez aussi aux alertes « Hôpital plein » et « Transports & SOS » en haut d'écran.",
          tip: "Chaque véhicule d'une mutation affiche sa barre de progression en direct et son bouton « 🎯 Suivre » dans la carte du patient."
        },
        {
          title: "7. Confirmer le retour & Clôturer la mission (+25 %)",
          goal: "Vérifiez que tous les engins sont en retour disponible (Statut 1/2) et cliquez sur « Clôturer » pour encaisser le score Expert +25 %.",
          detail: "Vous maîtrisez désormais la chaîne complète 18/112, SAMU 15, Police 17 et Mod-RMED en Mode Expert.",
          tip: "Cochez « Ne plus afficher au démarrage » pour être tranquille lors de vos prochaines gardes, ou cliquez sur « 🎓 Tuto » quand vous voulez."
        }
      ]
    }
  };

  let _tutoOpen = false;
  let _tutoMinimized = false;
  let _tutoModeView = null;
  let _tutoStepIdx = 0;

  function _resolveActiveModeView(){
    if (_tutoModeView && SESSION_TUTO_MODES[_tutoModeView]) return _tutoModeView;
    const gm = typeof getGameMode === "function" ? getGameMode() : "assiste";
    _tutoModeView = SESSION_TUTO_MODES[gm] ? gm : "assiste";
    return _tutoModeView;
  }

  function findActiveTutorialObjects(){
    const calling = (typeof G !== "undefined" && Array.isArray(G.calls))
      ? G.calls.find(c => c && c.isTutorialTest && c.state === "ringing")
      : null;
    const activeInt = (typeof G !== "undefined" && Array.isArray(G.ints))
      ? G.ints.find(i => i && i.isTutorialTest && !i.closed)
      : null;
    const closedInt = (typeof G !== "undefined" && Array.isArray(G.ints))
      ? G.ints.find(i => i && i.isTutorialTest && i.closed)
      : null;
    return { calling, activeInt, closedInt };
  }

  function detectTutorialProgress(mode){
    const objs = findActiveTutorialObjects();
    const it = objs.activeInt || objs.closedInt;
    const started = !!(objs.calling || it);
    const answered = !!it;
    const qCount = it && Array.isArray(it.chat) ? it.chat.filter(m => m && m.who === "op").length : 0;
    const f = (it && it.fiche) || {};
    const ficheReady = !!(it && f.commune && f.kw && Array.isArray(it.victims) && it.victims.length > 0 && it.victims[0].pzc);
    const hasUnits = !!(it && Array.isArray(it.units) && it.units.length > 0);
    const arrived = !!(it && Array.isArray(it.units) && it.units.some(u => u && (u.phase === "scene" || u.phase === "toHosp" || u.phase === "atHosp" || u.phase === "back")));
    const evacedOrHosp = !!(it && ((Array.isArray(it.units) && it.units.some(u => u && (u.phase === "toHosp" || u.phase === "atHosp" || u.expertStage === "working" || u.expertStage === "toHosp"))) || (Array.isArray(it.victims) && it.victims.some(v => v && (v.dest || v.status === "arrive_hopital")))));
    const closed = !objs.activeInt && !objs.calling && !!(objs.closedInt);

    const doneFlags = mode === "assiste"
      ? [answered, qCount >= 2 || ficheReady, hasUnits, evacedOrHosp || arrived, closed || evacedOrHosp, closed]
      : (mode === "semi"
        ? [answered, qCount >= 2 || ficheReady, hasUnits, arrived, evacedOrHosp, evacedOrHosp || closed, closed]
        : [answered, ficheReady, hasUnits, arrived, evacedOrHosp, evacedOrHosp || closed, closed]);

    return {
      started, answered, qCount, ficheReady, hasUnits, arrived, evacedOrHosp, closed,
      calling: objs.calling,
      activeInt: objs.activeInt,
      doneFlags
    };
  }

  function spawnTutorialTestMission(){
    if (typeof G === "undefined") return { ok: false, error: "Simulation non initialisée." };
    const objs = findActiveTutorialObjects();
    if (objs.calling) {
      if (typeof drawCalls === "function") drawCalls();
      if (typeof logEv === "function") logEv("🎓 L'appel de Mission Test sonne déjà dans la barre des lignes en haut — cliquez pour décrocher.", "p2");
      refreshSessionTutorialUi();
      return { ok: true, existing: true, call: objs.calling };
    }
    if (objs.activeInt) {
      if (typeof selectIntervention === "function") {
        selectIntervention(objs.activeInt.id);
      } else if (typeof window !== "undefined" && typeof cur !== "undefined") {
        window.cur = objs.activeInt.id;
      }
      if (typeof draw === "function") draw();
      refreshSessionTutorialUi();
      return { ok: true, existing: true, intObj: objs.activeInt };
    }

    const kwObj = (typeof KW_BY_ID !== "undefined" && KW_BY_ID.malaise)
      || (typeof KEYWORDS !== "undefined" && Array.isArray(KEYWORDS) && KEYWORDS[0])
      || { id: "malaise", l: "Malaise / Personne affaiblie", pr: 2, sp: true, n: { VSAV: 1 } };
    const deptChef = (typeof DEPT !== "undefined" && DEPT && DEPT.chefLieu) || "Caen";
    const cPos = (typeof COMMUNES !== "undefined" && COMMUNES && Array.isArray(COMMUNES[deptChef]))
      ? COMMUNES[deptChef].slice()
      : [49.1829, -0.3707];
    const cp = (typeof lookupPostalCodeSync === "function" ? lookupPostalCodeSync(deptChef) : "") || ((typeof DEPT !== "undefined" && DEPT && DEPT.code) ? `${String(DEPT.code).padStart(2, "0")}000` : "14000");

    const testPatient = {
      name: "Jean-Luc Bernard",
      age: 54,
      sex: "homme",
      conscious: "oui",
      breathing: "oui",
      complaint: "Malaise avec vertiges et sueurs froides",
      pzc: "U04",
      hp: 62
    };
    const dossier = {
      kwId: kwObj.id,
      caller: "Claire Bernard",
      callerPhone: "06 12 34 56 78",
      commune: deptChef,
      postalCode: cp,
      streetNum: "14",
      streetName: "Rue Saint-Pierre",
      address: `14 Rue Saint-Pierre, ${cp} ${deptChef}`,
      landmark: "En face de la boulangerie (Mission Test Tuto)",
      buildingType: "maison",
      floor: "RDC",
      context: "Mission d'entraînement guidée : malaise à domicile sans détresse vitale immédiate.",
      opening: `Bonjour, c'est pour mon mari Jean-Luc (54 ans) au 14 Rue Saint-Pierre à ${deptChef} : il vient de faire un malaise avec vertiges !`,
      patients: [testPatient],
      location: { pos: cPos.slice(), commune: deptChef, postalCode: cp, address: `14 Rue Saint-Pierre, ${cp} ${deptChef}`, source: "tutorial" }
    };

    const c = {
      id: G.nextCall ? G.nextCall++ : Math.floor(Date.now() % 100000),
      kw: kwObj,
      commune: deptChef,
      born: Date.now(),
      state: "ringing",
      dossier,
      phone: "06 12 34 56 78",
      isTutorialTest: true
    };
    if (!Array.isArray(G.calls)) G.calls = [];
    G.calls.unshift(c);

    // Associer le marqueur isTutorialTest dès le décrochage
    if (!window._frTutoAnswerHooked && typeof answerCall === "function") {
      window._frTutoAnswerHooked = true;
      const origAns = answerCall;
      window.answerCall = function(id){
        const res = origAns.apply(this, arguments);
        if (res && res.call && res.call.isTutorialTest) {
          res.isTutorialTest = true;
        }
        return res;
      };
    }

    if (typeof logEv === "function") {
      logEv(`🎓 Mission Test lancée (${deptChef}) — décrochez l'appel en haut pour commencer le guide !`, "ok", "p2");
    }
    if (typeof emit === "function") emit();
    if (typeof draw === "function") draw();
    refreshSessionTutorialUi();
    return { ok: true, call: c };
  }

  function cleanUnusedTutorialTestCall(){
    if (typeof G === "undefined" || !Array.isArray(G.calls)) return;
    const hadRinging = G.calls.some(c => c && c.isTutorialTest && c.state === "ringing");
    if (hadRinging) {
      G.calls = G.calls.filter(c => !(c && c.isTutorialTest && c.state === "ringing"));
      if (typeof drawCalls === "function") drawCalls();
    }
  }

  function openSessionTutorial(opts){
    opts = opts || {};
    if (opts.mode && SESSION_TUTO_MODES[opts.mode]) {
      _tutoModeView = opts.mode;
    } else if (opts.manual || !_tutoModeView) {
      const gm = typeof getGameMode === "function" ? getGameMode() : "assiste";
      _tutoModeView = SESSION_TUTO_MODES[gm] ? gm : "assiste";
    }
    if (typeof opts.stepIdx === "number") _tutoStepIdx = Math.max(0, opts.stepIdx);
    _tutoOpen = true;
    _tutoMinimized = false;
    if (typeof window !== "undefined") window._tutoHiddenThisSession = false;
    refreshSessionTutorialUi();
    return true;
  }

  function closeSessionTutorial(opts){
    opts = opts || {};
    if (opts.permanent) {
      setSessionTutoDismissed(true);
    } else if (typeof window !== "undefined") {
      window._tutoHiddenThisSession = true;
    }
    if (opts.skip) {
      cleanUnusedTutorialTestCall();
    }
    _tutoOpen = false;
    refreshSessionTutorialUi();
    return true;
  }

  function maybeAutoOpenSessionTutorial(){
    if (typeof sessionActive !== "undefined" && !sessionActive) return false;
    if (!shouldAutoOpenSessionTutorial()) return false;
    return openSessionTutorial({ auto: true });
  }

  function setSessionTutoStep(idx){
    const mode = _resolveActiveModeView();
    const steps = SESSION_TUTO_MODES[mode].steps;
    _tutoStepIdx = Math.max(0, Math.min(steps.length - 1, Number(idx) || 0));
    refreshSessionTutorialUi();
    return _tutoStepIdx;
  }

  function setSessionTutoMode(mode, applyToGame){
    if (!SESSION_TUTO_MODES[mode]) return false;
    _tutoModeView = mode;
    _tutoStepIdx = 0;
    if (applyToGame && typeof toggleGameMode === "function") {
      toggleGameMode(mode);
    }
    refreshSessionTutorialUi();
    return true;
  }

  function toggleSessionTutoMinimize(){
    _tutoMinimized = !_tutoMinimized;
    refreshSessionTutorialUi();
    return _tutoMinimized;
  }

  function renderSessionTutorialHtml(){
    const mode = _resolveActiveModeView();
    const curGameMode = typeof getGameMode === "function" ? getGameMode() : "assiste";
    const meta = SESSION_TUTO_MODES[mode];
    const steps = meta.steps;
    if (_tutoStepIdx >= steps.length) _tutoStepIdx = steps.length - 1;
    const step = steps[_tutoStepIdx];
    const st = getSessionTutoState();
    const prog = detectTutorialProgress(mode);
    const stepDone = !!(prog.doneFlags && prog.doneFlags[_tutoStepIdx]);

    if (_tutoMinimized) {
      return `
        <div class="tuto-pop-min">
          <span>🎓 <b>Tuto ${_esc(meta.title)}</b> · Étape ${_tutoStepIdx + 1}/${steps.length}</span>
          <div class="tuto-pop-min-acts">
            <button type="button" class="btn btn-sm acc" data-tuto-min="0" title="Agrandir le tutoriel">🗖 Ouvrir</button>
            <button type="button" class="btn btn-sm" data-tuto-skip="1" title="Passer le tutoriel pour cette session">⏭️ Passer</button>
          </div>
        </div>
      `;
    }

    const modeTabsHtml = ["assiste", "semi", "expert"].map(mk => {
      const m = SESSION_TUTO_MODES[mk];
      const active = mk === mode;
      const isCur = mk === curGameMode;
      const lbl = mk === "assiste" ? "🟢 Automatique" : (mk === "semi" ? "🟡 Semi-Auto" : "🎓 Expert");
      return `<button type="button" class="tuto-pop-tab ${active ? "on" : ""}" data-tuto-mode="${mk}">${lbl}${isCur ? " ✓" : ""}</button>`;
    }).join("");

    let missionBarHtml = "";
    if (!prog.started) {
      missionBarHtml = `
        <div class="tuto-pop-testbar">
          <div>
            <b>🧪 Mission Test guidée disponible</b>
            <small>Crée un appel d'entraînement sans pénalité pour pratiquer en conditions réelles.</small>
          </div>
          <button type="button" class="btn btn-sm acc-green" data-tuto-spawn="1">🚨 Lancer la Mission Test</button>
        </div>`;
    } else if (prog.calling) {
      missionBarHtml = `
        <div class="tuto-pop-testbar active">
          <div>
            <b>📞 Appel de Mission Test en attente !</b>
            <small>Cliquez sur « 📞 Prendre l'appel » en haut pour ouvrir le dossier test (${_esc(prog.calling.commune)}).</small>
          </div>
          <span class="tuto-pop-live-pill">Sonnerie en cours</span>
        </div>`;
    } else if (prog.activeInt) {
      const uCnt = Array.isArray(prog.activeInt.units) ? prog.activeInt.units.length : 0;
      missionBarHtml = `
        <div class="tuto-pop-testbar active">
          <div>
            <b>🚨 Mission Test #${_esc(prog.activeInt.id)} en cours (${_esc(prog.activeInt.fiche?.commune || "")})</b>
            <small>${uCnt ? `${uCnt} moyen(s) engagé(s)` : "Remplissez/engagez vos secours puis suivez les étapes"}</small>
          </div>
          <button type="button" class="btn btn-sm acc" data-open-fiche="${_esc(prog.activeInt.id)}">📂 Ouvrir la fiche</button>
        </div>`;
    } else if (prog.closed) {
      missionBarHtml = `
        <div class="tuto-pop-testbar done">
          <div>
            <b>✅ Mission Test terminée !</b>
            <small>Vous pouvez en relancer une dans un autre mode ou terminer le tutoriel.</small>
          </div>
          <button type="button" class="btn btn-sm" data-tuto-spawn="1">🔁 Nouvelle Mission Test</button>
        </div>`;
    }

    const stepDots = steps.map((s, idx) => {
      const d = !!(prog.doneFlags && prog.doneFlags[idx]);
      return `<button type="button" class="tuto-pop-dot ${idx === _tutoStepIdx ? "cur" : ""} ${d ? "done" : ""}" data-tuto-step="${idx}" title="${_esc(s.title)}">${d ? "✓" : (idx + 1)}</button>`;
    }).join("");

    return `
      <div class="tuto-pop-head">
        <div>
          <div class="tuto-pop-kicker">🎓 GUIDE INTERACTIF EN SESSION · ${_esc(meta.badge)}</div>
          <div class="tuto-pop-sub">${_esc(meta.subtitle)}</div>
        </div>
        <div class="tuto-pop-winbtns">
          <button type="button" class="btn btn-sm" data-tuto-min="1" title="Réduire dans un coin de l'écran">🗕</button>
          <button type="button" class="btn btn-sm red" data-tuto-close="1" title="Fermer (reprendra au prochain lancement sauf si la case ci-dessous est cochée)">✕</button>
        </div>
      </div>

      <div class="tuto-pop-modes">
        <div class="tuto-pop-tabs">${modeTabsHtml}</div>
        ${mode !== curGameMode
          ? `<button type="button" class="btn btn-sm acc" data-tuto-apply-mode="${mode}" title="Basculer immédiatement votre session sur ce mode">🔄 Passer ma session en ${_esc(meta.title)}</button>`
          : `<span class="tuto-pop-mode-ok">Mode actif sur votre poste</span>`}
      </div>

      ${missionBarHtml}

      <div class="tuto-pop-dots">${stepDots}</div>

      <div class="tuto-pop-stepbox ${stepDone ? "done" : ""}">
        <div class="tuto-pop-stephead">
          <h4>${_esc(step.title)}</h4>
          ${stepDone
            ? `<span class="tuto-pop-badge ok">✅ Étape réalisée</span>`
            : `<span class="tuto-pop-badge">Étape ${_tutoStepIdx + 1} / ${steps.length}</span>`}
        </div>
        <div class="tuto-pop-goal"><b>🎯 À faire :</b> ${_esc(step.goal)}</div>
        <p class="tuto-pop-detail">${_esc(step.detail)}</p>
        <div class="tuto-pop-tip">💡 <b>Astuce :</b> ${_esc(step.tip)}</div>
      </div>

      <div class="tuto-pop-foot">
        <label class="tuto-pop-chk">
          <input type="checkbox" id="tutoSessionDoneChk" ${st.dismissed ? "checked" : ""}>
          <span>J'ai compris — ne plus afficher automatiquement ce tutoriel au démarrage</span>
        </label>
        <div class="tuto-pop-nav">
          <button type="button" class="btn btn-sm" data-tuto-prev="1" ${_tutoStepIdx <= 0 ? "disabled" : ""}>⬅ Précédent</button>
          ${_tutoStepIdx < steps.length - 1
            ? `<button type="button" class="btn btn-sm acc" data-tuto-next="1">Suivant ➡</button>`
            : `<button type="button" class="btn btn-sm acc-green" data-tuto-finish="1">✅ Terminer le tuto</button>`}
          <button type="button" class="btn btn-sm" data-tuto-skip="1" title="Passer le tutoriel maintenant (relançable à tout moment via 🎓 Tuto)">⏭️ Passer le tuto</button>
        </div>
      </div>
    `;
  }

  function refreshSessionTutorialUi(){
    if (typeof document === "undefined" || !document.body) return;
    let el = document.getElementById("sessionTutoPopup");
    const active = typeof sessionActive !== "undefined" ? !!sessionActive : true;
    if (!_tutoOpen || !active) {
      if (el) el.hidden = true;
      return;
    }
    if (!el) {
      el = document.createElement("aside");
      el.id = "sessionTutoPopup";
      el.className = "session-tuto-popup";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Tutoriel interactif et mission test");
      document.body.appendChild(el);
      el.addEventListener("click", ev => {
        const b = ev.target && ev.target.closest ? ev.target.closest("[data-tuto-mode],[data-tuto-apply-mode],[data-tuto-spawn],[data-tuto-step],[data-tuto-prev],[data-tuto-next],[data-tuto-finish],[data-tuto-skip],[data-tuto-min],[data-tuto-close],[data-open-fiche]") : null;
        if (!b) return;
        if (b.dataset.tutoMode) { setSessionTutoMode(b.dataset.tutoMode, false); return; }
        if (b.dataset.tutoApplyMode) { setSessionTutoMode(b.dataset.tutoApplyMode, true); return; }
        if (b.dataset.tutoSpawn) { spawnTutorialTestMission(); return; }
        if (b.dataset.tutoStep !== undefined) { setSessionTutoStep(Number(b.dataset.tutoStep)); return; }
        if (b.dataset.tutoPrev) { setSessionTutoStep(_tutoStepIdx - 1); return; }
        if (b.dataset.tutoNext) { setSessionTutoStep(_tutoStepIdx + 1); return; }
        if (b.dataset.tutoFinish) {
          markSessionTutoCompleted(_resolveActiveModeView());
          _tutoOpen = false;
          if (typeof logEv === "function") logEv("🎓 Tutoriel terminé — vous pouvez le relancer à tout moment via le bouton « 🎓 Tuto ».", "ok");
          refreshSessionTutorialUi();
          return;
        }
        if (b.dataset.tutoSkip || b.dataset.tutoClose) {
          const chk = document.getElementById("tutoSessionDoneChk");
          closeSessionTutorial({ permanent: !!(chk && chk.checked), skip: !!b.dataset.tutoSkip });
          return;
        }
        if (b.dataset.tutoMin !== undefined) {
          _tutoMinimized = b.dataset.tutoMin === "1";
          refreshSessionTutorialUi();
          return;
        }
        if (b.dataset.openFiche && typeof openFicheModalOrSelect === "function") {
          openFicheModalOrSelect(b.dataset.openFiche);
        } else if (b.dataset.openFiche && typeof selectInt === "function") {
          selectInt(b.dataset.openFiche);
        }
      });
      el.addEventListener("change", ev => {
        if (ev.target && ev.target.id === "tutoSessionDoneChk") {
          setSessionTutoDismissed(!!ev.target.checked);
        }
      });
    }
    el.hidden = false;
    el.classList.toggle("minimized", _tutoMinimized);
    el.innerHTML = renderSessionTutorialHtml();
  }

  window.SESSION_TUTO_MODES = SESSION_TUTO_MODES;
  window.getSessionTutoState = getSessionTutoState;
  window.saveSessionTutoState = saveSessionTutoState;
  window.setSessionTutoDismissed = setSessionTutoDismissed;
  window.markSessionTutoCompleted = markSessionTutoCompleted;
  window.shouldAutoOpenSessionTutorial = shouldAutoOpenSessionTutorial;
  window.spawnTutorialTestMission = spawnTutorialTestMission;
  window.detectTutorialProgress = detectTutorialProgress;
  window.openSessionTutorial = openSessionTutorial;
  window.closeSessionTutorial = closeSessionTutorial;
  window.maybeAutoOpenSessionTutorial = maybeAutoOpenSessionTutorial;
  window.setSessionTutoStep = setSessionTutoStep;
  window.setSessionTutoMode = setSessionTutoMode;
  window.toggleSessionTutoMinimize = toggleSessionTutoMinimize;
  window.renderSessionTutorialHtml = renderSessionTutorialHtml;
  window.refreshSessionTutorialUi = refreshSessionTutorialUi;
})();
