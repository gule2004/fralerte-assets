// Carte OpenStreetMap (Leaflet) : Interventions, Bâtiments, Engins, Hôpitaux réels, Suivi en temps réel & Filtres
let map = null, focusKey = "";
const BOUNDS = (typeof DEPT_EXTRA !== "undefined" && DEPT_EXTRA.bounds) ? DEPT_EXTRA.bounds : [[48.75, -1.16], [49.43, 0.45]];

// Groupes de calques Leaflet pour filtrage dynamique
const lg = {
  fireSt: null,      // Casernes SDIS (CSP / CIS)
  hosp: null,        // Hôpitaux et cliniques (28 sites)
  police: null,      // Commissariats et Brigades Gendarmerie
  justice: null,     // Tribunaux Judiciaires et Prisons
  services: null,    // Services publics (DIRNO, ENEDIS, GAZ, EAU)
  activeUnits: null, // Véhicules engagés / en mouvement avec tracés
  idleUnits: null,   // Véhicules disponibles en caserne (statut 2)
  ints: null,        // Interventions en cours
  crises: null       // Plans préfectoraux & Cellule de Crise COD
};

// État des filtres de carte (activé/désactivé)
const mapFilters = {
  fire: true,
  hosp: true,
  police: true,
  justice: true,
  services: true,
  activeUnits: true,
  ints: true,
  idleUnits: false   // Décoché par défaut pour la lisibilité, activable d'un clic
};

// Registres des marqueurs et signatures pour mises à jour différentielles (sans clearLayers)
const hospMarkers = {};
const stationMarkers = {};
const intMarkers = {};
const unitMarkers = {};
const unitRouteLayers = {};
const droneFlightMarkers = {};
const droneLinkLines = {};
const intMarkerMeta = {};
const unitMarkerMeta = {};
let lastToolbarSig = "";
let lastIdleUnitsSig = "";
let lastMapToolsSig = "";
let pulseCircle = null;

let isFlyAnimating = false;
let flyAnimTimer = null;
let focusPopupTimer = null;

function stopUnitFollow(opts){
  const o = opts || {};
  if (flyAnimTimer) { clearTimeout(flyAnimTimer); flyAnimTimer = null; }
  if (focusPopupTimer) { clearTimeout(focusPopupTimer); focusPopupTimer = null; }
  isFlyAnimating = false;
  const prevUnitId = (typeof focus !== "undefined" && focus && focus.t === "u") ? focus.id : null;
  if (typeof focus !== "undefined") focus = null;
  focusKey = "full";
  const m = (typeof window !== "undefined" && window.map) || (typeof map !== "undefined" ? map : null);
  if (m) {
    if (o.stopAnim !== false) {
      try { if (typeof m.stop === "function") m.stop(); } catch (e) {}
    }
    if (o.closePopup) {
      if (prevUnitId != null && unitMarkers[prevUnitId] && typeof unitMarkers[prevUnitId].closePopup === "function") {
        try { unitMarkers[prevUnitId].closePopup(); } catch (e) {}
      } else if (typeof m.closePopup === "function") {
        try { m.closePopup(); } catch (e) {}
      }
    }
  }
}
if (typeof window !== "undefined") window.stopUnitFollow = stopUnitFollow;

function resizeMap(){
  try {
    window.scrollTo(0, 0);
    if(document.body.scrollTop) document.body.scrollTop = 0;
    if(document.documentElement.scrollTop) document.documentElement.scrollTop = 0;
    const m = window.map || (typeof map !== "undefined" ? map : null);
    if(m && typeof m.invalidateSize === "function"){
      m.invalidateSize(false);
    }
  } catch(e) {}
}
window.resizeMap = resizeMap;

function initMap(){
  try {
    if(!window.L) return;
    const el = document.getElementById("map");
    if(!el) return;

    map = L.map("map", {
      zoomControl: true,
      attributionControl: true
    }).setView((window.DEPT && DEPT.centre_carte) || [49.1829, -0.3707], 10);
    window.map = map;

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "© OpenStreetMap contributors · SDIS 14"
    }).addTo(map);

    // Réinitialisation des caches différentiels pour une nouvelle carte
    for (const k in hospMarkers) delete hospMarkers[k];
    for (const k in stationMarkers) delete stationMarkers[k];
    for (const k in intMarkers) delete intMarkers[k];
    for (const k in unitMarkers) delete unitMarkers[k];
    for (const k in unitRouteLayers) delete unitRouteLayers[k];
    for (const k in droneFlightMarkers) delete droneFlightMarkers[k];
    for (const k in droneLinkLines) delete droneLinkLines[k];
    for (const k in intMarkerMeta) delete intMarkerMeta[k];
    for (const k in unitMarkerMeta) delete unitMarkerMeta[k];
    pulseCircle = null;
    if (window._fr112PulseAnimInterval) {
      clearInterval(window._fr112PulseAnimInterval);
      window._fr112PulseAnimInterval = null;
    }
    lastToolbarSig = "";
    lastIdleUnitsSig = "";
    lastMapToolsSig = "";
    if (window._fr112CriseLayers && typeof window._fr112CriseLayers.clear === "function") window._fr112CriseLayers.clear();

    // Initialisation des LayerGroups
    lg.fireSt = L.layerGroup().addTo(map);
    lg.hosp = L.layerGroup().addTo(map);
    lg.police = L.layerGroup().addTo(map);
    lg.justice = L.layerGroup().addTo(map);
    lg.services = L.layerGroup().addTo(map);
    lg.activeUnits = L.layerGroup().addTo(map);
    lg.idleUnits = L.layerGroup().addTo(map);
    lg.ints = L.layerGroup().addTo(map);
    lg.crises = L.layerGroup().addTo(map);

    map.on("dragstart", () => {
      if(focus && focus.t === "u"){
        stopUnitFollow({ closePopup: false, stopAnim: false });
        if(typeof draw === "function") draw();
      }
    });
    // Le zoom (molette, boutons +/-) ne coupe plus le suivi de l'engin : la carte reste centrée sur lui
    // au nouveau niveau de zoom. Seul un glisser-déposer de la carte (ou le bouton ✖) arrête le suivi.
    setTimeout(resizeMap, 100);
    setTimeout(resizeMap, 300);
    window.addEventListener("resize", resizeMap);

    // Construction de la barre de filtres interactive
    setupMapFilterControls();

    // Rendu des bâtiments réels (Casernes, Postes, Hôpitaux)
    renderStaticBuildings();

  } catch(e) {
    console.error("Leaflet initMap error:", e);
  }
}

function setupMapFilterControls(){
  let c = document.getElementById("mapFiltersOverlay");
  if(!c){
    c = document.createElement("div");
    c.id = "mapFiltersOverlay";
    c.className = "map-filters-overlay";
    const box = document.querySelector(".mapbox");
    if(box) box.appendChild(c);
  }
  updateFilterToolbarHTML();
}

function updateFilterToolbarHTML(){
  const c = document.getElementById("mapFiltersOverlay");
  if(!c) return;

  const cntFire = (typeof ALL_STATIONS !== "undefined") ? ALL_STATIONS.filter(s => s.cat === "fire").length : 0;
  const cntHosp = (typeof HOSPITALS !== "undefined") ? HOSPITALS.length : 28;
  const cntPol = (typeof ALL_STATIONS !== "undefined") ? ALL_STATIONS.filter(s => s.cat === "police").length : 0;
  const cntJustice = ((typeof getCourts === "function") ? getCourts().length : 0) + ((typeof getPrisons === "function") ? getPrisons().length : 0);
  const cntSrv = (typeof ALL_STATIONS !== "undefined") ? ALL_STATIONS.filter(s => s.cat === "services").length : 0;
  const cntInts = (G && Array.isArray(G.ints)) ? G.ints.filter(i => !i.closed).length : 0;
  const cntActiveU = (G && Array.isArray(G.units)) ? G.units.filter(u => u.status !== 2).length : 0;
  const cntIdleU = (G && Array.isArray(G.units)) ? G.units.filter(u => u.status === 2).length : 0;

  if (!c.dataset.bound) {
    c.dataset.bound = "1";
    c.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest("[data-mf]") : null;
      if (!btn) return;
      e.stopPropagation();
      const k = btn.getAttribute("data-mf");
      if (k in mapFilters) {
        mapFilters[k] = !mapFilters[k];
        applyLayerVisibility();
        updateFilterToolbarHTML();
        drawMap();
      }
    });
  }

  const sig = `${cntFire}|${cntHosp}|${cntPol}|${cntJustice}|${cntSrv}|${cntInts}|${cntActiveU}|${cntIdleU}|${mapFilters.fire?1:0}${mapFilters.hosp?1:0}${mapFilters.police?1:0}${mapFilters.justice?1:0}${mapFilters.services?1:0}${mapFilters.ints?1:0}${mapFilters.activeUnits?1:0}${mapFilters.idleUnits?1:0}`;
  if (sig === lastToolbarSig && c.childElementCount > 0) return;
  lastToolbarSig = sig;

  c.innerHTML = `
    <button class="mf-chip ${mapFilters.fire?'active':''}" data-mf="fire" title="Afficher/masquer les casernes de pompiers">
      <span>🚒</span> SDIS 14 <b class="mf-badge">${cntFire}</b>
    </button>
    <button class="mf-chip ${mapFilters.hosp?'active':''}" data-mf="hosp" title="Afficher/masquer les 28 hôpitaux et cliniques">
      <span>🏥</span> Hôpitaux <b class="mf-badge">${cntHosp}</b>
    </button>
    <button class="mf-chip ${mapFilters.police?'active':''}" data-mf="police" title="Afficher/masquer Police Nationale, Police Municipale et Gendarmerie">
      <span>🚓</span> Forces de l'ordre <b class="mf-badge">${cntPol}</b>
    </button>
    <button class="mf-chip ${mapFilters.justice?'active':''}" data-mf="justice" title="Afficher/masquer les Tribunaux Judiciaires et Prisons">
      <span>⚖️</span> Tribunaux & Prisons <b class="mf-badge">${cntJustice}</b>
    </button>
    <button class="mf-chip ${mapFilters.services?'active':''}" data-mf="services" title="Afficher/masquer DIRNO, ENEDIS, GAZ, EAU">
      <span>🛠️</span> Services Publics <b class="mf-badge">${cntSrv}</b>
    </button>
    <button class="mf-chip ${mapFilters.ints?'active':''}" data-mf="ints" title="Afficher/masquer les interventions actives">
      <span>🚨</span> Interventions <b class="mf-badge">${cntInts}</b>
    </button>
    <button class="mf-chip ${mapFilters.activeUnits?'active':''}" data-mf="activeUnits" title="Afficher/masquer les engins engagés en direct">
      <span>🚑</span> En mission <b class="mf-badge">${cntActiveU}</b>
    </button>
    <button class="mf-chip highlight ${mapFilters.idleUnits?'active':''}" data-mf="idleUnits" title="Afficher/masquer tous les véhicules disponibles au repos dans leur caserne">
      <span>📍</span> Véhicules dispo <b class="mf-badge">${cntIdleU}</b>
    </button>
  `;
}

