#!/usr/bin/env node
// =========================================================================
// Générateur des données départementales de First Responder 112 France
//
// Pour chaque département, il télécharge :
//   - les communes (population, position)          → geo.api.gouv.fr
//   - casernes, hôpitaux, police, gendarmerie,
//     autoroutes, plages et lacs                    → OpenStreetMap (Overpass)
// puis écrit departements/<code>.js (même format que le Calvados) et
// departements/index.js (liste des départements disponibles).
//
// Les casernes, hôpitaux et forces de l'ordre sont réels (OpenStreetMap).
// Le parc d'engins de chaque caserne est ESTIMÉ selon sa taille.
//
//   node build-departements.js all            # tous (sauf 14, fait à la main)
//   node build-departements.js 61 50 27       # quelques départements
//   options : --out=/var/www/html/departements  --force (refaire les existants)
// =========================================================================
"use strict";
const fs = require("fs");
require("dns").setDefaultResultOrder("ipv4first"); // certains conteneurs n'ont pas d'IPv6 sortant
const path = require("path");
let hospUpdater = null;
try { hospUpdater = require("./update-hopitaux-sae.js"); } catch (e) {}

const args = process.argv.slice(2);
const opt = k => { const a = args.find(x => x.startsWith("--" + k + "=")); return a ? a.split("=")[1] : null; };
const OUT = opt("out") || path.join(__dirname, "..", "departements");
const FORCE = args.includes("--force");
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];

const ALL = ["01","02","03","04","05","06","07","08","09","10","11","12","13","15","16","17","18","19","2A","2B","21","22","23","24","25","26","27","28","29","30","31","32","33","34","35","36","37","38","39","40","41","42","43","44","45","46","47","48","49","50","51","52","53","54","55","56","57","58","59","60","61","62","63","64","65","66","67","68","69","70","71","72","73","74","75","76","77","78","79","80","81","82","83","84","85","86","87","88","89","90","91","92","93","94","95","971","972","973","974","976"];
const COASTAL = new Set(["06","11","13","14","17","2A","2B","22","29","30","33","34","35","40","44","50","56","59","62","64","66","76","80","83","85","971","972","973","974","976"]);
const FORESTFIRE = new Set(["04","05","06","07","09","11","12","13","2A","2B","24","26","30","31","32","33","34","40","46","47","48","64","65","66","81","82","83","84","971","972","973","974","976"]);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(b[0] - a[0]), dn = r(b[1] - a[1]);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const UP = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/Œ/g, "OE");
const short = s => UP(s).replace(/^(SAINT|SAINTE|LE|LA|LES)[ -]/, "").replace(/[^A-Z]/g, "").slice(0, 3) || "XXX";

async function getJSON(url, init, tries = 3, timeoutMs = 60000){
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, Object.assign({ headers: { "User-Agent": "FR112-generateur/1.0 (jeu de simulation)" }, signal: AbortSignal.timeout(timeoutMs) }, init || {}));
      if (r.status === 429 || r.status >= 500) throw new Error("HTTP " + r.status);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) { last = e; await sleep(5000 * (i + 1)); }
  }
  throw last;
}

async function overpass(q){
  let last;
  // Les serveurs Overpass sont souvent saturés : plusieurs tours sur tous les miroirs
  for (let round = 0; round < 4; round++) {
    for (const ep of OVERPASS) {
      try {
        const j = await getJSON(ep, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "FR112-generateur/1.0" } }, 1, 280000);
        // Un serveur saturé répond parfois « 200 » avec une erreur dans « remark » et une liste vide
        if (j && j.remark && /error|timed out|out of memory|runtime/i.test(j.remark)) throw new Error("réponse incomplète : " + j.remark.slice(0, 80));
        if (!j || !Array.isArray(j.elements)) throw new Error("réponse invalide");
        return j;
      }
      catch (e) { last = e; log("   overpass", ep.split("/")[2], "échec :", e.message); }
    }
    await sleep(30000 * (round + 1));
  }
  throw last;
}

