// Itinéraires routiers réels (OSRM public) + position le long d'un tracé
const MAX_ROUTE_CACHE = 400;
const routeCache = new Map();
const inflightRoutes = new Map();
function cum(coords){const c=[0];for(let i=1;i<coords.length;i++)c.push(c[i-1]+Math.hypot(coords[i][0]-coords[i-1][0],(coords[i][1]-coords[i-1][1])*0.66));return c;}
function along(coords,f){
  if(!Array.isArray(coords)||!coords.length)return [49.1829,-0.3707];
  if(coords.length===1)return coords[0].slice();
  const fc=Math.max(0,Math.min(1,Number(f)||0));
  if(!coords._c)coords._c=cum(coords);const c=coords._c,t=c[c.length-1]*fc;
  let i=1;while(i<c.length-1&&c[i]<t)i++;
  const seg=c[i]-c[i-1]||1,r=Math.min(1,Math.max(0,(t-c[i-1])/seg));
  return [coords[i-1][0]+(coords[i][0]-coords[i-1][0])*r,coords[i-1][1]+(coords[i][1]-coords[i-1][1])*r];
}
function cacheRoute(key, out){
  if(routeCache.size >= MAX_ROUTE_CACHE && !routeCache.has(key)){
    const oldest = routeCache.keys().next().value;
    if(oldest !== undefined) routeCache.delete(oldest);
  }
  routeCache.set(key, out);
}
async function fetchRoute(a,b){
  const key=[a[0].toFixed(3),a[1].toFixed(3),b[0].toFixed(3),b[1].toFixed(3)].join("|");
  if(routeCache.has(key))return routeCache.get(key);
  if(inflightRoutes.has(key))return inflightRoutes.get(key);
  const req = (async () => {
    const url=`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`;
    const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch(_){} }, 8000) : null;
    try{
      const r=await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if(!r.ok)throw new Error("HTTP "+r.status);
      const j=await r.json();
      if(!j.routes||!j.routes[0]||!j.routes[0].geometry||!Array.isArray(j.routes[0].geometry.coordinates))throw new Error("no route");
      const out={
        // tracé complet (les engins suivent vraiment la route, même zoomé), allégé des points à moins de ~8 m
        coords:(()=>{const all=j.routes[0].geometry.coordinates.map(c=>[+c[1].toFixed(5),+c[0].toFixed(5)]);if(!all.length)throw new Error("empty route");const res=[all[0]];
          for(let i=1;i<all.length-1;i++){const l=res[res.length-1];if(Math.hypot(all[i][0]-l[0],(all[i][1]-l[1])*0.66)>0.00007)res.push(all[i]);}
          if(all.length>1)res.push(all[all.length-1]);return res;})(),
        km:j.routes[0].distance/1000,
        durationSec:j.routes[0].duration
      };
      cacheRoute(key,out);return out;
    }finally{
      if(timer) clearTimeout(timer);
      inflightRoutes.delete(key);
    }
  })();
  inflightRoutes.set(key, req);
  return req;
}
// Navigation exclusivement sur l'eau pour les unités maritimes / fluviales (BÊTA v5.5)
// Littoral [lon, lat] du Calvados (d'ouest en est, Baie des Veys -> Estuaire de la Seine)
const CALVADOS_SHORELINE = [
  [-1.150, 49.405],
  [-1.048, 49.389],
  [-0.985, 49.400],
  [-0.890, 49.380],
  [-0.757, 49.350],
  [-0.620, 49.344],
  [-0.461, 49.336],
  [-0.354, 49.319],
  [-0.249, 49.286],
  [-0.180, 49.285],
  [-0.100, 49.295],
  [-0.068, 49.306],
  [ 0.002, 49.326],
  [ 0.078, 49.366],
  [ 0.128, 49.407],
  [ 0.185, 49.423],
  [ 0.233, 49.429],
  [ 0.260, 49.432]
];

// Rail côtier hauturier en Manche / Baie de Seine (strictement au nord du littoral)
const CALVADOS_SEA_CORRIDOR = [
  [49.440, -1.120],
  [49.435, -1.045],
  [49.428, -0.960],
  [49.412, -0.860],
  [49.388, -0.755],
  [49.376, -0.620],
  [49.370, -0.460],
  [49.360, -0.355],
  [49.338, -0.250],
  [49.342, -0.105],
  [49.365, -0.010],
  [49.415,  0.065],
  [49.438,  0.125],
  [49.448,  0.195],
  [49.445,  0.238]
];

// Canal maritime de Caen à la Mer (Bassin Saint-Pierre <-> Ouistreham <-> Grande Rade)
const CALVADOS_CANAL_CAEN = [
  [49.18311, -0.35477],
  [49.1930, -0.3360],
  [49.20718, -0.31422],
  [49.2260, -0.2940],
  [49.24200, -0.27451],
  [49.2640, -0.2590],
  [49.2813, -0.2493],
  [49.2980, -0.2490],
  [49.3380, -0.2500]
];

// Fleuve Orne navigable (Pont-d'Ouilly -> Clécy -> Thury-Harcourt -> Caen)
const CALVADOS_RIVER_ORNE = [
  [48.87433, -0.41106],
  [48.91757, -0.47553],
  [48.9480, -0.4950],
  [48.98107, -0.48444],
  [49.0450, -0.4520],
  [49.1120, -0.4150],
  [49.1520, -0.3820],
  [49.17067, -0.36668],
  [49.17994, -0.34839],
  [49.18311, -0.35477]
];

function _waterKm(a, b){
  if (!Array.isArray(a) || !Array.isArray(b)) return 0;
  const R = 6371, r = x => x * Math.PI / 180;
  const dl = r(b[0] - a[0]), dn = r(b[1] - a[1]);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
}

function routePolylineKm(coords){
  if (!Array.isArray(coords) || coords.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < coords.length; i++) total += _waterKm(coords[i - 1], coords[i]);
  return total;
}

function calvadosCoastLatAtLon(lon){
  const pts = CALVADOS_SHORELINE;
  if (lon <= pts[0][0]) return pts[0][1];
  if (lon >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (let i = 1; i < pts.length; i++) {
    if (lon <= pts[i][0]) {
      const span = pts[i][0] - pts[i - 1][0] || 1;
      const t = (lon - pts[i - 1][0]) / span;
      return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
    }
  }
  return pts[pts.length - 1][1];
}

function isCalvadosSeaPoint(pos){
  return !!(Array.isArray(pos) && pos.length >= 2 && Number.isFinite(pos[0]) && Number.isFinite(pos[1])
    && pos[1] >= -1.25 && pos[1] <= 0.35
    && pos[0] >= calvadosCoastLatAtLon(pos[1]) - 0.008);
}

function isPointNearPolyline(pt, poly, maxKm){
  if (!Array.isArray(pt) || !Array.isArray(poly) || !poly.length) return false;
  const tol = Number(maxKm) || 2.5;
  for (let i = 0; i < poly.length; i++) {
    if (_waterKm(pt, poly[i]) <= tol) return true;
  }
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const den = dx * dx + dy * dy;
    if (den > 0) {
      const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / den));
      if (_waterKm(pt, [a[0] + t * dx, a[1] + t * dy]) <= tol) return true;
    }
  }
  return false;
}

function _nearestPolyIndex(pt, poly){
  let bestIdx = 0, bestD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = _waterKm(pt, poly[i]);
    if (d < bestD) { bestD = d; bestIdx = i; }
  }
  return bestIdx;
}

function slicePolylineBetween(poly, from, to){
  const iA = _nearestPolyIndex(from, poly);
  const iB = _nearestPolyIndex(to, poly);
  const res = [from.slice()];
  const step = iA <= iB ? 1 : -1;
  for (let i = iA; ; i += step) {
    res.push(poly[i].slice());
    if (i === iB) break;
  }
  res.push(to.slice());
  return _dedupWaterCoords(res);
}

function _dedupWaterCoords(pts){
  if (!Array.isArray(pts) || !pts.length) return pts;
  const clean = [pts[0].slice()];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    const cur = pts[i];
    if (!cur || !Number.isFinite(cur[0]) || !Number.isFinite(cur[1])) continue;
    if (_waterKm(prev, cur) >= 0.08 || i === pts.length - 1) {
      clean.push(cur.slice());
    }
  }
  return clean;
}

function segmentCrossesCalvadosLand(a, b){
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  const bothCanal = isPointNearPolyline(a, CALVADOS_CANAL_CAEN, 2.5) && isPointNearPolyline(b, CALVADOS_CANAL_CAEN, 2.5);
  if (bothCanal) return false;
  const bothOrne = isPointNearPolyline(a, CALVADOS_RIVER_ORNE, 4.0) && isPointNearPolyline(b, CALVADOS_RIVER_ORNE, 4.0);
  if (bothOrne) return false;
  // Autoriser le court tronçon quasi-méridien d'entrée/sortie de chenal portuaire vers le large
  if (Math.abs(b[1] - a[1]) < 0.012 && _waterKm(a, b) < 4.5 && Math.max(a[0], b[0]) >= calvadosCoastLatAtLon((a[1] + b[1]) / 2) + 0.012) {
    return false;
  }
  for (let k = 1; k <= 16; k++) {
    const t = 0.10 + (0.80 * (k - 1)) / 15;
    const lat = a[0] + (b[0] - a[0]) * t;
    const lon = a[1] + (b[1] - a[1]) * t;
    if (lat < calvadosCoastLatAtLon(lon) - 0.003) return true;
  }
  return false;
}

