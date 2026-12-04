// =========================================================================
// Questions à l'appelant adaptées à la situation (v0.97)
// - les questions proposées dépendent du motif (feu, accident, malaise, AVC,
//   noyade, gaz, police, colis suspect…) et de ce que l'appelant a déjà dit ;
// - les questions déjà posées ou dont la réponse est dans la fiche disparaissent ;
// - si la victime est inconsciente ou ne respire pas, les questions vitales et
//   les conseils de secourisme (PLS, massage cardiaque) passent en tête ;
// - l'appelant scripté sait répondre à toutes ces questions, de façon cohérente
//   avec son dossier (l'appelant IA y répond librement).
// Chargé après ui.js et ai.js.
// =========================================================================
(function(){
  if (typeof quickFor !== "function") return;
  const N = t => " " + String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’'`]/g, " ").replace(/[^a-z0-9]+/g, " ") + " ";
  const R = a => a[Math.floor(Math.random() * a.length)];
  const kwOf = it => (it && ((it.call && it.call.kw && it.call.kw.id) || (it.fiche && it.fiche.kw))) || "";
  const famOf = id => (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[id]) || "";

  // ---- Banque de questions situationnelles ----------------------------------
  // k : clé (réponse cohérente), q : texte du bouton, when(ctx) : quand la proposer, a(d, h) : réponse scriptée
  const Q = [];
  const add = (k, q, when, a, prio) => Q.push({ k, q, when, a, prio: prio || 5 });

  // -- Feux
  const isFeu = c => c.fam === "feu" || /incendie|cheminee|feu_|vegetation/.test(c.kw);
  add("feu_occupants", "Y a-t-il encore des personnes à l'intérieur ?", c => isFeu(c) && c.kw !== "vegetation" && c.kw !== "feu_vehicule", (d, h) =>
    h.many ? R(["Oui ! Il y a des gens aux étages, j'entends crier à une fenêtre !", "Oui, des voisins sont encore dedans, ils n'arrivent pas à sortir à cause de la fumée !"])
      : h.victim ? R(["Il y a quelqu'un qui est sorti en toussant, je ne sais pas s'il reste du monde.", "Je crois que tout le monde est sorti, mais une personne a respiré beaucoup de fumée."])
      : R(["Non, tout le monde est sorti, on est dans la rue.", "Non, la maison était vide, les propriétaires sont dehors avec moi."]), 2);
  add("feu_etage", "À quel étage et dans quelle pièce est le feu ?", c => isFeu(c) && /immeuble|incendie$/.test(c.kw), d =>
    R(["Au deuxième étage, ça sort par la fenêtre de la cuisine.", "Au rez-de-chaussée, dans le salon, ça monte vers l'étage.", "Au troisième, côté rue, je vois les flammes à la fenêtre."]));
  add("feu_flammes", "Voyez-vous des flammes ou seulement de la fumée ?", c => isFeu(c), d =>
    R(["Des flammes ! Elles sortent par la fenêtre et la fumée est très noire.", "Pour l'instant beaucoup de fumée grise, et quelques flammes.", "Surtout de la fumée, très épaisse, ça sent fort le brûlé."]));
  add("feu_securite", "Êtes-vous en sécurité, à l'extérieur ?", c => isFeu(c), d =>
    R(["Oui, je suis dehors, sur le trottoir d'en face.", "Oui, on est tous sortis, on s'est éloignés."]));
  add("feu_gaz", "Y a-t-il une bouteille de gaz ou des produits dangereux à proximité ?", c => isFeu(c) && c.kw !== "vegetation", d =>
    R(["Je crois qu'il y a une bouteille de gaz pour la gazinière, oui !", "Je ne sais pas… il y a peut-être une bouteille dans le garage.", "Non, je ne pense pas."]));
  add("feu_conduit", "Le feu est-il sorti du conduit de cheminée ?", c => c.kw === "cheminee", d =>
    R(["Non, ça reste dans le conduit mais ça ronfle très fort et il y a des étincelles sur le toit.", "Je ne sais pas, le mur à côté de la cheminée est très chaud !"]));
  add("feu_surface", "Quelle surface brûle ? Le feu menace-t-il des maisons ?", c => c.kw === "vegetation", d =>
    R(["À peu près la taille d'un terrain de foot, et ça avance vers les premières maisons avec le vent !", "Une haie et un bout de champ, pour l'instant loin des maisons.", "Un grand talus, le feu court vite dans les herbes sèches."]));
  add("feu_vehicule_pos", "Le véhicule est-il près d'un bâtiment ou d'autres voitures ?", c => c.kw === "feu_vehicule", d =>
    R(["Il est garé contre un garage, ça commence à chauffer !", "Non, il est seul sur le parking.", "Il y a deux autres voitures à côté."]));

  // -- Accidents de la route
  const isAvp = c => /^avp/.test(c.kw) || c.fam === "avp";
  add("avp_vehicules", "Combien de véhicules sont impliqués ?", isAvp, (d, h) =>
    h.many ? R(["Deux voitures, en plein choc frontal !", "Trois véhicules, une voiture, une camionnette et une moto."]) : R(["Une seule voiture, elle a fini dans le fossé.", "Deux voitures, une est sur le toit."]), 2);
  add("avp_incarceration", "Quelqu'un est-il coincé dans un véhicule ?", isAvp, d =>
    d.kwId === "avp_desincarceration" ? "Oui ! Le conducteur est coincé, les portières sont bloquées, on n'arrive pas à le sortir !"
      : d.kwId === "avp_bus" ? "Oui ! Des passagers sont coincés à l'intérieur du car, les portes sont déformées et on entend crier dedans !"
      : R(["Non, ils ont pu sortir, ils sont assis sur le bas-côté.", "Je ne crois pas, la portière s'ouvre."]), 2);
  add("avp_fuite", "Y a-t-il une fuite de carburant ou un début de feu ?", isAvp, d =>
    R(["Ça fume sous le capot, mais pas de flammes.", "Il y a une flaque qui coule sous la voiture, ça sent l'essence !", "Non, pas de fumée, pas de fuite que je vois."]));
  add("avp_sens", "Sur quelle route et dans quel sens de circulation ?", isAvp, d =>
    d.motorwaySpot ? "Sur " + (d.motorwaySpot.axis || "la voie rapide") + ", " + R(["sens Caen vers Paris", "en direction de Caen", "sens province vers Paris"]) + "." : R(["Sur la départementale, à la sortie du village, direction le centre.", "Au carrefour, juste avant le rond-point."]));
  add("avp_trafic", "La circulation est-elle bloquée ? Y a-t-il un danger de sur-accident ?", isAvp, d =>
    R(["Oui, les voitures s'arrêtent tant bien que mal, c'est dangereux, il n'y a pas d'éclairage !", "Une voie est bloquée, les gens passent à côté doucement.", "C'est complètement bloqué dans les deux sens."]));

  // -- Lieu précis : type de bâtiment & étage
  add("lieu_batiment", "Quel type de bâtiment et à quel étage ?", c => !c.buildingType && !c.maritimeSpot && !c.waterSpot && !isAvp(c) && !/mer|noyade|vegetation|feu_vehicule|disparition|chute_falaise/.test(c.kw), (d, h) => {
    const bt = d.buildingType || "maison";
    const fl = d.floor || "";
    const rv = { buildingType: bt };
    if (fl) rv.floor = fl;
    if (bt === "maison") return { reply: "C'est une maison individuelle de plain-pied, il n'y a pas d'étage.", reveals: rv };
    if (bt === "maison_etage") return { reply: `C'est une maison individuelle avec étage, au ${fl || "rez-de-chaussée"}.`, reveals: rv };
    if (bt === "voie_publique") return { reply: "On est dehors sur la voie publique.", reveals: rv };
    const lbl = bt === "immeuble" ? "un immeuble d'habitation"
      : bt === "restaurant" ? "un restaurant"
      : bt === "commerce" ? "un commerce"
      : bt === "batiment_public" ? "un bâtiment public"
      : bt === "erp" ? "un établissement recevant du public"
      : bt === "sante" ? "un établissement de santé"
      : bt === "entreprise" ? "un bâtiment d'entreprise"
      : "un bâtiment";
    const flTxt = fl ? (fl === "RDC" ? "au rez-de-chaussée" : "au " + fl) : "au rez-de-chaussée";
    return { reply: `C'est ${lbl}, ${flTxt}.`, reveals: rv };
  }, 3);

  // -- Noyade / milieu aquatique & sauvetage maritime (SNSM / GMAR)
  add("noy_eau", "La personne est-elle encore dans l'eau ? La voyez-vous ?", c => c.kw === "noyade" || c.kw === "sauvetage_mer", d =>
    R(["Oui ! On la voit encore, elle se débat à une vingtaine de mètres du bord !", "Quelqu'un l'a sortie de l'eau, elle est sur la plage, elle ne bouge pas beaucoup !", "On ne la voit plus depuis une minute, elle a coulé là-bas !"]), 1);
  add("noy_temps", "Depuis combien de temps est-elle dans l'eau ?", c => c.kw === "noyade" || c.kw === "sauvetage_mer", d => R(["Deux ou trois minutes, pas plus.", "Je ne sais pas, cinq minutes peut-être…"]));
  add("mer_gilets", "Les personnes portent-elles des gilets de sauvetage ?", c => c.kw === "sauvetage_mer" || c.kw === "navire_detresse", d =>
    R(["Oui, ils ont des gilets orange visibles malgré la houle !", "Non, je ne crois pas qu'ils aient de gilet !"]), 1);
  add("mer_derive", "Quelle est la position précise et le sens de la dérive / courant ?", c => c.kw === "sauvetage_mer" || c.kw === "navire_detresse" || c.kw === "pollution_maritime", d =>
    R(["À environ un mille au large, poussé vers le large par le courant descendant !", "Dans le chenal d'accès au port, la mer se creuse avec le vent d'ouest."]));
  add("mer_navire", "Quel type d'embarcation est impliqué et combien de personnes à bord ?", c => c.kw === "navire_detresse" || c.kw === "controle_maritime" || c.kw === "pollution_maritime", d =>
    R(["Un voilier / chalutier d'une dizaine de mètres avec plusieurs personnes à bord.", "Un semi-rigide rapide immatriculé partiellement visible, deux personnes à bord."]), 1);

  // -- Gaz / eau / électricité
  add("gaz_odeur", "L'odeur de gaz est-elle forte ? Dedans ou dehors ?", c => c.fam === "gaz" || /gaz/.test(c.kw), d => R(["Très forte, dans toute la cage d'escalier !", "Ça sent surtout dehors, près du coffret gaz.", "Dans la cuisine, ça pique le nez."]), 2);
  add("gaz_compteur", "Avez-vous pu fermer le robinet du compteur de gaz ?", c => c.fam === "gaz" || /gaz/.test(c.kw), d => R(["Non, je ne sais pas où il est…", "Oui, je l'ai fermé tout de suite.", "Je n'ose pas y toucher."]));
  add("eau_hauteur", "D'où vient l'eau et quelle hauteur atteint-elle ?", c => (c.fam === "eau" || /inondation|eau_fuite/.test(c.kw)) && c.kw !== "curage_voirie", d => R(["Ça vient d'un tuyau sous l'évier, il y a déjà cinq centimètres dans la cuisine !", "C'est la rue qui déborde, on a vingt centimètres dans le garage.", "Ça coule du plafond, depuis l'appartement du dessus."]), 2);
  add("eau_elec", "L'eau touche-t-elle des prises ou des appareils électriques ?", c => (c.fam === "eau" || /inondation|eau_fuite/.test(c.kw)) && c.kw !== "curage_voirie", d => R(["Oui, il y a une multiprise par terre !", "Non, pas pour l'instant.", "Le compteur électrique est juste au-dessus de l'eau…"]));
  add("route_etat_voirie", "La route est-elle complètement bloquée ou praticable ?", c => c.fam === "route" || /verglas_neige|chaussee_souillee|curage_voirie|hydro/.test(c.kw), d => R(["C'est impraticable sur toute la largeur, les voitures dérapent ou n'avancent plus !", "Une voie reste libre mais c'est très dangereux dans le virage.", "Ça commence à glisser sérieusement, surtout dans la montée."]), 2);
  add("route_longueur", "Sur quelle longueur la chaussée est-elle touchée ?", c => /verglas_neige|chaussee_souillee|curage_voirie|hydro/.test(c.kw), d => R(["Sur environ deux cents mètres juste après le carrefour.", "Tout le secteur de la départementale et les rues en pente.", "Sur une cinquantaine de mètres devant l'entrée de la zone."]));
  add("travail_machine", "La machine ou l'outil est-il coupé et sécurisé ?", c => /accident_travail|hemorragie/.test(c.kw), d => R(["Oui, j'ai tout coupé et débranché tout de suite !", "La machine est arrêtée mais la victime est encore juste à côté.", "Oui, plus aucun danger électrique autour."]), 2);

  // -- Médical (selon le motif)
  const med = c => c.victim && !c.transport && !["police", "mer_police"].includes(c.fam);
  add("med_depuis", "Depuis quand cela a-t-il commencé ?", med, (d, h) => R(["Ça a commencé il y a une vingtaine de minutes.", "Depuis ce matin, mais là c'est pire.", "D'un coup, il y a cinq minutes à peine !"]), 4);
  add("med_atcd", "A-t-elle des antécédents ou un traitement ?", c => med(c) && !/^avp|rixe|chute_falaise|effondrement|noyade|sauvetage_mer|navire_detresse/.test(c.kw), (d, h) =>
    R([h.Il + " est diabétique et " + h.il + " prend un traitement pour la tension.", h.Il + " a déjà fait un infarctus il y a deux ans, " + h.il + " prend des anticoagulants.", "Pas que je sache, " + h.il + " ne prend rien de particulier.", h.Il + " est asthmatique."]));
  add("med_pale", "Est-elle pâle, en sueur, ou a-t-elle les lèvres bleues ?", c => med(c) && /malaise|thorax|detresse|hypogly|allergie|intox|acr/.test(c.kw), (d, h) =>
    h.p && h.p.breathing === "non" ? "Elle a les lèvres toutes bleues !" : R([h.Il + " est très pâle et en sueur.", h.Il + " est blanc" + h.e + " comme un linge.", "Non, " + h.il + " a plutôt bonne mine."]));
  add("med_irradie", "La douleur irradie-t-elle dans le bras, la mâchoire ou le dos ?", c => c.kw === "thorax", (d, h) => R(["Oui, ça descend dans le bras gauche et ça serre la mâchoire !", "Non, c'est juste au milieu de la poitrine, comme un étau."]), 2);
  add("avc_heure", "À quelle heure exactement les signes ont-ils commencé ?", c => c.kw === "avc", (d, h) => R(["Il y a trente-cinq minutes, à la fin du repas.", "Je ne sais pas, " + h.il + " s'est réveillé" + h.e + " comme ça.", "À peu près à " + new Date(Date.now() - 40 * 60000).getHours() + " h, je regardais l'heure."]), 1);
  add("avc_sourire", "Pouvez-vous lui demander de sourire et de lever les deux bras ?", c => c.kw === "avc", (d, h) => R(["Le sourire est tout de travers… et le bras droit retombe tout seul !", "Elle essaie… la bouche part sur le côté, et elle n'arrive pas à lever le bras gauche."]), 2);
  add("acc_terme", "À combien de semaines de grossesse ? La poche des eaux est-elle rompue ?", c => c.kw === "accouchement", d => R(["Trente-neuf semaines ! Elle a perdu les eaux il y a une demi-heure !", "Huit mois et demi, la poche s'est rompue dans la voiture !"]), 1);
  add("acc_contr", "Les contractions sont espacées de combien de minutes ? A-t-elle envie de pousser ?", c => c.kw === "accouchement", d => R(["Toutes les deux minutes, et elle dit qu'elle a envie de pousser !", "Toutes les cinq minutes à peu près."]), 2);
  add("all_stylo", "A-t-elle un stylo d'adrénaline ? L'a-t-elle utilisé ?", c => c.kw === "allergie", d => R(["Oui, il est dans son sac… on ne l'a pas encore fait !", "Non, elle n'en a pas.", "Oui, on vient de le faire il y a deux minutes."]), 1);
  add("intox_quoi", "Qu'a-t-elle pris, en quelle quantité et à quelle heure ?", c => c.kw === "intoxication", d => R(["Une boîte entière de somnifères, il y a une heure environ.", "Beaucoup d'alcool, une bouteille de vodka depuis le début de soirée.", "Je ne sais pas, il y a des plaquettes vides partout."]), 1);
  add("chute_bouger", "Peut-elle bouger ? Depuis combien de temps est-elle au sol ?", c => c.kw === "chute", (d, h) => R(["Elle bouge les bras mais elle a trop mal à la hanche pour se lever. Depuis une heure, peut-être plus.", "Il est par terre depuis ce matin, il est tout froid…", "Elle bouge un peu, elle est au sol depuis dix minutes."]), 2);
  add("hemo_saigne", "Le saignement s'arrête-t-il quand vous appuyez dessus ?", c => c.kw === "hemorragie", d => R(["Non, ça traverse la serviette, il y en a partout !", "Oui, en appuyant fort ça saigne moins."]), 1);
  add("hypo_diab", "Est-elle diabétique ? A-t-elle mangé ?", c => c.kw === "hypoglycemie", d => R(["Oui, il est diabétique sous insuline, il n'a rien mangé ce midi !", "Oui, elle a fait son insuline mais elle a sauté le repas."]), 1);
  add("conv_duree", "Les convulsions durent-elles encore ? Depuis combien de temps ?", c => c.kw === "convulsions", d => R(["Ça vient de s'arrêter, ça a duré deux minutes, il est tout mou maintenant.", "Ça continue ! Ça fait cinq minutes que ça dure !"]), 1);

  // -- Police / sécurité
  const NOSUSPECT = /colis_suspect|engin_explosif|stupefiants/;
  const pol = c => c.fam === "police" && !/colis_suspect|engin_explosif/.test(c.kw);
  add("pol_present", "Les individus sont-ils toujours sur place ?", pol, d => R(["Oui, ils sont encore là, je les vois depuis ma fenêtre !", "Non, ils viennent de partir en courant.", "Je crois qu'ils sont encore à l'intérieur."]), 2);
  add("pol_vehicule", "Avez-vous vu un véhicule ? Marque, couleur, plaque ?", c => pol(c) && !/colis|engin_explosif|stupefiants/.test(c.kw), d => R(["Une Clio grise, je n'ai vu que le début de la plaque : GH-4…", "Un scooter noir sans plaque.", "Non, ils étaient à pied."]));
  add("colis_touche", "Quelqu'un a-t-il touché ou déplacé l'objet ?", c => /colis_suspect|engin_explosif/.test(c.kw), d => R(["Non, personne n'y a touché, on a reculé.", "Un agent l'a un peu déplacé du pied avant qu'on comprenne…"]), 1);
  add("colis_public", "Combien de personnes sont à proximité ? Peut-on les éloigner ?", c => /colis_suspect|engin_explosif|attentat/.test(c.kw), d => R(["Il y a une cinquantaine de personnes dans le hall, la sécurité commence à les faire sortir.", "Juste quelques passants, on les tient à distance."]), 2);
  add("att_securite", "Êtes-vous à l'abri ? Où vous trouvez-vous exactement ?", c => /attentat|prise_otages|forcene/.test(c.kw), d => R(["Je suis caché dans une réserve avec cinq personnes, on a fermé la porte !", "Je suis derrière une voiture, de l'autre côté de la place.", "Je suis chez moi, en face, je regarde par la fenêtre."]), 1);
  add("att_armes", "Combien d'individus et quelles armes avez-vous vues ?", c => /attentat|prise_otages|forcene|individu_arme/.test(c.kw), d => R(["Un seul homme, avec un fusil, je crois.", "Deux hommes, un avec une arme de poing, l'autre avec un couteau.", "Un homme avec un fusil de chasse."]), 2);
  add("otages_nb", "Combien de personnes sont retenues ? Y a-t-il des blessés parmi elles ?", c => c.kw === "prise_otages", d => R(["Quatre personnes, dont un enfant. Je ne crois pas qu'il y ait de blessé.", "Trois employés, un a été frappé au visage."]), 2);
  add("fuite_direction", "Dans quelle direction le véhicule est-il parti ?", c => c.kw === "refus_obtemperer" || c.kw === "rodeo", d => R(["Vers l'autoroute, à toute vitesse !", "Vers le centre-ville, il a grillé le feu rouge.", "Vers la zone industrielle."]), 2);
  add("falaise_maree", "La victime est-elle menacée par la marée ou une chute ?", c => c.kw === "chute_falaise", d => R(["Oui, la mer monte, elle sera bientôt sous l'eau !", "Elle est sur une petite corniche, si elle bouge elle tombe."]), 1);
  add("effond_ensev", "Combien de personnes sont sous les décombres ? Les entendez-vous ?", c => c.kw === "effondrement", d => R(["Deux ouvriers ! On entend l'un des deux appeler à l'aide !", "Une personne, on l'entend gémir sous les gravats."]), 1);
  add("disp_signal", "Comment est-elle habillée ? A-t-elle un téléphone ? Où a-t-elle été vue en dernier ?", c => c.kw === "disparition", d => R(["Un manteau bleu, en chaussons. Elle n'a pas de téléphone. On l'a vue partir vers le bois.", "Un gilet rouge et une casquette. Son portable sonne dans le vide. Dernière fois vue près de l'étang."]), 1);

  // -- Conseils de secourisme (l'opérateur guide l'appelant)
  // uniquement d'après ce que l'appelant a DIT (pas d'après le dossier secret)
  const unconsc = c => / inconscient| ne repond (pas|plus)| ne reagit| ne bouge plus| yeux fermes| s est effondre/.test(c.heard);
  const noBreath = c =>
    / ne respire (toujours |vraiment |plus |pas)|(pas|plus) de respiration| respire (plus|pas)| arret (cardiaque|cardio|respiratoire)| pas son ventre bouger| aucun souffle/.test(c.heard)
    || (Array.isArray(c.victims) && c.victims.some(v => v && String(v.breathing || "").toLowerCase() === "non"))
    || c.ficheBreathing === "non";
  add("ask_etouf", "🗣 Arrive-t-il à parler ou tousser ? Qu'a-t-il avalé ?", c => c.kw === "fausse_route" && !noBreath(c), (d, h) => {
    const det = String((d && (d.details + " " + d.spoken)) || "");
    if (/résolution|repris.*souffle|efficace/.test(det)) return h.Il + " arrive à tousser fort et vient de reprendre son souffle, " + h.il + " respire normalement maintenant.";
    return h.Il + " a avalé un morceau en mangeant, sa toux est inefficace et " + h.il + " n'arrive presque plus à parler !";
  }, 1);
  add("cons_heimlich", "🖐 Donnez 5 claques fermes dans le dos, sinon compressions abdominales (Heimlich)", c => c.kw === "fausse_route" && !noBreath(c), (d, h) => ({ reply: "D'accord, je fais les 5 claques entre les omoplates… ah ! le morceau est sorti, " + h.il + " respire normalement !", reveals: { breathing: "oui", conscious: "oui" } }), 1);
  add("cons_mce_pos", "🫀 MCE (1/3) : Allongez-la sur le dos sur un plan dur, mettez le haut-parleur et dénudez la poitrine", c => noBreath(c) && !c.transport && c.bystanderCprStage === 0, (d, h) => R([
    "C'est fait ! Je l'" + (h.il === "elle" ? "ai allongée" : "ai allongé") + " par terre sur le dos et j'ai mis le haut-parleur, qu'est-ce que je fais maintenant ?",
    "D'accord, " + h.il + " est sur le dos sur le sol dur, haut-parleur activé ! Dites-moi comment faire !"
  ]), 0);
  add("cons_mce", "🫀 MCE (2/3) : Placez vos mains au milieu de la poitrine et appuyez fort et vite (100-120/min, bras tendus)", c => noBreath(c) && !c.transport && !c.bystanderCpr, () => R([
    "D'accord… j'appuie fort au milieu de la poitrine, bras tendus ! Un, deux, trois, quatre… je continue sans m'arrêter !",
    "Je croise les mains au milieu du thorax et j'appuie fort et vite ! C'est bon le rythme ? Je ne lâche pas !"
  ]), 0);
  add("cons_mce_dae", "⚡ MCE (3/3) : Continuez sans relâcher ! Si quelqu'un est présent, envoyez-le chercher un défibrillateur (DAE)", c => noBreath(c) && !c.transport && c.bystanderCpr && c.bystanderCprStage < 3, () => R([
    "Je ne m'arrête pas, je garde le rythme ! Quelqu'un court chercher le défibrillateur à la pharmacie / mairie !",
    "Je continue les compressions sans relâcher ! Je suis seul mais je ne lâche pas jusqu'à l'arrivée des secours !"
  ]), 1);
  const trauma = c => isAvp(c) || /chute_falaise|effondrement|chute$/.test(c.kw);
  add("cons_trauma", "🧍 Ne la déplacez pas, maintenez sa tête dans l'axe et parlez-lui", c => trauma(c) && !noBreath(c) && !c.transport, d => R(["D'accord, je ne la bouge pas, je lui tiens la tête et je lui parle.", "Entendu, on ne touche à rien, je reste à côté."]), 2);
  add("cons_pls", "🛏 Mettez-la sur le côté (position latérale de sécurité) et surveillez sa respiration", c => unconsc(c) && !noBreath(c) && !c.transport && !trauma(c), d => R(["Ça y est, je l'ai mise sur le côté, elle respire toujours.", "D'accord, je le tourne sur le côté… voilà, il respire."]), 1);
  add("cons_comp", "🩹 Appuyez fort sur la plaie avec un linge propre, sans relâcher", c => /hemorragie|tentative_homicide|vol_violence/.test(c.kw), d => "D'accord, j'appuie fort avec une serviette, ça saigne moins.", 1);
  add("cons_evac", "🚪 Sortez tous et fermez les portes derrière vous, ne revenez pas chercher d'affaires", c => isFeu(c) && c.kw !== "vegetation", d => "D'accord, on sort, je ferme la porte.", 3);
  add("cons_gaz", "⚠ Ne touchez à aucun interrupteur, ouvrez les fenêtres et sortez", c => c.fam === "gaz" || /gaz/.test(c.kw), d => "D'accord, je n'allume rien, on ouvre et on sort.", 2);
  add("cons_baliser", "⚠ Restez en sécurité derrière la glissière et allumez vos feux de détresse", isAvp, d => "Oui, je suis derrière la glissière avec mon gilet, les warnings sont allumés.", 4);
  add("cons_abri", "🔒 Restez caché, mettez votre téléphone en silencieux, ne sortez pas", c => /attentat|prise_otages/.test(c.kw), d => "D'accord… je chuchote… on ne bouge pas.", 1);
  add("cons_eloigne", "⚠ Éloignez tout le monde à plus de 100 mètres et ne touchez pas à l'objet", c => /colis_suspect|engin_explosif/.test(c.kw), d => "D'accord, on fait reculer tout le monde.", 2);

  window.SIT_QUESTIONS = Q;

  // ---- Contexte de l'appel --------------------------------------------------
  function ctxOf(it){
    const call = it.call || {};
    const kw = kwOf(it);
    const d = call.dossier || {};
    const heard = N((it.chat || []).filter(m => m.who === "ap").map(m => m.t).join(" ") + " " + (d.opening || ""));
    const victims = (it.victims && it.victims.length ? it.victims : (d.patients || [])) || [];
    const ficheBreathing = (it.fiche && it.fiche.breathing) ? String(it.fiche.breathing).toLowerCase() : "";
    return {
      kw, fam: famOf(kw), transport: !!call.transport,
      victim: !!(d.patients && d.patients.length) || victims.length > 0, victims, heard,
      many: (d.patients || []).length > 1, maritimeSpot: it.maritimeSpot || d.maritimeSpot || null,
      waterSpot: it.waterSpot || d.waterSpot || null, buildingType: (it.fiche && it.fiche.buildingType) || "",
      ficheBreathing, bystanderCprStage: Number(it.bystanderCprStage || 0), bystanderCpr: !!it.bystanderCpr
    };
  }
  const askedSet = it => new Set((it.chat || []).filter(m => m.who === "op").map(m => N(m.t).trim()));

  // ---- Boutons proposés -----------------------------------------------------
  const orig = quickFor;
  window.quickFor = function(it){
    let base = orig.apply(this, arguments) || [];
    if (!it || !it.call) return base;
    const c = ctxOf(it), asked = askedSet(it), f = it.fiche || {};
    // Réponses déjà dans la fiche : la question disparaît
    base = base.filter(q => {
      const n = N(q);
      if (/ adresse exacte /.test(n) && (f.address || f.streetName) && f.commune) return false;
      if (/ votre nom /.test(n) && f.callerName) return false;
      if (/ numero de telephone /.test(n) && f.callerPhone) return false;
      if (/ repere /.test(n) && f.landmark) return false;
      if (/ quel type de batiment /.test(n) && f.buildingType) return false;
      return true;
    });
    // Objet suspect / munition : pas de signalement d'individus
    if (NOSUSPECT.test(c.kw) && c.kw !== "stupefiants") base = base.filter(q => !/ decrire les individus | direction sont ils | sont ils armes /.test(N(q)));
    // Questions situationnelles, triées par priorité (urgence vitale d'abord)
    const sit = Q.filter(x => { try { return x.when(c); } catch (e) { return false; } }).sort((a, b) => a.prio - b.prio);
    const urgent = sit.filter(x => x.prio <= 1).map(x => x.q);
    const rest = sit.filter(x => x.prio > 1).map(x => x.q);
    // « Que se passe-t-il ? » reste en tête tant qu'il n'a pas été posé
    const first = base.filter(q => / que se passe /.test(N(q)));
    const others = base.filter(q => !/ que se passe /.test(N(q)));
    let list = first.concat(urgent, others, rest);
    // Questions déjà posées : retirées (sauf les questions « victime N » qui se répètent volontairement)
    list = list.filter((q, i) => list.indexOf(q) === i && (!asked.has(N(q).trim()) || /^➡/.test(q)));
    return list.slice(0, 16);
  };

  // ---- Réponses de l'appelant scripté ---------------------------------------
  if (typeof localReply === "function") {
    const origReply = localReply;
    window.localReply = function(d, q){
      const nq = N(q).trim();
      const hit = Q.find(x => N(x.q).trim() === nq);
      if (hit) {
        const p = (d.patients || [])[0];
        const g = p && p.sex === "femme";
        const h = { p, il: g ? "elle" : "il", Il: g ? "Elle" : "Il", e: g ? "e" : "", victim: !!p, many: (d.patients || []).length > 1 };
        d._sit = d._sit || {};
        if (d._sit[hit.k]) return { reply: R(["Je vous l'ai dit : ", "Comme je vous disais, ", ""]) + d._sit[hit.k], reveals: {} };
        let res = hit.a(d, h);
        let rv = {};
        if (res && typeof res === "object") { rv = res.reveals || {}; res = res.reply || ""; }
        let reply = String(res || "");
        if (p && !g) reply = reply.replace(/\bElle\b/g, "Il").replace(/\belle\b/g, "il");
        d._sit[hit.k] = reply;
        return { reply, reveals: rv };
      }
      return origReply.apply(this, arguments);
    };
  }
})();
