// =========================================================================
// Moyens spécialisés et renforts extra-départementaux (v0.89)
//  - Nouveaux engins : équipes cynotechniques (pompiers / gendarmerie-police),
//    motos police & gendarmerie, hélicoptères (SAMU, Sécurité civile, Gendarmerie),
//    GIGN, RAID, démineurs de la Sécurité civile, GRIMP (secours en milieu périlleux).
//  - Engins des départements voisins, mobilisables quand il n'y a plus de
//    moyen disponible localement (bouton « Renfort extra-départemental »).
// Chargé juste après data.js / dotations.js (avant sim.js).
// =========================================================================
(function(){
  if (typeof TYPES === "undefined") return;

  // ---------- 1. Types d'engins ----------
  Object.assign(TYPES, {
    CYNO:     { n: "CYNO",    c: "#a16207", d: "Équipe cynotechnique sapeurs-pompiers (recherche de personnes, décombres)", cat: "fire" },
    CYNOFDO:  { n: "CYNO FDO",c: "#1e3a8a", d: "Équipe cynotechnique gendarmerie / police (explosifs, stupéfiants, pistage)", cat: "security" },
    MOTO:     { n: "MOTO",    c: "#3b82f6", d: "Motocyclistes police / gendarmerie (sécurité routière, interception)", cat: "security" },
    HELISMUR: { n: "H-SMUR",  c: "#f97316", d: "Hélicoptère du SAMU (médecin, transport rapide)", cat: "health" },
    DRAGON:   { n: "DRAGON",  c: "#eab308", d: "Hélicoptère de la Sécurité civile (secours en mer, falaise, montagne)", cat: "fire" },
    HELIGEND: { n: "HÉLI GEND",c: "#1d4ed8", d: "Hélicoptère de la Gendarmerie (recherche, surveillance, poursuite)", cat: "security" },
    GIGN:     { n: "GIGN",    c: "#111827", d: "Groupe d'intervention de la Gendarmerie nationale (forces spéciales)", cat: "security" },
    RAID:     { n: "RAID",    c: "#374151", d: "Unité d'élite de la Police nationale (forces spéciales)", cat: "security" },
    DEMIN:    { n: "DÉMINEURS",c: "#65a30d", d: "Démineurs de la Sécurité civile (colis suspect, munitions de guerre)", cat: "security" },
    GRIMP:    { n: "GRIMP",   c: "#dc2626", d: "Groupe de reconnaissance et d'intervention en milieu périlleux", cat: "fire" },
    VRI:      { n: "VRI",     c: "#1d4ed8", d: "Véhicule Rapide d'Intervention Gendarmerie (Alpine A110)", cat: "security" },
    PSIG:     { n: "PSIG",    c: "#1e3a8a", d: "Peloton de Surveillance et d'Intervention de la Gendarmerie", cat: "security" },
    VSR:      { n: "VSR",     c: "#dc2626", d: "Véhicule de Secours Routier (désincarcération)", cat: "fire" },
    FPTL:     { n: "FPTL",    c: "#ef4444", d: "Fourgon Pompe-Tonne Léger", cat: "fire" },
    CCFS:     { n: "CCFS",    c: "#b91c1c", d: "Camion-Citerne Feux de Forêts Super (8000–13000 L)", cat: "fire" },
    FMOGP:    { n: "FMOGP",   c: "#991b1b", d: "Fourgon Mousse Grande Puissance (feux industriels)", cat: "fire" },
    ELE:      { n: "ELE",     c: "#475569", d: "Engin Lanceur d'Eau (Police / Maintien de l'ordre)", cat: "security" },
    MOBILAB:  { n: "MOBILAB", c: "#312e81", d: "Laboratoire Mobile Police Technique et Scientifique (PTS)", cat: "security" },
    UMH:      { n: "UMH",     c: "#0ea5e9", d: "Unité Mobile Hospitalière (SAMU - vecteur médicalisé)", cat: "health" },
    PCM:      { n: "PCM",     c: "#eab308", d: "Poste de Commandement Médical (SAMU / Plan Blanc)", cat: "health" },
    CUMP:     { n: "CUMP",    c: "#0284c7", d: "Cellule d'Urgence Médico-Psychologique (SAMU)", cat: "health" },
    CCI:      { n: "CCI",     c: "#dc2626", d: "Camion-Citerne Incendie grande capacité (10000–14000 L)", cat: "fire" },
    CDHR:     { n: "CDHR",    c: "#dc2626", d: "Camion Dévidoir Hors-Route (1600–2000 m de tuyaux)", cat: "fire" },
    FPTSR_RR: { n: "FPTSR-RR",c: "#b91c1c", d: "Fourgon Pompe-Tonne Secours Routier Rail-Route (voies ferrées)", cat: "fire" },
    VSAVHR:   { n: "VSAVHR",  c: "#dc2626", d: "VSAV Hors-Route 4x4 (plages, forêts, chemins escarpés)", cat: "fire" },
    VTUBAL:   { n: "VTUBAL",  c: "#dc2626", d: "Véhicule Tout Usage Balisage & Signalisation routière", cat: "fire" },
    MOTOPN:   { n: "MOTO PN", c: "#1d4ed8", d: "Motocyclistes Police nationale (sécurité urbaine, interception)", cat: "security" },
    NEGO:     { n: "NÉGO",    c: "#1e40af", d: "Équipe de négociation et gestion de crise (otages, forcené)", cat: "security" },
    VBMO:     { n: "VBMO",    c: "#1e3a8a", d: "Véhicule Blindé de Maintien de l'Ordre (dégagement barricades)", cat: "security" },
    VMO:      { n: "VMO",     c: "#1d4ed8", d: "Véhicule de Maintien de l'Ordre (Gendarmerie mobile / CRS)", cat: "security" },
    TPI:      { n: "TPI",     c: "#64748b", d: "Fourgon de Transport de Personnes Interpellées", cat: "security" },
    VLTT:     { n: "VLTT",    c: "#3f6212", d: "Véhicule de Liaison Tout-Terrain 4x4 (forêts, recherches rurales)", cat: "security" },
    VLTP:     { n: "VLTP",    c: "#111827", d: "Véhicule Léger Tactique et Polyvalent (brigade d'intervention)", cat: "security" },
    OPJ:      { n: "OPJ",     c: "#475569", d: "Officier de Police Judiciaire (constatations et enquête pénale)", cat: "security" },
    VLDSM:    { n: "VL DSM",  c: "#eab308", d: "Véhicule Léger du Directeur des Secours Médicaux (NOVI / SAMU)", cat: "health" },
    NACELLE:  { n: "NACELLE", c: "#1d4ed8", d: "Camion Nacelle d'Entretien (lignes aériennes, travaux en hauteur)", cat: "services" },
    SNSM:         { n: "SNSM",       c: "#ea580c", d: "Canot / Vedette SNSM (Sauvetage en mer)", cat: "fire" },
    GMAR:         { n: "GMAR",       c: "#172554", d: "Vedette côtière Gendarmerie Maritime", cat: "security" },
    POLMAR:       { n: "POLMAR",     c: "#ea580c", d: "Navire Anti-Pollution & NRBC Maritime/Fluvial (barrages flottants, écrémage hydrocarbures, caractérisation chimique)", cat: "fire" },
    BATEAU_POMPE: { n: "BAT-POMPE",  c: "#dc2626", d: "Bateau-Pompe Incendie Maritime & Fluvial (canons eau/mousse haut débit, feux de navire & épuisement)", cat: "fire" },
    BLS:          { n: "BLS SAV",    c: "#ef4444", d: "Bateau Léger de Sauvetage SDIS (semi-rigide plongeurs SAV · lacs, rivières & littoral)", cat: "fire" },
    VSM:          { n: "VSM SAMU",   c: "#0ea5e9", d: "Vedette Sanitaire Médicalisée SAMU/SMUR (médecin/infirmier · médicalisation & évacuation mer/lac/fleuve)", cat: "health" },
    BFL:          { n: "BRIG. FLUV", c: "#1e3a8a", d: "Vedette Brigade Fluviale / Nautique FDO (police des lacs, rivières, jet-skis & navigation)", cat: "security" },
    PF:       { n: "PF · IML", c: "#334155", d: "Fourgon mortuaire sur réquisition judiciaire (levée de corps & transport vers l'IML / Chambre mortuaire)", cat: "services" },
    DRONE:    { n: "DRONE",   c: "#f59e0b", d: "Véhicule de Commandement Drone SDIS/FDO (transit route + déploiement drone thermique sur place)", cat: "fire" },
    CANADAIR: { n: "CANADAIR",c: "#eab308", d: "Avion bombardier d'eau Canadair CL-415 (6 000 L · Sécurité Civile)", cat: "fire" },
    DASH:     { n: "DASH-8",  c: "#dc2626", d: "Avion bombardier Dash-8 Q400MR (10 000 L retardant · Sécurité Civile)", cat: "fire" },
    HBE:      { n: "HBE",     c: "#f97316", d: "Hélicoptère Bombardier d'Eau (Bambi Bucket · feux de forêt & accès difficiles)", cat: "fire" },
    BEA:      { n: "BEA",     c: "#b91c1c", d: "Bras Élévateur Articulé 32 m (sauvetages & attaque incendie grande hauteur)", cat: "fire" },
    ROBOT_SP: { n: "ROBOT SP",c: "#b91c1c", d: "Robot d'extinction Colossus téléopéré (feux dangereux / tunnels / SEVESO)", cat: "fire" },
    VPL:      { n: "VPL / BRS",c: "#0284c7", d: "Véhicule Plongeurs & Embarcation Légère de sauvetage nautique", cat: "fire" },
    CMIC:     { n: "CMIC NRBC",c: "#ca8a04", d: "Cellule Mobile d'Intervention Chimique & Risques Technologiques", cat: "fire" },
    PMA_BUS:  { n: "BUS PMA", c: "#0ea5e9", d: "Bus médicalisé EVASAN / PMA mobile (évacuation collective & triage)", cat: "health" },
    BAC:      { n: "BAC",     c: "#1e40af", d: "Brigade Anti-Criminalité (intervention rapide, flagrant délit, violences)", cat: "security" },
    ERIS:     { n: "ERIS",    c: "#1e3a8a", d: "Équipe Régionale d'Intervention et de Sécurité (Administration Pénitentiaire · Anti-émeute prison)", cat: "security" },
    TP_PEN:   { n: "TP PEN",  c: "#334155", d: "Fourgon de Transport Pénitentiaire (transfèrement détenus & transferts inter-prisons)", cat: "security" },
    MPR:      { n: "Rem. MPR",c: "#0284c7", d: "Moto-Pompe Remorquable (2 000 L/min · pompage inondations & alimentation incendie)", cat: "fire", isTrailer: true },
    R_VEN:    { n: "Rem. VEN",c: "#ea580c", d: "Remorque Ventilateur Grand Débit (désenfumage parkings, tunnels & immeubles)", cat: "fire", isTrailer: true },
    EMB:      { n: "Rem. EMB",c: "#0369a1", d: "Remorque Embarcation de Sauvetage (barque motorisée crues & inondations)", cat: "fire", isTrailer: true },
    CE_EMUL:  { n: "CeEMUL",  c: "#dc2626", d: "Cellule Émulseur Mousse (feux hydrocarbures, raffineries & entrepôts industriels)", cat: "fire", isTrailer: true },
    CE_RCH:   { n: "CeRCH",   c: "#ca8a04", d: "Cellule Risques Chimiques & NRBC (détection, colmatage & décontamination)", cat: "fire", isTrailer: true },
    CE_SD:    { n: "CeSD",    c: "#b45309", d: "Cellule Sauvetage-Déblaiement USAR (étaiement, découpe béton & effondrements)", cat: "fire", isTrailer: true },
    CE_NOVI:  { n: "CeNOVI",  c: "#0ea5e9", d: "Cellule Nombreuses Victimes (tentes PMA gonflables & matériel triage NOVI)", cat: "fire", isTrailer: true },
    CE_REV:   { n: "CeREV",   c: "#64748b", d: "Cellule Éclairage, ARI & Logistique (projecteurs chantier nuit & bouteilles d'air)", cat: "fire", isTrailer: true },
    R_SSE:    { n: "Rem. SSE",c: "#0284c7", d: "Remorque Situation Sanitaire Exceptionnelle SAMU (PSM · lots Plan Blanc)", cat: "health", isTrailer: true },
    CCRM:     { n: "CCRM",    c: "#c8102e", d: "Camion-Citerne Rural Moyen 4x4 (polyvalent feu urbain & feu de forêt)", cat: "fire" },
    CCGC:     { n: "CCGC",    c: "#b91c1c", d: "Camion-Citerne Grande Capacité 14 000 L (alimentation massive incendie & forêt)", cat: "fire" },
    FPTGP:    { n: "FPTGP",   c: "#991b1b", d: "Fourgon Pompe-Tonne Grande Puissance (grands incendies industriels & entrepôts)", cat: "fire" },
    VIM:      { n: "VIM",     c: "#dc2626", d: "Véhicule d'Intervention Mousse Aéroportuaire SSLIA 6x6 (crash avion & hydrocarbures)", cat: "fire" },
    FSD:      { n: "FSD",     c: "#b45309", d: "Fourgon Sauvetage-Déblaiement USAR (effondrements, étaiement lourd & découpe béton)", cat: "fire" },
    VPCE:     { n: "VPCE",    c: "#c8102e", d: "Véhicule Porte-Cellule Ampliroll (transport & dépose des cellules spécialisées)", cat: "fire" },
    PSE:      { n: "PSE",     c: "#dc2626", d: "Premier Secours Évacuation BSPP (engin mixte incendie + transport victime VSAV)", cat: "fire" },
    VPI:      { n: "VPI",     c: "#ef4444", d: "Véhicule de Première Intervention (compact rapide pour petits feux & centres-villes)", cat: "fire" },
    VLI:      { n: "VLI",     c: "#dc2626", d: "Véhicule Léger Infirmier SSSM (soins infirmiers d'urgence avant arrivée SMUR)", cat: "fire" },
    VLCC:     { n: "VLCC",    c: "#b91c1c", d: "Véhicule de Liaison Chef de Colonne (commandement multi-groupes & catastrophes)", cat: "fire" },
    VTP:      { n: "VTP",     c: "#dc2626", d: "Véhicule Transport de Personnel SDIS (relève équipages sur sinistres de longue durée)", cat: "fire" },
    VRAN:     { n: "VRAN",    c: "#b45309", d: "Véhicule Risques Animaliers (capture animaux dangereux, bétail sur route & NAC)", cat: "fire" },
    VIRT:     { n: "VIRT",    c: "#ca8a04", d: "Véhicule d'Intervention Risques Technologiques (reconnaissance chimique & radiologique)", cat: "fire" },
    LORRY:    { n: "LORRY",   c: "#b91c1c", d: "Lorry Ferroviaire SDIS (intervention rapide sur rails & déraillements de train)", cat: "fire" },
    R_LC:     { n: "Rem. LC", c: "#dc2626", d: "Remorque Lance-Canon Grande Puissance 4 000 L/min (feux industriels & hydrocarbures)", cat: "fire", isTrailer: true },
    R_SR:     { n: "Rem. SR", c: "#c8102e", d: "Remorque Secours Routier (renfort désincarcération, levage & calage)", cat: "fire", isTrailer: true },
    R_ATELIER:{ n: "Rem. ATEL",c: "#475569", d: "Remorque Atelier & Soutien Technique (outillage lourd & maintenance terrain)", cat: "fire", isTrailer: true },
    CE_DEV:   { n: "CeDEV",   c: "#dc2626", d: "Cellule Dévidoir Grande Longueur (établissement de 2 000 m de tuyaux incendie)", cat: "fire", isTrailer: true },
    CE_RAD:   { n: "CeRAD",   c: "#ca8a04", d: "Cellule Risques Radiologiques (détection gamma/alpha, zonage & décontamination rad.)", cat: "fire", isTrailer: true },
    CE_LP:    { n: "CeLP",    c: "#0284c7", d: "Cellule Anti-Pollution (barrages flottants, pompage & dépollution hydrocarbures)", cat: "fire", isTrailer: true },
    CE_PC:    { n: "CePC",    c: "#7c3aed", d: "Cellule Poste de Commandement Avancé (salle de crise mobile & transmissions COD)", cat: "fire", isTrailer: true },
    CE_SR:    { n: "CeSR",    c: "#b91c1c", d: "Cellule Secours Routier Lourd (désincarcération poids-lourds, autocars & trains)", cat: "fire", isTrailer: true },
    CE_ELD:   { n: "CeELD",   c: "#475569", d: "Cellule Exploration Longue Durée (ARI circuit fermé pour tunnels & parkings enfumés)", cat: "fire", isTrailer: true },
    CE_LOG:   { n: "CeLOG",   c: "#64748b", d: "Cellule Logistique & Soutien Opérationnel (ravitaillement & soutien longue durée)", cat: "fire", isTrailer: true },
    CE_CI:    { n: "CeCI",    c: "#dc2626", d: "Cellule Citerne Incendie 10 000 L (réserve d'eau mobile sur zone sans hydrant)", cat: "fire", isTrailer: true },
    PLSSE:    { n: "PLSSE",   c: "#eab308", d: "Poids Lourd Situation Sanitaire Exceptionnelle SAMU (Poste Sanitaire Mobile 50+ blessés)", cat: "health" },
    VSSE:     { n: "VSSE",    c: "#eab308", d: "Véhicule Secours Sanitaire Exceptionnel SAMU (renfort NRBC, épidémie & Plan Blanc)", cat: "health" },
    VSL:      { n: "VSL",     c: "#16a34a", d: "Véhicule Sanitaire Léger (transport sanitaire assis, consultations & sorties)", cat: "health" },
    AR:       { n: "AR SAMU", c: "#eab308", d: "Ambulance de Réanimation SAMU (soins intensifs & transport médicalisé lourd)", cat: "health" },
    PVP:      { n: "PVP",     c: "#1e3a8a", d: "Petit Véhicule Protégé (blindé léger 4x4 FDO pour forcenés, tirs & violences)", cat: "security" },
    VCT:      { n: "VCT",     c: "#1d4ed8", d: "Véhicule de Commandement Tactique Police Nationale (coordination opérations 17)", cat: "security" },
    VBC:      { n: "VBC",     c: "#172554", d: "Véhicule Blindé de Commandement Gendarmerie (PC blindé en zone hostile / émeute)", cat: "security" },
    VAAT:     { n: "VAAT",    c: "#111827", d: "Véhicule d'Appui et d'Assaut Tactique (colonnes d'assaut & maintien de l'ordre)", cat: "security" },
    // --- Complément intégral Wiki Alertes Spéciales (v2.19 : 100 % des 6 catégories) ---
    ABE:      { n: "ABE",     c: "#eab308", d: "Avion Bombardier d'Eau léger (Air Tractor AT-802 · feux de forêt)", cat: "fire" },
    CCFL:     { n: "CCFL",    c: "#dc2626", d: "Camion-Citerne Feux de Forêts Léger 2 000 L (accès rapides pistes forestières)", cat: "fire" },
    CCFM:     { n: "CCFM",    c: "#c8102e", d: "Camion-Citerne Feux de Forêts Moyen 4 000 L (attaque directe feux de végétation)", cat: "fire" },
    CCFP:     { n: "CCFP",    c: "#991b1b", d: "Camion-Citerne Feux de Forêts Pénétrant (autoprotection & franchissement extrême)", cat: "fire" },
    CCFS13:   { n: "CCFS 13000", c: "#7f1d1d", d: "Camion-Citerne Feux de Forêts Super 13 000 L 6x6 (porteur d'eau massif)", cat: "fire" },
    CCFU:     { n: "CCFU",    c: "#dc2626", d: "Camion-Citerne Feux de Forêts Urbain (mixte feux de végétation & feux urbains)", cat: "fire" },
    CCRL:     { n: "CCRL",    c: "#ef4444", d: "Camion-Citerne Rural Léger (poste avancé, première attaque rapide tout feu)", cat: "fire" },
    CCRMSR:   { n: "CCRMSR",  c: "#b91c1c", d: "Camion-Citerne Rural Moyen Secours Routier (mixte rural incendie + désincarcération)", cat: "fire" },
    DA:       { n: "DA",      c: "#c8102e", d: "Dévidoir Automobile (alimentation en eau jusqu'à 4 km avec MPR)", cat: "fire" },
    FDGP:     { n: "FDGP",    c: "#991b1b", d: "Fourgon Dévidoir Grande Puissance (pompe + 2 000 m de tuyaux grand débit)", cat: "fire" },
    CLOG:     { n: "CLOG",    c: "#b91c1c", d: "Camion Logistique SDIS (réapprovisionnement lourd sur interventions d'envergure)", cat: "fire" },
    VLOG:     { n: "VLOG",    c: "#dc2626", d: "Véhicule Logistique SDIS (ravitaillement matériel & soutien opérationnel)", cat: "fire" },
    COGEFFO:  { n: "COGEFFO", c: "#b45309", d: "Véhicule Commando Génie Feux de Forêts (abattage, débroussaillage & pare-feu)", cat: "fire" },
    VFT:      { n: "VFT",     c: "#ea580c", d: "Véhicule Feu Tactique (contre-feux et brûlages dirigés anti-propagation)", cat: "fire" },
    MAH:      { n: "MAH",     c: "#84cc16", d: "Moyen d'Accès en Hauteur SSLIA (rampe d'évacuation d'urgence aéronefs)", cat: "fire" },
    VIML:     { n: "VIML",    c: "#84cc16", d: "Véhicule d'Intervention Mousse Léger SSLIA (attaque rapide aéroportuaire)", cat: "fire" },
    VLCM:     { n: "VLCM",    c: "#84cc16", d: "Véhicule de Liaison Chef de Manœuvre SSLIA (commandement feux d'aéronefs)", cat: "fire" },
    VARE:     { n: "VARE",    c: "#dc2626", d: "Véhicule Assistance Respiratoire & Éclairage (recharge ARI, ventilation & projecteurs)", cat: "fire" },
    VAT:      { n: "VAT",     c: "#64748b", d: "Véhicule d'Assistance Technique Atelier (dépannage & réparation des engins sur zone)", cat: "fire" },
    VBAL:     { n: "VBAL",    c: "#f59e0b", d: "Véhicule de Balisage et Signalisation SDIS (sécurisation lourde sur voies rapides)", cat: "fire" },
    VEC:      { n: "VEC",     c: "#a16207", d: "Véhicule Équipe Cynotechnique SDIS (recherche de personnes disparues & décombres)", cat: "fire" },
    VELD:     { n: "VELD",    c: "#475569", d: "Véhicule d'Exploration Longue Durée (reconnaissance tunnels & parkings sous ARI circuit fermé)", cat: "fire" },
    VIMP:     { n: "VIMP",    c: "#dc2626", d: "Véhicule d'Intervention en Milieu Périlleux (sauvetage sur cordes GRIMP)", cat: "fire" },
    VLCG:     { n: "VLCG",    c: "#c8102e", d: "Véhicule de Liaison Chef de Groupe (commandement d'un groupe d'engins SDIS)", cat: "fire" },
    VLTT_SP:  { n: "VLTT SP", c: "#dc2626", d: "Véhicule de Liaison Tout-Terrain SDIS 4x4 (reconnaissance pistes & renfort équipage)", cat: "fire" },
    VLRV:     { n: "VLRV",    c: "#16a34a", d: "Véhicule Léger Radio Vétérinaire SDIS (soins vétérinaires d'urgence sur animaux)", cat: "fire" },
    VRM:      { n: "VRM",     c: "#dc2626", d: "Véhicule Radio Médicalisé SSSM (médecin pompier : stabilisation & médicalisation)", cat: "fire" },
    VNOVI:    { n: "V-NOVI",  c: "#0ea5e9", d: "Véhicule Nombreuses Victimes SDIS (PMA mobile, oxygénothérapie & lots triage)", cat: "fire" },
    VPCEG:    { n: "VPCEG",   c: "#b91c1c", d: "Véhicule Porte-Cellule Grue (dépose de cellules & manutention lourde par grue)", cat: "fire" },
    VSAT:     { n: "VSAT",    c: "#7c3aed", d: "Véhicule Satellite SDIS (liaison satellite de commandement en zone blanche)", cat: "fire" },
    VSI:      { n: "VSI",     c: "#dc2626", d: "Véhicule de Soutien aux Intervenants (ravitaillement & repos équipages SSSM)", cat: "fire" },
    VSN:      { n: "VSN",     c: "#0284c7", d: "Véhicule de Secours Nautiques (sauvetage aquatique & traction embarcations)", cat: "fire" },
    VSRL:     { n: "VSRL",    c: "#ef4444", d: "Véhicule de Secours Routier Léger (désincarcération rapide & balisage léger)", cat: "fire" },
    VSRS:     { n: "VSRS",    c: "#991b1b", d: "Véhicule de Secours Routier Super (désincarcération lourde PL, bus & trains)", cat: "fire" },
    CE_COGEFFO:{ n: "CeCOGEFFO", c: "#b45309", d: "Cellule Commando Génie Feux de Forêts (matériel forestage, brûlage & pare-feu)", cat: "fire", isTrailer: true },
    CE_EMB:   { n: "CeEMB",   c: "#0284c7", d: "Cellule Embarcations (lot multi-barques pour inondations & crues majeures)", cat: "fire", isTrailer: true },
    DEV_BAL:  { n: "DEV BAL", c: "#f59e0b", d: "Dévidoir de Balisage remorquable (jusqu'à 10 balisages routiers d'urgence)", cat: "fire", isTrailer: true },
    REX:      { n: "REX",     c: "#b91c1c", d: "Robot Extincteur remorquable (robot Colossus téléopéré pour grands sinistres)", cat: "fire", isTrailer: true },
    R_SAT:    { n: "Rem. SAT",c: "#7c3aed", d: "Remorque Satellite SDIS (couverture télécom satellite en zone sans réseau)", cat: "fire", isTrailer: true },
    ULS:      { n: "ULS",     c: "#dc2626", d: "Unité Légère de Secours sur remorque (buggy/UTV tout-terrain & montagne)", cat: "fire", isTrailer: true },
    TRACTO:   { n: "TRACTO",  c: "#f59e0b", d: "Tracto-niveleur Sécurité Civile (ouverture de pistes forestières & pare-feu)", cat: "fire" },
    UFR:      { n: "UFR",     c: "#f59e0b", d: "Unité de Fabrication de Retardant Sécurité Civile (alimentation retardant FDF)", cat: "fire" },
    VDIP:     { n: "VDIP",    c: "#eab308", d: "Véhicule de Détection, Identification & Prélèvement Sécurité Civile (NRBC)", cat: "fire" },
    VTMR:     { n: "VTMR",    c: "#f59e0b", d: "Véhicule Transport Marchandises & Ravitaillement Sécurité Civile (logistique)", cat: "fire" },
    CG:       { n: "CG FDO",  c: "#1e3a8a", d: "Commandement de Groupement FDO (Capitaine Gend. / Commandant Police)", cat: "security" },
    CO:       { n: "CO FDO",  c: "#0f172a", d: "Commandement d'Opération FDO (Commandant Gend. / Commissaire Police)", cat: "security" },
    CU:       { n: "CU FDO",  c: "#1d4ed8", d: "Commandement d'Unité FDO (Lieutenant Gend. / Capitaine Police)", cat: "security" },
    TC_PN:    { n: "TC PN",   c: "#2563eb", d: "Terminal Car de Police Nationale (fourgon patrouille, conflits & balisage)", cat: "security" },
    TV_PN:    { n: "TV PN",   c: "#3b82f6", d: "Terminal Voiture de Police Nationale (patrouille urbaine & police-secours)", cat: "security" },
    TM_PN:    { n: "TM PN",   c: "#1d4ed8", d: "Terminal Moto de Police Nationale (surveillance axes, escortes & interceptions)", cat: "security" },
    UTIL_GN:  { n: "UTIL GN", c: "#1e3a8a", d: "Utilitaire / Fourgonnette de Gendarmerie Nationale (patrouille & balisage)", cat: "security" },
    VA_INT:   { n: "VA INT",  c: "#111827", d: "Véhicule Armurerie Intervention FDO (réapprovisionnement colonnes d'intervention)", cat: "security" },
    VID:      { n: "VID",     c: "#1e40af", d: "Véhicule d'Intervention Déminage FDO (colis suspects & engins explosifs)", cat: "security" },
    VIS:      { n: "VIS",     c: "#172554", d: "Véhicule d'Investigation Subaquatique FDO (plongeurs enquête & recherches)", cat: "security" },
    VLTT_PN:  { n: "VLTT PN", c: "#2563eb", d: "Véhicule de Liaison Tout-Terrain Police Nationale (recherches & zones difficiles)", cat: "security" },
    VR:       { n: "VR CRS",  c: "#1e3a8a", d: "Véhicule de Reconnaissance CRS (maintien & rétablissement de l'ordre)", cat: "security" },
    VSA:      { n: "VSA FDO", c: "#1e3a8a", d: "Véhicule de Soutien et d'Alimentation FDO (ravitaillement unités mobiles)", cat: "security" },
    R_BP:     { n: "Rem. BP", c: "#1e3a8a", d: "Remorque Barre-Pont CRS / GM (blocage de rue & barriérage manifestations)", cat: "security", isTrailer: true },
    TT_GN:    { n: "TT GN",   c: "#1e3a8a", d: "Terminal Transportable Vélo Gendarmerie (patrouille haute mobilité)", cat: "security", isTrailer: true },
    TT_PN:    { n: "TT PN",   c: "#2563eb", d: "Terminal Transportable Vélo Police Nationale (patrouille urbaine agile)", cat: "security", isTrailer: true },
    VQUAD_GN: { n: "VQUAD GN",c: "#1e3a8a", d: "Quad Gendarmerie PGHM (recherche & sauvetage montagne / hors-piste)", cat: "security", isTrailer: true },
    VQUAD_PN: { n: "VQUAD PN",c: "#2563eb", d: "Quad Police CRS Montagne (recherche & sauvetage montagne / sentiers)", cat: "security", isTrailer: true },
    VSAV_BARI:     { n: "VSAV BARI",     c: "#d32f2f", d: "VSAV Bariatrique SDIS (brancard renforcé grandes charges & relevage assisté)", cat: "fire" },
    VEX:           { n: "VEX",           c: "#b91c1c", d: "Véhicule d'Exhaure SDIS (pompage très grand débit 6 000 L/min sur crues)", cat: "fire" },
    VCH:           { n: "VCH",           c: "#dc2626", d: "Véhicule Chenillé Tout-Terrain SDIS (secours neige, tourbières & marais)", cat: "fire" },
    EPA_42:        { n: "EPA 42m",       c: "#c62828", d: "Échelle Pivotante Automatique 42 m IGH (sauvetages grande hauteur)", cat: "fire" },
    PCC_FDF:       { n: "PCC FDF",       c: "#7c3aed", d: "Poste de Commandement de Colonne Feux de Forêts (état-major tactique FDF)", cat: "fire" },
    VPRO:          { n: "VPRO",          c: "#e11d48", d: "Véhicule Protection / Bâchage & Épuisement après sinistre SDIS", cat: "fire" },
    PELLE_SD:      { n: "PELLE SD",      c: "#b45309", d: "Pelleteuse Sauvetage-Déblaiement USAR (dégagement gravats & éboulements)", cat: "fire" },
    VCOM:          { n: "VCOM",          c: "#6d28d9", d: "Véhicule Transmissions / Relais Radio Tactique SDIS (couverture crise)", cat: "fire" },
    SMUR_PED:      { n: "SMUR PÉD",      c: "#0284c7", d: "SMUR Pédiatrique & Néonatal (couveuse de transport & réanimation enfant)", cat: "health" },
    SMUR_MOTO:     { n: "SMUR MOTO",     c: "#0ea5e9", d: "Moto Médicalisée SAMU (projection urgentiste rapide en trafic saturé)", cat: "health" },
    VPSP:          { n: "VPSP",          c: "#f97316", d: "VPSP Protection Civile / Croix-Rouge (secours événementiel & renfort SUAP)", cat: "health" },
    UMM:           { n: "UMM",           c: "#0369a1", d: "Unité Médicale Mobile / Poste Chirurgical Avancé (chirurgie & triage lourd)", cat: "health" },
    V_EFS:         { n: "EFS SANG",      c: "#dc2626", d: "Véhicule Établissement Français du Sang (acheminement urgence sang & plasma)", cat: "health" },
    CENTAURE:      { n: "CENTAURE",      c: "#1e3a8a", d: "Véhicule Blindé Polyvalent Centaure Gendarmerie (maintien de l'ordre & barricades)", cat: "security" },
    CANON_EAU:     { n: "CANON EAU PN",  c: "#1d4ed8", d: "Engin Lanceur d'Eau lourd Police Nationale / CRS (dispersion émeutes)", cat: "security" },
    DOUANE:        { n: "DOUANES",       c: "#15803d", d: "Patrouille des Douanes Françaises (contrôle frontières, fret & trafics)", cat: "security" },
    SENTINELLE:    { n: "SENTINELLE",    c: "#4d7c0f", d: "Patrouille Militaire Opération Sentinelle (sécurisation sites sensibles)", cat: "security" },
    POL_EQUESTRE:  { n: "POL. ÉQUESTRE", c: "#0f766e", d: "Brigade Équestre FDO (patrouille parcs, massifs & gestion foules)", cat: "security" },
    VOITURE_RADAR: { n: "VOITURE RADAR", c: "#2563eb", d: "Voiture-Radar ETM banalisée FDO (contrôle vitesse & prévention routière)", cat: "security" },
    V_CYNO_EXPLO:  { n: "CYNO EXPLO",    c: "#1e40af", d: "Véhicule Cynophile Détection Explosifs FDO (levée de doute NEDEX)", cat: "security" },
    ABEILLE:       { n: "ABEILLE",       c: "#0369a1", d: "Remorqueur Haute Mer / Assistance Abeille (remorquage navires & lutte mer)", cat: "fire" },
    JET_SKI_SAUV:  { n: "JET-SKI SAUV",  c: "#ea580c", d: "Jet-Ski / Scooter de Sauvetage Côtière (extraction bande des 300 m)", cat: "fire" },
    AEROGLISSEUR:  { n: "AÉROGLISSEUR",  c: "#0284c7", d: "Aéroglisseur de Secours (intervention vasières, glaces & zones inondées)", cat: "fire" },
    CAIMAN_MN:     { n: "CAÏMAN MN",     c: "#1e3a8a", d: "Hélicoptère Caïman Marine Nationale NH90 (sauvetage hauturier & treuillage)", cat: "fire" },
    AVION_RECON:   { n: "AVION SURMAR",  c: "#0284c7", d: "Avion Reconnaissance Maritime Surmar (repérage naufrages & nappes polluantes)", cat: "fire" },
    DEP_PL:        { n: "DÉPANNEUSE PL", c: "#d97706", d: "Dépanneuse Poids Lourds Lourde (remorquage semi-remorques & autocars)", cat: "services" },
    SNCF_INFRA:    { n: "SNCF RÉSEAU",   c: "#0f766e", d: "Véhicule Rail-Route / Caténaire SNCF Réseau (coupure & sécurisation voies)", cat: "services" },
    FOURRIERE:     { n: "FOURRIÈRE",     c: "#f59e0b", d: "Camion Plateau Fourrière (enlèvement véhicules gênants & épaves)", cat: "services" },
    ELAGUEUSE:     { n: "ÉLAGUEUSE",     c: "#65a30d", d: "Camion Élagage & Nacelle Forestière (dégagement arbres lourds & branches)", cat: "services" },
    GROUPE_ELEC:   { n: "GROUPE ÉLEC",   c: "#0891b2", d: "Camion Groupe Électrogène Secours (alimentation électrique hôpitaux & PMA)", cat: "services" },
    FOURGON_ANIM:  { n: "CAPTURE ANIM.", c: "#b45309", d: "Fourgon Capture Animale / Faune Sauvage (contention sangliers, bétail & reptiles)", cat: "services" },
    VMA:           { n: "VMA PANTHER",   c: "#dc2626", d: "Véhicule Mousse Aéroportuaire lourd Panther 12 000 L (crashs & hydrocarbures)", cat: "fire" },
    CHENILLETTE:   { n: "CHENILLETTE",   c: "#b91c1c", d: "Chenillette tout-terrain Neige & Avalanche haute montagne SDIS", cat: "fire" },
    EPC:           { n: "EPC 32m",       c: "#c62828", d: "Échelle Pivotante Combinée 32 m à nacelle articulée (sauvetage façade)", cat: "fire" },
    V_POMP_GD:     { n: "POMPE GD",      c: "#b91c1c", d: "Camion Moto-Pompe Grand Débit 10 000 L/min (crues & feux industriels)", cat: "fire" },
    BERCE_CARB:    { n: "BERCE CARB",    c: "#ea580c", d: "Camion / Berce Avitailleur Carburant de crise (groupes électrogènes & FDF)", cat: "fire" },
    UMDH:          { n: "UMDH NRBC",     c: "#eab308", d: "Unité Mobile de Décontamination Hospitalière (sas massif SAU/CHU SEVESO)", cat: "health" },
    AR_NEO:        { n: "AR NÉO",        c: "#0284c7", d: "Ambulance de Réanimation Néonatale / Couveuse CHU (transferts urgents)", cat: "health" },
    AVION_EVASAN:  { n: "AVION EVASAN",  c: "#0ea5e9", d: "Avion Sanitaire EVASAN longue distance (évacuations inter-régionales)", cat: "health" },
    SUGE:          { n: "SUGE SNCF",     c: "#1e3a8a", d: "Sûreté Ferroviaire SNCF (patrouilles gares, trains & incidents réseau ferré)", cat: "security" },
    V_SONAR:       { n: "VED. SONAR",    c: "#1d4ed8", d: "Vedette Sonar / Recherche Subaquatique Gendarmerie (épaves & victimes immergées)", cat: "security" },
    TMA:           { n: "FOURGON TMA",   c: "#f59e0b", d: "Fourgon DIR / Autoroute avec Atténuateur de Chocs (balisage rapide carambolages)", cat: "services" },
    CITERNE_EAU_POTABLE: { n: "CITERNE EAU", c: "#0891b2", d: "Citerne Mobile d'Eau Potable Collectivités (secours coupure réseau & sinistrés)", cat: "services" }
  });
  const AIR = ["HELISMUR", "DRAGON", "HELIGEND", "CANADAIR", "DASH", "HBE", "ABE", "CAIMAN_MN", "AVION_RECON", "AVION_EVASAN"];
  const SEA = ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"];
  window.AIR_TYPES = AIR;
  window.SEA_TYPES = SEA;

  // ---------- 3. Engins supplémentaires et renforts des départements voisins ----------
  if (typeof buildUnits === "function") {
    const orig = buildUnits;
    window.buildUnits = function(){
      const list = orig.apply(this, arguments);
      let id = list.reduce((m, u) => Math.max(m, u.id || 0), 0) + 1;
      const isCalv = !(typeof IS_GEN_DEPT !== "undefined" && IS_GEN_DEPT);
      const chefRaw = String((window.DEPT && DEPT.chefLieu) || (isCalv ? "Caen" : "Préfecture")).trim();
      const chef = chefRaw.toUpperCase();
      const normKey = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const chefNorm = normKey(chefRaw);
      const centre = (window.DEPT && DEPT.centre_carte) || [49.1829, -0.3707];
      const distSqToCentre = u => {
        const p = u && Array.isArray(u.homePos) ? u.homePos : null;
        if (!p) return 1e9;
        return Math.pow(p[0] - centre[0], 2) + Math.pow(p[1] - centre[1], 2);
      };
      const isAtChef = u => {
        if (!u) return false;
        const hay = normKey((u.st || "") + " " + (u.name || ""));
        return !!chefNorm && hay.includes(chefNorm);
      };
      const pickChefUnit = (pred, extraPref) => {
        const cands = list.filter(u => u && !u.renfort && pred(u));
        if (!cands.length) return null;
        if (typeof extraPref === "function") {
          const bestExtra = cands.filter(u => isAtChef(u) && extraPref(u)).sort((a, b) => distSqToCentre(a) - distSqToCentre(b))[0];
          if (bestExtra) return bestExtra;
        }
        const atChef = cands.filter(isAtChef).sort((a, b) => distSqToCentre(a) - distSqToCentre(b))[0];
        if (atChef) return atChef;
        if (typeof extraPref === "function") {
          const prefAny = cands.filter(extraPref).sort((a, b) => distSqToCentre(a) - distSqToCentre(b))[0];
          if (prefAny) return prefAny;
        }
        return cands.sort((a, b) => distSqToCentre(a) - distSqToCentre(b))[0];
      };
      const csp = pickChefUnit(u => /^CSP/i.test(u.st || ""), u => /couvrechef|principal|centre/i.test(u.st || ""))
        || pickChefUnit(u => u.t === "VSAV" || u.t === "FPT");
      const pol = pickChefUnit(u => u.t === "POLICE", u => /h[ôo]tel de police|commissariat/i.test(u.st || "")) || csp;
      const gnd = pickChefUnit(u => u.t === "GEND", u => /psig|bmo|groupement|compagnie/i.test(u.st || "")) || csp;
      const smur = pickChefUnit(u => u.t === "SMUR", u => /chu|samu/i.test(u.st || ""))
        || pickChefUnit(u => u.t === "UMH", u => /chu|samu/i.test(u.st || ""))
        || csp;
      const enedis = pickChefUnit(u => u.t === "ENEDIS") || csp;
      const pos = u => (u && u.homePos ? u.homePos.slice() : centre.slice());
      const add = (t, name, st, p, extra) => list.push(Object.assign({ id: id++, t, stId: st, st, name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null, extra: true }, extra || {}));

      // Moyens spécialisés du département
      add("CYNO", "CYNO SDIS " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("GRIMP", "GRIMP " + chef, csp ? csp.st : "SDIS", pos(csp));
      if (!list.some(u => u.t === "SAV")) add("SAV", "SAV PLONGEURS " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("CYNOFDO", "CYNO GEND " + chef, gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("CYNOFDO", "CYNO POLICE " + chef, pol ? pol.st : "Police", pos(pol));
      add("MOTOPN", "MOTO POLICE " + chef + " 1", pol ? pol.st : "Police", pos(pol));
      add("MOTOPN", "MOTO POLICE " + chef + " 2", pol ? pol.st : "Police", pos(pol));
      add("MOTO", "MOTO GEND EDSR " + chef + " 1", gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("MOTO", "MOTO GEND EDSR " + chef + " 2", gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("HELISMUR", "HÉLICO SMUR " + chef, smur ? smur.st : "SAMU", pos(smur), { air: true });
      add("HELIGEND", "HÉLICO GENDARMERIE", "Section aérienne gendarmerie", isCalv ? [49.1733, -0.4500] : pos(gnd), { air: true });
      add("DRAGON", isCalv ? "DRAGON 50 (Granville)" : "DRAGON Sécurité civile", isCalv ? "Base hélicoptères Sécurité civile Granville" : "Sécurité civile", isCalv ? [48.8380, -1.5640] : [centre[0] + 0.35, centre[1] - 0.6], { air: true });
      add("GIGN", "GIGN (antenne régionale)", "Antenne GIGN", pos(gnd));
      add("RAID", "RAID (antenne régionale)", "Antenne RAID", pos(pol));
      add("DEMIN", "DÉMINEURS SÉCURITÉ CIVILE", "Centre de déminage", pos(csp));
      add("VRI", "VRI EDSR " + chef, gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("PSIG", "PSIG " + chef, gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("VSR", "VSR " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("FPTL", "FPTL " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("CCFS", "CCFS 8000 SDIS " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("FMOGP", "FMOGP SDIS " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("CCI", "CCI SDIS " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("CDHR", "CDHR SDIS " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("FPTSR_RR", "FPTSR RAIL-ROUTE " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("VSAVHR", "VSAV HORS-ROUTE " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("VTUBAL", "VTU BALISAGE " + chef, csp ? csp.st : "SDIS", pos(csp));
      add("ELE", "ELE POLICE " + chef, pol ? pol.st : "Police", pos(pol));
      add("VBMO", "VBMO GEND MOBILE " + chef, gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("VMO", "VMO GEND MOBILE " + chef, gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("TPI", "TPI POLICE " + chef, pol ? pol.st : "Police", pos(pol));
      add("NEGO", "NÉGOCIATEUR POLICE " + chef, pol ? pol.st : "Police", pos(pol));
      add("NEGO", "NÉGOCIATEUR GEND " + chef, gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("VLTT", "VLTT GEND " + chef, gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("VLTP", "VLTP INTERVENTION " + chef, pol ? pol.st : "Police", pos(pol));
      add("OPJ", "VL OPJ POLICE " + chef, pol ? pol.st : "Police", pos(pol));
      add("OPJ", "VL OPJ GEND " + chef, gnd ? gnd.st : "Gendarmerie", pos(gnd));
      add("MOBILAB", "MOBILAB PTS " + chef, pol ? pol.st : "Police", pos(pol));
      add("UMH", "UMH SAMU " + chef, smur ? smur.st : "SAMU", pos(smur));
      add("PCM", "PCM SAMU " + chef, smur ? smur.st : "SAMU", pos(smur));
      add("CUMP", "CUMP SAMU " + chef, smur ? smur.st : "SAMU", pos(smur));
      add("VLDSM", "VL DSM SAMU " + chef, smur ? smur.st : "SAMU", pos(smur));
      add("NACELLE", "NACELLE ENEDIS " + chef, enedis ? enedis.st : "ENEDIS", pos(enedis));
      add("PF", "POMPES FUNÈBRES IML " + chef + " 1", "Service Mortuaire / IML " + chef, pos(smur));
      add("PF", "POMPES FUNÈBRES IML " + chef + " 2", "Service Mortuaire / IML " + chef, pos(smur));

      // Viabilité hivernale, balayage mécanique, hydrocurage & dépollution chaussée
      const dirs = list.filter(u => u.t === "DIRNO" || u.t === "DIR");
      const dir1 = pickChefUnit(u => u.t === "DIRNO" || u.t === "DIR") || dirs[0] || csp;
      const dir2 = dirs.find(u => u !== dir1) || list.find(u => u.t === "DEP" && u !== dir1) || dir1;
      const eau1 = pickChefUnit(u => u.t === "EAU") || dir1;
      const d1City = String((dir1 && dir1.st) || chef).replace(/Centre\s*(routier\s*)?(DIRNO|DIR)\s*/i, "").trim().toUpperCase() || chef;
      const d2City = String((dir2 && dir2.st) || chef).replace(/Centre\s*(routier\s*)?(DIRNO|DIR|Dépannage)\s*/i, "").trim().toUpperCase() || chef;
      const e1City = String((eau1 && eau1.st) || chef).replace(/Service des Eaux\s*/i, "").trim().toUpperCase() || chef;
      if (!list.some(u => u.t === "SALEUSE")) add("SALEUSE", "SALEUSE DIR " + d1City + " 1", dir1 ? dir1.st : "Centre routier DIR " + chef, pos(dir1));
      if (dir2 && dir2 !== dir1 && list.filter(u => u.t === "SALEUSE").length < 2) add("SALEUSE", "SALEUSE DIR " + d2City + " 2", dir2.st, pos(dir2));
      if (!list.some(u => u.t === "DENEIG")) add("DENEIG", "CHASSE-NEIGE DIR " + d1City + " 1", dir1 ? dir1.st : "Centre routier DIR " + chef, pos(dir1));
      if (dir2 && dir2 !== dir1 && list.filter(u => u.t === "DENEIG").length < 2) add("DENEIG", "CHASSE-NEIGE DIR " + d2City + " 2", dir2.st, pos(dir2));
      if (!list.some(u => u.t === "BALAY")) add("BALAY", "BALAYEUSE VOIRIE " + chef + " 1", dir1 ? dir1.st : "Voirie " + chef, pos(dir1));
      if (!list.some(u => u.t === "HYDROC")) add("HYDROC", "HYDROCUREUSE " + e1City + " 1", eau1 ? eau1.st : "Service des Eaux " + chef, pos(eau1));
      if (!list.some(u => u.t === "VDEP")) add("VDEP", "DÉPOLLUTION CHAUSSÉE " + d1City + " 1", dir1 ? dir1.st : "Centre routier DIR " + chef, pos(dir1));
      if (!list.some(u => u.t === "GRUE")) add("GRUE", "GRUE LEVAGE " + d1City + " 1", dir1 ? dir1.st : "Centre routier DIR " + chef, pos(dir1));
      if (dir2 && dir2 !== dir1 && list.filter(u => u.t === "GRUE").length < 2) add("GRUE", "GRUE LEVAGE " + d2City + " 2", dir2.st, pos(dir2));

      const isCoastal = (typeof IS_COASTAL_DEPT !== "undefined") ? IS_COASTAL_DEPT : isCalv;

      // Dotation v4.7 (16 véhicules de départ ; les 15 spécialisés restent exclusivement en Boutique)
      if (!isCalv) {
        const dep1 = list.find(u => u.t === "DEP") || dir1;
        const ene1 = pickChefUnit(u => u.t === "ENEDIS") || dir1;
        const snsm = list.find(u => u.t === "SNSM") || null;
        if (!list.some(u => u.t === "VSAV_BARI")) add("VSAV_BARI", "VSAV BARIATRIQUE " + chef + " 1", csp ? csp.st : "CSP " + chef, pos(csp));
        if (!list.some(u => u.t === "VPRO")) add("VPRO", "VPRO PROTECTION " + chef + " 1", csp ? csp.st : "CSP " + chef, pos(csp));
        if (!list.some(u => u.t === "SMUR_PED")) add("SMUR_PED", "SMUR PÉDIATRIQUE " + chef, smur ? smur.st : "SAMU " + chef, pos(smur));
        if (!list.some(u => u.t === "SMUR_MOTO")) add("SMUR_MOTO", "SMUR MOTO " + chef + " 1", smur ? smur.st : "SAMU " + chef, pos(smur));
        if (!list.some(u => u.t === "VPSP")) add("VPSP", "VPSP PROTECTION CIVILE " + chef + " 1", smur ? smur.st : "SAMU " + chef, pos(smur));
        if (!list.some(u => u.t === "DOUANE")) add("DOUANE", "DOUANES " + chef + " 1", pol ? pol.st : "Police " + chef, pos(pol));
        if (!list.some(u => u.t === "SENTINELLE")) add("SENTINELLE", "PATROUILLE SENTINELLE " + chef + " 1", pol ? pol.st : "Police " + chef, pos(pol));
        if (!list.some(u => u.t === "VOITURE_RADAR")) add("VOITURE_RADAR", "VOITURE RADAR ETM " + chef + " 1", gnd ? gnd.st : "Gendarmerie " + chef, pos(gnd));
        if (!list.some(u => u.t === "V_CYNO_EXPLO")) add("V_CYNO_EXPLO", "CYNO EXPLOSIFS " + chef + " 1", pol ? pol.st : "Police " + chef, pos(pol));
        if (isCoastal && !list.some(u => u.t === "JET_SKI_SAUV")) add("JET_SKI_SAUV", "JET-SKI SAUVETAGE " + chef + " 1", (snsm && snsm.st) || ("Base Nautique " + chef), snsm ? pos(snsm) : pos(csp), { sea: true });
        if (!list.some(u => u.t === "DEP_PL")) add("DEP_PL", "DÉPANNEUSE PL " + chef + " 1", dep1 ? dep1.st : "Dépannage " + chef, pos(dep1));
        if (!list.some(u => u.t === "SNCF_INFRA")) add("SNCF_INFRA", "SNCF RÉSEAU " + chef + " 1", dir1 ? dir1.st : "Centre routier DIR " + chef, pos(dir1));
        if (!list.some(u => u.t === "FOURRIERE")) add("FOURRIERE", "FOURRIÈRE " + chef + " 1", dep1 ? dep1.st : "Dépannage " + chef, pos(dep1));
        if (!list.some(u => u.t === "ELAGUEUSE")) add("ELAGUEUSE", "ÉLAGUEUSE VOIRIE " + chef + " 1", dir1 ? dir1.st : "Voirie " + chef, pos(dir1));
        if (!list.some(u => u.t === "GROUPE_ELEC")) add("GROUPE_ELEC", "GROUPE ÉLECTROGÈNE " + chef + " 1", ene1 ? ene1.st : "ENEDIS " + chef, pos(ene1));
        if (!list.some(u => u.t === "FOURGON_ANIM")) add("FOURGON_ANIM", "CAPTURE ANIMALE " + chef + " 1", dir1 ? dir1.st : "Voirie " + chef, pos(dir1));
        if (!list.some(u => u.t === "EPC")) add("EPC", "EPC 32M " + chef + " 1", csp ? csp.st : "CSP " + chef, pos(csp));
        if (!list.some(u => u.t === "AR_NEO")) add("AR_NEO", "AR NÉONATALE " + chef + " 1", smur ? smur.st : "SAMU " + chef, pos(smur));
        if (!list.some(u => u.t === "SUGE")) add("SUGE", "SUGE SNCF " + chef + " 1", pol ? pol.st : "Police " + chef, pos(pol));
        if (isCoastal && !list.some(u => u.t === "V_SONAR")) add("V_SONAR", "VEDETTE SONAR " + chef + " 1", (snsm && snsm.st) || ("Base Nautique " + chef), snsm ? pos(snsm) : pos(gnd), { sea: true });
        else if (!isCoastal && !list.some(u => u.t === "V_SONAR")) add("V_SONAR", "VEDETTE SONAR FLUVIALE " + chef, "Brigade Fluviale " + chef, pos(gnd), { sea: true });
        if (!list.some(u => u.t === "TMA")) add("TMA", "FOURGON TMA " + chef + " 1", dir1 ? dir1.st : "Centre routier DIR " + chef, pos(dir1));
        if (!list.some(u => u.t === "CITERNE_EAU_POTABLE")) add("CITERNE_EAU_POTABLE", "CITERNE EAU POTABLE " + chef + " 1", eau1 ? eau1.st : "Service des Eaux " + chef, pos(eau1));
      }

      // Police Municipale dans les départements générés (si absente des données pré-générées)
      if (!isCalv && !list.some(u => u.t === "PM")) {
        const pmCities = [];
        const seenTown = new Set();
        const pushTown = (town, p) => {
          const clean = String(town || "").trim();
          if (!clean || !Array.isArray(p) || p.length < 2 || seenTown.has(clean.toLowerCase())) return;
          seenTown.add(clean.toLowerCase());
          pmCities.push({ town: clean, pos: [+(p[0] + 0.0011).toFixed(5), +(p[1] - 0.0013).toFixed(5)] });
        };
        const chefName = (window.DEPT && DEPT.chefLieu) || "";
        if (chefName && typeof COMMUNES !== "undefined" && COMMUNES[chefName]) pushTown(chefName, COMMUNES[chefName]);
        // Prioriser les communes dotées d'un CSP / Commissariat / CIS principal
        if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
          ALL_STATIONS.forEach(s => {
            if (pmCities.length >= 8 || !s || !Array.isArray(s.pos)) return;
            if (s.type === "police" || s.type === "csp" || s.type === "gend") pushTown(s.city, s.pos);
          });
        }
        if (typeof REAL_COMMUNES !== "undefined" && Array.isArray(REAL_COMMUNES)) {
          REAL_COMMUNES.forEach(cName => {
            if (pmCities.length >= 8) return;
            if (typeof COMMUNES !== "undefined" && COMMUNES[cName]) pushTown(cName, COMMUNES[cName]);
          });
        }
        pmCities.forEach((entry, idx) => {
          const stName = "Police Municipale " + entry.town;
          if (typeof EXTRA_STATIONS !== "undefined" && !EXTRA_STATIONS[stName]) EXTRA_STATIONS[stName] = entry.pos.slice();
          if (typeof COMMUNES !== "undefined" && !COMMUNES[stName]) COMMUNES[stName] = entry.pos.slice();
          if (typeof ALL_STATIONS !== "undefined" && !ALL_STATIONS.some(s => s.name === stName)) {
            ALL_STATIONS.push({ id: "ex_pm_" + idx, rawId: stName, name: stName, city: entry.town, pos: entry.pos.slice(), cat: "police", type: "pm" });
          }
          add("PM", "PM " + entry.town.toUpperCase() + " 1", stName, entry.pos);
          if (idx === 0) add("PM", "PM " + entry.town.toUpperCase() + " 2", stName, entry.pos);
        });
      }

      // Moyens maritimes & nautiques (mer, ports, estuaires, lacs & rivières)
      const regNauticStation = (id, name, city, p, cat, type) => {
        if (typeof EXTRA_STATIONS !== "undefined" && !EXTRA_STATIONS[name]) EXTRA_STATIONS[name] = p.slice();
        if (typeof COMMUNES !== "undefined" && !COMMUNES[name]) COMMUNES[name] = p.slice();
        if (typeof ALL_STATIONS !== "undefined" && !ALL_STATIONS.some(s => s.name === name)) {
          ALL_STATIONS.push({ id, rawId: name, name, city, pos: p.slice(), cat, type });
        }
      };

      if (isCalv) {
        // Flotte maritime côtière du Calvados (SNSM, GMAR, POLMAR, Bateau-Pompe, Vedettes SMUR)
        add("SNSM", "SNSM OUISTREHAM (SNS 091)", "Station SNSM Ouistreham", [49.28130, -0.24926], { sea: true });
        add("SNSM", "SNSM COURSEULLES (SNS 259)", "Station SNSM Courseulles-sur-Mer", [49.33527, -0.46129], { sea: true });
        add("SNSM", "SNSM PORT-EN-BESSIN", "Station SNSM Port-en-Bessin", [49.34923, -0.75663], { sea: true });
        add("SNSM", "SNSM GRANDCAMP (SNS 266)", "Station SNSM Grandcamp-Maisy", [49.38869, -1.04821], { sea: true });
        add("SNSM", "SNSM DIVES-SUR-MER (SNS 283)", "Station SNSM Dives-sur-Mer", [49.29403, -0.09409], { sea: true });
        add("SNSM", "SNSM TROUVILLE-DEAUVILLE (SNS 264)", "Station SNSM Trouville-Deauville", [49.36426, 0.07847], { sea: true });
        add("SNSM", "SNSM HONFLEUR (SNS 131)", "Station SNSM Honfleur", [49.42661, 0.23313], { sea: true });

        add("GMAR", "VEDETTE GMAR OUISTREHAM (BSL CAEN)", "Gendarmerie Maritime Ouistreham (BSL Caen)", [49.28794, -0.24824], { sea: true });
        add("GMAR", "VEDETTE GMAR PORT-EN-BESSIN", "Gendarmerie Maritime Port-en-Bessin", [49.34998, -0.75602], { sea: true });
        add("GMAR", "VEDETTE GMAR HONFLEUR", "Gendarmerie Maritime Honfleur", [49.42778, 0.23283], { sea: true });

        // Navires POLMAR (Anti-pollution hydrocarbures & NRBC maritime/fluvial)
        add("POLMAR", "NAVIRE POLMAR HONFLEUR (ESTUAIRE SEINE)", "Base Maritime POLMAR Honfleur", [49.42420, 0.23580], { sea: true });
        add("POLMAR", "NAVIRE POLMAR OUISTREHAM", "Base Maritime POLMAR Ouistreham", [49.28450, -0.24720], { sea: true });
        add("POLMAR", "NAVIRE POLMAR PORT-EN-BESSIN", "Base Maritime POLMAR Port-en-Bessin", [49.34840, -0.75510], { sea: true });

        // Bateaux-Pompes Incendie Maritime & Fluvial (feux de navire, canons eau/mousse & voies d'eau)
        add("BATEAU_POMPE", "BATEAU-POMPE OUISTREHAM 1", "Base Maritime POLMAR Ouistreham", [49.28450, -0.24720], { sea: true });
        add("BATEAU_POMPE", "BATEAU-POMPE HONFLEUR 1", "Base Maritime POLMAR Honfleur", [49.42420, 0.23580], { sea: true });
        add("BATEAU_POMPE", "BATEAU-POMPE COURSEULLES 1", "Station SNSM Courseulles-sur-Mer", [49.33527, -0.46129], { sea: true });

        // Remorqueurs Haute Mer & Assistance Maritime (Abeille)
        add("ABEILLE", "ABEILLE NORMANDIE (OUISTREHAM)", "Base Maritime POLMAR Ouistreham", [49.28450, -0.24720], { sea: true });
        add("ABEILLE", "ABEILLE ESTUAIRE (HONFLEUR)", "Base Maritime POLMAR Honfleur", [49.42420, 0.23580], { sea: true });

        // Vedettes Sanitaires Médicalisées SAMU/SMUR (évacuation & médicalisation mer/estuaire)
        add("VSM", "VEDETTE SMUR OUISTREHAM 1", "Base Maritime SAMU Ouistreham", [49.28290, -0.24860], { sea: true });
        add("VSM", "VEDETTE SMUR HONFLEUR 1", "Base Maritime SAMU Honfleur", [49.42540, 0.23410], { sea: true });
        add("VSM", "VEDETTE SMUR PORT-EN-BESSIN 1", "Base Maritime SAMU Port-en-Bessin", [49.34880, -0.75740], { sea: true });

        // Embarcations Légères de Sauvetage SDIS (lacs, rivières, canaux & littoral)
        add("BLS", "BLS SAV CAEN (CANAL / ORNE)", "Base Nautique SDIS Caen (Canal/Orne)", [49.18460, -0.35320], { sea: true });
        add("BLS", "BLS SAV CLÉCY (ORNE)", "Base Nautique SDIS Clécy (Orne)", [48.91820, -0.48150], { sea: true });
        add("BLS", "BLS SAV PONT-L'ÉVÊQUE (LAC)", "Base Nautique SDIS Pont-l'Évêque (Lac)", [49.27920, 0.19040], { sea: true });
        add("BLS", "BLS SAV VIRE (LAC DE LA DATHÉE)", "Base Nautique SDIS Vire (Lac de la Dathée)", [48.81350, -0.96280], { sea: true });
        add("BLS", "BLS SAV DIVES-CABOURG", "Station SNSM Dives-sur-Mer", [49.29403, -0.09409], { sea: true });
        add("BLS", "BLS SAV OUISTREHAM", "Station SNSM Ouistreham", [49.28130, -0.24926], { sea: true });

        // Brigades Fluviales / Nautiques FDO (police des lacs, rivières & canaux)
        add("BFL", "BRIGADE FLUVIALE CAEN (ORNE)", "Brigade Fluviale Caen (Orne)", [49.18180, -0.35210], { sea: true });
        add("BFL", "BRIGADE FLUVIALE PONT-L'ÉVÊQUE", "Brigade Fluviale Pont-l'Évêque (Lac)", [49.27750, 0.19320], { sea: true });
        add("BFL", "BRIGADE FLUVIALE CLÉCY", "Brigade Fluviale Clécy (Orne)", [48.91710, -0.48320], { sea: true });
        add("BFL", "BRIGADE FLUVIALE VIRE (LAC DE LA DATHÉE)", "Brigade Fluviale Vire (Lac de la Dathée)", [48.81300, -0.96350], { sea: true });
      } else {
        // Départements générés : moyens maritimes (si côtiers) + flotte fluviale / lacs sur TOUS les départements
        const allWater = (typeof WATER_SPOTS !== "undefined" && Array.isArray(WATER_SPOTS)) ? WATER_SPOTS : [];
        const seaSpots = allWater.filter(w => w && w.type === "mer");
        const inlandSpots = allWater.filter(w => w && w.type !== "mer");
        const coastPts = seaSpots.length ? seaSpots.slice(0, 3) : (typeof MARITIME_SPOTS !== "undefined" ? MARITIME_SPOTS.slice(0, 3) : []);
        const riverPts = inlandSpots.length ? inlandSpots.slice(0, 3) : [{ commune: (window.DEPT && DEPT.chefLieu) || chef, pos: centre.slice() }];

        if (isCoastal) {
          if (!list.some(u => u.t === "SNSM")) {
            coastPts.forEach((sp, idx) => {
              const city = sp.commune || chef;
              const stName = "Station SNSM " + city;
              regNauticStation("ex_snsm_" + idx, stName, city, sp.pos, "fire", "snsm");
              add("SNSM", "SNSM " + city.toUpperCase() + (idx > 0 ? "" : " 1"), stName, sp.pos, { sea: true });
            });
          }
          if (!list.some(u => u.t === "GMAR") && coastPts.length) {
            coastPts.slice(0, 2).forEach((sp, idx) => {
              const city = sp.commune || chef;
              const stName = "Gendarmerie Maritime " + city;
              const pt = [sp.pos[0] + 0.002, sp.pos[1] + 0.002];
              regNauticStation("ex_gmar_" + idx, stName, city, pt, "police", "gmar");
              add("GMAR", "VEDETTE GMAR " + city.toUpperCase(), stName, pt, { sea: true });
            });
          }
        }

        // POLMAR, Bateau-Pompe & Vedette SMUR : sur la côte si côtier, sinon sur le fleuve / grand lac principal
        const heavyPts = (isCoastal && coastPts.length) ? coastPts.slice(0, 2) : riverPts.slice(0, 1);
        heavyPts.forEach((sp, idx) => {
          const city = sp.commune || chef;
          const baseName = (isCoastal ? "Base Maritime POLMAR " : "Base Nautique SDIS ") + city;
          const pt = [+(sp.pos[0] - 0.0012).toFixed(5), +(sp.pos[1] + 0.0015).toFixed(5)];
          regNauticStation("ex_polmar_" + idx, baseName, city, pt, "fire", "nautic");
          if (list.filter(u => u.t === "POLMAR").length < heavyPts.length) {
            add("POLMAR", "NAVIRE POLMAR " + city.toUpperCase(), baseName, pt, { sea: true });
          }
          if (list.filter(u => u.t === "BATEAU_POMPE").length < heavyPts.length) {
            add("BATEAU_POMPE", "BATEAU-POMPE " + city.toUpperCase() + " 1", baseName, pt, { sea: true });
          }
          if (isCoastal && idx === 0 && !list.some(u => u.t === "ABEILLE")) {
            add("ABEILLE", "ABEILLE " + city.toUpperCase() + " 1", baseName, pt, { sea: true });
          }
          const medBase = (isCoastal ? "Base Maritime SAMU " : "Base Nautique SAMU ") + city;
          const medPt = [+(sp.pos[0] + 0.0010).toFixed(5), +(sp.pos[1] - 0.0014).toFixed(5)];
          regNauticStation("ex_vsm_" + idx, medBase, city, medPt, "health", "nautic_med");
          if (list.filter(u => u.t === "VSM").length < heavyPts.length) {
            add("VSM", "VEDETTE SMUR " + city.toUpperCase() + " 1", medBase, medPt, { sea: true });
          }
        });

        // Embarcations Légères BLS (SDIS) & Brigades Fluviales BFL (FDO) sur lacs & rivières de TOUS les départements
        riverPts.slice(0, 2).forEach((sp, idx) => {
          const city = sp.commune || chef;
          const blsBase = "Base Nautique SDIS " + city;
          const blsPt = [+(sp.pos[0] + 0.0008).toFixed(5), +(sp.pos[1] + 0.0010).toFixed(5)];
          regNauticStation("ex_bls_" + idx, blsBase, city, blsPt, "fire", "nautic");
          add("BLS", "BLS SAV " + city.toUpperCase() + (idx > 0 ? "" : " 1"), blsBase, blsPt, { sea: true });

          const bflBase = "Brigade Fluviale " + city;
          const bflPt = [+(sp.pos[0] - 0.0009).toFixed(5), +(sp.pos[1] - 0.0011).toFixed(5)];
          regNauticStation("ex_bfl_" + idx, bflBase, city, bflPt, "police", "bfl");
          add("BFL", "BRIGADE FLUVIALE " + city.toUpperCase(), bflBase, bflPt, { sea: true });
        });
      }

      // Renforts des départements voisins (hors zone, n'apparaissent pas dans les ressources locales)
      let neigh;
      if (isCalv) {
        neigh = [
          { code: "50", nom: "Manche", ville: "Saint-Lô", p: [49.1160, -1.0900] },
          { code: "61", nom: "Orne", ville: "Flers", p: [48.7480, -0.5690] },
          { code: "27", nom: "Eure", ville: "Pont-Audemer", p: [49.3550, 0.5150] }
        ];
      } else {
        const b = (typeof DEPT_EXTRA !== "undefined" && DEPT_EXTRA.bounds) || [[centre[0] - 0.4, centre[1] - 0.6], [centre[0] + 0.4, centre[1] + 0.6]];
        const midLat = (b[0][0] + b[1][0]) / 2, midLon = (b[0][1] + b[1][1]) / 2;
        neigh = [
          { code: "O", nom: "département voisin (ouest)", ville: "ouest", p: [midLat, b[0][1] - 0.15] },
          { code: "S", nom: "département voisin (sud)", ville: "sud", p: [b[0][0] - 0.12, midLon] },
          { code: "E", nom: "département voisin (est)", ville: "est", p: [midLat, b[1][1] + 0.15] }
        ];
      }
      neigh.forEach((n, ni) => {
        const st = "SDIS " + n.code + " · " + n.ville;
        const R = { renfort: true, renfortDept: n.nom };
        ["VSAV", "VSAV", "FPT", "VTU", "CCF"].forEach((t, i, arr) => add(t, t + " SDIS " + n.code + " (" + n.ville.toUpperCase() + ")" + (arr.filter(x => x === t).length > 1 ? " " + (arr.slice(0, i + 1).filter(x => x === t).length) : ""), st, n.p, R));
        add("SMUR", "SMUR " + n.code + " (" + n.ville.toUpperCase() + ")", "SAMU " + n.code, n.p, R);
        add("AMB", "AMB " + n.code + " (" + n.ville.toUpperCase() + ")", "Ambulances " + n.ville, n.p, R);
        add("GEND", "GEND " + n.code + " (" + n.ville.toUpperCase() + ")", "Gendarmerie " + n.ville, n.p, R);
        if (ni < 2) {
          ["SALEUSE", "DENEIG", "BALAY", "HYDROC", "VDEP", "GRUE", "DEP_PL", "ELAGUEUSE", "GROUPE_ELEC", "TMA", "CITERNE_EAU_POTABLE"].forEach(t => add(t, t + " RENFORT " + n.code + " (" + n.ville.toUpperCase() + ")", "Voirie & DIR " + n.code + " · " + n.ville, n.p, R));
        }
        if (ni === 0) {
          ["VSAV_BARI", "VPRO", "EPA_42", "UMM", "CENTAURE", "SNCF_INFRA", "EPC", "AR_NEO", "SUGE"].forEach(t => add(t, t + " RENFORT " + n.code + " (" + n.ville.toUpperCase() + ")", st, n.p, R));
        }
      });
      if (isCalv) {
        add("SNSM", "SNSM CHERBOURG (SNS 068)", "SNSM 50 · Cherbourg-en-Cotentin", [49.6480, -1.6160], { renfort: true, renfortDept: "Manche Maritime", sea: true });
        add("SNSM", "SNSM LE HAVRE (SNS 064)", "SNSM 76 · Port du Havre", [49.4860, 0.0980], { renfort: true, renfortDept: "Seine-Maritime", sea: true });
      }
      return list;
    };
  }

})();
