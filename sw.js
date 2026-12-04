// Service Worker First Responder 112 France (BÊTA v6.9.4)
// Cache le socle applicatif (dont scripts chargés dynamiquement & Leaflet) tout en laissant /api/* et les vidéos MP4 en direct réseau.
const CACHE_NAME = "fr112-shell-v6940";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./privacy.html",
  "./favicon.ico",
  "./style.css?v=6940",
  "./manifest.webmanifest",
  "./changelog.json",
  "./assets/logo.jpg",
  "./assets/banner.jpg",
  "./assets/crises/deraillement_train.jpg",
  "./assets/crises/attentat_crise.jpg",
  "./assets/crises/tempete_rouge.jpg",
  "./assets/crises/inondation_majeure.jpg",
  "./assets/crises/manifestation_ampleur.jpg",
  "./assets/crises/protection_vip.jpg",
  "./assets/crises/crash_avion.jpg",
  "./assets/crises/crise_seveso.jpg",
  "./assets/crises/alerte_epidemie.jpg",
  "./assets/crises/effondrement_immeuble.jpg",
  "./assets/crises/feu_foret_majeur.jpg",
  "./assets/crises/carambolage_autoroute.jpg",
  "./assets/crises/feu_paquebot.jpg",
  "./assets/crises/maree_noire.jpg",
  "./assets/crises/naufrage_ferry.jpg",
  "./assets/crises/conteneurs_toxiques_mer.jpg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon.png",
  "./caen-data.js",
  "./data.js",
  "./dotations.js",
  "./units-extra.js",
  "./departements.js?v=6940",
  "./settings.js?v=6940",
  "./ai.js?v=6940",
  "./scenarios.js?v=6940",
  "./missions-speciales.js?v=6940",
  "./actions-incendie.js?v=6940",
  "./geo.js?v=6940",
  "./sim.js?v=6940",
  "./rewards.js?v=6940",
  "./radio.js?v=6940",
  "./provider.js?v=6940",
  "./vehicles.js?v=6940",
  "./map.js?v=6940",
  "./ui.js?v=6940",
  "./sessions.js?v=6940",
  "./net-sync.js?v=6940",
  "./salle.js?v=6940",
  "./bugs.js?v=6940",
  "./salle-chat.js?v=6940",
  "./ai-player.js?v=6940",
  "./mobile.js?v=6940",
  "./perms.js?v=6940",
  "./conv.js?v=6940",
  "./accounts-sync.js?v=6940",
  "./moyens-speciaux.js?v=6940",
  "./activites.js?v=6940",
  "./enquetes.js?v=6940",
  "./cellule-crise.js?v=6940",
  "./flotte-budget.js?v=6940",
  "./alertes-speciales.js?v=6940",
  "./groupements-pass.js?v=6940",
  "./questions.js?v=6940",
  "./modes.js?v=6940",
  "./tuto-session.js?v=6940",
  "./pwa.js?v=6940"
];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(CORE_ASSETS.map(url => cache.add(url).catch(() => null)))
    )
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("fr112-shell-") && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (!req || req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }

  // Mettre en cache les ressources Leaflet statiques (unpkg.com) pour le démarrage hors-ligne PWA
  if (url.origin === "https://unpkg.com" && url.pathname.startsWith("/leaflet@")) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if (res && (res.ok || res.type === "opaque")) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }))
    );
    return;
  }

  // Ne jamais intercepter d'autres domaines tiers (OSM, OSRM, BAN, Google Fonts, Gemini, etc.)
  if (url.origin !== self.location.origin) return;
  // Les routes backend (/api/*), les vidéos (HTTP 206 Range), les URLs avec jeton sensible et les requêtes horodatées (?t=) restent en direct
  if (url.pathname.startsWith("/api/") || url.pathname === "/departements/progress.json" || url.pathname === "/departements/hopitaux-update.json") return;
  if (url.searchParams.has("token") || url.searchParams.has("action") || url.searchParams.has("t")) return;
  if (req.headers.has("range") || /\.(mp4|webm|m4v|mov)$/i.test(url.pathname)) return;

  // Images statiques (engins, logo, icônes) : cache d'abord, puis réseau
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }))
    );
    return;
  }

  // Pages, CSS, scripts (y compris /departements/*.js visités) : réseau d'abord, repli cache en hors-ligne
  const isNav = req.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html";
  event.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => {
      if (isNav) {
        return caches.match(req, { ignoreSearch: true })
          .then(m => m || caches.match("./index.html") || caches.match("./"));
      }
      return caches.match(req).then(m => m || caches.match(req, { ignoreSearch: true }));
    })
  );
});
