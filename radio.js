// Radio : statuts, demandes à parler (5), rapports des équipes, instructions et renforts
G.radio = G.radio || [];
if (typeof STL !== "undefined") {
  STL["A"] = "Alerte départ";
  STL[5] = "Demande à parler";
}

function say(u, text, dir){
  if (!G.radio) G.radio = [];
  const uName = (u && u.name) ? u.name : "Engin";
  const missionId = (u && u.mission) ? u.mission.id : null;
  G.radio.unshift({
    t: new Date().toTimeString().slice(0, 8),
    u: uName,
    id: missionId,
    text: text,
    dir: dir || "in"
  });
  if (G.radio.length > 250) G.radio.pop();
}

function nearestFor(it, needs){
  const p = locOf(it), out = [];
  if (!p) return out;
  const used = new Set();
  const canReach = u => (typeof canMaritimeUnitReach !== "function" || canMaritimeUnitReach(u, it, p).ok);
  const sortFree = pred => G.units
    .filter(u => !used.has(u) && unitFree(u) && canReach(u) && pred(u))
    .map(u => ({ u, d: km(u.pos, p) }))
    .sort((a, b) => a.d - b.d);
  Object.entries(needs).forEach(([t, n]) => {
    const req = Math.max(0, n | 0);
    if (!req) return;
    const picked = sortFree(u => u.t === t).slice(0, req);
    if (picked.length < req && typeof unitMatchesNeedType === "function") {
      sortFree(u => u.t !== t && unitMatchesNeedType(u, t))
        .slice(0, req - picked.length)
        .forEach(x => picked.push(x));
    }
    picked.forEach(x => { used.add(x.u); out.push(x); });
  });
  return out;
}
window.nearestFor = nearestFor;