function _buildCalvadosSeaPath(from, to){
  const pts = [from.slice()];
  const cLatA = calvadosCoastLatAtLon(from[1]);
  const exitA = from[0] < cLatA + 0.018
    ? [+(Math.max(from[0] + 0.012, cLatA + 0.022)).toFixed(5), +from[1].toFixed(5)]
    : null;
  if (exitA) pts.push(exitA);

  const cLatB = calvadosCoastLatAtLon(to[1]);
  const enterB = to[0] < cLatB + 0.018
    ? [+(Math.max(to[0] + 0.012, cLatB + 0.022)).toFixed(5), +to[1].toFixed(5)]
    : null;

  const refA = exitA || from;
  const refB = enterB || to;
  const idxScore = (wp, ref) => _waterKm(wp, ref) + Math.abs(wp[1] - ref[1]) * 40;
  let iA = 0, sA = Infinity, iB = 0, sB = Infinity;
  for (let i = 0; i < CALVADOS_SEA_CORRIDOR.length; i++) {
    const wp = CALVADOS_SEA_CORRIDOR[i];
    const sa = idxScore(wp, refA); if (sa < sA) { sA = sa; iA = i; }
    const sb = idxScore(wp, refB); if (sb < sB) { sB = sb; iB = i; }
  }
  const step = iA <= iB ? 1 : -1;
  for (let i = iA; ; i += step) {
    pts.push(CALVADOS_SEA_CORRIDOR[i].slice());
    if (i === iB) break;
  }
  if (enterB) pts.push(enterB);
  pts.push(to.slice());

  // Garantir qu'aucun point intermédiaire ne passe sous la côte
  for (let i = 1; i < pts.length - 1; i++) {
    const minOffLat = calvadosCoastLatAtLon(pts[i][1]) + 0.014;
    if (pts[i][0] < minOffLat) pts[i][0] = +minOffLat.toFixed(5);
  }
  return _dedupWaterCoords(pts);
}