function applyLayerVisibility(){
  if(!map) return;
  if(lg.fireSt) (mapFilters.fire ? lg.fireSt.addTo(map) : map.removeLayer(lg.fireSt));
  if(lg.hosp) (mapFilters.hosp ? lg.hosp.addTo(map) : map.removeLayer(lg.hosp));
  if(lg.police) (mapFilters.police ? lg.police.addTo(map) : map.removeLayer(lg.police));
  if(lg.justice) (mapFilters.justice ? lg.justice.addTo(map) : map.removeLayer(lg.justice));
  if(lg.services) (mapFilters.services ? lg.services.addTo(map) : map.removeLayer(lg.services));
  if(lg.activeUnits) (mapFilters.activeUnits ? lg.activeUnits.addTo(map) : map.removeLayer(lg.activeUnits));
  if(lg.idleUnits) (mapFilters.idleUnits ? lg.idleUnits.addTo(map) : map.removeLayer(lg.idleUnits));
  if(lg.ints) (mapFilters.ints ? lg.ints.addTo(map) : map.removeLayer(lg.ints));
}

function renderStaticBuildings(){
  if(!map) return;
  for (const k in stationMarkers) delete stationMarkers[k];
  for (const k in hospMarkers) delete hospMarkers[k];
  lg.fireSt.clearLayers();
  lg.hosp.clearLayers();
  if(lg.justice) lg.justice.clearLayers();
  lg.police.clearLayers();
  lg.services.clearLayers();

  // 1. Casernes et bâtiments partenaires
  if(Array.isArray(ALL_STATIONS)){
    ALL_STATIONS.forEach(st => {
      if(!st.pos || !Array.isArray(st.pos) || isNaN(st.pos[0]) || isNaN(st.pos[1])) return;
      
      let targetLg = lg.fireSt;
      let pinClass = "pin-fire";
      let icon = "🚒";
      let catLabel = "Centre de Secours SDIS 14";

      if(st.cat === "police"){
        targetLg = lg.police;
        pinClass = (st.type === "gmar" || st.type === "bfl") ? "pin-gmar" : (st.type === "pm" ? "pin-pm" : "pin-police");
        icon = st.type === "gmar" ? "⚓" : (st.type === "bfl" ? "🚤" : (st.type === "pm" ? "🛡️" : (st.type === "police" ? "🚓" : "👮")));
        catLabel = st.type === "gmar" ? "Gendarmerie Maritime" : (st.type === "bfl" ? "Brigade Fluviale / Nautique FDO" : (st.type === "pm" ? "Police Municipale" : (st.type === "police" ? "Police Nationale" : "Gendarmerie Nationale")));
      } else if(st.type === "snsm"){
        targetLg = lg.fireSt;
        pinClass = "pin-snsm";
        icon = "🛟";
        catLabel = "Sauvetage en mer (SNSM)";
      } else if(st.type === "nautic"){
        targetLg = lg.fireSt;
        pinClass = "pin-nautic";
        icon = "⚓";
        catLabel = "Base Maritime / Nautique SDIS · POLMAR";
      } else if(st.type === "nautic_med"){
        targetLg = lg.hosp;
        pinClass = "pin-nautic-med";
        icon = "🚤";
        catLabel = "Base Maritime / Nautique SAMU (VSM)";
      } else if(st.cat === "services"){
        targetLg = lg.services;
        pinClass = "pin-services";
        icon = st.type === "dirno" ? "🛣️" : (st.type === "dep" ? "🛞" : (st.type === "enedis" ? "⚡" : (st.type === "gaz" ? "🔥" : "💧")));
        catLabel = st.type === "dep" ? "Garage Dépannage & Remorquage" : "Service Public Partenaire";
      } else if(st.cat === "health"){
        targetLg = lg.hosp;
        pinClass = "pin-hosp";
        icon = "🚑";
        catLabel = "Base Médicale / Ambulance";
      }

      const divHtml = `<div class="map-marker-pin ${pinClass}" title="${esc(st.name)}">${icon}</div>`;
      const mIcon = L.divIcon({ className: "custom-pin-wrap", html: divHtml, iconSize: [26, 26], iconAnchor: [13, 13] });

      const marker = L.marker(st.pos, { icon: mIcon }).addTo(targetLg);
      marker.bindTooltip(`<b>${esc(st.name)}</b><br><small>${esc(st.city)}</small>`, { direction: "top", offset: [0, -12], className: "tt" });

      marker.on("click", () => {
        if (typeof openMapInspector === "function") openMapInspector("station", st.id || st.rawId || st.name);
      });

      stationMarkers[st.id] = marker;
      if(st.rawId) stationMarkers[st.rawId] = marker;
    });
  }

  // 2. Les 28 Hôpitaux et Cliniques réels
  if(Array.isArray(HOSPITALS)){
    HOSPITALS.forEach(h => {
      if(!h.pos || !Array.isArray(h.pos) || isNaN(h.pos[0]) || isNaN(h.pos[1])) return;

      const divHtml = `<div class="map-marker-pin pin-hosp" title="${esc(h.n)}">🏥</div>`;
      const mIcon = L.divIcon({ className: "custom-pin-wrap", html: divHtml, iconSize: [28, 28], iconAnchor: [14, 14] });

      const marker = L.marker(h.pos, { icon: mIcon }).addTo(lg.hosp);
      marker.bindTooltip(() => {
        const gh = (G && Array.isArray(G.hosp)) ? G.hosp.find(x => x.id === h.id) : null;
        const cap = (gh && gh.cap) ? gh.cap : h.cap;
        const pb = gh && gh.planBlanc ? " · 🏥 PLAN BLANC" : "";
        return `<b>${esc(h.n)}</b><br><small>${esc(h.c)} · Capacité ${cap} lits${pb}</small>`;
      }, { direction: "top", offset: [0, -12], className: "tt" });

      marker.on("click", () => {
        if (typeof openMapInspector === "function") openMapInspector("hospital", h.id);
      });

      hospMarkers[h.id] = marker;
      if(h.rawId) hospMarkers[h.rawId] = marker;
    });
  }

  // Tribunaux Judiciaires et Établissements pénitentiaires / Prisons
  const justiceTarget = lg.justice || lg.police;
  if(justiceTarget && typeof getCourts === "function"){
    getCourts().forEach(c => {
      if(!c || !Array.isArray(c.pos) || !Number.isFinite(c.pos[0]) || !Number.isFinite(c.pos[1])) return;
      const mIcon = L.divIcon({
        className: "custom-pin-wrap",
        html: `<div class="map-marker-pin pin-tribunal" title="${esc(c.name)}">⚖️</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
      const marker = L.marker(c.pos, { icon: mIcon }).addTo(justiceTarget);
      marker.on("click", () => {
        if (typeof openMapInspector === "function") openMapInspector("court", c.id);
      });
    });
  }

  if(justiceTarget && typeof getPrisons === "function"){
    getPrisons().forEach(p => {
      if(!p || !Array.isArray(p.pos) || !Number.isFinite(p.pos[0]) || !Number.isFinite(p.pos[1])) return;
      const mIcon = L.divIcon({
        className: "custom-pin-wrap",
        html: `<div class="map-marker-pin pin-prison" title="${esc(p.name)}">⛓️</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
      const marker = L.marker(p.pos, { icon: mIcon }).addTo(justiceTarget);
      marker.bindTooltip(() => {
        const st = (typeof getPrisonStats === "function") ? getPrisonStats(p.id) : null;
        if (!st) return `<b>${esc(p.name)}</b><br><small>${esc(p.commune || "")}</small>`;
        const riotTxt = st.riotActive ? " · 🚨 ÉMEUTE" : "";
        return `<b>${esc(p.name)}</b><br><small>Places ${st.used}/${st.cap} (Basse ${st.usedLow}/${st.capLow} · Haute ${st.usedHigh}/${st.capHigh}) · Tension ${st.tension}%${riotTxt}</small>`;
      }, { direction: "top", offset: [0, -12], className: "tt" });
      marker.on("click", () => {
        if (typeof openMapInspector === "function") openMapInspector("prison", p.id);
      });
    });
  }

  applyLayerVisibility();
}

function drawMap(){
  try {
    if(!window.L) return;
    if(!map) initMap();
    if(!map) return;

    // Mise à jour de la barre de filtres
    updateFilterToolbarHTML();

    // 1. Interventions actives (mise à jour différentielle sans détruire les popups ouverts)
    if(lg.ints){
      const seenIntIds = new Set();
      if(Array.isArray(G.ints)){
        G.ints.filter(i => !i.closed).forEach(i => {
          const l = locOf(i);
          if(!l || !Array.isArray(l) || isNaN(l[0]) || isNaN(l[1])) return;
          const idKey = String(i.id);
          seenIntIds.add(idKey);

          const k = KW_BY_ID[i.fiche.kw];
          const motCle = k ? k.l : "Intervention en cours";
          const comm = i.fiche.commune || ((typeof DEPT !== "undefined" && DEPT && DEPT.nom) ? DEPT.nom : "Secteur");
          const addr = i.fiche.address || "";
          const landmark = i.fiche?.landmark || "";
          const uCount = i.units ? i.units.length : 0;
          const vCount = i.victims ? i.victims.length : 0;

          const isCurrent = (typeof cur !== "undefined" && cur === i.id);
          const isMotorway = !!(i.motorwaySpot || i.fiche.kw === "avp_voie_rapide" || /autoroute|a13|a84|a88|n814|rn13|d515|périph/i.test((addr) + " " + landmark));
          const isSeaPolice = ["controle_maritime", "pollution_maritime"].includes(i.fiche.kw);
          const isSea = !!(i.maritimeSpot || isSeaPolice || (i.waterSpot && i.waterSpot.type === "mer") || ["sauvetage_mer", "navire_detresse"].includes(i.fiche.kw));
          const isWater = !!(i.waterSpot || i.fiche.kw === "noyade" || isSea);
          const pinIcon = isMotorway ? "🛣️" : (isSeaPolice ? "⚓" : (isSea ? "🛟" : (isWater ? "🌊" : "🚨")));
          const ttPrefix = isMotorway ? "🛣️ " : (isWater ? "🌊 " : "");

          const iconSig = `${isCurrent?1:0}|${isMotorway?1:0}|${isWater?1:0}|${pinIcon}`;
          const ttSig = `${ttPrefix}${motCle}`;
          const popSig = `${motCle}|${comm}|${addr}|${landmark}|${uCount}|${vCount}|${i.motorwaySpot?.axis||""}|${i.maritimeSpot?.zone||""}|${i.waterSpot?.type||""}`;

          let m = intMarkers[i.id];
          let meta = intMarkerMeta[idKey];
          if (!m) {
            const divHtml = `<div class="map-marker-pin pin-int ${isCurrent ? 'pin-active-int' : ''} ${isMotorway ? 'pin-motorway' : (isWater ? 'pin-water' : '')}" title="${isMotorway ? 'Accident Voie Rapide / Autoroute' : (isSea ? 'Intervention Maritime / Au large' : 'Intervention')} #${String(i.id).slice(-3)}">${pinIcon}</div>`;
            const mIcon = L.divIcon({ className: "custom-pin-wrap", html: divHtml, iconSize: [32, 32], iconAnchor: [16, 16] });
            m = L.marker(l, { icon: mIcon }).addTo(lg.ints)
              .bindTooltip(`<b>#${String(i.id).slice(-3)}</b> · ${ttPrefix}${esc(motCle)}`, { permanent: true, direction: "right", className: "tt" })
              .on("click", () => {
                if (typeof openMapInspector === "function") openMapInspector("int", i.id);
              });
            intMarkers[i.id] = m;
            meta = { lat: l[0], lon: l[1], iconSig, ttSig, popSig: "" };
            intMarkerMeta[idKey] = meta;
          } else {
            if (Math.abs(meta.lat - l[0]) > 1e-6 || Math.abs(meta.lon - l[1]) > 1e-6) {
              m.setLatLng(l);
              meta.lat = l[0]; meta.lon = l[1];
            }
            if (meta.iconSig !== iconSig) {
              const divHtml = `<div class="map-marker-pin pin-int ${isCurrent ? 'pin-active-int' : ''} ${isMotorway ? 'pin-motorway' : (isWater ? 'pin-water' : '')}" title="${isMotorway ? 'Accident Voie Rapide / Autoroute' : (isSea ? 'Intervention Maritime / Au large' : 'Intervention')} #${String(i.id).slice(-3)}">${pinIcon}</div>`;
              m.setIcon(L.divIcon({ className: "custom-pin-wrap", html: divHtml, iconSize: [32, 32], iconAnchor: [16, 16] }));
              meta.iconSig = iconSig;
            }
            if (meta.ttSig !== ttSig) {
              if (typeof m.setTooltipContent === "function") m.setTooltipContent(`<b>#${String(i.id).slice(-3)}</b> · ${ttPrefix}${esc(motCle)}`);
              meta.ttSig = ttSig;
            }
          }
        });
      }
      for (const k of Object.keys(intMarkers)) {
        if (!seenIntIds.has(String(k))) {
          try { lg.ints.removeLayer(intMarkers[k]); } catch (e) {}
          delete intMarkers[k];
          delete intMarkerMeta[String(k)];
        }
      }
    }

    // 2. Véhicules en mission / actifs (mise à jour différentielle + réutilisation des polylignes)
    if(lg.activeUnits){
      const seenUnitIds = new Set();
      const seenDroneIds = new Set();
      if(Array.isArray(G.units)){
        const activeUnitsList = G.units.filter(u => u.status !== 2);

        // Détection des véhicules sur les lieux pour appliquer un léger décalage circulaire
        const sceneGroups = {};
        activeUnitsList.forEach(u => {
          if(!u.pos || !Array.isArray(u.pos) || isNaN(u.pos[0]) || isNaN(u.pos[1])) return;
          const k = u.pos[0].toFixed(4) + "_" + u.pos[1].toFixed(4);
          if(!sceneGroups[k]) sceneGroups[k] = [];
          sceneGroups[k].push(u);
        });

        activeUnitsList.forEach(u => {
          if(!u.pos || !Array.isArray(u.pos) || isNaN(u.pos[0]) || isNaN(u.pos[1])) return;
          const uidKey = String(u.id);
          seenUnitIds.add(uidKey);
          const col = (TYPES[u.t] && TYPES[u.t].c) || "#4aa3ff";

          // Tracé d'itinéraire Leaflet réutilisé
          const needsRoute = !!(u.to && Array.isArray(u.to) && Number.isFinite(u.to[0]) && Number.isFinite(u.to[1]) && ["alert","go","toHosp","toGarage","back","refill_go","maritime_to_shore","maritime_return_sea","int_maritime_to_shore","int_maritime_return_sea","int_maritime_tow_port"].includes(u.phase));
          let rLayer = unitRouteLayers[u.id];
          if (needsRoute) {
            const routeCol = u.phase === "back" ? "#6f89ad" : ((u.phase === "toGarage") ? "#f59e0b" : ((u.phase === "refill_go" || u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.phase === "int_maritime_to_shore" || u.phase === "int_maritime_return_sea" || u.phase === "int_maritime_tow_port") ? "#06b6d4" : (u.phase === "alert" ? "#ffa726" : col)));
            const routeRef = u.route || null;
            if (!rLayer) {
              rLayer = L.polyline(routeRef || [u.pos, u.to], {
                color: routeCol,
                weight: 4,
                opacity: .85,
                dashArray: "8 8"
              }).addTo(lg.activeUnits);
              rLayer._routeRef = routeRef;
              rLayer._routeCol = routeCol;
              unitRouteLayers[u.id] = rLayer;
            } else {
              if (rLayer._routeCol !== routeCol) {
                if (typeof rLayer.setStyle === "function") rLayer.setStyle({ color: routeCol });
                rLayer._routeCol = routeCol;
              }
              if (routeRef) {
                if (rLayer._routeRef !== routeRef) {
                  if (typeof rLayer.setLatLngs === "function") rLayer.setLatLngs(routeRef);
                  rLayer._routeRef = routeRef;
                }
              } else {
                rLayer._routeRef = null;
                if (typeof rLayer.setLatLngs === "function") rLayer.setLatLngs([u.pos, u.to]);
              }
            }
          } else if (rLayer) {
            try { lg.activeUnits.removeLayer(rLayer); } catch (e) {}
            delete unitRouteLayers[u.id];
          }

          const f = !!(focus && focus.t === "u" && focus.id === u.id);
          const stLabel = (typeof sd === "function" ? sd(u) : u.status);
          const stName = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, stLabel) : ((typeof STL !== "undefined" && STL[stLabel]) || ""));
          const remSec = (typeof remain === "function" ? remain(u) : 0);
          const distStr = (typeof fmtDistRemain === "function" ? fmtDistRemain(u) : "") || "";

          // Décalage pour visibilité si plusieurs engins au même point (sur les lieux)
          const posKey = u.pos[0].toFixed(4) + "_" + u.pos[1].toFixed(4);
          const grp = sceneGroups[posKey] || [u];
          let lat = u.pos[0], lon = u.pos[1];
          if(grp.length > 1 && u.phase === "scene"){
            const idx = grp.indexOf(u);
            const angle = (idx / grp.length) * 2 * Math.PI;
            lat += 0.0025 * Math.sin(angle);
            lon += 0.0025 * Math.cos(angle);
          }

          const hasSvg = typeof vehSVG === "function";
          const lit = hasSvg ? vehLightsOn(u) : false;
          const fMove = (u.legStart && u.legDur) ? Math.max(0, Math.min(1, (Date.now() - u.legStart) / Math.max(1000, u.legDur))) : 0;
          const tgt = (Array.isArray(u.route) && u.route.length >= 2 && u.phase !== "alert" && typeof along === "function")
            ? along(u.route, Math.min(1, fMove + 0.04))
            : (Array.isArray(u.to) ? u.to : null);
          const flip = !!(hasSvg && tgt && ["go","toHosp","toGarage","back","alert","refill_go","maritime_to_shore","maritime_return_sea","int_maritime_to_shore","int_maritime_return_sea","int_maritime_tow_port"].includes(u.phase) && tgt[1] < u.pos[1] - 1e-5);
          const accidentPos = (u.t === "DRONE" && u.phase === "scene" && u.mission)
            ? ((typeof locOf === "function" && locOf(u.mission)) || u.mission.pos)
            : null;
          const hasRemoteDroneZone = !!(accidentPos && Array.isArray(accidentPos) && accidentPos.length >= 2 && Number.isFinite(accidentPos[0]) && Number.isFinite(accidentPos[1]));
          const droneFly = (u.t === "DRONE" && u.phase === "scene" && !hasRemoteDroneZone) ? 1 : 0;
          if (hasRemoteDroneZone) {
            seenDroneIds.add(uidKey);
            const scanT = Date.now() / 1600 + (Number(u.id) || 0);
            const scanLat = accidentPos[0] + Math.sin(scanT) * 0.0028;
            const scanLon = accidentPos[1] + Math.sin(scanT * 2) * 0.0042;
            let dm = droneFlightMarkers[u.id];
            const dTip = `🛸 ${u.name} · Reconnaissance thermique sur zone d'intervention`;
            if (!dm) {
              const dHtml = `<div class="drone-uav-zone-pin"><span class="drone-uav-halo"></span><img src="assets/vehicles/DRONE.png" alt="Drone en recherche"></div>`;
              dm = L.marker([scanLat, scanLon], {
                icon: L.divIcon({ className: "drone-map-uav", html: dHtml, iconSize: [34, 28], iconAnchor: [17, 14] }),
                zIndexOffset: 1200
              }).addTo(lg.activeUnits).bindTooltip(esc(dTip), { direction: "top", offset: [0, -14], className: "tt" });
              droneFlightMarkers[u.id] = dm;
            } else {
              dm.setLatLng([scanLat, scanLon]);
            }
            let dl = droneLinkLines[u.id];
            if (!dl) {
              dl = L.polyline([[lat, lon], [scanLat, scanLon]], {
                color: "#38bdf8",
                weight: 1.6,
                dashArray: "4 6",
                opacity: 0.7
              }).addTo(lg.activeUnits);
              droneLinkLines[u.id] = dl;
            } else if (typeof dl.setLatLngs === "function") {
              dl.setLatLngs([[lat, lon], [scanLat, scanLon]]);
            }
          }
          const iconSig = hasSvg ? `svg|${u.t}|${lit?1:0}|${flip?1:0}|${f?1:0}|${u.phase === "back"?1:0}|${droneFly}` : `dot|${f?1:0}|${col}`;
          const actTxt = typeof unitActivityText === "function" ? unitActivityText(u) : "";
          const ttSig = actTxt ? `${u.name} · ${actTxt}` : `${u.name} · St ${stLabel}${remSec > 0 ? " (" + fmtMinSec(remSec) + (distStr ? " · " + distStr : "") + ")" : ""}`;
          const mLabel = u.mission ? (u.mission.title || u.mission.fiche?.remarks || "#" + u.mission.id) : "";
          const wPop = (u.waterCap > 0) ? Math.round(u.waterLevel || 0) : -1;
          const popSig = `${stLabel}|${stName}|${u.phase}|${mLabel}|${remSec}|${distStr}|${wPop}`;

          let m = unitMarkers[u.id];
          let meta = unitMarkerMeta[uidKey];
          const droneHtml = droneFly ? `<span class="drone-uav-flight" title="Drone thermique déployé en vol au-dessus du VCD"><img src="assets/vehicles/DRONE.png" alt="Drone en vol"></span>` : "";
          if (!m || meta.hasSvg !== hasSvg) {
            if (m) { try { lg.activeUnits.removeLayer(m); } catch (e) {} }
            if (hasSvg) {
              const html = `<div class="veh-pin${f ? " veh-focus" : ""}${u.phase === "back" ? " veh-back" : ""}">${vehSVG(u.t, { w: 42, lit, flip })}${droneHtml}<span class="veh-dot" style="background:${col}"></span></div>`;
              m = L.marker([lat, lon], {
                icon: L.divIcon({ className: "veh-marker", html, iconSize: [48, 26], iconAnchor: [24, 13], popupAnchor: [0, -12] }),
                zIndexOffset: f ? 1000 : (lit ? 500 : 0)
              }).addTo(lg.activeUnits);
            } else {
              m = L.circleMarker([lat, lon], { radius: f ? 11 : 8, color: f ? "#f5b301" : "#ffffff", weight: f ? 3.5 : 2, fillColor: col, fillOpacity: 1 }).addTo(lg.activeUnits);
            }
            m
              .bindTooltip(esc(ttSig), {
                permanent: false,
                direction: "right",
                offset: [hasSvg ? 24 : 10, 0],
                className: "tt"
              })
              .on("click", () => {
                if (typeof openMapInspector === "function") openMapInspector("unit", u.id);
              });
            unitMarkers[u.id] = m;
            meta = { lat, lon, hasSvg, iconSig, zOff: f ? 1000 : (lit ? 500 : 0), ttSig, popSig: "" };
            unitMarkerMeta[uidKey] = meta;
          } else {
            if (Math.abs(meta.lat - lat) > 1e-6 || Math.abs(meta.lon - lon) > 1e-6) {
              m.setLatLng([lat, lon]);
              meta.lat = lat; meta.lon = lon;
            }
            if (meta.iconSig !== iconSig) {
              if (hasSvg) {
                const html = `<div class="veh-pin${f ? " veh-focus" : ""}${u.phase === "back" ? " veh-back" : ""}">${vehSVG(u.t, { w: 42, lit, flip })}${droneHtml}<span class="veh-dot" style="background:${col}"></span></div>`;
                m.setIcon(L.divIcon({ className: "veh-marker", html, iconSize: [48, 26], iconAnchor: [24, 13], popupAnchor: [0, -12] }));
              } else if (typeof m.setStyle === "function") {
                m.setStyle({ radius: f ? 11 : 8, color: f ? "#f5b301" : "#ffffff", weight: f ? 3.5 : 2, fillColor: col });
              }
              meta.iconSig = iconSig;
            }
            const nextZ = f ? 1000 : (lit ? 500 : 0);
            if (hasSvg && meta.zOff !== nextZ && typeof m.setZIndexOffset === "function") {
              m.setZIndexOffset(nextZ);
              meta.zOff = nextZ;
            }
            if (meta.ttSig !== ttSig) {
              if (typeof m.setTooltipContent === "function") m.setTooltipContent(esc(ttSig));
              meta.ttSig = ttSig;
            }
          }
        });
      }
      for (const k of Object.keys(unitMarkers)) {
        if (!seenUnitIds.has(String(k))) {
          try { lg.activeUnits.removeLayer(unitMarkers[k]); } catch (e) {}
          delete unitMarkers[k];
          delete unitMarkerMeta[String(k)];
        }
      }
      for (const k of Object.keys(unitRouteLayers)) {
        if (!seenUnitIds.has(String(k))) {
          try { lg.activeUnits.removeLayer(unitRouteLayers[k]); } catch (e) {}
          delete unitRouteLayers[k];
        }
      }
      for (const k of Object.keys(droneFlightMarkers)) {
        if (!seenDroneIds.has(String(k))) {
          try { lg.activeUnits.removeLayer(droneFlightMarkers[k]); } catch (e) {}
          delete droneFlightMarkers[k];
        }
      }
      for (const k of Object.keys(droneLinkLines)) {
        if (!seenDroneIds.has(String(k))) {
          try { lg.activeUnits.removeLayer(droneLinkLines[k]); } catch (e) {}
          delete droneLinkLines[k];
        }
      }
    }

    // 3. Véhicules disponibles en caserne (Statut 2) — reconstruit uniquement si l'ensemble change
    if(lg.idleUnits){
      if(!mapFilters.idleUnits){
        if (lastIdleUnitsSig !== "off") {
          lg.idleUnits.clearLayers();
          lastIdleUnitsSig = "off";
        }
      } else if(Array.isArray(G.units)){
        const idleList = G.units.filter(u => u.status === 2 && u.pos && Array.isArray(u.pos) && !isNaN(u.pos[0]) && !isNaN(u.pos[1]));
        const nextIdleSig = idleList.map(u => `${u.id}:${u.pos[0].toFixed(4)},${u.pos[1].toFixed(4)}`).join("|");
        if (nextIdleSig !== lastIdleUnitsSig) {
          lastIdleUnitsSig = nextIdleSig;
          lg.idleUnits.clearLayers();
          const posGroups = {};
          idleList.forEach(u => {
            const key = u.pos[0].toFixed(4) + "_" + u.pos[1].toFixed(4);
            if(!posGroups[key]) posGroups[key] = [];
            posGroups[key].push(u);
          });

          Object.values(posGroups).forEach(group => {
            group.forEach((u, idx) => {
              const angle = (idx / group.length) * 2 * Math.PI;
              const r = group.length > 1 ? 0.0035 : 0;
              const lat = u.pos[0] + r * Math.sin(angle);
              const lon = u.pos[1] + r * Math.cos(angle);
              const col = (TYPES[u.t] && TYPES[u.t].c) || "#4aa3ff";

              const divHtml = typeof vehSVG === "function"
                ? `<div class="veh-idle-pin">${vehSVG(u.t, { w: 26, lit: false })}</div>`
                : `<div class="pin-idle-badge" style="background:${col}" title="${esc(u.name)}">${esc(u.name.split(' ').slice(0, 2).join(' '))}</div>`;
              const mIcon = typeof vehSVG === "function"
                ? L.divIcon({ className: "custom-idle-wrap", html: divHtml, iconSize: [32, 16], iconAnchor: [16, 8] })
                : L.divIcon({ className: "custom-idle-wrap", html: divHtml, iconSize: [60, 16], iconAnchor: [30, 8] });

              L.marker([lat, lon], { icon: mIcon }).addTo(lg.idleUnits)
               .bindTooltip(`${esc(u.name)} · en caserne`, { direction: "right", offset: [14, 0], className: "tt" })
               .on("click", () => {
                 focus = { t: "u", id: u.id };
                 if(typeof draw === "function") draw();
               });
            });
          });
        }
      }
    }

    // Centrage / Caméra
    let key = "full";
    if(focus){
      if(focus.t === "u"){
        const u = G.units.find(x => x.id === focus.id);
        if(u && u.pos && Array.isArray(u.pos) && !isNaN(u.pos[0])){
          key = "u" + u.id;
          if(focusKey !== key){
            isFlyAnimating = true;
            map.flyTo(u.pos, Math.max(map.getZoom(), 16), { duration: 0.8 });
            if (flyAnimTimer) clearTimeout(flyAnimTimer);
            flyAnimTimer = setTimeout(() => { isFlyAnimating = false; flyAnimTimer = null; }, 850);
          } else if(!isFlyAnimating && !map._animatingZoom) {
            const curCenter = map.getCenter();
            const distDeg = Math.hypot(curCenter.lat - u.pos[0], curCenter.lng - u.pos[1]);
            if(distDeg > 0.0004){
              map.panTo(u.pos, { animate: true, duration: 0.4 });
            }
          }
        } else {
          focus = null;
        }
      } else {
        const i = G.ints.find(x => String(x.id) === String(focus.id));
        const l = i && locOf(i);
        if(l && Array.isArray(l)){
          key = "i" + i.id;
          if(focusKey !== key) {
            isFlyAnimating = true;
            map.flyTo(l, Math.max(map.getZoom(), 15), { duration: 0.8 });
            if (flyAnimTimer) clearTimeout(flyAnimTimer);
            flyAnimTimer = setTimeout(() => { isFlyAnimating = false; flyAnimTimer = null; }, 850);
          }
        } else {
          focus = null;
        }
      }
    }

    if(key === "full" && focusKey !== "full" && focusKey !== ""){
      map.fitBounds(BOUNDS);
    }
    focusKey = key;

    // 3b. Rendu Cellule de Crise Préfectorale (couches mises en cache par crise pour préserver les popups ouverts)
    if (lg.crises) {
      if (!window._fr112CriseLayers) window._fr112CriseLayers = new Map();
      const cache = window._fr112CriseLayers;
      const activeCrises = (G && Array.isArray(G.crises)) ? G.crises.filter(c => c && c.stage === "active" && Array.isArray(c.pos) && Number.isFinite(c.pos[0]) && Number.isFinite(c.pos[1])) : [];
      const seenCrises = new Set();
      activeCrises.forEach(c => {
        seenCrises.add(c.id);
        const col = c.severity === "critique" ? "#dc2626" : (c.isEscort ? "#0ea5e9" : "#9333ea");
        const isEsc = !!(c.isEscort && Array.isArray(c.routePoints) && c.routePoints.length >= 2);
        let entry = cache.get(c.id);
        if (entry && entry.isEscort !== isEsc) {
          entry.layers.forEach(l => { try { lg.crises.removeLayer(l); } catch (e) {} });
          cache.delete(c.id);
          entry = null;
        }
        if (isEsc) {
          const curP = (Array.isArray(c.convoyPos) && Number.isFinite(c.convoyPos[0]) && Number.isFinite(c.convoyPos[1])) ? c.convoyPos : c.pos;
          if (!entry) {
            const layers = [];
            const pts = c.routePoints.map(wp => wp.pos).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
            if (pts.length >= 2) layers.push(L.polyline(pts, { color: "#38bdf8", weight: 4, opacity: 0.85, dashArray: "6 8" }).addTo(lg.crises));
            c.routePoints.forEach((wp, idx) => {
              if (!wp || !Array.isArray(wp.pos) || !Number.isFinite(wp.pos[0])) return;
              layers.push(
                L.circleMarker(wp.pos, { radius: 6, color: "#fff", weight: 2, fillColor: idx === 1 ? "#a855f7" : "#0284c7", fillOpacity: 0.95 })
                  .bindTooltip(`<b>Étape ${idx + 1} · Cortège VIP</b><br>${esc(wp.label || wp.name)}`, { className: "tt" })
                  .addTo(lg.crises)
              );
            });
            const vipIcon = L.divIcon({
              className: "crise-map-pin vip",
              html: `<div class="cmp-badge vip"><span>🚔 VIP</span></div>`,
              iconSize: [54, 24],
              iconAnchor: [27, 12]
            });
            const vipMk = L.marker(curP, { icon: vipIcon, zIndexOffset: 900 })
              .bindTooltip(`<b>🚔 VIP · ${esc(c.title)}</b>`, { className: "tt" })
              .on("click", () => { if (typeof openCriseFiche === "function") openCriseFiche(c.id, { openCriseTab: true }); })
              .addTo(lg.crises);
            layers.push(vipMk);
            cache.set(c.id, { isEscort: true, layers, vipMk, lastPos: curP.slice() });
          } else if (entry.vipMk && (entry.lastPos[0] !== curP[0] || entry.lastPos[1] !== curP[1])) {
            entry.vipMk.setLatLng(curP);
            entry.lastPos = curP.slice();
          }
        } else {
          if (!entry) {
            const circle = L.circle(c.pos, { radius: c.severity === "critique" ? 900 : 650, color: col, weight: 2, opacity: 0.75, fillColor: col, fillOpacity: 0.16, dashArray: "5 5" }).addTo(lg.crises);
            const codIcon = L.divIcon({
              className: "crise-map-pin cod",
              html: `<div class="cmp-badge sev-${esc(c.severity || "majeur")}"><span>${c.icon || "🏛️"} COD</span></div>`,
              iconSize: [60, 26],
              iconAnchor: [30, 13]
            });
            const codMk = L.marker(c.pos, { icon: codIcon, zIndexOffset: 900 })
              .bindTooltip(`<b>🏛️ ${esc(c.id)} · ${esc(c.title)}</b><br>${esc(c.planCode)}`, { className: "tt" })
              .on("click", () => { if (typeof openCriseFiche === "function") openCriseFiche(c.id, { openCriseTab: true }); })
              .addTo(lg.crises);
            const cLayers = [circle, codMk];
            let shoreLine = null;
            if (Array.isArray(c.shorePos) && Number.isFinite(c.shorePos[0]) && Number.isFinite(c.shorePos[1])) {
              shoreLine = L.polyline([c.shorePos, c.pos], { color: "#38bdf8", weight: 3, opacity: 0.75, dashArray: "6 8" }).addTo(lg.crises);
              cLayers.push(shoreLine);
              cLayers.push(
                L.circleMarker(c.shorePos, { radius: 7, color: "#fff", weight: 2, fillColor: "#0284c7", fillOpacity: 0.95 })
                  .bindTooltip(`<b>⚓ Quai d'accueil / PMA Portuaire (${esc(c.id)})</b><br>${esc(c.shoreName || c.commune)}<br><small>Point de ralliement des véhicules terrestres (VPC, PCM, SMUR, VSAV, FDO)</small>`, { className: "tt" })
                  .addTo(lg.crises)
              );
            }
            cache.set(c.id, { isEscort: false, layers: cLayers, circle, codMk, shoreLine, lastPos: c.pos.slice() });
          } else if (entry.lastPos[0] !== c.pos[0] || entry.lastPos[1] !== c.pos[1]) {
            entry.circle.setLatLng(c.pos);
            entry.codMk.setLatLng(c.pos);
            if (entry.shoreLine && Array.isArray(c.shorePos)) entry.shoreLine.setLatLngs([c.shorePos, c.pos]);
            entry.lastPos = c.pos.slice();
          }
        }
      });
      for (const [cid, entry] of cache.entries()) {
        if (!seenCrises.has(cid)) {
          entry.layers.forEach(l => { try { lg.crises.removeLayer(l); } catch (e) {} });
          cache.delete(cid);
        }
      }
    }

    // Outils de carte en haut à droite (mis en cache pour éviter de recréer le DOM chaque seconde)
    const toolsEl = document.getElementById("maptools");
    if(toolsEl){
      if (!toolsEl.dataset.bound) {
        toolsEl.dataset.bound = "1";
        try { if (window.L && L.DomEvent) L.DomEvent.disableClickPropagation(toolsEl); } catch (e) {}
        toolsEl.addEventListener("click", (e) => {
          const t = e.target;
          if (!t || !t.closest) return;
          if (t.closest("#bStopFollow")) {
            e.stopPropagation();
            stopUnitFollow({ closePopup: true });
            if(typeof draw === "function") draw();
          } else if (t.closest("#bToggleMapFull")) {
            const w = document.querySelector(".work");
            if(w){
              w.classList.toggle("map-fullscreen");
              resizeMap();
              setTimeout(resizeMap, 50);
              setTimeout(resizeMap, 200);
              if(typeof draw === "function") draw();
            }
          }
        });
      }
      const fu = focus && focus.t === "u" ? G.units.find(x => x.id === focus.id) : null;
      const fuSt = fu && typeof sd === "function" ? sd(fu) : (fu ? fu.status : 2);
      const stName = fu ? (typeof statusLabelForUnit === "function" ? statusLabelForUnit(fu, fuSt) : ((typeof STL !== "undefined" && STL[fuSt]) || "")) : "";
      const remTxt = fu ? fmtMinSec(remain(fu)) : "";
      const distTxt = fu && typeof fmtDistRemain === "function" ? (fmtDistRemain(fu) || "") : "";
      const deptNom = (window.DEPT && DEPT.nom) || "Calvados";
      const isMapFull = !!document.querySelector(".work")?.classList.contains("map-fullscreen");
      const toolsSig = `${deptNom}|${isMapFull?1:0}|${fu ? `${fu.id}:${stName}:${remTxt}:${distTxt}` : ""}`;
      if (toolsSig !== lastMapToolsSig) {
        lastMapToolsSig = toolsSig;
        toolsEl.innerHTML = `
          <button class="btn" data-full="1" title="Recentrer la carte sur tout le département">🗺️ ${esc(deptNom)}</button>
          <button class="btn" id="bToggleMapFull" title="Agrandir / réduire la hauteur de la carte">${isMapFull ? "⮌ Réduire" : "⛶ Plein écran"}</button>
          ${fu ? `<span class="pill loc">Suivi : <b>${esc(fu.name)}</b> · ${stName} · ${remTxt}${distTxt ? ` · ${distTxt}` : ''} <button type="button" class="btn btn-sm" id="bStopFollow" title="Arrêter le suivi de cet engin" style="padding:0 6px;margin-left:4px">✖</button></span>` : ""}
        `;
      }
    }

  } catch(e) {
    console.error("Leaflet drawMap error:", e);
  }
}

