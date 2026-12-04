// =========================================================================
// Moyens spécialisés & renforts extra-départementaux : intégration au jeu (v0.89)
// Fiches véhicules, vitesses (hélicoptères en vol direct), forces spéciales,
// comptes rendus radio, et proposition de renforts des départements voisins
// quand plus aucun engin local n'est disponible.
// Chargé en dernier (après ui.js, radio.js, vehicles.js).
// =========================================================================
(function(){
  if (typeof TYPES === "undefined") return;
  const AIR = window.AIR_TYPES || ["HELISMUR", "DRAGON", "HELIGEND", "CANADAIR", "DASH", "HBE", "ABE", "CAIMAN_MN", "AVION_RECON", "AVION_EVASAN"];
  const SEA = window.SEA_TYPES || ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"];
  const R = a => a[Math.floor(Math.random() * a.length)];

  // ---------- 2. Fiches pédagogiques et silhouettes ----------
  if (typeof VEH_INFO !== "undefined") Object.assign(VEH_INFO, {
    CYNO: { full: "Équipe cynotechnique des sapeurs-pompiers", role: "Maîtres-chiens et chiens de recherche : personnes disparues, victimes sous les décombres après un effondrement ou une explosion.", crew: "2 à 3 conducteurs cynotechniques et leurs chiens" },
    CYNOFDO: { full: "Équipe cynotechnique gendarmerie / police", role: "Chiens spécialisés : détection d'explosifs (colis suspect), de stupéfiants, pistage d'un suspect ou d'une personne égarée.", crew: "1 à 2 maîtres-chiens" },
    MOTO: { full: "Motocyclistes de la police ou de la gendarmerie", role: "Interviennent vite dans la circulation : accidents, refus d'obtempérer, escortes, régulation du trafic.", crew: "1 motard par moto, souvent en binôme" },
    HELISMUR: { full: "Hélicoptère sanitaire du SAMU (H-SMUR)", role: "Amène un médecin très vite sur les lieux éloignés et transporte le patient grave directement vers l'hôpital adapté.", crew: "Pilote, médecin, infirmier" },
    DRAGON: { full: "Hélicoptère Dragon de la Sécurité civile", role: "Secours en mer, sur les falaises et en zone difficile d'accès : hélitreuillage des victimes.", crew: "Pilote, mécanicien-treuilliste, sauveteur, souvent un médecin" },
    HELIGEND: { full: "Hélicoptère de la Gendarmerie nationale", role: "Recherche de personnes (caméra thermique), suivi d'un véhicule en fuite, surveillance d'un grand événement.", crew: "Pilote et mécanicien-opérateur" },
    GIGN: { full: "Groupe d'intervention de la Gendarmerie nationale", role: "Forces spéciales pour les situations extrêmes en zone gendarmerie : prise d'otages, forcené armé, attaque terroriste.", crew: "Opérateurs d'intervention spécialisée" },
    RAID: { full: "RAID (Recherche, Assistance, Intervention, Dissuasion)", role: "Forces spéciales de la Police nationale en zone police : prise d'otages, forcené, attaque terroriste.", crew: "Opérateurs d'intervention spécialisée" },
    DEMIN: { full: "Démineurs de la Sécurité civile", role: "Neutralisent les colis suspects et les engins explosifs, dont les munitions de la Seconde Guerre mondiale encore retrouvées en Normandie.", crew: "2 à 3 démineurs" },
    GRIMP: { full: "GRIMP (milieu périlleux)", role: "Sauveteurs cordistes : personnes bloquées en falaise, dans un puits, sur un toit ou une grue.", crew: "4 à 5 sauveteurs spécialisés" },
    VRI: { full: "Véhicule Rapide d'Intervention (Alpine A110 Gendarmerie)", role: "Interception haute vitesse sur autoroute et voie rapide, refus d'obtempérer.", crew: "2 gendarmes pilotes ERI" },
    PSIG: { full: "Peloton de Surveillance et d'Intervention de la Gendarmerie", role: "Interventions sensibles de voie publique, interpellations et appui aux brigades.", crew: "3 à 4 gendarmes" },
    VSR: { full: "Véhicule de Secours Routier", role: "Désincarcération lourde, calage de véhicules, éclairage de chantier et balisage sur accident grave.", crew: "3 sapeurs-pompiers" },
    FPTL: { full: "Fourgon Pompe-Tonne Léger", role: "Engin incendie compact pour les interventions urbaines ou les accès étroits.", crew: "4 à 6 sapeurs-pompiers" },
    CCFS: { full: "Camion-Citerne Feux de Forêts Super (8000–13000 L)", role: "Ravitaillement en eau grande capacité et attaque massive des feux de forêts et d'espaces naturels.", crew: "2 à 3 sapeurs-pompiers" },
    FMOGP: { full: "Fourgon Mousse Grande Puissance", role: "Feux industriels, entrepôts, hydrocarbures et matières dangereuses avec canon mousse grande portée.", crew: "3 à 4 sapeurs-pompiers" },
    ELE: { full: "Engin Lanceur d'Eau (Maintien de l'ordre)", role: "Véhicule blindé équipé de canons à eau pour la sécurisation de troubles graves à l'ordre public.", crew: "3 à 4 fonctionnaires de police" },
    MOBILAB: { full: "Laboratoire Mobile de Police Technique et Scientifique", role: "Relevés d'indices, criminalistique et constatations sur scène d'infraction grave.", crew: "2 à 3 techniciens PTS / TIC" },
    UMH: { full: "Unité Mobile Hospitalière (SAMU)", role: "Ambulance de réanimation médicalisée pour la prise en charge et le transport des détresses vitales.", crew: "Médecin urgentiste, IADE/IDE, ambulancier SMUR" },
    PCM: { full: "Poste de Commandement Médical (SAMU)", role: "Coordination médicale sur les sinistres à nombreuses victimes (Plan Blanc / NOVI).", crew: "Médecin directeur des secours médicaux et logisticiens" },
    CUMP: { full: "Cellule d'Urgence Médico-Psychologique", role: "Soutien psychologique immédiat des victimes, impliqués et témoins lors d'événements traumatisants.", crew: "Psychiatre, psychologue, infirmier" },
    CCI: { full: "Camion-Citerne Incendie (CCI)", role: "Alimentation massive en eau (10 000 à 14 000 L) et attaque lourde sur feux industriels ou grands immeubles.", crew: "2 à 3 sapeurs-pompiers" },
    CDHR: { full: "Camion Dévidoir Hors-Route (CDHR)", role: "Déploiement de grandes longueurs de tuyaux (1 600 à 2 000 m) sur terrains difficiles pour alimenter les lances depuis un point d'eau éloigné.", crew: "2 sapeurs-pompiers" },
    FPTSR_RR: { full: "FPTSR Rail-Route (Fourgon Pompe-Tonne Secours Routier Rail-Route)", role: "Engin mixte incendie et désincarcération équipé d'essieux ferroviaires pour intervenir sur les voies ferrées et tunnels.", crew: "6 sapeurs-pompiers" },
    VSAVHR: { full: "VSAV Hors-Route 4x4 (VSAVHR)", role: "Ambulance tout-terrain des sapeurs-pompiers permettant l'extraction et la prise en charge sur plages, forêts et pistes non carrossables.", crew: "3 sapeurs-pompiers" },
    VTUBAL: { full: "VTU Balisage / Signalisation (VTUBAL)", role: "Sécurisation routière et balisage lumineux d'urgence sur autoroute, voie rapide ou accident ferroviaire.", crew: "2 à 3 sapeurs-pompiers" },
    MOTOPN: { full: "Motocyclistes de la Police nationale (MOTO PN)", role: "Motards urbains : régulation du trafic, escorte prioritaire et interception en agglomération.", crew: "1 motard par moto, souvent en binôme" },
    NEGO: { full: "Équipe de négociation et gestion de crise", role: "Négociateurs spécialisés chargés d'établir le dialogue avec un forcené ou un preneur d'otages avant l'intervention des forces spéciales.", crew: "2 négociateurs spécialisés" },
    VBMO: { full: "Véhicule Blindé de Maintien de l'Ordre (VBMO)", role: "Engin blindé à lame frontale destiné au déblaiement des barricades et obstacles lourds lors de troubles graves à l'ordre public.", crew: "2 militaires de gendarmerie mobile" },
    VMO: { full: "Véhicule de Maintien de l'Ordre (VMO)", role: "Fourgon blindé de transport de peloton de maintien de l'ordre face aux émeutes et attroupements violents.", crew: "6 à 8 gendarmes mobiles / CRS" },
    TPI: { full: "Transport de Personnes Interpellées (TPI)", role: "Fourgon cellulaire sécurisé pour l'évacuation et le transfert des individus interpellés vers le commissariat ou la brigade.", crew: "2 à 3 policiers d'escorte" },
    VLTT: { full: "Véhicule de Liaison Tout-Terrain 4x4 (VLTT)", role: "4x4 tout-terrain dédié aux recherches de personnes disparues en forêt, zones rurales ou secteurs côtiers escarpés.", crew: "2 à 3 militaires de gendarmerie" },
    VLTP: { full: "Véhicule Léger Tactique et Polyvalent (VLTP)", role: "4x4 d'appui tactique rapide des unités d'intervention face aux individus armés ou situations à haut risque.", crew: "3 à 4 opérateurs" },
    OPJ: { full: "Officier de Police Judiciaire (VL OPJ)", role: "Enquêteur habilité pour les constatations pénales, auditions, prélèvements judiciaires et direction d'enquête sur place.", crew: "1 à 2 enquêteurs OPJ" },
    VLDSM: { full: "Directeur des Secours Médicaux (VL DSM)", role: "Véhicule du médecin DSM coordonnant la chaîne médicale d'urgence, le triage et les évacuations lors de plans NOVI.", crew: "1 médecin DSM + 1 conducteur logisticien" },
    NACELLE: { full: "Camion Nacelle d'Entretien", role: "Élévateur nacelle pour la mise en sécurité des lignes électriques aériennes, poteaux inclinés ou câbles arrachés.", crew: "2 techniciens habilités" }
  });
  if (typeof VEH_STYLE !== "undefined") Object.assign(VEH_STYLE, {
    CYNO: { shape: "van", body: "#d32f2f", stripe: "#facc15", light: "blue" },
    CYNOFDO: { shape: "van", body: "#1a3c8c", stripe: "#ffffff", light: "blue" },
    MOTO: { shape: "moto", body: "#f5f5f5", stripe: "#1565c0", light: "blue" },
    MOTOPN: { shape: "moto", body: "#f5f5f5", stripe: "#1d4ed8", light: "blue" },
    HELISMUR: { shape: "heli", body: "#f97316", stripe: "#ffffff", light: null },
    DRAGON: { shape: "heli", body: "#facc15", stripe: "#dc2626", light: null },
    HELIGEND: { shape: "heli", body: "#1e3a8a", stripe: "#ffffff", light: null },
    GIGN: { shape: "van", body: "#1f2937", stripe: "#3b82f6", light: "blue" },
    RAID: { shape: "van", body: "#111827", stripe: "#9ca3af", light: "blue" },
    DEMIN: { shape: "van", body: "#f5f5f5", stripe: "#65a30d", light: "blue" },
    GRIMP: { shape: "van", body: "#d32f2f", stripe: "#111827", light: "blue" }
  });

  // ---------- 4. Vitesse et délais des moyens spéciaux ----------
  if (typeof unitSpeedKmh === "function") {
    const o = unitSpeedKmh;
    window.unitSpeedKmh = function(u, siren){
      if (u && u.t === "CANADAIR") return 333 * 1.25;           // Canadair CL-415 (333 km/h en vol direct)
      if (u && u.t === "DASH") return 420 * 1.25;               // Dash-8 Q400MR (420 km/h en vol direct)
      if (u && u.t === "ABE") return 310 * 1.25;                // Air Tractor AT-802 ABE (310 km/h en vol direct)
      if (u && u.t === "AVION_EVASAN") return 380 * 1.25;       // Avion Sanitaire EVASAN (380 km/h en vol direct)
      if (u && u.t === "DRONE") return 92;                       // Véhicule Commandement Drone (VCD sur route d'urgence)
      if (u && AIR.includes(u.t)) return 260 * 1.25;            // vol direct (la distance « route » est majorée de 25 %)
      if (u && u.t === "V_SONAR") return (siren ? 58 : 42) * 1.25;      // vedette sonar Gendarmerie (~23-31 nœuds)
      if (u && u.t === "VMA") return siren ? 96 : 74;                   // Panther 6x6 haute accélération
      if (u && u.t === "CHENILLETTE") return siren ? 62 : 48;           // chenillette neige / avalanche
      if (u && u.t === "AR_NEO") return siren ? 95 : 75;                // ambulance néonatale SMUR
      if (u && u.t === "SUGE") return siren ? 94 : 74;                  // SUV sûreté ferroviaire SNCF
      if (u && u.t === "TMA") return siren ? 88 : 68;                   // fourgon atténuateur de chocs DIR
      if (u && u.t === "GMAR") return (siren ? 62 : 44) * 1.25;         // vedette côtière rapide en ligne directe maritime (~24-33 nœuds)
      if (u && u.t === "SNSM") return (siren ? 52 : 38) * 1.25;         // canot tous temps / vedette SNSM (~21-28 nœuds)
      if (u && u.t === "ABEILLE") return (siren ? 46 : 34) * 1.25;      // remorqueur haute mer Abeille (~18-25 nœuds)
      if (u && u.t === "POLMAR") return (siren ? 36 : 26) * 1.25;       // navire dépollueur anti-pollution POLMAR (~14-19 nœuds)
      if (u && u.t === "BATEAU_POMPE") return (siren ? 44 : 32) * 1.25; // bateau-pompe incendie maritime/fluvial (~17-24 nœuds)
      if (u && u.t === "BLS") return (siren ? 58 : 42) * 1.25;          // semi-rigide rapide sauvetage SAV (~23-31 nœuds)
      if (u && u.t === "VSM") return (siren ? 60 : 44) * 1.25;          // vedette sanitaire médicalisée SAMU/SMUR (~24-32 nœuds)
      if (u && u.t === "BFL") return (siren ? 62 : 44) * 1.25;          // vedette rapide Brigade Fluviale / Nautique FDO (~24-33 nœuds)
      if (u && (u.t === "MOTO" || u.t === "MOTOPN" || u.t === "TM_PN")) return o.apply(this, arguments) * 1.15;
      return o.apply(this, arguments);
    };
  }
  if (typeof departureDelayRealSec === "function") {
    const o = departureDelayRealSec;
    window.departureDelayRealSec = function(u){
      const base = o.apply(this, arguments);
      const S = Math.max(1, typeof SPEED !== "undefined" ? SPEED : 1);
      if (u && u.t === "DRONE") return Math.max(3, Math.round(35 / S));                 // départ caserne du Véhicule Commandement Drone
      if (u && u.t === "CANADAIR") return Math.max(base, Math.round(360 / S));          // décollage bombardier d'eau
      if (u && u.t === "DASH") return Math.max(base, Math.round(420 / S));              // décollage bombardier Dash-8
      if (u && u.t === "AVION_EVASAN") return Math.max(base, Math.round(280 / S));      // mise en vol avion sanitaire EVASAN
      if (u && AIR.includes(u.t)) return Math.max(base, Math.round(300 / S));           // mise en route de l'hélicoptère
      if (u && u.t === "V_SONAR") return Math.max(base, Math.round(160 / S));           // appareillage vedette sonar Gendarmerie
      if (u && u.t === "GMAR") return Math.max(base, Math.round(180 / S));             // appareillage vedette Gendarmerie Maritime
      if (u && u.t === "SNSM") return Math.max(base, Math.round(240 / S));             // rassemblement équipage SNSM au canot
      if (u && u.t === "ABEILLE") return Math.max(base, Math.round(210 / S));          // appareillage remorqueur haute mer Abeille
      if (u && u.t === "POLMAR") return Math.max(base, Math.round(200 / S));           // appareillage navire anti-pollution POLMAR
      if (u && u.t === "BATEAU_POMPE") return Math.max(base, Math.round(180 / S));     // appareillage bateau-pompe incendie
      if (u && u.t === "BLS") return Math.max(base, Math.round(120 / S));              // mise à l'eau rapide semi-rigide SAV
      if (u && u.t === "VSM") return Math.max(base, Math.round(150 / S));              // appareillage vedette médicale SAMU/SMUR
      if (u && u.t === "BFL") return Math.max(base, Math.round(140 / S));              // appareillage vedette Brigade Fluviale FDO
      if (u && ["GIGN", "RAID", "ERIS"].includes(u.t)) return Math.max(base, Math.round(700 / S)); // mobilisation forces spéciales / ERIS
      if (u && u.t === "DEMIN") return Math.max(base, Math.round(600 / S));
      if (u && u.renfort) return Math.round(base * 2 + 240 / S);                          // renfort d'un autre département
      return base;
    };
  }

  // Motards, maîtres-chiens, hélicoptères, avions bombardiers, Gendarmerie Maritime, forces spéciales & ERIS : personnels d'active / garde
  if (typeof isProUnit === "function") {
    const o = isProUnit;
    window.isProUnit = function(u){
      if (u && ["MOTO", "MOTOPN", "TM_PN", "CYNOFDO", "NEGO", "VBMO", "VMO", "VR", "VSA", "R_BP", "TPI", "TP_PEN", "ERIS", "BAC", "PVP", "VCT", "VBC", "VAAT", "VA_INT", "VID", "VIS", "CG", "CO", "CU", "TC_PN", "TV_PN", "UTIL_GN", "VLTT_PN", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN", "VLTT", "VLTP", "OPJ", "VLDSM", "PLSSE", "VSSE", "AR", "AR_NEO", "AVION_EVASAN", "UMDH", "VSL", "HELISMUR", "DRAGON", "HELIGEND", "DRONE", "CANADAIR", "DASH", "HBE", "ABE", "VMA", "CHENILLETTE", "EPC", "V_POMP_GD", "BERCE_CARB", "BEA", "ROBOT_SP", "REX", "VPL", "CMIC", "PMA_BUS", "MPR", "R_VEN", "EMB", "R_LC", "R_SR", "R_ATELIER", "R_SAT", "DEV_BAL", "ULS", "CE_EMUL", "CE_RCH", "CE_SD", "CE_NOVI", "CE_REV", "CE_DEV", "CE_RAD", "CE_LP", "CE_PC", "CE_SR", "CE_ELD", "CE_LOG", "CE_CI", "CE_COGEFFO", "CE_EMB", "R_SSE", "VIM", "VIML", "MAH", "VLCM", "FSD", "VPCE", "VPCEG", "PSE", "FPTGP", "CCGC", "CCFS13", "DA", "FDGP", "CLOG", "VLOG", "COGEFFO", "VFT", "VARE", "VAT", "VBAL", "VEC", "VELD", "VIMP", "VLCG", "VLCC", "VLTT_SP", "VLI", "VLRV", "VRM", "VNOVI", "VSAT", "VSI", "VSN", "VSRL", "VSRS", "VRAN", "VIRT", "LORRY", "VTP", "TRACTO", "UFR", "VDIP", "VTMR", "GMAR", "POLMAR", "BATEAU_POMPE", "ABEILLE", "BLS", "VSM", "BFL", "SUGE", "V_SONAR", "GIGN", "RAID", "DEMIN", "GRIMP"].includes(u.t)) return true;
      return o.apply(this, arguments);
    };
  }

  // Les patrouilles tiennent le périmètre tant que démineurs, négociateurs ou forces spéciales n'ont pas terminé
  if (typeof holdsSceneForOthers === "function") {
    const o = holdsSceneForOthers;
    window.holdsSceneForOthers = function(it, u){
      if (it && !it.closed && u && ["POLICE", "GEND", "MOTO", "MOTOPN", "CYNOFDO"].includes(u.t)) {
        const spec = (it.units || []).filter(x => ["DEMIN", "NEGO", "GIGN", "RAID"].includes(x.t) && ["alert", "go", "scene"].includes(x.phase));
        const specComing = spec.some(x => x.phase === "alert" || x.phase === "go");
        const otherOnScene = (it.units || []).some(x => x.id !== u.id && x.phase === "scene");
        if (spec.length && (!u.releasedByCta || specComing || !otherOnScene)) {
          if (!u.perimLogged) {
            u.perimLogged = true;
            if (typeof addIntLog === "function") addIntLog(it, u.name + " maintient le périmètre de sécurité jusqu'à la fin de l'action de " + spec.map(x => x.name).join(", "), "🛡");
          }
          return true;
        }
      }
      return o.apply(this, arguments);
    };
  }

  // ---------- Hélicoptères : vol direct ; Moyens nautiques : délégué au routage eau de geo.js ----------
  if (typeof routeHook === "function") {
    const o = routeHook;
    window.routeHook = function(u){
      if (u && AIR.includes(u.t)) { u.route = null; return Promise.resolve(); }
      return o.apply(this, arguments);
    };
  }

  // ---------- Forces spéciales & motards selon la zone Police / Gendarmerie ----------
  if (typeof needsOf === "function") {
    const o = needsOf;
    window.needsOf = function(it){
      const n = o.apply(this, arguments);
      const isPol = (typeof fdoTypeFor === "function" && fdoTypeFor(it) === "POLICE");
      if (n && n.FS) {
        const t = isPol ? "RAID" : "GIGN";
        n[t] = (n[t] || 0) + n.FS;
        delete n.FS;
      }
      if (n && n.MOTO && isPol) {
        n.MOTOPN = (n.MOTOPN || 0) + n.MOTO;
        delete n.MOTO;
      }
      return n;
    };
  }

  // ---------- Les renforts des départements voisins ne font pas partie des moyens locaux ----------
  if (typeof unitFree === "function") {
    const o = unitFree;
    window.unitFree = function(u){
      if (u && u.renfort) return false;            // proposés à part (carte « Renforts extra-départementaux »)
      return o.apply(this, arguments);
    };
  }
  const renfortFree = u => !!u && !u.brokenDown && u.renfort && (u.status === 1 || u.status === 2) && (!u.mission || u.phase === "back" || u.mission.closed);
  window.renfortFree = renfortFree;

  // Types encore manquants pour une intervention, sans aucun engin local libre
  function missingTypes(it){
    if (typeof needsOf !== "function") return [];
    const n = needsOf(it) || {}, have = {};
    (it.units || []).forEach(u => { have[u.t] = (have[u.t] || 0) + 1; });
    const out = [];
    Object.entries(n).forEach(([t, q]) => {
      const miss = q - (have[t] || 0);
      if (miss <= 0) return;
      const localFree = G.units.filter(u => u.t === t && unitFree(u)).length;
      if (localFree < miss) out.push({ t, miss: miss - localFree });
    });
    return out;
  }
  window.renfortMissingTypes = missingTypes;

  // ---------- Carte « Renfort extra-départemental » dans l'onglet Moyens ----------
  if (typeof resPane === "function") {
    const o = resPane;
    let showAll = false;
    window.resPane = function(it){
      const h = o.apply(this, arguments);
      try {
        const p = it && locOf(it);
        if (!p || !it.fiche || !it.fiche.kw) return h;
        const miss = missingTypes(it);
        const pool = G.units.filter(renfortFree);
        let list = [];
        miss.forEach(m => {
          pool.filter(u => u.t === m.t).map(u => ({ u, d: km(u.pos, p) })).sort((a, b) => a.d - b.d).slice(0, m.miss)
            .forEach(x => list.push(x));
        });
        const extra = showAll ? pool.filter(u => !list.some(x => x.u === u)).map(u => ({ u, d: km(u.pos, p) })).sort((a, b) => a.d - b.d) : [];
        const depEst = u => typeof avgDepartureDelayRealSec === "function" ? avgDepartureDelayRealSec(u) : (typeof departureDelayRealSec === "function" ? departureDelayRealSec(u) : 15);
        const row = x => `<div class="renf-row">
            ${typeof vehChip === "function" ? vehChip(x.u) : esc(x.u.t)}
            <div class="renf-info"><b data-veh-tip="${esc(x.u.t)}">${esc(x.u.name)}</b><small>${esc(x.u.renfortDept || "")} · ${esc(x.u.st || "")}</small></div>
            <span class="renf-d">${Math.round(x.d)} km · ~${fmtMinSec(etaSec(x.d, x.u, true) + depEst(x.u))}</span>
            <button class="btn btn-sm acc-green" data-eng="${x.u.id}" title="Demander ce renfort au département voisin">🆘 Demander</button>
          </div>`;
        const card = `<div class="renf-card${list.length ? " renf-need" : ""}">
            <div class="renf-head">
              <span>🆘 <b>Renforts extra-départementaux</b> ${list.length ? `<small>· plus aucun moyen local disponible pour : ${miss.map(m => `<b>${m.miss} ${esc(m.t)}</b>`).join(", ")}</small>` : `<small>· à demander quand les moyens du département sont épuisés</small>`}</span>
              <button class="btn btn-sm" data-renf-toggle="1">${showAll ? "Masquer" : "Voir tous les renforts"} (${pool.length})</button>
            </div>
            ${list.map(row).join("")}
            ${list.length && !pool.some(u => miss.some(m => m.t === u.t)) ? "" : ""}
            ${miss.some(m => !pool.some(u => u.t === m.t)) ? `<div class="renf-none">Aucun renfort voisin pour : ${miss.filter(m => !pool.some(u => u.t === m.t)).map(m => esc(m.t)).join(", ")} (moyen spécialisé unique ou déjà engagé).</div>` : ""}
            ${extra.length ? `<div class="renf-all">${extra.map(row).join("")}</div>` : ""}
          </div>`;
        // la carte se place juste après la jauge des besoins
        const i = h.indexOf("</div>");
        return i >= 0 && h.startsWith('<div class="need">') ? h.slice(0, i + 6) + card + h.slice(i + 6) : card + h;
      } catch (e) { return h; }
    };
    document.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest("[data-renf-toggle]");
      if (!b) return;
      showAll = !showAll;
      if (typeof drawPane === "function") drawPane();
    });
  }

  // ---------- Engagement d'un renfort : message de coordination ----------
  if (typeof engage === "function") {
    const o = engage;
    window.engage = function(it, u){
      const ok = o.apply(this, arguments);
      if (ok && u && u.renfort && typeof addIntLog === "function") {
        addIntLog(it, "Renfort extra-départemental demandé au CTA-CODIS / SAMU " + (u.renfortDept || "voisin") + " : " + u.name, "🆘");
      } else if (ok && u && AIR.includes(u.t) && typeof addIntLog === "function") {
        addIntLog(it, u.name + " : décollage demandé, vol direct vers l'intervention", "🚁");
      } else if (ok && u && (u.t === "GIGN" || u.t === "RAID") && typeof addIntLog === "function") {
        addIntLog(it, "Forces spéciales " + u.t + " mobilisées sur décision de l'autorité (préfet / parquet) : périmètre à tenir par les primo-intervenants", "🛡");
      }
      return ok;
    };
  }

  // ---------- Comptes rendus radio des moyens spécialisés ----------
  window.specialReportText = function(u, k){
    const id = k && k.id;
    switch (u.t) {
      case "CYNO": return id === "effondrement" ? "Équipe cynotechnique SDIS : chiens engagés sur les décombres, marquage positif sur une zone, dégagement en cours avec le FPT." : "Équipe cynotechnique SDIS : recherche engagée avec les chiens, secteur quadrillé, piste en cours d'exploitation.";
      case "CYNOFDO": return id === "stupefiants" ? "Équipe cynophile : le chien a marqué plusieurs caches, produits stupéfiants saisis, individus interpellés." : (id === "colis_suspect" ? "Équipe cynophile : chien détecteur d'explosifs passé sur le colis, marquage " + R(["positif, périmètre maintenu pour les démineurs", "négatif, levée de doute à confirmer par les démineurs"]) + "." : "Équipe cynophile : pistage engagé depuis le dernier point connu.");
      case "MOTO":
      case "MOTOPN": return id === "refus_obtemperer" ? "Motards : véhicule en fuite pris en filature à distance, position transmise en continu, pas de poursuite à risque." : "Motocyclistes sur place : régulation de la circulation et sécurisation de la zone.";
      case "NEGO": return "Négociateur sur zone : prise de contact engagée avec l'individu retranché, dialogue maintenu en coordination avec les forces d'intervention.";
      case "VBMO": return "VBMO engagé : déblaiement des barricades et ouverture d'axe pour les forces d'ordre.";
      case "VMO": return "Peloton VMO sur secteur : dispositif de maintien de l'ordre et reprise du terrain engagés.";
      case "TPI": return "Fourgon TPI sur zone : prise en charge et transfèrement sécurisé des individus interpellés.";
      case "VLTT": return id === "secours_difficile" ? "VLTT gendarmerie sur secteur hors-route : accès balisé et appui aux secours." : "VLTT engagé sur pistes rurales / forestières : quadrillage du secteur en cours.";
      case "VLTP": return "VLTP en position : dispositif d'appui tactique déployé en appui du périmètre.";
      case "OPJ": return "OPJ sur les lieux : direction d'enquête judiciaire, constatations et auditions engagées.";
      case "VLDSM": return "Médecin DSM sur site : activation du dispositif de commandement médical et triage des victimes.";
      case "CCI": return "CCI en batterie : alimentation hydraulique grande capacité établie sur le secteur incendie.";
      case "CDHR": return "CDHR déployé : ligne d'alimentation grand débit établie depuis le point d'eau éloigné.";
      case "FPTSR_RR": return "FPTSR Rail-Route enraillé sur la voie ferrée : reconnaissance et engagement au plus près de la rame.";
      case "VSAVHR": return "VSAV Hors-Route engagé sur terrain difficile : prise en charge de la victime et extraction vers l'axe carrossable.";
      case "VTUBAL": return "VTU Balisage en position : cônes, triflashes et fléchage d'urgence activés pour sécuriser le chantier.";
      case "NACELLE": return "Nacelle ENEDIS déployée : élévation en cours pour sécuriser les câbles aériens et l'alimentation électrique.";
      case "HELISMUR": return "Hélicoptère SMUR posé à proximité : médecin auprès des victimes, évacuation héliportée possible vers le CHU.";
      case "DRAGON": return id === "chute_falaise" ? "Dragon : en stationnaire au-dessus de la falaise, sauveteur hélitreuillé jusqu'à la victime, évacuation par treuil." : "Dragon sur zone : reconnaissance aérienne, hélitreuillage possible.";
      case "HELIGEND": return id === "disparition" ? "Hélicoptère de la gendarmerie : survol de la zone à la caméra thermique, point chaud repéré, équipe au sol guidée." : "Hélicoptère de la gendarmerie : suivi du véhicule depuis les airs, position transmise aux équipages au sol.";
      case "GIGN": case "RAID": return "Forces spéciales " + u.t + " : dispositif d'intervention en place, " + R(["négociateurs en contact avec l'individu", "assaut donné, individu neutralisé, otages libérés", "zone sécurisée, l'individu s'est rendu"]) + ".";
      case "DEMIN": return id === "engin_explosif" ? "Démineurs : munition identifiée (Seconde Guerre mondiale), stable, enlevée pour destruction au centre de déminage." : "Démineurs : colis examiné au robot, " + R(["neutralisé par tir de destruction", "levée de doute effectuée, objet sans danger"]) + ", périmètre levé.";
      case "GRIMP": return "GRIMP : ateliers de corde installés, sauveteur auprès de la victime, mise en civière et évacuation sur cordes.";
      case "DRONE": return "Drone télépiloté en vol stationnaire : balayage caméra thermique en cours, cartographie des points chauds et guidage des équipes au sol.";
      case "CANADAIR": return "Canadair CL-415 en approche sur zone : largage de 6 000 L d'eau effectué sur le front de flammes, écopage prêt pour rotation suivante.";
      case "DASH": return "Dash-8 Q400MR Sécurité Civile : largage de 10 000 L de retardant effectué en barrière anti-propagation devant le front de feu.";
      case "HBE": return "Hélicoptère Bombardier d'Eau (HBE) en rotation : largage Bambi Bucket effectué avec précision sur le foyer actif.";
      case "BEA": return "Bras Élévateur Articulé 32 m déployé : mise en sécurité des personnes en hauteur et attaque de toiture à la lance canon.";
      case "BAC": return "Équipage BAC sur secteur : intervention rapide en cours, individu neutralisé et zone sécurisée.";
      case "MPR": return "Moto-Pompe Remorquable (MPR) en batterie : pompage grand débit 2 000 L/min et alimentation hydraulique établis.";
      case "R_VEN": return "Remorque Ventilateur Grand Débit activée : désenfumage massif et surpression des locaux sinistrés en cours.";
      case "EMB": return "Remorque Embarcation mise à l'eau : reconnaissance et évacuation nautique des personnes isolées en cours.";
      case "CE_EMUL": return "Cellule Émulseur (CeEMUL) raccordée : production de tapis mousse haut foisonnement sur hydrocarbures en cours.";
      case "CE_RCH": return "Cellule Risques Chimiques (CeRCH) déployée : prélèvements, périmètre d'exclusion et colmatage technique engagés.";
      case "CE_SD": return "Cellule Sauvetage-Déblaiement (CeSD / USAR) sur zone : étaiement d'urgence, découpe béton et recherche sous décombres en cours.";
      case "CE_NOVI": return "Cellule Nombreuses Victimes (CeNOVI) déployée : tentes PMA montées, lots oxygène et brancards opérationnels.";
      case "CE_REV": return "Cellule Éclairage & ARI (CeREV) en position : mâts d'éclairage chantier déployés et ravitaillement en air respirable assuré.";
      case "R_SSE": return "Remorque SSE / PSM SAMU ouverte : lots médicaux Plan Blanc et dotations de réanimation déployés au PMA.";
      case "ROBOT_SP": return "Robot d'extinction Colossus engagé en zone dangereuse : attaque à la lance canon 2 500 L/min à distance sans exposer les équipiers.";
      case "VPL": return "Équipe plongeurs VPL / BRS sur zone : mise à l'eau de l'embarcation légère et recherche nautique en cours.";
      case "SNSM": return id === "navire_detresse"
        ? "SNSM sur zone : naufragés hissés à bord du canot tous temps, bilan hypothermie en cours, prise en remorque du navire."
        : (id === "pollution_maritime"
          ? "Canot SNSM sur zone maritime : balisage flottant de la nappe, barrage absorbant léger et sécurisation du plan d'eau."
          : "SNSM sur zone au large : approche du navire en difficulté, récupération des naufragés et mise en sécurité vers la côte.");
      case "GMAR": return id === "pollution_maritime"
        ? "Vedette Gendarmerie Maritime sur zone : nappe d'hydrocarbures confirmée, prélèvements d'échantillons, contrôle du navire et procès-verbal d'infraction maritime."
        : "Vedette Gendarmerie Maritime : contrôle du navire en mer, vérification des titres de navigation et équipements de sécurité, " + R(["infraction relevée avec déroutement", "équipage verbalisé pour défaut de sécurité", "contrôle effectué, zone sécurisée"]) + ".";
      case "POLMAR": return "Navire POLMAR en position sur la nappe : déploiement du barrage flottant anti-pollution, écrémage-pompage des hydrocarbures et prélèvements NRBC en cours.";
      case "BATEAU_POMPE": return "Bateau-Pompe SDIS en batterie sur le plan d'eau : canons eau/mousse haut débit engagés sur le foyer et pompage d'épuisement de la voie d'eau.";
      case "ABEILLE": return "Remorqueur Haute Mer Abeille sur zone : prise en remorque du navire en perdition et assistance maritime engagées.";
      case "BLS": return "Embarcation légère BLS SAV sur le plan d'eau : approche rapide de l'embarcation en difficulté, mise à l'eau des plongeurs et récupération sécurisée des occupants.";
      case "VSM": return "Vedette Sanitaire Médicalisée SAMU/SMUR sur zone : médecin auprès de la victime, stabilisation médicale à bord et préparation de l'évacuation vers le quai / CHU.";
      case "BFL": return "Vedette Brigade Fluviale FDO sur le plan d'eau : interception de l'embarcation en infraction, contrôle d'alcoolémie et sécurisation de la zone de baignade.";
      case "CMIC": return "Cellule Chimique CMIC : mesures de toxicité atmosphérique, sas de décontamination et colmatage de fuite en cours.";
      case "PMA_BUS": return "Bus médicalisé EVASAN / PMA déployé : prise en charge collective de victimes et monitorage de transport en cours.";
      case "ERIS": return "Équipe ERIS Administration Pénitentiaire sur zone : dispositif de rétablissement de l'ordre et sécurisation des détenus engagé.";
      case "TP_PEN": return "Fourgon Transport Pénitentiaire : convoi cellulaire sécurisé en cours d'exécution.";
      case "ABE": return "Avion Bombardier d'Eau ABE en approche : largage précis de 3 100 L sur le front de feu de forêt.";
      case "CCFL": case "CCFM": case "CCFP": case "CCFU": case "CCRM": case "CCRL": case "CCRMSR": return u.t + " engagé sur le secteur : établissement des lances et attaque directe du foyer en cours.";
      case "CCFS13": case "CCGC": case "CE_CI": return u.t + " en batterie : alimentation massive en eau (10 000 à 14 000 L) établie sur les engins d'attaque.";
      case "FPTGP": case "FDGP": case "DA": case "CE_DEV": return u.t + " en manœuvre : établissement grande puissance et alimentation hydraulique longue distance opérationnels.";
      case "VIM": case "VIML": return u.t + " SSLIA sur piste : attaque canon mousse grande portée sur le foyer hydrocarbures / aéronef.";
      case "MAH": return "Moyen d'Accès en Hauteur SSLIA positionné contre le fuselage : évacuation rapide des passagers en cours.";
      case "VLCM": case "VLCC": case "VLCG": case "CE_PC": return u.t + " sur les lieux : prise de commandement tactique et coordination de l'ensemble du secteur.";
      case "FSD": case "VSRS": case "VSRL": case "CE_SR": case "R_SR": return u.t + " engagé : calage, étaiement et désincarcération lourde des victimes en cours.";
      case "VPCE": case "VPCEG": case "CLOG": case "VLOG": case "CE_LOG": case "VTMR": return u.t + " sur zone : dépose cellule et soutien logistique opérationnel déployés.";
      case "PSE": return "PSE BSPP sur place : première attaque incendie et prise en charge secouriste des victimes engagées.";
      case "VPI": return "VPI sur les lieux : première intervention incendie rapide engagée sur le foyer.";
      case "VLI": case "VRM": return u.t + " SSSM auprès de la victime : bilan médicalisé, protocoles d'urgence et stabilisation avant évacuation.";
      case "VTP": case "VSI": return u.t + " sur secteur : relève des équipages, hydratation et soutien sanitaire des intervenants.";
      case "VRAN": case "VLRV": return u.t + " sur les lieux : sécurisation périmètre animalier, capture et soins vétérinaires en cours.";
      case "VIRT": case "CE_RAD": case "VDIP": return u.t + " NRBC déployé : prélèvements, spectrométrie, zonage réflexe et sécurisation technologique.";
      case "LORRY": return "Lorry Ferroviaire enraillé sur la voie : acheminement matériel et secours au plus près de la rame.";
      case "R_LC": return "Remorque Lance-Canon 4 000 L/min en batterie : protection des cuves et attaque industrielle massive.";
      case "R_ATELIER": case "VAT": return u.t + " atelier mobile : maintenance technique et remise en service des engins engagés.";
      case "CE_LP": return "Cellule Anti-Pollution CeLP déployée : barrages flottants et récupération des hydrocarbures en cours.";
      case "CE_ELD": case "VELD": return u.t + " sous ARI circuit fermé : exploration longue durée en milieu enfumé et reconnaissance victimes.";
      case "COGEFFO": case "CE_COGEFFO": case "VFT": case "TRACTO": return u.t + " engagé sur la lisière : ouverture de pare-feu et manœuvre anti-propagation en cours.";
      case "UFR": return "Unité Fabrication Retardant UFR opérationnelle : approvisionnement en retardant des engins FDF.";
      case "VARE": return "VARE sur place : mâts d'éclairage déployés, ventilation engagée et recharge bouteilles ARI en cours.";
      case "VBAL": case "DEV_BAL": return u.t + " en position : balisage lumineux lourd et sécurisation des voies de circulation actifs.";
      case "VEC": return "Équipe cynotechnique VEC SDIS : chiens engagés sur zone, recherche de victimes en cours.";
      case "VIMP": return "Équipe VIMP / GRIMP sur place : ateliers de corde installés pour extraction en milieu périlleux.";
      case "VLTT_SP": case "ULS": return u.t + " engagé hors-piste : reconnaissance en terrain difficile et acheminement des sauveteurs.";
      case "VNOVI": case "PLSSE": case "VSSE": return u.t + " déployé au PMA : lots médicaux Plan Blanc, triage collectif et oxygénothérapie opérationnels.";
      case "VSAT": case "R_SAT": return u.t + " déployé : liaison satellite opérationnelle, réseau radio rétabli sur la zone blanche.";
      case "VSN": case "CE_EMB": return u.t + " nautique : embarcations mises à l'eau, reconnaissance aquatique et évacuations en cours.";
      case "REX": return "Robot Extincteur REX engagé à distance : refroidissement et attaque du foyer en zone à haut risque.";
      case "AR": return "Ambulance de Réanimation SAMU sur place : soins intensifs et conditionnement pour évacuation médicalisée.";
      case "VSL": return "VSL sur place : prise en charge du patient pour transport sanitaire assis.";
      case "PVP": case "VBC": case "VAAT": case "VA_INT": return u.t + " tactique en position : sécurisation blindée du secteur et appui aux colonnes d'intervention.";
      case "VCT": case "CG": case "CO": case "CU": return u.t + " commandement FDO sur place : coordination tactique et direction du dispositif 17.";
      case "TC_PN": case "TV_PN": case "UTIL_GN": case "VLTT_PN": return u.t + " sur les lieux : sécurisation de la voie publique, contrôle et recueil des témoignages.";
      case "TM_PN": case "TT_GN": case "TT_PN": case "VQUAD_GN": case "VQUAD_PN": return u.t + " sur zone : patrouille haute mobilité, reconnaissance rapide et guidage des renforts.";
      case "VID": return "Équipe déminage FDO VID : périmètre vérifié, levée de doute et neutralisation d'objet suspect en cours.";
      case "VIS": return "Plongeurs enquêteurs VIS sur zone : recherches subaquatiques et prélèvements judiciaires en cours.";
      case "VR": case "VSA": case "R_BP": return u.t + " Maintien de l'ordre déployé : barriérage, sécurisation d'axes et soutien des unités mobiles.";
      case "VMA": return "VMA Panther 12 000 L en batterie : attaque mousse grande puissance sur fuselage/hydrocarbures et protection thermique.";
      case "CHENILLETTE": return "Chenillette Haute Montagne sur secteur enneigé : progression en congères et extraction de victimes d'avalanche.";
      case "EPC": return "Échelle Pivotante Combinée 32 m déployée : sauvetage en nacelle articulée et attaque toiture.";
      case "V_POMP_GD": return "Moto-Pompe Grand Débit 10 000 L/min en fonctionnement : pompage massif de crue et alimentation continue.";
      case "BERCE_CARB": return "Berce Carburant déployée : avitaillement sécurisé des groupes électrogènes, pompes et colonnes FDF.";
      case "UMDH": return "Unité Mobile de Décontamination Hospitalière opérationnelle : sas NRBC massif en amont du SAU.";
      case "AR_NEO": return "AR Néonatale SAMU sur place : réanimation intensive en couveuse et transfert inter-CHU sécurisé.";
      case "AVION_EVASAN": return "Avion Sanitaire EVASAN prêt : embarquement médicalisé pour évacuation sanitaire longue distance.";
      case "SUGE": return "Équipe Sûreté Ferroviaire SUGE SNCF sur site : sécurisation gare/voies et contrôle des voyageurs.";
      case "V_SONAR": return "Vedette Sonar Gendarmerie en balayage acoustique : localisation de cible immergée et guidage plongeurs.";
      case "TMA": return "Fourgon TMA DIR activé sur voie rapide : protection mobile avec atténuateur de chocs et flèche lumineuse.";
      case "CITERNE_EAU_POTABLE": return "Citerne Mobile Eau Potable raccordée : alimentation de secours en eau potable pour hôpital / commune.";
      case "VS": break; // cas dupliqués SNSM/GMAR fusionnés ci-dessus
      case "POLICE": case "GEND": {
        const T = { colis_suspect: "Périmètre de sécurité de 100 m établi, public évacué, attente des démineurs.",
          engin_explosif: "Périmètre balisé autour de la munition, curieux écartés, attente des démineurs.",
          attentat: "Primo-intervenants sur place : zone d'exclusion, recherche de l'auteur, couloir d'évacuation des blessés.",
          prise_otages: "Périmètre bouclé, riverains évacués, contact téléphonique établi en attente des forces spéciales.",
          forcene: "Bouclage du quartier, riverains confinés, attente des forces spéciales.",
          stupefiants: "Équipage sur place : contrôle des individus présents, palpations en cours.",
          refus_obtemperer: "Véhicule en fuite signalé à toutes les patrouilles, barrage en préparation sur son axe.",
          violences_conjugales: "Intervention au domicile : mis en cause maîtrisé et séparé, sécurisation du logement et recueil des premières déclarations.",
          vol_violence: "Équipage sur zone : périmètre sécurisé, recueil des témoignages et recherche de l'auteur en cours." };
        return T[id] ? (u.t === "POLICE" ? "Police Nationale : " : "Gendarmerie Nationale : ") + T[id] : null;
      }
      case "PM": {
        const T = { tapage: "Patrouille sur les lieux : rappel à l'ordre effectué, nuisances sonores stoppées et verbalisation si récidive.",
          degradations: "Constatations sur la voie publique, relevé vidéoprotection urbaine et mise en sécurité du site.",
          violences_conjugales: "Primo-intervenant sur place : mise à l'abri de la victime et maintien de l'auteur en attente d'un OPJ Police Nationale / Gendarmerie.",
          vol_violence: "Primo-intervenant sur secteur : sécurisation de la victime et signalement diffusé aux patrouilles 17.",
          exces_vitesse: "Contrôle de vitesse et sécurisation de l'axe communal en cours, verbalisation dressée.",
          colis_suspect: "Périmètre réflexe mis en place autour du colis, passants tenus à l'écart en attente des démineurs.",
          avp: "Régulation de la circulation et protection du périmètre d'accident en appui des sapeurs-pompiers." };
        return T[id] ? "Police Municipale : " + T[id] : null;
      }
    }
    return null;
  };

  // ---------- Style ----------
  const css = document.createElement("style");
  css.textContent = `
    .renf-card{margin:8px 0 10px;padding:8px 10px;border:1px solid #33415588;border-radius:8px;background:#0f172a99}
    .renf-card.renf-need{border-color:#f59e0b;background:#451a0333;box-shadow:0 0 0 1px #f59e0b33 inset}
    .renf-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:#e2e8f0}
    .renf-head small{color:var(--mut)}
    .renf-row{display:flex;align-items:center;gap:8px;margin-top:6px;padding:4px 6px;border-radius:6px;background:#1e293b88}
    .renf-info{flex:1;display:flex;flex-direction:column;min-width:0}
    .renf-info small{color:var(--mut);font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .renf-d{font-size:11px;color:#fbbf24;white-space:nowrap}
    .renf-none{margin-top:6px;font-size:11px;color:#f87171}
    .renf-all{margin-top:4px;max-height:260px;overflow:auto}
    .veh-on .veh-rotor{animation:vehRotor .18s linear infinite;transform-origin:69px 5.6px}
    @keyframes vehRotor{0%{transform:scaleX(1)}50%{transform:scaleX(.15)}100%{transform:scaleX(1)}}
  `;
  document.head.appendChild(css);
})();
