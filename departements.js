// =========================================================================
// DÉPARTEMENTS / CENTRES DE COORDINATION
//
// Chaque département jouable a son propre jeu de données (casernes, engins,
// hôpitaux, communes…). Ce fichier choisit le département de la partie et
// charge ses fichiers AVANT le reste du jeu.
//
// Ajouter un département :
//   1. créer departements/<code>/data-centre.js (même format que caen-data.js)
//      et departements/<code>/data.js (communes, partenaires…, même format que data.js) ;
//   2. dans DEPARTEMENTS ci-dessous, passer son "statut" à "actif" et
//      renseigner "fichiers" et "centre".
// =========================================================================
// Numéro de version affiché sur le site : à augmenter à chaque livraison
// (et reporter le même numéro dans les « ?v= » de index.html pour vider le cache des navigateurs)
const APP_VERSION = "6.9.4";
const APP_VERSION_DATE = "04/12/2026";

const DEPARTEMENTS = (function(){
  // [code, nom, région]
  const L = [
    ["01","Ain","Auvergne-Rhône-Alpes"],["02","Aisne","Hauts-de-France"],["03","Allier","Auvergne-Rhône-Alpes"],
    ["04","Alpes-de-Haute-Provence","Provence-Alpes-Côte d'Azur"],["05","Hautes-Alpes","Provence-Alpes-Côte d'Azur"],
    ["06","Alpes-Maritimes","Provence-Alpes-Côte d'Azur"],["07","Ardèche","Auvergne-Rhône-Alpes"],["08","Ardennes","Grand Est"],
    ["09","Ariège","Occitanie"],["10","Aube","Grand Est"],["11","Aude","Occitanie"],["12","Aveyron","Occitanie"],
    ["13","Bouches-du-Rhône","Provence-Alpes-Côte d'Azur"],["14","Calvados","Normandie"],["15","Cantal","Auvergne-Rhône-Alpes"],
    ["16","Charente","Nouvelle-Aquitaine"],["17","Charente-Maritime","Nouvelle-Aquitaine"],["18","Cher","Centre-Val de Loire"],
    ["19","Corrèze","Nouvelle-Aquitaine"],["2A","Corse-du-Sud","Corse"],["2B","Haute-Corse","Corse"],
    ["21","Côte-d'Or","Bourgogne-Franche-Comté"],["22","Côtes-d'Armor","Bretagne"],["23","Creuse","Nouvelle-Aquitaine"],
    ["24","Dordogne","Nouvelle-Aquitaine"],["25","Doubs","Bourgogne-Franche-Comté"],["26","Drôme","Auvergne-Rhône-Alpes"],
    ["27","Eure","Normandie"],["28","Eure-et-Loir","Centre-Val de Loire"],["29","Finistère","Bretagne"],
    ["30","Gard","Occitanie"],["31","Haute-Garonne","Occitanie"],["32","Gers","Occitanie"],["33","Gironde","Nouvelle-Aquitaine"],
    ["34","Hérault","Occitanie"],["35","Ille-et-Vilaine","Bretagne"],["36","Indre","Centre-Val de Loire"],
    ["37","Indre-et-Loire","Centre-Val de Loire"],["38","Isère","Auvergne-Rhône-Alpes"],["39","Jura","Bourgogne-Franche-Comté"],
    ["40","Landes","Nouvelle-Aquitaine"],["41","Loir-et-Cher","Centre-Val de Loire"],["42","Loire","Auvergne-Rhône-Alpes"],
    ["43","Haute-Loire","Auvergne-Rhône-Alpes"],["44","Loire-Atlantique","Pays de la Loire"],["45","Loiret","Centre-Val de Loire"],
    ["46","Lot","Occitanie"],["47","Lot-et-Garonne","Nouvelle-Aquitaine"],["48","Lozère","Occitanie"],
    ["49","Maine-et-Loire","Pays de la Loire"],["50","Manche","Normandie"],["51","Marne","Grand Est"],
    ["52","Haute-Marne","Grand Est"],["53","Mayenne","Pays de la Loire"],["54","Meurthe-et-Moselle","Grand Est"],
    ["55","Meuse","Grand Est"],["56","Morbihan","Bretagne"],["57","Moselle","Grand Est"],["58","Nièvre","Bourgogne-Franche-Comté"],
    ["59","Nord","Hauts-de-France"],["60","Oise","Hauts-de-France"],["61","Orne","Normandie"],["62","Pas-de-Calais","Hauts-de-France"],
    ["63","Puy-de-Dôme","Auvergne-Rhône-Alpes"],["64","Pyrénées-Atlantiques","Nouvelle-Aquitaine"],["65","Hautes-Pyrénées","Occitanie"],
    ["66","Pyrénées-Orientales","Occitanie"],["67","Bas-Rhin","Grand Est"],["68","Haut-Rhin","Grand Est"],["69","Rhône","Auvergne-Rhône-Alpes"],
    ["70","Haute-Saône","Bourgogne-Franche-Comté"],["71","Saône-et-Loire","Bourgogne-Franche-Comté"],["72","Sarthe","Pays de la Loire"],
    ["73","Savoie","Auvergne-Rhône-Alpes"],["74","Haute-Savoie","Auvergne-Rhône-Alpes"],["75","Paris","Île-de-France"],
    ["76","Seine-Maritime","Normandie"],["77","Seine-et-Marne","Île-de-France"],["78","Yvelines","Île-de-France"],
    ["79","Deux-Sèvres","Nouvelle-Aquitaine"],["80","Somme","Hauts-de-France"],["81","Tarn","Occitanie"],
    ["82","Tarn-et-Garonne","Occitanie"],["83","Var","Provence-Alpes-Côte d'Azur"],["84","Vaucluse","Provence-Alpes-Côte d'Azur"],
    ["85","Vendée","Pays de la Loire"],["86","Vienne","Nouvelle-Aquitaine"],["87","Haute-Vienne","Nouvelle-Aquitaine"],
    ["88","Vosges","Grand Est"],["89","Yonne","Bourgogne-Franche-Comté"],["90","Territoire de Belfort","Bourgogne-Franche-Comté"],
    ["91","Essonne","Île-de-France"],["92","Hauts-de-Seine","Île-de-France"],["93","Seine-Saint-Denis","Île-de-France"],
    ["94","Val-de-Marne","Île-de-France"],["95","Val-d'Oise","Île-de-France"],
    ["971","Guadeloupe","Outre-mer"],["972","Martinique","Outre-mer"],["973","Guyane","Outre-mer"],
    ["974","La Réunion","Outre-mer"],["976","Mayotte","Outre-mer"]
  ];
  const out = {};
  L.forEach(([code, nom, region]) => {
    out[code] = { code, nom, region, statut: "bientot", fichiers: [], centre: null, centre_carte: null };
  });
  // ---- Départements générés automatiquement (departements/index.js, créé par tools/build-departements.js) ----
  if (typeof DEPT_GENERES !== "undefined") {
    Object.entries(DEPT_GENERES).forEach(([code, g]) => {
      if (!out[code] || code === "14") return;
      Object.assign(out[code], {
        statut: "actif",
        genere: true,
        fichiers: ["departements/" + code + ".js", "data.js", "dotations.js", "units-extra.js"],
        centre: "CTA-CODIS " + code + " & SAMU " + code + (g.chefLieu ? " (" + g.chefLieu + ")" : ""),
        sdis: "SDIS " + code,
        samu: "SAMU " + code,
        chefLieu: g.chefLieu || null,
        centre_carte: g.centre || null,
        stats: g.stats || null
      });
    });
  }
  // ---- Départements jouables ----
  Object.assign(out["14"], {
    statut: "actif",
    fichiers: ["caen-data.js", "data.js", "dotations.js", "units-extra.js"],
    centre: "CTA-CODIS 14 & SAMU 14 (Caen)",
    sdis: "SDIS 14",
    chefLieu: "Caen",
    samu: "SAMU 14",
    centre_carte: [49.1829, -0.3707]
  });
  return out;
})();