// Fonctions d'interaction ciblée
function createPulseRing(pos, color = "#ef4444"){
  const m = window.map || (typeof map !== "undefined" ? map : null);
  if(!m || !pos || !Array.isArray(pos) || isNaN(pos[0]) || isNaN(pos[1])) return;
  if(window._fr112PulseAnimInterval){
    clearInterval(window._fr112PulseAnimInterval);
    window._fr112PulseAnimInterval = null;
  }
  if(pulseCircle){
    try { m.removeLayer(pulseCircle); } catch(e){}
    pulseCircle = null;
  }
  if(!Array.isArray(pos) || !Number.isFinite(pos[0]) || !Number.isFinite(pos[1])) return;
  try {
    pulseCircle = L.circle(pos, {
      radius: 80,
      color: color,
      fillColor: color,
      fillOpacity: 0.4,
      weight: 3,
      className: "pulse-map-circle"
    }).addTo(m);

    let grow = 80;
    let op = 0.4;
    const myCircle = pulseCircle;
    const animInterval = setInterval(() => {
      grow += 35;
      op -= 0.05;
      if(pulseCircle === myCircle){
        myCircle.setRadius(grow);
        myCircle.setStyle({ fillOpacity: Math.max(0, op), opacity: Math.max(0, op * 1.6) });
      }
      if(op <= 0 || pulseCircle !== myCircle){
        clearInterval(animInterval);
        if(window._fr112PulseAnimInterval === animInterval) window._fr112PulseAnimInterval = null;
        if(pulseCircle === myCircle){
          try { m.removeLayer(myCircle); } catch(e){}
          pulseCircle = null;
        }
      }
    }, 60);
    window._fr112PulseAnimInterval = animInterval;
  } catch(e) {}
}

