#!/usr/bin/env node
// =========================================================================
// First Responder 112 France — Générateur de vidéos HD de catastrophes
// Utilise l'API officielle Google Gemini Interactions (gemini-omni-1.2-flash)
// en mode image-to-video à partir des 12 scènes françaises assets/crises/*.jpg.
//
// Usage :
//   GEMINI_API_KEY="votre-cle" node tools/generate-crise-videos.js
//   GEMINI_API_KEY="votre-cle" node tools/generate-crise-videos.js --only feu_foret_majeur
//   node tools/generate-crise-videos.js --dry-run
//
// Options :
//   --only <id1,id2>   Générer uniquement certains scénarios (ex. test sur 1 vidéo)
//   --duration <3..15> Durée en secondes (défaut: 6)
//   --resolution <res> 360p | 720p | 1080p (défaut: 720p)
//   --model <id>       Modèle Gemini Omni (défaut: gemini-omni-1.2-flash)
//   --concurrency <n>  Appels parallèles max (défaut: 2)
//   --loop             Utiliser l'image comme 1re et dernière frame (boucle fermée)
//   --force            Régénérer même si le fichier .mp4 existe déjà
//   --dry-run          Valider les 12 scènes et estimer le coût sans appel API
// =========================================================================
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

function resolveApiKey() {
  const direct = (process.env.GEMINI_API_KEY || "").trim();
  if (direct) return direct;
  if (process.platform === "win32") {
    for (const scope of ["User", "Machine"]) {
      try {
        const v = execFileSync("powershell.exe", [
          "-NoProfile", "-Command",
          `[Environment]::GetEnvironmentVariable('GEMINI_API_KEY','${scope}')`
        ], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
        if (v) return v;
      } catch (e) {}
    }
  }
  return "";
}

const ROOT = path.resolve(__dirname, "..");
const CRISES_DIR = path.join(ROOT, "assets", "crises");
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-omni-1.2-flash";
const FALLBACK_MODEL = "gemini-omni-1.1-flash";

const SCENES = [
  {
    id: "deraillement_train",
    label: "Déraillement de train voyageurs (ORSEC NOVI)",
    prompt: "Use this image as the starting frame. Continuous unbroken aerial drone surveillance shot slowly drifting over the derailed French regional train coaches along the tracks. Thick gray smoke rises steadily from a tilted carriage, French red fire trucks and ambulances flash vivid blue emergency beacons in sync, firefighters in dark navy bunker gear with yellow helmets walk briskly along the embankment coordinating rescue hoses. Photorealistic broadcast news helicopter footage, subtle natural camera micro-shake, no scene cuts, no text overlays, no dialogue. Sound design: distant French two-tone emergency sirens, low helicopter rotor hum, wind and crackling debris."
  },
  {
    id: "attentat_crise",
    label: "Alerte Vigipirate Urgence Attentat (Plan Blanc)",
    prompt: "Use this image as the starting frame. Continuous unbroken dusk surveillance camera shot of a cordoned French city square during a major emergency response. Intense blue flashing lights from French Police Nationale vans, RAID tactical vehicles, and red SDIS ambulances reflect across the wet cobblestones and historic stone facades. Responders in high-visibility vests and tactical officers establish a security perimeter and wave vehicles through. Realistic handheld news footage, no violence, no gore, no scene cuts, no text overlays, no dialogue. Sound design: muffled French police and ambulance two-tone sirens echoing in the urban square, distant radio chatter."
  },
  {
    id: "tempete_rouge",
    label: "Tempête majeure Vigilance Rouge",
    prompt: "Use this image as the starting frame. Continuous unbroken wide-angle storm surveillance shot on a windswept French coastal town during a red-alert Atlantic storm. Torrential diagonal rain lashes the street, trees bend violently in hurricane-force gusts, sea spray surges over the seawall, and fallen branches jitter in the wind while French firefighters with flashing blue roof beacons inspect a blocked road. Photorealistic documentary footage, natural storm camera vibration, no scene cuts, no text overlays, no dialogue. Sound design: howling gale-force wind, heavy driving rain, crashing waves, distant thunder."
  },
  {
    id: "inondation_majeure",
    label: "Inondation / Crue majeure (ORSEC)",
    prompt: "Use this image as the starting frame. Continuous unbroken elevated drone shot gliding slowly above a flooded French town street. Brown swirling floodwaters rush past half-submerged cars and storefronts, steady rain creates ripples across the water surface, and French Civil Security and firefighter inflatable rescue boats move carefully along the flooded avenue with flashing blue beacons reflecting on the water. Photorealistic emergency footage, no scene cuts, no text overlays, no dialogue. Sound design: rushing floodwater current, steady rain, distant outboard boat motor and muffled sirens."
  },
  {
    id: "manifestation_ampleur",
    label: "Manifestation d'ampleur (Maintien de l'ordre)",
    prompt: "Use this image as the starting frame. Continuous unbroken elevated wide-angle surveillance shot over a major French boulevard during a large tense street demonstration at dusk. Dense drifting smoke plumes from flares billow past streetlamps, glowing red flares shimmer in the haze, and rows of French CRS and Gendarmerie Mobile vans flash intense blue strobe lights along the perimeter line. Photorealistic news drone footage, no graphic violence, no scene cuts, no text overlays, no dialogue. Sound design: distant crowd murmur, muffled chanting, wind, distant siren and crackling flare hiss."
  },
  {
    id: "protection_vip",
    label: "Protection personnalité VIP & Escorte officielle",
    prompt: "Use this image as the starting frame. Continuous unbroken tracking aerial shot following an official French presidential and VIP motorcade gliding smoothly down a tree-lined French avenue. Gendarmerie motorcycle outriders in formation lead sleek black official sedans escorted by blue-flashing police vehicles, flags fluttering subtly on the hoods, sunlight reflecting off polished bodywork as traffic yields cleanly at intersections. Photorealistic broadcast coverage, smooth gimbal motion, no scene cuts, no text overlays, no dialogue. Sound design: motorcycle escort engines, brisk French official two-tone sirens, gentle urban breeze."
  },
  {
    id: "crash_avion",
    label: "Crash d'avion (ORSEC Aéro / Plan SATER)",
    prompt: "Use this image as the starting frame. Continuous unbroken wide aerial drone shot orbiting slowly above an emergency aviation crash response near a French runway perimeter. Dense dark smoke plumes billow upward from the damaged fuselage while red airport ARFF fire tenders spray powerful white foam arcs across the wreckage, surrounded by flashing blue beacons of SDIS fire engines and SAMU ambulances. Photorealistic emergency footage, no visible victims, no scene cuts, no text overlays, no dialogue. Sound design: roaring foam cannons, distant fire crackle, multi-tone French emergency sirens, helicopter rotor hum."
  },
  {
    id: "crise_seveso",
    label: "Accident industriel SEVESO (PPI)",
    prompt: "Use this image as the starting frame. Continuous unbroken wide drone surveillance shot hovering at a safe distance from a French industrial chemical plant at twilight. Towering orange flames and thick swirling dark smoke rise from industrial storage tanks into the overcast sky, while French firefighters and hazmat CMIC units deploy high-capacity water monitors and bright flashing blue beacons along the outer perimeter road. Photorealistic broadcast footage, no scene cuts, no text overlays, no dialogue. Sound design: deep industrial fire roar, pressurized water jets, howling plant warning siren, distant emergency sirens."
  },
  {
    id: "alerte_epidemie",
    label: "Alerte Épidémie / NRBC Biologique (ORSEC Sanitaire)",
    prompt: "Use this image as the starting frame. Continuous unbroken steady camera shot outside a modern French university hospital courtyard where white inflatable mobile medical triage tents and SAMU command posts are deployed. Medical personnel in white and yellow protective medical coveralls walk calmly near the triage tent entrance checking clipboards while French SAMU ambulances and red fire service support vehicles idle with flashing blue roof beacons under crisp evening floodlights. Photorealistic documentary broadcast footage, subtle natural camera motion, no scene cuts, no text overlays, no dialogue. Sound design: soft mobile generator hum, gentle ventilation airflow, quiet evening courtyard ambiance and distant ambulance arrival."
  },
  {
    id: "effondrement_immeuble",
    label: "Effondrement d'immeuble (ORSEC USAR / NOVI)",
    prompt: "Use this image as the starting frame. Continuous unbroken elevated crane/drone shot slowly panning over a collapsed French urban apartment building surrounded by billowing concrete dust. French USAR firefighters with helmet headlamps and search-and-rescue teams coordinate near the rubble perimeter alongside aerial ladder trucks and SAMU ambulances pulsing vivid blue beacons through the dusty air. Photorealistic emergency broadcast footage, no graphic injury, no scene cuts, no text overlays, no dialogue. Sound design: settling dust and distant creaking debris, heavy rescue generators, distant two-tone sirens."
  },
  {
    id: "feu_foret_majeur",
    label: "Méga-feu de forêt & Interface urbaine (ORSEC)",
    prompt: "Use this image as the starting frame. Continuous unbroken aerial helicopter surveillance shot sweeping slowly over a massive French wildfire crowning across dry pine hills at twilight. Bright orange flames surge across the ridge, glowing embers drift upward through thick backlit smoke clouds, and red French CCF forest fire trucks parked along a firebreak spray heavy water streams with flashing blue roof beacons. Photorealistic news footage, no scene cuts, no text overlays, no dialogue. Sound design: intense roaring wildfire crackle, rushing hot wind, distant water bomber prop hum and fire sirens."
  },
  {
    id: "carambolage_autoroute",
    label: "Carambolage massif autoroutier (ORSEC Autoroute)",
    prompt: "Use this image as the starting frame. Continuous unbroken elevated drone surveillance shot gliding slowly above a major multi-vehicle highway pileup on a misty French motorway. Wisps of steam and gray smoke drift from damaged trucks and cars, yellow DIR motorway patrol signage arrows flash brightly, and a dense column of French red SDIS fire trucks, Gendarmerie patrol cars, and white SAMU ambulances pulse blue beacons across the blocked lanes. Photorealistic news footage, no graphic injury, no scene cuts, no text overlays, no dialogue. Sound design: highway wind, muffled multi-tone French emergency sirens, distant helicopter rotor."
  },
  {
    id: "feu_paquebot",
    label: "Incendie sur paquebot de croisière en mer (ORSEC Maritime / NOVI Mer)",
    prompt: "Use this image as the starting frame. Continuous unbroken aerial broadcast news helicopter shot orbiting slowly over the burning passenger cruise ship off the French Normandy coast. Thick billowing dark smoke and glowing orange flames surge upward from the upper decks while the two red maritime fireboats spray powerful steady arcs of white water and foam directly into the fire. The orange French SNSM rescue lifeboats pitch gently in the choppy Channel waves approaching the hull while the yellow-and-red Dragon rescue helicopter hovers steadily overhead. Photorealistic live news cinematography, natural ocean spray and subtle helicopter camera vibration, no scene cuts, no text overlays, no dialogue. Sound design: roaring pressurized fireboat water monitors, ocean waves, strong coastal wind, ship emergency horn, helicopter rotor wash."
  },
  {
    id: "maree_noire",
    label: "Marée noire majeure / Naufrage pétrolier (Plan POLMAR Mer & Terre)",
    prompt: "Use this image as the starting frame. Continuous unbroken aerial drone surveillance shot gliding smoothly above the grounded oil tanker and spreading dark iridescent crude oil slick off the French Normandy cliffs. The two orange-and-white French POLMAR anti-pollution ships move steadily through the swell towing the bright orange floating containment booms to encircle the slick, while the navy-blue Gendarmerie Maritime patrol boat pulses its vivid blue roof beacon on the perimeter and the rescue helicopter banks slowly overhead. Photorealistic live documentary news footage, natural choppy ocean swells and coastal spray, no scene cuts, no text overlays, no dialogue. Sound design: crashing coastal waves, rushing sea wind, steady marine diesel boat engines, distant helicopter rotor hum."
  },
  {
    id: "naufrage_ferry",
    label: "Naufrage / Collision de ferry en mer (ORSEC Maritime / NOVI / SATER Mer)",
    prompt: "Use this image as the starting frame. Continuous unbroken aerial broadcast helicopter shot slowly panning around the heavily listing passenger ferry taking on water in choppy grey English Channel seas. Waves wash across the tilted hull while bright orange covered life rafts bob in the swell, orange-and-white French SNSM lifeboats and the red rescue RHIB maneuver through the spray with flashing blue beacons, the red fireboat pumps water alongside, and the yellow-and-red Dragon helicopter hovers low kicking up circular white sea spray as it hoists a rescuer. Photorealistic live maritime news footage, no graphic injury, no scene cuts, no text overlays, no dialogue. Sound design: intense helicopter rotor wash over water, howling Channel sea wind, crashing waves, marine outboard engines, distant maritime distress horn."
  },
  {
    id: "conteneurs_toxiques_mer",
    label: "Cargo chimique en avarie / Perte de conteneurs toxiques (ORSEC Maritime NRBC)",
    prompt: "Use this image as the starting frame. Continuous unbroken elevated drone surveillance shot orbiting slowly above the damaged chemical container ship off a misty French port breakwater. Dense pale greenish-white toxic chemical vapor and dark smoke billow across the choppy sea from the ruptured and floating containers while the red French fireboat sprays a wide pressurized white water curtain to knock down the cloud, the orange-and-white POLMAR hazmat ship holds position upwind with flashing beacons and floating booms, and the dark blue Gendarmerie Maritime patrol boat flashes vivid blue beacons securing the maritime perimeter. Photorealistic news footage, no scene cuts, no text overlays, no dialogue. Sound design: roaring pressurized water curtain spray, crashing harbour waves, brisk coastal wind, chemical hiss, distant port alarm horn."
  }
];

function parseArgs(argv) {
  const opts = {
    only: null,
    duration: 6,
    resolution: "720p",
    model: DEFAULT_MODEL,
    concurrency: 2,
    loop: false,
    force: false,
    dryRun: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--loop") opts.loop = true;
    else if (a === "--only" && argv[i + 1]) opts.only = argv[++i].split(",").map(s => s.trim()).filter(Boolean);
    else if (a === "--duration" && argv[i + 1]) opts.duration = Math.max(3, Math.min(15, parseInt(argv[++i], 10) || 6));
    else if (a === "--resolution" && argv[i + 1]) opts.resolution = String(argv[++i]).trim();
    else if (a === "--model" && argv[i + 1]) opts.model = String(argv[++i]).trim();
    else if (a === "--concurrency" && argv[i + 1]) opts.concurrency = Math.max(1, Math.min(4, parseInt(argv[++i], 10) || 2));
  }
  if (opts.loop && opts.duration > 10) opts.duration = 10;
  return opts;
}

function redact(str, apiKey) {
  let out = String(str || "");
  if (apiKey && apiKey.length >= 8) out = out.split(apiKey).join("[REDACTED_KEY]");
  out = out.replace(/AIza[0-9A-Za-z_\-]{20,}/g, "[REDACTED_KEY]");
  out = out.replace(/([?&]key=)[^&\s"']+/gi, "$1[REDACTED]");
  return out;
}

function extractVideoOutput(json) {
  if (json && json.output_video && (json.output_video.data || json.output_video.uri)) {
    return json.output_video;
  }
  const steps = Array.isArray(json && json.steps) ? json.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const st = steps[i];
    if (!st || !Array.isArray(st.content)) continue;
    for (const part of st.content) {
      if (part && part.type === "video" && (part.data || part.uri)) return part;
    }
  }
  return null;
}

async function downloadFileUri(uri, apiKey) {
  const m = /files\/([a-zA-Z0-9_-]+)/.exec(String(uri || ""));
  const fileId = m ? m[1] : null;
  if (fileId) {
    for (let i = 0; i < 60; i++) {
      const rSt = await fetch(`${API_BASE}/files/${encodeURIComponent(fileId)}`, {
        headers: { "x-goog-api-key": apiKey }
      });
      if (rSt.ok) {
        const j = await rSt.json().catch(() => ({}));
        if (j.state === "ACTIVE" || !j.state) break;
        if (j.state === "FAILED") throw new Error("Traitement fichier vidéo échoué côté Gemini API.");
      }
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  const dlUrl = fileId
    ? `${API_BASE}/files/${encodeURIComponent(fileId)}:download?alt=media`
    : uri;
  const res = await fetch(dlUrl, { headers: { "x-goog-api-key": apiKey } });
  if (!res.ok) throw new Error(`Téléchargement vidéo HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function generateOne(scene, opts, apiKey) {
  const imgPath = path.join(CRISES_DIR, `${scene.id}.jpg`);
  const outPath = path.join(CRISES_DIR, `${scene.id}.mp4`);
  if (!fs.existsSync(imgPath)) {
    throw new Error(`Image source introuvable : ${imgPath}`);
  }
  if (!opts.force && fs.existsSync(outPath) && fs.statSync(outPath).size > 50000) {
    console.log(`  [SKIP] ${scene.id}.mp4 existe déjà (${fs.statSync(outPath).size} octets)`);
    return { id: scene.id, skipped: true, path: outPath };
  }

  const base64Img = fs.readFileSync(imgPath).toString("base64");
  const input = [{ type: "image", data: base64Img, mime_type: "image/jpeg" }];
  let promptText = scene.prompt;
  if (opts.loop) {
    input.push({ type: "image", data: base64Img, mime_type: "image/jpeg" });
    promptText = promptText.replace(
      "Use this image as the starting frame.",
      "Use this image as both the starting frame and the final frame for a seamless loop."
    );
  }
  input.push({ type: "text", text: promptText });

  const modelsToTry = opts.model === DEFAULT_MODEL ? [DEFAULT_MODEL, FALLBACK_MODEL] : [opts.model];
  let lastErr = null;

  for (const model of modelsToTry) {
    const t0 = Date.now();
    console.log(`  [GEN] ${scene.id} (${opts.duration}s, ${opts.resolution}, ${model})…`);
    const body = {
      model,
      input,
      response_format: {
        type: "video",
        aspect_ratio: "16:9",
        duration: `${opts.duration}s`,
        resolution: opts.resolution
      }
    };
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 10 * 60 * 1000);
    try {
      const res = await fetch(`${API_BASE}/interactions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(body),
        signal: ac.signal
      });
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch (e) {}

      if (!res.ok) {
        const msg = (json && json.error && json.error.message) || text.slice(0, 300);
        lastErr = new Error(`HTTP ${res.status} (${model}): ${redact(msg, apiKey)}`);
        if ((res.status === 404 || /not found|unsupported/i.test(msg)) && model !== modelsToTry[modelsToTry.length - 1]) {
          console.warn(`  [WARN] ${model} indisponible, bascule vers ${FALLBACK_MODEL}…`);
          continue;
        }
        throw lastErr;
      }

      const vid = extractVideoOutput(json);
      if (!vid) {
        throw new Error(`Réponse sans flux vidéo pour ${scene.id} (status=${json && json.status})`);
      }

      const buf = vid.data
        ? Buffer.from(vid.data, "base64")
        : await downloadFileUri(vid.uri, apiKey);

      if (!buf || buf.length < 10000) {
        throw new Error(`Fichier vidéo généré invalide ou vide (${buf ? buf.length : 0} octets)`);
      }

      const tmp = outPath + ".tmp";
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, outPath);
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`  [OK] ${scene.id}.mp4 (${(buf.length / 1048576).toFixed(2)} Mo en ${sec}s)`);
      return { id: scene.id, ok: true, size: buf.length, path: outPath };
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error(`Échec génération ${scene.id}`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const selected = opts.only
    ? SCENES.filter(s => opts.only.includes(s.id))
    : SCENES.slice();

  if (!selected.length) {
    console.error("Aucun scénario sélectionné. IDs valides :", SCENES.map(s => s.id).join(", "));
    process.exit(2);
  }

  const estCostUsd = (selected.length * opts.duration * 0.10).toFixed(2);
  console.log(`=== Génération vidéos catastrophes FR112 (${selected.length} scène(s), ${opts.duration}s, ${opts.resolution}, ${opts.model}) ===`);
  console.log(`Estimation indicative Gemini Omni Flash (720p ~0,10 $/s) : ~${estCostUsd} $ USD`);

  if (opts.dryRun) {
    for (const s of selected) {
      const imgExists = fs.existsSync(path.join(CRISES_DIR, `${s.id}.jpg`));
      const mp4Exists = fs.existsSync(path.join(CRISES_DIR, `${s.id}.mp4`));
      console.log(`  - ${s.id.padEnd(24)} | jpg=${imgExists ? "OK" : "MANQUANT"} | mp4=${mp4Exists ? "DEJA PRESENT" : "A GENERER"} | ${s.label}`);
    }
    return;
  }

  const apiKey = resolveApiKey();
  if (!apiKey) {
    console.error("ERREUR : variable d'environnement GEMINI_API_KEY non définie.");
    console.error("Définissez-la dans PowerShell :");
    console.error('  [Environment]::SetEnvironmentVariable("GEMINI_API_KEY", "VOTRE_CLE", "User")');
    process.exit(3);
  }

  const queue = selected.slice();
  const failures = [];
  const workers = Array.from({ length: Math.min(opts.concurrency, queue.length) }, async () => {
    while (queue.length) {
      const s = queue.shift();
      try {
        await generateOne(s, opts, apiKey);
      } catch (e) {
        console.error(`  [ERR] ${s.id} : ${redact(e.message, apiKey)}`);
        failures.push({ id: s.id, error: redact(e.message, apiKey) });
      }
    }
  });
  await Promise.all(workers);

  if (failures.length) {
    console.error(`\nTerminé avec ${failures.length} échec(s) :`);
    failures.forEach(f => console.error(`  - ${f.id}: ${f.error}`));
    process.exit(1);
  }
  console.log("\n=== Toutes les vidéos demandées ont été générées avec succès ! ===");
}

main().catch(err => {
  console.error("ECHEC:", redact(err.message, process.env.GEMINI_API_KEY));
  process.exit(1);
});
