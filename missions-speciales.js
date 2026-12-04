// =========================================================================
// Missions liées aux moyens spécialisés (v0.89)
// Colis suspect, munition de guerre, attentat, prise d'otages, forcené,
// stupéfiants, refus d'obtempérer, chute en falaise, effondrement.
// « FDO » = police ou gendarmerie la plus proche ; « FS » = forces spéciales
// (RAID en zone police, GIGN en zone gendarmerie).
// Chargé après scenarios.js.
// =========================================================================
(function(){
  if (typeof KEYWORDS === "undefined") return;

  const KW = [
    { id: "colis_suspect", l: "Colis / bagage suspect", n: { FDO: 2, CYNOFDO: 1, DEMIN: 1 }, pr: 3, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.35, scene: [60, 120] },
      syn: ["*colis suspect", "*colis piégé", "*bagage abandonné", "*bagage suspect", "*sac abandonné", "*sac suspect", "*valise abandonnée", "*paquet suspect", "*carton suspect", "*objet suspect", "*fils électriques qui dépassent", "*fils qui dépassent", "déposé un sac", "posé un sac", "sac à dos", "fils électriques visibles"],
      t: [
        { o: "Il y a une valise abandonnée depuis plus d'une heure dans le hall de la gare, personne ne vient la chercher.", d: "Valise noire abandonnée près des guichets, aucun propriétaire identifié, le personnel de la gare a écarté les voyageurs." },
        { o: "Un sac à dos est posé contre la porte de la mairie, il y a des fils qui dépassent, ça m'inquiète.", d: "Sac à dos déposé contre l'entrée de la mairie par un homme reparti à pied, des fils électriques visibles." },
        { o: "Dans le centre commercial, un carton fermé avec du scotch est posé sous un banc depuis ce matin.", d: "Carton fermé sous un banc de la galerie marchande, la sécurité du centre a commencé à éloigner les clients." },
        { o: "Je suis agent de sécurité au stade, on a trouvé un paquet suspect sous les gradins.", d: "Paquet emballé retrouvé sous une tribune avant un match, le service de sécurité a fermé la tribune." }
      ] },
    { id: "engin_explosif", l: "Découverte de munition / engin explosif de guerre", n: { FDO: 1, DEMIN: 1 }, pr: 2, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.3, scene: [60, 150] },
      syn: ["*obus", "*grenade", "*munition", "*bombe", "*mine", "*engin explosif", "guerre"],
      t: [
        { o: "En labourant mon champ, j'ai sorti un obus tout rouillé, il doit dater du Débarquement.", d: "Obus de la Seconde Guerre mondiale d'environ 40 cm retrouvé lors d'un labour, l'agriculteur l'a laissé sur place." },
        { o: "Sur la plage, des enfants ont trouvé ce qui ressemble à une vieille grenade dans le sable.", d: "Grenade rouillée de 1944 découverte sur la plage à marée basse, les familles ont été éloignées." },
        { o: "On fait des travaux de terrassement et la pelleteuse vient de déterrer une bombe !", d: "Bombe d'aviation d'environ 1 m mise au jour sur un chantier, le chef de chantier a arrêté les travaux." },
        { o: "Je fais de la détection de métaux et j'ai trouvé une munition qui a l'air encore intacte dans le bois.", d: "Munition de mortier intacte trouvée en forêt par un détectoriste, il ne l'a pas déplacée." }
      ] },
    { id: "attentat", l: "Attentat / Tuerie de masse", n: { FDO: 3, FS: 1, SMUR: 2, UMH: 1, VSAV: 3, HELISMUR: 1, PCM: 1, VLDSM: 1, CUMP: 1, MOBILAB: 1, OPJ: 1, VL: 1 }, sp: "trauma", pr: 3, fdo: true, fam: "police", pzc: "T01",
      prof: { cat: "fdo", w: 0.06, scene: [90, 180] },
      syn: ["*attentat", "*explosion dans", "*tire sur les gens", "*tirs dans", "*fusillade", "*coups de feu", "*tuerie", "*dans la foule", "*sur la foule"],
      t: [
        { o: "Il y a eu une explosion en plein marché, il y a des blessés partout, les gens courent dans tous les sens !", d: "Explosion d'un engin au milieu du marché, plusieurs blessés graves, un individu suspect aurait pris la fuite." },
        { o: "Un homme tire sur les gens devant la salle de concert, il y a des blessés au sol !", d: "Individu armé d'un fusil qui ouvre le feu sur la foule à la sortie d'un concert, plusieurs blessés, il s'est retranché dans le bâtiment." },
        { o: "Une voiture a foncé volontairement dans la foule sur la place, il y a plein de blessés !", d: "Voiture-bélier lancée sur les piétons d'une place piétonne, nombreux blessés, le conducteur est sorti avec un couteau." },
        { o: "J'entends des coups de feu dans le centre commercial, on est cachés dans une réserve !", d: "Fusillade en cours dans la galerie marchande, l'appelant est caché avec d'autres clients, des blessés sont signalés." }
      ] },
    { id: "prise_otages", l: "Prise d'otages / Séquestration", n: { FDO: 3, PSIG: 1, VLTP: 1, NEGO: 1, FS: 1, VSAV: 1, SMUR: 1, CUMP: 1 }, pr: 3, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.08, scene: [120, 240] },
      syn: ["*otage", "*séquestr", "*retient les", "*enfermé avec", "*barricadé avec"],
      t: [
        { o: "Un homme armé s'est enfermé dans la banque avec des clients, il menace de les tuer !", d: "Braquage qui tourne à la prise d'otages, un individu armé retient 4 personnes dans l'agence bancaire." },
        { o: "Mon ex-compagnon retient nos enfants dans l'appartement, il a un couteau et il ne veut pas ouvrir !", d: "Père retranché avec ses deux enfants dans l'appartement, armé d'un couteau, propos suicidaires." },
        { o: "Il y a un homme qui retient les employés dans le bureau de poste, il a une arme !", d: "Individu armé retenant trois employés dans le bureau de poste, il exige de parler à quelqu'un." }
      ] },
    { id: "forcene", l: "Forcené retranché", n: { FDO: 3, PSIG: 1, NEGO: 1, FS: 1, VSAV: 1 }, pr: 3, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.15, scene: [90, 200] },
      syn: ["*forcené", "*retranché", "*tire par la fenêtre", "*menace de faire sauter", "*fusil de chasse"],
      t: [
        { o: "Mon voisin s'est enfermé chez lui avec un fusil de chasse, il tire par la fenêtre !", d: "Homme retranché à son domicile avec un fusil de chasse, des tirs en l'air, très alcoolisé." },
        { o: "Un homme s'est barricadé dans sa maison et menace de faire sauter la bouteille de gaz !", d: "Individu retranché qui menace d'ouvrir le gaz et de tout faire sauter, voisins inquiets." }
      ] },
    { id: "stupefiants", l: "Trafic de stupéfiants / Point de deal", n: { FDO: 2, CYNOFDO: 1, TPI: 1 }, pr: 1, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.4, scene: [40, 90] },
      syn: ["*drogue", "*deal", "*dealer", "*cannabis", "*trafic", "*stupéfiant", "*shit"],
      t: [
        { o: "Il y a du deal tous les soirs en bas de mon immeuble, là ils sont encore une dizaine dans le hall.", d: "Point de deal dans le hall de l'immeuble, guetteurs à l'entrée, échanges de sachets." },
        { o: "Je suis gérant d'un bar, un client vend de la drogue dans les toilettes.", d: "Individu qui revend du cannabis et de la cocaïne dans les toilettes du bar, toujours sur place." },
        { o: "Une voiture s'arrête toutes les dix minutes devant le parc, c'est du trafic, j'en suis sûr.", d: "Ballet de voitures devant l'entrée du parc, un individu remet des sachets par les vitres." }
      ] },
    { id: "refus_obtemperer", l: "Refus d'obtempérer / Véhicule en fuite", n: { FDO: 1, VRI: 1, MOTO: 1, HELIGEND: 1 }, pr: 2, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.4, scene: [30, 70] },
      syn: ["*refus d'obtempérer", "*en fuite", "*s'est enfui", "*pris la fuite", "*sans s'arrêter", "*sans s'arreter", "*chauffard", "*poursuite", "*a forcé le barrage", "*forcé le contrôle", "*délit de fuite", "*delit de fuite"],
      t: [
        { o: "Une voiture vient de forcer le contrôle de gendarmerie, elle roule à fond vers l'autoroute !", d: "Véhicule ayant refusé un contrôle routier, fuit à grande vitesse en direction de l'autoroute, conduite très dangereuse." },
        { o: "Un chauffard a renversé un cycliste et il s'est enfui sans s'arrêter !", d: "Délit de fuite après avoir percuté un cycliste, le cycliste est conscient avec une douleur à la jambe, le véhicule part vers la rocade." },
        { o: "Une moto sans plaque fait demi-tour devant les policiers et part en trombe sur la nationale.", d: "Moto sans plaque en fuite après un contrôle, pilote sans casque, circulation dense." }
      ] },
    { id: "chute_falaise", l: "Personne en difficulté en falaise / milieu périlleux", n: { GRIMP: 1, VSAV: 1, DRAGON: 1 }, sp: "trauma", pr: 3, fam: "medical", pzc: "T01",
      prof: { cat: "fire", w: 0.25, scene: [60, 150] },
      syn: ["*falaise", "*bloqué sur une corniche", "*puits", "*ravin", "*grue", "*coincé en hauteur"],
      t: [
        { o: "Un promeneur a glissé du haut de la falaise, il est bloqué sur une corniche à mi-hauteur !", d: "Chute d'une dizaine de mètres en falaise, victime consciente sur une corniche, douleur au dos, la marée monte." },
        { o: "Mon chien est tombé dans le ravin et mon fils est descendu le chercher, il ne peut plus remonter !", d: "Adolescent bloqué dans un ravin escarpé, cheville probablement cassée, impossible de remonter seul." },
        { o: "Un ouvrier fait un malaise en haut de la grue, il ne répond plus à la radio !", d: "Grutier inconscient dans la cabine à 40 m de hauteur, collègues incapables de l'atteindre." }
      ] },
    { id: "effondrement", l: "Effondrement de bâtiment / Personnes ensevelies", n: { FPT: 1, VTU: 1, CYNO: 1, VSAV: 2, VLDSM: 1, VL: 1, GRUE: 1 }, sp: "trauma", pr: 3, fam: "feu", pzc: "T01",
      prof: { cat: "fire", w: 0.12, scene: [90, 200] },
      syn: ["*effondr", "*écroulé", "*sous les décombres", "*enseveli", "*s'est écroulée"],
      t: [
        { o: "La maison en travaux à côté s'est effondrée, il y avait des ouvriers dedans !", d: "Effondrement d'un pavillon en rénovation, deux ouvriers probablement sous les décombres, un troisième blessé à l'extérieur." },
        { o: "Un mur de la vieille grange s'est écroulé sur mon père, il est enseveli sous les pierres !", d: "Pan de mur effondré sur un homme d'une soixantaine d'années, on entend sa voix sous les gravats." },
        { o: "Il y a eu une explosion de gaz, une partie de l'immeuble s'est écroulée, des gens sont sous les décombres !", d: "Explosion suivie de l'effondrement partiel d'un petit immeuble, plusieurs habitants manquent à l'appel." }
      ] },
    { id: "feu_industriel", l: "Incendie d'entrepôt / Dépôt d'hydrocarbures", n: { FMOGP: 1, CCI: 1, FPT: 2, EPA: 1, VPC: 1, VSAV: 1, FDO: 1 }, sp: "brules", pr: 3, pzc: "B01", fam: "feu",
      prof: { cat: "fire", w: 0.14, scene: [120, 240] },
      syn: ["*entrepôt", "*usine", "*citerne", "*hydrocarbures", "*dépôt de carburant", "*zone industrielle"],
      t: [
        { o: "Un énorme panache de fumée noire sort d'un entrepôt dans la zone industrielle, il y a des cuves de carburant !", d: "Incendie industriel de grande ampleur avec stockage d'hydrocarbures et risque d'explosion." },
        { o: "Un hangar agricole rempli de produits phytosanitaires et d'engins est totalement embrasé !", d: "Feu d'entrepôt contenant des hydrocarbures et produits chimiques, forte fumée toxique." }
      ] },
    { id: "trouble_ordre_public", l: "Émeute / Attroupement violent / Dégradations graves", n: { FDO: 2, PSIG: 1, VMO: 1, VBMO: 1, TPI: 1, ELE: 1, VSAV: 1 }, pr: 3, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.12, scene: [60, 140] },
      syn: ["*émeute", "*attroupement", "*barricade", "*caillass", "*cocktails molotov", "*manifestation violente"],
      t: [
        { o: "Une cinquantaine de personnes dressent des barricades enflammées et jettent des projectiles sur les commerces !", d: "Troubles graves à l'ordre public avec barricades en feu et jets de projectiles." },
        { o: "Des casseurs s'en prennent à la préfecture, des feux de poubelles bloquent la rue !", d: "Attroupement hostile avec dégradations massives et débuts d'incendie sur la voie publique." }
      ] },
    { id: "scene_crime", l: "Découverte de corps / Scène d'infraction grave (PTS)", n: { FDO: 2, OPJ: 1, MOBILAB: 1, VSAV: 1 }, pr: 2, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.14, scene: [70, 130] },
      syn: ["*découverte de corps", "*cadavre", "*mort suspecte", "*scène de crime", "*police scientifique"],
      t: [
        { o: "On vient de retrouver une personne sans vie dans un appartement avec des traces de sang suspectes.", d: "Découverte d'un corps sans vie, mort suspecte nécessitant un gel des lieux et des relevés PTS." },
        { o: "Un promeneur a découvert un corps au bord du chemin, les circonstances paraissent criminelles.", d: "Mort suspecte sur la voie publique, périmètre de sécurité et constatations scientifiques requis." }
      ] },
    { id: "accident_ferroviaire", l: "Accident / Incendie sur voie ferrée (Rail-Route)", n: { FPTSR_RR: 1, VTUBAL: 1, VSR: 1, VSAV: 2, SMUR: 1, FDO: 2, GRUE: 1 }, sp: "trauma", pr: 3, fam: "feu", pzc: "T01",
      prof: { cat: "fire", w: 0.12, scene: [80, 160] },
      syn: ["*passage à niveau", "*percuté par un train", "*percutée par un train", "*train a percuté", "*déraillement", "*a déraillé", "*zone ferroviaire", "*accident ferroviaire", "*collision sur les rails", "*tunnel ferroviaire", "train", "rame"],
      t: [
        { o: "Une voiture est restée bloquée sur le passage à niveau et vient d'être percutée par un train !", d: "Collision train contre véhicule sur un passage à niveau, engin rail-route requis sur les voies." },
        { o: "Une rame de marchandises a déraillé dans une zone ferroviaire isolée et dégage une forte fumée !", d: "Accident ferroviaire hors voirie routière, intervention rail-route et balisage d'urgence nécessaires." }
      ] },
    { id: "secours_difficile", l: "Secours à victime en secteur hors-route (Plage / Forêt / Chemin)", n: { VSAVHR: 1, VSAV: 1, VLTT: 1 }, sp: "trauma", pr: 2, fam: "medical", pzc: "T02",
      prof: { cat: "fire", w: 0.45, scene: [40, 85] },
      syn: ["*chemin forestier", "*sentier côtier", "*piste boueuse", "*sable mou", "*accès 4x4", "*enlisé", "*inaccessible en ambulance", "*hors-route", "*loin du parking", "marée commence à remonter", "sur la plage loin"],
      t: [
        { o: "Un vététiste a chuté sur un chemin forestier boueux loin de toute route goudronnée, il s'est cassé la jambe !", d: "Fracture de jambe sur piste forestière impraticable aux ambulances classiques, engagement 4x4 hors-route requis." },
        { o: "Une promeneuse est blessée à la cheville sur la plage loin du parking et la marée commence à remonter !", d: "Victime immobilisée sur l'estran sableux, extraction par VSAV hors-route et appui 4x4 gendarmerie." }
      ] },
    { id: "sauvetage_mer", l: "Sauvetage en mer / Bateau à la dérive (SNSM)", n: { SNSM: 1, VSAV: 1 }, sp: "urgences", pr: 3, fam: "mer", pzc: "U02", coastalOnly: true, mer: true,
      prof: { cat: "fire", w: 2.2, scene: [40, 80] },
      syn: ["*homme à la mer", "*sauvetage en mer", "*snsm", "*dérive au large", "*bateau à la dérive", "*kayak à la dérive", "*plaisancier en mer", "*voilier retourné", "*voilier démâté", "*kite-surf", "naufragé", "bateau chaviré"],
      t: [
        { o: "Un kayakiste s'est retourné à environ un mille nautique de la côte et dérive vers le large !", d: "Naufragé isolé en mer à la dérive loin du rivage, engagement canot tout temps SNSM et VSAV à terre." },
        { o: "Un voilier en panne moteur dérive vers les rochers avec quatre personnes à bord !", d: "Bateau de plaisance à la dérive au large, risque de drossage à la côte, remorquage et sauvetage SNSM requis." },
        { o: "Un plaisancier signale une personne tombée à l'eau dans le chenal d'accès au port !", d: "Chute à la mer avec risque d'hypothermie rapide, vedette SNSM requise immédiatement." }
      ] },
    { id: "navire_detresse", l: "Navire en détresse / Voie d'eau / Incendie en mer", n: { SNSM: 1, ABEILLE: 1, BATEAU_POMPE: 1, VSM: 1, DRAGON: 1 }, sp: "urgences", pr: 3, fam: "mer", pzc: "U02", coastalOnly: true, mer: true,
      prof: { cat: "fire", w: 1.3, scene: [55, 110] },
      syn: ["*navire en détresse", "*mayday", "*voie d'eau", "*feu à bord", "*bateau qui coule", "*chalutier", "*navire en feu", "*hélitreuillage en mer", "panne moteur au large"],
      t: [
        { o: "Un chalutier signale une voie d'eau importante dans la salle des machines à 3 milles au large !", d: "Navire de pêche en détresse avec voie d'eau active et équipage blessé, SNSM, Bateau-Pompe, Vedette SMUR et Dragon requis." },
        { o: "Un voilier a déclenché sa balise de détresse après un départ de feu à bord, plusieurs occupants à évacuer !", d: "Incendie et avarie grave sur navire en mer, engagement SNSM, Bateau-Pompe, Vedette médicale VSM et Dragon." }
      ] },
    { id: "controle_maritime", l: "Contrôle de navire / Infraction pêche ou navigation (GMAR)", n: { GMAR: 1 }, pr: 2, fdo: true, fam: "mer_police", coastalOnly: true, mer: true,
      prof: { cat: "fdo", w: 1.8, scene: [35, 65] },
      syn: ["*contrôle maritime", "*contrôle de navire", "*gendarmerie maritime", "*pêche illégale", "*filet prohibé", "*vitesse excessive port", "*zone interdite", "*navigation dangereuse", "*zone de baignade", "*police maritime"],
      t: [
        { o: "Un semi-rigide navigue à vive allure dans la zone des 300 mètres réservée aux baigneurs !", d: "Navigation dangereuse en bande côtière interdite, contrôle et verbalisation par la Gendarmerie Maritime." },
        { o: "Des pêcheurs signalent un navire en infraction manifeste de pêche illégale dans la zone côtière protégée.", d: "Infraction maritime et police des pêches au large, interception et inspection par vedette GMAR." },
        { o: "Le sémaphore signale un bateau de plaisance sans feu de navigation qui louvoie dangereusement devant l'entrée du port.", d: "Contrôle de navire suspect et vérification de sécurité maritime par la Gendarmerie Maritime." }
      ] },
    { id: "pollution_maritime", l: "Pollution maritime / Nappe d'hydrocarbures (POLMAR)", n: { GMAR: 1, POLMAR: 1, SNSM: 1 }, pr: 2, fdo: true, fam: "mer_police", coastalOnly: true, mer: true,
      prof: { cat: "fdo", w: 0.9, scene: [45, 90] },
      syn: ["*pollution maritime", "*nappe d'hydrocarbures", "*dégazage", "*marée noire", "*fût suspect en mer", "*rejet polluant", "*irisation", "hydrocarbures en mer"],
      t: [
        { o: "Une importante nappe d'hydrocarbures irisée dérive à deux milles de la côte suite au passage d'un navire !", d: "Soupçon de dégazage illicite et pollution maritime, prélèvements GMAR, barrage/écrémage par Navire POLMAR et sécurisation SNSM." },
        { o: "Un fût chimique non identifié flotte à la dérive près de l'estuaire avec une forte odeur d'essence.", d: "Colis suspect polluant en mer, caractérisation NRBC / récupération par Navire POLMAR et enquête Gendarmerie Maritime." }
      ] },
    { id: "embarcation_derive_lac", l: "Embarcation / Bateau à la dérive (Lac / Rivière)", n: { BLS: 1, VSAV: 1, BFL: 1 }, sp: "urgences", pr: 3, fam: "eau", pzc: "U02",
      prof: { cat: "fire", w: 1.6, scene: [35, 70] },
      syn: ["*barque à la dérive", "*barque de pêcheurs", "*barque s'est retournée", "*barque retournée", "*accrochent à la coque", "*bateau à la dérive sur le lac", "*embarcation retournée", "*embarcation s'est retournée", "*catamaran chaviré", "*démâté sur le lac", "*canoë bloqué", "*canoë-kayak s'est retourné", "*paddle à la dérive", "*panne moteur sur le lac", "*panne moteur à la dérive", "*bateau à moteur est en panne", "*dérive vers le barrage", "*rivière"],
      t: [
        { waterKinds: ["lac"], o: "Une barque de pêcheurs s'est retournée au milieu du lac, deux personnes s'accrochent à la coque dans l'eau froide !", d: "Chavirage d'embarcation sur lac avec risque d'hypothermie, semi-rigide BLS SAV, Brigade Fluviale BFL et VSAV requis." },
        { waterKinds: ["lac"], o: "Un catamaran a démâté sur le lac avec le vent fort, le navigateur blessé dérive loin de la base nautique !", d: "Sauvetage nautique sur lac, mise à l'eau embarcation rapide BLS SAV, appui BFL et bilan médical VSAV sur la berge." },
        { waterKinds: ["riviere"], o: "Une barque de pêcheurs s'est retournée en pleine rivière, deux personnes s'accrochent à la coque dans le courant !", d: "Chavirage d'embarcation en rivière avec fort courant et risque d'hypothermie, semi-rigide BLS SAV, Brigade Fluviale BFL et VSAV requis." },
        { waterKinds: ["riviere"], o: "Un petit bateau à moteur est en panne et dérive vers le barrage de la rivière avec une famille à bord !", d: "Embarcation en détresse sur rivière, intervention urgente BLS SAV, Brigade Fluviale BFL et sécurisation berge." },
        { waterKinds: ["riviere"], o: "Un canoë-kayak s'est retourné dans les remous de la rivière, deux occupants dérivent en eau froide !", d: "Sauvetage d'eau vive en rivière, engagement BLS SAV, appui Brigade Fluviale BFL et prise en charge VSAV sur la berge." },
        { waterKinds: ["canal"], o: "Une barque s'est retournée dans le canal, deux personnes s'accrochent à la coque près des quais !", d: "Chavirage d'embarcation sur canal / bassin navigable, semi-rigide BLS SAV, Brigade Fluviale BFL et VSAV requis." },
        { waterKinds: ["canal"], o: "Un bateau de plaisance est en panne moteur et dérive en travers du canal face aux péniches !", d: "Embarcation en panne moteur sur canal maritime, intervention urgente BLS SAV, Brigade Fluviale BFL et sécurisation quai." }
      ] },
    { id: "controle_nautique_riviere", l: "Contrôle nautique / Infraction navigation (Lac / Rivière)", n: { BFL: 1 }, pr: 2, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 1.4, scene: [30, 55] },
      syn: ["*contrôle nautique", "*jet-ski sur le lac", "*bateau dans la zone baignade", "*infraction rivière", "*pêche illégale lac", "*navigation interdite", "*brigade fluviale"],
      t: [
        { waterKinds: ["lac"], o: "Un jet-ski et un bateau à moteur slaloment à toute vitesse au milieu des baigneurs et des kayaks sur le lac !", d: "Mise en danger et vitesse excessive sur lac, interception et verbalisation par la Vedette Brigade Fluviale (BFL)." },
        { waterKinds: ["lac"], o: "Une embarcation à moteur a pénétré dans la zone de baignade interdite du lac près de la plage surveillée.", d: "Infraction aux règles de navigation sur plan d'eau intérieur, contrôle et verbalisation par la Vedette Brigade Fluviale (BFL)." },
        { waterKinds: ["riviere"], o: "Le garde-pêche signale une embarcation en infraction de pêche nocturne interdite près du barrage de la rivière.", d: "Contrôle de navigation et infraction environnementale en rivière, constatation et procédure Brigade Fluviale BFL." },
        { waterKinds: ["riviere"], o: "Un bateau à moteur circule à vive allure dans le bief de la rivière au mépris de la zone protégée des kayakistes !", d: "Vitesse excessive et mise en danger d'usagers sur rivière, interception par vedette Brigade Fluviale BFL." },
        { waterKinds: ["canal"], o: "Un pilote de bateau manifestement alcoolisé vient de heurter un ponton sur le bassin de plaisance !", d: "Conduite d'embarcation en état d'ivresse avec dégâts matériels sur canal / bassin, contrôle et interception par vedette Brigade Fluviale BFL." }
      ] },
    { id: "levage_charge_lourde", l: "Relevage poids lourd / Chute de charge lourde (Grue)", n: { GRUE: 1, VSR: 1, VSAV: 1, DIRNO: 1, FDO: 1, DEP: 1 }, sp: "trauma", pr: 3, fam: "avp", pzc: "T01",
      prof: { cat: "fire", w: 0.5, scene: [55, 110] },
      syn: ["*grue", "*charge lourde", "*poutrelle", "*bloc de béton", "*semi-remorque couché", "*portique effondré", "*benne renversée", "*relevage lourd"],
      t: [
        { o: "Un semi-remorque transportant des blocs de béton s'est couché en travers de la chaussée sur une voiture !", d: "Poids lourd renversé avec charge lourde écrasant un véhicule : levage lourd par Camion-Grue (GRUE), désincarcération VSR, balisage DIRNO et dépanneuse requis." },
        { o: "Une poutrelle métallique d'un portique de chantier s'est décrochée et bloque toute la voie avec un ouvrier blessé !", d: "Chute de charge industrielle de plusieurs tonnes nécessitant grutage de précision (GRUE), secours routier/USAR et prise en charge VSAV." },
        { o: "Un tracteur et sa remorque lourdement chargée se sont renversés dans le fossé en écrasant un abribus !", d: "Sinistre lourd nécessitant relevage par Camion-Grue (GRUE), sécurisation périmètre FDO/DIRNO et évacuation." }
      ] },
    { id: "relevage_bariatrique", l: "Malaise / Relevage bariatrique assisté (VSAV BARI)", n: { VSAV_BARI: 1, VTU: 1 }, sp: "urgences", pr: 2, pzc: "U01", fam: "medical",
      prof: { cat: "amb", w: 0.9, scene: [28, 45] },
      syn: ["*bariatrique", "*relevage lourd victime", "*brancard renforcé", "*trop lourd à porter"],
      t: [
        { o: "Mon mari de forte corpulence a fait un malaise au 2e étage, nous n'arrivons pas à le relever ni à le descendre !", d: "Victime bariatrique nécessitant un VSAV Bariatrique équipé d'un brancard motorisé renforcé et appui VTU." },
        { o: "L'ambulance standard ne peut pas prendre en charge le patient de 210 kg, il faut un moyen bariatrique spécialisé !", d: "Évacuation sanitaire bariatrique programmée/urgente requérant un VSAV Bariatrique dédié." }
      ] },
    { id: "bache_toiture_tempete", l: "Toiture arrachée / Mise hors d'eau urgente (VPRO)", n: { VPRO: 1, EPA: 1 }, pr: 2, fam: "materiel",
      prof: { cat: "fire", w: 1.0, scene: [30, 55] },
      syn: ["*toiture arrachée", "*tuiles envolées", "*bâchage", "*mise hors d'eau", "*plafond s'infiltre"],
      t: [
        { o: "Les rafales ont arraché une partie des ardoises du toit et l'eau ruisselle dans les chambres et le tableau électrique !", d: "Sinistre toiture après coup de vent nécessitant bâchage et préservation des biens (VPRO) avec grande échelle EPA." },
        { o: "Après l'incendie des combles, les locataires craignent l'orage, il faut bâcher d'urgence la charpente !", d: "Opération de protection et mise hors d'eau rapide par Véhicule de Protection VPRO et EPA." }
      ] },
    { id: "urgence_pediatrique_neonat", l: "Détresse néonatale / Transfert pédiatrique SMUR PÉD", n: { SMUR_PED: 1, VSAV: 1 }, sp: "pediatrie", pr: 3, pzc: "P01", fam: "medical",
      prof: { cat: "amb", w: 0.75, scene: [25, 45] },
      syn: ["*nouveau-né", "*prématuré", "*couveuse", "*bébé respire mal", "*néonatologie", "*smur pédiatrique"],
      t: [
        { o: "Notre nourrisson de 3 semaines fait des pauses respiratoires et devient tout pâle, venez vite !", d: "Détresse respiratoire sévère chez un nouveau-né nécessitant médicalisation SMUR Pédiatrique et couveuse de transfert." },
        { o: "Appel de la maternité : nouveau-né en détresse vitale devant être médicalisé et transféré d'urgence en réanimation néonatale !", d: "Transfert néonatal sous ventilation assistée par SMUR Pédiatrique spécialisé." }
      ] },
    { id: "poste_secours_evenement", l: "Malaise en rassemblement / Poste de secours (VPSP)", n: { VPSP: 1, VSAV: 1 }, sp: "urgences", pr: 2, pzc: "U01", fam: "medical",
      prof: { cat: "amb", w: 1.1, scene: [20, 40] },
      syn: ["*concert", "*stade", "*festival", "*braderie", "*poste de secours", "*vpsp", "*protection civile"],
      t: [
        { o: "Un spectateur s'est effondré au milieu du concert municipal, la foule bloque un peu les accès !", d: "Malaise sur événement public dense : intervention poste de secours associatif VPSP Protection Civile / Croix-Rouge et relève VSAV." },
        { o: "Plusieurs coureurs sont épuisés à l'arrivée du semi-marathon, le poste de secours demande un renfort VPSP !", d: "Prise en charge de victimes sur manifestation sportive par équipage VPSP." }
      ] },
    { id: "controle_douanes_trafic", l: "Contrôle douanier / Suspicions de trafic & fret (DOUANE)", n: { DOUANE: 1, FDO: 1 }, pr: 2, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.9, scene: [25, 50] },
      syn: ["*douanes", "*contrebande", "*utilitaire suspect", "*stupéfiants fret", "*péage douane", "*port fret"],
      t: [
        { o: "Un fourgon suspect évite visiblement la barrière de péage et cache des cartons suspects sur l'aire de repos !", d: "Interception et fouille de fret suspect par les Douanes Françaises en appui FDO." },
        { o: "La capitainerie signale un véhicule débarqué du ferry avec une odeur chimique suspecte et des plaques falsifiées !", d: "Contrôle douanier portuaire ciblé et retenue de marchandise illicite." }
      ] },
    { id: "alerte_vigipirate_site", l: "Alerte Vigipirate / Intrusion site sensible (Sentinelle)", n: { SENTINELLE: 1, V_CYNO_EXPLO: 1, FDO: 1 }, pr: 3, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.7, scene: [30, 60] },
      syn: ["*vigipirate", "*sentinelle", "*site sensible", "*valise abandonnée gare", "*menace gare", "*militaire"],
      t: [
        { o: "Plusieurs bagages abandonnés et un individu rodant près des voies en gare centrale déclenchent le plan Vigipirate !", d: "Levée de doute sur site sensible par patrouille Sentinelle, chien explosifs (V_CYNO_EXPLO) et périmètre FDO." },
        { o: "Le service de sûreté signale un véhicule stationné sans conducteur juste devant l'entrée de la préfecture !", d: "Sécurisation périmétrique Vigipirate et balayage olfactif détection explosifs." }
      ] },
    { id: "operation_securite_routiere", l: "Axe accidentogène / Opération contrôle vitesse (VOITURE RADAR)", n: { VOITURE_RADAR: 1, MOTO: 1 }, pr: 1, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 1.2, scene: [20, 40] },
      syn: ["*contrôle vitesse", "*voiture radar", "*grands excès", "*sécurité routière", "*rocade vitesse"],
      t: [
        { o: "Plusieurs riverains signalent des pointes à plus de 140 km/h sur la rocade et les axes traversant la commune !", d: "Déploiement d'une Voiture-Radar ETM banalisée et d'un équipage motocycliste pour sécuriser l'axe." },
        { o: "Opération coordonnée de prévention et contrôle automatisé sur le secteur signalé pour excès de vitesse répétés.", d: "Surveillance vitesse mobile ETM et interception en aval." }
      ] },
    { id: "sauvetage_bande_300m", l: "Nageur / Véliplanchiste en danger bande des 300 m (JET-SKI)", n: { JET_SKI_SAUV: 1, VSAV: 1 }, sp: "urgences", pr: 3, pzc: "U02", fam: "eau", coastalOnly: true, mer: true,
      prof: { cat: "fire", w: 0.85, scene: [25, 50] },
      syn: ["*bande des 300m", "*baïne", "*courant plage", "*jet ski sauvetage", "*surfeur emporté", "*kitesurf"],
      t: [
        { o: "Un baigneur et un kitesurfeur sont pris dans un courant de baïne devant la plage et n'arrivent plus à revenir !", d: "Sauvetage d'urgence dans les rouleaux de la bande des 300 m : extraction ultra-rapide par Jet-Ski de Sauvetage et bilan VSAV sur la plage." },
        { o: "Deux jeunes sur une bouée gonflable dérivent vite vers les rochers avec le vent de terre !", d: "Intervention nautique côtière urgente par Jet-Ski de Sauvetage Côtière." }
      ] },
    { id: "incident_catenaire_rail", l: "Caténaire arrachée / Incident électrique ferroviaire (SNCF RÉSEAU)", n: { SNCF_INFRA: 1, FPT: 1, FDO: 1 }, pr: 3, fam: "avp",
      prof: { cat: "fire", w: 0.65, scene: [40, 80] },
      syn: ["*caténaire", "*ligne sncf", "*passage à niveau", "*arc électrique train", "*rail coupé"],
      t: [
        { o: "Un fil de caténaire vient de rompre avec des arcs électriques au-dessus de la voie ferrée et du passage à niveau !", d: "Consignation haute tension 25 kV impérative par véhicule rail-route SNCF Réseau avant approche des secours et coupure trafic." },
        { o: "Une branche tombée sur la caténaire a provoqué un début de feu sur le talus ferroviaire !", d: "Intervention conjointe SNCF Réseau (coupure/mise à la terre), FPT et bouclage FDO." }
      ] },
    { id: "panne_electrique_hopital", l: "Coupure secteur critique / Réalimentation Groupe Élec", n: { GROUPE_ELEC: 1, ENEDIS: 1 }, pr: 3, fam: "materiel",
      prof: { cat: "fire", w: 0.7, scene: [35, 70] },
      syn: ["*coupure hôpital", "*groupe électrogène", "*ehpad sans courant", "*blackout clinique", "*générateur secours"],
      t: [
        { o: "Le groupe électrogène de l'EHPAD vient de tomber en panne pendant la coupure secteur, des patients sont sous oxygène !", d: "Coupure critique sur établissement de soins nécessitant réalimentation mobile immédiate par Camion Groupe Électrogène et ENEDIS." },
        { o: "Un transformateur haute tension a disjoncté, la station de pompage et le quartier entier sont sans électricité !", d: "Déploiement d'urgence d'un groupe électrogène lourd de secours." }
      ] },
    { id: "enlevement_vehicule_genant", l: "Véhicule bloquant accès secours / Épave gênante (FOURRIÈRE)", n: { FOURRIERE: 1, PM: 1 }, pr: 1, fdo: true, fam: "route",
      prof: { cat: "fdo", w: 1.1, scene: [15, 30] },
      syn: ["*voiture ventouse", "*véhicule gênant", "*fourrière", "*accès pompier bloqué", "*garage bloqué"],
      t: [
        { o: "Une voiture stationnée en travers bloque complètement l'accès pompiers et la sortie de la résidence !", d: "Enlèvement immédiat sur plateau Fourrière après constatation Police Municipale / FDO." },
        { o: "Une épave abandonnée sans roues entrave la piste cyclable et la chaussée devant l'école.", d: "Dégagement et mise en fourrière sécurisée." }
      ] },
    { id: "faune_sauvage_errante", l: "Sangliers / Faune sauvage errante en zone urbaine (CAPTURE ANIM.)", n: { FOURGON_ANIM: 1, FDO: 1 }, pr: 2, fam: "route",
      prof: { cat: "fire", w: 0.9, scene: [25, 50] },
      syn: ["*sanglier", "*chevreuil", "*renard", "*faune sauvage", "*capture animale", "*animal sauvage parc"],
      t: [
        { o: "Une harde de sangliers s'est introduite dans le parc municipal et fonce vers l'aire de jeux des enfants !", d: "Contention spécialisée faune sauvage par Fourgon Capture Animale et bouclage FDO." },
        { o: "Un chevreuil blessé court sur le parking du centre commercial au milieu des voitures !", d: "Intervention capture douce et mise en sécurité hors agglomération." }
      ] },
    { id: "incident_gare_suge", l: "Incident de sûreté / Individu menaçant en gare SNCF (SUGE)", n: { SUGE: 1, FDO: 1 }, pr: 2, fdo: true, fam: "police",
      prof: { cat: "fdo", w: 0.9, scene: [25, 55] },
      syn: ["*sûreté ferroviaire", "*suge", "*gare sncf", "*train ter", "*voyageur menaçant", "*quai gare"],
      t: [
        { o: "Un individu agressif muni d'un couteau menace les voyageurs sur le quai 3 de la gare SNCF avant le départ du TER !", d: "Intervention prioritaire Sûreté Ferroviaire SUGE SNCF et renfort FDO, sécurisation quai et maîtrise de l'individu." },
        { o: "Rixe entre plusieurs passagers à bord d'un train arrêté en gare, le contrôleur demande un appui SUGE immédiat !", d: "Prise en compte SUGE SNCF à quai et remise à l'OPJ." }
      ] },
    { id: "vehicule_immerge_sonar", l: "Véhicule tombé à l'eau / Recherche sonar subaquatique (V-SONAR)", n: { V_SONAR: 1, SAV: 1, VSAV: 1, GRUE: 1 }, sp: "urgences", pr: 3, pzc: "U02", fam: "eau", mer: true,
      prof: { cat: "fire", w: 0.7, scene: [35, 75] },
      syn: ["*voiture tombée à l'eau", "*véhicule immergé", "*sonar", "*bassin portuaire", "*quai canal", "*tombé dans l'orne"],
      t: [
        { o: "Une voiture a glissé de la cale dans le canal, elle vient de couler à 6 mètres de fond sans savoir si quelqu'un est encore dedans !", d: "Balayage acoustique prioritaire par Vedette Sonar Gendarmerie (V-SONAR), plongeurs SAV/VIS et relevage Grue." },
        { o: "Un véhicule a franchi le parapet du port et s'est enfoncé dans le bassin en eaux troubles !", d: "Localisation au poisson sonar V-SONAR et extraction des occupants par plongeurs." }
      ] },
    { id: "balisage_autoroute_tma", l: "Panne ou accident sur voie rapide / Protection mobile TMA", n: { TMA: 1, FDO: 1, DEP: 1 }, pr: 2, fam: "route",
      prof: { cat: "fire", w: 1.0, scene: [20, 45] },
      syn: ["*voie de gauche", "*atténuateur de chocs", "*fourgon tma", "*bande d'arrêt d'urgence", "*poids lourd arrêté sur voie rapide"],
      t: [
        { o: "Un utilitaire est immobilisé en travers de la voie rapide juste après un virage sans visibilité, les voitures frôlent la collision !", d: "Protection immédiate en amont par Fourgon TMA DIR (atténuateur de chocs), sécurisation FDO et évacuation dépanneuse." },
        { o: "Un poids lourd a perdu un essieu sur la deux-fois-deux voies, il faut neutraliser la voie de droite d'urgence !", d: "Balisage mobile haute protection par Fourgon TMA et dépannage." }
      ] },
    { id: "coupure_eau_potable_commune", l: "Rupture alimentation eau potable / Hôpital & Commune (CITERNE EAU)", n: { CITERNE_EAU_POTABLE: 1, EAU: 1 }, pr: 2, fam: "materiel",
      prof: { cat: "fire", w: 0.85, scene: [25, 55] },
      syn: ["*citerne eau potable", "*eau impropre à la consommation", "*ehpad sans eau", "*coupure eau potable", "*ravitaillement eau"],
      t: [
        { o: "Suite à une rupture de canalisation maîtresse, la commune et la maison de retraite n'ont plus d'eau potable depuis 3 heures !", d: "Déploiement Citerne Mobile d'Eau Potable Collectivités et réparation réseau." },
        { o: "Une pollution bactériologique rend l'eau du robinet impropre à la consommation autour de la clinique, livraison d'eau potable demandée !", d: "Alimentation sanitaire par CITERNE_EAU_POTABLE." }
      ] }
  ];

  KW.forEach(k => {
    if (k.coastalOnly && typeof IS_COASTAL_DEPT !== "undefined" && !IS_COASTAL_DEPT) return;
    if (KEYWORDS.some(x => x.id === k.id)) return;
    const kw = { id: k.id, l: k.l, n: k.n, pr: k.pr, t: k.t.slice() };
    if (k.sp) kw.sp = k.sp;
    if (k.fdo) kw.fdo = true;
    if (k.coastalOnly) kw.coastalOnly = true;
    if (k.mer) kw.mer = true;
    kw.t.unshift(kw.t[0].o);
    KEYWORDS.push(kw);
    if (typeof KW_BY_ID !== "undefined") KW_BY_ID[k.id] = kw;
    if (typeof SYN !== "undefined") SYN[k.id] = k.syn;
    if (typeof KW_PZC !== "undefined" && k.pzc) KW_PZC[k.id] = k.pzc;
    if (typeof KW_PROFILE !== "undefined") KW_PROFILE[k.id] = k.prof;
    if (typeof KW_FAMILLE !== "undefined") KW_FAMILLE[k.id] = k.fam;
  });

  // Plusieurs victimes pour un attentat ou un effondrement
  if (typeof MULTI_RANGE !== "undefined") { MULTI_RANGE.attentat = [3, 6]; MULTI_RANGE.effondrement = [2, 5]; }
  if (typeof EXTRA_COMPLAINTS !== "undefined") {
    EXTRA_COMPLAINTS.attentat = ["Plaie par balle à la cuisse, saigne beaucoup", "Criblé d'éclats au bras et au visage", "Choc, ne parle plus, plaie au thorax", "Renversé par la foule, douleur au bassin", "Blessure à l'abdomen, très pâle"];
    EXTRA_COMPLAINTS.effondrement = ["Coincé sous une poutre, douleur aux jambes", "Plaie à la tête, couvert de poussière", "Tousse beaucoup, a respiré la poussière"];
  }

  // Les moyens spécialisés renforcent quelques missions existantes
  const add = (id, n) => { const k = KW_BY_ID[id]; if (k) k.n = Object.assign({}, k.n, n); };
  add("disparition", { CYNO: 1, VLTT: 1 });
  add("exces_vitesse", { MOTO: 1, VRI: 1 });
  add("rodeo", { MOTO: 1, VRI: 1 });
  add("avp_desincarceration", { VSR: 1 });
  add("avp_voie_rapide", { VTUBAL: 1 });
  add("vegetation", { CCFS: 1, CDHR: 1 });
  add("feu_vehicule", { FPTL: 1 });
  add("incendie_immeuble", { PCM: 1, CCI: 1 });
  add("effondrement", { CUMP: 1 });
  // UMH = ambulance de réanimation médicalisée (transport + équipe médicale) : pas de cumul SMUR VL + 2 VSAV + UMH
  if (typeof KW_BY_ID !== "undefined" && KW_BY_ID["acr"]) {
    KW_BY_ID["acr"].n = { UMH: 1, SMUR: 1, VSAV: 1 };
  }
  add("electrique", { NACELLE: 1 });
  add("tentative_homicide", { OPJ: 1 });
  add("individu_arme", { VLTP: 1 });
  add("accident_ferroviaire", { SNCF_INFRA: 1, SUGE: 1 });
  add("avp_voie_rapide", { TMA: 1 });
  add("colis_suspect", { V_CYNO_EXPLO: 1 });
  add("attentat", { SENTINELLE: 1, SMUR_MOTO: 1 });
  add("levage_charge_lourde", { DEP_PL: 1 });
  add("arbre", { ELAGUEUSE: 1 });
})();