async function communesOf(code){
  let list = await getJSON(`https://geo.api.gouv.fr/departements/${code}/communes?fields=nom,code,centre,population,codesPostaux&format=json`, null, 6, 60000);
  // Paris, Lyon, Marseille : on ajoute les arrondissements
  const arr = await getJSON(`https://geo.api.gouv.fr/communes?codeDepartement=${code}&type=arrondissement-municipal&fields=nom,code,centre,population,codesPostaux&format=json`).catch(() => []);
  if (arr && arr.length) list = list.filter(c => !["75056", "69123", "13055"].includes(c.code)).concat(arr);
  return list.filter(c => c.centre && c.centre.coordinates).map(c => ({
    nom: c.nom,
    pop: c.population || 0,
    pos: [+c.centre.coordinates[1].toFixed(5), +c.centre.coordinates[0].toFixed(5)],
    cp: Array.isArray(c.codesPostaux) && c.codesPostaux[0] ? String(c.codesPostaux[0]) : ""
  }));
}

function nearest(list, p){
  let best = null, bd = 1e9;
  for (const c of list) { const d = km(c.pos, p); if (d < bd) { bd = d; best = c; } }
  return { c: best, d: bd };
}

async function osmOf(code, bbox){
  const levels = code.length === 3 ? '["admin_level"~"4|6"]' : '["admin_level"="6"]';
  const coastalQ = COASTAL.has(code) ? '\n  nwr["amenity"="lifeboat"](area.a);\n  nwr["emergency"="water_rescue"](area.a);' : '';
  const q = `[out:json][timeout:240];
area["ref:INSEE"="${code}"]${levels}["boundary"="administrative"]->.a;
(
  nwr["amenity"="fire_station"](area.a);
  nwr["amenity"="hospital"](area.a);
  nwr["amenity"="police"](area.a);
  way["highway"="motorway"]["ref"](area.a);
  nwr["natural"="beach"]["name"](area.a);
  nwr["leisure"="swimming_area"]["name"](area.a);
  way["natural"="water"]["water"~"lake|reservoir"]["name"](area.a);${coastalQ}
);
out center tags;`;
  let j = await overpass(q);
  const fireCount = x => (x.elements || []).filter(e => e.tags && e.tags.amenity === "fire_station").length;
  if (!fireCount(j) && bbox) {
    // Limite administrative introuvable sous ce code (ex. Rhône / Métropole de Lyon, outre-mer) :
    // on interroge le rectangle couvrant les communes du département
    log("   ", code, ": aucune caserne par la limite administrative, recherche par zone géographique…");
    const bb = `(${bbox.join(",")})`;
    const coastalQ2 = COASTAL.has(code) ? `\n  nwr["amenity"="lifeboat"]${bb};\n  nwr["emergency"="water_rescue"]${bb};` : '';
    const q2 = `[out:json][timeout:240];
(
  nwr["amenity"="fire_station"]${bb};
  nwr["amenity"="hospital"]${bb};
  nwr["amenity"="police"]${bb};
  way["highway"="motorway"]["ref"]${bb};
  nwr["natural"="beach"]["name"]${bb};
  nwr["leisure"="swimming_area"]["name"]${bb};
  way["natural"="water"]["water"~"lake|reservoir"]["name"]${bb};${coastalQ2}
);
out center tags;`;
    j = await overpass(q2);
  }
  return (j.elements || []).map(e => ({ tags: e.tags || {}, pos: e.center ? [e.center.lat, e.center.lon] : (e.lat != null ? [e.lat, e.lon] : null), type: e.type })).filter(e => e.pos);
}

