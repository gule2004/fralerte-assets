// Données opérationnelles réelles du Calvados (Intégration caen-data.js & Services partenaires)
// Services : Pompiers (SDIS 14), SAMU / SMUR (14), Ambulances privées, Police Nationale, Gendarmerie, DIRNO, ENEDIS, GRDF Gaz, Service des Eaux

// Départements générés automatiquement : leurs données arrivent dans DEPT_EXTRA (departements/<code>.js)
const IS_GEN_DEPT = (typeof DEPT_EXTRA !== "undefined");
const COASTAL_DEPTS = new Set(["06","11","13","14","17","2A","2B","22","29","30","33","34","35","40","44","50","56","59","62","64","66","76","80","83","85","971","972","973","974","976"]);
const CURRENT_DEPT_CODE = (!IS_GEN_DEPT) ? "14" : String((typeof DEPT !== "undefined" && DEPT && DEPT.code) || DEPT_EXTRA.code || "");
const IS_COASTAL_DEPT = !IS_GEN_DEPT
  || !!DEPT_EXTRA.coastal
  || COASTAL_DEPTS.has(CURRENT_DEPT_CODE)
  || (Array.isArray(DEPT_EXTRA.waterSpots) && DEPT_EXTRA.waterSpots.some(w => w.type === "mer"))
  || Object.keys(DEPT_EXTRA.extraStations || {}).some(k => /SNSM|Gendarmerie Maritime/i.test(k));
window.IS_COASTAL_DEPT = IS_COASTAL_DEPT;
const COMMUNES = IS_GEN_DEPT ? Object.assign({}, DEPT_EXTRA.communes || {}) : {
  "Caen":[49.1829,-0.3707],"Hérouville-Saint-Clair":[49.2064,-0.3115],"Ifs":[49.1472,-0.3329],
  "Mondeville":[49.1720,-0.3160],"Cormelles-le-Royal":[49.1550,-0.3500],"Colombelles":[49.2030,-0.3000],
  "Blainville-sur-Orne":[49.2270,-0.3000],"Fleury-sur-Orne":[49.1450,-0.3750],"Bretteville-sur-Odon":[49.1670,-0.4120],
  "Lisieux":[49.1457,0.2263],"Bayeux":[49.2764,-0.7021],"Vire":[48.8392,-0.8886],
  "Falaise":[48.8946,-0.1964],"Honfleur":[49.4189,0.2327],"Argences":[49.1445,-0.2060],
  "Mézidon-Canon":[49.0716,-0.0407],"Ouistreham":[49.2776,-0.2587],"Deauville":[49.3573,0.0738],
  "Trouville-sur-Mer":[49.3665,0.0867],"Cabourg":[49.2897,-0.1131],"Dives-sur-Mer":[49.2808,-0.0991],
  "Houlgate":[49.2976,-0.0669],"Villers-sur-Mer":[49.3140,0.0078],"Touques":[49.3434,0.1013],
  "Pont-l'Évêque":[49.2863,0.1757],"Dozulé":[49.2299,-0.0404],"Troarn":[49.1833,-0.1833],
  "Thury-Harcourt":[48.9863,-0.4745],"Villers-Bocage":[49.0813,-0.6542],"Aunay-sur-Odon":[49.0210,-0.6280],
  "Courseulles-sur-Mer":[49.3326,-0.4589],"Creully":[49.3162,-0.5511],"Douvres-la-Délivrande":[49.2930,-0.3800],
  "Condé-en-Normandie":[48.8500,-0.5600],"Condé-sur-Noireau":[48.8541,-0.5491],"Livarot":[49.0035,0.1500],
  "Isigny-sur-Mer":[49.3190,-1.1030],"Grandcamp-Maisy":[49.3844,-1.0387],"Trévières":[49.3079,-0.9050],
  "Le Molay-Littry":[49.2404,-0.8696],"Balleroy":[49.1832,-0.8321],"Saint-Pierre-sur-Dives":[49.0181,-0.0382],
  "Orbec":[49.0216,0.3907],"Moyaux":[49.1846,0.3652],"Cambremer":[49.1526,0.0475],
  "Blangy-le-Château":[49.2496,0.2811],"Périers-en-Auge":[49.2664,-0.0861],"Amfreville":[49.2487,-0.2323],
  "Bretteville-sur-Laize":[49.0495,-0.3217],"Clécy":[48.9155,-0.4807],"Caumont-l'Éventé":[49.1116,-0.8100],
  "Landelles-et-Coupigny":[48.8898,-0.9997],"Le Bény-Bocage":[48.9424,-0.8176],"Pont-d'Ouilly":[48.8741,-0.4087],
  "Potigny":[48.9709,-0.2461],"Saint-Martin-des-Besaces":[49.0112,-0.8550],"Saint-Sever":[48.8415,-1.0458],
  "Vassy":[48.8538,-0.6782],"Villy-Bocage":[49.0933,-0.6437],"Évrecy":[49.1045,-0.4923],
  "Cricqueboeuf":[49.3839,0.1268],"Équemauville":[49.4068,0.2246],
  "Luc-sur-Mer":[49.3144,-0.3556],"Saint-Aubin-sur-Mer":[49.3308,-0.4239],"Lion-sur-Mer":[49.3008,-0.3183],
  "Hermanville-sur-Mer":[49.2883,-0.3133],"Colleville-Montgomery":[49.2742,-0.2986],"Port-en-Bessin-Huppain":[49.3458,-0.7547],
  "Arromanches-les-Bains":[49.3400,-0.6225],"Merville-Franceville-Plage":[49.2783,-0.2017],
  "Giberville":[49.1820,-0.2830],"Annebault":[49.2510,0.0590],"Quetteville":[49.3330,0.3120],
  "Verson":[49.1550,-0.4500],"Tourville-sur-Odon":[49.1410,-0.5010],"Noyers-Bocage":[49.1210,-0.5700],
  "Rots":[49.2080,-0.4780],"Bénouville":[49.2430,-0.2780]
};

// Vraies communes du département (avant l'ajout des noms de casernes, ambulances, etc.)
const REAL_COMMUNES = Object.keys(COMMUNES);
window.REAL_COMMUNES = REAL_COMMUNES;

// Corrections terrain des casernes importées de Sim-Dispatcher
// - Houlgate : le CIS est chemin de Trousseauville, à la limite Houlgate / Dives-sur-Mer
//   (l'import le plaçait au centre-ville). C'est lui qui défend Dives-sur-Mer et Cabourg :
//   l'ancienne caserne de Dives (avenue Pasteur) est aujourd'hui un micro-musée.
if (!IS_GEN_DEPT && typeof CAEN !== "undefined" && CAEN.st) {
  const FIX_ST = {
    "2232570": ["CIS Houlgate (Dives-Cabourg-Houlgate)", 49.29225, -0.07190],
    // CIS Touques réel : 18 chemin du Marais, 14800 Touques (distinct du centre-bourg à 49.3434, 0.1013)
    "2232562": ["CIS Touques", 49.35180, 0.09350]
  };
  Object.entries(FIX_ST).forEach(([id, v]) => { if (CAEN.st[id]) CAEN.st[id] = v; });
  COMMUNES["CIS Houlgate"] = [49.29225, -0.07190];
  COMMUNES["CIS Dives-sur-Mer"] = [49.29225, -0.07190];
  COMMUNES["CIS Touques"] = [49.35180, 0.09350];
}

// Intégration des coordonnées précises de caen-data.js dans COMMUNES
if (typeof CAEN !== "undefined" && CAEN.st) {
  Object.values(CAEN.st).forEach(([name, lat, lon]) => {
    COMMUNES[name] = [lat, lon];
    const shortName = name.replace(/^(CSP|CIS|CPI|SMUR \/ SAMU \w+ -|Ambulances?)\s+/i, "").trim();
    if (!COMMUNES[shortName]) COMMUNES[shortName] = [lat, lon];
  });
}

const TYPES = {
  VSAV:  { n: "VSAV",   c: "#e0493a", d: "Secours d'urgence aux personnes (Pompiers)", cat: "fire" },
  VTU:   { n: "VTU",    c: "#e8923a", d: "Véhicule tout usage / Secours divers", cat: "fire" },
  FPT:   { n: "FPT",    c: "#d12b2b", d: "Fourgon pompe-tonne (Incendie)", cat: "fire" },
  FPTSR: { n: "FPTSR",  c: "#b71c1c", d: "Fourgon pompe-tonne secours routier", cat: "fire" },
  EPA:   { n: "EPA",    c: "#b3261e", d: "Grande échelle aérienne (30m)", cat: "fire" },
  CCF:   { n: "CCF",    c: "#c6792b", d: "Camion-citerne feux de forêts", cat: "fire" },
  SAV:   { n: "SAV",    c: "#2b8fd1", d: "Sauvetage aquatique / Plongeurs", cat: "fire" },
  VL:    { n: "VL",     c: "#9c27b0", d: "Véhicule de liaison / Chef de groupe", cat: "fire" },
  VPC:   { n: "VPC",    c: "#673ab7", d: "Poste de commandement mobile", cat: "fire" },
  SMUR:  { n: "SMUR",   c: "#0099ff", d: "Médecin réanimateur SAMU 14", cat: "health" },
  AMB:   { n: "AMB",    c: "#7fbf6a", d: "Ambulance privée conventionnée", cat: "health" },
  POLICE:{ n: "POLICE", c: "#2979ff", d: "Police Nationale (Sécurisation urbaine)", cat: "security" },
  GEND:  { n: "GEND",   c: "#0d47a1", d: "Gendarmerie Nationale (Sécurisation territoriale)", cat: "security" },
  PM:    { n: "PM",     c: "#0284c7", d: "Police Municipale (Proximité, circulation, voie publique, tapage & primo-intervenant)", cat: "security" },
  DIRNO: { n: "DIRNO",  c: "#ff8800", d: "DIRNO (Balisage / Sécurité routière)", cat: "services" },
  DIR:   { n: "DIRNO",  c: "#ff8800", d: "DIRNO (Balisage / Sécurité routière)", cat: "services" },
  ENEDIS:{ n: "ENEDIS", c: "#00b4d8", d: "Enedis (Urgence sécurité électrique)", cat: "services" },
  GAZ:   { n: "GRDF",   c: "#ffb703", d: "GRDF (Urgence sécurité gaz)", cat: "services" },
  EAU:   { n: "EAU",    c: "#00f5d4", d: "Service des Eaux (Rupture conduite / vanne)", cat: "services" },
  DEP:   { n: "DEP",    c: "#f59e0b", d: "Dépanneuse / Remorquage d'astreinte", cat: "services" },
  SALEUSE:{ n: "SALEUSE", c: "#f59e0b", d: "Saleuse / Sableuse DIR & Département (viabilité hivernale, verglas, sablage)", cat: "services" },
  DENEIG:{ n: "DÉNEIG.", c: "#d97706", d: "Chasse-neige / Lame de déneigement (neige, congères)", cat: "services" },
  BALAY: { n: "BALAYEUSE", c: "#eab308", d: "Balayeuse / Laveuse de chaussée (débris, verre, boue, gravats)", cat: "services" },
  HYDROC:{ n: "HYDROCUREUR", c: "#0284c7", d: "Camion Hydrocureur / Pompage haute pression (avaloirs, chaussée souillée)", cat: "services" },
  VDEP:  { n: "VDEP",   c: "#b45309", d: "Véhicule Dépollution & Absorbant routier (hydrocarbures, huiles, sable)", cat: "services" },
  GRUE:  { n: "GRUE",   c: "#d97706", d: "Camion-Grue de levage lourd Services Publics (relevage poids lourds, wagons, dalles & charges lourdes)", cat: "services" },
  SOS:   { n: "SOS",    c: "#10b981", d: "SOS Médecins (Visite médicale à domicile)", cat: "health" },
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
};

// Postes et casernes partenaires
const EXTRA_STATIONS = IS_GEN_DEPT ? Object.assign({}, DEPT_EXTRA.extraStations || {}) : {
  // Police Nationale
  "Hôtel de Police Caen": [49.1782, -0.3625],
  "Commissariat Lisieux": [49.1450, 0.2290],
  "Commissariat Deauville": [49.3605, 0.0780],
  "Commissariat Dives-sur-Mer": [49.28744, -0.09979],
  // Police Municipale (Postes communaux du Calvados)
  "Police Municipale Caen": [49.1823, -0.3712],
  "Police Municipale Hérouville-Saint-Clair": [49.2041, -0.3264],
  "Police Municipale Mondeville": [49.1743, -0.3195],
  "Police Municipale Ifs": [49.1394, -0.3510],
  "Police Municipale Ouistreham": [49.2768, -0.2584],
  "Police Municipale Cabourg": [49.2889, -0.1154],
  "Police Municipale Dives-sur-Mer": [49.2816, -0.0985],
  "Police Municipale Houlgate": [49.3008, -0.0752],
  "Police Municipale Villers-sur-Mer": [49.3204, -0.0018],
  "Police Municipale Deauville": [49.3578, 0.0731],
  "Police Municipale Trouville-sur-Mer": [49.3672, 0.0819],
  "Police Municipale Honfleur": [49.4198, 0.2335],
  "Police Municipale Lisieux": [49.1462, 0.2266],
  "Police Municipale Bayeux": [49.2768, -0.7031],
  "Police Municipale Falaise": [48.8938, -0.1972],
  "Police Municipale Vire": [48.8384, -0.8891],
  "Police Municipale Courseulles-sur-Mer": [49.3333, -0.4576],
  "Police Municipale Douvres-la-Délivrande": [49.2939, -0.3810],
  // Gendarmerie Nationale
  "Compagnie Gend Bayeux": [49.2770, -0.7100],
  "Compagnie Gend Falaise": [48.8950, -0.2000],
  "Compagnie Gend Vire": [48.8400, -0.8900],
  "Brigade Gend Ouistreham": [49.2750, -0.2600],
  "Brigade Gend Honfleur": [49.4150, 0.2300],
  "Brigade Gend Thury-Harcourt": [48.9800, -0.4700],
  "Brigade Gend Douvres": [49.2930, -0.3800],
  "Brigade Gend Isigny": [49.3180, -1.1020],
  "Brigade Gend Pont-l'Évêque": [49.2860, 0.1870],
  "Brigade Gend Évrecy": [49.1020, -0.5010],
  "Brigade Gend Dozulé": [49.2305, -0.0430],
  "Brigade Gend Merville-Franceville": [49.2775, -0.2035],
  "PSIG Gend Caen": [49.1950, -0.3600],
  "Escadron BMo Gend Caen": [49.1880, -0.3550],
  "Peloton BMo Gend Pont-l'Évêque": [49.2870, 0.1890],
  // Dépannage et Remorquage routier agréé (Calvados)
  "Dépannage Auto Caen Ouest": [49.1920, -0.4050],
  "Dépannage Assistance Caen Sud (Ifs)": [49.1410, -0.3450],
  "Garage Dépannage Bayeux": [49.2780, -0.7120],
  "Dépannage Auto Lisieux": [49.1480, 0.2210],
  "Dépannage Autoroute Pont-l'Évêque": [49.2880, 0.1820],
  "Garage Dépannage Falaise": [48.8870, -0.2110],
  "Dépannage Vire Bocage": [48.8420, -0.8920],
  // DIRNO (Direction Interdépartementale des Routes Nord-Ouest)
  "District DIRNO Caen": [49.2150, -0.3700],
  "Centre DIRNO Bayeux": [49.2800, -0.7050],
  "Centre DIRNO Lisieux": [49.1500, 0.2200],
  "Centre DIRNO Pont-l'Évêque": [49.2850, 0.1850],
  "Centre DIRNO Falaise": [48.8840, -0.2170],
  "Centre DIRNO Vire": [48.8550, -0.8890],
  // ENEDIS
  "Agence ENEDIS Caen": [49.2050, -0.3600],
  "Centre ENEDIS Bayeux": [49.2790, -0.7080],
  "Centre ENEDIS Lisieux": [49.1520, 0.2230],
  "Centre ENEDIS Falaise": [48.8840, -0.2170],
  "Centre ENEDIS Vire": [48.8550, -0.8890],
  // GRDF Urgence Gaz
  "Urgence Gaz GRDF Caen": [49.1950, -0.3700],
  "Urgence Gaz GRDF Lisieux": [49.1520, 0.2230],
  "Urgence Gaz GRDF Bayeux": [49.2790, -0.7080],
  "Urgence Gaz GRDF Vire": [48.8550, -0.8890],
  // Service des Eaux
  "Service des Eaux Caen": [49.1850, -0.3650],
  "Service des Eaux Caen la Mer": [49.1850, -0.3650],
  "Service des Eaux Bayeux": [49.2790, -0.7080],
  "Service des Eaux Lisieux": [49.1520, 0.2230],
  "Service des Eaux Vire": [48.8550, -0.8890],
  // SOS Médecins
  "Centre SOS Médecins Caen": [49.1829, -0.3707],
  "Centre SOS Médecins Lisieux": [49.1457, 0.2263],
  // Sauvetage en mer (SNSM — Stations côtières du Calvados)
  "Station SNSM Ouistreham": [49.28130, -0.24926],
  "Station SNSM Courseulles-sur-Mer": [49.33527, -0.46129],
  "Station SNSM Port-en-Bessin": [49.34923, -0.75663],
  "Station SNSM Grandcamp-Maisy": [49.38869, -1.04821],
  "Station SNSM Dives-sur-Mer": [49.29403, -0.09409],
  "Station SNSM Trouville-Deauville": [49.36426, 0.07847],
  "Station SNSM Honfleur": [49.42661, 0.23313],
  // Gendarmerie Maritime (BSL Caen & vedettes côtières du Calvados)
  "Gendarmerie Maritime Ouistreham (BSL Caen)": [49.28794, -0.24824],
  "Gendarmerie Maritime Port-en-Bessin": [49.34998, -0.75602],
  "Gendarmerie Maritime Honfleur": [49.42778, 0.23283],
  // Bases Maritimes POLMAR & Bateau-Pompe (Ports du Calvados)
  "Base Maritime POLMAR Honfleur": [49.42420, 0.23580],
  "Base Maritime POLMAR Ouistreham": [49.28450, -0.24720],
  "Base Maritime POLMAR Port-en-Bessin": [49.34840, -0.75510],
  // Bases Nautiques SDIS (Lacs, Rivières & Canal du Calvados)
  "Base Nautique SDIS Caen (Canal/Orne)": [49.18460, -0.35320],
  "Base Nautique SDIS Clécy (Orne)": [48.91820, -0.48150],
  "Base Nautique SDIS Pont-l'Évêque (Lac)": [49.27920, 0.19040],
  "Base Nautique SDIS Vire (Lac de la Dathée)": [48.81350, -0.96280],
  // Bases Maritimes SAMU (Vedettes Sanitaires Médicalisées VSM)
  "Base Maritime SAMU Ouistreham": [49.28290, -0.24860],
  "Base Maritime SAMU Honfleur": [49.42540, 0.23410],
  "Base Maritime SAMU Port-en-Bessin": [49.34880, -0.75740],
  // Brigades Fluviales / Nautiques FDO (Rivières & Lacs du Calvados)
  "Brigade Fluviale Caen (Orne)": [49.18180, -0.35210],
  "Brigade Fluviale Pont-l'Évêque (Lac)": [49.27750, 0.19320],
  "Brigade Fluviale Clécy (Orne)": [48.91710, -0.48320],
  "Brigade Fluviale Vire (Lac de la Dathée)": [48.81300, -0.96350]
};

