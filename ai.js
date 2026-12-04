// Appelant : IA via sample (si disponible) sinon appelant scripté local
const R=a=>a[Math.floor(Math.random()*a.length)];
const PRE_H=[
  "Jean","Pierre","Luc","Thomas","Kévin","Michel","Hugo","Yann","Nicolas","Julien",
  "Antoine","Alexandre","Christophe","Marc","David","Stéphane","Romain","Thierry","Laurent","Benoît",
  "Cédric","Sébastien","Fabien","Damien","Guillaume","Maxime","Quentin","Florian","Jérôme","Frédéric",
  "Vincent","Arnaud","Éric","Franck","Pascal","Alain","Christian","Daniel","Denis","Gilles",
  "Hervé","Jacques","Jean-Luc","Jean-Marc","Jean-Paul","Joël","Loïc","Ludovic","Manuel","Mickaël",
  "Morgan","Nathan","Noah","Olivier","Patrice","Paul","Raphaël","Rémi","Samuel","Simon",
  "Sylvain","Théo","Valentin","Victor","Xavier","Yohan","Baptiste","Clément","Corentin","Dorian",
  "Bastien","Benjamin","Arthur","Léo","Lukas","Mattéo","Adrien","Alexis","Aurélien","Brice"
];
const PRE_F=[
  "Marie","Sophie","Claire","Nadia","Odile","Annie","Léa","Colette","Camille","Élodie",
  "Valérie","Nathalie","Céline","Isabelle","Martine","Sandrine","Chantal","Hélène","Agnès","Amélie",
  "Anaïs","Audrey","Béatrice","Bérangère","Carine","Carole","Caroline","Catherine","Cécile","Charlotte",
  "Christelle","Cindy","Clarisse","Clémence","Coralie","Corinne","Delphine","Diane","Élisabeth","Émilie",
  "Estelle","Éva","Fanny","Florence","Gaëlle","Géraldine","Inès","Jeanne","Jennifer","Jessica",
  "Julie","Juliette","Justine","Laetitia","Laurence","Laure","Lina","Louise","Lucie","Lydie",
  "Magali","Margaux","Marine","Marion","Mathilde","Mélanie","Morgane","Muriel","Myriam","Nadine",
  "Noémie","Océane","Pascale","Patricia","Perrine","Rachel","Romane","Sabrina","Sarah","Stéphanie"
];
const NOM=[
  "Lefèvre","Leroy","Duval","Hamel","Giard","Lecoq","Delaunay","Blondel","Lemonnier","Rousselet",
  "Fossey","Jouanne","Bazin","Guérin","Hardy","Marchand","Chevalier","Gauthier","Perrin","Robin",
  "Clément","Morin","Nicolas","Henry","Roussel","Mathieu","Gautier","Masson","Lemaire","Lemoine",
  "Rivière","Lucas","Brunet","Gaillard","Barbier","Arnaud","Martinez","Gérard","Roche","Renard",
  "Schmitt","Roy","Leroux","Colin","Vidal","Caron","Picard","Roger","Fabre","Aubert",
  "Lacroix","Renaud","Dumas","Lévêque","Olivier","Philippe","Bourgeois","Pierre","Benoît","Rey",
  "Leclerc","Payet","Rolland","Leclercq","Guillaume","Lecomte","Lopez","Jean","Dupuy","Guillot",
  "Hubert","Berger","Carpentier","Sanchez","Dupuis","Moulin","Louis","Deschamps","Huet","Vasseur",
  "Perez","Boucher","Fleury","Royer","Klein","Jacquet","Adam","Paris","Poirier","Marty",
  "Aubry","Guyot","Carré","Charles","Renault","Charpentier","Ménard","Maillard","Baron","Bertin",
  "Bailly","Hervé","Schneider","Fernandez","Le Gall","Collet","Léger","Bouvier","Julien","Prévost",
  "Millet","Perrot","Daniel","Le Roux","Cousin","Germain","Breton","Besson","Langlois","Rémy"
];
const RUES=["rue du Général de Gaulle","rue des Écoles","chemin des Prés","route de Caen","rue Saint-Jean","impasse des Tilleuls","avenue de la Gare","rue du Moulin"];

// Mémoire anti-répétition des noms d'appelants et victimes sur la session
const _recentCallerFirst = [];
const _recentCallerLast = [];
const _recentCallerFull = [];
function _rememberName(first, last){
  const f = String(first || "").trim();
  const l = String(last || "").trim();
  const full = (f + " " + l).trim();
  if (f) { _recentCallerFirst.push(f); if (_recentCallerFirst.length > 35) _recentCallerFirst.shift(); }
  if (l) { _recentCallerLast.push(l); if (_recentCallerLast.length > 45) _recentCallerLast.shift(); }
  if (full) { _recentCallerFull.push(full); if (_recentCallerFull.length > 80) _recentCallerFull.shift(); }
}
function pickUniqueFirstName(sex){
  const pool = sex === "femme" ? PRE_F : PRE_H;
  const fresh = pool.filter(x => !_recentCallerFirst.includes(x));
  return R(fresh.length ? fresh : pool);
}
function pickUniqueLastName(){
  const fresh = NOM.filter(x => !_recentCallerLast.includes(x));
  return R(fresh.length ? fresh : NOM);
}
function pickUniquePersonName(sex, fixedLast){
  const f = pickUniqueFirstName(sex);
  const l = fixedLast ? String(fixedLast).trim() : pickUniqueLastName();
  const full = f + " " + l;
  _rememberName(f, l);
  return full;
}
window.pickUniquePersonName = pickUniquePersonName;
let sampleFn=null;
let aiDisabledUntil=0;
let aiRetryTimer=null;

function isAIFallbackActive(){
  return aiDisabledUntil > Date.now();
}

function getAIFallbackRemainingSec(){
  return Math.max(1, Math.ceil((aiDisabledUntil - Date.now()) / 1000));
}

const aiOn=()=> (!!sampleFn && !isAIFallbackActive());

async function initAI(){
  try{
    sampleFn=await makeProvider();
    aiDisabledUntil=0;
    if(aiRetryTimer){ clearTimeout(aiRetryTimer); aiRetryTimer=null; }
  }catch(e){
    sampleFn=null;
  }
  return !!sampleFn;
}

function triggerAIFallback(err){
  const cooldownSec = 60;
  aiDisabledUntil = Date.now() + (cooldownSec * 1000);
  const errMsg = (err && err.message) ? err.message : "Erreur ou délai d'attente IA";
  const msg = `⚠️ Problème de réponse IA (${errMsg}) · Bascule sur l'Appelant Scripté. Nouvel essai dans ${cooldownSec}s.`;
  console.warn(msg);
  if (typeof logEv === "function") {
    logEv(msg, "bad", "p1");
  }
  const pAI = document.getElementById("pAI");
  if (pAI) {
    pAI.textContent = `scripté (retry IA dans ${cooldownSec}s)`;
    pAI.className = "pill loc pulse";
    setTimeout(() => { if (pAI) pAI.classList.remove("pulse"); }, 3000);
  }
  if (aiRetryTimer) {
    clearTimeout(aiRetryTimer);
    aiRetryTimer = null;
  }
  aiRetryTimer = setTimeout(async () => {
    await retryAIConnection();
  }, cooldownSec * 1000);
  if (aiRetryTimer && typeof aiRetryTimer.unref === "function") aiRetryTimer.unref();
}