function _resolveGenericLandCenter(from, to, opts){
  if (opts && Array.isArray(opts.landCenter) && opts.landCenter.length >= 2) return opts.landCenter;
  if (typeof COMMUNES !== "undefined" && COMMUNES) {
    const vals = Object.values(COMMUNES).filter(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (vals.length >= 3) {
      let sLat = 0, sLon = 0;
      for (let i = 0; i < vals.length; i++) { sLat += vals[i][0]; sLon += vals[i][1]; }
      return [sLat / vals.length, sLon / vals.length];
    }
  }
  if (typeof DEPT !== "undefined" && DEPT && Array.isArray(DEPT.centre)) return DEPT.centre;
  return [(from[0] + to[0]) / 2 - 0.15, (from[1] + to[1]) / 2];
}

function buildMaritimeWaterRoute(from, to, unit, opts){
  if (!Array.isArray(from) || !Array.isArray(to) || from.length < 2 || to.length < 2) return null;
  if (_waterKm(from, to) < 0.25) {
    const tiny = [from.slice(), to.slice()];
    tiny._water = true;
    return tiny;
  }
  const forceGen = !!(opts && opts.forceGeneric);
  const isGen = forceGen || (typeof IS_GEN_DEPT !== "undefined" && !!IS_GEN_DEPT);

  if (!isGen) {
    const fromCanal = isPointNearPolyline(from, CALVADOS_CANAL_CAEN, 2.5) && from[0] < 49.288;
    const toCanal = isPointNearPolyline(to, CALVADOS_CANAL_CAEN, 2.5) && to[0] < 49.288;
    const fromOrne = isPointNearPolyline(from, CALVADOS_RIVER_ORNE, 4.0);
    const toOrne = isPointNearPolyline(to, CALVADOS_RIVER_ORNE, 4.0);
    const jonctionCaen = CALVADOS_CANAL_CAEN[0];
    const rade = CALVADOS_CANAL_CAEN[CALVADOS_CANAL_CAEN.length - 1];
    if (fromCanal && toCanal) {
      const rc = slicePolylineBetween(CALVADOS_CANAL_CAEN, from, to);
      rc._water = true;
      return rc;
    }
    if (fromOrne && toOrne) {
      const ro = slicePolylineBetween(CALVADOS_RIVER_ORNE, from, to);
      ro._water = true;
      return ro;
    }
    if (fromOrne && toCanal) {
      const leg1 = slicePolylineBetween(CALVADOS_RIVER_ORNE, from, jonctionCaen);
      const leg2 = slicePolylineBetween(CALVADOS_CANAL_CAEN, jonctionCaen, to);
      const comb = _dedupWaterCoords(leg1.concat(leg2.slice(1)));
      comb._water = true;
      return comb;
    }
    if (fromCanal && toOrne) {
      const leg1 = slicePolylineBetween(CALVADOS_CANAL_CAEN, from, jonctionCaen);
      const leg2 = slicePolylineBetween(CALVADOS_RIVER_ORNE, jonctionCaen, to);
      const comb = _dedupWaterCoords(leg1.concat(leg2.slice(1)));
      comb._water = true;
      return comb;
    }
    if (fromOrne && isCalvadosSeaPoint(to)) {
      const leg1 = slicePolylineBetween(CALVADOS_RIVER_ORNE, from, jonctionCaen);
      const leg2 = slicePolylineBetween(CALVADOS_CANAL_CAEN, jonctionCaen, rade);
      const leg3 = _buildCalvadosSeaPath(rade, to);
      const comb = _dedupWaterCoords(leg1.concat(leg2.slice(1), leg3.slice(1)));
      comb._water = true;
      return comb;
    }
    if (isCalvadosSeaPoint(from) && toOrne) {
      const leg1 = _buildCalvadosSeaPath(from, rade);
      const leg2 = slicePolylineBetween(CALVADOS_CANAL_CAEN, rade, jonctionCaen);
      const leg3 = slicePolylineBetween(CALVADOS_RIVER_ORNE, jonctionCaen, to);
      const comb = _dedupWaterCoords(leg1.concat(leg2.slice(1), leg3.slice(1)));
      comb._water = true;
      return comb;
    }
    if (fromCanal && isCalvadosSeaPoint(to)) {
      const leg1 = slicePolylineBetween(CALVADOS_CANAL_CAEN, from, rade);
      const leg2 = _buildCalvadosSeaPath(rade, to);
      const comb = _dedupWaterCoords(leg1.concat(leg2.slice(1)));
      comb._water = true;
      return comb;
    }
    if (toCanal && isCalvadosSeaPoint(from)) {
      const leg1 = _buildCalvadosSeaPath(from, rade);
      const leg2 = slicePolylineBetween(CALVADOS_CANAL_CAEN, rade, to);
      const comb = _dedupWaterCoords(leg1.concat(leg2.slice(1)));
      comb._water = true;
      return comb;
    }
    if (!segmentCrossesCalvadosLand(from, to) && Math.abs(to[1] - from[1]) <= 0.07) {
      const dir = [from.slice(), to.slice()];
      dir._water = true;
      return dir;
    }
    const sea = _buildCalvadosSeaPath(from, to);
    sea._water = true;
    return sea;
  }

  // Fallback géométrique hauturier pour les autres départements côtiers (101 départements)
  const hasExplicitCoastal = !!(opts && (opts.forceGeneric || opts.landCenter));
  const hasMarineSpots = typeof MARITIME_SPOTS !== "undefined" && Array.isArray(MARITIME_SPOTS) && MARITIME_SPOTS.length > 0;
  const nearMarine = pt => hasMarineSpots && MARITIME_SPOTS.some(ms => ms && Array.isArray(ms.pos) && _waterKm(pt, ms.pos) <= 45);
  const isCoastalHere = hasExplicitCoastal || ((typeof IS_COASTAL_DEPT === "undefined" || !!IS_COASTAL_DEPT) && hasMarineSpots
    && (nearMarine(from) || nearMarine(to) || (typeof getWaterBasinOfPos === "function" && (getWaterBasinOfPos(from) === "sea_canal" || getWaterBasinOfPos(to) === "sea_canal"))));
  if (!isCoastalHere || _waterKm(from, to) <= 3.5) {
    const dirG = [from.slice(), to.slice()];
    dirG._water = true;
    return dirG;
  }
  const center = _resolveGenericLandCenter(from, to, opts);
  const cosLat = Math.max(0.35, Math.cos(center[0] * Math.PI / 180));
  const vecOf = pt => [(pt[0] - center[0]), (pt[1] - center[1]) * cosLat];
  const rDeg = v => Math.hypot(v[0], v[1]) || 0.01;
  let rSea = Math.max(rDeg(vecOf(from)), rDeg(vecOf(to)));
  if (typeof MARITIME_SPOTS !== "undefined" && Array.isArray(MARITIME_SPOTS)) {
    for (let i = 0; i < MARITIME_SPOTS.length; i++) {
      const mp = MARITIME_SPOTS[i] && MARITIME_SPOTS[i].pos;
      if (Array.isArray(mp)) rSea = Math.max(rSea, rDeg(vecOf(mp)));
    }
  }
  rSea += 0.028;

  const vA = vecOf(from), vB = vecOf(to);
  const angA = Math.atan2(vA[0], vA[1]);
  const angB = Math.atan2(vB[0], vB[1]);
  let dAng = angB - angA;
  while (dAng > Math.PI) dAng -= 2 * Math.PI;
  while (dAng < -Math.PI) dAng += 2 * Math.PI;

  const ptAt = ang => [+(center[0] + rSea * Math.sin(ang)).toFixed(5), +(center[1] + (rSea * Math.cos(ang)) / cosLat).toFixed(5)];
  const res = [from.slice(), ptAt(angA)];
  const steps = Math.max(2, Math.ceil(Math.abs(dAng) / (6 * Math.PI / 180)));
  for (let k = 1; k < steps; k++) {
    res.push(ptAt(angA + (dAng * k) / steps));
  }
  res.push(ptAt(angB), to.slice());
  const cleaned = _dedupWaterCoords(res);
  cleaned._water = true;
  return cleaned;
}

window.CALVADOS_SHORELINE = CALVADOS_SHORELINE;
window.CALVADOS_SEA_CORRIDOR = CALVADOS_SEA_CORRIDOR;
window.CALVADOS_CANAL_CAEN = CALVADOS_CANAL_CAEN;
window.CALVADOS_RIVER_ORNE = CALVADOS_RIVER_ORNE;
window.calvadosCoastLatAtLon = calvadosCoastLatAtLon;
window.isCalvadosSeaPoint = isCalvadosSeaPoint;
window.segmentCrossesCalvadosLand = segmentCrossesCalvadosLand;
window.isPointNearPolyline = isPointNearPolyline;
window.routePolylineKm = routePolylineKm;
window.buildMaritimeWaterRoute = buildMaritimeWaterRoute;

window.routeHook=async function(u){
  if (u && typeof isAirUnit === "function" && isAirUnit(u)) {
    u.route = null;
    return;
  }
  const isBoat = !!(u && (["maritime_to_shore", "maritime_return_sea", "int_maritime_to_shore", "int_maritime_return_sea", "int_maritime_tow_port"].includes(u.phase)
    || (typeof isMaritimeUnit === "function" && isMaritimeUnit(u))));
  if (isBoat) {
    if (!Array.isArray(u.from) || !Array.isArray(u.to)) {
      u.route = null;
      return;
    }
    const seaCoords = buildMaritimeWaterRoute(u.from, u.to, u);
    u.route = seaCoords;
    if (Array.isArray(seaCoords) && seaCoords.length >= 2) {
      const seaKm = routePolylineKm(seaCoords);
      u.kmRoute = seaKm;
      if (typeof etaSec === "function") {
        const minSec = seaKm > 0.5 ? 12 : 5;
        const newDur = Math.max(minSec * 1000, etaSec(seaKm, u, u.phase !== "back") * 1000);
        u.legDur = newDur;
      }
    }
    return;
  }
  if(!Array.isArray(u.from)||!Array.isArray(u.to))return;
  const from=u.from.slice(),to=u.to,leg=u.legStart,legPhase=u.phase;
  try{
    const r=await fetchRoute(from,to.slice());
    const phaseCompat=(u.phase===legPhase)||(legPhase==="alert"&&u.phase==="go");
    if(u.to!==to||!phaseCompat)return; // trajet changé ou terminé entre-temps
    u.route=r.coords;
    u.kmRoute=r.km;
    u.durationSec=r.durationSec;
    // Si l'engin est en cours de route (go, toHosp, toGarage, refill_go, back)
    if(u.phase==="go"||u.phase==="toHosp"||u.phase==="toGarage"||u.phase==="refill_go"||u.phase==="back"){
      if(typeof simPaused!=="undefined"&&simPaused)return;
      const now=Date.now();
      const oldDur=Math.max(1000,u.legDur||10000);
      const elapsed=Math.max(0,now-(u.legStart||now));
      const frac=Math.min(0.92,elapsed/oldDur);
      const newDur=(typeof osrmLegSec==="function"?osrmLegSec(u,r.durationSec,u.phase!=="back"):Math.max(10,Math.round(r.durationSec/SPEED)))*1000;
      u.legDur=newDur;
      u.legStart=(elapsed>1500&&frac>0)?(now-Math.round(frac*newDur)):now;
    }
  }catch(e){/* on garde la ligne droite */}
};

// =========================================================================
// GÉOCODAGE RÉEL & COHÉRENCE LIEU / REPÈRE (v1.27)
// Résout les adresses ET points d'intérêt (POI : Super U, gare, mairie,
// collège…) sur la commune et fournit des rues/POI réels aux appels.
// =========================================================================
(function(){
  const MAX_GEO_CACHE = 500;
  const MAX_COMMUNE_CACHE = 200;
  const geoCache = new Map();
  const inflightGeo = new Map();
  const communeFeatCache = new Map();
  const inflightCommuneFeat = new Map();
  let serverApiGeoOk = (typeof location !== "undefined" && /^https?:$/i.test(location.protocol || ""));
  let serverApiGeoRetryAt = 0;
  function canUseServerGeo(){
    if (serverApiGeoOk) return true;
    if (serverApiGeoRetryAt && Date.now() >= serverApiGeoRetryAt) {
      serverApiGeoOk = true;
      serverApiGeoRetryAt = 0;
      return true;
    }
    return false;
  }
  function markServerGeoDown(){
    serverApiGeoOk = false;
    serverApiGeoRetryAt = Date.now() + 60000;
  }

  function geoNorm(s){
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`-]/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  function geoTokens(s){
    return geoNorm(s).split(" ").filter(w => w && (w.length >= 2 || w === "u"));
  }
  function geoKm(a, b){
    if (!a || !b) return Infinity;
    if (typeof km === "function") return km(a, b);
    const R = 6371;
    const dLat = (b[0] - a[0]) * Math.PI / 180;
    const dLon = (b[1] - a[1]) * Math.PI / 180;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  function lruSet(map, max, key, val){
    if (map.size >= max && !map.has(key)) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
    map.set(key, val);
  }

  // Repère générique purement visuel -> jamais géocodable sur la carte
  const VISUAL_ONLY_RE = /\b(portail|haie|volets|pavillon|maison d angle|briques rouges|etage|ascenseur|cour|impasse|lotissement|boite aux lettres|boite a lettres|muret|garage|passage pieton|parking residentiel|virage|ferme au bout|porte d entree|porte rouge|porte bleue|porte verte|fond de l impasse)\b/;
  // Micro-repères trop vagues sans nom propre
  const VAGUE_POI_RE = /^(rond point|pont|lavoir|arret de bus|arret bus|feux|feu rouge|route|chemin|carrefour)$/;
  const KNOWN_POI_RE = /\b(super u|u express|hyper u|carrefour|leclerc|e leclerc|intermarche|lidl|aldi|auchan|cora|netto|casino|monoprix|franprix|biocoop|grand frais|picard|ikea|decathlon|leroy merlin|bricomarche|castorama|mcdonald|burger king|kfc|mairie|hotel de ville|eglise|cathedrale|abbaye|chapelle|gendarmerie|commissariat|caserne|college|lycee|ecole|universite|campus|gare|sncf|tram|cimetiere|chu|hopital|clinique|ehpad|pharmacie|boulangerie|station service|station total|piscine|stade|city stade|terrain de foot|gymnase|salle des fetes|monument aux morts|bar tabac|pizzeria|poste|mediatheque|bibliotheque|aerodrome|aeroport|zone commerciale|centre commercial)\b/;

  function extractNamedPoiFromLandmark(landmark){
    let raw = String(landmark || "").replace(/\s+/g, " ").trim();
    if (!raw || raw.length < 3) return null;
    // Ôter les prépositions spatiales françaises (« à côté du Super U », « en face de l'église »…)
    const stripPrep = s => s
      .replace(/^(?:juste\s+|tout\s+)?(?:a\s+cote|à\s+côté|en\s+face|pres|près|proche|non\s+loin|devant|derriere|derrière|face|au[- ]dessus|en[- ]dessous|au\s+niveau|sous|dans|sur\s+le\s+parking|parking|aux\s+abords|abords|avant|apres|après)\s+/i, "")
      .replace(/^(?:de\s+l['’]\s*|a\s+l['’]\s*|à\s+l['’]\s*|d['’]\s*|(?:du|de\s+la|des|de|au|a\s+la|à\s+la|aux)\s+)/i, "")
      .replace(/^(?:l['’]\s*|(?:le|la|les|un|une)\s+(?!(?:u\b)))/i, "")
      .trim();
    let core = stripPrep(stripPrep(raw));
    if (!core || core.length < 2) core = raw;
    const normCore = geoNorm(core);
    if (!normCore || normCore.length < 2) return null;
    if (VAGUE_POI_RE.test(normCore)) return null;
    if (KNOWN_POI_RE.test(normCore)) return core;
    if (VISUAL_ONLY_RE.test(normCore)) return null;
    // Nom propre explicite saisi manuellement (ex. « IKEA », « Mondevillage », « Zénith »)
    if (/[A-ZÀ-Ÿ][a-zà-ÿ0-9'-]{2,}/.test(core)) return core;
    return null;
  }

  function cleanAddressForGeocode(address){
    let s = String(address || "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    if (!s || s.length < 4) return "";
    const n = geoNorm(s);
    if (/^(adresse inconnue|inconnue?|non precisee?|a preciser|voie publique|sans adresse|en mer|au large)/.test(n)) return "";
    if (/^abords\s+/i.test(n)) return "";
    return s;
  }

  function formatPoiLandmark(name){
    const nm = String(name || "").trim();
    if (!nm) return "";
    if (/^(à|a|près|pres|en face|devant|derrière|derriere|face|au)/i.test(nm)) return nm;
    const low = geoNorm(nm);
    if (/^le\s+/i.test(nm)) return "à côté du " + nm.slice(3).trim();
    if (/^la\s+/i.test(nm)) return "à côté de la " + nm.slice(3).trim();
    if (/^l['’]/i.test(nm)) return "à côté de l'" + nm.slice(2).trim();
    if (/^les\s+/i.test(nm)) return "à côté des " + nm.slice(4).trim();
    const isVowelStart = /^[aeiouyhàâéèêëîïôùûüœ]/i.test(nm) && !/^hyper\b/i.test(low);
    if (isVowelStart) return "à côté de l'" + nm;
    const isFem = /^(mairie|gare|gendarmerie|pharmacie|boulangerie|boucherie|station|clinique|piscine|poste|mediatheque|bibliotheque|chapelle|cathedrale|salle|zone|galerie|caserne)\b/.test(low);
    if (isFem) return "à côté de la " + nm;
    return "à côté du " + nm;
  }

  function scoreClientCandidate(cand, biasPos, queryTokens, communeNorm, kind){
    if (!cand || !Array.isArray(cand.pos) || !Number.isFinite(cand.pos[0]) || !Number.isFinite(cand.pos[1])) return -1;
    const d = biasPos ? geoKm(biasPos, cand.pos) : 0;
    const hay = geoNorm([cand.name, cand.street, cand.label, cand.city, cand.osmTag].filter(Boolean).join(" "));
    const commWords = communeNorm ? communeNorm.split(" ") : [];
    const coreOnly = queryTokens.filter(t => !commWords.includes(t));
    const checkTokens = coreOnly.length ? coreOnly : queryTokens;
    let matched = 0;
    for (const t of checkTokens) if (hay.includes(t)) matched++;
    if (checkTokens.length && matched === 0) return -1;
    let sc = (matched / Math.max(1, checkTokens.length)) * 100;
    const fullCore = geoNorm(checkTokens.join(" "));
    if (fullCore && cand.name && geoNorm(cand.name).includes(fullCore)) sc += 35;
    if (communeNorm && hay.includes(communeNorm)) sc += 15;
    if (kind === "poi" && cand.kind === "poi") sc += 20;
    if (cand.kind === "housenumber") sc += 15;
    sc -= Math.min(40, d * 2.5);
    return sc;
  }

  async function fetchJsonAbort(url, ms, init){
    if (typeof fetch !== "function") throw new Error("no fetch");
    const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch(_){} }, ms || 4000) : null;
    try {
      const r = await fetch(url, Object.assign({}, init || {}, ctrl ? { signal: ctrl.signal } : {}));
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function geocodeQuery(opts){
    const q = String((opts && opts.q) || "").trim();
    const commune = String((opts && opts.commune) || "").trim();
    const kind = (opts && (opts.kind === "poi" || opts.kind === "address")) ? opts.kind : "any";
    const maxKm = Math.min(35, Math.max(2, +(opts && opts.maxKm) || 12));
    const biasPos = (opts && Array.isArray(opts.biasPos) && opts.biasPos.length === 2) ? opts.biasPos : null;
    if (q.length < 2) return null;

    if (typeof window !== "undefined" && typeof window._mockGeocode === "function") {
      try {
        const mh = await window._mockGeocode(q, biasPos, kind, commune);
        if (mh && Array.isArray(mh.pos) && (!biasPos || geoKm(biasPos, mh.pos) <= maxKm)) return mh;
        return null;
      } catch (e) { return null; }
    }
    if (typeof fetch !== "function") return null;

    const cacheKey = [geoNorm(q), geoNorm(commune), kind, biasPos ? biasPos[0].toFixed(2) + "," + biasPos[1].toFixed(2) : "", maxKm].join("|");
    if (geoCache.has(cacheKey)) {
      const ce = geoCache.get(cacheKey);
      if (Date.now() <= ce.exp) return ce.val;
      geoCache.delete(cacheKey);
    }
    if (inflightGeo.has(cacheKey)) return inflightGeo.get(cacheKey);

    const task = (async () => {
      let hit = null;
      if (canUseServerGeo()) {
        try {
          const qs = new URLSearchParams({
            q, commune, kind, maxKm: String(maxKm),
            ...(biasPos ? { lat: biasPos[0].toFixed(5), lon: biasPos[1].toFixed(5) } : {})
          });
          const j = await fetchJsonAbort("/api/geocode?" + qs.toString(), 4000);
          if (j && j.ok) {
            lruSet(geoCache, MAX_GEO_CACHE, cacheKey, { val: j.hit || null, exp: Date.now() + (j.hit ? 3600000 : 120000) });
            return j.hit || null;
          }
        } catch (e) {
          if (/HTTP (404|502|503)|no fetch|Failed/i.test(String(e && e.message))) markServerGeoDown();
        }
      }

      const fullQ = commune && !geoNorm(q).includes(geoNorm(commune)) ? `${q}, ${commune}` : q;
      const coreTokens = geoTokens(q);
      const commNorm = geoNorm(commune);
      const candidates = [];
      const reqs = [];

      if (kind === "address" || kind === "any") {
        const uBan = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(fullQ) + "&index=address&limit=6"
          + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "");
        reqs.push(fetchJsonAbort(uBan, 3800).then(j => {
          for (const f of (j && j.features) || []) {
            const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
            if (!Array.isArray(coords) || coords.length < 2 || pr.type === "municipality") continue;
            candidates.push({ pos: [+coords[1].toFixed(6), +coords[0].toFixed(6)], label: pr.label || pr.name || "", name: pr.name || "", street: pr.street || "", city: pr.city || "", kind: pr.type || "street", provider: "ban" });
          }
        }).catch(() => {}));
      }
      if (kind === "poi" || kind === "any") {
        const uPh = "https://photon.komoot.io/api/?q=" + encodeURIComponent(fullQ) + "&limit=8&lang=fr"
          + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "");
        reqs.push(fetchJsonAbort(uPh, 3800).then(j => {
          for (const f of (j && j.features) || []) {
            const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
            if (!Array.isArray(coords) || coords.length < 2) continue;
            if (["administrative", "village", "town", "city"].includes(pr.osm_value)) continue;
            const isStreet = !!pr.street || pr.osm_key === "highway";
            candidates.push({ pos: [+coords[1].toFixed(6), +coords[0].toFixed(6)], label: [pr.name, pr.street, pr.city].filter(Boolean).join(", "), name: pr.name || pr.street || "", street: pr.street || "", city: pr.city || pr.town || pr.village || "", osmTag: [pr.osm_key, pr.osm_value].filter(Boolean).join("="), kind: pr.housenumber ? "housenumber" : (isStreet && !pr.name ? "street" : "poi"), provider: "photon" });
          }
        }).catch(() => {}));
      }
      await Promise.all(reqs);

      let bestScore = -1;
      for (const c of candidates) {
        if (biasPos && geoKm(biasPos, c.pos) > maxKm) continue;
        const sc = scoreClientCandidate(c, biasPos, coreTokens, commNorm, kind);
        if (sc > bestScore) { bestScore = sc; hit = c; }
      }
      lruSet(geoCache, MAX_GEO_CACHE, cacheKey, { val: hit || null, exp: Date.now() + (hit ? 3600000 : 120000) });
      return hit;
    })().finally(() => inflightGeo.delete(cacheKey));

    inflightGeo.set(cacheKey, task);
    return task;
  }

  // Résolution intelligente Adresse + Repère sur une commune :
  // - Si l'adresse est inexistante/générique mais le repère cite un vrai POI (ex. Super U),
  //   le marqueur est placé exactement sur ce POI dans la commune.
  async function resolveLocationCoords({ commune, address, landmark, biasPos, preferPoi }){
    const comm = String(commune || "").trim();
    const bias = biasPos || (typeof COMMUNES !== "undefined" && comm && COMMUNES[comm]) || null;
    if (!comm && !bias) return null;
    const poi = extractNamedPoiFromLandmark(landmark);
    const street = cleanAddressForGeocode(address);
    if (!poi && !street) return null;

    const maxKm = /a[eé]ro|chu|h[oô]pital|centre\s+hospitalier/i.test(poi || street) ? 16 : 11;
    const [addrHit, poiHit] = await Promise.all([
      street ? geocodeQuery({ q: street, commune: comm, biasPos: bias, kind: "address", maxKm }) : Promise.resolve(null),
      poi ? geocodeQuery({ q: poi, commune: comm, biasPos: bias, kind: "poi", maxKm }) : Promise.resolve(null)
    ]);

    if (poiHit && !addrHit) return poiHit;
    if (poiHit && addrHit) {
      if (geoKm(poiHit.pos, addrHit.pos) <= 0.45) return addrHit;
      if (preferPoi || addrHit.kind !== "housenumber") return poiHit;
      return addrHit;
    }
    return addrHit || null;
  }

  function getCachedCommuneFeatures(commune){
    if (!commune) return null;
    const e = communeFeatCache.get(geoNorm(commune));
    if (!e || Date.now() > e.exp) return null;
    return e.val;
  }

  async function fetchBanStreetsClient(comm, pos, limit){
    if (!comm || typeof fetch !== "function") return [];
    const lim = Math.min(35, Math.max(10, +limit || 25));
    const commNorm = geoNorm(comm);
    const out = [], seen = new Set();
    try {
      const u = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(comm)
        + "&index=address&type=street&limit=" + lim
        + (Array.isArray(pos) && pos.length === 2 ? `&lat=${pos[0].toFixed(5)}&lon=${pos[1].toFixed(5)}` : "");
      const j = await fetchJsonAbort(u, 2800);
      for (const f of (j && j.features) || []) {
        const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
        if (!Array.isArray(coords) || coords.length < 2 || pr.type === "municipality") continue;
        const pLat = +coords[1].toFixed(6), pLon = +coords[0].toFixed(6);
        const cityNorm = geoNorm(pr.city || "");
        if (cityNorm && commNorm && cityNorm !== commNorm && !cityNorm.includes(commNorm) && !commNorm.includes(cityNorm)) continue;
        if (Array.isArray(pos) && pos.length === 2 && geoKm(pos, [pLat, pLon]) > 12) continue;
        const rawName = String(pr.street || pr.name || "").trim();
        const sp = splitFrenchAddress(rawName);
        const stName = String(pr.street || sp.streetName || rawName).trim();
        if (!stName) continue;
        const nk = geoNorm(stName);
        if (seen.has(nk)) continue;
        seen.add(nk);
        out.push({ name: stName, pos: [pLat, pLon], postalCode: pr.postcode || "" });
      }
    } catch (e) {}
    return out;
  }

  async function prefetchCommuneFeatures(commune, centerPos){
    const comm = String(commune || "").trim();
    const pos = centerPos || (typeof COMMUNES !== "undefined" && COMMUNES[comm]) || null;
    if (!comm || !pos) return { commune: comm, streets: [], pois: [] };
    const k = geoNorm(comm);
    const ce = communeFeatCache.get(k);
    if (ce && Date.now() <= ce.exp) return ce.val;
    if (inflightCommuneFeat.has(k)) return inflightCommuneFeat.get(k);
    if (typeof fetch !== "function") return { commune: comm, streets: [], pois: [] };

    const task = (async () => {
      let out = null;
      if (canUseServerGeo()) {
        try {
          const qs = new URLSearchParams({ commune: comm, lat: pos[0].toFixed(5), lon: pos[1].toFixed(5) });
          const j = await fetchJsonAbort("/api/commune-features?" + qs.toString(), 4800);
          if (j && j.ok) out = { commune: comm, streets: j.streets || [], pois: j.pois || [] };
        } catch (e) {
          if (/HTTP (404|502|503)|no fetch|Failed/i.test(String(e && e.message))) markServerGeoDown();
        }
      }
      if (!out) {
        const banFallbackP = fetchBanStreetsClient(comm, pos, 25);
        const q = `[out:json][timeout:4];(way["highway"~"^(residential|living_street|unclassified|tertiary|secondary|pedestrian)$"]["name"](around:1100,${pos[0].toFixed(5)},${pos[1].toFixed(5)});node["name"]["shop"~"^(supermarket|convenience|bakery|pharmacy|mall)$"](around:1600,${pos[0].toFixed(5)},${pos[1].toFixed(5)});way["name"]["shop"~"^(supermarket|convenience|mall)$"](around:1600,${pos[0].toFixed(5)},${pos[1].toFixed(5)});node["name"]["amenity"~"^(school|college|police|townhall|place_of_worship|fuel|pharmacy|hospital|clinic)$"](around:1600,${pos[0].toFixed(5)},${pos[1].toFixed(5)});way["name"]["amenity"~"^(school|college|police|townhall|hospital|clinic)$"](around:1600,${pos[0].toFixed(5)},${pos[1].toFixed(5)}););out center 70;`;
        const streets = [], seenS = new Set(), pois = [], seenP = new Set();
        try {
          const data = await fetchJsonAbort("https://overpass-api.de/api/interpreter", 3500, {
            method: "POST",
            body: "data=" + encodeURIComponent(q),
            headers: { "Content-Type": "application/x-www-form-urlencoded" }
          });
          for (const el of (data && data.elements) || []) {
            const tg = el.tags || {}, nm = String(tg.name || "").trim();
            if (!nm) continue;
            const plat = el.lat != null ? el.lat : (el.center && el.center.lat);
            const plon = el.lon != null ? el.lon : (el.center && el.center.lon);
            if (!Number.isFinite(plat) || !Number.isFinite(plon)) continue;
            const nk = geoNorm(nm);
            if (tg.highway && !tg.shop && !tg.amenity) {
              if (!seenS.has(nk) && streets.length < 40) { seenS.add(nk); streets.push({ name: nm, pos: [+plat.toFixed(6), +plon.toFixed(6)] }); }
            } else {
              if (!seenP.has(nk) && pois.length < 30) { seenP.add(nk); pois.push({ name: nm, kind: tg.shop || tg.amenity || "poi", street: tg["addr:street"] || "", housenumber: tg["addr:housenumber"] || "", pos: [+plat.toFixed(6), +plon.toFixed(6)] }); }
            }
          }
        } catch (e) {}
        const banStreets = await banFallbackP;
        for (const bs of banStreets) {
          const nk = geoNorm(bs.name);
          if (nk && !seenS.has(nk) && streets.length < 45) {
            seenS.add(nk);
            streets.push({ name: bs.name, pos: bs.pos, postalCode: bs.postalCode || "" });
          }
        }
        out = { commune: comm, streets, pois };
      } else if (!out.streets || out.streets.length === 0) {
        const banStreets = await fetchBanStreetsClient(comm, pos, 25);
        if (banStreets.length) out.streets = banStreets;
      }
      const ok = out.streets.length > 0 || out.pois.length > 0;
      lruSet(communeFeatCache, MAX_COMMUNE_CACHE, k, { val: out, exp: Date.now() + (ok ? 3600000 : 180000) });
      return out;
    })().finally(() => inflightCommuneFeat.delete(k));

    inflightCommuneFeat.set(k, task);
    return task;
  }

  function pickGroundedLocationFromFeatures(commune, feats, kw, scenarioText){
    if (!feats) return null;
    const visualPool = (typeof VISUAL_LANDMARKS !== "undefined" && VISUAL_LANDMARKS.length)
      ? VISUAL_LANDMARKS
      : ["la maison avec le portail vert", "le pavillon avec la grande haie", "au fond de l'impasse", "la maison aux volets bleus"];
    const R = a => a[Math.floor(Math.random() * a.length)];
    const isMaterialRoad = kw && ["avp", "hydro", "arbre", "electrique"].includes(kw.id);
    const isDomestic = (typeof isDomesticScenarioText === "function") && isDomesticScenarioText(kw, scenarioText);
    const pois = Array.isArray(feats.pois) ? feats.pois : [];
    const streets = Array.isArray(feats.streets) ? feats.streets : [];
    const usePoi = !isDomestic && pois.length > 0 && (!streets.length || Math.random() < (isMaterialRoad ? 0.25 : 0.35));
    if (usePoi) {
      const poi = R(pois);
      let nearSt = poi.street || "";
      if (!nearSt && streets.length && Array.isArray(poi.pos)) {
        let bestD = 0.25;
        for (const st of streets) {
          const d = geoKm(poi.pos, st.pos);
          if (d < bestD) { bestD = d; nearSt = st.name; }
        }
      }
      const addr = nearSt
        ? ((poi.housenumber ? poi.housenumber + " " : "") + nearSt)
        : `Parking ${poi.name}`;
      const addrParts = splitFrenchAddress(addr);
      return {
        commune,
        address: addr,
        streetNum: addrParts.streetNum,
        streetName: addrParts.streetName,
        landmark: formatPoiLandmark(poi.name),
        poiKind: poi.kind || "poi",
        pos: poi.pos.slice(),
        source: "poi"
      };
    }
    if (streets.length > 0) {
      const st = R(streets);
      const num = 1 + Math.floor(Math.random() * 28);
      return {
        commune,
        address: `${num} ${st.name}`,
        streetNum: String(num),
        streetName: st.name,
        landmark: R(visualPool),
        pos: st.pos.slice(),
        source: "street"
      };
    }
    return null;
  }

  async function groundCallLocation(call){
    if (!call || !call.commune || call.waterSpot || call.motorwaySpot || call.maritimeSpot || call.transport) return null;
    const center = (typeof COMMUNES !== "undefined" && COMMUNES[call.commune]) || null;
    if (!center) return null;
    const feats = await prefetchCommuneFeatures(call.commune, center);
    const scenHint = call.dossier ? `${call.dossier.spoken || ""} ${call.dossier.details || ""}` : "";
    const picked = pickGroundedLocationFromFeatures(call.commune, feats, call.kw, scenHint);
    const cpHit = await lookupPostalCodeForCommune(call.commune, center).catch(() => null);
    if (!picked) {
      if (cpHit && cpHit.postalCode && call.dossier && !call.dossier.postalCode) {
        call.dossier.postalCode = cpHit.postalCode;
      }
      // Secours : si le dossier courant a déjà une adresse ou un POI, tenter le géocodage direct
      if (call.dossier && !call.dossier.location) {
        const hit = await resolveLocationCoords({
          commune: call.commune,
          address: call.dossier.address,
          landmark: call.dossier.landmark,
          biasPos: center
        });
        if (hit && hit.pos && call.dossier) {
          call.dossier.pos = hit.pos.slice();
          call.dossier.location = {
            commune: call.commune,
            postalCode: call.dossier.postalCode || (cpHit && cpHit.postalCode) || "",
            address: call.dossier.address,
            streetNum: call.dossier.streetNum || "",
            streetName: call.dossier.streetName || "",
            landmark: call.dossier.landmark,
            pos: hit.pos.slice(),
            source: hit.kind || "geocode"
          };
        }
      }
      return null;
    }
    if (cpHit && cpHit.postalCode) picked.postalCode = cpHit.postalCode;
    if (picked.source === "street") {
      const exact = await geocodeQuery({ q: picked.address, commune: call.commune, biasPos: center, kind: "address", maxKm: 8 });
      if (exact && exact.pos) picked.pos = exact.pos.slice();
    }
    if (call.dossier && !call._addressSpoken && (call.state === "ringing" || (call.state === "answered" && call.dossier.syntheticLocation !== false))) {
      call.dossier.commune = picked.commune;
      if (picked.postalCode) call.dossier.postalCode = picked.postalCode;
      call.dossier.address = picked.address;
      call.dossier.streetNum = picked.streetNum || "";
      call.dossier.streetName = picked.streetName || picked.address;
      call.dossier.landmark = picked.landmark;
      call.dossier.pos = picked.pos.slice();
      call.dossier.location = Object.assign({}, picked);
      call.dossier.syntheticLocation = false;
      if (typeof inferBuildingContext === "function") {
        const bCtx = inferBuildingContext(call.kw, scenHint, picked, picked.landmark, picked.address, { waterSpot: call.waterSpot, motorwaySpot: call.motorwaySpot, maritimeSpot: call.maritimeSpot });
        call.dossier.buildingType = bCtx.buildingType;
        call.dossier.floor = bCtx.floor;
      }
    }
    return picked;
  }

  // =========================================================================
  // v1.29 : SÉPARATION NUMÉRO / RUE, CODE POSTAL -> COMMUNES, AUTOCOMPLÉTION
  // ET TYPES DE BÂTIMENTS / ÉTAGES
  // =========================================================================
  const BUILDING_TYPES = [
    ["", "-- Non précisé --", false],
    ["maison", "🏡 Maison individuelle (plain-pied)", false],
    ["maison_etage", "🏠 Maison individuelle (à étages)", true],
    ["immeuble", "🏢 Immeuble collectif / Résidence", true],
    ["erp", "🏛 ERP (Établissement recevant du public)", true],
    ["batiment_public", "🏫 Bâtiment public (mairie, école, gymnase…)", true],
    ["restaurant", "🍽 Restaurant / Bar / Hôtel", true],
    ["commerce", "🛒 Commerce / Supermarché / Galerie", true],
    ["entreprise", "🏭 Entreprise / Bureau / Entrepôt", true],
    ["sante", "🏥 Établissement de santé / EHPAD", true],
    ["voie_publique", "🛣 Voie publique / Extérieur / Chantier", false]
  ];
  const MULTI_FLOOR_BUILDING_TYPES = new Set(
    BUILDING_TYPES.filter(x => x[2]).map(x => x[0])
  );
  function isMultiFloorBuildingType(t){
    return MULTI_FLOOR_BUILDING_TYPES.has(String(t || ""));
  }
  function buildingTypeLabel(t){
    const hit = BUILDING_TYPES.find(x => x[0] === t);
    return hit && hit[0] ? hit[1] : "";
  }

  function splitFrenchAddress(rawAddr){
    const s = String(rawAddr || "").replace(/\s+/g, " ").trim();
    if (!s || /^(a|rn|n|d|autoroute|pk)\s*\d/i.test(s)) {
      return { streetNum: "", streetName: s };
    }
    const m = /^\s*(\d{1,5}(?:\s*(?:bis|ter|quater|[a-d]))?(?:[-\/]\d{1,5}[a-z]?)?)[,\s]+(.+?)\s*$/i.exec(s);
    if (m && /[a-zà-ÿ]/i.test(m[2])) {
      return {
        streetNum: m[1].replace(/\s+/g, " ").trim(),
        streetName: m[2].trim()
      };
    }
    return { streetNum: "", streetName: s };
  }
  function composeFrenchAddress(num, street){
    const n = String(num || "").replace(/\s+/g, " ").trim();
    const r = String(street || "").replace(/\s+/g, " ").trim();
    if (n && r) return `${n} ${r}`;
    return r || n || "";
  }

  // Table locale hors-ligne (principales communes Calvados 14) + index inversé alimenté par les réponses API
  const LOCAL_CP_SEED = {
    "14000": ["Caen"],
    "14100": ["Lisieux", "Beuvillers", "Saint-Désir", "Glos"],
    "14110": ["Condé-en-Normandie", "Condé-sur-Noireau", "Proussy", "Saint-Denis-de-Méré"],
    "14113": ["Cricqueboeuf", "Cricquebœuf"],
    "14117": ["Arromanches-les-Bains"],
    "14120": ["Mondeville"],
    "14123": ["Ifs", "Fleury-sur-Orne", "Cormelles-le-Royal"],
    "14130": ["Pont-l'Évêque", "Blangy-le-Château", "Saint-Gatien-des-Bois", "Quetteville"],
    "14140": ["Livarot-Pays-d'Auge", "Livarot"],
    "14150": ["Ouistreham"],
    "14160": ["Dives-sur-Mer", "Périers-en-Auge"],
    "14170": ["Saint-Pierre-en-Auge", "Saint-Pierre-sur-Dives"],
    "14190": ["Langannerie", "Bretteville-le-Rabet", "Saint-Sylvain"],
    "14200": ["Hérouville-Saint-Clair"],
    "14210": ["Évrecy", "Esquay-Notre-Dame", "Gavrus", "Tourville-sur-Odon", "Noyers-Bocage"],
    "14220": ["Thury-Harcourt-le-Hom", "Thury-Harcourt", "Cesny-les-Sources", "Saint-Omer"],
    "14230": ["Isigny-sur-Mer", "Canchy", "Cardonville", "Géfosse-Fontenay", "La Cambe", "Longueville", "Monfréville", "Osmanville", "Saint-Germain-du-Pert"],
    "14240": ["Caumont-sur-Aure", "Caumont-l'Éventé", "Cahagnes"],
    "14250": ["Tilly-sur-Seulles", "Audrieu", "Cristot"],
    "14260": ["Les Monts d'Aunay", "Aunay-sur-Odon", "Seulline"],
    "14270": ["Mézidon Vallée d'Auge", "Mézidon-Canon"],
    "14280": ["Saint-Contest", "Authie"],
    "14290": ["Orbec"],
    "14310": ["Villers-Bocage", "Tracy-Bocage", "Villy-Bocage"],
    "14320": ["Saint-André-sur-Orne", "Feuguerolles-Bully", "Fontenay-le-Marmion", "May-sur-Orne"],
    "14330": ["Le Molay-Littry"],
    "14340": ["Cambremer"],
    "14350": ["Souleuvre en Bocage", "Le Bény-Bocage", "Saint-Martin-des-Besaces"],
    "14360": ["Trouville-sur-Mer"],
    "14370": ["Argences", "Valambray", "Moult-Chicheboville"],
    "14380": ["Landelles-et-Coupigny", "Saint-Sever", "Saint-Sever-Calvados"],
    "14390": ["Cabourg", "Varaville", "Petiville"],
    "14400": ["Bayeux", "Saint-Martin-des-Entrées", "Saint-Vigor-le-Grand"],
    "14410": ["Vassy", "Valdallière"],
    "14430": ["Dozulé", "Annebault"],
    "14440": ["Douvres-la-Délivrande"],
    "14450": ["Grandcamp-Maisy"],
    "14460": ["Colombelles"],
    "14470": ["Courseulles-sur-Mer", "Graye-sur-Mer"],
    "14480": ["Creully sur Seulles", "Creully"],
    "14490": ["Balleroy", "Balleroy-sur-Drôme"],
    "14500": ["Vire Normandie", "Vire"],
    "14510": ["Houlgate", "Gonneville-sur-Mer"],
    "14520": ["Port-en-Bessin-Huppain"],
    "14530": ["Luc-sur-Mer"],
    "14540": ["Bourguébus", "Grentheville", "Soliers"],
    "14550": ["Blainville-sur-Orne"],
    "14570": ["Clécy"],
    "14590": ["Moyaux"],
    "14600": ["Honfleur", "Équemauville"],
    "14610": ["Thaon", "Bény-sur-Mer"],
    "14630": ["Cagny", "Frénouville"],
    "14640": ["Villers-sur-Mer"],
    "14650": ["Carpiquet"],
    "14670": ["Troarn", "Bures-sur-Dives", "Janville", "Saint-Pair", "Saint-Samson"],
    "14680": ["Bretteville-sur-Laize", "Cintheaux"],
    "14690": ["Pont-d'Ouilly"],
    "14700": ["Falaise", "Potigny"],
    "14710": ["Trévières"],
    "14730": ["Giberville"],
    "14740": ["Thue et Mue", "Rots"],
    "14750": ["Saint-Aubin-sur-Mer"],
    "14760": ["Bretteville-sur-Odon"],
    "14780": ["Lion-sur-Mer"],
    "14790": ["Verson", "Fontaine-Étoupefour", "Mouen"],
    "14800": ["Deauville", "Touques", "Saint-Arnoult"],
    "14810": ["Merville-Franceville-Plage"],
    "14840": ["Démouville", "Cuverville"],
    "14860": ["Ranville", "Bavent", "Amfreville"],
    "14880": ["Hermanville-sur-Mer", "Colleville-Montgomery"],
    "14910": ["Blonville-sur-Mer", "Benerville-sur-Mer"],
    "14920": ["Mathieu"],
    "14930": ["Maltot", "Éterville"],
    "14970": ["Bénouville"]
  };
  const postalCommunesCache = new Map();
  const communePostalCache = new Map();
  const inflightPostal = new Map();
  const addrSuggestCache = new Map();

  // Alimentation initiale de l'index inversé commune -> code postal (pour le département actif ou graine 14)
  (function initCpReverse(){
    for (const [cp, names] of Object.entries(LOCAL_CP_SEED)) {
      for (const n of names) {
        const k = geoNorm(n);
        if (!communePostalCache.has(k)) communePostalCache.set(k, cp);
      }
    }
    if (typeof COMMUNES !== "undefined" && typeof DEPT_EXTRA !== "undefined" && DEPT_EXTRA && DEPT_EXTRA.codesPostaux) {
      for (const [comm, cp] of Object.entries(DEPT_EXTRA.codesPostaux)) {
        const k = geoNorm(comm);
        if (/^\d{5}$/.test(String(cp || ""))) communePostalCache.set(k, String(cp));
      }
    }
  })();

  function registerPostalMapping(cp, names){
    const cleanCp = String(cp || "").replace(/\D/g, "").slice(0, 5);
    if (!/^\d{5}$/.test(cleanCp) || !Array.isArray(names)) return;
    for (const item of names) {
      const nm = typeof item === "string" ? item : (item && item.name);
      if (!nm) continue;
      const k = geoNorm(nm);
      if (k && !communePostalCache.has(k)) communePostalCache.set(k, cleanCp);
    }
  }

  function lookupPostalCodeSync(commune){
    const k = geoNorm(commune);
    if (!k) return "";
    if (communePostalCache.has(k)) return communePostalCache.get(k);
    if (typeof DEPT_EXTRA !== "undefined" && DEPT_EXTRA && DEPT_EXTRA.codesPostaux) {
      if (DEPT_EXTRA.codesPostaux[commune]) return String(DEPT_EXTRA.codesPostaux[commune]);
      const matchKey = Object.keys(DEPT_EXTRA.codesPostaux).find(cn => geoNorm(cn) === k);
      if (matchKey) return String(DEPT_EXTRA.codesPostaux[matchKey]);
    }
    return "";
  }

  function findDeptCommuneKey(name){
    if (typeof COMMUNES === "undefined" || !name) return "";
    if (COMMUNES[name]) return name;
    const tn = geoNorm(name);
    if (!tn) return "";
    return Object.keys(COMMUNES).find(c => geoNorm(c) === tn) || "";
  }

  function sortPostalCommunes(list, cp){
    const deptPrefix = String(cp || "").slice(0, 2);
    const activeDept = (typeof CURRENT_DEPT_CODE !== "undefined" && CURRENT_DEPT_CODE) ? String(CURRENT_DEPT_CODE) : "14";
    return (list || []).slice().sort((a, b) => {
      if (deptPrefix === activeDept && a.inDept !== b.inDept) return a.inDept ? -1 : 1;
      return String(a.name || "").localeCompare(String(b.name || ""), "fr");
    });
  }

  async function lookupCommunesByPostalCode(cp){
    const cleanCp = String(cp || "").replace(/\D/g, "").slice(0, 5);
    if (!/^\d{5}$/.test(cleanCp)) return [];

    if (typeof window !== "undefined" && typeof window._mockPostalLookup === "function") {
      try {
        const mocked = await window._mockPostalLookup(cleanCp);
        if (Array.isArray(mocked)) {
          const normList = mocked.map(item => {
            const rawName = typeof item === "string" ? item : (item.name || item.nom || "");
            const matchedKey = findDeptCommuneKey(rawName);
            const name = matchedKey || rawName;
            const pos = (item && Array.isArray(item.pos)) ? item.pos.slice() : ((matchedKey && typeof COMMUNES !== "undefined" && COMMUNES[matchedKey]) ? COMMUNES[matchedKey].slice() : null);
            return { name, postalCode: cleanCp, pos, inDept: !!matchedKey };
          }).filter(x => x.name);
          registerPostalMapping(cleanCp, normList);
          return sortPostalCommunes(normList, cleanCp);
        }
      } catch (e) {}
    }

    if (postalCommunesCache.has(cleanCp)) return postalCommunesCache.get(cleanCp);
    if (inflightPostal.has("cp:" + cleanCp)) return inflightPostal.get("cp:" + cleanCp);

    const task = (async () => {
      const merged = [];
      const seen = new Set();
      const addEntry = (rawName, pos) => {
        const cleanRaw = String(rawName || "").trim();
        if (!cleanRaw) return;
        const matchedKey = findDeptCommuneKey(cleanRaw);
        const name = matchedKey || cleanRaw;
        const nk = geoNorm(name);
        if (seen.has(nk)) return;
        seen.add(nk);
        const finalPos = (Array.isArray(pos) && pos.length === 2 && Number.isFinite(pos[0]) && Number.isFinite(pos[1]))
          ? pos.slice()
          : ((matchedKey && typeof COMMUNES !== "undefined" && COMMUNES[matchedKey]) ? COMMUNES[matchedKey].slice() : null);
        merged.push({ name, postalCode: cleanCp, pos: finalPos, inDept: !!matchedKey });
      };

      let fetched = false;
      if (canUseServerGeo()) {
        try {
          const j = await fetchJsonAbort("/api/postal-communes?cp=" + encodeURIComponent(cleanCp), 4200);
          if (j && Array.isArray(j.communes) && j.communes.length) {
            j.communes.forEach(c => addEntry(c.name, c.pos));
            fetched = true;
          }
        } catch (e) {
          if (e && /404/.test(String(e.message || ""))) markServerGeoDown();
        }
      }
      if (!fetched) {
        try {
          const arr = await fetchJsonAbort("https://geo.api.gouv.fr/communes?codePostal=" + encodeURIComponent(cleanCp) + "&fields=nom,code,codesPostaux,centre&format=json&geometry=centre", 4200);
          if (Array.isArray(arr) && arr.length) {
            arr.forEach(c => {
              const coords = c.centre && Array.isArray(c.centre.coordinates) ? c.centre.coordinates : null;
              addEntry(c.nom, coords && coords.length >= 2 ? [coords[1], coords[0]] : null);
            });
            fetched = true;
          }
        } catch (e) {}
      }
      if (!merged.length) {
        try {
          const jBan = await fetchJsonAbort("https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(cleanCp) + "&postcode=" + encodeURIComponent(cleanCp) + "&type=municipality&limit=20", 4000);
          for (const f of (jBan && jBan.features) || []) {
            const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
            addEntry(pr.city || pr.name, (Array.isArray(coords) && coords.length >= 2) ? [coords[1], coords[0]] : null);
          }
        } catch (e) {}
      }
      // Secours local hors-ligne
      if (!merged.length && LOCAL_CP_SEED[cleanCp]) {
        LOCAL_CP_SEED[cleanCp].forEach(n => addEntry(n, null));
      }
      if (typeof DEPT_EXTRA !== "undefined" && DEPT_EXTRA && DEPT_EXTRA.codesPostaux) {
        for (const [nm, ccp] of Object.entries(DEPT_EXTRA.codesPostaux)) {
          if (String(ccp) === cleanCp) addEntry(nm, null);
        }
      }

      const sorted = sortPostalCommunes(merged, cleanCp);
      registerPostalMapping(cleanCp, sorted);
      lruSet(postalCommunesCache, MAX_COMMUNE_CACHE, cleanCp, sorted);
      return sorted;
    })().finally(() => inflightPostal.delete("cp:" + cleanCp));

    inflightPostal.set("cp:" + cleanCp, task);
    return task;
  }

  async function lookupPostalCodeForCommune(commune, biasPos){
    const comm = String(commune || "").trim();
    const k = geoNorm(comm);
    if (!k || k.length < 2) return null;
    const syncCp = lookupPostalCodeSync(comm);
    if (syncCp) return { commune: comm, postalCode: syncCp, postalCodes: [syncCp] };
    if (inflightPostal.has("ccp:" + k)) return inflightPostal.get("ccp:" + k);

    const task = (async () => {
      const pos = Array.isArray(biasPos) && biasPos.length === 2 ? biasPos : ((typeof COMMUNES !== "undefined" && COMMUNES[comm]) || null);
      let res = null;
      if (canUseServerGeo()) {
        try {
          const u = "/api/commune-cp?commune=" + encodeURIComponent(comm)
            + (pos ? `&lat=${pos[0].toFixed(5)}&lon=${pos[1].toFixed(5)}` : "");
          const j = await fetchJsonAbort(u, 3800);
          if (j && j.postalCode) res = j;
        } catch (e) {}
      }
      if (!res) {
        try {
          const arr = await fetchJsonAbort("https://geo.api.gouv.fr/communes?nom=" + encodeURIComponent(comm) + "&boost=population&limit=6&fields=nom,codesPostaux,centre", 3800);
          if (Array.isArray(arr)) {
            let bestSc = -1e9;
            for (const c of arr) {
              const cps = Array.isArray(c.codesPostaux) ? c.codesPostaux.filter(x => /^\d{5}$/.test(x)) : [];
              if (!cps.length) continue;
              const coords = c.centre && Array.isArray(c.centre.coordinates) ? c.centre.coordinates : null;
              const cpPos = (coords && coords.length >= 2) ? [coords[1], coords[0]] : null;
              const d = (pos && cpPos) ? geoKm(pos, cpPos) : 0;
              if (pos && cpPos && d > 35) continue;
              let sc = geoNorm(c.nom) === k ? 100 : (geoNorm(c.nom).startsWith(k) ? 60 : 20);
              sc -= d * 3;
              if (sc > bestSc) {
                bestSc = sc;
                res = { commune: c.nom, postalCode: cps[0], postalCodes: cps };
              }
            }
          }
        } catch (e) {}
      }
      if (res && res.postalCode) {
        communePostalCache.set(k, res.postalCode);
      }
      return res;
    })().finally(() => inflightPostal.delete("ccp:" + k));

    inflightPostal.set("ccp:" + k, task);
    return task;
  }

  const STREET_STOPWORDS_GEO = new Set([
    "rue","r","avenue","av","boulevard","bd","blvd","chemin","chem","ch",
    "impasse","imp","route","rte","allee","allees","place","pl","cours",
    "quai","passage","pass","square","sq","sentier","voie","cite",
    "lotissement","lot","residence","res","hameau","ham","lieudit","lieu","dit",
    "faubourg","fg","de","du","des","d","la","le","les","l","a","au","aux","en","et","sur","sous"
  ]);

  function extractCoreStreetTokensGeo(raw){
    const toks = geoNorm(raw).split(" ").filter(Boolean);
    const nonStop = toks.filter(w => !STREET_STOPWORDS_GEO.has(w));
    const core = nonStop.filter((w, i) => w.length >= 2 || (nonStop.length === 1 && i === 0));
    return { allTokens: toks, coreTokens: core };
  }

  async function suggestAddresses(opts){
    const streetNum = String((opts && opts.streetNum) || "").trim();
    const streetName = String((opts && opts.streetName) || "").trim();
    const qRaw = String((opts && opts.q) || composeFrenchAddress(streetNum, streetName)).trim();
    const commune = String((opts && opts.commune) || "").trim();
    const cp = /^\d{5}$/.test(String((opts && opts.postalCode) || "").trim()) ? String(opts.postalCode).trim() : "";
    const biasPos = (opts && Array.isArray(opts.biasPos) && opts.biasPos.length === 2)
      ? opts.biasPos
      : ((commune && typeof COMMUNES !== "undefined" && COMMUNES[commune]) ? COMMUNES[commune] : null);
    const limit = Math.min(12, Math.max(4, +(opts && opts.limit) || 8));

    const searchStreet = streetName || qRaw;
    if (searchStreet.length < 2 && qRaw.length < 2) return [];

    const out = [];
    const seen = new Set();
    const pushSug = (item) => {
      if (!item || !item.streetName) return;
      const resolvedComm = findDeptCommuneKey(item.commune) || item.commune || commune || "";
      const normItem = {
        label: item.label || [item.streetNum, item.streetName, item.postalCode || cp, resolvedComm].filter(Boolean).join(" "),
        streetNum: item.streetNum != null ? String(item.streetNum).trim() : "",
        streetName: String(item.streetName).trim(),
        postalCode: item.postalCode ? String(item.postalCode).trim() : cp,
        commune: resolvedComm,
        type: item.type || (item.streetNum ? "housenumber" : "street"),
        pos: Array.isArray(item.pos) && item.pos.length === 2 ? item.pos.slice() : (biasPos ? biasPos.slice() : null),
        source: item.source || "local",
        isPoi: !!item.isPoi
      };
      const dk = `${geoNorm(normItem.streetNum)}|${geoNorm(normItem.streetName)}|${normItem.postalCode}|${geoNorm(normItem.commune)}`;
      if (seen.has(dk)) return;
      seen.add(dk);
      out.push(normItem);
    };

    const qNorm = geoNorm(searchStreet);
    const qWords = geoTokens(searchStreet);
    const { allTokens: qAllWords, coreTokens: qCoreWords } = extractCoreStreetTokensGeo(searchStreet);
    const commNorm = geoNorm(commune);
    const matchesQuery = text => {
      const tn = geoNorm(text);
      if (!tn || !qNorm) return 0;
      const tWords = tn.split(" ").filter(Boolean);
      if (qCoreWords.length > 0) {
        const hits = qCoreWords.filter(cw => tWords.some(tw => tw.startsWith(cw) || (cw.length >= 4 && tw.includes(cw)) || (cw.length >= 5 && cw.endsWith("s") && tw.startsWith(cw.slice(0, -1))))).length;
        if (hits === 0) return 0;
        if (tn.startsWith(qNorm)) return 4;
        if (hits === qCoreWords.length && qAllWords.every(w => tWords.some(tw => tw.startsWith(w)))) return 3;
        if (hits === qCoreWords.length) return 2;
        return 1;
      }
      if (tn.startsWith(qNorm)) return 3;
      if (qWords.length && qWords.every(w => tWords.some(tw => tw.startsWith(w)))) return 2;
      if (tn.includes(qNorm)) return 1;
      return 0;
    };

    // 0. Hook de test déterministe éventuel
    if (typeof window !== "undefined" && typeof window._mockAddressSuggest === "function") {
      try {
        const ms = await window._mockAddressSuggest({ q: qRaw, streetNum, streetName: searchStreet, commune, postalCode: cp, biasPos });
        if (Array.isArray(ms)) ms.forEach(pushSug);
        return out.slice(0, limit);
      } catch (e) {}
    }

    // 1. Suggestions locales instantanées depuis les rues / POI réels en cache de la commune
    const localCands = [];
    const feats = commune ? getCachedCommuneFeatures(commune) : null;
    if (feats && Array.isArray(feats.streets)) {
      for (const st of feats.streets) {
        const sc = matchesQuery(st.name);
        if (sc > 0) {
          localCands.push({
            sc: sc * 100,
            streetNum,
            streetName: st.name,
            postalCode: st.postalCode || cp || lookupPostalCodeSync(commune),
            commune,
            type: streetNum ? "housenumber" : "street",
            pos: st.pos,
            source: "osm-cache"
          });
        }
      }
    }
    if (feats && Array.isArray(feats.pois)) {
      for (const poi of feats.pois) {
        const sc = Math.max(matchesQuery(poi.name), matchesQuery(poi.street || ""));
        if (sc > 0) {
          localCands.push({
            sc: sc * 95,
            streetNum: poi.housenumber || streetNum || "",
            streetName: poi.street || poi.name,
            label: `${poi.name}${poi.street ? " (" + poi.street + ")" : ""} · ${commune}`,
            postalCode: cp || lookupPostalCodeSync(commune),
            commune,
            type: "poi",
            isPoi: true,
            pos: poi.pos,
            source: "osm-poi"
          });
        }
      }
    }
    localCands.sort((a, b) => b.sc - a.sc);

    // 2. Recherche auto-complétion en ligne (proxy serveur ou BAN directe data.geopf.fr)
    const cacheKey = `${geoNorm(qRaw)}|${geoNorm(commune)}|${cp}|${biasPos ? biasPos[0].toFixed(2) + "," + biasPos[1].toFixed(2) : ""}`;
    let remote = addrSuggestCache.get(cacheKey);
    let networkResponded = !!remote;
    if (!remote) {
      remote = [];
      let gotRemote = false;
      if (canUseServerGeo()) {
        try {
          const u = "/api/address-suggest?q=" + encodeURIComponent(qRaw)
            + (streetNum ? "&num=" + encodeURIComponent(streetNum) : "")
            + (searchStreet ? "&street=" + encodeURIComponent(searchStreet) : "")
            + (commune ? "&commune=" + encodeURIComponent(commune) : "")
            + (cp ? "&cp=" + encodeURIComponent(cp) : "")
            + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "")
            + "&limit=" + limit;
          const j = await fetchJsonAbort(u, 3800);
          if (j && Array.isArray(j.suggestions)) {
            remote = j.suggestions;
            gotRemote = true;
            networkResponded = true;
          }
        } catch (e) {
          if (e && /404/.test(String(e.message || ""))) markServerGeoDown();
        }
      }
      if (!gotRemote) {
        const banLimit = Math.min(24, Math.max(limit * 2, 16));
        const parseBanJson = (jBan, bucket) => {
          for (const f of (jBan && jBan.features) || []) {
            const pr = f.properties || {}, coords = f.geometry && f.geometry.coordinates;
            if (!Array.isArray(coords) || coords.length < 2 || pr.type === "municipality") continue;
            const pos = [+coords[1].toFixed(6), +coords[0].toFixed(6)];
            const sp = splitFrenchAddress(pr.name || "");
            const stName = pr.street || sp.streetName || pr.name || "";
            const stComm = pr.city || commune || "";
            if (biasPos && commNorm && geoNorm(stComm) !== commNorm && geoKm(biasPos, pos) > 25) continue;
            if (!matchesQuery(stName) && !matchesQuery(pr.label || "")) continue;
            bucket.push({
              label: pr.label || pr.name || "",
              streetNum: pr.housenumber || sp.streetNum || (pr.type === "street" ? streetNum : ""),
              streetName: stName,
              postalCode: pr.postcode || cp || "",
              commune: stComm,
              type: pr.type || "street",
              pos,
              source: "ban"
            });
          }
        };
        const runBanDirect = async (termQ, withCp) => {
          const sq = commune && !geoNorm(termQ).includes(geoNorm(commune)) ? `${termQ} ${commune}` : termQ;
          const uBan = "https://data.geopf.fr/geocodage/search?q=" + encodeURIComponent(sq)
            + "&index=address&autocomplete=1&limit=" + banLimit
            + (withCp && cp ? "&postcode=" + encodeURIComponent(cp) : "")
            + (biasPos ? `&lat=${biasPos[0].toFixed(5)}&lon=${biasPos[1].toFixed(5)}` : "");
          return await fetchJsonAbort(uBan, 3800);
        };
        try {
          let jBan = await runBanDirect(qRaw, true);
          networkResponded = true;
          if (cp && (!jBan || !Array.isArray(jBan.features) || !jBan.features.length)) {
            jBan = await runBanDirect(qRaw, false);
          }
          parseBanJson(jBan, remote);
          if (!remote.length && qCoreWords.length > 0) {
            const coreQ = qCoreWords.join(" ").trim();
            if (coreQ && geoNorm(coreQ) !== geoNorm(qRaw)) {
              let jBan2 = await runBanDirect(coreQ, true);
              if (cp && (!jBan2 || !Array.isArray(jBan2.features) || !jBan2.features.length)) {
                jBan2 = await runBanDirect(coreQ, false);
              }
              parseBanJson(jBan2, remote);
            }
          }
        } catch (e) {}
      }
      if (remote.length) lruSet(addrSuggestCache, MAX_GEO_CACHE, cacheKey, remote);
    }

    // Prioriser les résultats réels BAN filtrés sur les mots distinctifs puis compléter avec OSM / DEPT_EXTRA
    for (const r of remote) {
      const mSc = Math.max(matchesQuery(r.streetName), r.isPoi ? matchesQuery(r.label || "") : matchesQuery(r.streetName || r.label || ""));
      if (mSc <= 0) continue;
      const effectiveNum = r.streetNum || streetNum || "";
      pushSug(Object.assign({}, r, { streetNum: effectiveNum }));
    }
    for (const lc of localCands) pushSug(lc);

    // Secours hors-ligne : DEPT_EXTRA toujours vérifié ; RUES génériques uniquement si aucun service en ligne n'a répondu
    if (!out.length) {
      const deptList = (commune && typeof DEPT_EXTRA !== "undefined" && DEPT_EXTRA && DEPT_EXTRA.rues && Array.isArray(DEPT_EXTRA.rues[commune]))
        ? DEPT_EXTRA.rues[commune]
        : null;
      const fallbackPool = deptList || (!networkResponded && typeof RUES !== "undefined" && Array.isArray(RUES) ? RUES : []);
      for (const st of fallbackPool) {
        if (matchesQuery(st) > 0) {
          pushSug({
            streetNum,
            streetName: st,
            postalCode: cp || lookupPostalCodeSync(commune),
            commune,
            type: streetNum ? "housenumber" : "street",
            pos: biasPos,
            source: deptList ? "dept-local" : "fallback"
          });
          if (out.length >= limit) break;
        }
      }
    }

    return out.slice(0, limit);
  }

  window.geoNorm = geoNorm;
  window.extractNamedPoiFromLandmark = extractNamedPoiFromLandmark;
  window.formatPoiLandmark = formatPoiLandmark;
  window.geocodeQuery = geocodeQuery;
  window.resolveLocationCoords = resolveLocationCoords;
  window.prefetchCommuneFeatures = prefetchCommuneFeatures;
  window.getCachedCommuneFeatures = getCachedCommuneFeatures;
  window.pickGroundedLocationFromFeatures = pickGroundedLocationFromFeatures;
  window.groundCallLocation = groundCallLocation;
  window.BUILDING_TYPES = BUILDING_TYPES;
  window.MULTI_FLOOR_BUILDING_TYPES = MULTI_FLOOR_BUILDING_TYPES;
  window.isMultiFloorBuildingType = isMultiFloorBuildingType;
  window.buildingTypeLabel = buildingTypeLabel;
  window.splitFrenchAddress = splitFrenchAddress;
  window.composeFrenchAddress = composeFrenchAddress;
  window.lookupCommunesByPostalCode = lookupCommunesByPostalCode;
  window.lookupPostalCodeForCommune = lookupPostalCodeForCommune;
  window.lookupPostalCodeSync = lookupPostalCodeSync;
  window.suggestAddresses = suggestAddresses;
})();