// -------------------------------------------------------------------------
function build(code, communes, osm){
  const byPop = communes.slice().sort((a, b) => b.pop - a.pop);
  const chef = byPop[0];
  const st = {}, u = [], h = [];
  const extra = {}, units = [];
  let sid = 0, hid = 0;
  const newSt = (name, p) => { const id = "d" + code + "_" + (++sid); st[id] = [name, +p[0].toFixed(5), +p[1].toFixed(5)]; return id; };
  const usedNames = new Set();
  const uniq = n => { let x = n, i = 2; while (usedNames.has(x)) x = n + " " + (i++); usedNames.add(x); return x; };
  const addU = (name, codeU, stId, t, label, flag) => u.push([name, codeU, stId, t, label, "", "", flag || 0]);
  const fleetCount = {};
  const unitName = (t, town) => { const k = t + "|" + town; fleetCount[k] = (fleetCount[k] || 0) + 1; return [t + " " + UP(town) + " " + fleetCount[k], t + " " + short(town) + fleetCount[k]]; };

  // ---- Casernes ----
  const SKIP_FIRE = /a[ée]roport|sslia|base a[ée]rienne|usine|industri|formation|[ée]cole|direction|[ée]tat-major|mus[ée]e|ancien|disused|centrale nucl|raffinerie/i;
  const fires = [];
  osm.filter(e => e.tags.amenity === "fire_station").forEach(e => {
    const n = e.tags.name || e.tags["name:fr"] || "";
    if (SKIP_FIRE.test(n) || SKIP_FIRE.test(e.tags.operator || "")) return;
    if (fires.some(f => km(f.pos, e.pos) < 0.3)) return;
    fires.push({ n, pos: e.pos, near: nearest(communes, e.pos).c });
  });
  const beaches = osm.filter(e => e.tags.natural === "beach");
  const cspTowns = new Set();
  fires.sort((a, b) => b.near.pop - a.near.pop);
  fires.forEach(f => {
    const town = f.near ? f.near.nom : "Secteur";
    const pop = f.near ? f.near.pop : 0;
    let kind = "CIS";
    if (/principal|\bCSP\b/i.test(f.n) || (pop >= 30000 && !cspTowns.has(town))) { kind = "CSP"; cspTowns.add(town); }
    else if (/premi[eè]re intervention|\bCPI\b/i.test(f.n) || pop < 1500) kind = "CPI";
    const name = uniq(kind + " " + town);
    const id = newSt(name, f.pos);
    const coastalNear = COASTAL.has(code) && beaches.some(b => km(b.pos, f.pos) < 6);
    const fleet = [];
    if (kind === "CSP") fleet.push("VSAV", "VSAV", "VSAV", "FPT", "FPT", "EPA", "VTU", "VL", "CCF");
    else if (kind === "CIS") { fleet.push("VSAV", "FPT", "VL"); if (pop >= 4000) fleet.push("VSAV"); if (pop >= 8000) fleet.push("VTU"); if (pop >= 15000) fleet.push("EPA"); if (FORESTFIRE.has(code)) fleet.push("CCF"); }
    else { fleet.push("VSAV"); fleet.push(FORESTFIRE.has(code) ? "CCF" : "FPT"); }
    if (coastalNear && kind !== "CPI") fleet.push("SAV");
    fleet.forEach(t => { const [nm, cd] = unitName(t, town); addU(nm, cd, id, t, t); });
  });
  // Poste de commandement au plus gros centre
  const firstCsp = Object.entries(st).find(([, v]) => v[0].startsWith("CSP"));
  if (firstCsp) { const town = firstCsp[1][0].replace(/^CSP /, ""); const [nm, cd] = unitName("VPC", town); addU(nm, cd, firstCsp[0], "VPC", "Command Van"); }

  // ---- Hôpitaux ----
  const SKIP_H = /ehpad|maison de retraite|r[ée]sidence|foyer|v[ée]t[ée]rinaire|dentaire|laboratoire|imagerie|radiolog|dialyse|ancien|centre de sant[ée]|p[ôo]le de sant[ée]|maison de sant[ée]|maison m[ée]dicale|\bPMI\b|planning|sant[ée] sexuelle|centre m[ée]dico|\bCMP\b|\bCATTP\b|h[ôo]pital de jour|ime\b|\bIME\b|\bESAT\b/i;
  const hosp = [];
  osm.filter(e => e.tags.amenity === "hospital").forEach(e => {
    const n = (e.tags.name || "").trim();
    if (!n || SKIP_H.test(n)) return;
    if (hosp.some(x => km(x.pos, e.pos) < 0.25)) return;
    const near = nearest(communes, e.pos).c;
    let cat = "ch";
    if (/universitaire|\bCHU\b|\bCHRU\b|\bAP-HP\b|\bHCL\b|\bAP-HM\b/i.test(n)) cat = "chu";
    else if (/clinique|priv[ée]|polyclinique|mutualiste|ramsay|elsan|vivalto/i.test(n)) cat = "clinique";
    else if (/r[ée][ée]ducation|r[ée]adaptation|\bSSR\b|\bSMR\b|convalescence|soins de suite/i.test(n)) cat = "smr";
    else if (/psychiatr|psychoth|sant[ée] mentale|\bEPSM\b|\bCHS\b|\bCPA\b|cancer|oncolog|g[ée]riatr|ophtalmo|addictolog/i.test(n)) cat = "spec";
    const looksHospital = /h[ôo]pital|hospitalier|\bCH[UIR]?\b|\bCHRU\b|clinique|polyclinique/i.test(n);
    const emerg = e.tags.emergency !== "no" && (cat === "chu" || (e.tags.emergency === "yes" && cat !== "spec" && cat !== "smr") || (cat === "ch" && looksHospital && (near ? near.pop : 0) >= 5000));
    hosp.push({ n, pos: e.pos, cat, emerg, town: near ? near.nom : "", pop: near ? near.pop : 0 });
  });
  const rank = x => (x.cat === "chu" ? 0 : x.emerg ? 1 : x.cat === "ch" ? 2 : 3);
  hosp.sort((a, b) => rank(a) - rank(b) || b.pop - a.pop);
  hosp.slice(0, 40).forEach(x => {
    let sp = [];
    if (x.cat === "chu") sp = ["EmergencyDepartment", "ShockRoom", "TraumaSurgery", "Cardiology", "ChestPainUnit", "Neurology", "StrokeUnit", "Pediatrics", "DeliveryRoom", "BurnUnit", "Oncology", "Psychiatry", "MedicalIntensiveCare", "CT", "MRI"];
    else if (x.cat === "ch" && x.emerg) { sp = ["EmergencyDepartment", "TraumaSurgery", "Cardiology", "CT"]; if (x.pop >= 10000) sp.push("Pediatrics", "DeliveryRoom", "MedicalIntensiveCare"); if (x.pop >= 25000) sp.push("Neurology", "StrokeUnit", "ChestPainUnit"); }
    else if (x.cat === "clinique") sp = x.emerg ? ["EmergencyDepartment", "Cardiology", "TraumaSurgery"] : ["TraumaSurgery"];
    else if (x.cat === "spec") sp = /psych|mentale|EPSM|CHS/i.test(x.n) ? ["Psychiatry"] : /cancer|oncolog/i.test(x.n) ? ["Oncology"] : [];
    const cap = x.cat === "chu" ? 48 : x.cat === "ch" && x.emerg ? Math.min(28, 12 + Math.round(x.pop / 5000)) : x.cat === "clinique" ? (x.emerg ? 16 : 12) : 10;
    const deptNum = code === "2A" ? 201 : code === "2B" ? 202 : (parseInt(code, 10) || 0);
    let tuple = [++hid + 9000000 + deptNum * 1000, x.n, +x.pos[0].toFixed(5), +x.pos[1].toFixed(5), sp.join(","), x.emerg ? 1 : 0, x.town, x.cat, cap];
    if (hospUpdater && typeof hospUpdater.enrichHospitalEntry === "function") {
      try { tuple = hospUpdater.enrichHospitalEntry(tuple, null, { townPop: x.pop || 0 }).tuple; } catch (e) {}
    }
    h.push(tuple);
  });
  // ---- SMUR (un par hôpital public avec urgences, par commune) ----
  const smurTowns = new Set();
  hosp.filter(x => x.emerg && (x.cat === "chu" || x.cat === "ch")).forEach(x => {
    if (!x.town || smurTowns.has(x.town)) return;
    smurTowns.add(x.town);
    const id = newSt(x.cat === "chu" ? "SMUR / SAMU " + code + " - " + x.n : "SMUR " + x.town, x.pos);
    const n = x.cat === "chu" ? 3 : x.pop >= 50000 ? 2 : 1;
    for (let i = 0; i < n; i++) { const [nm, cd] = unitName("SMUR", x.town); addU(nm, cd, id, "SMUR", "Physician", 1); }
    const [nm, cd] = unitName("AMB SMUR", x.town); addU(nm, cd.replace("AMB SMUR", "ASM"), id, "AMB", "AMB ICU");
  });

  // ---- Ambulances privées ----
  byPop.filter(c => c.pop >= 4000).slice(0, 14).forEach((c, i) => {
    const p = [c.pos[0] + 0.004 * Math.cos(i), c.pos[1] + 0.006 * Math.sin(i)];
    const id = newSt("Ambulances " + c.nom, p);
    const n = c.pop >= 50000 ? 4 : c.pop >= 15000 ? 3 : 2;
    for (let k = 0; k < n; k++) { const [nm, cd] = unitName("AMB", c.nom); addU(nm, cd, id, "AMB", k < 2 ? "AMB Type I" : "AMB Type II"); }
  });

  // ---- Police Nationale / Police Municipale / Gendarmerie (EXTRA_STATIONS + engins partenaires) ----
  const addExtra = (name, p) => { if (extra[name]) return false; extra[name] = [+p[0].toFixed(5), +p[1].toFixed(5)]; return true; };
  const pol = [], pm = [], gend = [];
  osm.filter(e => e.tags.amenity === "police").forEach(e => {
    const t = e.tags, txt = [t.name, t.operator, t["police:FR"], t.official_name].join(" ");
    const near = nearest(communes, e.pos).c;
    if (!near) return;
    if (/municipal|ville de|garde champ/i.test(txt) || t["police:FR"] === "police_municipale") pm.push({ pos: e.pos, town: near.nom, pop: near.pop });
    else if (/gendarmerie/i.test(txt)) gend.push({ pos: e.pos, town: near.nom, pop: near.pop });
    else if (/police nationale|commissariat|h[ôo]tel de police|police$/i.test(txt) || t["police:FR"] === "police") pol.push({ pos: e.pos, town: near.nom, pop: near.pop });
  });
  pol.sort((a, b) => b.pop - a.pop).slice(0, 15).forEach(x => {
    const name = "Commissariat " + x.town;
    if (!addExtra(name, x.pos)) return;
    const n = x.pop >= 80000 ? 3 : x.pop >= 25000 ? 2 : 1;
    for (let i = 1; i <= n; i++) units.push({ name: "PAM POLICE " + UP(x.town) + " " + i, t: "POLICE", st: name });
    if (x.pop >= 40000) units.push({ name: "BAC POLICE " + UP(x.town) + " 1", t: "POLICE", st: name });
  });
  pm.sort((a, b) => b.pop - a.pop).slice(0, 25).forEach(x => {
    const name = "Police Municipale " + x.town;
    if (!addExtra(name, x.pos)) return;
    const n = x.pop >= 60000 ? 2 : 1;
    for (let i = 1; i <= n; i++) units.push({ name: "PM " + UP(x.town) + " " + i, t: "PM", st: name });
  });
  gend.sort((a, b) => b.pop - a.pop).slice(0, 30).forEach((x, i) => {
    const name = "Brigade Gend " + x.town;
    if (!addExtra(name, x.pos)) return;
    units.push({ name: "PAM GEND " + UP(x.town) + " 1", t: "GEND", st: name });
    if (i < 4) units.push({ name: "PAM GEND " + UP(x.town) + " 2", t: "GEND", st: name });
  });
  if (gend.length) { const g0 = gend[0]; const name = "PSIG Gend " + g0.town; if (addExtra(name, [g0.pos[0] + 0.003, g0.pos[1] + 0.003])) units.push({ name: "PSIG GEND " + UP(g0.town) + " 1", t: "GEND", st: name }); }

  // ---- Services (routes, réseaux, dépannage, SOS Médecins) ----
  const top = byPop.slice(0, 4);
  const off = (c, i) => [c.pos[0] + 0.006 * Math.cos(i * 1.7), c.pos[1] + 0.009 * Math.sin(i * 1.7)];
  top.slice(0, 2).forEach((c, i) => {
    const r = "Centre routier DIR " + c.nom; if (addExtra(r, off(c, 1 + i))) { units.push({ name: "DIR " + UP(c.nom) + " 1", t: "DIRNO", st: r }); units.push({ name: "SALEUSE DIR " + UP(c.nom) + " 1", t: "SALEUSE", st: r }); units.push({ name: "CHASSE-NEIGE DIR " + UP(c.nom) + " 1", t: "DENEIG", st: r }); units.push({ name: "DÉPOLLUTION " + UP(c.nom) + " 1", t: "VDEP", st: r }); units.push({ name: "GRUE LEVAGE " + UP(c.nom) + " 1", t: "GRUE", st: r }); if (i === 0) { units.push({ name: "BALAYEUSE VOIRIE " + UP(c.nom) + " 1", t: "BALAY", st: r }); units.push({ name: "ÉLAGUEUSE VOIRIE " + UP(c.nom) + " 1", t: "ELAGUEUSE", st: r }); units.push({ name: "SNCF RÉSEAU " + UP(c.nom) + " 1", t: "SNCF_INFRA", st: r }); units.push({ name: "CAPTURE ANIMALE " + UP(c.nom) + " 1", t: "FOURGON_ANIM", st: r }); } }
    const e = "Agence ENEDIS " + c.nom; if (addExtra(e, off(c, 2 + i))) { units.push({ name: "ENEDIS " + UP(c.nom) + " 1", t: "ENEDIS", st: e }); if (i === 0) units.push({ name: "GROUPE ÉLECTROGÈNE " + UP(c.nom) + " 1", t: "GROUPE_ELEC", st: e }); }
    const w = "Service des Eaux " + c.nom; if (addExtra(w, off(c, 3 + i))) { units.push({ name: "SERVICE EAUX " + UP(c.nom) + " 1", t: "EAU", st: w }); if (i === 0) units.push({ name: "HYDROCUREUSE " + UP(c.nom) + " 1", t: "HYDROC", st: w }); }
  });
  const gz = "Urgence Gaz GRDF " + chef.nom; if (addExtra(gz, off(chef, 4))) { units.push({ name: "GRDF GAZ " + UP(chef.nom) + " 1", t: "GAZ", st: gz }); units.push({ name: "GRDF GAZ " + UP(chef.nom) + " 2", t: "GAZ", st: gz }); }
  top.forEach((c, i) => { const d = "Dépannage " + c.nom; if (addExtra(d, off(c, 5 + i))) { units.push({ name: "DEP " + UP(c.nom) + " 1", t: "DEP", st: d }); if (i === 0) { units.push({ name: "DÉPANNEUSE PL " + UP(c.nom) + " 1", t: "DEP_PL", st: d }); units.push({ name: "FOURRIÈRE " + UP(c.nom) + " 1", t: "FOURRIERE", st: d }); } } });
  byPop.filter(c => c.pop >= 60000).slice(0, 2).forEach((c, i) => {
    const s = "Centre SOS Médecins " + c.nom;
    if (addExtra(s, off(c, 7 + i))) for (let k = 1; k <= 2; k++) units.push({ name: "SOS MÉDECIN " + UP(c.nom) + " " + k, t: "SOS", st: s });
  });

  // ---- Lieux de noyade ----
  const water = [];
  const wSrc = osm.filter(e => e.tags.natural === "beach" || e.tags.leisure === "swimming_area" || e.tags.natural === "water");
  wSrc.sort(() => Math.random() - 0.5).forEach(e => {
    if (water.length >= 10 || water.some(w => km(w.pos, e.pos) < 3)) return;
    const near = nearest(communes, e.pos).c; if (!near) return;
    const isSea = e.tags.natural === "beach" && COASTAL.has(code);
    const nm = e.tags.name;
    water.push({
      type: isSea ? "mer" : "lac", commune: near.nom, addr: nm, landmark: isSea ? "au large de " + nm : "au bord de " + nm, pos: [+e.pos[0].toFixed(5), +e.pos[1].toFixed(5)],
      opening: isSea ? `Vite, un baigneur est en train de se noyer au large de ${nm} !` : `Au secours, quelqu'un a coulé dans ${nm}, on ne le voit plus !`,
      desc: isSea ? `Baigneur en difficulté emporté par le courant au large de ${nm} (${near.nom}).` : `Personne disparue sous l'eau à ${nm} (${near.nom}), témoins sur la berge.`
    });
  });

  // ---- Sauvetage en mer (SNSM), Gendarmerie Maritime & spots au large (départements côtiers uniquement) ----
  const maritimeSpots = [];
  if (COASTAL.has(code)) {
    const lifeboats = osm.filter(e => e.tags.amenity === "lifeboat" || e.tags.emergency === "water_rescue");
    const seaAnchors = [];
    lifeboats.forEach(e => {
      if (seaAnchors.some(x => km(x.pos, e.pos) < 8)) return;
      const near = nearest(communes, e.pos).c;
      seaAnchors.push({ pos: e.pos, town: near ? near.nom : chef.nom });
    });
    beaches.forEach(e => {
      if (seaAnchors.length >= 3 || seaAnchors.some(x => km(x.pos, e.pos) < 15)) return;
      const near = nearest(communes, e.pos).c;
      seaAnchors.push({ pos: e.pos, town: near ? near.nom : chef.nom });
    });
    seaAnchors.slice(0, 3).forEach(s => {
      const stName = "Station SNSM " + s.town;
      if (addExtra(stName, s.pos)) units.push({ name: "SNSM " + UP(s.town), t: "SNSM", st: stName, sea: true });
    });
    seaAnchors.slice(0, 2).forEach(s => {
      const stName = "Gendarmerie Maritime " + s.town;
      const pGmar = [s.pos[0] + 0.002, s.pos[1] + 0.002];
      if (addExtra(stName, pGmar)) units.push({ name: "VEDETTE GMAR " + UP(s.town), t: "GMAR", st: stName, sea: true });
    });
    const seaSeedList = beaches.length ? beaches : seaAnchors.map(s => ({ pos: s.pos, tags: { name: "Côte " + s.town } }));
    seaSeedList.forEach(e => {
      if (maritimeSpots.length >= 6) return;
      const near = nearest(communes, e.pos).c;
      // Décale ~2.5 km vers le large (à l'opposé du centre du département)
      const dLat = e.pos[0] - chef.pos[0], dLon = e.pos[1] - chef.pos[1];
      const norm = Math.hypot(dLat, dLon) || 1;
      const offPos = [+(e.pos[0] + (dLat / norm) * 0.025).toFixed(5), +(e.pos[1] + (dLon / norm) * 0.025).toFixed(5)];
      if (maritimeSpots.some(m => km(m.pos, offPos) < 8)) return;
      const nm = (e.tags && e.tags.name) || (near ? near.nom : chef.nom);
      maritimeSpots.push({
        zone: "Au large de " + (near ? near.nom : nm),
        commune: near ? near.nom : chef.nom,
        addr: "Zone maritime au large de " + nm + " (~1,5 mille)",
        landmark: "secteur côtier au large de " + nm,
        pos: offPos
      });
    });
  }

  // ---- Accidents sur autoroute ----
  const mw = {};
  osm.filter(e => e.tags.highway === "motorway" && e.tags.ref).forEach(e => {
    const ref = String(e.tags.ref).split(";")[0].trim().replace(/\s+/g, "");
    (mw[ref] = mw[ref] || []).push(e.pos);
  });
  const motor = [];
  Object.entries(mw).sort((a, b) => b[1].length - a[1].length).slice(0, 5).forEach(([ref, pts]) => {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    [0.2, 0.5, 0.8].forEach(q => {
      const p = pts[Math.floor(q * (pts.length - 1))];
      if (!p || motor.some(m => km(m.pos, p) < 4)) return;
      const near = nearest(communes, p).c;
      motor.push({ axis: "Autoroute " + ref, commune: near ? near.nom : chef.nom, addr: "Autoroute " + ref + " à hauteur de " + (near ? near.nom : ""),
        landmark: "voies de circulation de l'" + ref + ", secteur de " + (near ? near.nom : ""), pos: [+p[0].toFixed(5), +p[1].toFixed(5)],
        opening: `Il y a un gros accident sur l'${ref}, des voitures sont encastrées !`, desc: `Collision sur l'autoroute ${ref} à hauteur de ${near ? near.nom : ""}.` });
    });
  });

  // ---- Communes jouables ----
  const comm = {};
  const codesPostaux = {};
  byPop.slice(0, 110).forEach(c => {
    comm[c.nom] = c.pos;
    if (c.cp) codesPostaux[c.nom] = c.cp;
  });

  const all = Object.values(st).map(v => [v[1], v[2]]).concat(Object.values(comm));
  const lats = all.map(p => p[0]), lons = all.map(p => p[1]);
  const bounds = [[Math.min(...lats) - 0.02, Math.min(...lons) - 0.02], [Math.max(...lats) + 0.02, Math.max(...lons) + 0.02]];
  const centre = [+((bounds[0][0] + bounds[1][0]) / 2).toFixed(4), +((bounds[0][1] + bounds[1][1]) / 2).toFixed(4)];

  const stats = { casernes: fires.length, engins: u.length + units.length, hopitaux: h.length, smur: smurTowns.size, police: pol.length, policeMunicipale: pm.length, gendarmerie: gend.length };
  return { CAEN: { gen: new Date().toISOString(), source: "OpenStreetMap + geo.api.gouv.fr", st, u, h },
    DEPT_EXTRA: { code, coastal: COASTAL.has(code), communes: comm, codesPostaux, extraStations: extra, units, waterSpots: water, maritimeSpots, motorwaySpots: motor, bounds, chefLieu: chef.nom },
    meta: { chefLieu: chef.nom, coastal: COASTAL.has(code), centre, stats, gen: new Date().toISOString().slice(0, 10) } };
}