const DEPT_ACTIFS = () => Object.values(DEPARTEMENTS).filter(d => d.statut === "actif");

// Département de la partie : ?dept=XX dans l'adresse, sinon le dernier utilisé, sinon le Calvados
const DEPT = (function(){
  let code = null;
  try { code = new URLSearchParams(location.search).get("dept"); } catch(e) {}
  if (!code) { try { code = localStorage.getItem("r14_dept"); } catch(e) {} }
  if (!code || !DEPARTEMENTS[code] || DEPARTEMENTS[code].statut !== "actif") code = "14";
  try { localStorage.setItem("r14_dept", code); } catch(e) {}
  return DEPARTEMENTS[code];
})();
window.DEPT = DEPT;
// Formulation utilisée dans les consignes données à l'IA (« un appel dans … »)
const DEPT_LIEU = DEPT.code === "14" ? "le Calvados" : "le département " + DEPT.nom + " (" + DEPT.code + ")";
window.DEPARTEMENTS = DEPARTEMENTS;

// Chargement synchrone des données du département (avant data.js / sim.js)
DEPT.fichiers.forEach(f => {
  document.write('<script src="' + f + '?v=' + APP_VERSION + '"><\/script>');
});

// Missions hors régulation (transports, SOS Médecins) des départements générés
function genSecondaryCandidates(){
  const H = (typeof HOSPITALS !== "undefined" ? HOSPITALS : []);
  const big = H.filter(h => h.cat === "chu" || (h.cat === "ch" && h.hasEmergency));
  const anyH = H.length ? H : [{ n: "Centre hospitalier", pos: DEPT.centre_carte || [46.6, 2.4], c: DEPT.chefLieu }];
  const ref = big[0] || anyH[0];
  const towns = (typeof REAL_COMMUNES !== "undefined" && REAL_COMMUNES.length ? REAL_COMMUNES : Object.keys(COMMUNES)).filter(c => !/^(CSP|CIS|CPI|SMUR|Ambulances|Commissariat|Brigade|Centre|Agence|Urgence|Service|Dépannage)/.test(c));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const NOMS = ["Martin", "Bernard", "Durand", "Petit", "Leroy", "Moreau", "Simon", "Laurent", "Lefebvre", "Michel", "Garcia", "Roux", "Fournier", "Girard", "Bonnet"];
  const PRE_H = ["Gérard", "Jean", "Michel", "Bernard", "André", "Robert", "Claude", "Daniel"];
  const PRE_F2 = ["Yvonne", "Monique", "Jeanne", "Marie", "Simone", "Colette", "Huguette", "Paulette"];
  const pat = (age) => (Math.random() < 0.5 ? "M. " + pick(NOMS) + " " + pick(PRE_H) : "Mme " + pick(NOMS) + " " + pick(PRE_F2)) + ", " + age + " ans";
  const jit = p => [p[0] + (Math.random() - 0.5) * 0.01, p[1] + (Math.random() - 0.5) * 0.01];
  const out = [];
  const others = big.filter(h => h !== ref);
  others.slice(0, 4).forEach(h => out.push({
    type: "transfert", title: "Transfert inter-hospitalier", orig: h.n, origPos: h.pos.slice(), dest: ref.n, destPos: ref.pos.slice(),
    patient: pat(55 + Math.floor(Math.random() * 30)), condition: pick(["Surveillance post-AVC", "Syndrome coronarien stabilisé pour coronarographie", "Fracture complexe pour avis chirurgical", "Insuffisance respiratoire stabilisée"]),
    unitReq: "AMB", badge: "Transfert CH"
  }));
  towns.slice(0, 6).forEach(t => {
    const p = COMMUNES[t]; if (!p) return;
    const dest = big.length ? big.reduce((a, b) => (km(a.pos, p) < km(b.pos, p) ? a : b)) : ref;
    out.push({ type: "ehpad", title: "Transfert EHPAD vers Urgences", orig: "EHPAD de " + t, origPos: jit(p), dest: dest.n, destPos: dest.pos.slice(),
      patient: pat(80 + Math.floor(Math.random() * 14)), condition: pick(["Suspicion fracture du col du fémur après chute", "Altération de l'état général", "Déshydratation et confusion"]),
      unitReq: "AMB", badge: "EHPAD" });
    out.push({ type: "sortie", title: "Sortie d'hospitalisation vers domicile", orig: (dest || ref).n, origPos: (dest || ref).pos.slice(), dest: "Domicile (" + t + ")", destPos: jit(p),
      patient: pat(60 + Math.floor(Math.random() * 25)), condition: pick(["Retour à domicile sous oxygénothérapie", "Retour après prothèse de hanche", "Retour après hospitalisation en médecine"]),
      unitReq: "AMB", badge: "Sortie CH" });
  });
  const hasSos = typeof G !== "undefined" && G.units && G.units.some(u => u.t === "SOS");
  if (hasSos) towns.slice(0, 3).forEach(t => {
    const base = COMMUNES[t];
    if (!base) return;
    const p = jit(base);
    out.push({ type: "sos", title: "Visite médicale SOS Médecins à domicile", orig: pick(["12", "4", "27", "8"]) + " rue de la République, " + t, origPos: p, dest: "Domicile", destPos: p,
      patient: Math.random() < 0.5 ? "Enfant " + pick(PRE_H) + " " + pick(NOMS) + ", " + (2 + Math.floor(Math.random() * 8)) + " ans" : pat(30 + Math.floor(Math.random() * 50)),
      condition: pick(["Hyperthermie 39,5 °C sans signe de gravité", "Lombalgie aiguë", "Gastro-entérite avec déshydratation légère"]), unitReq: "SOS", badge: "SOS Médecins" });
  });
  return out;
}

// Bandeau bêta : nombre de centres jouables et numéro de version, mis à jour automatiquement
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".beta-badge.ver").forEach(b => {
    b.textContent = "BÊTA v" + APP_VERSION;
    b.title = "Version " + APP_VERSION + " du " + APP_VERSION_DATE + " (bêta)";
  });
  const el = document.getElementById("betaCentres");
  if (!el) return;
  const actifs = DEPT_ACTIFS();
  el.textContent = actifs.length <= 1
    ? (actifs[0] ? actifs[0].nom : "Calvados") + " seul centre jouable"
    : actifs.length + " départements jouables sur " + Object.keys(DEPARTEMENTS).length + " (voir « Centres de coordination »)";
});