function focusIntervention(intId, zoom = 15, opts){
  const m = window.map || (typeof map !== "undefined" ? map : null);
  if(!m) return false;
  const it = G.ints?.find(i => String(i.id) === String(intId));
  if(!it) return false;
  const l = locOf(it);
  if(!l || !Array.isArray(l) || isNaN(l[0]) || isNaN(l[1])) return false;

  cur = it.id;
  focus = { t: "i", id: it.id };
  focusKey = "i" + it.id;

  // Ouvrir le dossier / fiche à gauche si replié
  if(typeof sideHidden !== "undefined" && sideHidden){
    sideHidden = false;
    document.querySelector(".main")?.classList.remove("hide-side");
    const b = document.getElementById("bToggleSide");
    if(b){ b.textContent = "⮌ Agrandir la carte"; b.className = "btn"; }
  }

  // Ouvrir l'onglet demandé (ou res) sans casser keepTab
  if(!(opts && opts.keepTab)){
    if(typeof openPaneModal === "function") openPaneModal("res", { noDraw: true });
    else tab = "res";
  }

  // Centrage et zoom immédiat sécurisé sur les lieux
  isFlyAnimating = true;
  if (flyAnimTimer) clearTimeout(flyAnimTimer);
  if (focusPopupTimer) { clearTimeout(focusPopupTimer); focusPopupTimer = null; }
  try {
    m.setView(l, Math.max(m.getZoom(), zoom), { animate: true });
  } catch(e) {
    m.setView(l, zoom);
  }
  flyAnimTimer = setTimeout(() => { isFlyAnimating = false; flyAnimTimer = null; }, 600);
  createPulseRing(l, "#ef4444");

  resizeMap();
  if(typeof sync === "function") sync();
  return true;
}