Object.entries(EXTRA_STATIONS).forEach(([k, v]) => { COMMUNES[k] = v; });

function buildUnits(){
  const list = [];
  let nextId = 1;

  // 1. Si caen-data.js est chargé, importer l'ensemble des engins réels du Calvados
  if (typeof CAEN !== "undefined" && Array.isArray(CAEN.u) && CAEN.st) {
    CAEN.u.forEach(raw => {
      const name = raw[0];
      const code = raw[1];
      const stId = raw[2];
      const rawType = raw[3];
      const stData = CAEN.st[stId];
      const stName = stData ? stData[0] : "SDIS 14";
      const pos = stData ? [stData[1], stData[2]] : [49.1829, -0.3707];

      let type = rawType;
      if (type === "DIR" || name.includes("DIR ")) type = "DIRNO";
      else if (type === "Crew Van" && name.startsWith("EAU")) type = "EAU";
      else if (type === "Crew Van" && name.startsWith("ENEDIS")) type = "ENEDIS";
      else if (type === "Crew Van" && name.startsWith("GAZ")) type = "GAZ";
      else if (type === "Crew Van" && name.startsWith("SAV")) type = "SAV";
      else if (type === "Crew Van" || type === "Command Van") type = name.startsWith("VPC") ? "VPC" : "VTU";
      else if (type === "Car" || name.startsWith("VL ")) type = "VL";
      else if (type === "AMB ICU" || /^AMB\s+SMUR/i.test(name)) type = "UMH";
      else if (type === "Physician" || name.includes("SMUR")) type = "SMUR";
      else if (name.startsWith("AMB")) type = "AMB";

      list.push({
        id: nextId++,
        t: type,
        stId: stId,
        st: stName,
        name: name,
        status: 2,
        homePos: pos.slice(),
        pos: pos.slice(),
        mission: null
      });
    });
  }

  // Fallback si caen-data.js n'avait pas d'engins
  if (list.length === 0) {
    const STATIONS_DEF = ["Caen Couvrechef", "Ifs", "Bayeux", "Lisieux", "Vire", "Falaise", "Honfleur", "Ouistreham"];
    STATIONS_DEF.forEach(s => {
      const p = COMMUNES[s] || [49.1829, -0.3707];
      list.push({ id: nextId++, t: "VSAV", st: s, name: "VSAV " + s, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
      list.push({ id: nextId++, t: "FPT", st: s, name: "FPT " + s, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
      list.push({ id: nextId++, t: "VTU", st: s, name: "VTU " + s, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
    });
  }

  // Départements générés : engins partenaires (police, gendarmerie, réseaux, dépannage…) fournis par DEPT_EXTRA
  if (IS_GEN_DEPT) {
    (DEPT_EXTRA.units || []).forEach(u => {
      const p = EXTRA_STATIONS[u.st] || COMMUNES[u.st] || (DEPT.centre_carte || [46.6, 2.4]);
      list.push({ id: nextId++, t: u.t, stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
    });
    return list;
  }

  // 2. Renforts réalistes des centres majeurs du SDIS 14 (Caen Couvrechef & Ifs étant les plus équipés)
  const caenPos = (typeof CAEN !== "undefined" && CAEN.st && CAEN.st["2232528"]) ? [CAEN.st["2232528"][1], CAEN.st["2232528"][2]] : [49.208, -0.373];
  const ifsPos = (typeof CAEN !== "undefined" && CAEN.st && CAEN.st["2232529"]) ? [CAEN.st["2232529"][1], CAEN.st["2232529"][2]] : [49.143, -0.355];
  const lisieuxPos = (typeof CAEN !== "undefined" && CAEN.st && CAEN.st["2232561"]) ? [CAEN.st["2232561"][1], CAEN.st["2232561"][2]] : [49.148, 0.225];
  const bayeuxPos = (typeof CAEN !== "undefined" && CAEN.st && CAEN.st["2232535"]) ? [CAEN.st["2232535"][1], CAEN.st["2232535"][2]] : [49.282, -0.706];

  const fireReinforcements = [
    // Caen Couvrechef-Canada : Pôle principal d'intervention du Calvados
    { name: "VSAV CAEN COUVRECHEF-CANADA 4", t: "VSAV", st: "CSP Caen Couvrechef-Canada", stId: "2232528", pos: caenPos },
    { name: "FPTSR CAEN COUVRECHEF-CANADA 1", t: "FPTSR", st: "CSP Caen Couvrechef-Canada", stId: "2232528", pos: caenPos },
    { name: "CCF CAEN COUVRECHEF-CANADA 1", t: "CCF", st: "CSP Caen Couvrechef-Canada", stId: "2232528", pos: caenPos },
    { name: "VTU CAEN COUVRECHEF-CANADA 2", t: "VTU", st: "CSP Caen Couvrechef-Canada", stId: "2232528", pos: caenPos },
    { name: "VLHR CAEN COUVRECHEF-CANADA 1", t: "VL", st: "CSP Caen Couvrechef-Canada", stId: "2232528", pos: caenPos },
    { name: "VPC CAEN COUVRECHEF-CANADA 1", t: "VPC", st: "CSP Caen Couvrechef-Canada", stId: "2232528", pos: caenPos },

    // CSP Ifs : Deuxième grand centre urbain de l'agglomération de Caen (Périphérique Sud / A84 / A13)
    { name: "VSAV IFS 3", t: "VSAV", st: "CSP Ifs", stId: "2232529", pos: ifsPos },
    { name: "FPTSR IFS 1", t: "FPTSR", st: "CSP Ifs", stId: "2232529", pos: ifsPos },
    { name: "EPA IFS 1", t: "EPA", st: "CSP Ifs", stId: "2232529", pos: ifsPos },
    { name: "VTU IFS 2", t: "VTU", st: "CSP Ifs", stId: "2232529", pos: ifsPos },
    { name: "CCF IFS 1", t: "CCF", st: "CSP Ifs", stId: "2232529", pos: ifsPos },
    { name: "VL IFS 2", t: "VL", st: "CSP Ifs", stId: "2232529", pos: ifsPos },

    // Lisieux & Bayeux
    { name: "FPTSR LISIEUX 1", t: "FPTSR", st: "CSP Lisieux", stId: "2232561", pos: lisieuxPos },
    { name: "VTU LISIEUX 2", t: "VTU", st: "CSP Lisieux", stId: "2232561", pos: lisieuxPos },
    { name: "VSAV BAYEUX 3", t: "VSAV", st: "CIS Bayeux", stId: "2232535", pos: bayeuxPos },
    { name: "FPTSR BAYEUX 1", t: "FPTSR", st: "CIS Bayeux", stId: "2232535", pos: bayeuxPos }
  ];
  fireReinforcements.forEach(u => {
    list.push({ id: nextId++, t: u.t, stId: u.stId, st: u.st, name: u.name, status: 2, homePos: u.pos.slice(), pos: u.pos.slice(), mission: null });
  });

  // 3. Forces de l'ordre : Police Nationale (Caen, Lisieux, Deauville)
  const policeUnits = [
    { name: "PAM POLICE CAEN 1", st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { name: "PAM POLICE CAEN 2", st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { name: "PAM POLICE CAEN 3", st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { name: "BAC POLICE CAEN 1", st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { name: "BAC POLICE CAEN 2", st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { name: "GSP POLICE CAEN 1", st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { name: "MOTOS POLICE CAEN 1", st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { name: "PAM POLICE LISIEUX 1", st: "Commissariat Lisieux", pos: EXTRA_STATIONS["Commissariat Lisieux"] },
    { name: "PAM POLICE LISIEUX 2", st: "Commissariat Lisieux", pos: EXTRA_STATIONS["Commissariat Lisieux"] },
    { name: "BAC POLICE LISIEUX 1", st: "Commissariat Lisieux", pos: EXTRA_STATIONS["Commissariat Lisieux"] },
    { name: "PAM POLICE DEAUVILLE 1", st: "Commissariat Deauville", pos: EXTRA_STATIONS["Commissariat Deauville"] },
    { name: "PAM POLICE DEAUVILLE 2", st: "Commissariat Deauville", pos: EXTRA_STATIONS["Commissariat Deauville"] },
    { name: "BAC POLICE DEAUVILLE 1", st: "Commissariat Deauville", pos: EXTRA_STATIONS["Commissariat Deauville"] },
    { name: "PAM POLICE DIVES-SUR-MER 1", st: "Commissariat Dives-sur-Mer", pos: EXTRA_STATIONS["Commissariat Dives-sur-Mer"] },
    { name: "PAM POLICE DIVES-SUR-MER 2", st: "Commissariat Dives-sur-Mer", pos: EXTRA_STATIONS["Commissariat Dives-sur-Mer"] }
  ];
  const safePos = (pos, fallback) => (pos && Array.isArray(pos)) ? pos.slice() : (fallback || [49.1829, -0.3707]).slice();

  policeUnits.forEach(u => {
    const p = safePos(u.pos);
    list.push({ id: nextId++, t: "POLICE", stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
  });

  // 3b. Police Municipale (Patrouilles communales du Calvados)
  const pmUnits = [
    { name: "PM CAEN 1", st: "Police Municipale Caen", pos: EXTRA_STATIONS["Police Municipale Caen"] },
    { name: "PM CAEN 2", st: "Police Municipale Caen", pos: EXTRA_STATIONS["Police Municipale Caen"] },
    { name: "PM CAEN 3", st: "Police Municipale Caen", pos: EXTRA_STATIONS["Police Municipale Caen"] },
    { name: "PM HÉROUVILLE 1", st: "Police Municipale Hérouville-Saint-Clair", pos: EXTRA_STATIONS["Police Municipale Hérouville-Saint-Clair"] },
    { name: "PM MONDEVILLE 1", st: "Police Municipale Mondeville", pos: EXTRA_STATIONS["Police Municipale Mondeville"] },
    { name: "PM IFS 1", st: "Police Municipale Ifs", pos: EXTRA_STATIONS["Police Municipale Ifs"] },
    { name: "PM OUISTREHAM 1", st: "Police Municipale Ouistreham", pos: EXTRA_STATIONS["Police Municipale Ouistreham"] },
    { name: "PM OUISTREHAM 2", st: "Police Municipale Ouistreham", pos: EXTRA_STATIONS["Police Municipale Ouistreham"] },
    { name: "PM CABOURG 1", st: "Police Municipale Cabourg", pos: EXTRA_STATIONS["Police Municipale Cabourg"] },
    { name: "PM CABOURG 2", st: "Police Municipale Cabourg", pos: EXTRA_STATIONS["Police Municipale Cabourg"] },
    { name: "PM DIVES-SUR-MER 1", st: "Police Municipale Dives-sur-Mer", pos: EXTRA_STATIONS["Police Municipale Dives-sur-Mer"] },
    { name: "PM HOULGATE 1", st: "Police Municipale Houlgate", pos: EXTRA_STATIONS["Police Municipale Houlgate"] },
    { name: "PM VILLERS-SUR-MER 1", st: "Police Municipale Villers-sur-Mer", pos: EXTRA_STATIONS["Police Municipale Villers-sur-Mer"] },
    { name: "PM DEAUVILLE 1", st: "Police Municipale Deauville", pos: EXTRA_STATIONS["Police Municipale Deauville"] },
    { name: "PM DEAUVILLE 2", st: "Police Municipale Deauville", pos: EXTRA_STATIONS["Police Municipale Deauville"] },
    { name: "PM TROUVILLE 1", st: "Police Municipale Trouville-sur-Mer", pos: EXTRA_STATIONS["Police Municipale Trouville-sur-Mer"] },
    { name: "PM HONFLEUR 1", st: "Police Municipale Honfleur", pos: EXTRA_STATIONS["Police Municipale Honfleur"] },
    { name: "PM LISIEUX 1", st: "Police Municipale Lisieux", pos: EXTRA_STATIONS["Police Municipale Lisieux"] },
    { name: "PM LISIEUX 2", st: "Police Municipale Lisieux", pos: EXTRA_STATIONS["Police Municipale Lisieux"] },
    { name: "PM BAYEUX 1", st: "Police Municipale Bayeux", pos: EXTRA_STATIONS["Police Municipale Bayeux"] },
    { name: "PM BAYEUX 2", st: "Police Municipale Bayeux", pos: EXTRA_STATIONS["Police Municipale Bayeux"] },
    { name: "PM FALAISE 1", st: "Police Municipale Falaise", pos: EXTRA_STATIONS["Police Municipale Falaise"] },
    { name: "PM VIRE 1", st: "Police Municipale Vire", pos: EXTRA_STATIONS["Police Municipale Vire"] },
    { name: "PM COURSEULLES 1", st: "Police Municipale Courseulles-sur-Mer", pos: EXTRA_STATIONS["Police Municipale Courseulles-sur-Mer"] },
    { name: "PM DOUVRES 1", st: "Police Municipale Douvres-la-Délivrande", pos: EXTRA_STATIONS["Police Municipale Douvres-la-Délivrande"] }
  ];
  pmUnits.forEach(u => {
    const p = safePos(u.pos);
    list.push({ id: nextId++, t: "PM", stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
  });

  // 4. Forces de l'ordre : Gendarmerie Nationale (Compagnies, Brigades & PSIG)
  const gendUnits = [
    { name: "PAM GEND BAYEUX 1", st: "Compagnie Gend Bayeux", pos: EXTRA_STATIONS["Compagnie Gend Bayeux"] },
    { name: "PAM GEND BAYEUX 2", st: "Compagnie Gend Bayeux", pos: EXTRA_STATIONS["Compagnie Gend Bayeux"] },
    { name: "PAM GEND FALAISE 1", st: "Compagnie Gend Falaise", pos: EXTRA_STATIONS["Compagnie Gend Falaise"] },
    { name: "PAM GEND FALAISE 2", st: "Compagnie Gend Falaise", pos: EXTRA_STATIONS["Compagnie Gend Falaise"] },
    { name: "PAM GEND VIRE 1", st: "Compagnie Gend Vire", pos: EXTRA_STATIONS["Compagnie Gend Vire"] },
    { name: "PAM GEND VIRE 2", st: "Compagnie Gend Vire", pos: EXTRA_STATIONS["Compagnie Gend Vire"] },
    { name: "PAM GEND OUISTREHAM 1", st: "Brigade Gend Ouistreham", pos: EXTRA_STATIONS["Brigade Gend Ouistreham"] },
    { name: "PAM GEND OUISTREHAM 2", st: "Brigade Gend Ouistreham", pos: EXTRA_STATIONS["Brigade Gend Ouistreham"] },
    { name: "PAM GEND HONFLEUR 1", st: "Brigade Gend Honfleur", pos: EXTRA_STATIONS["Brigade Gend Honfleur"] },
    { name: "PAM GEND HONFLEUR 2", st: "Brigade Gend Honfleur", pos: EXTRA_STATIONS["Brigade Gend Honfleur"] },
    { name: "PAM GEND THURY-HARCOURT 1", st: "Brigade Gend Thury-Harcourt", pos: EXTRA_STATIONS["Brigade Gend Thury-Harcourt"] },
    { name: "PAM GEND DOUVRES 1", st: "Brigade Gend Douvres", pos: EXTRA_STATIONS["Brigade Gend Douvres"] },
    { name: "PAM GEND ISIGNY 1", st: "Brigade Gend Isigny", pos: EXTRA_STATIONS["Brigade Gend Isigny"] },
    { name: "PAM GEND PONT-L'ÉVÊQUE 1", st: "Brigade Gend Pont-l'Évêque", pos: EXTRA_STATIONS["Brigade Gend Pont-l'Évêque"] },
    { name: "PAM GEND ÉVRECY 1", st: "Brigade Gend Évrecy", pos: EXTRA_STATIONS["Brigade Gend Évrecy"] },
    { name: "PAM GEND DOZULÉ 1", st: "Brigade Gend Dozulé", pos: EXTRA_STATIONS["Brigade Gend Dozulé"] },
    { name: "PAM GEND MERVILLE-FRANCEVILLE 1", st: "Brigade Gend Merville-Franceville", pos: EXTRA_STATIONS["Brigade Gend Merville-Franceville"] },
    { name: "PSIG GEND CAEN 1", st: "PSIG Gend Caen", pos: EXTRA_STATIONS["PSIG Gend Caen"] },
    { name: "PSIG GEND CAEN 2", st: "PSIG Gend Caen", pos: EXTRA_STATIONS["PSIG Gend Caen"] },
    { name: "BMO GEND CAEN 1", st: "Escadron BMo Gend Caen", pos: EXTRA_STATIONS["Escadron BMo Gend Caen"] },
    { name: "BMO GEND PONT-L'ÉVÊQUE 1", st: "Peloton BMo Gend Pont-l'Évêque", pos: EXTRA_STATIONS["Peloton BMo Gend Pont-l'Évêque"] }
  ];
  gendUnits.forEach(u => {
    const p = safePos(u.pos);
    list.push({ id: nextId++, t: "GEND", stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
  });

  // 5. Dépanneuses agréées / Remorquage routier (Accidents de la route AVP)
  const depUnits = [
    { name: "DEP CAEN 1", st: "Dépannage Auto Caen Ouest", pos: EXTRA_STATIONS["Dépannage Auto Caen Ouest"] },
    { name: "DEP CAEN 2", st: "Dépannage Assistance Caen Sud (Ifs)", pos: EXTRA_STATIONS["Dépannage Assistance Caen Sud (Ifs)"] },
    { name: "DEP IFS 1", st: "Dépannage Assistance Caen Sud (Ifs)", pos: EXTRA_STATIONS["Dépannage Assistance Caen Sud (Ifs)"] },
    { name: "DEP BAYEUX 1", st: "Garage Dépannage Bayeux", pos: EXTRA_STATIONS["Garage Dépannage Bayeux"] },
    { name: "DEP LISIEUX 1", st: "Dépannage Auto Lisieux", pos: EXTRA_STATIONS["Dépannage Auto Lisieux"] },
    { name: "DEP PONT-L'ÉVÊQUE 1", st: "Dépannage Autoroute Pont-l'Évêque", pos: EXTRA_STATIONS["Dépannage Autoroute Pont-l'Évêque"] },
    { name: "DEP FALAISE 1", st: "Garage Dépannage Falaise", pos: EXTRA_STATIONS["Garage Dépannage Falaise"] },
    { name: "DEP VIRE 1", st: "Dépannage Vire Bocage", pos: EXTRA_STATIONS["Dépannage Vire Bocage"] }
  ];
  depUnits.forEach(u => {
    const p = safePos(u.pos);
    list.push({ id: nextId++, t: "DEP", stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
  });

  // 6. DIRNO (Direction Interdépartementale des Routes Nord-Ouest - Balisage & Voies rapides)
  const dirUnits = [
    { name: "DIRNO CAEN 1", st: "District DIRNO Caen", pos: EXTRA_STATIONS["District DIRNO Caen"] },
    { name: "DIRNO CAEN 2", st: "District DIRNO Caen", pos: EXTRA_STATIONS["District DIRNO Caen"] },
    { name: "DIRNO BAYEUX 1", st: "Centre DIRNO Bayeux", pos: EXTRA_STATIONS["Centre DIRNO Bayeux"] },
    { name: "DIRNO LISIEUX 1", st: "Centre DIRNO Lisieux", pos: EXTRA_STATIONS["Centre DIRNO Lisieux"] },
    { name: "DIRNO PONT-L'ÉVÊQUE 1", st: "Centre DIRNO Pont-l'Évêque", pos: EXTRA_STATIONS["Centre DIRNO Pont-l'Évêque"] },
    { name: "DIRNO FALAISE 1", st: "Centre DIRNO Falaise", pos: EXTRA_STATIONS["Centre DIRNO Falaise"] },
    { name: "DIRNO VIRE 1", st: "Centre DIRNO Vire", pos: EXTRA_STATIONS["Centre DIRNO Vire"] }
  ];
  dirUnits.forEach(u => {
    const p = safePos(u.pos);
    list.push({ id: nextId++, t: "DIRNO", stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
  });

  // 7. Services Publics & Réseaux d'urgence (ENEDIS, GRDF Gaz, Service des Eaux)
  const pubUnits = [
    { name: "ENEDIS CAEN 1", t: "ENEDIS", st: "Agence ENEDIS Caen", pos: EXTRA_STATIONS["Agence ENEDIS Caen"] },
    { name: "ENEDIS CAEN 2", t: "ENEDIS", st: "Agence ENEDIS Caen", pos: EXTRA_STATIONS["Agence ENEDIS Caen"] },
    { name: "ENEDIS BAYEUX 1", t: "ENEDIS", st: "Centre ENEDIS Bayeux", pos: EXTRA_STATIONS["Centre ENEDIS Bayeux"] },
    { name: "ENEDIS LISIEUX 1", t: "ENEDIS", st: "Centre ENEDIS Lisieux", pos: EXTRA_STATIONS["Centre ENEDIS Lisieux"] },
    { name: "ENEDIS FALAISE 1", t: "ENEDIS", st: "Centre ENEDIS Falaise", pos: EXTRA_STATIONS["Centre ENEDIS Falaise"] },
    { name: "ENEDIS VIRE 1", t: "ENEDIS", st: "Centre ENEDIS Vire", pos: EXTRA_STATIONS["Centre ENEDIS Vire"] },

    { name: "GRDF GAZ CAEN 1", t: "GAZ", st: "Urgence Gaz GRDF Caen", pos: EXTRA_STATIONS["Urgence Gaz GRDF Caen"] },
    { name: "GRDF GAZ CAEN 2", t: "GAZ", st: "Urgence Gaz GRDF Caen", pos: EXTRA_STATIONS["Urgence Gaz GRDF Caen"] },
    { name: "GRDF GAZ BAYEUX 1", t: "GAZ", st: "Urgence Gaz GRDF Bayeux", pos: EXTRA_STATIONS["Urgence Gaz GRDF Bayeux"] },
    { name: "GRDF GAZ LISIEUX 1", t: "GAZ", st: "Urgence Gaz GRDF Lisieux", pos: EXTRA_STATIONS["Urgence Gaz GRDF Lisieux"] },

    { name: "SERVICE EAUX CAEN 1", t: "EAU", st: "Service des Eaux Caen", pos: EXTRA_STATIONS["Service des Eaux Caen"] },
    { name: "SERVICE EAUX CAEN 2", t: "EAU", st: "Service des Eaux Caen", pos: EXTRA_STATIONS["Service des Eaux Caen"] },
    { name: "SERVICE EAUX LISIEUX 1", t: "EAU", st: "Service des Eaux Lisieux", pos: EXTRA_STATIONS["Service des Eaux Lisieux"] },
    { name: "GRUE LEVAGE CAEN 1", t: "GRUE", st: "District DIRNO Caen", pos: EXTRA_STATIONS["District DIRNO Caen"] },
    { name: "GRUE LEVAGE LISIEUX 1", t: "GRUE", st: "Centre DIRNO Lisieux", pos: EXTRA_STATIONS["Centre DIRNO Lisieux"] }
  ];
  pubUnits.forEach(u => {
    const p = safePos(u.pos);
    list.push({ id: nextId++, t: u.t, stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
  });

  // 8. SOS Médecins (Permanence des soins & visites médicales à domicile)
  const sosUnits = [
    { name: "SOS MÉDECIN CAEN 1", st: "Centre SOS Médecins Caen", pos: EXTRA_STATIONS["Centre SOS Médecins Caen"] },
    { name: "SOS MÉDECIN CAEN 2", st: "Centre SOS Médecins Caen", pos: EXTRA_STATIONS["Centre SOS Médecins Caen"] },
    { name: "SOS MÉDECIN CAEN 3", st: "Centre SOS Médecins Caen", pos: EXTRA_STATIONS["Centre SOS Médecins Caen"] },
    { name: "SOS MÉDECIN LISIEUX 1", st: "Centre SOS Médecins Lisieux", pos: EXTRA_STATIONS["Centre SOS Médecins Lisieux"] },
    { name: "SOS MÉDECIN LISIEUX 2", st: "Centre SOS Médecins Lisieux", pos: EXTRA_STATIONS["Centre SOS Médecins Lisieux"] }
  ];
  sosUnits.forEach(u => {
    const p = safePos(u.pos);
    list.push({ id: nextId++, t: "SOS", stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null });
  });

  // 9. Dotation opérationnelle v4.7 (16 types de départ Calvados ; les 15 autres sont exclusifs à la Boutique)
  const v47StarterUnits = [
    { t: "VSAV_BARI",     name: "VSAV BARIATRIQUE CAEN 1",     st: "CSP Caen Couvrechef-Canada", pos: [49.2055, -0.3712] },
    { t: "VPRO",          name: "VPRO PROTECTION CAEN 1",      st: "CSP Caen Couvrechef-Canada", pos: [49.2055, -0.3712] },
    { t: "VPRO",          name: "VPRO PROTECTION LISIEUX 1",   st: "Centre DIRNO Lisieux", pos: EXTRA_STATIONS["Centre DIRNO Lisieux"] },
    { t: "SMUR_PED",      name: "SMUR PÉDIATRIQUE CHU CAEN",   st: "Centre SOS Médecins Caen", pos: [49.2044, -0.3596] },
    { t: "SMUR_MOTO",     name: "SMUR MOTO CAEN 1",            st: "Centre SOS Médecins Caen", pos: [49.2044, -0.3596] },
    { t: "VPSP",          name: "VPSP PROTECTION CIVILE CAEN 1", st: "Centre SOS Médecins Caen", pos: EXTRA_STATIONS["Centre SOS Médecins Caen"] },
    { t: "VPSP",          name: "VPSP CROIX-ROUGE LISIEUX 1",  st: "Centre SOS Médecins Lisieux", pos: EXTRA_STATIONS["Centre SOS Médecins Lisieux"] },
    { t: "DOUANE",        name: "DOUANES OUISTREHAM PORT 1",   st: "Hôtel de Police Caen", pos: [49.2810, -0.2510] },
    { t: "SENTINELLE",    name: "PATROUILLE SENTINELLE CAEN 1",st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { t: "VOITURE_RADAR", name: "VOITURE RADAR ETM CAEN 1",    st: "Escadron BMo Gend Caen", pos: EXTRA_STATIONS["Escadron BMo Gend Caen"] },
    { t: "V_CYNO_EXPLO",  name: "CYNO EXPLOSIFS CAEN 1",       st: "Hôtel de Police Caen", pos: EXTRA_STATIONS["Hôtel de Police Caen"] },
    { t: "JET_SKI_SAUV",  name: "JET-SKI SAUVETAGE OUISTREHAM 1", st: "Station SNSM Ouistreham", pos: EXTRA_STATIONS["Station SNSM Ouistreham"], sea: true },
    { t: "JET_SKI_SAUV",  name: "JET-SKI SAUVETAGE DEAUVILLE 1",  st: "Station SNSM Trouville-Deauville", pos: EXTRA_STATIONS["Station SNSM Trouville-Deauville"], sea: true },
    { t: "DEP_PL",        name: "DÉPANNEUSE PL CAEN 1",         st: "Dépannage Auto Caen Ouest", pos: EXTRA_STATIONS["Dépannage Auto Caen Ouest"] },
    { t: "DEP_PL",        name: "DÉPANNEUSE PL PONT-L'ÉVÊQUE 1",st: "Dépannage Autoroute Pont-l'Évêque", pos: EXTRA_STATIONS["Dépannage Autoroute Pont-l'Évêque"] },
    { t: "SNCF_INFRA",    name: "SNCF RÉSEAU CATÉNAIRE CAEN 1",st: "District DIRNO Caen", pos: [49.1763, -0.3476] },
    { t: "FOURRIERE",     name: "FOURRIÈRE CAEN 1",            st: "Dépannage Auto Caen Ouest", pos: EXTRA_STATIONS["Dépannage Auto Caen Ouest"] },
    { t: "ELAGUEUSE",     name: "ÉLAGUEUSE VOIRIE CAEN 1",     st: "District DIRNO Caen", pos: EXTRA_STATIONS["District DIRNO Caen"] },
    { t: "GROUPE_ELEC",   name: "GROUPE ÉLECTROGÈNE CAEN 1",   st: "Agence ENEDIS Caen", pos: EXTRA_STATIONS["Agence ENEDIS Caen"] },
    { t: "FOURGON_ANIM",  name: "CAPTURE ANIMALE CAEN 1",      st: "District DIRNO Caen", pos: EXTRA_STATIONS["District DIRNO Caen"] },
    { t: "EPC",           name: "EPC 32M CAEN 1",              st: "CSP Caen Couvrechef-Canada", pos: [49.2055, -0.3712] },
    { t: "AR_NEO",        name: "AR NÉONATALE CHU CAEN 1",     st: "Centre SOS Médecins Caen", pos: [49.2044, -0.3596] },
    { t: "SUGE",          name: "SUGE SNCF CAEN GARE 1",       st: "Hôtel de Police Caen", pos: [49.1763, -0.3476] },
    { t: "V_SONAR",       name: "VEDETTE SONAR OUISTREHAM 1",  st: "Gendarmerie Maritime Ouistreham (BSL Caen)", pos: [49.28794, -0.24824], sea: true },
    { t: "TMA",           name: "FOURGON TMA DIRNO CAEN 1",     st: "District DIRNO Caen", pos: EXTRA_STATIONS["District DIRNO Caen"] },
    { t: "CITERNE_EAU_POTABLE", name: "CITERNE EAU POTABLE CAEN 1", st: "Service des Eaux Caen", pos: EXTRA_STATIONS["Service des Eaux Caen"] }
  ];
  v47StarterUnits.forEach(u => {
    const p = safePos(u.pos);
    const obj = { id: nextId++, t: u.t, stId: u.st, st: u.st, name: u.name, status: 2, homePos: p.slice(), pos: p.slice(), mission: null };
    if (u.sea) obj.sea = true;
    list.push(obj);
  });

  return list;
}

// 5. Registre complet des bâtiments et casernes du Calvados (Pompiers, Santé, Police, Gendarmerie, DIRNO, Réseaux)
const ALL_STATIONS = (function(){
  const list = [];
  if (typeof CAEN !== "undefined" && CAEN.st) {
    Object.entries(CAEN.st).forEach(([id, s]) => {
      const name = s[0];
      const lat = s[1];
      const lon = s[2];
      let cat = "fire";
      let type = "cis";
      if (name.startsWith("CSP")) { cat = "fire"; type = "csp"; }
      else if (name.startsWith("CIS") || name.startsWith("CPI")) { cat = "fire"; type = "cis"; }
      else if (name.startsWith("SMUR")) { cat = "health"; type = "smur"; }
      else if (name.toLowerCase().includes("ambulance")) { cat = "health"; type = "amb"; }

      let city = name.replace(/^(CSP|CIS|CPI|SMUR \/ SAMU \w+ -|SMUR|Ambulances?)\s+/i, "").trim();
      city = city.replace(/\s+\d+.*$/, "").trim();

      list.push({
        id: "st_" + id,
        rawId: id,
        name: name,
        city: city,
        pos: [lat, lon],
        cat: cat,
        type: type
      });
    });
  }

  if (typeof EXTRA_STATIONS !== "undefined") {
    Object.entries(EXTRA_STATIONS).forEach(([name, pos], idx) => {
      let cat = "services";
      let type = "dirno";
      if (/gendarmerie maritime|\bgmar\b/i.test(name)) { cat = "police"; type = "gmar"; }
      else if (/brigade fluviale|\bbfl\b/i.test(name)) { cat = "police"; type = "bfl"; }
      else if (/base maritime samu|base nautique samu|\bvsm\b/i.test(name)) { cat = "health"; type = "nautic_med"; }
      else if (/base maritime polmar|base nautique sdis|\bpolmar\b/i.test(name)) { cat = "fire"; type = "nautic"; }
      else if (/\bsnsm\b/i.test(name)) { cat = "fire"; type = "snsm"; }
      else if (/police municipale|\bpm\b/i.test(name)) { cat = "police"; type = "pm"; }
      else if (/police|commissariat|h[ôo]tel de police/i.test(name)) { cat = "police"; type = "police"; }
      else if (/gend|brigade|\bpsig\b|peloton|escadron/i.test(name)) { cat = "police"; type = "gend"; }
      else if (name.includes("SOS")) { cat = "health"; type = "sos"; }
      else if (name.includes("Dépannage") || name.includes("Garage Dépannage")) { cat = "services"; type = "dep"; }
      else if (/DIRNO|\bDIR\b|Voirie|Viabilit[ée]/i.test(name)) { cat = "services"; type = "dirno"; }
      else if (name.includes("ENEDIS")) { cat = "services"; type = "enedis"; }
      else if (name.includes("GRDF") || name.includes("Gaz")) { cat = "services"; type = "gaz"; }
      else if (name.includes("Eaux") || name.includes("Eau")) { cat = "services"; type = "eau"; }

      let city = name.replace(/^(Hôtel de Police|Commissariat|Police Municipale|Compagnie Gend|Brigade Gend|Brigade Fluviale|PSIG Gend|Gendarmerie Maritime|Base Maritime POLMAR|Base Maritime SAMU|Base Nautique SDIS|Base Nautique SAMU|Station SNSM|District DIRNO|Centre DIRNO|Agence ENEDIS|Centre ENEDIS|Urgence Gaz GRDF|Service des Eaux|Centre SOS Médecins|Dépannage Auto|Dépannage Assistance|Garage Dépannage|Dépannage Autoroute|Dépannage)\s+/i, "").trim();

      list.push({
        id: "ex_" + idx,
        rawId: name,
        name: name,
        city: city,
        pos: pos,
        cat: cat,
        type: type
      });
    });
  }

  return list;
})();

// 6. Les 28 hôpitaux et cliniques réels du Calvados (Importés de caen-data.js)
// Capacités et services réels sourcés (FHF, CHU Caen, CH Lisieux, CH Aunay-Bayeux, CH Vire, CH Falaise,
// CHI Côte Fleurie, Ramsay Santé, ELSAN, Fondation Miséricorde, LNA Santé, Vivalto Santé, Unicancer, LADAPT, Inicea, Emeis, Pierre Noal)
const REAL_HOSP_PROFILES = {
  // CHU Caen Côte de Nacre (+ FEH + Esquirol)
  2232530: {
    hasEmergency: true,
    sp: ["urgences", "cardio", "trauma", "neuro", "pediatrie", "maternite", "brules", "oncologie", "psychiatrie"],
    services: { SU: 24, SAUV: 6, REA: 30, USIC: 10, USC: 15, BLOC: 22, CHIR: 398, MED: 409, PED: 78, MAT: 74, PSY: 158, BRULES: 4, TECH: 16 },
    source: "FHF / CHU Caen",
    notes: "FHF 1 909 lits tous sites · 22 MIR + 8 réa péd., 10 USIC + 7 USC cardio, 398 chir., 409 méd. Côte de Nacre (accueil brûlés chir. plastique/réa)"
  },
  // Hôpital Clemenceau (CHU Caen)
  2232587: {
    hasEmergency: false,
    sp: ["psychiatrie", "smr"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 390, PED: 0, MAT: 0, PSY: 20, BRULES: 0, TECH: 4 },
    source: "FHF / CHU Caen Clemenceau",
    notes: "Site Clemenceau : 345 médecine + 45 SSR + 20 pédopsychiatrie + 4 plateau technique"
  },
  // CH Robert Bisson Lisieux
  2232580: {
    hasEmergency: true,
    sp: ["urgences", "cardio", "trauma", "neuro", "pediatrie", "maternite"],
    services: { SU: 14, SAUV: 2, REA: 10, USIC: 6, USC: 8, BLOC: 6, CHIR: 40, MED: 215, PED: 32, MAT: 27, PSY: 0, BRULES: 0, TECH: 6 },
    source: "FHF / CH Robert Bisson",
    notes: "366 lits/places sanitaires hors 227 EHPAD · Maternité niv. 2, réanimation/USIC/USC ; pas de grands brûlés"
  },
  // CH Aunay-Bayeux (site Bayeux)
  2232579: {
    hasEmergency: true,
    sp: ["urgences", "trauma", "maternite", "psychiatrie"],
    services: { SU: 10, SAUV: 2, REA: 6, USIC: 0, USC: 6, BLOC: 5, CHIR: 39, MED: 113, PED: 0, MAT: 16, PSY: 93, BRULES: 0, TECH: 5 },
    source: "FHF / CH Aunay-Bayeux",
    notes: "5 boxes + 4 UHCD + 2 déchocage, bloc 5 salles, 39 chir., 113 méd., maternité niv. 1 (16 lits), 93 psy"
  },
  // CH Aunay-Bayeux (site Aunay-sur-Odon)
  2232583: {
    hasEmergency: false,
    sp: ["smr"],
    services: { SU: 2, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 15, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "FHF / Antenne Aunay-sur-Odon",
    notes: "Centre de premiers soins (2 places) + 15 lits SMR polyvalent"
  },
  // CH Vire Normandie
  2232581: {
    hasEmergency: true,
    sp: ["urgences"],
    services: { SU: 8, SAUV: 1, REA: 0, USIC: 0, USC: 4, BLOC: 0, CHIR: 0, MED: 97, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 4 },
    source: "FHF / GHT Collines de Normandie",
    notes: "FHF : 77 lits médecine + 20 SMR, urgences 24h/SMUR ; pas de chirurgie ni de maternité (CPP uniquement)"
  },
  // CH Falaise (données terrain réelles : 7 box SU, 6 UHCD, 48 MED, 8 PED, 24 SMR, 12 CSG, 20 CHIR semaine/ambu, 10 USP)
  2232582: {
    hasEmergency: true,
    sp: ["urgences", "trauma", "pediatrie", "smr"],
    services: {
      SU: 7, UHCD: 6, SAUV: 0, REA: 0, USIC: 0, USC: 0,
      BLOC: 0, CHIR: 20, MED: 48, PED: 8, MAT: 0, PSY: 0,
      BRULES: 0, SMR: 24, CSG: 12, USP: 10, TECH: 0
    },
    serviceSchedules: {
      CHIR: {
        weekdayOnly: true,
        closeDay: 5, closeHour: 18,
        reopenDay: 1, reopenHour: 8,
        fallbackService: "MED",
        weekendTransfer: "CHU",
        label: "Chirurgie de semaine & ambulatoire (fermée ven. 18h ➔ lun. 8h)"
      }
    },
    source: "CH Falaise (données terrain vérifiées)",
    notes: "7 box Urgences · 6 UHCD · 48 Médecine · 8 Pédiatrie · 24 SMR · 12 CSG · 20 CHIR semaine/ambulatoire (fermée week-end ven. 18h ➔ lun. 8h : transfert CHU ou repli MED) · 10 USP · Pas d'USIC ni PSY"
  },
  // CH Côte Fleurie Cricqueboeuf
  2232585: {
    hasEmergency: true,
    sp: ["urgences", "cardio", "smr"],
    services: { SU: 8, SAUV: 1, REA: 0, USIC: 0, USC: 4, BLOC: 0, CHIR: 0, MED: 202, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 3 },
    source: "FHF / CHI Côte Fleurie",
    notes: "76 lits médecine + 126 SMR, urgences 24h/SMUR ; pas de chirurgie ni maternité"
  },
  // CH Côte Fleurie Équemauville (Honfleur)
  2232584: {
    hasEmergency: false,
    sp: ["smr"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 70, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "FHF / CHI Côte Fleurie Équemauville",
    notes: "30 USLD + 40 SSR gériatrique & nutrition (hors 152 EHPAD)"
  },
  // Hôpital privé Saint-Martin Caen
  2232598: {
    hasEmergency: true,
    sp: ["urgences", "cardio", "trauma"],
    services: { SU: 12, SAUV: 2, REA: 8, USIC: 8, USC: 12, BLOC: 14, CHIR: 247, MED: 42, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 8 },
    source: "Ramsay Santé / Saint-Martin Caen",
    notes: "172 lits chir. conventionnelle + 75 ambu, urgences 24h, réa/USIC ; pas de maternité/pédiatrie/brûlés"
  },
  // Institut Cardiovasculaire de Caen (ICVC)
  2232591: {
    hasEmergency: false,
    sp: ["cardio"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 12, USC: 8, BLOC: 4, CHIR: 24, MED: 36, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 6 },
    source: "ICVC / Pôle Saint-Martin Caen",
    notes: "Pôle cardio-vasculaire : USIC, USC, cathétérisme cardiaque et chirurgie cardiaque/vasculaire"
  },
  // Polyclinique du Parc Caen
  2232599: {
    hasEmergency: true,
    sp: ["urgences", "trauma", "maternite", "pediatrie"],
    services: { SU: 10, SAUV: 1, REA: 0, USIC: 0, USC: 8, BLOC: 10, CHIR: 132, MED: 32, PED: 12, MAT: 36, PSY: 0, BRULES: 0, TECH: 6 },
    source: "ELSAN / Polyclinique du Parc Caen",
    notes: "247 lits/places MCO · Urgences 24h, maternité niv. 2A + néonatologie, chirurgie"
  },
  // Clinique de la Miséricorde Caen
  2232594: {
    hasEmergency: true,
    sp: ["urgences", "trauma"],
    services: { SU: 8, SAUV: 0, REA: 0, USIC: 0, USC: 4, BLOC: 4, CHIR: 29, MED: 62, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 4 },
    source: "Fondation Miséricorde (ESPIC)",
    notes: "CSNPH urgences 24h, 52 lits méd. + 10 HDJ, 29 places chir. ambu ; pas de maternité"
  },
  // EPSM Caen
  2232589: {
    hasEmergency: false,
    sp: ["psychiatrie"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 0, PED: 0, MAT: 0, PSY: 335, BRULES: 0, TECH: 0 },
    source: "FHF / EPSM Caen",
    notes: "335 lits d'hospitalisation complète en psychiatrie (secteur santé mentale)"
  },
  // Centre François Baclesse (CLCC)
  2232588: {
    hasEmergency: false,
    sp: ["oncologie"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 10, BLOC: 6, CHIR: 68, MED: 125, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 12 },
    source: "Unicancer / Centre F. Baclesse",
    notes: "221 lits & places cancérologie, chirurgie oncologique, radiothérapie & protonthérapie"
  },
  // Institut Lisieux Caen Maurice Tubiana (ILC)
  2232592: {
    hasEmergency: false,
    sp: ["oncologie"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 24, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 6 },
    source: "ILC / Centre Maurice Tubiana",
    notes: "30 places chimiothérapie HDJ & plateau de radiothérapie"
  },
  // Clinique Notre-Dame Vire
  2232590: {
    hasEmergency: false,
    sp: ["trauma"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 6, BLOC: 5, CHIR: 62, MED: 15, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 3 },
    source: "Vivalto Santé / Clinique Notre-Dame",
    notes: "~88 lits + plateau, bloc 5 salles, USC ; pas d'urgences 24h (assurées par CH Vire)"
  },
  // Hôpital privé du Pays d'Auge Cricqueboeuf
  2232596: {
    hasEmergency: true,
    sp: ["urgences", "trauma"],
    services: { SU: 6, SAUV: 0, REA: 0, USIC: 0, USC: 4, BLOC: 5, CHIR: 44, MED: 12, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 4 },
    source: "LNA Santé / HPPA Cricquebœuf",
    notes: "28 lits chir. (dont 4 USC) + 20 places ambu, bloc 5 salles, urgences polyvalentes"
  },
  // Hôpital privé du Pays d'Auge Lisieux
  2232595: {
    hasEmergency: false,
    sp: ["trauma", "cardio"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 4, BLOC: 5, CHIR: 52, MED: 0, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 3 },
    source: "LNA Santé / HPPA Lisieux",
    notes: "36 lits chir. (dont 4 SSC/USC) + 20 places ambu ; pas d'urgences 24h"
  },
  // Hôpital privé du Pays d'Auge Deauville
  2232597: {
    hasEmergency: false,
    sp: ["smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 85, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 2 },
    source: "LNA Santé / HPPA Deauville",
    notes: "70 lits + 15 places HDJ SMR neurologique et locomoteur"
  },
  // CH Pont-l'Évêque
  2232586: {
    hasEmergency: false,
    sp: ["smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 60, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "FHF / CH Pont-l'Évêque",
    notes: "60 lits SMR (hors 210 places EHPAD)"
  },
  // CMPR La Clairière Hérouville
  2232603: {
    hasEmergency: false,
    sp: ["pediatrie", "smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 0, PED: 23, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "Fondation Normandie Générations",
    notes: "23 places HDJ MPR pédiatrique (enfants et adolescents)"
  },
  // CRF Manoir d'Aprigny Bayeux
  2232605: {
    hasEmergency: false,
    sp: ["pediatrie", "smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 0, PED: 30, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "LADAPT Normandie / Aprigny",
    notes: "24 lits d'hospitalisation complète + 6 places HDJ SMR pédiatrique"
  },
  // CRF de Caen (Clinique Brocéliande)
  2232604: {
    hasEmergency: false,
    sp: ["smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 88, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "Inicea / Emeis · Brocéliande",
    notes: "78 lits hospitalisation complète + 10 places HDJ SMR"
  },
  // Clinique SMR Thalatta Ouistreham
  2232602: {
    hasEmergency: false,
    sp: ["smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 38, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "Korian / Emeis · Thalatta",
    notes: "38 lits de Soins de Suite & Réadaptation (hors 41 EHPAD)"
  },
  // Korian Côte Normande Ifs
  2232608: {
    hasEmergency: false,
    sp: ["smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 155, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "Korian / Emeis · Ifs",
    notes: "145 lits hospitalisation complète + 10 places HDJ SMR"
  },
  // Fondation La Miséricorde Béthanie Hérouville
  2232606: {
    hasEmergency: false,
    sp: ["smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 72, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 0 },
    source: "Fondation Miséricorde / Bétharram",
    notes: "72 lits SMR (60 SMR polyvalent + 12 SMR gériatrique)"
  },
  // IMPR Lébisey Hérouville
  2232607: {
    hasEmergency: false,
    sp: ["smr", "reeduc"],
    services: { SU: 0, SAUV: 0, REA: 0, USIC: 0, USC: 0, BLOC: 0, CHIR: 0, MED: 95, PED: 0, MAT: 0, PSY: 0, BRULES: 0, TECH: 2 },
    source: "Association Pierre Noal / Lébisey",
    notes: "97 lits & places SMR locomoteur et neurologique adultes"
  }
};
// Alias fallback si caen-data.js n'est pas chargé
REAL_HOSP_PROFILES.chu = REAL_HOSP_PROFILES[2232530];
REAL_HOSP_PROFILES.cli = REAL_HOSP_PROFILES[2232598];
REAL_HOSP_PROFILES.lis = REAL_HOSP_PROFILES[2232580];
REAL_HOSP_PROFILES.bay = REAL_HOSP_PROFILES[2232579];
REAL_HOSP_PROFILES.vir = REAL_HOSP_PROFILES[2232581];
REAL_HOSP_PROFILES.fal = REAL_HOSP_PROFILES[2232582];
REAL_HOSP_PROFILES.hon = REAL_HOSP_PROFILES[2232584];
if (typeof window !== "undefined") window.REAL_HOSP_PROFILES = REAL_HOSP_PROFILES;

const HOSPITALS = (typeof CAEN !== "undefined" && Array.isArray(CAEN.h)) ? CAEN.h.map(h => {
  const name = h[1];
  let city = h[6] || "Caen";
  if (h[6]) { /* ville fournie par le fichier du département */ }
  else if (name.includes("Lisieux")) city = "Lisieux";
  else if (name.includes("Bayeux")) city = "Bayeux";
  else if (name.includes("Falaise")) city = "Falaise";
  else if (name.includes("Vire")) city = "Vire";
  else if (name.includes("Honfleur") || name.includes("Équemauville")) city = "Honfleur";
  else if (name.includes("Deauville") || name.includes("Trouville")) city = "Deauville";
  else if (name.includes("Aunay")) city = "Aunay-sur-Odon";
  else if (name.includes("Cricqueboeuf")) city = "Cricqueboeuf";
  else if (name.includes("Hérouville")) city = "Hérouville-Saint-Clair";
  else if (name.includes("Pont-l'Évêque")) city = "Pont-l'Évêque";
  else if (name.includes("Ouistreham")) city = "Ouistreham";
  else if (name.includes("Ifs")) city = "Ifs";

  const embeddedProf = (h[9] && typeof h[9] === "object" && h[9].services) ? h[9] : null;
  const prof = REAL_HOSP_PROFILES[h[0]] || embeddedProf || null;
  const rawSp = (h[4] || "").toLowerCase();
  const isChu = name.startsWith("CHU");
  const isCh = name.startsWith("CH ");
  const isClinique = name.includes("privé") || name.startsWith("Clinique") || name.startsWith("Polyclinique");
  const isSmr = name.includes("CMPR") || name.includes("CRF") || name.includes("SMR") || name.includes("Korian") || name.includes("Béthanie") || name.includes("IMPR");
  const isSpec = name.includes("Baclesse") || name.includes("EPSM") || name.includes("Cardiovasculaire") || name.includes("Tubiana");

  let cat = "ch";
  let catTitle = "Centre Hospitalier";
  const CAT_T = { chu: "Centre Hospitalier Universitaire (CHU)", ch: "Centre Hospitalier", clinique: "Clinique / Établissement Privé", smr: "Soins Médicaux et Réadaptation (SMR)", spec: "Établissement Spécialisé" };
  if (h[7] && CAT_T[h[7]]) { cat = h[7]; catTitle = CAT_T[h[7]]; }
  else if (isChu) { cat = "chu"; catTitle = "Centre Hospitalier Universitaire (CHU)"; }
  else if (isClinique) { cat = "clinique"; catTitle = "Clinique / Établissement Privé"; }
  else if (isSmr) { cat = "smr"; catTitle = "Soins Médicaux et Réadaptation (SMR)"; }
  else if (isSpec) { cat = "spec"; catTitle = "Établissement Spécialisé"; }

  const spList = prof ? prof.sp.slice() : [];
  const hasEmergency = prof ? !!prof.hasEmergency : (rawSp.includes("emergencydepartment") || rawSp.includes("traumasurgery") || rawSp.includes("shockroom") || h[5] === 1);
  if (!prof) {
    if (hasEmergency) spList.push("urgences");
    if (rawSp.includes("cardio") || rawSp.includes("chestpain") || name.includes("Cardiovasculaire")) spList.push("cardio");
    if (rawSp.includes("trauma") || rawSp.includes("shockroom")) spList.push("trauma");
    if (rawSp.includes("neuro") || rawSp.includes("stroke")) spList.push("neuro");
    if (rawSp.includes("pediatri")) spList.push("pediatrie");
    if (rawSp.includes("delivery") || rawSp.includes("gyneco")) spList.push("maternite");
    if (rawSp.includes("burn")) spList.push("brules");
    if (rawSp.includes("onco") || name.includes("Baclesse") || name.includes("Tubiana")) spList.push("oncologie");
    if (rawSp.includes("psychiatr") || name.includes("EPSM")) spList.push("psychiatrie");
    if (isSmr || h[7] === "smr") { spList.push("smr"); spList.push("reeduc"); }
  }

  const isPrive = name.includes("privé") || name.includes("Privé");

  let cap = 12;
  if (prof && prof.services) {
    cap = Object.values(prof.services).reduce((a, b) => a + (Number(b) || 0), 0);
  } else if (h[8]) {
    cap = h[8]; // capacité fournie par le fichier du département
  } else if (isChu) {
    cap = 48; // Grand CHU régional
  } else if (name.includes("Robert Bisson") || name.includes("Lisieux")) {
    cap = 24;
  } else if (name.includes("Bayeux")) {
    cap = 20;
  } else if (name.includes("Vire")) {
    cap = 16;
  } else if (name.includes("Falaise")) {
    cap = 14;
  } else if (name.includes("Honfleur") || name.includes("Côte Fleurie")) {
    cap = 14;
  } else if (isClinique || isPrive) {
    cap = hasEmergency ? 16 : 12;
  } else if (hasEmergency) {
    cap = 14;
  } else {
    cap = 10;
  }

  // Charge initiale réaliste (50% à 66% d'occupation sur les profils réels, 42% à 58% sinon)
  const initialLoad = prof
    ? Math.min(cap - 2, Math.max(1, Math.floor(cap * (0.50 + (h[0] % 5) * 0.04))))
    : Math.min(cap - 2, Math.max(2, Math.floor(cap * (0.42 + (h[0] % 5) * 0.04))));

  return {
    id: "h_" + h[0],
    rawId: h[0],
    n: name,
    c: city,
    pos: [h[2], h[3]],
    cat: cat,
    catTitle: catTitle,
    hasEmergency: hasEmergency,
    sp: spList,
    cap: cap,
    baseCap: cap,
    load: initialLoad,
    realServices: prof ? Object.assign({}, prof.services) : null,
    realSource: prof ? prof.source : "",
    realNotes: prof ? (prof.notes || "") : "",
    serviceSchedules: (prof && prof.serviceSchedules) ? JSON.parse(JSON.stringify(prof.serviceSchedules)) : null
  };
}) : [
  { id: "chu", n: "CHU Caen Côte de Nacre", c: "Caen", pos: [49.2034, -0.3578], cat: "chu", catTitle: "Centre Hospitalier Universitaire", hasEmergency: true, sp: REAL_HOSP_PROFILES.chu.sp.slice(), cap: 1244, baseCap: 1244, load: 622, realServices: Object.assign({}, REAL_HOSP_PROFILES.chu.services), realSource: REAL_HOSP_PROFILES.chu.source, realNotes: REAL_HOSP_PROFILES.chu.notes },
  { id: "cli", n: "Hôpital privé Saint-Martin Caen", c: "Caen", pos: [49.1981, -0.3813], cat: "clinique", catTitle: "Clinique Privée", hasEmergency: true, sp: REAL_HOSP_PROFILES.cli.sp.slice(), cap: 353, baseCap: 353, load: 180, realServices: Object.assign({}, REAL_HOSP_PROFILES.cli.services), realSource: REAL_HOSP_PROFILES.cli.source, realNotes: REAL_HOSP_PROFILES.cli.notes },
  { id: "lis", n: "CH Robert Bisson Lisieux", c: "Lisieux", pos: [49.1461, 0.2318], cat: "ch", catTitle: "Centre Hospitalier", hasEmergency: true, sp: REAL_HOSP_PROFILES.lis.sp.slice(), cap: 366, baseCap: 366, load: 185, realServices: Object.assign({}, REAL_HOSP_PROFILES.lis.services), realSource: REAL_HOSP_PROFILES.lis.source, realNotes: REAL_HOSP_PROFILES.lis.notes },
  { id: "bay", n: "CH Aunay-Bayeux (Bayeux)", c: "Bayeux", pos: [49.2748, -0.7019], cat: "ch", catTitle: "Centre Hospitalier", hasEmergency: true, sp: REAL_HOSP_PROFILES.bay.sp.slice(), cap: 295, baseCap: 295, load: 150, realServices: Object.assign({}, REAL_HOSP_PROFILES.bay.services), realSource: REAL_HOSP_PROFILES.bay.source, realNotes: REAL_HOSP_PROFILES.bay.notes },
  { id: "vir", n: "CH Vire Normandie", c: "Vire", pos: [48.8373, -0.8855], cat: "ch", catTitle: "Centre Hospitalier", hasEmergency: true, sp: REAL_HOSP_PROFILES.vir.sp.slice(), cap: 114, baseCap: 114, load: 60, realServices: Object.assign({}, REAL_HOSP_PROFILES.vir.services), realSource: REAL_HOSP_PROFILES.vir.source, realNotes: REAL_HOSP_PROFILES.vir.notes },
  { id: "fal", n: "CH Falaise", c: "Falaise", pos: [48.8915, -0.2049], cat: "ch", catTitle: "Centre Hospitalier", hasEmergency: true, sp: REAL_HOSP_PROFILES.fal.sp.slice(), cap: 135, baseCap: 135, load: 68, realServices: Object.assign({}, REAL_HOSP_PROFILES.fal.services), realSource: REAL_HOSP_PROFILES.fal.source, realNotes: REAL_HOSP_PROFILES.fal.notes, serviceSchedules: JSON.parse(JSON.stringify(REAL_HOSP_PROFILES.fal.serviceSchedules)) },
  { id: "hon", n: "CH Côte Fleurie (Honfleur)", c: "Honfleur", pos: [49.4069, 0.2247], cat: "ch", catTitle: "Centre Hospitalier", hasEmergency: false, sp: REAL_HOSP_PROFILES.hon.sp.slice(), cap: 70, baseCap: 70, load: 35, realServices: Object.assign({}, REAL_HOSP_PROFILES.hon.services), realSource: REAL_HOSP_PROFILES.hon.source, realNotes: REAL_HOSP_PROFILES.hon.notes }
];

const SPN = {
  urgences: "Urgences générales",
  cardio: "Cardiologie / USIC",
  trauma: "Traumatologie / Déchocage",
  pediatrie: "Pédiatrie",
  maternite: "Maternité / Obstétrique",
  neuro: "Neurologie / UNV",
  brules: "Grands Brûlés",
  oncologie: "Cancérologie / Oncologie",
  psychiatrie: "Psychiatrie",
  smr: "Soins Médicaux & Réadaptation",
  reeduc: "Rééducation / Convalescence"
};

// Lieux réels de noyades et sauvetages aquatiques (Littoral & Rivières/Lacs du Calvados)
const WATER_SPOTS = IS_GEN_DEPT ? (DEPT_EXTRA.waterSpots || []) : [
  // 1. ZONES MARITIMES & LITTORAL (Manche / Baie de Seine / Côte de Nacre / Côte Fleurie — points vérifiés en mer au nord du trait de côte OSM)
  { type: "mer", waterKind: "mer", commune: "Ouistreham", addr: "Esplanade Lofi", landmark: "au large de la plage Riva-Bella (poste SNSM)", pos: [49.29545, -0.2520],
    opening: "À l'aide, un baigneur a coulé au large de la plage Riva-Bella, on ne le voit plus remonter !",
    desc: "Baigneur emporté par le fort courant au large de la plage de Riva-Bella, plusieurs témoins sur la digue." },
  { type: "mer", waterKind: "mer", commune: "Courseulles-sur-Mer", addr: "Place du 6 Juin", landmark: "près de la jetée Est et du chenal du port", pos: [49.34080, -0.4570],
    opening: "Venez vite, un adolescent a été aspiré par le courant dans le chenal du port !",
    desc: "Jeune emporté par le courant de marée descendante au niveau du chenal d'accès au port de Courseulles." },
  { type: "mer", waterKind: "mer", commune: "Deauville", addr: "Promenade des Planches", landmark: "face au poste de secours central", pos: [49.37152, 0.0680],
    opening: "Urgence absolue, deux personnes se noient au large des Planches de Deauville !",
    desc: "Deux baigneurs en grande difficulté au-delà des bouées de 300m, l'un d'eux a disparu sous l'eau." },
  { type: "mer", waterKind: "mer", commune: "Trouville-sur-Mer", addr: "Boulevard de la Cahotte", landmark: "au bout de la jetée des pêcheurs", pos: [49.37597, 0.0780],
    opening: "Un pêcheur est tombé de la jetée dans les rouleaux, il ne sait pas nager !",
    desc: "Chute d'un promeneur depuis la jetée de Trouville dans une mer agitée avec fort clapot." },
  { type: "mer", waterKind: "mer", commune: "Cabourg", addr: "Promenade Marcel Proust", landmark: "plage centrale face au casino", pos: [49.29860, -0.1170],
    opening: "Un enfant a été emporté par une vague sur la plage de Cabourg, vite !",
    desc: "Enfant en arrêt respiratoire sorti de l'eau par des baigneurs, massage cardiaque débuté sur le sable." },
  { type: "mer", waterKind: "mer", commune: "Houlgate", addr: "Promenade Roland Garros", landmark: "au pied des falaises des Vaches Noires", pos: [49.31004, -0.0720],
    opening: "Deux promeneurs sont piégés par la marée sous les falaises, l'eau leur arrive aux épaules !",
    desc: "Personnes encerclées par la marée montante sous les falaises des Vaches Noires, début d'hypothermie." },
  { type: "mer", waterKind: "mer", commune: "Villers-sur-Mer", addr: "Rue Jean Mermoz", landmark: "face au poste de surveillance de baignade", pos: [49.33289, 0.0030],
    opening: "Un véliplanchiste a démâté au large, il dérive et n'a plus de force !",
    desc: "Naufrage d'une embarcation légère au large de Villers-sur-Mer, véliplanchiste épuisé dans l'eau froide." },
  { type: "mer", waterKind: "mer", commune: "Grandcamp-Maisy", addr: "Quai Crampon", landmark: "près de la plage de Grandcamp", pos: [49.39484, -1.0420],
    opening: "Quelqu'un s'est noyé près des parcs à huîtres, il est inconscient sur le sable !",
    desc: "Noyade stade 4 sur la plage de Grandcamp, victime inconsciente en arrêt cardiorespiratoire." },
  { type: "mer", waterKind: "mer", commune: "Honfleur", addr: "Boulevard Charles V", landmark: "au niveau de la plage du Butin (estuaire Seine)", pos: [49.43106, 0.2210],
    opening: "Un homme a été emporté par le violent mascaret dans l'estuaire de la Seine !",
    desc: "Baigneur piégé par les courants violents du chenal de l'estuaire de la Seine à Honfleur." },
  { type: "mer", waterKind: "mer", commune: "Dives-sur-Mer", addr: "Port Guillaume", landmark: "chenal maritime de l'estuaire de la Dives", pos: [49.30135, -0.1030],
    opening: "Un plaisancier est tombé de son bateau dans le chenal, il a sombré !",
    desc: "Chute accidentelle d'un skipper dans les eaux profondes du port Guillaume à Dives-sur-Mer." },
  { type: "mer", waterKind: "mer", commune: "Port-en-Bessin-Huppain", addr: "Quai Félix Faure", landmark: "près de l'avant-port et des brise-lames", pos: [49.35603, -0.7560],
    opening: "Une vague a balayé un pêcheur sur les rochers de la digue, il a coulé !",
    desc: "Pêcheur à pied projeté à la mer contre les rochers de la jetée de Port-en-Bessin." },
  { type: "mer", waterKind: "mer", commune: "Luc-sur-Mer", addr: "Rue de la Mer", landmark: "au bout de la jetée des pêcheurs de Luc", pos: [49.32534, -0.3540],
    opening: "Une personne a sauté dans la mer depuis la jetée de Luc et ne bouge plus !",
    desc: "Chute de la jetée dans l'eau peu profonde, suspicion traumatisme rachidien et noyade." },
  { type: "mer", waterKind: "mer", commune: "Saint-Aubin-sur-Mer", addr: "Digue de mer", landmark: "face au poste SNSM de Saint-Aubin", pos: [49.33884, -0.4260],
    opening: "Un nageur a fait un malaise au large, des témoins le ramènent inanimé !",
    desc: "Noyade consécutive à un malaise vagal en eau froide, cyanose marquée." },
  { type: "mer", waterKind: "mer", commune: "Merville-Franceville-Plage", addr: "Avenue de la Mer", landmark: "embouchure de la baie de l'Orne", pos: [49.28999, -0.2030],
    opening: "Un kitesurfeur est en détresse dans la baie de l'Orne, aile immergée !",
    desc: "Pratiquant de sports nautiques en difficulté dans les courants de la baie de l'Orne." },

  // 2. FLEUVES, RIVIÈRES, CANAUX & PLANS D'EAU INTÉRIEURS (coordonnées OSM exactes sur l'eau)
  { type: "riviere", waterKind: "canal", commune: "Caen", addr: "Quai Vendeuvre", landmark: "Bassin Saint-Pierre (Port de plaisance)", pos: [49.18311, -0.35477],
    opening: "Au secours ! Quelqu'un vient de basculer dans le Bassin Saint-Pierre depuis le quai !",
    desc: "Chute accidentelle d'un passant dans le Bassin Saint-Pierre à Caen, la victime se débat dans l'eau." },
  { type: "riviere", waterKind: "riviere", commune: "Caen", addr: "Quai François Mitterrand", landmark: "berges de l'Orne sous le pont Bir-Hakeim", pos: [49.17994, -0.34839],
    opening: "Une personne s'est jetée dans l'Orne depuis le pont, le courant l'emporte !",
    desc: "Chute d'un individu dans l'Orne en crue, emporté par le flux vers l'aval." },
  { type: "riviere", waterKind: "riviere", commune: "Caen", addr: "Chemin de halage de l'Orne", landmark: "Prairie de Caen / Cours Koenig", pos: [49.17067, -0.36668],
    opening: "Un joggeur a glissé dans l'Orne, il est accroché à une branche mais ses forces lâchent !",
    desc: "Personne immergée jusqu'au torse dans les eaux tumultueuses de l'Orne, risque imminent d'immersion totale." },
  { type: "riviere", waterKind: "canal", commune: "Hérouville-Saint-Clair", addr: "Presqu'île d'Hérouville", landmark: "canal maritime de Caen à la mer (quai de Calix)", pos: [49.20718, -0.31422],
    opening: "Il y a une personne qui se noie dans le canal maritime, venez immédiatement !",
    desc: "Personne tombée dans le canal de Caen à la mer, eau glaciale et berges en béton infranchissables." },
  { type: "riviere", waterKind: "canal", commune: "Blainville-sur-Orne", addr: "Rue de la Libération", landmark: "canal maritime près du pont Pegasus Bridge", pos: [49.24200, -0.27451],
    opening: "Une barque s'est retournée sur le canal, deux personnes sont sous l'eau !",
    desc: "Chavirage d'embarcation sur le canal maritime à Blainville, sauvetage nautique d'urgence." },
  { type: "riviere", waterKind: "riviere", commune: "Clécy", addr: "Rochers des Parcs", landmark: "berges de l'Orne (Base nautique de canoë de Clécy)", pos: [48.91757, -0.47553],
    opening: "Un kayak s'est coincé dans les rochers de l'Orne, le rameur a la tête sous l'eau !",
    desc: "Accident d'eau vive en Suisse Normande : kayakiste coincé par le courant sous les branches d'un saule." },
  { type: "riviere", waterKind: "riviere", commune: "Thury-Harcourt", addr: "Chemin du Traspy", landmark: "berges de l'Orne (Base de plein air du Traspy)", pos: [48.98107, -0.48444],
    opening: "Un enfant a glissé dans les tourbillons de l'Orne près du barrage du Traspy !",
    desc: "Enfant de 8 ans immergé dans l'Orne, sorti inconscient par son père, besoin de réanimation urgente." },
  { type: "riviere", waterKind: "riviere", commune: "Pont-d'Ouilly", addr: "Rue de la Halte", landmark: "confluence de l'Orne et du Noireau", pos: [48.87433, -0.41106],
    opening: "Un jeune a plongé au barrage de Pont-d'Ouilly et n'est pas remonté à la surface !",
    desc: "Suspicion de noyade au pied du déversoir de Pont-d'Ouilly, remous violents." },
  { type: "lac", waterKind: "lac", commune: "Pont-l'Évêque", addr: "Chemin du Lac", landmark: "Lac de Pont-l'Évêque (Base nautique et de loisirs)", pos: [49.27532, 0.19975],
    opening: "Un baigneur a coulé dans la zone profonde du lac de Pont-l'Évêque !",
    desc: "Noyade en plan d'eau douce au lac de Pont-l'Évêque, disparue à 20 mètres du rivage." },
  { type: "riviere", waterKind: "riviere", commune: "Pont-l'Évêque", addr: "Rue de Gehard", landmark: "berges de la Touques sous le pont", pos: [49.28377, 0.18242],
    opening: "Une personne âgée est tombée dans la rivière la Touques en voulant rattraper son chien !",
    desc: "Femme de 75 ans en hypothermie dans la rivière la Touques à Pont-l'Évêque." },
  { type: "lac", waterKind: "lac", commune: "Vire", addr: "Site de la Dathée", landmark: "Lac de la Dathée (Base nautique et de voile)", pos: [48.80936, -0.95306],
    opening: "Un catamaran a chaviré au milieu du lac de la Dathée, le marin est piégé !",
    desc: "Voilier retourné sur le lac de la Dathée, navigateur sous la coque en détresse vitale." },
  { type: "riviere", waterKind: "riviere", commune: "Vire", addr: "Rue des Écluses", landmark: "berges de la Vire près de l'écluse", pos: [48.83693, -0.89469],
    opening: "Un homme a basculé dans la rivière la Vire, le courant est très puissant !",
    desc: "Noyade en rivière sur la commune de Vire Normandie, victime immergée dans les remous de l'écluse." },
  { type: "riviere", waterKind: "riviere", commune: "Lisieux", addr: "Quai des Remparts", landmark: "berges de la Touques / confluence Orbiquet", pos: [49.14739, 0.22250],
    opening: "Une femme est tombée dans la Touques depuis les berges à Lisieux, elle coule !",
    desc: "Immersion accidentelle dans la Touques à Lisieux, témoin maintenant la victime hors de l'eau." },
  { type: "riviere", waterKind: "riviere", commune: "Bayeux", addr: "Boulevard d'Eindhoven", landmark: "Parc et berges de l'Aure (Vieux Moulin)", pos: [49.27052, -0.70365],
    opening: "Un homme inconscient flotte dans la rivière l'Aure près du vieux moulin !",
    desc: "Victime en arrêt cardiorespiratoire découverte dans la rivière l'Aure à Bayeux." },
  { type: "riviere", waterKind: "riviere", commune: "Creully", addr: "Chemin du Moulin", landmark: "bords de la rivière la Seulles près du pont médiéval", pos: [49.28559, -0.54592],
    opening: "Un enfant est tombé dans la Seulles en crue, l'eau l'emporte !",
    desc: "Enfant entraîné par le courant de la Seulles à Creully, intercepté par un passant." }
];

// Lieux réels d'accidents sur autoroutes et voies rapides du Calvados (A13, A84, A88, N814 Périphérique, RN13, D515)
// Positionnés avec précision chirurgicale sur les axes autoroutiers réels (et non en plein centre-ville piéton)
const MOTORWAY_SPOTS = IS_GEN_DEPT ? (DEPT_EXTRA.motorwaySpots || []) : [
  // 1. AUTOROUTE A13 (Autoroute de Normandie - Paris / Caen / Cherbourg)
  {
    axis: "Autoroute A13 (Normandie)",
    commune: "Mondeville",
    addr: "Autoroute A13 - PK 228 (Sens Paris -> Caen)",
    landmark: "Jonction N814 Périphérique Est / Sortie 1 Mondeville",
    pos: [49.16752, -0.27527],
    opening: "Il y a un gros carton sur l'A13 juste avant d'arriver sur le périph de Caen, voie de gauche !",
    desc: "Carambolage 3 véhicules sur l'A13 sens province, voie de gauche neutralisée, fort ralentissement."
  },
  {
    axis: "Autoroute A13 (Normandie)",
    commune: "Giberville",
    addr: "Autoroute A13 - PK 225 (Sens Caen -> Paris)",
    landmark: "Échangeur 30 Giberville / Démouville",
    pos: [49.16816, -0.23512],
    opening: "Une voiture vient de faire des tonneaux sur l'A13 après la sortie Giberville !",
    desc: "Perte de contrôle à forte vitesse sur l'A13, véhicule sur le toit sur la bande d'arrêt d'urgence."
  },
  {
    axis: "Autoroute A13 (Normandie)",
    commune: "Troarn",
    addr: "Autoroute A13 - PK 218 (Sens Paris -> Caen)",
    landmark: "Échangeur 31 Troarn / Sannerville",
    pos: [49.20008, -0.17746],
    opening: "Accident entre un poids lourd et une voiture sur l'autoroute A13 à hauteur de Troarn !",
    desc: "Collision camion contre véhicule léger sur l'A13, camion en portefeuille barrant deux voies."
  },
  {
    axis: "Autoroute A13 (Normandie)",
    commune: "Dozulé",
    addr: "Autoroute A13 - PK 205 (Sens Caen -> Paris)",
    landmark: "Aire de service de Dozulé / Pays d'Auge",
    pos: [49.23397, -0.05337],
    opening: "Urgence sur l'autoroute A13, un fourgon a percuté la glissière centrale devant l'aire de Dozulé !",
    desc: "Fourgon encastré dans le rail de sécurité central, glissière défoncée, projection de débris."
  },
  {
    axis: "Autoroute A13 (Normandie)",
    commune: "Annebault",
    addr: "Autoroute A13 - PK 196 (Sens Paris -> Caen)",
    landmark: "Bifurcation A13 / A132 vers Deauville-Trouville",
    pos: [49.24583, 0.04281],
    opening: "Collision par l'arrière sur l'A13 à la bifurcation pour Deauville, il y a de la fumée !",
    desc: "Choc violent à l'embranchement de l'A132, début d'incendie moteur rapidement éteint par témoins."
  },
  {
    axis: "Autoroute A13 (Normandie)",
    commune: "Pont-l'Évêque",
    addr: "Autoroute A13 - PK 188 (Sens Caen -> Paris)",
    landmark: "Échangeur 32 Pont-l'Évêque / Lisieux",
    pos: [49.26201, 0.12776],
    opening: "Accident sur l'A13 à Pont-l'Évêque, deux voitures encastrées sur la voie médiane !",
    desc: "Suraccident sur autoroute A13 suite à un freinage d'urgence, deux personnes blessées."
  },
  {
    axis: "Autoroute A13 (Normandie)",
    commune: "Quetteville",
    addr: "Autoroute A13 - PK 178 (Sens Paris -> Caen)",
    landmark: "Barrière de péage de Quetteville / Jonction A29 Pont de Normandie",
    pos: [49.29894, 0.22606],
    opening: "Un véhicule a percuté de plein fouet un ilot de péage sur l'A13 à Quetteville !",
    desc: "Choc violent contre le muret en béton d'une cabine de péage, conducteur piégé."
  },

  // 2. BOULEVARD PÉRIPHÉRIQUE DE CAEN (N814 - Voie Rapide Urbaine 90 km/h)
  {
    axis: "Boulevard Périphérique N814 (Est)",
    commune: "Mondeville",
    addr: "N814 Périphérique Est - Viaduc de Calix (Sens Intérieur)",
    landmark: "Sommet du tablier du Viaduc de Calix surplombant le canal",
    pos: [49.18420, -0.32742],
    opening: "Carambolage en haut du Viaduc de Calix sur le périph, c'est complètement bloqué !",
    desc: "Accident en chaîne de 4 véhicules sur le Viaduc de Calix, risque de suraccident majeur."
  },
  {
    axis: "Boulevard Périphérique N814 (Sud)",
    commune: "Ifs",
    addr: "N814 Périphérique Sud - Sortie 13 Porte d'Espagne (Sens Extérieur)",
    landmark: "Bretelle d'accès vers la N158 Falaise / Alençon",
    pos: [49.14678, -0.34688],
    opening: "Grave accident au niveau de la Porte d'Espagne sur le périphérique sud, une voiture a fauché le rail !",
    desc: "VL ayant fait plusieurs embardées sur le périphérique sud, deux blessés dont un traumatisé crânien."
  },
  {
    axis: "Boulevard Périphérique N814 (Sud)",
    commune: "Fleury-sur-Orne",
    addr: "N814 Périphérique Sud - Sortie 11 Porte de Suisse Normande (Sens Intérieur)",
    landmark: "Viaduc sur l'Orne / Échangeur Fleury",
    pos: [49.14341, -0.36329],
    opening: "Deux voitures se sont percutées sur le pont du périph au-dessus de l'Orne à Fleury !",
    desc: "Collision latérale sur la voie rapide N814, circulation ralentie sur une seule voie."
  },
  {
    axis: "Boulevard Périphérique N814 (Ouest)",
    commune: "Bretteville-sur-Odon",
    addr: "N814 Périphérique Ouest - Sortie 9 Porte de Bretagne (Sens Extérieur)",
    landmark: "Échangeur A84 vers Rennes / Verson",
    pos: [49.16502, -0.42821],
    opening: "Une voiture a raté la sortie A84 et a tapé les balises de sécurité à pleine vitesse !",
    desc: "Choc violent contre le musoir de divergence du périphérique ouest vers l'A84."
  },
  {
    axis: "Boulevard Périphérique N814 (Ouest)",
    commune: "Caen",
    addr: "N814 Périphérique Ouest - Sortie 8 Porte du Bessin (Sens Intérieur)",
    landmark: "Échangeur RN13 Cherbourg / Carpiquet",
    pos: [49.19551, -0.40184],
    opening: "Accident sur le périph à la Porte du Bessin, une camionnette est couchée sur le flanc !",
    desc: "Fourgonnette renversée en travers des deux voies de circulation, chargement répandu au sol."
  },
  {
    axis: "Boulevard Périphérique N814 (Nord)",
    commune: "Caen",
    addr: "N814 Périphérique Nord - Sortie 5 Porte d'Angleterre (Sens Extérieur)",
    landmark: "Face au CHU Côte de Nacre / Échangeur D7 Courseulles",
    pos: [49.20255, -0.36231],
    opening: "Accident avec motard sur le périphérique nord juste en face du CHU, le pilote est au sol !",
    desc: "Accident impliquant une moto et un VL sur la voie rapide nord, pilote au sol conscient avec multiples fractures."
  },

  // 3. AUTOROUTE A84 (Autoroute des Estuaires - Caen / Rennes)
  {
    axis: "Autoroute A84 (Estuaires)",
    commune: "Verson",
    addr: "Autoroute A84 - PK 2 (Sens Caen -> Rennes)",
    landmark: "Sortie 48 Verson / Bretteville-sur-Odon",
    pos: [49.16347, -0.44252],
    opening: "Deux voitures accidentées sur l'autoroute A84 à hauteur de la sortie Verson !",
    desc: "Collision sur autoroute A84 après l'insertion de Verson, voie de droite coupée."
  },
  {
    axis: "Autoroute A84 (Estuaires)",
    commune: "Tourville-sur-Odon",
    addr: "Autoroute A84 - PK 8 (Sens Rennes -> Caen)",
    landmark: "Sortie 47 Mondrainville / Grainville-sur-Odon",
    pos: [49.14731, -0.51053],
    opening: "Un monospace a glissé sous la pluie sur l'A84 et a percuté le terre-plein central !",
    desc: "Aquaplaning sur autoroute A84, véhicule immobilisé en voie de gauche, balisage DIRNO requis."
  },
  {
    axis: "Autoroute A84 (Estuaires)",
    commune: "Noyers-Bocage",
    addr: "Autoroute A84 - PK 15 (Sens Caen -> Rennes)",
    landmark: "Sortie 45 Bougy / Noyers-Bocage",
    pos: [49.12082, -0.57408],
    opening: "Gros choc par l'arrière sur l'autoroute A84 à Noyers-Bocage, un blessé coincé à bord !",
    desc: "Collision à haute vitesse, déformation importante de l'habitacle nécessitant désincarcération."
  },
  {
    axis: "Autoroute A84 (Estuaires)",
    commune: "Villers-Bocage",
    addr: "Autoroute A84 - PK 23 (Sens Rennes -> Caen)",
    landmark: "Sortie 44 Villers-Bocage / Aunay-sur-Odon",
    pos: [49.06777, -0.66450],
    opening: "Un semi-remorque a mordu le bas-côté et s'est couché sur l'A84 à Villers-Bocage !",
    desc: "Poids lourd couché sur le flanc sur l'A84, réservoir percé, deux voies neutralisées."
  },
  {
    axis: "Autoroute A84 (Estuaires)",
    commune: "Saint-Martin-des-Besaces",
    addr: "Autoroute A84 - PK 38 (Sens Caen -> Rennes)",
    landmark: "Sortie 41 Saint-Martin-des-Besaces / Aire de la Baie",
    pos: [49.01666, -0.84779],
    opening: "Accident grave sur l'A84 dans la descente de Saint-Martin-des-Besaces, plusieurs blessés !",
    desc: "Carambolage par temps de brouillard sur l'A84 dans les collines du Bocage Normand."
  },

  // 4. AUTOROUTE A88 (Caen / Falaise / Sées)
  {
    axis: "Autoroute A88",
    commune: "Potigny",
    addr: "Autoroute A88 - PK 18 (Sens Caen -> Falaise)",
    landmark: "Échangeur 11 Potigny / Soumont-Saint-Quentin",
    pos: [49.00912, -0.26171],
    opening: "Une voiture est sortie de la route à pleine vitesse sur l'A88 près de Potigny !",
    desc: "Sortie de chaussée sur autoroute A88, véhicule dans le fossé après plusieurs tonneaux."
  },
  {
    axis: "Autoroute A88",
    commune: "Falaise",
    addr: "Autoroute A88 - PK 28 (Sens Falaise -> Caen)",
    landmark: "Sortie 13 Falaise Ouest / ZI Guibray",
    pos: [48.91036, -0.21125],
    opening: "Collision entre deux voitures sur l'A88 à la hauteur de la sortie Falaise-Nord !",
    desc: "Choc violent sur la 2x2 voies A88, conducteurs blessés, balisage d'urgence nécessaire."
  },

  // 5. RN13 (Voie express 2x2 voies Caen / Cherbourg)
  {
    axis: "RN13 (Voie Express 2x2)",
    commune: "Rots",
    addr: "RN13 Voie Express - PK 10 (Sens Caen -> Bayeux)",
    landmark: "Échangeur commercial de Rots / Bretelle zone d'activité",
    pos: [49.20262, -0.49331],
    opening: "Accident sur la RN13 2x2 voies au niveau de Rots, une voiture a tapé le rail !",
    desc: "Perte de contrôle sur la RN13 à hauteur de Rots, débris sur les deux voies."
  },
  {
    axis: "RN13 (Voie Express 2x2)",
    commune: "Bayeux",
    addr: "RN13 Contournement Sud - PK 28 (Sens Cherbourg -> Caen)",
    landmark: "Échangeur 37 Saint-Martin-des-Entrées / Bayeux Sud",
    pos: [49.25508, -0.72317],
    opening: "Gros choc sur la voie rapide de Bayeux, une voiture immobilisée au milieu des voies !",
    desc: "Accident à l'échangeur sud de Bayeux sur la 2x2 voies RN13, 2 blessés légers."
  },

  // 6. D515 (Axe rapide 2x2 voies Caen / Ouistreham)
  {
    axis: "D515 (Axe Rapide Caen-Ouistreham)",
    commune: "Bénouville",
    addr: "D515 Voie Rapide - PK 8 (Sens Caen -> Ouistreham)",
    landmark: "Échangeur Bénouville / Passerelle Pegasus Bridge",
    pos: [49.24262, -0.29083],
    opening: "Collision sur la 4-voies D515 en direction de Ouistreham à hauteur de Bénouville !",
    desc: "Accident sur la voie rapide D515 reliant Caen au port de Ouistreham, un véhicule en toupie."
  }
];

// Zones maritimes au large (Sauvetage en mer SNSM & Gendarmerie Maritime — départements côtiers uniquement)
const MARITIME_SPOTS = !IS_COASTAL_DEPT ? [] : (
  (IS_GEN_DEPT && Array.isArray(DEPT_EXTRA.maritimeSpots) && DEPT_EXTRA.maritimeSpots.length)
    ? DEPT_EXTRA.maritimeSpots
    : IS_GEN_DEPT
      ? (typeof WATER_SPOTS !== "undefined" ? WATER_SPOTS.filter(w => w.type === "mer").map(w => ({
          zone: "Au large de " + (w.commune || w.addr || "la côte"),
          commune: w.commune || "",
          addr: "Zone maritime au large de " + (w.commune || w.addr || "la côte"),
          landmark: w.landmark || ("au large de " + (w.commune || "")),
          pos: w.pos
        })) : [])
      : [
        { zone: "Baie des Veys / Large de Grandcamp Ouest", commune: "Grandcamp-Maisy", addr: "Large de la Baie des Veys (Manche - 1,8 mille)", landmark: "zone nautique à 2,5 km au large des parcs ostréicoles de Grandcamp", pos: [49.4270, -1.1050] },
        { zone: "Large de Grandcamp-Maisy", commune: "Grandcamp-Maisy", addr: "Au large du port de Grandcamp-Maisy (1,5 mille nautique)", landmark: "chenal extérieur à 2,5 km au nord des jetées de Grandcamp", pos: [49.4175, -1.0450] },
        { zone: "Large d'Omaha Beach / Vierville", commune: "Grandcamp-Maisy", addr: "Secteur maritime Omaha Beach - Vierville-sur-Mer (1,6 mille)", landmark: "bande côtière au large de Saint-Laurent-sur-Mer / Colleville", pos: [49.4042, -0.8750] },
        { zone: "Large de Port-en-Bessin", commune: "Port-en-Bessin-Huppain", addr: "Atterrages du port de Port-en-Bessin (1,5 mille)", landmark: "axe d'entrée des chalutiers au large de Port-en-Bessin", pos: [49.3756, -0.7550] },
        { zone: "Large d'Arromanches / Asnelles", commune: "Arromanches-les-Bains", addr: "Rade du Port Artificiel / Large d'Arromanches (1,4 mille)", landmark: "au large des caissons Phoenix d'Arromanches", pos: [49.3640, -0.6150] },
        { zone: "Large de Courseulles-sur-Mer", commune: "Courseulles-sur-Mer", addr: "Au large de Courseulles / Bernières-sur-Mer (1,5 mille)", landmark: "zone nautique de la Côte de Nacre au nord de la jetée Est", pos: [49.3600, -0.4550] },
        { zone: "Large de Saint-Aubin / Luc-sur-Mer", commune: "Luc-sur-Mer", addr: "Au large de Saint-Aubin-sur-Mer / Luc-sur-Mer (1,5 mille)", landmark: "secteur plaisance et bouée de balisage Côte de Nacre", pos: [49.3554, -0.3700] },
        { zone: "Large de Ouistreham / Lion-sur-Mer", commune: "Ouistreham", addr: "Chenal d'approche du port de Ouistreham (1,8 mille)", landmark: "grande rade de Ouistreham / bouées d'atterrissage du canal", pos: [49.3180, -0.2500] },
        { zone: "Large de Cabourg / Dives-sur-Mer", commune: "Dives-sur-Mer", addr: "Estuaire de la Dives / Large de Cabourg-Port Guillaume (1,6 mille)", landmark: "zone de navigation au nord du chenal de Port Guillaume", pos: [49.3220, -0.1050] },
        { zone: "Large d'Houlgate / Villers-sur-Mer", commune: "Houlgate", addr: "Au large des falaises des Vaches Noires / Villers-sur-Mer (1,8 mille)", landmark: "zone maritime entre Houlgate et Villers-sur-Mer", pos: [49.3450, -0.0250] },
        { zone: "Large de Trouville / Deauville", commune: "Deauville", addr: "Rade de Deauville-Trouville (1,8 mille nautique)", landmark: "mouillage extérieur au large des Planches et de Port-Deauville", pos: [49.3980, 0.0700] },
        { zone: "Estuaire de la Seine / Large de Honfleur", commune: "Honfleur", addr: "Chenal sud de l'Estuaire de la Seine / Large de Honfleur", landmark: "zone d'attente maritime devant l'entrée du port de Honfleur", pos: [49.4420, 0.1900] }
      ]
);

function findMaritimeSpot(queryOrPos){
  if (!IS_COASTAL_DEPT || !MARITIME_SPOTS.length) return null;
  if (!queryOrPos) return R(MARITIME_SPOTS);
  if (typeof queryOrPos === "string") {
    const s = queryOrPos.toLowerCase().trim();
    if (!s) return R(MARITIME_SPOTS);
    const byCommune = MARITIME_SPOTS.filter(sp => sp.commune && (sp.commune.toLowerCase() === s || s.includes(sp.commune.toLowerCase())));
    if (byCommune.length > 0) return R(byCommune);
    const byText = MARITIME_SPOTS.filter(sp => (sp.zone + " " + sp.addr + " " + sp.landmark).toLowerCase().includes(s));
    if (byText.length > 0) return R(byText);
  } else if (Array.isArray(queryOrPos) && queryOrPos.length === 2 && !isNaN(queryOrPos[0])) {
    let best = null, bd = Infinity;
    MARITIME_SPOTS.forEach(sp => {
      const d = (sp.pos[0] - queryOrPos[0])**2 + (sp.pos[1] - queryOrPos[1])**2;
      if (d < bd) { bd = d; best = sp; }
    });
    return best;
  }
  return R(MARITIME_SPOTS);
}

// Recherche ou sélection d'un spot autoroutier vérifié (axe prioritaire sur commune)
function findMotorwaySpot(queryOrPos){
  if (typeof MOTORWAY_SPOTS === "undefined" || !MOTORWAY_SPOTS.length) return null;
  if (!queryOrPos) return R(MOTORWAY_SPOTS);
  if (typeof queryOrPos === "string") {
    const s = queryOrPos.toLowerCase().trim();
    if (!s) return R(MOTORWAY_SPOTS);
    // 1. Identification prioritaire de l'axe routier mentionné dans la requête
    let byAxis = [];
    if (/\ba\s*13\b/.test(s) || s.includes("autoroute de normandie")) byAxis = MOTORWAY_SPOTS.filter(sp => /\ba\s*13\b/i.test(sp.axis) || /\ba\s*13\b/i.test(sp.addr));
    else if (/\ba\s*84\b/.test(s) || s.includes("estuaires")) byAxis = MOTORWAY_SPOTS.filter(sp => /\ba\s*84\b/i.test(sp.axis));
    else if (/\ba\s*88\b/.test(s) || /\bn\s*158\b/.test(s)) byAxis = MOTORWAY_SPOTS.filter(sp => /\ba\s*88\b/i.test(sp.axis));
    else if (s.includes("périph") || s.includes("periph") || /\bn\s*814\b/.test(s) || s.includes("calix")) byAxis = MOTORWAY_SPOTS.filter(sp => /\bn\s*814\b/i.test(sp.axis));
    else if (/\br?n\s*13\b/.test(s)) byAxis = MOTORWAY_SPOTS.filter(sp => /\br?n\s*13\b/i.test(sp.axis));
    else if (/\bd\s*515\b/.test(s)) byAxis = MOTORWAY_SPOTS.filter(sp => /\bd\s*515\b/i.test(sp.axis));
    else {
      const mRef = s.match(/\b([anrd]n?\s*\d{1,4})\b/i);
      if (mRef) {
        const normRef = mRef[1].replace(/\s+/g, "").toLowerCase();
        byAxis = MOTORWAY_SPOTS.filter(sp => (sp.axis + " " + sp.addr).toLowerCase().replace(/\s+/g, "").includes(normRef));
      }
    }
    const pool = byAxis.length > 0 ? byAxis : MOTORWAY_SPOTS;
    // 2. Affinage par commune à l'intérieur de l'axe identifié (ex: "A13 Mondeville" != "N814 Mondeville")
    const byCommune = pool.filter(sp => sp.commune.toLowerCase() === s || s.includes(sp.commune.toLowerCase()));
    if (byCommune.length > 0) return R(byCommune);
    // 3. Recherche dans adresse ou repère au sein de l'axe identifié
    const byText = pool.filter(sp => sp.addr.toLowerCase().includes(s) || sp.landmark.toLowerCase().includes(s));
    if (byText.length > 0) return R(byText);
    if (byAxis.length > 0) return R(byAxis);
  } else if (Array.isArray(queryOrPos) && queryOrPos.length === 2 && !isNaN(queryOrPos[0])) {
    // 4. Recherche du spot autoroutier le plus proche
    let best = null, bd = Infinity;
    MOTORWAY_SPOTS.forEach(sp => {
      const d = (sp.pos[0] - queryOrPos[0])**2 + (sp.pos[1] - queryOrPos[1])**2;
      if (d < bd) { bd = d; best = sp; }
    });
    return best;
  }
  return R(MOTORWAY_SPOTS);
}

// 6. Motifs d'appels opérationnels avec besoins multiservices (SDIS, SAMU, Police, Gendarmerie, Réseaux, DIRNO)
const KEYWORDS = [
  // Urgences médicales
  { id: "malaise", l: "Malaise / Perte de connaissance", n: { VSAV: 1 }, sp: "urgences", pr: 2,
    t: ["Mon mari s'est effondré dans le salon, il respire mais ne me répond pas bien.", "Une passante a fait un malaise, elle est au sol, très pâle et en sueur."] },
  { id: "thorax", l: "Douleur thoracique aiguë", n: { SMUR: 1, VSAV: 1 }, sp: "cardio", pr: 3,
    t: ["J'ai une violente douleur dans la poitrine qui irradie dans le bras gauche.", "Mon père serre sa poitrine, il a du mal à respirer et transpire abondamment."] },
  { id: "acr", l: "Arrêt cardio-respiratoire (ACR)", n: { SMUR: 1, VSAV: 2 }, sp: "cardio", pr: 3,
    t: ["Il ne respire plus du tout ! Ses lèvres sont bleues, je commence le massage cardiaque !", "Mon collègue s'est effondré en arrêt, il ne réagit à rien, à l'aide !"] },
  { id: "accouchement", l: "Accouchement inopiné", n: { SMUR: 1, VSAV: 1 }, sp: "maternite", pr: 3,
    t: ["Ma femme perd les eaux et a des contractions intenses, la tête du bébé commence à sortir !", "Le travail s'accélère, nous ne pourrons pas aller jusqu'à la maternité !"] },
  { id: "convulsions", l: "Convulsions / Détresse pédiatrique", n: { VSAV: 1 }, sp: "pediatrie", pr: 2,
    t: ["Mon bébé de 18 mois est brûlant de fièvre et convulse, ses yeux sont révulsés !", "Ma fille tremble de tout son corps et ne reprend pas connaissance, vite !"] },
  { id: "detresse_resp", l: "Détresse respiratoire / Crise d'asthme sévère", n: { SMUR: 1, VSAV: 1 }, sp: "urgences", pr: 3,
    t: ["Mon ami fait une crise d'asthme aiguë, sa ventoline ne fait rien, il étouffe !", "Je n'arrive plus à reprendre mon souffle, j'ai les lèvres cyanosées."] },
  { id: "brulure", l: "Brûlure grave / Explosion domestique", n: { SMUR: 1, VSAV: 1 }, sp: "brules", pr: 3,
    t: ["De l'huile bouillante s'est renversée sur le torse et les bras de mon fils, la peau est cloquée !", "Un retour de flamme a brûlé grièvement un homme au visage et aux mains."] },
  { id: "noyade", l: "Noyade / Sauvetage aquatique (Mer / Rivière)", n: { SAV: 1, SMUR: 1, VSAV: 1, GEND: 1 }, sp: "urgences", pr: 3,
    t: [
      "Un baigneur a coulé au large de la plage, emporté par le courant marin, on ne le voit plus remonter !",
      "Une personne est tombée dans la rivière depuis le pont, elle est emportée par le courant et coule !",
      "Un kayak s'est renversé dans les rapides, la personne est coincée sous l'eau !",
      "Un adolescent a sauté dans le lac depuis un ponton et n'est pas remonté à la surface !"
    ] },
  { id: "transport", l: "Transport sanitaire non urgent", n: { AMB: 1 }, sp: "urgences", pr: 1, noEmerg: true,
    t: ["Je dois être transporté en ambulance à l'hôpital pour une dialyse prescrite.", "Le médecin traitant prescrit un transport allongé pour un patient alité."] },

  // Accidents de la route & Circulation (Pompiers + Forces de l'ordre + DIRNO + Dépanneuses)
  { id: "avp", l: "Accident de la circulation avec blessés", n: { VSAV: 2, VTU: 1, GEND: 1, DEP: 1 }, sp: "trauma", pr: 3,
    t: ["Deux véhicules viennent de se percuter de face sur la route départementale, il y a deux blessés.", "Une collision latérale à un carrefour, une voiture est dans le fossé avec un blessé."] },
  { id: "avp_voie_rapide", l: "Accident sur voie rapide (A13 / Périphérique)", n: { VSAV: 2, FPT: 1, DIRNO: 1, POLICE: 1, DEP: 1 }, sp: "trauma", pr: 3,
    t: ["Carambolage entre trois voitures sur le périphérique de Caen, voie de gauche bloquée !", "Accident sérieux sur l'autoroute A13 sens Paris-Caen, des débris partout sur la chaussée, blessés à bord."] },
  { id: "avp_desincarceration", l: "Accident grave avec désincarcération", n: { VSAV: 2, FPT: 1, SMUR: 1, DIRNO: 1, GEND: 1, DEP: 1 }, sp: "trauma", pr: 3,
    t: ["Un véhicule s'est enroulé autour d'un arbre à forte vitesse, le conducteur est incarcéré et inconscient !", "Choc frontal violent entre une camionnette et un VL, occupants piégés dans l'habitacle déformé !"] },
  { id: "avp_bus", l: "Accident de bus / Autocar avec nombreuses victimes", n: { VSAV: 2, FPT: 2, SMUR: 1, FDO: 2, DIRNO: 1, DEP: 1 }, sp: "trauma", pr: 3,
    t: [
      { o: "Un car scolaire avec une trentaine d'élèves vient de glisser dans le fossé et s'est couché sur le flanc, on entend crier à l'intérieur !", d: "Sortie de route et retournement latéral d'un autocar scolaire avec de nombreux passagers piégés ou blessés à bord, bilan initial incertain nécessitant reconnaissance et extraction pompiers." },
      { o: "Un bus de ligne a violemment percuté un poids lourd au carrefour, la porte avant est coincée et plusieurs passagers sont blessés à bord !", d: "Collision violente bus contre poids lourd, porte principale bloquée, plusieurs victimes à dégager rangée par rangée." },
      { o: "Un autocar de tourisme vient de quitter la chaussée et s'est renversé contre le talus, des passagers sont blessés et coincés sous les sièges !", d: "Accident d'autocar de tourisme sur le flanc, plusieurs blessés graves et passagers incarcérés à rechercher dans l'habitacle." }
    ] },
  { id: "hydro", l: "Hydrocarbures / Chaussée glissante", n: { VTU: 1, VDEP: 1, DIRNO: 1 }, pr: 1,
    t: ["Un camion a percé son réservoir de gazole, il y a une nappe glissante sur 500 mètres de route.", "Une importante flaque d'huile moteur rend le rond-point impraticable et dangereux."] },
  { id: "arbre", l: "Arbre / Obstacle sur la chaussée", n: { VTU: 1, DIRNO: 1 }, pr: 1,
    t: ["Un grand arbre s'est abattu en travers de la nationale avec les rafales de vent.", "Une grosse branche bloque complètement la circulation dans les deux sens."] },

  // Incendies & Feux (Pompiers + ENEDIS + GRDF Gaz + Police)
  { id: "incendie", l: "Incendie d'habitation individuelle", n: { FPT: 2, EPA: 1, VSAV: 1, ENEDIS: 1, GAZ: 1, POLICE: 1 }, sp: "urgences", pr: 3, fire: true,
    t: ["La toiture et le premier étage d'un pavillon sont en feu, de grosses flammes sortent des fenêtres !", "Un incendie s'est déclaré dans la cuisine et gagne les combles, nous sommes tous évacués dehors !"] },
  { id: "incendie_immeuble", l: "Feu d'immeuble collectif / ERP", n: { FPT: 3, EPA: 2, VSAV: 2, SMUR: 1, ENEDIS: 1, GAZ: 1, POLICE: 1 }, sp: "urgences", pr: 3, fire: true,
    t: ["De la fumée noire épaisse envahit la cage d'escalier d'un immeuble de 4 étages, des résidents crient aux balcons !", "Feu d'appartement au 3e étage d'une résidence, risque de propagation aux étages supérieurs !"] },
  { id: "vegetation", l: "Feu de végétation / Forêt / Chaume", n: { CCF: 2, FPT: 1, GEND: 1 }, pr: 2,
    t: ["Un feu de broussailles progresse rapidement vers un bois sous l'action du vent !", "Un champ de chaume a pris feu près d'une ferme, plusieurs hectares déjà consumés."] },
  { id: "cheminee", l: "Feu de cheminée", n: { FPT: 1, EPA: 1 }, pr: 2,
    t: ["Le conduit de cheminée ronfle très fort, des flammèches et de la fumée s'échappent dans les combles.", "Des étincelles sortent de la cheminée sur le toit avec odeur de brûlé dans les murs."] },
  { id: "feu_vehicule", l: "Feu de véhicule sur voie publique", n: { FPT: 1, POLICE: 1 }, pr: 2,
    t: ["Une voiture garée dans la rue est totalement embrasée, risque pour les véhicules voisins.", "Un utilitaire a pris feu sur le bas-côté de la chaussée, fumée dense."] },

  // Réseaux & Services (ENEDIS, GRDF, EAU, DIRNO)
  { id: "gaz", l: "Fuite de gaz sur voie publique / Canalisation percée", n: { FPT: 1, VTU: 1, GAZ: 1, POLICE: 1 }, pr: 3,
    t: ["Une pelleteuse de chantier de voirie vient d'arracher une canalisation de gaz, ça siffle violemment !", "Forte odeur de gaz dans toute la rue, les passants sont incommodés, risque d'explosion !"] },
  { id: "gaz_odeur", l: "Odeur suspecte de gaz en intérieur", n: { FPT: 1, GAZ: 1 }, pr: 2,
    t: ["Ça sent très fortement le gaz dans les parties communes de l'immeuble depuis une demi-heure.", "Une odeur de gaz persiste dans notre logement après l'allumage d'une gazinière."] },
  { id: "electrique", l: "Câble électrique haute tension à terre", n: { VTU: 1, ENEDIS: 1, GEND: 1 }, pr: 2,
    t: ["Un poteau électrique est couché au sol, le câble crépite et touche le goudron sur la route !", "Une ligne électrique est rompue suite à une chute de branche, danger d'électrocution pour les passants."] },
  { id: "eau_fuite", l: "Rupture de canalisation d'eau / Inondation chaussée", n: { VTU: 1, EAU: 1, DIRNO: 1 }, pr: 1,
    t: ["Une conduite d'eau principale a éclaté sous le trottoir, un geyser d'eau inonde toute la chaussée !", "La rue est sous 20 cm d'eau après une rupture de canalisation communale, la circulation est coupée."] },
  { id: "inondation", l: "Inondation de sous-sol / Dégât des eaux important", n: { VTU: 1, EAU: 1 }, pr: 1,
    t: ["Notre sous-sol est inondé sous plus d'un mètre d'eau après la montée du cours d'eau voisin.", "Une rupture de canalisation dans la cave menace les compteurs électriques du bâtiment."] },

  // Sécurité publique (Police & Gendarmerie)
  { id: "rixe", l: "Rixe sur la voie publique / Agression", n: { VSAV: 1, POLICE: 1 }, sp: "urgences", pr: 3,
    t: ["Une bagarre éclate entre plusieurs individus alcoolisés devant un bar, l'un d'eux est au sol en sang !", "Agression physique sur la voie publique, une personne blessée au visage appelle à l'aide."] },
  { id: "disparition", l: "Personne vulnérable égarée / Disparition", n: { VTU: 1, GEND: 1 }, pr: 2,
    t: ["Une personne âgée atteinte d'Alzheimer a quitté son domicile en chaussons depuis 3 heures et reste introuvable.", "Un promeneur est égaré en forêt à la tombée de la nuit, son téléphone n'a presque plus de batterie."] },

  // Missions police / gendarmerie (17) : « FDO » = la force de l'ordre compétente la plus proche
  // (police en zone urbaine avec commissariat, gendarmerie ailleurs)
  { id: "exces_vitesse", l: "Conduite dangereuse / Grand excès de vitesse", n: { FDO: 1 }, pr: 2, fdo: true,
    t: ["Une voiture roule à toute allure en zigzaguant sur la départementale, elle a failli percuter un cycliste !", "Un conducteur fait des pointes à plus de 150 dans le village, il va finir par tuer quelqu'un !", "Un véhicule roule à contresens sur la route, j'ai dû me jeter dans le fossé pour l'éviter !"] },
  { id: "rodeo", l: "Rodéo motorisé / Course-poursuite", n: { FDO: 2 }, pr: 2, fdo: true,
    t: ["Des jeunes font des rodéos en moto cross sur le parking du supermarché, ils foncent sur les gens !", "Deux voitures font la course dans la zone industrielle, ça crisse dans tous les sens !"] },
  { id: "vol_cambriolage", l: "Cambriolage / Vol en cours", n: { FDO: 2 }, pr: 3, fdo: true,
    t: ["Il y a quelqu'un dans la maison de mes voisins qui sont en vacances, j'ai vu une lampe torche et la fenêtre est cassée !", "Je rentre chez moi et la porte est fracturée, j'entends encore du bruit à l'étage !", "Deux individus sont en train de forcer le rideau du bureau de tabac !"] },
  { id: "vol_vehicule", l: "Vol de véhicule / Vol à la roulotte", n: { FDO: 1 }, pr: 2, fdo: true,
    t: ["Quelqu'un est en train de casser la vitre de ma voiture devant chez moi !", "On vient de me voler ma voiture sous mes yeux, ils sont partis vers la sortie de la ville !"] },
  { id: "vol_violence", l: "Vol avec violence / Vol à l'arraché", n: { FDO: 1, VSAV: 1 }, sp: "urgences", pr: 3, fdo: true,
    t: ["Un homme vient d'arracher le sac d'une dame âgée, elle est tombée et saigne de la tête !", "On m'a frappé pour me voler mon téléphone, ils sont deux et partent en courant !"] },
  { id: "tentative_homicide", l: "Tentative d'homicide / Agression à l'arme blanche", n: { FDO: 2, VSAV: 1, SMUR: 1 }, sp: "trauma", pr: 3, fdo: true,
    t: ["Un homme a été poignardé devant l'immeuble, il saigne énormément, l'agresseur s'est enfui !", "Mon voisin a été frappé à coups de couteau, il est au sol dans la cage d'escalier !"] },
  { id: "violences_conjugales", l: "Violences conjugales / Différend familial violent", n: { FDO: 2 }, pr: 3, fdo: true,
    t: ["J'entends ma voisine hurler, son mari la frappe, ça cogne contre les murs !", "Mon conjoint m'a frappée et il menace de recommencer, je suis enfermée dans la salle de bain…"] },
  { id: "individu_arme", l: "Individu armé / Menaces avec arme", n: { FDO: 3 }, pr: 3, fdo: true,
    t: ["Un homme menace les clients du bar avec un couteau, il est complètement ivre !", "Un individu se promène avec une arme à feu dans la rue, tout le monde se cache !"] },
  { id: "tapage", l: "Tapage nocturne / Trouble du voisinage", n: { FDO: 1 }, pr: 1, fdo: true,
    t: ["Il est deux heures du matin et la fête chez le voisin ne s'arrête pas, la musique fait trembler les murs.", "Un groupe crie et casse des bouteilles sous mes fenêtres depuis une heure."] },
  { id: "degradations", l: "Dégradations / Vandalisme en cours", n: { FDO: 1 }, pr: 2, fdo: true,
    t: ["Des jeunes sont en train de casser les abribus et de taguer la mairie !", "Quelqu'un crève les pneus de toutes les voitures de la rue, je le vois depuis ma fenêtre !"] }
];

const KW_BY_ID = Object.fromEntries(KEYWORDS.map(k => [k.id, k]));

// Dictionnaire de reconnaissance automatique des mots-clés
const SYN = {
  malaise: ["*malaise", "*perte de connaissance", "évanoui", "effondr", "pâle", "sueur", "vertige", "tombé dans les pommes", "inconscient"],
  thorax: ["*poitrine", "*thoracique", "bras gauche", "oppression", "infarctus", "douleur au coeur", "douleur au cœur", "angine"],
  acr: ["*respire plus", "*respire pas", "*plus de pouls", "*arrêt cardiaque", "*massage", "bleu", "inanimé", "inconscient et ne respire pas"],
  accouchement: ["*accouch", "*contractions", "*perd les eaux", "bébé arrive", "enceinte", "la tête se voit", "maternité"],
  convulsions: ["*convulsion", "*fiévreux", "*fièvre", "bébé", "tremble", "yeux révulsés", "pédiatri"],
  detresse_resp: ["*étouffe", "*asthme", "*détresse respiratoire", "suffoque", "respiration sifflante", "ventoline"],
  brulure: ["*brûlure", "*brûlé", "huile bouillante", "eau bouillante", "cloques", "peau décollée"],
  noyade: ["*noyade", "*noyé", "*sous l'eau", "nageur", "plage", "au large", "emporté par le courant"],
  transport: ["*transport", "*dialyse", "alité", "consultation", "prescription médicale de transport", "bon de transport"],
  avp: ["*accident", "*collision", "*percut", "voiture", "fossé", "blessé", "départementale"],
  exces_vitesse: ["*excès de vitesse", "*à toute allure", "*contresens", "*zigzag", "conduite dangereuse", "roule vite", "fou du volant"],
  rodeo: ["*rodéo", "*course-poursuite", "moto cross", "font la course", "crissement"],
  vol_cambriolage: ["*cambriol", "*fracturé", "*effraction", "vol en cours", "lampe torche", "rideau forcé"],
  vol_vehicule: ["*vol de voiture", "*voler ma voiture", "*vitre cassée", "volé mon véhicule", "roulotte"],
  vol_violence: ["*arraché", "*arrachage", "*vol avec violence", "volé mon sac", "volé mon téléphone"],
  tentative_homicide: ["*poignard", "*coups de couteau", "*tentative d'homicide", "*tiré dessus", "blessé par balle"],
  violences_conjugales: ["*violences conjugales", "*frappe sa femme", "*mon mari me frappe", "*mon conjoint m'a frappée", "différend familial"],
  individu_arme: ["*armé", "*arme à feu", "*menace avec un couteau", "*pistolet", "*fusil"],
  tapage: ["*tapage", "*musique trop forte", "*bruit", "fête", "voisinage"],
  degradations: ["*dégradation", "*vandalisme", "*tague", "casse les", "crève les pneus"],
  avp_voie_rapide: ["*périphérique", "*autoroute", "*a13", "*voie rapide", "carambolage", "débris sur chaussée", "voie de gauche"],
  avp_desincarceration: ["*désincarcér", "*incarcéré", "*piégé", "habitacle déformé", "enroulé autour d'un arbre", "coincé dans la voiture"],
  avp_bus: ["*autocar", "*accident de bus", "*bus scolaire", "*car scolaire", "*bus s'est renversé", "*bus s'est couché", "*bus a percut", "*bus dans le fossé", "*bus de ligne", "passagers coincés", "sous les sièges"],
  hydro: ["*gazole", "*hydrocarbure", "*huile", "*nappe", "glissant", "camion a percé son réservoir", "mazout"],
  arbre: ["*arbre", "*branche", "en travers de la route", "bloque la circulation", "vent fort"],
  incendie: ["*flammes", "*incendie", "*brûle", "toiture", "pavillon", "fumée noire"],
  incendie_immeuble: ["*immeuble", "*appartement", "*cage d'escalier", "balcon", "propagation", "évacuation résidents"],
  vegetation: ["*broussailles", "*forêt", "*champ", "*chaume", "herbes sèches", "moisson"],
  cheminee: ["*cheminée", "*conduit", "flammèches", "ramonage", "poêle"],
  feu_vehicule: ["*feu de voiture", "*voiture en feu", "*véhicule embrasé", "moteur en feu"],
  gaz: ["*fuite de gaz", "*canalisation de gaz", "*siffle", "odeur de gaz sur la voie publique", "pelleteuse a arraché"],
  gaz_odeur: ["*odeur de gaz", "gazinière", "parties communes odeur"],
  electrique: ["*câble électrique", "*poteau électrique", "*haute tension", "crépite", "fil à terre", "danger d'électrocution"],
  eau_fuite: ["*canalisation d'eau", "*geyser", "*chaussée inondée", "conduite d'eau rompue", "eau sur la route"],
  inondation: ["*inondation", "*cave inondée", "*sous-sol", "rivière déborde", "cours d'eau"],
  rixe: ["*rixe", "*bagarre", "*agression", "en sang", "coups", "alcoolisés"],
  disparition: ["*disparition", "*égaré", "*alzheimer", "retrouve plus", "promeneur perdu"]
};

function suggestKw(text){
  const s = (text || "").toLowerCase();
  const isHitAndRun = /d[ée]lit de fuite|refus d'obtemp[ée]rer|s'est enfui|pris la fuite|sans s'arr[êe]ter|forc[ée] le barrage|forc[ée] le contr[ôo]le|chauffard/i.test(s);
  const isSuspiciousPackage = /(?:colis|bagage|sac(?: [àa] dos)?|valise|paquet|carton|bo[îi]te|objet).*(?:d[ée]pos[ée]|abandonn[ée]|suspect|pi[ée]g[ée]|explosif|fils?)|fils?(?: [ée]lectriques?)? qui d[ée]passent/i.test(s);
  const isChoking = /fausse route|aval[ée] de travers|en mangeant|morceau de|claques dans le dos|heimlich/i.test(s);
  const isPanic = /crise d'angoisse|spasmophilie|crise de panique|fourmis dans les doigts|mains crisp[ée]es/i.test(s);
  const isHeatStroke = /coup de chaleur|insolation|plein soleil|d[ée]shydratation/i.test(s);
  const isRenalColic = /colique n[ée]phr[ée]tique|flanc droit|flanc gauche|bas du dos.*ventre|calculs? r[ée]n/i.test(s);
  const isCoIntox = /monoxyde de carbone|d[ée]tecteur.*co\b|po[êe]le [àa] p[ée]trole|chaudi[èe]re.*intoxic/i.test(s);
  const isBiteOrSting = /morsure|mordre|mordu|fait piquer|gonfle localement/i.test(s) && !/gonfl[ée] au visage|gorge serr[ée]e|langue qui gonfle/i.test(s);
  const isNonRoadInjury = /tron[çc]onneuse|meuleuse|scie|[ée]lagueuse|taille-haie|tondeuse|cutter|perceuse|rabot|hache|bricolage|jardinage|[ée]chafaudage|chantier|accident du travail|accident de travail|accident domestique|plaie [àa] la (jambe|main|cuisse|bras)|t[ôo]le coupante/i.test(s);
  const hasRoadCtx = /\b(voiture|v[ée]hicule|moto|scooter|cycliste|v[ée]lo|pi[ée]ton|camion|poids lourd|utilitaire|bus|carambolage|autoroute|p[ée]riph[ée]rique|voie rapide|a13|a84|a88|a29|a28|n13|rn13|n814|n158|d515|d[ée]partementale|carrefour|rond-point|collision|percut[ée]?|renvers[ée]?|habitacle|pare-brise)\b|dans le foss[ée]|sur le toit/i.test(s);
  const isWinterSlip = /verglas|salage|sablage|saleuse|sableuse|chasse-neige|d[ée]neig|cong[èe]re|patinoire|neige/i.test(s) && !/gazole|hydrocarbure|huile|mazout|essence|carburant/i.test(s);
  const isBoatDrift = /(barque|catamaran|cano[ëe]|kayak|paddle|embarcation|petit bateau|bateau [àa] moteur|bateau de plaisance).*(retourn|chavir|d[ée]rive|panne|d[ée]m[âa]t|coque)/i.test(s) && !/noy|coul[ée]|sous l'eau/i.test(s);
  let best = null, bs = 0;
  Object.entries(SYN).forEach(([id, ws]) => {
    if (isBoatDrift && id === "noyade" && SYN.embarcation_derive_lac) return;
    if (isNonRoadInjury && !hasRoadCtx && (id === "avp" || id === "avp_voie_rapide" || id === "avp_desincarceration")) return;
    if (isWinterSlip && id === "hydro" && SYN.verglas_neige) return;
    if (isHitAndRun && (id === "avp" || id === "avp_voie_rapide") && SYN.refus_obtemperer) return;
    if (isSuspiciousPackage && id === "electrique" && SYN.colis_suspect) return;
    if (isChoking && id === "detresse_resp" && SYN.fausse_route) return;
    if (isPanic && (id === "detresse_resp" || id === "thorax" || id === "malaise") && SYN.crise_angoisse) return;
    if (isHeatStroke && id === "malaise" && SYN.coup_chaleur) return;
    if (isRenalColic && id === "douleur_abdo" && SYN.colique_renale) return;
    if (isCoIntox && (id === "intoxication" || id === "malaise") && SYN.intoxication_co) return;
    if (isBiteOrSting && (id === "allergie" || id === "nid_guepes" || id === "animal") && SYN.morsure_piqure) return;
    let sc = 0;
    ws.forEach(w => {
      const strong = w[0] === "*";
      const x = strong ? w.slice(1) : w;
      if (s.includes(x)) sc += strong ? 2 : 1;
    });
    if (sc >= bs && sc > 0) {
      bs = sc;
      best = id;
    }
  });
  return bs >= 2 ? best : null;
}

// PZC Protocoles Patient -> Service hospitalier
const PZCS = [
  { c: "C01", l: "Syndrome coronarien aigu / Douleur thoracique", dep: "cardio" },
  { c: "C02", l: "Arrêt cardio-respiratoire (ACR)", dep: "cardio" },
  { c: "N01", l: "Suspicion d'AVC / Déficit neurologique brutal", dep: "neuro" },
  { c: "T01", l: "Polytraumatisé grave / Déchocage", dep: "trauma" },
  { c: "T02", l: "Traumatisme de membre / Fracture / Plaie", dep: "trauma" },
  { c: "P01", l: "Urgence pédiatrique / Convulsions de l'enfant", dep: "pediatrie" },
  { c: "G01", l: "Accouchement imminent / Travail engagé", dep: "maternite" },
  { c: "B01", l: "Grands brûlés / Atteinte respiratoire", dep: "brules" },
  { c: "U01", l: "Malaise / Examen médical d'urgence", dep: "urgences" },
  { c: "U02", l: "Noyade / Hypothermie sévère", dep: "urgences" },
  { c: "U03", l: "Intoxication fumées d'incendie", dep: "urgences" },
  { c: "U04", l: "Transport sanitaire programmé", dep: "urgences" }
];
const PZ = Object.fromEntries(PZCS.map(x => [x.c, x]));
const KW_PZC = {
  malaise: "U01", thorax: "C01", acr: "C02", accouchement: "G01", convulsions: "P01",
  detresse_resp: "U01", brulure: "B01", noyade: "U02", avp: "T02", avp_voie_rapide: "T02",
  avp_desincarceration: "T01", avp_bus: "T01", incendie: "U03", incendie_immeuble: "U03", rixe: "T02", transport: "U04",
  tentative_homicide: "T02", vol_violence: "T02",
  sauvetage_mer: "U02", navire_detresse: "U02", levage_charge_lourde: "T01",
  relevage_bariatrique: "U01", urgence_pediatrique_neonat: "P01", poste_secours_evenement: "U01",
  sauvetage_bande_300m: "U02", afflux_sang_plan_blanc: "T01", secours_neige_chenille: "U02", assistance_navire_haute_mer: "U02"
};

// Classification des niveaux de priorité opérationnelle (P1 Urgence Vitale, P2 Urgence Relative, P3 Standard)
function _normPrioTxt(s){
  return " " + String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`]/g, " ").replace(/[^a-z0-9]+/g, " ") + " ";
}

function analyzeCallPriority(it){
  if (!it) return { pr: 1, autoPr: 1, reason: "Intervention standard" };
  const isExpertHidden = !it.closed && (
    (typeof isFicheExpertMode === "function" && isFicheExpertMode(it)) ||
    (typeof it.expert === "boolean" ? it.expert : (typeof SET !== "undefined" && SET.gameMode === "expert"))
  );
  const kwId = (it.fiche && it.fiche.kw) || (isExpertHidden ? null : ((it.truth && it.truth.id) || (it.call && it.call.kw && it.call.kw.id)));
  const kw = kwId ? KW_BY_ID[kwId] : null;
  const basePr = (kw && kw.pr) ? kw.pr : 1;
  let pr = basePr;
  let reason = kw ? ("Motif : " + kw.l) : (isExpertHidden ? "En attente de qualification opérateur" : "Évaluation initiale");

  const FIXED_VITAL_KWS = new Set([
    "acr", "avc", "accouchement", "noyade", "avp_desincarceration", "avp_bus",
    "incendie", "incendie_immeuble", "gaz", "tentative_homicide",
    "individu_arme", "attentat", "prise_otages", "effondrement",
    "accident_ferroviaire", "forcene", "navire_detresse"
  ]);
  const f = it.fiche || {};
  const lc = v => String(v || "").trim().toLowerCase();

  // 1. État clinique explicite (victimes + fiche, insensible à la casse)
  const clinList = Array.isArray(it.victims) ? it.victims.slice() : [];
  if (f.conscious || f.breathing || f.pzc) clinList.push({ conscious: f.conscious, breathing: f.breathing, pzc: f.pzc });

  let anyNoBreath = false, anyUnconscious = false, anyDiffBreath = false;
  let hasExplicitClin = false, allConsciousAndBreathingOk = clinList.length > 0;
  for (const v of clinList) {
    const br = lc(v.breathing), co = lc(v.conscious), pz = String(v.pzc || "").toUpperCase();
    if (br || co) hasExplicitClin = true;
    if (br === "non" || (co === "non" && br !== "oui") || (v.gcs && Number(v.gcs) <= 8) || pz.startsWith("C") || pz === "T01") {
      anyNoBreath = true;
    }
    if (co === "non" || (v.gcs && Number(v.gcs) <= 12)) anyUnconscious = true;
    if (br === "difficile") anyDiffBreath = true;
    if (co !== "oui" || br !== "oui") allConsciousAndBreathingOk = false;
  }

  if (anyNoBreath) {
    return { pr: 3, autoPr: 3, reason: "Détresse vitale (ne respire pas / inconscient sans respiration)" };
  }

  // 2. Analyse chronologique des propos de l'appelant + plainte
  const apMsgs = (it.chat || []).filter(m => m && m.who === "ap").map(m => m.t);
  if (f.complaint) apMsgs.push(f.complaint);

  let chatVital = false, chatRelative = false, chatReassured = false;
  let chatUnconscious = false, chatBreathingNormal = false, chatResolved = false;
  for (const raw of apMsgs) {
    const s = _normPrioTxt(raw);
    if (/ ne respire (plus|pas)| pas son ventre bouger| plus de pouls| arret cardiaque| arret cardio| inanime| massage cardiaque| bleuit| levres bleues| cyanos| ne peut plus parler| plus aucun son| toux inefficace| pisse le sang| sang qui gicle| hemorragie massive| ne s arrete pas de saigner| traverse la serviette| dans la poitrine| serre la poitrine| barre sur le thorax| poignard| arme a feu| s est effondre| ne reagit (plus|a rien)| yeux revulses| flammes dans| bloque dans l habitacle| incarcere/.test(s)) {
      chatVital = true; chatReassured = false; chatResolved = false;
    } else if (/ ne repond (pas|plus)| inconscient| ne bouge plus| yeux fermes/.test(s)) {
      chatUnconscious = true; chatReassured = false; chatResolved = false;
    } else if (/ a repris connaissance| est reveille| ouvre les yeux| me parle| est conscient| ne saigne plus| pas de blesse| personne n est blesse| a recrache| morceau (est sorti|vient de sortir)| a repris.*souffle| respire normalement| respire bien| respire tout a fait normalement| va mieux| plus de douleur| simple crise| juste de la tole| superficiel/.test(s)) {
      chatReassured = true;
      if (/ respire normalement| respire bien| respire tout a fait normalement| a repris.*souffle| morceau (est sorti|vient de sortir)/.test(s)) chatBreathingNormal = true;
      if (/ a repris connaissance| ouvre les yeux| me parle| est conscient/.test(s)) chatUnconscious = false;
      if (/ a recrache| morceau (est sorti|vient de sortir)| personne n est blesse| pas de blesse| juste de la tole| va mieux| plus de douleur/.test(s)) chatResolved = true;
      chatVital = false;
    }
    if (/ respire mal| du mal a respirer| souffle court| ca siffle| cherche son air| etouffe| suffoque| fausse route| pale| en sueur| vertiges| somnolent| confus| saigne (beaucoup|enormement|fort)| beaucoup de sang| plaie (grave|profonde|ouverte)| tronconneuse| meuleuse/.test(s) && !/ respire normalement| respire tout a fait normalement| a repris.*souffle/.test(s)) {
      chatRelative = true;
    }
  }

  if (chatVital || (chatUnconscious && anyDiffBreath) || (anyUnconscious && anyDiffBreath)) {
    pr = 3;
    reason = chatVital ? "Signes vitaux critiques signalés à l'appel" : "Inconscience avec gêne respiratoire";
  } else {
    if (anyUnconscious || anyDiffBreath || chatUnconscious || chatRelative) {
      if (pr < 2) {
        pr = 2;
        reason = anyDiffBreath ? "Gêne respiratoire signalée" : (anyUnconscious || chatUnconscious ? "Troubles de conscience" : "Symptômes nécessitant évaluation urgente");
      }
    }
    const nonFixed = !FIXED_VITAL_KWS.has(kwId) && kwId !== "thorax";
    if (nonFixed && !anyUnconscious && !anyDiffBreath && !chatUnconscious) {
      if (chatResolved) {
        pr = 1;
        reason = "Évolution rassurante confirmée par l'appelant";
      } else if (pr > 1 && ((hasExplicitClin && allConsciousAndBreathingOk) || (chatReassured && chatBreathingNormal))) {
        pr = Math.max(1, pr - 1);
        reason = "Appelant confirme : conscience conservée et respiration normale";
      }
    }
  }

  // 3. PZC relatif / urgent minimum P2 (sauf évolution explicitement rassurante confirmée par l'appelant)
  if (pr < 2 && !chatResolved && clinList.some(v => { const pz = String(v.pzc || "").toUpperCase(); return ["U02", "U03", "B01", "P01", "N01", "G01"].includes(pz); })) {
    pr = 2;
    reason = "Protocole clinique (PZC " + (f.pzc || "urgent") + ")";
  }

  return { pr, autoPr: pr, reason };
}

function computeAutoPriority(it){
  return analyzeCallPriority(it).pr;
}

function getIntPriorityMeta(it){
  const auto = analyzeCallPriority(it);
  const man = it && it.fiche && Number(it.fiche.pr);
  const manual = (man === 1 || man === 2 || man === 3);
  const pr = manual ? man : auto.pr;
  return {
    pr,
    autoPr: auto.pr,
    manual,
    reason: manual ? "Priorité ajustée manuellement par le régulateur" : auto.reason,
    info: getPriorityInfo(pr)
  };
}

function getIntPriority(it){
  if (!it) return 1;
  const man = it.fiche && Number(it.fiche.pr);
  if (man === 1 || man === 2 || man === 3) return man;
  return computeAutoPriority(it);
}

function getPriorityInfo(pr){
  if (pr === 3) return { code: "P1", name: "Urgence Vitale", badge: "🔴 P1 · URGENCE VITALE", cls: "p1-vital", short: "P1 Vitale" };
  if (pr === 2) return { code: "P2", name: "Urgence Relative", badge: "🟠 P2 · URGENCE RELATIVE", cls: "p2-urgent", short: "P2 Urgence" };
  return { code: "P3", name: "Intervention Standard", badge: "🟢 P3 · STANDARD", cls: "p3-standard", short: "P3 Standard" };
}

// Formatage universel des durées de déploiement et de déplacement en minute + seconde (ou h + min + s dès 60 min)
function fmtMinSec(sec){
  const s = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  const sStr = remS < 10 ? `0${remS}` : `${remS}`;
  if (h > 0) {
    const mStr = m < 10 ? `0${m}` : `${m}`;
    return `${h} h ${mStr} min ${sStr} s`;
  }
  if (m > 0) return `${m} min ${sStr} s`;
  return `${remS} s`;
}
window.fmtMinSec = fmtMinSec;

// Calcul précis de la distance restante dynamique selon l'avancement réel de l'unité
function remDistKm(u){
  if (!u) return 0;
  if (u.phase === "scene" || u.phase === "atHosp") return 0;

  const currentNow = (typeof simPaused !== "undefined" && simPaused && typeof pauseStartedAt !== "undefined" && pauseStartedAt) ? pauseStartedAt : Date.now();

  if (u.phase === "alert") {
    if (u.kmRoute) return u.kmRoute;
    if (u.to && u.pos && typeof km === "function") return km(u.pos, u.to);
    return 0;
  }

  if (u.phase === "go" || u.phase === "toHosp" || u.phase === "toGarage" || u.phase === "back" || u.phase === "refill_go" || u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.phase === "int_maritime_to_shore" || u.phase === "int_maritime_return_sea") {
    const totalDur = Math.max(1000, u.legDur || 10000);
    const elapsed = Math.max(0, currentNow - (u.legStart || currentNow));
    const f = Math.min(1, Math.max(0, elapsed / totalDur));
    const fracRemain = Math.max(0, 1 - f);

    let totalKm = u.kmRoute;
    if (!totalKm) {
      if (u.from && u.to && typeof km === "function") totalKm = km(u.from, u.to);
      else if (u.pos && u.to && typeof km === "function") totalKm = km(u.pos, u.to);
    }
    if (!totalKm) return 0;
    return totalKm * fracRemain;
  }

  return 0;
}

// Formatage de la distance restante dynamique (en km ou en mètres à l'approche finale)
function fmtDistRemain(u){
  if (!u) return "";
  const d = remDistKm(u);
  if (d <= 0.02) return "";
  if (d >= 5) return Math.round(d) + " km";
  if (d >= 1) return d.toFixed(1) + " km";
  return Math.round(d * 1000) + " m";
}

window.remDistKm = remDistKm;
window.fmtDistRemain = fmtDistRemain;
window.MOTORWAY_SPOTS = MOTORWAY_SPOTS;
window.findMotorwaySpot = findMotorwaySpot;
window.MARITIME_SPOTS = MARITIME_SPOTS;
window.findMaritimeSpot = findMaritimeSpot;
window.WATER_SPOTS = WATER_SPOTS;