function makeReport(u){
  const it = u.mission;
  if (!it) return;
  if (it.isEnquete) {
    if (typeof enqRadioReport === "function") enqRadioReport(u);
    return;
  }
  if (it.isCrise) {
    if (typeof criseRadioReport === "function") criseRadioReport(u);
    return;
  }

  // Extraction sécurisée du motif : secoureurs, transports secondaires ou appels avec truth
  const k = it.truth || (it.fiche && it.fiche.kw && KW_BY_ID[it.fiche.kw]) || { id: (it.isSecondary ? "transport" : "sec"), sp: null, pr: 1 };
  const FIRE = ["FPT", "EPA", "CCF", "FPTSR"].includes(u.t);
  const has = t => (it.units || []).some(x => x.t === t && x.phase !== "back");
  const isTrans = typeof isTransportUnit === "function" ? isTransportUnit(u) : (u.t === "VSAV" || u.t === "AMB");
  const isMed = typeof isMedicalUnit === "function" ? isMedicalUnit(u) : (u.t === "SMUR");
  const hasMed = (it.units || []).some(x => x.phase !== "back" && (typeof isMedicalUnit === "function" ? isMedicalUnit(x) : x.t === "SMUR"));
  const hasTrans = (it.units || []).some(x => x.phase !== "back" && (typeof isTransportUnit === "function" ? isTransportUnit(x) : (x.t === "VSAV" || x.t === "AMB")));
  const MEDICAL_TRAUMA_KWS = ["avp", "avp_voie_rapide", "avp_desincarceration", "avp_bus", "accident_bus_novi", "violences_conjugales", "vol_violence", "tentative_homicide", "rixe", "sauvetage_mer", "navire_detresse", "embarcation_derive_lac", "effondrement", "effondrement_usar", "noyade", "attentat"];
  const hasVictims = Array.isArray(it.victims) && it.victims.length > 0;
  const med = !!k.sp || hasVictims || !!it._medicalReinfRequested || hasMed || MEDICAL_TRAUMA_KWS.includes(k.id);
  const fire = ["incendie", "vegetation", "cheminee", "feu_vehicule", "incendie_immeuble"].includes(k.id);
  if ((isTrans || isMed) && med && !it.isSecondary && !(it.call && it.call.transport) && (!it.victims || it.victims.length === 0) && typeof ensureMedicalVictimOnInt === "function") {
    ensureMedicalVictimOnInt(it, { reason: "report" });
  }
  const specialTxt = (typeof specialReportText === "function") ? specialReportText(u, k) : null;
  let txt, ask = null;

  const isSmurRelay = isTrans && !isMed && (!!u.smurRelay || (typeof hasSmurMedicalBilanOnScene === "function" && hasSmurMedicalBilanOnScene(it, u)));
  if (isSmurRelay) {
    u.smurRelay = true;
    u.medicalized = true;
  }
  if (isMed) it.medAssessed = true;

  if (u.t === "UMH") {
    txt = "Médecin UMH SAMU : " + (k.id === "acr" ? "arrêt cardio-respiratoire, réanimation médicalisée et conditionnement complet en cours" : "équipe médicale sur place, patient conditionné pour évacuation médicalisée (" + R(["état stable sous scope", "surveillance hémodynamique continue", "préparation évacuation CHU"]) + ")") + ".";
  } else if (u.t === "VSM") {
    txt = "Médecin Vedette SAMU/SMUR (VSM) : " + (k.id === "acr" ? "arrêt cardio-respiratoire à bord, réanimation médicalisée engagée" : "victime récupérée et médicalisée en cabine sanitaire, état " + R(["stabilisé sous scope, prête pour évacuation vers le quai / CHU", "sous surveillance hémodynamique continue à bord", "conditionné pour transfert hospitalier"])) + ".";
  } else if (u.t === "SMUR") {
    txt = "Médecin SMUR : " + (k.id === "acr" ? "arrêt cardio-respiratoire, réanimation spécialisée entreprise" : "patient conditionné, état " + R(["stable sous surveillance", "instable, médicalisation renforcée", "préoccupant, orientation CHU"])) + ".";
  } else if (isTrans && !specialTxt && (k.id === "transport" || it.isSecondary || (it.call && it.call.transport))) {
    // Transport sanitaire programmé (dialyse, consultation, sortie…) : pas de bilan d'urgence ni de geste secouriste
    txt = "Transport sanitaire : " + R(["patient récupéré et installé sur le brancard, documents de transport en main", "patient pris en charge, installé confortablement, prêt au départ", "patient installé, accompagné de son dossier, départ imminent"]) + ".";
  } else if (isSmurRelay && !specialTxt) {
    txt = "Relais équipe SMUR : " + R([
      "bilan médical déjà effectué par le médecin sur place, brancardage et conditionnement transport en cours.",
      "prise en charge en relais du SMUR sans nouveau bilan, installation sur le brancard pour évacuation médicalisée.",
      "équipe médicalisée sur les lieux, mise en condition de transport sous scope sans refaire de bilan secouriste."
    ]);
  } else if (["VSAV", "AMB", "VSAVHR", "ASSU", "AR", "VSL"].includes(u.t) && !specialTxt) {
    txt = "Bilan secouriste : " + (med ? R(["victime consciente, bilan complet en cours, constantes stables", "une victime prise en charge, détresse relative, oxygénothérapie", "victime au sol, bilan lésionnel en cours, pose de collier cervical"]) : "personne sur place, situation reconnue sans victime") + ".";
  } else if (FIRE) {
    txt = "Reconnaissance incendie : " + R(["foyer principal localisé, établissement de lance en cours", "feu circonscrit, pas de risque immédiat de propagation", "fumées denses, attaque en cours et reconnaissance des étages"]) + ".";
  } else if (u.t === "SAV") {
    txt = "Équipe SAV (Sauveteurs Aquatiques / Plongeurs) : " + R([
      "reconnaissance nautique engagée sur zone, plongeurs à l'eau.",
      "victime localisée dans l'eau et sécurisée par les sauveteurs nautiques, ramenée au bord.",
      "victime extraite du courant et déposée sur la berge, prise en charge par l'équipe du VSAV."
    ]);
  } else if (u.t === "DEP") {
    txt = "Dépanneuse agréée : sur les lieux de l'accident. Opération de remorquage et dégagement de la chaussée en cours.";
  } else if (u.t === "DIR" || u.t === "DIRNO") {
    txt = "DIRNO : Balisage de sécurité mis en place, neutralisation de la voie de circulation pour protéger les intervenants.";
  } else if (u.t === "SALEUSE") {
    txt = "Saleuse / Sableuse DIR : Sur secteur, début d'épandage de sel et sable fondant sur la zone glissante.";
  } else if (u.t === "DENEIG") {
    txt = "Chasse-neige DIR : En action sur place, dégagement de la chaussée à la lame et salage de sécurité.";
  } else if (u.t === "BALAY") {
    txt = "Balayeuse de voirie : Sur les lieux, balayage mécanique et aspiration des gravillons, boues et débris.";
  } else if (u.t === "HYDROC") {
    txt = "Hydrocureuse voirie : En place, curage haute pression des avaloirs et pompage pour rétablir l'écoulement.";
  } else if (u.t === "VDEP") {
    txt = "Véhicule Dépollution : Sur place, épandage d'absorbant et traitement complet de la souillure routière.";
  } else if (u.t === "ENEDIS") {
    txt = "ENEDIS : Équipe sur place. Coupure d'urgence du tronçon réalisée, conducteurs mis hors tension et sécurisés.";
  } else if (u.t === "GAZ") {
    txt = "GRDF Urgence Gaz : Arrivée sur site. Barrage compteur opéré, mesures d'explosimétrie sous les seuils de danger.";
  } else if (u.t === "EAU") {
    txt = "Service des Eaux : Équipe d'astreinte sur les lieux. Vanne de sectionnement fermée, écoulement maîtrisé.";
  } else if (u.t === "POLICE" && !(typeof specialReportText === "function" && specialReportText(u, k))) {
    txt = "Police Nationale : Patrouille sur zone. Périmètre de sécurité bouclé, déviation de circulation mise en place.";
  } else if (u.t === "GEND" && !(typeof specialReportText === "function" && specialReportText(u, k))) {
    txt = "Gendarmerie Nationale : Arrivée sur zone. Sécurisation de l'axe routier et constatations d'usage en cours.";
  } else if (u.t === "PM" && !specialTxt) {
    txt = "Police Municipale : Patrouille sur place. Sécurisation des abords, régulation de la circulation et médiation de proximité en cours.";
  } else if (u.t === "SOS") {
    txt = "SOS Médecins : Visite en cours auprès du patient à domicile. Soins et prescriptions en cours.";
  } else if (specialTxt) {
    txt = specialTxt;
  } else if (isSmurRelay) {
    txt = "Relais équipe SMUR : bilan médical déjà réalisé par le médecin sur place, brancardage et conditionnement pour évacuation médicalisée.";
  } else if (isTrans) {
    txt = "Bilan secouriste : " + (med ? R(["victime consciente, bilan complet en cours, constantes stables", "une victime prise en charge, détresse relative, oxygénothérapie"]) : "personne sur place, situation reconnue sans victime") + ".";
  } else {
    txt = "Sur place : " + R(["situation conforme au motif d'appel", "mesures de reconnaissance et de sécurité effectuées"]) + ".";
  }

  // Remplissage automatique de constantes vitales réalistes lors du bilan de l'équipage
  if ((isTrans || isMed) && it.victims && it.victims.length > 0) {
    let v = null;
    if (u.transportVictimId) v = it.victims.find(x => x.id === u.transportVictimId);
    if (!v) v = it.victims.find(x => !x.ta || x.ta === "");
    if (!v) v = it.victims[0];

    const isTransport = k.id === "transport" || it.isSecondary || (it.call && it.call.transport);
    if (v && (!v.ta || v.ta === "") && isTransport) {
      // simple surveillance pendant le transport, pas de bilan lésionnel
      v.ta = "130/80"; v.fc = "78"; v.spo2 = "96"; v.fr = "16"; v.gly = ""; v.gcs = "15"; v.temp = "36.8"; v.eva = "0";
      v.gestes = "Installation sur le brancard, " + R(["transport allongé", "transport en position semi-assise", "transport assis"]) + ", surveillance";
      v.med = "Transport programmé, pas de soin particulier";
    } else if (v && (!v.ta || v.ta === "")) {
      if (v.id === 1) {
        if (k.id === "acr") {
          v.ta = "0/0"; v.fc = "0"; v.spo2 = "0"; v.fr = "0"; v.gly = "1.05"; v.gcs = "3"; v.temp = "35.2"; v.eva = "0";
          v.gestes = "MCE continu, pose défibrillateur DSA, ventilation ballon";
          v.med = "Réanimation spécialisée SMUR requise d'urgence";
        } else if (k.id === "avp" || k.id === "avp_voie_rapide" || k.id === "avp_desincarceration") {
          v.ta = "105/65"; v.fc = "108"; v.spo2 = "95"; v.fr = "22"; v.gly = "1.20"; v.gcs = "14"; v.temp = "36.6"; v.eva = "7";
          v.gestes = "Collier cervical, attelle, pansement compressif, VVP";
          v.med = "Orientation trauma center (CHU Côte de Nacre)";
        } else if (k.id === "detresse_resp" || k.id === "detresse_respi" || k.id === "asthme") {
          v.ta = "145/90"; v.fc = "112"; v.spo2 = "88"; v.fr = "28"; v.gly = "1.05"; v.gcs = "15"; v.temp = "37.4"; v.eva = "4";
          v.gestes = "Position demi-assise, O2 MHC 12L/min, aérosol salbutamol";
          v.med = "Transfert déchocage / urgences respiratoires";
        } else if (k.id === "fausse_route") {
          v.ta = "135/85"; v.fc = "102"; v.spo2 = "94"; v.fr = "22"; v.gly = "1.00"; v.gcs = "15"; v.temp = "36.8"; v.eva = "3";
          v.gestes = "Désobstruction des voies aériennes, oxygénothérapie de surveillance, position assise";
          v.med = "Surveillance post-fausse route aux urgences de proximité";
        } else if (k.id === "thorax" || k.id === "douleur_tho" || k.id === "infarctus") {
          v.ta = "150/95"; v.fc = "88"; v.spo2 = "97"; v.fr = "18"; v.gly = "1.15"; v.gcs = "15"; v.temp = "36.9"; v.eva = "8";
          v.gestes = "Repos strict, ECG 18 dérivations télétransmis, monitoring scopé";
          v.med = "Alerte USIC / Coro H24 CHU Caen";
        } else if (k.id === "traumatisme_membre" || k.id === "morsure_piqure") {
          v.ta = "124/78"; v.fc = "82"; v.spo2 = "99"; v.fr = "16"; v.gly = "1.00"; v.gcs = "15"; v.temp = "36.7"; v.eva = "6";
          v.gestes = "Immobilisation par attelle / pansement désinfectant, cryothérapie";
          v.med = "Consultation traumatologie / urgences de proximité";
        } else if (k.id === "crise_angoisse") {
          v.ta = "132/80"; v.fc = "98"; v.spo2 = "99"; v.fr = "22"; v.gly = "1.02"; v.gcs = "15"; v.temp = "36.8"; v.eva = "2";
          v.gestes = "Isolement au calme, accompagnement ventilatoire et réassurance, constantes normales";
          v.med = "Évolution favorable, bilan urgences de proximité si maintien";
        } else if (k.id === "intoxication_co") {
          v.ta = "130/80"; v.fc = "94"; v.spo2 = "96"; v.fr = "20"; v.gly = "1.05"; v.gcs = "15"; v.temp = "36.8"; v.eva = "4";
          v.gestes = "Extraction à l'air libre, oxygénothérapie haut débit 15L/min, mesure SpCO";
          v.med = "Orientation SAU / caisson hyperbare si SpCO élevée";
        } else if (k.id === "noyade") {
          v.ta = "90/55"; v.fc = "125"; v.spo2 = "84"; v.fr = "30"; v.gly = "0.95"; v.gcs = "10"; v.temp = "33.8"; v.eva = "6";
          v.gestes = "Extraction de l'eau, séchage, réchauffement actif, O2 MHC 15L/min, aspiration bronchique";
          v.med = "Noyade stade 3/4 avec hypothermie : déchocage / réanimation CHU Côte de Nacre";
        } else if (["violences_conjugales", "vol_violence", "rixe", "tentative_homicide"].includes(k.id)) {
          v.ta = k.id === "tentative_homicide" ? "95/60" : "135/85";
          v.fc = k.id === "tentative_homicide" ? "118" : "106";
          v.spo2 = k.id === "tentative_homicide" ? "94" : "98";
          v.fr = "20"; v.gly = "1.05"; v.gcs = "15"; v.temp = "36.8";
          v.eva = k.id === "tentative_homicide" ? "8" : "6";
          v.gestes = k.id === "tentative_homicide"
            ? "Compression hémorragique, pansement compressif, O2 MHC 12L/min, couverture de survie"
            : "Mise à l'abri, bilan lésionnel complet, pansements / poche de froid, réassurance psychologique";
          v.med = k.id === "tentative_homicide"
            ? "Plaie traumatique grave : déchocage / médicalisation SMUR"
            : "Orientation SAU / Unité médico-judiciaire (constat de blessures)";
        } else {
          v.ta = "128/82"; v.fc = "76"; v.spo2 = "98"; v.fr = "16"; v.gly = "1.02"; v.gcs = "15"; v.temp = "36.8"; v.eva = "2";
          v.gestes = "Surveillance des constantes, réassurance du patient";
          v.med = "Consultation urgences de proximité";
        }
      } else {
        // Victime #2 (AVP ou accident multi-victimes)
        v.ta = "118/75"; v.fc = "86"; v.spo2 = "97"; v.fr = "18"; v.gly = "1.08"; v.gcs = "15"; v.temp = "36.7"; v.eva = "5";
        v.gestes = "Immobilisation membre, attelle, pansement sec, oxygénothérapie 3L/min";
        v.med = (isMed || isSmurRelay) ? "Prise en charge médicalisée SMUR : orientation selon régulation" : "Bilan secouriste : orientation SAU de proximité";
      }
      const vLbl = v.name ? (v.name + " (Victime #" + v.id + ")") : ("Victime #" + v.id);
      if (typeof addIntLog === "function") {
        addIntLog(it, "Constantes " + vLbl + " relevées : TA " + v.ta + ", FC " + v.fc + " bpm, SpO2 " + v.spo2 + "%, GCS " + v.gcs + "/15 - " + (v.gestes || (isMed || isSmurRelay ? "Bilan médical SMUR" : "Bilan secouriste")), "🩺");
      }
    }
  }

  // Découverte d'une victime supplémentaire par les secours sur les lieux (hors dossiers déjà gérés par victimDiscovery)
  let discoveredVictim = null;
  const isMultiCasualty = ["avp", "avp_voie_rapide", "avp_desincarceration", "incendie_immeuble", "rixe", "brulure"].includes(k.id);
  const hasUnregisteredVictimInDossier = !it.victimDiscovery && (it.call && it.call.dossier && Array.isArray(it.call.dossier.patients) && it.call.dossier.patients.length > (it.victims || []).length);

  if (!it.victimDiscovery && !it.victimDiscoveredTriggered && !it.isSecondary && (hasUnregisteredVictimInDossier || (isMultiCasualty && (it.victims || []).length <= 1 && Math.random() < 0.7))) {
    it.victimDiscoveredTriggered = true;
    let unreg = hasUnregisteredVictimInDossier ? it.call.dossier.patients[(it.victims || []).length] : null;

    const pSex = (unreg && unreg.sex) || (typeof R === "function" ? R(["homme", "femme"]) : "homme");
    const pName = (unreg && unreg.name) || ((pSex === "homme" ? R(PRE_H) : R(PRE_F)) + " " + R(NOM));
    const pAge = (unreg && unreg.age) || (18 + Math.floor(Math.random() * 55));
    const pConscious = (unreg && unreg.conscious) || (typeof R === "function" ? R(["oui", "oui", "non"]) : "oui");
    const pBreathing = (unreg && unreg.breathing) || "oui";
    const pComplaint = (unreg && unreg.complaint) || (k.id.startsWith("avp") ? "Passager éjecté dans le fossé, traumatisme crânien et membre" : (k.id === "incendie_immeuble" ? "Résident piégé au 3e étage, intoxication fumées" : "Deuxième personne blessée au sol avec plaies"));

    discoveredVictim = {
      name: pName,
      age: pAge,
      sex: pSex,
      conscious: pConscious,
      breathing: pBreathing,
      complaint: pComplaint,
      pzc: (k.id === "incendie_immeuble" ? "U03" : "T02"),
      ta: "112/68",
      fc: "98",
      spo2: "95",
      fr: "20",
      gly: "1.12",
      gcs: pConscious === "non" ? "8" : "15",
      temp: "36.6",
      eva: "6",
      gestes: "Collier cervical, attelle membre, pansement sec, O2 MHC 9L/min",
      med: "Bilan secouriste : orientation SAU de proximité"
    };

    const activeTransCount = (it.units || []).filter(x => x.phase !== "back" && (typeof isTransportUnit === "function" ? isTransportUnit(x) : (x.t === "VSAV" || x.t === "AMB"))).length;
    const needExtraTransport = activeTransCount < ((it.victims || []).length + 1);
    ask = needExtraTransport ? { VSAV: 1 } : null;
    if (ask) it.escalated = true;
    const art = pSex === "femme" ? "une femme" : "un homme";
    txt = "⚠️ Reconnaissance sur les lieux terminée : Découverte d'une 2ème victime (" + art + ") ! Il s'agit de " + pName + " (" + pAge + " ans), " + pComplaint + ", " + (pConscious === "oui" ? "consciente" : "inconsciente") + (ask ? ". Demandons l'enregistrement de cette victime dans la fiche et un VSAV en renfort." : ". Demandons l'enregistrement de cette victime dans la fiche (transport déjà assuré).");
  }
  // Renforts demandés si réellement justifiés (éviter le SMUR systématique sur les appels bénins)
  else if (!it.escalated && !it.isSecondary) {
    const curPrio = typeof getIntPriority === "function" ? getIntPriority(it) : (k.pr || 1);
    const minorNoSmur = new Set(["chute", "porte_ouverture", "traumatisme_membre", "crise_angoisse", "colique_renale", "morsure_piqure"]);
    if (typeof ensureVictimClinicalState === "function" && Array.isArray(it.victims)) {
      it.victims.forEach(vx => { if (vx) ensureVictimClinicalState(vx, it); });
    }
    const activeVics = (it.victims || []).filter(v => v && v.status === "sur_place" && String(v.triage || "").toUpperCase() !== "DCD");
    const clinCritical = activeVics.some(v => {
      const b = String(v.breathing || "").toLowerCase(), c = String(v.conscious || "").toLowerCase();
      const hp = (typeof v.hp === "number" && Number.isFinite(v.hp)) ? v.hp : null;
      return b === "non" || c === "non" || (hp !== null && hp < 30) || !!v.inCardiacArrest || !!v.needsResuscitation;
    });
    const hasLowHpUnder50 = activeVics.some(v => {
      const b = String(v.breathing || "").toLowerCase();
      const hp = (typeof v.hp === "number" && Number.isFinite(v.hp)) ? v.hp : null;
      return b === "difficile" || (hp !== null && hp < 50);
    });
    const allVicsStableOver50 = activeVics.length > 0 && !clinCritical && !hasLowHpUnder50;
    if (med && (isMed || isTrans)) {
      const transCount = (it.units || []).filter(x => x.phase !== "back" && (typeof isTransportUnit === "function" ? isTransportUnit(x) : (x.t === "VSAV" || x.t === "AMB"))).length;
      const vicCount = Math.max(1, (it.victims || []).length);
      if (!hasMed) {
        const smurProb = allVicsStableOver50 ? 0 : (clinCritical ? 0.60 : (curPrio >= 3 ? 0.25 : (minorNoSmur.has(k.id) || curPrio < 2 ? 0 : 0.14)));
        if (Math.random() < smurProb) {
          ask = { SMUR: 1 };
          txt += " État de la victime préoccupant, demande renfort médical SMUR.";
        }
      } else if ((!hasTrans || transCount < vicCount) && curPrio >= 2 && Math.random() < 0.45) {
        ask = { VSAV: 1 };
        txt += " Évacuation difficile, demande un VSAV de renfort.";
      }
    } else if (curPrio >= 2 && Math.random() < 0.45) {
      if (fire && FIRE) {
        ask = k.id === "vegetation" ? { CCF: 1 } : { FPT: 1 };
        txt += " Le sinistre menace d'évoluer, demande " + (ask.CCF ? "un CCF" : "un FPT") + " en renfort.";
      } else if (["avp", "avp_voie_rapide"].includes(k.id) && !has("DEP")) {
        ask = { DEP: 1 };
        txt += " Véhicule accidenté immobilisé bloquant la circulation, demande une dépanneuse.";
      } else if (k.id === "verglas_neige" && !has("SALEUSE")) {
        ask = { SALEUSE: 1 };
        txt += " Chaussée très glissante sur un long tronçon, demande une SALEUSE en renfort.";
      } else if (k.id === "verglas_neige" && !has("DENEIG") && /neige/i.test(((it.fiche && (it.fiche.remarks || it.fiche.nat || it.fiche.kw)) || "") + " " + ((it.truth && it.truth.l) || ""))) {
        ask = { DENEIG: 1 };
        txt += " Accumulation de neige importante, demande un chasse-neige DENEIG en renfort.";
      } else if (k.id === "chaussee_souillee" && !has("BALAY")) {
        ask = { BALAY: 1 };
        txt += " Souillure étendue sur la voie, demande une balayeuse mécanique BALAY.";
      } else if (k.id === "curage_voirie" && !has("HYDROC")) {
        ask = { HYDROC: 1 };
        txt += " Collecteur fortement obstrué, demande une hydrocureuse HYDROC.";
      } else if (k.id === "hydro" && !has("VDEP")) {
        ask = { VDEP: 1 };
        txt += " Nappe d'hydrocarbures persistante, demande un véhicule de dépollution VDEP.";
      } else if (k.id === "pollution_maritime" && !has("POLMAR") && u.t !== "POLMAR") {
        ask = { POLMAR: 1 };
        txt += " Nappe d'hydrocarbures confirmée sur le plan d'eau, demandons l'engagement d'un navire anti-pollution POLMAR.";
      } else if (k.id === "navire_detresse" && !has("BATEAU_POMPE") && u.t !== "BATEAU_POMPE") {
        ask = { BATEAU_POMPE: 1 };
        txt += " Feu à bord / voie d'eau importante sur le navire, demandons un BATEAU_POMPE en renfort.";
      } else if (["violences_conjugales", "vol_violence", "tentative_homicide"].includes(k.id) && (typeof isPoliceUnit === "function" ? isPoliceUnit(u) : ["POLICE", "GEND", "BAC", "PSIG"].includes(u.t)) && !hasTrans) {
        if (typeof ensureMedicalVictimOnInt === "function") ensureMedicalVictimOnInt(it, { reason: "fdo_report" });
        const needSmur = !hasMed && (k.id === "tentative_homicide" || Math.random() < 0.35);
        ask = needSmur ? { VSAV: 1, SMUR: 1 } : { VSAV: 1 };
        txt += needSmur
          ? " Victime blessée au sol en état préoccupant, demandons renfort VSAV et SMUR."
          : " Victime blessée et choquée sur place, demandons un VSAV en renfort.";
      }
    }
    // Pas de demande pour un type d'engin (ou équivalent) déjà engagé sur l'intervention (en alerte, en route ou sur place)
    if (ask) {
      Object.keys(ask).forEach(typ => {
        if ((it.units || []).some(x => x.id !== u.id && x.phase !== "back" && (typeof unitMatchesNeedType === "function" ? unitMatchesNeedType(x, typ) : x.t === typ))) {
          delete ask[typ];
        }
      });
      if (!Object.keys(ask).length) { ask = null; txt = txt.replace(/ (État de la victime préoccupant|Évacuation difficile|Le sinistre menace|Véhicule accidenté|Chaussée très glissante|Accumulation de neige|Souillure étendue|Collecteur fortement|Nappe d'hydrocarbures|Victime blessée)[^.]*\./, ""); }
    }
    if (ask) it.escalated = true;
  }

  // Demande SMUR automatique et déterministe si une victime sur place est < 30 % sans SMUR
  if (!it.isSecondary && !hasMed && (isMed || isTrans) && Array.isArray(it.victims)) {
    const critV = it.victims.find(vx => vx && vx.status === "sur_place" && !vx.smurCared && typeof vx.hp === "number" && Number.isFinite(vx.hp) && vx.hp < 30);
    if (critV && (!ask || !ask.SMUR)) {
      if (!ask) ask = {};
      ask.SMUR = 1;
      it.escalated = true;
      const hpPct = Math.round(critV.hp);
      txt += " État critique de la victime (" + hpPct + " % < 30 % · maintien en vie seul, transportable dès 30 % après médicalisation SMUR), demande renfort médical SMUR d'urgence.";
    }
  }

  if (ask) {
    if (typeof recordReinforcementRequest === "function") {
      recordReinforcementRequest(it, ask);
    } else {
      if (!it.requestedReinforcements) it.requestedReinforcements = {};
      if (!it.reinfBase) it.reinfBase = {};
      for (const [typ, qty] of Object.entries(ask)) {
        if (it.reinfBase[typ] == null || !it.requestedReinforcements[typ]) {
          it.reinfBase[typ] = (it.units || []).filter(x => x.t === typ && x.phase !== "back").length;
        }
        it.requestedReinforcements[typ] = (it.requestedReinforcements[typ] || 0) + qty;
      }
    }
    u.waitingFor = ask.SMUR ? "SMUR" : Object.keys(ask)[0];
    u.waitingForReinforcement = true;
    if (ask.SMUR || ask.UMH || ask.HELISMUR) {
      u.smurRequested = true;
      u.smurDenied = false;
      it._smurRequested = true;
    }
  }

  if (typeof addIntLog === "function") {
    addIntLog(it, u.name + (isSmurRelay ? " [Relais SMUR] : " : " [Bilan Radio] : ") + txt, discoveredVictim ? "⚠️" : (isSmurRelay ? "🚑" : "📻"));
    if (ask) addIntLog(it, u.name + " sollicite un renfort : " + Object.keys(ask).join(", "), "⚠️");
  }

  // Les missions de transport secondaire ou un relais transport SMUR (sans demande de renfort) ne redemandent pas de validation de bilan
  if (it.isSecondary || (isSmurRelay && !ask && !discoveredVictim)) {
    say(u, isSmurRelay ? txt : ("Bilan transmis : " + txt));
    return;
  }

  u.talk = { text: txt, ask: ask, discoveredVictim: discoveredVictim, at: Date.now() };
  say(u, "Demande à parler : " + txt);
  if (typeof logEv === "function") {
    logEv("📻 Appel radio (" + u.name + ") : " + txt.slice(0, 80), "warn", "p2");
  }
  if (typeof enrichReportWithAI === "function") {
    enrichReportWithAI(u, txt, ask, discoveredVictim);
  }
}

// Détection d'une intervention maritime (en mer / port / estuaire) ou nautique (lac / rivière / canal)
function isMaritimeMission(it){
  if (!it) return false;
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  const kw = (typeof KW_BY_ID !== "undefined" && KW_BY_ID[kwId]) || it.truth || {};
  if (kw.mer || kw.coastalOnly) return true;
  if (["sauvetage_mer", "navire_detresse", "controle_maritime", "pollution_maritime"].includes(kwId)) return true;
  if (it.maritimeSpot || (it.call && it.call.maritimeSpot)) return true;
  if ((it.waterSpot && it.waterSpot.type === "mer") || (it.call && it.call.waterSpot && it.call.waterSpot.type === "mer")) return true;
  return false;
}
function isWaterMission(it){
  if (!it) return false;
  if (isMaritimeMission(it)) return true;
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  if (["noyade", "embarcation_derive_lac", "controle_nautique_riviere", "pollution_hydrocarbures_riviere", "enquete_subaquatique_fdo"].includes(kwId)) return true;
  if (it.waterSpot || (it.call && it.call.waterSpot)) return true;
  return false;
}
window.isMaritimeMission = isMaritimeMission;
window.isWaterMission = isWaterMission;

// Filet de sécurité : si le texte d'un bilan radio IA demande un renfort (ex: VSAV / SMUR / POLMAR), synchroniser u.talk.ask, traduire automatiquement tout engin routier demandé en mer (ex: HYDROC/CMIC -> POLMAR) et garantir une victime réelle si besoin
function syncAiReportReinforcements(u, it, reportText){
  if (!u || !it || !reportText || typeof reportText !== "string") return null;
  if (it.isSecondary || it.isEnquete || it.isCrise) return null;
  let txt = reportText;
  const seaTypes = (typeof SEA_TYPES !== "undefined" && Array.isArray(SEA_TYPES)) ? SEA_TYPES : ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL"];
  const onSea = isMaritimeMission(it) || seaTypes.includes(u.t);
  const onWater = onSea || isWaterMission(it);

  // Sur intervention en mer ou depuis un bateau, traduire immédiatement toute mention IA de camion routier (HYDROC, CMIC, VDEP, FPT...) en bateau adapté
  if (onWater && /\b(?:HYDROC|HYDROCUREUR|HYDROCUREUSE|CMIC|VDEP|CE_LP|CELP|CE_RCH|CERCH)\b/i.test(txt)) {
    txt = txt
      .replace(/\bde\s+(?:HYDROC|CMIC|VDEP)\s+et\s+(?:de\s+)?(?:HYDROC|CMIC|VDEP)\b/gi, "du navire anti-pollution POLMAR")
      .replace(/\b(?:HYDROC|HYDROCUREUR|HYDROCUREUSE)\s+et\s+(?:CMIC|VDEP)\b/gi, "POLMAR")
      .replace(/\b(?:CMIC|VDEP)\s+et\s+(?:HYDROC|HYDROCUREUR|HYDROCUREUSE)\b/gi, "POLMAR")
      .replace(/\b(?:HYDROC|HYDROCUREUR|HYDROCUREUSE|CMIC|VDEP|CE_LP|CELP|CE_RCH|CERCH)\b/gi, "POLMAR");
    if (u.talk && typeof u.talk.text === "string") u.talk.text = txt;
  }
  if (onSea && /\b(?:FPT|FPTSR|FPTL|FMOGP|FOURGON)\b/i.test(txt)) {
    txt = txt.replace(/\b(?:FPT|FPTSR|FPTL|FMOGP|FOURGON)\b/gi, "BATEAU_POMPE");
    if (u.talk && typeof u.talk.text === "string") u.talk.text = txt;
  }

  const isAsking = /(?:renfort|demand(?:e|ons|er)|besoin\s+d['’]|envoy(?:ez|er)|engag(?:ez|er|ement)|nécessit|sollicit|requi(?:ers|ert|érons)|appel(?:ons|ez))/i.test(txt)
    && !/(?:pas\s+(?:de\s+)?besoin\s+de\s+renfort|aucun\s+renfort|sans\s+renfort|ne\s+nécessite\s+pas\s+de\s+renfort)/i.test(txt);
  const parsed = {};
  if (isAsking) {
    const patterns = [
      ["POLMAR", /\b(?:POLMAR|NAVIRE\s+ANTI[- ]?POLLUTION|BATEAU\s+ANTI[- ]?POLLUTION|D[ÉE]POLLUEUR)\b/i],
      ["BATEAU_POMPE", /\b(?:BATEAU[_ -]?POMPE|BAT[- ]?POMPE)\b/i],
      ["BLS", /\b(?:BLS|EMBARCATION\s+L[ÉE]G[ÈE]RE|SEMI[- ]?RIGIDE\s+SAV)\b/i],
      ["VSM", /\b(?:VSM|VEDETTE\s+(?:SMUR|SAMU|SANITAIRE|M[ÉE]DICALIS[ÉE]E))\b/i],
      ["BFL", /\b(?:BFL|BRIGADE\s+FLUVIALE|POLICE\s+FLUVIALE|BRIGADE\s+NAUTIQUE)\b/i],
      ["SNSM", /\b(?:SNSM|CANOT\s+SNSM|VEDETTE\s+SNSM)\b/i],
      ["GMAR", /\b(?:GMAR|GENDARMERIE\s+MARITIME)\b/i],
      ["HYDROC", /\b(?:HYDROC|HYDROCUREUR|HYDROCUREUSE)\b/i],
      ["CMIC", /\b(?:CMIC|CE_RCH|CERCH)\b/i],
      ["VDEP", /\b(?:VDEP|CE_LP|CELP)\b/i],
      ["VSAV", /\b(?:VSAV|VSAVHR|AMB|AMBULANCE|ASSU)\b/i],
      ["SMUR", /\b(?:SMUR|SAMU|UMH|HELISMUR|HÉLISMUR)\b/i],
      ["FPT", /\b(?:FPT|FPTSR|FPTL|FMOGP|FOURGON)\b/i],
      ["EPA", /\b(?:EPA|GRANDE\s+ÉCHELLE|BEA)\b/i],
      ["CCF", /\b(?:CCF|CCFS)\b/i],
      ["DEP", /\b(?:DEP|DÉPANNEUSE|DEPANNEUSE)\b/i],
      ["DIRNO", /\b(?:DIRNO|DIR)\b/i],
      ["POLICE", /\b(?:POLICE\s+NATIONALE|COMMISSARIAT)\b|\bPOLICE\b(?!\s+(?:MUNICIPALE|FLUVIALE|MARITIME))/i],
      ["PM", /\b(?:POLICE\s+MUNICIPALE|PM)\b/i],
      ["GEND", /\b(?:GEND|GENDARMERIE)\b(?!\s+MARITIME)/i]
    ];
    patterns.forEach(([rawCode, rx]) => {
      if (!rx.test(txt)) return;
      let code = rawCode;
      // Traduction automatique des moyens routiers en moyens nautiques sur mer / plan d'eau
      if (onWater && ["HYDROC", "CMIC", "VDEP", "CE_LP", "CE_RCH"].includes(code)) {
        code = "POLMAR";
      } else if (onSea) {
        if (["FPT", "CCF", "EPA"].includes(code)) code = "BATEAU_POMPE";
        else if (code === "VSAV" || code === "SMUR") code = "VSM";
        else if (["POLICE", "GEND", "PM"].includes(code)) code = isMaritimeMission(it) ? "GMAR" : "BFL";
        else if (code === "DEP" || code === "DIRNO") code = isMaritimeMission(it) ? "SNSM" : "BLS";
      }
      if (u.t === code) return;
      if (typeof unitMatchesNeedType === "function" && unitMatchesNeedType(u, code)) return;
      const alreadyEngaged = (it.units || []).some(x => x.id !== u.id && x.phase !== "back" && (typeof unitMatchesNeedType === "function" ? unitMatchesNeedType(x, code) : x.t === code));
      if (!alreadyEngaged) parsed[code] = 1;
    });
  }
  // Même si un ask préexistant sur u.talk contenait HYDROC/CMIC/VDEP en mer, le convertir en POLMAR
  if (onWater && u.talk && u.talk.ask) {
    const removedAsk = {};
    ["HYDROC", "CMIC", "VDEP", "CE_LP", "CE_RCH"].forEach(rc => {
      if (u.talk.ask[rc]) {
        removedAsk[rc] = u.talk.ask[rc];
        delete u.talk.ask[rc];
        if (u.t !== "POLMAR") parsed.POLMAR = 1;
      }
    });
    if (Object.keys(removedAsk).length && typeof clearAskFromIntervention === "function") {
      clearAskFromIntervention(it, removedAsk);
    }
  }
  if ((parsed.SMUR || parsed.VSM) && Array.isArray(it.victims) && it.victims.length > 0 && !(typeof isPoliceUnit === "function" && isPoliceUnit(u))) {
    if (typeof ensureVictimClinicalState === "function") {
      it.victims.forEach(vx => { if (vx) ensureVictimClinicalState(vx, it); });
    }
    const activeV = it.victims.filter(vx => vx && vx.status === "sur_place" && String(vx.triage || "").toUpperCase() !== "DCD");
    const allStableOver50 = activeV.length > 0 && activeV.every(vx => {
      const b = String(vx.breathing || "").toLowerCase(), c = String(vx.conscious || "").toLowerCase();
      const hp = (typeof vx.hp === "number" && Number.isFinite(vx.hp)) ? vx.hp : 50;
      return hp >= 50 && b !== "non" && b !== "difficile" && c !== "non" && !vx.inCardiacArrest && !vx.needsResuscitation;
    });
    if (allStableOver50) {
      delete parsed.SMUR;
      delete parsed.VSM;
    }
  }
  const hasParsed = Object.keys(parsed).length > 0;
  if (hasParsed) {
    const newAskOnly = {};
    Object.keys(parsed).forEach(k => {
      if (!(u.talk && u.talk.ask && u.talk.ask[k])) newAskOnly[k] = parsed[k];
    });
    if (u.talk) u.talk.ask = Object.assign({}, u.talk.ask || {}, parsed);
    if (Object.keys(newAskOnly).length && typeof recordReinforcementRequest === "function") recordReinforcementRequest(it, newAskOnly);
    if (parsed.SMUR || parsed.VSM) {
      it._smurRequested = true;
      if (typeof isTransportUnit === "function" && isTransportUnit(u) && !(typeof isMedicalUnit === "function" && isMedicalUnit(u))) {
        u.waitingFor = parsed.VSM ? "VSM" : "SMUR";
        u.waitingForReinforcement = true;
        u.smurRequested = true;
        u.smurDenied = false;
      }
    }
    if ((parsed.VSAV || parsed.SMUR || parsed.VSM) && (!it.victims || it.victims.length === 0) && typeof ensureMedicalVictimOnInt === "function") {
      ensureMedicalVictimOnInt(it, { reason: "ai_report" });
    }
  } else if (/(?:victime|bless[ée]e?|inconscient|hémorragie|traumatisme)/i.test(txt) && !/(?:sans\s+victime|aucune\s+victime|pas\s+de\s+victime|aucun\s+bless[ée])/i.test(txt) && /\b(?:VSAV|SMUR|SAMU|VSM|AMBULANCE)\b/i.test(txt)) {
    it._medicalReinfRequested = true;
    if ((!it.victims || it.victims.length === 0) && typeof ensureMedicalVictimOnInt === "function") {
      ensureMedicalVictimOnInt(it, { reason: "ai_victim" });
    }
  }
  return hasParsed ? parsed : null;
}
window.syncAiReportReinforcements = syncAiReportReinforcements;

// Enrichissement du bilan de l'équipage sur place via l'IA
async function enrichReportWithAI(u, defaultTxt, ask, discoveredVictim) {
  if (typeof aiOn !== "function" || !aiOn() || typeof sampleFn === "undefined" || !sampleFn) return;
  const s = (typeof loadAISettings === "function") ? loadAISettings() : {};
  if (s.enableUnitsAI === false) return;
  const it = u.mission;
  if (!it) return;

  try {
    const k = it.truth || (it.fiche && it.fiche.kw && KW_BY_ID[it.fiche.kw]) || { l: it.fiche.nat || "Intervention" };
    const seaTypes = (typeof SEA_TYPES !== "undefined" && Array.isArray(SEA_TYPES)) ? SEA_TYPES : ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL"];
    const onSea = isMaritimeMission(it) || seaTypes.includes(u.t);
    const allowedCodes = onSea
      ? "SNSM, GMAR, POLMAR, BATEAU_POMPE, VSM, BLS, BFL, DRAGON, HELISMUR, HELIGEND, DRONE"
      : (typeof TYPES !== "undefined" ? Object.keys(TYPES) : ["VSAV","SMUR","FPT","VTU","POLICE","GEND","PM","DIRNO","DEP","SALEUSE","DENEIG","BALAY","HYDROC","VDEP","POLMAR","BATEAU_POMPE","BLS","VSM","BFL"]).join(", ");
    const maritimeRule = onSea
      ? `\nINTERVENTION MARITIME / NAUTIQUE : Vous êtes en mer ou sur plan d'eau. N'exigez JAMAIS un camion routier (INTERDICTION ABSOLUE de demander HYDROC, CMIC, VDEP, FPT, DIRNO ou DEP). Pour une pollution hydrocarbures ou risque chimique en mer/eau, demandez EXCLUSIVEMENT le navire POLMAR ; pour un feu de navire ou voie d'eau : BATEAU_POMPE ; pour un sauvetage : SNSM ou BLS ; pour une médicalisation nautique : VSM ou DRAGON ; pour un contrôle nautique : GMAR ou BFL.`
      : "";
    const prompt = `Tu joues l'ÉQUIPAGE DE SECOURS opérationnel français (${u.name}, véhicule ${u.t}) arrivé sur les lieux de l'intervention : "${k.l || it.fiche.nat}" à ${it.fiche.commune || 'secteur'} (${it.fiche.address || 'sur site'}).
${discoveredVictim ? `IMPORTANT : Vous venez de découvrir une victime supplémentaire sur les lieux (${discoveredVictim.name}, ${discoveredVictim.age} ans, ${discoveredVictim.complaint}). Vous demandez un renfort ${onSea ? 'VSM' : 'VSAV'}.` : ''}
${ask ? `Vous demandez un renfort : ${Object.entries(ask).map(([t,n])=>n+' '+t).join(', ')}.` : `IMPORTANT : Ne demande AUCUN renfort (ni VSAV, ni SMUR, ni FPT, ni HYDROC, ni CMIC) si aucun renfort n'est indiqué ci-dessus.`}
RÈGLE STRICTE MOYENS : Si tu mentionnes ou demandes un véhicule, cite EXCLUSIVEMENT les codes d'engins autorisés (${allowedCodes}). N'invente JAMAIS un autre nom d'engin.${maritimeRule}
Fais le bilan radio officiel (2 phrases percutantes maximum) de l'équipage au CTA / SAMU 15 avec le jargon authentique des secours français.
Réponds en JSON strict : {"reportText": "..."}`;

    const res = await sampleFn.json(prompt, { modelTier: "quick", cache: false });
    if (res && res.reportText && u.talk) {
      u.talk.text = res.reportText;
      syncAiReportReinforcements(u, it, res.reportText);
      if (typeof emit === "function") emit();
    }
  } catch(e) {
    console.warn("Échec enrichissement bilan véhicule par IA:", e);
  }
}

// Réponses radio intelligentes scriptées (fallback sans IA)
function getScriptedRadioReply(u, msg) {
  const s = msg.toLowerCase();
  const it = u.mission;
  const isScene = u.phase === "scene";

  if (s.includes("bilan") || s.includes("constante") || s.includes("tension") || s.includes("pouls") || s.includes("spo2")) {
    if (it && it.victims && it.victims.length) {
      const v = it.victims[0];
      return `Reçu CTA pour ${u.name}. Bilan victime : ${v.name || 'Victime'}, consciente : ${v.conscious || 'oui'}, TA ${v.ta || '120/75'}, FC ${v.fc || '78'} bpm, SpO2 ${v.spo2 || '98'}%. ${v.gestes || 'Prise en charge stable.'}`;
    }
    return `Reçu CTA pour ${u.name}. Point de situation : reconnaissance terminée, situation stabilisée sous contrôle.`;
  }
  if (s.includes("pos") || s.includes("où") || s.includes("secteur") || s.includes("adresse")) {
    if (isScene) return `Reçu CTA, ${u.name} sur les lieux (${it?.fiche?.commune || 'secteur'}).`;
    return `Reçu CTA, ${u.name} en transit sur le secteur.`;
  }
  if (s.includes("renfort") || s.includes("besoin") || s.includes("moyen")) {
    const it = u.mission;
    if (u.talk && u.talk.ask) {
      const req = Object.entries(u.talk.ask).map(([t, n]) => n + " " + t).join(", ");
      return `Affirmatif CTA pour ${u.name}, demande de renfort toujours en attente (${req}).`;
    }
    if (u.waitingFor) {
      return `CTA pour ${u.name}, nous maintenons le conditionnement en attendant le renfort ${u.waitingFor}.`;
    }
    const missing = (it && typeof computeMissingReinforcements === "function") ? computeMissingReinforcements(it) : {};
    if (Object.keys(missing).length > 0) {
      const req = Object.entries(missing).map(([t, n]) => n + " " + t).join(", ");
      return `CTA pour ${u.name}, renforts encore attendus sur l'intervention : ${req}.`;
    }
    return `Reçu CTA pour ${u.name}, les moyens engagés sur place sont suffisants pour le moment.`;
  }
  if (s.includes("hosp") || s.includes("transport") || s.includes("évacua") || s.includes("dest")) {
    if (it?.fiche?.dest) {
      const hObj = (typeof HOSPITALS !== "undefined" && Array.isArray(HOSPITALS)) ? HOSPITALS.find(h => h.id === it.fiche.dest) : null;
      return `Bien pris CTA, transport du patient engagé vers ${hObj ? hObj.n : it.fiche.dest}.`;
    }
    return `Reçu CTA, nous attendons l'orientation médicale ou l'accord SAMU 15.`;
  }
  if (s.includes("feu") || s.includes("fumée") || s.includes("flamme") || s.includes("lance")) {
    return `Reçu CTA pour ${u.name}. Établissement opérationnel, le foyer est attaqué, risque de propagation écarté.`;
  }
  if (s.includes("neige") || s.includes("verglas") || s.includes("salage") || s.includes("sablage") || s.includes("gliss")) {
    return `Reçu CTA pour ${u.name}. Traitement hivernal en cours (SALEUSE/DENEIG), l'adhérence sur la chaussée s'améliore progressivement.`;
  }
  if (s.includes("balay") || s.includes("nettoy") || s.includes("débris") || s.includes("gravillon") || s.includes("boue") || s.includes("curage") || s.includes("égout") || s.includes("dépollu")) {
    return `Reçu CTA pour ${u.name}. Nettoyage et remise en sécurité de la chaussée en cours avec le matériel spécialisé (BALAY/HYDROC/VDEP).`;
  }
  return `Reçu CTA pour ${u.name}, message bien pris, nous appliquons vos consignes.`;
}

// Dialogue radio libre direct avec l'équipage d'un véhicule (IA ou scripté)
async function sendRadioMessageToUnit(u, msg) {
  if (!u || !msg || !msg.trim()) return;
  const cleanMsg = msg.trim();
  const it = u.mission;

  // 1. Inscription message sortant CTA
  say(u, cleanMsg, "out");
  if (typeof emit === "function") emit();

  // 1b. Traitement des validations ou demandes explicites de renfort par message radio CTA
  const lowRadio = cleanMsg.toLowerCase();
  const isRadioDeny = /\b(pas de renfort|aucun renfort|aucun moyen|pas de smur|aucun smur|pas d[' ]envoi|n[' ]envoie pas|ne pas engager|refus[ée]?|n[eé]gatif|sans renfort|impossible|annul[ée]?)\b/i.test(lowRadio);
  const isQuestionMsg = /\?/.test(cleanMsg) || /\b(avez[- ]vous besoin|faut[- ]il|est[- ]ce qu|quels?\s+renforts?|besoin\s+d[' ]un\s+\w+\s*\?)\b/i.test(lowRadio);

  const parseRequestedTypes = txt => {
    if (typeof TYPES === "undefined") return [];
    const found = [];
    const aliasPairs = [
      [/\bpolmar\b/i, "POLMAR"],
      [/\b(?:bateau[_ -]?pompe|bat[- ]?pompe)\b/i, "BATEAU_POMPE"],
      [/\bbls\b/i, "BLS"],
      [/\b(?:vsm|vedette\s+(?:smur|samu|m[ée]dicale?))\b/i, "VSM"],
      [/\b(?:bfl|brigade\s+fluviale|police\s+fluviale)\b/i, "BFL"],
      [/\bsnsm\b/i, "SNSM"],
      [/\b(?:gmar|gendarmerie\s+maritime)\b/i, "GMAR"],
      [/\bsmur\b/i, "SMUR"],
      [/\bumh\b/i, "UMH"],
      [/\bh[ée]li\s*-?smur\b/i, "HELISMUR"],
      [/\bvsav\b/i, "VSAV"],
      [/\bfptl\b/i, "FPTL"],
      [/\bfpt\b/i, "FPT"],
      [/\bepa\b/i, "EPA"],
      [/\bvtu\b/i, "VTU"],
      [/\bvsr\b/i, "VSR"],
      [/\bgend(?:armerie)?\b/i, "GEND"],
      [/\b(?:pm|police\s+municipale)\b/i, "PM"],
      [/\bpolice\b/i, "POLICE"],
      [/\b(?:dep|d[eé]pann(?:euse|age))\b/i, "DEP"],
      [/\bamb(?:ulance)?\b/i, "AMB"],
      [/\bpsig\b/i, "PSIG"],
      [/\bbac\b/i, "BAC"],
      [/\bmoto(?:pn)?\b/i, "MOTO"],
      [/\bcump\b/i, "CUMP"],
      [/\bpcm\b/i, "PCM"]
    ];
    for (const [rx, code] of aliasPairs) {
      if (rx.test(txt) && TYPES[code] && !found.includes(code)) found.push(code);
    }
    if (/\bsamu\b/i.test(txt) && TYPES.SMUR && !found.includes("SMUR")) found.push("SMUR");
    return found;
  };

  if (u.talk && u.talk.ask && !u.talk.discoveredVictim && !u.talk.isHospWait) {
    const askedCodes = Object.keys(u.talk.ask).map(k => k.toLowerCase());
    const mentionsAsked = askedCodes.some(c => lowRadio.includes(c)) || /\brenforts?\b/i.test(lowRadio);
    const isGrant = !isRadioDeny && !isQuestionMsg && (
      /\b(accord[ée]?|ok|oui|d[' ]accord|c[' ]est bon|valid[ée]?|approuv[ée]?|affirmatif|entendu|bien re[çc]u|re[çc]u|[çc]a marche|ca marche|vas[- ]y|go|fait|j[' ]envoie|on envoie|envoyons|j[' ]engage|on engage|engage[zr]?|envoie[zr]?|envoi|d[eé]clenche[zr]?|renfort engag[ée]?|renfort en route)\b/i.test(lowRadio)
      || mentionsAsked
    );
    if (isRadioDeny || isGrant) {
      answerTalk(u, isRadioDeny ? "deny" : "grant", { silentOut: true });
      say(u, isRadioDeny ? `Reçu CTA pour ${u.name}, refus de renfort noté, prise en charge poursuivie avec les moyens sur place.` : `Bien reçu CTA, demande de renfort prise en compte pour ${u.name}.`, "in");
      if (typeof sync === "function") sync();
      else if (typeof emit === "function") emit();
      return;
    }
  }

  // 1c. Ordre radio direct CTA demandant l'engagement d'un renfort (ex: "demande de renfort smur", "envoie un smur")
  if (!isRadioDeny && !isQuestionMsg && u.mission && (!u.talk || (!u.talk.discoveredVictim && !u.talk.isHospWait))) {
    const it = u.mission;
    const hasDispatchVerb = /\b(demande(?:\s+de)?\s+renforts?|renforts?|engage[zr]?|j[' ]engage|on engage|envoie[zr]?|j[' ]envoie|on envoie|envoyons|envoi|d[eé]clenche[zr]?|fais?\s+partir|mets?\s+en\s+route)\b/i.test(lowRadio);
    const reqTypes = hasDispatchVerb ? parseRequestedTypes(lowRadio) : [];
    if (reqTypes.length) {
      const asker = (it.units || []).find(x => x && x.talk && x.talk.ask && !x.talk.discoveredVictim && !x.talk.isHospWait && Object.keys(x.talk.ask).some(k => reqTypes.includes(k)));
      if (asker) {
        answerTalk(asker, "grant", { silentOut: true });
        say(u, `Bien reçu CTA, demande de renfort validée et engagée (${reqTypes.join(", ")}) pour ${asker.name}.`, "in");
        if (typeof sync === "function") sync();
        else if (typeof emit === "function") emit();
        return;
      }

      const wantExtra = /\b(2|deux|autre|suppl[eé]mentaire|un de plus|encore)\b/i.test(lowRadio);
      const engagedNames = [];
      const alreadyNames = [];
      const missingTypes = [];
      reqTypes.forEach(typ => {
        const activeMatch = (it.units || []).find(x => x && x.phase !== "back" && (typeof unitMatchesNeedType === "function" ? unitMatchesNeedType(x, typ) : x.t === typ));
        if (activeMatch && !wantExtra) {
          alreadyNames.push(`${activeMatch.name} (${activeMatch.phase === "scene" ? "sur place" : "en route"})`);
          return;
        }
        if (typeof recordReinforcementRequest === "function") recordReinforcementRequest(it, { [typ]: 1 });
        const pick = nearestFor(it, { [typ]: 1 });
        if (pick.length && typeof engage === "function" && engage(it, pick[0].u)) {
          engagedNames.push(pick[0].u.name);
          if (typeof resolveReinforcementWaiters === "function") resolveReinforcementWaiters(it, pick[0].u);
        } else {
          missingTypes.push(typ);
        }
      });
      if (engagedNames.length || alreadyNames.length || missingTypes.length) {
        const parts = [];
        if (engagedNames.length) parts.push(`${engagedNames.join(", ")} engagé(s) en renfort sur #${it.id}`);
        if (alreadyNames.length) parts.push(`déjà affecté(s) : ${alreadyNames.join(", ")}`);
        if (missingTypes.length) parts.push(`aucun ${missingTypes.join(", ")} disponible dans le département (demande enregistrée en attente)`);
        if (engagedNames.length && typeof addIntLog === "function") addIntLog(it, `Renfort radio CTA engagé : ${engagedNames.join(", ")}`, "🚑");
        say(u, `Reçu CTA pour #${it.id} : ${parts.join(" · ")}.`, "in");
        if (typeof sync === "function") sync();
        else if (typeof emit === "function") emit();
        return;
      }
    }
  }

  // 2. Réponse de l'équipage avec IA si activée
  const s = (typeof loadAISettings === "function") ? loadAISettings() : {};
  if (typeof aiOn === "function" && aiOn() && s.enableUnitsAI !== false && typeof sampleFn !== "undefined" && sampleFn) {
    try {
      const k = it ? (it.truth || (it.fiche && it.fiche.kw && KW_BY_ID[it.fiche.kw]) || { l: it.fiche.nat }) : null;
      const victInfo = (it && it.victims && it.victims.length) ? it.victims.map(v => `${v.name || 'Victime'} (${v.age || '?'} ans, ${v.complaint || 'plaies'}, TA: ${v.ta || 'en cours'}, SpO2: ${v.spo2 || 'en cours'}%)`).join('; ') : 'Aucune victime sur place';

      const seaTypes = (typeof SEA_TYPES !== "undefined" && Array.isArray(SEA_TYPES)) ? SEA_TYPES : ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL"];
      const onSea = (it && isMaritimeMission(it)) || seaTypes.includes(u.t);
      const allowedCodes = onSea
        ? "SNSM, GMAR, POLMAR, BATEAU_POMPE, VSM, BLS, BFL, DRAGON, HELISMUR, HELIGEND, DRONE"
        : (typeof TYPES !== "undefined" ? Object.keys(TYPES) : ["VSAV","SMUR","FPT","VTU","POLICE","GEND","PM","DIRNO","DEP","SALEUSE","DENEIG","BALAY","HYDROC","VDEP","POLMAR","BATEAU_POMPE","BLS","VSM","BFL"]).join(", ");
      const prompt = `Tu joues l'ÉQUIPAGE DE SECOURS opérationnel (${u.name}, type ${u.t}) sur le réseau radio ANTARES / SDIS 14.
Statut actuel du véhicule : Statut ${u.status} (${u.phase || 'disponible'}).
${it ? `Intervention en cours : "${k ? k.l : it.fiche.nat}" à ${it.fiche.commune || 'Secteur'} (${it.fiche.address || 'adresse reconnue'}).` : 'En caserne, disponible.'}
${it ? `Victimes : ${victInfo}.` : ''}

L'opérateur du CTA/CODIS (régulation) vient de te transmettre à la radio : "${cleanMsg}".

RÈGLE STRICTE MOYENS : Si tu mentionnes ou demandes un renfort véhicule, utilise EXCLUSIVEMENT un des codes engins autorisés (${allowedCodes}).${onSea ? " Sur intervention maritime/nautique, n'exige JAMAIS de camion routier (pas de HYDROC, CMIC, VDEP, FPT, DIRNO, DEP) : utilise POLMAR (anti-pollution/NRBC), BATEAU_POMPE (feu/voie d'eau), SNSM/BLS (sauvetage), VSM (médical), GMAR/BFL (police nautique)." : ""} N'invente JAMAIS un véhicule inexistant.
Réponds à l'opérateur du CTA par radio de manière courte (1 à 2 phrases max), professionnelle, percutante et respectueuse des procédures radio des sapeurs-pompiers et soignants français ("Reçu CTA...", "Bien pris...", vocabulaire opérationnel).
Réponds en JSON strict : {"reply": "votre message radio en réponse"}`;

      const res = await sampleFn.json(prompt, { modelTier: "quick", cache: false });
      if (res && res.reply) {
        say(u, res.reply, "in");
        if (typeof emit === "function") emit();
        return;
      }
    } catch(err) {
      console.warn("Erreur réponse radio IA:", err);
    }
  }

  // 3. Fallback scripté réaliste
  const rep = getScriptedRadioReply(u, cleanMsg);
  say(u, rep, "in");
  if (typeof emit === "function") emit();
}
window.sendRadioMessageToUnit = sendRadioMessageToUnit;
window.enrichReportWithAI = enrichReportWithAI;

function clearAskFromIntervention(it, ask) {
  if (!it || !it.requestedReinforcements || !ask) return;
  for (const [k, qty] of Object.entries(ask)) {
    if (it.requestedReinforcements[k] != null) {
      it.requestedReinforcements[k] = Math.max(0, it.requestedReinforcements[k] - qty);
      if (it.requestedReinforcements[k] === 0) {
        delete it.requestedReinforcements[k];
        if (it.reinfBase) delete it.reinfBase[k];
      }
    }
  }
}

function registerDiscoveredVictim(u, withReinforcement = false){
  if (!u || !u.talk || !u.talk.discoveredVictim) return false;
  const it = u.mission;
  if (!it) return false;
  const dv = u.talk.discoveredVictim;
  const savedAsk = u.talk.ask || null;
  u.talk = null;

  // Enregistrement de la nouvelle victime dans l'intervention
  const v = (typeof addVictimToInt === "function") ? addVictimToInt(it, dv) : null;
  const vLbl = (v && v.name) ? v.name : (dv.name || "Victime supplémentaire");

  if (withReinforcement && savedAsk) {
    const pp = (typeof nearestFor === "function") ? nearestFor(it, savedAsk) : [];
    pp.forEach(x => engage(it, x.u));
    u.waitingFor = Object.keys(savedAsk)[0];
    u.waitingForReinforcement = true;
    if (pp.length) {
      say(u, "Reçu régulation, " + vLbl + " enregistrée dans le dossier et renfort " + pp.map(x => x.u.name).join(", ") + " engagé.", "out");
      addScore(15, "Victime découverte enregistrée + Renfort engagé");
      if (typeof addIntLog === "function") {
        addIntLog(it, "Victime découverte (" + vLbl + ") enregistrée dans la fiche · Renfort " + pp.map(x => x.u.name).join(", ") + " engagé", "🚑");
      }
    } else {
      say(u, "Reçu régulation, " + vLbl + " enregistrée, aucun renfort disponible immédiatement.", "out");
      addScore(10, "Victime découverte enregistrée");
      if (typeof addIntLog === "function") {
        addIntLog(it, "Victime découverte (" + vLbl + ") enregistrée dans la fiche (Renfort en attente de disponibilité)", "⚠️");
      }
    }
  } else {
    u.waitingFor = null;
    u.waitingForReinforcement = false;
    clearAskFromIntervention(it, savedAsk);
    say(u, "Reçu régulation, " + vLbl + " enregistrée dans le dossier d'intervention.", "out");
    addScore(10, "Victime découverte enregistrée");
    if (typeof addIntLog === "function") {
      addIntLog(it, "Victime découverte (" + vLbl + ") enregistrée dans la fiche opérationnelle", "📋");
    }
  }

  logEv("👥 Victime découverte enregistrée au dossier #" + it.id + " : " + vLbl + " (" + (dv.age ? dv.age + " ans" : "") + ")", "ok", "p1");
  if (typeof emit === "function") emit();
  return true;
}
window.registerDiscoveredVictim = registerDiscoveredVictim;

function fmtMissionRef(mId){
  if (mId == null) return "";
  const s = String(mId);
  return /^COD-/i.test(s) ? s : ("#" + s.slice(-4));
}

function inspectTalkReinforcementState(it, u){
  const out = { missingNeed: {}, onSceneMatches: [], enRouteMatches: [] };
  if (!u || !u.talk || !u.talk.ask) return out;
  const ask = u.talk.ask;
  const missing = (it && typeof computeMissingReinforcements === "function") ? computeMissingReinforcements(it) : {};
  const seenOnScene = new Set();
  const seenEnRoute = new Set();

  for (const [k, qty] of Object.entries(ask)) {
    const matches = (it && Array.isArray(it.units))
      ? it.units.filter(x => x.id !== u.id && x.phase !== "back" && (typeof unitMatchesNeedType === "function" ? unitMatchesNeedType(x, k) : x.t === k))
      : [];
    const onScene = matches.filter(x => x.phase === "scene");
    const enRoute = matches.filter(x => x.phase === "alert" || x.phase === "go");
    onScene.forEach(x => { if (!seenOnScene.has(x.id)) { seenOnScene.add(x.id); out.onSceneMatches.push(x); } });
    enRoute.forEach(x => { if (!seenEnRoute.has(x.id)) { seenEnRoute.add(x.id); out.enRouteMatches.push(x); } });

    const reqQty = Math.max(0, qty | 0);
    if (reqQty <= 0) continue;

    if (it && it.requestedReinforcements && it.requestedReinforcements[k] != null) {
      const m = (missing[k] != null) ? missing[k] : 0;
      if (m > 0) out.missingNeed[k] = m;
    } else {
      const activeTotal = matches.length;
      if (activeTotal < reqQty) {
        out.missingNeed[k] = reqQty - activeTotal;
      }
    }
  }
  return out;
}
window.inspectTalkReinforcementState = inspectTalkReinforcementState;

function answerTalk(u, how, opts){
  const t = u && u.talk;
  if (!t) return;
  const it = u.mission;
  const silentOut = !!(opts && opts.silentOut);
  const askHasSmur = !!(t.ask && (t.ask.SMUR || t.ask.UMH || t.ask.HELISMUR || t.ask.AR || t.ask.VSM));
  const waitingSmurExam = !!(askHasSmur && it && !(typeof isMedicalUnit === "function" && isMedicalUnit(u)) && typeof isSmurExamDone === "function" && !isSmurExamDone(it));

  if (how === "enroute" && t.ask && it) {
    const st = inspectTalkReinforcementState(it, u);
    const names = st.enRouteMatches.length ? st.enRouteMatches.map(x => x.name).join(", ") : Object.keys(t.ask).join(", ");
    u.talk = null;
    u.waitingForReinforcement = true;
    u.waitingFor = askHasSmur ? "SMUR" : Object.keys(t.ask)[0];
    if (askHasSmur) {
      u.smurRequested = true;
      u.smurDenied = false;
      it._smurRequested = true;
    }
    if (!silentOut) say(u, "Reçu, renfort (" + names + ") déjà engagé et en route vers vous. Attendez la jonction.", "out");
    if (typeof addIntLog === "function") addIntLog(it, "Accusé réception CTA -> " + u.name + " : renfort en route (" + names + ")", "🚨");
    emit();
    return;
  }

  u.talk = null;

  if (how === "grant" && t.ask && it) {
    if (askHasSmur) {
      u.smurRequested = true;
      u.smurDenied = false;
      it._smurRequested = true;
    }
    const missing = (typeof computeMissingReinforcements === "function") ? computeMissingReinforcements(it) : {};
    const needMap = {};
    const onSceneMatches = [];
    const enRouteMatches = [];
    for (const [k, qty] of Object.entries(t.ask)) {
      const m = (missing[k] != null) ? missing[k] : qty;
      const matches = (it.units || []).filter(x => x.id !== u.id && x.phase !== "back" && (typeof unitMatchesNeedType === "function" ? unitMatchesNeedType(x, k) : x.t === k));
      if (m > 0) {
        // Ne pas bloquer un 2e/3e moyen requis sur multi-victimes : se fier au décompte réel de computeMissingReinforcements
        needMap[k] = (it.requestedReinforcements && it.requestedReinforcements[k] != null) ? m : Math.max(0, qty - matches.filter(x => (x._engagedAt || 0) >= (t.at || 0)).length);
        if (needMap[k] <= 0) delete needMap[k];
      }
      if (!needMap[k]) {
        matches.forEach(x => {
          if (x.phase === "scene") onSceneMatches.push(x);
          else enRouteMatches.push(x);
        });
      }
    }

    if (!Object.keys(needMap).length) {
      if (onSceneMatches.length && !enRouteMatches.length) {
        if (waitingSmurExam) {
          u.waitingFor = "SMUR";
          u.waitingForReinforcement = true;
          u.smurRequested = true;
          clearAskFromIntervention(it, t.ask);
          if (!silentOut) say(u, "Reçu, " + onSceneMatches.map(x => x.name).join(", ") + " déjà sur place auprès de vous. Attendez la fin de l'examen médical avant toute évacuation.", "out");
          if (typeof addIntLog === "function") addIntLog(it, "🩺 " + onSceneMatches.map(x => x.name).join(", ") + " sur place auprès de " + u.name + " : examen médical en cours avant évacuation", "🩺");
        } else {
          u.waitingFor = null;
          u.waitingForReinforcement = false;
          clearAskFromIntervention(it, t.ask);
          if (!silentOut) say(u, "Reçu, " + onSceneMatches.map(x => x.name).join(", ") + " déjà sur place auprès de vous.", "out");
          if (typeof addIntLog === "function") addIntLog(it, "Renfort déjà sur place pour " + u.name + " : " + onSceneMatches.map(x => x.name).join(", "), "✅");
        }
      } else {
        u.waitingForReinforcement = true;
        u.waitingFor = askHasSmur ? "SMUR" : Object.keys(t.ask)[0];
        const names = enRouteMatches.length ? enRouteMatches.map(x => x.name).join(", ") : "moyen adapté";
        if (!silentOut) say(u, "Reçu, " + names + " déjà engagé et en route vers vous. Attendez la jonction.", "out");
        if (typeof addIntLog === "function") addIntLog(it, "Renfort déjà engagé pour " + u.name + " : " + names, "✅");
      }
      if (typeof emit === "function") emit();
      return;
    }

    const pp = nearestFor(it, needMap);
    pp.forEach(x => engage(it, x.u));
    u.waitingForReinforcement = true;
    u.waitingFor = (needMap.SMUR || askHasSmur) ? "SMUR" : Object.keys(needMap)[0];
    u.lastWaitReminder = Date.now();
    u.waitReminded = false;
    if (pp.length) {
      if (!silentOut) say(u, "Reçu, renfort engagé : " + pp.map(x => x.u.name).join(", ") + ". En attente de jonction sur les lieux.", "out");
      addScore(10, "Renfort accordé à " + u.name);
      if (typeof addIntLog === "function") {
        addIntLog(it, "Renfort accordé et engagé par la régulation pour " + u.name + " (" + pp.map(x => x.u.name).join(", ") + ") · Jonction attendue sur les lieux", "✅");
      }
    } else {
      if (!silentOut) say(u, "Demande prise en compte, recherche de moyens disponibles.", "out");
      if (typeof addIntLog === "function") {
        addIntLog(it, "Renfort sollicité par " + u.name + " (" + Object.keys(needMap).join(", ") + ") non disponible immédiatement en caserne", "⚠️");
      }
    }
  } else if (how === "deny") {
    u.waitingFor = null;
    u.waitingForReinforcement = false;
    if (askHasSmur || u.smurRequested) {
      u.smurDenied = true;
      u.smurRequested = false;
      if (it) {
        const otherNeedsSmur = (it.units || []).some(x => x && x.id !== u.id && (x.waitingFor === "SMUR" || x.smurRequested || (typeof isMedicalUnit === "function" && isMedicalUnit(x) && x.phase !== "back")));
        if (!otherNeedsSmur) it._smurRequested = false;
      }
    }
    clearAskFromIntervention(it, t.ask);
    if (!silentOut) say(u, t.ask ? "Reçu CTA, pas de renfort disponible actuellement, poursuivez les soins secouristes et conditionnez le patient." : "Reçu CTA, bien noté.", "out");
    if (t.ask) addScore(-5, "Renfort refusé");
    if (typeof addIntLog === "function" && it) {
      addIntLog(it, "Demande de renfort refusée par la régulation pour " + u.name + " (prise en charge avec moyens sur place maintenue)", "❌");
    }
    u.sceneAt = Date.now();
    u.sceneDur = (typeof gameMinToRealSec === "function" ? gameMinToRealSec(5 + Math.random() * 5) : 4) * 1000;   // fin de prise en charge sans renfort
  } else {
    if (t.ask && it) {
      const onSceneAlready = (it.units || []).filter(x => x.id !== u.id && x.phase === "scene" && Object.keys(t.ask).some(k => typeof unitMatchesNeedType === "function" ? unitMatchesNeedType(x, k) : x.t === k));
      if (onSceneAlready.length) {
        if (waitingSmurExam) {
          u.waitingFor = "SMUR";
          u.waitingForReinforcement = true;
          u.smurRequested = true;
          clearAskFromIntervention(it, t.ask);
          if (!silentOut) say(u, "Reçu CTA, " + onSceneAlready.map(x => x.name).join(", ") + " déjà sur place — examen médical en cours avant évacuation.", "out");
          if (typeof addIntLog === "function") addIntLog(it, "🩺 " + onSceneAlready.map(x => x.name).join(", ") + " sur place auprès de " + u.name + " : attente fin examen médical", "🩺");
          emit();
          return;
        }
        u.waitingFor = null;
        u.waitingForReinforcement = false;
        clearAskFromIntervention(it, t.ask);
        if (!silentOut) say(u, "Reçu CTA, " + onSceneAlready.map(x => x.name).join(", ") + " déjà sur place auprès de vous.", "out");
        if (typeof addIntLog === "function") addIntLog(it, "Renfort déjà sur place acquitté pour " + u.name + " (" + onSceneAlready.map(x => x.name).join(", ") + ")", "✅");
        emit();
        return;
      }
    }
    if (!silentOut) say(u, "Reçu CTA, bien noté.", "out");
    if (typeof addIntLog === "function" && it) {
      addIntLog(it, "Bilan " + u.name + " acquitté par la régulation", "ℹ️");
    }
  }
  emit();
}

function instruct(u, kind){
  if (!u) return;
  const it = u.mission;
  const out = t => say(u, t, "out");

  if (kind === "bilan") {
    out("CTA pour " + u.name + " : faites-moi un point de situation.");
    if (u.brokenDown) {
      say(u, "Avarie mécanique en cours (" + (u.breakdownReason || "panne immobilisante") + "), en attente de dépannage / VAT.");
    } else if (u.phase === "scene") {
      u.reportAt = Date.now() + 800;
      say(u, "Reçu CTA, point de situation en cours d'établissement.");
    } else if (u.phase === "refill_go") {
      say(u, "Citerne vide : en transit vers " + (u.refillStationName || "la caserne la plus proche") + " pour réapprovisionnement en eau.");
    } else if (u.phase === "refill") {
      say(u, "Remplissage de la citerne en cours à " + (u.refillStationName || "la caserne") + " (" + Math.round(u.waterLevel || 0) + "/" + (u.waterCap || 0) + " L).");
    } else if (u.phase === "maritime_to_shore" || u.phase === "int_maritime_to_shore") {
      say(u, "Navette mer ➔ côte en cours vers " + ((it && it.shoreName) || "le quai côtier") + " pour débarquer les victimes.");
    } else if (u.phase === "maritime_return_sea" || u.phase === "int_maritime_return_sea") {
      say(u, "Retour en mer sur la zone d'intervention pour poursuivre les recherches.");
    } else if (u.phase === "int_maritime_tow_port") {
      const dTxt = (typeof remain === "function") ? remain(u) : 0;
      say(u, "Remorquage du navire en perdition vers " + (u.towPortName || "le port") + ", arrivée estimée : " + fmtMinSec(dTxt) + ".");
    } else if (u.phase === "atPort") {
      say(u, "Amarrage et sécurisation du navire remorqué au port (" + (u.towPortName || "port") + ").");
    } else if (u.phase === "toGarage") {
      const dTxt = (typeof remain === "function") ? remain(u) : 0;
      say(u, "Remorquage du véhicule accidenté vers " + (u.garageDestName || "le garage") + ", arrivée estimée : " + fmtMinSec(dTxt) + ".");
    } else if (u.phase === "atGarage") {
      say(u, "Dépose du véhicule accidenté en cours à " + (u.garageDestName || "le garage") + ".");
    } else if (u.phase === "go") {
      const dTxt = (typeof remain === "function") ? remain(u) : 0;
      const distInfo = (typeof fmtDistRemain === "function" && fmtDistRemain(u)) ? " (distance restante " + fmtDistRemain(u) + ")" : "";
      say(u, "En route vers les lieux, délai estimé d'arrivée : " + fmtMinSec(dTxt) + distInfo + ".");
    } else if (u.phase === "alert") {
      const dTxt = (typeof remain === "function") ? remain(u) : 0;
      say(u, "Équipage au rassemblement, départ imminent (" + fmtMinSec(dTxt) + ").");
    } else if (u.phase === "toHosp") {
      const dTxt = (typeof remain === "function") ? remain(u) : 0;
      const distInfo = (typeof fmtDistRemain === "function" && fmtDistRemain(u)) ? " (" + fmtDistRemain(u) + " restants)" : "";
      if (it && it.isEnquete) {
        const dst = (it.enqAct === "prison_escort" || it.enqAct === "prison_inter_transfer") ? (it.prisonName || "l'établissement pénitentiaire") : (it.courtName || "le Tribunal");
        say(u, "Convoi judiciaire / pénitentiaire en transit vers " + dst + ", arrivée estimée : " + fmtMinSec(dTxt) + distInfo + ".");
      } else {
        say(u, "En transit vers l'hôpital, délai estimé : " + fmtMinSec(dTxt) + distInfo + ".");
      }
    } else if (u.phase === "atHosp") {
      say(u, "En cours de transmission aux urgences / établissement destinataire.");
    } else if (u.phase === "back") {
      say(u, "Mission terminée, retour en caserne.");
    } else {
      say(u, "Engin disponible, pas d'intervention en cours.");
    }
  } else if (kind === "pos") {
    out("CTA pour " + u.name + " : donnez votre position.");
    if (u.brokenDown) {
      say(u, "Immobilisé sur avarie mécanique — demande assistance dépannage.");
    } else if (u.phase === "scene") {
      say(u, "Sur les lieux de l'intervention (" + (it?.fiche?.commune || u.st || "zone") + ").");
    } else if (u.phase === "refill_go" || u.phase === "refill") {
      say(u, "Point d'eau / caserne (" + (u.refillStationName || u.st || "SDIS") + ") pour réapprovisionnement.");
    } else if (u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.phase === "int_maritime_to_shore" || u.phase === "int_maritime_return_sea" || u.phase === "int_maritime_tow_port") {
      const dTxtM = (typeof remain === "function") ? remain(u) : 0;
      const navLbl = (u.phase === "maritime_to_shore" || u.phase === "int_maritime_to_shore") ? "vers la côte" : (u.phase === "int_maritime_tow_port" ? ("en remorquage vers " + (u.towPortName || "le port")) : "vers la zone d'intervention");
      say(u, "En navigation " + navLbl + ", ~" + fmtMinSec(dTxtM) + " restant.");
    } else if (u.phase === "atPort") {
      say(u, "Au port (" + (u.towPortName || "port") + "), sécurisation du navire remorqué.");
    } else if (u.phase === "atGarage") {
      say(u, "Au garage (" + (u.garageDestName || "garage") + "), dépose du véhicule accidenté.");
    } else if (u.phase === "go" || u.phase === "toHosp" || u.phase === "toGarage" || u.phase === "back") {
      const dTxt = (typeof remain === "function") ? remain(u) : 0;
      const distInfo = (typeof fmtDistRemain === "function" && fmtDistRemain(u)) ? " · " + fmtDistRemain(u) : "";
      say(u, "En déplacement sur le réseau, environ " + fmtMinSec(dTxt) + " restant" + distInfo + ".");
    } else {
      say(u, "En caserne (" + (u.st || "base") + "), disponible statut 2.");
    }
  } else if (kind === "rester") {
    if (typeof expertControlOn === "function" && expertControlOn(u) && u.talk && u.talk.expertAction && typeof applyExpertUnitAction === "function") {
      applyExpertUnitAction(u.id, "standby");
      return;
    }
    out("Restez sur place.");
    u.hold = true;
    say(u, "Reçu CTA, nous restons sur place.");
  } else if (kind === "liberer") {
    if (u.phase === "scene" && it && it.isCrise && typeof getCriseUnitHoldReason === "function") {
      const cHoldWhy = getCriseUnitHoldReason(u);
      if (cHoldWhy) {
        out("Vous pouvez quitter les lieux.");
        say(u, "Négatif CTA, impossible de quitter les lieux : " + cHoldWhy + ".");
        logEv("🛡️ " + u.name + " maintenu sur zone COD : " + cHoldWhy, "warn");
        if (typeof emit === "function") emit();
        return;
      }
    }
    if (u.phase === "scene" && it && !it.closed && !it.isSecondary && !it.isEnquete && !it.isCrise && typeof getSceneHoldReason === "function") {
      const holdWhy = getSceneHoldReason(it, u, { forRecall: true, allowReleaseHold: true, allowExpertDoneRelease: expertControlOn && expertControlOn(u) });
      if (holdWhy) {
        out("Vous pouvez quitter les lieux.");
        say(u, "Négatif CTA, impossible de quitter les lieux : " + holdWhy + ".");
        if (typeof addIntLog === "function") addIntLog(it, "⛔ Libération refusée pour " + u.name + " : " + holdWhy, "🛡️");
        logEv("⛔ " + u.name + " maintenu sur place : " + holdWhy, "warn");
        if (typeof emit === "function") emit();
        return;
      }
    }
    if (typeof expertControlOn === "function" && expertControlOn(u) && typeof applyExpertUnitAction === "function") {
      applyExpertUnitAction(u.id, "release");
      return;
    }
    out("Vous pouvez quitter les lieux.");
    u.hold = false;
    u.talk = null;
    u.waitingFor = null;
    u.waitingForReinforcement = false;
    u.waitingForShoreVictim = false;
    if (u.status === 5) u.status = 4;
    u.releasedByCta = true;
    if (u.phase === "scene") {
      if (it && it.isCrise && typeof returnToCaserne === "function") {
        if (!it.criseDone && typeof onCriseUnitCanceled === "function") onCriseUnitCanceled(u);
        returnToCaserne(u);
      } else {
        u.sceneAt = Date.now() - Math.max(SCENE_SEC * 1000, (u.sceneDur || 0) + 1000);
      }
      say(u, "Reçu, nous quittons les lieux.");
    } else {
      say(u, "Reçu.");
    }
  } else if (kind === "retour") {
    out("Ordre de retour caserne immédiat.");
    if (typeof cancelUnitEngagement === "function") {
      cancelUnitEngagement(u.id);
    } else {
      const targetHome = (u.homePos || [49.1829, -0.3707]).slice();
      if (u.phase === "alert") {
        u.phase = null; u.status = 2; u.mission = null; u.hold = false; u.talk = null;
        say(u, "Reçu, départ annulé, disponible en caserne.");
      } else if (u.phase === "scene" || u.phase === "go" || u.phase === "toHosp") {
        u.hold = false; u.talk = null;
        setLeg(u, targetHome, 1, "back");
        say(u, "Reçu, retour caserne.");
      } else {
        say(u, "Déjà en caserne.");
      }
    }
  } else if (kind === "transport") {
    const vicDest = it && Array.isArray(it.victims) && it.victims.find(v => v.transportUnitId === u.id && v.dest)?.dest;
    const destId = vicDest || (it && it.fiche && it.fiche.dest) || "";
    const canTrans = (typeof isTransportUnit === "function") ? isTransportUnit(u) : (u.t === "VSAV" || u.t === "AMB");
    if (canTrans && u.phase === "scene" && typeof expertControlOn === "function" && expertControlOn(u) && destId && typeof applyExpertUnitAction === "function") {
      if (applyExpertUnitAction(u.id, "evac:" + destId)) return;
    }
    out("CTA : transport du patient vers l'hôpital de secteur.");
    if (!canTrans) {
      say(u, "Négatif CTA, nous ne réalisons pas de transport sanitaire.");
    } else if (!it || !destId) {
      say(u, "Quelle destination hôpital pour ce patient ? Fiche non renseignée.");
    } else if (u.phase === "scene") {
      u.hold = false;
      u.talk = null;
      u.waitingFor = null;
      u.waitingForReinforcement = false;
      u.waitingForShoreVictim = false;
      if (u.status === 5) u.status = 4;
      u.sceneAt = Date.now() - Math.max(SCENE_SEC * 1000, (u.sceneDur || 0) + 1000);
      say(u, "Reçu, nous embarquons le patient pour transport.");
    } else {
      say(u, "Pas encore sur place pour le transport.");
    }
  }
  emit();
}

let radioUnit = 0;
// En session partagée, la radio ne montre que les engins des dossiers de l'opérateur
// (sauf s'il a choisi « Toute la salle »). Engins sans dossier ou en mission hors régulation : toujours visibles.
function radioMineUnit(u){
  if (!(window.R14Salle && R14Salle.multi()) || R14Salle.viewAll()) return true;
  if (!u.mission || u.mission.isEnquete) return true;
  if (u.mission.isSecondary) return secMine(u.mission.req || (G.secondary || []).find(s => s.id === u.mission.id));
  const it = G.ints.find(i => i.id === u.mission.id) || u.mission;
  return R14Salle.isMine(it);
}
// Mission hors régulation : à l'opérateur qui l'a engagée (sans nom : considérée comme à un autre)
function secMine(req){
  if (!req) return true;
  const me = (typeof getCurrentUser === "function" && getCurrentUser()) || "";
  return !!req.assignedBy && String(req.assignedBy).toLowerCase() === String(me).toLowerCase();
}
function radioMineMsg(m){
  if (!(window.R14Salle && R14Salle.multi()) || R14Salle.viewAll() || !m.id) return true;
  const it = G.ints.find(i => String(i.id) === String(m.id));
  if (it) return R14Salle.isMine(it);
  const req = (G.secondary || []).find(s => String(s.id) === String(m.id));
  return req ? secMine(req) : true;
}
window.radioMineUnit = radioMineUnit;
const nTalk = () => (G.units || []).filter(u => u.talk && radioMineUnit(u)).length;

function renderExpertActionCard(u, opts){
  if (!u || !u.talk || !u.talk.expertAction) return "";
  const ea = u.talk.expertAction;
  const o = opts || {};
  const isCriseM = !!(u.mission && u.mission.isCrise && u.mission.criseId);
  const mId = u.mission && !u.mission.isSecondary && !u.mission.isEnquete && !isCriseM ? (u.mission.id || u.mission) : null;
  const stageBadge = ea.kind === "arrival"
    ? "📍 Arrivé sur les lieux"
    : (ea.kind === "hosp_done" ? "🏥 Fin de transmission" : "⚡ Action terminée");
  const hospChoices = Array.isArray(ea.hospChoices) ? ea.hospChoices : [];
  const altHosps = hospChoices.filter(x => x.id !== ea.preHospId);
  const openAll = !!(window._expertHospOpen && window._expertHospOpen[u.id]);

  return `
    <div class="expert-unit-card ${o.compact ? "compact" : ""}">
      <div class="euc-head">
        <div class="euc-unit">
          ${typeof vehChip === "function" ? vehChip(u) : `<b class="tb">${esc(u.t)}</b>`}
          <b>${esc(u.name)}</b>
          <span class="st s5">5</span>
          <span class="euc-stage">${stageBadge}</span>
        </div>
        <div class="euc-meta">
          <small style="color:var(--mut)">${esc(u.st || "")}</small>
          ${isCriseM && o.inRadio ? `<button type="button" class="btn btn-sm acc-crise" data-open-crise="${esc(u.mission.criseId)}" title="Ouvrir la Fiche Catastrophe ${esc(u.mission.criseId)}">🏛️ ${esc(u.mission.criseId)}</button>` : ""}
          ${mId && o.inRadio ? `<button type="button" class="btn btn-sm acc" data-open-fiche="${mId}" title="Ouvrir la fiche #${mId}">📂 #${mId}</button>` : ""}
        </div>
      </div>
      <div class="euc-prompt">${esc(ea.prompt)}</div>
      ${ea.blockReason ? `
        <div style="background:rgba(245,158,11,0.16);border:1px solid #f59e0b;border-radius:6px;padding:6px 10px;margin:4px 0 6px;font-size:11.5px;color:#fde68a;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <span>⚠️ <b>Maintien sur place :</b> ${esc(ea.blockReason)}</span>
          <button type="button" class="btn btn-sm acc-green" data-admin-free-unit="${u.id}" title="Forcer la fin de mission et le retour en caserne sans aucune pénalité">🔓 Forcer fin de mission (Sans pénalité)</button>
        </div>
      ` : ""}
      <div class="expert-btn-row">
        ${(ea.actions || []).map(a => `
          <button type="button" class="btn btn-sm ${esc(a.cls || "")}" data-expert-act="${u.id}:${esc(a.id)}">${esc(a.label)}</button>
        `).join("")}
      </div>
      ${altHosps.length ? `
        <div class="expert-hosp-quick">
          <span class="ehq-lbl">🏥 Évacuer vers :</span>
          ${altHosps.slice(0, 3).map(h => `
            <button type="button" class="btn btn-sm ${h.ok ? "acc" : ""}" data-expert-act="${u.id}:evac:${esc(h.id)}" title="${h.ok ? "Hôpital adapté" : "Spécialité différente"}${h.full ? " · Saturé" : ""}">
              ${h.ok ? "✔ " : ""}${esc(h.n)}${h.d ? " (" + h.d + " km)" : ""}${h.full ? " ⚠" : ""}
            </button>
          `).join("")}
          ${altHosps.length > 3 ? `
            <button type="button" class="btn btn-sm" data-expert-hosps="${u.id}">
              ${openAll ? "▲ Masquer la liste" : "🏥 Autres hôpitaux (" + altHosps.length + ")"}
            </button>
          ` : ""}
        </div>
        ${openAll ? `
          <div class="expert-hosp-grid">
            ${altHosps.map(h => `
              <button type="button" class="btn btn-sm ${h.ok ? "" : "mut"}" data-expert-act="${u.id}:evac:${esc(h.id)}">
                ${h.ok ? "✔ " : "✖ "}${esc(h.n)} (${h.d} km)${h.full ? " · Saturé" : ""}
              </button>
            `).join("")}
          </div>
        ` : ""}
      ` : ""}
    </div>
  `;
}
window.renderExpertActionCard = renderExpertActionCard;

function expertActionPanelHtml(it, opts){
  if (!it || typeof G === "undefined" || !G.units) return "";
  const o = opts || {};
  const ofIt = u => !!(u.mission && (u.mission === it || u.mission.id === it.id || (u.mission.isCrise && u.mission.criseId === it.id)));
  const pending = G.units.filter(u => ofIt(u) && u.talk && u.talk.expertAction);
  const standby = G.units.filter(u => ofIt(u) && !u.talk && u.hold && (u.expertStage === "standby" || u.expertStage === "shore_wait") && (u.phase === "scene" || u.phase === "atHosp"));
  if (!pending.length && (o.hideStandby || !standby.length)) return "";
  const batchCount = pending.filter(u => {
    const ea = u.talk && u.talk.expertAction;
    if (!ea) return false;
    if (ea.kind === "arrival" || ea.kind === "hosp_done") return true;
    if (ea.kind === "scene_done") {
      const hasEvac = (ea.actions || []).some(a => a.id && a.id.indexOf("evac:") === 0) || (Array.isArray(ea.hospChoices) && ea.hospChoices.length > 0);
      return !hasEvac || !!ea.preHospId;
    }
    return false;
  }).length;
  return `
    <div class="expert-actions-box ${o.inFiche ? "in-crise-fiche" : ""}">
      ${pending.length ? `
        <div class="eab-head">
          <span>🎓 <b>Ordres demandés par les engins (${pending.length})</b></span>
          ${batchCount >= 2 && it.id ? `<button type="button" class="btn-expert-batch" data-expert-batch="${it.id}" title="Valider en un clic les ordres standards (travail à l'arrivée, libération hôpital, évac pré-orientée)">⚡ Tout valider (${batchCount})</button>` : `<small>${(it && it.gameMode === "semi") || (typeof isSemiMode === "function" && isSemiMode()) ? "Mode Semi-Auto" : "Mode Expert"} : choisissez l'action à exécuter</small>`}
        </div>
        ${pending.map(u => renderExpertActionCard(u, opts)).join("")}
      ` : ""}
      ${!o.hideStandby && standby.length ? `
        <div class="expert-standby-strip">
          <div class="ess-title">⏸️ Engins maintenus en attente sur position (${standby.length})</div>
          <div class="ess-list">
            ${standby.map(u => `
              <div class="ess-item">
                <span>${typeof vehChip === "function" ? vehChip(u) : esc(u.t)} <b>${esc(u.name)}</b> <small>${esc(u.expertActionLabel || "En attente")}</small></span>
                <span style="display:flex;gap:5px">
                  <button type="button" class="btn btn-sm acc" data-expert-reprompt="${u.id}">🎯 Choisir action</button>
                  <button type="button" class="btn btn-sm acc-green" data-expert-act="${u.id}:release">🔄 Retour caserne</button>
                </span>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}
    </div>
  `;
}
window.expertActionPanelHtml = expertActionPanelHtml;

function renderRadioTalkCard(u, opts){
  if (!u || !u.talk) return "";
  const o = opts || {};
  const it = (u.mission && !u.mission.isSecondary && !u.mission.isEnquete && !u.mission.isCrise) ? u.mission : null;
  const mId = u.mission ? (u.mission.id || u.mission) : null;
  const mRef = fmtMissionRef(mId);
  const isCriseTalk = !!(u.mission && u.mission.isCrise) || (typeof mId === "string" && /^COD-/i.test(mId));
  const showOpenFiche = !!(mId && !o.inFiche);
  return `
        <div style="background:#1a283e;border:1.5px solid var(--acc);border-radius:6px;padding:10px 12px;margin-bottom:8px;box-shadow:0 4px 12px rgba(0,0,0,0.3)">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;gap:8px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <b style="color:#fff;font-size:13px">${esc(u.name)}</b>
              <span class="st s5">5 Demande à parler</span>
              ${u.mission && o.inRadio ? `<span style="color:var(--mut);font-size:11px">· ${isCriseTalk ? "Crise " : "Interv. "}${esc(mRef)} (${esc(u.mission.fiche?.commune || 'Lieu')})</span>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              ${mId && o.inRadio ? `
                <button class="btn btn-sm acc" data-open-fiche="${esc(mId)}" title="Ouvrir la fiche ${isCriseTalk ? 'catastrophe ' : 'de cette intervention '}${esc(mRef)}">
                  📂 ${isCriseTalk ? "Fiche " + esc(mRef) : "Ouvrir la fiche " + esc(mRef)}
                </button>
              ` : ''}
              <small style="color:var(--mut)">${new Date(u.talk.at).toTimeString().slice(0, 8)}</small>
            </div>
          </div>
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:8px;background:#0d1829;padding:8px 10px;border-radius:4px;border-left:3px solid var(--acc);line-height:1.4">
            ${esc(u.talk.text)}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            ${u.talk.isPlanBlancRequest ? `
              <button class="btn acc-green" data-crise-plan-blanc="${esc(u.talk.criseId || mId)}" style="font-weight:700" title="Activer le Plan Blanc dans les hôpitaux à proximité">
                🏥 Activer le Plan Blanc (Hôpitaux de proximité)
              </button>
              <button class="btn acc" data-talk="${u.id}:ack">📻 Bien reçu</button>
              ${showOpenFiche ? `<button class="btn" data-open-fiche="${esc(mId)}">📂 Fiche Catastrophe</button>` : ''}
            ` : u.talk.discoveredVictim ? (() => {
              const reinf = u.talk.ask ? inspectTalkReinforcementState(it, u) : null;
              const missKeys = reinf ? Object.keys(reinf.missingNeed) : [];
              return `
              <div style="width:100%;background:rgba(239,68,68,0.15);border:1px solid #ef4444;border-radius:6px;padding:8px 10px;margin-bottom:6px">
                <div style="font-size:12px;font-weight:700;color:#fca5a5;margin-bottom:4px;display:flex;align-items:center;gap:6px">
                  <span>👥 VICTIME DÉCOUVERTE SUR LES LIEUX :</span>
                  <b>${esc(u.talk.discoveredVictim.name)}</b> (${u.talk.discoveredVictim.age} ans, ${u.talk.discoveredVictim.sex || "sexe non précisé"})
                </div>
                <div style="font-size:11px;color:#e2e8f0;margin-bottom:4px">
                  ${esc(u.talk.discoveredVictim.complaint || '')} · Conscient : <b>${u.talk.discoveredVictim.conscious || 'non précisé'}</b> · Respire : <b>${u.talk.discoveredVictim.breathing || 'non précisé'}</b>
                </div>
                ${u.talk.discoveredVictim.ta ? `<div style="font-size:10px;color:#93c5fd">🩺 Constantes relevées : TA ${u.talk.discoveredVictim.ta}, FC ${u.talk.discoveredVictim.fc} bpm, SpO2 ${u.talk.discoveredVictim.spo2}%, GCS ${u.talk.discoveredVictim.gcs}/15 · ${esc(u.talk.discoveredVictim.gestes || '')}</div>` : ''}
              </div>
              ${missKeys.length ? `
                <button class="btn acc-green" data-register-discovered-victim="${u.id}:grant" title="Enregistrer cette victime dans la fiche d'intervention et engager un renfort">
                  ➕ Enregistrer la victime & Engager renfort (${missKeys.map(t => reinf.missingNeed[t] + ' ' + t).join(', ')})
                </button>
                <button class="btn" data-register-discovered-victim="${u.id}:only" title="Enregistrer la victime dans la fiche sans envoyer de moyen supplémentaire">
                  📋 Enregistrer la victime seule
                </button>
                <button class="btn" data-talk="${u.id}:deny" title="Refuser la demande">❌ Refuser</button>
              ` : (reinf && reinf.enRouteMatches.length) ? `
                <button class="btn acc-green" data-register-discovered-victim="${u.id}:only" title="Enregistrer la victime (renfort déjà en route : ${reinf.enRouteMatches.map(x => esc(x.name)).join(', ')})">
                  📋 Enregistrer la victime · 🚨 Renfort en route (${reinf.enRouteMatches.map(x => esc(x.name)).join(', ')})
                </button>
              ` : `
                <button class="btn acc-green" data-register-discovered-victim="${u.id}:only" title="Enregistrer la victime dans la fiche d'intervention">
                  📋 Enregistrer la victime dans la fiche
                </button>
              `}
              ${showOpenFiche ? `<button class="btn" data-open-fiche="${esc(mId)}" title="Consulter la fiche patient">📂 Consulter la fiche</button>` : ''}
            `; })() : u.talk.isHospWait ? `
              <div style="width:100%;font-size:11px;color:#f5b301;font-weight:600;margin-bottom:4px">
                🏥 Désigner l'hôpital de destination pour ${esc(u.talk.victimId && u.mission && u.mission.victims ? (u.mission.victims.find(v=>v.id===u.talk.victimId)?.name || 'Victime #' + u.talk.victimId) : "l'évacuation")} :
              </div>
              ${(typeof hospList === "function" && u.mission ? hospList(u.mission, (u.mission.victims && u.mission.victims.find(v=>v.id===u.talk.victimId)?.pzc) || u.mission.fiche?.pzc) : [])
                .slice(0, 4).map(x => `
                  <button class="btn acc" data-assign-hosp="${u.id}:${x.h.id}" title="Évacuer vers ${esc(x.h.n)} (${x.d} km)">
                    🏥 ${esc(x.h.n)} (${x.d} km)
                  </button>
              `).join("")}
              ${showOpenFiche ? `<button class="btn" data-open-fiche="${esc(mId)}">📋 Fiche patient</button>` : ''}
            ` : u.talk.ask ? (() => {
              const reinf = inspectTalkReinforcementState(it, u);
              const missEntries = Object.entries(reinf.missingNeed);
              const cands = (missEntries.length && typeof nearestFor === "function" && it) ? nearestFor(it, reinf.missingNeed) : [];
              const enRouteTxt = reinf.enRouteMatches.map(x => `${esc(x.name)}${typeof fmtMinSec === "function" && typeof remain === "function" ? " · " + fmtMinSec(remain(x)) : ""}`).join(", ");
              const onSceneTxt = reinf.onSceneMatches.map(x => esc(x.name)).join(", ");
              return `
                <div style="width:100%;font-size:12px;color:#fef08a;font-weight:700;margin-bottom:6px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  <span>🚨</span> Demande de renfort : ${Object.entries(u.talk.ask).map(([t, n]) => n + " " + t).join(", ")}
                  ${reinf.enRouteMatches.length ? `<span style="font-size:11px;font-weight:600;color:#7dd3fc">· Déjà en route : ${enRouteTxt}</span>` : ""}
                  ${reinf.onSceneMatches.length ? `<span style="font-size:11px;font-weight:600;color:#86efac">· Sur place : ${onSceneTxt}</span>` : ""}
                </div>
                ${!missEntries.length ? (reinf.onSceneMatches.length && !reinf.enRouteMatches.length ? `
                  <button class="btn acc-green" data-talk="${u.id}:ack" style="font-weight:700" title="Renfort déjà présent sur les lieux">
                    ✅ Renfort déjà sur place (${onSceneTxt}) · Acquitter
                  </button>
                ` : `
                  <button class="btn acc-green" data-talk="${u.id}:enroute" style="font-weight:700" title="Accuser réception en confirmant que le renfort est déjà en route">
                    🚨 Renfort en route (${enRouteTxt || Object.keys(u.talk.ask).join(", ")})
                  </button>
                `) : cands.length ? `
                  <button class="btn acc-green" data-talk="${u.id}:grant" style="font-weight:700" title="Engager immédiatement le renfort">
                    ✅ Engager le renfort proposé : ${cands.map(c => `${esc(c.u.name)} (${esc(c.u.st || c.u.csName || c.u.cs || '')} · ${Math.round(c.d)} km)`).join(", ")}
                  </button>
                  ${reinf.enRouteMatches.length ? `<button class="btn acc" data-talk="${u.id}:enroute" title="Confirmer à l'équipage qu'un renfort est déjà en route">🚨 Renfort en route (${enRouteTxt})</button>` : ""}
                ` : `
                  <div style="font-size:11px;color:#fca5a5;padding:5px 8px;background:rgba(239,68,68,0.18);border:1px solid #ef4444;border-radius:4px;margin-bottom:6px">
                    ⚠️ Aucun moyen ${missEntries.map(([t]) => t).join(', ')} disponible immédiatement en caserne.
                  </div>
                  <button class="btn acc" data-talk="${u.id}:grant" title="Accorder la demande et attendre un moyen disponible">
                    ⏳ Accorder le renfort (en attente)
                  </button>
                  ${showOpenFiche ? `
                    <button class="btn acc" data-open-fiche="${esc(mId)}" title="Ouvrir la fiche d'intervention pour chercher un renfort">
                      🔍 Chercher un moyen dans la fiche
                    </button>
                  ` : ''}
                `}
                ${(missEntries.length || reinf.enRouteMatches.length) ? `<button class="btn" data-talk="${u.id}:deny" title="Refuser le renfort et poursuivre avec les moyens sur place">❌ Refuser le renfort</button>` : ""}
                ${showOpenFiche ? `<button class="btn" data-open-fiche="${esc(mId)}" title="Voir le dossier d'intervention">📂 Voir la fiche</button>` : ''}
              `;
            })() : `
              <button class="btn acc" data-talk="${u.id}:ack">📻 Bien reçu</button>
              ${showOpenFiche ? `<button class="btn" data-open-fiche="${esc(mId)}" title="Voir le dossier d'intervention">📂 Voir la fiche</button>` : ''}
            `}
          </div>
        </div>
      `;
}
window.renderRadioTalkCard = renderRadioTalkCard;

function pendingRadioPanelHtml(it, opts){
  if (!it || typeof G === "undefined" || !G.units) return "";
  const o = opts || {};
  const ofIt = u => !!(u.mission && (u.mission === it || u.mission.id === it.id));
  const pending = G.units.filter(u =>
    ofIt(u) && u.talk && !u.talk.expertAction && !(o.excludeDiscovered && u.talk.discoveredVictim)
  );
  if (!pending.length) return "";
  return `
    <div class="pending-radio-panel" style="background:linear-gradient(135deg,rgba(14,165,233,0.12),rgba(15,23,42,0.85));border:1.5px solid var(--acc);border-radius:8px;padding:10px 12px;margin-bottom:10px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:8px;flex-wrap:wrap">
        <span style="font-size:12px;color:#e0f2fe">📻 <b>Messages & demandes radio en attente (${pending.length})</b></span>
        <small style="color:var(--mut);font-size:11px">Clôture uniquement sur validation opérateur</small>
      </div>
      ${pending.map(u => renderRadioTalkCard(u, o)).join("")}
    </div>
  `;
}
window.pendingRadioPanelHtml = pendingRadioPanelHtml;

function radioPane(it, opts){
  if (!G.units) return '<div class="empty">Aucun engin disponible.</div>';
  // opts.onlyInt : uniquement la radio et les engins de l'intervention « it »
  const only = !!(opts && opts.onlyInt && it);
  const ofIt = u => !!(u.mission && (u.mission === it || u.mission.id === it.id));

  // 1. Demandes à parler prioritaires (Statut 5)
  const talkAll = G.units.filter(u => u.talk && (only ? ofIt(u) : radioMineUnit(u)));
  const expertTalk = talkAll.filter(u => u.talk && u.talk.expertAction);
  const talk = talkAll.filter(u => !(u.talk && u.talk.expertAction));
  const SALLE = !only && window.R14Salle && R14Salle.multi() ? R14Salle : null;
  let h = "";
  if (SALLE) {
    h += `<div class="radio-scope">
      <span>${SALLE.viewAll() ? "📻 Trafic radio de <b>toute la salle</b>" : "📻 Trafic radio de <b>vos dossiers</b> uniquement"}</span>
      <span style="display:flex;gap:6px">
        <button class="btn btn-sm ${!SALLE.viewAll() ? "acc" : ""}" data-salle-view="mine">👤 Mes dossiers</button>
        <button class="btn btn-sm ${SALLE.viewAll() ? "acc" : ""}" data-salle-view="all">👥 Toute la salle</button>
      </span></div>`;
  }
  if (expertTalk.length) {
    h += `<div class="expert-actions-box" style="margin-bottom:12px">
      <div class="eab-head"><span>🎓 <b>Actions véhicules en attente d'ordre (${expertTalk.length})</b></span><small>Mode Expert</small></div>
      ${expertTalk.map(u => renderExpertActionCard(u, { inRadio: true })).join("")}
    </div>`;
  }
  if (talk.length) {
    h += '<div class="prop" style="flex-direction:column;align-items:stretch;margin-bottom:12px">';
    h += talk.map(u => renderRadioTalkCard(u, { inRadio: true })).join("");
    h += '</div>';
  }

  // 2. Sélection et appel d'un engin : engins engagés en priorité, puis tous les engins du Calvados
  const engagedList = only ? G.units.filter(ofIt) : G.units.filter(u => (u.mission || u.phase || u.status !== 2) && radioMineUnit(u))
    .sort((a, b) => ((b.mission === it) ? 1 : 0) - ((a.mission === it) ? 1 : 0));
  const otherList = only ? [] : G.units.filter(u => !u.mission && !u.phase && u.status === 2);
  const allSelectable = [...engagedList, ...otherList];

  if (!allSelectable.find(u => u.id === radioUnit)) {
    radioUnit = allSelectable.length ? allSelectable[0].id : 0;
  }

  if (allSelectable.length) {
    const selU = allSelectable.find(u => u.id === radioUnit) || allSelectable[0];
    const stLabel = (typeof sd === "function" ? sd(selU) : selU.status);
    const stText = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(selU, stLabel) : ((typeof STL !== "undefined" && STL[stLabel]) || ""));
    const col = (TYPES[selU.t] && TYPES[selU.t].c) || "#38bdf8";

    const draftVal = (typeof window !== "undefined" && window._radioMsgDrafts && window._radioMsgDrafts[selU.id]) || "";
    h += `
      <div data-radio-composer="1" style="background:#0f1c2e;border:1px solid var(--line);border-radius:8px;padding:12px;margin-bottom:12px">
        <div class="f" style="margin-bottom:10px">
          <label for="ru" style="font-weight:600;color:#fff;display:flex;align-items:center;gap:6px">
            <span>📻 Sélectionner un engin à contacter sur le réseau radio :</span>
          </label>
          <select id="ru" data-ru="1" style="width:100%;font-size:12px;padding:6px 10px">
            ${engagedList.length ? `
              <optgroup label="🚨 Engins en opération / engagés (${engagedList.length})">
                ${engagedList.map(u => {
                  const uSt = (typeof sd === "function" ? sd(u) : u.status);
                  const uTxt = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, uSt) : ((typeof STL !== "undefined" && STL[uSt]) || ""));
                  const isCur = it && u.mission === it;
                  return `<option value="${u.id}" ${u.id === radioUnit ? "selected" : ""}>
                    ${isCur ? '⭐ ' : ''}${esc(u.name)} [St ${uSt} - ${uTxt}] · ${u.mission ? (u.mission.fiche?.commune || fmtMissionRef(u.mission.id)) : (u.st || 'SDIS 14')}
                  </option>`;
                }).join("")}
              </optgroup>
            ` : ''}
            ${otherList.length ? `<optgroup label="🏠 Engins disponibles en caserne / base (${otherList.length})">
              ${otherList.map(u => {
                const uSt = (typeof sd === "function" ? sd(u) : u.status);
                const uTxt = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, uSt) : ((typeof STL !== "undefined" && STL[uSt]) || ""));
                return `<option value="${u.id}" ${u.id === radioUnit ? "selected" : ""}>
                  ${esc(u.name)} [St ${uSt} - ${uTxt}] · ${esc(u.st || 'SDIS 14')}
                </option>`;
              }).join("")}
            </optgroup>` : ''}
          </select>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:#15263f;border-radius:6px;margin-bottom:10px;gap:8px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span style="background:${col};color:#fff;font-weight:bold;font-size:11px;padding:2px 6px;border-radius:3px">${selU.t}</span>
            <b style="color:#fff;font-size:13px">${esc(selU.name)}</b>
            <span class="st s${stLabel}">Statut ${stLabel} · ${stText}</span>
            ${selU.mission ? `<span style="color:var(--mut);font-size:11px">· ${/^COD-/i.test(String(selU.mission.id)) ? "Crise " : "Interv. "}${fmtMissionRef(selU.mission.id)}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            ${selU.mission ? `<button class="btn btn-sm acc" data-open-fiche="${esc(selU.mission.id)}" title="Ouvrir la fiche rattachée">📂 ${/^COD-/i.test(String(selU.mission.id)) ? "Crise " + fmtMissionRef(selU.mission.id) : "Fiche " + fmtMissionRef(selU.mission.id)}</button>` : ''}
            <button class="btn btn-sm" data-follow="${selU.id}" title="Localiser cet engin sur la carte">🎯 Suivre sur la carte</button>
          </div>
        </div>

        <div style="margin-bottom:6px;font-size:11px;color:var(--mut);font-weight:600">ORDRES ET TRANSMISSIONS CTA :</div>
        <div class="qs" style="display:flex;flex-wrap:wrap;gap:6px">
          <button class="btn btn-sm acc" data-ins="bilan" title="Demander un bilan de situation">📋 Demander bilan</button>
          <button class="btn btn-sm" data-ins="pos" title="Demander la localisation exacte">📍 Demander position</button>
          <button class="btn btn-sm" data-ins="rester" title="Ordonner de rester sur les lieux">⏸️ Rester sur place</button>
          <button class="btn btn-sm" data-ins="transport" title="Ordonner le départ vers l'hôpital">🚑 Transporter patient</button>
          <button class="btn btn-sm" data-ins="liberer" title="Libérer l'équipe de l'intervention">🆓 Libérer équipe</button>
          ${(() => {
            const holdWhy = (typeof getSceneHoldReason === "function") ? getSceneHoldReason(selU.mission, selU, { forRecall: true }) : "";
            return `<button class="btn btn-sm btn-cancel-eng" data-cancel-eng="${selU.id}" title="${holdWhy ? esc("Maintenu sur place : " + holdWhy) : "Annuler l'engagement et ordonner le retour caserne"}"${holdWhy ? ' style="opacity:0.65"' : ""}>${holdWhy ? "🛡️ Maintenu sur place" : "↩ Rappel caserne"}</button>`;
          })()}
        </div>

        <!-- TRANSMISSION RADIO DIRECTE / IA AVEC L'ÉQUIPAGE -->
        <div style="margin-top:12px;padding-top:10px;border-top:1px solid #1c3d69">
          <div style="font-size:11px;font-weight:700;color:#93c5fd;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between">
            <span>🎙️ TRANSMISSION RADIO DIRECTE (CTA ➔ ${esc(selU.name)}) :</span>
            ${(typeof aiOn === "function" && aiOn() && (typeof loadAISettings !== "function" || loadAISettings().enableUnitsAI !== false)) ? '<span class="pill ai" style="font-size:9px">🤖 Équipage IA actif</span>' : '<span class="pill loc" style="font-size:9px">Scripté</span>'}
          </div>
          <div style="display:flex;gap:6px">
            <input id="inpRadioMsg" data-unit-target="${selU.id}" value="${esc(draftVal)}" placeholder="Transmettre un ordre ou une question radio à l'équipage..." style="flex:1;font-size:12px;padding:7px 10px;background:#061426;border:1px solid #1c3d69;color:#fff;border-radius:4px" autocomplete="off">
            <button class="btn acc" id="btnSendRadio" data-send-radio="${selU.id}" style="padding:7px 14px;white-space:nowrap">
              📻 Émettre
            </button>
          </div>
        </div>
      </div>
    `;
  } else {
    h += only ? '<div class="empty" style="padding:16px 0">Aucun engin engagé sur cette intervention pour le moment.</div>'
              : '<div class="empty" style="padding:16px 0">Aucun engin engagé ou en mission actuellement sur le département.</div>';
  }

  // 3. Journal des transmissions radio
  const radioList = (G.radio || []).filter(m => only ? String(m.id) === String(it.id) : radioMineMsg(m));
  h += '<div style="font-weight:600;font-size:12px;color:var(--mut);margin-bottom:6px">' + (only ? 'ÉCHANGES RADIO DE L\'INTERVENTION #' + esc(it.id) + ' (' + radioList.length + ') :' : 'JOURNAL DES ÉCHANGES RADIO ' + esc((window.DEPT && DEPT.sdis) || 'SDIS 14') + ' & SAMU :') + '</div>';
  h += '<div class="log" data-radio-log="1" style="max-height:' + (only ? 420 : 280) + 'px;overflow-y:auto">' + (radioList.length > 0 ? radioList.slice(0, only ? 200 : 50).map(m => `
    <div class="${m.dir === "out" ? "radio-out" : "ok"}" style="padding:5px 8px;font-size:11px;border-bottom:1px solid #142842;display:flex;align-items:center;justify-content:space-between;gap:8px">
      <div style="flex:1;min-width:0;line-height:1.35">
        <b style="color:var(--mut)">${esc(m.t)}</b> 
        ${m.dir === "out" ? '<span style="color:#f59e0b;font-weight:bold">CTA ➔ ' + esc(m.u) + '</span>' : '<span style="color:#38bdf8;font-weight:bold">' + esc(m.u) + ' ➔ CTA</span>'} : 
        <span>${esc(m.text)}</span>
      </div>
      ${m.id && !only ? `
        <button class="btn btn-xs acc" data-open-fiche="${esc(m.id)}" title="Ouvrir la fiche rattachée (${esc(m.id)})" style="padding:2px 7px;font-size:10px;white-space:nowrap;flex-shrink:0">
          📂 ${/^COD-/i.test(String(m.id)) ? esc(m.id) : "Fiche " + fmtMissionRef(m.id)}
        </button>
      ` : ''}
    </div>
  `).join("") : '<div class="empty">' + (only ? 'Aucun échange radio sur cette intervention pour le moment.' : 'Aucun échange radio récent.') + '</div>') + '</div>';

  return h;
}

window.radioPane = radioPane;
window.makeReport = makeReport;
window.answerTalk = answerTalk;
window.instruct = instruct;