function focusUnit(unitId, zoom = 16){
  const m = window.map || (typeof map !== "undefined" ? map : null);
  if(!m) return;
  const u = G.units?.find(x => x && String(x.id) === String(unitId));
  if(!u || !u.pos || !Array.isArray(u.pos) || isNaN(u.pos[0]) || isNaN(u.pos[1])) return;

  // Si on clique sur le même engin déjà suivi, désactiver le suivi
  if(focus && focus.t === "u" && String(focus.id) === String(unitId)){
    stopUnitFollow({ closePopup: true });
    if(typeof draw === "function") draw();
    return;
  }

  focus = { t: "u", id: u.id };
  focusKey = "u" + u.id;

  const col = (TYPES[u.t] && TYPES[u.t].c) || "#38bdf8";
  isFlyAnimating = true;
  if (flyAnimTimer) clearTimeout(flyAnimTimer);
  if (focusPopupTimer) { clearTimeout(focusPopupTimer); focusPopupTimer = null; }
  try {
    m.setView(u.pos, Math.max(m.getZoom(), zoom), { animate: true });
  } catch(e) {
    m.setView(u.pos, zoom);
  }
  flyAnimTimer = setTimeout(() => { isFlyAnimating = false; flyAnimTimer = null; }, 600);
  createPulseRing(u.pos, col);

  resizeMap();
  if(typeof draw === "function") draw();
}

