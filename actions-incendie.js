// =========================================================================
// ACTIONS ALERTES SPÉCIALES (wiki.alertes-speciales.fr/fr/actions),
// SYSTÈME INCENDIE DYNAMIQUE (NIVEAU / FOYERS / INTENSITÉ),
// STOCKAGE D'EAU & RÉAPPROVISIONNEMENT AUTO À LA CASERNE LA PLUS PROCHE,
// RECHERCHE FLOU VÉHICULES & SÉPARATION SMUR / AMBULANCES (BÊTA v3.2)
// =========================================================================
(function () {
  "use strict";

  // -----------------------------------------------------------------------
  // 1. CATALOGUE COMPLET DES ACTIONS OFFICIELLES ALERTES SPÉCIALES
  //    Source : https://wiki.alertes-speciales.fr/fr/actions
  // -----------------------------------------------------------------------
  const AS_ACTIONS = {
    // --- INCENDIE, EXTINCTION & ALIMENTATION ---
    RECONNAISSANCE_INCENDIE: { id: "RECONNAISSANCE_INCENDIE", label: "Reconnaissance Incendie", ic: "🔍", cat: "fire", stage: "recon", dur: 0.55, vehs: ["BEA", "BATEAU_POMPE", "CCFU", "CCRL", "CCRM", "CCRMSR", "EPA", "EPA_42", "EPC", "FPT", "FPTGP", "FPTL", "FPTSR", "FPTSR_RR", "PSE", "VIM", "VIML", "VMA", "VPI", "CCF", "VCH"] },
    RECONNAISSANCE_FDF: { id: "RECONNAISSANCE_FDF", label: "Reconnaissance FDF", ic: "✈️", cat: "fire", stage: "recon", dur: 0.55, vehs: ["ABE", "CANADAIR", "DASH", "DRAGON", "HBE", "AVION_RECON", "CAIMAN_MN"] },
    RECONNAISSANCE_THERMIQUE: { id: "RECONNAISSANCE_THERMIQUE", label: "Reconnaissance Thermique", ic: "🌡️", cat: "fire", stage: "recon", dur: 0.55, bonus: true, vehs: ["DRONE", "FPT", "FPTGP", "FPTSR", "FPTSR_RR", "CCRM", "CCRMSR", "ROBOT_SP", "REX", "VMA"] },
    RECONNAISSANCE_DRONE: { id: "RECONNAISSANCE_DRONE", label: "Reconnaissance Drone", ic: "🛸", cat: "fire", stage: "recon", dur: 0.7, bonus: true, vehs: ["DRONE"] },
    RECONNAISSANCE_ROBOT: { id: "RECONNAISSANCE_ROBOT", label: "Reconnaissance Robot", ic: "🤖", cat: "fire", stage: "recon", dur: 0.65, bonus: true, vehs: ["REX", "ROBOT_SP"] },
    RECONNAISSANCE_ELD: { id: "RECONNAISSANCE_ELD", label: "Reconnaissance ELD (Longue durée)", ic: "😷", cat: "fire", stage: "recon", dur: 0.75, bonus: true, vehs: ["CE_ELD", "VELD"] },
    RECONNAISSANCE_HR: { id: "RECONNAISSANCE_HR", label: "Reconnaissance Hors-Route", ic: "🏔️", cat: "fire", stage: "recon", dur: 0.6, vehs: ["CE_COGEFFO", "COGEFFO", "VFT", "VLTT_SP", "VSAVHR", "CHENILLETTE"] },
    ALIMENTATION: { id: "ALIMENTATION", label: "Alimentation Hydraulique", ic: "💧", cat: "fire", stage: "supply", supply: true, dur: 0.8, bonus: true, vehs: ["BEA", "BATEAU_POMPE", "ABEILLE", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCFU", "CCGC", "CCI", "CCRL", "CCRM", "CCRMSR", "CDHR", "CE_CI", "CE_COGEFFO", "CE_DEV", "CE_EMUL", "COGEFFO", "DA", "EPA", "EPA_42", "EPC", "FDGP", "FMOGP", "FPT", "FPTGP", "FPTL", "FPTSR", "FPTSR_RR", "MPR", "VEX", "V_POMP_GD", "PSE", "REX", "VPI", "CCF", "VCH", "VMA"] },
    ALIMENTATION_EMULSEUR: { id: "ALIMENTATION_EMULSEUR", label: "Alimentation Émulseur", ic: "🫧", cat: "fire", stage: "supply", supply: true, dur: 0.8, bonus: true, vehs: ["CE_EMUL", "FMOGP", "R_LC", "BATEAU_POMPE", "VMA"] },
    EXTINCTION_LDV500: { id: "EXTINCTION_LDV500", label: "Extinction LDV 500 L/min", ic: "🔥", cat: "fire", stage: "attack", attack: true, dur: 1.0, vehs: ["CCFU", "CCFL", "CCFM", "CCFP", "CCRL", "CCRM", "CCRMSR", "FPT", "FPTGP", "FPTL", "FPTSR", "FPTSR_RR", "VSRS", "PSE", "VPI", "VIM", "VIML", "VMA", "CCF", "VCH"] },
    EXTINCTION_LANCE_CANON: { id: "EXTINCTION_LANCE_CANON", label: "Extinction Lance Canon (LDV 1000)", ic: "🚒", cat: "fire", stage: "attack", attack: true, powerMult: 1.35, dur: 1.0, bonus: true, vehs: ["BEA", "BATEAU_POMPE", "ABEILLE", "CE_EMUL", "CCI", "CCFS", "CCFS13", "CCGC", "FMOGP", "FPTGP", "R_LC", "EPA_42", "EPC", "VMA", "CANON_EAU"] },
    EXTINCTION_CANON_MER: { id: "EXTINCTION_CANON_MER", label: "Extinction Canon Eau/Mousse (Navire)", ic: "🚤", cat: "fire", stage: "attack", attack: true, powerMult: 1.45, dur: 1.0, bonus: true, vehs: ["BATEAU_POMPE", "ABEILLE"] },
    EXTINCTION_FDF: { id: "EXTINCTION_FDF", label: "Extinction Feu de Forêt (FDF)", ic: "🌲", cat: "fire", stage: "attack", attack: true, powerMult: 1.2, dur: 1.0, vehs: ["CCFU", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCRL", "CCRM", "CCRMSR", "CE_COGEFFO", "COGEFFO", "CCF", "VCH"] },
    EXTINCTION_MEA: { id: "EXTINCTION_MEA", label: "Extinction MEA (Grande Échelle)", ic: "🪜", cat: "fire", stage: "attack", attack: true, dur: 1.0, bonus: true, vehs: ["BEA", "EPA", "EPA_42", "EPC"] },
    EXTINCTION_MOUSSE: { id: "EXTINCTION_MOUSSE", label: "Extinction Mousse (Hydrocarbures)", ic: "🫧", cat: "fire", stage: "attack", attack: true, powerMult: 1.45, dur: 1.0, bonus: true, vehs: ["FMOGP", "CE_EMUL", "R_LC", "VIM", "VIML", "VMA", "BATEAU_POMPE"] },
    EXTINCTION_AERIENNE: { id: "EXTINCTION_AERIENNE", label: "Extinction Aérienne (Largage)", ic: "✈️", cat: "fire", stage: "attack", attack: true, powerMult: 1.5, dur: 0.9, bonus: true, vehs: ["ABE", "CANADAIR", "DASH", "HBE"] },
    EXTINCTION_AERONEF: { id: "EXTINCTION_AERONEF", label: "Extinction Aéronef (SSLIA)", ic: "🛫", cat: "fire", stage: "attack", attack: true, powerMult: 1.4, dur: 1.0, bonus: true, vehs: ["VIM", "VIML", "VMA"] },
    EXTINCTION_ROBOT: { id: "EXTINCTION_ROBOT", label: "Extinction Robot Canon", ic: "🤖", cat: "fire", stage: "attack", attack: true, powerMult: 1.3, dur: 1.0, bonus: true, vehs: ["REX", "ROBOT_SP"] },
    ECOPAGE: { id: "ECOPAGE", label: "Écopage (Ravitaillement Eau)", ic: "🌊", cat: "fire", stage: "refill", refill: true, dur: 0.6, bonus: true, vehs: ["CANADAIR", "HBE"] },
    REMPLISSAGE: { id: "REMPLISSAGE", label: "Remplissage Citerne / Retardant", ic: "💧", cat: "fire", stage: "refill", refill: true, dur: 0.6, vehs: ["ABE", "DASH", "UFR"] },
    SAUVETAGE_INCENDIE: { id: "SAUVETAGE_INCENDIE", label: "Sauvetage Incendie", ic: "🆘", cat: "fire", stage: "rescue", dur: 0.9, vehs: ["CCFU", "CCRL", "CCRM", "CCRMSR", "FPT", "FPTGP", "FPTL", "FPTSR", "FPTSR_RR", "PSE", "VPI", "EPC"] },
    SAUVETAGE_AERONEF: { id: "SAUVETAGE_AERONEF", label: "Sauvetage Aéronef", ic: "✈️", cat: "fire", stage: "rescue", dur: 0.9, bonus: true, vehs: ["VIM", "VIML", "VMA"] },
    ACCES_AERONEF: { id: "ACCES_AERONEF", label: "Accès Aéronef (Rampe MAH)", ic: "🪜", cat: "fire", stage: "rescue", dur: 0.85, bonus: true, vehs: ["MAH"] },
    DEGAGEMENT_INCENDIE: { id: "DEGAGEMENT_INCENDIE", label: "Dégagement Incendie", ic: "🚧", cat: "fire", stage: "rescue", dur: 0.8, vehs: ["CCFU", "CCRL", "CCRM", "CCRMSR", "FPT", "FPTL", "FPTGP", "FPTSR", "FPTSR_RR", "PSE", "VPI"] },
    DEGAGEMENT_AERONEF: { id: "DEGAGEMENT_AERONEF", label: "Dégagement Aéronef", ic: "🛫", cat: "fire", stage: "rescue", dur: 0.85, bonus: true, vehs: ["VIM", "VIML", "VMA"] },
    DEGAGEMENT_ELD: { id: "DEGAGEMENT_ELD", label: "Dégagement ELD (Fumées / Tunnel)", ic: "😷", cat: "fire", stage: "rescue", dur: 0.95, bonus: true, vehs: ["CE_ELD", "VELD"] },
    DEBLAIS: { id: "DEBLAIS", label: "Déblais & Surveillance", ic: "🧹", cat: "fire", stage: "finish", dur: 0.65, vehs: ["CCFU", "CCRL", "CCRM", "CCRMSR", "FPT", "FPTGP", "FPTL", "FPTSR", "FPTSR_RR", "PSE", "VPI"] },
    VENTILATION: { id: "VENTILATION", label: "Ventilation / Désenfumage", ic: "💨", cat: "fire", stage: "finish", dur: 0.75, bonus: true, vehs: ["CE_REV", "VARE", "R_VEN"] },
    ECLAIRAGE: { id: "ECLAIRAGE", label: "Éclairage Chantier", ic: "💡", cat: "fire", stage: "support", dur: 0.7, bonus: true, vehs: ["CE_REV", "VARE"] },
    RECHARGER_ARI: { id: "RECHARGER_ARI", label: "Recharger ARI", ic: "🫧", cat: "fire", stage: "support", dur: 0.7, bonus: true, vehs: ["CE_REV", "VARE"] },
    BRULAGE: { id: "BRULAGE", label: "Brûlage Tactique", ic: "🔥", cat: "fire", stage: "attack", attack: true, dur: 0.9, bonus: true, vehs: ["VFT"] },
    CONTRE_FEU: { id: "CONTRE_FEU", label: "Contre-Feu", ic: "🌲", cat: "fire", stage: "attack", attack: true, dur: 0.95, bonus: true, vehs: ["CE_COGEFFO", "COGEFFO"] },
    PARE_FEU: { id: "PARE_FEU", label: "Ouverture Pare-Feu", ic: "🚜", cat: "fire", stage: "attack", attack: true, dur: 0.95, bonus: true, vehs: ["TRACTO"] },
    PISTE: { id: "PISTE", label: "Ouverture Piste Forestière", ic: "🛣️", cat: "fire", stage: "support", dur: 0.85, bonus: true, vehs: ["TRACTO"] },
    FRANCHISSEMENT: { id: "FRANCHISSEMENT", label: "Franchissement Hors-Route", ic: "🚙", cat: "fire", stage: "recon", dur: 0.7, vehs: ["CCFP", "CCF"] },
    TRONCONNAGE: { id: "TRONCONNAGE", label: "Tronçonnage", ic: "🪚", cat: "tech", stage: "work", dur: 0.8, vehs: ["CE_COGEFFO", "COGEFFO", "VTU", "VTUBAL", "ELAGUEUSE", "VPRO"] },

    // --- SECOURS ROUTIER, USAR, HAUTEUR, AQUATIQUE & DIVERS ---
    BALISAGE: { id: "BALISAGE", label: "Balisage", ic: "🚧", cat: "sr", stage: "recon", dur: 0.55, vehs: ["CE_SR", "FPTSR", "FPTSR_RR", "VSRS", "VBAL", "DIRNO", "DIR", "CCRMSR", "R_SR", "TC_PN", "VSRL", "VTUBAL", "UTIL_GN", "DEV_BAL", "SALEUSE", "DENEIG", "VDEP", "ELAGUEUSE", "FOURRIERE", "TMA"] },
    DESINCARCERATION: { id: "DESINCARCERATION", label: "Désincarcération", ic: "🔧", cat: "sr", stage: "work", dur: 1.0, vehs: ["CE_SR", "VSRS", "CCRMSR", "FPTSR", "FPTSR_RR", "R_SR", "VSRL", "VSR"] },
    DECOUPE: { id: "DECOUPE", label: "Découpe Lourde", ic: "✂️", cat: "sr", stage: "work", dur: 0.95, bonus: true, vehs: ["CCRMSR", "CE_SD", "CE_SR", "FPTSR", "FPTSR_RR", "FSD", "VSRS", "VSRL", "VSR", "PELLE_SD"] },
    DEGAGEMENT_SR: { id: "DEGAGEMENT_SR", label: "Dégagement Secours Routier", ic: "🚗", cat: "sr", stage: "rescue", dur: 0.9, vehs: ["CCRMSR", "FPTSR", "FPTSR_RR", "R_SR", "VSRL", "VSR"] },
    DEGAGEMENT_SR_LOURD: { id: "DEGAGEMENT_SR_LOURD", label: "Dégagement Secours Routier Lourd", ic: "🚛", cat: "sr", stage: "rescue", dur: 1.0, bonus: true, vehs: ["CE_SD", "CE_SR", "FSD", "VSRS", "GRUE", "PELLE_SD", "DEP_PL"] },
    STABILISATION_LEVAGE: { id: "STABILISATION_LEVAGE", label: "Calage & Stabilisation Grue", ic: "🏗️", cat: "tech", stage: "recon", dur: 0.65, vehs: ["GRUE", "DEP_PL"] },
    LEVAGE_LOURD: { id: "LEVAGE_LOURD", label: "Levage de Charge Lourde (Grue)", ic: "🏗️", cat: "tech", stage: "work", dur: 1.0, bonus: true, vehs: ["GRUE", "VPCEG", "PELLE_SD", "DEP_PL"] },
    MODE_RAIL: { id: "MODE_RAIL", label: "Mode Rail (Enraillement)", ic: "🚂", cat: "sr", stage: "work", dur: 0.9, bonus: true, vehs: ["LORRY", "FPTSR_RR", "SNCF_INFRA"] },
    RECONNAISSANCE_SD: { id: "RECONNAISSANCE_SD", label: "Reconnaissance SD / USAR", ic: "🧱", cat: "usar", stage: "recon", dur: 0.65, bonus: true, vehs: ["CE_SD", "FSD", "PELLE_SD"] },
    SAUVETAGE_SD: { id: "SAUVETAGE_SD", label: "Sauvetage SD / USAR", ic: "🆘", cat: "usar", stage: "rescue", dur: 1.0, bonus: true, vehs: ["CE_SD", "FSD", "PELLE_SD"] },
    PROTECTION: { id: "PROTECTION", label: "Protection / Bâchage / Étaiement", ic: "🛡️", cat: "tech", stage: "work", dur: 0.85, vehs: ["CE_SD", "FSD", "VTU", "VTUBAL", "VPRO"] },
    PROTECTION_HAUTEUR: { id: "PROTECTION_HAUTEUR", label: "Protection Hauteur", ic: "🪜", cat: "height", stage: "work", dur: 0.85, vehs: ["BEA", "EPA", "EPA_42", "EPC"] },
    SAUVETAGE_HAUTEUR: { id: "SAUVETAGE_HAUTEUR", label: "Sauvetage Hauteur", ic: "🪜", cat: "height", stage: "rescue", dur: 0.95, bonus: true, vehs: ["BEA", "EPA", "EPA_42", "EPC"] },
    DEGAGEMENT_HAUTEUR: { id: "DEGAGEMENT_HAUTEUR", label: "Dégagement Hauteur", ic: "🏗️", cat: "height", stage: "work", dur: 0.9, vehs: ["BEA", "EPA", "EPA_42", "EPC"] },
    EVACUATION_HAUTEUR: { id: "EVACUATION_HAUTEUR", label: "Évacuation Grande Hauteur", ic: "⬇️", cat: "height", stage: "rescue", dur: 0.95, bonus: true, vehs: ["BEA", "EPA", "EPA_42", "EPC"] },
    RECONNAISSANCE_GRIMP: { id: "RECONNAISSANCE_GRIMP", label: "Reconnaissance GRIMP", ic: "🧗", cat: "height", stage: "recon", dur: 0.65, vehs: ["VIMP", "GRIMP"] },
    SAUVETAGE_GRIMP: { id: "SAUVETAGE_GRIMP", label: "Sauvetage GRIMP", ic: "🧗", cat: "height", stage: "rescue", dur: 1.0, bonus: true, vehs: ["VIMP", "GRIMP"] },
    RECONNAISSANCE_AQUATIQUE: { id: "RECONNAISSANCE_AQUATIQUE", label: "Reconnaissance Aquatique", ic: "🚤", cat: "water", stage: "recon", dur: 0.6, vehs: ["CE_EMB", "EMB", "SAV", "SNSM", "BLS", "POLMAR", "BATEAU_POMPE", "VSM", "BFL", "GMAR", "VPL", "VSN", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"] },
    RECONNAISSANCE_SUBAQUATIQUE: { id: "RECONNAISSANCE_SUBAQUATIQUE", label: "Reconnaissance Subaquatique", ic: "🤿", cat: "water", stage: "recon", dur: 0.7, bonus: true, vehs: ["VIS", "VSN", "VPL", "SAV", "BLS", "V_SONAR"] },
    SAUVETAGE_AQUATIQUE: { id: "SAUVETAGE_AQUATIQUE", label: "Sauvetage Aquatique", ic: "🛟", cat: "water", stage: "rescue", dur: 1.0, bonus: true, vehs: ["VIS", "VSN", "VPL", "SAV", "SNSM", "BLS", "VSM", "EMB", "CE_EMB", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "CAIMAN_MN", "V_SONAR"] },
    DEGAGEMENT_AQUATIQUE: { id: "DEGAGEMENT_AQUATIQUE", label: "Dégagement Aquatique", ic: "🚤", cat: "water", stage: "work", dur: 0.9, bonus: true, vehs: ["CE_EMB", "EMB", "VIS", "VSN", "VPL", "SAV", "SNSM", "BLS", "POLMAR", "BATEAU_POMPE", "ABEILLE", "AEROGLISSEUR", "V_SONAR"] },
    BARRAGE_POLLUTION: { id: "BARRAGE_POLLUTION", label: "Barrage Flottant Anti-Pollution (POLMAR)", ic: "🛢️", cat: "water", stage: "recon", dur: 0.75, bonus: true, vehs: ["POLMAR", "CE_LP"] },
    POMPAGE_HYDROCARBURES: { id: "POMPAGE_HYDROCARBURES", label: "Écrémage & Pompage Hydrocarbures", ic: "🌊", cat: "water", stage: "work", dur: 1.0, bonus: true, vehs: ["POLMAR", "HYDROC", "CE_LP", "VEX", "V_POMP_GD"] },
    EPUISEMENT_NAVIRE: { id: "EPUISEMENT_NAVIRE", label: "Épuisement Voie d'Eau Navire", ic: "💧", cat: "water", stage: "work", dur: 0.9, bonus: true, vehs: ["BATEAU_POMPE", "SNSM", "POLMAR", "ABEILLE", "VEX", "V_POMP_GD"] },
    EPUISEMENT_250: { id: "EPUISEMENT_250", label: "Épuisement 250 L/min", ic: "💧", cat: "water", stage: "work", dur: 0.85, vehs: ["VTU", "VTUBAL", "VPRO"] },
    EPUISEMENT_1000: { id: "EPUISEMENT_1000", label: "Épuisement 1 000 L/min", ic: "💧", cat: "water", stage: "work", dur: 0.85, vehs: ["CCFL"] },
    EPUISEMENT_2000: { id: "EPUISEMENT_2000", label: "Épuisement Grande Capacité", ic: "🌊", cat: "water", stage: "work", dur: 0.9, bonus: true, vehs: ["CCFM", "CCFP", "CCFS", "CCFS13", "MPR", "CCF", "VEX", "V_POMP_GD"] },
    RECONNAISSANCE_DIVERS: { id: "RECONNAISSANCE_DIVERS", label: "Reconnaissance Divers", ic: "🔍", cat: "tech", stage: "recon", dur: 0.55, vehs: ["CCFL", "CCFM", "CCFS", "CCFS13", "CCFP", "CCGC", "CCI", "VSRS", "DIRNO", "DIR", "VL", "VLTT_SP", "VSRL", "VRAN", "VTU", "VTUBAL", "CCF", "VCH", "VPRO", "SNCF_INFRA", "TMA"] },
    DEGAGEMENT_DIVERS: { id: "DEGAGEMENT_DIVERS", label: "Dégagement Divers", ic: "🔧", cat: "tech", stage: "work", dur: 0.85, vehs: ["CCFL", "CCFM", "CCFS", "CCFS13", "VBAL", "VPCEG", "GRUE", "VTU", "VTUBAL", "CCF", "VCH", "VPRO", "PELLE_SD", "ELAGUEUSE"] },
    RECONNAISSANCE_TTL: { id: "RECONNAISSANCE_TTL", label: "Reconnaissance Tout-Terrain Léger", ic: "🏍️", cat: "tech", stage: "recon", dur: 0.65, bonus: true, vehs: ["ULS", "VQUAD_GN", "VQUAD_PN", "VCH", "AEROGLISSEUR", "CHENILLETTE"] },
    DEGAGEMENT_TTL: { id: "DEGAGEMENT_TTL", label: "Dégagement Tout-Terrain Léger", ic: "🏍️", cat: "tech", stage: "rescue", dur: 0.9, bonus: true, vehs: ["ULS", "VQUAD_GN", "VQUAD_PN", "VCH", "AEROGLISSEUR", "CHENILLETTE"] },
    RECONNAISSANCE_AERIENNE: { id: "RECONNAISSANCE_AERIENNE", label: "Reconnaissance Aérienne", ic: "🚁", cat: "air", stage: "recon", dur: 0.6, vehs: ["HELIGEND", "DRAGON", "CAIMAN_MN", "AVION_RECON", "AVION_EVASAN"] },
    SAUVETAGE_AERIEN: { id: "SAUVETAGE_AERIEN", label: "Sauvetage Aérien (Hélitreuillage)", ic: "🚁", cat: "air", stage: "rescue", dur: 0.95, bonus: true, vehs: ["HELIGEND", "DRAGON", "CAIMAN_MN", "AVION_EVASAN"] },
    RECONNAISSANCE_HM: { id: "RECONNAISSANCE_HM", label: "Reconnaissance Haute Montagne", ic: "🏔️", cat: "air", stage: "recon", dur: 0.65, vehs: ["HELIGEND", "DRAGON", "CAIMAN_MN", "CHENILLETTE"] },
    DEGAGEMENT_HM: { id: "DEGAGEMENT_HM", label: "Dégagement Haute Montagne", ic: "🏔️", cat: "air", stage: "rescue", dur: 0.95, vehs: ["HELIGEND", "DRAGON", "CAIMAN_MN", "CHENILLETTE"] },
    CAPTURE_ANIMAL_1: { id: "CAPTURE_ANIMAL_1", label: "Capture d'Animal I", ic: "🐾", cat: "animal", stage: "work", dur: 0.8, vehs: ["VTU", "VTUBAL", "FOURGON_ANIM"] },
    CAPTURE_ANIMAL_2: { id: "CAPTURE_ANIMAL_2", label: "Capture d'Animal II (Spécialisé)", ic: "🦁", cat: "animal", stage: "work", dur: 0.9, bonus: true, vehs: ["VRAN", "FOURGON_ANIM"] },
    TRANQUILISER: { id: "TRANQUILISER", label: "Tranquilliser (Vétérinaire)", ic: "💉", cat: "animal", stage: "work", dur: 0.85, bonus: true, vehs: ["VLRV"] },
    SOINS_ANIMAL: { id: "SOINS_ANIMAL", label: "Soins Animal", ic: "🩺", cat: "animal", stage: "finish", dur: 0.75, bonus: true, vehs: ["VLRV"] },
    CYNO_RS_RECONNAISSANCE: { id: "CYNO_RS_RECONNAISSANCE", label: "Cyno Recherche & Sauvetage", ic: "🐕", cat: "usar", stage: "recon", dur: 0.9, vehs: ["VBC", "VEC", "CYNO", "V_CYNO_EXPLO"] },

    // --- NRBC-E & DÉMINAGE ---
    RECONNAISSANCE_CHIMIQUE: { id: "RECONNAISSANCE_CHIMIQUE", label: "Reconnaissance Chimique", ic: "☣️", cat: "nrbc", stage: "recon", dur: 0.7, bonus: true, vehs: ["CE_RCH", "CE_LP", "CMIC", "VDIP", "POLMAR", "UMDH"] },
    DEGAGEMENT_CHIMIQUE: { id: "DEGAGEMENT_CHIMIQUE", label: "Dégagement / Dépollution Chimique", ic: "☣️", cat: "nrbc", stage: "work", dur: 1.0, bonus: true, vehs: ["CE_RCH", "CE_LP", "CMIC", "VDIP", "POLMAR", "UMDH"] },
    RECONNAISSANCE_RADIOACTIVE: { id: "RECONNAISSANCE_RADIOACTIVE", label: "Reconnaissance Radioactive", ic: "☢️", cat: "nrbc", stage: "recon", dur: 0.7, bonus: true, vehs: ["CE_RAD", "VDIP", "VIRT"] },
    DEGAGEMENT_RADIOACTIVE: { id: "DEGAGEMENT_RADIOACTIVE", label: "Dégagement Radioactif", ic: "☢️", cat: "nrbc", stage: "work", dur: 1.0, bonus: true, vehs: ["CE_RAD", "VDIP", "VIRT"] },
    RECONNAISSANCE_EXPLOSIMETRE: { id: "RECONNAISSANCE_EXPLOSIMETRE", label: "Reconnaissance Explosimètre", ic: "📟", cat: "nrbc", stage: "recon", dur: 0.65, vehs: ["GAZ", "CMIC", "VIRT", "FPT", "VTU"] },
    DEMINAGE: { id: "DEMINAGE", label: "Déminage / Neutralisation", ic: "💣", cat: "nrbc", stage: "work", dur: 1.0, bonus: true, vehs: ["DEMIN", "VID"] },

    // --- SECOURS AUX VICTIMES (SUAP) & URGENCES MÉDICALES (SAMU/SMUR) ---
    EXAMEN: { id: "EXAMEN", label: "Examen Secouriste (X-A-B-C-D-E)", ic: "🩺", cat: "med", stage: "recon", dur: 0.75, vehs: ["AMB", "PSE", "VLI", "VSAV", "VSAVHR", "VSAV_BARI", "VPSP", "VSL", "ASSU"] },
    EXAMEN_MEDICAL: { id: "EXAMEN_MEDICAL", label: "Examen Médical SMUR", ic: "🩺", cat: "med", stage: "recon", med: true, dur: 0.75, vehs: ["AR", "AR_NEO", "CE_NOVI", "HELISMUR", "AVION_EVASAN", "UMH", "SMUR", "SMUR_PED", "SMUR_MOTO", "UMM", "VSM", "VLDSM", "PCM", "VNOVI", "VRM", "PMA_BUS"] },
    PREMIERS_SOINS: { id: "PREMIERS_SOINS", label: "Premiers Soins", ic: "🩹", cat: "med", stage: "work", dur: 0.85, vehs: ["AR", "AR_NEO", "AMB", "CE_NOVI", "HELISMUR", "AVION_EVASAN", "PSE", "UMH", "SMUR", "SMUR_PED", "SMUR_MOTO", "UMM", "VSM", "VNOVI", "VSAV", "VSAVHR", "VSAV_BARI", "VPSP", "VRM", "VLI", "PMA_BUS", "ASSU"] },
    PARAMEDICALISER: { id: "PARAMEDICALISER", label: "Paramédicaliser (SSSM)", ic: "💉", cat: "med", stage: "work", med: true, dur: 0.85, bonus: true, vehs: ["VLI", "VRM"] },
    MEDICALISATION: { id: "MEDICALISATION", label: "Médicalisation (SMUR)", ic: "⚕️", cat: "med", stage: "work", med: true, dur: 0.95, vehs: ["AR", "AR_NEO", "HELISMUR", "AVION_EVASAN", "UMH", "SMUR", "SMUR_PED", "SMUR_MOTO", "UMM", "VSM", "VLDSM", "PCM", "VNOVI", "CE_NOVI", "PMA_BUS"] },
    REANIMER: { id: "REANIMER", label: "Réanimer (RCP / DSA)", ic: "🫀", cat: "med", stage: "work", dur: 1.0, vehs: ["AR", "AR_NEO", "AMB", "CE_NOVI", "HELISMUR", "AVION_EVASAN", "PSE", "VLI", "UMH", "SMUR", "SMUR_PED", "SMUR_MOTO", "UMM", "VSM", "VNOVI", "VSAV", "VSAVHR", "VSAV_BARI", "VPSP", "PMA_BUS"] },
    DAMAGE_CONTROL: { id: "DAMAGE_CONTROL", label: "Damage Control (Hémorragie)", ic: "🩸", cat: "med", stage: "work", dur: 0.9, bonus: true, vehs: ["UMH", "SMUR", "SMUR_PED", "SMUR_MOTO", "UMM", "V_EFS", "VSM", "AR", "AR_NEO", "HELISMUR", "VSAV", "VSAVHR", "VSAV_BARI", "VLI", "VRM"] },
    POSE_ECMO: { id: "POSE_ECMO", label: "Pose ECMO (Réanimation lourde)", ic: "🫀", cat: "med", stage: "work", med: true, dur: 1.0, bonus: true, vehs: ["UMH", "AR", "AR_NEO", "SMUR", "UMM"] },
    DEGAGEMENT_SUAP: { id: "DEGAGEMENT_SUAP", label: "Dégagement SUAP / Brancardage", ic: "🛏️", cat: "med", stage: "rescue", dur: 0.75, vehs: ["AR", "AR_NEO", "AMB", "HELISMUR", "UMH", "VL", "VLI", "SMUR", "SMUR_PED", "VPSP", "VSM", "VRM", "VSAV", "VSAVHR", "VSAV_BARI", "VSL", "VTP", "PMA_BUS"] },
    POSTE_MEDICAL: { id: "POSTE_MEDICAL", label: "Poste Médical Avancé (PMA)", ic: "⛺", cat: "med", stage: "work", dur: 0.95, bonus: true, vehs: ["CE_NOVI", "VNOVI", "PCM", "PMA_BUS", "PLSSE", "UMM", "UMDH"] },
    ACTIVATION_SINUS: { id: "ACTIVATION_SINUS", label: "Activation SINUS (Dénombrement)", ic: "📋", cat: "med", stage: "support", dur: 0.65, bonus: true, vehs: ["CE_NOVI", "VNOVI", "PCM", "VLDSM", "VPC", "CE_PC", "PCC_FDF"] },
    RAMASSAGE: { id: "RAMASSAGE", label: "Ramassage vers PMA", ic: "🚑", cat: "med", stage: "rescue", dur: 0.8, vehs: ["VSAV", "VSAVHR", "VSAV_BARI", "VPSP", "AMB", "PMA_BUS", "VTP"] },
    CONSTATER_DECES: { id: "CONSTATER_DECES", label: "Constater Décès", ic: "🕊️", cat: "med", stage: "finish", dur: 0.6, vehs: ["AR", "AR_NEO", "CE_NOVI", "HELISMUR", "UMH", "SMUR", "SMUR_PED", "SMUR_MOTO", "UMM", "VNOVI", "VRM", "SOS"] },
    CONSULTATION: { id: "CONSULTATION", label: "Consultation Médicale", ic: "🩺", cat: "med", stage: "work", dur: 0.9, vehs: ["SOS"] },
    SOUTIEN_PSYCHOLOGIQUE: { id: "SOUTIEN_PSYCHOLOGIQUE", label: "Soutien Psychologique (CUMP)", ic: "🧠", cat: "med", stage: "work", dur: 0.9, bonus: true, vehs: ["CUMP"] },
    REAPPRO_MEDICAL: { id: "REAPPRO_MEDICAL", label: "Réapprovisionnement Médical / Sang EFS", ic: "📦", cat: "med", stage: "support", dur: 0.8, bonus: true, vehs: ["CE_NOVI", "VNOVI", "PLSSE", "VSSE", "R_SSE", "V_EFS", "UMM", "UMDH"] },
    TRANSPORT_CH: { id: "TRANSPORT_CH", label: "Transport CH (Évacuation)", ic: "🏥", cat: "med", stage: "transport", dur: 0.8, vehs: ["AR", "AR_NEO", "AMB", "HELISMUR", "AVION_EVASAN", "UMH", "SMUR_PED", "VSM", "VSAV", "VSAVHR", "VSAV_BARI", "VPSP", "PMA_BUS", "DRAGON", "CAIMAN_MN", "VSL"] },
    TRANSPORT_PF: { id: "TRANSPORT_PF", label: "Transport Funéraire (IML)", ic: "🚐", cat: "med", stage: "transport", dur: 0.8, vehs: ["PF"] },

    // --- FORCES DE L'ORDRE (POLICE / GENDARMERIE / POLICE MUNICIPALE / PÉNITENTIAIRE) ---
    RECONNAISSANCE_FDO: { id: "RECONNAISSANCE_FDO", label: "Reconnaissance Forces de l'Ordre", ic: "🚓", cat: "fdo", stage: "recon", dur: 0.55, vehs: ["BAC", "HELIGEND", "MOBILAB", "MOTO", "MOTOPN", "PM", "PSIG", "TC_PN", "TM_PN", "TPI", "TV_PN", "UTIL_GN", "VBC", "VCT", "OPJ", "GEND", "POLICE", "VLTT", "VLTT_PN", "VMO", "VR", "VRI", "GMAR", "BFL", "CENTAURE", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO", "SUGE", "V_SONAR"] },
    CONTROLE_SECURITE: { id: "CONTROLE_SECURITE", label: "Contrôle Sécurité / Périmètre", ic: "🛡️", cat: "fdo", stage: "work", dur: 0.75, vehs: ["BAC", "MOTO", "MOTOPN", "PM", "PSIG", "PVP", "TC_PN", "TM_PN", "TV_PN", "UTIL_GN", "VBC", "OPJ", "GEND", "POLICE", "VLTP", "VLTT", "VLTT_PN", "VMO", "VR", "VRI", "GMAR", "BFL", "CENTAURE", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "SUGE"] },
    CONTROLE_NAUTIQUE: { id: "CONTROLE_NAUTIQUE", label: "Contrôle & Police Nautique", ic: "⚓", cat: "fdo", stage: "work", dur: 0.8, bonus: true, vehs: ["GMAR", "BFL", "V_SONAR"] },
    CIRCULATION: { id: "CIRCULATION", label: "Régulation Circulation", ic: "🚦", cat: "fdo", stage: "work", dur: 0.75, vehs: ["BAC", "MOTO", "MOTOPN", "PM", "PSIG", "TC_PN", "TM_PN", "TV_PN", "UTIL_GN", "OPJ", "GEND", "POLICE", "VLTT", "VLTT_PN", "VMO", "VR", "VRI", "DOUANE", "POL_EQUESTRE"] },
    CONSTATATIONS: { id: "CONSTATATIONS", label: "Constatations", ic: "📝", cat: "fdo", stage: "finish", dur: 0.7, vehs: ["BAC", "MOTO", "MOTOPN", "PM", "PSIG", "PVP", "TC_PN", "TM_PN", "TV_PN", "UTIL_GN", "GEND", "POLICE", "VLTP", "VLTT", "VLTT_PN", "VMO", "VR", "GMAR", "BFL", "DOUANE", "VOITURE_RADAR", "SUGE"] },
    VERBALISATION: { id: "VERBALISATION", label: "Verbalisation", ic: "📋", cat: "fdo", stage: "finish", dur: 0.65, vehs: ["BAC", "MOTO", "MOTOPN", "PM", "PSIG", "TC_PN", "TM_PN", "TPI", "TV_PN", "UTIL_GN", "OPJ", "GEND", "POLICE", "VLTT", "VLTT_PN", "VMO", "VR", "VRI", "GMAR", "BFL", "DOUANE", "VOITURE_RADAR", "SUGE"] },
    CONTROLE_RADAR: { id: "CONTROLE_RADAR", label: "Contrôle Radar / Vitesse", ic: "📡", cat: "fdo", stage: "work", dur: 0.75, vehs: ["MOTO", "MOTOPN", "PM", "VRI", "TM_PN", "GEND", "POLICE", "VOITURE_RADAR"] },
    SURVEILLER: { id: "SURVEILLER", label: "Surveiller Secteur", ic: "👁️", cat: "fdo", stage: "finish", dur: 0.7, vehs: ["BAC", "MOTO", "MOTOPN", "PM", "PSIG", "PVP", "TC_PN", "TM_PN", "TV_PN", "UTIL_GN", "VBC", "VBMO", "OPJ", "GEND", "POLICE", "VLTT", "VLTT_PN", "VMO", "VR", "VRI", "GMAR", "BFL", "CENTAURE", "SENTINELLE", "POL_EQUESTRE", "DOUANE", "SUGE", "V_SONAR"] },
    INTERCEPTION: { id: "INTERCEPTION", label: "Interception Véhicule / Navire", ic: "⚡", cat: "fdo", stage: "work", dur: 0.85, bonus: true, vehs: ["MOTO", "MOTOPN", "TM_PN", "VLTP", "VRI", "BAC", "PSIG", "GMAR", "BFL", "DOUANE"] },
    ESCORTE: { id: "ESCORTE", label: "Escorte Officielle / Convoi", ic: "🏍️", cat: "fdo", stage: "work", dur: 0.85, vehs: ["MOTO", "MOTOPN", "TM_PN", "SMUR_MOTO"] },
    INTERPELLATION_1: { id: "INTERPELLATION_1", label: "Interpellation Niveau I", ic: "⛓️", cat: "fdo", stage: "work", dur: 0.9, vehs: ["MOTO", "MOTOPN", "PM", "TC_PN", "TM_PN", "TV_PN", "UTIL_GN", "VAAT", "VBC", "OPJ", "GEND", "POLICE", "VLTT", "VLTT_PN", "VMO", "VR", "VRI", "GMAR", "BFL", "DOUANE", "POL_EQUESTRE", "SUGE"] },
    INTERPELLATION_2: { id: "INTERPELLATION_2", label: "Interpellation Niveau II (Armée)", ic: "⚡", cat: "fdo", stage: "work", dur: 0.95, bonus: true, vehs: ["BAC", "PSIG", "SENTINELLE", "SUGE"] },
    INTERPELLATION_3: { id: "INTERPELLATION_3", label: "Interpellation Niveau III (Tactique)", ic: "🎯", cat: "fdo", stage: "work", dur: 1.0, bonus: true, vehs: ["ERIS", "PVP", "VLTP", "GIGN", "RAID", "CENTAURE"] },
    INFILTRATION: { id: "INFILTRATION", label: "Infiltration Tactique", ic: "🥷", cat: "fdo", stage: "recon", dur: 0.8, bonus: true, vehs: ["BAC", "PSIG", "VLTP", "GIGN", "RAID"] },
    EFFRACTION: { id: "EFFRACTION", label: "Effraction", ic: "🚪", cat: "fdo", stage: "work", dur: 0.8, bonus: true, vehs: ["VLTP", "GIGN", "RAID", "CENTAURE"] },
    NEUTRALISATION: { id: "NEUTRALISATION", label: "Neutralisation Menace", ic: "🎯", cat: "fdo", stage: "work", dur: 1.0, bonus: true, vehs: ["PVP", "GIGN", "RAID", "CENTAURE", "SENTINELLE"] },
    SAUVETAGE_OTAGE: { id: "SAUVETAGE_OTAGE", label: "Sauvetage Otage", ic: "🆘", cat: "fdo", stage: "rescue", dur: 1.0, bonus: true, vehs: ["BAC", "PSIG", "PVP", "VLTP", "GIGN", "RAID", "CENTAURE"] },
    NEGOCIATION: { id: "NEGOCIATION", label: "Négociation", ic: "🗣️", cat: "fdo", stage: "recon", dur: 0.9, bonus: true, vehs: ["NEGO", "GIGN", "RAID"] },
    RECONNAISSANCE_INT: { id: "RECONNAISSANCE_INT", label: "Reconnaissance Intervention Tactique", ic: "🎯", cat: "fdo", stage: "recon", dur: 0.7, bonus: true, vehs: ["PVP", "VLTP", "GIGN", "RAID", "CENTAURE"] },
    ANTI_EMEUTES: { id: "ANTI_EMEUTES", label: "Anti-Émeutes", ic: "🛡️", cat: "fdo", stage: "work", dur: 0.95, bonus: true, vehs: ["ELE", "VAAT", "VBMO", "VMO", "VR", "CENTAURE", "CANON_EAU", "POL_EQUESTRE"] },
    BARRAGE: { id: "BARRAGE", label: "Barrage FDO", ic: "🚧", cat: "fdo", stage: "work", dur: 0.85, vehs: ["ELE", "R_BP", "VBMO", "VMO", "VR", "CENTAURE", "CANON_EAU"] },
    BARRAGE_MO: { id: "BARRAGE_MO", label: "Barrage Maintien d'Ordre (rBP)", ic: "🚧", cat: "fdo", stage: "work", dur: 0.85, bonus: true, vehs: ["R_BP"] },
    CANON_EAU: { id: "CANON_EAU", label: "Canon à Eau (ELE / PN)", ic: "💦", cat: "fdo", stage: "work", dur: 0.9, bonus: true, vehs: ["ELE", "CANON_EAU"] },
    LACRYMO: { id: "LACRYMO", label: "Dispersion Lacrymogène", ic: "💨", cat: "fdo", stage: "work", dur: 0.85, bonus: true, vehs: ["VAAT", "VMO", "VBMO", "VR", "CENTAURE"] },
    FORCER: { id: "FORCER", label: "Forcer Barricade (VBMO / Centaure)", ic: "🚜", cat: "fdo", stage: "work", dur: 0.9, bonus: true, vehs: ["VBMO", "CENTAURE"] },
    RECONNAISSANCE_ERIS: { id: "RECONNAISSANCE_ERIS", label: "Reconnaissance ERIS", ic: "🛡️", cat: "fdo", stage: "recon", dur: 0.7, bonus: true, vehs: ["ERIS"] },
    MAINTIEN_ORDRE_ERIS: { id: "MAINTIEN_ORDRE_ERIS", label: "Maintien d'Ordre ERIS", ic: "🛡️", cat: "fdo", stage: "work", dur: 1.0, bonus: true, vehs: ["ERIS"] },
    REARMEMENT: { id: "REARMEMENT", label: "Réarmement Tactique (VAAT)", ic: "🔫", cat: "fdo", stage: "support", dur: 0.75, bonus: true, vehs: ["VAAT"] },
    REARMEMENT_INTER: { id: "REARMEMENT_INTER", label: "Réarmement Intervention (VA INT)", ic: "🔫", cat: "fdo", stage: "support", dur: 0.75, bonus: true, vehs: ["VA_INT"] },
    INVESTIGATION: { id: "INVESTIGATION", label: "Investigation Judiciaire (OPJ)", ic: "🔎", cat: "fdo", stage: "work", dur: 0.9, vehs: ["OPJ"] },
    PERQUISITION: { id: "PERQUISITION", label: "Perquisition", ic: "🏠", cat: "fdo", stage: "work", dur: 0.95, vehs: ["OPJ", "VLTP"] },
    IDENTIFICATION_CRIMINELLE: { id: "IDENTIFICATION_CRIMINELLE", label: "Identification Criminelle (PTS)", ic: "🔬", cat: "fdo", stage: "work", dur: 0.95, bonus: true, vehs: ["MOBILAB"] },
    RECHERCHE_PREUVES: { id: "RECHERCHE_PREUVES", label: "Recherche de Preuves", ic: "🧪", cat: "fdo", stage: "work", dur: 0.9, bonus: true, vehs: ["MOBILAB"] },
    MEDICO_LEGAL: { id: "MEDICO_LEGAL", label: "Relevé Médico-Légal", ic: "🔬", cat: "fdo", stage: "finish", dur: 0.85, bonus: true, vehs: ["MOBILAB"] },
    CONTROLE_AERIEN: { id: "CONTROLE_AERIEN", label: "Contrôle Aérien (Hélico GN)", ic: "🚁", cat: "fdo", stage: "work", dur: 0.85, bonus: true, vehs: ["HELIGEND"] },
    DRONE_FDO: { id: "DRONE_FDO", label: "Reconnaissance Drone FDO", ic: "🛸", cat: "fdo", stage: "recon", dur: 0.75, bonus: true, vehs: ["DRONE", "VCT"] },
    CYNO_FDO_RECONNAISSANCE: { id: "CYNO_FDO_RECONNAISSANCE", label: "Cyno FDO Reconnaissance", ic: "🐕", cat: "fdo", stage: "recon", dur: 0.8, vehs: ["VBC", "CYNOFDO"] },
    CYNO_INT_INTERPELLATION: { id: "CYNO_INT_INTERPELLATION", label: "Cyno FDO Interpellation", ic: "🐕", cat: "fdo", stage: "work", dur: 0.9, bonus: true, vehs: ["VBC", "CYNOFDO"] },
    CYNO_RCH_RECONNAISSANCE: { id: "CYNO_RCH_RECONNAISSANCE", label: "Cyno Recherche Stupéfiants/Explo", ic: "🐕", cat: "fdo", stage: "work", dur: 0.85, bonus: true, vehs: ["VBC", "CYNOFDO", "V_CYNO_EXPLO"] },
    TRANSPORT_FDO: { id: "TRANSPORT_FDO", label: "Transport FDO (Conduite GAV)", ic: "🚓", cat: "fdo", stage: "finish", dur: 0.8, vehs: ["BAC", "PSIG", "TC_PN", "TPI", "TV_PN", "OPJ", "GEND", "POLICE", "VLTT", "VLTT_PN"] },
    TRANSPORT_DETE: { id: "TRANSPORT_DETE", label: "Transport Détenu (Pénitentiaire)", ic: "⛓️", cat: "fdo", stage: "work", dur: 0.9, bonus: true, vehs: ["TP_PEN", "TPI"] },

    // --- SERVICES TECHNIQUES, LOGISTIQUE, COMMANDEMENT & RETOUR ---
    SECURISATION_VP: { id: "SECURISATION_VP", label: "Sécurisation Voie Publique", ic: "🚧", cat: "tech", stage: "work", dur: 0.8, vehs: ["DIRNO", "DIR", "VBAL", "DEV_BAL", "SALEUSE", "DENEIG", "BALAY", "VDEP", "FOURRIERE", "ELAGUEUSE", "TMA"] },
    DEGAGEMENT_ELEC: { id: "DEGAGEMENT_ELEC", label: "Dégagement Électrique (Enedis / Groupe Élec)", ic: "⚡", cat: "tech", stage: "work", dur: 0.9, vehs: ["ENEDIS", "GROUPE_ELEC", "SNCF_INFRA"] },
    DEGAGEMENT_GAZ: { id: "DEGAGEMENT_GAZ", label: "Dégagement Gaz (GRDF)", ic: "🔥", cat: "tech", stage: "work", dur: 0.9, vehs: ["GAZ"] },
    DEGAGEMENT_EAU: { id: "DEGAGEMENT_EAU", label: "Dégagement Eau (Réseau)", ic: "💧", cat: "tech", stage: "work", dur: 0.85, vehs: ["EAU", "CITERNE_EAU_POTABLE", "V_POMP_GD"] },
    DEGAGEMENT_TECHNIQUE: { id: "DEGAGEMENT_TECHNIQUE", label: "Dégagement Technique", ic: "🏗️", cat: "tech", stage: "work", dur: 0.9, vehs: ["NACELLE", "HYDROC", "BALAY", "SALEUSE", "DENEIG", "VDEP", "ELAGUEUSE", "SNCF_INFRA", "GROUPE_ELEC", "TMA"] },
    DEGAGEMENT_DEPANNEUSE: { id: "DEGAGEMENT_DEPANNEUSE", label: "Dégagement Dépanneuse / Fourrière", ic: "🚗", cat: "tech", stage: "work", dur: 0.85, vehs: ["DEP", "DEP_PL", "FOURRIERE"] },
    TRANSPORT_MECA: { id: "TRANSPORT_MECA", label: "Transport Mécanique / Remorquage", ic: "🚗", cat: "tech", stage: "finish", dur: 0.85, vehs: ["DEP", "DEP_PL", "FOURRIERE", "ABEILLE"] },
    COMMANDEMENT: { id: "COMMANDEMENT", label: "Prise de Commandement / PC", ic: "🎖️", cat: "cmd", stage: "work", dur: 0.8, vehs: ["VL", "VPC", "VLCG", "VLCC", "VLCM", "CE_PC", "PCC_FDF", "VCOM", "PCM", "VLDSM", "VCT", "VBC", "CG", "CO", "CU"] },
    ASSISTANCE_SATELLITE: { id: "ASSISTANCE_SATELLITE", label: "Assistance Satellite / Relais Radio", ic: "📡", cat: "cmd", stage: "support", dur: 0.75, bonus: true, vehs: ["R_SAT", "VSAT", "VCOM"] },
    TRANSMISSION: { id: "TRANSMISSION", label: "Transmission Radio / Satellite", ic: "📡", cat: "cmd", stage: "work", dur: 0.75, bonus: true, vehs: ["VSAT", "CE_PC", "VPC", "PCC_FDF", "VCOM"] },
    RAVITAILLEMENT: { id: "RAVITAILLEMENT", label: "Ravitaillement Équipes", ic: "📦", cat: "log", stage: "support", dur: 0.8, bonus: true, vehs: ["PLSSE", "R_SSE", "VSA", "VSI", "VSSE", "VTMR", "BERCE_CARB", "CITERNE_EAU_POTABLE"] },
    REAPPRO_LOGISTIQUE: { id: "REAPPRO_LOGISTIQUE", label: "Réapprovisionnement Logistique", ic: "📦", cat: "log", stage: "support", dur: 0.8, bonus: true, vehs: ["CLOG", "CE_LOG", "VLOG", "VAT", "R_ATELIER", "VPCE", "VPCEG", "BERCE_CARB", "CITERNE_EAU_POTABLE"] },
    RETOUR: { id: "RETOUR", label: "Retour Caserne / Base", ic: "🔄", cat: "all", stage: "return", dur: 0, vehs: ["*"] },
    RETOUR_INTERVENTION: { id: "RETOUR_INTERVENTION", label: "Retour sur Intervention", ic: "🔁", cat: "all", stage: "return", dur: 0, vehs: ["*"] }
  };

  // Index rapide véhicule -> liste des actions Alertes Spéciales disponibles
  const VEHICLE_AS_ACTIONS = {};
  Object.values(AS_ACTIONS).forEach(act => {
    (act.vehs || []).forEach(v => {
      if (v === "*") return;
      if (!VEHICLE_AS_ACTIONS[v]) VEHICLE_AS_ACTIONS[v] = [];
      VEHICLE_AS_ACTIONS[v].push(act);
    });
  });

  function getActionsForVehicleType(t) {
    return (VEHICLE_AS_ACTIONS[t] || []).slice();
  }

  // Détection de la situation de l'intervention (pour choisir les actions adaptées au contexte & à l'étape)
  function detectSituation(it) {
    const id = String((it && ((it.truth && it.truth.id) || (it.fiche && it.fiche.kw))) || "");
    const kw = (typeof KW_BY_ID !== "undefined" && KW_BY_ID[id]) || {};
    const fam = (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[id]) || "";
    const feu = isFireKeyword(id) || fam === "feu";
    const fdf = /vegetation|feu_foret|foret/.test(id);
    const hydroFeu = /entrepot_hydro|feu_industriel|aeroport_sslia/.test(id);
    const avp = id.indexOf("avp") === 0 || /desincarceration|voie_ferree/.test(id);
    const water = /noyade|sauvetage_mer|navire_detresse|embarcation_derive|inondation|eau_fuite|controle_nautique|subaquatique|pollution_maritime|pollution_hydrocarbures/.test(id);
    const nrbc = /chimique|radiologique|gaz|hydro|colis_suspect|colis_explosif|munition/.test(id);
    const usar = /effondrement|grande_hauteur|montagne/.test(id);
    const animal = /animal/.test(id);
    const fdo = !!kw.fdo || fam === "police" || /arme|otage|forcene|emeute|barrage|homicide|vol_|cambriolage|rixe|rodeo|exces|controle_maritime|controle_nautique|patrouille/.test(id);
    const med = !!kw.sp || fam === "medical" || (it && Array.isArray(it.victims) && it.victims.length > 0);
    const vList = (it && Array.isArray(it.victims)) ? it.victims : [];
    const victimAcr = vList.some(v => {
      if (!v || v.status !== "sur_place" || String(v.triage || "").toUpperCase() === "DCD") return false;
      if (typeof isVictimCardiacArrest === "function") return isVictimCardiacArrest(v);
      const cs = String(v.conscious || "").toLowerCase();
      const br = String(v.breathing || "").toLowerCase();
      if (cs === "oui" && br === "oui" && !v.deterioratedToAcr && !(typeof v.hp === "number" && v.hp < 5)) return false;
      return !!(v.inCardiacArrest || v.needsResuscitation || v.deterioratedToAcr || (typeof v.hp === "number" && v.hp < 5) || br === "non");
    });
    const allConsciousBreathing = vList.length > 0 && vList.every(v => v && String(v.conscious || "").toLowerCase() === "oui" && String(v.breathing || "").toLowerCase() === "oui");
    const acr = victimAcr || (!allConsciousBreathing && /acr|pendaison/.test(id));
    const hemo = /hemorragie|tentative_homicide|arme|attentat|avp_desincarceration/.test(id);
    return { id, kw, fam, feu, fdf, hydroFeu, avp, water, nrbc, usar, animal, fdo, med, acr, hemo };
  }

  // Score de pertinence d'une action Alertes Spéciales selon la situation et les étapes déjà faites
  function scoreActionForContext(act, sit, u, it, kind) {
    if (!act || act.stage === "return") return -999;
    if (!sit.acr && (act.id === "REANIMER" || act.id === "POSE_ECMO")) return -999;
    const done = Array.isArray(u && u.asStepsDone) ? u.asStepsDone : [];
    const alreadyDone = done.includes(act.id);
    const hasFire = !!(it && it.fire);
    const fireBurning = !!(hasFire && !it.fire.extinguished);
    const fireOut = !!(hasFire && it.fire.extinguished);
    let s = 10;

    // 1. Adéquation catégorie / situation
    if (sit.feu) {
      if (act.cat === "fire") s += 55;
      if (sit.fdf && ["EXTINCTION_FDF", "EXTINCTION_AERIENNE", "RECONNAISSANCE_FDF", "PARE_FEU", "CONTRE_FEU", "BRULAGE", "TRONCONNAGE", "PISTE"].includes(act.id)) s += 35;
      if (sit.hydroFeu && ["EXTINCTION_MOUSSE", "EXTINCTION_AERONEF", "ALIMENTATION_EMULSEUR", "EXTINCTION_LANCE_CANON", "ACCES_AERONEF", "SAUVETAGE_AERONEF"].includes(act.id)) s += 38;
      if (/tunnel|parking/.test(sit.id) && ["RECONNAISSANCE_ELD", "DEGAGEMENT_ELD", "VENTILATION", "EXTINCTION_ROBOT", "RECONNAISSANCE_ROBOT"].includes(act.id)) s += 35;
      if (fireBurning) {
        if (act.attack) s += (kind === "arrival" ? 30 : 48);
        if (act.stage === "recon") s += (kind === "arrival" ? 34 : -25);
        if (act.supply) s += 26;
        if (act.stage === "rescue" && it && Array.isArray(it.victims) && it.victims.length > 0) s += 32;
        if (act.id === "DEBLAIS") s -= 40; // pas de déblais tant que le feu brûle !
      } else if (fireOut) {
        if (act.id === "DEBLAIS" || act.id === "VENTILATION" || act.id === "RECONNAISSANCE_THERMIQUE") s += 55;
        if (act.attack) s -= 60; // feu déjà éteint !
      }
    } else {
      if (act.attack && act.cat === "fire") s -= 50;
      if (act.id === "DEBLAIS") s -= 45;
    }

    if (sit.avp) {
      if (act.cat === "sr") s += 55;
      if (act.id === "BALISAGE") s += (kind === "arrival" ? 35 : -20);
      if (["DESINCARCERATION", "DEGAGEMENT_SR", "DEGAGEMENT_SR_LOURD", "DECOUPE"].includes(act.id)) s += (kind === "arrival" ? 30 : 40);
      if (["DEGAGEMENT_DEPANNEUSE", "TRANSPORT_MECA", "SECURISATION_VP"].includes(act.id)) s += 35;
      if (act.id === "CIRCULATION") s += 35;
    }
    if (sit.water) {
      if (act.cat === "water") s += 60;
      if (/inondation|eau_fuite/.test(sit.id) && /^EPUISEMENT_/.test(act.id)) s += 45;
      if (/noyade|sauvetage|navire|embarcation/.test(sit.id) && ["SAUVETAGE_AQUATIQUE", "RECONNAISSANCE_AQUATIQUE", "DEGAGEMENT_AQUATIQUE"].includes(act.id)) s += 40;
      if (/navire_detresse/.test(sit.id) && ["EXTINCTION_CANON_MER", "EPUISEMENT_NAVIRE", "EXTINCTION_MOUSSE"].includes(act.id)) s += 50;
      if (/subaquatique/.test(sit.id) && act.id === "RECONNAISSANCE_SUBAQUATIQUE") s += 45;
      if (/pollution/.test(sit.id) && (act.cat === "nrbc" || ["BARRAGE_POLLUTION", "POMPAGE_HYDROCARBURES"].includes(act.id))) s += 55;
      if (/controle_maritime|controle_nautique/.test(sit.id) && act.id === "CONTROLE_NAUTIQUE") s += 55;
    }
    if (sit.nrbc) {
      if (act.cat === "nrbc") s += 65;
      if (/gaz/.test(sit.id) && ["RECONNAISSANCE_EXPLOSIMETRE", "DEGAGEMENT_GAZ"].includes(act.id)) s += 45;
      if (/radiologique/.test(sit.id) && /RADIOACTIVE/.test(act.id)) s += 45;
      if (/colis|explosif|munition/.test(sit.id) && act.id === "DEMINAGE") s += 50;
    }
    if (sit.usar) {
      if (act.cat === "usar" || act.cat === "height") s += 60;
      if (["SAUVETAGE_SD", "RECONNAISSANCE_SD", "SAUVETAGE_GRIMP", "SAUVETAGE_HAUTEUR", "EVACUATION_HAUTEUR", "CYNO_RS_RECONNAISSANCE", "RECONNAISSANCE_TTL", "DEGAGEMENT_TTL"].includes(act.id)) s += 35;
    }
    if (sit.animal) {
      if (act.cat === "animal") s += 70;
    } else if (act.cat === "animal") {
      s -= 40;
    }
    if (sit.fdo) {
      if (act.cat === "fdo") s += 55;
      if (/otage|forcene|arme|tactique|homicide/.test(sit.id) && ["INTERPELLATION_3", "INTERPELLATION_2", "NEUTRALISATION", "SAUVETAGE_OTAGE", "NEGOCIATION", "INFILTRATION", "EFFRACTION", "RECONNAISSANCE_INT"].includes(act.id)) s += 35;
      if (/emeute|barrage|manifestation/.test(sit.id) && ["ANTI_EMEUTES", "MAINTIEN_ORDRE_ERIS", "BARRAGE", "BARRAGE_MO", "CANON_EAU", "LACRYMO", "FORCER"].includes(act.id)) s += 35;
      if (/rodeo|exces|fuite|interception/.test(sit.id) && ["INTERCEPTION", "CONTROLE_RADAR", "VERBALISATION"].includes(act.id)) s += 32;
      if (/cambriolage|vol|controle|enquete|tapage/.test(sit.id) && ["CONSTATATIONS", "INVESTIGATION", "PERQUISITION", "IDENTIFICATION_CRIMINELLE", "RECHERCHE_PREUVES", "CONTROLE_SECURITE", "VERBALISATION"].includes(act.id)) s += 28;
    }
    if (sit.med) {
      if (act.cat === "med") s += 55;
      if (sit.acr && act.id === "REANIMER" && kind === "arrival" && !alreadyDone) s += 95;
      if (sit.acr && ["REANIMER", "POSE_ECMO", "MEDICALISATION", "EXAMEN_MEDICAL", "EXAMEN"].includes(act.id)) s += 32;
      if (sit.hemo && ["DAMAGE_CONTROL", "PREMIERS_SOINS", "MEDICALISATION"].includes(act.id)) s += 26;
      if (act.id === "CONSTATER_DECES") s -= 30;
    }

    // 2. Adéquation étape (arrival vs scene_done)
    if (kind === "arrival") {
      if (act.stage === "recon") s += 22;
      if (act.stage === "work" || act.stage === "attack" || act.stage === "rescue") s += 16;
      if (act.stage === "finish") s -= 15;
    } else {
      if (act.stage === "recon") s -= 22;
      if (act.stage === "work" || act.stage === "attack" || act.stage === "rescue") s += 20;
      if (act.stage === "finish") s += 24;
    }

    // Ne pas reproposer en tête une action déjà réalisée (sauf attaque feu si le feu brûle encore)
    if (alreadyDone) {
      s -= (act.attack && fireBurning) ? 4 : 45;
    }
    // Écarter les actions transport spéciales gérées par le sélecteur d'hôpital
    if (act.id === "TRANSPORT_CH" || act.id === "TRANSPORT_PF" || act.id === "ECOPAGE" || act.id === "REMPLISSAGE") {
      s -= 80;
    }
    return s;
  }

  // Construit les boutons d'actions Alertes Spéciales adaptés au véhicule, à la situation et à l'étape
  function buildContextualAsButtons(u, it, kind, maxBtns) {
    const t = u && u.t;
    if (!t) return [];
    const sit = detectSituation(it);
    const pool = getActionsForVehicleType(t);
    if (!pool.length) return [];
    const ranked = pool
      .map(act => ({ act, score: scoreActionForContext(act, sit, u, it, kind) }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score);
    const out = [];
    const seen = new Set();
    const lim = maxBtns || 4;
    for (let i = 0; i < ranked.length && out.length < lim; i++) {
      const a = ranked[i].act;
      if (seen.has(a.id)) continue;
      seen.add(a.id);
      out.push({
        id: "as:" + a.id,
        asId: a.id,
        label: a.ic + " " + a.label,
        cls: out.length === 0 ? "acc-green" : "",
        attack: !!a.attack,
        supply: !!a.supply,
        bonus: !!a.bonus
      });
    }
    return out;
  }

  // Chaîne automatique d'actions Alertes Spéciales exécutée par l'engin en Mode Assisté
  function getAssistedActionChain(u, it) {
    const t = u && u.t;
    if (!t) return null;
    const pool = getActionsForVehicleType(t);
    if (!pool.length) return null;
    const sit = detectSituation(it);
    const rankedArrival = pool
      .map(act => ({ act, score: scoreActionForContext(act, sit, u, it, "arrival") }))
      .filter(x => x.score > 5)
      .sort((a, b) => b.score - a.score);
    const rankedWork = pool
      .map(act => ({ act, score: scoreActionForContext(act, sit, u, it, "scene_done") }))
      .filter(x => x.score > 5)
      .sort((a, b) => b.score - a.score);
    const chain = [];
    const pushAct = act => {
      if (!act) return;
      const txt = act.ic + " " + act.label;
      if (!chain.includes(txt)) chain.push(txt);
    };
    const reconAct = rankedArrival.find(x => x.act.stage === "recon");
    const mainAct = rankedArrival.find(x => x.act.stage === "attack" || x.act.stage === "work" || x.act.stage === "rescue");
    const finishAct = rankedWork.find(x => x.act.stage === "finish");
    if (reconAct) pushAct(reconAct.act);
    if (mainAct) pushAct(mainAct.act);
    else if (rankedArrival[0]) pushAct(rankedArrival[0].act);
    if (finishAct && chain.length < 4) pushAct(finishAct.act);
    if (chain.length < 2 && rankedArrival[1]) pushAct(rankedArrival[1].act);
    return chain.length ? chain : null;
  }

  // -----------------------------------------------------------------------
  // 2. SYSTÈME INCENDIE DYNAMIQUE (NIVEAU / FOYERS / INTENSITÉ / EAU)
  // -----------------------------------------------------------------------
  const FIRE_PROFILES = {
    feu_poubelle:                    { level: 1, foyers: 1, intensity: 58, trucks: 1, powerMax: 1200, label: "Feu urbain léger" },
    cheminee:                        { level: 1, foyers: 1, intensity: 65, trucks: 1, powerMax: 1500, label: "Feu de conduit / cheminée" },
    feu_vehicule:                    { level: 1, foyers: 1, intensity: 70, trucks: 1, powerMax: 1650, label: "Feu de véhicule" },
    feu_rural_isole:                 { level: 2, foyers: 2, intensity: 76, trucks: 2, powerMax: 3100, label: "Feu de bâtiment rural" },
    vegetation:                      { level: 2, foyers: 2, intensity: 78, trucks: 2, powerMax: 3400, label: "Feu de végétation / broussailles" },
    alimentation_hydraulique_rurale: { level: 3, foyers: 2, intensity: 82, trucks: 2, powerMax: 4400, label: "Feu agricole sans hydrant" },
    incendie:                        { level: 3, foyers: 3, intensity: 84, trucks: 2, powerMax: 5200, label: "Incendie d'habitation" },
    feu_tunnel_parking:              { level: 3, foyers: 3, intensity: 86, trucks: 3, powerMax: 6200, label: "Feu en volume clos / tunnel" },
    incendie_immeuble:               { level: 4, foyers: 4, intensity: 90, trucks: 3, powerMax: 8400, label: "Feu d'immeuble / ERP" },
    feu_industriel:                  { level: 4, foyers: 4, intensity: 92, trucks: 3, powerMax: 9200, label: "Incendie industriel" },
    feu_entrepot_hydro:              { level: 4, foyers: 4, intensity: 94, trucks: 4, powerMax: 9800, label: "Feu d'entrepôt hydrocarbures" },
    incident_aeroport_sslia:         { level: 4, foyers: 3, intensity: 90, trucks: 3, powerMax: 8000, label: "Feu moteur / piste SSLIA" },
    feu_foret_genie:                 { level: 5, foyers: 4, intensity: 95, trucks: 4, powerMax: 12200, label: "Feu de massif forestier" },
    feu_foret_aerien:                { level: 5, foyers: 5, intensity: 98, trucks: 5, powerMax: 13800, label: "Méga-feu de forêt" }
  };

  function isFireKeyword(kwId) {
    const id = String(kwId || "");
    if (!id) return false;
    if (FIRE_PROFILES[id]) return true;
    if (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[id] === "feu") return true;
    return /^(incendie|feu_|vegetation|cheminee)/.test(id);
  }

  // Capacités d'eau / émulseur (Litres) & puissance d'extinction (L/min équivalent)
  const WATER_TANK_SPECS = {
    FPT:       { cap: 3000,  flow: 500,  power: 580,  media: "Eau" },
    FPTSR:     { cap: 3000,  flow: 500,  power: 580,  media: "Eau" },
    FPTSR_RR:  { cap: 3000,  flow: 500,  power: 580,  media: "Eau" },
    FPTL:      { cap: 2000,  flow: 420,  power: 460,  media: "Eau" },
    FPTGP:     { cap: 5000,  flow: 950,  power: 1080, media: "Eau / Mousse" },
    FMOGP:     { cap: 6000,  flow: 1000, power: 1250, media: "Eau / Mousse" },
    CCF:       { cap: 4000,  flow: 520,  power: 620,  media: "Eau" },
    CCFL:      { cap: 2000,  flow: 400,  power: 450,  media: "Eau" },
    CCFM:      { cap: 4000,  flow: 520,  power: 640,  media: "Eau" },
    CCFP:      { cap: 6000,  flow: 650,  power: 780,  media: "Eau" },
    CCFS:      { cap: 11000, flow: 900,  power: 1080, media: "Eau" },
    CCFS13:    { cap: 13000, flow: 1000, power: 1200, media: "Eau" },
    CCFU:      { cap: 3500,  flow: 500,  power: 600,  media: "Eau" },
    CCRL:      { cap: 2000,  flow: 420,  power: 460,  media: "Eau" },
    CCRM:      { cap: 3500,  flow: 500,  power: 580,  media: "Eau" },
    CCRMSR:    { cap: 3500,  flow: 500,  power: 580,  media: "Eau" },
    CCGC:      { cap: 12000, flow: 900,  power: 980,  media: "Eau", isSupply: true },
    CCI:       { cap: 10000, flow: 950,  power: 1100, media: "Eau / Mousse" },
    CE_CI:     { cap: 10000, flow: 850,  power: 900,  media: "Eau", isSupply: true },
    VIM:       { cap: 9000,  flow: 1200, power: 1380, media: "Eau / Mousse SSLIA" },
    VIML:      { cap: 5000,  flow: 850,  power: 980,  media: "Eau / Mousse SSLIA" },
    VMA:       { cap: 12000, flow: 1400, power: 1650, media: "Eau / Mousse Panther" },
    VPI:       { cap: 1500,  flow: 380,  power: 400,  media: "Eau" },
    PSE:       { cap: 2000,  flow: 420,  power: 450,  media: "Eau" },
    CE_EMUL:   { cap: 4000,  flow: 900,  power: 1200, media: "Émulseur Mousse" },
    R_LC:      { cap: 3500,  flow: 950,  power: 1150, media: "Eau / Canon" },
    CANADAIR:  { cap: 6000,  flow: 1500, power: 1900, media: "Eau (Écopage)", isAirRefill: true },
    DASH:      { cap: 10000, flow: 1800, power: 2200, media: "Retardant", isAirRefill: true },
    ABE:       { cap: 3100,  flow: 1000, power: 1250, media: "Eau / Retardant", isAirRefill: true },
    HBE:       { cap: 1200,  flow: 600,  power: 850,  media: "Bambi Bucket", isAirRefill: true },
    // Engins d'attaque alimentés sans citerne propre (contribuent à l'extinction)
    BATEAU_POMPE: { cap: 0, flow: 0, power: 1450, media: "Pompage direct mer/fleuve" },
    ABEILLE:   { cap: 0, flow: 0, power: 1650, media: "Canons mer haute puissance" },
    VCH:       { cap: 2000, flow: 450, power: 500, media: "Eau FDF / Chenillé" },
    CHENILLETTE: { cap: 1500, flow: 380, power: 420, media: "Eau Montagne / Chenillé" },
    EPA:       { cap: 0, flow: 0, power: 420, media: "MEA" },
    EPA_42:    { cap: 0, flow: 0, power: 480, media: "MEA 42m IGH" },
    EPC:       { cap: 0, flow: 0, power: 450, media: "MEA Combinée 32m" },
    BEA:       { cap: 0, flow: 0, power: 540, media: "MEA" },
    CANON_EAU: { cap: 8000, flow: 750, power: 680, media: "Canon eau haute pression" },
    ROBOT_SP:  { cap: 0, flow: 0, power: 880, media: "Canon téléopéré" },
    REX:       { cap: 0, flow: 0, power: 850, media: "Canon robot" },
    COGEFFO:   { cap: 0, flow: 0, power: 600, media: "Contre-feu" },
    CE_COGEFFO:{ cap: 0, flow: 0, power: 580, media: "Contre-feu" },
    VFT:       { cap: 0, flow: 0, power: 520, media: "Brûlage tactique" },
    TRACTO:    { cap: 0, flow: 0, power: 680, media: "Pare-feu" },
    // Alimentation hydraulique / relais d'eau
    VEX:       { cap: 0, flow: 600, power: 260, isSupply: true },
    V_POMP_GD: { cap: 4000, flow: 900, power: 420, media: "Moto-Pompe Grand Débit", isSupply: true },
    MPR:       { cap: 0, flow: 450, power: 220, isSupply: true },
    CDHR:      { cap: 0, flow: 400, power: 240, isSupply: true },
    DA:        { cap: 0, flow: 400, power: 240, isSupply: true },
    FDGP:      { cap: 0, flow: 500, power: 320, isSupply: true },
    CE_DEV:    { cap: 0, flow: 450, power: 260, isSupply: true },
    UFR:       { cap: 0, flow: 350, power: 240, isSupply: true }
  };

  function getWaterTankSpec(uOrType) {
    const t = typeof uOrType === "string" ? uOrType : (uOrType && uOrType.t);
    return (t && WATER_TANK_SPECS[t]) || null;
  }

  function initUnitWaterTank(u, forceFull) {
    if (!u) return u;
    const sp = getWaterTankSpec(u);
    if (!sp || !sp.cap) {
      if (u.waterCap === undefined) u.waterCap = 0;
      if (u.waterLevel === undefined) u.waterLevel = 0;
      return u;
    }
    u.waterCap = sp.cap;
    if (forceFull || typeof u.waterLevel !== "number" || !Number.isFinite(u.waterLevel)) {
      u.waterLevel = sp.cap;
    } else {
      u.waterLevel = Math.max(0, Math.min(sp.cap, u.waterLevel));
    }
    return u;
  }

  function ensureFireState(it) {
    if (!it || it.isSecondary || it.isEnquete || it.isCrise) return null;
    const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
    if (!isFireKeyword(kwId)) return null;
    if (it.fire && typeof it.fire.intensity === "number") return it.fire;
    const prof = FIRE_PROFILES[kwId] || { level: 2, foyers: 2, intensity: 75, trucks: 2, powerMax: 3800, label: "Incendie" };
    // Légère variabilité réaliste sur l'intensité initiale
    const jitter = Math.round((Math.random() - 0.5) * 8);
    const startInt = Math.max(45, Math.min(100, prof.intensity + jitter));
    it.fire = {
      kwId,
      label: prof.label,
      level: prof.level,
      initialLevel: prof.level,
      foyersTotal: prof.foyers,
      foyersActive: prof.foyers,
      intensity: startInt,
      powerMax: prof.powerMax,
      powerRemaining: Math.round(prof.powerMax * (startInt / 100)),
      recommendedTrucks: prof.trucks,
      activeAttackPower: 0,
      activeAttackUnits: 0,
      hasHydrantSupply: false,
      extinguished: false,
      extinguishedAt: 0,
      lastTickAt: Date.now()
    };
    return it.fire;
  }

  // Trouve la caserne de pompiers (SDIS / CIS / CSP) ou le point d'écopage/retardant aérien le plus proche pour recharger
  function findNearestFireStation(pos, fallbackUnit) {
    const p = (Array.isArray(pos) && pos.length === 2 && Number.isFinite(pos[0])) ? pos : (fallbackUnit && fallbackUnit.homePos);
    const distFn = typeof km === "function" ? km : ((a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 73));
    const spU = getWaterTankSpec(fallbackUnit);
    const candidates = [];
    const seen = new Set();
    const pushCand = (name, cPos) => {
      if (!Array.isArray(cPos) || cPos.length < 2 || !Number.isFinite(cPos[0]) || !Number.isFinite(cPos[1])) return;
      const key = cPos[0].toFixed(4) + "," + cPos[1].toFixed(4);
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push({ name: name || "Caserne SDIS", pos: [cPos[0], cPos[1]] });
    };

    if (spU && spU.isAirRefill) {
      const ut = fallbackUnit && fallbackUnit.t;
      if (ut === "CANADAIR" || ut === "HBE") {
        if (typeof WATER_SPOTS !== "undefined" && Array.isArray(WATER_SPOTS)) {
          WATER_SPOTS.forEach(w => { if (w && w.pos) pushCand("Plan d'eau écopage · " + (w.zone || w.commune || "Zone eau"), w.pos); });
        }
        if (typeof MARITIME_SPOTS !== "undefined" && Array.isArray(MARITIME_SPOTS)) {
          MARITIME_SPOTS.forEach(w => { if (w && w.pos) pushCand("Zone écopage mer · " + (w.zone || w.commune || "Littoral"), w.pos); });
        }
      }
      if (!candidates.length) {
        if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
          ALL_STATIONS.forEach(s => {
            if (s && s.pos && /aéro|aero|base|dragon|pélican|pelican|sslia|carpiquet|deauville/i.test(s.name || "")) {
              pushCand("Base aérienne · " + s.name, s.pos);
            }
          });
        }
        if (fallbackUnit && Array.isArray(fallbackUnit.homePos)) {
          pushCand("Base retardant · " + (fallbackUnit.st || fallbackUnit.name || "Base aérienne"), fallbackUnit.homePos);
        }
      }
    }

    // 1. Centres SDIS réels terrestres (ALL_STATIONS / STATIONS / G.units homePos cat fire hors mer/air)
    if (!candidates.length && typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
      ALL_STATIONS.forEach(s => {
        if (!s || s.cat !== "fire") return;
        if (s.type === "snsm" || s.type === "nautic") return;
        const sp = Array.isArray(s.pos) ? s.pos : (typeof s.lat === "number" && typeof s.lon === "number" ? [s.lat, s.lon] : null);
        pushCand(s.name || s.n || "Caserne SDIS", sp);
      });
    }
    if (!candidates.length && typeof STATIONS !== "undefined" && Array.isArray(STATIONS)) {
      STATIONS.forEach(s => {
        if (!s) return;
        const sp = Array.isArray(s.pos) ? s.pos : (typeof s.lat === "number" && typeof s.lon === "number" ? [s.lat, s.lon] : null);
        pushCand(s.n || s.name || "Caserne SDIS", sp);
      });
    }
    if (typeof G !== "undefined" && Array.isArray(G.units)) {
      G.units.forEach(x => {
        if (!x || x.renfort || x.sea || x.air) return;
        const cat = (typeof TYPES !== "undefined" && TYPES[x.t] && TYPES[x.t].cat) || "";
        if (cat !== "fire" || !Array.isArray(x.homePos) || !Number.isFinite(x.homePos[0])) return;
        if (spU && spU.isAirRefill && candidates.length) return;
        pushCand(x.st || "Caserne SDIS", x.homePos);
      });
    }

    if (!candidates.length) {
      return {
        name: (fallbackUnit && fallbackUnit.st) || "Caserne d'attache",
        pos: (fallbackUnit && Array.isArray(fallbackUnit.homePos) ? fallbackUnit.homePos.slice() : [49.1829, -0.3707])
      };
    }
    if (!p) return candidates[0];
    let best = candidates[0], bestD = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const d = distFn(p, candidates[i].pos);
      if (d < bestD) { bestD = d; best = candidates[i]; }
    }
    return { name: best.name, pos: best.pos.slice(), distKm: bestD };
  }

  // Envoie un véhicule incendie dont la citerne est vide (ou sur ordre) recharger à la caserne la plus proche
  function startUnitWaterRefill(u, it, now, opts) {
    if (!u) return false;
    initUnitWaterTank(u);
    if (!u.waterCap) return false;
    const tNow = now || Date.now();
    const o = opts || {};
    const station = findNearestFireStation(u.pos, u);
    const sp = getWaterTankSpec(u);
    u.refillStationName = station.name;
    u.refillStationPos = station.pos.slice();
    u.refillStartedAt = 0;
    u.refillDur = 0;
    u._resumeAttackActionId = u.asCurrentActionId || null;
    u._resumeAttackLabel = u.expertActionLabel || null;
    u.fireAttacking = false;
    u.hold = false;
    u.talk = null;
    u.reportAt = 0;
    u.status = 3;
    if (typeof setLeg === "function") {
      setLeg(u, station.pos.slice(), 3, "refill_go");
    } else {
      u.from = (u.pos || station.pos).slice();
      u.to = station.pos.slice();
      u.phase = "refill_go";
      u.legStart = tNow;
      u.legDur = 12000;
    }
    const reason = o.manual
      ? "Ordre CTA : réapprovisionnement eau vers " + station.name
      : ((sp && sp.isAirRefill)
        ? ("Réservoir vide · départ écopage / remplissage vers " + station.name)
        : ("Citerne vide (0/" + u.waterCap + " L) · départ réapprovisionnement eau vers " + station.name));
    if (typeof say === "function") say(u, reason);
    if (it && it.timeline && typeof addIntLog === "function") {
      addIntLog(it, "💧 " + u.name + " : " + reason + " (retour prévu sur intervention dès le plein terminé)", "💧");
    }
    if (typeof logEv === "function") {
      logEv("💧 " + u.name + " part recharger en eau à " + station.name, "warn", "p2");
    }
    if (typeof emit === "function") emit();
    return true;
  }

  // Appelé quand un véhicule en phase "refill_go" arrive à la caserne la plus proche
  function onUnitArriveRefillStation(u, now) {
    const tNow = now || Date.now();
    initUnitWaterTank(u);
    u.phase = "refill";
    u.status = 4;
    u.route = null;
    u.to = null;
    u.refillStartedAt = tNow;
    const missingRatio = u.waterCap > 0 ? Math.max(0.15, 1 - (u.waterLevel / u.waterCap)) : 1;
    // Remplissage rapide et crédible (~7 à 14 s réelles selon capacité et vitesse)
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 5;
    const baseMs = Math.max(6000, Math.min(18000, (u.waterCap / 250) * 1000 / Math.max(1, spd * 0.45)));
    u.refillDur = Math.max(5000, Math.round(baseMs * missingRatio));
    u._refillStartLevel = u.waterLevel || 0;
    if (typeof say === "function") say(u, "Arrivé à " + (u.refillStationName || "la caserne") + " · remplissage de la citerne en cours");
    if (u.mission && u.mission.timeline && typeof addIntLog === "function") {
      addIntLog(u.mission, "💧 " + u.name + " en cours de remplissage d'eau à " + (u.refillStationName || "la caserne") + " (" + u.waterCap + " L)", "💧");
    }
    if (typeof emit === "function") emit();
  }

  // Avancement du remplissage en caserne puis retour sur l'intervention si le feu brûle encore
  function tickUnitWaterRefill(u, now) {
    if (!u || u.phase !== "refill") return;
    const tNow = now || Date.now();
    initUnitWaterTank(u);
    const dur = Math.max(3000, u.refillDur || 8000);
    const f = Math.max(0, Math.min(1, (tNow - (u.refillStartedAt || tNow)) / dur));
    const startLvl = typeof u._refillStartLevel === "number" ? u._refillStartLevel : 0;
    u.waterLevel = Math.min(u.waterCap, Math.round(startLvl + (u.waterCap - startLvl) * f));
    if (f < 1) return;

    u.waterLevel = u.waterCap;
    const it = u.mission;
    const fireStillActive = !!(it && !it.closed && it.fire && !it.fire.extinguished);
    if (fireStillActive) {
      const destPos = (typeof locOf === "function" ? locOf(it) : it.pos);
      if (destPos) {
        u._returningFromRefill = true;
        u.status = 3;
        if (typeof setLeg === "function") setLeg(u, destPos.slice(), 3, "go");
        else { u.phase = "go"; u.to = destPos.slice(); u.from = u.pos.slice(); u.legStart = tNow; u.legDur = 12000; }
        if (typeof say === "function") say(u, "Citerne pleine (" + u.waterCap + " L) · retour sur l'intervention #" + it.id);
        if (it.timeline && typeof addIntLog === "function") {
          addIntLog(it, "💧 " + u.name + " citerne pleine (" + u.waterCap + " L) : retour immédiat sur le sinistre !", "🚒");
        }
        if (typeof logEv === "function") {
          logEv("💧 " + u.name + " rechargé (" + u.waterCap + " L) · retour sur l'incendie #" + it.id, "ok", "p2");
        }
        if (typeof emit === "function") emit();
        return;
      }
    }
    // Feu déjà éteint pendant le remplissage : retour caserne d'origine (ou dispo si c'est sa caserne)
    if (it && it.timeline && typeof addIntLog === "function") {
      addIntLog(it, "💧 " + u.name + " citerne pleine (" + u.waterCap + " L) · incendie déjà éteint, retour caserne d'attache", "✅");
    }
    if (typeof returnToCaserne === "function") returnToCaserne(u);
  }

  // Indique si un véhicule sur place attaque activement l'incendie
  function isUnitActivelyFightingFire(u, it) {
    if (!u || !it || u.phase !== "scene") return false;
    const sp = getWaterTankSpec(u);
    if (!sp || !sp.power) return false;
    // Les ravitailleurs lourds (CCGC, CE_CI) n'attaquent que sur ordre exprès d'extinction ; les MPR/CDHR restent en alimentation pure
    if (sp.isSupply && !(u.fireAttacking && (u.t === "CCGC" || u.t === "CE_CI"))) return false;
    if (sp.cap > 0 && (u.waterLevel || 0) <= 0) return false;
    const isExp = typeof expertControlOn === "function" ? expertControlOn(u) : false;
    if (isExp) {
      // En Mode Expert / Semi-Auto : attaque uniquement quand l'opérateur a ordonné une action d'extinction !
      // Un simple compte rendu radio (u.talk sans expertAction ni isHospWait) n'interrompt pas les lances.
      return !!(u.fireAttacking && u.expertStage === "working" && !u.hold && !(u.talk && (u.talk.expertAction || u.talk.isHospWait)));
    }
    // En Mode Assisté : tout véhicule incendie/aérien sur place attaque automatiquement !
    return !u.hold && !(u.talk && u.talk.expertAction);
  }

  function isUnitSupplyingWater(u, it) {
    if (!u || !it || u.phase !== "scene" || u.hold) return false;
    const sp = getWaterTankSpec(u);
    if (u.fireSupplying) return true;
    const isExp = typeof expertControlOn === "function" ? expertControlOn(u) : false;
    if (!isExp && sp && sp.isSupply) return true;
    return false;
  }

  // Mise à jour seconde par seconde de l'incendie (intensité, foyers, niveau, consommation d'eau, réappro auto)
  function tickInterventionFire(it, now) {
    if (!it || it.closed || it.isSecondary || it.isEnquete || it.isCrise) return;
    const fire = ensureFireState(it);
    if (!fire) return;
    const tNow = now || Date.now();
    if (fire.extinguished) {
      fire.lastTickAt = tNow;
      return;
    }

    const dtRealSec = Math.max(0.2, Math.min(3.5, (tNow - (fire.lastTickAt || tNow)) / 1000));
    fire.lastTickAt = tNow;
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 5;
    const dtSimMin = (dtRealSec * spd) / 60; // minutes simulées écoulées sur ce tick

    const units = Array.isArray(it.units) ? it.units : [];
    units.forEach(u => initUnitWaterTank(u));

    const supplyUnits = units.filter(u => isUnitSupplyingWater(u, it));
    supplyUnits.forEach(u => {
      if (u && u.sceneAt) {
        u.sceneDur = Math.max(u.sceneDur || 0, (tNow - u.sceneAt) + 8000);
      }
    });
    const hasSupply = supplyUnits.length > 0;
    fire.hasHydrantSupply = hasSupply;
    const drainFactor = supplyUnits.length >= 2 ? 0.15 : (hasSupply ? 0.40 : 1.0);

    let totalPower = 0;
    let attackCount = 0;
    const emptyToRefill = [];

    units.forEach(u => {
      if (!isUnitActivelyFightingFire(u, it)) return;
      const sp = getWaterTankSpec(u);
      const act = u.asCurrentActionId && AS_ACTIONS[u.asCurrentActionId];
      const mult = (act && act.powerMult) ? act.powerMult : 1.0;
      const unitPow = (sp.power || 500) * mult;
      totalPower += unitPow;
      attackCount++;

      // Consommation du réservoir d'eau / émulseur si le véhicule en possède un
      if (sp.cap > 0 && sp.flow > 0) {
        const consumed = sp.flow * dtSimMin * drainFactor;
        u.waterLevel = Math.max(0, (typeof u.waterLevel === "number" ? u.waterLevel : sp.cap) - consumed);
        if (u.waterLevel <= 0) {
          u.waterLevel = 0;
          emptyToRefill.push(u);
        }
      }
      // Maintenir l'engin sur place tant que le feu n'est pas éteint !
      if (u.sceneAt) {
        u.sceneDur = Math.max(u.sceneDur || 0, (tNow - u.sceneAt) + 8000);
      }
    });

    fire.activeAttackPower = Math.round(totalPower);
    fire.activeAttackUnits = attackCount;

    if (totalPower > 0) {
      const activeFoyers = Math.max(1, Number(fire.foyersActive || fire.foyersTotal || 1));
      const multiFoyerFactor = activeFoyers > attackCount ? Math.max(0.65, 1 - (activeFoyers - attackCount) * 0.12) : 1.0;
      const cmdFireInfo = (typeof getCommandDurationFactor === "function") ? getCommandDurationFactor(it, { t: "FPT", id: -1 }) : null;
      const cmdBoost = (cmdFireInfo && cmdFireInfo.factor > 0 && cmdFireInfo.factor < 1) ? (1 / cmdFireInfo.factor) : 1.0;
      // Bonus d'alimentation hydraulique + Commandement SDIS - pénalité multi-foyers sous-dotés
      const effPower = totalPower * (hasSupply ? 1.15 : 1.0) * multiFoyerFactor * cmdBoost;
      fire.powerRemaining = Math.max(0, fire.powerRemaining - effPower * dtSimMin);
    } else if (units.length === 0) {
      // Légère propagation seulement si aucun moyen n'est engagé (plafonnée à 100 %)
      fire.powerRemaining = Math.min(fire.powerMax, fire.powerRemaining + fire.powerMax * 0.0008 * dtRealSec);
    }

    const prevFoyers = fire.foyersActive;
    fire.intensity = Math.max(0, Math.min(100, (fire.powerRemaining / Math.max(1, fire.powerMax)) * 100));
    fire.foyersActive = fire.intensity <= 0.1 ? 0 : Math.max(1, Math.ceil((fire.intensity / 100) * fire.foyersTotal));
    // Niveau courant reflète la sévérité restante (1..initialLevel)
    fire.level = fire.intensity <= 0.1 ? 0 : Math.max(1, Math.min(fire.initialLevel, Math.ceil((fire.intensity / 100) * fire.initialLevel)));

    if (fire.foyersActive < prevFoyers && fire.foyersActive > 0) {
      if (it.timeline && typeof addIntLog === "function") {
        addIntLog(it, "🔥 Progression extinction : " + fire.foyersActive + "/" + fire.foyersTotal + " foyer(s) encore actif(s) · Intensité " + Math.round(fire.intensity) + " %", "🔥");
      }
    }

    if (fire.powerRemaining <= 0.01) {
      fire.powerRemaining = 0;
      fire.intensity = 0;
      fire.foyersActive = 0;
      fire.level = 0;
      fire.extinguished = true;
      fire.extinguishedAt = tNow;
      if (it.timeline && typeof addIntLog === "function") {
        addIntLog(it, "✅ FEU MAÎTRISÉ ET ÉTEINT ! Tous les foyers sont abattus — passage en déblai / surveillance.", "✅");
      }
      if (typeof logEv === "function") {
        logEv("✅ Incendie #" + it.id + " maîtrisé et éteint !", "ok", "p2");
      }
      // Déclencher la fin d'attaque / transition déblai uniquement pour les engins d'attaque/alimentation incendie (jamais VSAV/SMUR/FDO)
      units.forEach(u => {
        if (!u) return;
        const sp = getWaterTankSpec(u);
        const actObj = u.asCurrentActionId && AS_ACTIONS[u.asCurrentActionId];
        const isFireUnit = !!(u.fireAttacking || u.fireSupplying || (sp && (sp.power > 0 || sp.isSupply)) || (actObj && actObj.cat === "fire"));
        if (!isFireUnit) return;
        if (u.phase === "scene") {
          u.fireAttacking = false;
          u.fireSupplying = false;
          const isExp = typeof expertControlOn === "function" ? expertControlOn(u) : false;
          if (isExp) {
            if (u.expertStage === "working" && !u.hold && !u.talk && typeof expertPromptUnit === "function") {
              expertPromptUnit(u, "scene_done", tNow);
            }
          } else {
            // Mode Assisté : court déblai/surveillance (~5 s) puis retour caserne
            u.sceneAt = tNow;
            u.sceneDur = 5500;
            u.asCurrentActionId = "DEBLAIS";
          }
        }
      });
      if (typeof emit === "function") emit();
      return;
    }

    // Détecter aussi les engins incendie arrivés/redéployés citerne déjà vide (0 L)
    units.forEach(u => {
      if (!u || u.phase !== "scene" || u.hold || emptyToRefill.includes(u)) return;
      const sp = getWaterTankSpec(u);
      if (!sp) return;
      const isFireCandidate = !!(u.fireAttacking || (!u.fireSupplying && typeof expertControlOn === "function" && !expertControlOn(u) && sp.power > 0));
      if (isFireCandidate && sp.cap > 0 && typeof u.waterLevel === "number" && u.waterLevel <= 0) {
        u.waterLevel = 0;
        emptyToRefill.push(u);
      }
    });

    // Déclencher le réapprovisionnement automatique pour chaque camion tombé à 0 L !
    emptyToRefill.forEach(u => {
      startUnitWaterRefill(u, it, tNow, { manual: false });
    });
  }

  // -----------------------------------------------------------------------
  // 3. RENDU UI : PANNEAU INCENDIE + JAUGE D'EAU DES VÉHICULES
  // -----------------------------------------------------------------------
  function firePanelHtml(it) {
    if (!it) return "";
    const fire = ensureFireState(it);
    if (!fire) return "";
    const pct = Math.round(fire.intensity);
    const lvlNames = ["Éteint", "Niveau 1 · Faible", "Niveau 2 · Modéré", "Niveau 3 · Important", "Niveau 4 · Majeur", "Niveau 5 · Hors norme"];
    const lvlCols = ["#22c55e", "#84cc16", "#eab308", "#f97316", "#ef4444", "#dc2626"];
    const col = lvlCols[Math.max(0, Math.min(5, fire.extinguished ? 0 : fire.level))];
    const lbl = fire.extinguished ? "✅ Feu maîtrisé et éteint" : (lvlNames[fire.level] || ("Niveau " + fire.level));
    const units = Array.isArray(it.units) ? it.units : [];
    const refilling = units.filter(u => u && (u.phase === "refill_go" || u.phase === "refill")).length;
    const _esc = typeof esc === "function" ? esc : (s => String(s || ""));
    return `
      <div class="fire-status-card ${fire.extinguished ? "is-out" : ""}" style="border-color:${col}">
        <div class="fsc-head">
          <div class="fsc-title">
            <span>${fire.extinguished ? "✅" : "🔥"} <b>${_esc(fire.label || "Incendie")}</b></span>
            <span class="fsc-lvl-badge" style="background:${col}">${_esc(lbl)}</span>
          </div>
          <span class="fsc-pct" style="color:${col}">${pct} %</span>
        </div>
        <div class="fsc-bar"><div class="fsc-bar-fill" style="width:${pct}%;background:${fire.extinguished ? "#22c55e" : "linear-gradient(90deg,#f59e0b,#ef4444)"}"></div></div>
        <div class="fsc-metrics">
          <span>🔥 Foyers actifs : <b>${fire.foyersActive} / ${fire.foyersTotal}</b></span>
          <span>🚒 Moyens conseillés : <b>${fire.recommendedTrucks} engin(s) incendie</b></span>
          <span>💦 En attaque : <b>${fire.activeAttackUnits}</b> (${fire.activeAttackPower} L/min)</span>
          ${fire.hasHydrantSupply ? `<span style="color:#38bdf8">💧 <b>Alimentation active (-60 % conso eau)</b></span>` : ""}
          ${refilling > 0 ? `<span style="color:#fbbf24">🔄 <b>${refilling} engin(s) en réapprovisionnement eau</b></span>` : ""}
        </div>
      </div>
    `;
  }

  function waterGaugeHtml(u) {
    if (!u) return "";
    initUnitWaterTank(u);
    if (!u.waterCap) return "";
    const lvl = Math.max(0, Math.round(u.waterLevel || 0));
    const cap = u.waterCap;
    const pct = Math.max(0, Math.min(100, Math.round((lvl / cap) * 100)));
    const isRefill = u.phase === "refill" || u.phase === "refill_go";
    const col = isRefill ? "#38bdf8" : (pct <= 15 ? "#ef4444" : (pct <= 35 ? "#f59e0b" : "#0ea5e9"));
    const sp = getWaterTankSpec(u);
    const media = (sp && sp.media) || "Eau";
    return `<div class="unit-water-gauge ${pct <= 15 && !isRefill ? "low" : ""}" title="Réserve ${media} : ${lvl} / ${cap} L (${pct} %)">
      <div class="uwg-top"><span>💧 ${media}</span><b>${lvl.toLocaleString("fr-FR")} / ${cap.toLocaleString("fr-FR")} L (${pct} %)</b></div>
      <div class="uwg-bar"><i style="width:${pct}%;background:${col}"></i></div>
    </div>`;
  }

  // -----------------------------------------------------------------------
  // 4. SÉPARATION SMUR / AMBULANCES + RECHERCHE FLOU (EX: "vsas" -> VSAV)
  // -----------------------------------------------------------------------
  const SMUR_TYPES = new Set(["SMUR", "UMH", "AR", "HELISMUR", "VSM", "PCM", "VLDSM", "PMA_BUS", "PLSSE", "VSSE", "CUMP", "R_SSE", "SOS"]);
  const AMB_TYPES = new Set(["AMB", "ASSU", "VSL", "PF"]);

  function resGroupOf(u) {
    if (!u) return "fire";
    const t = u.t;
    if (SMUR_TYPES.has(t)) return "smur";
    if (AMB_TYPES.has(t)) return "amb";
    const cat = (typeof TYPES !== "undefined" && TYPES[t] && TYPES[t].cat) || "fire";
    if (cat === "health") return "smur";
    return cat; // "fire" | "security" | "services"
  }

  function normSearch(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }

  // Distance de Damerau-Levenshtein (gère remplacements ET inversions de lettres adjacentes : ex "smru" -> "smur", "ftp" -> "fpt", "vsas" -> "vsav")
  function levenshtein(a, b) {
    if (a === b) return 0;
    const la = a.length, lb = b.length;
    if (!la) return lb;
    if (!lb) return la;
    if (Math.abs(la - lb) > 2) return 3;
    const dp = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
    for (let i = 0; i <= la; i++) dp[i][0] = i;
    for (let j = 0; j <= lb; j++) dp[0][j] = j;
    for (let i = 1; i <= la; i++) {
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          v = Math.min(v, dp[i - 2][j - 2] + 1);
        }
        dp[i][j] = v;
      }
    }
    return dp[la][lb];
  }

  const SEARCH_ALIASES = {
    atsu: ["amb", "ambulance"],
    vlm: ["smur"],
    samu: ["smur", "umh", "helismur", "vsm", "ar", "pcm", "vldsm"],
    smur: ["smur", "umh", "helismur", "vsm", "ar"],
    ambulance: ["amb", "vsl", "assu"],
    pompier: ["vsav", "fpt", "fptsr", "epa", "ccf", "vtu", "bateau_pompe", "bls"],
    echelle: ["epa", "bea"],
    helico: ["helismur", "dragon", "heligend", "hbe"],
    avion: ["canadair", "dash", "abe"],
    bateau: ["snsm", "gmar", "polmar", "bateau_pompe", "bls", "vsm", "bfl", "sav", "vpl", "vsn", "emb", "ce_emb"],
    navire: ["snsm", "gmar", "polmar", "bateau_pompe", "bls", "vsm", "bfl"],
    mer: ["snsm", "gmar", "polmar", "bateau_pompe", "bls", "vsm", "dragon"],
    lac: ["bls", "bfl", "vsm", "polmar", "bateau_pompe", "sav", "vpl", "emb"],
    riviere: ["bls", "bfl", "vsm", "polmar", "bateau_pompe", "sav", "emb"],
    fluvial: ["bfl", "bls", "polmar", "bateau_pompe", "vsm"],
    polmar: ["polmar", "ce_lp"],
    pollution: ["polmar", "hydroc", "vdep", "cmic", "ce_lp"],
    hydroc: ["hydroc", "polmar"],
    cmic: ["cmic", "ce_rch", "polmar"],
    plongeur: ["sav", "bls", "vpl", "vsn", "vis"],
    police: ["police", "pm", "bfl", "bac", "motopn", "raid", "opj", "vct", "tc_pn"],
    pm: ["pm", "police municipale", "municipale"],
    municipale: ["pm", "police municipale"],
    gendarmerie: ["gend", "psig", "moto", "gign", "vri", "gmar", "bfl", "vbmo"],
    chien: ["cyno", "cynofdo", "vec", "vbc"],
    mousse: ["ce_emul", "fmogp", "vim", "viml", "r_lc", "bateau_pompe"],
    pompe: ["mpr", "fpt", "fptgp", "cdhr", "ccgc", "bateau_pompe"]
  };

  function matchesVehicleSearch(u, rawQuery) {
    const q = normSearch(rawQuery);
    if (!q) return true;
    const typeInfo = (typeof TYPES !== "undefined" && TYPES[u.t]) || {};
    const tCode = normSearch(u.t);
    const tShort = normSearch(typeInfo.n || "");
    const tDesc = normSearch(typeInfo.d || "");
    const uName = normSearch(u.name || "");
    const uSt = normSearch(u.st || "");
    const hay = `${tCode} ${tShort} ${uName} ${uSt} ${tDesc}`;
    const tokens = q.split(/\s+/).filter(Boolean);
    const hayWords = [tCode, tShort, ...uName.split(/\s+/), ...uSt.split(/\s+/)].filter(Boolean);

    return tokens.every(tok => {
      // 1. Correspondance exacte ou sous-chaîne
      if (hay.includes(tok)) return true;
      // 2. Alias courants (ex: atsu -> AMB, vlm -> SMUR)
      const al = SEARCH_ALIASES[tok];
      if (al && al.some(a => hay.includes(a))) return true;
      // 3. Tolérance aux fautes de frappe (ex: "vsas" -> "vsav", "smru" -> "smur", "fpts" -> "fpt")
      if (tok.length >= 3) {
        const maxDist = tok.length <= 5 ? 1 : 2;
        for (let i = 0; i < hayWords.length; i++) {
          const w = hayWords[i];
          if (!w || w.length < 2) continue;
          if (levenshtein(tok, w) <= maxDist) return true;
          // Préfixe flou pour mots plus longs (ex: "canader" vs "canadair")
          if (w.length > tok.length && levenshtein(tok, w.slice(0, tok.length)) <= 1) return true;
        }
      }
      return false;
    });
  }

  // Exports globaux
  window.AS_ACTIONS = AS_ACTIONS;
  window.VEHICLE_AS_ACTIONS = VEHICLE_AS_ACTIONS;
  window.getActionsForVehicleType = getActionsForVehicleType;
  window.buildContextualAsButtons = buildContextualAsButtons;
  window.getAssistedActionChain = getAssistedActionChain;
  window.detectSituation = detectSituation;
  window.FIRE_PROFILES = FIRE_PROFILES;
  window.WATER_TANK_SPECS = WATER_TANK_SPECS;
  window.isFireKeyword = isFireKeyword;
  window.getWaterTankSpec = getWaterTankSpec;
  window.initUnitWaterTank = initUnitWaterTank;
  window.ensureFireState = ensureFireState;
  window.findNearestFireStation = findNearestFireStation;
  window.startUnitWaterRefill = startUnitWaterRefill;
  window.onUnitArriveRefillStation = onUnitArriveRefillStation;
  window.tickUnitWaterRefill = tickUnitWaterRefill;
  window.tickInterventionFire = tickInterventionFire;
  window.isUnitActivelyFightingFire = isUnitActivelyFightingFire;
  window.firePanelHtml = firePanelHtml;
  window.waterGaugeHtml = waterGaugeHtml;
  window.SMUR_TYPES = SMUR_TYPES;
  window.AMB_TYPES = AMB_TYPES;
  window.resGroupOf = resGroupOf;
  window.matchesVehicleSearch = matchesVehicleSearch;
})();