async function retryAIConnection(){
  aiRetryTimer = null;
  if (typeof loadAISettings === "function") {
    const curCfg = loadAISettings();
    if (!curCfg || curCfg.provider === "none") {
      aiDisabledUntil = 0;
      return;
    }
  }
  if (typeof logEv === "function") {
    logEv("🔄 Test automatique de reconnexion à l'Appelant IA...", "info");
  }
  try {
    const prov = await makeProvider();
    if (!prov) throw new Error("Aucun fournisseur IA configuré");
    await prov.json([
      { role: "user", content: "Test ping. Réponds en JSON: {\"reply\":\"ok\"}" }
    ], { timeoutMs: 5000 });

    sampleFn = prov;
    aiDisabledUntil = 0;
    if (typeof logEv === "function") {
      logEv("✅ Connexion IA rétablie avec succès ! L'appelant IA est réactivé.", "ok", "p3");
    }
    const pAI = document.getElementById("pAI");
    if (pAI) {
      pAI.textContent = "appelant IA";
      pAI.className = "pill ai pulse";
      setTimeout(() => { if (pAI) pAI.classList.remove("pulse"); }, 3000);
    }
  } catch(e) {
    console.warn("Échec du retry IA :", e);
    aiDisabledUntil = Date.now() + 60000;
    if (typeof logEv === "function") {
      logEv(`⚠️ L'IA n'est pas encore disponible (${e.message || "erreur"}). Maintien de l'appelant scripté (prochain essai dans 60s).`, "warn", "p2");
    }
    const pAI = document.getElementById("pAI");
    if (pAI) {
      pAI.textContent = "scripté (retry IA dans 60s)";
      pAI.className = "pill loc";
    }
    aiRetryTimer = setTimeout(async () => {
      await retryAIConnection();
    }, 60000);
    if (aiRetryTimer && typeof aiRetryTimer.unref === "function") aiRetryTimer.unref();
  }
}
const FIELDS=["callerName","callerPhone","commune","postalCode","address","landmark","patientName","patientAge","patientSex","conscious","breathing","complaint","details","patient2","homeAddress"];
function isDomesticScenarioText(kw, text){
  const id = kw && kw.id ? String(kw.id) : "";
  if (["violences_conjugales", "cheminee", "accouchement", "incendie_immeuble", "intoxication_co"].includes(id)) return true;
  const s = String(text || "").toLowerCase().replace(/[’]/g, "'");
  if (!s) return false;
  if (/\b(chantier|usine|entrep[ôo]t|hangar|atelier|bureau|entreprise|coll[èe]gue|ouvrier|salari[ée]|employ[ée]|restaurant|caf[ée]|bistrot|bar|brasserie|h[ôo]tel|magasin|supermarch[ée]|boulangerie|commerce|boutique|centre commercial|ehpad|maison de retraite|clinique|h[ôo]pital|[ée]cole|coll[èe]ge|lyc[ée]e|mairie|gare|stade|gymnase)\b/i.test(s)) {
    return false;
  }
  return /\b(salle de bain|baignoire|douche|toilettes|chambre|salon|cuisine|canap[ée]|lit|chez moi|chez elle|chez lui|chez nous|[àa] la maison|mon domicile|son domicile|notre domicile|au domicile|pavillon|jardin|terrasse|garage|grenier|cave|chemin[ée]e|po[êe]le|chaudi[èe]re|appartement|immeuble|cage d'escalier|palier|balcon|voisin du dessus|voisin du dessous|ma m[èe]re|mon p[èe]re|ma grand-m[èe]re|mon grand-p[èe]re|ma femme|mon mari|mon fils|ma fille|mon b[ée]b[ée]|notre b[ée]b[ée]|mon enfant|mon conjoint|ma conjointe|mon compagnon|ma compagne|colocataire)\b/i.test(s);
}
window.isDomesticScenarioText = isDomesticScenarioText;

function extractExplicitFloor(text){
  const s = String(text || "").toLowerCase().replace(/[’]/g, "'");
  if (!s) return "";
  if (/\b(rez[- ]de[- ]chauss[ée]e|rdc)\b/i.test(s)) return "RDC";
  const m = /\b(1er|1[èe]re|premier|premi[èe]re|[2-9]|1[0-5])(?:e|[èe]me)?\s*[ée]tage\b/i.exec(s);
  if (m) {
    const raw = m[1].toLowerCase();
    if (raw === "1er" || raw === "1ère" || raw === "1ere" || raw === "premier" || raw === "première" || raw === "premiere") return "1er étage";
    return raw + "e étage";
  }
  if (/\b(sous[- ]sol|cave)\b/i.test(s)) return "Sous-sol";
  return "";
}

function inferBuildingContext(kw, text, groundedLoc, chosenLandmark, chosenAddress, opts){
  opts = opts || {};
  const id = kw && kw.id ? String(kw.id) : "";
  const s = String(text || "").toLowerCase().replace(/[’]/g, "'");
  const locTxt = `${chosenLandmark || ""} ${chosenAddress || ""}`.toLowerCase();
  const expFloor = extractExplicitFloor(s);

  const isOutdoorKw = !!(opts.waterSpot || opts.motorwaySpot || opts.maritimeSpot || [
    "avp", "avp_voie_rapide", "avp_desincarceration", "avp_bus", "accident_bus_novi", "vegetation", "feu_vehicule",
    "chute_falaise", "noyade", "sauvetage_mer", "navire_detresse", "controle_maritime", "pollution_maritime",
    "embarcation_derive_lac", "controle_nautique_riviere", "pollution_hydrocarbures_riviere",
    "arbre", "hydro", "verglas_neige", "chaussee_souillee", "curage_voirie", "disparition", "exces_vitesse", "rodeo"
  ].includes(id));
  const isOutdoorTxt = !isDomesticScenarioText(kw, s) && /\b(dans la rue|sur le trottoir|sur la route|sur la chauss[ée]e|sur l'autoroute|voie rapide|sur le parking|au parc|sur le chemin|en for[êe]t|sur la plage|dans le canal|en mer|sur le lac|dans la rivi[èe]re|un pi[ée]ton|un cycliste|un passant|une passante|un joggeur|deux voitures|foss[ée]|falaise)\b/i.test(s);
  if (isOutdoorKw || isOutdoorTxt) {
    return { buildingType: "voie_publique", floor: "" };
  }

  // 1. Lieux domestiques explicites (salle de bain, cuisine, chambre, chez moi, famille, appartement, immeuble...)
  // -> STRICTEMENT résidentiel : jamais "entreprise", "commerce", "restaurant", etc. !
  if (isDomesticScenarioText(kw, s)) {
    const wantsImm = id === "incendie_immeuble" || /\b(immeuble|appartement|ascenseur|cage d'escalier|palier|balcon|voisin du dessus|voisin du dessous|r[ée]sidence)\b/i.test(s + " " + locTxt);
    if (wantsImm) {
      return { buildingType: "immeuble", floor: expFloor || R(["RDC", "1er étage", "2e étage", "3e étage", "4e étage"]) };
    }
    const wantsHouse = id === "cheminee" || /\b(maison|pavillon|jardin|garage|grenier|toit|toiture|chemin[ée]e|portail|terrasse)\b/i.test(s + " " + locTxt);
    if (wantsHouse) {
      const hasUpper = !!(expFloor && expFloor !== "RDC") || /\b([àa] l'[ée]tage|dans l'escalier|escaliers)\b/i.test(s);
      const bt = hasUpper ? "maison_etage" : R(["maison", "maison", "maison_etage"]);
      return { buildingType: bt, floor: bt === "maison" ? "" : (expFloor || R(["RDC", "1er étage"])) };
    }
    const bt = (expFloor && /^[2-9]/.test(expFloor)) ? "immeuble" : R(["maison", "maison", "maison_etage", "immeuble"]);
    const fl = bt === "maison" ? "" : (expFloor || (bt === "immeuble" ? R(["RDC", "1er étage", "2e étage", "3e étage"]) : R(["RDC", "1er étage"])));
    return { buildingType: bt, floor: fl };
  }

  // 2. Lieux professionnels / industriels / chantier explicites
  if (["accident_travail", "feu_industriel", "seveso", "matiere_dangereuse", "feu_entrepot"].includes(id) || /\b(chantier|usine|entrep[ôo]t|hangar|atelier|au travail|coll[èe]gue|ouvrier|salari[ée]|employ[ée]|bureau|entreprise|[ée]chafaudage|chariot [ée]l[ée]vateur|fenwick|cuve)\b/i.test(s)) {
    return { buildingType: "entreprise", floor: expFloor || R(["RDC", "RDC", "1er étage"]) };
  }
  // 3. Santé / EHPAD
  if (/\b(ehpad|maison de retraite|r[ée]sident|r[ée]sidente|clinique|h[ôo]pital|cabinet m[ée]dical|pharmacie)\b/i.test(s)) {
    return { buildingType: "sante", floor: expFloor || R(["RDC", "1er étage", "2e étage"]) };
  }
  // 4. Restaurant / Bar / Hôtel
  if (/\b(restaurant|caf[ée]|bistrot|bar|brasserie|h[ôo]tel|cantine|pizzeria)\b/i.test(s)) {
    return { buildingType: "restaurant", floor: expFloor || R(["RDC", "RDC", "1er étage"]) };
  }
  // 5. Commerce / Magasin
  if (/\b(magasin|supermarch[ée]|boulangerie|commerce|boutique|centre commercial|super u|leclerc|carrefour|intermarch[ée]|caisse|rayon)\b/i.test(s)) {
    return { buildingType: "commerce", floor: expFloor || "RDC" };
  }
  // 6. Bâtiment public / ERP
  if (/\b([ée]cole|coll[èe]ge|lyc[ée]e|mairie|gare|[ée]glise|gymnase|stade|piscine|salle des f[êe]tes|biblioth[èe]que|pr[ée]fecture|tribunal)\b/i.test(s)) {
    return { buildingType: "batiment_public", floor: expFloor || R(["RDC", "1er étage"]) };
  }
  // 7. POI réel géolocalisé (uniquement si le scénario n'imposait pas un domicile)
  if (groundedLoc && groundedLoc.source === "poi") {
    const pk = String(groundedLoc.poiKind || "").toLowerCase();
    if (/supermarket|convenience|bakery|mall|doityourself|shop/.test(pk)) return { buildingType: "commerce", floor: expFloor || "RDC" };
    if (/restaurant|cafe|bar|pub|fast_food|hotel/.test(pk)) return { buildingType: "restaurant", floor: expFloor || R(["RDC", "RDC", "1er étage"]) };
    if (/hospital|clinic|pharmacy/.test(pk)) return { buildingType: "sante", floor: expFloor || R(["RDC", "1er étage", "2e étage"]) };
    if (/school|college|townhall|police|post_office|community_centre|place_of_worship|station/.test(pk)) return { buildingType: "batiment_public", floor: expFloor || R(["RDC", "1er étage"]) };
    return { buildingType: "erp", floor: expFloor || "RDC" };
  }
  // 8. Indice immeuble sur le repère / l'adresse
  if (/\b(immeuble|r[ée]sidence|appartement|ascenseur)\b/i.test(locTxt)) {
    return { buildingType: "immeuble", floor: expFloor || R(["RDC", "1er étage", "2e étage", "3e étage", "4e étage"]) };
  }
  // 9. Par défaut : résidentiel cohérent (maison / maison à étage / immeuble — jamais "entreprise" au hasard !)
  const pickDef = R(["maison", "maison", "maison_etage", "immeuble", "immeuble"]);
  return {
    buildingType: pickDef,
    floor: pickDef === "maison" ? "" : (expFloor || (pickDef === "immeuble" ? R(["RDC", "1er étage", "2e étage", "3e étage"]) : R(["RDC", "1er étage"])))
  };
}
window.inferBuildingContext = inferBuildingContext;

function resolveDossierCp(commune, fallbackCp){
  const f = /^\d{5}$/.test(String(fallbackCp || "").trim()) ? String(fallbackCp).trim() : "";
  if (f) return f;
  if (commune && typeof lookupPostalCodeSync === "function") {
    const cp = lookupPostalCodeSync(commune);
    if (cp) return cp;
  }
  return "";
}

function localDossier0(kw,commune,waterSpot,motorwaySpot,maritimeSpot){
  const victim=!!kw.sp||kw.id==="avp"||kw.id==="avp_voie_rapide"||kw.id==="avp_desincarceration"||kw.id==="avp_bus"||kw.id==="accident_bus_novi"||kw.id==="noyade"||kw.id==="rixe"||kw.id==="sauvetage_mer"||kw.id==="navire_detresse"||kw.id==="effondrement"||kw.id==="accident_ferroviaire";
  const pSex=R(["homme","femme"]);
  const pn=pickUniquePersonName(pSex);
  let cnSex=R(["homme","femme"]);
  let cn=pickUniquePersonName(cnSex);

  const isMulti = ["avp", "avp_voie_rapide", "avp_desincarceration", "avp_bus", "accident_bus_novi", "incendie_immeuble", "rixe", "navire_detresse", "effondrement", "accident_ferroviaire", "attentat"].includes(kw.id);
  const p2Sex = R(["homme","femme"]);
  const pn2 = pickUniquePersonName(p2Sex);

  // Détection prioritaire des zones maritimes côtières (SNSM / Gendarmerie Maritime)
  if(!maritimeSpot && kw && (kw.mer || ["sauvetage_mer", "navire_detresse", "controle_maritime", "pollution_maritime"].includes(kw.id)) && typeof MARITIME_SPOTS !== "undefined" && MARITIME_SPOTS.length && (typeof IS_COASTAL_DEPT === "undefined" || IS_COASTAL_DEPT)){
    maritimeSpot = (typeof findMaritimeSpot === "function") ? findMaritimeSpot(commune) : R(MARITIME_SPOTS);
    if(maritimeSpot && maritimeSpot.commune) commune = maritimeSpot.commune;
  }
  if(maritimeSpot){
    const mt = (kw && kw.t && kw.t.length) ? R(kw.t) : null;
    const mOpen = (mt && mt.o) || maritimeSpot.opening || "Nous signalons une urgence en mer au large !";
    const mDesc = (mt && mt.d) || maritimeSpot.desc || "Intervention maritime coordonnée au large.";
    const phone = "06 "+[0,0,0,0].map(()=>String(10+Math.floor(Math.random()*89))).join(" ");
    const mComm = maritimeSpot.commune || commune;
    const mCp = resolveDossierCp(mComm, maritimeSpot.postalCode);
    if(kw && (kw.id === "controle_maritime" || kw.id === "pollution_maritime")){
      return {
        callerName:cn,
        callerPhone:phone,
        commune:mComm,
        postalCode:mCp,
        buildingType:"voie_publique",
        address:maritimeSpot.addr || maritimeSpot.landmark || "Zone maritime au large",
        landmark:maritimeSpot.landmark || "",
        patients:[],
        details:mDesc + " Secteur : " + (maritimeSpot.landmark || maritimeSpot.commune || "Large") + ".",
        opening:mOpen,
        spoken:mOpen,
        maritimeSpot:maritimeSpot
      };
    }
    const ptsMer = [{
      name:pn,
      age:22+Math.floor(Math.random()*45),
      sex:pSex,
      conscious:R(["oui","oui","non"]),
      breathing:R(["oui","difficile"]),
      complaint:kw && kw.id === "navire_detresse" ? "Détresse en mer / Hypothermie et traumatisme" : "Naufragé en mer / Hypothermie"
    }];
    if(kw && kw.id === "navire_detresse"){
      ptsMer.push({
        name:pn2,
        age:25+Math.floor(Math.random()*45),
        sex:p2Sex,
        conscious:"oui",
        breathing:R(["oui","difficile"]),
        complaint:"Membre d'équipage intoxiqué / brûlure légère"
      });
    }
    return {
      callerName:cn,
      callerPhone:phone,
      commune:mComm,
      postalCode:mCp,
      buildingType:"voie_publique",
      address:maritimeSpot.addr || maritimeSpot.landmark || "Zone maritime au large",
      landmark:maritimeSpot.landmark || "",
      patients:ptsMer,
      details:mDesc + " Position : " + (maritimeSpot.landmark || maritimeSpot.commune || "au large") + ".",
      opening:mOpen,
      spoken:mOpen,
      maritimeSpot:maritimeSpot
    };
  }

  // Détection prioritaire des axes autoroutiers et voies rapides
  if(!motorwaySpot && kw && (kw.id === "avp_voie_rapide" || (kw.id === "avp_desincarceration" && /a13|a84|a88|n814|rn13|d515|voie rapide|autoroute/i.test(commune + " " + kw.l))) && typeof MOTORWAY_SPOTS !== "undefined" && MOTORWAY_SPOTS.length){
    motorwaySpot = (typeof findMotorwaySpot === "function") ? findMotorwaySpot(commune) : R(MOTORWAY_SPOTS);
    commune = motorwaySpot.commune;
  }
  const mwCp = motorwaySpot ? resolveDossierCp(motorwaySpot.commune, motorwaySpot.postalCode) : "";
  if(motorwaySpot && kw && kw.id === "hydro"){
    // pollution / nappe sur autoroute : l'adresse est sur l'axe, mais l'appel parle bien de la nappe, sans blessé
    const ht = R(kw.t); const htxt = typeof ht === "string" ? ht : ht.o;
    return {
      callerName:cn,
      callerPhone:"06 "+[0,0,0,0].map(()=>String(10+Math.floor(Math.random()*89))).join(" "),
      commune:motorwaySpot.commune, postalCode:mwCp, buildingType:"voie_publique", address:motorwaySpot.addr, landmark:motorwaySpot.landmark,
      patients:[], details:(typeof ht === "string" ? ht : (ht.d || ht.o)) + " Sur " + (motorwaySpot.axis || "la voie rapide") + ".",
      opening:htxt, spoken:htxt, motorwaySpot:motorwaySpot
    };
  }
  if(motorwaySpot && kw && kw.id === "avp_bus"){
    const bt = R(kw.t); const bOpen = typeof bt === "string" ? bt : bt.o; const bDesc = typeof bt === "string" ? bt : (bt.d || bt.o);
    return {
      callerName: cn,
      callerPhone: "06 "+[0,0,0,0].map(()=>String(10+Math.floor(Math.random()*89))).join(" "),
      commune: motorwaySpot.commune, postalCode: mwCp, buildingType:"voie_publique", address: motorwaySpot.addr, landmark: motorwaySpot.landmark,
      patients: [
        { name: pn, age: 18 + Math.floor(Math.random() * 50), sex: pSex, conscious: "oui", breathing: "oui", complaint: "Passager de bus blessé lors de la collision sur voie rapide" },
        { name: pn2, age: 20 + Math.floor(Math.random() * 45), sex: p2Sex, conscious: R(["oui", "non"]), breathing: "oui", complaint: "Passager polytraumatisé coincé dans l'autocar" }
      ],
      details: bDesc + " Localisation : " + (motorwaySpot.axis || "voie rapide") + " (" + motorwaySpot.commune + ").",
      opening: bOpen, spoken: bOpen, motorwaySpot: motorwaySpot
    };
  }
  if(motorwaySpot){
    return {
      callerName:cn,
      callerPhone:"06 "+[0,0,0,0].map(()=>String(10+Math.floor(Math.random()*89))).join(" "),
      commune:motorwaySpot.commune,
      postalCode:mwCp,
      buildingType:"voie_publique",
      address:motorwaySpot.addr,
      landmark:motorwaySpot.landmark,
      patients: [
        {
          name: pn,
          age: 22 + Math.floor(Math.random() * 45),
          sex: pSex,
          conscious: "oui",
          breathing: "oui",
          complaint: "Choc violent à vive allure sur voie rapide / Douleurs cervicales et thoraciques"
        },
        {
          name: pn2,
          age: 20 + Math.floor(Math.random() * 40),
          sex: p2Sex,
          conscious: R(["oui", "oui", "non"]),
          breathing: "oui",
          complaint: "Passager blessé / Traumatisme membres et coup du lapin"
        }
      ],
      details: motorwaySpot.desc + (kw && kw.id === "avp_desincarceration" ? " Une victime est incarcérée, coincée dans l'habitacle déformé." : ""),
      opening: motorwaySpot.opening + (kw && kw.id === "avp_desincarceration" ? " Il y a quelqu'un de coincé dans sa voiture, il faut le désincarcérer !" : ""),
      motorwaySpot: motorwaySpot
    };
  }

  if(!waterSpot && kw && ["noyade", "embarcation_derive_lac", "controle_nautique_riviere", "pollution_hydrocarbures_riviere", "enquete_subaquatique_fdo"].includes(kw.id) && typeof WATER_SPOTS!=="undefined" && WATER_SPOTS.length){
    const inland = WATER_SPOTS.filter(w => w && w.type !== "mer");
    waterSpot = (kw.id !== "noyade" && inland.length) ? R(inland) : R(WATER_SPOTS);
    commune = waterSpot.commune;
  }
  const resolveWaterSpotKind = ws => {
    if (!ws) return "riviere";
    if (ws.waterKind) return ws.waterKind;
    if (ws.type === "mer") return "mer";
    if (ws.type === "lac") return "lac";
    const txtW = ((ws.landmark || "") + " " + (ws.addr || "")).toLowerCase();
    if (/\b(lac|étang|etang|plan d'eau|retenue|dathée|dathee)\b/i.test(txtW)) return "lac";
    if (/\b(canal|bassin|port de plaisance|saint-pierre)\b/i.test(txtW)) return "canal";
    return "riviere";
  };
  if(waterSpot){
    const isNoyade = !kw || kw.id === "noyade";
    const spotKind = resolveWaterSpotKind(waterSpot);
    let waterPool = (!isNoyade && kw && Array.isArray(kw.t)) ? kw.t.slice() : [];
    if (waterPool.length) {
      const tagged = waterPool.filter(x => x && Array.isArray(x.waterKinds) && x.waterKinds.includes(spotKind));
      if (tagged.length) {
        waterPool = tagged;
      } else {
        const filtered = waterPool.filter(x => {
          const txtX = ((typeof x === "string" ? x : ((x && x.o) || "")) + " " + ((x && x.d) || "")).toLowerCase();
          if (spotKind !== "lac" && /\bdu lac\b|\bsur le lac\b|\bau lac\b/i.test(txtX)) return false;
          if (spotKind === "lac" && /\b(barrage de la rivière|rivière|bassin de plaisance|canal|péniches)\b/i.test(txtX)) return false;
          if (spotKind !== "canal" && /\b(canal|bassin de plaisance|péniches)\b/i.test(txtX)) return false;
          return true;
        });
        if (filtered.length) waterPool = filtered;
      }
    }
    const wt = waterPool.length ? R(waterPool) : null;
    const wOpen = isNoyade ? waterSpot.opening : ((typeof wt === "string" ? wt : (wt && wt.o)) || waterSpot.opening);
    const wDesc = isNoyade ? waterSpot.desc : (((typeof wt === "string" ? wt : (wt && (wt.d || wt.o))) || waterSpot.desc) + " Secteur : " + (waterSpot.landmark || waterSpot.addr || waterSpot.commune) + ".");
    const hasWaterVictim = isNoyade || (kw && kw.id === "embarcation_derive_lac");
    const kindLabel = spotKind === "mer" ? "en mer" : (spotKind === "lac" ? "sur le lac" : (spotKind === "canal" ? "dans le canal" : "en rivière"));
    return {
      callerName:cn,
      callerPhone:"06 "+[0,0,0,0].map(()=>String(10+Math.floor(Math.random()*89))).join(" "),
      commune:waterSpot.commune,
      postalCode:resolveDossierCp(waterSpot.commune, waterSpot.postalCode),
      buildingType:"voie_publique",
      address:waterSpot.addr,
      landmark:waterSpot.landmark,
      patients: hasWaterVictim ? [{
        name:pn,
        age:12+Math.floor(Math.random()*65),
        sex:pSex,
        conscious: isNoyade ? R(["oui","non"]) : "oui",
        breathing: isNoyade ? R(["oui","difficile","non"]) : R(["oui","difficile"]),
        complaint: isNoyade
          ? ("Noyade / Ingestion d'eau (" + kindLabel + ")")
          : ("Hypothermie / naufragé (" + kindLabel + " · " + (waterSpot.landmark || waterSpot.commune) + ")")
      }] : [],
      details:wDesc,
      opening:wOpen,
      spoken:wOpen,
      waterSpot:waterSpot
    };
  }

  let patientsList = [];
  if (victim) {
    patientsList.push({
      name: pn,
      age: 18 + Math.floor(Math.random() * 62),
      sex: pSex,
      conscious: kw.id === "acr" ? "non" : (kw.id === "avp_desincarceration" ? "non" : "oui"),
      breathing: kw.id === "acr" ? "non" : "oui",
      complaint: kw.l + (isMulti ? " (Conducteur / 1ère victime)" : "")
    });
    if (isMulti) {
      patientsList.push({
        name: pn2,
        age: 16 + Math.floor(Math.random() * 55),
        sex: p2Sex,
        conscious: R(["oui", "oui", "non"]),
        breathing: R(["oui", "oui", "oui", "difficile"]),
        complaint: (kw.id === "avp_bus" ? "Passager d'autocar blessé / Traumatisme et choc" : (kw.id.startsWith("avp") ? "Passager blessé / Traumatisme crânien et membres" : (kw.id === "incendie_immeuble" ? "Intoxication sévère par les fumées" : (kw.id === "effondrement" ? "Victime ensevelie sous décombres / Polytraumatisme" : "Plaies multiples et contusions"))))
      });
    }
  }

  // Une seule phrase de référence pour l'ouverture et les détails (sinon elles se contredisent)
  let selfCaller = null;
  const pick = R(kw.t);
  const baseText = typeof pick === "string" ? pick : pick.o;
  let multiDetails = typeof pick === "string" ? pick : (pick.d || pick.o);
  let multiOpening = baseText;
  // Le sexe et l'âge de la victime suivent ce que dit l'appelant (« ma mère », « mon fils », « elle »…)
  if (patientsList[0] && (!isMulti || typeof pick === "object")) {
    const t = " " + baseText.toLowerCase().replace(/[’]/g, "'") + " ";
    // mots entiers, y compris les mots accentués (\b ne marche pas avec é, è, ê…)
    const W = list => new RegExp("(?:^|[\\s',.!?;:])(?:" + list + ")(?=[\\s',.!?;:]|$)");
    const REL_F = "mère|maman|femme|fille|grand-mère|sœur|soeur|voisine|épouse|amie|collègue|compagne|conjointe|colocataire|tante|belle-mère|petite-fille";
    const REL_M = "père|papa|mari|fils|grand-père|frère|voisin|ami|collègue|compagnon|conjoint|colocataire|oncle|beau-père|petit-fils";
    // 1. le lien de parenté annoncé (« ma mère », « mon fils ») prime
    const mRel = /(?:^|\s)(mon|ma) ([a-zàâçéèêëîïôûùüÿœ-]+)/.exec(t);
    let sx = null;
    if (mRel && W(REL_F).test(" " + mRel[2] + " ") && mRel[1] === "ma") sx = "femme";
    else if (mRel && W(REL_M).test(" " + mRel[2] + " ") && mRel[1] === "mon") sx = "homme";
    // 2. sinon les pronoms et noms (« elle », « un monsieur », « une dame »)
    if (!sx) {
      const fem = W("elle|une femme|une dame|la dame|une passante|une jeune femme|une fille|une adolescente|madame").test(t);
      const masc = W("il|un homme|un monsieur|le monsieur|un passant|un jeune|un garçon|un adolescent|un ouvrier|un joueur|un client|monsieur").test(t);
      if (fem !== masc) sx = fem ? "femme" : "homme";
    }
    if (sx && patientsList[0].sex !== sx) {
      patientsList[0].sex = sx;
      patientsList[0].name = pickUniqueFirstName(sx) + " " + patientsList[0].name.split(" ").slice(1).join(" ");
    }
    // L'appelant et la victime d'une même famille : sexe de l'appelant cohérent et même nom de famille
    if (mRel) {
      const rel = mRel[1] + " " + mRel[2];
      const callerSex = /^(mon mari|mon conjoint|mon compagnon)$/.test(rel) ? "femme" : /^(ma femme|ma compagne|ma conjointe|mon épouse)$/.test(rel) ? "homme" : null;
      if (callerSex && callerSex !== cnSex) { cnSex = callerSex; cn = pickUniqueFirstName(cnSex) + " " + cn.split(" ").slice(1).join(" "); }
      if (/^(mon mari|ma femme|mon épouse|mon fils|ma fille|mon bébé|mon enfant|mon père|ma mère|mon papa|ma maman|mon frère|ma sœur|ma soeur|mon grand-père|ma grand-mère|mon petit-fils|ma petite-fille)$/.test(rel)) {
        patientsList[0].name = patientsList[0].name.split(" ")[0] + " " + cn.split(" ").slice(1).join(" ");
      }
    }
    // Âge : d'abord ce que dit l'appelant (« 87 ans », « 18 mois »), puis le lien de parenté
    const mAge = /(\d{1,3}) ?(ans|mois)/.exec(t);
    if (mAge) patientsList[0].age = mAge[2] === "mois" ? Math.max(0, Math.round(+mAge[1] / 12)) : +mAge[1];
    else if (W("bébé|nourrisson").test(t)) patientsList[0].age = 1;
    else if (W("enfant|petit|petite|gamin|gamine").test(t) && !/grand-|petite-fille|petit-fils/.test(t)) patientsList[0].age = 2 + Math.floor(Math.random() * 10);
    else if (W("fils|fille").test(t) && !/petite-fille|petit-fils/.test(t)) patientsList[0].age = 6 + Math.floor(Math.random() * 20);
    else if (W("mère|père|maman|papa|grand-mère|grand-père|personne âgée|vieille|vieux|âgée|âgé|retraité|retraitée|dame âgée").test(t)) patientsList[0].age = 62 + Math.floor(Math.random() * 28);
    else if (W("jeune|jeunes|adolescent|adolescente|ado|lycéen|lycéenne|étudiant|étudiante|colocataire").test(t)) patientsList[0].age = 15 + Math.floor(Math.random() * 10);
    // État de la victime cohérent avec ce que décrit l'appelant
    if (/repris un peu son souffle|respire tout à fait normalement|respire normalement/.test(t)) patientsList[0].breathing = "oui";
    else if (/étouffe|respire mal|n'arrive plus à respirer|suffoque|siffle|asthme|cherche son air/.test(t) || kw.id === "detresse_resp") patientsList[0].breathing = "difficile";
    if (/ne respire plus|ne respire pas/.test(t)) patientsList[0].breathing = "non";
    if (/inconscient|ne répond plus|ne répond pas|ne bouge plus|ne réagit|évanoui|perdu connaissance/.test(t)) patientsList[0].conscious = "non";
    else if (kw.id === "convulsions") patientsList[0].conscious = /ne reprend pas connaissance/.test(t) ? "non" : R(["oui", "non"]);
    else if (kw.id === "malaise" && /au sol|par terre/.test(t)) patientsList[0].conscious = R(["oui", "oui", "non"]);
    // L'appelant parle de lui-même (« je me suis coupée », « j'ai mal à la poitrine ») : la victime, c'est l'appelant
    const selfV = /\b(je me suis|je suis|j'ai|je n'arrive|je fais|je dois|je me sens|on m'a|m'a frappée?|me suis)\b/.test(t)
      && !/\b(mon|ma|mes|notre|nos) (mari|femme|fils|fille|mère|père|maman|papa|grand-mère|grand-père|frère|sœur|soeur|voisin|voisine|ami|amie|collègue|bébé|enfant|épouse|conjoint|compagnon|compagne|colocataire|petit-fils|petite-fille)\b/.test(t)
      && !/\b(il|elle|un homme|une femme|une dame|un monsieur|quelqu'un|une personne|un jeune|une passante|un passant)\b/.test(t)
      && !/(?:^|\s)(la|le|un|une) (dame|monsieur|personne|ouvrier|client|cliente|résident|résidente|patient|patiente|baigneur|cycliste|piéton|jeune|enfant|bébé|joueur|homme|femme)(?=[\s,.!?])/.test(t);
    if (selfV) {
      const fem = /\b(coupée|tombée|blessée|brûlée|frappée|agressée|piquée|enceinte|seule|fatiguée|essoufflée|perdue|transportée)(?=[\s,.!?'])/.test(t);
      const masc = /\b(coupé|tombé|blessé|brûlé|frappé|agressé|piqué|seul|fatigué|essoufflé|perdu|transporté)(?=[\s,.!?'])/.test(t) && !fem;
      const sx = fem ? "femme" : masc ? "homme" : cnSex;
      patientsList[0].sex = sx;
      patientsList[0].name = (sx === cnSex ? cn.split(" ")[0] : (sx === "homme" ? R(PRE_H) : R(PRE_F))) + " " + cn.split(" ").slice(1).join(" ");
      patientsList[0].isCaller = true; patientsList[0].conscious = "oui"; if (patientsList[0].breathing === "non") patientsList[0].breathing = "difficile";
      selfCaller = patientsList[0].name;
    }
    if (kw.id === "accouchement") { patientsList[0].sex = "femme"; patientsList[0].age = 20 + Math.floor(Math.random() * 18); if (!PRE_F.includes(patientsList[0].name.split(" ")[0])) patientsList[0].name = R(PRE_F) + " " + R(NOM); }
  }
  if (isMulti && typeof pick === "string") {
    if (kw.id === "avp") {
      multiOpening = "Accident de la route avec deux voitures ! Il y a au moins deux blessés, le conducteur et son passager, venez vite !";
      multiDetails = "Deux véhicules sont entrés en collision. Deux personnes sont blessées : " + pn + " et " + pn2 + " qui se plaint de fortes douleurs.";
    } else if (kw.id === "incendie_immeuble") {
      multiOpening = "L'immeuble est en feu, il y a de la fumée noire partout et plusieurs résidents sont piégés et toussent énormément !";
      multiDetails = "Feu d'appartement au 2e étage, fumées toxiques dans la cage d'escalier. Au moins 2 personnes intoxiquées dont une inconsciente.";
    } else if (kw.id === "rixe") {
      multiOpening = "Une violente bagarre a éclaté dans la rue, il y a deux personnes au sol blessées en sang !";
      multiDetails = "Rixe sur la voie publique entre plusieurs individus. Deux blessés au sol avec plaies et contusions.";
    }
  }

  // Signalement pour les missions de police / gendarmerie
  let suspect = null;
  if (kw.fdo) {
    const tl = baseText.toLowerCase();
    // le nombre d'individus suit ce que l'appelant a déjà dit (« ils sont deux »…)
    const n = /\b(deux|2) (individus|hommes|jeunes|voitures|personnes)|ils sont deux|deux individus/.test(tl) ? 2
      : /\b(trois|3) (individus|hommes|jeunes)|ils sont trois/.test(tl) ? 3
      : /\bun homme\b|un individu|quelqu'un|un conducteur|un jeune/.test(tl) ? 1
      : ["rodeo", "vol_cambriolage", "vol_violence", "degradations", "tapage"].includes(kw.id) ? 2 + Math.floor(Math.random() * 2) : 1;
    const look = R(["sweat à capuche noir et jogging gris", "blouson en cuir marron et jean", "survêtement bleu et casquette blanche", "doudoune noire, capuche sur la tête", "veste kaki et bonnet"]);
    const age = R(["une vingtaine d'années", "la trentaine", "entre 16 et 20 ans", "la quarantaine"]);
    const veh = ["exces_vitesse", "rodeo", "vol_vehicule"].includes(kw.id) || Math.random() < 0.3
      ? R(["une Clio 4 grise", "une Golf noire", "une 308 blanche", "une moto cross rouge sans plaque", "un scooter noir", "une BMW série 1 bleue"]) : null;
    suspect = {
      n,
      desc: (n > 1 ? `Ils sont ${n}, ${age}. L'un porte un ${look}.` : `Un homme, ${age}, ${look}, assez grand.`),
      direction: R(["vers le centre-ville", "vers la gare", "en direction de la nationale", "vers le parc", "à pied vers la zone commerciale"]),
      stillThere: ["tapage", "violences_conjugales", "individu_arme"].includes(kw.id) || (kw.id === "vol_cambriolage" && Math.random() < 0.5),
      vehicle: veh, plate: veh && !/sans plaque/.test(veh) ? R(["FG-", "EL-", "GT-", "DA-", "HB-"]) + Math.floor(100 + Math.random() * 899) : null,
      weapon: kw.id === "individu_arme" ? R(["un grand couteau de cuisine", "une arme de poing"]) : (kw.id === "tentative_homicide" ? "un couteau, il l'a gardé" : null)
    };
  }

  const scenarioTxt = `${multiOpening || ""} ${multiDetails || ""}`.trim();
  const visualFallback = (typeof VISUAL_LANDMARKS !== "undefined" && VISUAL_LANDMARKS.length)
    ? VISUAL_LANDMARKS
    : ["la maison avec le portail vert", "le pavillon avec la grande haie", "au fond de l'impasse", "la maison aux volets bleus"];
  const cachedFeats = (typeof getCachedCommuneFeatures === "function") ? getCachedCommuneFeatures(commune) : null;
  const groundedLoc = (cachedFeats && typeof pickGroundedLocationFromFeatures === "function")
    ? pickGroundedLocationFromFeatures(commune, cachedFeats, kw, scenarioTxt)
    : null;
  const deptStreets = (!groundedLoc && typeof DEPT_EXTRA !== "undefined" && DEPT_EXTRA && DEPT_EXTRA.rues && Array.isArray(DEPT_EXTRA.rues[commune]) && DEPT_EXTRA.rues[commune].length)
    ? DEPT_EXTRA.rues[commune] : null;
  const safeRues = (typeof IS_COASTAL_DEPT !== "undefined" && !IS_COASTAL_DEPT)
    ? RUES.filter(r => !/mer\b/i.test(r))
    : RUES;
  const streetPool = deptStreets || (safeRues.length ? safeRues : RUES);
  const chosenAddress = groundedLoc ? groundedLoc.address : ((1 + Math.floor(Math.random() * 60)) + " " + R(streetPool));
  const chosenLandmark = groundedLoc ? groundedLoc.landmark : R(visualFallback);
  const splitAddr = (typeof splitFrenchAddress === "function")
    ? splitFrenchAddress(chosenAddress)
    : (() => { const m = /^\s*(\d+[a-z]?)\s+(.+)$/i.exec(String(chosenAddress || "")); return m ? { streetNum: m[1], streetName: m[2] } : { streetNum: "", streetName: String(chosenAddress || "") }; })();
  const cpSync = (groundedLoc && groundedLoc.postalCode) || (typeof lookupPostalCodeSync === "function" ? lookupPostalCodeSync(commune) : "");
  const bCtx = inferBuildingContext(kw, scenarioTxt, groundedLoc, chosenLandmark, chosenAddress, { waterSpot, motorwaySpot, maritimeSpot });
  const buildingType = bCtx.buildingType;
  const floor = bCtx.floor;

  return {
    suspect,
    callerName:selfCaller||cn,
    callerPhone:"06 "+[0,0,0,0].map(()=>String(10+Math.floor(Math.random()*89))).join(" "),
    commune,
    postalCode:cpSync||"",
    address:chosenAddress,
    streetNum:groundedLoc&&groundedLoc.streetNum!=null?groundedLoc.streetNum:splitAddr.streetNum,
    streetName:groundedLoc&&groundedLoc.streetName?groundedLoc.streetName:splitAddr.streetName,
    buildingType,
    floor,
    landmark:chosenLandmark,
    pos:groundedLoc && Array.isArray(groundedLoc.pos) ? groundedLoc.pos.slice() : null,
    location:groundedLoc ? Object.assign({}, groundedLoc) : null,
    syntheticLocation: !groundedLoc && !deptStreets,
    patients:patientsList,
    details:multiDetails,
    spoken:multiOpening,
    opening:callPrefix(kw, multiOpening)
  };
}

// Variation de la façon de décrocher (« Allô ?! », « Bonjour monsieur, »…)
function callPrefix(kw, txt){
  if (typeof CALL_PREFIX === "undefined" || !txt) return txt;
  const pre = R(kw && kw.pr >= 2 ? CALL_PREFIX.urgent : CALL_PREFIX.calme);
  if (!pre) return txt;
  // après « Bonjour, » on continue la phrase ; après « Allô ?! » ou « Vite ! » on garde la majuscule
  return /,\s$/.test(pre) ? pre + txt.charAt(0).toLowerCase() + txt.slice(1) : pre + txt;
}


// Nombre de victimes variable pour les événements à victimes multiples et recherches progressives
const MULTI_RANGE = {
  avp: [2, 4],
  avp_voie_rapide: [2, 6],
  avp_desincarceration: [2, 5],
  avp_bus: [6, 18],
  incendie_immeuble: [3, 12],
  incendie: [1, 3],
  effondrement: [2, 6],
  accident_ferroviaire: [3, 10],
  rixe: [2, 4],
  brulure: [1, 3],
  gaz: [1, 4],
  feu_industriel: [1, 4]
};
const EXTRA_COMPLAINTS = {
  avp: ["Passager arrière, douleur au thorax (ceinture)", "Enfant à l'arrière, pleure, plaie au front", "Piéton heurté, douleur à la jambe", "Conducteur de l'autre véhicule, choqué, douleur au cou"],
  avp_bus: ["Passager bloqué entre deux rangées de sièges, traumatisme rachis", "Élève / passager projeté contre la vitre, plaie crânienne", "Passager présentant fracture du membre inférieur et état de choc", "Victime piégée au fond de l'autocar, détresse respiratoire", "Passager extrait par issue de secours, contusions multiples", "Chauffeur coincé au poste de conduite, polytraumatisme"],
  incendie_immeuble: ["Intoxication aux fumées dans la cage d'escalier, très dyspnéique", "Brûlures aux mains et inhalation de suies en voulant fuir", "Personne âgée confinée au 3e étage, détresse respiratoire", "Enfant retrouvé caché sous un lit, intoxication CO / fumées", "Chute dans l'escalier enfumé lors de l'évacuation, trauma membre", "Résident piégé sur balcon par la fumée épaisse"],
  incendie: ["Occupant surpris dans le sommeil, inhalation de fumées toxiques", "Personne réfugiée dans une chambre à l'étage, intoxiquée aux fumées", "Brûlure aux avant-bras et visage en tentant d'éteindre le foyer"],
  effondrement: ["Victime localisée sous gravats, syndrome d'écrasement membre", "Ouvrier coincé sous poutre, polytraumatisme thoracique", "Résident extrait des décombres, plaies multiples et hypothermie"],
  rixe: ["Plaie au cuir chevelu, saigne", "Coup au visage, nez qui saigne", "Douleur au ventre après des coups de pied"]
};
const NUM_FR = ["", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze"];
function localDossier(kw, commune, waterSpot, motorwaySpot, maritimeSpot){
  const d = localDossier0(kw, commune, waterSpot, motorwaySpot, maritimeSpot);
  const range = kw && MULTI_RANGE[kw.id];
  if (range && Array.isArray(d.patients)) {
    const n = range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1));
    const fam = kw.id === "avp_bus" ? "avp_bus"
      : (kw.id.startsWith("avp") ? "avp"
      : (kw.id === "incendie" || kw.id === "incendie_immeuble" || kw.id === "effondrement" ? kw.id : "avp"));
    const pool = (EXTRA_COMPLAINTS[fam] || EXTRA_COMPLAINTS.avp).slice();
    while (d.patients.length < n) {
      const sex = R(["homme", "femme"]);
      const cpl = pool.length ? pool[Math.floor(Math.random() * pool.length)] : "Blessé à prendre en charge";
      const age = /âgée/i.test(cpl) ? 70 + Math.floor(Math.random() * 20)
        : /enfant|élève/i.test(cpl) ? 7 + Math.floor(Math.random() * 11)
        : 18 + Math.floor(Math.random() * 60);
      d.patients.push({
        name: (sex === "homme" ? R(PRE_H) : R(PRE_F)) + " " + R(NOM),
        age,
        sex, conscious: R(["oui", "oui", "oui", "non"]), breathing: R(["oui", "oui", "difficile"]), complaint: cpl
      });
    }
    if (d.patients.length > 2) {
      const progKws = ["avp_bus", "incendie_immeuble", "incendie", "effondrement", "avp_desincarceration", "avp_voie_rapide", "avp", "accident_ferroviaire", "feu_industriel"];
      if (progKws.includes(kw.id)) {
        d.details = (d.details || "") + " Plusieurs autres victimes potentielles restent encore à rechercher et mettre en sécurité sur place.";
      } else {
        const w = NUM_FR[d.patients.length] || d.patients.length;
        d.details = (d.details || "") + ` Au total ${w} victimes : ` + d.patients.map(x => x.name.split(" ")[0] + " (" + x.age + " ans)").join(", ") + ".";
      }
    }
  }
  if (d && kw && kw.id && !d.kwId) d.kwId = kw.id;
  return d;
}

// Demande de transport sanitaire : dossier cohérent avec le type de transport (patient, appelant, motif)
const TP_MOTIFS = {
  transfert: ["surveillance après un AVC, à transférer en unité neurovasculaire", "douleur thoracique stabilisée, coronarographie prévue", "fracture du col du fémur à opérer", "insuffisance respiratoire stabilisée, sous oxygène"],
  sortie: ["fin d'hospitalisation après une pneumopathie", "retour après une prothèse de hanche", "retour après une hospitalisation en médecine", "retour sous oxygène après une décompensation cardiaque"],
  ambulatoire: ["séance de dialyse", "séance de chimiothérapie", "consultation de cardiologie", "scanner de contrôle"],
  hospitalisation: ["altération de l'état général, hospitalisation demandée par le médecin", "chute à répétition, bilan programmé", "déshydratation, hospitalisation en médecine", "plaie du pied diabétique à surveiller"]
};
function transportDossier(d, tp){
  if (!d || !tp) return d;
  const type = tp.type || "transfert";
  const motif = R(TP_MOTIFS[type] || TP_MOTIFS.transfert);
  const sex = R(["homme", "femme"]);
  const old = type !== "ambulatoire" || Math.random() < 0.6;
  const age = type === "transfert" ? 45 + Math.floor(Math.random() * 45) : (old ? 72 + Math.floor(Math.random() * 22) : 35 + Math.floor(Math.random() * 35));
  const pname = pickUniquePersonName(sex);
  const ehpad = /EHPAD/i.test(tp.label || "") || /EHPAD/i.test(tp.text || "");
  const fromHosp = type === "transfert" || type === "sortie";
  const cSex = R(["homme", "femme"]);
  const cFirst = pickUniqueFirstName(cSex);
  d.callerName = fromHosp ? (cSex === "homme" ? "Infirmier " : "Infirmière ") + cFirst + " " + pickUniqueLastName()
    : ehpad ? cFirst + " " + pickUniqueLastName() + " (" + (cSex === "homme" ? "infirmier" : "infirmière") + " de l'EHPAD)"
    : type === "ambulatoire" && Math.random() < 0.5 ? pname
    : cFirst + " " + pname.split(" ").slice(1).join(" ") + " (" + (age > 70 ? (cSex === "homme" ? "son fils" : "sa fille") : (cSex === "homme" ? "son mari" : "son épouse")) + ")";
  d.patients = [{ name: pname, age, sex, conscious: "oui", breathing: type === "transfert" && /oxyg/.test(motif) ? "difficile" : "oui", complaint: motif.charAt(0).toUpperCase() + motif.slice(1) }];
  const qui = sex === "femme" ? "Mme " + pname.split(" ").slice(1).join(" ") : "M. " + pname.split(" ").slice(1).join(" ");
  d.spoken = tp.text;
  d.details = `Il s'agit de ${qui}, ${age} ans, pour ${motif}. ` + (type === "transfert" ? "Transport allongé, patient stable." : old ? (sex === "femme" ? "Elle" : "Il") + " ne marche pas seul" + (sex === "femme" ? "e" : "") + ", transport allongé." : "Transport assis possible.");
  d.transportType = type;
  if (tp.home) {
    tp.home.postalCode = resolveDossierCp(tp.home.commune, tp.home.postalCode);
  }
  return d;
}

async function makeDossier(kw,commune,waterSpot,motorwaySpot,existingBase){
  const base=existingBase||localDossier(kw,commune,waterSpot,motorwaySpot);
  base.kwId=kw.id; // nature de l'événement : utilisée par l'appelant scripté
  if (!base.postalCode && base.commune && typeof lookupPostalCodeForCommune === "function") {
    try {
      const cpRes = await lookupPostalCodeForCommune(base.commune);
      if (cpRes && cpRes.postalCode) base.postalCode = cpRes.postalCode;
    } catch (e) {}
  }
  if (base.homeReturn && !base.homeReturn.postalCode && base.homeReturn.commune && typeof lookupPostalCodeForCommune === "function") {
    try {
      const cpHome = await lookupPostalCodeForCommune(base.homeReturn.commune);
      if (cpHome && cpHome.postalCode) base.homeReturn.postalCode = cpHome.postalCode;
    } catch (e) {}
  }
  if(!sampleFn || isAIFallbackActive())return base;
  try{
    const seedTxt=[base.spoken, base.details && base.details!==base.spoken ? base.details : ""].filter(Boolean).join(" — ");
    const hasGroundedPos = !!(base.location && Array.isArray(base.location.pos) && base.address && base.landmark);
    const hasFixedLoc = !!(base.maritimeSpot || base.motorwaySpot || base.waterSpot || base.transportType || hasGroundedPos);
    const locInstruction = hasGroundedPos
      ? `RÈGLE DE LOCALISATION STRICTE : Conserve EXACTEMENT l'adresse "${base.address}" à ${commune} et le repère "${base.landmark}".`
      : `une vraie rue plausible de ${commune} (numéro et rue seulement, SANS ville ni code postal), un téléphone mobile 06/07, un point de repère visuel cohérent avec cette adresse (ne cite un commerce ou bâtiment public comme Super U, mairie, collège ou gare QUE si l'adresse correspond réellement à ce lieu à ${commune}).`;
    const basePatientsHint = Array.isArray(base.patients) && base.patients.length
      ? base.patients.map((pt, idx) => `Victime ${idx + 1} = "${pt.name}" (${pt.sex})`).join(", ")
      : "aucune victime";
    const idRule = `RÈGLE D'IDENTITÉ STRICTE : L'appelant s'appelle EXACTEMENT "${base.callerName}" (NE REMPLACE PAS par Jean Dupont, Marie Martin ou un autre nom générique). Identités victimes imposées : ${basePatientsHint}.`;
    let p=`Tu écris le dossier secret d'un appel au 18/112 dans ${typeof DEPT_LIEU!=="undefined"?DEPT_LIEU:"le Calvados"} (France). Nature de l'événement: "${kw.l}" à ${commune}. RÈGLE IMPÉRATIVE DE COHÉRENCE : Inspire-toi STRICTEMENT de ce scénario précis sans JAMAIS changer de type de problème, de situation ni de victime principale : "${seedTxt}". ${idRule} ${locInstruction} S'il s'agit d'un accident de la route (AVP), carambolage, incendie d'immeuble ou rixe, prévois 2 patients dans le tableau patients. Réponds en JSON strict: {"callerName":${JSON.stringify(base.callerName)},"callerPhone":${JSON.stringify(base.callerPhone)},"address":${JSON.stringify(hasGroundedPos?base.address:"numéro et rue")},"landmark":${JSON.stringify(hasGroundedPos?base.landmark:"")},"opening":"première phrase dite par l'appelant en décrochant, paniquée et vague, sans donner l'adresse","details":"faits réels de la situation en 2 phrases","patients":[{"name":"","age":0,"sex":"homme|femme","conscious":"oui|non","breathing":"oui|non","complaint":""}]}. patients est vide si aucune victime.`;
    if(base.maritimeSpot){
      const mrs=base.maritimeSpot;
      p=`Tu écris le dossier secret d'un appel d'urgence maritime (CROSS / SNSM / Gendarmerie Maritime) au large de ${typeof DEPT_LIEU!=="undefined"?DEPT_LIEU:"Calvados"} (France). URGENT : l'incident se déroule EN MER AU LARGE (${mrs.addr} à ${mrs.commune}, repère "${mrs.landmark}"). RÈGLE DE LOCALISATION STRICTE : L'adresse reste "${mrs.addr}" à ${mrs.commune} et le repère "${mrs.landmark}". ${idRule} Nature : "${kw.l}". Faits initiaux : "${seedTxt}". Réponds en JSON strict: {"callerName":${JSON.stringify(base.callerName)},"callerPhone":${JSON.stringify(base.callerPhone)},"address":"${mrs.addr}","landmark":"${mrs.landmark}","opening":"première phrase paniquée et réaliste de l'appelant (témoin côtier, plaisancier ou sémaphore)","details":"${seedTxt}","patients":${Array.isArray(base.patients)&&base.patients.length?'[{"name":'+JSON.stringify(base.patients[0].name)+',"age":34,"sex":'+JSON.stringify(base.patients[0].sex)+',"conscious":"oui|non","breathing":"oui|difficile","complaint":"Hypothermie / détresse en mer"}]':'[]'}}.`;
    } else if(base.motorwaySpot && kw && kw.id !== "hydro" && kw.id !== "avp_bus"){
      const ms=base.motorwaySpot;
      p=`Tu écris le dossier secret d'un appel d'urgence au 18/112 dans ${typeof DEPT_LIEU!=="undefined"?DEPT_LIEU:"le Calvados"} (France). URGENT : il s'agit d'un ACCIDENT SUR AXE AUTOROUTIER / VOIE RAPIDE (${ms.axis}). RÈGLE DE LOCALISATION STRICTE : Le lieu DOIT impérativement se situer sur l'axe autoroutier et NON en centre-ville ou dans une rue piétonne. Adresse exacte imposée : "${ms.addr}" sur la commune de ${ms.commune}, repère : "${ms.landmark}". ${idRule} Faits : ${ms.desc}. Réponds en JSON strict : {"callerName":${JSON.stringify(base.callerName)},"callerPhone":${JSON.stringify(base.callerPhone)},"address":"${ms.addr}","landmark":"${ms.landmark}","opening":"première phrase paniquée de l'appelant témoin de l'accident sur la voie rapide ou autoroute","details":"${ms.desc}","patients":[{"name":${JSON.stringify((base.patients[0]&&base.patients[0].name)||pickUniquePersonName("homme"))},"age":35,"sex":"homme|femme","conscious":"oui|non","breathing":"oui|non","complaint":"Accident de la route sur voie rapide"},{"name":${JSON.stringify((base.patients[1]&&base.patients[1].name)||pickUniquePersonName("femme"))},"age":28,"sex":"homme|femme","conscious":"oui|non","breathing":"oui|non","complaint":"Passager blessé"}]}.`;
    } else if(base.waterSpot){
      const ws=base.waterSpot;
      const isNoy = !kw || kw.id === "noyade";
      const seedW = base.details || ws.desc || kw.l;
      const wkTxt = ((ws.waterKind || ws.type) === "mer") ? "EN MER / littoral" : (((ws.waterKind === "lac" || ws.type === "lac") ? "UN LAC / ÉTANG" : (ws.waterKind === "canal" ? "UN CANAL / BASSIN" : "UNE RIVIÈRE / FLEUVE (pas un lac !)")));
      p = isNoy
        ? `Tu écris le dossier secret d'un appel d'urgence au 18/112 dans ${typeof DEPT_LIEU!=="undefined"?DEPT_LIEU:"le Calvados"} (France). URGENT : il s'agit d'une situation de NOYADE / SECOURS AQUATIQUE (${wkTxt}). Le lieu DOIT obligatoirement être au bord de l'eau : adresse "${ws.addr}" à ${ws.commune}, repère "${ws.landmark}". ${idRule} Détails: ${ws.desc}. Réponds en JSON strict: {"callerName":${JSON.stringify(base.callerName)},"callerPhone":${JSON.stringify(base.callerPhone)},"address":"${ws.addr}","landmark":"${ws.landmark}","opening":"première phrase paniquée de l'appelant disant que quelqu'un se noie dans l'eau","details":"${ws.desc}","patients":[{"name":${JSON.stringify((base.patients[0]&&base.patients[0].name)||pickUniquePersonName("homme"))},"age":25,"sex":"homme|femme","conscious":"oui|non","breathing":"oui|non","complaint":"Noyade"}]}.`
        : `Tu écris le dossier secret d'un appel d'urgence en France (${typeof DEPT_LIEU!=="undefined"?DEPT_LIEU:"le Calvados"}) concernant ${wkTxt} : "${kw.l}". IMPÉRATIF : adapte le vocabulaire uniquement à ${wkTxt} (ex: ne dis jamais « lac » s'il s'agit d'une rivière ou d'un canal). Lieu exact imposé : "${ws.addr}" à ${ws.commune}, repère "${ws.landmark}". ${idRule} Faits : "${seedW}". Réponds en JSON strict: {"callerName":${JSON.stringify(base.callerName)},"callerPhone":${JSON.stringify(base.callerPhone)},"address":"${ws.addr}","landmark":"${ws.landmark}","opening":"première phrase réaliste de l'appelant correspondant exactement aux faits","details":"${seedW}","patients":${Array.isArray(base.patients)&&base.patients.length?'[{"name":'+JSON.stringify(base.patients[0].name)+',"age":32,"sex":'+JSON.stringify(base.patients[0].sex)+',"conscious":"oui","breathing":"oui|difficile","complaint":"Hypothermie / embarcation en difficulté"}]':'[]'}}.`;
    }
    const j=await sampleFn.json(p,{modelTier:"quick",cache:false,timeoutMs:7500});
    const open=(j&&j.opening&&String(j.opening).trim())?String(j.opening).trim():base.opening;
    const det=(j&&j.details&&String(j.details).trim())?String(j.details).trim():base.details;
    const aiAddr=(!hasFixedLoc&&j&&j.address&&String(j.address).trim().length>=4&&!/fictif|exemple|test|adresse/i.test(j.address))?String(j.address).trim():base.address;
    const aiLandmark=(!hasFixedLoc&&j&&j.landmark&&String(j.landmark).trim().length>=3)?String(j.landmark).trim():base.landmark;
    const aiSplit=(typeof splitFrenchAddress==="function")?splitFrenchAddress(aiAddr):{streetNum:base.streetNum||"",streetName:aiAddr};
    // Garantir des identités uniques non répétées (évite les "Jean Dupont / Marie Martin" récurrents des LLM)
    const mergedPatients = (Array.isArray(j && j.patients) && j.patients.length)
      ? j.patients.map((pt, idx) => {
          const bp = Array.isArray(base.patients) ? base.patients[idx] : null;
          const sx = (pt && (pt.sex === "femme" || pt.sex === "homme")) ? pt.sex : (bp ? bp.sex : R(["homme", "femme"]));
          const lockedName = (bp && bp.name && (!pt || !pt.sex || bp.sex === sx)) ? bp.name : pickUniquePersonName(sx);
          return Object.assign({}, bp || {}, pt || {}, { sex: sx, name: lockedName });
        })
      : base.patients;
    const aiBuildingCtx = inferBuildingContext(kw, `${open || ""} ${det || ""}`, hasFixedLoc ? base.location : null, aiLandmark, aiAddr, { waterSpot: base.waterSpot, motorwaySpot: base.motorwaySpot, maritimeSpot: base.maritimeSpot });
    return Object.assign({},base,j,{
      kwId:base.kwId,
      callerName:base.callerName,
      callerPhone:base.callerPhone,
      spoken:open,
      opening:open,
      details:det,
      commune:base.commune,
      postalCode:base.postalCode||(typeof lookupPostalCodeSync==="function"?lookupPostalCodeSync(base.commune):""),
      address:aiAddr,
      streetNum:aiSplit.streetNum,
      streetName:aiSplit.streetName,
      buildingType:aiBuildingCtx.buildingType||base.buildingType||"maison",
      floor:aiBuildingCtx.floor!=null?aiBuildingCtx.floor:(base.floor||""),
      landmark:aiLandmark,
      waterSpot:base.waterSpot,
      motorwaySpot:base.motorwaySpot,
      maritimeSpot:base.maritimeSpot,
      patients:mergedPatients
    });
  }catch(e){
    triggerAIFallback(e);
    return base;
  }
}

// =========================================================================
// APPELANT SCRIPTÉ (sans IA) : compréhension de la question et réponse cohérente
// avec le dossier secret. Les mots sont reconnus en entier (sans accents) pour
// éviter les confusions : « vous » ne déclenche plus l'adresse, « dans » ne
// déclenche plus l'âge, « nombre » ne déclenche plus le nom, etc.
// =========================================================================
const KW_FAMILLE = {
  incendie: "feu", incendie_immeuble: "feu", vegetation: "feu", cheminee: "feu", feu_vehicule: "feu", brulure: "feu",
  gaz: "gaz", gaz_odeur: "gaz", eau_fuite: "eau", inondation: "eau", hydro: "route", arbre: "route", electrique: "route",
  verglas_neige: "route", chaussee_souillee: "route", curage_voirie: "route",
  avp: "avp", avp_voie_rapide: "avp", avp_desincarceration: "avp", avp_bus: "avp", noyade: "noyade", rixe: "rixe", disparition: "disparition",
  sauvetage_mer: "mer", navire_detresse: "mer", controle_maritime: "mer_police", pollution_maritime: "mer_police",
  embarcation_derive_lac: "mer", controle_nautique_riviere: "mer_police", pollution_hydrocarbures_riviere: "eau", enquete_subaquatique_fdo: "police",
  feu_vehicule: "feu", feu_rural_isole: "feu", feu_industriel: "feu", feu_entrepot_hydro: "feu", feu_tunnel_parking: "feu", feu_foret_genie: "feu", feu_foret_aerien: "feu",
  avp_desincarceration: "avp", desincarceration_poids_lourd: "avp", accident_bus_novi: "avp", accident_ferroviaire: "avp",
  exces_vitesse: "police", rodeo: "police", vol_cambriolage: "police", vol_vehicule: "police", vol_violence: "police",
  tentative_homicide: "police", violences_conjugales: "police", individu_arme: "police", tapage: "police", degradations: "police",
  operation_tactique_fdo: "police", maintien_ordre_barrage: "police", trouble_ordre_public: "police", emeute_prison: "police", refus_obtemperer: "police",
  patrouille_zone_pietonne: "police", colis_suspect: "police", colis_explosif_fdo: "police", engin_explosif: "police", scene_crime: "police",
  transport: "transport", acr: "acr", accouchement: "accouchement", convulsions: "medical", detresse_resp: "medical",
  malaise: "medical", thorax: "medical", hemorragie: "medical", accident_travail: "medical"
};

function localReply(d,q){
  const raw = String(q || "");
  const s = " " + raw.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’'`]/g, " ").replace(/[^a-z0-9]+/g, " ") + " ";
  const has = (...words) => words.some(w => s.includes(" " + w + " ") || (w.endsWith("*") && s.includes(" " + w.slice(0, -1))));
  const rv = {};
  const P = d.patients || [];
  const p = P[0], p2 = P[1];
  const fam = KW_FAMILLE[d.kwId] || (p ? "medical" : "materiel");
  d._asked = d._asked || {};
  const again = key => { const n = d._asked[key] || 0; d._asked[key] = n + 1; return n > 0; };

  const g = v => v && v.sex === "femme";
  const il = v => (g(v) ? "elle" : "il"), Il = v => (g(v) ? "Elle" : "Il"), e = v => (g(v) ? "e" : "");
  const consc = v => v.isCaller ? R(["Oui, je suis conscient" + e(v) + ", je vous parle !", "Ben oui, je vous parle…"]) : v.conscious === "non"
    ? R([`Non, ${il(v)} ne répond pas, ${il(v)} a les yeux fermés !`, `Non ! ${Il(v)} ne réagit plus du tout !`])
    : R([`Oui, ${il(v)} est conscient${e(v)}, ${il(v)} me parle.`, `Oui, ${il(v)} a les yeux ouverts et ${il(v)} répond.`, `Oui, ${il(v)} est réveillé${e(v)}, mais ${il(v)} est sonné${e(v)}.`]);
  const resp = v => v.isCaller ? (v.breathing === "difficile" ? R(["J'ai du mal à respirer…", "Je respire, mais mal, j'ai le souffle court."]) : R(["Oui, je respire.", "Oui, ça va de ce côté-là."])) : v.breathing === "non"
    ? R([`Non… je crois qu'${il(v)} ne respire plus !`, `Je ne vois pas son ventre bouger, ${il(v)} ne respire pas !`])
    : v.breathing === "difficile"
      ? R([`${Il(v)} respire, mais très mal, ça siffle.`, `Oui mais ${il(v)} a du mal, ${il(v)} cherche son air.`])
      : R([`Oui, ${il(v)} respire normalement.`, `Oui, ${il(v)} respire.`]);
  const nb = P.length;

  // --- Intentions, de la plus précise à la plus générale -----------------
  const aboutSecond = has("autre", "autres", "deuxieme", "2eme", "2e", "second", "seconde", "passager", "passagere", "combien", "plusieurs") && !has("combien de temps", "temps", "minutes", "autre chose", "autres choses");
  const aboutCaller = has("votre nom", "vous appelez", "vous vous appelez", "qui etes", "qui est a l appareil", "c est qui", "votre prenom", "presenter")
                   || (has("nom", "prenom") && has("votre", "vous") && !has("victime", "patient", "personne", "blesse", "blessee"));

  // 0. Transport : adresse de retour du patient (sortie d'hospitalisation) ou destination
  const aboutReturn = has("retour", "domicile", "ramener", "raccompagner", "ehpad", "maison de retraite", "destination", "ou va", "ou doit", "ou part", "ou rentre", "chez lui", "chez elle", "rentre", "habite");
  if (d.homeReturn && (aboutReturn || (has("adresse") && has("patient", "patiente", "victime", "lui", "elle", "personne")))) {
    const h = d.homeReturn;
    const hCp = resolveDossierCp(h.commune, h.postalCode);
    if (hCp) h.postalCode = hCp;
    rv.homeAddress = { address: h.address, commune: h.commune, postalCode: hCp };
    const hLoc = `${h.address}, ${hCp ? hCp + " " : "à "}${h.commune}`;
    return { reply: h.ehpad
      ? `Il retourne à l'${h.label}, ${hLoc}. Ils sont prévenus de son arrivée.`
      : R([`Le patient rentre chez lui : ${hLoc}.`, `Son domicile, c'est ${hLoc}. La famille l'attend.`]), reveals: rv };
  }
  if (d.transportTo && (has("destination", "ou va", "ou doit", "transferer", "transfert", "hospitalise", "hospitaliser") || (has("adresse") && has("arrivee")))) {
    return { reply: `Il doit être conduit à ${d.transportTo}. Le service est prévenu.`, reveals: rv };
  }

  // 8 bis. Missions police / gendarmerie : signalement, fuite, véhicule, armes
  if (fam === "police") {
    const sp = d.suspect || {};
    const aboutVictim = has("victime", "blesse", "blessee", "patient", "patiente");
    if (!aboutVictim && has("description", "signalement", "decrire", "decrivez", "habille", "habilles", "vetements", "vetement", "taille", "physique", "ressemble", "combien", "nombre", "individu", "individus", "auteur", "auteurs", "suspect", "agresseur", "agresseurs", "voleur", "voleurs")) {
      return { reply: sp.desc || "Je n'ai pas bien vu, il faisait sombre.", reveals: rv };
    }
    if (has("direction", "parti", "partis", "fui", "enfui", "enfuis", "sauve", "sauves", "fuite", "ou est il", "ou sont ils", "encore la", "toujours la", "sur place", "toujours sur place")) {
      return { reply: sp.stillThere ? R(["Ils sont encore là, je les vois d'ici !", "Il est toujours là, il n'a pas bougé !"]) : `${sp.n > 1 ? "Ils sont partis" : "Il est parti"} ${sp.vehicle ? "avec " + sp.vehicle + " " + String(sp.direction || "").replace("à pied ", "") : (sp.direction || "en courant")}.`, reveals: rv };
    }
    if (has("vehicule", "voiture", "moto", "scooter", "plaque", "immatriculation", "marque", "modele", "couleur")) {
      return { reply: sp.vehicle ? `Oui, ${sp.vehicle}${sp.plate ? ", la plaque commence par " + sp.plate : ", je n'ai pas eu la plaque"}.` : "Non, ils étaient à pied.", reveals: rv };
    }
    if (has("arme", "armes", "couteau", "pistolet", "fusil", "arme a feu", "batte")) {
      return { reply: sp.weapon ? `Oui, ${sp.weapon} !` : "Je n'ai pas vu d'arme.", reveals: rv };
    }
    if (has("enfants", "enfant", "danger", "menace", "menaces", "blesse", "blessee", "blesses") && !p) {
      return { reply: d.kwId === "violences_conjugales" ? "Il y a les enfants dans la maison, j'ai peur pour eux." : "Personne n'est blessé pour l'instant, mais ça peut dégénérer.", reveals: rv };
    }
    if (has("connaissez", "connais", "voisin", "voisins", "deja", "habitude")) {
      return { reply: R(["Je ne les connais pas, ce n'est pas du quartier.", "Ce n'est pas la première fois, ils reviennent souvent.", "C'est le voisin du dessus, il est connu pour ça."]), reveals: rv };
    }
  }

  // 1. Numéro de rappel
  if (has("telephone", "numero", "rappeler", "joindre", "portable", "rappel") && !has("rue", "maison")) {
    rv.callerPhone = d.callerPhone;
    return { reply: R([`Mon numéro, c'est le ${d.callerPhone}.`, `C'est le ${d.callerPhone}.`]), reveals: rv };
  }
  // 2. Identité de l'appelant
  if (aboutCaller) {
    rv.callerName = d.callerName;
    return { reply: R([`Je m'appelle ${d.callerName}.`, `${d.callerName}.`, `Moi c'est ${d.callerName}.`]), reveals: rv };
  }
  // 3. Repère
  if (has("repere", "pres", "proche", "devant", "echangeur", "sortie", "borne", "sens", "direction", "pk", "reconnaitre", "trouver", "a cote de chez vous", "a cote de quoi")) {
    rv.landmark = d.landmark;
    return { reply: R([`C'est ${d.landmark}.`, `Vous verrez, c'est ${d.landmark}.`, `Euh… ${d.landmark}.`]), reveals: rv };
  }
  // 3 bis. Code postal
  if (has("code postal", "cp", "postal") && !has("adresse", "rue")) {
    const cp = d.postalCode || (typeof lookupPostalCodeSync === "function" ? lookupPostalCodeSync(d.commune) : "") || "";
    if (cp) rv.postalCode = cp;
    if (d.commune) rv.commune = d.commune;
    return {
      reply: cp ? R([`Le code postal c'est le ${cp}, à ${d.commune}.`, `C'est ${cp}, commune de ${d.commune}.`]) : `On est sur la commune de ${d.commune}, je ne me souviens plus du code postal exact.`,
      reveals: rv
    };
  }
  // 4. Adresse / commune / numéro de rue
  const askWhere = /où/i.test(raw) || has("ou etes", "ou est", "ou ca", "ou se", "ou vous", "c est ou", "ou exactement", "ou ca se");
  const askNumOnly = has("numero") && has("rue", "adresse", "maison", "immeuble", "voie", "porte");
  if (askNumOnly && !askWhere && !has("commune", "ville", "adresse exacte")) {
    const sn = d.streetNum || ((typeof splitFrenchAddress === "function" ? splitFrenchAddress(d.address) : {}).streetNum) || "";
    const st = d.streetName || ((typeof splitFrenchAddress === "function" ? splitFrenchAddress(d.address) : {}).streetName) || d.address || "";
    const cp = resolveDossierCp(d.commune, d.postalCode);
    if (sn) rv.streetNum = sn;
    if (st) rv.streetName = st;
    if (d.address) rv.address = d.address;
    if (cp) rv.postalCode = cp;
    if (d.commune) rv.commune = d.commune;
    const locTail = d.commune ? (cp ? `, ${cp} ${d.commune}` : ` à ${d.commune}`) : "";
    return {
      reply: sn ? `C'est au numéro ${sn}, ${st}${locTail}.` : `Il n'y a pas de numéro précis, c'est ${st}${locTail}.`,
      reveals: rv
    };
  }
  if (askWhere || has("adresse", "rue", "lieu", "endroit", "situe", "situez", "commune", "ville", "localite", "village", "autoroute", "quelle route")) {
    const spAddr = (typeof splitFrenchAddress === "function") ? splitFrenchAddress(d.address) : { streetNum: d.streetNum || "", streetName: d.streetName || d.address || "" };
    rv.address = d.address;
    rv.streetNum = d.streetNum != null ? d.streetNum : spAddr.streetNum;
    rv.streetName = d.streetName || spAddr.streetName;
    rv.commune = d.commune;
    const cp = resolveDossierCp(d.commune, d.postalCode);
    if (cp) { d.postalCode = cp; rv.postalCode = cp; }
    const a = String(d.address || "");
    const cpTxt = cp ? ` (${cp})` : "";
    let where;
    if (/^\d/.test(a)) where = `au ${a}, ${cp ? cp + " " : "à "}${d.commune}`;
    else if (/autoroute|^a\d|^n\d|rn\d|voie rapide/i.test(a)) where = `${/^autoroute/i.test(a) ? "sur l'" + a.replace(/^Autoroute/, "autoroute") : "sur " + a}, à hauteur de ${d.commune}${cpTxt}`;
    else where = `${a}, ${cp ? cp + " " : "à "}${d.commune}`;
    return { reply: again("adresse") ? `Je vous l'ai dit : ${where} !` : `C'est ${where}.`, reveals: rv };
  }
  // 5. Étage, code, accès, type de bâtiment
  if (has("etage", "code", "digicode", "interphone", "acces", "portail", "porte", "batiment", "appartement", "escalier", "ascenseur", "type de batiment", "immeuble", "maison", "restaurant", "erp")) {
    const bt = d.buildingType || "maison";
    const fl = d.floor || "";
    rv.buildingType = bt;
    if (fl) rv.floor = fl;
    if (bt === "voie_publique") {
      return { reply: "On est dehors sur la voie publique, en extérieur.", reveals: rv };
    }
    if (bt === "maison" || bt === "maison_etage") {
      return {
        reply: bt === "maison_etage" && fl
          ? `C'est une maison individuelle avec étage, on est ${fl === "RDC" ? "au rez-de-chaussée" : "au " + fl}. Je laisse le portail ouvert.`
          : "C'est une maison individuelle de plain-pied, pas de digicode, j'ouvrirai le portail.",
        reveals: rv
      };
    }
    const btTxt = bt === "immeuble" ? "un immeuble d'habitation"
      : bt === "restaurant" ? "un restaurant"
      : bt === "commerce" ? "un commerce"
      : bt === "batiment_public" ? "un bâtiment public"
      : bt === "erp" ? "un établissement accueillant du public"
      : bt === "sante" ? "un établissement de santé"
      : bt === "entreprise" ? "un bâtiment d'entreprise"
      : "un bâtiment";
    const flTxt = fl ? (fl === "RDC" ? "au rez-de-chaussée" : "au " + fl) : "au rez-de-chaussée";
    return {
      reply: `C'est ${btTxt}, ${flTxt}. Quelqu'un descend en bas pour vous ouvrir l'accès.`,
      reveals: rv
    };
  }

  // 5 bis. Consignes de l'opérateur (phrases à l'impératif) : l'appelant obéit
  const imperative = has("faites", "faire", "commencez", "appuyez", "mettez", "allongez", "couchez", "restez", "calmez", "bougez", "touchez", "eloignez", "sortez", "evacuez", "ouvrez", "fermez", "coupez", "attendez", "gardez", "surveillez", "comprimez", "posez", "tournez", "installez", "allez");
  if (imperative) {
    if (!p && has("massage", "masser", "compressions", "pls", "lateral", "sur le cote", "allongez", "couchez", "comprimez", "poitrine", "thorax", "sternum")) return { reply: "Mais… il n'y a pas de blessé ici !", reveals: rv };
    if (p && (has("massage", "masser", "compressions") || (has("appuyez") && has("poitrine", "thorax", "sternum"))) && p.conscious !== "non" && p.breathing !== "non") return { reply: `Mais ${il(p)} est conscient${e(p)}, ${il(p)} me parle ! Je dois quand même ?`, reveals: rv };
    if (has("massage", "masser", "compressions", "poitrine") || (has("appuyez") && has("poitrine", "thorax", "sternum"))) return { reply: R(["D'accord, j'appuie au milieu de la poitrine… un, deux, trois…", "Je commence le massage, dites-moi le rythme !"]), reveals: rv };
    if (has("pls", "lateral", "laterale", "sur le cote", "allongez", "allonger", "couchez", "coucher")) return { reply: p ? `D'accord, je ${g(p) ? "la" : "le"} mets sur le côté… c'est fait.` : "D'accord.", reveals: rv };
    if (has("comprimez", "compression", "appuyez", "plaie", "saigne")) return { reply: "J'appuie fort avec un torchon, ça saigne moins.", reveals: rv };
    if (has("claques", "tapes", "dos", "heimlich", "abdominale") && d.kwId === "fausse_route") return { reply: p ? R([`D'accord, je lui donne cinq claques vigoureuses entre les omoplates… ah, le morceau vient de sortir, ${il(p)} respire mieux !`, `Je fais les pressions comme vous dites… ça y est, ${il(p)} a recraché le morceau !`]) : "D'accord, je fais comme vous dites !", reveals: { breathing: "oui", conscious: "oui" } };
    if (has("defibrillateur", "dae", "defib")) return { reply: R(["Il y en a un à la pharmacie, quelqu'un est parti le chercher.", "Je ne sais pas où il y en a un…"]), reveals: rv };
    if (has("sortez", "evacuez", "eloignez", "sortir", "dehors")) return { reply: "D'accord, on sort tous, on attend dehors.", reveals: rv };
    if (has("coupez", "fermez", "gaz", "compteur", "electricite")) return { reply: fam === "gaz" ? "J'ai fermé le compteur, on n'allume rien." : "D'accord, c'est coupé.", reveals: rv };
    return { reply: R(["D'accord, je fais ce que vous dites.", "OK… OK, je reste là.", "D'accord, mais dépêchez-vous !"]), reveals: rv };
  }
  // 5 ter. Proximité de l'appelant avec la victime
  if (has("a cote de la victime", "avec la victime", "aupres", "a cote d elle", "a cote de lui", "avec lui", "avec elle", "vous etes a cote", "etes vous a cote", "sur place", "vous voyez")) {
    return { reply: p ? `Oui, je suis juste à côté d${g(p) ? "'elle" : "e lui"}.` : "Oui, je suis sur place, devant.", reveals: rv };
  }

  // 5 quater. « Y a-t-il des blessés / des victimes ? »
  if (has("blesses", "blessees", "victimes", "blesse", "blessee") && has("y a t il", "il y a", "des", "quelqu un") && !has("autre", "autres", "combien", "suivante", "deuxieme", "2eme")) {
    if (!nb) return { reply: R(["Non, personne n'est blessé.", "Non, pas de blessé, heureusement."]), reveals: rv };
    if (nb === 1) return { reply: `Oui, ${p.name.split(" ")[0]} : ${p.complaint ? p.complaint.charAt(0).toLowerCase() + p.complaint.slice(1) : "blessé" + e(p)}.`, reveals: rv };
    const progSearchKws = ["avp_bus", "incendie_immeuble", "incendie", "effondrement", "accident_ferroviaire", "feu_industriel"];
    if (progSearchKws.includes(d.kwId) && nb > 2) {
      return { reply: "Oui, il y a déjà deux blessés visibles devant moi, mais on entend d'autres personnes coincées à l'intérieur : les secours devront fouiller la zone !", reveals: rv };
    }
    return { reply: `Oui, il y a ${NUM_FR[nb] || nb} blessés !`, reveals: rv };
  }

  // 6. Questions sur les autres victimes (2e, 3e… ou « la suivante ») et leur nombre
  if (aboutSecond || / victime (n )?[2-5] /.test(s) || has("suivante", "suivant", "troisieme", "3eme", "3e", "quatrieme", "4eme", "4e", "cinquieme", "5eme", "5e")) {
    const mNum = / victime (n )?([1-5]) /.exec(s);
    const ord = mNum ? (+mNum[2] - 1) : has("deuxieme", "2eme", "2e", "second", "seconde") ? 1 : has("troisieme", "3eme", "3e") ? 2 : has("quatrieme", "4eme", "4e") ? 3 : has("cinquieme", "5eme", "5e") ? 4 : null;
    if (nb < 2) {
      if (!p) return { reply: R(["Non, personne n'est blessé.", "Non non, il n'y a pas de blessé."]), reveals: rv };
      return { reply: R(["Non, il n'y a qu'une seule personne.", "Juste une, les autres vont bien."]), reveals: rv };
    }
    const progSearchKws = ["avp_bus", "incendie_immeuble", "incendie", "effondrement", "accident_ferroviaire", "feu_industriel"];
    const hideExtras = progSearchKws.includes(d.kwId) && nb > 2;
    if (has("combien", "plusieurs") && ord === null) {
      d._vNext = d._vNext || 1;
      if (hideExtras) {
        return { reply: "Difficile de compter exactement dans la panique : je vois déjà deux victimes devant moi, mais il y a encore plusieurs autres personnes piégées ou blessées à l'intérieur !", reveals: rv };
      }
      const w = NUM_FR[nb] || nb;
      return { reply: `Ils sont ${w} blessés en tout ! ` + R(["Je vous les décris ?", "Il y a " + P.slice(1).map(v => g(v) ? "une femme" : (v.age < 15 ? "un enfant" : "un homme")).join(", ") + " en plus de " + p.name.split(" ")[0] + "."]), reveals: rv };
    }
    if (ord === null && d._vAllDone && !has("conscient", "consciente", "respire", "age", "nom", "appelle")) return { reply: hideExtras ? "Je ne peux pas accéder plus loin : les pompiers devront fouiller les lieux." : `Non, c'est tout : il y a ${NUM_FR[nb] || nb} blessés en tout.`, reveals: rv };
    const idx = ord !== null ? ord : Math.min(d._vNext || 1, nb - 1);
    if (hideExtras && idx >= 2) {
      d._vAllDone = true;
      return { reply: "Je ne vois pas les autres personnes coincées plus loin sans me mettre en danger : les secours devront inspecter et extraire chaque victime.", reveals: rv };
    }
    const v = P[idx];
    if (!v) return { reply: `Non, il n'y a que ${NUM_FR[nb] || nb} blessés.`, reveals: rv };
    const key = "patient" + (idx + 1);
    const askN = has("nom", "appelle", "identite", "prenom"), askA = has("age", "ans", "vieux", "vieille", "jeune");
    if (askN && askA) { rv[key] = { name: v.name, age: v.age, sex: v.sex }; return { reply: `${Il(v)} s'appelle ${v.name}, ${il(v)} a environ ${v.age} ans.`, reveals: rv }; }
    if (askN) { rv[key] = { name: v.name, sex: v.sex }; return { reply: `${Il(v)} s'appelle ${v.name}.`, reveals: rv }; }
    if (askA) { rv[key] = { age: v.age, sex: v.sex }; return { reply: `${Il(v)} a environ ${v.age} ans.`, reveals: rv }; }
    const askC = has("conscient", "consciente", "conscience", "repond", "reagit", "connaissance", "eveille", "yeux");
    const askB = has("respire", "respiration", "souffle", "respirer");
    if (askC || askB) {
      rv[key] = {};
      const parts = [];
      if (askC) { parts.push(consc(v)); rv[key].conscious = v.conscious; }
      if (askB) { parts.push(resp(v)); rv[key].breathing = v.breathing; }
      return { reply: parts.join(" "), reveals: rv };
    }
    // Description complète de cette victime, puis on passe à la suivante
    rv[key] = { name: v.name, age: v.age, sex: v.sex, conscious: v.conscious, breathing: v.breathing, complaint: v.complaint };
    if (ord === null) { if (idx >= nb - 1) d._vAllDone = true; d._vNext = Math.min((d._vNext || 1) + 1, nb); }
    const rang = idx === 1 ? (nb > 2 ? `Oui, ils sont ${NUM_FR[nb] || nb} en tout. La deuxième personne` : "L'autre") : (idx === 2 ? "La troisième" : idx === 3 ? "La quatrième" : "La cinquième") + " personne";
    const reste = idx + 1 < nb && ord === null ? " " + R(["Et il y en a encore d'autres.", "Il reste encore quelqu'un."]) : "";
    return { reply: `${idx === 1 && nb === 2 ? "Oui, il y a deux blessés ! " : ""}${rang}, c'est ${g(v) ? "une femme" : (v.age < 15 ? "un enfant" : "un homme")}, ${v.name}, ${v.age} ans environ : ${v.complaint ? v.complaint.charAt(0).toLowerCase() + v.complaint.slice(1) : "blessé" + e(v)}. ${consc(v)}${reste}`.trim(), reveals: rv };
  }

  // 7. Questions sur la victime principale
  const askVictim = has("victime", "patient", "patiente", "personne", "blesse", "blessee", "malade", "il", "elle", "lui");
  if (has("age", "ans", "vieux", "vieille", "jeune", "naissance")) {
    if (!p) return { reply: "Il n'y a pas de blessé ici.", reveals: rv };
    rv.patientAge = p.age;
    if (p.isCaller) return { reply: R([`J'ai ${p.age} ans.`, `${p.age} ans.`]), reveals: rv };
    return { reply: R([`${Il(p)} a ${p.age} ans.`, `${p.age} ans, je crois.`, `Environ ${p.age} ans.`]), reveals: rv };
  }
  if (has("nom", "appelle", "identite", "prenom", "qui est", "connaissez")) {
    if (!p) return { reply: "Il n'y a personne de blessé.", reveals: rv };
    rv.patientName = p.name; rv.patientSex = p.sex;
    if (p.isCaller) { rv.callerName = p.name; return { reply: R([`C'est moi, ${p.name}.`, `C'est pour moi : ${p.name}.`]), reveals: rv }; }
    return { reply: R([`${Il(p)} s'appelle ${p.name}.`, `C'est ${p.name}.`]), reveals: rv };
  }
  if (has("homme", "femme", "sexe", "garcon", "fille", "monsieur", "madame", "enfant", "bebe")) {
    if (!p) return { reply: "Il n'y a pas de victime.", reveals: rv };
    rv.patientSex = p.sex;
    return { reply: `C'est ${g(p) ? "une femme" : "un homme"}.`, reveals: rv };
  }
  const askC = has("conscient", "consciente", "conscience", "repond", "reagit", "connaissance", "eveille", "reveille", "yeux", "parle");
  const askB = has("respire", "respiration", "souffle", "respirer");
  if (askC || askB) {
    if (!p) return { reply: "Il n'y a pas de victime, personne n'est blessé.", reveals: rv };
    const parts = [];
    if (askC) { parts.push(consc(p)); rv.conscious = p.conscious; }
    if (askB) { parts.push(resp(p)); rv.breathing = p.breathing; }
    return { reply: parts.join(" "), reveals: rv };
  }
  if (has("saigne", "sang", "saignement", "hemorragie", "plaie", "blessure", "blessures")) {
    if (!p) return { reply: "Non, personne ne saigne.", reveals: rv };
    const bleeding = ["avp", "rixe"].includes(fam) || d.kwId === "hemorragie" || d.kwId === "morsure_piqure" || /saigne|sang|plaie/.test(String(d.details || ""));
    return { reply: bleeding ? R([`Oui, ${il(p)} saigne à la tête, pas énormément.`, `Un peu, ${il(p)} a une plaie qui saigne.`]) : R([`Non, je ne vois pas de sang.`, `Non, ${il(p)} ne saigne pas.`]), reveals: rv };
  }
  if (has("mal", "douleur", "douleurs", "plaint", "souffre", "symptome", "symptomes", "ressent")) {
    if (!p) return { reply: "Personne n'a mal, c'est juste le problème que je vous ai dit.", reveals: rv };
    rv.complaint = p.complaint;
    return { reply: `${Il(p)} se plaint : ${String(p.complaint || "d'avoir mal").toLowerCase()}.`, reveals: rv };
  }
  if (has("traitement", "medicament", "medicaments", "antecedent", "antecedents", "maladie", "malade", "diabete", "diabetique", "cardiaque", "allergie", "allergique")) {
    if (!p) return { reply: "Je ne sais pas, il n'y a pas de malade ici.", reveals: rv };
    return { reply: p.age > 60 ? R([`${Il(p)} prend des médicaments pour le cœur et la tension, je crois.`, `${Il(p)} est diabétique, je pense.`]) : R(["Pas que je sache.", "Je ne sais pas, je ne la connais pas bien.".replace("la", g(p) ? "la" : "le")]), reveals: rv };
  }
  if (has("depuis", "quand", "heure", "combien de temps", "longtemps")) {
    return { reply: R(["Ça vient d'arriver, il y a deux minutes à peine !", "Il y a cinq minutes environ.", "Juste avant que je vous appelle."]), reveals: rv };
  }
  if (has("tombe", "tombee", "chute", "cogne", "tete")) {
    if (!p) return { reply: "Non, personne n'est tombé.", reveals: rv };
    return { reply: fam === "avp" ? `${Il(p)} s'est cogné${e(p)} contre le volant, je crois.` : R([`${Il(p)} est tombé${e(p)} d'un coup, ${il(p)} s'est cogné${e(p)} la tête.`, `Non, ${il(p)} s'est juste effondré${e(p)} sur la chaise.`]), reveals: rv };
  }

  // 8. Questions selon la nature de l'événement
  if (has("feu", "flammes", "fumee", "fumees", "brule", "incendie", "propage", "etendu")) {
    if (fam !== "feu") return { reply: "Non, il n'y a pas de feu.", reveals: rv };
    return { reply: R(["Oui, il y a des flammes et une fumée noire énorme !", "Ça brûle encore, la fumée sort par les fenêtres !", "Le feu prend de l'ampleur, vite !"]), reveals: rv };
  }
  if (has("gaz", "odeur", "sent", "senteur")) {
    if (fam !== "gaz") return { reply: "Non, ça ne sent rien de particulier.", reveals: rv };
    return { reply: R(["Oui, ça sent très fort le gaz, ça pique le nez.", "L'odeur est très forte, surtout près du compteur."]), reveals: rv };
  }
  if (has("eau", "inonde", "inondation", "niveau", "fuite", "mer", "large", "vague", "vagues", "houle", "courant")) {
    if (fam === "eau") return { reply: R(["L'eau monte, il y en a déjà une dizaine de centimètres.", "Ça jaillit de la chaussée, ça ne s'arrête pas !"]), reveals: rv };
    if (fam === "noyade") return { reply: R(["Il est dans l'eau, le courant est fort !", "On ne le voit plus remonter, vite !"]).replace(/Il est|le voit/g, m => (p && g(p)) ? (m === "Il est" ? "Elle est" : "la voit") : m), reveals: rv };
    if (fam === "mer") {
      if (d.waterSpot && d.waterSpot.type !== "mer") return { reply: R(["Le courant / le vent les éloigne rapidement de la berge !", "L'eau est glaciale, on les voit dérivant loin du bord !"]), reveals: rv };
      return { reply: R(["Il y a de la houle et le courant les éloigne rapidement vers le large !", "L'eau est froide, on les voit dériver depuis le rivage !"]), reveals: rv };
    }
    if (fam === "mer_police") {
      if (d.waterSpot && d.waterSpot.type !== "mer") return { reply: R(["L'embarcation circule beaucoup trop vite sur le plan d'eau et met les usagers en danger.", "Le pilote ne respecte pas la zone réglementée près des berges."]), reveals: rv };
      return { reply: R(["Le bâtiment évolue au large devant la côte, on suit sa route depuis le bord.", "La mer est praticable mais le navire ne répond pas et maintient sa route."]), reveals: rv };
    }
  }
  if ((fam === "mer" || fam === "mer_police") && has("navire", "bateau", "kayak", "voilier", "chalutier", "embarcation", "coque", "derive", "gilet", "gilets", "flotte", "equipage", "peche", "nappe", "hydrocarbure", "pollution", "degazage")) {
    if (fam === "mer") {
      if (d.waterSpot && d.waterSpot.type !== "mer") return { reply: R(["L'embarcation prend l'eau ou est retournée, il faut une embarcation nautique BLS / SAV tout de suite !", "On aperçoit les occupants accrochés à la coque mais ils dérivent avec le courant !"]), reveals: rv };
      return { reply: R(["L'embarcation prend l'eau ou est retournée, il faut un canot SNSM tout de suite !", "On aperçoit l'équipage avec des gilets mais ils dérivent rapidement vers le large !"]), reveals: rv };
    }
    if (d.waterSpot && d.waterSpot.type !== "mer") return { reply: R(["C'est une embarcation signalée en infraction sur le plan d'eau intérieur.", "On note une infraction de navigation caractérisée près de la berge / du barrage."]), reveals: rv };
    return { reply: R(["C'est une embarcation suspecte signalée dans la bande côtière réglementée.", "On note une infraction manifeste de navigation / rejet suspect au large."]), reveals: rv };
  }
  if (has("vehicule", "vehicules", "voiture", "voitures", "camion", "moto", "coince", "coincee", "incarcere", "bloque", "bloquee", "sortir")) {
    if (fam !== "avp") return { reply: "Non, il n'y a pas de voiture en cause.", reveals: rv };
    const stuck = d.kwId === "avp_desincarceration";
    return { reply: stuck ? "Oui, le conducteur est coincé, la portière est complètement enfoncée !" : R(["Deux voitures, ça a tapé fort. Les blessés sont sortis tout seuls.", "Une voiture dans le fossé et une autre sur la route."]), reveals: rv };
  }
  if (has("danger", "risque", "circulation", "securite", "baliser", "trafic")) {
    return { reply: fam === "avp" || fam === "route" ? "Les voitures passent encore à côté, c'est dangereux !" : fam === "feu" || fam === "gaz" ? "On est tous sortis, on est dehors." : "Non, je crois que ça va de ce côté-là.", reveals: rv };
  }
  if (fam === "route" && has("neige", "verglas", "glissant", "glissante", "sable", "sel", "boue", "gravier", "gravillons", "debris", "verre", "huile", "egout", "avaloir", "curage", "chaussee", "route")) {
    return { reply: d.spoken || d.details || R(["La chaussée est vraiment dangereuse à cet endroit, il faudrait intervenir vite !", "C'est impraticable sur toute cette portion de route."]), reveals: rv };
  }
  if (has("armes", "arme", "couteau", "agresseur", "agresseurs", "police")) {
    if (fam !== "rixe") return { reply: "Non, rien de ce genre.", reveals: rv };
    return { reply: R(["Les agresseurs sont partis en courant vers le centre.", "Il y en avait un avec un couteau, il s'est enfui !"]), reveals: rv };
  }
  if (has("tousse", "avale", "etouffe", "suffoque", "fausse route", "recrache", "morceau") && d.kwId === "fausse_route") {
    const resolved = /repris.*souffle|r[ée]solution|efficace/.test(String(d.details || "") + " " + String(d.spoken || ""));
    if (resolved) rv.breathing = "oui";
    return { reply: resolved ? R([`${Il(p)} tousse efficacement et vient de reprendre son souffle, ${il(p)} respire normalement.`, `Le morceau a bougé, ${il(p)} arrive à respirer et à me parler.`]) : R([`${Il(p)} n'arrive presque plus à parler et sa toux est inefficace !`, `${Il(p)} porte les mains à sa gorge, ça reste bloqué !`]), reveals: rv };
  }
  if (has("contractions", "poche", "terme", "enceinte", "accouche", "bebe", "naissance")) {
    if (fam !== "accouchement") return { reply: "Non, ce n'est pas ça.", reveals: rv };
    return { reply: R(["Les contractions sont toutes les deux minutes, la poche est rompue !", "Elle dit qu'elle a envie de pousser, c'est son troisième !"]), reveals: rv };
  }

  // 9. Conseils de l'opérateur : l'appelant obéit
  if (has("massage", "masser", "appuyez", "compressions", "poitrine", "thorax")) return { reply: R(["D'accord, j'appuie au milieu de la poitrine… un, deux, trois…", "Je commence le massage, dites-moi le rythme !"]), reveals: rv };
  if (has("pls", "cote", "lateral", "allongez", "allonger", "couchez", "coucher")) return { reply: R(["D'accord, je le mets sur le côté.", "C'est fait, je l'ai allongé."]).replace(/le mets|l ai/g, m => (p && g(p)) ? m.replace("le", "la") : m), reveals: rv };
  if (has("defibrillateur", "dae", "defib")) return { reply: R(["Il y en a un à la pharmacie, quelqu'un est parti le chercher.", "Je ne sais pas où il y en a un…"]), reveals: rv };
  if (has("restez", "rester", "calme", "calmez", "bouger", "bougez", "touchez", "eloignez", "sortez", "evacuez", "ouvrez", "fermez", "coupez", "attendez")) {
    return { reply: R(["D'accord, je fais ce que vous dites.", "OK… OK, je reste là.", "D'accord, mais dépêchez-vous !"]), reveals: rv };
  }
  if (has("secours", "arrivent", "envoie", "envoyons", "en route", "pompiers", "samu", "ambulance", "on arrive", "j envoie")) {
    return { reply: R(["Merci, merci… faites vite !", "D'accord, je les attends devant.", "Ils arrivent quand ?"]), reveals: rv };
  }

  // 10. Description générale
  if (has("passe", "arrive", "probleme", "raconte", "racontez", "decrire", "decrivez", "quoi", "situation", "motif", "pourquoi", "explique", "expliquez") || s.trim() === "") {
    rv.details = d.details;
    if (p) rv.complaint = p.complaint;
    // L'appelant raconte avec ses mots, puis donne les faits précis si on insiste
    const spoken = d.spoken || d.details;
    const facts = d.details && d.details !== spoken ? d.details.charAt(0).toLowerCase() + d.details.slice(1) : "";
    let reply;
    if (!again("details")) reply = facts ? spoken + " " + R(["Ce que je peux vous dire : ", "En fait, ", "Pour être précis : "]) + facts : spoken;
    else reply = facts ? R(["Je vous l'ai dit : ", "Comme je vous disais : "]) + facts : R(["Je vous l'ai dit : " + spoken, spoken]);
    return { reply, reveals: rv };
  }
  if (askVictim && p) {
    rv.complaint = p.complaint;
    return { reply: `${Il(p)} est là, à côté de moi. ${p.conscious === "non" ? Il(p) + " ne bouge plus." : Il(p) + " est conscient" + e(p) + "."}`, reveals: rv };
  }
  if (has("merci", "revoir", "accord", "ok", "bien")) return { reply: R(["Merci à vous.", "D'accord."]), reveals: rv };

  // 11. Question non comprise : l'appelant le dit, sans inventer
  const n = d._asked.nocomp = (d._asked.nocomp || 0) + 1;
  return { reply: n % 2 ? R(["Pardon ? Je n'ai pas compris, vous pouvez répéter ?", "Comment ? Je ne comprends pas votre question…"]) : R(["Je ne sais pas… venez vite, s'il vous plaît !", "Je n'en sais rien, je suis paniqué, venez !"]), reveals: rv };
}

async function callerReply(d,hist,q){
  if(!sampleFn || isAIFallbackActive())return localReply(d,q);
  try{
    const firstSay=(hist&&hist[0]&&hist[0].t)||d.opening||d.spoken||"";
    const cp = resolveDossierCp(d.commune, d.postalCode);
    if (cp && !d.postalCode) d.postalCode = cp;
    const sys=`Tu joues l'APPELANT d'un appel d'urgence (18/112) dans ${typeof DEPT_LIEU!=="undefined"?DEPT_LIEU:"le Calvados"}. Tu parles français, phrases courtes, émotion réaliste. Reste toujours dans le rôle : ne dis JAMAIS que c'est un exercice, une simulation ou un jeu. Ton identité exacte est "${d.callerName || ""}" : si on te demande ton nom, réponds TOUJOURS avec ce nom exact (jamais Jean Dupont, Marie Martin ou un autre nom). Dossier secret (vérité): ${JSON.stringify(d)}. RÈGLE IMPÉRATIVE DE COHÉRENCE : Tu dois rester strictement fidèle à ta toute première phrase ("${firstSay}") et à d.details : ne change JAMAIS de type d'incident, de victime ni de lien familial en cours d'appel. RÈGLE ADRESSE : Dès que tu donnes l'adresse ou la commune de l'incident (même sur autoroute ou voie rapide), tu DOIS SYSTEMATIQUEMENT prononcer le code postal (${cp || "code postal de d.commune"}) et renvoyer "postalCode" dans reveals. Règles: réponds seulement à la question posée, ne donne pas d'infos non demandées, ne mens pas, tu ne connais pas ce qui est hors de ta vue. Si l'opérateur donne un conseil, réagis en conséquence. TRANSPORT : si le dossier contient homeReturn (sortie d'hospitalisation) et que l'opérateur demande l'adresse du patient, de retour ou de domicile, donne-la AVEC SON CODE POSTAL et renvoie dans reveals "homeAddress": {"address":"","commune":"","postalCode":""}. RÈGLE STRICTE DE GRAMMAIRE ET DE GENRE : Le sexe de chaque victime est fixé ("homme" ou "femme"). Ne dis JAMAIS "il/elle", "elle/il", "lui/elle" ! Utilise EXCLUSIVEMENT "il" pour un homme et "elle" pour une femme. MULTI-VICTIMES : Si le dossier contient plusieurs patients (d.patients[1]), lorsque l'opérateur pose des questions sur d'autres victimes ou sur la 2ème victime, réponds avec les infos de d.patients[1] et renvoie dans reveals la clé "patient2": {"name":"", "age":0, "sex":"homme|femme", "conscious":"oui|non", "breathing":"oui|non", "complaint":""}. Réponds en JSON strict: {"reply":"ce que tu dis","reveals":{...}} où reveals ne contient QUE les infos que tu viens réellement de donner, avec ces clés possibles: ${FIELDS.join(", ")}.`;
    const msgs=[{role:"user",content:sys+"\n\nConversation jusqu'ici:\n"+hist.map(h=>(h.who==="op"?"Opérateur: ":"Appelant: ")+h.t).join("\n")+"\nOpérateur: "+q+"\n\nRéponds maintenant."}];
    const j=await sampleFn.json(msgs,{modelTier:"quick",cache:false,timeoutMs:7500});
    let reply = String((j&&j.reply)||"").trim()||localReply(d,q).reply;
    const reveals = (j&&j.reveals&&typeof j.reveals==="object") ? Object.assign({}, j.reveals) : {};
    if (reveals.callerName && d.callerName) reveals.callerName = d.callerName;
    if (reveals.patientName && d.patients && d.patients[0] && d.patients[0].name) reveals.patientName = d.patients[0].name;
    const gaveLoc = !!(reveals.address || reveals.commune || reveals.streetName || /\b(où|ou\s+(?:etes|êtes|vous|se\s+trouve|ca|ça|habitez)|c['’]est\s+ou\b|adresse|rue|commune|ville|situ[eé]|autoroute|voie rapide|quel endroit|quel lieu)\b/i.test(String(q || "")));
    if (gaveLoc && cp) {
      if (!reveals.postalCode && (reveals.address || reveals.commune || reveals.streetName)) reveals.postalCode = cp;
      if (!new RegExp("\\b" + cp + "\\b").test(reply)) {
        const commHint = d.commune && !reply.toLowerCase().includes(String(d.commune).toLowerCase()) ? (" " + d.commune) : "";
        reply = reply.replace(/([.!?]+)$/, "") + " (" + cp + commHint + ").";
      }
    }
    if (reveals.homeAddress && d.homeReturn) {
      const hCp = resolveDossierCp(d.homeReturn.commune, d.homeReturn.postalCode || (reveals.homeAddress && reveals.homeAddress.postalCode));
      if (typeof reveals.homeAddress === "object" && hCp && !reveals.homeAddress.postalCode) reveals.homeAddress.postalCode = hCp;
      else if (typeof reveals.homeAddress === "string" && hCp && !new RegExp("\\b" + hCp + "\\b").test(reveals.homeAddress)) reveals.homeAddress = reveals.homeAddress + " (" + hCp + ")";
      if (hCp && !new RegExp("\\b" + hCp + "\\b").test(reply)) {
        reply = reply.replace(/([.!?]+)$/, "") + " (" + hCp + (d.homeReturn.commune ? " " + d.homeReturn.commune : "") + ").";
      }
    }
    return { reply, reveals };
  }catch(e){
    triggerAIFallback(e);
    return localReply(d,q);
  }
}