function openFicheFromMap(intId){
  const it = G.ints?.find(i => String(i.id) === String(intId));
  if(!it) return;
  cur = it.id;
  curCrise = null;
  if(typeof closeMapInspector === "function") closeMapInspector();
  if(sideHidden){
    sideHidden = false;
    document.querySelector(".main")?.classList.remove("hide-side");
    const b = document.getElementById("bToggleSide");
    if(b){ b.textContent = "⮌ Agrandir la carte"; b.className = "btn"; }
    resizeMap();
  }
  if(typeof openPaneModal === "function") openPaneModal("res", { noDraw: true });
  else tab = "res";
  if(typeof sync === "function") sync();
  const m = window.map || (typeof map !== "undefined" ? map : null);
  if(m) m.closePopup();
}

function focusHospital(hospId){
  const h = HOSPITALS.find(x => x.id === hospId || x.rawId === hospId);
  const m = window.map || (typeof map !== "undefined" ? map : null);
  if(h && h.pos && m){
    m.flyTo(h.pos, 15, { duration: 0.8 });
    createPulseRing(h.pos, "#38bdf8");
    const mk = hospMarkers[h.id] || hospMarkers[h.rawId];
    if(mk) setTimeout(() => { try { mk.fire("click"); } catch(e) { try { mk.openPopup(); } catch(_) {} } }, 450);
  }
}

function focusStation(stId){
  const st = ALL_STATIONS.find(x => x.id === stId || x.rawId === stId || x.name === stId);
  const m = window.map || (typeof map !== "undefined" ? map : null);
  if(st && st.pos && m){
    m.flyTo(st.pos, 15, { duration: 0.8 });
    createPulseRing(st.pos, "#f59e0b");
    const mk = stationMarkers[st.id] || stationMarkers[st.rawId];
    if(mk) setTimeout(() => { try { mk.fire("click"); } catch(e) { try { mk.openPopup(); } catch(_) {} } }, 450);
  }
}

function chooseHospForCurrent(hospId){
  const it = (typeof curInt === "function") ? curInt() : null;
  if(it){
    it.fiche.dest = hospId;
    if(it.fiche.auto) delete it.fiche.auto.dest;
    let chosenVicId = null;
    if(Array.isArray(it.victims) && it.victims.length > 0){
      const isSec = x => (typeof isIntVictimSecured !== "function" || isIntVictimSecured(x));
      let v = it.victims.find(x => !x.dest && isSec(x)) || it.victims.find(x => isSec(x));
      if(!v){
        if(typeof logEv === "function") logEv("🔒 Aucune victime encore mise en sécurité sur cette intervention : attendez l'extraction pompiers.", "warn");
        return;
      }
      v.dest = hospId;
      v.hospitalId = hospId;
      chosenVicId = v.id;
    }
    const waitingUnit = (it.units || []).find(u => u && u.talk && u.talk.isHospWait && (u.talk.victimId == null || chosenVicId == null || u.talk.victimId === chosenVicId))
      || (it.units || []).find(u => u && u.talk && u.talk.isHospWait);
    if(waitingUnit){
      waitingUnit.talk = null;
      if(waitingUnit.status === 5) waitingUnit.status = 4;
    }
    if(typeof tick === "function") tick();
    if(typeof sync === "function") sync();
    if(typeof draw === "function") draw();
    const m = window.map || (typeof map !== "undefined" ? map : null);
    if(m) m.closePopup();
  }
}

window.focusIntervention = focusIntervention;
window.focusUnit = focusUnit;
window.focusHospital = focusHospital;
window.focusStation = focusStation;
window.openFicheFromMap = openFicheFromMap;
window.createPulseRing = createPulseRing;
window.chooseHospForCurrent = chooseHospForCurrent;


// =========================================================================
// BÊTA v4.1 : MODALE D'INSPECTION COMPLÈTE DES OBJETS CARTE (#mapDetailModal)
// =========================================================================
let _mapInspectorTarget = null; // { kind, id }

function _bindMapDetailChrome(){
  if(typeof document === "undefined" || window._fr112MapDetailBound) return;
  window._fr112MapDetailBound = true;
  document.getElementById("mapDetailBackdrop")?.addEventListener("click", () => closeMapInspector());
  document.getElementById("btnCloseMapDetail")?.addEventListener("click", () => closeMapInspector());
  document.getElementById("mapDetailModal")?.addEventListener("click", e => {
    const t = e.target && typeof e.target.closest === "function" ? e.target.closest("button,a") : null;
    if(!t) return;
    if(t.dataset.mdiFocusUnit){
      closeMapInspector();
      if(typeof focusUnit === "function") focusUnit(t.dataset.mdiFocusUnit);
      return;
    }
    if(t.dataset.mdiOpenMission){
      e.preventDefault();
      const mid = t.dataset.mdiOpenMission;
      closeMapInspector();
      if(/^SEC-/i.test(mid)){
        if(typeof openPaneModal === "function") openPaneModal("sec");
      } else if(/^ENQ-|^TRPR_/i.test(mid)){
        if(typeof openEnqTab === "function") openEnqTab();
      } else if(/^COD-/i.test(mid)){
        if(typeof openCriseFiche === "function") openCriseFiche(mid, { openCriseTab: true });
      } else if(typeof openFicheFromMap === "function"){
        openFicheFromMap(mid);
      }
      return;
    }
    if(t.dataset.mdiChooseHosp){
      if(typeof chooseHospForCurrent === "function") chooseHospForCurrent(t.dataset.mdiChooseHosp);
      closeMapInspector();
      return;
    }
    if(t.dataset.mdiOpenHospPane){
      closeMapInspector();
      if(typeof openPaneModal === "function") openPaneModal("hosp");
      return;
    }
    if(t.dataset.mdiCloseOnly){
      closeMapInspector();
      return;
    }
    if(t.dataset.mdiOpenCrise){
      const cid = t.dataset.mdiOpenCrise;
      closeMapInspector();
      if(typeof openCriseFiche === "function") openCriseFiche(cid, { openCriseTab: true });
      return;
    }
  });
}

