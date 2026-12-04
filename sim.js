// Moteur de simulation - SDIS 14 & SAMU 15 (Calvados)
let SPEED = 5, SCENE_SEC = 30, HOSP_SEC = 18, sessionActive = false, sessionDeleted = false, simPaused = false, pauseStartedAt = 0, callsPaused = false;
window.simPaused = false;
window.pauseStartedAt = 0;
window.callsPaused = false;

const G = {
  units: buildUnits(),
  ints: [],
  calls: [],
  secondary: [],
  enquetes: [],
  prisons: [],
  crises: [],
  log: [],
  score: 0,
  money: 25000,
  moneyHistory: [],
  customUnits: [],
  handled: 0,
  missed: 0,
  streak: 0,
  shiftChallenges: [],
  nextInt: 26060001,
  nextCall: 1,
  nextSecId: 1,
  nextEnqId: 1,
  nextCriseId: 1,
  lastCriseSpawnAt: Date.now(),
  t: 0,
  session: { name: "SDIS 14 - Garde opérationnelle", operator: "", poste: 1 },
  hosp: HOSPITALS.map(h => ({ ...h, load: (h.load !== undefined && h.load !== null) ? h.load : Math.floor(h.cap * 0.5) })),
  hospPatients: [],
  listeners: []
};
if (typeof initUnitWaterTank === "function" && Array.isArray(G.units)) {
  G.units.forEach(u => initUnitWaterTank(u, true));
}
window.G = G;

const emit = () => G.listeners.forEach(f => {
  try { f(); } catch(e) { console.error("Listener error:", e); }
});

function km(a, b){
  if (!a || !b || !Array.isArray(a) || !Array.isArray(b)) return 10;
  const R = 6371, r = x => x * Math.PI / 180, dl = r(b[0] - a[0]), dn = r(b[1] - a[1]);
  const h = Math.sin(dl / 2)**2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dn / 2)**2;
  return 2 * R * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h)))) * 1.25;
}

// Temps de trajet (s réelles) : vitesse selon gabarit (voiture / camion) et sirène (réglages de session)
const etaSec = (k, u, siren) => {
  const v = (typeof unitSpeedKmh === "function" && u) ? unitSpeedKmh(u, siren !== false) : 60;
  return Math.max(5, Math.round((k / Math.max(10, v) * 3600) / SPEED));
};

// Durée OSRM (vitesse légale) convertie selon la vitesse de l'engin
/** Calcule la durée minimale (en secondes) d'un trajet selon la distance réelle en km. */
function minLegSecForDist(dKm){
  const d = Number(dKm) || 0;
  return d > 0.5 ? 15 : (d > 0.15 ? 6 : (d > 0.03 ? 3 : 1));
}
/** Décale de façon déterministe un point de repli s'il chevauche une caserne/base (< 0.35 km). */
function safeFallbackPosNear(basePos, seedStr, commPos){
  if (!Array.isArray(basePos) || basePos.length < 2 || typeof km !== "function") return basePos;
  const stationPts = [];
  if (typeof G !== "undefined" && Array.isArray(G.units)) {
    const seen = new Set();
    G.units.forEach(u => {
      const hp = u && u.homePos;
      if (Array.isArray(hp) && hp.length === 2 && Number.isFinite(hp[0]) && Number.isFinite(hp[1])) {
        const k = hp[0].toFixed(4) + "," + hp[1].toFixed(4);
        if (!seen.has(k)) { seen.add(k); stationPts.push(hp); }
      }
    });
  }
  if (!stationPts.length || !stationPts.some(sp => km(basePos, sp) < 0.35)) return basePos;
  const anchor = Array.isArray(commPos) && commPos.length >= 2 ? commPos : basePos;
  const seed = String(seedStr || "fallback");
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const baseAngle = ((h >>> 0) % 360) * Math.PI / 180;
  const cosLat = Math.max(0.35, Math.cos((anchor[0] || 49) * Math.PI / 180));
  let best = basePos, bestMin = 0;
  for (let step = 0; step < 12; step++) {
    const ang = baseAngle + step * (Math.PI / 6);
    const rKm = 0.45 + ((h >>> (step % 16)) & 7) * 0.035;
    const pTest = [
      +(anchor[0] + (rKm * Math.sin(ang)) / 111).toFixed(5),
      +(anchor[1] + (rKm * Math.cos(ang)) / (111 * cosLat)).toFixed(5)
    ];
    const minD = stationPts.reduce((m, sp) => Math.min(m, km(pTest, sp)), Infinity);
    if (minD > bestMin) { bestMin = minD; best = pTest; }
    if (minD >= 0.38) { best = pTest; break; }
  }
  return best;
}
function osrmLegSec(u, durationSec, siren, distKm){
  const v = (typeof unitSpeedKmh === "function") ? unitSpeedKmh(u, siren) : 70;
  const dEst = Number.isFinite(distKm)
    ? distKm
    : (u && u.from && u.to && typeof km === "function"
        ? km(u.from, u.to)
        : (u && u.pos && u.to && typeof km === "function" ? km(u.pos, u.to) : (durationSec * 50 / 3600)));
  const minSec = minLegSecForDist(dEst);
  return Math.max(minSec, Math.round(durationSec * (70 / Math.max(10, v)) / SPEED));
}

function getAlertDelaySec(u){
  if (typeof departureDelayRealSec === "function") return departureDelayRealSec(u);
  return Math.max(8, Math.round((60 + Math.random() * 120) / SPEED));
}

// Statut affiché (peut être en retard si l'équipage n'a pas transmis son statut)
function sd(u){
  if (!u) return "";
  if (u.talk) return 5;
  if (u.phase === "alert") return "A";
  return (u.shownStatus !== undefined && u.shownStatus !== null) ? u.shownStatus : (u.status !== undefined ? u.status : "");
}

function logEv(msg, cls, prio){
  const d = new Date(Date.now());
  let finalPrio = prio;
  if (!finalPrio) {
    if (cls === "bad" || /ACR|arrêt|décès|déchocage|urgence vitale|réanimation|grave/i.test(msg)) finalPrio = "p1";
    else if (cls === "warn" || /renfort|statut 5|évacuation|hôpital/i.test(msg)) finalPrio = "p2";
    else finalPrio = "p3";
  }
  G.log.unshift({ t: d.toTimeString().slice(0, 8), msg, cls: cls || "", prio: finalPrio });
  if (G.log.length > 120) G.log.pop();
}

// Journal d'intervention horodaté (Main courante)
function addIntLog(it, text, icon = "📌"){
  if (!it) return;
  if (!Array.isArray(it.timeline)) it.timeline = [];
  const now = new Date();
  const timeStr = String(now.getHours()).padStart(2, '0') + ":" + 
                  String(now.getMinutes()).padStart(2, '0') + ":" + 
                  String(now.getSeconds()).padStart(2, '0');
  it.timeline.push({ time: timeStr, text: text, icon: icon, ts: Date.now() });

  // Notification numérique de mise à jour des données suite aux rapports radio
  const currentOpenId = (typeof cur !== "undefined") ? cur : null;
  const isCurrentlyOpen = (currentOpenId === it.id && typeof tab !== "undefined" && tab === "res");
  const isFieldOrRadioUpdate = !["📞", "🚨", "↩", "🏁", "🩺"].includes(icon);
  if (!isCurrentlyOpen && isFieldOrRadioUpdate) {
    it.unreadUpdates = (it.unreadUpdates || 0) + 1;
  }
  it.lastUpdateAt = Date.now();
  it.lastUpdateText = text;
}
window.addIntLog = addIntLog;

function addScore(n, why){
  G.score += n;
  logEv((n >= 0 ? "+" : "") + n + " pts · " + why, n >= 0 ? "ok" : "bad");
  updateUserStats(n, 0);
}

// Génération réaliste d'appels d'urgence
async function spawnCall(){
  if (!sessionActive || sessionDeleted) return;
  if (typeof simPaused !== "undefined" && simPaused) return;
  if (typeof callsPaused !== "undefined" && callsPaused) return;
  if (window.NET_ROLE === "guest") return; // en multijoueur, seul l'hôte génère les appels
  try {
    const unlockedFallback = (typeof fleetHasUnlockedKeyword === "function")
      ? KEYWORDS.filter(k => fleetHasUnlockedKeyword(k))
      : KEYWORDS;
    const kw = (typeof pickKeyword === "function" ? pickKeyword() : null) || R(unlockedFallback.length ? unlockedFallback : KEYWORDS);
    const validCommunes = (typeof REAL_COMMUNES !== "undefined" && REAL_COMMUNES.length ? REAL_COMMUNES : Object.keys(COMMUNES)).filter(c => COMMUNES[c] && !/^(CSP|CIS|CPI|Compagnie|Commissariat|Hôtel|Brigade|District|Centre|Agence|Service|Urgence|PSIG|SMUR|Ambulance|Dépannage)/i.test(c));
    let commune = R(validCommunes.length ? validCommunes : Object.keys(COMMUNES));
    let waterSpot = null;
    let motorwaySpot = null;
    let maritimeSpot = null;

    const isMotorway = kw.id === "avp_voie_rapide" || (kw.id === "avp_desincarceration" && Math.random() < 0.40) || (kw.id === "desincarceration_poids_lourd" && Math.random() < 0.45) || (kw.id === "avp_bus" && Math.random() < 0.35) || (kw.id === "accident_bus_novi" && Math.random() < 0.35) || (kw.id === "hydro" && Math.random() < 0.35);

    // Les accidents sur voie rapide/autoroute se produisent impérativement sur un axe autoroutier réel
    if (isMotorway && typeof MOTORWAY_SPOTS !== "undefined" && MOTORWAY_SPOTS.length) {
      motorwaySpot = (typeof findMotorwaySpot === "function") ? findMotorwaySpot(commune) : R(MOTORWAY_SPOTS);
      commune = motorwaySpot.commune;
    }
    // Les secours en mer / contrôles maritimes se situent au large sur la zone maritime du département
    else if (kw && (kw.mer || ["sauvetage_mer", "navire_detresse", "controle_maritime", "pollution_maritime"].includes(kw.id)) && typeof MARITIME_SPOTS !== "undefined" && MARITIME_SPOTS.length && (typeof IS_COASTAL_DEPT === "undefined" || IS_COASTAL_DEPT)) {
      maritimeSpot = (typeof findMaritimeSpot === "function") ? findMaritimeSpot(commune) : R(MARITIME_SPOTS);
      if (maritimeSpot && maritimeSpot.commune) commune = maritimeSpot.commune;
    }
    // Les noyades, embarcations à la dérive sur lac/rivière, contrôles nautiques, pollutions rivière et recherches subaquatiques se produisent sur un vrai cours d'eau / lac / mer
    else if (["noyade", "embarcation_derive_lac", "controle_nautique_riviere", "pollution_hydrocarbures_riviere", "enquete_subaquatique_fdo"].includes(kw.id) && typeof WATER_SPOTS !== "undefined" && WATER_SPOTS.length) {
      const inlandSpots = WATER_SPOTS.filter(w => w && w.type !== "mer");
      const navInland = ["embarcation_derive_lac", "controle_nautique_riviere"].includes(kw.id)
        ? inlandSpots.filter(w => typeof getWaterBasinOfPos === "function" ? getWaterBasinOfPos(w.pos) !== null : true)
        : [];
      const pickPool = navInland.length
        ? navInland
        : ((["embarcation_derive_lac", "controle_nautique_riviere", "pollution_hydrocarbures_riviere", "enquete_subaquatique_fdo"].includes(kw.id) && inlandSpots.length)
          ? inlandSpots
          : WATER_SPOTS);
      waterSpot = R(pickPool);
      commune = waterSpot.commune;
    }
    const c = {
      id: G.nextCall++,
      kw,
      commune,
      waterSpot,
      motorwaySpot,
      maritimeSpot,
      born: Date.now(),
      state: "ringing",
      dossier: null,
      phone: "06 " + Math.floor(10 + Math.random() * 89) + " " + Math.floor(10 + Math.random() * 89) + " xx xx"
    };
    if (kw.id === "transport" && typeof pickTransport === "function") {
      c.transport = pickTransport();
      // Transfert / sortie : le patient est pris en charge DANS l'hôpital de départ
      const hFrom = transportHosp(c.transport, "from");
      if (hFrom && (c.transport.type === "transfert" || c.transport.type === "sortie")) c.commune = commune = hFrom.c || commune;
    }
    const applyTransportMeta = d => {
      if (!d || !c.transport) return d;
      if (typeof transportDossier === "function") transportDossier(d, c.transport);
      const hFrom = transportHosp(c.transport, "from");
      if (hFrom && (c.transport.type === "transfert" || c.transport.type === "sortie")) {
        d.address = hFrom.n; d.commune = hFrom.c || d.commune; d.landmark = "à l'accueil du service, " + (c.transport.type === "transfert" ? "aux urgences" : "en médecine");
        if (typeof lookupPostalCodeSync === "function") {
          const hCp = lookupPostalCodeSync(d.commune);
          if (hCp) d.postalCode = hCp;
        }
      }
      if (c.transport.home) {
        if (!c.transport.home.postalCode && c.transport.home.commune && typeof lookupPostalCodeSync === "function") {
          c.transport.home.postalCode = lookupPostalCodeSync(c.transport.home.commune) || "";
        }
        d.homeReturn = c.transport.home;
      }
      if (c.transport.type !== "sortie") d.transportTo = c.transport.to;
      return d;
    };
    // Dossier initial immédiat : l'appelant garde le même scénario même si l'appel est décroché tout de suite ou si l'IA bascule
    const baseDossier = (typeof localDossier === "function") ? localDossier(kw, commune, waterSpot, motorwaySpot, maritimeSpot) : null;
    if (baseDossier) {
      baseDossier.kwId = kw.id;
      c.dossier = applyTransportMeta(baseDossier);
    }
    G.calls.push(c);
    const canGround = !waterSpot && !motorwaySpot && !maritimeSpot && !c.transport && typeof groundCallLocation === "function";
    const groundPromise = canGround ? groundCallLocation(c).catch(() => null) : Promise.resolve(null);
    c._groundPromise = groundPromise;
    groundPromise.then(() => {
      if (c.state !== "ringing") return null;
      return makeDossier(kw, commune, waterSpot, motorwaySpot, c.dossier || baseDossier);
    }).then(async d => {
      if (!d || c.state !== "ringing") return; // ne jamais remplacer le scénario une fois l'appel décroché
      if (!waterSpot && !motorwaySpot && !maritimeSpot && !c.transport && (!d.location || !Array.isArray(d.location.pos)) && typeof resolveLocationCoords === "function") {
        const comm = d.commune || commune;
        const hit = await resolveLocationCoords({ commune: comm, address: d.address, landmark: d.landmark, biasPos: COMMUNES[comm] });
        if (hit && Array.isArray(hit.pos)) {
          d.pos = hit.pos.slice();
          d.location = { commune: comm, address: d.address, landmark: d.landmark, pos: hit.pos.slice(), source: hit.kind || "geocode" };
        }
      }
      if (c.state !== "ringing") return;
      c.dossier = applyTransportMeta(d);
      emit();
    }).catch(() => {});
    const callPrio = (kw && kw.pr === 3) ? "p1" : ((kw && kw.pr === 2) ? "p2" : "p3");
    logEv("Appel entrant (ligne " + c.id + ") · " + (kw ? kw.l : "Urgence"), undefined, callPrio);
    emit();
  } catch(e) {
    console.error("spawnCall error:", e);
  }
}

const SIGNALING_TYPES = ["DIRNO", "DIR", "VBAL", "VTUBAL", "DEV_BAL", "TMA"];
function isSignalingUnit(u){
  return !!u && SIGNALING_TYPES.includes(u.t);
}
window.SIGNALING_TYPES = SIGNALING_TYPES;
window.isSignalingUnit = isSignalingUnit;

const MARITIME_UNIT_TYPES = ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"];
function isMaritimeUnit(u){
  return !!(u && (u.sea || MARITIME_UNIT_TYPES.includes(u.t)));
}
window.isMaritimeUnit = isMaritimeUnit;

function isAirUnit(u){
  return !!(u && (u.air || (typeof AIR_TYPES !== "undefined" && AIR_TYPES.includes(u.t)) || ["HELISMUR", "DRAGON", "HELIGEND", "CANADAIR", "DASH", "HBE", "ABE", "CAIMAN_MN", "AVION_RECON", "AVION_EVASAN"].includes(u.t)));
}
window.isAirUnit = isAirUnit;

function isMaritimeRescueCarrier(u){
  return !!u && (isMaritimeUnit(u) || ["DRAGON", "HELISMUR", "HELIGEND", "CAIMAN_MN", "AVION_EVASAN", "SAV", "VPL", "VSN", "EMB", "CE_EMB"].includes(u.t));
}
window.isMaritimeRescueCarrier = isMaritimeRescueCarrier;

function isMaritimeInt(it){
  if (!it || it.isCrise || it.isSecondary || it.isEnquete) return false;
  if (it.maritimeSpot) return true;
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  if (["sauvetage_mer", "navire_detresse", "embarcation_derive_lac", "sauvetage_bande_300m", "assistance_navire_haute_mer"].includes(kwId)) return true;
  if (kwId === "noyade" && it.waterSpot && it.waterSpot.type === "mer") return true;
  const kwObj = (typeof KW_BY_ID !== "undefined" && kwId) ? KW_BY_ID[kwId] : null;
  return !!(kwObj && kwObj.mer);
}
window.isMaritimeInt = isMaritimeInt;

function isLandCareOrTransportUnit(u){
  if (!u || isMaritimeUnit(u) || isAirUnit(u)) return false;
  return isExpertTransportUnit(u) || isTransportUnit(u) || isMedicalUnit(u)
    || ["SMUR", "SMUR_MOTO", "SMUR_PED", "VLDSM", "PCM", "VLI", "VRM", "VNOVI", "PMA_BUS", "VPSP", "VSAV", "VSAVHR", "VSAV_BARI", "AMB", "ASSU", "UMH", "AR", "AR_NEO", "VSL"].includes(u.t);
}
window.isLandCareOrTransportUnit = isLandCareOrTransportUnit;

function isLandUnitWaitingForSeaVictims(it, u){
  if (!it || it.closed || it.isSecondary || it.isEnquete || it.isCrise) return false;
  if (!isMaritimeInt(it) || !u || isMaritimeUnit(u) || isAirUnit(u)) return false;
  if (!Array.isArray(it.victims) || it.victims.length === 0) return false;
  const hasAtSea = it.victims.some(v => v && v.atSea && (!v.status || v.status === "sur_place"));
  const hasAshore = it.victims.some(v => v && !v.atSea && (!v.status || v.status === "sur_place"));
  return hasAtSea && !hasAshore;
}
window.isLandUnitWaitingForSeaVictims = isLandUnitWaitingForSeaVictims;

const SEA_ONLY_VESSEL_TYPES = ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "VSM", "ABEILLE", "JET_SKI_SAUV"];

function getWaterBasinOfPos(pos){
  if (!Array.isArray(pos) || pos.length < 2 || !Number.isFinite(pos[0]) || !Number.isFinite(pos[1])) return null;
  const isGen = typeof IS_GEN_DEPT !== "undefined" && !!IS_GEN_DEPT;
  if (!isGen) {
    if (typeof isPointNearPolyline === "function" && typeof CALVADOS_CANAL_CAEN !== "undefined" && isPointNearPolyline(pos, CALVADOS_CANAL_CAEN, 2.5) && pos[0] < 49.288) {
      return km(pos, [49.18311, -0.35477]) < 3.0 ? "caen_hub" : "sea_canal";
    }
    if (typeof isCalvadosSeaPoint === "function" && isCalvadosSeaPoint(pos)) {
      return "sea_canal";
    }
    if (typeof isPointNearPolyline === "function" && typeof CALVADOS_RIVER_ORNE !== "undefined" && isPointNearPolyline(pos, CALVADOS_RIVER_ORNE, 4.0)) {
      return km(pos, [49.18311, -0.35477]) < 3.0 ? "caen_hub" : "orne";
    }
    if (km(pos, [49.27532, 0.19975]) <= 5.5) return "lac_pont_leveque";
    if (km(pos, [48.80936, -0.95306]) <= 5.5) return "lac_dathee";
    return null;
  }
  const coastal = typeof IS_COASTAL_DEPT !== "undefined" ? !!IS_COASTAL_DEPT : true;
  if (coastal) {
    if (typeof MARITIME_SPOTS !== "undefined" && Array.isArray(MARITIME_SPOTS) && MARITIME_SPOTS.some(sp => sp && Array.isArray(sp.pos) && km(pos, sp.pos) <= 16)) {
      return "sea_canal";
    }
    if (typeof WATER_SPOTS !== "undefined" && Array.isArray(WATER_SPOTS) && WATER_SPOTS.some(w => w && w.type === "mer" && Array.isArray(w.pos) && km(pos, w.pos) <= 16)) {
      return "sea_canal";
    }
    if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS) && ALL_STATIONS.some(s => s && Array.isArray(s.pos) && ["snsm", "gmar", "nautic", "nautic_med"].includes(s.type) && km(pos, s.pos) <= 12)) {
      return "sea_canal";
    }
  }
  if (typeof WATER_SPOTS !== "undefined" && Array.isArray(WATER_SPOTS) && WATER_SPOTS.some(w => w && Array.isArray(w.pos) && km(pos, w.pos) <= 8)) {
    return "inland_water";
  }
  if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS) && ALL_STATIONS.some(s => s && Array.isArray(s.pos) && s.type === "bfl" && km(pos, s.pos) <= 8)) {
    return "inland_water";
  }
  return null;
}

function isWaterIntervention(it){
  if (!it) return false;
  if (it.isCrise || it.scenId || it.scenarioId || Array.isArray(it.phases)) {
    const cr = (it.criseId && typeof G !== "undefined" && Array.isArray(G.crises))
      ? (G.crises.find(x => x && x.id === it.criseId) || it)
      : it;
    return !!(cr.isMaritime || cr.scenId === "inondation_majeure" || cr.scenarioId === "inondation_majeure");
  }
  if (isMaritimeInt(it) || it.waterSpot) return true;
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  if (["noyade", "embarcation_derive_lac", "controle_nautique_riviere", "pollution_hydrocarbures_riviere", "enquete_subaquatique_fdo", "vehicule_immerge_sonar", "crue_pompage_extreme", "secours_neige_chenille", "sauvetage_mer", "navire_detresse", "controle_maritime", "pollution_maritime", "sauvetage_bande_300m", "assistance_navire_haute_mer"].includes(kwId)) {
    return true;
  }
  const kwObj = (typeof KW_BY_ID !== "undefined" && kwId) ? KW_BY_ID[kwId] : null;
  return !!(kwObj && (kwObj.mer || kwObj.fam === "mer" || kwObj.fam === "eau"));
}

function canMaritimeUnitReach(u, it, targetPos){
  if (!isMaritimeUnit(u)) return { ok: true };
  if (u.t === "AEROGLISSEUR") {
    if (isWaterIntervention(it)) return { ok: true };
    return { ok: false, reason: "L'aéroglisseur n'intervient que sur eau, vasière ou zone inondée." };
  }
  if (!isWaterIntervention(it)) {
    return { ok: false, reason: "Intervention terrestre : ce bateau ne peut naviguer que sur l'eau." };
  }
  const tPos = targetPos || (it && (it.pos || (typeof locOf === "function" ? locOf(it) : null)));
  if (!tPos) return { ok: true };
  const uPos = (Array.isArray(u.homePos) && u.homePos.length >= 2) ? u.homePos : u.pos;
  const uBasin = getWaterBasinOfPos(uPos);
  const tBasin = getWaterBasinOfPos(tPos);
  const isGen = typeof IS_GEN_DEPT !== "undefined" && !!IS_GEN_DEPT;
  const seaOnly = SEA_ONLY_VESSEL_TYPES.includes(u.t) || uBasin === "sea_canal";

  if (!isGen) {
    if (seaOnly) {
      if (tBasin === "sea_canal" || tBasin === "caen_hub") return { ok: true };
      return { ok: false, reason: "Navire maritime : accès impossible par la terre vers un plan d'eau intérieur." };
    }
    if (uBasin === "caen_hub") {
      if (tBasin === "sea_canal" || tBasin === "caen_hub" || tBasin === "orne") return { ok: true };
      return { ok: false, reason: "Bassin non relié par voie navigable depuis Caen." };
    }
    if (uBasin === "orne") {
      if (tBasin === "orne" || tBasin === "caen_hub") return { ok: true };
      return { ok: false, reason: "Embarcation fluviale (Orne) : bassin non relié par voie navigable." };
    }
    if (uBasin === "lac_pont_leveque" || uBasin === "lac_dathee") {
      if (tBasin === uBasin) return { ok: true };
      return { ok: false, reason: "Embarcation de lac isolé : accès impossible vers un autre plan d'eau." };
    }
    if (!tBasin) return { ok: false, reason: "Lieu terrestre sans accès navigable pour cette embarcation." };
    return { ok: true };
  }

  const coastal = typeof IS_COASTAL_DEPT !== "undefined" ? !!IS_COASTAL_DEPT : true;
  if (coastal && SEA_ONLY_VESSEL_TYPES.includes(u.t) && tBasin !== "sea_canal") {
    return { ok: false, reason: "Navire maritime : accès exclusivement en zone côtière / mer." };
  }
  if (!tBasin) {
    return { ok: false, reason: "Lieu terrestre sans plan d'eau navigable à proximité." };
  }
  return { ok: true };
}

window.SEA_ONLY_VESSEL_TYPES = SEA_ONLY_VESSEL_TYPES;
window.getWaterBasinOfPos = getWaterBasinOfPos;
window.isWaterIntervention = isWaterIntervention;
window.canMaritimeUnitReach = canMaritimeUnitReach;

function resolveIntShorePoint(it){
  if (!it) return { pos: [49.2813, -0.24926], name: "Quai / Côte de débarquement" };
  if (Array.isArray(it.shorePos) && it.shorePos.length === 2 && !isNaN(it.shorePos[0])) {
    return { pos: it.shorePos.slice(), name: it.shoreName || ("Port / Quai (" + (it.fiche?.commune || "Côte") + ")") };
  }
  const ref = locOf(it) || it.pos || (it.maritimeSpot && it.maritimeSpot.pos) || [49.32, -0.25];
  let best = null;
  let bestD = Infinity;
  if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
    ALL_STATIONS.forEach(s => {
      if (!s || !Array.isArray(s.pos)) return;
      if (["snsm", "nautic", "nautic_med", "gmar", "bfl"].includes(s.type) || /snsm|polmar|port|nautic|fluvial/i.test(s.name || "")) {
        const d = km(ref, s.pos);
        if (d < bestD) { bestD = d; best = { pos: s.pos.slice(), name: s.name || ("Quai " + (s.city || "")) }; }
      }
    });
  }
  if (best && bestD <= 30) {
    it.shorePos = best.pos.slice();
    it.shoreName = best.name;
    return best;
  }
  const commName = (it.maritimeSpot && it.maritimeSpot.commune) || (it.fiche && it.fiche.commune) || "";
  const commPos = (commName && typeof COMMUNES !== "undefined" && COMMUNES[commName]) ? COMMUNES[commName] : null;
  const fallbackPos = commPos ? commPos.slice() : [ref[0] - 0.015, ref[1]];
  const fallbackName = commName ? ("Port & Quai de " + commName) : "Point de débarquement côtier";
  it.shorePos = fallbackPos.slice();
  it.shoreName = fallbackName;
  return { pos: fallbackPos, name: fallbackName };
}
window.resolveIntShorePoint = resolveIntShorePoint;

function maritimeIntCarrierCap(u){
  if (!u) return 2;
  if (u.t === "CAIMAN_MN") return 6;
  if (u.t === "SNSM" || u.t === "ABEILLE" || u.t === "AVION_EVASAN") return 4;
  if (u.t === "BATEAU_POMPE" || u.t === "AEROGLISSEUR") return 3;
  if (u.t === "JET_SKI_SAUV") return 1;
  return 2;
}

function launchIntMaritimeShuttle(it, u, now){
  if (!it || !u || !isMaritimeInt(it)) return false;
  now = now || Date.now();
  const shore = resolveIntShorePoint(it);
  const vics = Array.isArray(it.victims) ? it.victims : [];
  const cap = maritimeIntCarrierCap(u);
  let boarded = vics.filter(v => v && v.atSea && v.rescueUnitId === u.id && (v.rescueStatus === "abord_navire" || v.rescueStatus === "en_securisation"));
  if (!boarded.length) {
    boarded = vics.filter(v => v && v.atSea && (!v.status || v.status === "sur_place") && v.rescueStatus !== "en_navette_mer").slice(0, cap);
  } else if (boarded.length < cap) {
    const extra = vics.filter(v => v && v.atSea && (!v.status || v.status === "sur_place") && !boarded.includes(v) && (v.rescueStatus === "en_zone" || v.rescueStatus === "abord_navire")).slice(0, cap - boarded.length);
    boarded = boarded.concat(extra);
  }
  if (!boarded.length) return false;
  boarded.forEach(v => {
    v.rescueStatus = "en_navette_mer";
    v.rescueUnitId = u.id;
    v.rescueUnitName = u.name;
  });
  u.intShuttleVictimIds = boarded.map(v => v.id);
  clearUnitIntRescueFields(u);
  u.talk = null;
  u.hold = false;
  u.expertStage = "working";
  u.expertActionLabel = "Navette mer ➔ " + shore.name;
  setLeg(u, shore.pos.slice(), 7, "int_maritime_to_shore");
  const isAir = isAirUnit(u);
  const ic = isAir ? "🚁" : "⛵";
  const names = boarded.map(v => v.name || ("Victime #" + v.id)).join(", ");
  addIntLog(it, `${ic} ${u.name} a récupéré ${boarded.length} victime(s) (${names}) et fait route vers la côte : ${shore.name} (Statut 7)`, ic);
  logEv(`${ic} ${u.name} ramène ${boarded.length} victime(s) à ${shore.name}`, "ok", "p1");
  say(u, `Victime(s) à bord, route vers ${shore.name} pour débarquement (Statut 7).`);
  if (typeof emit === "function") emit();
  return true;
}
window.launchIntMaritimeShuttle = launchIntMaritimeShuttle;

function onIntMaritimeArriveShore(u, now){
  if (!u || !u.mission) return false;
  now = now || Date.now();
  const it = u.mission;
  const shore = resolveIntShorePoint(it);
  const ids = new Set((u.intShuttleVictimIds || []).map(Number));
  let landed = 0;
  if (Array.isArray(it.victims)) {
    it.victims.forEach(v => {
      if (!v) return;
      if ((ids.size > 0 && ids.has(Number(v.id))) || (v.rescueUnitId === u.id && (v.rescueStatus === "en_navette_mer" || v.rescueStatus === "abord_navire"))) {
        v.atSea = false;
        v.rescueStatus = "en_securite";
        v.rescueUnitId = null;
        v.rescueUnitName = "";
        v.rescueEndAt = now;
        landed++;
      }
    });
  }
  u.intShuttleVictimIds = [];
  // Réveiller les vecteurs sanitaires terrestres (VSAV/AMB/SMUR) en attente sur le quai
  if (Array.isArray(it.units)) {
    it.units.forEach(w => {
      if (!w || w.id === u.id) return;
      const isLandWait = w.phase === "scene" && !isMaritimeUnit(w) && !isAirUnit(w) && (
        w.waitingForShoreVictim
        || w.expertStage === "shore_wait"
        || (w.talk && w.talk.expertAction && w.talk.expertAction.isShoreWait)
      );
      if (w.waitingFor && isMaritimeRescueCarrier(u) && ((landed > 0 && isLandWait) || (typeof unitMatchesNeedType === "function" && unitMatchesNeedType(u, w.waitingFor)))) {
        w.waitingFor = null;
        w.waitingForReinforcement = false;
      }
      if (isLandWait && landed > 0) {
        w.waitingForShoreVictim = false;
        w.waitingFor = null;
        w.waitingForReinforcement = false;
        w.hold = false;
        w.talk = null;
        if (expertControlOn(w)) {
          w.expertStage = null;
          w.expertActionLabel = null;
          expertPromptUnit(w, "arrival", now);
          addIntLog(it, `🚑 ${w.name} prend en charge la victime débarquée au quai (${shore.name})`, "🩺");
        } else {
          w.expertStage = null;
          w.expertActionLabel = null;
          w.sceneAt = now;
          w.sceneDur = (typeof sceneDurationRealSec === "function" ? sceneDurationRealSec(w) : SCENE_SEC) * 1000;
          w.reportAt = now + Math.min(w.sceneDur * 0.6, (typeof reportDelayRealSec === "function" ? reportDelayRealSec(w) : 6.5) * 1000);
          say(w, `Victime débarquée au quai (${shore.name}) · prise en charge sanitaire engagée.`);
          addIntLog(it, `🚑 ${w.name} débute bilan et premiers soins sur la victime débarquée (${shore.name})`, "🩺");
        }
      }
    });
  }
  const remAtSea = Array.isArray(it.victims) && it.victims.some(v => v && v.atSea && (!v.status || v.status === "sur_place") && v.rescueStatus !== "en_navette_mer");
  const ic = isAirUnit(u) ? "🚁" : "⛵";
  addIntLog(it, `${ic} ${u.name} a débarqué ${landed || 1} victime(s) au quai (${shore.name}) · prise en charge sanitaire à terre possible`, "🟢");
  logEv(`${ic} ${u.name} : victime(s) débarquée(s) sur la côte (${shore.name})`, "ok", "p1");
  say(u, `Victime(s) débarquée(s) au point côtier ${shore.name}.`);
  const isFullExpSea = (typeof isFicheExpertMode === "function") ? isFicheExpertMode(it) : (typeof SET !== "undefined" && SET.gameMode === "expert");
  if (!it.closed && remAtSea) {
    const seaPos = (locOf(it) || shore.pos).slice();
    setLeg(u, seaPos, 3, "int_maritime_return_sea");
    u.hold = false;
    u.expertStage = "working";
    addIntLog(it, `${ic} ${u.name} repart sur zone en mer pour les autres victimes`, ic);
    if (typeof emit === "function") emit();
    return true;
  }
  const hasAbeilleActive = (it.units || []).some(x => x && x.id !== u.id && x.t === "ABEILLE" && x.phase !== "back" && x.status !== 2);
  const needTowShip = !it.closed && (it.distressedVesselsLeft || 0) > 0 && canUnitTowVessel(it, u) && (!hasAbeilleActive || u.t === "ABEILLE");
  if (needTowShip && !isFullExpSea) {
    const seaPosTow = (locOf(it) || shore.pos).slice();
    setLeg(u, seaPosTow, 3, "int_maritime_return_sea");
    u.hold = false;
    u.expertStage = "working";
    addIntLog(it, `🚢 ${u.name} repart sur zone pour prendre en remorque le navire en perdition vers le port`, "🚢");
    if (typeof emit === "function") emit();
    return true;
  }
  if (!it.closed && isFullExpSea) {
    if (!remAtSea && (it.distressedVesselsLeft || 0) > 0 && canUnitTowVessel(it, u) && typeof km === "function" && km(u.pos, locOf(it) || u.pos) > 0.4) {
      const seaPos = (locOf(it) || shore.pos).slice();
      setLeg(u, seaPos, 3, "int_maritime_return_sea");
      u.hold = false;
      u.expertStage = "working";
      addIntLog(it, `${ic} ${u.name} repart sur zone en mer pour prise en remorque du navire`, ic);
      if (typeof emit === "function") emit();
      return true;
    }
    u.phase = "scene";
    u.status = 4;
    u.sceneAt = now;
    u.sceneDur = 4000;
    u.hold = false;
    expertPromptUnit(u, "scene_done", now);
    return true;
  }
  if (holdsSceneForOthers(it, u)) {
    u.phase = "scene";
    u.status = 4;
    u.sceneAt = now;
    u.sceneDur = 8000;
    u.hold = false;
    if (typeof emit === "function") emit();
    return true;
  }
  returnToCaserne(u);
  if (typeof emit === "function") emit();
  return true;
}
window.onIntMaritimeArriveShore = onIntMaritimeArriveShore;

function onIntMaritimeReturnSea(u, now){
  if (!u || !u.mission) { returnToCaserne(u); return false; }
  now = now || Date.now();
  const it = u.mission;
  if (it.closed) { returnToCaserne(u); return false; }
  const seaPos = (locOf(it) || u.pos).slice();
  u.pos = seaPos;
  u.to = null;
  u.from = null;
  u.route = null;
  u.status = 4;
  u.phase = "scene";
  u.sceneAt = now;
  u.sceneDur = 8000;
  u.hold = false;
  u.expertStage = "working";
  say(u, "De retour sur zone en mer · reprise des recherches.");
  if (typeof emit === "function") emit();
  return true;
}
window.onIntMaritimeReturnSea = onIntMaritimeReturnSea;

const DISTRESSED_VESSEL_KWS = new Set(["sauvetage_mer", "navire_detresse", "assistance_navire_haute_mer", "embarcation_derive_lac"]);
function initDistressedVessels(it){
  if (!it || it.isSecondary || it.isEnquete || it.isCrise) return 0;
  if (typeof it.distressedVesselsTotal === "number") return it.distressedVesselsTotal;
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  if (!DISTRESSED_VESSEL_KWS.has(kwId)) {
    it.distressedVesselsTotal = 0;
    it.distressedVesselsLeft = 0;
    it.distressedVesselsTowed = 0;
    it.distressedVesselKind = "";
    return 0;
  }
  let count = 0;
  let kind = "";
  if (kwId === "navire_detresse" || kwId === "assistance_navire_haute_mer") {
    count = 1;
    kind = "navire";
  } else if (kwId === "embarcation_derive_lac") {
    count = 1;
    kind = "embarcation";
  } else if (kwId === "sauvetage_mer") {
    const openRaw = it.call && it.call.dossier && it.call.dossier.opening;
    const openTxt = openRaw && typeof openRaw === "object" ? ((openRaw.o || "") + " " + (openRaw.d || "")) : (openRaw || "");
    const detTxt = (it.call && it.call.dossier && it.call.dossier.details) ? String(it.call.dossier.details) : "";
    const txt = (openTxt + " " + detTxt + " " + (it.fiche && it.fiche.remarks ? it.fiche.remarks : "")).toLowerCase();
    const hasVessel = /voilier|bateau|navire|chalutier|vedette|embarcation|panne moteur|cargo|yacht|d[ée]rive|chavir/i.test(txt);
    const pureSwimmerOrKayak = /kayakiste|tomb[ée]e? [àa] l'eau|nageur|kite-surf|planchiste/i.test(txt) && !/voilier|bateau|navire|chalutier|panne moteur/i.test(txt);
    if (hasVessel && !pureSwimmerOrKayak) {
      count = 1;
      kind = "plaisance";
    }
  }
  it.distressedVesselsTotal = count;
  it.distressedVesselsLeft = count;
  it.distressedVesselsTowed = 0;
  it.distressedVesselKind = kind;
  return count;
}
window.initDistressedVessels = initDistressedVessels;

function canUnitTowVessel(it, u){
  if (!it || !u) return false;
  if (typeof initDistressedVessels === "function" && typeof it.distressedVesselsTotal !== "number") initDistressedVessels(it);
  if ((it.distressedVesselsLeft || 0) <= 0) return false;
  if (u.t === "ABEILLE") return true;
  const kind = it.distressedVesselKind || "plaisance";
  const hasAbeille = (it.units || []).some(x => x && x.id !== u.id && x.t === "ABEILLE" && x.phase !== "back" && x.status !== 2);
  if (u.t === "SNSM" || u.t === "BATEAU_POMPE") return kind === "plaisance" || kind === "embarcation" || !hasAbeille;
  if (u.t === "BLS") return kind === "embarcation";
  return false;
}
window.canUnitTowVessel = canUnitTowVessel;

function startMaritimeVesselTow(it, u, now){
  if (!it || !u) return false;
  now = now || Date.now();
  if (typeof it.distressedVesselsTotal !== "number") initDistressedVessels(it);
  if ((it.distressedVesselsLeft || 0) > 0) {
    it.distressedVesselsLeft = Math.max(0, it.distressedVesselsLeft - 1);
  }
  it.distressedVesselsTowed = (it.distressedVesselsTowed || 0) + 1;
  const shore = resolveIntShorePoint(it);
  u.towingVessel = true;
  u.towPortName = shore.name;
  u.towPortPos = shore.pos.slice();
  clearUnitIntRescueFields(u);
  u.talk = null;
  u.hold = false;
  u.expertStage = "toPort";
  u.expertActionLabel = "Remorquage navire ➔ " + shore.name;
  setLeg(u, shore.pos.slice(), 7, "int_maritime_tow_port");
  addIntLog(it, `🚢 ${u.name} prend en remorque le navire en perdition vers ${shore.name} (Statut 7)`, "🚢");
  logEv(`🚢 ${u.name} remorque le navire vers ${shore.name}`, "ok", "p1");
  say(u, `Remorque établie · acheminement du navire en perdition vers ${shore.name} (Statut 7).`);
  if (typeof emit === "function") emit();
  return true;
}
window.startMaritimeVesselTow = startMaritimeVesselTow;

function onIntMaritimeArrivePort(u, now){
  if (!u || !u.mission) { returnToCaserne(u); return false; }
  now = now || Date.now();
  const it = u.mission;
  const pName = u.towPortName || (it && it.shoreName) || "le port";
  u.towingVessel = false;
  u.status = 8;
  u.phase = "atPort";
  u.sceneAt = now;
  u.talk = null;
  u.hold = false;
  u.expertStage = null;
  u.portDur = Math.max(4000, Math.round(12000 / Math.max(1, (typeof SPEED !== "undefined" ? SPEED : 5) * 0.5)));
  say(u, "Arrivé au port (" + pName + ") · amarrage du navire remorqué (Statut 8).");
  logEv("⚓ " + u.name + " met le navire à quai à " + pName, "ok");
  if (it && it.timeline) addIntLog(it, "⚓ " + u.name + " a amené le navire en perdition au port (" + pName + ") — amarrage (Statut 8)", "🚢");
  if (typeof emit === "function") emit();
  return true;
}
window.onIntMaritimeArrivePort = onIntMaritimeArrivePort;

const DAMAGED_VEH_KWS = new Set(["avp", "avp_voie_rapide", "avp_desincarceration", "avp_bus", "desincarceration_poids_lourd", "accident_bus_novi", "feu_vehicule", "levage_charge_lourde"]);
function initDamagedVehicles(it){
  if (!it || it.isSecondary || it.isEnquete || it.isCrise) return 0;
  if (typeof it.damagedVehiclesTotal === "number") return it.damagedVehiclesTotal;
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  if (!DAMAGED_VEH_KWS.has(kwId)) {
    it.damagedVehiclesTotal = 0;
    it.damagedVehiclesLeft = 0;
    it.damagedVehiclesTowed = 0;
    return 0;
  }
  const openRaw = it.call && it.call.dossier && it.call.dossier.opening;
  const openTxt = openRaw && typeof openRaw === "object" ? (openRaw.o || "") + " " + (openRaw.d || "") : (openRaw || "");
  const txt = ((it.call && it.call.kw && it.call.kw.t ? String(it.call.kw.t[0] || "") : "") + " " + openTxt + " " + (it.fiche && it.fiche.remarks ? it.fiche.remarks : "")).toLowerCase();
  let count = 1;
  if (/carambolage|en cha[îi]ne|plusieurs v[ée]hicules|quatre (voitures|v[ée]hicules)|4 v[ée]hicules|trois (voitures|v[ée]hicules)|3 v[ée]hicules/.test(txt)) {
    count = /quatre|4 v[ée]hicules|massif/.test(txt) ? 4 : 3;
  } else if (/deux (voitures|v[ée]hicules|camions)|face[- ]à[- ]face|choc frontal|entre deux|entre une .* et un|camionnette et un|bus .* percut[ée] un poids lourd|percut[ée] par l'arri[èe]re|car scolaire .* choc avec un camion/.test(txt)) {
    count = 2;
  }
  it.damagedVehiclesTotal = count;
  it.damagedVehiclesLeft = count;
  it.damagedVehiclesTowed = 0;
  return count;
}
window.initDamagedVehicles = initDamagedVehicles;

function nearestGarageFor(pos, u){
  const ref = Array.isArray(pos) ? pos : ((u && Array.isArray(u.pos)) ? u.pos : [49.1829, -0.3707]);
  let best = null;
  let bestD = Infinity;
  if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
    ALL_STATIONS.forEach(s => {
      if (!s || !Array.isArray(s.pos)) return;
      if (s.type === "dep" || /d[ée]pannage|garage/i.test(s.name || "")) {
        const d = km(ref, s.pos);
        if (d < bestD) { bestD = d; best = { name: s.name, pos: s.pos.slice(), d }; }
      }
    });
  }
  if (best) return best;
  const home = (u && Array.isArray(u.homePos)) ? u.homePos.slice() : ref.slice();
  return { name: (u && u.st) || "Garage / Dépôt Dépannage", pos: home, d: km(ref, home) };
}
window.nearestGarageFor = nearestGarageFor;

function startDepTowToGarage(u, it, now){
  if (!u || !it) return false;
  now = now || Date.now();
  const pos = (Array.isArray(u.pos) && u.pos.length === 2) ? u.pos : (locOf(it) || u.homePos);
  const garage = nearestGarageFor(pos, u);
  if (typeof it.damagedVehiclesTotal !== "number") initDamagedVehicles(it);
  if ((it.damagedVehiclesLeft || 0) > 0) {
    it.damagedVehiclesLeft = Math.max(0, it.damagedVehiclesLeft - 1);
  }
  it.damagedVehiclesTowed = (it.damagedVehiclesTowed || 0) + 1;
  u.towingVehicle = true;
  u.garageDestName = garage.name;
  u.garageDestPos = garage.pos.slice();
  u.talk = null;
  u.hold = false;
  u.expertStage = "toGarage";
  u.expertActionLabel = "Remorquage ➔ " + garage.name;
  setLeg(u, garage.pos.slice(), 7, "toGarage");
  const remLeft = it.damagedVehiclesLeft || 0;
  addIntLog(it, `🚗 ${u.name} remorque un véhicule accidenté vers ${garage.name} (Statut 7)${remLeft > 0 ? ` · ${remLeft} véhicule(s) encore sur chaussée` : " · chaussée dégagée"}`, "🚗");
  logEv(`🚗 ${u.name} remorque vers ${garage.name} (${Math.round(garage.d || 0)} km)`, "ok");
  say(u, `Véhicule accidenté chargé · en route vers ${garage.name} (Statut 7).`);
  if (typeof emit === "function") emit();
  return true;
}
window.startDepTowToGarage = startDepTowToGarage;

function getSignalingHoldReason(it, u){
  if (!it || it.closed || it.isSecondary || it.isEnquete || it.isCrise || !u || !isSignalingUnit(u)) return "";
  const leftVeh = it.damagedVehiclesLeft || 0;
  if (leftVeh > 0) {
    return "véhicule(s) accidenté(s) encore à évacuer (" + leftVeh + " restant(s))";
  }
  const activeOthers = (it.units || []).filter(x => x && x.id !== u.id && x.mission === it && !isSignalingUnit(x) && ["alert", "go", "scene", "refill_go", "refill"].includes(x.phase));
  if (activeOthers.length > 0) {
    return "d'autres véhicules de secours encore sur place ou en route (" + activeOthers.slice(0, 3).map(x => x.name).join(", ") + ")";
  }
  return "";
}
window.getSignalingHoldReason = getSignalingHoldReason;

// Raison de maintien d'un engin sur place (même sur ordre du central) :
// 1) un renfort est en alerte ou en route et aucun autre véhicule n'est sur les lieux
// 2) dernier véhicule sur une intervention non terminée (au moins un véhicule jusqu'à la fin)
function getSceneHoldReason(it, u, opts){
  opts = opts || {};
  if (!it || it.closed || !u || u.phase !== "scene") return "";
  if (it.isSecondary || it.isEnquete || it.isCrise) return "";
  // Un véhicule de signalisation ne quitte JAMAIS les lieux tant qu'il reste un véhicule accidenté ou un autre moyen de secours sur place / en route !
  if (isSignalingUnit(u)) {
    const sigWhy = getSignalingHoldReason(it, u);
    if (sigWhy) return sigWhy;
  }
  const others = (it.units || []).filter(x => x && x.id !== u.id);
  const otherOnScene = others.some(x => x.phase === "scene");
  const coming = others.filter(x => x.phase === "alert" || x.phase === "go");
  const sceneElapsed = !!u.sceneAt && (Date.now() - u.sceneAt >= (u.sceneDur || SCENE_SEC * 1000));
  const isExpertPostScene = (u.expertStage === "scene_done" || (u.expertStage === "standby" && sceneElapsed) || !!(u.talk && u.talk.expertAction && u.talk.expertAction.kind === "scene_done"));
  const allowExpertDoneRelease = !!opts.allowExpertDoneRelease && isExpertPostScene;
  const isTechOrServiceUnit = ["DEP", "DEP_PL", "DUP", "GRUE", "ENEDIS", "GAZ", "EAU", "SALEUSE", "DENEIG", "BALAY", "HYDROC", "VDEP", "NACELLE", "PF", "SNCF_INFRA", "FOURRIERE", "ELAGUEUSE", "GROUPE_ELEC", "FOURGON_ANIM", "TMA", "CITERNE_EAU_POTABLE"].includes(u.t);

  // Un véhicule de dépannage/réseaux/grue (hors signalisation) peut repartir même si un autre renfort est en route
  if (coming.length && !otherOnScene && !allowExpertDoneRelease && !isTechOrServiceUnit && !isSignalingUnit(u)) {
    return "renfort en route (" + coming.map(x => x.name).join(", ") + ")";
  }
  if (!otherOnScene && ["POLICE", "GEND", "PM", "MOTO", "MOTOPN", "CYNOFDO"].includes(u.t)) {
    const spec = others.filter(x => ["DEMIN", "NEGO", "GIGN", "RAID"].includes(x.t) && ["alert", "go", "scene"].includes(x.phase));
    if (spec.length) {
      return "intervention spécialiste en cours (" + spec.map(x => x.name).join(", ") + ")";
    }
  }
  if (opts.forRecall) {
    const smurWhy = (typeof getSmurWaitReason === "function") ? getSmurWaitReason(it, u) : "";
    if (smurWhy) {
      return smurWhy;
    }
  }
  if (!otherOnScene && opts.forRecall) {
    if (typeof hasIntSearchOrRescueActive === "function" && hasIntSearchOrRescueActive(it) && typeof INT_PRIMARY_SEARCH_TYPES !== "undefined" && INT_PRIMARY_SEARCH_TYPES.includes(u.t) && (!isMaritimeInt(it) || isMaritimeRescueCarrier(u))) {
      const otherRescue = others.some(x => ["alert", "go", "scene"].includes(x.phase) && INT_PRIMARY_SEARCH_TYPES.includes(x.t) && (!isMaritimeInt(it) || isMaritimeRescueCarrier(x)));
      if (!otherRescue) {
        return "recherches et mise en sécurité des victimes en cours";
      }
    }
    // Une dépanneuse (DEP) ou un engin non-sanitaire ayant terminé son action sur place ne transporte pas de victime ;
    // un VSAV/AMB à terre ne doit pas être bloqué sur place par des victimes encore inaccessibles en mer (atSea) !
    if (!isTechOrServiceUnit && !isSignalingUnit(u) && (!allowExpertDoneRelease || isTransportUnit(u))) {
      const unitOnWaterOrAir = isMaritimeUnit(u) || isAirUnit(u);
      const victimsSurPlace = Array.isArray(it.victims)
        ? it.victims.filter(v => (!v.status || v.status === "sur_place") && (unitOnWaterOrAir || !v.atSea))
        : [];
      if (victimsSurPlace.length) {
        return "victime encore sur place à prendre en charge";
      }
    }
    if (u.waitingForReinforcement && !allowExpertDoneRelease && !isTechOrServiceUnit && !isSignalingUnit(u)) {
      return "attente du renfort demandé (" + (u.waitingFor || "renfort") + ")";
    }
    const landUnitWaitingSeaOnly = isMaritimeInt(it) && !isMaritimeUnit(u) && !isAirUnit(u) && Array.isArray(it.victims) && it.victims.length > 0 && it.victims.every(v => v.atSea || (v.status && v.status !== "sur_place"));
    if (!allowExpertDoneRelease && !isSignalingUnit(u) && !landUnitWaitingSeaOnly) {
      const stillWorking = !sceneElapsed || (u.hold && !opts.allowReleaseHold) || (u.talk && !u.talk.expertAction);
      const hasOpenSceneExpert = !!(u.expertStage && !isExpertPostScene);
      if (it.state === "open" || stillWorking || hasOpenSceneExpert) {
        return "au moins un véhicule doit rester sur les lieux jusqu'à la fin de l'intervention";
      }
    }
  }
  return "";
}
window.getSceneHoldReason = getSceneHoldReason;

// Un engin ne quitte pas les lieux s'il y est seul alors que d'autres moyens engagés
// sont encore en alerte ou en route (ex. gendarmes qui sécurisent en attendant le VTU et Enedis)
function holdsSceneForOthers(it, u){
  if (!it || it.closed) return false;
  const others = (it.units || []).filter(x => x && x.id !== u.id);
  const coming = others.filter(x => x.phase === "alert" || x.phase === "go");
  if (!coming.length) return false;
  const stillOnScene = others.some(x => x.phase === "scene");
  if (stillOnScene) return false;
  if (u.holdLoggedFor !== coming.map(x => x.id).join(",")) {
    u.holdLoggedFor = coming.map(x => x.id).join(",");
    addIntLog(it, u.name + " reste sur les lieux " + (["POLICE", "GEND", "PM"].includes(u.t) ? "pour sécuriser la zone" : "en attendant les autres moyens") + " (" + coming.map(x => x.name).join(", ") + " en route)", "🛡");
  }
  return true;
}

const TRANSPORT_TYPES = ["VSAV", "AMB", "VSAVHR", "VSAV_BARI", "PSE", "ASSU", "UMH", "AR", "AR_NEO", "HELISMUR", "DRAGON", "CAIMAN_MN", "AVION_EVASAN", "VSL", "PMA_BUS", "VSM", "SMUR_PED", "VPSP"];
const ADV_TRANSPORT_TYPES = ["UMH", "AR", "AR_NEO", "HELISMUR", "DRAGON", "CAIMAN_MN", "AVION_EVASAN", "PMA_BUS", "VSM", "SMUR_PED"];
const MEDICAL_TYPES = ["SMUR", "SMUR_PED", "SMUR_MOTO", "UMH", "AR", "AR_NEO", "HELISMUR", "AVION_EVASAN", "PMA_BUS", "UMM", "VLI", "VRM", "VSSE", "VSM"];

function isTransportUnit(u){
  return !!u && TRANSPORT_TYPES.includes(u.t);
}
function isMedicalUnit(u){
  return !!u && MEDICAL_TYPES.includes(u.t);
}
function unitMatchesNeedType(u, needType){
  if (!u || !needType) return false;
  if (u.t === needType) return true;
  if (needType === "SMUR") return isMedicalUnit(u);
  if (needType === "SMUR_PED") return ["SMUR_PED", "AR_NEO", "SMUR", "UMH", "AR", "HELISMUR", "AVION_EVASAN"].includes(u.t);
  if (needType === "VSAV" || needType === "AMB") return isTransportUnit(u);
  if (needType === "VSM") return ["VSM", "UMH", "HELISMUR", "DRAGON", "CAIMAN_MN", "AVION_EVASAN", "SNSM"].includes(u.t);
  // Équivalences moyens maritimes & fluviaux (mer, ports, lacs & rivières)
  if (needType === "POLMAR") return ["POLMAR", "CE_LP", "CMIC", "CE_RCH", "UMDH", "HYDROC", "VDEP"].includes(u.t);
  if (needType === "BATEAU_POMPE") return ["BATEAU_POMPE", "ABEILLE", "FPT", "FMOGP", "FPTGP", "VMA", "SNSM"].includes(u.t);
  if (needType === "BLS") return ["BLS", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR", "SNSM", "SAV", "VPL", "VSN", "EMB", "CE_EMB"].includes(u.t);
  if (needType === "SNSM") return ["SNSM", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "CAIMAN_MN", "V_SONAR", "BLS", "BATEAU_POMPE", "VSM", "SAV"].includes(u.t);
  if (needType === "ABEILLE") return ["ABEILLE", "SNSM", "BATEAU_POMPE"].includes(u.t);
  if (needType === "BFL") return ["BFL", "V_SONAR", "GMAR", "GEND", "POLICE", "PM"].includes(u.t);
  if (needType === "GMAR") return ["GMAR", "V_SONAR", "BFL", "DOUANE"].includes(u.t);
  if (needType === "HYDROC" || needType === "VDEP" || needType === "CE_LP") return ["HYDROC", "VDEP", "VEX", "V_POMP_GD", "POLMAR", "CE_LP", "CMIC", "UMDH"].includes(u.t);
  if (needType === "DEP") return ["DEP", "DEP_PL", "DUP"].includes(u.t);
  if (needType === "DIRNO" || needType === "DIR" || needType === "VBAL") return ["DIRNO", "DIR", "VBAL", "VTUBAL", "DEV_BAL", "TMA"].includes(u.t);
  if (needType === "EAU") return ["EAU", "CITERNE_EAU_POTABLE", "V_POMP_GD"].includes(u.t);
  // Équivalences véhicules spéciaux, aériens & remorques/cellules (nomenclature complète Alertes Spéciales)
  if (needType === "CCF" || needType === "CCFS") return ["CCF", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCFU", "CCRM", "CCGC", "CE_CI", "CANADAIR", "DASH", "HBE", "ABE", "COGEFFO", "CE_COGEFFO", "VFT", "TRACTO", "UFR", "VCH", "CHENILLETTE", "BERCE_CARB"].includes(u.t);
  if (needType === "FPT" || needType === "FMOGP") return ["FPT", "FPTL", "FPTGP", "FPTSR", "BATEAU_POMPE", "ABEILLE", "CCRM", "CCRL", "CCRMSR", "CCFU", "VPI", "PSE", "FMOGP", "VIM", "VIML", "VMA", "FDGP", "DA", "CCGC", "CE_CI", "CE_DEV", "R_LC", "ROBOT_SP", "REX", "CE_EMUL", "V_POMP_GD", "CANADAIR", "DASH", "ABE"].includes(u.t);
  if (needType === "CCI" || needType === "CDHR") return ["CCI", "CCGC", "CCFS", "CCFS13", "CE_CI", "CDHR", "DA", "FDGP", "CE_DEV", "MPR", "VEX", "V_POMP_GD", "BATEAU_POMPE", "VMA"].includes(u.t);
  if (needType === "EPA") return ["EPA", "EPA_42", "EPC", "BEA", "MAH"].includes(u.t);
  if (needType === "VTU") return ["VTU", "VTUBAL", "TMA", "VPRO", "VEX", "V_POMP_GD", "VCH", "CHENILLETTE", "BERCE_CARB", "PELLE_SD", "VCOM", "VBAL", "DEV_BAL", "VRAN", "VLRV", "VARE", "VAT", "VLOG", "CLOG", "CE_LOG", "VTP", "VSI", "VPCE", "VPCEG", "VTMR", "MPR", "R_VEN", "EMB", "CE_REV", "R_ATELIER", "CE_LP", "CE_ELD", "VELD", "VLTT_SP", "ULS", "CITERNE_EAU_POTABLE"].includes(u.t);
  if (needType === "SAV") return ["SAV", "BLS", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR", "SNSM", "VPL", "VSN", "EMB", "CE_EMB", "VIS"].includes(u.t);
  if (needType === "CYNO") return ["CYNO", "VEC", "V_CYNO_EXPLO", "DRONE", "CE_SD", "FSD", "ULS", "VLTT_SP"].includes(u.t);
  if (needType === "GRIMP") return ["GRIMP", "VIMP", "FSD", "CE_SD", "ULS", "CHENILLETTE"].includes(u.t);
  if (needType === "GAZ" || needType === "CMIC" || needType === "CE_RCH") return ["GAZ", "CMIC", "UMDH", "POLMAR", "VIRT", "VDIP", "CE_RCH", "CE_RAD", "CE_LP"].includes(u.t);
  if (needType === "VSR" || needType === "FPTSR") return ["VSR", "VSRL", "VSRS", "FPTSR", "FPTSR_RR", "CCRMSR", "LORRY", "CE_SR", "R_SR", "FSD", "CE_SD", "PELLE_SD", "ROBOT_SP", "REX"].includes(u.t);
  if (needType === "FPTSR_RR") return ["FPTSR_RR", "LORRY", "SNCF_INFRA", "SUGE", "VSRS", "FPTSR"].includes(u.t);
  if (needType === "VL" || needType === "VPC") return ["VL", "VPC", "VLCG", "VLCC", "VLCM", "PCC_FDF", "VCOM", "CE_PC", "VSAT", "R_SAT", "VLTT_SP"].includes(u.t);
  if (needType === "PCM" || needType === "VLDSM") return ["PCM", "VLDSM", "PLSSE", "VSSE", "UMDH", "UMM", "VNOVI", "CE_NOVI", "R_SSE", "PMA_BUS"].includes(u.t);
  if (needType === "DEMIN") return ["DEMIN", "VID", "V_CYNO_EXPLO"].includes(u.t);
  if (needType === "PM") return ["PM", "POLICE", "GEND", "BFL", "POL_EQUESTRE", "SUGE"].includes(u.t);
  if (needType === "POLICE") return ["POLICE", "PM", "BFL", "BAC", "TC_PN", "TV_PN", "TM_PN", "MOTOPN", "VLTT_PN", "TT_PN", "VQUAD_PN", "OPJ", "TPI", "TP_PEN", "ERIS", "PVP", "VCT", "VAAT", "VA_INT", "VID", "VIS", "VR", "VSA", "R_BP", "CG", "CO", "CU", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO", "SUGE"].includes(u.t);
  if (needType === "GEND") return ["GEND", "PM", "BFL", "GMAR", "V_SONAR", "PSIG", "VRI", "MOTO", "UTIL_GN", "VLTT", "TT_GN", "VQUAD_GN", "OPJ", "TP_PEN", "ERIS", "PVP", "VBC", "VAAT", "VA_INT", "VID", "VIS", "CG", "CO", "CU", "CENTAURE", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO", "SUGE"].includes(u.t);
  if (needType === "FDO") return ["POLICE", "GEND", "PM", "BFL", "GMAR", "V_SONAR", "BAC", "PSIG", "ERIS", "TP_PEN", "TPI", "OPJ", "MOTO", "MOTOPN", "TM_PN", "VRI", "VMO", "VBMO", "VR", "VSA", "R_BP", "PVP", "VCT", "VBC", "VAAT", "VA_INT", "VID", "VIS", "CG", "CO", "CU", "TC_PN", "TV_PN", "UTIL_GN", "VLTT", "VLTT_PN", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN", "CENTAURE", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO", "SUGE"].includes(u.t);
  return false;
}
const MEDICAL_REINF_TYPES = new Set(["VSAV", "VSAVHR", "VSAV_BARI", "AMB", "ASSU", "VPSP", "SMUR", "SMUR_PED", "SMUR_MOTO", "UMH", "AR", "AR_NEO", "HELISMUR", "DRAGON", "CAIMAN_MN", "AVION_EVASAN", "VSL", "VLI", "VRM", "PMA_BUS", "UMM", "UMDH", "V_EFS", "VSSE", "VSM"]);
const SMUR_REINF_TYPES = new Set(["SMUR", "SMUR_PED", "SMUR_MOTO", "UMH", "HELISMUR", "AR", "AR_NEO", "AVION_EVASAN", "UMM", "VLI", "VRM", "VLDSM", "PCM", "VSM"]);
const VIOLENCE_VICTIM_KWS = new Set(["violences_conjugales", "vol_violence", "tentative_homicide", "rixe", "individu_arme", "attentat", "prise_otages", "forcene"]);

function ensureMedicalVictimOnInt(it, opts){
  if (!it || it.closed || it.isSecondary || it.isEnquete || it.isCrise) return null;
  if (it.call && it.call.transport) return null;
  if (!Array.isArray(it.victims)) it.victims = [];
  if (it.victims.length > 0) return it.victims[0];
  opts = opts || {};
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  const dp = (it.call && it.call.dossier && Array.isArray(it.call.dossier.patients) && it.call.dossier.patients[0]) ? it.call.dossier.patients[0] : null;
  let sex = (dp && dp.sex) || "";
  if (!sex) {
    if (kwId === "violences_conjugales") sex = (typeof R === "function") ? R(["femme", "femme", "femme", "homme"]) : "femme";
    else sex = (typeof R === "function") ? R(["homme", "femme"]) : "femme";
  }
  const genName = () => {
    const pre = sex === "homme" ? (typeof PRE_H !== "undefined" ? R(PRE_H) : "Julien") : (typeof PRE_F !== "undefined" ? R(PRE_F) : "Camille");
    const nom = (typeof NOM !== "undefined" && typeof R === "function") ? R(NOM) : "Moreau";
    return pre + " " + nom;
  };
  let complaint = (dp && dp.complaint) || opts.complaint || "";
  let pzc = opts.pzc || "";
  if (kwId === "violences_conjugales") {
    complaint = complaint || "Victime de violences conjugales · hématomes, traumatisme et état de choc";
    pzc = pzc || "T01";
  } else if (kwId === "vol_violence") {
    complaint = complaint || "Victime d'agression avec violence · plaies et choc traumatique";
    pzc = pzc || "T01";
  } else if (kwId === "tentative_homicide" || kwId === "individu_arme" || kwId === "attentat") {
    complaint = complaint || "Victime blessée par agression · plaie hémorragique grave";
    pzc = pzc || "U02";
  } else if (kwId === "rixe") {
    complaint = complaint || "Victime blessée lors d'une rixe · plaies faciales et contusions";
    pzc = pzc || "T01";
  } else {
    complaint = complaint || "Victime blessée signalée par les premiers intervenants sur les lieux";
    pzc = pzc || "U03";
  }
  const v = buildIntVictimRecord(it, {
    name: (dp && dp.name) || genName(),
    age: (dp && dp.age) || (22 + Math.floor(Math.random() * 38)),
    sex,
    conscious: (dp && dp.conscious) || "oui",
    breathing: (dp && dp.breathing) || "oui",
    complaint,
    pzc,
    atSea: isMaritimeInt(it),
    rescueStatus: isMaritimeInt(it) ? "en_zone" : "en_securite"
  }, 1);
  it.victims.push(v);
  it._medicalReinfRequested = true;
  if (it.fiche && !it.fiche.pzc && v.pzc) it.fiche.pzc = v.pzc;
  if (typeof addIntLog === "function") {
    addIntLog(it, "🩺 Victime identifiée sur les lieux : " + (v.name || "Victime #1") + " (" + v.complaint + ")", "🩺");
  }
  return v;
}
window.ensureMedicalVictimOnInt = ensureMedicalVictimOnInt;

function isSmurExamDone(it){
  if (!it) return false;
  if (it.smurExamDone) return true;
  return (it.units || []).some(x => x && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.smurExamDone);
}
window.isSmurExamDone = isSmurExamDone;

function isVictimAcrNeedingSmur(v){
  if (!v || v.status === "decede" || String(v.triage || "").toUpperCase() === "DCD") return false;
  const cs = String(v.conscious || "").toLowerCase();
  const br = String(v.breathing || "").toLowerCase();
  const hpNum = (typeof v.hp === "number" && Number.isFinite(v.hp)) ? v.hp : null;
  if (cs === "oui" && br === "oui" && !v.deterioratedToAcr && !(hpNum !== null && hpNum < 5)) return false;
  if (v.resuscitated && v.smurCared && hpNum !== null && hpNum >= 30 && !v.inCardiacArrest && br !== "non") return false;
  return !!(
    v.inCardiacArrest ||
    v.needsResuscitation ||
    (v.postAcr && (!v.smurCared || (hpNum !== null && hpNum < 30))) ||
    (v.deterioratedToAcr && (!v.resuscitated || !v.smurCared || (hpNum !== null && hpNum < 30))) ||
    v.clinicalTier === "ua_acr" ||
    br === "non" ||
    (hpNum !== null && hpNum < 5)
  );
}

function isVictimCriticalUnder20NeedingSmur(v){
  if (!v || v.status !== "sur_place" || String(v.triage || "").toUpperCase() === "DCD") return false;
  const hpNum = (typeof v.hp === "number" && Number.isFinite(v.hp)) ? v.hp : null;
  if (hpNum !== null && hpNum >= 30) return false;
  return !!((hpNum !== null && hpNum < 30) || ((v.criticalUnder20 || v.criticalUnder30) && !v.smurCared));
}
window.isVictimCriticalUnder20NeedingSmur = isVictimCriticalUnder20NeedingSmur;
window.isVictimUnder30NeedingSmur = isVictimCriticalUnder20NeedingSmur;

function getVictimAcrTransportBlockReason(it, u, explicitVictim){
  if (!it || it.closed || it.isSecondary || it.isEnquete || it.isCrise) return "";
  const list = Array.isArray(it.victims) ? it.victims : [];
  if (!list.length) return "";
  let v = explicitVictim || null;
  if (!v && u) {
    v = list.find(x => x && x.transportUnitId === u.id && x.status === "sur_place")
      || list.find(x => x && x.status === "sur_place" && (isVictimAcrNeedingSmur(x) || isVictimCriticalUnder20NeedingSmur(x)))
      || list.find(x => x && x.status === "sur_place");
  }
  if (!v || v.status === "decede" || String(v.triage || "").toUpperCase() === "DCD") return "";
  const isAcr = isVictimAcrNeedingSmur(v);
  const isUnder30 = isVictimCriticalUnder20NeedingSmur(v);
  if (!isAcr && !isUnder30) return "";
  const hpVal = (typeof v.hp === "number" && Number.isFinite(v.hp)) ? v.hp : 0;
  if (!isAcr) {
    if (!v.smurCared) {
      return "état critique (< 30 %, " + Math.round(hpVal) + " %) : maintien en vie seul par VSAV — médicalisation SMUR & victime transportable dès 30 % avant évacuation";
    }
    if (hpVal < 30) {
      return "jauge de vie insuffisante (" + Math.round(hpVal) + " % < 30 % requis) : poursuivez la médicalisation SMUR avant transport (transportable dès 30 %)";
    }
    return "";
  }
  if (!v.smurCared) {
    return "patient en arrêt cardiaque : soins du SMUR obligatoires avant transport (poursuivez la réanimation)";
  }
  if (hpVal < 30) {
    return "jauge de vie insuffisante (" + Math.round(hpVal) + " % < 30 % requis) : poursuivez la réanimation & médicalisation SMUR (transportable dès 30 %)";
  }
  return "";
}
window.getVictimAcrTransportBlockReason = getVictimAcrTransportBlockReason;

function ensureCriticalHpSmurRequest(it, u, now){
  if (!it || !u || it.closed || it.isSecondary || it.isEnquete || it.isCrise) return false;
  const list = Array.isArray(it.victims) ? it.victims : [];
  if (typeof ensureVictimClinicalState === "function") {
    list.forEach(v => { if (v) ensureVictimClinicalState(v, it); });
  }
  const critVic = list.find(v => v && v.status === "sur_place" && String(v.triage || "").toUpperCase() !== "DCD" && !v.smurCared && typeof v.hp === "number" && Number.isFinite(v.hp) && v.hp < 30);
  if (!critVic) return false;
  if (critVic.hp < 20) critVic.criticalUnder20 = true;
  critVic.criticalUnder30 = true;
  const hasSmurActive = (it.units || []).some(x => x && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.phase !== "back" && x.status !== 2);
  if (hasSmurActive) {
    if (!isMedicalUnit(u) && isTransportUnit(u)) {
      u.waitingFor = "SMUR";
      u.waitingForReinforcement = true;
      u.smurRequested = true;
    }
    return false;
  }
  const tNow = (typeof now === "number" && Number.isFinite(now)) ? now : Date.now();
  const alreadyRequested = !!(it._smurRequested || u.smurRequested || (it.requestedReinforcements && it.requestedReinforcements.SMUR > 0));
  if (!isMedicalUnit(u) && isTransportUnit(u)) {
    u.waitingFor = "SMUR";
    u.waitingForReinforcement = true;
    u.smurRequested = true;
  }
  it._smurRequested = true;
  if (!alreadyRequested) {
    recordReinforcementRequest(it, { SMUR: 1 });
    const hpPct = Math.round(critVic.hp);
    const txt = "🚨 ÉTAT CRITIQUE (" + (critVic.name || ("Victime #" + critVic.id)) + " · " + hpPct + " % < 30 %) : " + u.name + " assure uniquement le maintien en vie et demande un SMUR obligatoire (transportable dès 30 % après médicalisation SMUR).";
    if (!u.talk && typeof say === "function") {
      u.talk = { text: txt, ask: { SMUR: 1 }, at: tNow };
    }
    if (typeof say === "function") say(u, txt);
    addIntLog(it, txt, "🚨");
    logEv("🚨 Critique " + hpPct + "% #" + it.id + " : renfort SMUR demandé par " + u.name, "bad", "p1");
    if (typeof emit === "function") emit();
    return true;
  }
  return false;
}
window.ensureCriticalHpSmurRequest = ensureCriticalHpSmurRequest;

function ensureAcrMandatorySmurRequest(it, u, now){
  if (!it || !u || it.closed || it.isSecondary || it.isEnquete || it.isCrise) return false;
  const list = Array.isArray(it.victims) ? it.victims : [];
  const acrVic = list.find(v => v && v.status === "sur_place" && isVictimAcrNeedingSmur(v) && !v.smurCared);
  if (!acrVic) return false;
  const hasSmurActive = (it.units || []).some(x => x && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.phase !== "back" && x.status !== 2);
  if (hasSmurActive) {
    if (!isMedicalUnit(u)) {
      u.waitingFor = "SMUR";
      u.waitingForReinforcement = true;
      u.smurRequested = true;
    }
    return false;
  }
  const tNow = (typeof now === "number" && Number.isFinite(now)) ? now : Date.now();
  const alreadyRequested = !!(it._smurRequested || u.smurRequested || (it.requestedReinforcements && it.requestedReinforcements.SMUR > 0));
  if (!isMedicalUnit(u)) {
    u.waitingFor = "SMUR";
    u.waitingForReinforcement = true;
    u.smurRequested = true;
  }
  it._smurRequested = true;
  if (!alreadyRequested) {
    recordReinforcementRequest(it, { SMUR: 1 });
    const txt = "🚨 ARRÊT CARDIAQUE (" + (acrVic.name || ("Victime #" + acrVic.id)) + ") : " + u.name + " débute la RCP et demande un SMUR d'extrême urgence (soins SMUR & jauge ≥ 30 % obligatoires avant transport).";
    if (!u.talk && typeof say === "function") {
      u.talk = { text: txt, ask: { SMUR: 1 }, at: tNow };
    }
    if (typeof say === "function") say(u, txt);
    addIntLog(it, txt, "🫀");
    logEv("🚨 ACR #" + it.id + " : engagement SMUR obligatoire demandé par " + u.name, "bad", "p1");
    if (typeof emit === "function") emit();
    return true;
  }
  return false;
}
window.ensureAcrMandatorySmurRequest = ensureAcrMandatorySmurRequest;

function getSmurWaitReason(it, u){
  if (!it || !u || !isTransportUnit(u)) return "";
  if (it.closed || it.isSecondary || it.isEnquete || it.isCrise) return "";
  if (isMedicalUnit(u)) return "";
  const examDone = isSmurExamDone(it);
  const acrBlock = getVictimAcrTransportBlockReason(it, u);
  if (examDone && !acrBlock) return "";
  const isMedHelper = x => x && x.id !== u.id && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.phase !== "back" && x.status !== 2;
  const medOnScene = (it.units || []).find(x => isMedHelper(x) && x.phase === "scene" && !x.smurExamDone && !(["PCM", "VLDSM", "VSSE"].includes(x.t) && x.expertStage === "standby"));
  const medEnRoute = (it.units || []).find(x => isMedHelper(x) && (x.phase === "alert" || x.phase === "go"));
  if (!examDone && medOnScene) {
    return "examen médical de " + medOnScene.name + " en cours sur place (évacuation impossible avant la fin de l'examen)";
  }
  if (acrBlock) {
    if (medEnRoute) {
      return "renfort médical " + medEnRoute.name + " en route (" + acrBlock + ")";
    }
    return acrBlock;
  }
  if (u.smurDenied || examDone) return "";
  const smurWasRequested = !!(
    u.waitingFor === "SMUR" ||
    u.smurRequested ||
    it._smurRequested ||
    (it.requestedReinforcements && it.requestedReinforcements.SMUR > 0) ||
    (u.talk && u.talk.ask && (u.talk.ask.SMUR || u.talk.ask.UMH || u.talk.ask.HELISMUR))
  );
  if (smurWasRequested && medEnRoute) {
    return "renfort médical " + medEnRoute.name + " en route (examen médical obligatoire avant évacuation)";
  }
  if (smurWasRequested) {
    return "renfort médical SMUR demandé (examen médical obligatoire avant évacuation)";
  }
  return "";
}
window.getSmurWaitReason = getSmurWaitReason;

function onSmurExamCompleted(it, smurUnit, now){
  if (!it || !smurUnit) return false;
  const tNow = now || Date.now();
  const alreadyDone = !!it.smurExamDone && !!smurUnit.smurExamDone;
  smurUnit.smurExamDone = true;
  it.smurExamDone = true;
  it.medAssessed = true;
  if (Array.isArray(it.victims) && typeof stabilizeVictimClinical === "function") {
    it.victims.forEach(v => stabilizeVictimClinical(v, 28, { medical: true, resuscitate: true, it }));
  }
  if (alreadyDone) return false;
  addIntLog(it, "🩺 " + smurUnit.name + " : examen médical et stabilisation du patient terminés — évacuation médicalisée autorisée !", "🩺");
  logEv("🩺 " + smurUnit.name + " : examen médical terminé · évacuation autorisée", "ok", "p2");
  if (typeof say === "function") say(smurUnit, "Examen médical et bilan SMUR terminés, patient stabilisé et prêt pour évacuation médicalisée.");
  (it.units || []).forEach(w => {
    if (!w || w.id === smurUnit.id || !isTransportUnit(w) || isMedicalUnit(w) || w.phase !== "scene") return;
    const wasWaitingSmur = !!(w.waitingFor === "SMUR" || w.smurRequested || w.waitingForReinforcement);
    if (w.waitingFor === "SMUR") {
      w.waitingFor = null;
      w.waitingForReinforcement = false;
    }
    w.medicalized = true;
    w.smurRelay = true;
    w.waitReminded = false;
    if (typeof expertControlOn === "function" && expertControlOn(w)) {
      if (w.expertStage === "scene_done" || w.expertStage === "standby" || wasWaitingSmur || (w.talk && w.talk.expertAction)) {
        expertPromptUnit(w, "scene_done", tNow);
      }
    } else if (wasWaitingSmur || !w.talk) {
      w.sceneAt = tNow;
      w.sceneDur = 3000;
      w.reportAt = 0;
    }
  });
  if (typeof emit === "function") emit();
  return true;
}
window.onSmurExamCompleted = onSmurExamCompleted;

function recordReinforcementRequest(it, ask){
  if (!it || !ask) return;
  if (!it.requestedReinforcements) it.requestedReinforcements = {};
  if (!it.reinfBase) it.reinfBase = {};
  let hasMedReq = false;
  let hasSmurReq = false;
  for (const [typ, qty] of Object.entries(ask)) {
    if (!(qty > 0)) continue;
    if (MEDICAL_REINF_TYPES.has(typ)) hasMedReq = true;
    if (SMUR_REINF_TYPES.has(typ)) hasSmurReq = true;
    if (it.reinfBase[typ] == null || !it.requestedReinforcements[typ]) {
      it.reinfBase[typ] = (it.units || []).filter(x => x.t === typ && x.phase !== "back").length;
    }
    it.requestedReinforcements[typ] = (it.requestedReinforcements[typ] || 0) + qty;
  }
  if (hasMedReq) {
    it._medicalReinfRequested = true;
    if (!it.victims || it.victims.length === 0) ensureMedicalVictimOnInt(it, { reason: "reinf" });
  }
  if (hasSmurReq) {
    it._smurRequested = true;
  }
}
function computeMissingReinforcements(it){
  const missing = {};
  if (!it || !it.requestedReinforcements) return missing;
  for (const [t, needed] of Object.entries(it.requestedReinforcements)) {
    if (!(needed > 0)) continue;
    const baseAtReq = (it.reinfBase && it.reinfBase[t] != null) ? it.reinfBase[t] : 0;
    const totalNeeded = baseAtReq + needed;
    const engaged = (it.units || []).filter(x => (x.t === t || x._reinfFor === t) && x.phase !== "back").length;
    if (engaged < totalNeeded) missing[t] = totalNeeded - engaged;
  }
  return missing;
}
function resolveReinforcementWaiters(it, arrivedUnit){
  if (!it || !arrivedUnit) return;
  let cleared = false;
  const origReinfFor = arrivedUnit._reinfFor;
  const arrivedIsMed = isMedicalUnit(arrivedUnit) || arrivedUnit.t === "PCM" || arrivedUnit.t === "VLDSM";
  if (it.requestedReinforcements) {
    const keys = Object.keys(it.requestedReinforcements).filter(k => it.requestedReinforcements[k] > 0);
    keys.sort((a, b) => (a === arrivedUnit.t ? 0 : (a === origReinfFor ? 1 : 2)) - (b === arrivedUnit.t ? 0 : (b === origReinfFor ? 1 : 2)));
    for (const k of keys) {
      if (arrivedUnit.t === k || origReinfFor === k || unitMatchesNeedType(arrivedUnit, k)) {
        it.requestedReinforcements[k] = Math.max(0, it.requestedReinforcements[k] - 1);
        if (it.requestedReinforcements[k] === 0) {
          delete it.requestedReinforcements[k];
          if (it.reinfBase) delete it.reinfBase[k];
        } else if (it.reinfBase && it.reinfBase[k] != null) {
          it.reinfBase[k] += 1;
        }
        cleared = true;
        break;
      }
    }
  }
  arrivedUnit._reinfFor = null;
  (it.units || []).forEach(w => {
    if (w.id === arrivedUnit.id) return;
    if (w.waitingFor && unitMatchesNeedType(arrivedUnit, w.waitingFor)) {
      if (w.waitingFor === "SMUR" && arrivedIsMed && isTransportUnit(w) && !isMedicalUnit(w) && !isSmurExamDone(it)) {
        // Ne JAMAIS libérer un VSAV/AMB tant que le médecin SMUR n'a pas terminé son examen médical !
        w.waitingFor = "SMUR";
        w.waitingForReinforcement = true;
        w.smurRequested = true;
        addIntLog(it, "🩺 Renfort " + arrivedUnit.name + " arrivé auprès de " + w.name + " · examen médical en cours avant évacuation", "🩺");
        cleared = true;
      } else {
        w.waitingFor = null;
        w.waitingForReinforcement = false;
        addIntLog(it, "✅ Renfort " + arrivedUnit.name + " arrivé sur les lieux auprès de " + w.name, "✅");
        cleared = true;
      }
    }
    if (w.talk && w.talk.ask) {
      let askChanged = false;
      let hadSmurAsk = false;
      for (const k of Object.keys(w.talk.ask)) {
        if (arrivedUnit.t === k || origReinfFor === k || unitMatchesNeedType(arrivedUnit, k)) {
          if (SMUR_REINF_TYPES.has(k)) hadSmurAsk = true;
          delete w.talk.ask[k];
          askChanged = true;
        }
      }
      if (askChanged) {
        cleared = true;
        if (hadSmurAsk && arrivedIsMed && isTransportUnit(w) && !isMedicalUnit(w) && !isSmurExamDone(it)) {
          w.waitingFor = "SMUR";
          w.waitingForReinforcement = true;
          w.smurRequested = true;
        }
        if (!Object.keys(w.talk.ask).length) {
          w.talk.ask = null;
          if (!w.talk.discoveredVictim && !w.talk.isHospWait && !w.talk.expertAction && !w.talk.isPlanBlancRequest) {
            w.talk = null;
            if (typeof say === "function") {
              say(w, (hadSmurAsk && !isSmurExamDone(it))
                ? ("Renfort médical " + arrivedUnit.name + " arrivé auprès de nous, examen médical du patient en cours.")
                : ("Renfort " + arrivedUnit.name + " arrivé sur place auprès de nous, demande soldée."), "in");
            }
          }
        }
      }
    }
  });
  if (cleared) logEv("✅ " + arrivedUnit.name + " arrivé en renfort sur les lieux (" + (it.fiche.commune || "") + ")", "ok");
}
function holdTransportForReinforcement(it, u, now){
  if (!it || !u || !isTransportUnit(u)) return false;
  // 1. Blocage strict SMUR : un VSAV/AMB ayant demandé un SMUR (ou avec SMUR en cours d'examen)
  //    ou prenant en charge un patient en arrêt cardiaque (< 5 % / post-ACR) ne peut JAMAIS partir
  //    sans soins SMUR ET jauge de vie ≥ 20 % !
  const acrBlockWhy = getVictimAcrTransportBlockReason(it, u);
  if (acrBlockWhy) {
    ensureAcrMandatorySmurRequest(it, u, now);
    ensureCriticalHpSmurRequest(it, u, now);
    const hasSmurScene = (it.units || []).some(x => x && x.id !== u.id && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.phase === "scene" && !x.smurExamDone);
    if (!hasSmurScene && !isMedicalUnit(u) && typeof stabilizeVictimClinical === "function" && Array.isArray(it.victims)) {
      it.victims.forEach(vx => {
        if (!vx || vx.status !== "sur_place") return;
        if (isVictimAcrNeedingSmur(vx)) stabilizeVictimClinical(vx, 8, { medical: false, resuscitate: true, it });
        else if (isVictimCriticalUnder20NeedingSmur(vx)) stabilizeVictimClinical(vx, 0, { medical: false, it });
      });
    }
    return true;
  }
  const smurWaitWhy = getSmurWaitReason(it, u);
  if (smurWaitWhy) {
    const medPresentOrComing = (it.units || []).some(x => x && x.id !== u.id && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.phase !== "back" && x.status !== 2);
    if (medPresentOrComing) {
      u.waitReminded = false;
      return true;
    }
    if (!u.lastWaitReminder) {
      u.lastWaitReminder = now;
      return true;
    }
    if (!u.talk && !u.waitReminded && (now - u.lastWaitReminder > 40000)) {
      u.waitReminded = true;
      u.lastWaitReminder = now;
      const remTxt = "CTA / SAMU 14 : Bilan " + u.name + " - En attente du renfort SMUR demandé. Un examen médical est obligatoire avant toute évacuation.";
      u.talk = { text: remTxt, ask: { SMUR: 1 }, at: now };
      if (!(it.requestedReinforcements && it.requestedReinforcements.SMUR > 0)) {
        recordReinforcementRequest(it, { SMUR: 1 });
      }
      say(u, remTxt);
      addIntLog(it, u.name + " en attente sur les lieux : examen médical SMUR indispensable avant évacuation", "⚠️");
      emit();
    }
    return true;
  }

  if (!(u.waitingFor === "SMUR" || (u.waitingFor && u.waitingForReinforcement))) return false;
  const reqType = u.waitingFor || "SMUR";
  if (reqType === "SMUR" && isMedicalUnit(u)) {
    u.waitingFor = null;
    u.waitingForReinforcement = false;
    u.medicalized = true;
    return false;
  }
  const helperOnScene = (it.units || []).some(x => x.id !== u.id && x.phase === "scene" && unitMatchesNeedType(x, reqType));
  if (helperOnScene) {
    u.waitingFor = null;
    u.waitingForReinforcement = false;
    if (reqType === "SMUR") u.medicalized = true;
    return false;
  }
  const helperEnRoute = (it.units || []).some(x => x.id !== u.id && unitMatchesNeedType(x, reqType) && x.phase !== "back" && x.status !== 2);
  if (helperEnRoute) {
    u.waitReminded = false; // permet une relance si le renfort en route est annulé plus tard
    return true;
  }
  if (!u.lastWaitReminder) {
    u.lastWaitReminder = now; // démarre le chrono d'attente sans doubler immédiatement la demande initiale
    return true;
  }
  if (!u.talk && !u.waitReminded && (now - u.lastWaitReminder > 40000)) {
    u.waitReminded = true;
    u.lastWaitReminder = now;
    const remTxt = "CTA / SAMU 14 : Bilan " + u.name + " - En attente du renfort " + reqType + " demandé. La victime nécessite une médicalisation avant toute évacuation.";
    u.talk = { text: remTxt, ask: { [reqType]: 1 }, at: now };
    if (!(it.requestedReinforcements && it.requestedReinforcements[reqType] > 0)) {
      recordReinforcementRequest(it, { [reqType]: 1 });
    }
    say(u, remTxt);
    addIntLog(it, u.name + " en attente sur les lieux : renfort " + reqType + " indispensable avant évacuation", "⚠️");
    emit();
  }
  return true;
}

// Le SMUR reste sur les lieux tant qu'un patient attend d'être évacué ou qu'un renfort est en route
function smurStaysOnScene(it, u, now){
  if (!it || it.closed) return false;
  const others = (it.units || []).filter(x => x && x.id !== u.id);
  const coming = others.filter(x => x.phase === "alert" || x.phase === "go");
  const otherOnScene = others.some(x => x.phase === "scene");
  if (coming.length && !otherOnScene) return true;
  if (u.releasedByCta) return false;
  const hasMedicalPatient = !!(
    (it.fiche && it.fiche.patientName) ||
    (it.truth && typeof KW_BY_ID !== "undefined" && KW_BY_ID[it.truth.id] && KW_BY_ID[it.truth.id].sp)
  );
  const victimsLeft = Array.isArray(it.victims) && it.victims.length
    ? it.victims.some(v => (v.status === "sur_place" || !v.status))
    : (hasMedicalPatient && !it.transported);
  if (!victimsLeft) return false;
  const amb = (it.units || []).filter(x => isTransportUnit(x) && x.phase !== "back" && x.phase !== "toHosp" && x.phase !== "atHosp" && x.status !== 2);
  if (amb.length) {
    // un vecteur de transport (VSAV, AMB, UMH, H-SMUR, DRAGON…) est engagé : on l'attend, puis on l'escortera
    if (!u.smurWaitLogged) { u.smurWaitLogged = true; addIntLog(it, u.name + " reste auprès de la victime en attendant le vecteur de transport (" + amb.map(x => x.name).join(", ") + ")", "🩺"); }
    return true;
  }
  // aucun vecteur de transport engagé : une seule demande à la régulation
  if (!u.talk && !u.smurAskedVector) {
    u.smurAskedVector = true;
    const txt = "Médecin SMUR : patient médicalisé, demandons un VSAV pour l'évacuation, nous accompagnerons le transport.";
    u.talk = { text: txt, ask: { VSAV: 1 }, at: now };
    recordReinforcementRequest(it, { VSAV: 1 });
    u.waitingFor = "VSAV"; u.waitingForReinforcement = true;
    if (typeof say === "function") say(u, txt);
    addIntLog(it, u.name + " demande un VSAV pour évacuer le patient médicalisé", "⚠️");
    if (typeof emit === "function") emit();
  }
  // si la demande a été refusée, le SMUR finit par libérer les lieux
  return !(u.smurAskedVector && !u.talk && !u.waitingForReinforcement);
}

// Indique qu'une équipe médicale ou un PC Médical (PCM / VLDSM / SMUR / UMH / H-SMUR) déjà sur place a pris en charge le bilan médical :
// un vecteur de transport arrivé en renfort (VSAV / AMB...) ne refait pas de bilan et passe directement au relais transport.
function hasSmurMedicalBilanOnScene(it, u){
  if (!it || !u || isMedicalUnit(u) || !isTransportUnit(u)) return false;
  const isMedOrPma = x => !!(x && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM"));
  if (it.isCrise) {
    if (typeof window !== "undefined" && typeof window.isCriseMedicalOrPmaPresent === "function") {
      const cObj = (typeof G !== "undefined" && Array.isArray(G.crises)) ? G.crises.find(x => x && x.id === it.criseId) : null;
      if (cObj && window.isCriseMedicalOrPmaPresent(cObj, u.id)) return true;
    }
    const cObj = (typeof G !== "undefined" && Array.isArray(G.crises)) ? G.crises.find(x => x && x.id === it.criseId) : null;
    if (cObj && cObj.pmaActive) return true;
    if (typeof G !== "undefined" && Array.isArray(G.units)) {
      return G.units.some(x => x && x.id !== u.id && x.mission && x.mission.isCrise && x.mission.criseId === it.criseId && x.phase !== "back" && (x.phase === "scene" || x.status === 4 || x.mission.isCrisePmaStandby) && isMedOrPma(x));
    }
    return false;
  }
  // Hors crise : le relais transport direct ne s'active qu'une fois l'examen médical SMUR réellement terminé
  return isSmurExamDone(it);
}
window.hasSmurMedicalBilanOnScene = hasSmurMedicalBilanOnScene;

// Destination « domicile / EHPAD » d'un retour de patient, présentée comme un établissement
function homeDestOf(it, destId){
  if (destId !== "DOMICILE" || !it || !it.homeDest) return null;
  const hd = it.homeDest;
  const pos = Array.isArray(hd.pos) ? hd.pos : (COMMUNES[hd.commune] || locOf(it));
  return { id: "DOMICILE", n: hd.label + " (" + [hd.address, hd.commune].filter(Boolean).join(", ") + ")", c: hd.commune, pos: pos ? pos.slice() : null, home: true };
}
window.homeDestOf = homeDestOf;

// Hôpital de départ ("from") ou de destination ("to") d'une demande de transport
function transportHosp(t, which){
  if (!t || typeof HOSPITALS === "undefined") return null;
  const id = which === "to" ? t.toId : t.fromId, name = which === "to" ? t.to : t.from;
  return HOSPITALS.find(h => id && h.id === id) || HOSPITALS.find(h => h.n === name) || null;
}

function emptyFiche(){
  return {
    pr: "", pzc: "", callerName: "", callerPhone: "", postalCode: "", commune: "",
    streetNum: "", streetName: "", address: "", buildingType: "", floor: "", landmark: "",
    patientName: "", patientAge: "", patientSex: "", conscious: "", breathing: "",
    complaint: "", remarks: "", kw: "", dest: "", destAddress: "", auto: {}
  };
}

const CALL_TIMEOUT_SEC = 300;

function answerCall(id, opts){
  const c = G.calls.find(x => x.id === id);
  if (!c || c.state !== "ringing") return null;
  c.state = "answered";
  c.takenBy = (opts && opts.operator) || ((typeof getCurrentUser === "function" && getCurrentUser()) || null);

  const defaultPzc = (c.kw && KW_PZC[c.kw.id]) || "";
  const isMedicalOrTrauma = c.kw ? (
    !!c.kw.sp ||
    (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[c.kw.id] === "medical") ||
    ["avp", "avp_voie_rapide", "avp_desincarceration", "avp_bus", "effondrement", "accident_ferroviaire", "malaise", "chute", "acr", "brulure", "intoxication", "blessure", "detresse_respi", "detresse_resp", "asthme", "douleur_tho", "infarctus", "avc", "inconscient", "noyade", "rixe", "pendaison", "hemorragie", "fausse_route", "traumatisme_membre", "crise_angoisse", "colique_renale", "coup_chaleur", "morsure_piqure", "intoxication_co"].includes(c.kw.id)
  ) : false;

  const waterSpot = c.waterSpot || (c.dossier && c.dossier.waterSpot);
  const motorwaySpot = c.motorwaySpot || (c.dossier && c.dossier.motorwaySpot);
  const maritimeSpot = c.maritimeSpot || (c.dossier && c.dossier.maritimeSpot) || null;
  const it = {
    id: G.nextInt++,
    owner: c.takenBy || null, // opérateur qui a pris l'appel (multijoueur / IA)
    ownerBot: !!(opts && opts.isAi),
    call: c,
    fiche: emptyFiche(),
    chat: [],
    state: "open",
    units: [],
    truth: c.kw,
    pos: (maritimeSpot && maritimeSpot.pos) ? maritimeSpot.pos.slice() : ((motorwaySpot && motorwaySpot.pos) ? motorwaySpot.pos.slice() : ((waterSpot && waterSpot.pos) ? waterSpot.pos.slice() : null)),
    waterSpot: waterSpot,
    motorwaySpot: motorwaySpot,
    maritimeSpot: maritimeSpot,
    sceneAt: null,
    closed: false,
    unreadUpdates: 0,
    t0: Date.now(),
    firstArrival: null,
    timeline: [],
    victims: isMedicalOrTrauma ? [
      {
        id: 1,
        name: "", // Jamais prérempli : doit être demandé à l'appelant ou identifié sur place
        age: "",
        sex: "", // Non renseigné au départ
        conscious: "", // Non renseigné au départ
        breathing: "", // Non renseigné au départ
        complaint: c.kw ? c.kw.l : "",
        pzc: defaultPzc,
        dest: "",
        status: "sur_place", // "sur_place" | "en_transport" | "arrive_hopital"
        transportUnitId: null,
        hospitalId: null,
        ta: "",
        fc: "",
        spo2: "",
        fr: "",
        gly: "",
        gcs: "",
        temp: "",
        eva: "",
        gestes: "",
        med: ""
      }
    ] : []
  };
  if (typeof initIntVictimDiscovery === "function") initIntVictimDiscovery(it, c);
  if (typeof initDamagedVehicles === "function") initDamagedVehicles(it);
  if (typeof initDistressedVessels === "function") initDistressedVessels(it);
  if (isMaritimeInt(it)) {
    resolveIntShorePoint(it);
    (it.victims || []).forEach(v => { v.atSea = true; v.rescueStatus = "en_zone"; });
  }
  if (typeof ensureFireState === "function") ensureFireState(it);
  if (typeof asAssignHostileLevel === "function") asAssignHostileLevel(it);
  (it.victims || []).forEach(v => { if (typeof ensureVictimClinicalState === "function") ensureVictimClinicalState(v, it); });
  addIntLog(it, "Appel d'urgence pris en charge sur la ligne " + c.id + (c.kw ? " · Motif préliminaire : " + c.kw.l : ""), "📞");
  G.ints.push(it);

  if (c.transport) {
    it.chat.push({ who: "ap", t: c.transport.text });
    it.fiche.remarks = c.transport.label + " · " + (c.transport.immediate ? "Ramassage immédiat" : "Transport programmé");
    // Destination prescrite : présélectionnée sur la fiche et la victime
    const hTo = transportHosp(c.transport, "to"), hFrom = transportHosp(c.transport, "from");
    if (hTo && c.transport.type !== "sortie") {
      it.fiche.dest = hTo.id;
      (it.victims || []).forEach(v => { if (!v.dest) v.dest = hTo.id; });
      it.fiche.remarks += " · Destination : " + hTo.n;
      addIntLog(it, "Destination prescrite par le demandeur : " + hTo.n, "🏥");
    } else if (c.transport.type === "sortie") {
      it.fiche.remarks += " · Retour " + (c.transport.home && c.transport.home.ehpad ? "en EHPAD" : "à domicile") + " : adresse à demander au service";
    }
    // Lieu de prise en charge : l'hôpital de départ pour un transfert ou une sortie
    if (hFrom && (c.transport.type === "transfert" || c.transport.type === "sortie")) {
      it.fiche.address = hFrom.n; it.fiche.commune = hFrom.c || it.fiche.commune;
      it.fiche.streetName = hFrom.n; it.fiche.streetNum = "";
      it.fiche.buildingType = "sante";
      if (!it.fiche.postalCode && typeof lookupPostalCodeSync === "function") {
        it.fiche.postalCode = lookupPostalCodeSync(it.fiche.commune) || "";
      }
      if (Array.isArray(hFrom.pos)) it.pos = hFrom.pos.slice();
    }
  } else {
    const rawOpen = (c.dossier && c.dossier.opening) || (c.kw && c.kw.t && c.kw.t[0]);
    const openTxt = rawOpen && typeof rawOpen === "object" ? (rawOpen.o || "") : rawOpen;
    if (openTxt && c.dossier && c.dossier.streetName && typeof geoNorm === "function" && geoNorm(openTxt).includes(geoNorm(c.dossier.streetName))) {
      c._addressSpoken = true;
    }
    it.chat.push({ who: "ap", t: openTxt });
  }

  autoKw(it);
  refreshAutoPriority(it, true);
  logEv("Décroché · intervention " + it.id);
  emit();
  return it;
}

function rejectCall(id){
  const c = G.calls.find(x => x.id === id);
  if (!c || c.state !== "ringing") return;
  c.state = "rejected";
  G.missed++;
  logEv("Appel ligne " + c.id + " refusé par l'opérateur");
  emit();
}

function reveal(it, rv){
  const f = it.fiche;
  Object.entries(rv || {}).forEach(([k, v]) => {
    // Adresse de retour d'un patient (sortie d'hospitalisation) : devient la destination du transport
    if (k === "homeAddress" && v) {
      const home = (it.call && it.call.transport && it.call.transport.home) || null;
      const vCp = (typeof v === "object" && v.postalCode) || (home && home.postalCode) || (typeof lookupPostalCodeSync === "function" && typeof v === "object" && v.commune ? lookupPostalCodeSync(v.commune) : "") || "";
      const txt = typeof v === "object" ? [v.address, [vCp, v.commune].filter(Boolean).join(" ")].filter(Boolean).join(", ") : String(v);
      it.homeDest = home ? Object.assign({}, home, vCp ? { postalCode: vCp } : {}) : { label: "Domicile du patient", address: txt, commune: (typeof v === "object" ? v.commune : "") || "", postalCode: vCp, pos: locOf(it) };
      f.destAddress = (it.homeDest.label ? it.homeDest.label + " · " : "") + txt;
      (it.victims || []).forEach(x => { if (!x.dest) x.dest = "DOMICILE"; });
      if (!f.dest) f.dest = "DOMICILE";
      addIntLog(it, "Adresse de retour du patient : " + f.destAddress, "🏠");
      return;
    }
    const mP = /^patient(\d+)$/.exec(k);
    if (mP && v && typeof v === "object") {
      const slot = +mP[1];
      let v2 = it.victims && (it.victims.find(x => x.slot === slot) || (slot === 2 && it.victims.find(x => x.id === 2 && !x.slot)));
      if (!v2) {
        v2 = addVictimToInt(it, {
          name: v.name || "",
          age: v.age || "",
          sex: v.sex || "",
          conscious: v.conscious || "",
          breathing: v.breathing || "",
          complaint: v.complaint || ("Victime n°" + slot + " signalée")
        });
        if (v2) v2.slot = slot;
      } else {
        if (v.name) {
          v2.name = String(v.name);
          if (!v2.sex && typeof PRE_F !== "undefined" && typeof PRE_H !== "undefined") {
            const first = String(v.name).trim().split(/\s+/)[0];
            if (PRE_F.includes(first)) v2.sex = "femme";
            else if (PRE_H.includes(first)) v2.sex = "homme";
          }
        }
        if (v.age) v2.age = String(v.age);
        if (v.sex) v2.sex = String(v.sex);
        if (v.conscious) v2.conscious = String(v.conscious);
        if (v.breathing) v2.breathing = String(v.breathing);
        if (v.complaint) v2.complaint = String(v.complaint);
        if (typeof ensureVictimClinicalState === "function") ensureVictimClinicalState(v2, it);
      }
      return;
    }
    if (!(k in f) || v === "" || v == null || k === "kw" || k === "dest" || k === "remarks") return;
    if (f[k] && !it.fiche.auto[k]) return;
    f[k] = String(v);
    f.auto[k] = Date.now();
    // Synchronisation automatique de la première victime uniquement si demandée/révélée
    if (it.victims && it.victims.length > 0) {
      const v1 = it.victims[0];
      if (k === "patientName" && v) {
        v1.name = String(v);
        if (!v1.sex && typeof PRE_F !== "undefined" && typeof PRE_H !== "undefined") {
          const first = String(v).trim().split(/\s+/)[0];
          if (PRE_F.includes(first)) { v1.sex = "femme"; f.patientSex = "femme"; }
          else if (PRE_H.includes(first)) { v1.sex = "homme"; f.patientSex = "homme"; }
        }
      }
      if (k === "patientAge" && v) v1.age = String(v);
      if (k === "patientSex" && v) v1.sex = String(v);
      if (k === "conscious" && v) v1.conscious = String(v);
      if (k === "breathing" && v) v1.breathing = String(v);
      if (k === "complaint" && v) v1.complaint = String(v);
      if (typeof ensureVictimClinicalState === "function") ensureVictimClinicalState(v1, it);
    } else if (k === "patientName" && v) {
      addVictimToInt(it, { name: String(v) });
    }
  });
  if (f.address && !f.commune) {
    const a = f.address.toLowerCase(), k = Object.keys(COMMUNES).find(n => a.includes(n.split("-")[0].toLowerCase()));
    f.commune = k || it.call.commune;
    f.auto.commune = Date.now();
  }
  if (f.commune && !COMMUNES[f.commune]) {
    const k = Object.keys(COMMUNES).find(n => f.commune.toLowerCase().startsWith(n.split("-")[0].toLowerCase()));
    if (k) f.commune = k;
  }
  // Synchronisation bidirectionnelle adresse complète <-> numéro + rue & code postal
  if (rv && rv.address && !rv.streetName && typeof splitFrenchAddress === "function") {
    const sp = splitFrenchAddress(f.address);
    if (!f.streetNum || f.auto.streetNum) { f.streetNum = sp.streetNum; f.auto.streetNum = Date.now(); }
    if (!f.streetName || f.auto.streetName) { f.streetName = sp.streetName; f.auto.streetName = Date.now(); }
  }
  if ((f.streetNum || f.streetName) && (!f.address || f.auto.address) && typeof composeFrenchAddress === "function") {
    const composed = composeFrenchAddress(f.streetNum, f.streetName);
    if (composed) { f.address = composed; f.auto.address = Date.now(); }
  }
  if (f.commune && (!f.postalCode || f.auto.postalCode)) {
    const dCp = (it.call && it.call.dossier && it.call.dossier.postalCode)
      || (typeof lookupPostalCodeSync === "function" ? lookupPostalCodeSync(f.commune) : "");
    if (dCp) { f.postalCode = dCp; f.auto.postalCode = Date.now(); }
  }
  // Détection / sécurisation des axes autoroutiers et voies rapides
  const locText = ((f.address || "") + " " + (f.landmark || "") + " " + (f.commune || "")).trim();
  const hasExplicitAxis = /\b(a\s*13|a\s*84|a\s*88|n\s*814|r?n\s*13|d\s*515)\b/i.test((f.address || "") + " " + (f.landmark || ""));
  if ((!it.motorwaySpot && (f.kw === "avp_voie_rapide" || /a13|a84|a88|n814|rn13|d515|voie rapide|autoroute/i.test(locText))) || hasExplicitAxis) {
    if (typeof findMotorwaySpot === "function") {
      const resolved = findMotorwaySpot(locText);
      if (resolved) it.motorwaySpot = resolved;
    }
  }
  const isMerKw = ["sauvetage_mer", "navire_detresse", "controle_maritime", "pollution_maritime"].includes(f.kw);
  if (!it.maritimeSpot && isMerKw && typeof findMaritimeSpot === "function" && (typeof IS_COASTAL_DEPT === "undefined" || IS_COASTAL_DEPT)) {
    it.maritimeSpot = findMaritimeSpot(locText);
  }
  syncInterventionLocation(it, { fromAuto: true });
  autoKw(it);
  refreshAutoPriority(it, false);
}

function locNormStr(v){
  return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
}
function locFieldsKey(f){
  const addr = (f && (f.address || (typeof composeFrenchAddress === "function" ? composeFrenchAddress(f.streetNum, f.streetName) : ""))) || "";
  return `${(f && f.postalCode) || ""}|${(f && f.commune) || ""}|${locNormStr(addr)}|${locNormStr(f && f.landmark)}`;
}
function scatterPosForCommune(seedStr, commPos){
  let h = 2166136261;
  const s = String(seedStr || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = ((h >>> 0) % 360) * (Math.PI / 180);
  const r = 0.0018 + (((h >>> 16) & 0xff) / 255) * 0.0032; // ~200-550m déterministe
  return [commPos[0] + Math.sin(a) * r, commPos[1] + Math.cos(a) * r * 1.45];
}
function retargetEnRouteUnits(it){
  if (!it || !Array.isArray(it.pos)) return;
  const seaInt = isMaritimeInt(it);
  const shorePos = seaInt ? resolveIntShorePoint(it).pos : null;
  (it.units || []).forEach(u => {
    if (!u || u.mission !== it) return;
    const tgt = (seaInt && shorePos && !isMaritimeUnit(u) && !isAirUnit(u)) ? shorePos : it.pos;
    if (u.phase === "alert") {
      u.to = tgt.slice();
      if (window.routeHook && !isAirUnit(u)) routeHook(u);
    } else if (u.phase === "go" && (!u.to || km(u.to, tgt) > 0.04)) {
      setLeg(u, tgt.slice(), u.status, "go");
    }
  });
}
function syncInterventionLocation(it, opts){
  if (!it || it.closed) return;
  const f = it.fiche || (it.fiche = {});
  if (it.maritimeSpot && it.maritimeSpot.pos) {
    it.pos = it.maritimeSpot.pos.slice();
    if (!f.commune && it.maritimeSpot.commune) f.commune = it.maritimeSpot.commune;
    return;
  }
  if (it.motorwaySpot && it.motorwaySpot.pos) {
    it.pos = it.motorwaySpot.pos.slice();
    if (!f.commune) f.commune = it.motorwaySpot.commune;
    return;
  }
  if (it.waterSpot && it.waterSpot.pos) {
    it.pos = it.waterSpot.pos.slice();
    if (!f.commune) f.commune = it.waterSpot.commune;
    return;
  }
  if (it.call && it.call.transport && (it.call.transport.type === "transfert" || it.call.transport.type === "sortie") && typeof transportHosp === "function") {
    const hFrom = transportHosp(it.call.transport, "from");
    if (hFrom && Array.isArray(hFrom.pos)) { it.pos = hFrom.pos.slice(); return; }
  }
  const commName = f.commune;
  const comm = (commName && typeof COMMUNES !== "undefined" && COMMUNES[commName]) || (it._cpCommuneName === commName ? it._cpCommunePos : null);
  if (!comm) return;

  const key = locFieldsKey(f);
  if (it._resolvedLocKey === key && Array.isArray(it._resolvedGeoPos)) {
    if (!it.pos || Math.abs(it.pos[0] - it._resolvedGeoPos[0]) > 1e-6 || Math.abs(it.pos[1] - it._resolvedGeoPos[1]) > 1e-6) {
      it.pos = it._resolvedGeoPos.slice();
    }
    return;
  }

  // Éviter de relancer le géocodage en boucle depuis le tick Expert 1s si la clé courante est déjà en attente ou tentée
  if (opts && opts.isExpertSync && (it._geoPendingKey === key || it._geoAttemptedKey === key) && it._expertLocKey === key) {
    return;
  }

  const poiNow = (typeof extractNamedPoiFromLandmark === "function") ? extractNamedPoiFromLandmark(f.landmark) : null;
  const dLoc = (it.dossier && it.dossier.location) || (it.call && it.call.dossier && it.call.dossier.location) || (it.call && it.call.dossier && Array.isArray(it.call.dossier.pos) ? it.call.dossier : null);
  if (dLoc && Array.isArray(dLoc.pos) && dLoc.pos.length === 2 && locNormStr(dLoc.commune) === locNormStr(commName)) {
    const addrNorm = locNormStr(f.address);
    const dAddrNorm = locNormStr(dLoc.address);
    const addrMatch = addrNorm.length >= 4 && dAddrNorm && (addrNorm === dAddrNorm || dAddrNorm.includes(addrNorm) || addrNorm.includes(dAddrNorm));
    const dPoi = (typeof extractNamedPoiFromLandmark === "function") ? extractNamedPoiFromLandmark(dLoc.landmark) : null;
    const poiConflict = !!(poiNow && dPoi && locNormStr(poiNow) !== locNormStr(dPoi));
    const poiOnlyMatch = !addrNorm && !!(poiNow && dPoi && locNormStr(poiNow) === locNormStr(dPoi));
    if (!poiConflict && (addrMatch || poiOnlyMatch)) {
      const nextPos = [dLoc.pos[0], dLoc.pos[1]];
      const moved = it.pos && km(it.pos, nextPos) > 0.04;
      it.pos = nextPos;
      it._resolvedLocKey = key;
      it._resolvedGeoPos = nextPos.slice();
      it._posCommune = commName;
      it._expertLocKey = key;
      if (moved) retargetEnRouteUnits(it);
      return;
    }
  }

  const isExp = typeof isFicheExpertMode === "function" ? isFicheExpertMode(it) : expertControlOn(it);
  const needInitialPos = !it.pos || it._posCommune !== commName || (isExp && !it._resolvedGeoPos && it._expertLocKey !== key);
  if (needInitialPos) {
    const fbSeed = `${it.id || ""}|${commName}|${String(f.address || f.streetName || "").trim()}`;
    const cand = isExp ? scatterPosForCommune(fbSeed, comm) : comm.slice();
    it.pos = safeFallbackPosNear(cand, fbSeed, comm);
    it._posCommune = commName;
  }
  it._expertLocKey = key;

  const hasAddress = !!(
    (f.address && String(f.address).trim().length >= 4) ||
    (f.streetName && String(f.streetName).trim().length >= 3)
  );
  if (typeof resolveLocationCoords !== "function" || (!hasAddress && !poiNow)) return;
  if (it._geoAttemptedKey === key && (!opts || opts.isExpertSync || opts.fromAuto)) return;

  const fullAddr = f.address || (typeof composeFrenchAddress === "function" ? composeFrenchAddress(f.streetNum, f.streetName) : "");
  const editedField = opts && opts.editedField;
  const preferPoi = editedField === "landmark" || (!!poiNow && !/^\d/.test(String(fullAddr || "").trim()));
  const startGeo = () => {
    it._geoAttemptedKey = key;
    it._geoPendingKey = key;
    resolveLocationCoords({
      commune: commName,
      address: fullAddr,
      landmark: f.landmark,
      biasPos: comm,
      preferPoi
    }).then(hit => {
      if (it._geoPendingKey === key) it._geoPendingKey = null;
      if (!hit || !Array.isArray(hit.pos) || it.closed) return;
      if (it.maritimeSpot || it.motorwaySpot || it.waterSpot) return;
      if (locFieldsKey(it.fiche || {}) !== key) return;
      const nextPos = [hit.pos[0], hit.pos[1]];
      const moved = !it.pos || km(it.pos, nextPos) > 0.015;
      it.pos = nextPos;
      it._resolvedLocKey = key;
      it._resolvedGeoPos = nextPos.slice();
      it._resolvedGeoSource = hit.kind || hit.provider || "geocode";
      it._resolvedGeoLabel = hit.label || "";
      it._posCommune = commName;
      it._expertLocKey = key;
      if (moved) {
        retargetEnRouteUnits(it);
        emit();
      }
    }).catch(() => {
      if (it._geoPendingKey === key) it._geoPendingKey = null;
    });
  };

  if (it._geoTimer) { clearTimeout(it._geoTimer); it._geoTimer = null; }
  if (opts && opts.fromTyping) {
    it._geoTimer = setTimeout(() => { it._geoTimer = null; startGeo(); }, 350);
  } else {
    startGeo();
  }
}
window.syncInterventionLocation = syncInterventionLocation;

function refreshAutoPriority(it, silent){
  if (!it || typeof getIntPriorityMeta !== "function") return;
  const meta = getIntPriorityMeta(it);
  const prev = it._lastAutoPr;
  it._lastAutoPr = meta.autoPr;
  if (!silent && !meta.manual && prev != null && prev !== meta.autoPr) {
    const prevInfo = typeof getPriorityInfo === "function" ? getPriorityInfo(prev) : { code: "P" + (4 - prev), name: "" };
    addIntLog(it, "⚖ Priorité réévaluée automatiquement (" + meta.reason + ") : " + prevInfo.code + " → " + meta.info.code, "⚖");
    logEv("⚖ Int #" + it.id + " · Priorité " + prevInfo.code + " → " + meta.info.code + " (" + meta.reason + ")", meta.autoPr === 3 ? "err" : "warn");
  }
}

function setIntPriority(it, val){
  if (!it || !it.fiche) return;
  const prevPr = typeof getIntPriority === "function" ? getIntPriority(it) : 1;
  const clean = (val === "auto" || val === "" || val == null) ? "" : String(Number(val));
  if (clean !== "" && clean !== "1" && clean !== "2" && clean !== "3") return;
  it.fiche.pr = clean;
  const meta = typeof getIntPriorityMeta === "function" ? getIntPriorityMeta(it) : { pr: Number(clean) || 1, autoPr: 1, manual: !!clean, reason: "Manuel", info: { code: "P1", name: "" } };
  it._lastAutoPr = meta.autoPr;
  if (clean === "") {
    addIntLog(it, "↺ Priorité remise en mode automatique : " + meta.info.code + " (" + meta.reason + ")", "⚖");
    logEv("Int #" + it.id + " · Priorité remise en mode Auto (" + meta.info.code + ")", "ok");
  } else if (prevPr !== meta.pr) {
    addIntLog(it, "📌 Priorité ajustée manuellement : " + meta.info.code + " · " + meta.info.name, "📌");
    logEv("Int #" + it.id + " · Priorité manuelle définie : " + meta.info.code, "ok");
  }
  emit();
}
window.refreshAutoPriority = refreshAutoPriority;
window.setIntPriority = setIntPriority;

function autoKw(it){
  const f = it.fiche;
  if (f.kw && !f.auto.kw) { autoPzc(it); return; }
  // Seuls la première phrase de l'appelant et ce qu'il raconte de la situation comptent
  // (pas ses réponses sur l'adresse, son nom, la circulation…) : sinon le motif dérive
  // (« les voitures passent à côté » transformait un feu de cheminée en accident).
  const chat = it.chat || [];
  const told = chat.filter((m, i) => m.who === "ap" && (
    i === chat.findIndex(x => x.who === "ap") ||
    (chat[i - 1] && chat[i - 1].who === "op" && /passe|motif|raconte|situation|quoi|explique|decri|décri/i.test(chat[i - 1].t))
  )).map(m => m.t);
  const txt = [f.complaint, ...told].join(" ");
  // la première phrase de l'appelant fait foi ; le reste ne sert que si elle ne suffit pas
  const id = suggestKw(told[0] || "") || suggestKw(txt);
  if (id && id !== f.kw) {
    f.kw = id;
    f.auto.kw = Date.now();
    logEv("Motif suggéré : " + (KW_BY_ID[id] ? KW_BY_ID[id].l : id));
  }
  autoPzc(it);
}

function autoPzc(it){
  const f = it.fiche;
  if (f.pzc && !f.auto.pzc) return;
  const c = KW_PZC[f.kw];
  if (c && c !== f.pzc) {
    f.pzc = c;
    f.auto.pzc = Date.now();
    if (it.victims && it.victims.length > 0 && !it.victims[0].dest) {
      it.victims[0].pzc = c;
    }
  }
}

// Temps de réaction de l'appelant (v0.93) : il réfléchit, cherche, va vérifier, et parle.
// La conversation téléphonique se joue toujours en temps réel (indépendante de la vitesse du jeu).
function callerThinkMs(it, q, reply){
  if (typeof SET !== "undefined" && SET.callerDelay === false) return null;
  const s = " " + String(q || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") + " ";
  let ms = 900 + Math.random() * 1300;                        // compréhension de la question
  let act = "";
  if (/respir|conscien|reveill|repond|pouls|saign|colorati|yeux|bouge|douleur|mal /.test(s)) {
    ms += 2500 + Math.random() * 3500; act = "vérifie auprès de la victime";
  } else if (/adresse|rue|code|etage|batiment|repere|ou etes|ou se trouve|commune|ville|acces|portail/.test(s)) {
    ms += 1200 + Math.random() * 2500; act = "cherche l'adresse";
  } else if (/telephone|numero|portable/.test(s)) {
    ms += 1000 + Math.random() * 1800; act = "cherche le numéro";
  } else if (/ age |l age|quel age|ne en|date de naissance|traitement|medicament|antecedent|maladie|allerg/.test(s)) {
    ms += 1500 + Math.random() * 2500; act = "réfléchit";
  } else if (/combien|autres? victimes?|blesses|individus|personnes/.test(s)) {
    ms += 1200 + Math.random() * 2000; act = "regarde autour de lui";
  }
  ms += Math.min(3500, String(reply || "").length * 20);    // temps de parole
  const pr = (it && it.truth && it.truth.pr) || 1;
  if (pr >= 3) ms *= 1.15 + Math.random() * 0.25;            // appelant paniqué : plus confus
  return { ms: Math.round(Math.min(13000, ms)), act };
}

function detectAndActivateBystanderCpr(it, q){
  if (!it || !q) return 0;
  const nq = String(q || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const list = Array.isArray(it.victims) ? it.victims : [];
  const hasAcrVic = list.some(v => v && v.status === "sur_place" && (
    v.inCardiacArrest || v.needsResuscitation || String(v.breathing || "").toLowerCase() === "non" || (typeof v.hp === "number" && v.hp < 5)
  ));
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  const isAcrCtx = hasAcrVic || kwId === "acr" || kwId === "noyade" || kwId === "pendaison" || (it.fiche && String(it.fiche.breathing || "").toLowerCase() === "non");
  if (!isAcrCtx) return 0;

  let activatedStage = 0;
  if (/mce \(1\/3\)|plan dur|sur le dos.*haut.?parleur|denudez la poitrine/.test(nq)) {
    it.bystanderCprStage = Math.max(it.bystanderCprStage || 0, 1);
    activatedStage = Math.max(activatedStage, 1);
    if (!it._bystanderStage1Logged) {
      it._bystanderStage1Logged = true;
      addIntLog(it, "📞 Guidage MCE (1/3) : victime installée sur le dos sur plan dur (haut-parleur actif).", "🫀");
    }
  }
  const isCompressions = /mce \(2\/3\)|massage cardiaque|\bmasser\b|\bcompressions\b|\brcp\b/.test(nq)
    || (!/mce \((1|3)\/3\)/.test(nq) && /\bmce\b/.test(nq))
    || (/appuyez|appuyer/.test(nq) && /poitrine|thorax|sternum/.test(nq));
  if (isCompressions) {
    it.bystanderCpr = true;
    it.bystanderCprStage = Math.max(it.bystanderCprStage || 0, 2);
    it.bystanderCprAt = it.bystanderCprAt || Date.now();
    activatedStage = Math.max(activatedStage, 2);
    list.forEach(v => {
      if (!v || v.status !== "sur_place" || String(v.triage || "").toUpperCase() === "DCD") return;
      if (v.inCardiacArrest || v.needsResuscitation || String(v.breathing || "").toLowerCase() === "non" || (typeof v.hp === "number" && v.hp < 5)) {
        v.bystanderCpr = true;
        v.cprActive = true;
        v.acrNoFlowSec = Math.min(v.acrNoFlowSec || 0, 15);
        v.hp = Math.min(8, Math.max(typeof v.hp === "number" ? v.hp : 4, 6));
      }
    });
    if (!it._bystanderCprRewarded) {
      it._bystanderCprRewarded = true;
      if (typeof addScore === "function") addScore(15, "Guidage massage cardiaque (MCE) par téléphone");
      if (typeof awardMoney === "function") awardMoney(150, "Guidage MCE témoin au 15/112");
      addIntLog(it, "🫀 MCE témoin démarré par l'appelant (guidé au téléphone) : maintien en vie prolongé en attendant les secours ! (+15 pts · +150 €)", "🫀");
      logEv("🫀 MCE guidé au téléphone démarré (#" + it.id + ") · +15 pts / +150 €", "ok", "p2");
    }
  }
  if (/mce \(3\/3\)|defibrillateur|\bdae\b/.test(nq) && it.bystanderCpr) {
    it.bystanderCprStage = Math.max(it.bystanderCprStage || 0, 3);
    it.bystanderDae = true;
    activatedStage = Math.max(activatedStage, 3);
    if (!it._bystanderDaeRewarded) {
      it._bystanderDaeRewarded = true;
      if (typeof addScore === "function") addScore(10, "Guidage DAE / maintien MCE continu");
      addIntLog(it, "⚡ Poursuite MCE continu + recherche DAE lancée par témoin (+10 pts)", "⚡");
    }
  }
  return activatedStage;
}
window.detectAndActivateBystanderCpr = detectAndActivateBystanderCpr;

async function ask(it, q){
  it.chat.push({ who: "op", t: q });
  it.thinking = "";
  emit();
  const t0 = Date.now();
  const d = it.call.dossier || (it.call.dossier = await makeDossier(it.call.kw, it.call.commune, it.call.waterSpot, it.call.motorwaySpot, (typeof localDossier === "function" && it.call.maritimeSpot) ? localDossier(it.call.kw, it.call.commune, it.call.waterSpot, it.call.motorwaySpot, it.call.maritimeSpot) : null));
  if (d && !d.postalCode && d.commune && typeof lookupPostalCodeForCommune === "function") {
    try {
      const cpRes = await lookupPostalCodeForCommune(d.commune);
      if (cpRes && cpRes.postalCode) d.postalCode = cpRes.postalCode;
    } catch (e) {}
  }
  if (d && d.syntheticLocation && it.call && !it.call._addressSpoken && it.call._groundPromise) {
    const qAskNorm = String(q || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (/adresse|rue|commune|ville|ou etes|ou se trouve|localis|code postal|numero|batiment|repere/.test(qAskNorm)) {
      try { await Promise.race([it.call._groundPromise, new Promise(res => setTimeout(res, 1400))]); } catch (e) {}
    }
  }
  const r = await callerReply(d, it.chat.slice(0, -1), q);
  if (r && r.reveals && (r.reveals.address || r.reveals.streetName) && it.call) {
    it.call._addressSpoken = true;
  }
  const th = callerThinkMs(it, q, r && r.reply);
  if (th && th.ms) {
    it.thinking = th.act;
    emit();
    const wait = th.ms - (Date.now() - t0);                   // le temps de réponse de l'IA compte déjà
    if (wait > 0) await new Promise(res => setTimeout(res, wait));
  }
  it.thinking = "";
  it.chat.push({ who: "ap", t: r.reply });
  reveal(it, r.reveals);
  detectAndActivateBystanderCpr(it, q);
  emit();
  return r;
}

function locOf(it){
  if (it.pos) return it.pos;
  if (it.maritimeSpot && it.maritimeSpot.pos) return it.maritimeSpot.pos.slice();
  if (it.motorwaySpot && it.motorwaySpot.pos) return it.motorwaySpot.pos.slice();
  if (it.waterSpot && it.waterSpot.pos) return it.waterSpot.pos.slice();
  const c = it.fiche && it.fiche.commune && COMMUNES[it.fiche.commune];
  return c ? safeFallbackPosNear(c.slice(), `${it.id || ""}|${it.fiche.commune}`, c) : null;
}

// Réponses réalistes et chaleureuses de l'appelant quand l'opérateur annonce que les secours arrivent
function getSecoursReply(it){
  const kw = (it.fiche && it.fiche.kw) || (it.truth && it.truth.id) || (it.call && it.call.kw && it.call.kw.id);
  const isAcr = kw === "acr";
  const isFeu = kw && (kw.startsWith("incendie") || kw === "feu_vehicule");
  const isAvp = kw && kw.startsWith("avp");
  const isNoyade = kw === "noyade";
  const isMer = kw === "sauvetage_mer" || kw === "navire_detresse";

  if (isAcr) {
    return R([
      "Merci ! Je continue le massage cardiaque sans m'arrêter, dépêchez-vous s'il vous plaît !",
      "D'accord merci, je ne lâche pas, faites au plus vite !",
      "Merci beaucoup, je poursuis les compressions en attendant vos collègues !"
    ]);
  }
  if (isFeu) {
    return R([
      "Merci ! Faites très vite, les flammes et la fumée montent partout !",
      "D'accord merci, on évacue tout le monde dans la rue et on vous attend, arrivez vite !",
      "Merci beaucoup, dépêchez-vous s'il vous plaît, ça brûle fort !"
    ]);
  }
  if (isNoyade) {
    return R([
      "Merci ! Arrivez très vite, on ne le voit plus à la surface !",
      "D'accord merci, on surveille l'eau en attendant les plongeurs, faites vite !",
      "Merci infiniment, dépêchez-vous je vous en supplie !"
    ]);
  }
  if (isMer) {
    return R([
      "Merci ! La vedette SNSM est prévenue, on garde le visuel sur l'embarcation au large !",
      "D'accord merci, faites vite, la dérive et la houle compliquent la situation !"
    ]);
  }
  if (isAvp) {
    return R([
      "Merci ! Merci beaucoup, faites vite, ils sont toujours coincés dans la voiture !",
      "D'accord merci, je reste sur le bas-côté avec mon gilet, arrivez vite !",
      "Merci infiniment, les blessés souffrent beaucoup, dépêchez-vous !"
    ]);
  }
  return R([
    "Merci ! Merci beaucoup, faites vite s'il vous plaît !",
    "D'accord merci, on vous attend, dépêchez-vous !",
    "Merci infiniment, je reste auprès de la personne, faites au plus vite !",
    "Entendu, merci monsieur / madame, arrivez vite s'il vous plaît !",
    "Merci beaucoup pour votre aide, je garde mon calme en attendant les secours !"
  ]);
}

// Réponses de l'appelant lorsqu'il est rappelé par la régulation
function getRecallReply(it){
  const kw = (it.fiche && it.fiche.kw) || (it.truth && it.truth.id) || (it.call && it.call.kw && it.call.kw.id);
  const isAcr = kw === "acr";
  const isFeu = kw && (kw.startsWith("incendie") || kw === "feu_vehicule");
  const isAvp = kw && kw.startsWith("avp");

  if (isAcr) {
    return R([
      "Allô oui ! Les pompiers arrivent ? Je suis toujours en train de masser !",
      "Oui allô ! Je fatigue un peu mais je continue les compressions, ils sont loin ?",
      "Allô oui ! Dites-moi qu'ils arrivent, je ne m'arrête pas !"
    ]);
  }
  if (isFeu) {
    return R([
      "Allô oui ! On est dehors en sécurité, est-ce que les camions arrivent bientôt ?",
      "Oui allô ! Le feu prend de l'ampleur, est-ce qu'on entend les sirènes ?",
      "Allô oui, tout le monde est évacué, on attend les pompiers devant le bâtiment !"
    ]);
  }
  if (isAvp) {
    return R([
      "Allô oui ! Est-ce que les secours sont proches ? La circulation commence à être très dangereuse !",
      "Oui allô ! On est toujours auprès des blessés dans le fossé, ils arrivent bientôt ?",
      "Allô oui, merci de rappeler, les voitures continuent de passer vite à côté, faites vite !"
    ]);
  }
  return R([
    "Allô oui ! Merci de me rappeler ! Les secours arrivent bientôt ?",
    "Allô oui ! Je suis toujours sur place avec la victime, est-ce que les pompiers sont en route ?",
    "Oui allô ! Merci de rappeler, la situation ne change pas, on attend l'équipe avec impatience !",
    "Allô oui, je suis toujours auprès de la personne, dites-moi ce que je dois faire en attendant !"
  ]);
}

// « FDO » : Police Municipale en proximité (tapage, dégradations, circulation, sécurisation) si plus proche,
// sinon Police Nationale en zone urbaine ou Gendarmerie Nationale en zone territoriale
const PM_PROXIMITY_KWS = new Set(["tapage", "degradations", "exces_vitesse", "avp", "incendie", "incendie_immeuble", "feu_vehicule", "patrouille_zone_pietonne", "chaussee_souillee"]);
function fdoTypeFor(it){
  const p = (typeof locOf === "function") ? locOf(it) : null;
  if (!p) return "GEND";
  const best = t => {
    let d = Infinity;
    G.units.forEach(u => { if (u.t === t && u.homePos) d = Math.min(d, km(u.homePos, p)); });
    return d;
  };
  const kwId = (it && it.fiche && it.fiche.kw) || (it && it.truth && it.truth.id) || "";
  const dp = best("POLICE"), dg = best("GEND"), dpm = best("PM");
  if (PM_PROXIMITY_KWS.has(kwId) && dpm <= 5 && dpm < Math.min(dp, dg)) return "PM";
  return dp <= dg + 2 ? "POLICE" : "GEND";
}
function needsOf(it){
  const kwObj = (it && it.fiche && it.fiche.kw && KW_BY_ID[it.fiche.kw]) ? KW_BY_ID[it.fiche.kw] : null;
  const sgaCustom = (typeof sgaGetDepartTypeMap === "function" && it && it.fiche && it.fiche.kw) ? sgaGetDepartTypeMap(it.fiche.kw) : null;
  const base = sgaCustom ? { ...sgaCustom } : ((kwObj && kwObj.n) ? { ...kwObj.n } : {});
  const kwId = it && it.fiche && it.fiche.kw;
  if (it && typeof initDamagedVehicles === "function") {
    const dmgCount = initDamagedVehicles(it);
    const roadNeedKws = new Set(["avp", "avp_voie_rapide", "avp_desincarceration", "avp_bus", "desincarceration_poids_lourd", "accident_bus_novi", "levage_charge_lourde", "feu_vehicule"]);
    if (dmgCount > 0 && roadNeedKws.has(kwId)) {
      base.DEP = Math.max(base.DEP || 0, Math.min(4, dmgCount));
    }
  }
  // Mission débloquée par achat d'un véhicule spécialisé : inclure automatiquement 1 engin possédé de requireAny dans la dotation
  if (kwObj && Array.isArray(kwObj.requireAny) && kwObj.requireAny.length && typeof G !== "undefined" && Array.isArray(G.units)) {
    const reqList = kwObj.requireAny;
    const engMatch = (it.units || []).find(u => u && reqList.includes(u.t));
    const localMatch = engMatch
      || G.units.find(u => u && !u.renfort && reqList.includes(u.t) && unitFree(u))
      || G.units.find(u => u && !u.renfort && reqList.includes(u.t));
    if (localMatch && !base[localMatch.t]) {
      base[localMatch.t] = 1;
    }
  }
  if (kwId === "noyade" && it.waterSpot && it.waterSpot.type === "mer" && /large|chenal|1 mille/i.test((it.waterSpot.landmark || "") + " " + (it.waterSpot.desc || "")) && (typeof IS_COASTAL_DEPT === "undefined" || IS_COASTAL_DEPT)) {
    base.SNSM = Math.max(base.SNSM || 0, 1);
  }
  if (kwId === "sauvetage_mer" && it && typeof initDistressedVessels === "function" && initDistressedVessels(it) > 0 && typeof G !== "undefined" && Array.isArray(G.units) && G.units.some(u => u && !u.renfort && u.t === "ABEILLE")) {
    base.ABEILLE = Math.max(base.ABEILLE || 0, 1);
  }
  if (base.FDO) {
    const t = fdoTypeFor(it);
    base[t] = (base[t] || 0) + base.FDO;
    delete base.FDO;
  }
  // Équivalence transport & médicalisation : UMH / HELISMUR (SAMU) et DRAGON (Sécurité civile)
  // font office de vecteur de transport (sans proposer de VSAV ni SMUR VL en doublon pour 1 victime)
  const engUnits = (it && Array.isArray(it.units)) ? it.units : [];
  const vicList = (it && Array.isArray(it.victims)) ? it.victims : [];
  const lcClin = v => String(v || "").trim().toLowerCase();
  const hasClinArrest = vicList.some(v => lcClin(v.breathing) === "non" || (lcClin(v.conscious) === "non" && lcClin(v.breathing) === "difficile"))
    || (it && it.fiche && (lcClin(it.fiche.breathing) === "non" || (lcClin(it.fiche.conscious) === "non" && lcClin(it.fiche.breathing) === "difficile")));
  if (hasClinArrest && kwId && (KW_BY_ID[kwId]?.sp || (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[kwId] === "medical")) && !base.SMUR && !base.UMH && !base.HELISMUR) {
    base.SMUR = 1;
  }
  const dossierPts = (it && it.call && it.call.dossier && Array.isArray(it.call.dossier.patients)) ? it.call.dossier.patients.length : 0;
  const knownMultiVictim = vicList.length > 1 || dossierPts > 1 || kwId === "attentat";
  const removed = (it && Array.isArray(it.removedPropUnitIds)) ? it.removedPropUnitIds : [];
  const replaced = (it && Array.isArray(it.replacedPropUnitIds)) ? it.replacedPropUnitIds : [];
  const freeAdv = t => G.units.filter(u => u.t === t && unitFree(u) && !removed.includes(u.id) && !replaced.includes(u.id)).length;
  const engOf = t => engUnits.filter(u => u.t === t).length;
  const deduct = (types, count) => {
    let left = count;
    for (const tp of types) {
      if (left <= 0) break;
      if (base[tp] > 0) {
        const take = Math.min(base[tp], left);
        base[tp] -= take;
        if (base[tp] <= 0) delete base[tp];
        left -= take;
      }
    }
  };

  for (const advT of ADV_TRANSPORT_TYPES) {
    const eCount = engOf(advT);
    if (eCount > 0) {
      if (eCount > (base[advT] || 0)) base[advT] = eCount;
      if (advT === "UMH" || advT === "HELISMUR") deduct(["SMUR"], eCount);
      deduct(["VSAV", "AMB", "VSAVHR", "ASSU", "AR", "VSL"], eCount);
    }
  }

  if (!knownMultiVictim) {
    const engAdv = engOf("UMH") + engOf("HELISMUR") + engOf("DRAGON");
    const engBasicTrans = engOf("VSAV") + engOf("AMB") + engOf("VSAVHR") + engOf("ASSU") + engOf("AR") + engOf("VSL");
    const engSmur = engOf("SMUR");
    if (base.UMH > 0) {
      if (engOf("UMH") > 0) {
        deduct(["SMUR"], engOf("UMH"));
        delete base.VSAV;
        delete base.AMB;
      } else if (engSmur > 0 || engBasicTrans > 0 || engOf("HELISMUR") > 0 || freeAdv("UMH") === 0) {
        delete base.UMH;
      } else {
        deduct(["SMUR"], base.UMH);
        deduct(["VSAV", "AMB", "VSAVHR", "ASSU", "AR", "VSL"], base.VSAV || 1);
      }
    }
    if (base.HELISMUR > 0 && engOf("HELISMUR") === 0) {
      if (engSmur > 0 || engBasicTrans > 0 || engOf("UMH") > 0 || freeAdv("HELISMUR") === 0) {
        if (base.SMUR > 0 || base.VSAV > 0) delete base.HELISMUR;
      } else {
        deduct(["SMUR"], base.HELISMUR);
        deduct(["VSAV", "AMB", "VSAVHR"], base.HELISMUR);
      }
    }
    if (base.DRAGON > 0) {
      if (engOf("DRAGON") > 0) {
        deduct(["VSAV", "AMB", "VSAVHR"], engOf("DRAGON"));
      } else if ((engBasicTrans > 0 || engAdv > 0 || freeAdv("DRAGON") === 0) && (base.VSAV > 0 || base.AMB > 0)) {
        delete base.DRAGON;
      } else if (freeAdv("DRAGON") > 0) {
        deduct(["VSAV", "AMB", "VSAVHR"], base.DRAGON);
      }
    }
  }

  // une victime à évacuer = un vecteur de transport (VSAV, AMB, UMH, H-SMUR, DRAGON…)
  const plannedTrans = TRANSPORT_TYPES.reduce((s, tp) => s + (base[tp] || 0), 0);
  if (it && vicList.length > 1 && plannedTrans > 0) {
    const toEvac = vicList.filter(v => !["laisse_sur_place", "refus", "decede", "arrive_domicile"].includes(v.status)).length;
    if (toEvac > plannedTrans) {
      const tKey = base.VSAV ? "VSAV" : (base.AMB ? "AMB" : "VSAV");
      base[tKey] = (base[tKey] || 0) + (toEvac - plannedTrans);
    }
  }
  // Victimes encore sur place sans vecteur de transport actif ni déjà prévu dans la proposition
  if (it && vicList.length && !(it.call && it.call.transport)) {
    const pending = vicList.filter(v => v.status === "sur_place" && !(v.transportUnitId && engUnits.some(o => o.id === v.transportUnitId && o.phase === "scene"))).length;
    const ambActive = engUnits.filter(o => isTransportUnit(o) && ["alert", "go", "scene"].includes(o.phase)).length;
    const unengagedPlanned = TRANSPORT_TYPES.reduce((s, tp) => s + Math.max(0, (base[tp] || 0) - engOf(tp)), 0);
    const effectiveCovering = ambActive + unengagedPlanned;
    if (pending > effectiveCovering) {
      const engagedV = engOf("VSAV");
      base.VSAV = Math.max(base.VSAV || 0, engagedV + (pending - effectiveCovering));
    }
  }
  if (it && it.requestedReinforcements) {
    for (const [t, n] of Object.entries(it.requestedReinforcements)) {
      // renfort = engins déjà engagés au moment de la demande + renfort demandé (pas de double comptage)
      const at = it.reinfBase && it.reinfBase[t] != null ? it.reinfBase[t] : (base[t] || 0);
      base[t] = Math.max(base[t] || 0, at + n);
    }
  }
  return base;
}

function covered(it){
  const n = needsOf(it), c = {};
  it.units.forEach(u => { c[u.t] = (c[u.t] || 0) + 1; });
  return { n, c };
}

// Gestion multi-victimes + recherches progressives & mise en sécurité (v2.10)
const INT_SEARCH_DISCOVERY_KWS = new Set([
  "avp_bus", "incendie_immeuble", "incendie", "effondrement",
  "avp_desincarceration", "avp_voie_rapide", "avp", "accident_ferroviaire",
  "feu_industriel", "rixe", "brulure", "gaz"
]);
const INT_STRICT_RESCUE_KWS = new Set([
  "avp_bus", "incendie_immeuble", "incendie", "effondrement",
  "avp_desincarceration", "accident_ferroviaire", "feu_industriel",
  "chute_falaise", "noyade", "gaz",
  "sauvetage_mer", "navire_detresse", "embarcation_derive_lac"
]);
const INT_PRIMARY_SEARCH_TYPES = [
  "CYNO", "CYNOFDO", "V_CYNO_EXPLO", "DRONE", "CE_SD", "PELLE_SD", "VPL", "EMB", "ROBOT_SP", "FPTSR", "FPTSR_RR", "VSR", "GRIMP", "SAV",
  "FPT", "FPTL", "FPTGP", "CCRM", "CCRMSR", "EPA", "EPA_42", "VTU", "VTUBAL", "VPRO", "VCH",
  "FMOGP", "CCF", "CCFS", "SNSM", "BLS", "BATEAU_POMPE", "POLMAR", "VSM", "GMAR", "BFL", "VSN", "CE_EMB",
  "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "CAIMAN_MN", "AVION_RECON", "DRAGON", "HELISMUR", "HELIGEND"
];
const INT_PRIORITY_RESCUE_TYPES = [
  "CYNO", "CYNOFDO", "FPTSR", "FPTSR_RR", "VSR", "GRIMP", "SAV", "EPA", "EPA_42", "VCH", "PELLE_SD",
  "SNSM", "BLS", "BATEAU_POMPE", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "CAIMAN_MN", "VSM", "DRAGON"
];
window.INT_SEARCH_DISCOVERY_KWS = INT_SEARCH_DISCOVERY_KWS;
window.INT_STRICT_RESCUE_KWS = INT_STRICT_RESCUE_KWS;
window.INT_PRIMARY_SEARCH_TYPES = INT_PRIMARY_SEARCH_TYPES;

function isIntVictimSecured(v){
  return !(v && (v.atSea || v.rescueStatus === "en_zone" || v.rescueStatus === "en_securisation" || v.rescueStatus === "abord_navire" || v.rescueStatus === "en_navette_mer"));
}
window.isIntVictimSecured = isIntVictimSecured;

function ensureIntVictimRescueState(v, defaultSecured){
  if (!v || typeof v !== "object") return v;
  const valid = ["en_zone", "en_securisation", "abord_navire", "en_navette_mer", "en_securite"].includes(v.rescueStatus);
  if (!valid) {
    const alreadyOut = (v.status && v.status !== "sur_place") || !!v.hospitalId;
    v.rescueStatus = (defaultSecured && !v.atSea || alreadyOut) ? "en_securite" : "en_zone";
  }
  if (typeof v.rescueStartedAt !== "number") v.rescueStartedAt = 0;
  if (typeof v.rescueEndAt !== "number") v.rescueEndAt = 0;
  if (v.rescueUnitId === undefined) v.rescueUnitId = null;
  if (typeof v.rescueUnitName !== "string") v.rescueUnitName = "";
  return v;
}

function clearUnitIntRescueFields(u){
  if (!u) return;
  u.intRescueVictimId = null;
  u.intRescueVictimName = "";
  u.intRescueStartedAt = 0;
  u.intRescueEndAt = 0;
}

function intVictimRescueCap(t){
  if (t === "CAIMAN_MN") return 6;
  if (t === "SNSM" || t === "ABEILLE") return 4;
  if (t === "BATEAU_POMPE" || t === "AEROGLISSEUR") return 3;
  if (["BLS", "VSM", "GMAR", "BFL", "DRAGON", "HELISMUR", "HELIGEND", "SAV", "CYNO", "CYNOFDO", "V_CYNO_EXPLO", "FPTSR", "FPTSR_RR", "VSR", "GRIMP", "FPT", "FPTL", "FPTGP", "CCRM", "CCRMSR", "EPA", "EPA_42", "VCH", "PELLE_SD"].includes(t)) return 2;
  if (t === "JET_SKI_SAUV") return 1;
  if (INT_PRIMARY_SEARCH_TYPES.includes(t)) return 1;
  return 0;
}

function intVictimRescueMs(t, it){
  const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 10;
  const fastSpec = INT_PRIORITY_RESCUE_TYPES.includes(t);
  const baseSec = fastSpec ? (15 + Math.floor(Math.random() * 6)) : (22 + Math.floor(Math.random() * 8));
  let ms = baseSec * (10 / Math.max(2, Math.min(20, spd))) * 1000;
  if (it) {
    const vehCount = (typeof it.damagedVehiclesTotal === "number" && it.damagedVehiclesTotal > 0)
      ? it.damagedVehiclesTotal
      : ((typeof initDamagedVehicles === "function") ? initDamagedVehicles(it) : 0);
    if (vehCount >= 2) ms *= 1 + Math.min(0.85, (vehCount - 1) * 0.30);
    const foyers = (it.fire && (it.fire.foyersTotal || it.fire.foyersActive)) || 0;
    if (foyers >= 2) ms *= 1 + Math.min(0.60, (foyers - 1) * 0.15);
    const cmdF = (typeof getCommandDurationFactor === "function") ? getCommandDurationFactor(it, { t, id: -1 }).factor : 1.0;
    const sameF = (typeof getSameTypeSupportFactor === "function") ? getSameTypeSupportFactor(it, { t, id: -1 }).factor : 1.0;
    ms *= Math.max(0.45, cmdF * sameF);
  }
  return Math.max(4000, Math.round(ms));
}

function intDiscoveryWaveMs(it){
  const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 10;
  let baseMs = 20000 * (10 / Math.max(2, Math.min(20, spd)));
  if (it && Array.isArray(it.units)) {
    const onScene = it.units.filter(u => u && u.phase === "scene");
    const cyno = onScene.some(u => u.t === "CYNO" || u.t === "CYNOFDO");
    const hasDrone = onScene.some(u => u.t === "DRONE");
    const rescueCount = onScene.filter(u => INT_PRIMARY_SEARCH_TYPES.includes(u.t)).length;
    if (cyno) baseMs *= 0.65;
    else if (hasDrone) baseMs *= 0.75;
    else if (rescueCount >= 2) baseMs *= 0.85;
    else if (rescueCount === 0) baseMs *= 1.35;
  }
  return Math.max(8000, Math.min(48000, Math.round(baseMs)));
}

function hasIntSearchOrRescueActive(it){
  if (!it || it.closed || it.isSecondary || it.isEnquete || it.isCrise) return false;
  if (it.victimDiscovery && !it.victimDiscovery.done && Array.isArray(it.victimDiscovery.pending) && it.victimDiscovery.pending.length > 0) return true;
  return Array.isArray(it.victims) && it.victims.some(v => v && (v.atSea || ["en_zone", "en_securisation", "abord_navire", "en_navette_mer"].includes(v.rescueStatus)));
}
window.hasIntSearchOrRescueActive = hasIntSearchOrRescueActive;

function buildIntVictimRecord(it, data, idNum){
  const defaultPzc = (it.fiche && it.fiche.pzc) || (it.truth && KW_PZC[it.truth.id]) || "";
  const kwId = it && it.truth ? it.truth.id : "";
  const isSeaInt = isMaritimeInt(it);
  const defaultSec = !INT_STRICT_RESCUE_KWS.has(kwId) && !isSeaInt;
  const v = {
    id: idNum,
    name: data.name || "",
    age: data.age || "",
    sex: data.sex || "",
    conscious: data.conscious !== undefined ? data.conscious : "",
    breathing: data.breathing !== undefined ? data.breathing : "",
    complaint: data.complaint || "",
    pzc: data.pzc || defaultPzc,
    dest: data.dest || "",
    status: "sur_place",
    atSea: data.atSea !== undefined ? !!data.atSea : isSeaInt,
    rescueStatus: data.rescueStatus || (defaultSec ? "en_securite" : "en_zone"),
    rescueStartedAt: 0,
    rescueEndAt: 0,
    rescueUnitId: null,
    rescueUnitName: "",
    transportUnitId: null,
    hospitalId: null,
    ta: data.ta || "",
    fc: data.fc || "",
    spo2: data.spo2 || "",
    fr: data.fr || "",
    gly: data.gly || "",
    gcs: data.gcs || "",
    temp: data.temp || "",
    eva: data.eva || "",
    gestes: data.gestes || "",
    med: data.med || ""
  };
  return ensureIntVictimRescueState(v, defaultSec);
}

function addVictimToInt(it, data = {}){
  if (!it.victims) it.victims = [];
  const nextVId = it.victims.length ? Math.max(...it.victims.map(v => v.id)) + 1 : 1;
  const v = buildIntVictimRecord(it, data, nextVId);
  if (typeof ensureVictimClinicalState === "function") ensureVictimClinicalState(v, it);
  it.victims.push(v);
  const vLbl = v.name || ("Victime #" + v.id);
  addIntLog(it, "Victime #" + v.id + (v.name ? " (" + v.name + ")" : "") + " ajoutée à la prise en charge", "🩺");
  logEv(vLbl + " ajoutée au dossier #" + it.id);
  emit();
  return v;
}

function initIntVictimDiscovery(it, c){
  if (!it || it.isSecondary || it.isEnquete || it.isCrise) return null;
  if (c && c.transport) return null;
  const kwId = (it.truth && it.truth.id) || (c && c.kw && c.kw.id) || "";
  if (!INT_SEARCH_DISCOVERY_KWS.has(kwId) && !INT_STRICT_RESCUE_KWS.has(kwId)) return null;

  const isStrict = INT_STRICT_RESCUE_KWS.has(kwId);
  const patients = (c && c.dossier && Array.isArray(c.dossier.patients)) ? c.dossier.patients : [];
  const initCount = kwId === "avp_bus" ? Math.min(2, Math.max(1, patients.length)) : (it.victims && it.victims.length ? it.victims.length : 0);

  if (patients.length > 0 && it.victims.length > 0) {
    const p0 = patients[0];
    if (p0 && it.victims[0]) {
      it.victims[0].complaint = it.victims[0].complaint || p0.complaint || (it.truth ? it.truth.l : "");
    }
    if (initCount > it.victims.length) {
      for (let i = it.victims.length; i < initCount; i++) {
        const P = patients[i];
        it.victims.push(buildIntVictimRecord(it, {
          name: "", age: "", sex: "", conscious: "", breathing: "",
          complaint: (P && P.complaint) || (it.truth ? it.truth.l : ""),
          rescueStatus: isStrict ? "en_zone" : "en_securite"
        }, i + 1));
      }
    }
  }

  (it.victims || []).forEach(v => {
    v.rescueStatus = isStrict ? "en_zone" : "en_securite";
    ensureIntVictimRescueState(v, !isStrict);
  });

  const pending = [];
  for (let i = initCount; i < patients.length; i++) {
    const P = patients[i] || {};
    pending.push({
      name: P.name || "",
      age: P.age || "",
      sex: P.sex || "",
      conscious: P.conscious !== undefined ? P.conscious : "",
      breathing: P.breathing !== undefined ? P.breathing : "",
      complaint: P.complaint || (it.truth ? it.truth.l : "Blessé à prendre en charge"),
      pzc: (typeof KW_PZC !== "undefined" && KW_PZC[kwId]) || "",
      rescueStatus: (isStrict || kwId === "avp_voie_rapide") ? "en_zone" : "en_securite"
    });
  }

  it.victimDiscovery = {
    pending,
    totalCount: (it.victims ? it.victims.length : 0) + pending.length,
    initialCount: it.victims ? it.victims.length : 0,
    wave: 1,
    nextAt: 0,
    lastWaveAt: Date.now(),
    done: pending.length === 0
  };
  return it.victimDiscovery;
}
window.initIntVictimDiscovery = initIntVictimDiscovery;

function maybeAskRescueForTrappedInt(it, u){
  if (!it || !u || it.askedRescueForTrapped) return false;
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  if (!INT_STRICT_RESCUE_KWS.has(kwId)) return false;
  const units = Array.isArray(it.units) ? it.units : [];
  const isSea = isMaritimeInt(it);
  const hasFireOrSpec = units.some(x => x && x.phase !== "back" && x.status !== 2 && INT_PRIMARY_SEARCH_TYPES.includes(x.t) && (!isSea || isMaritimeRescueCarrier(x)));
  if (hasFireOrSpec) return false;
  it.askedRescueForTrapped = true;
  const needType = isSea ? (kwId === "embarcation_derive_lac" ? "BLS" : "SNSM") : (kwId === "noyade" ? "SAV" : (kwId === "chute_falaise" ? "GRIMP" : "FPT"));
  const msg = isSea
    ? "Victimes encore en mer / sur l'eau : demandons un moyen nautique de sauvetage (" + needType + ") pour récupération et débarquement au quai !"
    : (kwId === "noyade"
      ? "Victime encore dans l'eau / zone périlleuse : demandons un renfort plongeurs SAV pour extraction et mise en sécurité avant évacuation !"
      : (kwId === "chute_falaise"
        ? "Victime en milieu périlleux inaccessible : demandons un renfort GRIMP pour extraction et mise en sécurité avant évacuation !"
        : "Victimes piégées ou en zone dangereuse : demandons un renfort pompiers (" + needType + ") pour recherches, dégagement et mise en sécurité avant prise en charge sanitaire !"));
  addIntLog(it, u.name + " : " + msg, "🚒");
  logEv("⚠️ #" + it.id + " : " + msg, "warn", "p1");
  if (!u.talk) {
    u.talk = { text: msg, ask: { [needType]: 1 }, at: Date.now() };
    recordReinforcementRequest(it, { [needType]: 1 });
    if (typeof say === "function") say(u, msg);
  }
  if (typeof emit === "function") emit();
  return true;
}

function tickIntVictimRescuesAndDiscovery(it, now){
  if (!it || it.closed || it.isSecondary || it.isEnquete || it.isCrise) return false;
  now = now || Date.now();
  const units = Array.isArray(it.units) ? it.units : [];
  const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
  const isSeaInt = isMaritimeInt(it);
  const isStrict = INT_STRICT_RESCUE_KWS.has(kwId) || isSeaInt;

  if (!it.victimDiscovery && !INT_SEARCH_DISCOVERY_KWS.has(kwId) && !isStrict) {
    units.forEach(clearUnitIntRescueFields);
    return false;
  }

  const sceneUnits = units.filter(u => u && u.phase === "scene" && u.mission === it);
  let rescueUnits = sceneUnits.filter(u => !u.hold && INT_PRIMARY_SEARCH_TYPES.includes(u.t) && intVictimRescueCap(u.t) > 0 && (!isSeaInt || isMaritimeRescueCarrier(u)))
    .sort((a, b) => (INT_PRIORITY_RESCUE_TYPES.includes(b.t) ? 1 : 0) - (INT_PRIORITY_RESCUE_TYPES.includes(a.t) ? 1 : 0));

  if (!isStrict && !isSeaInt && rescueUnits.length === 0) {
    rescueUnits = sceneUnits.filter(u => !u.hold && isTransportUnit(u));
  }

  const unitMap = new Map(rescueUnits.map(u => [u.id, u]));
  const shuttleMap = new Map(units.filter(u => u && u.mission === it && (u.phase === "int_maritime_to_shore" || u.phase === "scene") && isMaritimeRescueCarrier(u)).map(u => [u.id, u]));
  let changed = false;
  let completedNow = 0;

  if (Array.isArray(it.victims)) {
    it.victims.forEach(v => {
      if (isSeaInt && v && (!v.status || v.status === "sur_place") && v.atSea === undefined && v.rescueStatus !== "en_securite") {
        v.atSea = true;
      }
      ensureIntVictimRescueState(v, !isStrict);
      if (v.rescueStatus === "abord_navire" || v.rescueStatus === "en_navette_mer") {
        const cu = v.rescueUnitId ? shuttleMap.get(v.rescueUnitId) : null;
        if (!cu) {
          v.atSea = isSeaInt;
          v.rescueStatus = "en_zone";
          v.rescueUnitId = null;
          v.rescueUnitName = "";
          changed = true;
        }
        return;
      }
      if (v.rescueStatus !== "en_securisation") return;
      const ru = v.rescueUnitId ? unitMap.get(v.rescueUnitId) : null;
      if (!ru) {
        v.rescueStatus = "en_zone";
        v.rescueStartedAt = 0;
        v.rescueEndAt = 0;
        v.rescueUnitId = null;
        v.rescueUnitName = "";
        changed = true;
        return;
      }
      if (now >= (v.rescueEndAt || 0)) {
        if (v.atSea && isMaritimeRescueCarrier(ru)) {
          v.rescueStatus = "abord_navire";
          v.rescueEndAt = now;
        } else {
          v.atSea = false;
          v.rescueStatus = "en_securite";
          v.rescueEndAt = now;
        }
        completedNow++;
        changed = true;
      }
    });
  }

  const disc = it.victimDiscovery;
  if (disc && !disc.done && Array.isArray(disc.pending) && disc.pending.length > 0) {
    const canSearch = isStrict
      ? sceneUnits.some(u => INT_PRIMARY_SEARCH_TYPES.includes(u.t))
      : (rescueUnits.length > 0 || sceneUnits.length > 0);
    if (canSearch) {
      const waveMs = intDiscoveryWaveMs(it);
      if (!disc.nextAt) {
        disc.nextAt = now + waveMs;
        changed = true;
      } else if (now >= disc.nextAt) {
        const cyno = sceneUnits.filter(u => u.t === "CYNO" || u.t === "CYNOFDO");
        const searchFire = sceneUnits.filter(u => INT_PRIMARY_SEARCH_TYPES.includes(u.t));
        const scout = cyno[0] || searchFire[0] || rescueUnits[0] || sceneUnits[0];
        const batchSize = (disc.pending.length >= 6 && (searchFire.length >= 2 || cyno.length >= 1)) ? 2 : 1;
        const added = [];
        for (let i = 0; i < batchSize && disc.pending.length > 0; i++) {
          const P = disc.pending.shift();
          const vRec = buildIntVictimRecord(it, P, (it.victims.length ? Math.max(...it.victims.map(v => v.id)) + 1 : 1));
          it.victims.push(vRec);
          added.push(vRec);
        }
        disc.wave = (disc.wave || 1) + 1;
        disc.lastWaveAt = now;
        disc.done = disc.pending.length === 0;
        disc.nextAt = disc.done ? 0 : (now + waveMs);
        if (added.length > 0) {
          changed = true;
          const totalNow = it.victims.length;
          const scoutName = scout ? scout.name : "Secours sur place";
          addIntLog(it, `🔍 Reconnaissance (${scoutName}) : +${added.length} victime(s) localisée(s) (${totalNow} recensée(s)${disc.done ? " — recherches terminées" : " — fouille en cours"})`, "🔍");
          logEv(`🔍 #${it.id} (${scoutName}) : +${added.length} victime(s) découverte(s) (${totalNow} recensée(s))`, "warn", "p1");
          if (scout && typeof say === "function") {
            say(scout, `Reconnaissance : +${added.length} nouvelle(s) victime(s) découverte(s), bilan à ${totalNow} victime(s).`, "in");
          }
          if (typeof refreshAutoPriority === "function") refreshAutoPriority(it, false);
        }
      }
    }
  }

  if (rescueUnits.length > 0 && Array.isArray(it.victims)) {
    const loadMap = new Map();
    rescueUnits.forEach(u => loadMap.set(u.id, []));
    it.victims.forEach(v => {
      if (v.rescueStatus === "en_securisation" && v.rescueUnitId && loadMap.has(v.rescueUnitId)) {
        loadMap.get(v.rescueUnitId).push(v);
      }
    });
    const pendingRescue = it.victims.filter(v => v.rescueStatus === "en_zone" && (!v.status || v.status === "sur_place"));
    for (const u of rescueUnits) {
      const cap = Math.max(1, intVictimRescueCap(u.t));
      const list = loadMap.get(u.id);
      while (list.length < cap && pendingRescue.length > 0) {
        const v = pendingRescue.shift();
        const dur = intVictimRescueMs(u.t, it);
        v.rescueStatus = "en_securisation";
        v.rescueStartedAt = now;
        v.rescueEndAt = now + dur;
        v.rescueUnitId = u.id;
        v.rescueUnitName = u.name;
        list.push(v);
        changed = true;
      }
    }
    units.forEach(u => {
      const list = loadMap.get(u.id);
      if (list && list.length > 0) {
        const cur = list.slice().sort((a, b) => a.rescueEndAt - b.rescueEndAt)[0];
        u.intRescueVictimId = cur.id;
        u.intRescueVictimName = cur.name || ("Victime #" + cur.id);
        if (list.length > 1) u.intRescueVictimName += ` (+${list.length - 1})`;
        u.intRescueStartedAt = cur.rescueStartedAt;
        u.intRescueEndAt = cur.rescueEndAt;
      } else {
        clearUnitIntRescueFields(u);
      }
    });
  } else {
    units.forEach(clearUnitIntRescueFields);
  }

  if (completedNow > 0 && Array.isArray(it.victims)) {
    if (isSeaInt) {
      const aboardCnt = it.victims.filter(v => v.rescueStatus === "abord_navire").length;
      const landedCnt = it.victims.filter(v => !v.atSea && isIntVictimSecured(v)).length;
      addIntLog(it, `🛟 ${completedNow} victime(s) repêchée(s) à bord pour débarquement côtier (${aboardCnt} à bord · ${landedCnt} à terre)`, "⛵");
    } else {
      const secCount = it.victims.filter(isIntVictimSecured).length;
      const remUnsec = it.victims.length - secCount;
      addIntLog(it, `🚒 ${completedNow} victime(s) extraite(s) et mise(s) en sécurité (${secCount}/${it.victims.length} en sécurité${remUnsec ? ` · ${remUnsec} encore en zone` : ""})`, "🟢");
    }
  }
  return changed;
}
window.tickIntVictimRescuesAndDiscovery = tickIntVictimRescuesAndDiscovery;

function removeVictimFromInt(it, victimId){
  if (!it.victims || it.victims.length <= 1) return false;
  const idx = it.victims.findIndex(v => v.id === victimId);
  if (idx !== -1) {
    const v = it.victims[idx];
    if (v.transportUnitId) {
      const u = G.units.find(x => x.id === v.transportUnitId);
      if (u) u.transportVictimId = null;
    }
    it.victims.splice(idx, 1);
    logEv("Victime #" + victimId + " retirée du dossier #" + it.id);
    emit();
    return true;
  }
  return false;
}

// Engin engageable : en caserne, ou disponible radio sur le chemin du retour (redéploiement possible)
function unitFree(u){
  return !!u && !u.brokenDown && (u.status === 1 || u.status === 2) && (!u.mission || u.phase === "back" || (u.mission && u.mission.closed));
}
window.unitFree = unitFree;

function resetUnitMissionState(u){
  if (!u) return;
  u.route = null;
  u.kmRoute = 0;
  u.durationSec = 0;
  u.hold = false;
  u.talk = null;
  u.reportAt = 0;
  u.releasedByCta = false;
  u.perimLogged = false;
  u.holdLoggedFor = null;
  u.expertStage = null;
  u.expertActionLabel = null;
  u.expertEscort = false;
  u.expertReportedOnce = false;
  u._pendingExpertReport = 0;
  u.transportLogged = false;
  u.medicalized = false;
  u.waitReminded = false;
  u.lastWaitReminder = 0;
  u.waitingFor = null;
  u.waitingForReinforcement = false;
  u.smurAskedVector = false;
  u.smurWaitLogged = false;
  u._reinfFor = null;
  u.lastHospName = null;
  u.transportVictimId = null;
  u.smurRelay = false;
  u._cmdDurationFactor = 1;
  u._sameTypeDurationFactor = 1;
  u.smurExamDone = false;
  u.smurRequested = false;
  u.smurDenied = false;
  u._expertTacticalRewarded = false;
  u.asStepsDone = [];
  u.asCurrentActionId = null;
  u.fireAttacking = false;
  u.fireSupplying = false;
  u._returningFromRefill = false;
  u.refillStationName = null;
  u.refillStationPos = null;
  u.refillStartedAt = 0;
  u.refillDur = 0;
  u._resumeAttackActionId = null;
  u._resumeAttackLabel = null;
  u.criseShuttleVictimIds = [];
  u.intShuttleVictimIds = [];
  u.waitingForShoreVictim = false;
  u.towingVehicle = false;
  u.garageDestName = "";
  u.garageDestPos = null;
  u.garageDur = 0;
  u.towingVessel = false;
  u.towPortName = "";
  u.towPortPos = null;
  u.portDur = 0;
  u._hospLoadId = null;
  u.hosp = null;
  u.hostileWaiting = false;
  u._isPfImlTransport = false;
  u._imlDestName = null;
  u._baseSceneDur = 0;
  u._pendingExpertReport = 0;
  u.criseExamVictimId = null;
  u.criseExamVictimName = "";
  u.criseExamStartedAt = 0;
  u.criseExamEndAt = 0;
  u.criseRescueVictimId = null;
  u.criseRescueVictimName = "";
  u.criseRescueStartedAt = 0;
  u.criseRescueEndAt = 0;
  u.pairedCarrierId = null;
  u.carryingUnitId = null;
  u.attelageOk = false;
  clearUnitIntRescueFields(u);
}

function engage(it, u, opts){
  if (it && it._geoTimer && typeof syncInterventionLocation === "function") {
    clearTimeout(it._geoTimer);
    it._geoTimer = null;
    syncInterventionLocation(it, { fromTyping: false });
  }
  let p = locOf(it);
  if (!p || !u || (u.status !== 2 && u.status !== 1) || u.brokenDown) return false;
  if (typeof canMaritimeUnitReach === "function") {
    const marCheck = canMaritimeUnitReach(u, it, p);
    if (!marCheck.ok) {
      if (typeof logEv === "function") logEv("⚓ " + u.name + " : " + marCheck.reason, "warn");
      return false;
    }
  }
  const fromReturn = u.phase === "back";
  let shoreRoutedName = "";
  if (isMaritimeInt(it) && !isMaritimeUnit(u) && !isAirUnit(u)) {
    const shore = resolveIntShorePoint(it);
    if (shore && Array.isArray(shore.pos)) {
      p = shore.pos.slice();
      shoreRoutedName = shore.name || "Quai côtier";
    }
  }
  const d = km(u.pos, p);
  if (u.mission && u.mission.isEnquete && !u.mission.enqDone && typeof onEnqUnitCanceled === "function") onEnqUnitCanceled(u);
  if (u.mission && u.mission.isCrise && !u.mission.criseDone && typeof onCriseUnitCanceled === "function") onCriseUnitCanceled(u);
  if (fromReturn && u.mission && u.mission !== it && !u.mission.isEnquete && !u.mission.isCrise) addIntLog(u.mission, u.name + " redéployé sur une autre intervention pendant son retour", "🔁");
  resetUnitMissionState(u);
  u.mission = it;
  u.from = u.pos.slice();
  u.to = p;
  u.phase = "alert";
  u.status = "A";
  // équipage déjà à bord (retour en cours) : départ quasi immédiat
  const alertSec = fromReturn ? 8 : getAlertDelaySec(u);
  u.alertDur = alertSec * 1000;
  u.alertUntil = Date.now() + u.alertDur;
  u.legStart = u.alertUntil;
  const minLegSec = minLegSecForDist(d);
  u.legDur = Math.max(minLegSec * 1000, etaSec(d, u, true) * 1000);
  u.shownStatus = undefined;
  u._lastStatus = "A";
  u._engagedAt = Date.now();
  if (window.routeHook && !isAirUnit(u)) routeHook(u);
  if (shoreRoutedName) {
    addIntLog(it, `📍 ${u.name} engagé vers le point de débarquement côtier (${shoreRoutedName})`, "⛵");
  }
  const missBefore = computeMissingReinforcements(it);
  for (const reqT of Object.keys(missBefore)) {
    if (u.t !== reqT && unitMatchesNeedType(u, reqT)) {
      u._reinfFor = reqT;
      break;
    }
  }
  if (!it.units.includes(u)) it.units.push(u);
  if (!(opts && opts._asPaired) && typeof asTryAttachCarrierOrTractor === "function") {
    asTryAttachCarrierOrTractor(u, it);
  }
  // Si un vecteur sanitaire/médical est engagé sur une intervention de violences ou après demande de renfort médical, garantir une victime réelle
  if (!it.isSecondary && !it.isEnquete && !it.isCrise && (isTransportUnit(u) || isMedicalUnit(u))) {
    const kwIdEng = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
    if ((!it.victims || it.victims.length === 0) && (it._medicalReinfRequested || VIOLENCE_VICTIM_KWS.has(kwIdEng))) {
      ensureMedicalVictimOnInt(it, { reason: "engage" });
    }
    if (isMedicalUnit(u)) {
      u.smurExamDone = false;
    }
  }
  // Si cet engagement manuel couvre une demande radio de renfort en attente, valider automatiquement l'attente
  const missAfter = computeMissingReinforcements(it);
  (it.units || []).forEach(w => {
    if (w.id !== u.id && w.talk && w.talk.ask && !w.talk.discoveredVictim) {
      const matchedReq = Object.keys(w.talk.ask).find(rt => unitMatchesNeedType(u, rt));
      if (matchedReq && Object.keys(w.talk.ask).every(rt => !(missAfter[rt] > 0))) {
        w.talk = null;
        w.waitingFor = matchedReq;
        w.waitingForReinforcement = true;
        if (SMUR_REINF_TYPES.has(matchedReq) || isMedicalUnit(u)) {
          w.smurRequested = true;
          w.smurDenied = false;
          it._smurRequested = true;
        }
        if (typeof say === "function") say(w, "Reçu, renfort engagé : " + u.name + ". En attente de jonction sur les lieux.", "out");
      }
    }
  });
  if (it.state === "open") it.state = "engaged";
  addIntLog(it, "Alerte départ transmise à " + u.name + " (" + u.st + ") · départ dans " + fmtMinSec(alertSec), "🚨");
  logEv(u.name + " alerté · départ dans " + fmtMinSec(alertSec) + " (" + (it.fiche.commune || "?") + ")", "");
  say(u, "Alerte reçue, équipage au rassemblement (" + fmtMinSec(alertSec) + ")");
  emit();
  return true;
}

// Helper centralisé de détachement propre d'un engin (lits hôpitaux, victimes en transport, secours/crise/enquête)
function detachUnitFromMission(u, opts){
  if (!u) return;
  opts = opts || {};
  const it = u.mission;
  const wasToHosp = u.phase === "toHosp";

  // 1. Libération éventuelle d'une victime réservée ou en cours de transport + lit hospitalier
  let releasedHospId = u._hospLoadId || (u.hosp && u.hosp.id) || null;
  if (it && it.isCrise && !releasedHospId && typeof findCrise === "function") {
    const crObj = findCrise(it.criseId || it.id);
    if (crObj && Array.isArray(crObj.victims)) {
      const cv = crObj.victims.find(v => v && (v.id === u.transportVictimId || v.id === it.victimId || v.transportUnitId === u.id));
      if (cv && cv.hospitalId) releasedHospId = cv.hospitalId;
    }
  }
  if (it && Array.isArray(it.victims)) {
    it.victims.forEach(v => {
      if (!v) return;
      if (v.id === u.transportVictimId || v.transportUnitId === u.id) {
        if (!releasedHospId && v.hospitalId) releasedHospId = v.hospitalId;
        if (v.status === "en_transport") v.status = "sur_place";
        if (v.transportUnitId === u.id) v.transportUnitId = null;
        if ((u.t === "PF" || u._isPfImlTransport) && u.phase === "toHosp" && v.status === "decede") {
          v.imlTransported = false;
        }
      }
    });
  }
  if (wasToHosp && it && !releasedHospId && it.hospital && it.hospital.id) {
    releasedHospId = it.hospital.id;
  }
  if (wasToHosp && releasedHospId && typeof G !== "undefined" && Array.isArray(G.hosp)) {
    const gh = G.hosp.find(x => x.id === releasedHospId);
    if (gh && gh.load > 0) gh.load = Math.max(0, gh.load - 1);
  }
  u._hospLoadId = null;
  // 2. Libération éventuelle d'une victime en cours de sécurisation / navette maritime ou d'un véhicule remorqué
  if (typeof clearUnitIntRescueFields === "function") clearUnitIntRescueFields(u);
  if (it && Array.isArray(it.victims)) {
    const shuttleIds = new Set((u.intShuttleVictimIds || []).map(Number));
    const seaFlag = isMaritimeInt(it);
    it.victims.forEach(v => {
      if (!v) return;
      if ((v.rescueUnitId === u.id && ["en_securisation", "abord_navire", "en_navette_mer"].includes(v.rescueStatus)) || (shuttleIds.size > 0 && shuttleIds.has(Number(v.id)))) {
        v.atSea = seaFlag;
        v.rescueStatus = "en_zone";
        v.rescueUnitId = null;
        v.rescueUnitName = "";
        v.rescueStartedAt = 0;
        v.rescueEndAt = 0;
      }
    });
  }
  if ((u.phase === "toGarage" || (u.towingVehicle && u.phase !== "atGarage")) && it && !it.closed && typeof it.damagedVehiclesLeft === "number") {
    it.damagedVehiclesLeft = Math.min(it.damagedVehiclesTotal || 9, it.damagedVehiclesLeft + 1);
    it.damagedVehiclesTowed = Math.max(0, (it.damagedVehiclesTowed || 1) - 1);
    u.towingVehicle = false;
  }
  if ((u.phase === "int_maritime_tow_port" || (u.towingVessel && u.phase !== "atPort")) && it && !it.closed && typeof it.distressedVesselsLeft === "number") {
    it.distressedVesselsLeft = Math.min(it.distressedVesselsTotal || 9, it.distressedVesselsLeft + 1);
    it.distressedVesselsTowed = Math.max(0, (it.distressedVesselsTowed || 1) - 1);
    u.towingVessel = false;
  }
  // 3. Détacher de l'intervention / mission secondaire / enquête / crise
  if (!opts.keepInIntUnits && it && Array.isArray(it.units)) {
    it.units = it.units.filter(x => x.id !== u.id);
    if (opts.logCancel) addIntLog(it, "Engagement de " + u.name + " annulé par la régulation", "↩");
  }
  if (it && it.isSecondary && it.req && it.req.status !== "done") {
    if (typeof detachUnitFromSecondaryReq === "function") {
      detachUnitFromSecondaryReq(u, it.req);
    } else {
      it.req.status = "pending";
      it.req.assignedUnit = null;
    }
  }
  if (it && it.isEnquete && !it.enqDone && !opts.skipHooks && typeof onEnqUnitCanceled === "function") {
    onEnqUnitCanceled(u);
  }
  if (it && it.isCrise && !it.criseDone && !opts.skipHooks && typeof onCriseUnitCanceled === "function") {
    onCriseUnitCanceled(u);
  }
  if (!opts.skipCarrierRelease && typeof asReleasePairedCarrier === "function") {
    asReleasePairedCarrier(u);
  }
  if (it && !it.closed && isMedicalUnit(u)) {
    const anyOtherMed = (it.units || []).some(x => x && x.id !== u.id && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.phase !== "back" && x.status !== 2);
    if (!anyOtherMed) {
      it._smurRequested = false;
      const anyOpenSmurAsk = (it.units || []).some(w => w && w.id !== u.id && w.talk && w.talk.ask && (w.talk.ask.SMUR || w.talk.ask.UMH || w.talk.ask.HELISMUR));
      if (!anyOpenSmurAsk) {
        if (it.requestedReinforcements) delete it.requestedReinforcements.SMUR;
        if (it.reinfBase) delete it.reinfBase.SMUR;
      }
      (it.units || []).forEach(w => {
        if (w && w.id !== u.id && w.waitingFor === "SMUR" && !(w.talk && w.talk.ask && (w.talk.ask.SMUR || w.talk.ask.UMH || w.talk.ask.HELISMUR))) {
          w.waitingFor = null;
          w.waitingForReinforcement = false;
          w.smurRequested = false;
        }
      });
    }
  }

  // 4. Nettoyage complet de tous les états de mission de l'engin
  u.mission = null;
  u.hosp = null;
  resetUnitMissionState(u);
  u.hostileWaiting = false;
  u.criseExamVictimId = null;
  u.criseExamVictimName = "";
  u.criseExamStartedAt = 0;
  u.criseExamEndAt = 0;
  u.criseRescueVictimId = null;
  u.criseRescueVictimName = "";
  u.criseRescueStartedAt = 0;
  u.criseRescueEndAt = 0;
}
window.detachUnitFromMission = detachUnitFromMission;

function cancelUnitEngagement(unitId){
  const u = G.units.find(x => x.id === unitId);
  if (!u) return false;
  if (u.status === 2 && !u.mission && !u.phase) return false;
  if (u.phase === "back") return false;
  const it = u.mission;

  if (u.phase === "scene" && it && !it.closed && !it.isSecondary && !it.isEnquete && !it.isCrise) {
    const holdWhy = getSceneHoldReason(it, u, { forRecall: true });
    if (holdWhy) {
      say(u, "Négatif CTA, impossible de quitter les lieux : " + holdWhy + ".");
      if (it.timeline) addIntLog(it, "⛔ Rappel refusé pour " + u.name + " : " + holdWhy + " (au moins un véhicule maintenu sur place)", "🛡️");
      logEv("⛔ " + u.name + " maintenu sur place : " + holdWhy, "warn");
      emit();
      return false;
    }
  }

  const prevPhase = u.phase;
  detachUnitFromMission(u, { logCancel: true });

  const targetHome = (u.homePos || (COMMUNES[u.st] || [49.1829, -0.3707])).slice();

  if (prevPhase === "alert") {
    // Si l'engin n'a pas encore quitté la caserne (statut alerte), retour immédiat en statut 2 disponible
    u.phase = null;
    u.status = 2;
    u.to = null;
    u.route = null;
    u.pos = targetHome.slice();
    u._lastStatus = 2;
    say(u, "Ordre d'annulation reçu : départ annulé, disponible en caserne.");
    logEv("Engagement de " + u.name + " annulé (reste disponible en caserne)", "mut");
  } else {
    // Si l'engin est en route (statut 3), sur les lieux (statut 4) ou en transport (statut 7), ordonner le retour caserne immédiat (statut 1)
    setLeg(u, targetHome, 1, "back");
    say(u, "Ordre de rappel reçu, retour immédiat en caserne.");
    logEv("Rappel immédiat de " + u.name + " (retour caserne)", "mut");
  }
  emit();
  return true;
}
window.cancelUnitEngagement = cancelUnitEngagement;

function setLeg(u, to, status, phase){
  u.from = u.pos.slice();
  u.to = to;
  u.legStart = Date.now();
  const dKm = km(u.from, to);
  const minSec = dKm > 0.5 ? 15 : 5;
  u.legDur = Math.max(minSec * 1000, etaSec(dKm, u, phase !== "back") * 1000);
  u.status = status;
  u.phase = phase;
  u.route = null;
  u.durationSec = null;
  if (window.routeHook) routeHook(u);
}

function returnToCaserne(u, opts){
  const home = (u.homePos && Array.isArray(u.homePos)) ? u.homePos.slice() : (COMMUNES[u.st] ? COMMUNES[u.st].slice() : u.pos);
  if (!(opts && opts.skipCarrierRelease) && typeof asReleasePairedCarrier === "function") {
    asReleasePairedCarrier(u);
  }
  resetUnitMissionState(u);
  say(u, "Retour disponible en caserne");
  setLeg(u, home, 1, "back");
}

// ---------- Mode Expert & Semi-Automatique : Validation opérateur des actions véhicules ----------
function expertControlOn(target){
  if (target && typeof target === "object") {
    const it = (target.mission && typeof target.mission === "object") ? target.mission : target;
    if (it && typeof it.vehicleExpert === "boolean") return it.vehicleExpert;
    if (it && (it.gameMode === "expert" || it.gameMode === "semi")) return true;
    if (it && it.gameMode === "assiste") return false;
    if (it && typeof it.expert === "boolean") return it.expert;
    if (it && it.owner && typeof getCurrentUser === "function") {
      const meU = String(getCurrentUser() || "").trim().toLowerCase();
      const ow = String(it.owner || "").trim().toLowerCase();
      if (ow && meU && ow !== meU) return false;
    }
  }
  if (typeof isVehicleExpertMode === "function") return !!isVehicleExpertMode();
  return (typeof isExpertMode === "function" && isExpertMode()) || (typeof SET !== "undefined" && (SET.gameMode === "expert" || SET.gameMode === "semi"));
}
window.expertControlOn = expertControlOn;

function expertAutoArrivalOn(target){
  const it = (target && typeof target === "object" && target.mission && typeof target.mission === "object") ? target.mission : target;
  if (it && typeof it.vehicleExpert === "boolean") {
    return it.vehicleExpert ? !!it.expertAutoArrival : false;
  }
  if (it && typeof it.expert === "boolean") {
    return it.expert ? !!it.expertAutoArrival : false;
  }
  return typeof SET !== "undefined" && !!SET.expertAutoArrival;
}
window.expertAutoArrivalOn = expertAutoArrivalOn;

function isExpertTransportUnit(u){
  return isTransportUnit(u);
}
window.isExpertTransportUnit = isExpertTransportUnit;

function _expertFam(it){
  const id = it && ((it.truth && it.truth.id) || (it.fiche && it.fiche.kw)) || "";
  const kw = (typeof KW_BY_ID !== "undefined" && KW_BY_ID[id]) || {};
  const fam = (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[id]) || "";
  return {
    id,
    kw,
    fam,
    feu: fam === "feu" || /incendie|feu|cheminee|vegetation/.test(id),
    avp: id.indexOf("avp") === 0 || /route|autoroute/.test(id),
    fdo: !!kw.fdo || fam === "police"
  };
}

function buildExpertAction(u, kind, extra){
  const it = u.mission;
  const isSec = !!(it && it.isSecondary);
  const f = _expertFam(it);
  const t = u.t;
  const actions = [];
  let prompt = "";
  let shortStatus = "";
  let victim = (extra && extra.victim) || null;
  let preHosp = null;
  let hospChoices = [];

  if (isSec) {
    const isSos = !!(it.req && (it.req.type === "sos" || it.req.orig === it.req.dest));
    const secRd = (it.req && !isSos && typeof getSecReadiness === "function") ? getSecReadiness(it.req) : null;
    let secBlockReason = "";
    if (kind === "arrival") {
      shortStatus = "Sur place · attend ordre initial";
      if (isSos) {
        prompt = u.name + " arrivé à domicile (" + (it.req?.patient || "patient") + "). Quelle action effectuer ?";
        actions.push({ id: "work:consultation", label: "🩺 Réaliser la consultation", cls: "acc-green" });
        actions.push({ id: "release", label: "🔄 Annuler · Retour", cls: "mut" });
      } else {
        prompt = u.name + " arrivé sur le site de prise en charge (" + (it.req?.orig || "origine") + "). Quelle action ?";
        actions.push({ id: "work:transport_prep", label: "🛏 Préparer & installer le patient", cls: "acc-green" });
        if (!secRd || secRd.readyToDepart) {
          actions.push({ id: "secondary_go", label: "🚑 Départ direct vers " + (it.req?.dest || "destination"), cls: "acc" });
        } else {
          secBlockReason = secRd.waitReason;
        }
        actions.push({ id: "release", label: "🔄 Annuler · Retour", cls: "mut" });
      }
    } else {
      shortStatus = (secRd && !secRd.readyToDepart) ? "En attente du renfort sur place" : "Prise en charge terminée · attend suite";
      if (isSos) {
        prompt = u.name + " a terminé la consultation (" + (it.req?.patient || "patient") + "). Que faire ?";
        actions.push({ id: "release", label: "✅ Clôturer · Retour caserne", cls: "acc-green" });
        actions.push({ id: "work:continue", label: "🩺 Poursuivre consultation", cls: "" });
      } else {
        if (!secRd || secRd.readyToDepart) {
          prompt = u.name + " prêt pour le transport vers " + (it.req?.dest || "destination") + ". Confirmez-vous le départ ?";
          actions.push({ id: "secondary_go", label: "🚑 Partir vers " + (it.req?.dest || "destination"), cls: "acc-green" });
        } else {
          secBlockReason = secRd.waitReason;
          prompt = u.name + " sur place (" + (it.req?.orig || "origine") + ") — " + secRd.waitReason + ".";
        }
        actions.push({ id: "work:continue", label: "🛏 Prolonger préparation", cls: "" });
        actions.push({ id: "release", label: "🔄 Annuler · Retour", cls: "mut" });
      }
    }
    return { kind, prompt, shortStatus, actions, blockReason: secBlockReason || undefined, victimId: null, preHospId: null, hospChoices: [] };
  }

  if (kind === "hosp_done") {
    const lastH = u.lastHospName || "l'hôpital d'accueil";
    shortStatus = "Transmission urgences terminée · attend suite";
    prompt = u.name + " a terminé la transmission aux urgences et la désinfection (" + lastH + "). Que doit faire l'équipage ?";
    actions.push({ id: "release", label: "🔄 Retour disponible en caserne (Statut 1)", cls: "acc-green" });
    actions.push({ id: "standby", label: "⏸️ Rester en attente sur secteur hôpital", cls: "" });
    return { kind, prompt, shortStatus, actions, victimId: null, preHospId: null, hospChoices: [] };
  }

  // Enrichissement systématique avec les actions officielles Alertes Spéciales selon le véhicule, la situation et l'étape
  function mergeAsActionsIntoExpertMenu(baseActions, targetKind) {
    if (typeof buildContextualAsButtons !== "function") return baseActions;
    const asBtns = buildContextualAsButtons(u, it, targetKind, 4);
    const out = [];
    const seenLabels = new Set();
    const normL = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    const keepPriorityAs = baseActions.filter(a => a.id === "as:REANIMER" || a.id === "ask_smur");
    const keepRelease = baseActions.filter(a => a.id === "release" || a.id === "standby" || a.id.indexOf("evac:") === 0 || a.id.indexOf("victim:") === 0 || a.id === "escort" || a.id === "ask_vsav" || a.id === "crise_pma_standby");
    const keepLegacy = baseActions.filter(a => a.id && a.id.indexOf("work:") === 0);

    // Conserver en priorité absolue Réanimer (ACR) / demande SMUR, puis le 1er ordre historique, puis Alertes Spéciales !
    if (targetKind === "arrival") {
      keepPriorityAs.forEach(pa => {
        const k = normL(pa.label);
        if (!seenLabels.has(k)) { seenLabels.add(k); out.push(pa); }
      });
      if (keepLegacy.length) {
        const kl = normL(keepLegacy[0].label);
        if (!seenLabels.has(kl)) {
          seenLabels.add(kl);
          out.push(out.length === 0 ? keepLegacy[0] : Object.assign({}, keepLegacy[0], { cls: "" }));
        }
      }
      asBtns.forEach(ab => {
        const k = normL(ab.label);
        if (!seenLabels.has(k) && out.length < 5) {
          seenLabels.add(k);
          out.push(Object.assign({}, ab, { cls: out.length === 0 ? "acc-green" : "" }));
        }
      });
      keepLegacy.slice(1).forEach(la => {
        const k = normL(la.label);
        if (!seenLabels.has(k) && out.length < 5) { seenLabels.add(k); out.push(la); }
      });
    } else {
      // scene_done : si feu encore actif, prioriser les actions d'attaque / alimentation / réappro eau !
      const fireActive = !!(it && it.fire && !it.fire.extinguished);
      if (fireActive) {
        asBtns.forEach(ab => {
          const k = normL(ab.label);
          if (!seenLabels.has(k) && out.length < 4) {
            seenLabels.add(k);
            out.push(Object.assign({}, ab, { cls: out.length === 0 ? "acc-green" : "" }));
          }
        });
      }
      keepRelease.forEach(ra => {
        const k = normL(ra.label);
        if (!seenLabels.has(k)) {
          seenLabels.add(k);
          out.push(fireActive && ra.id === "release" ? Object.assign({}, ra, { cls: "mut" }) : ra);
        }
      });
      if (!fireActive) {
        asBtns.forEach(ab => {
          const k = normL(ab.label);
          if (!seenLabels.has(k) && out.length < 6) {
            seenLabels.add(k);
            out.push(Object.assign({}, ab, { cls: "" }));
          }
        });
      }
      keepLegacy.forEach(la => {
        const k = normL(la.label);
        if (!seenLabels.has(k) && out.length < 6) { seenLabels.add(k); out.push(la); }
      });
    }
    // Option manuelle de réapprovisionnement en eau si la citerne est entamée (< 65 %) et le feu brûle encore
    if (typeof initUnitWaterTank === "function") initUnitWaterTank(u);
    if (u.waterCap > 0 && u.waterLevel < u.waterCap * 0.65 && it && it.fire && !it.fire.extinguished) {
      out.push({ id: "refill_water", label: "💧 Recharger citerne (" + Math.round(u.waterLevel) + "/" + u.waterCap + " L)", cls: "acc" });
    }
    if (targetKind === "arrival") {
      keepRelease.forEach(ra => {
        const k = normL(ra.label);
        if (!seenLabels.has(k)) { seenLabels.add(k); out.push(ra); }
      });
    }
    return out;
  }

  if (kind === "arrival") {
    shortStatus = "Sur les lieux · attend ordre initial";
    const fireHint = (it && it.fire && !it.fire.extinguished)
      ? (" [🔥 Niveau " + it.fire.level + "/5 · " + it.fire.foyersActive + " foyer(s) · " + Math.round(it.fire.intensity) + " %]")
      : "";
    prompt = u.name + " (" + t + ") est arrivé sur les lieux" + fireHint + ". Quelle action doit-il entreprendre ?";
    if (isLandCareOrTransportUnit(u) && isLandUnitWaitingForSeaVictims(it, u)) {
      const shore = resolveIntShorePoint(it);
      const seaCnt = Array.isArray(it.victims) ? it.victims.filter(v => v && v.atSea && (!v.status || v.status === "sur_place")).length : 1;
      shortStatus = "Au quai · Attend débarquement victime";
      prompt = u.name + " est arrivé au point de débarquement (" + shore.name + "). " + (seaCnt > 1 ? ("Les " + seaCnt + " victimes sont encore en mer") : "La victime est encore en mer") + " : aucune prise en charge possible avant le débarquement à quai. Attendre la victime ?";
      actions.push({ id: "wait_shore_victim", label: "⛵ Attendre la victime au point de débarquement (" + shore.name + ")", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Sans objet · Retour caserne", cls: "mut" });
      return { kind, prompt, shortStatus, actions, isShoreWait: true, victimId: null, preHospId: null, hospChoices: [] };
    }
    if (t === "HELISMUR" || t === "DRAGON") {
      actions.push({ id: "work:bilan", label: t === "DRAGON" ? "🚁 Hélitreuillage / récupération & bilan" : "🚁 Posé & prise en charge médicale SMUR", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🔍 Reconnaissance aérienne de zone", cls: "" });
      actions.push({ id: "release", label: "🔄 Fin d'engagement · Retour base", cls: "mut" });
    } else if (t === "DRONE") {
      actions.push({ id: "work:drone_thermal", label: "🛸 Déployer le drone depuis le VCD (reconnaissance thermique)", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🗺️ Cartographie aérienne & guidage des équipes", cls: "" });
      actions.push({ id: "release", label: "🔄 Poser & ranger le drone dans le VCD · Retour caserne", cls: "mut" });
    } else if (t === "CANADAIR" || t === "DASH" || t === "HBE" || t === "ABE") {
      actions.push({ id: t === "DASH" ? "work:retardant_drop" : "work:water_drop", label: t === "DASH" ? "✈️ Largage 10 000 L de produit retardant" : (t === "HBE" ? "🚁 Largage Bambi Bucket de précision" : (t === "ABE" ? "✈️ Largage 3 100 L Air Tractor ABE" : "✈️ Largage 6 000 L d'eau sur front de flammes")), cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🔍 Passage reconnaissance aérienne feu", cls: "" });
      actions.push({ id: "release", label: "🔄 Fin de largage · Retour base aérienne", cls: "mut" });
    } else if (t === "ROBOT_SP" || t === "REX") {
      actions.push({ id: "work:robot_cannon", label: "🤖 Attaque canon téléopéré 2 500 L/min (zone dangereuse)", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "📡 Reconnaissance caméra thermique embarquée", cls: "" });
      actions.push({ id: "release", label: "🔄 Repli robot · Retour caserne", cls: "mut" });
    } else if (t === "BEA" || t === "MAH") {
      actions.push({ id: "work:bea_rescue", label: t === "MAH" ? "🪜 Déployer rampe d'évacuation aéronef MAH" : "🏗️ Déployer le Bras Élévateur 32 m (sauvetage / attaque)", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🔍 Reconnaissance grande hauteur", cls: "" });
      actions.push({ id: "release", label: "🔄 Repli · Retour caserne", cls: "mut" });
    } else if (t === "MPR" || t === "DA" || t === "FDGP" || t === "CE_DEV" || t === "CCGC" || t === "CE_CI" || t === "CCFS13") {
      actions.push({ id: "work:water_supply", label: "💧 Établir alimentation hydraulique grande capacité / longue distance", cls: "acc-green" });
      actions.push({ id: "work:pumping", label: "🌊 Pompage & épuisement haut débit", cls: "" });
      actions.push({ id: "release", label: "🔄 Remballer · Retour caserne", cls: "mut" });
    } else if (t === "R_VEN" || t === "VARE" || t === "CE_REV") {
      actions.push({ id: "work:lighting_ari", label: "💡 Éclairage chantier, désenfumage & recharge ARI", cls: "acc-green" });
      actions.push({ id: "work:ventilation", label: "💨 Ventilation grand débit & surpression", cls: "" });
      actions.push({ id: "release", label: "🔄 Repli · Retour caserne", cls: "mut" });
    } else if (t === "EMB" || t === "CE_EMB" || t === "VPL" || t === "VSN" || t === "VIS") {
      actions.push({ id: "work:water_boat", label: "🚤 Mettre à l'eau embarcation & sauvetage / recherche nautique", cls: "acc-green" });
      actions.push({ id: "work:water", label: "🤿 Engager plongeurs / recherche subaquatique", cls: "" });
      actions.push({ id: "release", label: "🔄 Relevage · Retour", cls: "mut" });
    } else if (t === "CE_EMUL" || t === "R_LC" || t === "VIM" || t === "VIML") {
      actions.push({ id: "work:foam_attack", label: "🫧 Attaque canon mousse grande puissance (hydrocarbures / piste)", cls: "acc-green" });
      actions.push({ id: "work:water_supply", label: "🚒 Refroidissement cuves & protection structures", cls: "" });
      actions.push({ id: "release", label: "🔄 Repli · Retour caserne", cls: "mut" });
    } else if (t === "CMIC" || t === "CE_RCH" || t === "CE_RAD" || t === "VIRT" || t === "VDIP" || t === "CE_LP") {
      actions.push({ id: "work:nrbc_decon", label: t === "CE_LP" ? "🛢️ Déployer barrages flottants & dépollution hydrocarbures" : "☣️ Détection NRBC/Rad, prélèvements & décontamination", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🚧 Établir zone d'exclusion technologique", cls: "" });
      actions.push({ id: "release", label: "🔄 Fin mission NRBC · Retour caserne", cls: "mut" });
    } else if (t === "CE_SD" || t === "FSD" || t === "CE_SR" || t === "R_SR" || t === "VSRS" || t === "VSRL") {
      actions.push({ id: "work:usar_shoring", label: "🧱 Étaiement, désincarcération lourde & dégagement USAR", cls: "acc-green" });
      actions.push({ id: "work:extrication", label: "🔧 Calage & extraction victimes piégées", cls: "" });
      actions.push({ id: "release", label: "🔄 Repli · Retour caserne", cls: "mut" });
    } else if (t === "CE_NOVI" || t === "R_SSE" || t === "PLSSE" || t === "VSSE" || t === "VNOVI") {
      actions.push({ id: "work:pma_setup", label: "⛺ Déployer PMA, lots PSM Plan Blanc & triage collectif", cls: "acc-green" });
      actions.push({ id: "work:command", label: "📋 Soutien sanitaire & oxygénothérapie de masse", cls: "" });
      actions.push({ id: "release", label: "🔄 Reconditionner lots · Retour", cls: "mut" });
    } else if (t === "COGEFFO" || t === "CE_COGEFFO" || t === "VFT" || t === "TRACTO" || t === "UFR") {
      actions.push({ id: "work:retardant_drop", label: t === "UFR" ? "🧪 Alimenter engins FDF en produit retardant" : "🌲 Ouvrir pare-feu / contre-feu tactique anti-propagation", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🔍 Reconnaissance lisière forestière", cls: "" });
      actions.push({ id: "release", label: "🔄 Fin chantier FDF · Retour", cls: "mut" });
    } else if (t === "CE_PC" || t === "VLCC" || t === "VLCG" || t === "VLCM" || t === "VSAT" || t === "R_SAT" || t === "VCT" || t === "VBC" || t === "CG" || t === "CO" || t === "CU") {
      actions.push({ id: "work:command", label: "📡 Installer PC Tactique / Liaison satellite & coordonner le dispositif", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🗺️ Point de situation CODIS / Préfecture", cls: "" });
      actions.push({ id: "release", label: "🔄 Lever PC · Retour", cls: "mut" });
    } else if (t === "PVP" || t === "VAAT" || t === "VA_INT" || t === "VR" || t === "R_BP") {
      actions.push({ id: "work:riot_control", label: "🛡️ Déployer dispositif tactique / barriérage & reprise de terrain", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🔒 Sécurisation blindée du périmètre", cls: "" });
      actions.push({ id: "release", label: "🔄 Lever dispositif · Retour", cls: "mut" });
    } else if (t === "ERIS") {
      actions.push({ id: "work:riot_control", label: "🛡️ Engagement tactique ERIS · Maîtrise troubles & sécurisation", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🔒 Bouclage quartiers & fouille sécuritaire", cls: "" });
      actions.push({ id: "release", label: "🔄 Lever dispositif ERIS · Retour", cls: "mut" });
    } else if (t === "TP_PEN") {
      actions.push({ id: "work:investigate", label: "🚐 Prise en charge sécurisée & transfèrement pénitentiaire", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🛡️ Appui sécurisation convoi / périmètre", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour pôle pénitentiaire", cls: "mut" });
    } else if (t === "BAC") {
      actions.push({ id: "work:arrest", label: "⚡ Intervention rapide BAC & interpellation flagrant délit", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🛡️ Bouclage périmètre & sécurisation témoins", cls: "" });
      actions.push({ id: "release", label: "🔄 Fin mission BAC · Retour patrouille", cls: "mut" });
    } else if (isExpertTransportUnit(u)) {
      const smurRelay = !getSmurWaitReason(it, u) && !!(u.smurRelay || (typeof hasSmurMedicalBilanOnScene === "function" && hasSmurMedicalBilanOnScene(it, u)));
      if (it && it.isCrise && smurRelay) {
        u.smurRelay = true;
        u.medicalized = true;
        const cData = (typeof window !== "undefined" && typeof window.getCriseTransportPromptData === "function")
          ? window.getCriseTransportPromptData(it.criseId, u.id)
          : null;
        if (cData && cData.victim) {
          victim = cData.victim;
          preHosp = cData.preHosp;
          hospChoices = cData.hospChoices || [];
          shortStatus = "Relais PMA/SMUR · demande transport";
          prompt = u.name + " arrivé auprès du " + cData.pmaName + " : bilan médical déjà réalisé pour " + victim.name + " (" + victim.triage + "). Demandons destination hospitalière pour transport direct.";
          if (preHosp) {
            actions.push({ id: "evac:" + preHosp.id, label: "🚑 Évacuer " + victim.name + " (" + victim.triage + ") ➔ " + preHosp.n + (preHosp.d ? " (" + preHosp.d + " km)" : ""), cls: "acc-green" });
          }
          actions.push({ id: "crise_pma_standby", label: "🏥 Intégrer la noria PMA (prêt au transport)", cls: preHosp ? "" : "acc-green" });
          actions.push({ id: "release", label: "🔄 Annuler · Retour caserne", cls: "mut" });
          return { kind, prompt, shortStatus, actions, victimId: victim.id, preHospId: preHosp ? preHosp.id : null, hospChoices };
        }
        const pmaName = (cData && cData.pmaName) ? cData.pmaName : "PC Médical / SMUR";
        shortStatus = "Relais PMA/SMUR · prêt au transport";
        prompt = u.name + " arrivé auprès du " + pmaName + " (bilan médical pris en charge par le SMUR/PMA). Positionner en attente d'évacuation directe au PMA ?";
        actions.push({ id: "crise_pma_standby", label: "🏥 Prêt au PMA pour évacuation directe", cls: "acc-green" });
        actions.push({ id: "release", label: "🔄 Annuler · Retour caserne", cls: "mut" });
        return { kind, prompt, shortStatus, actions, victimId: null, preHospId: null, hospChoices: [] };
      } else if (smurRelay) {
        u.smurRelay = true;
        u.medicalized = true;
        // Sur intervention classique avec SMUR/PCM sur place : proposer directement l'évacuation si une victime sécurisée est prête
        const hasVictimsArr = it && Array.isArray(it.victims) && it.victims.length > 0;
        if (!victim && hasVictimsArr) {
          victim = it.victims.find(x => x.transportUnitId === u.id && x.status === "sur_place" && isIntVictimSecured(x))
            || it.victims.find(x => x.status === "sur_place" && isIntVictimSecured(x));
        }
        const legacyPatient = it && !hasVictimsArr && ((it.fiche && it.fiche.patientName !== "") || (it.truth && KW_BY_ID[it.truth.id]?.sp));
        if (victim || legacyPatient) {
          const pzcCode = victim ? (victim.pzc || it.fiche?.pzc) : (it.fiche?.pzc);
          const targetDest = victim ? (victim.dest || (it.victims.length === 1 ? it.fiche?.dest : "")) : (it.fiche?.dest || "");
          const pPos = typeof locOf === "function" ? locOf(it) : it.pos;
          const pz = pzcCode && typeof PZ !== "undefined" ? PZ[pzcCode] : null;
          const dep = pz ? pz.dep : null;
          const sorted = (typeof HOSPITALS !== "undefined" ? HOSPITALS : []).map(h => {
            const gh = (typeof G !== "undefined" && G.hosp) ? G.hosp.find(x => x.id === h.id) : null;
            const cap = gh ? gh.cap : (h.cap || 20);
            const load = gh ? gh.load : 0;
            const d = pPos ? Math.round(km(pPos, h.pos || COMMUNES[h.c])) : 0;
            return { id: h.id, n: h.n, c: h.c, d, ok: dep ? h.sp.includes(dep) : true, full: load >= cap };
          }).sort((a, b) => (b.ok - a.ok) || (a.full - b.full) || (a.d - b.d));
          const hd = (typeof homeDestOf === "function" && targetDest) ? homeDestOf(it, targetDest) : null;
          preHosp = sorted.find(x => x.id === targetDest) || (hd ? { id: hd.id, n: hd.n, c: hd.c, d: 0, ok: true, full: false } : null) || sorted[0] || null;
          hospChoices = sorted;
          const vLbl = victim ? ((victim.name || ("Victime #" + victim.id)) + (victim.pzc ? " · " + victim.pzc : "")) : "le patient";
          shortStatus = "Relais SMUR · demande transport";
          prompt = u.name + " arrive en relais transport auprès du SMUR (bilan médical déjà réalisé) pour " + vLbl + ". Demandons destination hospitalière pour évacuation directe.";
          if (preHosp) {
            actions.push({ id: "evac:" + preHosp.id, label: "🚑 Évacuer directement vers " + preHosp.n + (preHosp.d ? " (" + preHosp.d + " km)" : ""), cls: "acc-green" });
          }
          actions.push({ id: "work:transport_prep", label: "🛏 Brancardage & mise en condition courte", cls: preHosp ? "" : "acc-green" });
          actions.push({ id: "release", label: "🔄 Annuler · Retour caserne", cls: "mut" });
          return { kind, prompt, shortStatus, actions, victimId: victim ? victim.id : null, preHospId: preHosp ? preHosp.id : null, hospChoices };
        }
        prompt = u.name + " arrive en renfort transport auprès du SMUR (bilan médical déjà réalisé). Quelle action ?";
        actions.push({ id: "work:transport_prep", label: "🛏 Relais SMUR · Brancardage & mise en condition transport", cls: "acc-green" });
        actions.push({ id: "release", label: "🔄 Annuler · Retour caserne", cls: "mut" });
      } else {
        if (typeof ensureVictimClinicalState === "function" && it && Array.isArray(it.victims)) {
          it.victims.forEach(vx => { if (vx) ensureVictimClinicalState(vx, it); });
        }
        const hasAcrArr = !!(it && Array.isArray(it.victims) && it.victims.some(vx => vx && vx.status === "sur_place" && isVictimAcrNeedingSmur(vx) && !vx.smurCared));
        const crit30Arr = (!hasAcrArr && it && Array.isArray(it.victims))
          ? it.victims.find(vx => vx && vx.status === "sur_place" && !vx.smurCared && typeof vx.hp === "number" && Number.isFinite(vx.hp) && vx.hp < 30)
          : null;
        const allOver50Arr = !hasAcrArr && !crit30Arr && it && Array.isArray(it.victims) && it.victims.length > 0 && it.victims.some(vx => vx && vx.status === "sur_place" && typeof vx.hp === "number" && vx.hp > 50);
        if (hasAcrArr) {
          shortStatus = "ACR · Réanimation immédiate requise";
          prompt = "⚠️ VICTIME EN ARRÊT CARDIAQUE (< 5 %) ! " + u.name + " vient d'arriver : lancer la réanimation (RCP / DSA) en 1er soin immédiat ?";
          actions.push({ id: "as:REANIMER", label: "🫀 Réanimer (RCP / DSA) — 1er soin prioritaire", cls: "acc-green" });
          actions.push({ id: "ask_smur", label: "🚨 Demander renfort SMUR obligatoire", cls: "acc" });
        } else if (crit30Arr) {
          const hasSmurActiveArr = (it.units || []).some(x => x && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.phase !== "back" && x.status !== 2);
          const hpArr = Math.round(crit30Arr.hp);
          shortStatus = "Critique <30% · Maintien & SMUR obligatoire";
          prompt = "🚨 ÉTAT CRITIQUE (" + hpArr + " % < 30 %) ! " + u.name + " ne peut assurer que le maintien en vie — victime transportable uniquement dès 30 % après médicalisation SMUR.";
          if (!hasSmurActiveArr) {
            actions.push({ id: "ask_smur", label: "🚨 Demander renfort SMUR obligatoire (< 30 %)", cls: "acc" });
          }
        }
        actions.push({ id: "work:bilan", label: crit30Arr ? "🩺 Maintien en vie & bilan secouriste (attente SMUR ≥ 30 %)" : (allOver50Arr ? "🩺 Soins de base & bilan (transport hôpital)" : "🩺 Bilan & premiers soins"), cls: hasAcrArr ? "" : "acc-green" });
        if (!f.kw.sp && !f.avp) {
          actions.push({ id: "work:recon", label: "🔍 Reconnaissance & soutien sanitaire", cls: "" });
        }
        actions.push({ id: "release", label: "🔄 Sans objet · Retour caserne", cls: "mut" });
      }
    } else if (t === "ABEILLE") {
      if (it && typeof initDistressedVessels === "function" && typeof it.distressedVesselsTotal !== "number") initDistressedVessels(it);
      const hasVessel = !!(it && (it.distressedVesselsLeft || 0) > 0);
      if (hasVessel) {
        actions.push({ id: "work:tow_vessel", label: "🚢 Passer la remorque & sécuriser le navire en perdition", cls: "acc-green" });
      }
      actions.push({ id: "work:water", label: "🛟 Sauvetage nautique & récupération naufragés", cls: hasVessel ? "" : "acc-green" });
      if (f.feu || (it && it.truth && it.truth.id === "navire_detresse") || (it && it.fire && !it.fire.extinguished)) {
        actions.push({ id: "work:fire", label: "🔥 Attaque canons eau/mousse (incendie navire)", cls: "" });
      }
      actions.push({ id: "release", label: "🔄 Appareillage retour port", cls: "mut" });
    } else if (t === "SNSM") {
      actions.push({ id: "work:water", label: "🛟 Sauvetage nautique & récupération naufragés", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🔦 Recherche visuelle & relèvement maritime", cls: "" });
      actions.push({ id: "release", label: "🔄 Appareillage retour port", cls: "mut" });
    } else if (t === "GMAR") {
      actions.push({ id: "work:investigate", label: "⚓ Contrôle maritime, police des pêches & sécurisation", cls: "acc-green" });
      actions.push({ id: "work:water", label: "🛟 Assistance navire & mise en sécurité", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour patrouille / port", cls: "mut" });
    } else if (t === "POLMAR") {
      actions.push({ id: "work:water", label: "🛢️ Déployer barrage flottant, écrémer hydrocarbures & mesures NRBC", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "☣️ Caractérisation chimique / prélèvements pollution", cls: "" });
      actions.push({ id: "release", label: "🔄 Repli barrage · Retour port", cls: "mut" });
    } else if (t === "BATEAU_POMPE") {
      actions.push({ id: "work:fire", label: "🚤 Attaque canons eau/mousse haut débit sur navire / quai", cls: "acc-green" });
      actions.push({ id: "work:water", label: "💧 Pompage & épuisement voie d'eau navire", cls: "" });
      actions.push({ id: "release", label: "🔄 Appareillage retour port", cls: "mut" });
    } else if (t === "BLS") {
      actions.push({ id: "work:water", label: "🛟 Sauvetage aquatique & récupération occupants (plongeurs SAV)", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🔍 Reconnaissance lac / rivière & remorquage embarcation", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour base nautique", cls: "mut" });
    } else if (t === "BFL") {
      actions.push({ id: "work:investigate", label: "⚓ Contrôle nautique, verbalisation & sécurisation plan d'eau", cls: "acc-green" });
      actions.push({ id: "work:water", label: "🛟 Interception & assistance embarcation", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour patrouille / base fluviale", cls: "mut" });
    } else if (t === "SMUR" || t === "VLDSM") {
      if (typeof ensureVictimClinicalState === "function" && it && Array.isArray(it.victims)) {
        it.victims.forEach(vx => { if (vx) ensureVictimClinicalState(vx, it); });
      }
      const hasAcrMed = !!(it && Array.isArray(it.victims) && it.victims.some(vx => vx && vx.status === "sur_place" && isVictimAcrNeedingSmur(vx) && !vx.smurCared));
      if (hasAcrMed) {
        shortStatus = "ACR · Réanimation médicalisée requise";
        prompt = "⚠️ VICTIME EN ARRÊT CARDIAQUE (< 5 %) ! " + u.name + " arrive sur zone : engager immédiatement la réanimation médicalisée (RCP / DSA) ?";
        actions.push({ id: "as:REANIMER", label: "🫀 Réanimer (RCP / DSA) & médicaliser — 1er soin prioritaire", cls: "acc-green" });
      }
      actions.push({ id: "work:medical", label: "🩺 Examen médical & médicalisation", cls: hasAcrMed ? "" : "acc-green" });
      actions.push({ id: "release", label: "🔄 Libérer · Retour caserne", cls: "mut" });
    } else if (["FPT", "FPTSR", "FPTL", "FPTGP", "CCRM", "CCRMSR", "CCRL", "CCF", "CCFS", "CCI", "FMOGP", "EPA", "CDHR", "DA", "FDGP", "FPTSR_RR", "VSR"].includes(t)) {
      if (f.feu) {
        actions.push({ id: "work:fire", label: "🔥 Établir les lances & attaquer le feu", cls: "acc-green" });
        actions.push({ id: "work:water_supply", label: "💧 Alimentation hydraulique / Poteau incendie", cls: "" });
        actions.push({ id: "work:ventilation", label: "💨 Désenfumage & protection des propagations", cls: "" });
      } else if (f.avp || t === "FPTSR" || t === "VSR" || t === "CCRMSR") {
        actions.push({ id: "work:extrication", label: "🔧 Baliser, caler & désincarcérer", cls: "acc-green" });
        actions.push({ id: "work:secure", label: "🛡 Protection incendie, débranchement batterie & balisage", cls: "" });
      } else if (t === "EPA") {
        actions.push({ id: "work:ladder", label: "🪜 Déployer la grande échelle (sauvetage / attaque)", cls: "acc-green" });
        actions.push({ id: "work:recon", label: "🔍 Reconnaissance en hauteur / toiture", cls: "" });
      } else {
        actions.push({ id: "work:fire", label: "🔥 Reconnaissance & action opérationnelle", cls: "acc-green" });
        actions.push({ id: "work:secure", label: "🛡 Mise en sécurité / Périmètre", cls: "" });
      }
      actions.push({ id: "release", label: "🔄 Annuler · Retour caserne", cls: "mut" });
    } else if (["VL", "VPC", "PCM"].includes(t)) {
      actions.push({ id: "work:command", label: "🎖 Prendre le commandement / Installer PC", cls: "acc-green" });
      actions.push({ id: "standby", label: "⏸️ Veille sur place", cls: "" });
      actions.push({ id: "release", label: "🔄 Libérer · Retour caserne", cls: "mut" });
    } else if (t === "SAV") {
      actions.push({ id: "work:water", label: "🤿 Engager plongeurs & sauvetage nautique", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🔍 Reconnaissance berges / plan d'eau", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour caserne", cls: "mut" });
    } else if (t === "GRIMP") {
      actions.push({ id: "work:grimp", label: "🧗 Ateliers de cordes & secours périlleux", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Retour caserne", cls: "mut" });
    } else if (t === "CYNO" || t === "CYNOFDO") {
      actions.push({ id: "work:cyno", label: "🐕 Lancer la recherche cynotechnique", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Retour caserne", cls: "mut" });
    } else if (t === "DEMIN") {
      actions.push({ id: "work:demin", label: "💣 Analyse robot & neutralisation", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Retour caserne", cls: "mut" });
    } else if (t === "CUMP") {
      actions.push({ id: "work:recon", label: "🧠 Activer le soutien médico-psychologique", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Retour caserne", cls: "mut" });
    } else if (["POLICE", "GEND", "PM", "MOTO", "MOTOPN", "VRI", "PSIG", "GIGN", "RAID", "NEGO", "ELE", "VBMO", "VMO", "TPI", "VLTT", "VLTP", "OPJ", "MOBILAB", "HELIGEND"].includes(t)) {
      if (t === "GIGN" || t === "RAID") {
        actions.push({ id: "work:investigate", label: "⚡ Engager l'intervention tactique", cls: "acc-green" });
      } else if (t === "NEGO") {
        actions.push({ id: "work:investigate", label: "🗣 Établir la négociation", cls: "acc-green" });
      } else if (t === "OPJ" || t === "MOBILAB") {
        actions.push({ id: "work:investigate", label: "🔍 Relevés PTS & enquête judiciaire", cls: "acc-green" });
      } else if (t === "HELIGEND") {
        actions.push({ id: "work:investigate", label: "🚁 Survol & recherche caméra thermique", cls: "acc-green" });
      } else if (t === "TPI") {
        actions.push({ id: "work:investigate", label: "🚐 Prise en charge & transfèrement", cls: "acc-green" });
      } else {
        actions.push({ id: "work:secure", label: "🛡 Sécuriser la zone & réguler", cls: "acc-green" });
        actions.push({ id: "work:investigate", label: "🚨 Constatations / Interpellation", cls: "" });
      }
      actions.push({ id: "release", label: "🔄 Lever dispositif · Retour", cls: "mut" });
    } else if (t === "ENEDIS" || t === "NACELLE") {
      actions.push({ id: "work:tech", label: "⚡ Diagnostiquer & mettre hors tension", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🚧 Baliser le risque électrique", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour base", cls: "mut" });
    } else if (t === "GAZ") {
      actions.push({ id: "work:tech", label: "🔥 Mesures gaz & barrage conduite", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🛡 Établir périmètre de sécurité", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour base", cls: "mut" });
    } else if (t === "EAU") {
      actions.push({ id: "work:tech", label: "💧 Fermer vanne & isoler la fuite", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Retour base", cls: "mut" });
    } else if (t === "DIRNO" || t === "DIR" || t === "VTUBAL") {
      actions.push({ id: "work:secure", label: "🚧 Balisage & neutralisation de voie", cls: "acc-green" });
      actions.push({ id: "work:tech", label: "🧹 Nettoyage & remise en service chaussée", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour base", cls: "mut" });
    } else if (t === "SALEUSE") {
      actions.push({ id: "work:tech", label: "🧂 Épandage de sel / sable sur chaussée", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🚧 Balisage préventif zone glissante", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour centre DIR", cls: "mut" });
    } else if (t === "DENEIG") {
      actions.push({ id: "work:tech", label: "❄️ Déneigement à la lame & salage", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🚧 Dégagement itinéraire prioritaire", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour centre DIR", cls: "mut" });
    } else if (t === "BALAY") {
      actions.push({ id: "work:tech", label: "🧹 Balayage mécanique & lavage de chaussée", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Retour dépôt voirie", cls: "mut" });
    } else if (t === "HYDROC") {
      actions.push({ id: "work:tech", label: "💦 Hydrocurage haute pression & pompage", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🚧 Sécurisation regard & écoulement", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour dépôt assainissement", cls: "mut" });
    } else if (t === "VDEP") {
      actions.push({ id: "work:tech", label: "🛢 Épandage d'absorbant & dépollution", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🚧 Balisage & sécurisation chaussée", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour base", cls: "mut" });
    } else if (t === "DEP" || t === "DUP" || t === "DEP_PL") {
      actions.push({ id: "work:tech", label: t === "DEP_PL" ? "🚛 Calage & remorquage poids lourd" : "🚗 Arrimage & remorquage véhicule", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Retour base", cls: "mut" });
    } else if (t === "GRUE") {
      actions.push({ id: "work:heavy_lift", label: "🏗️ Calage & levage de charge lourde (Grue)", cls: "acc-green" });
      actions.push({ id: "work:recon", label: "🔍 Reconnaissance points d'élingage & portance", cls: "" });
      actions.push({ id: "release", label: "🔄 Repli stabilisateurs · Retour base", cls: "mut" });
    } else if (t === "PF") {
      actions.push({ id: "work:pf_iml", label: "🕊️ Prise en charge corps (DCD) & transport vers IML", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Sans objet · Retour base funéraire", cls: "mut" });
    } else {
      actions.push({ id: "work:tech", label: "🔧 Réaliser l'opération technique", cls: "acc-green" });
      actions.push({ id: "work:secure", label: "🛡 Sécuriser / Reconnaître", cls: "" });
      actions.push({ id: "release", label: "🔄 Retour caserne", cls: "mut" });
    }
    return { kind, prompt, shortStatus, actions: mergeAsActionsIntoExpertMenu(actions, "arrival"), victimId: null, preHospId: null, hospChoices: [] };
  }

  // kind === "scene_done"
  shortStatus = "Action terminée · attend décision";
  if (it && t === "PF") {
    const dcdV = Array.isArray(it.victims) ? it.victims.find(vx => vx && vx.status === "decede" && !vx.imlTransported) : null;
    if (dcdV) {
      shortStatus = "Prêt · Transport funéraire IML";
      prompt = u.name + " : levée de corps effectuée pour " + (dcdV.name || ("Victime #" + dcdV.id)) + ". Départ vers l'IML / Chambre mortuaire ?";
      actions.push({ id: "pf_iml_go", label: "🕊️ Transporter vers IML / Chambre mortuaire du CHU", cls: "acc-green" });
      actions.push({ id: "release", label: "🔄 Retour base funéraire", cls: "mut" });
      return { kind, prompt, shortStatus, actions, victimId: dcdV.id, preHospId: null, hospChoices: [] };
    }
  }
  if (it && isExpertTransportUnit(u)) {
    const acrBlockWhy = getVictimAcrTransportBlockReason(it, u);
    if (acrBlockWhy) {
      const hasSmurActive = (it.units || []).some(x => x && (isMedicalUnit(x) || x.t === "PCM" || x.t === "VLDSM") && x.phase !== "back" && x.status !== 2);
      const isAcrNow = (it.victims || []).some(vx => vx && vx.status === "sur_place" && isVictimAcrNeedingSmur(vx) && (!vx.smurCared || vx.hp < 30));
      if (isAcrNow) {
        shortStatus = "ACR · Réa & SMUR (≥30%) requis";
        prompt = "🫀 " + u.name + " : " + acrBlockWhy + ".";
        actions.push({ id: "as:REANIMER", label: isMedicalUnit(u) ? "🫀 Poursuivre réanimation & médicalisation SMUR (objectif ≥ 30 %)" : "🫀 Poursuivre la réanimation (RCP / DSA) en attendant le SMUR", cls: "acc-green" });
        if (!isMedicalUnit(u) && !hasSmurActive) {
          actions.push({ id: "ask_smur", label: "🚨 Demander / Engager un SMUR (obligatoire pour ACR)", cls: "acc" });
        }
      } else {
        shortStatus = "Critique <30% · Maintien en vie & SMUR requis";
        prompt = "⚠️ " + u.name + " : " + acrBlockWhy + ".";
        actions.push({ id: "work:continue", label: "🩺 Maintenir en vie sur place en attendant le SMUR", cls: "acc-green" });
        if (!isMedicalUnit(u) && !hasSmurActive) {
          actions.push({ id: "ask_smur", label: "🚨 Demander / Engager un SMUR (obligatoire < 30 %)", cls: "acc" });
        }
      }
      actions.push({ id: "standby", label: "⏸️ Maintenir surveillance sur place", cls: "" });
      return { kind, prompt, shortStatus, actions, victimId: null, preHospId: null, hospChoices: [] };
    }
    const smurWaitWhy = getSmurWaitReason(it, u);
    if (smurWaitWhy) {
      shortStatus = "Attend fin examen médical SMUR";
      prompt = "🩺 " + u.name + " : " + smurWaitWhy + ". Maintenez la surveillance sur place jusqu'à la fin de l'examen médical SMUR.";
      actions.push({ id: "work:continue", label: "🩺 Maintenir le conditionnement en attendant le SMUR", cls: "acc-green" });
      actions.push({ id: "standby", label: "⏸️ Patienter sur place (fin examen SMUR)", cls: "" });
      return { kind, prompt, shortStatus, actions, victimId: null, preHospId: null, hospChoices: [] };
    }
    const hasVictimsArr = Array.isArray(it.victims) && it.victims.length > 0;
    if (!victim && hasVictimsArr) {
      victim = it.victims.find(x => x.transportUnitId === u.id && x.status === "sur_place" && isIntVictimSecured(x))
        || it.victims.find(x => x.status === "sur_place" && isIntVictimSecured(x));
    }
    const hasWaitingUnsecured = hasVictimsArr && !victim && (typeof hasIntSearchOrRescueActive === "function" && hasIntSearchOrRescueActive(it));
    const legacyPatient = !hasVictimsArr && !hasWaitingUnsecured && ((it.fiche && it.fiche.patientName !== "") || (it.truth && KW_BY_ID[it.truth.id]?.sp));
    if (victim || legacyPatient) {
      const pzcCode = victim ? (victim.pzc || it.fiche?.pzc) : (it.fiche?.pzc);
      const targetDest = victim ? (victim.dest || (it.victims.length === 1 ? it.fiche?.dest : "")) : (it.fiche?.dest || "");
      const pPos = typeof locOf === "function" ? locOf(it) : it.pos;
      const pz = pzcCode && typeof PZ !== "undefined" ? PZ[pzcCode] : null;
      const dep = pz ? pz.dep : null;
      const sorted = (typeof HOSPITALS !== "undefined" ? HOSPITALS : []).map(h => {
        const gh = (typeof G !== "undefined" && G.hosp) ? G.hosp.find(x => x.id === h.id) : null;
        const cap = gh ? gh.cap : (h.cap || 20);
        const load = gh ? gh.load : 0;
        const d = pPos ? Math.round(km(pPos, h.pos || COMMUNES[h.c])) : 0;
        return { id: h.id, n: h.n, c: h.c, d, ok: dep ? h.sp.includes(dep) : true, full: load >= cap };
      }).sort((a, b) => (b.ok - a.ok) || (a.full - b.full) || (a.d - b.d));
      const hd = (typeof homeDestOf === "function" && targetDest) ? homeDestOf(it, targetDest) : null;
      preHosp = sorted.find(x => x.id === targetDest) || (hd ? { id: hd.id, n: hd.n, c: hd.c, d: 0, ok: true, full: false } : null);
      hospChoices = sorted;
      if (it.homeDest && typeof homeDestOf === "function") {
        const homeObj = homeDestOf(it, "DOMICILE");
        if (homeObj && !hospChoices.some(x => x.id === "DOMICILE")) {
          hospChoices.unshift({ id: "DOMICILE", n: "🏠 " + homeObj.n, c: homeObj.c, d: pPos && homeObj.pos ? Math.round(km(pPos, homeObj.pos)) : 0, ok: true, full: false });
        }
      }
      const vLbl = victim ? ((victim.name || ("Victime #" + victim.id)) + (victim.pzc ? " · " + victim.pzc : "")) : "le patient";
      prompt = u.smurRelay
        ? ("Relais transport SMUR + " + u.name + " prêt pour " + vLbl + " (bilan médical déjà fait). Quelle action décidez-vous ?")
        : ((u.medicalized ? "Bilan médical SMUR + " : "Bilan secouriste ") + u.name + " terminé pour " + vLbl + ". Quelle action décidez-vous ?");
      if (preHosp) {
        actions.push({ id: "evac:" + preHosp.id, label: "🚑 Évacuer vers " + preHosp.n + (preHosp.d ? " (" + preHosp.d + " km)" : ""), cls: "acc-green" });
      }
      actions.push({ id: "work:continue", label: "🩺 Poursuivre soins sur place", cls: "" });
      if (victim) {
        actions.push({ id: "victim:laisse_sur_place", label: "✔ Laissée sur place", cls: "" });
        actions.push({ id: "victim:refus", label: "📝 Refus transport", cls: "" });
        actions.push({ id: "victim:decede", label: "🕊 Décédée", cls: "mut" });
      }
      actions.push({ id: "release", label: "🔄 Retour caserne sans transport", cls: "mut" });
      return { kind, prompt, shortStatus, actions, victimId: victim ? victim.id : null, preHospId: preHosp ? preHosp.id : null, hospChoices };
    }
  }

  if (it && (t === "SMUR" || t === "VLDSM")) {
    const evacAmb = (it.units || []).find(x => isExpertTransportUnit(x) && x.phase === "toHosp");
    const sceneAmb = (it.units || []).find(x => isExpertTransportUnit(x) && x.phase === "scene");
    const anyAmb = (it.units || []).some(x => isExpertTransportUnit(x) && x.phase !== "back" && x.status !== 2);
    const hasLeft = Array.isArray(it.victims) && it.victims.length ? it.victims.some(v => v.status === "sur_place" || !v.status) : !it.transported;
    prompt = u.name + " a terminé son intervention médicale sur place. Quelle suite donner ?";
    if (evacAmb) {
      actions.push({ id: "escort", label: "🚑 Escorter " + evacAmb.name + " vers l'hôpital", cls: "acc-green" });
    } else if (sceneAmb && hasLeft) {
      actions.push({ id: "escort", label: "🩺 Rester pour escorter " + sceneAmb.name, cls: "acc-green" });
    }
    if (!anyAmb && hasLeft && t === "SMUR") {
      actions.push({ id: "ask_vsav", label: "🆘 Engager un VSAV pour évacuation", cls: "acc" });
    }
    actions.push({ id: "work:medical", label: "🩺 Poursuivre médicalisation sur place", cls: "" });
    actions.push({ id: "release", label: "✅ Fin de mission · Retour caserne", cls: evacAmb || sceneAmb ? "mut" : "acc-green" });
    return { kind, prompt, shortStatus, actions, victimId: null, preHospId: null, hospChoices: [] };
  }

  // Maritime : ramener les victimes repêchées ou encore en mer sur le quai côtier, ou remorquer le navire en perdition
  if (it && !it.isSecondary && !it.isEnquete && !it.isCrise && isMaritimeInt(it) && isMaritimeRescueCarrier(u)) {
    const seaLeft = Array.isArray(it.victims) ? it.victims.filter(v => v && v.atSea && (!v.status || v.status === "sur_place") && v.rescueStatus !== "en_navette_mer") : [];
    if (seaLeft.length > 0) {
      const shore = resolveIntShorePoint(it);
      prompt = u.name + " a " + seaLeft.length + " victime(s) à récupérer / débarquer à la côte (" + shore.name + "). Quelle suite ?";
      actions.push({ id: "ferry_shore", label: "⛵ Ramener victime(s) sur la côte (" + shore.name + ")", cls: "acc-green" });
      actions.push({ id: "work:water", label: "🛟 Poursuivre recherches sur zone mer", cls: "" });
      actions.push({ id: "release", label: "🔄 Appareillage retour port", cls: "mut" });
      return { kind, prompt, shortStatus: "Victime(s) à ramener au quai", actions, victimId: null, preHospId: null, hospChoices: [] };
    }
    if ((it.distressedVesselsLeft || 0) > 0 && canUnitTowVessel(it, u)) {
      const shore = resolveIntShorePoint(it);
      prompt = u.name + " a sécurisé les occupants ; le navire en perdition doit maintenant être remorqué jusqu'au port (" + shore.name + "). Confirmer le remorquage ?";
      actions.push({ id: "tow_vessel_port", label: "🚢 Remorquer le navire vers le port (" + shore.name + ")", cls: "acc-green" });
      actions.push({ id: "work:continue", label: "⚓ Maintenir l'assistance sur zone", cls: "" });
      actions.push({ id: "release", label: "🔄 Appareillage retour port", cls: "mut" });
      return { kind, prompt, shortStatus: "Navire prêt au remorquage ➔ port", actions, victimId: null, preHospId: null, hospChoices: [] };
    }
  }

  // Dépanneuse : remorquage obligatoire vers le garage le plus proche si véhicule accidenté sur chaussée
  if (it && !it.isSecondary && !it.isEnquete && !it.isCrise && (t === "DEP" || t === "DUP" || t === "DEP_PL") && (it.damagedVehiclesLeft || 0) > 0) {
    const g = nearestGarageFor(u.pos || locOf(it), u);
    prompt = u.name + " a pris en charge un véhicule accidenté (" + it.damagedVehiclesLeft + " véhicule(s) restant(s) à évacuer). Quelle destination ?";
    actions.push({ id: "tow_garage", label: "🚗 Remorquer vers le garage le plus proche (" + g.name + ")", cls: "acc-green" });
    actions.push({ id: "work:continue", label: "🔧 Poursuivre arrimage / dégagement chaussée", cls: "" });
    actions.push({ id: "release", label: "🔄 Retour base sans remorquer", cls: "mut" });
    return { kind, prompt, shortStatus: "Prêt pour remorquage ➔ garage", actions, victimId: null, preHospId: null, hospChoices: [] };
  }

  // Tous les autres engins (Incendie, FDO, Services/Réseaux, Spécialisés) ou VSAV sans victime restante
  const stillComing = it ? (it.units || []).filter(x => x.id !== u.id && (x.phase === "alert" || x.phase === "go")) : [];
  const fireRemainHint = (it && it.fire && !it.fire.extinguished)
    ? (" — 🔥 Incendie encore actif : Niveau " + it.fire.level + "/5 · " + it.fire.foyersActive + " foyer(s) · " + Math.round(it.fire.intensity) + " %")
    : ((it && it.fire && it.fire.extinguished) ? " — ✅ Feu éteint" : "");
  prompt = u.name + " a terminé son action sur les lieux"
    + (stillComing.length ? " (" + stillComing.map(x => x.name).join(", ") + " encore en route)" : "")
    + fireRemainHint
    + ". Quelle action faire ?";
  actions.push({ id: "release", label: "✅ Mission terminée · Retour caserne", cls: (stillComing.length || (it && it.fire && !it.fire.extinguished)) ? "acc" : "acc-green" });
  if (f.feu) {
    actions.push({ id: "work:deblai", label: "🔍 Déblai, ventilation & surveillance", cls: "" });
  } else if (f.fdo || ["POLICE", "GEND", "PM", "MOTO", "MOTOPN", "VRI", "PSIG", "CYNOFDO"].includes(t)) {
    actions.push({ id: "work:continue", label: "🛡 Maintenir le périmètre / Constatations", cls: "" });
  } else {
    actions.push({ id: "work:continue", label: "🔧 Poursuivre l'opération sur place", cls: "" });
  }
  actions.push({ id: "standby", label: "⏸️ Rester en attente sur les lieux", cls: "mut" });
  return { kind, prompt, shortStatus, actions: mergeAsActionsIntoExpertMenu(actions, "scene_done"), victimId: null, preHospId: null, hospChoices: [] };
}

function expertPromptUnit(u, kind, now, extra){
  if (!u) return;
  const tNow = now || Date.now();
  const it = u.mission;
  if ((kind === "scene_done" || kind === "hosp_done") && !(typeof getSmurWaitReason === "function" && it && getSmurWaitReason(it, u))) {
    u.waitingForReinforcement = false;
    u.waitingFor = null;
  }
  const ea = buildExpertAction(u, kind, extra);
  u.expertStage = kind;
  u.hold = true;
  u.status = 5;
  if (kind === "arrival" && u.reportAt) {
    u._pendingExpertReport = Math.max(800, u.reportAt - tNow);
    u.reportAt = 0;
  }
  u.talk = {
    text: ea.prompt,
    ask: null,
    expertAction: ea,
    victimId: ea.victimId || null,
    at: tNow
  };
  say(u, "Attente d'ordre CTA (Statut 5) : " + ea.prompt);
  if (it && it.timeline && !it.isSecondary) {
    const icon = kind === "arrival" ? "🎓" : (kind === "hosp_done" ? "🏥" : "📻");
    addIntLog(it, u.name + " en attente d'action CTA : " + ea.prompt, icon);
  }
  logEv("🎓 " + u.name + " demande quelle action faire" + (it && it.id && !it.isSecondary ? " (#" + it.id + ")" : ""), "warn", "p2");
  if (typeof emit === "function") emit();
}
window.expertPromptUnit = expertPromptUnit;

function applyExpertUnitAction(unitId, actionId){
  const u = (G.units || []).find(x => x.id === unitId);
  if (!u) return false;
  const it = u.mission;
  const now = Date.now();

  if (actionId === "refill_water") {
    if (typeof startUnitWaterRefill === "function") {
      return startUnitWaterRefill(u, it, now, { manual: true });
    }
    return false;
  }

  // Exécution directe d'une action officielle Alertes Spéciales (as:<ACTION_ID>)
  if (actionId && actionId.indexOf("as:") === 0) {
    const asId = actionId.slice(3);
    const act = (typeof AS_ACTIONS !== "undefined" && AS_ACTIONS[asId]) || null;
    if (!act) return false;
    if (act.refill && typeof startUnitWaterRefill === "function") {
      return startUnitWaterRefill(u, it, now, { manual: true });
    }
    if (act.bonus && !u._expertTacticalRewarded && it && !it.isSecondary) {
      u._expertTacticalRewarded = true;
      if (typeof awardMoney === "function") awardMoney(150, `Action tactique Expert · ${act.label} (${u.name})`, { silent: true });
    }
    const baseDur = (typeof sceneDurationRealSec === "function" ? sceneDurationRealSec(u) : (typeof SCENE_SEC !== "undefined" ? SCENE_SEC : 20)) * 1000;
    u._baseSceneDur = baseDur;
    const label = act.ic + " " + act.label;
    u.asCurrentActionId = asId;
    if (!Array.isArray(u.asStepsDone)) u.asStepsDone = [];
    if (!u.asStepsDone.includes(asId)) u.asStepsDone.push(asId);
    u.fireAttacking = !!act.attack;
    u.fireSupplying = !!act.supply;
    u.expertStage = "working";
    u.expertActionLabel = label;
    u.hold = false;
    u.talk = null;
    u.status = 4;
    u.sceneAt = now;
    u.sceneDur = Math.max(4000, Math.round(baseDur * (act.dur || 0.85)));
    if (["PREMIERS_SOINS", "DAMAGE_CONTROL", "MEDICALISATION", "REANIMER", "EXAMEN", "EXAMEN_MEDICAL", "PARAMEDICALISER"].includes(asId) && it && Array.isArray(it.victims) && typeof stabilizeVictimClinical === "function") {
      const isMedAct = ["DAMAGE_CONTROL", "MEDICALISATION", "EXAMEN_MEDICAL"].includes(asId) || isMedicalUnit(u) || (asId === "REANIMER" && isMedicalUnit(u));
      it.victims.forEach(v => stabilizeVictimClinical(v, isMedAct ? 28 : 10, { medical: isMedAct, resuscitate: asId === "REANIMER", it }));
      if (asId === "REANIMER" && !isMedAct && it.victims.some(v => v && v.status === "sur_place" && isVictimAcrNeedingSmur(v))) {
        ensureAcrMandatorySmurRequest(it, u, now);
      }
    }
    if (act.med && it && Array.isArray(it.units)) {
      u.medicalized = true;
      it.units.forEach(x => { if (isExpertTransportUnit(x) && x.phase === "scene") x.medicalized = true; });
    } else if (isMedicalUnit(u)) {
      u.medicalized = true;
    }
    if (!u.expertReportedOnce && it && !it.isSecondary) {
      u.expertReportedOnce = true;
      const delay = u._pendingExpertReport ? Math.min(2500, u._pendingExpertReport) : Math.min(2500, Math.round(u.sceneDur * 0.35));
      u.reportAt = now + delay;
      u._pendingExpertReport = 0;
    }
    say(u, "Ordre CTA : " + label + ".", "out");
    say(u, "Reçu CTA, nous exécutons : " + label + ".", "in");
    if (it && it.timeline && !it.isSecondary) addIntLog(it, "🎓 Ordre CTA -> " + u.name + " : " + label, "▶️");
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId && actionId.indexOf("work:") === 0) {
    const sub = actionId.slice(5);
    const eaAct = u.talk && u.talk.expertAction && Array.isArray(u.talk.expertAction.actions)
      ? u.talk.expertAction.actions.find(a => a.id === actionId)
      : null;
    const lblMap = {
      bilan: "Bilan secouriste & premiers soins",
      medical: "Examen médical & médicalisation",
      fire: "Attaque du foyer & extinction",
      extrication: "Balisage, calage & désincarcération",
      ladder: "Déploiement de la grande échelle",
      recon: "Reconnaissance & mise en sécurité",
      secure: "Sécurisation du périmètre & zone",
      investigate: "Intervention, auditions & constatations",
      tech: "Opération technique sur réseau / chantier",
      water: "Sauvetage aquatique en cours",
      grimp: "Ateliers de cordes & secours périlleux",
      cyno: "Recherche cynotechnique en cours",
      demin: "Analyse à distance & neutralisation",
      heavy_lift: "Levage et dégagement de charge lourde (Grue)",
      command: "Commandement & coordination des secours",
      consultation: "Consultation médicale à domicile",
      transport_prep: "Installation du patient pour le transport",
      deblai: "Déblai, ventilation & surveillance",
      continue: "Poursuite de l'opération sur place",
      drone_thermal: "Reconnaissance Drone thermique & localisation",
      water_drop: "Largage aérien 6 000 L d'eau sur foyer",
      retardant_drop: "Largage aérien 10 000 L de produit retardant",
      robot_cannon: "Attaque canon téléopéré Colossus (zone à risque)",
      bea_rescue: "Déploiement Bras Élévateur 32 m (sauvetage / attaque)",
      pumping: "Pompage grand débit 2 000 L/min (MPR)",
      water_supply: "Alimentation hydraulique & établissements",
      ventilation: "Désenfumage & ventilation grand débit",
      water_boat: "Mise à l'eau embarcation & sauvetage nautique",
      foam_attack: "Établissement tapis mousse émulseur (CeEMUL)",
      nrbc_decon: "Détection chimique, colmatage & décontamination NRBC",
      usar_shoring: "Étaiement d'urgence & dégagement USAR (CeSD)",
      pma_setup: "Déploiement PMA, triage & lots médicaux",
      lighting_ari: "Éclairage chantier & ravitaillement ARI (CeREV)",
      riot_control: "Intervention tactique anti-émeute ERIS",
      arrest: "Intervention rapide & interpellation",
      pf_iml: "Prise en charge corps (DCD) & mise en bière IML",
      tow_vessel: "Prise en remorque & sécurisation du navire en perdition"
    };
    const TACTICAL_BONUS_SUBS = new Set([
      "drone_thermal", "water_drop", "retardant_drop", "robot_cannon", "bea_rescue",
      "pumping", "water_supply", "ventilation", "water_boat", "foam_attack",
      "nrbc_decon", "usar_shoring", "pma_setup", "lighting_ari", "riot_control", "arrest"
    ]);
    if (TACTICAL_BONUS_SUBS.has(sub) && !u._expertTacticalRewarded && it && !it.isSecondary) {
      u._expertTacticalRewarded = true;
      if (typeof awardMoney === "function") awardMoney(150, `Action tactique Expert (${u.name})`, { silent: true });
    }
    const eaLabelClean = (eaAct && eaAct.label) ? eaAct.label.replace(/^[^\wÀ-ÿ]+/u, "").trim() : "";
    const label = (sub === "transport_prep" && u.smurRelay)
      ? "Relais SMUR · brancardage & installation pour transport"
      : ((sub === "tech" && eaLabelClean) ? eaLabelClean : (lblMap[sub] || eaLabelClean || "Opération sur les lieux"));
    const baseDur = (typeof sceneDurationRealSec === "function" ? sceneDurationRealSec(u) : (typeof SCENE_SEC !== "undefined" ? SCENE_SEC : 20)) * 1000;
    u._baseSceneDur = baseDur;
    const factor = (sub === "transport_prep" && u.smurRelay) ? 1.0 : ((sub === "recon" || sub === "transport_prep" || sub === "deblai" || sub === "continue") ? 0.65 : 1.0);

    u.expertStage = "working";
    u.expertActionLabel = label;
    u.fireAttacking = ["fire", "foam_attack", "water_drop", "retardant_drop", "robot_cannon", "bea_rescue", "ladder"].includes(sub);
    u.fireSupplying = ["water_supply", "pumping"].includes(sub);
    u.hold = false;
    u.talk = null;
    u.status = 4;
    u.sceneAt = now;
    u.sceneDur = Math.max(4000, Math.round(baseDur * factor));
    if (sub === "medical" && it && Array.isArray(it.units)) {
      it.units.forEach(x => { if (isExpertTransportUnit(x) && x.phase === "scene") x.medicalized = true; });
    } else if (isMedicalUnit(u)) {
      u.medicalized = true;
    }
    if (!u.expertReportedOnce && it && !it.isSecondary) {
      u.expertReportedOnce = true;
      const delay = u._pendingExpertReport ? Math.min(2500, u._pendingExpertReport) : Math.min(2500, Math.round(u.sceneDur * 0.35));
      u.reportAt = now + delay;
      u._pendingExpertReport = 0;
    }
    say(u, "Ordre CTA : " + label + ".", "out");
    say(u, "Reçu CTA, nous exécutons : " + label + ".", "in");
    if (it && it.timeline && !it.isSecondary) addIntLog(it, "🎓 Ordre CTA -> " + u.name + " : " + label, "▶️");
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId === "crise_pma_standby") {
    if (it && it.isCrise && typeof window !== "undefined" && typeof window.positionCriseUnitAtPma === "function") {
      return window.positionCriseUnitAtPma(u.id);
    }
    return false;
  }

  if (actionId === "ask_smur") {
    if (!it) return false;
    const isAcrAsk = !!(Array.isArray(it.victims) && it.victims.some(vx => vx && vx.status === "sur_place" && isVictimAcrNeedingSmur(vx) && !vx.smurCared));
    recordReinforcementRequest(it, { SMUR: 1 });
    u.waitingFor = "SMUR";
    u.waitingForReinforcement = true;
    u.smurRequested = true;
    it._smurRequested = true;
    u.talk = null;
    u.hold = false;
    u.expertStage = "working";
    u.expertActionLabel = isAcrAsk ? "🫀 RCP continue · Attente SMUR" : "🩺 Maintien en vie · Attente SMUR";
    u.status = 4;
    u.sceneAt = now;
    u.sceneDur = 12000;
    say(u, isAcrAsk
      ? "Demande SMUR obligatoire transmise pour patient en arrêt cardiaque · RCP en cours."
      : "Demande SMUR obligatoire transmise pour état critique (< 30 %) · maintien en vie et surveillance en cours.", "in");
    addIntLog(it, isAcrAsk
      ? ("🚨 " + u.name + " demande un renfort SMUR obligatoire (arrêt cardiaque · poursuit la RCP)")
      : ("🚨 " + u.name + " demande un renfort SMUR obligatoire (état critique < 30 % · maintien en vie)"), isAcrAsk ? "🫀" : "🚨");
    logEv("🚨 #" + it.id + " · Demande SMUR obligatoire par " + u.name, "bad", "p1");
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId === "pf_iml_go") {
    if (!it || u.t !== "PF") return false;
    const dcdV = Array.isArray(it.victims) ? it.victims.find(x => x && x.status === "decede" && !x.imlTransported) : null;
    const chuH = (typeof G !== "undefined" && Array.isArray(G.hosp)) ? (G.hosp.find(h => /CHU|Universitaire/i.test(h.n)) || G.hosp[0]) : null;
    const imlPos = (chuH && chuH.pos) ? chuH.pos.slice() : ((typeof DEPT !== "undefined" && DEPT.center) ? DEPT.center.slice() : [49.1829, -0.3707]);
    const imlName = chuH ? ("IML · " + chuH.n) : "IML / Chambre mortuaire";
    if (dcdV) { dcdV.imlTransported = true; u.transportVictimId = dcdV.id; }
    u.expertStage = "toHosp";
    u.expertActionLabel = "Transport funéraire ➔ " + imlName;
    u.hold = false;
    u.talk = null;
    u.status = 7;
    u._isPfImlTransport = true;
    u._imlDestName = imlName;
    setLeg(u, imlPos, 7, "toHosp");
    say(u, "Transport funéraire vers " + imlName + " (Statut 7).");
    addIntLog(it, "🕊️ " + u.name + " transporte la victime DCD vers " + imlName + " (Statut 7)", "🕊️");
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId && actionId.indexOf("evac:") === 0) {
    if (u.phase !== "scene" || !isExpertTransportUnit(u)) return false;
    const hid = actionId.slice(5);
    if (it && it.isCrise && typeof window !== "undefined" && typeof window.evacuateCriseVictimWithUnit === "function") {
      const targetVId = u.talk && u.talk.expertAction ? u.talk.expertAction.victimId : null;
      return window.evacuateCriseVictimWithUnit(it.criseId, targetVId, u.id, hid);
    }
    const hd = typeof homeDestOf === "function" ? homeDestOf(it, hid) : null;
    const h = (typeof HOSPITALS !== "undefined" ? HOSPITALS.find(x => x.id === hid) : null) || hd;
    if (!h || !it) return false;
    const targetVIdPre = u.talk && u.talk.expertAction ? u.talk.expertAction.victimId : null;
    const vPre = (Array.isArray(it.victims) && targetVIdPre) ? it.victims.find(x => x && x.id === targetVIdPre) : null;
    const acrBlockWhy = getVictimAcrTransportBlockReason(it, u, vPre);
    if (acrBlockWhy) {
      ensureAcrMandatorySmurRequest(it, u, now);
      ensureCriticalHpSmurRequest(it, u, now);
      say(u, "Négatif CTA, transport impossible : " + acrBlockWhy + ".", "in");
      logEv("⛔ " + u.name + " transport refusé : " + acrBlockWhy, "bad", "p1");
      if (it.timeline) addIntLog(it, "⛔ Transport refusé (" + u.name + ") : " + acrBlockWhy, "🫀");
      if (typeof emit === "function") emit();
      return false;
    }
    const smurWaitWhy = getSmurWaitReason(it, u);
    if (smurWaitWhy) {
      say(u, "Négatif CTA, évacuation impossible : " + smurWaitWhy + ".", "in");
      logEv("⛔ " + u.name + " ne peut pas évacuer : " + smurWaitWhy, "warn", "p2");
      if (it.timeline) addIntLog(it, "⛔ Départ de " + u.name + " bloqué : " + smurWaitWhy, "🩺");
      if (typeof emit === "function") emit();
      return false;
    }
    if (u.phase === "scene" && holdsSceneForOthers(it, u)) {
      const holdWhy = getSceneHoldReason(it, u);
      say(u, "Négatif CTA, évacuation différée : " + (holdWhy || "renfort en route, un véhicule doit rester sur les lieux") + ".", "in");
      logEv("⛔ " + u.name + " attend l'arrivée du renfort en route avant d'évacuer", "warn");
      if (typeof emit === "function") emit();
      return false;
    }
    const targetVId = u.talk && u.talk.expertAction ? u.talk.expertAction.victimId : null;
    let v = null;
    if (Array.isArray(it.victims) && it.victims.length > 0) {
      v = (targetVId && it.victims.find(x => x.id === targetVId && isIntVictimSecured(x)))
        || it.victims.find(x => x.transportUnitId === u.id && x.status === "sur_place" && isIntVictimSecured(x))
        || it.victims.find(x => x.status === "sur_place" && isIntVictimSecured(x))
        || (targetVId && it.victims.find(x => x.id === targetVId))
        || it.victims.find(x => x.status === "sur_place");
    }
    if (v && !isIntVictimSecured(v)) {
      say(u, "Négatif CTA, " + (v.name || ("Victime #" + v.id)) + " est encore en zone dangereuse : mise en sécurité par les pompiers requise avant évacuation.", "in");
      logEv("⛔ " + u.name + " attend la mise en sécurité pompiers avant évacuation", "warn");
      if (typeof emit === "function") emit();
      return false;
    }
    if (v) {
      v.dest = h.id;
      v.hospitalId = h.id;
      v.transportUnitId = u.id;
      v.status = "en_transport";
      u.transportVictimId = v.id;
      if (it.victims.length === 1 && it.fiche) it.fiche.dest = h.id;
    } else {
      it.transported = true;
      it.hospital = h;
      if (it.fiche) it.fiche.dest = h.id;
      if (Array.isArray(it.victims)) {
        const orphanV = it.victims.find(x => x && (!x.status || x.status === "sur_place"));
        if (orphanV) {
          orphanV.dest = h.id;
          orphanV.hospitalId = h.id;
          orphanV.transportUnitId = u.id;
          orphanV.status = "en_transport";
          u.transportVictimId = orphanV.id;
        }
      }
    }
    u.expertStage = "toHosp";
    u.expertActionLabel = "Évacuation vers " + h.n;
    u.lastHospName = h.n;
    u.hold = false;
    u.talk = null;
    u.reportAt = 0;
    u.status = 7;
    u.transportLogged = true;
    const toPos = (h.pos || COMMUNES[h.c] || u.pos).slice();
    u.hosp = h;
    setLeg(u, toPos, 7, "toHosp");
    const gh = (typeof G !== "undefined" && G.hosp) ? G.hosp.find(x => x.id === h.id) : null;
    if (gh) { gh.load++; u._hospLoadId = h.id; } else { u._hospLoadId = null; }
    if (window._expertHospOpen) delete window._expertHospOpen[u.id];

    const vLbl = v ? (v.name || ("Victime #" + v.id)) : "le patient";
    say(u, "Ordre CTA : évacuation de " + vLbl + " vers " + h.n + ".", "out");
    say(u, "Reçu CTA, départ en transport vers " + h.n + " (Statut 7).", "in");
    logEv(u.name + " transporte " + vLbl + " (" + (v?.pzc || "") + ") vers " + h.n, "ok", "p2");
    if (it.timeline) addIntLog(it, "🎓 Ordre CTA -> " + u.name + " évacue " + vLbl + " vers " + h.n + " (Statut 7)", "🚑");

    // Si un SMUR sur place avait déjà l'ordre d'escorter, il suit aussitôt
    if (it.units) {
      it.units.forEach(sm => {
        if ((sm.t === "SMUR" || sm.t === "VLDSM") && sm.phase === "scene" && sm.expertEscort) {
          sm.expertStage = "toHosp";
          sm.expertEscort = false;
          sm.hold = false;
          sm.talk = null;
          sm.reportAt = 0;
          sm.waitingFor = null;
          sm.waitingForReinforcement = false;
          sm.hosp = h;
          sm.lastHospName = h.n;
          sm.status = 7;
          setLeg(sm, toPos.slice(), 7, "toHosp");
          if (it.timeline) addIntLog(it, sm.name + " escorte le transport médicalisé de " + u.name + " vers " + h.n + " (Statut 7)", "🩺");
        }
      });
    }
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId && actionId.indexOf("victim:") === 0) {
    const outcome = actionId.slice(7);
    if (!it || !Array.isArray(it.victims)) return false;
    const targetVId = u.talk && u.talk.expertAction ? u.talk.expertAction.victimId : null;
    const v = (targetVId && it.victims.find(x => x.id === targetVId))
      || it.victims.find(x => x.transportUnitId === u.id && x.status === "sur_place")
      || it.victims.find(x => x.status === "sur_place");
    if (v) {
      v.status = outcome;
      v.transportUnitId = null;
      const outLbl = outcome === "refus" ? "Refus de transport" : (outcome === "decede" ? "Décédée sur place" : "Laissée sur place après soins");
      const vLbl = v.name || ("Victime #" + v.id);
      say(u, "Ordre CTA : " + vLbl + " classée « " + outLbl + " ».", "out");
      say(u, "Reçu CTA, devenir enregistré pour " + vLbl + ".", "in");
      if (it.timeline) addIntLog(it, "🎓 " + vLbl + " : " + outLbl + " (" + u.name + ")", "📋");
    }
    expertPromptUnit(u, "scene_done", now);
    return true;
  }

  if (actionId === "escort") {
    if (!it) return false;
    const evacAmb = (it.units || []).find(x => isExpertTransportUnit(x) && x.phase === "toHosp" && Array.isArray(x.to));
    if (evacAmb) {
      u.expertStage = "toHosp";
      u.expertEscort = false;
      u.hold = false;
      u.talk = null;
      u.reportAt = 0;
      u.waitingFor = null;
      u.waitingForReinforcement = false;
      u.hosp = evacAmb.hosp || null;
      u.lastHospName = evacAmb.lastHospName || (evacAmb.hosp && evacAmb.hosp.n) || null;
      u.status = 7;
      setLeg(u, evacAmb.to.slice(), 7, "toHosp");
      say(u, "Ordre CTA : escortez le transport de " + evacAmb.name + ".", "out");
      say(u, "Reçu CTA, nous escortons " + evacAmb.name + " jusqu'à l'hôpital (Statut 7).", "in");
      if (it.timeline) addIntLog(it, "🎓 Ordre CTA -> " + u.name + " escorte " + evacAmb.name + " (Statut 7)", "🩺");
    } else {
      u.expertEscort = true;
      u.expertStage = "standby";
      u.expertActionLabel = "Prêt à escorter l'ambulance";
      u.hold = true;
      u.talk = null;
      u.status = 4;
      say(u, "Ordre CTA : restez prêt à escorter l'ambulance dès son départ.", "out");
      say(u, "Reçu CTA, l'équipe médicale escortera l'évacuation.", "in");
      if (it.timeline) addIntLog(it, "🎓 Ordre CTA -> " + u.name + " prêt à escorter l'évacuation", "🩺");
    }
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId === "ask_vsav") {
    if (!it || typeof nearestFor !== "function") return false;
    const pp = nearestFor(it, { VSAV: 1 });
    pp.forEach(x => engage(it, x.u));
    u.expertEscort = true;
    u.expertStage = "standby";
    u.expertActionLabel = "Attend le VSAV pour escorter";
    u.hold = true;
    u.talk = null;
    u.status = 4;
    say(u, "Ordre CTA : VSAV engagé en renfort, attendez sur place pour escorter.", "out");
    say(u, pp.length ? ("Reçu CTA, nous attendons " + pp.map(x => x.u.name).join(", ") + ".") : "Reçu CTA, en attente de vecteur disponible.", "in");
    if (it.timeline) addIntLog(it, "🎓 " + u.name + " : VSAV engagé (" + (pp.map(x => x.u.name).join(", ") || "aucun libre") + ")", "🚑");
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId === "secondary_go") {
    if (!it || !it.isSecondary || !it.req) return false;
    const isSos = it.req.type === "sos" || it.req.orig === it.req.dest;
    if (!isSos && typeof getSecReadiness === "function") {
      const rd = getSecReadiness(it.req);
      if (!rd.readyToDepart) {
        if (u.talk && u.talk.expertAction) u.talk.expertAction.blockReason = rd.waitReason;
        say(u, "Négatif CTA, départ impossible : " + rd.waitReason + ".", "in");
        logEv("⏳ " + u.name + " maintenu sur place : " + rd.waitReason, "warn");
        if (typeof emit === "function") emit();
        return false;
      }
      if (typeof startSecondaryTransferDeparture === "function" && startSecondaryTransferDeparture(it.req, Date.now())) {
        say(u, "Ordre CTA : départ en transport synchronisé vers " + it.req.dest + ".", "out");
        if (typeof emit === "function") emit();
        return true;
      }
    }
    u.expertStage = "toHosp";
    u.hold = false;
    u.talk = null;
    u.status = 7;
    u.lastHospName = it.req.dest;
    setLeg(u, it.req.destPos.slice(), 7, "toHosp");
    say(u, "Ordre CTA : départ en transport vers " + it.req.dest + ".", "out");
    say(u, "Reçu CTA, départ en transport (Statut 7).", "in");
    logEv(u.name + " transporte " + it.req.patient + " vers " + it.req.dest, "ok");
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId === "standby") {
    const atH = u.phase === "atHosp";
    u.expertStage = "standby";
    u.hold = true;
    u.talk = null;
    u.status = atH ? 8 : 4;
    u.expertActionLabel = atH ? "En attente sur secteur hôpital" : "Maintenu en attente sur les lieux";
    say(u, atH ? "Ordre CTA : restez en attente sur le secteur hôpital." : "Ordre CTA : maintenez votre position sur les lieux.", "out");
    say(u, "Reçu CTA, équipage en attente de vos prochains ordres.", "in");
    if (it && it.timeline && !it.isSecondary) addIntLog(it, "🎓 Ordre CTA -> " + u.name + " maintenu en attente", "⏸️");
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId === "wait_shore_victim") {
    if (!it) return false;
    const shore = resolveIntShorePoint(it);
    u.waitingForShoreVictim = true;
    u.expertStage = "shore_wait";
    u.hold = true;
    u.talk = null;
    u.status = 4;
    u.reportAt = 0;
    u.expertActionLabel = "En attente de la victime au quai (" + shore.name + ")";
    say(u, "Ordre CTA : attendez le débarquement de la victime au point côtier (" + shore.name + ").", "out");
    say(u, "Reçu CTA, nous patientons au quai (" + shore.name + ") jusqu'à l'arrivée du bateau.", "in");
    if (it.timeline && !it.isSecondary) addIntLog(it, "⛵ " + u.name + " en attente au quai (" + shore.name + ") du débarquement de la victime", "⏳");
    if (typeof emit === "function") emit();
    return true;
  }

  if (actionId === "tow_vessel_port") {
    if (!it) return false;
    if (u.phase !== "scene" && typeof km === "function" && km(u.pos, locOf(it) || u.pos) > 0.4) {
      const seaPos = (locOf(it) || u.pos).slice();
      u.talk = null;
      u.hold = false;
      u.expertStage = "working";
      setLeg(u, seaPos, 3, "int_maritime_return_sea");
      say(u, "Ordre CTA : rejoignez le navire en mer pour le prendre en remorque.", "out");
      addIntLog(it, "⛵ " + u.name + " retourne sur zone en mer avant prise en remorque", "⛵");
      if (typeof emit === "function") emit();
      return true;
    }
    say(u, "Ordre CTA : prenez le navire en remorque jusqu'au port le plus proche.", "out");
    return startMaritimeVesselTow(it, u, now);
  }

  if (actionId === "ferry_shore") {
    if (!it) return false;
    say(u, "Ordre CTA : ramenez la/les victime(s) au quai de débarquement côtier.", "out");
    return launchIntMaritimeShuttle(it, u, now);
  }

  if (actionId === "tow_garage") {
    if (!it) return false;
    say(u, "Ordre CTA : déposez le véhicule accidenté au garage le plus proche.", "out");
    return startDepTowToGarage(u, it, now);
  }

  if (actionId === "release") {
    if (it && it.isEnquete) {
      if (u.phase === "atHosp" && typeof onEnqAtCourtDone === "function") {
        onEnqAtCourtDone(u, Date.now());
        return true;
      }
      if (!it.enqDone && typeof onEnqUnitCanceled === "function") {
        onEnqUnitCanceled(u);
      }
      say(u, "Ordre CTA : escorte/acte judiciaire interrompu, retour disponible en caserne.", "out");
      returnToCaserne(u);
      if (typeof emit === "function") emit();
      return true;
    }
    if (it && it.isCrise) {
      if (u.phase === "scene" && typeof getCriseUnitHoldReason === "function") {
        const cHoldWhy = getCriseUnitHoldReason(u);
        if (cHoldWhy) {
          say(u, "Négatif CTA, impossible de lever le dispositif : " + cHoldWhy + ".", "in");
          logEv("🛡️ " + u.name + " maintenu sur zone COD : " + cHoldWhy, "warn");
          if (typeof emit === "function") emit();
          return false;
        }
      }
      if (!it.criseDone && typeof onCriseUnitCanceled === "function") {
        onCriseUnitCanceled(u);
      }
    }
    if (u.phase === "scene" && it && !it.closed && !it.isSecondary && !it.isCrise) {
      if (!(typeof getSmurWaitReason === "function" && getSmurWaitReason(it, u))) {
        u.waitingForReinforcement = false;
        u.waitingFor = null;
      }
      const holdWhy = getSceneHoldReason(it, u, { forRecall: true, allowExpertDoneRelease: true });
      if (holdWhy) {
        if (u.talk && u.talk.expertAction) u.talk.expertAction.blockReason = holdWhy;
        say(u, "Négatif CTA, impossible de quitter les lieux : " + holdWhy + ".", "in");
        if (it.timeline) addIntLog(it, "⛔ Libération refusée pour " + u.name + " : " + holdWhy, "🛡️");
        logEv("⛔ " + u.name + " maintenu sur place : " + holdWhy, "warn");
        if (typeof emit === "function") emit();
        return false;
      }
    }
    if (it && Array.isArray(it.victims)) {
      it.victims.forEach(v => {
        if (v.transportUnitId === u.id && v.status === "sur_place") v.transportUnitId = null;
      });
    }
    if (it && it.isSecondary && it.req) {
      if (it.req.type === "sos" || it.req.orig === it.req.dest) {
        it.req.status = "done";
        it.req.completedBy = u.name;
        if (typeof markUnitMissionCompleted === "function") markUnitMissionCompleted(u);
        logEv(u.name + " consultation terminée à domicile (" + it.req.patient + ")", "ok");
      } else if (typeof detachUnitFromSecondaryReq === "function") {
        detachUnitFromSecondaryReq(u, it.req);
      } else if (it.req.status !== "done") {
        it.req.status = "pending";
        it.req.assignedUnit = null;
      }
    }
    say(u, "Ordre CTA : mission terminée, retour disponible en caserne.", "out");
    if (it && it.timeline && !it.isSecondary) addIntLog(it, "🎓 Ordre CTA -> " + u.name + " libéré · retour disponible caserne (Statut 1)", "🔄");
    if (it && !it.isSecondary && !it.isEnquete && typeof maybeOpenEnqueteFromInt === "function" && typeof isPoliceUnit === "function" && isPoliceUnit(u)) {
      maybeOpenEnqueteFromInt(it, u);
    }
    returnToCaserne(u);
    if (typeof emit === "function") emit();
    return true;
  }

  return false;
}
window.applyExpertUnitAction = applyExpertUnitAction;

// =========================================================================
// OUTIL ADMIN : GESTION DES VÉHICULES BLOQUÉS / FIN DE MISSION SANS PÉNALITÉ
// - Permet à l'administrateur (ou à l'opérateur en cas de blocage) de mettre
//   fin à la mission d'un véhicule (retour caserne Statut 1 ou remise
//   immédiate en caserne Statut 2) SANS AUCUNE PÉNALITÉ pour le joueur :
//   aucun retrait de points, aucun retrait d'€, série sans-faute préservée
//   et maintien du véhicule dans it.units pour compter 100 % des points & € !
// =========================================================================
function isUnitStuckOrWaiting(u){
  if (!u) return false;
  if (u.status === 2 && !u.mission && !u.phase && !u.talk && !u.hold) return false;
  if (u.talk) return true;
  if (u.hold) return true;
  if (u.waitingFor || u.waitingForReinforcement) return true;
  if (u.phase === "scene" && u.sceneAt && (Date.now() - u.sceneAt >= (u.sceneDur || SCENE_SEC * 1000))) return true;
  if ((u.phase === "go" || u.phase === "toHosp" || u.phase === "back" || u.phase === "refill_go" || u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.phase === "int_maritime_to_shore" || u.phase === "int_maritime_return_sea" || u.phase === "int_maritime_tow_port" || u.phase === "toGarage") && u.legStart && u.legDur && (Date.now() - u.legStart > u.legDur + 5000)) return true;
  if (u.phase === "atHosp" && u.sceneAt && (Date.now() - u.sceneAt >= (u.hospDur || HOSP_SEC * 1000))) return true;
  if (u.phase === "atGarage" && u.sceneAt && (Date.now() - u.sceneAt >= (u.garageDur || 8000))) return true;
  if (u.phase === "atPort" && u.sceneAt && (Date.now() - u.sceneAt >= (u.portDur || 8000))) return true;
  return false;
}
window.isUnitStuckOrWaiting = isUnitStuckOrWaiting;

function getUnitBlockDiagnosis(u){
  if (!u) return "";
  if (u.status === 2 && !u.mission && !u.phase) return "Disponible en caserne (Statut 2)";
  const it = u.mission;
  if (u.talk && u.talk.expertAction) {
    const ea = u.talk.expertAction;
    if (ea.blockReason) return "⛔ Bloqué : " + ea.blockReason;
    return "🎓 Attend ordre Mode Expert (" + (ea.kind === "arrival" ? "Arrivée sur place" : (ea.kind === "hosp_done" ? "Fin transmission hôpital" : "Action terminée sur place")) + ")";
  }
  if (u.talk && u.talk.isHospWait) return "🏥 Attend choix d'hôpital de destination (Statut 5)";
  if (u.talk && u.talk.discoveredVictim) return "⚠️ Attend validation victime découverte (Statut 5)";
  if (u.talk && u.talk.ask) return "📻 Attend validation demande de renfort (" + Object.keys(u.talk.ask).join(", ") + ")";
  if (u.talk) return "📻 Appel radio en attente de réponse (Statut 5)";
  if (it && !it.isSecondary && !it.isEnquete && !it.isCrise && typeof getSmurWaitReason === "function") {
    const smWhy = getSmurWaitReason(it, u);
    if (smWhy) return "🩺 " + smWhy;
  }
  if (u.waitingFor || u.waitingForReinforcement) return "⏳ Attend renfort demandé (" + (u.waitingFor || "renfort") + ")";
  if (u.hold) return "⏸️ Maintenu en attente sur position (" + (u.expertActionLabel || u.expertStage || "hold") + ")";
  if (u.phase === "scene" && it && !it.isSecondary && !it.isEnquete && !it.isCrise) {
    const hWhy = getSceneHoldReason(it, u, { forRecall: true, allowExpertDoneRelease: true });
    if (hWhy) return "🛡️ Maintenu sur place : " + hWhy;
    const rem = u.sceneAt ? Math.max(0, Math.round(((u.sceneAt + (u.sceneDur || 20000)) - Date.now()) / 1000)) : 0;
    return rem > 0 ? ("🔧 En action sur les lieux (" + rem + "s restantes)") : "⚡ Action sur place terminée · prêt pour retour";
  }
  if (u.phase === "alert") return "🚨 En alerte départ caserne";
  if (u.phase === "go") return "➔ En route vers l'intervention (Statut 3)";
  if (u.phase === "toHosp") return "🚑 En transport vers l'hôpital (Statut 7)";
  if (u.phase === "atHosp") return "🏥 À l'hôpital · transmission en cours (Statut 8)";
  if (u.phase === "toGarage") return "🚗 Remorquage ➔ " + (u.garageDestName || "garage le plus proche") + " (Statut 7)";
  if (u.phase === "atGarage") return "🔧 Dépose du véhicule accidenté au garage (Statut 8)";
  if (u.phase === "refill_go" || u.phase === "refill") return "💧 En réapprovisionnement d'eau";
  if (u.phase === "maritime_to_shore" || u.phase === "int_maritime_to_shore") return "⛵ Navette mer ➔ côte (débarquement victimes au quai)";
  if (u.phase === "maritime_return_sea" || u.phase === "int_maritime_return_sea") return "⛵ Retour sur la zone en mer (recherches)";
  if (u.phase === "back") return "⮌ En retour vers sa caserne (Statut 1 · Dispo radio)";
  return "En mission (Statut " + u.status + ")";
}
window.getUnitBlockDiagnosis = getUnitBlockDiagnosis;

function adminForceEndUnitMission(unitId, opts){
  opts = opts || {};
  const instant = !!opts.instant; // true -> Statut 2 immédiat en caserne ; false -> Statut 1 retour caserne
  const u = (G.units || []).find(x => x && x.id === +unitId);
  if (!u) return false;
  const it = u.mission;
  const now = Date.now();

  // 1. Intervention classique : conserver l'engin dans it.units (0 pénalité, 100 % des points & € acquis !)
  if (it && !it.isSecondary && !it.isEnquete && !it.isCrise) {
    if (Array.isArray(it.units) && !it.units.some(x => x && x.id === u.id)) {
      if (!it.units.includes(u)) it.units.push(u);
    }
    if (!it.firstArrival) it.firstArrival = now;
    if (it.state === "open") it.state = "engaged";

    // Régulariser proprement toute victime prise en charge ou transportée par cet engin pour éviter de bloquer la clôture
    if (Array.isArray(it.victims)) {
      it.victims.forEach(v => {
        if (!v) return;
        if (v.id === u.transportVictimId || v.transportUnitId === u.id) {
          if (u.phase === "toHosp" || u.phase === "atHosp" || v.status === "en_transport") {
            v.status = v.hospitalId === "DOMICILE" ? "arrive_domicile" : "arrive_hopital";
            if (!v.hospitalId && (v.dest || (it.fiche && it.fiche.dest))) v.hospitalId = v.dest || it.fiche.dest;
          } else if ((!v.status || v.status === "sur_place") && isTransportUnit(u)) {
            const otherActiveTrans = (it.units || []).some(o => o && o.id !== u.id && isTransportUnit(o) && ["alert", "go", "scene"].includes(o.phase));
            if (!otherActiveTrans) {
              if (v.dest || v.hospitalId || (it.fiche && it.fiche.dest)) {
                v.hospitalId = v.hospitalId || v.dest || it.fiche.dest;
                v.status = v.hospitalId === "DOMICILE" ? "arrive_domicile" : "arrive_hopital";
              } else {
                v.status = "laisse_sur_place";
              }
            } else {
              v.transportUnitId = null;
            }
          }
        }
        if (v.rescueUnitId === u.id && (v.rescueStatus === "en_securisation" || v.rescueStatus === "en_zone")) {
          v.rescueStatus = "en_securite";
          v.rescueUnitId = null;
          v.rescueUnitName = "";
          v.rescueStartedAt = 0;
          v.rescueEndAt = 0;
        }
      });
    }

    // Si c'est un SMUR / médecin, valider l'examen médical pour ne bloquer aucun VSAV sur place
    if (isMedicalUnit(u) || u.t === "PCM" || u.t === "VLDSM") {
      u.smurExamDone = true;
      it.smurExamDone = true;
      it.medAssessed = true;
      if (typeof onSmurExamCompleted === "function") onSmurExamCompleted(it, u, now);
    }

    // Débloquer tout engin de l'intervention qui attendait ce type de véhicule en renfort
    if (Array.isArray(it.units)) {
      it.units.forEach(w => {
        if (w && w.id !== u.id && w.waitingFor && (w.waitingFor === u.t || unitMatchesNeedType(u, w.waitingFor))) {
          w.waitingFor = null;
          w.waitingForReinforcement = false;
        }
      });
    }

    if (u.phase === "int_maritime_to_shore" && Array.isArray(u.intShuttleVictimIds) && u.intShuttleVictimIds.length && Array.isArray(it.victims)) {
      const sidSet = new Set(u.intShuttleVictimIds.map(Number));
      it.victims.forEach(v => {
        if (v && sidSet.has(Number(v.id))) {
          v.atSea = false;
          v.rescueStatus = "en_securite";
          v.rescueUnitId = null;
          v.rescueEndAt = now;
        }
      });
      u.intShuttleVictimIds = [];
    }
    if ((u.phase === "toGarage" || u.towingVehicle) && typeof it.damagedVehiclesLeft === "number") {
      u.towingVehicle = false;
    }
    if ((u.phase === "int_maritime_tow_port" || u.phase === "atPort" || u.towingVessel) && typeof it.distressedVesselsLeft === "number") {
      u.towingVessel = false;
    }
    if (u.customBought && typeof markUnitMissionCompleted === "function") {
      markUnitMissionCompleted(u);
    }
    if (typeof maybeOpenEnqueteFromInt === "function" && typeof isPoliceUnit === "function" && isPoliceUnit(u)) {
      maybeOpenEnqueteFromInt(it, u);
    }
    if (it.timeline && typeof addIntLog === "function") {
      addIntLog(it, "🔧 [Admin] Fin de mission validée sans pénalité pour " + u.name + (instant ? " (retour immédiat caserne Statut 2)" : " (retour caserne Statut 1)"), "✅");
    }
  } else if (it && it.isSecondary) {
    if (it.req && it.req.status !== "done") {
      if (typeof finalizeSecondaryReqArrival === "function") {
        finalizeSecondaryReqArrival(u, it.req, { admin: true });
      } else {
        it.req.status = "done";
        it.req.assignedUnit = null;
        if (typeof markUnitMissionCompleted === "function") markUnitMissionCompleted(u);
        if (typeof awardMoney === "function") awardMoney(800, "Transport sanitaire terminé (" + (it.req.badge || "Hors régulation") + ")", { silent: true });
      }
    }
  } else if (it && it.isEnquete) {
    if (u.phase === "atHosp" && typeof onEnqAtCourtDone === "function") {
      onEnqAtCourtDone(u, now);
    } else if (u.phase === "scene" && typeof onEnqSceneDone === "function") {
      onEnqSceneDone(u, now);
    } else if (typeof onEnqUnitCanceled === "function") {
      onEnqUnitCanceled(u);
    }
  } else if (it && it.isCrise) {
    if (u.phase === "maritime_to_shore" && Array.isArray(u.criseShuttleVictimIds) && u.criseShuttleVictimIds.length && typeof G !== "undefined" && Array.isArray(G.crises)) {
      const cr = G.crises.find(x => x && x.id === it.criseId);
      if (cr && Array.isArray(cr.victims)) {
        const sidSet = new Set(u.criseShuttleVictimIds.map(String));
        cr.victims.forEach(v => {
          if (v && sidSet.has(String(v.id)) && v.rescueStatus === "en_debarquement") {
            v.rescueStatus = "en_securite";
            v.rescueUnitId = null;
            v.rescueEndAt = now;
          }
        });
      }
      u.criseShuttleVictimIds = [];
    }
    it.criseDone = true;
    if (typeof onCriseUnitCanceled === "function") {
      onCriseUnitCanceled(u);
    }
  }

  const home = (u.homePos && Array.isArray(u.homePos))
    ? u.homePos.slice()
    : ((typeof COMMUNES !== "undefined" && COMMUNES[u.st]) ? COMMUNES[u.st].slice() : (Array.isArray(u.pos) ? u.pos.slice() : [49.1829, -0.3707]));
  resetUnitMissionState(u);
  if (typeof initUnitWaterTank === "function") initUnitWaterTank(u, true);

  if (instant) {
    u.status = 2;
    u.shownStatus = 2;
    u._lastStatus = 2;
    u.phase = null;
    u.mission = null;
    u.to = null;
    u.from = null;
    u.legStart = 0;
    u.legDur = 0;
    u.pos = home.slice();
    say(u, "Fin de mission validée : disponible en caserne (Statut 2).", "in");
    logEv("🔧 [Admin] " + u.name + " remis disponible en caserne (Statut 2 · sans pénalité)", "ok");
  } else {
    say(u, "Fin de mission validée : retour disponible en caserne (Statut 1).", "in");
    logEv("🔧 [Admin] Fin de mission pour " + u.name + " · retour caserne (Statut 1 · sans pénalité)", "ok");
    setLeg(u, home, 1, "back");
  }

  // Si c'était le dernier véhicule actif d'une intervention classique dont les victimes/feux sont traités, clôturer normalement avec 100 % des points & €
  if (it && !it.closed && !it.isSecondary && !it.isEnquete && !it.isCrise && Array.isArray(it.units) && it.units.length > 0) {
    const VICTIM_DONE = ["arrive_hopital", "arrive_domicile", "laisse_sur_place", "refus", "decede"];
    const noUnitLeft = it.units.every(x => !x || x.mission !== it || x.phase === "back" || x.status === 1 || x.status === 2);
    if (noUnitLeft) {
      if (it.fire && !it.fire.extinguished) {
        it.fire.extinguished = true;
        it.fire.intensity = 0;
        it.fire.foyersActive = 0;
        it.fire.level = 0;
        it.fire.powerRemaining = 0;
      }
      if (it.victimDiscovery && !it.victimDiscovery.done) {
        it.victimDiscovery.done = true;
        it.victimDiscovery.pending = [];
      }
      const allVictimsDone = !it.victims || it.victims.length === 0 || it.victims.every(v => VICTIM_DONE.includes(v.status));
      if (allVictimsDone) {
        closeInt(it);
      }
    }
  }

  if (typeof emit === "function") emit();
  return true;
}
window.adminForceEndUnitMission = adminForceEndUnitMission;

function adminForceEndAllStuckUnits(mode, opts){
  opts = opts || {};
  const list = (G.units || []).filter(u => {
    if (!u) return false;
    if (u.status === 2 && !u.mission && !u.phase && !u.talk && !u.hold) return false;
    if (mode === "all") return true;
    return isUnitStuckOrWaiting(u);
  });
  let count = 0;
  list.forEach(u => {
    if (adminForceEndUnitMission(u.id, { instant: !!opts.instant })) count++;
  });
  return count;
}
window.adminForceEndAllStuckUnits = adminForceEndAllStuckUnits;

function adminForceCloseIntervention(intId, opts){
  opts = opts || {};
  const it = (G.ints || []).find(i => i && i.id === +intId && !i.closed);
  if (!it) return false;
  if (!it.firstArrival) it.firstArrival = Date.now();
  if (it.state === "open") it.state = "engaged";
  if (it.fire && !it.fire.extinguished) {
    it.fire.extinguished = true;
    it.fire.intensity = 0;
    it.fire.foyersActive = 0;
    it.fire.level = 0;
    it.fire.powerRemaining = 0;
  }
  if (it.victimDiscovery && !it.victimDiscovery.done) {
    it.victimDiscovery.done = true;
    it.victimDiscovery.pending = [];
  }
  if (Array.isArray(it.victims)) {
    it.victims.forEach(v => {
      if (!v) return;
      v.rescueStatus = "en_securite";
      if (!["arrive_hopital", "arrive_domicile", "laisse_sur_place", "refus", "decede"].includes(v.status)) {
        if (v.dest || v.hospitalId || (it.fiche && it.fiche.dest)) {
          v.hospitalId = v.hospitalId || v.dest || it.fiche.dest;
          v.status = v.hospitalId === "DOMICILE" ? "arrive_domicile" : "arrive_hopital";
        } else {
          v.status = "laisse_sur_place";
        }
      }
    });
  }
  const activeUnits = (G.units || []).filter(u => u && (u.mission === it || (u.mission && u.mission.id === it.id) || (it.units || []).some(x => x && x.id === u.id && u.status !== 2)));
  activeUnits.forEach(u => {
    adminForceEndUnitMission(u.id, { instant: !!opts.instant });
  });
  if (!it.closed) closeInt(it);
  if (typeof emit === "function") emit();
  return true;
}
window.adminForceCloseIntervention = adminForceCloseIntervention;

// Validation groupée en 1 clic des ordres standards sur une intervention (Mode Expert)
// Conserve les décisions d'évacuation nécessitant un choix d'hôpital explicite s'il n'est pas encore renseigné.
function applyBatchExpertStandard(intId){
  const it = (G.ints || []).find(x => x.id === intId) || (G.crises || []).find(x => x.id === intId);
  if (!it) return { applied: 0, skippedEvac: 0 };
  const pending = (G.units || []).filter(u => u.mission && (u.mission === it || u.mission.id === it.id || (u.mission.isCrise && u.mission.criseId === it.id)) && u.talk && u.talk.expertAction);
  let applied = 0, skippedEvac = 0;
  pending.forEach(u => {
    const ea = u.talk && u.talk.expertAction;
    if (!ea) return;
    let chosen = null;
    if (ea.kind === "arrival") {
      const hasEvacChoice = (ea.actions || []).some(a => a.id && a.id.indexOf("evac:") === 0) || (Array.isArray(ea.hospChoices) && ea.hospChoices.length > 0);
      if (hasEvacChoice) {
        if (ea.preHospId) chosen = "evac:" + ea.preHospId;
        else { skippedEvac++; return; }
      } else {
        const waitShore = (ea.actions || []).find(a => a.id === "wait_shore_victim");
        const pmaSt = (ea.actions || []).find(a => a.id === "crise_pma_standby");
        const work = (ea.actions || []).find(a => a.id && (a.id.indexOf("work:") === 0 || a.id.indexOf("as:") === 0));
        chosen = waitShore ? waitShore.id : (pmaSt ? pmaSt.id : (work ? work.id : (ea.actions && ea.actions[0] && ea.actions[0].id)));
      }
    } else if (ea.kind === "hosp_done") {
      chosen = "release";
    } else if (ea.kind === "scene_done") {
      const hasEvacChoice = (ea.actions || []).some(a => a.id && a.id.indexOf("evac:") === 0) || (Array.isArray(ea.hospChoices) && ea.hospChoices.length > 0);
      if (hasEvacChoice) {
        if (ea.preHospId) chosen = "evac:" + ea.preHospId;
        else { skippedEvac++; return; }
      } else {
        const ferryAct = (ea.actions || []).find(a => a.id === "ferry_shore");
        const towVesselAct = (ea.actions || []).find(a => a.id === "tow_vessel_port");
        const towAct = (ea.actions || []).find(a => a.id === "tow_garage");
        const fireBurning = !!(it && it.fire && !it.fire.extinguished);
        const fireAct = fireBurning ? (ea.actions || []).find(a => a.id && (a.id.indexOf("work:fire") === 0 || a.id.indexOf("work:water_supply") === 0 || a.id.indexOf("as:EXTINCTION") === 0 || a.id.indexOf("as:ALIMENTATION") === 0)) : null;
        const escort = (ea.actions || []).find(a => a.id === "escort");
        const rel = (ea.actions || []).find(a => a.id === "release" || a.id === "secondary_go");
        const nonRel = fireBurning ? (ea.actions || []).find(a => a && a.id && a.id !== "release" && (a.id.indexOf("work:") === 0 || a.id.indexOf("as:") === 0)) : null;
        chosen = (ferryAct && ferryAct.id) || (towVesselAct && towVesselAct.id) || (towAct && towAct.id) || (fireAct && fireAct.id) || (nonRel && nonRel.id) || (escort && escort.id) || (!fireBurning && rel && rel.id) || (rel && rel.id);
      }
    }
    if (chosen && applyExpertUnitAction(u.id, chosen)) applied++;
  });
  if (applied > 0) {
    logEv("🎓 Ordres standards validés en bloc (" + applied + " engin" + (applied > 1 ? "s" : "") + (skippedEvac ? ", " + skippedEvac + " évac. à orienter" : "") + ")", "ok");
    if (typeof emit === "function") emit();
  }
  return { applied, skippedEvac };
}
window.applyBatchExpertStandard = applyBatchExpertStandard;

// Contrôle de la transmission des statuts radio (probabilité pro / volontaire)
function checkStatusTx(u){
  if (u._lastStatus === undefined) { u._lastStatus = u.status; return; }
  if (u.status === u._lastStatus) return;
  const prev = sd(u);
  u._lastStatus = u.status;
  if (typeof statusTransmitted === "function" && !statusTransmitted(u)) {
    u.shownStatus = (prev === undefined ? u.status : prev);
    logEv("⚠ " + u.name + " n'a pas transmis son changement de statut", "bad");
  } else {
    u.shownStatus = undefined;
  }
}

// Boucle principale de simulation
let lastSecSpawn = Date.now();

function tick(){
  if (!sessionActive || sessionDeleted || simPaused) return;
  if (window.NET_ROLE === "guest") return; // en multijoueur, seul l'hôte fait avancer la simulation
  try {
    const now = Date.now();
    const rawAsDt = window._lastAsTickAt ? ((now - window._lastAsTickAt) / 1000) : 0;
    const dtAsSec = rawAsDt >= 0.15 ? Math.min(3.5, rawAsDt) : 0;
    if (!window._lastAsTickAt || dtAsSec > 0) window._lastAsTickAt = now;

    // 0. Fluctuation aléatoire réaliste de l'occupation des services hospitaliers (lits jamais vides)
    if (typeof tickHospitalBackgroundOccupancy === "function") {
      tickHospitalBackgroundOccupancy(dtAsSec || 1);
    }

    // 1. Délais d'expiration des appels entrants (5 min en Assisté, 8 min en Expert)
    const callTimeoutSec = (typeof getCallTimeoutSec === "function") ? getCallTimeoutSec() : CALL_TIMEOUT_SEC;
    G.calls.forEach(c => {
      if (c.state === "ringing" && now - c.born > callTimeoutSec * 1000) {
        c.state = "missed";
        if (!c.isTutorialTest) {
          G.missed++;
          addScore(-40, "Appel manqué (délai dépassé " + Math.round(callTimeoutSec / 60) + " min)");
          if (typeof window !== "undefined" && window.NET_ROLE !== "guest" && window.R14Rewards && typeof window.R14Rewards.recordPenaltyStreakReset === "function") {
            window.R14Rewards.recordPenaltyStreakReset("Appel manqué");
          }
        }
      }
    });
    G.calls = G.calls.filter(c => c.state === "ringing" || (c.state === "missed" && now - c.born < (callTimeoutSec + 20) * 1000) || c.state === "answered");

    // 2. Gestion automatique des missions secondaires (Transports programmés & SOS)
    if (!G.secondary) G.secondary = [];
    const coordTp = (typeof SET !== "undefined" && typeof SET.coordTransport !== "undefined") ? SET.coordTransport : true;
    const maxPending = (typeof SET !== "undefined" && typeof SET.secMaxPending === "number") ? SET.secMaxPending : 1;
    const intervalMin = (typeof SET !== "undefined" && typeof SET.secIntervalMin === "number") ? SET.secIntervalMin : 30;
    const secInterval = Math.max(120000, (intervalMin * 60 * 1000) / SPEED);

    if (!coordTp) {
      // Si la coordination des transports est désactivée, annuler automatiquement les demandes en attente (jamais les transferts/sorties hospitalières)
      G.secondary.filter(s => s && s.status === "pending" && !s.isRmedTransfer && !s.isHospDischargeReturn).forEach(s => { s.status = "canceled"; });
    } else {
      // Purge automatique des demandes excédentaires si la file dépasse maxPending (hors relai Mod-RMED & sorties hôpital)
      const pendingList = G.secondary.filter(s => s && s.status === "pending" && !s.isRmedTransfer && !s.isHospDischargeReturn);
      if (pendingList.length > maxPending) {
        const excess = pendingList.slice(maxPending);
        excess.forEach(s => { s.status = "canceled"; });
      }

      if (maxPending > 0 && (now - lastSecSpawn > secInterval)) {
        lastSecSpawn = now + (Math.random() * 60000);
        const pendingCount = G.secondary.filter(s => s.status === "pending").length;
        if (pendingCount < maxPending && typeof spawnSecondaryRequest === "function") {
          spawnSecondaryRequest();
        }
      }
    }

    // 3. Mise à jour de la flotte d'engins (isolée par engin pour éviter qu'une erreur ne bloque toute la flotte)
    G.units.forEach(u => {
     try {
      // Fin de la préparation / alerte au centre
      if (u.phase === "alert") {
        if (now >= u.alertUntil) {
          u.phase = "go";
          u.status = 3;
          u.legStart = now;
          if (u.durationSec) u.legDur = osrmLegSec(u, u.durationSec, true) * 1000;
          say(u, "Départ en intervention, en route vers " + (u.mission && u.mission.fiche ? u.mission.fiche.commune : "les lieux"));
          const distTxt = u.kmRoute ? Math.round(u.kmRoute) + " km" : Math.round(km(u.pos, u.to)) + " km";
          logEv(u.name + " quitte la remise · en route (" + distTxt + " · ~" + fmtMinSec(u.legDur / 1000) + ")", "ok");
          if (u.mission) addIntLog(u.mission, u.name + " quitte la caserne et part en route (délai ~" + fmtMinSec(u.legDur / 1000) + ")", "🚒");
          emit();
        }
      }

      // Transition douce si le joueur repasse du mode Expert au mode Assisté
      if (!expertControlOn(u) && ((u.talk && u.talk.expertAction) || (u.hold && (u.expertStage === "standby" || u.expertStage === "escort_wait" || u.expertStage === "hosp_done" || u.expertStage === "shore_wait")))) {
        if (u.talk && u.talk.expertAction) u.talk = null;
        u.hold = false;
        u.waitingForShoreVictim = false;
        u.expertStage = null;
        if (u.status === 5) u.status = (u.phase === "atHosp" ? 8 : 4);
      }

      // Réveil automatique si attente au quai maritime terminée / plus aucune victime en mer
      if (u.phase === "scene" && (u.waitingForShoreVictim || u.expertStage === "shore_wait")) {
        const itSh = u.mission;
        const stillWaitingSea = !!(itSh && !itSh.closed && typeof isLandUnitWaitingForSeaVictims === "function" && isLandUnitWaitingForSeaVictims(itSh, u));
        if (!itSh || itSh.closed || !stillWaitingSea) {
          u.waitingForShoreVictim = false;
          u.waitingFor = null;
          u.waitingForReinforcement = false;
          u.hold = false;
          u.expertStage = null;
          u.expertActionLabel = null;
          u.talk = null;
          if (u.status === 5) u.status = 4;
          const anyAliveLand = !!(itSh && !itSh.closed && Array.isArray(itSh.victims) && itSh.victims.some(v => v && !v.atSea && (!v.status || v.status === "sur_place")));
          if (!itSh || itSh.closed || (!anyAliveLand && Array.isArray(itSh.victims) && itSh.victims.length > 0)) {
            returnToCaserne(u);
            return;
          } else if (expertControlOn(u)) {
            expertPromptUnit(u, "arrival", now);
          } else {
            u.sceneAt = now;
            u.sceneDur = (typeof sceneDurationRealSec === "function" ? sceneDurationRealSec(u) : SCENE_SEC) * 1000;
            u.reportAt = now + Math.min(u.sceneDur * 0.6, (typeof reportDelayRealSec === "function" ? reportDelayRealSec(u) : 6.5) * 1000);
          }
        }
      }

      // Rapports radio intermédiaires sur les lieux
      if (u.phase === "scene" && u.reportAt && now >= u.reportAt && !u.talk) {
        u.reportAt = 0;
        try {
          if (typeof makeReport === "function") makeReport(u);
        } catch(err) {
          console.error("Erreur makeReport radio:", err);
        }
      }
      // Les messages radio restent ouverts tant que l'opérateur n'a pas validé la réception ou répondu à la demande
      if (u.talk && !u.talk.isHospWait && !u.talk.discoveredVictim && !u.talk.expertAction && (now - u.talk.at > 60000) && !u.talk.overdue) {
        u.talk.overdue = true;
        if (typeof addIntLog === "function" && u.mission) {
          addIntLog(u.mission, "Demande radio en attente de validation (" + u.name + ")", "📻");
        }
      }

      // Remplissage d'eau en caserne la plus proche (citerne vide)
      if (u.phase === "refill" && typeof tickUnitWaterRefill === "function") {
        tickUnitWaterRefill(u, now);
      }

      // Déplacement sur le réseau routier / maritime (y compris navettes réappro eau, débarquement côtier & remorquage garage)
      if (u.phase === "go" || u.phase === "back" || u.phase === "toHosp" || u.phase === "toGarage" || u.phase === "refill_go" || u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.phase === "int_maritime_to_shore" || u.phase === "int_maritime_return_sea" || u.phase === "int_maritime_tow_port") {
        if (u.brokenDown) {
          if (u.legStart && dtAsSec > 0) u.legStart += Math.round(dtAsSec * 1000);
          return;
        }
        const validRoute = Array.isArray(u.from) && u.from.length >= 2 && Number.isFinite(u.from[0]) && Number.isFinite(u.from[1])
          && Array.isArray(u.to) && u.to.length >= 2 && Number.isFinite(u.to[0]) && Number.isFinite(u.to[1])
          && Number.isFinite(u.legStart) && Number.isFinite(u.legDur) && u.legDur > 0;
        const f = validRoute ? Math.max(0, Math.min(1, (now - u.legStart) / Math.max(1000, u.legDur))) : 1;
        if (!validRoute) {
          const fallbackPos = (Array.isArray(u.to) && Number.isFinite(u.to[0])) ? u.to.slice() : ((Array.isArray(u.homePos) && Number.isFinite(u.homePos[0])) ? u.homePos.slice() : (Array.isArray(u.pos) ? u.pos.slice() : [49.18, -0.37]));
          u.pos = fallbackPos;
        } else {
          const nxt = u.route ? along(u.route, f) : [u.from[0] + (u.to[0] - u.from[0]) * f, u.from[1] + (u.to[1] - u.from[1]) * f];
          if (Array.isArray(nxt) && Number.isFinite(nxt[0]) && Number.isFinite(nxt[1])) u.pos = nxt;
        }

        if (f >= 1) {
          if (u.phase === "refill_go") {
            if (typeof onUnitArriveRefillStation === "function") onUnitArriveRefillStation(u, now);
            return;
          } else if (u.phase === "maritime_to_shore") {
            if (typeof onCriseMaritimeArriveShore === "function") onCriseMaritimeArriveShore(u, now);
            return;
          } else if (u.phase === "maritime_return_sea") {
            if (typeof onCriseMaritimeReturnSea === "function") onCriseMaritimeReturnSea(u, now);
            return;
          } else if (u.phase === "int_maritime_to_shore") {
            onIntMaritimeArriveShore(u, now);
            return;
          } else if (u.phase === "int_maritime_return_sea") {
            onIntMaritimeReturnSea(u, now);
            return;
          } else if (u.phase === "int_maritime_tow_port") {
            onIntMaritimeArrivePort(u, now);
            return;
          } else if (u.phase === "toGarage") {
            const it = u.mission;
            u.towingVehicle = false;
            u.status = 8;
            u.phase = "atGarage";
            u.sceneAt = now;
            u.talk = null;
            u.hold = false;
            u.expertStage = null;
            u.garageDur = Math.max(4000, Math.round(12000 / Math.max(1, SPEED * 0.5)));
            const gName = u.garageDestName || "garage le plus proche";
            say(u, "Arrivé au " + gName + " · dépose du véhicule accidenté (Statut 8).");
            logEv("🔧 " + u.name + " dépose le véhicule accidenté à " + gName, "ok");
            if (it && it.timeline) addIntLog(it, "🔧 " + u.name + " arrivé à " + gName + " · dépose du véhicule accidenté (Statut 8)", "🚗");
            return;
          } else if (u.phase === "go") {
            const it = u.mission;
            if (it && it.isEnquete && typeof onEnqUnitArrive === "function") {
              onEnqUnitArrive(u, now);
              return;
            } else if (it && it.isCrise && typeof onCriseUnitArrive === "function") {
              onCriseUnitArrive(u, now);
              return;
            } else if (u._returningFromRefill) {
              u._returningFromRefill = false;
              u.status = 4;
              u.phase = "scene";
              u.sceneAt = now;
              if (it && !it.closed && it.fire && !it.fire.extinguished) {
                const spR = typeof getWaterTankSpec === "function" ? getWaterTankSpec(u) : null;
                const resumeAs = u._resumeAttackActionId || "EXTINCTION_LDV500";
                const resumeActObj = (typeof AS_ACTIONS !== "undefined" && AS_ACTIONS[resumeAs]) || null;
                const isSupResume = !!(resumeActObj ? resumeActObj.supply : (spR && spR.isSupply && resumeAs !== "EXTINCTION_LANCE_CANON"));
                u.fireSupplying = isSupResume;
                u.fireAttacking = !isSupResume;
                u.expertStage = "working";
                u.asCurrentActionId = resumeAs;
                u.expertActionLabel = u._resumeAttackLabel || (isSupResume ? "💧 Alimentation hydraulique (reprise après réappro)" : "🔥 Extinction (reprise après réappro eau)");
                u.hold = false;
                u.talk = null;
                u.sceneDur = 15000;
                say(u, "De retour sur le sinistre avec citerne pleine (" + u.waterCap + " L) · reprise de l'opération !");
                if (it.timeline) addIntLog(it, "🚒 " + u.name + " de retour citerne pleine (" + u.waterCap + " L) : reprise immédiate sur le foyer !", "🔥");
              } else {
                u.fireAttacking = false;
                u.fireSupplying = false;
                u.sceneDur = 5000;
                say(u, "De retour avec citerne pleine · feu déjà éteint");
              }
            } else {
              u.status = 4;
              u.phase = "scene";
              u.sceneAt = now;
              const isRelay = !!(it && !it.isSecondary && !it.isEnquete && !it.isCrise && typeof hasSmurMedicalBilanOnScene === "function" && hasSmurMedicalBilanOnScene(it, u));
              const isWaitingShore = !!(it && !expertControlOn(u) && isLandCareOrTransportUnit(u) && isLandUnitWaitingForSeaVictims(it, u));
              if (isWaitingShore) {
                const shoreW = resolveIntShorePoint(it);
                u.waitingForShoreVictim = true;
                u.expertStage = "shore_wait";
                u.hold = true;
                u.talk = null;
                u.sceneDur = 0;
                u.reportAt = 0;
                u.expertActionLabel = "En attente de la victime au quai (" + shoreW.name + ")";
              } else if (isRelay) {
                u.smurRelay = true;
                u.medicalized = true;
                // Relais transport direct auprès du SMUR/PCM : aucun bilan secouriste redondant
                u.sceneDur = 4000;
                u.reportAt = 0;
              } else {
                u.sceneDur = (typeof sceneDurationRealSec === "function" ? sceneDurationRealSec(u) : SCENE_SEC) * 1000;
                u.reportAt = now + Math.min(u.sceneDur * 0.6, (typeof reportDelayRealSec === "function" ? reportDelayRealSec(u) : 6.5) * 1000);
              }
              say(u, isWaitingShore ? ("au point de débarquement (" + resolveIntShorePoint(it).name + ") · attend la victime en mer") : (isRelay ? "sur place en relais transport du SMUR (bilan déjà fait)" : "sur place"));
              if (it && it.isSecondary) {
                if (it.req && it.req.type !== "sos" && it.req.orig !== it.req.dest && typeof getSecReadiness === "function") {
                  const rdSec = getSecReadiness(it.req);
                  if (!rdSec.readyToDepart) {
                    u.waitingFor = rdSec.missingTransport ? "AMB/VSAV" : (rdSec.missingMedical ? "SMUR" : "PARTNER");
                    say(u, "sur place · " + rdSec.waitReason);
                    logEv("⏳ " + u.name + " arrivé à " + (it.req.orig || "origine") + " — " + rdSec.waitReason, "warn");
                  } else {
                    rdSec.units.forEach(x => {
                      x.waitingFor = null;
                      if (x.phase === "scene") x.sceneDur = Math.min(x.sceneDur || 8000, 6000);
                    });
                    logEv("✅ Équipe complète sur place (" + rdSec.units.map(x => x.name).join(" + ") + ") · préparation du départ vers " + (it.req.dest || "destination"), "ok");
                  }
                } else {
                  logEv(u.name + " sur place pour mission hors régulation (" + (it.req ? it.req.title : "") + ")", "ok");
                }
                addIntLog(it, u.name + " sur place (Bilan en cours)", "📍");
              } else if (isRelay && it) {
                logEv("🚑 " + u.name + " en relais direct du SMUR (" + (it.fiche.commune || "?") + ") · prêt pour transport sans nouveau bilan", "ok", "p2");
                addIntLog(it, "🚑 " + u.name + " arrivé en renfort transport auprès du SMUR (bilan médical déjà fait · demande transport directe)", "🩺");
              } else if (it && !it.firstArrival) {
                it.firstArrival = now;
                logEv(u.name + " sur place (" + (it.fiche.commune || "?") + ") · durée estimée ~" + Math.round(u.sceneDur * SPEED / 60000) + " min", "ok");
                addIntLog(it, u.name + " arrivé sur les lieux (Statut 4 - Bilan)", "📍");
              } else if (it) {
                addIntLog(it, u.name + " arrivé sur les lieux (Statut 4)", "📍");
              }
              if (it && !it.isSecondary && !it.isEnquete && !it.isCrise && !isMedicalUnit(u) && !u.t.includes("POLICE") && !u.t.includes("GEND") && !u.t.includes("PM") && Array.isArray(it.victims)) {
                if (typeof ensureVictimClinicalState === "function") {
                  it.victims.forEach(vx => { if (vx) ensureVictimClinicalState(vx, it); });
                }
                const canAssessVic = vx => vx && vx.status === "sur_place" && (isMaritimeUnit(u) || isAirUnit(u) || !vx.atSea);
                const acrVic = it.victims.find(vx => canAssessVic(vx) && isVictimAcrNeedingSmur(vx) && !vx.smurCared);
                if (acrVic) {
                  addIntLog(it, "🚨 Arrêt cardiaque détecté (" + (acrVic.name || "Victime") + ") · Réanimation immédiate + demande SMUR obligatoire.", "❤️");
                  ensureAcrMandatorySmurRequest(it, u, now);
                } else {
                  const crit30Vic = it.victims.find(vx => canAssessVic(vx) && !vx.smurCared && typeof vx.hp === "number" && Number.isFinite(vx.hp) && vx.hp < 30);
                  if (crit30Vic) {
                    ensureCriticalHpSmurRequest(it, u, now);
                  }
                }
              }
            }

            // Coordination dynamique à l'arrivée : Commandement de domaine (-20%/-28%) & Renfort même type/rôle sur place
            if (it && !it.isSecondary && !it.isEnquete && !it.isCrise) {
              if (typeof applyCommandArrivalBoost === "function") applyCommandArrivalBoost(it, u, now);
              if (typeof applySameTypeArrivalBoost === "function") applySameTypeArrivalBoost(it, u, now);
            }

            // Gestion de l'arrivée d'un renfort médical (SMUR / UMH / H-SMUR / PCM / VLDSM) et jonction avec les VSAV/AMB déjà sur place
            if ((isMedicalUnit(u) || u.t === "PCM" || u.t === "VLDSM") && it && !it.isSecondary && !it.isEnquete && !it.isCrise) {
              u.smurExamDone = false;
              if (isTransportUnit(u)) u.medicalized = true;
              const sceneTrans = (it.units || []).filter(x => x && x.id !== u.id && isTransportUnit(x) && !isMedicalUnit(x) && x.phase === "scene");
              const waitingList = sceneTrans.filter(x => x.waitingFor === "SMUR" || x.waitingForReinforcement || x.smurRequested);
              if (waitingList.length) {
                const waitNames = waitingList.map(x => x.name).join(", ");
                u.sceneDur = Math.min(u.sceneDur || 15000, 15000);
                waitingList.forEach(w => {
                  // Le VSAV/AMB reste bloqué sur place tant que le médecin SMUR n'a pas TERMINÉ son examen médical !
                  w.waitingFor = "SMUR";
                  w.waitingForReinforcement = true;
                  w.smurRequested = true;
                  w.smurRelay = false;
                  if (w.talk && (w.talk.isHospWait || (w.talk.expertAction && Array.isArray(w.talk.expertAction.hospChoices) && w.talk.expertAction.hospChoices.length))) {
                    w.talk = null;
                    w.hold = false;
                  }
                });
                addIntLog(it, "🩺 Équipe " + u.name + " sur les lieux : jonction médicale avec " + waitNames + ". Examen médical du patient en cours avant toute évacuation.", "🩺");
                logEv("🩺 " + u.name + " sur les lieux : examen médical en cours auprès de " + waitNames, "ok", "p2");
                say(u, "Sur les lieux, jonction avec " + waitNames + ", examen médical du patient en cours.");
              } else if (sceneTrans.length) {
                sceneTrans.forEach(w => {
                  if (w.talk && (w.talk.isHospWait || (w.talk.expertAction && Array.isArray(w.talk.expertAction.hospChoices) && w.talk.expertAction.hospChoices.length))) {
                    w.talk = null;
                    w.hold = false;
                  }
                });
                addIntLog(it, "🩺 Équipe " + u.name + " sur les lieux auprès de " + sceneTrans.map(x => x.name).join(", ") + " : examen médical du patient en cours.", "🩺");
              }
            }
            if (it) resolveReinforcementWaiters(it, u);
          } else if (u.phase === "back") {
            say(u, "disponible en caserne");
            u.status = 2;
            u.phase = null;
            u.mission = null;
            u.transportVictimId = null;
            u.to = null;
            u.from = null;
            u.legDur = 0;
            resetUnitMissionState(u);
            if (typeof initUnitWaterTank === "function") initUnitWaterTank(u, true);
            u.pos = (u.homePos && Array.isArray(u.homePos)) ? u.homePos.slice() : (COMMUNES[u.st] ? COMMUNES[u.st].slice() : u.pos);
            if (u.groupementBorrowed) {
              try {
                if (u.mk && typeof map !== "undefined" && map && map.removeLayer) map.removeLayer(u.mk);
                if (u.routeLine && typeof map !== "undefined" && map && map.removeLayer) map.removeLayer(u.routeLine);
              } catch(e) {}
              G.units = (G.units || []).filter(x => x && x.id !== u.id);
              return;
            }
          } else if (u.phase === "toHosp") {
            const it = u.mission;
            if (it && it.isEnquete && typeof onEnqArriveCourt === "function") {
              if (onEnqArriveCourt(u, now) === false) returnToCaserne(u);
            } else if (it && it.isCrise && !it.isCriseEvac && !it.isCriseDcdEvac && typeof onCriseEscortArrive === "function") {
              onCriseEscortArrive(u, now);
            } else {
              u.status = 8;
              u.phase = "atHosp";
              u.sceneAt = now;
              u.talk = null;
              u.hold = false;
              u.expertStage = null;
              u._hospLoadId = null;
              u.hospDur = (it && it.isCrise && it.isCriseDcdEvac)
                ? 6000
                : ((typeof hospDurationRealSec === "function" ? hospDurationRealSec() : HOSP_SEC) * 1000);
              say(u, (it && it.isCriseDcdEvac) ? "arrivé à l'IML / Chambre mortuaire" : "arrivé à destination");
              if (it && it.isCrise && (it.isCriseEvac || it.isCriseDcdEvac) && typeof onCriseEvacArriveHosp === "function") {
                onCriseEvacArriveHosp(u, now);
              } else if (it && it.isSecondary) {
                if (typeof finalizeSecondaryReqArrival === "function") {
                  finalizeSecondaryReqArrival(u, it.req, { admin: false });
                } else if (it.req) {
                  it.req.status = "done";
                  it.req.assignedUnit = null;
                  if (typeof markUnitMissionCompleted === "function") markUnitMissionCompleted(u);
                  if (typeof awardMoney === "function") awardMoney(800, "Transport sanitaire terminé (" + (it.req.badge || "Hors régulation") + ")");
                  logEv(u.name + " a finalisé le transport : " + it.req.title + " (" + it.req.dest + ")", "ok");
                }
                addIntLog(it, u.name + " arrivé à destination : " + (it.req ? it.req.dest : "destination") + " (Statut 8)", "🏥");
              } else if (u._isPfImlTransport || u.t === "PF") {
                u._isPfImlTransport = false;
                u.hospDur = 6000;
                if (it && it.victims) {
                  it.victims.filter(vx => vx && vx.status === "decede").forEach(vx => { vx.imlTransported = true; });
                }
                const imlDest = u._imlDestName || "l'IML / Chambre mortuaire";
                u._imlDestName = null;
                logEv("🕊️ " + u.name + " arrivé à " + imlDest + " (Statut 8)", "ok");
                addIntLog(it, "🕊️ " + u.name + " arrivé à " + imlDest + " (Statut 8)", "🕊️");
              } else if (it && it.victims && u.transportVictimId) {
              const v = it.victims.find(x => x.id === u.transportVictimId);
              if (v) {
                if (v.hospitalId === "DOMICILE") {
                  const hd = homeDestOf(it, "DOMICILE");
                  v.status = "arrive_domicile";
                  logEv((v.name || "Patient") + " raccompagné : " + (hd ? hd.n : "domicile"), "ok");
                  addIntLog(it, u.name + " et " + (v.name || "le patient") + " arrivés à destination : " + (hd ? hd.n : "domicile") + " - Statut 8", "🏠");
                } else {
                v.status = "arrive_hopital";
                const h = (G.hosp || HOSPITALS).find(x => x.id === v.hospitalId);
                if (h && typeof admitPatientToHospitalRmed === "function") admitPatientToHospitalRmed(h, it, v);
                logEv(v.name + " admis aux urgences (" + (h ? h.n : "Hôpital") + ")", "ok");
                addIntLog(it, u.name + " et " + v.name + " arrivés aux urgences (" + (h ? h.n : "Hôpital") + ") - Statut 8", "🏥");
                }
              }
            }
          }
          }
        }
      }
      // Navette maritime automatique dès qu'une unité nautique/aérienne a repêché une victime à bord sur intervention en mer !
      if (u.phase === "scene" && !u.hold && !u.talk && u.mission && !u.mission.isCrise && !u.mission.isSecondary && !u.mission.isEnquete && isMaritimeInt(u.mission) && isMaritimeRescueCarrier(u)) {
        const itSea = u.mission;
        const capSea = maritimeIntCarrierCap(u);
        const aboardSea = (itSea.victims || []).filter(v => v && v.atSea && v.rescueUnitId === u.id && v.rescueStatus === "abord_navire");
        const inSecSea = (itSea.victims || []).some(v => v && v.rescueUnitId === u.id && v.rescueStatus === "en_securisation");
        const moreEnZone = (itSea.victims || []).some(v => v && v.atSea && (!v.status || v.status === "sur_place") && v.rescueStatus === "en_zone");
        if (aboardSea.length > 0 && !inSecSea && (aboardSea.length >= capSea || !moreEnZone)) {
          const isFullExpSea = (typeof isFicheExpertMode === "function") ? isFicheExpertMode(itSea) : (typeof SET !== "undefined" && SET.gameMode === "expert");
          if (isFullExpSea) {
            if (u.expertStage !== "scene_done") expertPromptUnit(u, "scene_done", now);
          } else {
            launchIntMaritimeShuttle(itSea, u, now);
          }
          checkStatusTx(u);
          return;
        }
      }
      if (expertControlOn(u) && u.phase === "scene" && !u.expertStage && !(u.mission && (u.mission.isEnquete || u.mission.isCriseInv || u.mission.isCrisePmaStandby || u.mission.isCriseDispositifHold))) {
        if (expertAutoArrivalOn(u)) {
          const ea = buildExpertAction(u, "arrival");
          const primary = ea && Array.isArray(ea.actions) ? ea.actions[0] : null;
          if (ea && ea.isShoreWait && primary && primary.id === "wait_shore_victim") {
            applyExpertUnitAction(u.id, "wait_shore_victim");
          } else if (primary && primary.id && (primary.id.indexOf("work:") === 0 || primary.id.indexOf("as:") === 0)) {
            const isAs = primary.id.indexOf("as:") === 0;
            const asId = isAs ? primary.id.slice(3) : null;
            const asAct = (asId && typeof AS_ACTIONS !== "undefined" && AS_ACTIONS[asId]) || null;
            const sub = isAs ? asId : primary.id.slice(5);
            const cleanLbl = (primary.label || "Opération sur les lieux").replace(/^[^\wÀ-ÿ]+/u, "").trim();
            const baseDur = (typeof sceneDurationRealSec === "function" ? sceneDurationRealSec(u) : (typeof SCENE_SEC !== "undefined" ? SCENE_SEC : 20)) * 1000;
            u._baseSceneDur = baseDur;
            const factor = (u.mission && u.mission.isCrise) ? 1.0 : (asAct ? (asAct.dur || 0.85) : ((sub === "recon" || sub === "transport_prep" || sub === "deblai" || sub === "continue") ? 0.65 : 1.0));
            u.expertStage = "working";
            u.expertActionLabel = cleanLbl;
            if (isAs) {
              u.asCurrentActionId = asId;
              if (!Array.isArray(u.asStepsDone)) u.asStepsDone = [];
              if (!u.asStepsDone.includes(asId)) u.asStepsDone.push(asId);
              u.fireAttacking = !!(asAct && asAct.attack);
              u.fireSupplying = !!(asAct && asAct.supply);
            } else {
              u.fireAttacking = ["fire", "foam_attack", "water_drop", "retardant_drop", "robot_cannon", "bea_rescue", "ladder"].includes(sub);
              u.fireSupplying = ["water_supply", "pumping"].includes(sub);
            }
            u.hold = false;
            u.talk = null;
            u.status = 4;
            u.sceneAt = now;
            u.sceneDur = Math.max(4000, Math.round(baseDur * factor));
            if (!u.expertReportedOnce && u.mission && !u.mission.isSecondary && !u.reportAt) {
              u.expertReportedOnce = true;
              u.reportAt = now + Math.min(2500, Math.round(u.sceneDur * 0.35));
            }
            if ((sub === "medical" || (asAct && asAct.med)) && u.mission && Array.isArray(u.mission.units)) {
              u.mission.units.forEach(x => { if (isExpertTransportUnit(x) && x.phase === "scene") x.medicalized = true; });
            } else if (isMedicalUnit(u)) {
              u.medicalized = true;
            }
          } else {
            expertPromptUnit(u, "arrival", now);
          }
        } else {
          expertPromptUnit(u, "arrival", now);
        }
      } else if (u.phase === "scene" && !u.hold && (!u.talk || (u.mission && (u.mission.isEnquete || u.mission.isCrise || (u.mission.isSecondary && !expertControlOn(u))))) && now - u.sceneAt > (u.sceneDur || SCENE_SEC * 1000)) {
        const it = u.mission;
        if (it && it.isEnquete && typeof onEnqSceneDone === "function") {
          onEnqSceneDone(u, now);
          return;
        } else if (it && it.isCrise && typeof onCriseSceneDone === "function") {
          onCriseSceneDone(u, now);
          return;
        } else if (it && !it.isSecondary && isSignalingUnit(u) && getSignalingHoldReason(it, u)) {
          // Un véhicule de signalisation (DIRNO, DIR, VBAL, VTUBAL, DEV_BAL) ne quitte jamais les lieux tant qu'un véhicule accidenté ou un autre moyen de secours est encore sur zone
          u.sceneDur = Math.max(u.sceneDur || 0, (now - u.sceneAt) + 5000);
          checkStatusTx(u);
          return;
        } else if (it && !it.isSecondary && isMaritimeInt(it) && isMaritimeRescueCarrier(u) && Array.isArray(it.victims) && it.victims.some(v => v && v.atSea && (!v.status || v.status === "sur_place") && v.rescueStatus !== "en_navette_mer")) {
          const isFullExpScene = (typeof isFicheExpertMode === "function") ? isFicheExpertMode(it) : (typeof SET !== "undefined" && SET.gameMode === "expert");
          if (isFullExpScene) {
            if (u.expertStage !== "scene_done") expertPromptUnit(u, "scene_done", now);
            checkStatusTx(u);
            return;
          }
          if (launchIntMaritimeShuttle(it, u, now)) {
            checkStatusTx(u);
            return;
          }
          u.sceneDur = Math.max(u.sceneDur || 0, (now - u.sceneAt) + 6000);
          checkStatusTx(u);
          return;
        } else if (it && !it.isSecondary && isMaritimeInt(it) && (it.distressedVesselsLeft || 0) > 0 && canUnitTowVessel(it, u)) {
          const isFullExpTow = (typeof isFicheExpertMode === "function") ? isFicheExpertMode(it) : (typeof SET !== "undefined" && SET.gameMode === "expert");
          if (isFullExpTow) {
            if (u.expertStage !== "scene_done") expertPromptUnit(u, "scene_done", now);
          } else {
            startMaritimeVesselTow(it, u, now);
          }
          checkStatusTx(u);
          return;
        } else if (it && !it.isSecondary && INT_PRIMARY_SEARCH_TYPES.includes(u.t) && hasIntSearchOrRescueActive(it)) {
          // Les équipes de recherche, d'extinction et de dégagement poursuivent tant que des victimes restent à localiser ou mettre en sécurité
          u.sceneDur = Math.max(u.sceneDur || 0, (now - u.sceneAt) + 8000);
          checkStatusTx(u);
          return;
        } else if (expertControlOn(u)) {
          if (u.expertStage !== "scene_done") {
            if (it && it.isSecondary) {
              if (it.req && it.req.type !== "sos" && it.req.orig !== it.req.dest && typeof getSecReadiness === "function") {
                const rdExp = getSecReadiness(it.req);
                if (!rdExp.readyToDepart) {
                  u.waitingFor = rdExp.missingTransport ? "AMB/VSAV" : (rdExp.missingMedical ? "SMUR" : "PARTNER");
                  u.sceneDur = Math.max(u.sceneDur || 0, (now - u.sceneAt) + 4000);
                  checkStatusTx(u);
                  return;
                }
              }
              expertPromptUnit(u, "scene_done", now);
            } else if (it) {
              if ((isMedicalUnit(u) || u.t === "PCM" || u.t === "VLDSM") && u.expertStage === "working" && !u.smurExamDone) {
                onSmurExamCompleted(it, u, now);
                if (Array.isArray(it.victims) && typeof stabilizeVictimClinical === "function") {
                  it.victims.forEach(v => stabilizeVictimClinical(v, 14, { medical: true, it }));
                }
              }
              const isAmb = isExpertTransportUnit(u);
              if (isAmb && isMedicalUnit(u)) u.medicalized = true;
              if (holdTransportForReinforcement(it, u, now)) return;
              let assignedVictim = null;
              if (isAmb && Array.isArray(it.victims) && it.victims.length > 0) {
                const freeV = x => !x.transportUnitId || !it.units.some(o => o.id === x.transportUnitId && o.id !== u.id && o.phase === "scene");
                assignedVictim = it.victims.find(x => x.transportUnitId === u.id && x.status === "sur_place" && isIntVictimSecured(x));
                if (!assignedVictim) assignedVictim = it.victims.find(x => x.status === "sur_place" && isIntVictimSecured(x) && freeV(x));
                if (!assignedVictim && !it.victimDiscovery && it.call && it.call.dossier && Array.isArray(it.call.dossier.patients) && it.call.dossier.patients.length > it.victims.length && typeof addVictimToInt === "function") {
                  const P = it.call.dossier.patients[it.victims.length];
                  assignedVictim = addVictimToInt(it, { name: P.name, age: P.age, sex: P.sex, conscious: P.conscious, breathing: P.breathing, complaint: P.complaint });
                  if (assignedVictim) { assignedVictim.slot = it.victims.length; addIntLog(it, u.name + " prend en charge une victime supplémentaire trouvée sur place : " + (P.name || "victime #" + assignedVictim.id), "👥"); }
                }
                if (assignedVictim && !assignedVictim.transportUnitId) assignedVictim.transportUnitId = u.id;
              }
              if (isAmb && !assignedVictim && (hasIntSearchOrRescueActive(it) || (isMaritimeInt(it) && Array.isArray(it.victims) && it.victims.some(v => v && v.atSea)))) {
                maybeAskRescueForTrappedInt(it, u);
                u.sceneDur = Math.max(u.sceneDur || 0, (now - u.sceneAt) + 6000);
                checkStatusTx(u);
                return;
              }
              expertPromptUnit(u, "scene_done", now, assignedVictim ? { victim: assignedVictim } : undefined);
            } else {
              returnToCaserne(u);
            }
          }
          checkStatusTx(u);
          return;
        }
        if (it && it.isSecondary) {
          // Mission secondaire : consultation SOS ou transport inter-sites / retour domicile
          if (it.req.type === "sos" || it.req.orig === it.req.dest) {
            it.req.status = "done";
            it.req.completedBy = u.name;
            if (typeof markUnitMissionCompleted === "function") markUnitMissionCompleted(u);
            if (typeof awardMoney === "function") awardMoney(800, "Visite SOS Médecins terminée");
            logEv(u.name + " consultation terminée à domicile (" + it.req.patient + ")", "ok");
            addIntLog(it, u.name + " consultation terminée à domicile, retour disponible", "🔄");
            returnToCaserne(u);
          } else {
            const rdSec = typeof getSecReadiness === "function" ? getSecReadiness(it.req) : null;
            if (rdSec && !rdSec.readyToDepart) {
              u.waitingFor = rdSec.missingTransport ? "AMB/VSAV" : (rdSec.missingMedical ? "SMUR" : "PARTNER");
              u.sceneDur = Math.max(u.sceneDur || 0, (now - u.sceneAt) + 4000);
              checkStatusTx(u);
              return;
            }
            if (rdSec && rdSec.units.length > 1) {
              const stillPrep = rdSec.units.some(x => x.id !== u.id && x.phase === "scene" && (now - (x.sceneAt || now)) < Math.min(x.sceneDur || 5000, 5000));
              if (stillPrep) {
                u.sceneDur = Math.max(u.sceneDur || 0, (now - u.sceneAt) + 2500);
                checkStatusTx(u);
                return;
              }
            }
            if (typeof startSecondaryTransferDeparture === "function" && startSecondaryTransferDeparture(it.req, now)) {
              checkStatusTx(u);
              return;
            }
            u.status = 7;
            u.phase = "toHosp";
            setLeg(u, it.req.destPos.slice(), 7, "toHosp");
            logEv(u.name + " transporte " + it.req.patient + " vers " + it.req.dest, "ok");
            say(u, "Départ en transport vers " + it.req.dest);
            addIntLog(it, u.name + " transporte " + it.req.patient + " vers " + it.req.dest + " (Statut 7)", "🚑");
          }
        } else if (it) {
          if ((isMedicalUnit(u) || u.t === "PCM" || u.t === "VLDSM") && !u.smurExamDone) {
            onSmurExamCompleted(it, u, now);
            if (Array.isArray(it.victims) && typeof stabilizeVictimClinical === "function") {
              it.victims.forEach(v => stabilizeVictimClinical(v, 14, { medical: true, resuscitate: typeof isVictimAcrNeedingSmur === "function" ? isVictimAcrNeedingSmur(v) : false, it }));
            }
          }
          const isAmb = isTransportUnit(u);
          if (isAmb && Array.isArray(it.victims) && typeof stabilizeVictimClinical === "function") {
            it.victims.forEach(v => {
              if (typeof isVictimAcrNeedingSmur === "function" && isVictimAcrNeedingSmur(v) && !v.cprActive) {
                stabilizeVictimClinical(v, 8, { medical: false, resuscitate: true, it });
              } else if (!v.stabilized) {
                stabilizeVictimClinical(v, 8, { medical: false, it });
              }
            });
          }
          if (isAmb && isMedicalUnit(u)) u.medicalized = true;

          // Si le véhicule est en attente d'un renfort (ex: SMUR pour examen médical / médicalisation), il ne doit JAMAIS partir ni demander d'hôpital avant la fin de l'examen !
          if (holdTransportForReinforcement(it, u, now)) return;

          if (isAmb && Array.isArray(it.victims) && it.victims.length > 0) {
            // Recherche d'une victime déjà mise en sécurité nécessitant un transport vers hôpital
            // chaque VSAV / ambulance prend en charge SA victime (réservation), les autres prennent les suivantes
            const freeV = x => !x.transportUnitId || !it.units.some(o => o.id === x.transportUnitId && o.id !== u.id && o.phase === "scene");
            let v = it.victims.find(x => x.transportUnitId === u.id && x.status === "sur_place" && isIntVictimSecured(x));
            if (!v) v = it.victims.find(x => x.status === "sur_place" && isIntVictimSecured(x) && freeV(x));
            // Aucune victime libre mais l'appelant en avait signalé d'autres (legacy hors victimDiscovery) : l'équipage les trouve sur place
            if (!v && !it.victimDiscovery && it.call && it.call.dossier && Array.isArray(it.call.dossier.patients) && it.call.dossier.patients.length > it.victims.length && typeof addVictimToInt === "function") {
              const P = it.call.dossier.patients[it.victims.length];
              v = addVictimToInt(it, { name: P.name, age: P.age, sex: P.sex, conscious: P.conscious, breathing: P.breathing, complaint: P.complaint });
              if (v) { v.slot = it.victims.length; addIntLog(it, u.name + " prend en charge une victime supplémentaire trouvée sur place : " + (P.name || "victime #" + v.id), "👥"); }
            }
            if (v && !v.transportUnitId) v.transportUnitId = u.id;

            if (!v && hasIntSearchOrRescueActive(it)) {
              maybeAskRescueForTrappedInt(it, u);
              return;
            }

            if (v) {
              let targetDest = v.dest || (it.victims.length === 1 ? it.fiche.dest : "");
              let h = HOSPITALS.find(x => x.id === targetDest) || homeDestOf(it, targetDest);
              // Option 1 : Régulation 100% Manuelle & Réaliste
              // L'engin ne part JAMAIS de lui-même. S'il n'a pas de destination, il passe un appel radio et attend vos ordres.
              if (!h) {
                if (!u.talk || !u.talk.isHospWait) {
                  const vLbl = v.name ? (v.name + " (Victime #" + v.id + ")") : ("Victime #" + v.id);
                  const askTxt = u.smurRelay
                    ? ("CTA / SAMU 14 : Relais transport " + u.name + " auprès du SMUR terminé pour " + vLbl + " (" + (v.pzc || "SAU/Déchoquage") + "). Patient brancardé et médicalisé : demandons hôpital d'accueil pour évacuation.")
                    : (u.medicalized
                      ? ("CTA / SAMU 14 : Bilan médical SMUR + " + u.name + " terminé pour " + vLbl + " (" + (v.pzc || "SAU/Déchoquage") + "). Patient médicalisé et stabilisé. Demandons accord service et hôpital d'accueil pour évacuation médicalisée.")
                      : ("CTA / SAMU 14 : Bilan secouriste terminé pour " + vLbl + " (" + (v.pzc || "SAU") + "). Demandons orientation et hôpital d'accueil pour évacuation."));
                  u.talk = {
                    text: askTxt,
                    ask: null,
                    isHospWait: true,
                    victimId: v.id,
                    at: Date.now()
                  };
                  u.status = 5;
                  say(u, "Demande à parler (Statut 5) : " + askTxt);
                  addIntLog(it, u.name + " [Radio] : Bilan terminé pour " + vLbl + " · En attente de l'hôpital de destination", "📻");
                  logEv("📻 " + u.name + " demande l'hôpital pour " + vLbl, "warn", "p2");
                  emit();
                }
                return; // Reste sur les lieux et ne part PAS d'initiative sans ordre !
              }
              if (u.talk && u.talk.isHospWait) u.talk = null;
              if (h) {
                if (holdsSceneForOthers(it, u)) return;
                v.dest = h.id;
                v.hospitalId = h.id;
                v.transportUnitId = u.id;
                v.status = "en_transport";
                u.transportVictimId = v.id;
                u.status = 7;
                u.hosp = h;
                setLeg(u, (h.pos || COMMUNES[h.c] || u.pos).slice(), 7, "toHosp");
                const gh = G.hosp.find(x => x.id === h.id);
                if (gh) { gh.load++; u._hospLoadId = h.id; } else { u._hospLoadId = null; }
                // Victimes restantes sans vecteur de transport : une demande de VSAV supplémentaire (une seule fois)
                const left = it.victims.filter(x => x.status === "sur_place" && x !== v);
                const otherAmb = it.units.filter(o => o.id !== u.id && isTransportUnit(o) && o.phase !== "back" && o.status !== 2 && o.phase !== "toHosp" && o.phase !== "atHosp");
                if (left.length > otherAmb.length && !it.askedExtraVector) {
                  it.askedExtraVector = true;
                  const needExtra = left.length - otherAmb.length;
                  const msg = "Il reste " + needExtra + " victime(s) sur place sans moyen d'évacuation : demandons un VSAV supplémentaire.";
                  addIntLog(it, u.name + " : " + msg, "⚠️");
                  logEv("⚠️ #" + it.id + " : " + msg, "warn", "p2");
                  recordReinforcementRequest(it, { VSAV: needExtra });
                  say(u, msg);
                }
                if (!u.transportLogged) {
                  u.transportLogged = true;
                  const vLbl = v.name || ("Victime #" + v.id);
                  logEv(u.name + " transporte " + vLbl + " (" + (v.pzc || "") + ") vers " + h.n, "ok", "p2");
                  say(u, "Départ vers " + h.n + " avec " + vLbl);
                  addIntLog(it, u.name + " transporte " + vLbl + " vers " + h.n + " (Statut 7)", "🚑");
                }
                // Escorte médicale SMUR routière uniquement si le vecteur n'est pas un hélicoptère
                const isAirVec = u.air || (typeof AIR_TYPES !== "undefined" && AIR_TYPES.includes(u.t));
                if (!isAirVec && (u.medicalized || it.units.some(x => (x.t === "SMUR" || x.t === "SMUR_MOTO" || x.t === "VLDSM") && x.phase === "scene" && (!expertControlOn(x) || x.expertEscort)))) {
                  const smurOnScene = it.units.find(x => (x.t === "SMUR" || x.t === "SMUR_MOTO" || x.t === "VLDSM") && x.phase === "scene" && (!expertControlOn(x) || x.expertEscort));
                  if (smurOnScene) {
                    smurOnScene.expertStage = "toHosp";
                    smurOnScene.expertEscort = false;
                    smurOnScene.hold = false;
                    smurOnScene.talk = null;
                    smurOnScene.reportAt = 0;
                    smurOnScene.waitingFor = null;
                    smurOnScene.waitingForReinforcement = false;
                    smurOnScene.hosp = h;
                    smurOnScene.lastHospName = h.n;
                    smurOnScene.status = 7;
                    setLeg(smurOnScene, (h.pos || COMMUNES[h.c] || u.pos).slice(), 7, "toHosp");
                    addIntLog(it, smurOnScene.name + " escorte le transport médicalisé de " + u.name + " vers " + h.n + " (Statut 7)", "🩺");
                  }
                }
              }
            } else if (holdsSceneForOthers(it, u)) {
              return;
            } else {
              addIntLog(it, u.name + " bilan secouriste terminé, retour caserne disponible", "🔄");
              returnToCaserne(u);
            }
          } else if (isAmb && (it.fiche.patientName !== "" || (it.truth && KW_BY_ID[it.truth.id]?.sp))) {
            let h = HOSPITALS.find(x => x.id === it.fiche.dest) || (typeof homeDestOf === "function" ? homeDestOf(it, it.fiche.dest) : null);
            if (!h) {
              if (!u.talk || !u.talk.isHospWait) {
                const askTxt = u.smurRelay
                  ? ("CTA / SAMU 14 : Relais transport " + u.name + " auprès du SMUR terminé. Patient brancardé et médicalisé : demandons hôpital d'accueil pour évacuation médicalisée.")
                  : (u.medicalized
                    ? ("CTA / SAMU 14 : Bilan médical SMUR + " + u.name + " terminé. Patient médicalisé. Demandons accord et hôpital d'accueil pour évacuation médicalisée.")
                    : ("CTA / SAMU 14 : Bilan terminé. Demandons orientation et hôpital d'accueil pour le patient."));
                u.talk = {
                  text: askTxt,
                  ask: null,
                  isHospWait: true,
                  at: Date.now()
                };
                u.status = 5;
                say(u, "Demande à parler (Statut 5) : " + askTxt);
                addIntLog(it, u.name + (u.smurRelay ? " relais SMUR & installation terminés · En attente d'hôpital" : " bilan terminé · En attente de destination hospitalière par la régulation"), "📻");
                logEv("📻 " + u.name + " en attente de votre choix d'hôpital de destination", "warn");
                emit();
              }
              return;
            }
            if (u.talk && u.talk.isHospWait) u.talk = null;
            if (h) {
              if (holdsSceneForOthers(it, u)) return;
              it.transported = true;
              it.hospital = h;
              u.status = 7;
              u.hosp = h;
              setLeg(u, (h.pos || COMMUNES[h.c] || u.pos).slice(), 7, "toHosp");
              const gh = G.hosp.find(x => x.id === h.id);
              if (gh) { gh.load++; u._hospLoadId = h.id; } else { u._hospLoadId = null; }
              logEv(u.name + " transporte vers " + h.n, "ok");
              say(u, "départ vers " + h.n + " avec le patient");
              addIntLog(it, u.name + " transporte vers " + h.n + " (Statut 7)", "🚑");
              const isAirVec = u.air || (typeof AIR_TYPES !== "undefined" && AIR_TYPES.includes(u.t));
              if (!isAirVec && (u.medicalized || it.units.some(x => (x.t === "SMUR" || x.t === "SMUR_MOTO" || x.t === "VLDSM") && x.phase === "scene" && (!expertControlOn(x) || x.expertEscort)))) {
                const smurOnScene = it.units.find(x => (x.t === "SMUR" || x.t === "SMUR_MOTO" || x.t === "VLDSM") && x.phase === "scene" && (!expertControlOn(x) || x.expertEscort));
                if (smurOnScene) {
                  smurOnScene.expertStage = "toHosp";
                  smurOnScene.expertEscort = false;
                  smurOnScene.hold = false;
                  smurOnScene.talk = null;
                  smurOnScene.reportAt = 0;
                  smurOnScene.waitingFor = null;
                  smurOnScene.waitingForReinforcement = false;
                  smurOnScene.hosp = h;
                  smurOnScene.lastHospName = h.n;
                  smurOnScene.status = 7;
                  setLeg(smurOnScene, (h.pos || COMMUNES[h.c] || u.pos).slice(), 7, "toHosp");
                  addIntLog(it, smurOnScene.name + " escorte le transport médicalisé de " + u.name + " vers " + h.n + " (Statut 7)", "🩺");
                }
              }
            } else {
              returnToCaserne(u);
            }
          } else if (holdsSceneForOthers(it, u)) {
            // Seul engin sur place alors que d'autres moyens sont encore en route : il sécurise les lieux et attend
            return;
          } else if (u.t === "SMUR" && smurStaysOnScene(it, u, now)) {
            // Le SMUR (VL médicale) ne repart pas sans le patient : il reste auprès de la victime
            // et suivra le VSAV / l'ambulance jusqu'à l'hôpital.
            return;
          } else if ((u.t === "DEP" || u.t === "DUP" || u.t === "DEP_PL") && it && (it.damagedVehiclesLeft || 0) > 0) {
            // Dépanneuse : remorquage obligatoire du véhicule accidenté vers le garage le plus proche avant retour base
            startDepTowToGarage(u, it, now);
            checkStatusTx(u);
            return;
          } else if (u.t === "PF" && it && Array.isArray(it.victims) && it.victims.some(vx => vx && vx.status === "decede" && !vx.imlTransported)) {
            const imlH = (typeof getNearestHospitalPos === "function" ? getNearestHospitalPos(it.pos || u.pos) : null)
              || ((G.hosp || HOSPITALS).find(h => h && h.isChu) || (G.hosp || HOSPITALS)[0]);
            const imlPos = imlH ? (imlH.pos || (imlH.c && COMMUNES[imlH.c]) || u.homePos) : u.homePos;
            const imlName = imlH ? ("IML · " + imlH.n) : "l'IML / Chambre mortuaire";
            u._isPfImlTransport = true;
            u._imlDestName = imlName;
            u.status = 7;
            setLeg(u, imlPos.slice ? imlPos.slice() : imlPos, 7, "toHosp");
            addIntLog(it, "🕊️ " + u.name + " prend en charge la personne décédée vers " + imlName + " (Statut 7)", "🕊️");
            logEv("🕊️ " + u.name + " transfert mortuaire vers " + imlName, "info");
            checkStatusTx(u);
            return;
          } else {
            // Engins techniques (VTU, FPT, EPA, CCF, GRUE, DIRNO, Police, Gendarmerie, ENEDIS...)
            addIntLog(it, u.name + " mission terminée sur les lieux, retour disponible", "🔄");
            if (typeof maybeOpenEnqueteFromInt === "function" && typeof isPoliceUnit === "function" && isPoliceUnit(u)) {
              maybeOpenEnqueteFromInt(it, u);
            }
            returnToCaserne(u);
          }
        } else {
          returnToCaserne(u);
        }
      } else if (u.phase === "atGarage") {
        if (!u.sceneAt) u.sceneAt = now;
        if (now - u.sceneAt > (u.garageDur || 8000)) {
          const gName = u.garageDestName || "le garage";
          const itG = u.mission;
          u.towingVehicle = false;
          if (itG && itG.timeline) addIntLog(itG, "✅ " + u.name + " a déposé le véhicule accidenté à " + gName + " · retour à sa base", "🔄");
          logEv("✅ " + u.name + " véhicule déposé à " + gName + " · retour bâtiment", "ok");
          returnToCaserne(u);
        }
      } else if (u.phase === "atPort") {
        if (!u.sceneAt) u.sceneAt = now;
        if (now - u.sceneAt > (u.portDur || 8000)) {
          const pName = u.towPortName || "le port";
          const itP = u.mission;
          u.towingVessel = false;
          if (itP && itP.timeline) addIntLog(itP, "✅ " + u.name + " a amarré le navire en perdition à " + pName + " · retour à sa base maritime", "⚓");
          logEv("✅ " + u.name + " : navire amarré au port (" + pName + ")", "ok");
          if (typeof awardMoney === "function") awardMoney(400, "Remorquage maritime terminé (" + pName + ")");
          returnToCaserne(u);
        }
      } else if (u.phase === "atHosp") {
        if (!u.sceneAt) u.sceneAt = now;
        if (now - u.sceneAt > (u.hospDur || HOSP_SEC * 1000)) {
          const isSecOrAutoHosp = !u.mission || u.mission.closed || u.mission.isSecondary || u.mission.isCrise || (u.mission.call && u.mission.call.transport);
          if (u.mission && u.mission.isEnquete && typeof onEnqAtCourtDone === "function") {
            onEnqAtCourtDone(u, now);
          } else if (expertControlOn(u) && !isSecOrAutoHosp) {
            if (!u.hold && u.expertStage !== "hosp_done") {
              expertPromptUnit(u, "hosp_done", now);
            }
          } else {
            if (u.mission && u.mission.isCrise && (u.mission.isCriseEvac || u.mission.isCriseDcdEvac)) u.mission.criseDone = true;
            if (u.mission && u.mission.isSecondary && u.mission.req) {
              if (typeof finalizeSecondaryReqArrival === "function") {
                finalizeSecondaryReqArrival(u, u.mission.req, { admin: false });
              } else {
                u.mission.req.status = "done";
                u.mission.req.assignedUnit = null;
              }
            }
            returnToCaserne(u);
          }
        }
      }

      checkStatusTx(u);
     } catch (uErr) {
      console.error("tick unit error:", u && u.id, uErr);
     }
    });

    // Recherches progressives, mise en sécurité & dynamique incendie (niveau / foyers / intensité / eau)
    (G.ints || []).forEach(it => {
      if (it && !it.closed && !it.isSecondary && !it.isEnquete && !it.isCrise) {
        tickIntVictimRescuesAndDiscovery(it, now);
        if (typeof tickInterventionFire === "function") tickInterventionFire(it, now);
        if (typeof asTickHostilePerimeter === "function") asTickHostilePerimeter(it, now);
      }
    });

    // 4. Clôture de l'intervention quand tous les moyens sont rentrés et que chaque victime a un devenir
    //    (hospitalisée, laissée sur place, refus de transport ou décédée).
    //    Filet de sécurité : sans aucun moyen engagé depuis 5 min de jeu, le dossier est clôturé d'office.
    const VICTIM_DONE = ["arrive_hopital", "arrive_domicile", "laisse_sur_place", "refus", "decede"];
    G.ints.forEach(it => {
      if (it.closed || it.state === "open" || !it.units.length) return;
      const fireStillBurning = !!(it.fire && !it.fire.extinguished);
      const discDone = !it.victimDiscovery || it.victimDiscovery.done || !Array.isArray(it.victimDiscovery.pending) || it.victimDiscovery.pending.length === 0;
      const allVictimsDone = !fireStillBurning && discDone && (!it.victims || it.victims.length === 0 || it.victims.every(v => VICTIM_DONE.includes(v.status)));
      // un engin « en retour », « disponible » (ou en remorquage si toutes les victimes sont traitées) a libéré la zone d'intervention
      const noUnitLeft = it.units.every(u => u.mission !== it || u.phase === "back" || u.status === 1 || u.status === 2 || (allVictimsDone && (u.phase === "toGarage" || u.phase === "atGarage" || u.phase === "int_maritime_tow_port" || u.phase === "atPort")));
      if (!noUnitLeft) { it.emptySince = null; return; }
      if (allVictimsDone) { closeInt(it); return; }
      if (!it.emptySince) it.emptySince = now;
      const graceMs = (5 * 60 * 1000) / Math.max(1, SPEED);
      if (now - it.emptySince > graceMs) {
        const pending = it.victims.filter(v => !VICTIM_DONE.includes(v.status)).length;
        addIntLog(it, "Clôture automatique : plus aucun moyen engagé depuis 5 min" + (pending ? " (" + pending + " victime(s) sans devenir renseigné)" : ""), "🔒");
        logEv("Intervention #" + it.id + " clôturée automatiquement (plus aucun moyen engagé)", "warn");
        closeInt(it);
      }
    });

    if (typeof stepEnquetes === "function") stepEnquetes(now);
    if (typeof tickCrises === "function") tickCrises(now);
    if (typeof tickVictimsClinicalHp === "function") tickVictimsClinicalHp(dtAsSec);
    if (typeof tickHospitalPatients === "function") tickHospitalPatients(dtAsSec);
    if (typeof tickUnitsEnergy === "function") tickUnitsEnergy(dtAsSec);
    if (typeof tickVehicleWearAndBreakdowns === "function") tickVehicleWearAndBreakdowns(dtAsSec);
    if (typeof tickRadioDeadZones === "function") tickRadioDeadZones();

  } catch(err) {
    console.error("tick error:", err);
  }
}

function closeInt(it){
  if (!it || it.closed) return;
  it.closed = true;
  it.state = "closed";
  it.closedAt = Date.now();
  if (it.isTutorialTest) {
    if (G._tutoRewarded) {
      it.scoreDetails = [];
      it.totalScore = 0;
      addIntLog(it, "Intervention tutoriel clôturée (prime déjà attribuée sur cette session)", "🎓");
      emit();
      return;
    }
    G._tutoRewarded = true;
  }
  G.handled++;
  updateUserStats(0, 1);

  const t = it.truth || KEYWORDS[0], f = it.fiche;
  it.scoreDetails = [];
  const addPt = (n, why) => { addScore(n, why); it.scoreDetails.push({ n, why }); };

  if (f.kw === t.id) addPt(30, "Bon mot-clé (" + t.l + ")");
  else addPt(-15, "Mot-clé erroné : " + (KW_BY_ID[f.kw] ? KW_BY_ID[f.kw].l : "aucun") + " au lieu de " + t.l);

  const need = t.n || {};
  let tot = 0, ok = 0, needMissing = false;
  const unitCoversNeed = (u, k) => {
    if (!u) return false;
    if (unitMatchesNeedType(u, k)) return true;
    if (k === "FDO") return ["POLICE", "GEND", "PM", "BFL", "BAC", "CRS", "PSIG", "MOTOPN", "VRI", "GMAR", "OPJ", "CENTAURE", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO"].includes(u.t);
    if (k === "FS") return ["GIGN", "RAID", "BRI"].includes(u.t);
    if (k === "MOTO") return ["MOTO", "MOTOPN"].includes(u.t);
    if (k === "PM") return ["PM", "POLICE", "GEND", "BFL", "POL_EQUESTRE"].includes(u.t);
    if (k === "POLICE") return ["POLICE", "PM", "BFL", "BAC", "CRS", "MOTOPN", "OPJ", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO"].includes(u.t);
    if (k === "GEND") return ["GEND", "PM", "BFL", "PSIG", "VRI", "GMAR", "CENTAURE", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO"].includes(u.t);
    if (k === "DRAG" || k === "DRAGON") return u.t === "DRAGON" || u.t === "DRAG" || u.t === "CAIMAN_MN";
    return false;
  };
  Object.entries(need).forEach(([k, n]) => {
    tot += n;
    let matched = it.units.filter(u => unitCoversNeed(u, k)).length;
    // En cas d'UMH indisponible, un binôme SMUR + VSAV/AMB couvre le besoin médicalisé
    if (k === "UMH" && matched < n) {
      const hasSmur = it.units.some(u => u && (u.t === "SMUR" || u.t === "SMUR_MOTO" || u.t === "VLDSM"));
      const hasVec = it.units.some(u => u && isTransportUnit(u));
      if (hasSmur && hasVec) matched = Math.max(matched, 1);
    }
    ok += Math.min(n, matched);
    if (matched < n) needMissing = true;
  });
  if (tot > 0) addPt(Math.round(40 * ok / tot), "Moyens engagés " + ok + "/" + tot);

  if (it.units.some(u => ["POLICE", "GEND", "PM", "BFL", "BAC", "CRS", "PSIG", "MOTOPN", "VRI", "GMAR", "OPJ", "GIGN", "RAID", "CENTAURE", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO", "SNSM", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "CAIMAN_MN", "AVION_RECON", "DIRNO", "DIR", "ENEDIS", "GAZ", "EAU", "SALEUSE", "DENEIG", "BALAY", "HYDROC", "VDEP", "DEP", "DEP_PL", "GRUE", "SNCF_INFRA", "FOURRIERE", "ELAGUEUSE", "GROUPE_ELEC", "FOURGON_ANIM"].includes(u.t))) {
    addPt(10, "Coordination interservices (Forces de l'ordre / Réseaux / Secours spécialisés)");
  }

  const filled = ["callerName", "callerPhone", "address", "commune"].filter(k => f[k] || (k === "address" && f.streetName)).length;
  addPt(filled * 5, "Fiche complète " + filled + "/4");

  // Évaluation du choix de l'hôpital pour chaque victime
  if (Array.isArray(it.victims) && it.victims.length > 0) {
    it.victims.forEach(v => {
      if (v.hospitalId) {
        const h = HOSPITALS.find(x => x.id === v.hospitalId);
        const dep = PZ[v.pzc] ? PZ[v.pzc].dep : t.sp;
        if (h && dep && Array.isArray(h.sp)) {
          const good = h.sp.includes(dep);
          addPt(good ? 20 : -15, good ? ("Hôpital adapté pour " + v.name + " (" + h.n + ")") : ("Hôpital inadapté pour " + v.name + " (" + h.n + ")"));
        }
      }
    });
  } else {
    const dep = PZ[f.pzc] ? PZ[f.pzc].dep : t.sp;
    if (dep && it.hospital && Array.isArray(it.hospital.sp)) {
      const good = it.hospital.sp.includes(dep);
      addPt(good ? 25 : -20, good ? "Hôpital adapté" : "Hôpital inadapté (" + it.hospital.n + ")");
    }
  }

  const dt = it.firstArrival ? (it.firstArrival - it.t0) / 1000 : 999;
  if (dt * SPEED < 900) addPt(10, "Premier engin sur place en moins de 15 min");

  // Mode expert / semi-automatique : bonus de 25 % (Expert complet) ou 15 % (Semi-Automatique)
  const isFicheExp = (typeof isFicheExpertMode === "function") ? isFicheExpertMode(it) : (typeof it.expert === "boolean" ? it.expert : false);
  if (isFicheExp) {
    const gain = it.scoreDetails.filter(x => x.n > 0).reduce((a, x) => a + x.n, 0);
    if (gain > 0) addPt(Math.round(gain * 0.25), "Bonus mode expert (+25 %)");
  } else if (expertControlOn(it)) {
    const gain = it.scoreDetails.filter(x => x.n > 0).reduce((a, x) => a + x.n, 0);
    if (gain > 0) addPt(Math.round(gain * 0.15), "Bonus mode semi-automatique (+15 %)");
  }
  if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.evaluateCloseIntRewards === "function") {
    window.R14Rewards.evaluateCloseIntRewards(it, { addPt, needMissing });
  }
  const ccEv = (typeof asEvaluateCommandChain === "function") ? asEvaluateCommandChain(it) : null;
  if (ccEv && ccEv.scoreBonus > 0) addPt(ccEv.scoreBonus, "Chaîne de commandement COS respectée");
  if (typeof awardStationXp === "function") {
    const stSeen = new Set();
    (it.units || []).forEach(u => {
      const sk = u && (u.stId || u.st);
      if (sk && !stSeen.has(sk)) { stSeen.add(sk); awardStationXp(sk, 25); }
    });
  }
  if (typeof onIcmInterventionClosed === "function") onIcmInterventionClosed(it);
  if (typeof onStoryInterventionClosed === "function") onStoryInterventionClosed(it);
  if (typeof passTrackEvent === "function") passTrackEvent("int_closed", 1);
  it.totalScore = it.scoreDetails.reduce((acc, x) => acc + x.n, 0);
  // Comptabilisation des missions sur les véhicules achetés & prime budgétaire (€)
  const engagedBought = (it.units || []).filter(u => u && u.customBought);
  if (typeof markUnitMissionCompleted === "function") engagedBought.forEach(markUnitMissionCompleted);
  let moneyGain = 0;
  if (it.totalScore > 0 && (it.units || []).length > 0 && typeof awardMoney === "function") {
    const baseEur = Math.max(600, Math.round(it.totalScore * 35));
    const specBonus = engagedBought.length > 0 ? Math.round(baseEur * 0.25) : 0;
    const kwBonus = (t && t.moneyBonus && (engagedBought.length > 0 || (Array.isArray(t.requireAny) && (it.units || []).some(u => u && t.requireAny.includes(u.t))))) ? Number(t.moneyBonus) : 0;
    moneyGain = baseEur + specBonus + kwBonus;
    it.moneyEarned = moneyGain;
    awardMoney(moneyGain, `Intervention #${it.id} réussie (${t.l}${kwBonus ? " · prime mission spécialisée" : (specBonus ? " · +25 % moyen spécialisé" : "")})`, { silent: true });
  }
  const moneyTag = moneyGain > 0 ? (" · 💶 +" + (typeof fmtEur === "function" ? fmtEur(moneyGain) : (moneyGain + " €"))) : "";
  addIntLog(it, "Intervention clôturée par l'opérateur régulateur · Score final : " + (it.totalScore >= 0 ? "+" : "") + it.totalScore + " pts" + moneyTag, "🏁");
  logEv("Intervention " + it.id + " terminée (Total " + (it.totalScore >= 0 ? "+" : "") + it.totalScore + " pts" + moneyTag + ")", "ok");
  if (typeof maybeOpenEnqueteFromInt === "function") maybeOpenEnqueteFromInt(it);
  emit();
}

// =========================================================================
// MISSIONS SECONDAIRES & SOS MÉDECINS (Hors régulation 18/15)
// =========================================================================
const SEC_AUTONOMOUS_MED_TYPES = ["UMH", "AR", "AR_NEO", "SMUR_PED", "HELISMUR", "AVION_EVASAN"];
const SEC_TRANSPORT_TYPES = ["AMB", "ASSU", "VSAV", "VSAVHR", "VSAV_BARI", "VPSP", "PSE"];
const SEC_ESCORT_MED_TYPES = ["SMUR", "SMUR_MOTO"];
const SEC_HOME_RETURN_TYPES = ["VSL", "AMB", "ASSU", "VPSP", "VSAV", "VSAVHR"];

function _secEscHtml(v){
  if (typeof esc === "function") return esc(v);
  return String(v == null ? "" : v).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function isSecAutonomousMed(u){
  if (!u) return false;
  if (SEC_AUTONOMOUS_MED_TYPES.includes(u.t)) return true;
  if (u.t === "AMB" && /smur|uhsmur/i.test(String(u.name || ""))) return true;
  return false;
}

function isSecTransportVector(u){
  if (!u) return false;
  return isSecAutonomousMed(u) || SEC_TRANSPORT_TYPES.includes(u.t) || u.t === "VSL";
}

function isSecMedicalEscort(u){
  return !!(u && SEC_ESCORT_MED_TYPES.includes(u.t));
}

function secReqNeedsMedical(req){
  if (!req) return false;
  return !!(req.requiresMedical || req.type === "transfert_rea" || req.unitReq === "SMUR" || req.unitReq === "UMH_OR_AMB_SMUR" || req.isRmedTransfer);
}

function getSecAssignedUnits(req){
  if (!req || typeof G === "undefined" || !Array.isArray(G.units)) return [];
  const byMission = G.units.filter(u => u && u.mission && u.mission.isSecondary && String(u.mission.id) === String(req.id) && u.phase !== "back");
  if (byMission.length) return byMission;
  if (Array.isArray(req.assignedUnitIds) && req.assignedUnitIds.length) {
    const idSet = new Set(req.assignedUnitIds.map(String));
    return G.units.filter(u => u && idSet.has(String(u.id)) && u.mission && u.mission.isSecondary && u.phase !== "back");
  }
  return [];
}

function getSecReadiness(req){
  const units = getSecAssignedUnits(req);
  if (!req) {
    return { units: [], hasAutonomous: false, hasTransport: false, hasMedical: false, missingTransport: true, missingMedical: false, complete: false, allArrived: false, readyToDepart: false, waitReason: "" };
  }
  const isSos = req.type === "sos" || req.orig === req.dest;
  if (isSos) {
    const complete = units.length >= 1;
    const allArrived = complete && units.every(u => u.phase === "scene" || u.phase === "toHosp" || u.phase === "atHosp");
    const readyToDepart = complete && units.every(u => u.phase === "scene");
    return { units, hasAutonomous: false, hasTransport: false, hasMedical: true, missingTransport: false, missingMedical: false, complete, allArrived, readyToDepart, waitReason: complete && !readyToDepart ? "Médecin SOS en route vers le domicile" : "" };
  }
  const needsMed = secReqNeedsMedical(req);
  const hasAutonomous = units.some(isSecAutonomousMed);
  const hasBasicTransport = units.some(u => (isSecTransportVector(u) && !isSecAutonomousMed(u)));
  const hasTransport = hasAutonomous || hasBasicTransport;
  const hasMedical = !needsMed || hasAutonomous || units.some(isSecMedicalEscort);
  const missingTransport = !hasTransport;
  const missingMedical = needsMed && !hasMedical;
  const complete = !missingTransport && !missingMedical && units.length > 0;
  const allArrived = complete && units.every(u => u.phase === "scene" || u.phase === "toHosp" || u.phase === "atHosp");
  const readyToDepart = complete && units.every(u => u.phase === "scene");

  let waitReason = "";
  if (!complete) {
    if (missingTransport && needsMed && hasMedical) {
      waitReason = "En attente d'une Ambulance ou d'un VSAV (un SMUR seul ne peut pas transporter)";
    } else if (missingTransport && needsMed) {
      waitReason = "En attente d'une UMH / Ambulance SMUR ou d'un binôme AMB/VSAV + SMUR";
    } else if (missingMedical) {
      waitReason = "En attente d'un SMUR d'accompagnement (obligatoire avec AMB / VSAV)";
    } else if (missingTransport) {
      waitReason = req.isHospDischargeReturn ? "En attente d'un VSL ou d'une Ambulance / VSAV" : "En attente d'une Ambulance ou d'un VSAV";
    }
  } else if (!readyToDepart) {
    const notArrived = units.filter(u => u.phase === "alert" || u.phase === "go");
    if (notArrived.length) {
      waitReason = "En attente de l'arrivée de " + notArrived.map(x => x.name).join(", ") + " sur le lieu de prise en charge";
    } else {
      waitReason = "Transfert déjà en cours ou achevé";
    }
  }
  return { units, hasAutonomous, hasTransport, hasMedical, missingTransport, missingMedical, complete, allArrived, readyToDepart, waitReason };
}

function refreshSecondaryReqStatus(req){
  if (!req || req.status === "done" || req.status === "canceled") return req ? req.status : "";
  const rd = getSecReadiness(req);
  if (!rd.units.length) {
    req.assignedUnitIds = [];
    req.assignedUnit = null;
    req.status = "pending";
  } else {
    req.assignedUnitIds = rd.units.map(u => u.id);
    req.assignedUnit = rd.units.map(u => u.name).join(" + ");
    req.status = rd.complete ? "assigned" : "partial";
  }
  return req.status;
}

function detachUnitFromSecondaryReq(u, req){
  if (!req || req.status === "done") return;
  if (Array.isArray(req.assignedUnitIds) && u) {
    req.assignedUnitIds = req.assignedUnitIds.filter(id => String(id) !== String(u.id));
  }
  const activeLeft = (typeof G !== "undefined" && Array.isArray(G.units))
    ? G.units.filter(x => x && (!u || x.id !== u.id) && x.mission && x.mission.isSecondary && String(x.mission.id) === String(req.id) && x.phase !== "back")
    : [];
  if (!activeLeft.length) {
    req.assignedUnitIds = [];
    req.assignedUnit = null;
    req.status = "pending";
    return;
  }
  req.assignedUnitIds = activeLeft.map(x => x.id);
  req.assignedUnit = activeLeft.map(x => x.name).join(" + ");
  const hasAuto = activeLeft.some(isSecAutonomousMed);
  const hasTrans = hasAuto || activeLeft.some(isSecTransportVector);
  const hasMed = !secReqNeedsMedical(req) || hasAuto || activeLeft.some(isSecMedicalEscort);
  req.status = (hasTrans && hasMed) ? "assigned" : "partial";
}

function startSecondaryTransferDeparture(req, now){
  if (!req || !Array.isArray(req.destPos)) return false;
  now = now || Date.now();
  const rd = getSecReadiness(req);
  if (!rd.readyToDepart) return false;
  const units = rd.units;
  units.forEach(x => {
    x.waitingFor = null;
    x.hold = false;
    x.talk = null;
    x.expertStage = "toHosp";
    x.lastHospName = req.dest;
    setLeg(x, req.destPos.slice(), 7, "toHosp");
    x.legStart = now;
  });
  if (units.length > 1) {
    const syncDur = Math.max(...units.map(x => x.legDur || 15000));
    units.forEach(x => { x.legDur = syncDur; });
  }
  req.departedAt = now;
  req.transferStage = "in_transit";
  if (req.isHospDischargeReturn && req.hospPatientId && typeof onHospReturnHomeDeparted === "function") {
    onHospReturnHomeDeparted(req);
  }
  const names = units.map(x => x.name).join(" + ");
  logEv("🚑 " + names + " : départ du transfert vers " + req.dest + " (" + (req.patient || "patient") + ")", "ok");
  units.forEach(x => {
    say(x, "Départ en transfert vers " + req.dest);
    if (x.mission) addIntLog(x.mission, names + " en route vers " + req.dest + " (Statut 7)", "🚑");
  });
  return true;
}

function finalizeSecondaryReqArrival(u, req, opts){
  opts = opts || {};
  if (!req) return false;
  if (typeof markUnitMissionCompleted === "function" && u) markUnitMissionCompleted(u);
  if (req.status === "done") return true;

  const rd = getSecReadiness(req);
  const remainingOthers = rd.units.filter(x => u && x.id !== u.id && (x.phase === "alert" || x.phase === "go" || x.phase === "toHosp"));
  const carrierDone = !u || isSecTransportVector(u) || isSecAutonomousMed(u) || req.type === "sos";
  if (!opts.admin && !carrierDone && remainingOthers.length > 0) {
    logEv("🩺 " + u.name + " arrivé à destination (" + req.dest + ") — attente de l'arrivée du vecteur de transport.", "ok");
    return false;
  }

  req.status = "done";
  req.transferStage = "done";
  req.completedBy = req.assignedUnit || (u ? u.name : "Secours");
  req.completedAt = Date.now();
  req.assignedUnit = null;
  if (typeof awardMoney === "function") {
    const prime = req.isHospDischargeReturn ? 350 : 800;
    awardMoney(prime, (req.isHospDischargeReturn ? "Retour à domicile terminé" : "Transport sanitaire terminé") + " (" + (req.badge || "Hors régulation") + ")", opts.admin ? { silent: true } : undefined);
  }
  logEv((u ? u.name : req.completedBy) + " a finalisé : " + req.title + " (" + req.dest + ")", "ok");
  if (req.isRmedTransfer && typeof onRmedSecondaryTransferDone === "function") {
    onRmedSecondaryTransferDone(req);
  }
  if (req.isHospDischargeReturn && typeof onHospReturnHomeDone === "function") {
    onHospReturnHomeDone(req);
  }
  return true;
}

function renderSecTransferProgressHtml(req, opts){
  opts = opts || {};
  if (!req) return "";
  const rd = getSecReadiness(req);
  const now = Date.now();
  const fmtEta = ms => {
    const s = Math.max(1, Math.ceil(Math.max(0, ms) / 1000));
    return s >= 60 ? ("~" + Math.ceil(s / 60) + " min") : ("~" + s + "s");
  };

  let body = "";
  if (!rd.units.length) {
    const ruleTxt = secReqNeedsMedical(req)
      ? "Moyen requis : UMH / Ambulance SMUR autonome, ou AMB / VSAV + SMUR"
      : (req.isHospDischargeReturn ? "Moyen requis : VSL ou Ambulance / VSAV" : "Moyen requis : Ambulance (AMB) ou VSAV");
    if (req._lastDispatchError && (now - (req._lastDispatchErrorAt || 0) < 15000)) {
      body += `<div class="hosp-pat-veh-warn">⚠️ ${_secEscHtml(req._lastDispatchError)}</div>`;
    }
    body += `<div class="hosp-pat-veh-empty">⏳ Aucun véhicule engagé pour l'instant · <small>${_secEscHtml(ruleTxt)}</small></div>`;
    if (!opts.hideActions) {
      body += `<div class="hosp-pat-actions" style="margin-top:4px">
        <button type="button" class="btn-mutate-svc btn-mutate-rec" data-dispatch-sec-auto="${_secEscHtml(req.id)}">⚡ Engager moyen(s) adaptés</button>
        <button type="button" class="btn-mutate-svc" data-open-sec="${_secEscHtml(req.id)}">📋 Onglet Secondaire</button>
      </div>`;
    }
  } else {
    if (!rd.complete && rd.waitReason) {
      body += `<div class="hosp-pat-veh-warn">⚠️ ${_secEscHtml(rd.waitReason)}</div>`;
    } else if (rd.complete && !rd.allArrived && rd.waitReason) {
      body += `<div class="hosp-pat-veh-wait">⏳ ${_secEscHtml(rd.waitReason)}</div>`;
    }
    body += rd.units.map(u => {
      const icon = isSecMedicalEscort(u) ? "🩺" : (u.t === "VSL" ? "🚐" : (isSecAutonomousMed(u) ? "🏥" : "🚑"));
      let stageTxt = "En mission";
      let pct = 15;
      let etaTxt = "";
      let barCol = "#38bdf8";
      if (u.phase === "alert") {
        stageTxt = "🔔 Départ caserne";
        pct = 8;
        etaTxt = u.alertUntil ? fmtEta(u.alertUntil - now) : "";
        barCol = "#f59e0b";
      } else if (u.phase === "go") {
        const dur = Math.max(1000, u.legDur || 15000);
        const el = Math.max(0, now - (u.legStart || now));
        pct = Math.max(5, Math.min(98, Math.round((el / dur) * 100)));
        stageTxt = `🚨 En route ➔ ${_secEscHtml(req.orig || "hôpital")}`;
        etaTxt = fmtEta(dur - el);
        barCol = "#38bdf8";
      } else if (u.phase === "scene") {
        if (!rd.readyToDepart) {
          stageTxt = isSecMedicalEscort(u) && rd.missingTransport
            ? "⏳ Sur place — attend Ambulance / VSAV"
            : (!rd.complete ? "⏳ Sur place — attend SMUR" : "⏳ Sur place — attend arrivée renfort");
          pct = 100;
          barCol = "#f59e0b";
        } else {
          const sdur = Math.max(1000, u.sceneDur || 8000);
          const sel = Math.max(0, now - (u.sceneAt || now));
          pct = Math.max(10, Math.min(99, Math.round((sel / sdur) * 100)));
          stageTxt = "🛏️ Installation & prise en charge patient";
          etaTxt = fmtEta(sdur - sel);
          barCol = "#a855f7";
        }
      } else if (u.phase === "toHosp") {
        const dur = Math.max(1000, u.legDur || 15000);
        const el = Math.max(0, now - (u.legStart || now));
        pct = Math.max(5, Math.min(98, Math.round((el / dur) * 100)));
        stageTxt = `🚑 Transfert ➔ ${_secEscHtml(req.dest || "destination")}`;
        etaTxt = fmtEta(dur - el);
        barCol = "#22c55e";
      } else if (u.phase === "atHosp") {
        stageTxt = `✅ Arrivé à ${_secEscHtml(req.dest || "destination")}`;
        pct = 100;
        barCol = "#22c55e";
      }
      return `
        <div class="hosp-pat-veh-row">
          <div class="hosp-pat-veh-top">
            <span>${icon} <b>${_secEscHtml(u.name)}</b> <small class="mut">(${_secEscHtml(u.t)})</small></span>
            <button type="button" class="btn-mutate-svc" data-follow="${_secEscHtml(u.id)}" title="Centrer la carte sur ce véhicule" style="padding:1px 6px;font-size:10px">🎯 Suivre</button>
          </div>
          <div class="hosp-pat-veh-meta"><span>${stageTxt}</span><small>${pct}%${etaTxt ? " · " + etaTxt : ""}</small></div>
          <div class="hosp-pat-veh-bar"><i style="width:${pct}%;background:${barCol}"></i></div>
        </div>`;
    }).join("");
    if (!rd.complete && !opts.hideActions) {
      body += `<div class="hosp-pat-actions" style="margin-top:4px">
        <button type="button" class="btn-mutate-svc warn" data-dispatch-sec-auto="${_secEscHtml(req.id)}">⚡ Engager le moyen manquant</button>
        <button type="button" class="btn-mutate-svc" data-open-sec="${_secEscHtml(req.id)}">📋 Onglet Secondaire</button>
      </div>`;
    }
  }
  return `<div class="hosp-pat-transfer-box">${body}</div>`;
}

window.SEC_AUTONOMOUS_MED_TYPES = SEC_AUTONOMOUS_MED_TYPES;
window.SEC_TRANSPORT_TYPES = SEC_TRANSPORT_TYPES;
window.SEC_ESCORT_MED_TYPES = SEC_ESCORT_MED_TYPES;
window.SEC_HOME_RETURN_TYPES = SEC_HOME_RETURN_TYPES;
window.isSecAutonomousMed = isSecAutonomousMed;
window.isSecTransportVector = isSecTransportVector;
window.isSecMedicalEscort = isSecMedicalEscort;
window.secReqNeedsMedical = secReqNeedsMedical;
window.getSecAssignedUnits = getSecAssignedUnits;
window.getSecReadiness = getSecReadiness;
window.refreshSecondaryReqStatus = refreshSecondaryReqStatus;
window.detachUnitFromSecondaryReq = detachUnitFromSecondaryReq;
window.startSecondaryTransferDeparture = startSecondaryTransferDeparture;
window.finalizeSecondaryReqArrival = finalizeSecondaryReqArrival;
window.renderSecTransferProgressHtml = renderSecTransferProgressHtml;
function spawnSecondaryRequest(typeForce){
  if (!sessionActive || sessionDeleted) return null;
  if (window.NET_ROLE === "guest") return null;
  if (!G.secondary) G.secondary = [];

  const maxPending = (typeof SET !== "undefined" && typeof SET.secMaxPending === "number") ? SET.secMaxPending : 1;
  const pendingCount = G.secondary.filter(s => s.status === "pending").length;
  if (pendingCount >= maxPending) return null;

  // Départements générés : missions construites à partir de leurs hôpitaux et communes
  const CANDIDATES = (typeof DEPT_EXTRA !== "undefined" && typeof genSecondaryCandidates === "function") ? genSecondaryCandidates() : [
    {
      type: "transfert",
      title: "Transfert inter-hospitalier réa/médecine",
      orig: "CH Lisieux (Robert Bisson)",
      origPos: [49.146, 0.228],
      dest: "CHU Caen Côte de Nacre",
      destPos: [49.206, -0.362],
      patient: "M. Duval Gérard, 67 ans",
      condition: "Surveillance post-AVC avec troubles hémodynamiques",
      unitReq: "AMB",
      badge: "Transfert CH"
    },
    {
      type: "ehpad",
      title: "Transfert EHPAD vers Urgences CH",
      orig: "EHPAD La Palmeraie (Caen)",
      origPos: [49.192, -0.345],
      dest: "Polyclinique du Parc (Caen)",
      destPos: [49.176, -0.395],
      patient: "Mme Martin Yvonne, 89 ans",
      condition: "Suspicion fracture col du fémur après chute",
      unitReq: "AMB",
      badge: "EHPAD"
    },
    {
      type: "sortie",
      title: "Sortie d'hospitalisation vers SSR / Domicile",
      orig: "Centre François Baclesse (Caen)",
      origPos: [49.205, -0.358],
      dest: "Résidence Les Jardins (Bayeux)",
      destPos: [49.278, -0.704],
      patient: "M. Lefebvre Roger, 73 ans",
      condition: "Retour à domicile sous O2 thérapie",
      unitReq: "AMB",
      badge: "Sortie CH"
    },
    {
      type: "sos",
      title: "Visite médicale SOS Médecins à domicile",
      orig: "14 Rue de Falaise, Caen",
      origPos: [49.173, -0.358],
      dest: "Domicile",
      destPos: [49.173, -0.358],
      patient: "Enfant Lucas Thomas, 4 ans",
      condition: "Hyperthermie 39.8°C avec vomissements, sans signes de gravité",
      unitReq: "SOS",
      badge: "SOS Médecins"
    },
    {
      type: "sos",
      title: "Visite médicale SOS Médecins à domicile",
      orig: "28 Avenue du 6 Juin, Hérouville-Saint-Clair",
      origPos: [49.203, -0.324],
      dest: "Domicile",
      destPos: [49.203, -0.324],
      patient: "Mme Renard Jacqueline, 82 ans",
      condition: "Lumbago aigu hyperalgique, maintien à domicile",
      unitReq: "SOS",
      badge: "SOS Médecins"
    },
    {
      type: "transfert",
      title: "Transfert néonatologie / pédiatrie",
      orig: "CH Bayeux",
      origPos: [49.278, -0.704],
      dest: "CHU Caen (Pôle Femme-Mère-Enfant)",
      destPos: [49.206, -0.362],
      patient: "Nourrisson Adam, 1 mois",
      condition: "Bronchiolite avec désaturation modérée",
      unitReq: "AMB",
      badge: "Pédiatrie"
    },
    {
      type: "transfert",
      title: "Transfert coronarographie urgente",
      orig: "CH Falaise",
      origPos: [48.891, -0.204],
      dest: "CHU Caen Côte de Nacre (USIC)",
      destPos: [49.206, -0.362],
      patient: "M. Simon Bernard, 58 ans",
      condition: "Syndrome coronarien aigu persistant",
      unitReq: "AMB",
      badge: "Cardiologie"
    },
    {
      type: "ehpad",
      title: "Transfert EHPAD vers Service des Urgences",
      orig: "EHPAD Saint-Joseph (Bayeux)",
      origPos: [49.276, -0.703],
      dest: "CH Aunay-Bayeux (Bayeux)",
      destPos: [49.274, -0.701],
      patient: "Mme Denis Jeanne, 92 ans",
      condition: "Altération aiguë de l'état général avec hématurie",
      unitReq: "AMB",
      badge: "EHPAD"
    },
    {
      type: "sos",
      title: "Visite médicale SOS Médecins à domicile",
      orig: "7 Rue de la Mer, Ouistreham",
      origPos: [49.277, -0.258],
      dest: "Domicile",
      destPos: [49.277, -0.258],
      patient: "M. Gauthier Philippe, 46 ans",
      condition: "Crise d'asthme modérée soulagée sous bronchodilatateur",
      unitReq: "SOS",
      badge: "SOS Médecins"
    },
    {
      type: "transfert",
      title: "Transfert dialyse / néphrologie",
      orig: "CH Vire Normandie",
      origPos: [48.837, -0.885],
      dest: "CHU Caen Côte de Nacre",
      destPos: [49.206, -0.362],
      patient: "Mme Lambert Monique, 71 ans",
      condition: "Insuffisance rénale avec hyperkaliémie",
      unitReq: "AMB",
      badge: "Transfert CH"
    },
    {
      type: "sortie",
      title: "Sortie d'hospitalisation vers SSR convalescence",
      orig: "Hôpital privé Saint-Martin Caen",
      origPos: [49.198, -0.381],
      dest: "Centre de Rééducation de la Côte (Cabourg)",
      destPos: [49.289, -0.113],
      patient: "Mme Moreau Christiane, 79 ans",
      condition: "Suite de prothèse totale de hanche, transport allongé",
      unitReq: "AMB",
      badge: "Sortie CH"
    },
    {
      type: "sos",
      title: "Visite médicale SOS Médecins à domicile",
      orig: "19 Rue de Geôle, Caen",
      origPos: [49.186, -0.365],
      dest: "Domicile",
      destPos: [49.186, -0.365],
      patient: "M. Blanc Marc, 33 ans",
      condition: "Colique néphrétique aiguë, antalgiques",
      unitReq: "SOS",
      badge: "SOS Médecins"
    }
  ];

  let pool = CANDIDATES.filter(p => {
    if (typeof SET !== "undefined") {
      if (SET.enableTransfert === false && p.type === "transfert") return false;
      if (SET.enableEhpad === false && p.type === "ehpad") return false;
      if (SET.enableSos === false && p.type === "sos") return false;
    }
    // Dédoublonnage strict : ne jamais créer un doublon d'un patient déjà actif
    const alreadyPresent = G.secondary.some(s => s.status !== "done" && s.status !== "canceled" && s.patient === p.patient);
    return !alreadyPresent;
  });

  if (!pool.length) return null;

  let choice = pool[Math.floor(Math.random() * pool.length)];
  if (typeForce) {
    const match = pool.filter(p => p.type === typeForce);
    if (match.length) choice = match[Math.floor(Math.random() * match.length)];
  }

  const req = {
    id: "SEC-" + (G.nextSecId++),
    ...choice,
    status: "pending",
    assignedUnit: null,
    createdAt: Date.now()
  };

  if (!G.secondary) G.secondary = [];
  G.secondary.unshift(req);
  while (G.secondary.length > 25) {
    let evictIdx = -1;
    for (let i = G.secondary.length - 1; i >= 0; i--) {
      const cand = G.secondary[i];
      if (!cand || ((cand.status === "done" || cand.status === "canceled") && !cand.isRmedTransfer && !cand.isHospDischargeReturn)) {
        evictIdx = i;
        break;
      }
    }
    if (evictIdx < 0) {
      for (let i = G.secondary.length - 1; i >= 0; i--) {
        const cand = G.secondary[i];
        if (cand && (cand.status === "done" || cand.status === "canceled")) {
          evictIdx = i;
          break;
        }
      }
    }
    if (evictIdx < 0) break;
    G.secondary.splice(evictIdx, 1);
  }
  logEv("Nouvelle demande hors régulation : " + req.title + " (" + req.patient + ")", "ok");
  if (typeof notifySecondaryRequestAlert === "function") notifySecondaryRequestAlert(req);
  emit();
  return req;
}

function playOpAlertBeep(kind){
  try {
    if (typeof SET !== "undefined" && SET && SET.sound === false) return;
    if (typeof document === "undefined") return;
    const AC = (typeof window !== "undefined") && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    const ctxA = window._frOpAudioCtx || (window._frOpAudioCtx = new AC());
    if (ctxA.state === "suspended" && typeof ctxA.resume === "function") ctxA.resume().catch(() => {});
    const tones = kind === "hosp_full"
      ? [{ f: 880, t: 0, d: 0.12 }, { f: 660, t: 0.15, d: 0.12 }, { f: 880, t: 0.30, d: 0.16 }]
      : (kind === "sos"
        ? [{ f: 587, t: 0, d: 0.11 }, { f: 880, t: 0.13, d: 0.15 }]
        : [{ f: 523, t: 0, d: 0.10 }, { f: 698, t: 0.12, d: 0.14 }]);
    tones.forEach(s => {
      const osc = ctxA.createOscillator();
      const gain = ctxA.createGain();
      osc.type = kind === "hosp_full" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(s.f, ctxA.currentTime + s.t);
      gain.gain.setValueAtTime(0.06, ctxA.currentTime + s.t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctxA.currentTime + s.t + s.d);
      osc.connect(gain);
      gain.connect(ctxA.destination);
      osc.start(ctxA.currentTime + s.t);
      osc.stop(ctxA.currentTime + s.t + s.d + 0.02);
    });
  } catch (e) {}
}

function notifySecondaryRequestAlert(req){
  if (!req) return;
  const isSos = req.unitReq === "SOS" || req.type === "sos";
  const isMut = !!req.isRmedTransfer;
  const isRet = !!req.isHospDischargeReturn || req.type === "retour_domicile";
  const icon = isSos ? "🩺" : (isRet ? "🚐" : "🚑");
  const title = isSos
    ? "Nouvelle visite SOS Médecins !"
    : (isMut
      ? "Nouvelle mutation inter-hôpitaux !"
      : (isRet ? "Transport retour domicile demandé !" : "Nouvelle demande de transport sanitaire !"));
  const sub = `${req.patient || "Patient"} · ${req.orig || ""}${req.dest && req.dest !== "Domicile" ? " ➔ " + req.dest : ""}`;
  playOpAlertBeep(isSos ? "sos" : "transport");
  if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.showRewardToast === "function") {
    window.R14Rewards.showRewardToast(title, sub, icon);
  }
}

function renderSecAlertBannerHtml(){
  if (typeof G === "undefined" || !Array.isArray(G.secondary)) return "";
  const activeReqs = G.secondary.filter(s => s && (s.status === "pending" || s.status === "partial"));
  if (!activeReqs.length) return "";
  const first = activeReqs[0];
  const isSos = first.unitReq === "SOS" || first.type === "sos";
  const isPartial = first.status === "partial";
  const themeCls = isPartial ? "sec-alert-partial" : (isSos ? "sec-alert-sos" : "sec-alert-trans");
  const badgeTxt = isPartial
    ? `⚠️ MOYEN MANQUANT (${activeReqs.length})`
    : (isSos ? `🩺 ALERTE SOS MÉDECINS (${activeReqs.length})` : `🚑 TRANSPORT / MUTATION (${activeReqs.length})`);
  const icon = isSos ? "🩺" : (first.isHospDischargeReturn ? "🚐" : "🚑");
  const plan = typeof getBestSecondaryPlan === "function" ? getBestSecondaryPlan(first) : null;
  const canAuto = !!(plan && Array.isArray(plan.units) && plan.units.length);
  return `
    <div class="sec-top-alert ${themeCls}" title="Nouvelle demande dans Transports & SOS — cliquez pour engager ou ouvrir l'onglet">
      <div class="sta-left">
        <span class="sta-badge">${badgeTxt}</span>
        <b>${icon} ${_secEscHtml(first.title || "Demande hors régulation")}</b>
        <span class="sta-meta">${_secEscHtml(first.patient || "")}${first.orig ? " · " + _secEscHtml(first.orig) : ""}${first.dest && first.dest !== "Domicile" ? " ➔ " + _secEscHtml(first.dest) : ""}${activeReqs.length > 1 ? ` · +${activeReqs.length - 1} autre(s)` : ""}</span>
      </div>
      <div class="sta-actions">
        ${canAuto ? `<button type="button" class="btn btn-sm acc-green" data-dispatch-sec-auto="${_secEscHtml(first.id)}" title="Engager automatiquement le ou les véhicule(s) adapté(s)">⚡ ${isPartial ? "Compléter" : "Engager"}</button>` : ""}
        <button type="button" class="btn btn-sm acc" data-open-sec="${_secEscHtml(first.id)}">📋 Transports &amp; SOS (${activeReqs.length})</button>
      </div>
    </div>
  `;
}

window.playOpAlertBeep = playOpAlertBeep;
window.notifySecondaryRequestAlert = notifySecondaryRequestAlert;
window.renderSecAlertBannerHtml = renderSecAlertBannerHtml;

function _repairOrphanSecondaryReq(req){
  if (!req || req.status === "done") return req ? req.status : "";
  const rd = getSecReadiness(req);
  if (rd.units.length === 0 && (req.isRmedTransfer || req.isHospDischargeReturn || req.status === "assigned" || req.status === "partial")) {
    req.status = "pending";
    req.assignedUnitIds = [];
    req.assignedUnit = null;
  } else if (rd.units.length > 0 && !rd.complete && req.status !== "partial") {
    req.status = "partial";
  }
  return req.status;
}

function dispatchSecondary(secId, unitId){
  if (!G.secondary) return false;
  const req = G.secondary.find(s => s && String(s.id) === String(secId));
  if (!req) return false;
  _repairOrphanSecondaryReq(req);
  if ((req.status !== "pending" && req.status !== "partial") || !req.origPos) return false;
  const u = G.units.find(x => x && String(x.id) === String(unitId));
  if (!u || u.brokenDown || !unitFree(u)) return false;

  const isSos = req.unitReq === "SOS" || req.type === "sos";
  if (isSos) {
    if (!(u.t === "SOS" || (u.t === "VL" && u.st && u.st.includes("SOS")))) return false;
  } else if (secReqNeedsMedical(req)) {
    const rdNow = getSecReadiness(req);
    if (rdNow.units.some(x => x.id === u.id)) return false;
    if (isSecMedicalEscort(u)) {
      if (!rdNow.missingMedical) return false;
    } else if (isSecAutonomousMed(u)) {
      if (rdNow.complete) return false;
    } else if (isSecTransportVector(u)) {
      if (!rdNow.missingTransport) return false;
    } else {
      return false;
    }
  } else {
    // Transport standard / retour domicile : un SMUR seul ne peut pas transporter
    if (isSecMedicalEscort(u) || !isSecTransportVector(u)) return false;
    if (getSecAssignedUnits(req).length >= 1) return false;
  }

  resetUnitMissionState(u);
  if (!Array.isArray(req.assignedUnitIds)) req.assignedUnitIds = [];
  if (!req.assignedUnitIds.includes(u.id)) req.assignedUnitIds.push(u.id);
  req.assignedBy = (typeof getCurrentUser === "function" && getCurrentUser()) || null; // opérateur qui a engagé (multijoueur)
  u.mission = {
    id: req.id,
    fiche: { commune: req.orig, address: req.orig, remarks: req.title },
    isSecondary: true,
    req: req
  };
  u.phase = "go";
  u.status = 3;
  setLeg(u, req.origPos.slice(), 3, "go");

  const rdAfter = getSecReadiness(req);
  refreshSecondaryReqStatus(req);
  req._lastDispatchError = "";
  req._lastDispatchErrorAt = 0;
  if (!isSos && !rdAfter.complete) {
    u.waitingFor = rdAfter.missingTransport ? "AMB/VSAV" : "SMUR";
  }

  say(u, "Prise en compte mission hors régulation : " + req.title);
  logEv(u.name + " engagé sur " + req.title + " (" + req.orig + ")" + (!rdAfter.complete && rdAfter.waitReason ? " · " + rdAfter.waitReason : ""), "ok");
  if (!req._scoreAwarded) {
    req._scoreAwarded = true;
    addScore(20, "Coordination transport hors régulation (" + req.badge + ")");
  }
  emit();
  return true;
}

// Calculer le plan d'engagement optimal pour une mission secondaire
// (UMH/AR autonome, ou binôme Ambulance/VSAV + SMUR pour les mutations médicalisées, VSL/AMB pour retour domicile ; inclut les engins en Statut 1 retour dispo)
function getBestSecondaryPlan(req){
  if (!req || !req.origPos) return null;
  const free = G.units.filter(u => u && !u.brokenDown && unitFree(u));
  const byDist = list => list.map(u => ({ u, d: km(u.pos, req.origPos) })).sort((a, b) => a.d - b.d);

  const isSos = req.unitReq === "SOS" || req.type === "sos";
  if (isSos) {
    const sosList = byDist(free.filter(u => u.t === "SOS" || (u.t === "VL" && u.st && u.st.includes("SOS"))));
    return sosList.length ? { units: [sosList[0].u], d: sosList[0].d, mode: "sos", label: sosList[0].u.name } : null;
  }

  if (req.isHospDischargeReturn || req.type === "retour_domicile" || req.type === "sortie") {
    const vsls = byDist(free.filter(u => u.t === "VSL"));
    const ambs = byDist(free.filter(u => u.t === "AMB" && !isSecAutonomousMed(u)));
    const otherTrans = byDist(free.filter(u => ["ASSU", "VPSP", "VSAV", "VSAVHR"].includes(u.t)));
    const pick = vsls[0] || ambs[0] || otherTrans[0];
    return pick ? { units: [pick.u], d: pick.d, mode: "home_return", label: pick.u.name } : null;
  }

  if (secReqNeedsMedical(req)) {
    const rd = getSecReadiness(req);
    if (rd.complete) return null;

    // Si un véhicule est déjà engagé (demande partielle), ne chercher que le moyen manquant
    if (rd.units.length > 0) {
      if (rd.missingMedical) {
        const smurs = byDist(free.filter(isSecMedicalEscort));
        if (smurs.length) return { units: [smurs[0].u], d: smurs[0].d, mode: "complement_smur", label: smurs[0].u.name + " (renfort SMUR)" };
        const autos = byDist(free.filter(isSecAutonomousMed));
        if (autos.length) return { units: [autos[0].u], d: autos[0].d, mode: "complement_auto", label: autos[0].u.name };
        return null;
      }
      if (rd.missingTransport) {
        const ambs = byDist(free.filter(u => u.t === "AMB" && !isSecAutonomousMed(u)));
        const vsavs = byDist(free.filter(u => ["VSAV", "VSAVHR", "VSAV_BARI", "ASSU", "VPSP", "PSE"].includes(u.t)));
        const tr = (ambs[0] && (!vsavs[0] || ambs[0].d <= vsavs[0].d + 12)) ? ambs[0] : (vsavs[0] || ambs[0]);
        if (tr) return { units: [tr.u], d: tr.d, mode: "complement_transport", label: tr.u.name + " (vecteur transport)" };
        const autos = byDist(free.filter(isSecAutonomousMed));
        if (autos.length) return { units: [autos[0].u], d: autos[0].d, mode: "complement_auto", label: autos[0].u.name };
        return null;
      }
      return null;
    }

    // Demande neuve : Ambulance SMUR autonome (UMH/AR/HELISMUR) OU binôme complet (AMB/VSAV + SMUR)
    const autos = byDist(free.filter(isSecAutonomousMed));
    const ambs = byDist(free.filter(u => u.t === "AMB" && !isSecAutonomousMed(u)));
    const vsavs = byDist(free.filter(u => ["VSAV", "VSAVHR", "VSAV_BARI", "ASSU", "VPSP", "PSE"].includes(u.t)));
    const trans = (ambs[0] && (!vsavs[0] || ambs[0].d <= vsavs[0].d + 12)) ? ambs[0] : (vsavs[0] || ambs[0]);
    const smurs = byDist(free.filter(isSecMedicalEscort));

    const autoCand = autos[0] || null;
    const pairCand = (trans && smurs[0]) ? { units: [trans.u, smurs[0].u], d: Math.max(trans.d, smurs[0].d), mode: "pair", label: trans.u.name + " + " + smurs[0].u.name } : null;

    if (autoCand && (!pairCand || autoCand.d <= pairCand.d + 18)) {
      return { units: [autoCand.u], d: autoCand.d, mode: "autonomous", label: autoCand.u.name + " (autonome)" };
    }
    if (pairCand) return pairCand;
    if (autoCand) return { units: [autoCand.u], d: autoCand.d, mode: "autonomous", label: autoCand.u.name + " (autonome)" };
    // Engagement partiel si un seul des deux éléments du binôme est libre pour l'instant
    if (trans) return { units: [trans.u], d: trans.d, mode: "partial_transport", partial: true, label: trans.u.name + " (transport · SMUR à compléter)" };
    if (smurs[0]) return { units: [smurs[0].u], d: smurs[0].d, mode: "partial_smur", partial: true, label: smurs[0].u.name + " (SMUR · AMB/VSAV à compléter)" };
    return null;
  }

  // Transports sanitaires standard (EHPAD / Transfert simple) : AMB prioritaire, sinon VSL / VSAV / UMH (jamais SMUR seul)
  const ambs = byDist(free.filter(u => u.t === "AMB" && !isSecAutonomousMed(u)));
  const alt = byDist(free.filter(u => ["ASSU", "VPSP", "VSL", "VSAV", "UMH", "AR"].includes(u.t)));
  const best = ambs[0] || alt[0];
  return best ? { units: [best.u], d: best.d, mode: "standard", label: best.u.name } : null;
}

// Trouver l'engin principal le plus adapté (compatibilité ascendante)
function getBestSecondaryUnit(req){
  const plan = getBestSecondaryPlan(req);
  if (!plan || !plan.units || !plan.units.length) return null;
  return { u: plan.units[0], d: plan.d || 0 };
}

// Engagement automatique du ou des engin(s) requis pour une demande secondaire
function dispatchSecondaryAuto(secId){
  if (!G.secondary) return false;
  const req = G.secondary.find(s => s && String(s.id) === String(secId));
  if (!req) return false;
  _repairOrphanSecondaryReq(req);
  if (req.status !== "pending" && req.status !== "partial") return false;
  const plan = getBestSecondaryPlan(req);
  if (!plan || !Array.isArray(plan.units) || !plan.units.length) {
    const rdNow = getSecReadiness(req);
    const errMsg = secReqNeedsMedical(req)
      ? (rdNow.units.length && rdNow.missingMedical
        ? "Aucun SMUR (ou UMH/AR autonome) disponible pour compléter ce transfert"
        : (rdNow.units.length && rdNow.missingTransport
          ? "Aucune Ambulance / VSAV (ou UMH/AR) disponible pour accompagner le SMUR"
          : "Aucun moyen compatible disponible (UMH/AR autonome ou AMB/VSAV/SMUR libre requis)"))
      : "Aucun moyen de transport compatible disponible à proximité";
    req._lastDispatchError = errMsg;
    req._lastDispatchErrorAt = Date.now();
    logEv("⚠️ " + errMsg + " (" + req.title + ")", "bad");
    if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.showRewardToast === "function") {
      window.R14Rewards.showRewardToast("Engagement impossible", errMsg, "⚠️");
    }
    emit();
    return false;
  }
  let okCount = 0;
  plan.units.forEach(u => {
    if (dispatchSecondary(req.id, u.id)) okCount++;
  });
  if (okCount > 0 && plan.partial && typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.showRewardToast === "function") {
    const missTxt = plan.mode === "partial_transport"
      ? "Transport engagé — engagez un SMUR dès qu'il est libre"
      : "SMUR engagé — engagez une AMB/VSAV dès qu'elle est libre";
    window.R14Rewards.showRewardToast("Pré-engagement effectué", missTxt, "🚑");
  }
  return okCount > 0;
}

// Engagement automatique groupé de TOUTES les demandes secondaires en attente ou partielles
function dispatchAllSecondaryAuto(){
  if (!G.secondary) return 0;
  const pending = G.secondary.filter(s => s.status === "pending" || s.status === "partial");
  let count = 0;
  pending.forEach(req => {
    if (dispatchSecondaryAuto(req.id)) count++;
  });
  if (count > 0) {
    logEv("⚡ Départ automatique : " + count + " mission(s) engagée(s) selon la distance", "ok");
    emit();
  }
  return count;
}
window.getBestSecondaryPlan = getBestSecondaryPlan;
window.getBestSecondaryUnit = getBestSecondaryUnit;

// Engagement automatique des moyens d'urgence les plus proches pour une intervention 18/15
function autoDispatchInt(it){
  if (!it) return 0;
  const p = locOf(it);
  if (!p) {
    logEv("Localisation requise : renseignez la commune ou l'adresse", "bad");
    return 0;
  }
  const prop = propose(it);
  let dispatched = 0;
  if (prop.length) {
    prop.forEach(x => {
      if (!it.units.some(u => u.id === x.u.id)) {
        if (engage(it, x.u)) dispatched++;
      }
    });
    if (dispatched > 0) {
      logEv("⚡ Départ réflexe automatique : " + dispatched + " moyen(s) engagé(s)", "ok");
    }
  } else {
    // Si des moyens avaient été proposés mais tous retirés manuellement par l'opérateur
    if (it.removedPropUnitIds && it.removedPropUnitIds.length) {
      logEv("Aucun moyen engagé : les moyens proposés ont été retirés de la sélection", "info");
      return 0;
    }
    // Si aucun engin n'est encore engagé et qu'aucun mot-clé n'a été sélectionné, engager un premier moyen de secours
    if (!it.units || it.units.length === 0) {
      const defaultType = (it.fiche.kw && KW_BY_ID[it.fiche.kw]?.n) ? Object.keys(KW_BY_ID[it.fiche.kw].n)[0] : "VSAV";
      const cand = G.units
        .filter(u => unitFree(u) && (defaultType ? u.t === defaultType : true))
        .map(u => ({ u, d: km(u.pos, p) }))
        .sort((a,b) => a.d - b.d)[0];
      if (cand && engage(it, cand.u)) {
        dispatched++;
        logEv("⚡ Premier intervenant engagé : " + cand.u.name, "ok");
      }
    } else {
      logEv("Tous les moyens requis pour cette intervention sont déjà engagés sur zone.", "ok");
    }
  }
  return dispatched;
}

// =========================================================================
// COMPTES OPÉRATEURS & SAUVEGARDE DE SESSION
// =========================================================================

// Purge automatique de tout compte démo résiduel dans le navigateur
function getAccounts(){
  try {
    const r = localStorage.getItem("r14_accounts");
    if (r) {
      const j = JSON.parse(r);
      if (Array.isArray(j)) {
        const list = j.filter(a => a && a.username);
        // Si des comptes existent mais qu'aucun n'est encore Administrateur, accorder les droits admin au premier
        if (list.length > 0 && !list.some(a => a.isAdmin || a.role === "Administrateur" || a.role === "admin")) {
          const cur = getCurrentUser();
          const target = (cur && list.find(a => a.username.toLowerCase() === cur.toLowerCase())) || list[0];
          target.isAdmin = true;
          target.role = "Administrateur";
          saveAccounts(list);
        }
        return list;
      }
    }
  } catch(e) {}
  return [];
}

function saveAccounts(accs){
  try { localStorage.setItem("r14_accounts", JSON.stringify(accs)); } catch(e) {}
}

function getCurrentUser(){
  try {
    const u = localStorage.getItem("r14_user");
    if (u && u.trim()) return u.trim();
  } catch(e) {}
  return null;
}

function isUserLoggedIn(){
  return !!getCurrentUser();
}

function isCurrentUserAdmin(){
  if (!isUserLoggedIn()) return false;
  const u = getCurrentUser();
  if (!u) return false;
  const accs = getAccounts();
  const acc = accs.find(a => a.username && a.username.toLowerCase() === u.toLowerCase());
  return !!(acc && (acc.isAdmin === true || acc.role === "Administrateur" || acc.role === "admin"));
}

function isMaintenanceActive(){
  try {
    return localStorage.getItem("r14_maintenance_mode") === "true";
  } catch(e) { return false; }
}

function setMaintenanceMode(active){
  try {
    if (active) localStorage.setItem("r14_maintenance_mode", "true");
    else localStorage.setItem("r14_maintenance_mode", "false");
    return true;
  } catch(e) { return false; }
}

function setCurrentUser(username){
  try {
    if (!username) localStorage.removeItem("r14_user");
    else localStorage.setItem("r14_user", username.trim());
  } catch(e) {}
  if (username && typeof window !== "undefined" && typeof window.loadPlayerFleetFromAccount === "function") {
    try { window.loadPlayerFleetFromAccount({ skipSync: true }); } catch(e) {}
  }
}

function logoutAccount(){
  try {
    localStorage.removeItem("r14_user");
    return true;
  } catch(e) { return false; }
}

function getUserProfile(username){
  const accs = getAccounts();
  if (!username) return null;
  const search = String(username).toLowerCase();
  return accs.find(a => (a.username && a.username.toLowerCase() === search) || (a.email && a.email.toLowerCase() === search)) || null;
}

function setAccountAdmin(username, makeAdmin){
  if (!username) return { ok: false, error: "Nom d'utilisateur manquant." };
  const accs = getAccounts();
  const target = accs.find(a => a.username && a.username.toLowerCase() === username.toLowerCase());
  if (!target) return { ok: false, error: "Compte introuvable." };

  if (!makeAdmin) {
    const adminCount = accs.filter(a => a.isAdmin || a.role === "Administrateur" || a.role === "admin").length;
    if (adminCount <= 1 && (target.isAdmin || target.role === "Administrateur" || target.role === "admin")) {
      return { ok: false, error: "Impossible de retirer les droits d'administration : il doit rester au moins un administrateur sur le site." };
    }
  }

  target.isAdmin = !!makeAdmin;
  target.role = makeAdmin ? "Administrateur" : "Opérateur CTA 18/112";
  saveAccounts(accs);
  return { ok: true, account: target };
}

function deleteAccount(username){
  if (!username) return { ok: false, error: "Nom d'utilisateur manquant." };
  const cur = getCurrentUser();
  if (cur && cur.toLowerCase() === username.toLowerCase()) {
    return { ok: false, error: "Vous ne pouvez pas supprimer votre propre compte actuellement connecté." };
  }
  const accs = getAccounts();
  const target = accs.find(a => a.username && a.username.toLowerCase() === username.toLowerCase());
  if (!target) return { ok: false, error: "Compte introuvable." };

  if (target.isAdmin || target.role === "Administrateur" || target.role === "admin") {
    const adminCount = accs.filter(a => a.isAdmin || a.role === "Administrateur" || a.role === "admin").length;
    if (adminCount <= 1) {
      return { ok: false, error: "Impossible de supprimer le seul administrateur du site." };
    }
  }

  const filtered = accs.filter(a => a.username.toLowerCase() !== username.toLowerCase());
  saveAccounts(filtered);
  return { ok: true };
}

function createAccount(username, email, pass, passConfirm, role, isAdmin = null, notifyUpdates = true){
  username = String(username || "").trim();
  email = String(email || "").trim();
  pass = String(pass || "").trim();
  passConfirm = String(passConfirm || "").trim();

  if (!username || username.length < 3) return { ok: false, error: "Le nom d'utilisateur doit contenir au moins 3 caractères." };
  if (!email || !email.includes("@") || !email.includes(".")) return { ok: false, error: "Veuillez saisir une adresse email valide (ex: contact@sdis14.fr)." };
  if (!pass || pass.length < 3) return { ok: false, error: "Le mot de passe doit contenir au moins 3 caractères." };
  if (passConfirm && pass !== passConfirm) return { ok: false, error: "Les mots de passe saisis ne correspondent pas." };

  const accs = getAccounts();
  if (accs.some(a => a.username && a.username.toLowerCase() === username.toLowerCase())) {
    return { ok: false, error: "Ce nom d'utilisateur existe déjà. Veuillez en choisir un autre." };
  }
  if (accs.some(a => a.email && a.email.toLowerCase() === email.toLowerCase())) {
    return { ok: false, error: "Cette adresse email est déjà utilisée par un autre compte." };
  }

  const isFirst = accs.length === 0;
  const finalIsAdmin = (isAdmin !== null && isAdmin !== undefined) ? !!isAdmin : isFirst;
  const finalRole = finalIsAdmin ? "Administrateur" : (role || "Opérateur CTA 18/112");

  const newAcc = {
    username,
    email,
    pass,
    role: finalRole,
    isAdmin: finalIsAdmin,
    rank: finalIsAdmin ? "Commandant" : "Caporal",
    handled: 0,
    score: 0,
    playTimeSec: 0,
    notifyUpdates: notifyUpdates === undefined ? true : !!notifyUpdates,
    emailVerified: false,
    created: Date.now(),
    lastLogin: Date.now()
  };
  accs.push(newAcc);
  saveAccounts(accs);
  if (!getCurrentUser() || isFirst) {
    setCurrentUser(username);
  }

  // Envoi automatique de l'email de confirmation d'inscription
  let confirmInfo = null;
  try {
    confirmInfo = sendAccountConfirmationEmail(newAcc);
  } catch(e) {
    console.warn("Notice: envoi email confirmation inscription", e);
  }

  return { ok: true, account: newAcc, confirmInfo };
}

// =========================================================================
// SÉCURITÉ : JETONS CRYPTOGRAPHIQUES, EXPÉDITION D'EMAILS & RÉINITIALISATION
// =========================================================================

function getSecurityTokens(){
  try {
    const raw = localStorage.getItem("r14_security_tokens");
    return raw ? JSON.parse(raw) : [];
  } catch(e) { return []; }
}

function saveSecurityTokens(tokens){
  try { localStorage.setItem("r14_security_tokens", JSON.stringify(tokens)); } catch(e) {}
}

function getEmailWebhookUrl(){
  try { return localStorage.getItem("r14_email_webhook") || ""; } catch(e) { return ""; }
}

function saveEmailWebhookUrl(url){
  try {
    if (!url) localStorage.removeItem("r14_email_webhook");
    else localStorage.setItem("r14_email_webhook", String(url).trim());
    return true;
  } catch(e) { return false; }
}

function maskEmail(email){
  if (!email || !email.includes("@")) return email || "";
  const parts = email.split("@");
  const name = parts[0];
  const dom = parts[1];
  if (name.length <= 2) {
    return name[0] + "***@" + dom;
  }
  return name[0] + "***" + name[name.length - 1] + "@" + dom;
}

function safeBtoa(str) {
  try {
    if (typeof btoa === "function") return btoa(unescape(encodeURIComponent(str)));
  } catch(e) {}
  if (typeof Buffer !== "undefined") return Buffer.from(str, "utf8").toString("base64");
  return "";
}

function safeAtob(b64) {
  try {
    if (typeof atob === "function") return decodeURIComponent(escape(atob(b64)));
  } catch(e) {}
  if (typeof Buffer !== "undefined") return Buffer.from(b64, "base64").toString("utf8");
  return "";
}

function createSecurityToken(action, account, validityMs = 3600000){
  if (!account || !account.username) return null;
  const now = Date.now();
  const exp = now + validityMs;
  const rnd = Math.random().toString(36).substring(2, 10);
  const payload = {
    act: action,
    u: account.username,
    e: account.email || "",
    role: account.role || "",
    adm: !!account.isAdmin,
    t: now,
    exp: exp,
    r: rnd
  };

  const jsonStr = JSON.stringify(payload);
  const b64 = safeBtoa(jsonStr);

  let chk = 0;
  for (let i = 0; i < jsonStr.length; i++) {
    chk = ((chk << 5) - chk + jsonStr.charCodeAt(i)) & 0xffffffff;
  }
  const tokenString = "fr112_" + b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") + "." + Math.abs(chk).toString(36);

  const tokens = getSecurityTokens();
  const validTokens = tokens.filter(tok => tok.exp > now && !tok.used);
  validTokens.push({
    token: tokenString,
    act: action,
    u: account.username,
    e: account.email || "",
    t: now,
    exp: exp,
    used: false
  });
  saveSecurityTokens(validTokens);

  return tokenString;
}

function verifySecurityToken(tokenString){
  if (!tokenString || typeof tokenString !== "string") {
    return { ok: false, error: "Lien de sécurité manquant ou invalide." };
  }
  const parts = tokenString.split(".");
  if (parts.length !== 2 || !parts[0].startsWith("fr112_")) {
    return { ok: false, error: "Format du lien de sécurité non reconnu." };
  }
  const b64Part = parts[0].replace(/^fr112_/, "").replace(/-/g, "+").replace(/_/g, "/");
  const jsonStr = safeAtob(b64Part);
  if (!jsonStr) {
    return { ok: false, error: "Jeton de sécurité illisible ou corrompu." };
  }

  let payload = null;
  try { payload = JSON.parse(jsonStr); } catch(e) {
    return { ok: false, error: "Contenu du jeton invalide." };
  }

  let chk = 0;
  for (let i = 0; i < jsonStr.length; i++) {
    chk = ((chk << 5) - chk + jsonStr.charCodeAt(i)) & 0xffffffff;
  }
  if (parts[1] !== Math.abs(chk).toString(36)) {
    return { ok: false, error: "Signature de sécurité non authentique." };
  }

  const now = Date.now();
  if (payload.exp && payload.exp < now) {
    return { ok: false, error: "Ce lien sécurisé a expiré (validité dépassée). Veuillez renouveler votre demande.", expired: true };
  }

  const tokens = getSecurityTokens();
  const match = tokens.find(t => t.token === tokenString);
  if (match && match.used) {
    return { ok: false, error: "Ce lien de sécurité a déjà été utilisé.", used: true };
  }

  return { ok: true, payload: payload, tokenString: tokenString };
}

function consumeSecurityToken(tokenString){
  const tokens = getSecurityTokens();
  const match = tokens.find(t => t.token === tokenString);
  if (match) {
    match.used = true;
  } else {
    tokens.push({ token: tokenString, used: true, exp: Date.now() + 3600000 });
  }
  saveSecurityTokens(tokens);
}

function buildActionUrl(action, tokenString){
  let base = "";
  if (typeof window !== "undefined" && window.location && window.location.origin) {
    base = window.location.origin + window.location.pathname;
  } else {
    base = "https://frresponder112.gulehome.fr/";
  }
  return `${base}?action=${encodeURIComponent(action)}&token=${encodeURIComponent(tokenString)}`;
}

async function sendEmailWebhook(mailData){
  const url = getEmailWebhookUrl();
  if (!url) return { success: false, status: "none", message: "Aucune URL de webhook configurée" };

  if (typeof window !== "undefined" && window.location && window.location.protocol === "https:" && url.startsWith("http://")) {
    return {
      success: false,
      status: "mixed-content",
      message: "Bloqué par le navigateur : votre site est en HTTPS, l'URL du webhook doit obligatoirement commencer par https://"
    };
  }

  const payload = {
    action: mailData.action,
    to: mailData.to,
    subject: mailData.subject,
    username: mailData.username,
    link: mailData.link,
    text: mailData.textBody,
    html: mailData.htmlBody,
    sentAt: new Date().toISOString(),
    // Compatibilité Discord & Slack native (texte et carte enrichie)
    content: `📬 **[First Responder 112] ${mailData.subject}**\n👤 **Destinataire :** ${mailData.to} (${mailData.username || 'Opérateur'})\n🔗 **Lien :** ${mailData.link || 'Aucun'}\n\n${mailData.textBody}`,
    embeds: [{
      title: mailData.subject,
      description: mailData.textBody,
      color: 3447003,
      url: mailData.link || undefined,
      fields: [
        { name: "Destinataire", value: `${mailData.to} (${mailData.username || 'Opérateur'})`, inline: true },
        { name: "Action", value: mailData.action || "Notification", inline: true }
      ],
      footer: { text: "First Responder 112 France · SDIS 14" },
      timestamp: new Date().toISOString()
    }]
  };

  const t0 = performance.now();
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const ms = Math.round(performance.now() - t0);
    const txt = await r.text().catch(() => "");
    if (r.ok) {
      return { success: true, status: r.status, message: `Reçu avec succès par le serveur webhook (HTTP ${r.status})`, durationMs: ms };
    } else if (r.status === 401 || r.status === 403) {
      return { success: false, status: r.status, message: `Accès refusé par le webhook (HTTP ${r.status}). Sur Make : ouvrez le module Webhook > votre webhook > Modifier, puis désactivez « API key authentication » / « IP restrictions » (le navigateur ne peut pas envoyer d'en-tête secret).`, durationMs: ms };
    } else {
      return { success: false, status: r.status, message: `Rejeté par le serveur webhook (HTTP ${r.status} ${r.statusText}) : ${txt.slice(0, 150) || 'Détails non fournis'}`, durationMs: ms };
    }
  } catch(err) {
    const ms = Math.round(performance.now() - t0);
    // Tenter un repli no-cors si le serveur webhook externe n'émet pas d'en-tête CORS
    try {
      await fetch(url, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          action: String(payload.action || ""),
          to: String(payload.to || ""),
          subject: String(payload.subject || ""),
          username: String(payload.username || ""),
          link: String(payload.link || ""),
          text: String(payload.text || ""),
          html: String(payload.html || "")
        }).toString()
      });
      return {
        success: true,
        status: "opaque-cors",
        message: "Envoyé avec succès au serveur (mode no-cors : le serveur distant ne renvoie pas d'en-tête CORS mais la requête a bien été transmise)",
        durationMs: ms
      };
    } catch(err2) {
      return {
        success: false,
        status: "network-error",
        message: `Erreur réseau ou restriction CORS : ${err.message}`,
        durationMs: ms
      };
    }
  }
}

function dispatchSystemEmail({ to, subject, htmlBody, textBody, link, action, username }){
  const webhookUrl = getEmailWebhookUrl();
  const mailtoUrl = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(textBody)}`;

  const mailData = {
    to,
    subject,
    htmlBody,
    textBody,
    link,
    action,
    username,
    webhookTriggered: !!webhookUrl,
    webhookPromise: null,
    mailtoUrl,
    timestamp: Date.now()
  };

  if (webhookUrl) {
    mailData.webhookPromise = sendEmailWebhook(mailData);
  }

  if (typeof window !== "undefined" && typeof window.showEmailNotificationModal === "function") {
    window.showEmailNotificationModal(mailData);
  }

  return mailData;
}

function sendAccountConfirmationEmail(account){
  if (!account || !account.email) return null;
  const token = createSecurityToken("confirm_email", account, 24 * 3600 * 1000);
  const link = buildActionUrl("confirm_email", token);
  const subject = `[First Responder 112] Confirmation de votre inscription - Compte ${account.username}`;
  const textBody =
`Bonjour ${account.username},

Bienvenue sur le simulateur opérationnel First Responder 112 France (Régulation SDIS 14 & SAMU 15).

Votre compte opérateur a été créé avec succès :
- Nom d'utilisateur : ${account.username}
- Rôle attribué : ${account.role}
- Grade initial : ${account.rank}

Pour confirmer la validité de votre adresse email et certifier votre compte opérateur, veuillez cliquer sur le lien sécurisé ci-dessous (valable 24 heures) :
${link}

À très bientôt sur les ondes de régulation !

--
Centre de Réception et de Traitement des Appels d'Urgence (18/112 · 15 · 17)
First Responder 112 France`;

  const _escE = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const eUser = _escE(account.username), eRole = _escE(account.role), eRank = _escE(account.rank), eMail = _escE(account.email), eLink = _escE(link);
  const htmlBody = `
    <div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;background:#061428;color:#f1f5f9;padding:24px;border-radius:10px;border:1px solid #1e3a5f;max-width:600px;margin:0 auto;line-height:1.6">
      <h3 style="color:#38bdf8;margin:0 0 12px 0">Bienvenue sur First Responder 112 France</h3>
      <p style="color:#f1f5f9;margin:0 0 10px 0">Bonjour <b style="color:#ffffff">${eUser}</b>,</p>
      <p style="color:#cbd5e1;margin:0 0 12px 0">Votre compte opérateur a été créé avec succès pour la salle de coordination et de régulation 18/112, 15 &amp; 17.</p>
      <div style="background:#0a2240;border-left:4px solid #38bdf8;padding:12px 16px;border-radius:6px;margin:14px 0;color:#f1f5f9">
        <p style="margin:0;color:#f1f5f9"><b>Identifiant :</b> ${eUser}</p>
        <p style="margin:4px 0 0;color:#f1f5f9"><b>Fonction :</b> ${eRole} (${eRank})</p>
        <p style="margin:4px 0 0;color:#f1f5f9"><b>Adresse email :</b> <a href="mailto:${eMail}" style="color:#60a5fa">${eMail}</a></p>
      </div>
      <p style="color:#cbd5e1;margin:0 0 14px 0">Pour confirmer votre adresse email et valider définitivement votre accès, veuillez cliquer sur le lien sécurisé ci-dessous :</p>
      <div style="text-align:center;margin:20px 0">
        <a href="${eLink}" style="background:#0284c7;color:#ffffff;font-weight:700;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block">✅ Valider mon adresse email</a>
      </div>
      <p style="font-size:12px;color:#94a3b8;margin:14px 0 0 0">Ce lien sécurisé est valable pendant 24 heures. Si le bouton ne répond pas, copiez ce lien :<br><a href="${eLink}" style="color:#60a5fa;word-break:break-all">${eLink}</a></p>
    </div>
  `;

  return dispatchSystemEmail({
    to: account.email,
    username: account.username,
    subject: subject,
    textBody: textBody,
    htmlBody: htmlBody,
    link: link,
    action: "confirm_email"
  });
}

function requestPasswordReset(identifier){
  identifier = String(identifier || "").trim();
  if (!identifier) return { ok: false, error: "Veuillez renseigner votre nom d'utilisateur ou votre adresse email." };

  const accs = getAccounts();
  const search = identifier.toLowerCase();
  const acc = accs.find(a =>
    (a.username && a.username.toLowerCase() === search) ||
    (a.email && a.email.toLowerCase() === search)
  );

  const hostName = (typeof window !== "undefined" && window.location && window.location.hostname) ? window.location.hostname : "ce domaine";

  if (!acc) {
    if (accs.length === 0) {
      return {
        ok: false,
        notRegistered: true,
        error: `Aucun compte n'est encore enregistré sur ${hostName}. Vous pouvez créer immédiatement votre compte : le premier compte créé devient automatiquement Administrateur !`
      };
    }
    return {
      ok: false,
      notRegistered: true,
      error: `Compte introuvable pour '${identifier}' sur ${hostName}. Vérifiez l'adresse email ou créez un nouveau compte.`
    };
  }

  const token = createSecurityToken("reset_password", acc, 3600 * 1000);
  const link = buildActionUrl("reset_password", token);
  const subject = `[First Responder 112] Réinitialisation de votre mot de passe - Compte ${acc.username}`;
  const textBody =
`Bonjour ${acc.username},

Une demande de réinitialisation de mot de passe a été initiée pour votre compte opérateur sur First Responder 112 France.

Pour choisir un nouveau mot de passe en toute sécurité, veuillez cliquer sur le lien sécurisé suivant (valable pendant 1 heure) :
${link}

Ce lien est à usage unique et sécurisé. Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email en toute sécurité : votre mot de passe actuel reste inchangé.

--
Centre de Réception et de Traitement des Appels (18/112 · 15 · 17)
First Responder 112 France`;

  const _escE2 = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const eUser2 = _escE2(acc.username), eLink2 = _escE2(link);
  const htmlBody = `
    <div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;background:#061428;color:#f1f5f9;padding:24px;border-radius:10px;border:1px solid #1e3a5f;max-width:600px;margin:0 auto;line-height:1.6">
      <h3 style="color:#fbbf24;margin:0 0 12px 0">Réinitialisation de votre mot de passe</h3>
      <p style="color:#f1f5f9;margin:0 0 10px 0">Bonjour <b style="color:#ffffff">${eUser2}</b>,</p>
      <p style="color:#cbd5e1;margin:0 0 10px 0">Nous avons reçu une demande de réinitialisation de mot de passe pour votre compte opérateur sur <b>First Responder 112 France</b>.</p>
      <p style="color:#cbd5e1;margin:0 0 14px 0">Pour définir un nouveau mot de passe sécurisé, veuillez cliquer sur le bouton ci-dessous :</p>
      <div style="text-align:center;margin:20px 0">
        <a href="${eLink2}" style="background:#f59e0b;color:#0b1a30;font-weight:700;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block">🔒 Réinitialiser mon mot de passe</a>
      </div>
      <p style="font-size:12px;color:#94a3b8;margin:14px 0 0 0">Ce lien sécurisé à usage unique est valable pendant <b>1 heure</b>.<br>Si vous n'avez pas demandé cette réinitialisation, ignorez ce message : votre compte reste parfaitement sécurisé.</p>
    </div>
  `;

  const mailRecord = dispatchSystemEmail({
    to: acc.email,
    username: acc.username,
    subject: subject,
    textBody: textBody,
    htmlBody: htmlBody,
    link: link,
    action: "reset_password"
  });

  return {
    ok: true,
    account: acc,
    maskedEmail: maskEmail(acc.email),
    link: link,
    mailRecord: mailRecord
  };
}

function applyTokenPasswordReset(tokenString, newPass){
  newPass = String(newPass || "").trim();
  if (!newPass || newPass.length < 3) {
    return { ok: false, error: "Le nouveau mot de passe doit contenir au moins 3 caractères." };
  }

  const verif = verifySecurityToken(tokenString);
  if (!verif.ok) {
    return { ok: false, error: verif.error };
  }

  const payload = verif.payload;
  if (payload.act !== "reset_password") {
    return { ok: false, error: "Type de lien de sécurité invalide pour réinitialiser le mot de passe." };
  }

  const accs = getAccounts();
  let acc = accs.find(a => a.username && a.username.toLowerCase() === payload.u.toLowerCase());

  if (!acc) {
    return { ok: false, error: "Compte opérateur local introuvable." };
  } else {
    acc.pass = newPass;
    if (payload.e && !acc.email) acc.email = payload.e;
    acc.emailVerified = true;
  }

  saveAccounts(accs);
  consumeSecurityToken(tokenString);
  setCurrentUser(acc.username);

  return { ok: true, account: acc };
}

function confirmAccountEmail(tokenString){
  const verif = verifySecurityToken(tokenString);
  if (!verif.ok) {
    return { ok: false, error: verif.error };
  }

  const payload = verif.payload;
  if (payload.act !== "confirm_email") {
    return { ok: false, error: "Type de lien invalide pour la confirmation d'adresse email." };
  }

  const accs = getAccounts();
  let acc = accs.find(a => a.username && a.username.toLowerCase() === payload.u.toLowerCase());

  if (acc) {
    acc.emailVerified = true;
    saveAccounts(accs);
  }

  consumeSecurityToken(tokenString);
  return { ok: true, account: acc || { username: payload.u, email: payload.e } };
}

function updateMyEmailPrefs(notifyUpdates){
  const cur = getCurrentUser();
  if (!cur) return { ok: false, error: "Aucun utilisateur connecté." };
  const accs = getAccounts();
  const acc = accs.find(a => a.username && a.username.toLowerCase() === cur.toLowerCase());
  if (!acc) return { ok: false, error: "Compte introuvable." };
  acc.notifyUpdates = !!notifyUpdates;
  saveAccounts(accs);
  return { ok: true, account: acc };
}

function loginAccount(identifier, pass){
  identifier = String(identifier || "").trim();
  pass = String(pass || "").trim();
  if (!identifier) return { ok: false, error: "Veuillez renseigner votre nom d'utilisateur ou votre adresse email." };
  const accs = getAccounts();
  const acc = accs.find(a =>
    (a.username && a.username.toLowerCase() === identifier.toLowerCase()) ||
    (a.email && a.email.toLowerCase() === identifier.toLowerCase())
  );
  const hostName = (typeof window !== "undefined" && window.location && window.location.hostname) ? window.location.hostname : "ce domaine";
  if (!acc) {
    if (accs.length === 0) {
      return {
        ok: false,
        notRegistered: true,
        error: `Aucun compte n'est encore enregistré sur ce navigateur pour ${hostName}. Créez votre compte opérateur en 1 clic : le premier compte créé devient automatiquement Administrateur !`
      };
    }
    return { ok: false, notRegistered: true, error: "Compte introuvable. Vérifiez vos identifiants ou cliquez sur 'Créer un compte'." };
  }
  if (acc.pass && acc.pass !== pass) return { ok: false, error: "Mot de passe incorrect." };
  acc.lastLogin = Date.now();
  saveAccounts(accs);
  setCurrentUser(acc.username);
  return { ok: true, account: acc };
}

function resetPassword(identifier, newPass){
  identifier = String(identifier || "").trim();
  newPass = String(newPass || "").trim();
  if (!identifier) return { ok: false, error: "Veuillez renseigner votre nom d'utilisateur ou votre adresse email." };
  if (!newPass || newPass.length < 3) return { ok: false, error: "Le nouveau mot de passe doit contenir au moins 3 caractères." };

  const accs = getAccounts();
  const search = identifier.toLowerCase();
  const acc = accs.find(a =>
    (a.username && a.username.toLowerCase() === search) ||
    (a.email && a.email.toLowerCase() === search)
  );

  const hostName = (typeof window !== "undefined" && window.location && window.location.hostname) ? window.location.hostname : "ce domaine";

  if (!acc) {
    if (accs.length === 0) {
      return {
        ok: false,
        notRegistered: true,
        error: `Aucun compte n'est encore enregistré sur ${hostName}. Vous pouvez créer immédiatement votre compte : le premier compte créé devient automatiquement Administrateur !`
      };
    }
    return {
      ok: false,
      notRegistered: true,
      error: `Compte introuvable pour '${identifier}' sur ${hostName}. Vérifiez l'adresse email ou cliquez sur 'Créer un compte'.`
    };
  }

  acc.pass = newPass;
  saveAccounts(accs);
  setCurrentUser(acc.username);
  return { ok: true, account: acc };
}

function updateUserStats(pointsDelta, handledDelta){
  try {
    const u = getCurrentUser();
    if (!u) return;
    const accs = getAccounts();
    const acc = accs.find(a => a.username.toLowerCase() === u.toLowerCase());
    if (acc) {
      acc.score = Math.max(0, (acc.score || 0) + pointsDelta);
      acc.handled = (acc.handled || 0) + handledDelta;
      if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.getRankProgress === "function") {
        acc.rank = window.R14Rewards.getRankProgress(acc).officialRank;
      } else {
        if (acc.handled >= 25 && acc.score >= 500) acc.rank = "Lieutenant";
        else if (acc.handled >= 15 && acc.score >= 300) acc.rank = "Adjudant-chef";
        else if (acc.handled >= 8 && acc.score >= 150) acc.rank = "Sergent";
        else if (acc.handled >= 3) acc.rank = "Caporal-chef";
      }
      saveAccounts(accs);
    }
  } catch(e) {}
}

function updateAccountPlayTime(deltaSec){
  try {
    const d = Math.max(0, Math.round(+deltaSec || 0));
    if (!d) return 0;
    const u = getCurrentUser();
    if (!u) return 0;
    const accs = getAccounts();
    const acc = accs.find(a => a.username && a.username.toLowerCase() === u.toLowerCase());
    if (!acc) return 0;
    acc.playTimeSec = Math.max(0, Math.round(+acc.playTimeSec || 0) + d);
    saveAccounts(accs);
    return acc.playTimeSec;
  } catch(e) { return 0; }
}

function getSavedSessionSummary(){
  try {
    if (sessionDeleted) return null;
    if (localStorage.getItem("r14_session_deleted") === "true") return null;
    if (!isUserLoggedIn()) return null;
    const raw = localStorage.getItem("r14_session");
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || !d.session) return null;
    return {
      name: d.session.name || "SDIS 14 - Garde opérationnelle",
      operator: d.session.operator || getCurrentUser(),
      poste: d.session.poste || 1,
      role: d.session.role || "Poste 1 (CTA · Prise d'appels)",
      handled: d.handled || 0,
      score: d.score || 0,
      activeInts: (d.ints || []).filter(i => i && !i.closed).length,
      activeCrises: (d.crises || []).filter(c => c && c.stage === "active").length,
      paused: !!d.paused,
      pausedAt: d.pausedAt || d.savedAt || 0,
      activeCalls: (d.calls || []).filter(c => c.state === "ringing").length,
      activeUnits: (d.units || []).filter(u => u.missionId).length,
      updatedAt: d.session.updatedAt || Date.now()
    };
  } catch(e) { return null; }
}

// ---------------------------------------------------------------------
// Sérialisation de l'état (sauvegarde locale ET synchronisation multijoueur)
// ---------------------------------------------------------------------
function snapCall(c){
  return {
    id: c.id, kwId: c.kw ? c.kw.id : null, commune: c.commune, born: c.born,
    state: c.state, phone: c.phone, dossier: c.dossier, transport: c.transport || null, takenBy: c.takenBy || null,
    waterSpot: c.waterSpot || (c.dossier && c.dossier.waterSpot) || null,
    motorwaySpot: c.motorwaySpot || (c.dossier && c.dossier.motorwaySpot) || null,
    maritimeSpot: c.maritimeSpot || (c.dossier && c.dossier.maritimeSpot) || null,
    isTutorialTest: !!c.isTutorialTest
  };
}
function snapInt(it){
  return {
    id: it.id, owner: it.owner || null, ownerBot: !!it.ownerBot,
    gameMode: it.gameMode || null,
    expert: typeof it.expert === "boolean" ? it.expert : null,
    vehicleExpert: typeof it.vehicleExpert === "boolean" ? it.vehicleExpert : null,
    expertAutoArrival: !!it.expertAutoArrival,
    call: it.call ? { id: it.call.id, kwId: it.call.kw ? it.call.kw.id : null, commune: it.call.commune, phone: it.call.phone, born: it.call.born, transport: it.call.transport || null } : null,
    fiche: it.fiche, chat: it.chat, state: it.state, truthId: it.truth ? it.truth.id : null, pos: it.pos, sceneAt: it.sceneAt,
    waterSpot: it.waterSpot || null,
    motorwaySpot: it.motorwaySpot || null,
    maritimeSpot: it.maritimeSpot || null,
    shorePos: Array.isArray(it.shorePos) ? it.shorePos.slice() : null,
    shoreName: it.shoreName || null,
    damagedVehiclesTotal: typeof it.damagedVehiclesTotal === "number" ? it.damagedVehiclesTotal : undefined,
    damagedVehiclesLeft: typeof it.damagedVehiclesLeft === "number" ? it.damagedVehiclesLeft : undefined,
    damagedVehiclesTowed: typeof it.damagedVehiclesTowed === "number" ? it.damagedVehiclesTowed : undefined,
    distressedVesselsTotal: typeof it.distressedVesselsTotal === "number" ? it.distressedVesselsTotal : undefined,
    distressedVesselsLeft: typeof it.distressedVesselsLeft === "number" ? it.distressedVesselsLeft : undefined,
    distressedVesselsTowed: typeof it.distressedVesselsTowed === "number" ? it.distressedVesselsTowed : undefined,
    distressedVesselKind: it.distressedVesselKind || undefined,
    fire: it.fire || null,
    timeline: it.timeline || [],
    victims: it.victims || [],
    victimDiscovery: it.victimDiscovery || null,
    victimDiscoveredTriggered: !!it.victimDiscoveredTriggered,
    bystanderCpr: !!it.bystanderCpr,
    bystanderCprStage: it.bystanderCprStage || 0,
    bystanderDae: !!it.bystanderDae,
    _bystanderCprRewarded: !!it._bystanderCprRewarded,
    _bystanderDaeRewarded: !!it._bystanderDaeRewarded,
    _bystanderStage1Logged: !!it._bystanderStage1Logged,
    _resolvedLocKey: it._resolvedLocKey || null,
    _resolvedGeoPos: Array.isArray(it._resolvedGeoPos) ? it._resolvedGeoPos.slice() : null,
    _posCommune: it._posCommune || null,
    _expertLocKey: it._expertLocKey || null,
    isTutorialTest: !!it.isTutorialTest,
    askedRescueForTrapped: !!it.askedRescueForTrapped,
    closed: it.closed, closedAt: it.closedAt, t0: it.t0, firstArrival: it.firstArrival, emptySince: it.emptySince || null, transported: !!it.transported, scoreDetails: it.scoreDetails,
    totalScore: it.totalScore, rewardSummary: it.rewardSummary || null, hung: it.hung, busy: it.busy, escalated: it.escalated,
    requestedReinforcements: it.requestedReinforcements || null, reinfBase: it.reinfBase || null, askedExtraVector: !!it.askedExtraVector,
    _medicalReinfRequested: !!it._medicalReinfRequested, _smurRequested: !!it._smurRequested, smurExamDone: !!it.smurExamDone,
    replacedPropUnitIds: it.replacedPropUnitIds || [], removedPropUnitIds: it.removedPropUnitIds || [],
    hostileLevel: it.hostileLevel || 0,
    hostileMeta: it.hostileMeta || null,
    hostileCleared: !!it.hostileCleared,
    radioDeadZone: it.radioDeadZone || null,
    icmWaveId: it.icmWaveId || null,
    homeDest: it.homeDest || null,
    hospitalId: it.hospital ? it.hospital.id : null, unitIds: (it.units || []).map(u => u.id)
  };
}
function snapUnit(u){
  return {
    id: u.id, status: u.status, phase: u.phase, pos: u.pos, from: u.from, to: u.to,
    homePos: u.homePos,
    transportVictimId: u.transportVictimId || null,
    hospId: u.hosp ? u.hosp.id : null,
    legStart: u.legStart, legDur: u.legDur, alertAt: u.alertAt || 0, alertDur: u.alertDur, alertUntil: u.alertUntil, _engagedAt: u._engagedAt || 0,
    sceneAt: u.sceneAt, reportAt: u.reportAt, hold: u.hold, talk: u.talk, sceneDur: u.sceneDur, hospDur: u.hospDur, shownStatus: u.shownStatus,
    expertStage: u.expertStage || null, expertActionLabel: u.expertActionLabel || null, expertEscort: !!u.expertEscort, expertReportedOnce: !!u.expertReportedOnce, releasedByCta: !!u.releasedByCta, lastHospName: u.lastHospName || null,
    _cmdDurationFactor: u._cmdDurationFactor || 1, _sameTypeDurationFactor: u._sameTypeDurationFactor || 1, _expertTacticalRewarded: !!u._expertTacticalRewarded,
    _isPfImlTransport: !!u._isPfImlTransport, _imlDestName: u._imlDestName || null, _baseSceneDur: u._baseSceneDur || 0, _pendingExpertReport: u._pendingExpertReport || 0,
    waitingFor: u.waitingFor || null, waitingForReinforcement: !!u.waitingForReinforcement, medicalized: !!u.medicalized, smurRelay: !!u.smurRelay, smurExamDone: !!u.smurExamDone, smurRequested: !!u.smurRequested, smurDenied: !!u.smurDenied, smurAskedVector: !!u.smurAskedVector, smurWaitLogged: !!u.smurWaitLogged, transportLogged: !!u.transportLogged, lastWaitReminder: u.lastWaitReminder || 0, waitReminded: !!u.waitReminded,
    missionId: u.mission ? u.mission.id : null,
    enqMeta: (u.mission && u.mission.isEnquete) ? {
      enqId: u.mission.enqId, enqAct: u.mission.enqAct || null, enqDone: !!u.mission.enqDone,
      fromPrisonId: u.mission.fromPrisonId || null, toPrisonId: u.mission.toPrisonId || null,
      inmateId: u.mission.inmateId || null, inmateName: u.mission.inmateName || null,
      prisonId: u.mission.prisonId || null, prisonName: u.mission.prisonName || null,
      prisonPos: Array.isArray(u.mission.prisonPos) ? u.mission.prisonPos.slice() : null
    } : null,
    criseMeta: (u.mission && u.mission.isCrise) ? { criseId: u.mission.criseId, phaseIdx: u.mission.phaseIdx || 0, slotId: u.mission.slotId || null, slotLabel: u.mission.slotLabel || null, shoreName: u.mission.shoreName || null, criseDone: !!u.mission.criseDone, isCriseEvac: !!u.mission.isCriseEvac, isCriseEvacQueued: !!u.mission.isCriseEvacQueued, queuedVictimId: u.mission.queuedVictimId || null, isCriseDcdEvac: !!u.mission.isCriseDcdEvac, imlName: u.mission.imlName || null, imlPos: u.mission.imlPos || null, isCriseInv: !!u.mission.isCriseInv, isCrisePmaStandby: !!(u.mission.isCrisePmaStandby || u.expertStage === "pma_standby"), isCriseDispositifHold: !!(u.mission.isCriseDispositifHold || u.expertStage === "dispositif_hold"), victimId: u.mission.victimId || null } : null,
    route: (u.phase === "go" || u.phase === "toHosp" || u.phase === "toGarage" || u.phase === "back" || u.phase === "refill_go" || u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.phase === "int_maritime_to_shore" || u.phase === "int_maritime_return_sea" || u.phase === "int_maritime_tow_port") ? u.route : null,
    kmRoute: (u.phase === "go" || u.phase === "toHosp" || u.phase === "toGarage" || u.phase === "back" || u.phase === "refill_go" || u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.phase === "int_maritime_to_shore" || u.phase === "int_maritime_return_sea" || u.phase === "int_maritime_tow_port") ? u.kmRoute : 0,
    durationSec: (u.phase === "go" || u.phase === "toHosp" || u.phase === "toGarage" || u.phase === "back" || u.phase === "refill_go" || u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.phase === "int_maritime_to_shore" || u.phase === "int_maritime_return_sea" || u.phase === "int_maritime_tow_port") ? u.durationSec : 0,
    criseShuttleVictimIds: Array.isArray(u.criseShuttleVictimIds) ? u.criseShuttleVictimIds.slice() : [],
    intShuttleVictimIds: Array.isArray(u.intShuttleVictimIds) ? u.intShuttleVictimIds.slice() : [],
    waitingForShoreVictim: !!u.waitingForShoreVictim,
    towingVehicle: !!u.towingVehicle,
    garageDestName: u.garageDestName || "",
    garageDestPos: Array.isArray(u.garageDestPos) ? u.garageDestPos.slice() : null,
    garageDur: u.garageDur || 0,
    towingVessel: !!u.towingVessel,
    towPortName: u.towPortName || "",
    towPortPos: Array.isArray(u.towPortPos) ? u.towPortPos.slice() : null,
    portDur: u.portDur || 0,
    _hospLoadId: u._hospLoadId || null,
    criseExamVictimId: u.criseExamVictimId || null,
    criseExamVictimName: u.criseExamVictimName || "",
    criseExamStartedAt: u.criseExamStartedAt || 0,
    criseExamEndAt: u.criseExamEndAt || 0,
    criseRescueVictimId: u.criseRescueVictimId || null,
    criseRescueVictimName: u.criseRescueVictimName || "",
    criseRescueStartedAt: u.criseRescueStartedAt || 0,
    criseRescueEndAt: u.criseRescueEndAt || 0,
    intRescueVictimId: u.intRescueVictimId || null,
    intRescueVictimName: u.intRescueVictimName || "",
    intRescueStartedAt: u.intRescueStartedAt || 0,
    intRescueEndAt: u.intRescueEndAt || 0,
    waterCap: u.waterCap || 0,
    waterLevel: typeof u.waterLevel === "number" ? Math.round(u.waterLevel) : (u.waterCap || 0),
    fireAttacking: !!u.fireAttacking,
    fireSupplying: !!u.fireSupplying,
    asCurrentActionId: u.asCurrentActionId || null,
    asStepsDone: Array.isArray(u.asStepsDone) ? u.asStepsDone.slice(0, 20) : [],
    refillStationName: u.refillStationName || null,
    refillStationPos: Array.isArray(u.refillStationPos) ? u.refillStationPos.slice() : null,
    refillStartedAt: u.refillStartedAt || 0,
    refillDur: u.refillDur || 0,
    _refillStartLevel: typeof u._refillStartLevel === "number" ? u._refillStartLevel : null,
    _reinfFor: u._reinfFor || null,
    _returningFromRefill: !!u._returningFromRefill,
    _resumeAttackActionId: u._resumeAttackActionId || null,
    _resumeAttackLabel: u._resumeAttackLabel || null,
    energy: typeof u.energy === "number" ? +u.energy.toFixed(2) : 100,
    wear: typeof u.wear === "number" ? Math.round(u.wear) : 0,
    brokenDown: !!u.brokenDown,
    breakdownReason: u.breakdownReason || "",
    pairedCarrierId: u.pairedCarrierId || null,
    carryingUnitId: u.carryingUnitId || null,
    attelageOk: u.attelageOk !== undefined ? !!u.attelageOk : true,
    hostileWaiting: !!u.hostileWaiting
  };
}
function buildSnapshot(){
  const closedEnq = new Set(["juge", "ecroue", "classee"]);
  const allEnq = G.enquetes || [];
  const snapEnq = allEnq.filter(e => e && !closedEnq.has(e.stage)).concat(allEnq.filter(e => !e || closedEnq.has(e.stage))).slice(0, 60);
  const snapCrises = (typeof buildCriseSnapshot === "function") ? buildCriseSnapshot() : (G.crises || []).slice(0, 20);
  const activeInts = (G.ints || []).filter(i => i && !i.closed);
  const closedInts = (G.ints || []).filter(i => i && i.closed).slice(-120);
  const keptInts = activeInts.concat(closedInts);
  const keptIntCallIds = new Set(keptInts.map(i => i.call && i.call.id).filter(Boolean));
  const activeIntCallIds = new Set(activeInts.map(i => i.call && i.call.id).filter(Boolean));
  const prioCalls = (G.calls || []).filter(c => c && (c.state === "ringing" || activeIntCallIds.has(c.id)));
  const prioCallSet = new Set(prioCalls);
  const histCalls = (G.calls || []).filter(c => c && !prioCallSet.has(c) && keptIntCallIds.has(c.id)).slice(-Math.max(20, 140 - prioCalls.length));
  const keptCalls = prioCalls.concat(histCalls);
  const now = Date.now();
  return {
    savedAt: now,
    paused: !!simPaused,
    pausedAt: (simPaused && pauseStartedAt) ? pauseStartedAt : now,
    pausedByEmpty: !!window._pausedByEmpty,
    score: G.score, money: typeof G.money === "number" ? G.money : 25000, moneyHistory: Array.isArray(G.moneyHistory) ? G.moneyHistory.slice(0, 35) : [], customUnits: Array.isArray(G.customUnits) ? G.customUnits : [], handled: G.handled, missed: G.missed, streak: G.streak || 0, shiftChallenges: Array.isArray(G.shiftChallenges) ? G.shiftChallenges : [], nextInt: G.nextInt, nextCall: G.nextCall, nextSecId: G.nextSecId, nextEnqId: G.nextEnqId || 1, nextCriseId: G.nextCriseId || 1, lastCriseSpawnAt: G.lastCriseSpawnAt || now, speed: SPEED,
    callsPaused: !!callsPaused,
    session: G.session,
    aiRoster: (typeof getAiRoster === "function") ? getAiRoster() : [],
    radio: (G.radio || []).slice(0, 100), log: (G.log || []).slice(0, 80),
    secondary: (G.secondary || []).slice(0, 30),
    enquetes: snapEnq,
    prisons: Array.isArray(G.prisons) ? G.prisons : [],
    crises: snapCrises,
    hosp: G.hosp.map(h => ({ id: h.id, load: h.load, cap: h.cap, baseCap: h.baseCap || h.cap, planBlanc: !!h.planBlanc, planBlancManual: !!h.planBlancManual, planBlancCriseId: h.planBlancCriseId || null, _pbOrigCaps: h._pbOrigCaps || null, _rmedRealVer: h._rmedRealVer || 0, services: h.services || null })),
    hospPatients: Array.isArray(G.hospPatients) ? G.hospPatients.filter(p => p && p.status !== "discharged").concat(G.hospPatients.filter(p => p && p.status === "discharged").slice(-20)) : [],
    hospOfflineTickAt: Date.now(),
    calls: keptCalls.map(snapCall),
    ints: keptInts.map(snapInt),
    units: G.units.map(snapUnit)
  };
}

function restCall(dc){
  return {
    id: dc.id,
    kw: KEYWORDS.find(k => k.id === dc.kwId) || KEYWORDS[0],
    commune: dc.commune || ((window.DEPT && DEPT.chefLieu) || "Caen"),
    born: dc.born || Date.now(),
    state: dc.state || "ringing",
    phone: dc.phone || "06 xx xx xx xx",
    dossier: dc.dossier,
    transport: dc.transport || null,
    takenBy: dc.takenBy || null,
    waterSpot: dc.waterSpot || (dc.dossier && dc.dossier.waterSpot) || null,
    motorwaySpot: dc.motorwaySpot || (dc.dossier && dc.dossier.motorwaySpot) || null,
    maritimeSpot: dc.maritimeSpot || (dc.dossier && dc.dossier.maritimeSpot) || null,
    isTutorialTest: !!dc.isTutorialTest
  };
}
function restInt(di){
  const fallbackCall = di.call ? Object.assign({}, di.call, { kw: di.call.kw || (di.call.kwId ? (KEYWORDS.find(k => k.id === di.call.kwId) || KEYWORDS[0]) : undefined) }) : null;
  const resolvedCall = G.calls.find(c => c.id === (di.call && di.call.id)) || fallbackCall;
  return {
    id: di.id,
    owner: di.owner || null,
    ownerBot: !!di.ownerBot,
    gameMode: di.gameMode || undefined,
    expert: typeof di.expert === "boolean" ? di.expert : undefined,
    vehicleExpert: typeof di.vehicleExpert === "boolean" ? di.vehicleExpert : undefined,
    expertAutoArrival: !!di.expertAutoArrival,
    call: resolvedCall,
    fiche: di.fiche || emptyFiche(),
    chat: Array.isArray(di.chat) ? di.chat : [],
    state: di.state || "open",
    truth: KEYWORDS.find(k => k.id === di.truthId) || KEYWORDS[0],
    pos: Array.isArray(di.pos) && di.pos.length === 2 && !isNaN(di.pos[0]) ? di.pos : null,
    waterSpot: di.waterSpot || (di.call && di.call.waterSpot) || null,
    motorwaySpot: di.motorwaySpot || (di.call && di.call.motorwaySpot) || null,
    maritimeSpot: di.maritimeSpot || (di.call && di.call.maritimeSpot) || null,
    shorePos: Array.isArray(di.shorePos) ? di.shorePos.slice() : null,
    shoreName: di.shoreName || null,
    damagedVehiclesTotal: typeof di.damagedVehiclesTotal === "number" ? di.damagedVehiclesTotal : undefined,
    damagedVehiclesLeft: typeof di.damagedVehiclesLeft === "number" ? di.damagedVehiclesLeft : undefined,
    damagedVehiclesTowed: typeof di.damagedVehiclesTowed === "number" ? di.damagedVehiclesTowed : undefined,
    distressedVesselsTotal: typeof di.distressedVesselsTotal === "number" ? di.distressedVesselsTotal : undefined,
    distressedVesselsLeft: typeof di.distressedVesselsLeft === "number" ? di.distressedVesselsLeft : undefined,
    distressedVesselsTowed: typeof di.distressedVesselsTowed === "number" ? di.distressedVesselsTowed : undefined,
    distressedVesselKind: di.distressedVesselKind || undefined,
    fire: di.fire || null,
    timeline: Array.isArray(di.timeline) ? di.timeline : [],
    victims: (function(){
      if (!Array.isArray(di.victims)) return [];
      const truth = KEYWORDS.find(k => k.id === di.truthId);
      const isMed = !!di._medicalReinfRequested || (truth && (truth.sp || (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[truth.id] === "medical") || ["avp", "avp_voie_rapide", "malaise", "chute", "acr", "brulure", "intoxication", "blessure", "detresse_respi", "detresse_resp", "asthme", "thorax", "douleur_tho", "infarctus", "avc", "inconscient", "noyade", "rixe", "violences_conjugales", "vol_violence", "tentative_homicide", "pendaison", "hemorragie", "sauvetage_mer", "navire_detresse", "embarcation_derive_lac", "fausse_route", "traumatisme_membre", "crise_angoisse", "colique_renale", "coup_chaleur", "morsure_piqure", "intoxication_co"].includes(truth.id)));
      if (!isMed && di.victims.length === 1 && (di.victims[0].name === "Victime 1" || !di.victims[0].name)) {
        return [];
      }
      // Correction automatique du genre si prénom féminin évident
      const isSeaRest = !!(di.maritimeSpot || (truth && ["sauvetage_mer", "navire_detresse", "embarcation_derive_lac", "sauvetage_bande_300m", "assistance_navire_haute_mer"].includes(truth.id)));
      di.victims.forEach(v => {
        if (v && v.name && typeof PRE_F !== "undefined") {
          const first = v.name.trim().split(/\s+/)[0];
          if (PRE_F.includes(first) && v.sex === "homme") v.sex = "femme";
        }
        if (isSeaRest && v && (!v.status || v.status === "sur_place") && v.atSea === undefined && v.rescueStatus !== "en_securite") {
          v.atSea = true;
        }
      });
      return di.victims;
    })(),
    victimDiscovery: di.victimDiscovery || null,
    victimDiscoveredTriggered: !!di.victimDiscoveredTriggered,
    bystanderCpr: !!di.bystanderCpr,
    bystanderCprStage: di.bystanderCprStage || 0,
    bystanderDae: !!di.bystanderDae,
    _bystanderCprRewarded: !!di._bystanderCprRewarded,
    _bystanderDaeRewarded: !!di._bystanderDaeRewarded,
    _bystanderStage1Logged: !!di._bystanderStage1Logged,
    _resolvedLocKey: di._resolvedLocKey || null,
    _resolvedGeoPos: Array.isArray(di._resolvedGeoPos) ? di._resolvedGeoPos.slice() : null,
    _posCommune: di._posCommune || null,
    _expertLocKey: di._expertLocKey || null,
    isTutorialTest: !!di.isTutorialTest,
    askedRescueForTrapped: !!di.askedRescueForTrapped,
    sceneAt: di.sceneAt,
    closed: !!di.closed,
    closedAt: di.closedAt,
    t0: di.t0 || Date.now(),
    firstArrival: di.firstArrival,
    emptySince: di.emptySince || null,
    transported: !!di.transported,
    scoreDetails: Array.isArray(di.scoreDetails) ? di.scoreDetails : [],
    totalScore: di.totalScore || 0,
    rewardSummary: di.rewardSummary || null,
    hung: !!di.hung,
    busy: !!di.busy,
    escalated: !!di.escalated,
    requestedReinforcements: di.requestedReinforcements || null, reinfBase: di.reinfBase || null, askedExtraVector: !!di.askedExtraVector,
    _medicalReinfRequested: !!di._medicalReinfRequested, _smurRequested: !!di._smurRequested, smurExamDone: !!di.smurExamDone,
    replacedPropUnitIds: Array.isArray(di.replacedPropUnitIds) ? di.replacedPropUnitIds : [],
    removedPropUnitIds: Array.isArray(di.removedPropUnitIds) ? di.removedPropUnitIds : [],
    hostileLevel: di.hostileLevel || 0,
    hostileMeta: di.hostileMeta || null,
    hostileCleared: !!di.hostileCleared,
    radioDeadZone: di.radioDeadZone || null,
    icmWaveId: di.icmWaveId || null,
    homeDest: di.homeDest || null,
    hospital: HOSPITALS.find(h => h.id === di.hospitalId) || (di.hospitalId === "DOMICILE" && typeof homeDestOf === "function" ? homeDestOf({ homeDest: di.homeDest || null, call: resolvedCall }, "DOMICILE") : null),
    _unitIds: Array.isArray(di.unitIds) ? di.unitIds.slice() : [],
    units: []
  };
}
// Applique l'état sérialisé d'un engin sur l'engin existant (sans relier la mission)
function restUnit(u, du){
  u.status = du.status || 2;
  u.phase = du.phase || null;
  u.transportVictimId = du.transportVictimId || null;

  // Position d'origine stricte pour les véhicules disponibles en caserne
  if (u.status === 2 && u.homePos && Array.isArray(u.homePos)) {
    u.pos = u.homePos.slice();
  } else if (Array.isArray(du.pos) && du.pos.length === 2 && !isNaN(du.pos[0])) {
    u.pos = du.pos.slice();
  } else if (u.homePos && Array.isArray(u.homePos)) {
    u.pos = u.homePos.slice();
  } else if (COMMUNES[u.st]) {
    u.pos = COMMUNES[u.st].slice();
  }

  u.from = Array.isArray(du.from) ? du.from.slice() : u.pos.slice();
  u.to = Array.isArray(du.to) ? du.to.slice() : null;
  u.hosp = du.hospId ? ((typeof HOSPITALS !== "undefined" ? HOSPITALS.find(h => h.id === du.hospId) : null) || null) : null;
  u._hospIsDomicile = (du.hospId === "DOMICILE");
  u.legStart = du.legStart || 0;
  u.legDur = du.legDur || 0;
  u.alertAt = du.alertAt || 0;
  u.alertDur = du.alertDur || 0;
  u.alertUntil = du.alertUntil || 0;
  u._engagedAt = du._engagedAt || 0;
  u.sceneAt = du.sceneAt || 0;
  u.reportAt = du.reportAt || 0;
  u.hold = !!du.hold;
  u.talk = du.talk || null;
  u.sceneDur = du.sceneDur || 0;
  u.expertStage = du.expertStage || null;
  if ((u.expertStage === "pma_standby" || u.expertStage === "dispositif_hold" || (du.criseMeta && (du.criseMeta.isCrisePmaStandby || du.criseMeta.isCriseDispositifHold))) && u.sceneDur >= 3600000) {
    u.sceneDur = 0;
  }
  u.criseExamVictimId = du.criseExamVictimId !== undefined ? du.criseExamVictimId : null;
  u.criseExamVictimName = typeof du.criseExamVictimName === "string" ? du.criseExamVictimName : "";
  u.criseExamStartedAt = du.criseExamStartedAt || 0;
  u.criseExamEndAt = du.criseExamEndAt || 0;
  u.criseRescueVictimId = du.criseRescueVictimId !== undefined ? du.criseRescueVictimId : null;
  u.criseRescueVictimName = typeof du.criseRescueVictimName === "string" ? du.criseRescueVictimName : "";
  u.criseRescueStartedAt = du.criseRescueStartedAt || 0;
  u.criseRescueEndAt = du.criseRescueEndAt || 0;
  if (du.intRescueVictimId !== undefined) {
    u.intRescueVictimId = du.intRescueVictimId;
    u.intRescueVictimName = du.intRescueVictimName || "";
    u.intRescueStartedAt = du.intRescueStartedAt || 0;
    u.intRescueEndAt = du.intRescueEndAt || 0;
  } else {
    clearUnitIntRescueFields(u);
  }
  u.expertActionLabel = du.expertActionLabel || null;
  u.expertEscort = !!du.expertEscort;
  u.expertReportedOnce = !!du.expertReportedOnce;
  u.releasedByCta = !!du.releasedByCta;
  u.lastHospName = du.lastHospName || null;
  u._cmdDurationFactor = typeof du._cmdDurationFactor === "number" ? du._cmdDurationFactor : 1;
  u._sameTypeDurationFactor = typeof du._sameTypeDurationFactor === "number" ? du._sameTypeDurationFactor : 1;
  u._expertTacticalRewarded = !!du._expertTacticalRewarded;
  u._isPfImlTransport = !!du._isPfImlTransport;
  u._imlDestName = du._imlDestName || null;
  u._baseSceneDur = du._baseSceneDur || 0;
  u._pendingExpertReport = du._pendingExpertReport || 0;
  u.waitingFor = du.waitingFor || null;
  u.waitingForReinforcement = !!du.waitingForReinforcement;
  u.medicalized = !!du.medicalized;
  u.smurRelay = !!du.smurRelay;
  u.smurExamDone = !!du.smurExamDone;
  u.smurRequested = !!du.smurRequested;
  u.smurDenied = !!du.smurDenied;
  u.smurAskedVector = !!du.smurAskedVector;
  u.smurWaitLogged = !!du.smurWaitLogged;
  u.transportLogged = !!du.transportLogged;
  u.lastWaitReminder = du.lastWaitReminder || 0;
  u.waitReminded = !!du.waitReminded;
  u.hospDur = du.hospDur || 0;
  u.shownStatus = (du.shownStatus === null ? undefined : du.shownStatus);
  u._lastStatus = u.status;
  u.route = du.route === "__same__" ? u.route : (Array.isArray(du.route) ? du.route : null);
  u.kmRoute = du.kmRoute || 0;
  u.durationSec = du.durationSec || 0;
  u._missionId = du.missionId || null;
  u._enqMeta = du.enqMeta || null;
  u._criseMeta = du.criseMeta || null;
  if (typeof du.waterCap === "number") u.waterCap = du.waterCap;
  if (typeof du.waterLevel === "number") u.waterLevel = du.waterLevel;
  if (typeof initUnitWaterTank === "function") initUnitWaterTank(u, false);
  u.fireAttacking = !!du.fireAttacking;
  u.fireSupplying = !!du.fireSupplying;
  u.asCurrentActionId = du.asCurrentActionId || null;
  u.asStepsDone = Array.isArray(du.asStepsDone) ? du.asStepsDone.slice() : [];
  u.refillStationName = du.refillStationName || null;
  u.refillStationPos = Array.isArray(du.refillStationPos) ? du.refillStationPos.slice() : null;
  u.refillStartedAt = du.refillStartedAt || 0;
  u.refillDur = du.refillDur || 0;
  u._refillStartLevel = typeof du._refillStartLevel === "number" ? du._refillStartLevel : null;
  u._reinfFor = du._reinfFor || null;
  u._returningFromRefill = !!du._returningFromRefill;
  u._resumeAttackActionId = du._resumeAttackActionId || null;
  u._resumeAttackLabel = du._resumeAttackLabel || null;
  u.criseShuttleVictimIds = Array.isArray(du.criseShuttleVictimIds) ? du.criseShuttleVictimIds.slice() : [];
  u.intShuttleVictimIds = Array.isArray(du.intShuttleVictimIds) ? du.intShuttleVictimIds.slice() : [];
  u.waitingForShoreVictim = !!du.waitingForShoreVictim;
  u.towingVehicle = !!du.towingVehicle;
  u.garageDestName = du.garageDestName || "";
  u.garageDestPos = Array.isArray(du.garageDestPos) ? du.garageDestPos.slice() : null;
  u.garageDur = du.garageDur || 0;
  u.towingVessel = !!du.towingVessel;
  u.towPortName = du.towPortName || "";
  u.towPortPos = Array.isArray(du.towPortPos) ? du.towPortPos.slice() : null;
  u.portDur = du.portDur || 0;
  u._hospLoadId = du._hospLoadId || null;
  if (typeof du.energy === "number") u.energy = du.energy;
  if (typeof du.wear === "number") u.wear = du.wear;
  if (du.brokenDown !== undefined) u.brokenDown = !!du.brokenDown;
  if (du.breakdownReason !== undefined) u.breakdownReason = du.breakdownReason || "";
  if (du.pairedCarrierId !== undefined) u.pairedCarrierId = du.pairedCarrierId || null;
  if (du.carryingUnitId !== undefined) u.carryingUnitId = du.carryingUnitId || null;
  if (du.attelageOk !== undefined) u.attelageOk = !!du.attelageOk;
  if (du.hostileWaiting !== undefined) u.hostileWaiting = !!du.hostileWaiting;
  if (!du.missionId) u.mission = null;
}
// Relie engins <-> interventions après une restauration
function relinkUnits(){
  G.ints.forEach(it => {
    const prevIds = Array.isArray(it._unitIds) ? it._unitIds : (Array.isArray(it.units) ? it.units.map(x => x && x.id).filter(Boolean) : []);
    delete it._unitIds;
    it.units = [];
    prevIds.forEach(uid => {
      const pu = G.units.find(x => x && x.id === uid);
      if (pu && !it.units.includes(pu)) it.units.push(pu);
    });
  });
  G.units.forEach(u => {
    const mid = (u._missionId !== undefined) ? u._missionId : (u.mission ? u.mission.id : null);
    const meta = u._enqMeta || null;
    const cmeta = u._criseMeta || null;
    const isDomHosp = !!u._hospIsDomicile;
    delete u._missionId;
    delete u._enqMeta;
    delete u._criseMeta;
    delete u._hospIsDomicile;
    const it = mid ? G.ints.find(i => i.id === mid) : null;
    if (it) {
      u.mission = it;
      if (isDomHosp && !u.hosp && typeof homeDestOf === "function") u.hosp = homeDestOf(it, "DOMICILE");
      if (!it.units.includes(u)) it.units.push(u);
      return;
    }
    // Mission hors régulation (transport, SOS Médecins…) : objet reconstruit depuis G.secondary
    const req = mid ? (G.secondary || []).find(r => r.id === mid) : null;
    if (req) {
      if (!(u.mission && u.mission.isSecondary && u.mission.id === mid)) {
        u.mission = { id: req.id, fiche: { commune: req.orig, address: req.orig, remarks: req.title }, isSecondary: true, req: req };
      } else u.mission.req = req;
      return;
    }
    // Mission judiciaire (Police / Gendarmerie) : objet reconstruit depuis G.enquetes ou missions prison (transfert / émeute)
    if (meta && (meta.enqAct === "prison_riot" || meta.enqAct === "prison_inter_pickup" || meta.enqAct === "prison_inter_transfer")) {
      const normAct = (meta.enqAct === "prison_inter_pickup" && (u.phase === "toHosp" || u.phase === "atHosp")) ? "prison_inter_transfer" : meta.enqAct;
      u.mission = {
        id: mid || meta.enqId,
        title: normAct === "prison_riot" ? ("🚨 Anti-émeute · " + (meta.prisonName || "Prison")) : ("Transfert Prison · " + (meta.inmateName || "Détenu")),
        fiche: { commune: "", address: meta.prisonName || "Prison", remarks: normAct === "prison_riot" ? "Émeute pénitentiaire" : "Transfert inter-prison" },
        isEnquete: true,
        enqId: meta.enqId || mid,
        enqAct: normAct,
        enqDone: !!(u.phase === "back" || meta.enqDone),
        fromPrisonId: meta.fromPrisonId || null,
        toPrisonId: meta.toPrisonId || null,
        inmateId: meta.inmateId || null,
        inmateName: meta.inmateName || null,
        prisonId: meta.prisonId || null,
        prisonName: meta.prisonName || null,
        prisonPos: Array.isArray(meta.prisonPos) ? meta.prisonPos.slice() : null
      };
      return;
    }
    const enq = mid ? (G.enquetes || []).find(e => e.id === mid) : null;
    if (enq) {
      let enqAct = (meta && meta.enqAct) || (u.mission && u.mission.isEnquete && u.mission.enqAct) || "";
      if (u.phase === "toHosp" || u.phase === "atHosp") {
        if (!enqAct || enqAct === "prison_pickup") {
          enqAct = (enq.stage === "transfert_prison" || enq.stage === "ecrou_en_cours") ? "prison_escort" : "tribunal_escort";
        } else if (enqAct === "tribunal_pickup") {
          enqAct = "tribunal_escort";
        }
      } else if (!enqAct) {
        if (enq.prisonEscortUnitId === u.id) enqAct = "prison_pickup";
        else if (enq.courtEscortUnitId === u.id) enqAct = "tribunal_pickup";
        else if (enq.acts) enqAct = Object.keys(enq.acts).find(k => enq.acts[k] && enq.acts[k].activeUnitId === u.id) || "perquisition";
        else enqAct = "perquisition";
      }
      u.mission = {
        id: enq.id,
        title: (enqAct.startsWith("prison") ? "Transfert Prison" : (enqAct.startsWith("tribunal") ? "Escorte Tribunal" : enqAct)) + " · " + (enq.suspect ? enq.suspect.name : ""),
        fiche: { commune: enq.commune, address: enq.sceneAddr, remarks: enq.kwLabel + " (" + enq.id + ")" },
        isEnquete: true,
        enqId: enq.id,
        enqAct: enqAct,
        enqDone: !!(u.phase === "back" || (meta && meta.enqDone) || (u.mission && u.mission.enqDone)),
        courtName: enq.courtName,
        courtPos: Array.isArray(enq.courtPos) ? enq.courtPos.slice() : null,
        prisonName: enq.prisonName || null,
        prisonPos: Array.isArray(enq.prisonPos) ? enq.prisonPos.slice() : null
      };
      return;
    }
    // Cellule de Crise Préfectorale (COD) : objet reconstruit depuis G.crises
    const crise = mid ? (G.crises || []).find(c => c.id === mid) : null;
    if (crise) {
      const pIdx = (cmeta && typeof cmeta.phaseIdx === "number") ? cmeta.phaseIdx : (crise.phaseIdx || 0);
      const sId = (cmeta && cmeta.slotId) || (u.mission && u.mission.slotId) || null;
      const sLbl = (cmeta && cmeta.slotLabel) || (u.mission && u.mission.slotLabel) || "Ordre COD";
      const pmaHold = !!(u.phase !== "back" && ((cmeta && cmeta.isCrisePmaStandby) || u.expertStage === "pma_standby" || (u.mission && u.mission.isCrisePmaStandby)));
      const dispHold = !!(u.phase !== "back" && ((cmeta && cmeta.isCriseDispositifHold) || u.expertStage === "dispositif_hold" || (u.mission && u.mission.isCriseDispositifHold)));
      if ((pmaHold || dispHold) && (u.sceneDur || 0) >= 3600000) u.sceneDur = 0;
      u.mission = {
        id: crise.id,
        isCrise: true,
        isCriseEvac: !!(cmeta && cmeta.isCriseEvac),
        isCriseEvacQueued: !!(cmeta && cmeta.isCriseEvacQueued),
        queuedVictimId: (cmeta && cmeta.queuedVictimId) || null,
        shoreName: (cmeta && cmeta.shoreName) || null,
        isCriseDcdEvac: !!(cmeta && cmeta.isCriseDcdEvac),
        imlName: (cmeta && cmeta.imlName) || null,
        imlPos: (cmeta && Array.isArray(cmeta.imlPos)) ? cmeta.imlPos.slice() : null,
        isCriseInv: !!(cmeta && cmeta.isCriseInv),
        isCrisePmaStandby: pmaHold,
        isCriseDispositifHold: dispHold,
        victimId: (cmeta && cmeta.victimId) || null,
        criseId: crise.id,
        phaseIdx: pIdx,
        slotId: sId,
        slotLabel: sLbl,
        criseDone: !!(u.phase === "back" || (cmeta && cmeta.criseDone) || (u.mission && u.mission.criseDone)),
        title: `${crise.icon || "🏛️"} ${crise.title} · ${sLbl}`,
        fiche: { commune: crise.commune, address: crise.address, remarks: `${crise.planCode} (${crise.id})` }
      };
      if (!u.hosp && u.mission.isCriseEvac && Array.isArray(crise.victims)) {
        const cv = crise.victims.find(v => v && (v.id === u.transportVictimId || v.id === u.mission.victimId));
        if (cv && cv.hospitalId && Array.isArray(G.hosp)) u.hosp = G.hosp.find(h => h.id === cv.hospitalId) || null;
      }
      return;
    }
    u.mission = (mid && u.mission && (u.mission.isSecondary || u.mission.isEnquete || u.mission.isCrise) && u.mission.id === mid) ? u.mission : null;
  });
}
// Fusionne un objet restauré dans l'objet existant (les références de l'interface restent valides)
function mergeInto(target, fresh){
  // Les champs internes non sérialisés (états de la simulation) sont conservés
  Object.assign(target, fresh);
  return target;
}

// Applique un instantané complet. opts.keep = { calls:Set, ints:Set, units:Set, sec:Set, enq:Set } : objets à ne pas écraser
function applySnapshot(data, opts){
  opts = opts || {};
  const keep = opts.keep || {};
  const has = (set, id) => set && set.has(id);

  G.score = typeof data.score === "number" ? data.score : 0;
  const prevCustom = Array.isArray(G.customUnits) ? G.customUnits.slice() : [];
  const prevMoney = (typeof G.money === "number" && Number.isFinite(G.money)) ? G.money : 25000;
  const prevHist = Array.isArray(G.moneyHistory) ? G.moneyHistory.slice() : [];
  const snapIsFreshDefault = (data.money === undefined || data.money === 25000) && (!Array.isArray(data.customUnits) || data.customUnits.length === 0) && (!Array.isArray(data.moneyHistory) || data.moneyHistory.length === 0);
  if (snapIsFreshDefault && (prevCustom.length > 0 || prevHist.length > 0 || prevMoney !== 25000)) {
    G.money = prevMoney;
    G.moneyHistory = prevHist;
  } else {
    if (typeof data.money === "number" && Number.isFinite(data.money)) G.money = data.money;
    if (Array.isArray(data.moneyHistory)) G.moneyHistory = data.moneyHistory;
  }
  if (Array.isArray(data.prisons) && data.prisons.length) G.prisons = data.prisons;
  if (typeof restoreCustomUnitsIntoFleet === "function") {
    const snapCustom = Array.isArray(data.customUnits) ? data.customUnits : [];
    const mergedMap = new Map();
    prevCustom.forEach(s => { if (s && s.id != null) mergedMap.set(s.id, s); });
    snapCustom.forEach(s => { if (s && s.id != null) mergedMap.set(s.id, s); });
    restoreCustomUnitsIntoFleet(Array.from(mergedMap.values()));
  }
  if (!opts.network && typeof savePlayerFleetToAccount === "function") {
    try { savePlayerFleetToAccount({ skipSync: false }); } catch(e) {}
  }
  G.handled = typeof data.handled === "number" ? data.handled : 0;
  G.missed = typeof data.missed === "number" ? data.missed : 0;
  if (!opts.network) {
    G.streak = typeof data.streak === "number" ? data.streak : 0;
    G.shiftChallenges = Array.isArray(data.shiftChallenges) ? data.shiftChallenges : [];
  }
  G.nextInt = data.nextInt || 26060001;
  G.nextCall = data.nextCall || 1;
  G.nextSecId = data.nextSecId || 1;
  G.nextEnqId = data.nextEnqId || 1;
  G.nextCriseId = data.nextCriseId || 1;
  if (data.lastCriseSpawnAt) G.lastCriseSpawnAt = data.lastCriseSpawnAt;
  if (data.speed) SPEED = data.speed;
  if (opts.network) {
    callsPaused = !!data.callsPaused;
    window.callsPaused = callsPaused;
  } else {
    const canRestoreCallsPause = typeof isCurrentUserAdmin === "function" && isCurrentUserAdmin();
    callsPaused = canRestoreCallsPause ? !!data.callsPaused : false;
    window.callsPaused = callsPaused;
  }
  if (!opts.network) G.session = data.session || { name: "SDIS 14 - Garde opérationnelle", operator: getCurrentUser(), poste: 1 };
  G.aiRoster = Array.isArray(data.aiRoster) ? data.aiRoster : [];
  G.radio = Array.isArray(data.radio) ? data.radio : [];
  G.log = Array.isArray(data.log) ? data.log : [];

  // Missions secondaires : remplacement, sauf celles modifiées ou créées localement non acquittées
  const prevSec = Array.isArray(G.secondary) ? G.secondary : [];
  const incomingSec = Array.isArray(data.secondary) ? data.secondary : [];
  const nextSec = incomingSec.map(s => {
    if (has(keep.sec, s.id)) return prevSec.find(x => x.id === s.id) || s;
    return s;
  });
  prevSec.forEach(s => { if (s && has(keep.sec, s.id) && !nextSec.some(x => x && x.id === s.id)) nextSec.unshift(s); });
  G.secondary = nextSec;

  // Enquêtes judiciaires & Tribunal : remplacement, sauf celles modifiées ou créées localement non acquittées
  const prevEnq = Array.isArray(G.enquetes) ? G.enquetes : [];
  const incomingEnq = Array.isArray(data.enquetes) ? data.enquetes : [];
  const nextEnq = incomingEnq.map(e => {
    if (has(keep.enq, e.id)) return prevEnq.find(x => x.id === e.id) || e;
    return e;
  });
  prevEnq.forEach(e => { if (e && has(keep.enq, e.id) && !nextEnq.some(x => x && x.id === e.id)) nextEnq.unshift(e); });
  G.enquetes = nextEnq;

  // Cellule de Crise Préfectorale : remplacement, sauf celles modifiées ou créées localement non acquittées
  const prevCrises = Array.isArray(G.crises) ? G.crises : [];
  if (typeof restoreCriseSnapshot === "function") {
    restoreCriseSnapshot(data.crises, keep.crises);
    prevCrises.forEach(c => { if (c && has(keep.crises, c.id) && !(G.crises || []).some(x => x && x.id === c.id)) G.crises.unshift(c); });
  } else {
    const incomingCrises = Array.isArray(data.crises) ? data.crises : [];
    const nextCr = incomingCrises.map(c => {
      if (has(keep.crises, c.id)) return prevCrises.find(x => x.id === c.id) || c;
      return c;
    });
    prevCrises.forEach(c => { if (c && has(keep.crises, c.id) && !nextCr.some(x => x && x.id === c.id)) nextCr.unshift(c); });
    G.crises = nextCr;
  }

  if (Array.isArray(data.hosp)) {
    data.hosp.forEach(dh => {
      const h = G.hosp.find(x => x.id === dh.id);
      if (h) {
        h.load = dh.load || 0;
        if (dh.baseCap) h.baseCap = dh.baseCap;
        if (dh.cap) h.cap = dh.cap;
        h.planBlanc = !!dh.planBlanc;
        h.planBlancManual = !!dh.planBlancManual;
        h.planBlancCriseId = dh.planBlancCriseId || null;
        h._pbOrigCaps = (dh._pbOrigCaps && typeof dh._pbOrigCaps === "object") ? Object.assign({}, dh._pbOrigCaps) : null;
        if (typeof dh._rmedRealVer === "number") h._rmedRealVer = dh._rmedRealVer;
        if (dh.services && typeof dh.services === "object") {
          try { h.services = JSON.parse(JSON.stringify(dh.services)); h._rmedBgInit = true; } catch(e) {}
        }
      }
    });
  }
  G.hospPatients = Array.isArray(data.hospPatients) ? data.hospPatients : [];

  // Appels
  const calls = [];
  (data.calls || []).forEach(dc => {
    const old = G.calls.find(c => c.id === dc.id);
    if (old && has(keep.calls, dc.id)) { calls.push(old); return; }
    const fresh = restCall(dc);
    calls.push(old ? mergeInto(old, fresh) : fresh);
  });
  G.calls.forEach(c => { if (has(keep.calls, c.id) && !calls.includes(c)) calls.push(c); });
  G.calls = calls;

  // Interventions
  const ints = [];
  (data.ints || []).forEach(di => {
    const old = G.ints.find(i => i.id === di.id);
    if (old && has(keep.ints, di.id)) { ints.push(old); return; }
    const fresh = restInt(di);
    ints.push(old ? mergeInto(old, fresh) : fresh);
  });
  G.ints.forEach(it => { if (has(keep.ints, it.id) && !ints.includes(it)) ints.push(it); });
  G.ints = ints;

  // Engins
  (data.units || []).forEach(du => {
    const u = G.units.find(x => x.id === du.id);
    if (!u) return;
    if (has(keep.units, du.id)) { u._missionId = u.mission ? u.mission.id : null; return; }
    restUnit(u, du);
  });
  relinkUnits();
}

function saveSession(){
  try {
    if (!sessionActive || sessionDeleted) return;
    if (localStorage.getItem("r14_session_deleted") === "true") return;
    const user = getCurrentUser();
    if (!user || !G.session) return;
    G.session.updatedAt = Date.now();
    G.session.operator = user;
    localStorage.setItem("r14_session", JSON.stringify(buildSnapshot()));
  } catch(e) { console.error("saveSession error:", e); }
}

function loadSession(){
  try {
    if (sessionDeleted) return false;
    if (localStorage.getItem("r14_session_deleted") === "true") return false;
    if (!isUserLoggedIn()) return false;
    const raw = localStorage.getItem("r14_session");
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !data.units || !data.ints) return false;
    applySnapshot(data);
    // Compenser le temps écoulé hors ligne / en pause automatique pour éviter toute expiration ou clôture des interventions en cours
    const refTs = (typeof data.pausedAt === "number" && data.pausedAt > 0) ? data.pausedAt : data.savedAt;
    if (refTs && typeof refTs === "number") {
      const gapMs = Date.now() - refTs;
      if (gapMs > 2000) shiftAllSimTimers(gapMs);
    }
    // Poursuivre le cycle des patients déjà hospitalisés (examens SU / séjour en service jusqu'à post-op ou ready_discharge)
    const hospRefTs = (typeof data.hospOfflineTickAt === "number" && data.hospOfflineTickAt > 0) ? data.hospOfflineTickAt : refTs;
    if (hospRefTs && typeof hospRefTs === "number" && typeof advanceHospitalPatientsOffline === "function") {
      const hospGapSec = Math.max(0, (Date.now() - hospRefTs) / 1000);
      if (hospGapSec >= 2) advanceHospitalPatientsOffline(hospGapSec, { speed: data.speed });
    }
    if (data.pausedByEmpty) {
      simPaused = false;
      window.simPaused = false;
      pauseStartedAt = 0;
      window.pauseStartedAt = 0;
      window._pausedByEmpty = false;
    }
    return true;
  } catch(e) {
    console.error("loadSession error:", e);
    clearSession();
    return false;
  }
}

function clearSession(){
  sessionDeleted = true;
  sessionActive = false;
  if (typeof callTimer !== "undefined" && callTimer) {
    clearTimeout(callTimer);
    callTimer = null;
  }
  // Conserver l'argent (€), l'historique budgétaire et les véhicules achetés du joueur lorsqu'il quitte/ferme une session
  if (typeof savePlayerFleetToAccount === "function") {
    try { savePlayerFleetToAccount(); } catch(e) {}
  }
  const keptMoney = (typeof G.money === "number" && Number.isFinite(G.money)) ? G.money : 25000;
  const keptHistory = Array.isArray(G.moneyHistory) ? G.moneyHistory.slice() : [];
  const keptCustomUnits = Array.isArray(G.customUnits) ? G.customUnits.map(s => Object.assign({}, s)) : [];
  try {
    localStorage.removeItem("r14_session");
    sessionStorage.removeItem("r14_session");
    localStorage.setItem("r14_session_deleted", "true");
    localStorage.setItem("r14_view_mode", "portal");
  } catch(e) {}
  G.score = 0;
  G.money = keptMoney;
  G.moneyHistory = keptHistory;
  G.customUnits = keptCustomUnits;
  G.prisons = [];
  G.handled = 0;
  G.missed = 0;
  G.streak = 0;
  G.shiftChallenges = [];
  G.nextInt = 26060001;
  G.nextCall = 1;
  G.nextSecId = 1;
  G.nextEnqId = 1;
  G.nextCriseId = 1;
  G.lastCriseSpawnAt = Date.now();
  G.calls = [];
  G.ints = [];
  G.radio = [];
  G.log = [];
  G.secondary = [];
  G.enquetes = [];
  G.crises = [];
  G.hospPatients = [];
  if (Array.isArray(G.hosp)) {
    G.hosp.forEach(h => {
      h.load = 0;
      if (h.baseCap) h.cap = h.baseCap;
      h.planBlanc = false;
      h.planBlancManual = false;
      h.planBlancCriseId = null;
      h._pbOrigCaps = null;
      h._rmedBgInit = false;
      h.services = null;
      if (typeof ensureHospitalRmedServices === "function") ensureHospitalRmedServices(h);
    });
  }
  G.units = buildUnits();
  if (typeof restoreCustomUnitsIntoFleet === "function" && G.customUnits.length) {
    try { restoreCustomUnitsIntoFleet(G.customUnits); } catch(e) {}
  } else if (typeof loadPlayerFleetFromAccount === "function") {
    try { loadPlayerFleetFromAccount({ skipSync: true }); } catch(e) {}
  }
  G.session = null;
  simPaused = false;
  window.simPaused = false;
  pauseStartedAt = 0;
  window.pauseStartedAt = 0;
  callsPaused = false;
  window.callsPaused = false;
  emit();
}

// Horloge logique unifiée : figée pendant la pause, synchronisée avec le décalage centralisé
function simNow(){
  return (simPaused && pauseStartedAt) ? pauseStartedAt : Date.now();
}
window.simNow = simNow;

function shiftAllSimTimers(deltaMs){
  if (!deltaMs || deltaMs <= 0) return;
  if (Array.isArray(G.units)) {
    G.units.forEach(u => {
      if (u.alertAt) u.alertAt += deltaMs;
      if (u.alertUntil) u.alertUntil += deltaMs;
      if (u.legStart) u.legStart += deltaMs;
      if (u.sceneAt) u.sceneAt += deltaMs;
      if (u.sceneUntil) u.sceneUntil += deltaMs;
      if (u.reportAt) u.reportAt += deltaMs;
      if (u.hospUntil) u.hospUntil += deltaMs;
      if (u.lastWaitReminder) u.lastWaitReminder += deltaMs;
      if (u._engagedAt) u._engagedAt += deltaMs;
      if (u.criseExamStartedAt) u.criseExamStartedAt += deltaMs;
      if (u.criseExamEndAt) u.criseExamEndAt += deltaMs;
      if (u.criseRescueStartedAt) u.criseRescueStartedAt += deltaMs;
      if (u.criseRescueEndAt) u.criseRescueEndAt += deltaMs;
      if (u.intRescueStartedAt) u.intRescueStartedAt += deltaMs;
      if (u.intRescueEndAt) u.intRescueEndAt += deltaMs;
      if (u.refillStartedAt) u.refillStartedAt += deltaMs;
      if (u.talk && u.talk.at) u.talk.at += deltaMs;
    });
  }
  if (Array.isArray(G.calls)) {
    G.calls.forEach(c => { if (c && c.born) c.born += deltaMs; });
  }
  if (Array.isArray(G.ints)) {
    G.ints.forEach(i => {
      if (!i) return;
      if (i.t0) i.t0 += deltaMs;
      if (i.sceneAt) i.sceneAt += deltaMs;
      if (i.firstArrival) i.firstArrival += deltaMs;
      if (i.emptySince) i.emptySince += deltaMs;
      if (i.lastUpdateAt) i.lastUpdateAt += deltaMs;
      if (i.fire) {
        if (i.fire.lastTickAt) i.fire.lastTickAt += deltaMs;
        if (i.fire.extinguishedAt) i.fire.extinguishedAt += deltaMs;
      }
      if (i.call && i.call.born && !(Array.isArray(G.calls) && G.calls.includes(i.call))) i.call.born += deltaMs;
      if (i.victimDiscovery) {
        if (i.victimDiscovery.nextAt) i.victimDiscovery.nextAt += deltaMs;
        if (i.victimDiscovery.lastWaveAt) i.victimDiscovery.lastWaveAt += deltaMs;
      }
      if (Array.isArray(i.victims)) {
        i.victims.forEach(v => {
          if (v && v.rescueStatus === "en_securisation") {
            if (v.rescueStartedAt) v.rescueStartedAt += deltaMs;
            if (v.rescueEndAt) v.rescueEndAt += deltaMs;
          }
        });
      }
    });
  }
  if (Array.isArray(G.secondary)) {
    G.secondary.forEach(s => {
      if (!s) return;
      if (s.createdAt) s.createdAt += deltaMs;
      if (s.born) s.born += deltaMs;
    });
  }
  if (Array.isArray(G.enquetes)) {
    G.enquetes.forEach(e => {
      if (!e) return;
      if (e.createdAt) e.createdAt += deltaMs;
      if (e.born) e.born += deltaMs;
      if (e.updatedAt) e.updatedAt += deltaMs;
    });
    if (typeof shiftEnquetesTimers === "function") shiftEnquetesTimers(deltaMs);
  }
  if (typeof shiftCrisesTimers === "function") shiftCrisesTimers(deltaMs);
  else if (G.lastCriseSpawnAt) G.lastCriseSpawnAt += deltaMs;
  if (typeof lastSecSpawn !== "undefined") lastSecSpawn += deltaMs;
}
window.shiftAllSimTimers = shiftAllSimTimers;

function togglePause(forceState) {
  const shouldPause = (typeof forceState === "boolean") ? forceState : !simPaused;
  if (shouldPause === simPaused) return;

  if (shouldPause) {
    simPaused = true;
    window.simPaused = true;
    pauseStartedAt = Date.now();
    window.pauseStartedAt = pauseStartedAt;
    logEv("⏸ Simulation mise en pause", "warn");
  } else {
    simPaused = false;
    window.simPaused = false;
    const pauseDur = pauseStartedAt ? (Date.now() - pauseStartedAt) : 0;
    if (pauseDur > 0) shiftAllSimTimers(pauseDur);
    pauseStartedAt = 0;
    window.pauseStartedAt = 0;
    if (typeof scheduleNextCall === "function") scheduleNextCall();
    logEv("▶ Simulation reprise", "ok");
  }
  if (typeof updatePauseUI === "function") updatePauseUI();
  emit();
}
window.togglePause = togglePause;

/** Suspension réservée à l'administrateur des nouveaux appels entrants sans arrêter la simulation. */
function toggleCallsPause(forceState) {
  if (typeof window !== "undefined" && window.NET_ROLE === "guest") {
    if (typeof alert === "function") alert("En session partagée, seul l'hôte peut suspendre la génération des appels.");
    return false;
  }
  if (typeof isCurrentUserAdmin === "function" && !isCurrentUserAdmin()) {
    if (typeof alert === "function") alert("🔒 La pause des appels pour les tests est réservée aux administrateurs.");
    return false;
  }
  const shouldPause = (typeof forceState === "boolean") ? forceState : !callsPaused;
  if (shouldPause === callsPaused) return callsPaused;

  callsPaused = shouldPause;
  window.callsPaused = callsPaused;
  if (callsPaused) {
    if (typeof callTimer !== "undefined" && callTimer) {
      clearTimeout(callTimer);
      callTimer = null;
    }
    logEv("📵 Nouveaux appels suspendus (tests Admin — simulation active)", "warn");
  } else {
    if (typeof scheduleNextCall === "function") scheduleNextCall();
    logEv("📞 Reprise de l'arrivée des appels", "ok");
  }
  if (typeof updatePauseUI === "function") updatePauseUI();
  if (typeof drawCalls === "function") drawCalls();
  if (typeof drawTop === "function") drawTop();
  emit();
  return callsPaused;
}
window.toggleCallsPause = toggleCallsPause;

// Changement de vitesse : les trajets, départs et durées sur place DÉJÀ en cours sont recalculés
// (sinon seuls les engins engagés après le changement allaient plus vite)
function rescaleSimSpeed(oldS, newS){
  if (!oldS || !newS || oldS === newS) return;
  const k = oldS / newS, now = (typeof simNow === "function") ? simNow() : Date.now();
  G.units.forEach(u => {
    if (u.legDur && u.legStart && now < u.legStart + u.legDur) {
      if (now >= u.legStart) {
        const f = (now - u.legStart) / u.legDur;
        u.legDur = Math.max(1000, u.legDur * k);
        u.legStart = now - f * u.legDur;
      } else {                       // trajet qui démarre après l'alerte
        u.legDur = Math.max(1000, u.legDur * k);
      }
    }
    if (u.phase === "alert" && u.alertUntil > now) {
      const rem = (u.alertUntil - now) * k;
      const delta = (u.alertUntil - now) - rem;
      u.alertUntil = now + rem;
      if (u.alertDur && u.alertDur > 0) u.alertDur = Math.max(1000, u.alertDur * k);
      if (u.legStart) u.legStart -= delta;
    }
    if (u.reportAt && u.reportAt > now) u.reportAt = now + (u.reportAt - now) * k;   // bilan radio à venir
    if (u.phase === "refill" && u.refillStartedAt && u.refillDur && now < u.refillStartedAt + u.refillDur) {
      const rf = Math.max(0, Math.min(1, (now - u.refillStartedAt) / u.refillDur));
      u.refillDur = Math.max(2000, u.refillDur * k);
      u.refillStartedAt = now - rf * u.refillDur;
    }
    // Temps sur place (ou à l'hôpital / garage / port) : même principe, à partir de sceneAt
    if (u._baseSceneDur && u._baseSceneDur < 43200000) {
      u._baseSceneDur = Math.max(2000, u._baseSceneDur * k);
    }
    const isHeldStandby = !!(u.waitingForShoreVictim || u.expertStage === "standby" || u.expertStage === "shore_wait" || u.expertStage === "pma_standby" || u.expertStage === "dispositif_hold" || (u.mission && (u.mission.isCrisePmaStandby || u.mission.isCriseDispositifHold)) || (u.hold && !(u.talk && u.talk.expertAction && u.talk.expertAction.kind === "arrival")));
    const durKey = u.phase === "atHosp" ? "hospDur" : (u.phase === "atGarage" ? "garageDur" : (u.phase === "atPort" ? "portDur" : "sceneDur"));
    const dur = u[durKey];
    if (isHeldStandby && u.phase === "scene" && (u.sceneDur || 0) >= 3600000) {
      u.sceneDur = 0;
    } else if (!isHeldStandby && u.sceneAt && dur && dur < 43200000 && now < u.sceneAt + dur) {
      const f = (now - u.sceneAt) / dur;
      u[durKey] = Math.max(1000, dur * k);
      u.sceneAt = now - f * u[durKey];
    } else if (u.phase === "scene" && u.talk && u.talk.expertAction && u.talk.expertAction.kind === "arrival" && dur && dur < 43200000) {
      u[durKey] = Math.max(1000, dur * k);
    }
    if (u.criseExamStartedAt && u.criseExamEndAt && now < u.criseExamEndAt) {
      const rem = (u.criseExamEndAt - now) * k;
      const tot = Math.max(1000, (u.criseExamEndAt - u.criseExamStartedAt) * k);
      u.criseExamEndAt = now + rem;
      u.criseExamStartedAt = u.criseExamEndAt - tot;
    }
    if (u.criseRescueStartedAt && u.criseRescueEndAt && now < u.criseRescueEndAt) {
      const remR = (u.criseRescueEndAt - now) * k;
      const totR = Math.max(1000, (u.criseRescueEndAt - u.criseRescueStartedAt) * k);
      u.criseRescueEndAt = now + remR;
      u.criseRescueStartedAt = u.criseRescueEndAt - totR;
    }
    if (u.intRescueStartedAt && u.intRescueEndAt && now < u.intRescueEndAt) {
      const remIR = (u.intRescueEndAt - now) * k;
      const totIR = Math.max(1000, (u.intRescueEndAt - u.intRescueStartedAt) * k);
      u.intRescueEndAt = now + remIR;
      u.intRescueStartedAt = u.intRescueEndAt - totIR;
    }
  });
  (G.ints || []).forEach(it => {
    if (!it || it.closed) return;
    if (it.emptySince && it.emptySince <= now) {
      it.emptySince = now - Math.max(0, now - it.emptySince) * k;
    }
    if (it.victimDiscovery && !it.victimDiscovery.done && it.victimDiscovery.nextAt && it.victimDiscovery.nextAt > now) {
      it.victimDiscovery.nextAt = now + Math.max(1000, (it.victimDiscovery.nextAt - now) * k);
    }
    if (Array.isArray(it.victims)) {
      it.victims.forEach(v => {
        if (v && v.rescueStatus === "en_securisation" && v.rescueEndAt && v.rescueEndAt > now) {
          const remV = (v.rescueEndAt - now) * k;
          const totV = Math.max(1000, (v.rescueEndAt - (v.rescueStartedAt || now)) * k);
          v.rescueEndAt = now + remV;
          v.rescueStartedAt = v.rescueEndAt - totV;
        }
      });
    }
  });
  if (typeof rescaleCrisesTimers === "function") rescaleCrisesTimers(oldS, newS, now);
  if (typeof rescaleEnquetesTimers === "function") rescaleEnquetesTimers(oldS, newS, now);
}
window.rescaleSimSpeed = rescaleSimSpeed;

let lastSave = 0;
setInterval(() => {
  if (sessionActive && !sessionDeleted && !simPaused) {
    tick();
    emit();
    const now = Date.now();
    if (now - lastSave > 3000) {
      lastSave = now;
      saveSession();
    }
  }
}, 1000);

window.addEventListener("beforeunload", () => {
  if (sessionActive && !sessionDeleted) {
    const now = Date.now();
    simPaused = true;
    window.simPaused = true;
    if (!pauseStartedAt) {
      pauseStartedAt = now;
      window.pauseStartedAt = now;
    }
    window._pausedByEmpty = true;
    saveSession();
  }
});

const STL = { "A": "Alerte départ", 1: "Dispo radio", 2: "Dispo caserne", 3: "En route", 4: "Sur place", 7: "Transport patient", 8: "À destination" };

// Libellé contextuel du statut selon le type d'engin et sa mission (Police -> Transport suspect, Prison -> Transfèrement détenu, PF -> Transport funéraire IML, VIP -> Escorte officielle VIP)
function statusLabelForUnit(u, stOverride){
  const st = (stOverride !== undefined && stOverride !== null) ? stOverride : (u ? (typeof sd === "function" ? sd(u) : u.status) : "");
  const it = u && u.mission;
  if (u && u.phase === "refill_go") return "Réappro eau (route)";
  if (u && u.phase === "refill") return "Remplissage citerne";
  if (u && u.phase === "maritime_to_shore") return "Débarquement victimes au quai";
  if (u && u.phase === "maritime_return_sea") return "Retour zone catastrophe (mer)";
  if (u && u.phase === "int_maritime_to_shore") return "Navette mer ➔ côte";
  if (u && u.phase === "int_maritime_return_sea") return "Retour zone en mer";
  if (u && u.phase === "int_maritime_tow_port") return "Remorquage navire ➔ port";
  if (u && u.phase === "atPort") return "Amarrage au port";
  if (u && u.phase === "toGarage") return "Remorquage ➔ garage";
  if (u && u.phase === "atGarage") return "Dépose au garage";
  if (String(st) === "7") {
    if (it && it.isEnquete) {
      if (it.enqAct === "prison" || it.enqAct === "prison_escort" || it.enqAct === "prison_inter_transfer") return "Transfèrement détenu";
      return "Transport suspect";
    }
    if ((it && it.isCrise && it.isCriseDcdEvac) || (u && u.t === "PF")) return "Transport funéraire IML";
    if (it && it.isCrise && !it.isCriseEvac) return "Escorte officielle VIP";
    if (u && ((typeof isPoliceUnit === "function" && isPoliceUnit(u)) || ["POLICE", "GEND", "BAC", "ERIS", "TP_PEN", "TPI", "OPJ", "PSIG", "MOTO", "MOTOPN", "TM_PN", "VRI", "GIGN", "RAID", "VMO", "VBMO", "VR", "VSA", "R_BP", "PVP", "VCT", "VBC", "VAAT", "VA_INT", "VID", "VIS", "CG", "CO", "CU", "TC_PN", "TV_PN", "UTIL_GN", "VLTT", "VLTT_PN", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN", "GMAR", "BFL", "CENTAURE", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO", "SUGE", "V_SONAR"].includes(u.t))) {
      return "Transport suspect";
    }
    return "Transport patient";
  }
  if (String(st) === "8") {
    if (it && it.isEnquete) {
      if (it.enqAct === "prison" || it.enqAct === "prison_escort" || it.enqAct === "prison_inter_transfer") return "Arrivé prison";
      return "Arrivé Tribunal";
    }
    if ((it && it.isCrise && it.isCriseDcdEvac) || (u && u.t === "PF")) return "Arrivé IML";
    return "À destination";
  }
  return STL[st] || "";
}
window.statusLabelForUnit = statusLabelForUnit;

function remain(u){
  if (!u) return 0;
  const currentNow = (simPaused && pauseStartedAt) ? pauseStartedAt : Date.now();
  if (u.phase === "alert") return Math.max(0, Math.round((u.alertUntil - currentNow) / 1000));
  return u.legDur ? Math.max(0, Math.round((u.legDur - (currentNow - u.legStart)) / 1000)) : 0;
}

// Moyens spéciaux & remorques achetés proposés automatiquement en renfort sur les missions compatibles
const SPECIALTY_BONUS_FOR_KW = {
  vegetation: ["CANADAIR", "DASH", "HBE", "ABE", "CCFS13", "CCFP", "CCFM", "CCFL", "COGEFFO", "CE_COGEFFO", "VFT", "TRACTO", "UFR", "PCC_FDF", "VCH", "VCOM", "BERCE_CARB", "AVION_RECON", "DRONE"],
  feu_foret_aerien: ["CANADAIR", "DASH", "HBE", "ABE", "CCFS13", "CCFP", "COGEFFO", "VFT", "TRACTO", "UFR", "PCC_FDF", "BERCE_CARB", "AVION_RECON", "DRONE"],
  feu_foret_genie: ["COGEFFO", "CE_COGEFFO", "VFT", "TRACTO", "UFR", "CCFP", "CCFS13", "PCC_FDF", "VCH", "BERCE_CARB", "CANADAIR", "DASH", "HBE", "ABE", "DRONE"],
  commandement_mega_fdf: ["PCC_FDF", "VCOM", "BERCE_CARB", "CANADAIR", "DASH", "HBE", "ABE", "CCFS13", "AVION_RECON", "DRONE"],
  incident_aeroport_sslia: ["VIM", "VIML", "VMA", "MAH", "VLCM", "CE_EMUL", "R_LC", "PMA_BUS", "UMM"],
  crash_aeroport_panther: ["VMA", "VIM", "VIML", "MAH", "VLCM", "UMM", "AVION_EVASAN", "AR_NEO"],
  feu_entrepot_hydro: ["VMA", "CE_EMUL", "VIM", "VIML", "FPTGP", "R_LC", "ROBOT_SP", "REX", "R_VEN", "CCGC", "CE_CI", "FDGP", "DA", "CE_DEV", "CMIC", "VCOM"],
  feu_industriel: ["VMA", "CE_EMUL", "VIM", "FPTGP", "R_LC", "ROBOT_SP", "REX", "R_VEN", "CCGC", "CE_CI", "FDGP", "CMIC", "VCOM"],
  feu_tunnel_parking: ["ROBOT_SP", "REX", "R_VEN", "VELD", "CE_ELD", "VARE", "CE_REV", "VEX", "V_POMP_GD", "VCOM", "DRONE"],
  sauvetage_grande_hauteur: ["BEA", "EPA_42", "EPC", "VIMP", "DRONE"],
  incendie_immeuble: ["BEA", "EPA_42", "EPC", "MAH", "R_VEN", "VARE", "CE_REV", "CE_ELD", "VELD", "ROBOT_SP", "REX", "FPTGP", "VCOM", "DRONE"],
  incendie_igh_42m: ["EPA_42", "EPC", "BEA", "VCOM", "R_VEN", "ROBOT_SP", "UMM", "DRONE"],
  incendie: ["EPC", "R_VEN", "VARE", "CE_REV", "CCFU", "CCRM", "PSE", "VPI", "VPRO"],
  feu_rural_isole: ["CCRL", "CCRM", "CCRMSR", "CCFL", "CCFM", "CCFU", "VPI", "PSE", "CCGC", "V_POMP_GD"],
  alimentation_hydraulique_rurale: ["DA", "FDGP", "CE_DEV", "CCGC", "CE_CI", "CCFS13", "MPR", "VEX", "V_POMP_GD"],
  fuite_chimique_nrbc: ["CMIC", "CE_RCH", "UMDH", "VIRT", "VDIP", "CE_RAD", "CE_LP", "VCOM", "DRONE"],
  decontamination_hopital_umdh: ["UMDH", "CMIC", "CE_RCH", "VSSE", "PLSSE", "CITERNE_EAU_POTABLE"],
  alerte_radiologique: ["CE_RAD", "VIRT", "VDIP", "UMDH", "DRONE"],
  pollution_hydrocarbures_riviere: ["POLMAR", "CE_LP", "MPR", "VEX", "V_POMP_GD", "EMB"],
  pollution_maritime: ["POLMAR", "ABEILLE", "AVION_RECON", "SNSM", "GMAR", "V_SONAR", "DRONE"],
  gaz: ["CMIC", "CE_RCH", "VIRT", "VDIP"],
  hydro: ["CE_LP", "CE_EMUL", "VIML", "VMA"],
  inondation: ["MPR", "VEX", "V_POMP_GD", "AEROGLISSEUR", "VCH", "VPRO", "CITERNE_EAU_POTABLE", "EMB", "CE_EMB", "BLS", "VPL", "VSN", "ULS"],
  inondation_pompage: ["MPR", "VEX", "V_POMP_GD", "AEROGLISSEUR", "VPRO", "EMB", "CE_EMB", "BLS", "VPL", "VSN"],
  crue_pompage_extreme: ["VEX", "V_POMP_GD", "AEROGLISSEUR", "PELLE_SD", "VCH", "MPR", "VPRO", "GROUPE_ELEC", "CITERNE_EAU_POTABLE"],
  secours_neige_chenille: ["VCH", "CHENILLETTE", "AEROGLISSEUR", "VCOM", "DRONE"],
  avalanche_chenillette_montagne: ["CHENILLETTE", "VCH", "HELISMUR", "DRAGON", "AVION_EVASAN", "VQUAD_GN"],
  eau_fuite: ["MPR", "VPRO", "VEX", "V_POMP_GD", "CITERNE_EAU_POTABLE"],
  coupure_eau_potable_commune: ["CITERNE_EAU_POTABLE", "GROUPE_ELEC", "EAU"],
  noyade: ["BLS", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR", "CAIMAN_MN", "VSM", "VPL", "VSN", "EMB", "CE_EMB", "VIS", "DRONE"],
  vehicule_immerge_sonar: ["V_SONAR", "VIS", "BLS", "GRUE", "VSN", "SAV"],
  embarcation_derive_lac: ["BLS", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR", "BFL", "VSM", "VPL", "VSN", "EMB", "CE_EMB", "DRONE"],
  controle_nautique_riviere: ["BFL", "V_SONAR", "VIS", "VSN", "EMB", "DRONE"],
  sauvetage_mer: ["VSM", "BLS", "JET_SKI_SAUV", "AEROGLISSEUR", "CAIMAN_MN", "V_SONAR", "ABEILLE", "AVION_RECON", "BATEAU_POMPE", "VPL", "VSN", "EMB", "DRONE"],
  sauvetage_bande_300m: ["JET_SKI_SAUV", "BLS", "AEROGLISSEUR", "VSM", "CAIMAN_MN", "DRONE"],
  navire_detresse: ["ABEILLE", "CAIMAN_MN", "AVION_RECON", "V_SONAR", "BATEAU_POMPE", "VSM", "POLMAR", "VPL", "VSN", "DRONE"],
  assistance_navire_haute_mer: ["ABEILLE", "CAIMAN_MN", "AVION_RECON", "AEROGLISSEUR", "V_SONAR", "BATEAU_POMPE", "POLMAR", "VSM"],
  effondrement: ["GRUE", "PELLE_SD", "FSD", "CE_SD", "EPC", "VEC", "DRONE", "ROBOT_SP", "REX", "CE_PC", "VCOM", "GROUPE_ELEC", "BERCE_CARB"],
  effondrement_usar: ["GRUE", "PELLE_SD", "FSD", "CE_SD", "EPC", "VEC", "DRONE", "CE_PC", "VCOM", "VARE"],
  deblaiement_eboulement_lourd: ["PELLE_SD", "VEX", "V_POMP_GD", "GRUE", "FSD", "CE_SD", "DEP_PL", "ELAGUEUSE", "CHENILLETTE"],
  disparition: ["DRONE", "VEC", "V_CYNO_EXPLO", "POL_EQUESTRE", "VCH", "CHENILLETTE", "VLTT_SP", "VLTT_PN", "ULS", "VQUAD_GN", "VQUAD_PN", "V_SONAR"],
  secours_montagne_hors_piste: ["CHENILLETTE", "ULS", "VCH", "VLTT_SP", "VQUAD_GN", "VQUAD_PN", "VSAT", "R_SAT", "VCOM", "DRONE", "AVION_EVASAN"],
  risque_animalier_veto: ["VRAN", "VLRV", "FOURGON_ANIM"],
  faune_sauvage_errante: ["FOURGON_ANIM", "VRAN", "VLRV", "POL_EQUESTRE"],
  secours_voie_ferree_lorry: ["LORRY", "SNCF_INFRA", "SUGE", "VSRS", "DRONE"],
  incident_catenaire_rail: ["SNCF_INFRA", "SUGE", "LORRY", "FPTSR_RR", "GROUPE_ELEC", "GRUE"],
  incident_gare_suge: ["SUGE", "SENTINELLE", "V_CYNO_EXPLO", "OPJ"],
  avp_desincarceration: ["VSRS", "VSRL", "CE_SR", "R_SR", "CCRMSR", "VBAL", "TMA", "DEV_BAL", "VLI", "VRM", "SMUR_MOTO"],
  desincarceration_poids_lourd: ["DEP_PL", "GRUE", "VSRS", "CE_SR", "R_SR", "VSRL", "CCRMSR", "VBAL", "TMA", "DEV_BAL", "AR", "V_EFS"],
  levage_charge_lourde: ["DEP_PL", "GRUE", "PELLE_SD", "VSRS", "CE_SR", "FSD", "VBAL", "TMA", "VPCEG"],
  accident_ferroviaire: ["SNCF_INFRA", "SUGE", "GRUE", "FPTSR_RR", "LORRY", "VSRS", "CE_SR", "PELLE_SD", "UMM", "AVION_EVASAN", "V_EFS", "DRONE"],
  avp_voie_rapide: ["TMA", "VBAL", "DEV_BAL", "VSRL", "VSRS", "R_SR", "VOITURE_RADAR", "SMUR_MOTO", "DEP_PL"],
  balisage_autoroute_tma: ["TMA", "VBAL", "DEV_BAL", "DEP_PL", "VOITURE_RADAR"],
  avp_bus: ["DEP_PL", "GRUE", "TMA", "PMA_BUS", "UMM", "V_EFS", "PLSSE", "VSSE", "VNOVI", "CE_NOVI", "R_SSE", "AR", "AR_NEO", "VSRS", "CE_SR", "DRONE"],
  accident_bus_novi: ["DEP_PL", "GRUE", "TMA", "PMA_BUS", "UMM", "V_EFS", "PLSSE", "VSSE", "VNOVI", "CE_NOVI", "R_SSE", "AR", "VSRS", "DRONE"],
  afflux_sang_plan_blanc: ["UMM", "UMDH", "V_EFS", "PMA_BUS", "PLSSE", "VSSE", "AR", "AR_NEO", "AVION_EVASAN", "SMUR_MOTO"],
  evasan_aerienne_longue_distance: ["AVION_EVASAN", "HELISMUR", "AR_NEO", "AR", "UMM", "V_EFS"],
  relevage_bariatrique: ["VSAV_BARI", "UMH"],
  bache_toiture_tempete: ["VPRO", "EPC", "ELAGUEUSE", "GROUPE_ELEC", "BERCE_CARB", "BEA"],
  urgence_pediatrique_neonat: ["SMUR_PED", "AR_NEO", "AVION_EVASAN", "HELISMUR", "AR"],
  poste_secours_evenement: ["VPSP", "PMA_BUS", "SMUR_MOTO", "POL_EQUESTRE", "SUGE"],
  panne_electrique_hopital: ["GROUPE_ELEC", "BERCE_CARB", "CITERNE_EAU_POTABLE", "NACELLE"],
  enlevement_vehicule_genant: ["FOURRIERE", "DEP_PL", "TMA"],
  detresse_medicale_sssm: ["VLI", "VRM", "PSE", "AR", "AR_NEO", "SMUR_MOTO", "SMUR_PED", "V_EFS"],
  transport_sanitaire_vsl: ["VSL", "VPSP"],
  grand_sinistre_logistique: ["CLOG", "VLOG", "CE_LOG", "VTP", "VSI", "VAT", "R_ATELIER", "VPCE", "VPCEG", "VTMR", "BERCE_CARB", "CITERNE_EAU_POTABLE", "CE_PC", "PCC_FDF", "VCOM", "VLCC", "VLCG", "VSAT", "R_SAT", "GROUPE_ELEC"],
  emeute_prison: ["ERIS", "TP_PEN", "CENTAURE", "CANON_EAU", "PVP", "VAAT", "VBC", "VR", "R_BP", "BAC"],
  emeute_barricades_lourdes: ["CENTAURE", "CANON_EAU", "POL_EQUESTRE", "VBMO", "ELE", "R_BP", "FOURRIERE"],
  operation_tactique_fdo: ["BAC", "CENTAURE", "SENTINELLE", "SUGE", "V_CYNO_EXPLO", "PVP", "VAAT", "VBC", "VA_INT", "VCT", "CG", "CO", "CU", "DRONE"],
  maintien_ordre_barrage: ["VR", "R_BP", "CENTAURE", "CANON_EAU", "POL_EQUESTRE", "VSA", "VCT", "VBC", "TMA"],
  enquete_subaquatique_fdo: ["VIS", "V_SONAR", "VPL"],
  colis_explosif_fdo: ["VID", "V_CYNO_EXPLO", "SENTINELLE", "SUGE", "PVP", "DRONE"],
  alerte_vigipirate_site: ["SENTINELLE", "SUGE", "V_CYNO_EXPLO", "VID", "DOUANE", "POL_EQUESTRE"],
  controle_douanes_trafic: ["DOUANE", "V_CYNO_EXPLO", "SUGE", "BAC", "VRI"],
  operation_securite_routiere: ["VOITURE_RADAR", "TMA", "FOURRIERE", "VRI", "DOUANE"],
  patrouille_zone_pietonne: ["TT_GN", "TT_PN", "POL_EQUESTRE", "SENTINELLE", "SUGE", "TC_PN", "TV_PN", "TM_PN", "UTIL_GN", "VLTT_PN"],
  individu_arme: ["BAC", "CENTAURE", "SENTINELLE", "SUGE", "PVP", "VAAT", "VA_INT", "VCT", "DRONE"],
  tentative_homicide: ["BAC", "UMM", "V_EFS", "SMUR_MOTO", "PVP", "VCT", "DRONE"],
  prise_otages: ["BAC", "CENTAURE", "SUGE", "PVP", "VAAT", "VA_INT", "VBC", "CO", "UMM", "V_EFS", "DRONE"],
  colis_suspect: ["VID", "V_CYNO_EXPLO", "SENTINELLE", "SUGE", "PVP", "DRONE"],
  attentat: ["SENTINELLE", "SUGE", "V_CYNO_EXPLO", "CENTAURE", "UMM", "UMDH", "V_EFS", "AVION_EVASAN", "SMUR_MOTO", "VPSP", "VCOM"],
  arbre: ["ELAGUEUSE", "VPRO", "GRUE", "PELLE_SD", "TMA"]
};

function propose(it){
  if (!it || !it.fiche) return [];
  const p = locOf(it);
  if (!p) return [];
  const needs = needsOf(it);
  if (!needs) return [];
  const have = {};
  it.units.forEach(u => { have[u.t] = (have[u.t] || 0) + 1; });
  const replaced = it.replacedPropUnitIds || [];
  const removed = it.removedPropUnitIds || [];
  const out = [];
  const pickedIds = new Set();

  Object.entries(needs).forEach(([t, n]) => {
    // Nombre d'engins de ce type que l'opérateur a explicitement retirés
    const removedCountForType = removed.filter(id => {
      const u = G.units.find(x => x.id === id);
      return u && u.t === t;
    }).length;

    const miss = n - (have[t] || 0) - removedCountForType;
    if (miss <= 0) return;

    // Engins disponibles de ce type, en ignorant ceux que l'opérateur a retirés ou demandé de remplacer
    G.units.filter(u => u.t === t && unitFree(u) && !pickedIds.has(u.id) && !replaced.includes(u.id) && !removed.includes(u.id) && canMaritimeUnitReach(u, it, p).ok)
      .map(u => ({ u, d: km(u.pos, p) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, miss)
      .forEach(x => { pickedIds.add(x.u.id); out.push(x); });
  });

  // Proposer 1 véhicule spécial ou remorque acheté par le joueur s'il est libre et parfaitement adapté au motif !
  const kwId = it.fiche.kw || (it.truth && it.truth.id) || "";
  const specTypes = SPECIALTY_BONUS_FOR_KW[kwId];
  if (Array.isArray(specTypes) && specTypes.length) {
    const alreadyEngSpec = (it.units || []).some(u => specTypes.includes(u.t))
      || out.some(x => x && x.u && specTypes.includes(x.u.t));
    if (!alreadyEngSpec) {
      const ownedSpec = G.units
        .filter(u => u.customBought && specTypes.includes(u.t) && unitFree(u) && !pickedIds.has(u.id) && !replaced.includes(u.id) && !removed.includes(u.id) && canMaritimeUnitReach(u, it, p).ok)
        .map(u => ({ u, r: specTypes.indexOf(u.t), d: km(u.pos, p) }))
        .sort((a, b) => (a.r - b.r) || (a.d - b.d))[0];
      if (ownedSpec) {
        pickedIds.add(ownedSpec.u.id);
        out.push({ u: ownedSpec.u, d: ownedSpec.d });
      }
    }
  }
  return out;
}

window.getSecoursReply = getSecoursReply;
window.getRecallReply = getRecallReply;
window.getAccounts = getAccounts;
window.saveAccounts = saveAccounts;
window.getCurrentUser = getCurrentUser;
window.isUserLoggedIn = isUserLoggedIn;
window.isCurrentUserAdmin = isCurrentUserAdmin;
window.isMaintenanceActive = isMaintenanceActive;
window.setMaintenanceMode = setMaintenanceMode;
window.createAccount = createAccount;
window.loginAccount = loginAccount;
window.logoutAccount = logoutAccount;
window.setAccountAdmin = setAccountAdmin;
window.deleteAccount = deleteAccount;
window.resetPassword = resetPassword;
window.createSecurityToken = createSecurityToken;
window.verifySecurityToken = verifySecurityToken;
window.consumeSecurityToken = consumeSecurityToken;
window.buildActionUrl = buildActionUrl;
window.maskEmail = maskEmail;
window.sendAccountConfirmationEmail = sendAccountConfirmationEmail;
window.requestPasswordReset = requestPasswordReset;
window.applyTokenPasswordReset = applyTokenPasswordReset;
window.confirmAccountEmail = confirmAccountEmail;
window.getEmailWebhookUrl = getEmailWebhookUrl;
window.saveEmailWebhookUrl = saveEmailWebhookUrl;
window.sendEmailWebhook = sendEmailWebhook;
window.dispatchSystemEmail = dispatchSystemEmail;
window.TRANSPORT_TYPES = TRANSPORT_TYPES;
window.isTransportUnit = isTransportUnit;
window.isMedicalUnit = isMedicalUnit;
window.unitMatchesNeedType = unitMatchesNeedType;
window.recordReinforcementRequest = recordReinforcementRequest;
window.computeMissingReinforcements = computeMissingReinforcements;
window.needsOf = needsOf;
window.propose = propose;
