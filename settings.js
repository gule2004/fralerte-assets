// Paramètres de session réalistes (inspirés des réglages SIM Dispatcher)
// Volume d'appels annuel, temps de départ pro/volontaire, vitesses, durées d'intervention,
// réductions de fin de semaine, typologie des transports de patients, transmission des statuts.

const DEFAULT_SETTINGS = {
  // Paramètres d'opération et de mission
  kwPerInt: 1,
  intPerYear: 60000,
  callsPerOpHour: 12,
  callerDelay: true,
  gameMode: "assiste",  // "assiste" : fiche + actions auto ; "semi" : fiche auto, véhicules mode expert (+15%) ; "expert" : fiche + véhicules manuels (+25%)
  expertAutoArrival: false, // en mode Expert/Semi-Auto, démarrer automatiquement l'action initiale sur place sans bloquer au Statut 5
  maxOperators: 6,
  coordTransport: true,
  coordAmbUrg: true,
  coordFire: true,
  coordFdo: true,
  // Opérateur(s) IA en salle (test multijoueur & challenge) (v1.06)
  aiPlayerEnabled: false,
  aiPlayerName: "Opérateur IA",
  aiPlayerCount: 1,
  aiPlayerPoste: 2,
  aiPlayerSpeed: "normal",
  aiPlayerStyle: "coop",
  aiPlayerScope: "all",
  aiPlayerYieldFirst: true,
  aiPlayerHandleRadio: true,
  aiPlayerHandleSecondary: true,
  aiPlayerAutoChat: true,
  // Ajustements du transport de patients
  tpTransfert: 25, tpSortie: 25, tpAmbulatoire: 25, tpHospitalisation: 25,
  tpSortieEhpad: 60, tpHospDomicile: 40, tpImmediat: 40,
  // Paramètres Transports programmés & SOS Médecins (Hors régulation)
  secIntervalMin: 30,       // Délai moyen entre 2 demandes (minutes de simulation, ex: 30 min)
  secMaxPending: 1,         // Nombre maximum de demandes en attente simultanées (1 par défaut)
  enableTransfert: true,    // Activer les transferts inter-hospitaliers
  enableEhpad: true,        // Activer les transferts EHPAD
  enableSos: true,          // Activer les visites SOS Médecins
  // Paramètres Cellule de Crise Préfectorale (ORSEC / Vigipirate / Escortes VIP)
  criseAutoEnabled: true,   // Activer le déclenchement automatique par le Préfet (jamais par appel)
  criseIntervalMin: 90,     // Délai réel entre 2 activations COD du Préfet (minutes réelles, indépendant de la vitesse)
  criseIntervalRealV31: true,
  // Missions en fin de semaine (réduction en %)
  redAmbSat: 85, redAmbSun: 85,
  redTpSat: 85, redTpSun: 85,
  redReaSat: 85, redReaSun: 85,
  // Temps de réponse (secondes) et vitesses
  depProMin: 60, depProMax: 180,
  depVolMin: 360, depVolMax: 690,
  spdCar: 100, spdCarSiren: 80,
  spdTruck: 100, spdTruckSiren: 90,
  // Paramètres de simulation
  statusPro: 97, statusVol: 97,
  // Durées d'intervention (ajout Régulation 14)
  sceneMult: 100, hospMin: 15, hospMax: 30,
  hourlyProfile: true
};