function buildMapInspectorData(kind, id){
  const activeInt = (typeof curInt === "function") ? curInt() : null;
  const canEngInt = activeInt && !activeInt.closed;
  const now = (typeof simNow === "function") ? simNow() : Date.now();

  if(kind === "station"){
    const st = (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS))
      ? ALL_STATIONS.find(s => s && (String(s.id) === String(id) || String(s.rawId) === String(id) || s.name === String(id)))
      : null;
    if(!st) return null;
    const units = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.filter(u => u && (u.stId === st.rawId || u.st === st.name || u.st === st.city))
      : [];
    const sorted = units.slice().sort((a, b) => (a.status === 2 ? -1 : 1) - (b.status === 2 ? -1 : 1));
    const dispo = units.filter(u => u.status === 2 && !u.brokenDown).length;
    const stKey = st.rawId || st.id || st.name;
    const cap = (typeof getStationCapacity === "function") ? getStationCapacity(stKey) : { used: units.length, max: units.length + 3, free: 3, prog: { level: 1, xp: 0, specs: [] } };
    const prog = cap.prog || { level: 1, xp: 0, specs: [] };
    const specsObj = (typeof AS_ALL_SPECIALTIES !== "undefined" && AS_ALL_SPECIALTIES) || (typeof AS_STATION_SPECIALTIES !== "undefined" && AS_STATION_SPECIALTIES) || {};
    const icon = st.cat === "police" ? (st.type === "pm" ? "🛡️" : (st.type === "gmar" || st.type === "bfl" ? "⚓" : "🚓"))
      : (st.type === "snsm" ? "🛟" : (st.cat === "services" ? "🔧" : (st.cat === "health" ? "🚑" : "🚒")));

    const specsBadges = (prog.specs || []).map(sk => {
      const sp = specsObj[sk];
      return sp ? `<span class="badge acc-green">${esc(sp.icon)} ${esc(sp.name)}</span>` : `<span class="badge">${esc(sk)}</span>`;
    }).join(" ") || `<span class="mut">Aucune spécialité débloquée sur cette base</span>`;

    const unitsHtml = sorted.length ? `<div class="mdi-units-grid">${sorted.map(u => {
      const col = (typeof TYPES !== "undefined" && TYPES[u.t] && TYPES[u.t].c) || "#4aa3ff";
      const stNum = (typeof sd === "function" ? sd(u) : u.status);
      const stTxt = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, stNum) : ((typeof STL !== "undefined" && STL[stNum]) || ("Statut " + stNum)));
      const svg = (typeof vehSVG === "function") ? vehSVG(u.t, { w: 54, lit: typeof vehLightsOn === "function" ? vehLightsOn(u) : false }) : `<span class="tb" style="background:${col}">${esc(u.t)}</span>`;
      const engBtn = (u.status === 2 && !u.brokenDown && canEngInt)
        ? `<button type="button" class="btn btn-sm acc-green" data-eng="${u.id}">🚒 Engager #${activeInt.id}</button>`
        : "";
      const repBtn = u.brokenDown
        ? `<button type="button" class="btn btn-sm acc" data-as-repair-unit="${u.id}">🔧 Réparer</button>`
        : "";
      const followBtn = `<button type="button" class="btn btn-sm" data-mdi-focus-unit="${esc(u.id)}">🎯 Suivre</button>`;
      return `<div class="mdi-unit-card">
        <div class="mdi-unit-top">
          ${svg}
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
              <span class="tb" style="background:${col}">${esc(u.t)}</span>
              <b>${esc(u.name)}</b>
            </div>
            <div style="font-size:11.5px;margin-top:3px">
              <span class="st s${stNum}">${stNum}</span> ${esc(stTxt)}
              ${u.mission && u.mission.id ? ` · <a href="#" data-mdi-open-mission="${esc(u.mission.id)}">#${esc(u.mission.id)}</a>` : ""}
              ${u.brokenDown ? ` <span class="as-broken-pill">🔧 PANNE</span>` : ""}
              ${typeof renderUnitEnergyHtml === "function" ? renderUnitEnergyHtml(u) : ""}
            </div>
            ${u.waterCap > 0 ? `<div style="font-size:11px;color:#7dd3fc;margin-top:2px">💧 Citerne : ${Math.round(u.waterLevel || 0).toLocaleString("fr-FR")} / ${u.waterCap.toLocaleString("fr-FR")} L</div>` : ""}
          </div>
        </div>
        <div class="mdi-unit-actions">${engBtn}${repBtn}${followBtn}</div>
      </div>`;
    }).join("")}</div>` : `<div class="mut">Aucun véhicule affecté à cette base pour le moment.</div>`;

    const bodyHtml = `
      <div class="mdi-kpis">
        <div class="mdi-kpi"><small>Véhicules affectés</small><b>${units.length} engin(s)</b></div>
        <div class="mdi-kpi"><small>Disponibles</small><b style="color:var(--ok)">${dispo} libre(s)</b></div>
        <div class="mdi-kpi"><small>Places de garage</small><b>${cap.used} / ${cap.max} (${cap.free} libre${cap.free > 1 ? "s" : ""})</b></div>
        <div class="mdi-kpi"><small>Niveau bâtiment</small><b>Niv. ${prog.level} (${prog.xp}/${prog.level * 200} XP)</b></div>
      </div>
      <div class="mdi-section">
        <h4>🏗️ Gestion du centre & Spécialités <div style="display:flex;gap:6px;flex-wrap:wrap">${specsBadges}</div></h4>
        <div class="mdi-actions">
          <button type="button" class="btn btn-sm acc-green" data-shop-open-st="${esc(stKey)}">🛒 Acheter un véhicule pour cette caserne</button>
          <button type="button" class="btn btn-sm acc-blue" data-as-st-slot="${esc(stKey)}">🏗️ +1 Place Garage (5 000 €)</button>
          <button type="button" class="btn btn-sm acc-amber" data-open-building-evol="${esc(stKey)}">🏗️ Évolutions de ce bâtiment</button>
        </div>
      </div>
      <div class="mdi-section">
        <h4>🚒 Flotte complète du centre (${units.length})</h4>
        ${unitsHtml}
      </div>`;
    return { icon, title: st.name, sub: `${st.city || ""} · ${st.type || st.cat || "Centre de secours"}`, bodyHtml };
  }

  if(kind === "hospital"){
    const h = (typeof G !== "undefined" && Array.isArray(G.hosp) ? G.hosp.find(x => String(x.id) === String(id)) : null)
      || (typeof HOSPITALS !== "undefined" && Array.isArray(HOSPITALS) ? HOSPITALS.find(x => String(x.id) === String(id)) : null);
    if(!h) return null;
    const isPb = !!h.planBlanc;
    const isFull = (h.load || 0) >= (h.cap || 1);
    const incoming = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.filter(u => u && u.hosp && String(u.hosp.id) === String(h.id) && (u.phase === "toHosp" || u.phase === "atHosp"))
      : [];
    const rmedHtml = (typeof renderHospRmedCellsHtml === "function") ? renderHospRmedCellsHtml(h) : "";
    const specsHtml = Array.isArray(h.sp)
      ? h.sp.map(s => `<span class="badge acc-blue">${esc((typeof SPN !== "undefined" && SPN[s]) || s)}</span>`).join(" ")
      : "";

    const bodyHtml = `
      ${isPb ? `<div style="background:rgba(190,18,60,.25);border:1px solid #f43f5e;border-radius:8px;padding:8px 12px;color:#fecdd3"><b>🏥 PLAN BLANC ACTIVÉ</b> · Lits d'urgence débloqués (base ${h.baseCap || h.cap} ➔ ${h.cap} lits).</div>` : ""}
      <div class="mdi-kpis">
        <div class="mdi-kpi"><small>Occupation totale</small><b style="color:${isFull ? "var(--bad)" : "var(--ok)"}">${h.load || 0} / ${h.cap || 0} patient(s)</b></div>
        <div class="mdi-kpi"><small>État régulation</small><b>${isFull ? "🔴 SATURÉ" : "🟢 DISPONIBLE"}</b></div>
        <div class="mdi-kpi"><small>Convois en approche</small><b>${incoming.length} véhicule(s)</b></div>
      </div>
      <div class="mdi-section">
        <h4>🩺 Plateaux techniques & Spécialités</h4>
        <div style="display:flex;gap:5px;flex-wrap:wrap">${specsHtml || '<span class="mut">Urgences générales</span>'}</div>
      </div>
      ${h.realSource ? `<div class="mdi-section"><h4>📋 Capacités &amp; Données Réelles (${esc(h.realSource)})</h4><div class="mut" style="font-size:12px">${esc(h.realNotes || "Capacités et services calés sur les données officielles.")}</div></div>` : ""}
      ${rmedHtml ? `<div class="mdi-section"><h4>🏥 Services hospitaliers Mod-RMED <small class="mut">(cliquez +1 pour ouvrir 1 lit · 500 € · survoler pour DMS nationale)</small></h4>${rmedHtml}</div>` : ""}
      ${typeof renderHospPatientsPanelHtml === "function" ? renderHospPatientsPanelHtml(h.id) : ""}
      ${incoming.length ? `<div class="mdi-section"><h4>🚑 Évacuations en cours vers cet hôpital</h4><div style="display:flex;flex-direction:column;gap:5px">${incoming.map(u => `<div class="as-hub-row"><b>${esc(u.name)}</b><span>Statut ${typeof sd === "function" ? sd(u) : u.status} · ${u.phase === "atHosp" ? "Transmission urgences" : "En transit"}</span></div>`).join("")}</div></div>` : ""}
      <div class="mdi-actions">
        ${canEngInt ? `<button type="button" class="btn acc-green" data-mdi-choose-hosp="${esc(h.id)}">🏥 Définir comme destination patient (#${activeInt.id})</button>` : ""}
        <button type="button" class="btn ${isPb ? "acc-green" : "red"}" data-hosp-plan-blanc="${esc(h.id)}">${isPb ? "✅ Lever le Plan Blanc" : "🚨 Déclencher Plan Blanc"}</button>
        <button type="button" class="btn acc-amber" data-open-building-evol="${esc("hosp:" + h.id)}">🏗️ Évolutions de cet hôpital</button>
        <button type="button" class="btn acc-blue" data-mdi-open-hosp-pane="1">🏥 Ouvrir la vue complète Hôpitaux</button>
      </div>`;
    return { icon: "🏥", title: h.n, sub: `${h.c || ""} · ${h.catTitle || "Établissement de Santé"}`, bodyHtml };
  }

  if(kind === "court"){
    const c = (typeof getCourts === "function") ? getCourts().find(x => String(x.id) === String(id)) : null;
    if(!c) return null;
    const activeEnq = (typeof G !== "undefined" && Array.isArray(G.enquetes))
      ? G.enquetes.filter(e => e.courtId === c.id && e.stage !== "classee")
      : [];
    const inTransit = activeEnq.filter(e => e.stage === "en_transfert");
    const inTrial = activeEnq.filter(e => e.stage === "au_tribunal");
    const waitPrison = activeEnq.filter(e => e.stage === "attente_prison");

    const trialsHtml = inTrial.length ? inTrial.map(e => {
      const info = (typeof getEnqInstructionInfo === "function") ? getEnqInstructionInfo(e) : null;
      const sName = e.suspect ? `${e.suspect.nom || ""} ${e.suspect.prenom || e.suspect.name || ""}`.trim() : e.id;
      const pct = info ? info.pct : 0;
      const eta = info ? `~${info.remSec}s (${pct}%)` : "En cours";
      const stp = info ? esc(info.stepLabel) : "Instruction en cours";
      return `<div class="as-hub-row"><div><b>⚖️ ${esc(sName)}</b> <span class="mut">(${esc(e.id)})</span><div class="mut">${stp}</div></div><b style="color:#a5b4fc">${eta}</b></div>`;
    }).join("") : `<div class="mut">Aucune audience ou instruction en cours actuellement.</div>`;

    const transitHtml = inTransit.length ? inTransit.map(e => {
      const sName = e.suspect ? `${e.suspect.nom || ""} ${e.suspect.prenom || e.suspect.name || ""}`.trim() : e.id;
      return `<div class="as-hub-row"><span>🚐 ${esc(e.courtEscortUnitName || "Escorte FDO")}</span><b>${esc(sName)}</b></div>`;
    }).join("") : `<div class="mut">Aucun transfert vers le greffe en cours.</div>`;

    const bodyHtml = `
      <div class="mdi-kpis">
        <div class="mdi-kpi"><small>Dossiers rattachés</small><b>${activeEnq.length}</b></div>
        <div class="mdi-kpi"><small>En instruction</small><b>${inTrial.length}</b></div>
        <div class="mdi-kpi"><small>Convois en route</small><b>${inTransit.length}</b></div>
        <div class="mdi-kpi"><small>Attente prison</small><b>${waitPrison.length}</b></div>
      </div>
      <div class="mdi-section"><h4>⚖️ Instructions & Audiences en direct</h4><div class="as-hub-list">${trialsHtml}</div></div>
      <div class="mdi-section"><h4>🚐 Transferts GAV ➔ Tribunal</h4><div class="as-hub-list">${transitHtml}</div></div>
      <div class="mdi-actions">
        <button type="button" class="btn acc-amber" data-open-building-evol="${esc("court:" + c.id)}">🏗️ Évolutions de ce tribunal</button>
        <button type="button" class="btn acc-blue" onclick="if(typeof closeMapInspector==='function')closeMapInspector();if(typeof openEnqTab==='function')openEnqTab()">⚖️ Ouvrir Enquêtes &amp; Justice</button>
      </div>`;
    return { icon: "⚖️", title: c.name, sub: `${c.level || "Tribunal Judiciaire & Parquet"} · ${c.address || c.commune || ""}`, bodyHtml };
  }

  if(kind === "prison"){
    const p = (typeof getPrisons === "function") ? getPrisons().find(x => String(x.id) === String(id)) : null;
    if(!p) return null;
    const list = (typeof G !== "undefined" && Array.isArray(G.enquetes)) ? G.enquetes : [];
    const inTransit = list.filter(e => e.prisonId === p.id && ["attente_prison", "transfert_prison", "ecrou_en_cours"].includes(e.stage));
    const st = (typeof getPrisonStats === "function") ? getPrisonStats(p.id) : null;
    const ps = (typeof getPrisonState === "function") ? getPrisonState(p.id) : null;
    const inmates = (ps && Array.isArray(ps.inmates)) ? ps.inmates : [];
    const pct = st && st.cap ? Math.min(100, Math.round((st.used / st.cap) * 100)) : 0;
    const barCol = st && st.riotActive ? "#ef4444" : (pct >= 90 ? "#ef4444" : (pct >= 70 ? "#f59e0b" : "#10b981"));

    const inmatesHtml = inmates.length ? inmates.map(m => {
      const remS = Math.max(0, Math.ceil(((m.releaseAt || now) - now) / 1000));
      const remTxt = remS >= 60 ? `${Math.floor(remS / 60)}m${remS % 60 < 10 ? "0" : ""}${remS % 60}s` : `${remS}s`;
      const wingLbl = m.wing === "high" ? "🔴 Haute sécurité" : "🟢 Basse sécurité";
      return `<div class="as-hub-row"><div><b>👤 ${esc(m.name)}</b> <span class="badge">${wingLbl}</span></div><b>${remTxt}</b></div>`;
    }).join("") : `<div class="mut">Aucun détenu écroué actuellement dans cet établissement.</div>`;

    const bodyHtml = `
      ${st && st.riotActive ? `<div style="background:#5c1118;border:1px solid #ef4444;color:#fecaca;padding:10px 12px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><b>🚨 ÉMEUTE EN COURS !</b><div class="mut">Les admissions sont bloquées jusqu'à intervention ERIS / FDO.</div></div><button type="button" class="btn btn-sm red" data-prison-riot-go="${esc(p.id)}">🛡️ Engager ERIS / FDO Anti-émeute</button></div>` : ""}
      ${st ? `<div class="mdi-kpis">
        <div class="mdi-kpi"><small>Occupation totale</small><b style="color:${barCol}">${st.used} / ${st.cap} (${pct}%)</b></div>
        <div class="mdi-kpi"><small>🟢 Basse sécurité</small><b>${st.usedLow} / ${st.capLow}</b></div>
        <div class="mdi-kpi"><small>🔴 Haute sécurité</small><b>${st.usedHigh} / ${st.capHigh}</b></div>
        <div class="mdi-kpi"><small>Tension interne</small><b style="color:${st.tension >= 70 ? "#ef4444" : (st.tension >= 45 ? "#f59e0b" : "#10b981")}">${st.tension}%</b></div>
      </div>` : ""}
      <div class="mdi-section">
        <h4>⛓️ Registre des détenus (${inmates.length}) · Convois en approche : ${inTransit.length}</h4>
        <div class="as-hub-list">${inmatesHtml}</div>
      </div>
      <div class="mdi-actions">
        <button type="button" class="btn acc-blue" data-prison-open-mgr="1" data-mdi-close-only="1">⛓️ Gérer toutes les prisons</button>
        <button type="button" class="btn acc-green" data-prison-expand="${esc(p.id)}">🏗️ Construire +4 cellules (12 000 €)</button>
        <button type="button" class="btn acc-amber" data-open-building-evol="${esc("prison:" + p.id)}">🏗️ Évolutions de cette prison</button>
      </div>`;
    return { icon: st && st.riotActive ? "🚨" : "⛓️", title: p.name, sub: `${p.kindLabel || "Établissement pénitentiaire"} · ${p.commune || ""}`, bodyHtml };
  }

  if(kind === "unit"){
    const u = (typeof G !== "undefined" && Array.isArray(G.units)) ? G.units.find(x => String(x.id) === String(id)) : null;
    if(!u) return null;
    const col = (typeof TYPES !== "undefined" && TYPES[u.t] && TYPES[u.t].c) || "#38bdf8";
    const stLabel = (typeof sd === "function" ? sd(u) : u.status);
    const stName = (typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, stLabel) : ((typeof STL !== "undefined" && STL[stLabel]) || "En service"));
    const isCri = !!(u.mission && u.mission.isCrise);
    const isSec = !!(u.mission && u.mission.isSecondary);
    const isEnq = !!(u.mission && u.mission.isEnquete);
    const mLabel = u.mission ? (isCri ? `Crise ${u.mission.criseId || u.mission.id}` : `Intervention #${u.mission.id}`) : "Aucune mission";
    const remSec = (u.phase && u.phase !== "idle" && typeof remain === "function") ? (remain(u) || 0) : 0;
    const svg = (typeof vehSVG === "function") ? vehSVG(u.t, { w: 96, lit: typeof vehLightsOn === "function" ? vehLightsOn(u) : false }) : "";

    const bodyHtml = `
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#081629;border:1px solid #1b3a63;border-radius:8px;padding:12px">
        <div>${svg}</div>
        <div style="flex:1;min-width:200px">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
            <span class="tb" style="background:${col}">${esc(u.t)}</span>
            <span class="st s${stLabel}">Statut ${stLabel}</span>
            <b>${esc(stName)}</b>
            ${u.brokenDown ? `<span class="as-broken-pill">🔧 PANNE MÉCANIQUE</span>` : ""}
            ${typeof renderUnitEnergyHtml === "function" ? renderUnitEnergyHtml(u) : ""}
          </div>
          <div class="mut">Caserne d'attache : <b>${esc(u.st || "Base")}</b></div>
          <div class="mut">Affectation : <b>${esc(mLabel)}</b>${remSec > 0 ? ` · Restant : <b>${typeof fmtMinSec === "function" ? fmtMinSec(remSec) : remSec + "s"}</b>` : ""}</div>
          ${u.waterCap > 0 ? `<div style="color:#7dd3fc;margin-top:4px">💧 Citerne : <b>${Math.round(u.waterLevel || 0).toLocaleString("fr-FR")} / ${u.waterCap.toLocaleString("fr-FR")} L</b></div>` : ""}
        </div>
      </div>
      <div class="mdi-actions">
        <button type="button" class="btn acc-blue" data-mdi-focus-unit="${esc(u.id)}">🎯 Suivre sur la carte</button>
        ${u.mission && u.mission.id && !isCri ? `<button type="button" class="btn acc-green" data-mdi-open-mission="${esc(isSec ? ("SEC-" + String(u.mission.id).replace(/^SEC-/i, "")) : (isEnq ? String(u.mission.id) : u.mission.id))}">📂 Ouvrir l'intervention #${esc(u.mission.id)}</button>` : ""}
        ${u.mission && isCri ? `<button type="button" class="btn acc-green" data-mdi-open-crise="${esc(u.mission.criseId || u.mission.id)}">🏛️ Ouvrir Crise COD</button>` : ""}
        ${u.brokenDown ? `<button type="button" class="btn acc" data-as-repair-unit="${esc(u.id)}">🔧 Envoyer dépannage VAT / DEP</button>` : ""}
      </div>`;
    return { icon: "🚒", title: u.name, sub: `${(typeof TYPES !== "undefined" && TYPES[u.t] && TYPES[u.t].n) || u.t} · ${u.st || ""}`, bodyHtml };
  }

  return null;
}

function openMapInspector(kind, id){
  if(kind === "int"){
    const it = (typeof G !== "undefined" && Array.isArray(G.ints)) ? G.ints.find(x => x && String(x.id) === String(id)) : null;
    if(!it) return false;
    closeMapInspector();
    if(typeof cur !== "undefined") cur = it.id;
    if(typeof curCrise !== "undefined") curCrise = null;
    if(typeof focus !== "undefined") focus = { t: "i", id: it.id };
    const targetTab = (it.units && it.units.length) ? "intradio" : "res";
    if(typeof openPaneModal === "function") openPaneModal(targetTab, { noDraw: true });
    else if(typeof tab !== "undefined") tab = targetTab;
    if(typeof sync === "function") sync();
    return true;
  }

  if(["station", "hospital", "court", "prison"].includes(kind) && typeof window.selectBuildingForEvolution === "function"){
    window.selectBuildingForEvolution(kind, id);
  }
  _bindMapDetailChrome();
  const data = buildMapInspectorData(kind, id);
  if(!data) return false;
  _mapInspectorTarget = { kind, id };
  if(typeof document !== "undefined"){
    const bd = document.getElementById("mapDetailBackdrop");
    const md = document.getElementById("mapDetailModal");
    const ic = document.getElementById("mapDetailIcon");
    const ti = document.getElementById("mapDetailTitle");
    const sb = document.getElementById("mapDetailSub");
    const bo = document.getElementById("mapDetailBody");
    if(ic) ic.textContent = data.icon || "📌";
    if(ti) ti.textContent = data.title || "Fiche détaillée";
    if(sb) sb.textContent = data.sub || "";
    if(bo) bo.innerHTML = data.bodyHtml || "";
    if(bd) bd.hidden = false;
    if(md) md.hidden = false;
  }
  return data;
}

function closeMapInspector(){
  _mapInspectorTarget = null;
  if(typeof document !== "undefined"){
    const bd = document.getElementById("mapDetailBackdrop");
    const md = document.getElementById("mapDetailModal");
    if(bd) bd.hidden = true;
    if(md) md.hidden = true;
  }
}

function refreshMapInspector(){
  if(!_mapInspectorTarget || typeof document === "undefined") return;
  const md = document.getElementById("mapDetailModal");
  if(!md || md.hidden) return;
  const data = buildMapInspectorData(_mapInspectorTarget.kind, _mapInspectorTarget.id);
  if(!data) { closeMapInspector(); return; }
  const bo = document.getElementById("mapDetailBody");
  if(bo && bo._lastHtml !== data.bodyHtml){
    bo._lastHtml = data.bodyHtml;
    bo.innerHTML = data.bodyHtml;
  }
}

window.buildMapInspectorData = buildMapInspectorData;
window.openMapInspector = openMapInspector;
window.refreshMapInspector = refreshMapInspector;
window.closeMapInspector = closeMapInspector;
window.refreshMapInspector = refreshMapInspector;