function writeAtomic(filePath, content){
  const tmp = filePath + ".tmp." + process.pid;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, filePath);
}

function writeIndex(){
  const metas = {};
  fs.readdirSync(OUT).filter(f => /^[0-9AB]{2,3}\.meta\.json$/.test(f)).forEach(f => {
    try { metas[f.split(".")[0]] = JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8")); } catch (e) {}
  });
  writeAtomic(path.join(OUT, "index.js"),
    "// Généré par tools/build-departements.js — ne pas modifier à la main\nconst DEPT_GENERES = " + JSON.stringify(metas) + ";\n");
  return Object.keys(metas).length;
}

// Fichier d'avancement lu par la page (barre de progression pour l'administrateur)
let PROG = null;
function progress(update){
  PROG = Object.assign(PROG || {}, update, { updatedAt: Date.now() });
  try { writeAtomic(path.join(OUT, "progress.json"), JSON.stringify(PROG)); } catch (e) {}
}

module.exports = { build };
if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let codes = args.filter(a => !a.startsWith("--"));
  if (!codes.length || codes[0] === "all") codes = ALL;
  codes = codes.filter(c => c !== "14");
  let ok = 0, fail = [];
  const status = {};
  codes.forEach(c => { status[c] = (!FORCE && fs.existsSync(path.join(OUT, c + ".js"))) ? "ok" : "attente"; });
  progress({ running: true, startedAt: Date.now(), total: codes.length, status, current: null, finishedAt: null, pid: process.pid });
  const done = () => Object.values(status).filter(v => v === "ok" || v === "echec").length;
  const PASSES = 5, PAUSES = [0, 2, 10, 20, 30];   // minutes d'attente avant chaque nouveau passage
  for (let pass = 1; pass <= PASSES; pass++) {
  for (const code of codes) {
    const file = path.join(OUT, code + ".js");
    if (!FORCE && fs.existsSync(file)) { if (pass === 1) log(code, "déjà généré"); status[code] = "ok"; continue; }
    if (pass >= 2 && status[code] !== "echec") continue;
    status[code] = "en_cours";
    progress({ current: code, status, done: done(), pass });
    try {
      log(code, "communes…");
      const communes = await communesOf(code);
      if (!communes.length) throw new Error("aucune commune");
      log(code, communes.length + " communes, OpenStreetMap…");
      const lats = communes.map(c => c.pos[0]), lons = communes.map(c => c.pos[1]);
      const bbox = [Math.min(...lats) - 0.02, Math.min(...lons) - 0.02, Math.max(...lats) + 0.02, Math.max(...lons) + 0.02].map(x => +x.toFixed(4));
      let osm = await osmOf(code, bbox);
      // zone rectangulaire : on ne garde que ce qui est proche d'une commune du département (rayon élargi pour DOM/grandes communes)
      const maxCommDistKm = /^97\d$/.test(code) ? 28 : 14;
      osm = osm.filter(e => nearest(communes, e.pos).d < maxCommDistKm);
      const r = build(code, communes, osm);
      if (r.meta.stats.casernes < 3) throw new Error("trop peu de casernes trouvées (" + r.meta.stats.casernes + ")");
      writeAtomic(file, "// Département " + code + " — généré le " + r.meta.gen + " (OpenStreetMap, geo.api.gouv.fr). Parc d'engins estimé.\n" +
        "const CAEN = " + JSON.stringify(r.CAEN) + ";\nconst DEPT_EXTRA = " + JSON.stringify(r.DEPT_EXTRA) + ";\n");
      writeAtomic(path.join(OUT, code + ".meta.json"), JSON.stringify(r.meta));
      writeIndex();
      ok++;
      status[code] = "ok";
      log(code, "OK", JSON.stringify(r.meta.stats));
    } catch (e) {
      status[code] = "echec";
      log(code, "ÉCHEC", e.message);
    }
    progress({ status, done: done() });
    await sleep(4000); // politesse envers Overpass
  }
  if (pass < PASSES && Object.values(status).includes("echec")) {
    log("Passage", pass + 1, "/", PASSES, "pour les départements en échec dans", PAUSES[pass], "min…");
    progress({ status, done: done(), pass: pass + 1, nextPassAt: Date.now() + PAUSES[pass] * 60000 });
    await sleep(PAUSES[pass] * 60000);
  }
  }
  fail = Object.keys(status).filter(c => status[c] === "echec");
  const n = writeIndex();
  progress({ running: false, current: null, finishedAt: Date.now(), status, done: done(), failed: fail });
  log("TERMINÉ :", ok, "généré(s),", fail.length, "échec(s)", fail.join(" "), "·", n, "département(s) dans index.js");
})();