// Vitesses de référence (km/h) auxquelles s'appliquent les pourcentages
const REF_SPEED = { car: 70, carSiren: 100, truck: 60, truckSiren: 80 };
const TRUCK_TYPES = ["FPT", "FPTL", "FPTGP", "FPTSR", "FPTSR_RR", "CCRM", "CCRMSR", "CCRL", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCFU", "CCGC", "VSR", "VSRL", "VSRS", "EPA", "EPA_42", "BEA", "MAH", "CCF", "CCI", "CDHR", "FMOGP", "VIM", "VIML", "DA", "FDGP", "FSD", "VPCE", "VPCEG", "PSE", "VPI", "CLOG", "COGEFFO", "VNOVI", "TRACTO", "UFR", "VTMR", "PLSSE", "VTU", "VTUBAL", "VBAL", "VPC", "PCC_FDF", "VEX", "VCH", "PELLE_SD", "UMM", "SAV", "CMIC", "VPL", "PMA_BUS", "ROBOT_SP", "REX", "MPR", "R_VEN", "EMB", "R_LC", "R_SR", "R_ATELIER", "R_SAT", "DEV_BAL", "ULS", "CE_EMUL", "CE_RCH", "CE_SD", "CE_NOVI", "CE_REV", "CE_DEV", "CE_RAD", "CE_LP", "CE_PC", "CE_SR", "CE_ELD", "CE_LOG", "CE_CI", "CE_COGEFFO", "CE_EMB", "R_SSE", "R_BP", "LORRY", "DIRNO", "DIR", "ELE", "CANON_EAU", "CENTAURE", "VBMO", "VMO", "VR", "VSA", "VBC", "VAAT", "VA_INT", "TPI", "TP_PEN", "PCM", "NACELLE", "SALEUSE", "DENEIG", "BALAY", "HYDROC", "VDEP", "GRUE", "DEP_PL", "SNCF_INFRA", "FOURRIERE", "ELAGUEUSE", "GROUPE_ELEC"];

let SET = loadSettings();

function loadSettings(){
  try{
    const raw = JSON.parse(localStorage.getItem("r14_settings") || "{}");
    const s = Object.assign({}, DEFAULT_SETTINGS, raw);
    // Borner proprement sans écraser les presets légitimes (ex. « Fréquent » : 15 min / 3 demandes)
    s.secMaxPending = Math.max(0, Math.min(5, Number(s.secMaxPending) || 0));
    s.secIntervalMin = Math.max(5, Math.min(180, Number(s.secIntervalMin) || 30));
    // Migration douce v3.1 : l'ancien défaut 55 min simulées devient 90 min réelles (~1 crise / 1 h 30)
    if (!raw.criseIntervalRealV31 && Number(raw.criseIntervalMin) === 55) {
      s.criseIntervalMin = 90;
    }
    s.criseIntervalMin = Math.max(15, Math.min(480, Number(s.criseIntervalMin) || 90));
    s.criseIntervalRealV31 = true;
    return s;
  }catch(e){ return Object.assign({}, DEFAULT_SETTINGS); }
}
function saveSettings(s){
  SET = Object.assign({}, DEFAULT_SETTINGS, s || SET);
  try{ localStorage.setItem("r14_settings", JSON.stringify(SET)); }catch(e){}
  return SET;
}
function resetSettings(){ return saveSettings(Object.assign({}, DEFAULT_SETTINGS)); }

// --- Profil des motifs : catégorie (toggle de coordination), poids relatif, durée sur place (min sim) ---
const KW_PROFILE = {
  malaise:              { cat: "amb",  w: 16,  scene: [20, 35] },
  thorax:               { cat: "amb",  w: 1.5, scene: [25, 40] },
  acr:                  { cat: "amb",  w: 1.2, scene: [40, 60] },
  accouchement:         { cat: "amb",  w: 0.5, scene: [30, 50] },
  convulsions:          { cat: "amb",  w: 1.4, scene: [20, 35] },
  detresse_resp:        { cat: "amb",  w: 1.4, scene: [25, 40] },
  brulure:              { cat: "amb",  w: 0.7, scene: [25, 40] },
  noyade:               { cat: "amb",  w: 2.0, scene: [40, 75] },
  rixe:                 { cat: "amb",  w: 3,   scene: [20, 40] },
  transport:            { cat: "tp",   w: 12,  scene: [10, 20] },
  avp:                  { cat: "fire", w: 6,   scene: [35, 60] },
  avp_voie_rapide:      { cat: "fire", w: 1.5, scene: [45, 80] },
  avp_desincarceration: { cat: "fire", w: 0.8, scene: [60, 100] },
  avp_bus:              { cat: "fire", w: 0.32, scene: [80, 150] },
  hydro:                { cat: "fire", w: 1.5, scene: [30, 60] },
  arbre:                { cat: "fire", w: 2,   scene: [30, 75] },
  incendie:             { cat: "fire", w: 1.5, scene: [90, 180] },
  incendie_immeuble:    { cat: "fire", w: 0.4, scene: [150, 300] },
  vegetation:           { cat: "fire", w: 1,   scene: [60, 180] },
  cheminee:             { cat: "fire", w: 1,   scene: [45, 75] },
  feu_vehicule:         { cat: "fire", w: 1.5, scene: [30, 50] },
  gaz:                  { cat: "fire", w: 0.5, scene: [60, 150] },
  gaz_odeur:            { cat: "fire", w: 1,   scene: [30, 60] },
  electrique:           { cat: "fire", w: 0.6, scene: [60, 150] },
  eau_fuite:            { cat: "fire", w: 0.8, scene: [60, 180] },
  inondation:           { cat: "fire", w: 1.2, scene: [60, 150] },
  disparition:          { cat: "fire", w: 0.7, scene: [90, 240] },
  exces_vitesse:        { cat: "fdo",  w: 1.5, scene: [20, 45] },
  rodeo:                { cat: "fdo",  w: 0.8, scene: [30, 60] },
  vol_cambriolage:      { cat: "fdo",  w: 2,   scene: [40, 90] },
  vol_vehicule:         { cat: "fdo",  w: 1,   scene: [30, 60] },
  vol_violence:         { cat: "fdo",  w: 1,   scene: [30, 60] },
  tentative_homicide:   { cat: "fdo",  w: 0.3, scene: [60, 120] },
  violences_conjugales: { cat: "fdo",  w: 1.5, scene: [45, 90] },
  individu_arme:        { cat: "fdo",  w: 0.4, scene: [45, 120] },
  tapage:               { cat: "fdo",  w: 1.5, scene: [15, 30] },
  degradations:         { cat: "fdo",  w: 1,   scene: [20, 45] },
  feu_foret_aerien:     { cat: "fire", w: 0.45, scene: [90, 180] },
  feu_entrepot_hydro:   { cat: "fire", w: 0.4,  scene: [100, 200] },
  fuite_chimique_nrbc:  { cat: "fire", w: 0.35, scene: [90, 180] },
  inondation_pompage:   { cat: "fire", w: 0.7,  scene: [60, 140] },
  emeute_prison:        { cat: "fdo",  w: 0.25, scene: [60, 120] },
  accident_bus_novi:          { cat: "fire", w: 0.3,  scene: [90, 170] },
  levage_charge_lourde:       { cat: "fire", w: 0.45, scene: [55, 110] },
  relevage_bariatrique:       { cat: "amb",  w: 0.9,  scene: [28, 45] },
  bache_toiture_tempete:      { cat: "fire", w: 1.0,  scene: [30, 55] },
  urgence_pediatrique_neonat: { cat: "amb",  w: 0.75, scene: [25, 45] },
  poste_secours_evenement:    { cat: "amb",  w: 1.1,  scene: [20, 40] },
  controle_douanes_trafic:    { cat: "fdo",  w: 0.9,  scene: [25, 50] },
  alerte_vigipirate_site:     { cat: "fdo",  w: 0.7,  scene: [30, 60] },
  operation_securite_routiere:{ cat: "fdo",  w: 1.2,  scene: [20, 40] },
  sauvetage_bande_300m:       { cat: "fire", w: 0.85, scene: [25, 50] },
  incident_catenaire_rail:    { cat: "fire", w: 0.65, scene: [40, 80] },
  panne_electrique_hopital:   { cat: "fire", w: 0.7,  scene: [35, 70] },
  enlevement_vehicule_genant: { cat: "fire", w: 1.1,  scene: [15, 30] },
  faune_sauvage_errante:      { cat: "fire", w: 0.9,  scene: [25, 50] },
  crue_pompage_extreme:       { cat: "fire", w: 0.55, scene: [60, 130] },
  secours_neige_chenille:     { cat: "fire", w: 0.45, scene: [45, 90] },
  incendie_igh_42m:           { cat: "fire", w: 0.45, scene: [80, 160] },
  commandement_mega_fdf:      { cat: "fire", w: 0.45, scene: [80, 160] },
  deblaiement_eboulement_lourd:{ cat: "fire", w: 0.45, scene: [60, 120] },
  afflux_sang_plan_blanc:     { cat: "amb",  w: 0.45, scene: [45, 95] },
  emeute_barricades_lourdes:  { cat: "fdo",  w: 0.45, scene: [55, 110] },
  assistance_navire_haute_mer:{ cat: "fire", w: 0.45, scene: [65, 130] }
};

// Courbe horaire réaliste de l'activité opérationnelle (creux nocturne, pic en fin d'après-midi)
const HOURLY = [0.55,0.45,0.38,0.33,0.30,0.32,0.45,0.70,0.95,1.10,1.20,1.25,1.25,1.20,1.20,1.20,1.25,1.30,1.35,1.30,1.15,0.95,0.80,0.65];
const HOURLY_MEAN = HOURLY.reduce((a, b) => a + b, 0) / HOURLY.length;

const rnd = (a, b) => a + Math.random() * (Math.max(a, b) - a);

function catEnabled(cat){
  if(cat === "amb") return !!SET.coordAmbUrg;
  if(cat === "tp") return !!SET.coordTransport;
  if(cat === "fdo") return SET.coordFdo !== false;
  return !!SET.coordFire;
}

// Facteur de volume de fin de semaine pour un motif
function weekendFactor(kwId, date){
  const d = (date || new Date()).getDay(); // 0 = dimanche, 6 = samedi
  if(d !== 0 && d !== 6) return 1;
  const sat = d === 6;
  const p = KW_PROFILE[kwId];
  if(!p) return 1;
  if(p.cat === "tp") return Math.max(0, 1 - (sat ? SET.redTpSat : SET.redTpSun) / 100);
  return 1;
}

// Vérifie si le joueur possède dans sa flotte locale les véhicules requis pour débloquer une mission
function fleetHasUnlockedKeyword(kw){
  if (!kw) return false;
  const coastal = (typeof IS_COASTAL_DEPT === "undefined") ? true : !!IS_COASTAL_DEPT;
  if (kw.coastalOnly && !coastal) return false;
  const units = (typeof G !== "undefined" && G && Array.isArray(G.units))
    ? G.units.filter(u => u && !u.renfort)
    : [];
  const ownedTypes = new Set(units.map(u => u.t));
  // Missions débloquées par achat Boutique : si aucun véhicule requis n'est possédé, jamais proposée !
  if (Array.isArray(kw.requireAny) && kw.requireAny.length) {
    if (!kw.requireAny.some(req => ownedTypes.has(req))) return false;
  }
  // Filet de sécurité : ne jamais tirer une mission demandant un type d'engin totalement absent de la flotte locale
  if (units.length && kw.n && typeof kw.n === "object") {
    for (const [reqT, qty] of Object.entries(kw.n)) {
      if (!(qty > 0) || reqT === "FDO" || reqT === "FS") continue;
      if (ownedTypes.has(reqT)) continue;
      const hasMatch = (typeof unitMatchesNeedType === "function")
        ? units.some(u => unitMatchesNeedType(u, reqT))
        : false;
      if (!hasMatch) return false;
    }
  }
  return true;
}
if (typeof window !== "undefined") window.fleetHasUnlockedKeyword = fleetHasUnlockedKeyword;

// Tirage pondéré d'un motif selon les catégories actives, la flotte possédée, la météo en direct et la fin de semaine
function pickKeyword(){
  const wApi = (typeof window !== "undefined" && window.FR112Weather) ? window.FR112Weather : null;
  const pool = KEYWORDS.map(k => {
    if (!fleetHasUnlockedKeyword(k)) return { k, w: 0 };
    const p = KW_PROFILE[k.id] || { cat: "fire", w: 1 };
    const weatherMult = (wApi && typeof wApi.getKeywordWeightMultiplier === "function") ? wApi.getKeywordWeightMultiplier(k.id) : 1;
    const w = catEnabled(p.cat) ? p.w * weekendFactor(k.id) * weatherMult : 0;
    return { k, w };
  }).filter(x => x.w > 0);
  if(!pool.length) return null;
  let t = Math.random() * pool.reduce((a, x) => a + x.w, 0);
  for(const x of pool){ t -= x.w; if(t <= 0) return x.k; }
  return pool[pool.length - 1].k;
}

// Nombre d'opérateurs actifs en salle (humains connectés + opérateurs IA)
function sessionPlayers(){
  const multi = window.NET_ROLE === "host" || window.NET_ROLE === "guest";
  const humans = multi ? Math.max(1, Math.min(12, +window.R14_PLAYERS || 1)) : 1;
  const ai = (typeof aiPlayerCountActive === "function") ? aiPlayerCountActive() : 0;
  return Math.max(1, Math.min(12, humans + ai));
}
// Délai moyen entre deux appels (secondes réelles), loi de Poisson
// v0.92 : un juste milieu entre réalisme et charge de travail
//  - volume réaliste du département, accéléré par la vitesse de jeu ;
//  - chaque opérateur connecté en plus ajoute la moitié de ce volume (salle plus grande, plus de lignes) ;
//  - mais jamais plus de « callsPerOpHour » appels par opérateur et par heure réelle,
//    car un appel bien mené (questions, fiche, engagement) prend plusieurs minutes.
function meanCallIntervalRealSec(detail){
  const preview = (detail && typeof detail === "object" && detail.preview) ? detail : null;
  const perYear = Math.max(1, +(preview ? preview.intPerYear : SET.intPerYear) || 60000);
  let sec = (365 * 86400) / perYear;               // secondes simulées entre deux appels
  if(SET.hourlyProfile){
    const h = new Date().getHours();
    sec = sec / (HOURLY[h] / HOURLY_MEAN);
  }
  // Part des motifs désactivés / réduits (uniquement sur les missions débloquées par la flotte possédée)
  const unlockedKws = KEYWORDS.filter(k => fleetHasUnlockedKeyword(k));
  const poolKws = unlockedKws.length ? unlockedKws : KEYWORDS;
  const all = poolKws.reduce((a, k) => a + ((KW_PROFILE[k.id] || {}).w || 1), 0);
  const act = poolKws.reduce((a, k) => {
    const p = KW_PROFILE[k.id] || { cat: "fire", w: 1 };
    return a + (catEnabled(p.cat) ? p.w * weekendFactor(k.id) : 0);
  }, 0);
  if(act <= 0) return Infinity;
  sec = sec * (all / act);
  const spd = Math.max(1, typeof SPEED !== "undefined" ? SPEED : 1);
  const n = sessionPlayers();
  const gm = (preview && preview.gameMode) || (typeof getGameMode === "function" ? getGameMode() : (typeof SET !== "undefined" ? SET.gameMode : "assiste"));
  const isExpert = gm === "expert";
  const isSemi = gm === "semi";
  const expertFactor = isExpert ? 2 : (isSemi ? 1.35 : 1); // Expert : ÷2 · Semi-Auto : ×1.35 espacement
  const realistic = (sec / spd / (1 + 0.5 * (n - 1))) * expertFactor;
  const callsPerOp = Math.max(1, +(preview ? preview.callsPerOpHour : SET.callsPerOpHour) || 12);
  const cap = (3600 / callsPerOp / n) * expertFactor;   // plafond de charge
  const out = Math.max(realistic, cap);
  if(detail) return { sec: out, realistic, cap, players: n, capped: cap > realistic, expertMode: isExpert, semiMode: isSemi, expertFactor };
  return out;
}
function nextCallDelayMs(){
  const mean = meanCallIntervalRealSec();
  if(!isFinite(mean)) return 60000;
  const isExpert = (typeof isExpertMode === "function") ? isExpertMode() : (SET.gameMode === "expert");
  const isSemi = !isExpert && typeof SET !== "undefined" && SET.gameMode === "semi";
  const minDelaySec = isExpert ? Math.min(60, Math.max(25, Math.round(mean * 0.45))) : (isSemi ? 22 : 20);
  const x = -Math.log(1 - Math.random()) * mean;    // exponentielle
  return Math.round(Math.min(Math.max(x, minDelaySec), mean * 3) * 1000);
}
// Délai d'attente maximal avant appel manqué (plus souple en Mode Expert / Semi-Auto)
function getCallTimeoutSec(){
  const isExpert = (typeof isExpertMode === "function") ? isExpertMode() : (typeof SET !== "undefined" && SET.gameMode === "expert");
  if (isExpert) return 480;
  if (typeof SET !== "undefined" && SET.gameMode === "semi") return 360;
  return (typeof CALL_TIMEOUT_SEC !== "undefined" ? CALL_TIMEOUT_SEC : 300);
}
// Salle saturée : trop d'appels qui sonnent ou trop de dossiers ouverts par opérateur → on patiente
function callBacklogFull(){
  const n = sessionPlayers();
  const isExpert = (typeof isExpertMode === "function") ? isExpertMode() : (SET.gameMode === "expert");
  const ringing = (G.calls || []).filter(c => c.state === "ringing").length;
  const openList = (G.ints || []).filter(i => !i.closed && !i.hung && i.state !== "closed");
  const open = openList.length;
  if(isExpert){
    const aiCount = (typeof aiPlayerCountActive === "function") ? aiPlayerCountActive() : 0;
    const humanPlayers = Math.max(1, n - aiCount);
    // En Mode Expert : pas de rafale de sonneries ni d'accumulation pendant la prise d'appel / saisie manuelle
    const livePhoneCalls = openList.filter(i => !i.ownerBot && !(i.units && i.units.length)).length;
    const incompleteUnassigned = openList.filter(i => !i.ownerBot && !(i.units && i.units.length) && !(i.fiche && i.fiche.commune && i.fiche.kw)).length;
    if(livePhoneCalls >= humanPlayers || incompleteUnassigned >= 2 * humanPlayers) return true;
    return ringing >= n || open >= Math.max(3, 4 * n);
  }
  return ringing >= n + 1 || open >= 10 * n;
}
// Estimations affichées dans l'écran de réglages
function callStats(){
  const perYear = +SET.intPerYear || 0;
  return { day: perYear / 365, hour: perYear / 365 / 24 };
}

// --- Unités : professionnel ou volontaire ---
function isProUnit(u){
  if(!u) return false;
  if(["SMUR", "SMUR_PED", "SMUR_MOTO", "UMH", "AR", "AMB", "ASSU", "VSL", "VPSP", "UMM", "V_EFS", "PLSSE", "VSSE", "POLICE", "GEND", "CRS", "BAC", "ERIS", "TP_PEN", "CENTAURE", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO", "PVP", "VCT", "VBC", "VAAT", "VA_INT", "VID", "VIS", "CG", "CO", "CU", "TC_PN", "TV_PN", "TM_PN", "UTIL_GN", "VLTT_PN", "VR", "VSA", "R_BP", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN", "SAMU", "PMA_BUS", "CANADAIR", "DASH", "HBE", "ABE", "DRONE", "CAIMAN_MN", "AVION_RECON", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "CMIC", "TRACTO", "UFR", "VDIP", "VTMR", "EPA_42", "PCC_FDF", "VEX", "VCH", "PELLE_SD", "VCOM"].includes(u.t)) return true;
  const st = u.st || "";
  return /^CSP/i.test(st) || /Couvrechef|Ifs|SMUR|SAMU/i.test(st);
}
function isTruck(u){ return TRUCK_TYPES.includes(u && u.t); }

// Vitesse effective (km/h) selon le gabarit, la sirène et la météo en direct
function unitSpeedKmh(u, siren){
  const truck = isTruck(u);
  const base = truck
    ? (siren ? REF_SPEED.truckSiren * SET.spdTruckSiren / 100 : REF_SPEED.truck * SET.spdTruck / 100)
    : (siren ? REF_SPEED.carSiren * SET.spdCarSiren / 100 : REF_SPEED.car * SET.spdCar / 100);
  const wf = (typeof window !== "undefined" && window.FR112Weather && typeof window.FR112Weather.getRoadSpeedFactor === "function")
    ? window.FR112Weather.getRoadSpeedFactor(u)
    : 1;
  return Math.max(15, base * wf);
}

// Délai de départ (s simulées → s réelles)
function departureDelayRealSec(u){
  let a, b;
  if(isProUnit(u)){ a = SET.depProMin; b = SET.depProMax; }
  else { a = SET.depVolMin; b = SET.depVolMax; }
  // Astreintes des services publics (ENEDIS, GRDF, Eaux, DIRNO) : délai volontaire majoré
  if(["ENEDIS", "GAZ", "EAU", "DIRNO", "DIR", "SALEUSE", "DENEIG", "BALAY", "HYDROC", "VDEP", "DEP_PL", "SNCF_INFRA", "FOURRIERE", "ELAGUEUSE", "GROUPE_ELEC", "FOURGON_ANIM"].includes(u.t)){ a = SET.depVolMin * 1.5; b = SET.depVolMax * 2; }
  return Math.max(5, Math.round(rnd(+a, +b) / Math.max(1, SPEED)));
}
// Estimation déterministe (sans aléatoire) pour l'affichage UI stable dans les listes
function avgDepartureDelayRealSec(u){
  let a, b;
  if(isProUnit(u)){ a = SET.depProMin; b = SET.depProMax; }
  else { a = SET.depVolMin; b = SET.depVolMax; }
  if(["ENEDIS", "GAZ", "EAU", "DIRNO", "DIR", "SALEUSE", "DENEIG", "BALAY", "HYDROC", "VDEP", "DEP_PL", "SNCF_INFRA", "FOURRIERE", "ELAGUEUSE", "GROUPE_ELEC", "FOURGON_ANIM"].includes(u.t)){ a = SET.depVolMin * 1.5; b = SET.depVolMax * 2; }
  return Math.max(5, Math.round(((+a + +b) / 2) / Math.max(1, SPEED)));
}

// Durées réalistes (v0.90) : tout est exprimé en minutes de jeu, puis divisé par la vitesse.
// En temps réel (x1), 30 min sur place = 30 vraies minutes ; en x5 = 6 minutes ; en x10 = 3 minutes.
const gameMinToRealSec = m => Math.max(3, Math.round(m * 60 / Math.max(1, SPEED)));

const CARE_TRANSPORT_SCENE_TYPES = ["VSAV", "VSAVHR", "VSAV_BARI", "AMB", "ASSU", "VSL", "VPSP", "SMUR", "SMUR_PED", "SMUR_MOTO", "UMH", "AR", "AR_NEO", "HELISMUR", "VSM", "DRAGON", "AVION_EVASAN"];
const EXTRICATION_SCENE_TYPES = ["VSR", "VSRL", "VSRS", "FPTSR", "FPTSR_RR", "CCRMSR", "FPT", "FPTL", "FPTGP", "GRUE", "PELLE_SD"];
const FDO_SCENE_TYPES = ["POLICE", "GEND", "PM", "MOTO", "MOTOPN", "VRI", "BAC", "PSIG", "CRS", "GIGN", "RAID", "ERIS", "GMAR", "BFL", "SUGE", "CU", "CG", "CO", "VCT", "VBC", "OPJ"];
const SERVICE_TECH_SCENE_TYPES = ["ENEDIS", "GAZ", "EAU", "DIRNO", "DIR", "TMA", "SALEUSE", "DENEIG", "BALAY", "HYDROC", "VDEP", "DEP", "DUP", "GRUE", "DEP_PL", "SNCF_INFRA", "FOURRIERE", "ELAGUEUSE", "GROUPE_ELEC", "FOURGON_ANIM"];

// Durée clinique réaliste (en minutes de jeu) selon la criticité réelle de la victime sur place
function getVictimCareProfileMinutes(it, u){
  if (!it || !Array.isArray(it.victims) || !it.victims.length) return null;
  const surPlace = it.victims.filter(v => v && (!v.status || v.status === "sur_place"));
  const pool = surPlace.length ? surPlace : it.victims.filter(Boolean);
  if (!pool.length) return null;

  let target = (u && u.id != null) ? pool.find(v => v.transportUnitId === u.id) : null;
  if (!target) {
    target = pool.slice().sort((a, b) => {
      const acrA = (a.inCardiacArrest || a.needsResuscitation || a.clinicalTier === "ua_acr") ? 1 : 0;
      const acrB = (b.inCardiacArrest || b.needsResuscitation || b.clinicalTier === "ua_acr") ? 1 : 0;
      if (acrA !== acrB) return acrB - acrA;
      const hpA = (typeof a.hp === "number" && Number.isFinite(a.hp)) ? a.hp : 60;
      const hpB = (typeof b.hp === "number" && Number.isFinite(b.hp)) ? b.hp : 60;
      return hpA - hpB;
    })[0];
  }
  if (!target) return null;

  const hp = (typeof target.hp === "number" && Number.isFinite(target.hp)) ? target.hp : 60;
  const tier = String(target.clinicalTier || "").toLowerCase();
  const triage = String(target.triage || "").toUpperCase();
  const cs = String(target.conscious || "").toLowerCase();
  const br = String(target.breathing || "").toLowerCase();
  const comp = String(target.complaint || "");
  const mildText = /fracture|entorse|luxation|contusion|plaie simple|douleur (légère|modérée)|égratignure|impliqué|indemne/i.test(comp);

  const isAcr = !!(target.inCardiacArrest || target.needsResuscitation || tier === "ua_acr" || hp < 15);
  const isUa = !isAcr && (hp < 35 || tier === "ua" || triage === "UA" || cs === "non" || br === "non" || br === "difficile");
  const isMild = !isAcr && !isUa && hp >= 70 && triage !== "UA" && cs !== "non" && br !== "non" && br !== "difficile"
    && (mildText || triage === "IMPL" || tier === "impl" || tier === "light" || hp >= 75);

  let min;
  if (isAcr) min = rnd(30, 45);
  else if (isUa) min = rnd(22, 32);
  else if (isMild) min = rnd(8, 14);
  else min = rnd(12, 20);

  const isMed = !!(u && ((typeof isMedicalUnit === "function" && isMedicalUnit(u)) || ["SMUR", "SMUR_PED", "SMUR_MOTO", "UMH", "AR", "AR_NEO", "HELISMUR", "VSM"].includes(u.t)));
  if (isMed) {
    if (isAcr || isUa) min *= 1.1;
    else if (isMild) min *= 0.85;
  }
  const otherTrans = Array.isArray(it.units)
    ? it.units.filter(x => x && (!u || x.id !== u.id) && (x.phase === "scene" || x.status === 4) && !x.brokenDown && CARE_TRANSPORT_SCENE_TYPES.includes(x.t)).length
    : 0;
  const uncoveredExtra = Math.max(0, surPlace.length - 1 - otherTrans);
  if (uncoveredExtra > 0) {
    min *= 1 + Math.min(0.35, uncoveredExtra * 0.15);
  }
  return min;
}
if (typeof window !== "undefined") window.getVictimCareProfileMinutes = getVictimCareProfileMinutes;

// Durée sur place (s réelles) selon le motif, la criticité victime, l'ampleur du sinistre, le commandement de domaine & les renforts du même rôle
function sceneDurationRealSec(u){
  const it = u && u.mission;
  // Transport programmé / SOS Médecins : installation du patient et papiers (10 à 15 min)
  if(it && it.isSecondary) return gameMinToRealSec(rnd(10, 15));
  const kwId = it ? ((it.truth && it.truth.id) || (it.fiche && it.fiche.kw)) : null;
  const p = KW_PROFILE[kwId] || { scene: [20, 35] };
  let min = rnd(p.scene[0], p.scene[1]);
  const ut = u ? u.t : "";
  const isCareVec = CARE_TRANSPORT_SCENE_TYPES.includes(ut);
  const isTrans = (typeof isTransportUnit === "function") ? isTransportUnit(u) : ["VSAV", "AMB", "VSAVHR", "ASSU", "UMH", "AR", "HELISMUR", "DRAGON", "VSL"].includes(ut);
  const isSmurRelay = !!(u && (u.smurRelay || (it && typeof hasSmurMedicalBilanOnScene === "function" && hasSmurMedicalBilanOnScene(it, u))));
  const isFireMission = !!(it && ((it.fire && (it.fire.foyersTotal || it.fire.foyersActive)) || (typeof isFireKeyword === "function" && isFireKeyword(kwId)) || /^(incendie|feu_|vegetation|cheminee)/.test(String(kwId || ""))));

  let careOverridden = false;
  if(it && it.call && it.call.transport && isTrans) {
    min = rnd(10, 15);
    careOverridden = true;
  } else if(isSmurRelay && isTrans) {
    min = rnd(5, 8); // relais transport SMUR : brancardage rapide sans refaire de bilan
    careOverridden = true;
  } else if (isCareVec && it && Array.isArray(it.victims) && it.victims.length > 0) {
    const careMin = getVictimCareProfileMinutes(it, u);
    if (careMin != null) {
      min = careMin;
      careOverridden = true;
    }
  }

  if (!careOverridden) {
    if(SERVICE_TECH_SCENE_TYPES.includes(ut)) min *= 0.65;   // remise en sécurité des réseaux, voirie, dépannage & levage
    else if(ut === "SMUR" || ut === "SMUR_MOTO") min *= 0.9;          // le SMUR reste de toute façon jusqu'au départ du patient
    else if(ut === "VL" || ut === "VPC" || ut === "PCC_FDF" || ut === "VCOM") min *= 0.7;
    else if(ut === "VTU" || ut === "VPRO") min *= 0.5;           // bâchage, pompage, reconnaissance
  }

  if (it && !it.isCrise) {
    const vehCount = (typeof it.damagedVehiclesTotal === "number" && it.damagedVehiclesTotal > 0)
      ? it.damagedVehiclesTotal
      : ((typeof initDamagedVehicles === "function") ? initDamagedVehicles(it) : 0);

    if (vehCount > 0 && !isFireMission) {
      if (EXTRICATION_SCENE_TYPES.includes(ut)) {
        const srMult = vehCount === 1 ? 0.80 : (vehCount === 2 ? 1.15 : (vehCount === 3 ? 1.45 : 1.75));
        min *= srMult;
        const srOnScene = Array.isArray(it.units)
          ? it.units.filter(x => x && x.id !== u.id && (x.phase === "scene" || x.status === 4) && !x.brokenDown && ["VSR", "VSRL", "VSRS", "FPTSR", "FPTSR_RR", "CCRMSR"].includes(x.t)).length
          : 0;
        if (srOnScene >= 1) min *= 0.85;
      } else if (FDO_SCENE_TYPES.includes(ut) && vehCount >= 2) {
        min *= 1 + Math.min(0.55, (vehCount - 1) * 0.20);
      } else if (["DEP", "DUP", "DEP_PL", "FOURRIERE"].includes(ut) && vehCount >= 3) {
        min *= 1.15;
      }
    }

    if (isFireMission && !isCareVec && !FDO_SCENE_TYPES.includes(ut) && !SERVICE_TECH_SCENE_TYPES.includes(ut)) {
      const foyers = Math.max(1, Number((it.fire && (it.fire.foyersTotal || it.fire.foyersActive)) || 1));
      min *= Math.max(0.72, Math.min(2.0, 0.72 + (foyers - 1) * 0.28));
    }

    if (FDO_SCENE_TYPES.includes(ut) && vehCount === 0 && typeof it.hostileLevel === "number") {
      const hostMult = [0.80, 1.0, 1.25, 1.50][Math.max(0, Math.min(3, Math.round(it.hostileLevel)))] || 1.0;
      min *= hostMult;
    }

    let cmdFactor = 1.0;
    if (typeof getCommandDurationFactor === "function") {
      const cmdInfo = getCommandDurationFactor(it, u);
      if (cmdInfo && cmdInfo.factor > 0) cmdFactor = cmdInfo.factor;
    }
    let sameFactor = 1.0;
    if (typeof getSameTypeSupportFactor === "function") {
      const sameInfo = getSameTypeSupportFactor(it, u);
      if (sameInfo && sameInfo.factor > 0) sameFactor = sameInfo.factor;
    }
    if (u) {
      u._cmdDurationFactor = cmdFactor;
      u._sameTypeDurationFactor = sameFactor;
    }
    min *= Math.max(0.38, cmdFactor * sameFactor);
  }

  min *= (SET.sceneMult || 100) / 100;
  return gameMinToRealSec(Math.max(5, min));
}
// Délai avant le premier compte rendu radio (bilan) après l'arrivée, en s réelles
function reportDelayRealSec(u){
  const it = u && u.mission;
  let m;
  const isSmurRelay = !!(u && (u.smurRelay || (it && typeof hasSmurMedicalBilanOnScene === "function" && hasSmurMedicalBilanOnScene(it, u))));
  if(it && (it.isSecondary || (it.call && it.call.transport))) m = rnd(4, 7);          // installation du patient
  else if(isSmurRelay) m = rnd(2, 4);                                                    // relais transport SMUR sans refaire de bilan
  else if(u.t === "VSAV" || u.t === "AMB" || u.t === "VSAVHR" || u.t === "ASSU" || u.t === "AR") m = rnd(8, 12); // bilan secouriste complet
  else if(u.t === "SMUR" || u.t === "UMH" || u.t === "AR" || u.t === "HELISMUR") m = rnd(10, 15);        // examen médical, premiers traitements
  else if(u.t === "DRAGON" || u.t === "SNSM") m = rnd(5, 10);
  else if(["FPT", "FPTL", "FPTGP", "FPTSR", "FPTSR_RR", "CCRM", "CCRMSR", "VSR", "EPA", "CCF", "CCFS", "VTU", "VTUBAL", "VL", "VPC"].includes(u.t)) m = rnd(3, 6);   // reconnaissance
  else if(["POLICE", "GEND", "MOTO", "MOTOPN", "VRI", "PSIG", "GMAR", "OPJ"].includes(u.t)) m = rnd(3, 6);                      // prise de contact, sécurisation
  else m = rnd(5, 10);
  return gameMinToRealSec(m * (SET.sceneMult || 100) / 100);
}
// Temps passé à l'hôpital : transmission aux urgences, brancard, désinfection (réglages Min/Max en minutes)
function hospDurationRealSec(){
  const a = +SET.hospMin || 15, b = Math.max(a, +SET.hospMax || 30);
  return gameMinToRealSec(rnd(a, b));
}
// Transmission du statut radio
function statusTransmitted(u){
  const p = isProUnit(u) ? SET.statusPro : SET.statusVol;
  return Math.random() * 100 < (+p);
}

// --- Typologie des transports de patients ---
function pickTransport(){
  const wd = new Date().getDay(), we = wd === 0 || wd === 6, sat = wd === 6;
  const redAmb = we ? (sat ? SET.redAmbSat : SET.redAmbSun) / 100 : 0;
  const redRea = we ? (sat ? SET.redReaSat : SET.redReaSun) / 100 : 0;
  const types = [
    { id: "transfert", w: SET.tpTransfert * (1 - redRea) },
    { id: "sortie", w: SET.tpSortie * (1 - redAmb) },
    { id: "ambulatoire", w: SET.tpAmbulatoire * (1 - redAmb) },
    { id: "hospitalisation", w: SET.tpHospitalisation * (1 - redAmb) }
  ].filter(x => x.w > 0);
  if(!types.length) types.push({ id: "transfert", w: 1 });
  let t = Math.random() * types.reduce((a, x) => a + x.w, 0), type = types[0].id;
  for(const x of types){ t -= x.w; if(t <= 0){ type = x.id; break; } }

  const H = (typeof HOSPITALS !== "undefined" && HOSPITALS.length) ? HOSPITALS : [{ n: "CHU Caen Côte de Nacre" }];
  const emerg = H.filter(h => h.hasEmergency !== false);
  const hA = (emerg.length ? emerg : H)[Math.floor(Math.random() * (emerg.length || H.length))];
  let hB = H[Math.floor(Math.random() * H.length)];
  if(hB === hA && H.length > 1) hB = H[(H.indexOf(hA) + 1) % H.length];

  const immediate = Math.random() * 100 < SET.tpImmediat;
  const when = immediate ? "dès que possible" :
    ("pour " + new Date(Date.now() + rnd(30, 120) * 60000).toTimeString().slice(0, 5));
  let label, text;
  if(type === "transfert"){
    label = "Transfert inter-hospitalier";
    text = `Bonjour, ici le service des urgences de ${hA.n}. Nous avons un patient à transférer vers ${hB.n}, transport allongé ${when}.`;
  }else if(type === "sortie"){
    const ehpad = Math.random() * 100 < SET.tpSortieEhpad;
    label = "Sortie d'hospitalisation" + (ehpad ? " (retour EHPAD)" : " (retour domicile)");
    text = `Bonjour, ${hA.n}, service de médecine. Un patient sort d'hospitalisation, retour ${ehpad ? "en maison de retraite" : "à domicile"}, ambulance ${when} s'il vous plaît.`;
  }else if(type === "ambulatoire"){
    label = "Consultation ambulatoire";
    text = `Bonjour, je vous appelle pour un transport en ambulance vers ${hB.n} pour une consultation programmée, prise en charge ${when}, avec retour.`;
  }else{
    const dom = Math.random() * 100 < SET.tpHospDomicile;
    label = "Hospitalisation programmée" + (dom ? " (depuis domicile)" : " (depuis EHPAD)");
    text = dom ? `Bonjour, le médecin traitant a prescrit une hospitalisation à ${hB.n}, le patient est à son domicile, transport ${when}.`
               : `Bonjour, ici l'EHPAD, un de nos résidents doit être hospitalisé à ${hB.n}, merci d'envoyer une ambulance ${when}.`;
  }
  // Sortie d'hospitalisation : adresse réelle de retour (domicile ou EHPAD) à demander au service
  let home = null;
  if(type === "sortie" && typeof COMMUNES !== "undefined"){
    const towns = (typeof REAL_COMMUNES !== "undefined" && REAL_COMMUNES.length ? REAL_COMMUNES : Object.keys(COMMUNES)).filter(c => !/^(CSP|CIS|CPI|SMUR|Ambulance|Commissariat|Brigade|Compagnie|Hôtel|District|Centre|Agence|Urgence|Service|PSIG|Dépannage|Garage|Escadron|Peloton)/i.test(c));
    const town = towns[Math.floor(Math.random() * towns.length)];
    const p = COMMUNES[town];
    const ehpad = /EHPAD/.test(label);
    const RUESX = ["rue de la Libération", "rue Victor Hugo", "avenue de la République", "rue des Lilas", "chemin des Écoles", "rue Pasteur", "impasse des Pommiers", "rue du Moulin"];
    const NOMS_EHPAD = ["Les Tilleuls", "Le Clos Fleuri", "Les Hortensias", "La Roseraie", "Les Jardins d'Automne", "Saint-Joseph"];
    const street = (1 + Math.floor(Math.random() * 80)) + " " + RUESX[Math.floor(Math.random() * RUESX.length)];
    const homeCp = (typeof lookupPostalCodeSync === "function" ? lookupPostalCodeSync(town) : "") || "";
    home = {
      label: ehpad ? "EHPAD " + NOMS_EHPAD[Math.floor(Math.random() * NOMS_EHPAD.length)] : "Domicile du patient",
      address: street, commune: town, postalCode: homeCp,
      pos: p ? [p[0] + (Math.random() - 0.5) * 0.01, p[1] + (Math.random() - 0.5) * 0.014] : null,
      ehpad
    };
  }
  return { type, label, text, immediate, from: hA.n, to: hB.n, fromId: hA.id || null, toId: hB.id || null, home };
}
