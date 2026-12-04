// =========================================================================
// Scénarios d'appels supplémentaires (v0.73)
// Plus de variété pour l'appelant scripté : nouveaux motifs fréquents,
// nombreuses variantes d'ouverture par motif, rues, repères et noms.
// Chaque variante peut être une phrase, ou { o: ouverture, d: faits réels }.
// =========================================================================
(function(){
  if (typeof KEYWORDS === "undefined") return;

  // ---------- 1. Nouveaux motifs (appels du quotidien d'un CTA) ----------
  const NEW_KW = [
    { id: "chute", l: "Chute de personne âgée / Relevage", n: { VSAV: 1 }, sp: "trauma", pr: 1, prof: { cat: "amb", w: 6, scene: [20, 35] }, pzc: "T02", fam: "medical",
      syn: ["*chute", "*chuté", "*est tombée dans", "*est tombé de", "*est tombée par terre", "*se relever", "*à le relever", "par terre depuis", "glissé"],
      t: [
        { o: "Ma mère de 87 ans est tombée dans sa salle de bain, elle n'arrive pas à se relever toute seule.", d: "Chute de sa hauteur dans la salle de bain, reste au sol depuis une heure, douleur à la hanche droite, consciente." },
        { o: "Mon père a fait une chute dans l'escalier, il est par terre et il a mal à l'épaule.", d: "Chute dans les dernières marches, douleur de l'épaule gauche, petite plaie au front qui saigne peu." },
        { o: "Je suis aide à domicile, je viens d'arriver et la dame est tombée par terre dans sa chambre.", d: "Personne âgée retrouvée au sol par l'aide à domicile, ne sait pas depuis combien de temps elle est tombée, un peu confuse." },
        { o: "Ma voisine a chuté dans son jardin, elle a glissé sur les feuilles et elle ne peut plus bouger la jambe.", d: "Chute dans le jardin, jambe raccourcie et tournée vers l'extérieur, très douloureuse." },
        { o: "Bonjour, mon mari est tombé de son lit, il est trop lourd, je n'arrive pas à le relever.", d: "Monsieur tombé du lit, pas de douleur particulière, mais impossible de le relever seule." },
        { o: "Ma grand-mère a déclenché sa téléalarme, elle est tombée dans la cuisine et elle a mal au poignet.", d: "Chute dans la cuisine, poignet déformé, consciente, sous anticoagulants." }
      ] },
    { id: "avc", l: "Suspicion d'AVC / Déficit neurologique", n: { VSAV: 1 }, sp: "urgences", pr: 3, prof: { cat: "amb", w: 1.8, scene: [20, 35] }, pzc: "N01", fam: "medical",
      syn: ["*avc", "*bouche de travers", "*paralysé", "*n'arrive plus à parler", "*ne bouge plus le bras", "*parle bizarrement", "*visage est déformé", "*parler n'importe comment"],
      t: [
        { o: "Mon mari a la bouche de travers d'un coup et il n'arrive plus à parler correctement !", d: "Début brutal il y a 20 minutes : bouche déviée, parole incompréhensible, bras droit qui ne répond plus." },
        { o: "Ma mère ne bouge plus le bras gauche et elle parle bizarrement depuis le repas.", d: "Faiblesse du bras gauche et troubles de la parole apparus il y a environ 1 h, hypertendue." },
        { o: "Mon collègue s'est mis à parler n'importe comment et son visage est déformé d'un côté.", d: "Au bureau, trouble brutal de la parole et visage asymétrique, il reste conscient mais confus." },
        { o: "Mon père est paralysé d'un côté, il a la jambe et le bras droits qui ne répondent plus !", d: "Hémiplégie droite brutale au réveil, heure de début inconnue, il comprend mais ne peut pas répondre." }
      ] },
    { id: "hemorragie", l: "Plaie grave / Hémorragie / Coupure (bricolage…)", n: { VSAV: 1 }, sp: "trauma", pr: 2, prof: { cat: "amb", w: 2.5, scene: [20, 30] }, pzc: "T02", fam: "medical",
      syn: ["*plaie", "*hémorragie", "*blessé avec sa tronçonneuse", "*coupé avec", "*meuleuse", "*scie circulaire", "tronçonneuse", "*s'est coupé", "*me suis coupée", "*entaille", "*saigne beaucoup", "*saigne énormément", "*saigne fort", "*saigne du nez", "*entaillé", "*bricolage", "beaucoup de sang", "sang qui gicle", "garrot"],
      t: [
        { o: "Mon fils s'est coupé avec une vitre, ça saigne énormément au bras !", d: "Plaie profonde de l'avant-bras par un bris de vitre, saignement abondant, le père comprime avec une serviette." },
        { o: "Je me suis coupée avec la meuleuse, j'ai une grosse entaille à la main qui saigne beaucoup.", d: "Plaie de la main à la meuleuse, saignement qui ne s'arrête pas malgré la compression." },
        { o: "Mon voisin s'est blessé avec sa tronçonneuse, il a une plaie à la jambe, il y a beaucoup de sang !", d: "Plaie de cuisse par tronçonneuse dans le jardin, saignement important, il est pâle." },
        { o: "Un ouvrier s'est entaillé le bras sur une tôle, il saigne fort sur le chantier.", d: "Accident du travail sur chantier, plaie du bras par tôle coupante, compression en cours par un collègue." },
        { o: "Mon père saigne du nez depuis plus d'une heure, ça ne s'arrête pas, il est sous anticoagulants.", d: "Épistaxis abondante depuis 1 h chez un patient sous anticoagulants, il commence à avoir des vertiges." }
      ] },
    { id: "intoxication", l: "Intoxication médicamenteuse / alcoolique", n: { VSAV: 1 }, sp: "urgences", pr: 2, prof: { cat: "amb", w: 2, scene: [20, 35] }, pzc: "U01", fam: "medical",
      syn: ["*avalé", "*cachets", "*comprimés", "*alcoolisé", "*ivre", "*intoxication", "*trop bu", "*ne se réveille presque plus"],
      t: [
        { o: "Ma fille a avalé toute une boîte de cachets, je l'ai trouvée dans sa chambre, elle est somnolente !", d: "Ingestion volontaire d'une boîte de médicaments il y a environ 1 h, somnolente mais répond, boîte vide retrouvée." },
        { o: "Il y a un jeune complètement ivre allongé sur le trottoir, il ne tient pas debout et il vomit.", d: "Jeune homme très alcoolisé sur la voie publique, vomissements, réveillable mais ne tient pas debout." },
        { o: "Mon petit-fils de 3 ans a avalé des comprimés de mon pilulier, je ne sais pas combien !", d: "Ingestion accidentelle par un enfant de comprimés pour le cœur, quantité inconnue, il va bien pour l'instant." },
        { o: "Mon colocataire a trop bu à la soirée, il ne se réveille presque plus, il a vomi.", d: "Intoxication alcoolique en soirée étudiante, difficilement réveillable, a vomi, couché sur le côté par ses amis." }
      ] },
    { id: "allergie", l: "Réaction allergique grave / Œdème de Quincke", n: { SMUR: 1, VSAV: 1 }, sp: "urgences", pr: 3, prof: { cat: "amb", w: 0.6, scene: [20, 35] }, pzc: "U01", fam: "medical",
      syn: ["*allergie", "*allergique", "*gonflé au visage", "*langue qui gonfle", "*visage est gonflé", "*quincke", "piqûre de guêpe", "boutons partout", "gorge serrée"],
      t: [
        { o: "Mon mari a été piqué par une guêpe, il est tout gonflé au visage et il dit qu'il a la gorge serrée !", d: "Piqûre de guêpe il y a 10 minutes, gonflement du visage et des lèvres, gêne pour respirer, allergique connu sans stylo d'adrénaline." },
        { o: "Ma fille a mangé un gâteau avec des cacahuètes, elle est allergique, elle a des boutons partout et elle tousse !", d: "Allergie connue à l'arachide, urticaire généralisée, toux et voix rauque, stylo d'adrénaline à la maison." },
        { o: "Je fais une réaction allergique à un médicament, j'ai la langue qui gonfle.", d: "Réaction allergique après prise d'un antibiotique, langue et lèvres gonflées, difficulté à avaler." }
      ] },
    { id: "douleur_abdo", l: "Douleur abdominale aiguë", n: { VSAV: 1 }, sp: "urgences", pr: 2, prof: { cat: "amb", w: 2, scene: [20, 30] }, pzc: "U01", fam: "medical",
      syn: ["*mal au ventre", "*douleur au ventre", "*abdominale", "plié en deux", "colique", "vomit"],
      t: [
        { o: "Mon fils a très mal au ventre, il est plié en deux depuis ce matin et il a de la fièvre.", d: "Douleur du bas-ventre à droite depuis 12 h, fièvre à 38,5, vomissements." },
        { o: "J'ai une douleur au ventre horrible, je ne tiens plus debout, je vomis.", d: "Douleur abdominale brutale, vomissements répétés, antécédent de calculs." },
        { o: "Ma femme a une douleur abdominale très forte, elle est enceinte de deux mois.", d: "Douleur du bas-ventre et petits saignements chez une femme enceinte de 8 semaines." }
      ] },
    { id: "hypoglycemie", l: "Malaise diabétique / Hypoglycémie", n: { VSAV: 1 }, sp: "urgences", pr: 2, prof: { cat: "amb", w: 1.2, scene: [20, 30] }, pzc: "U01", fam: "medical",
      syn: ["*diabétique", "*hypoglycémie", "*insuline", "*glycémie", "*diabétique fait un malaise", "transpire et tremble"],
      t: [
        { o: "Mon mari est diabétique, il transpire et tremble, il dit n'importe quoi, je crois que c'est une hypoglycémie.", d: "Diabétique sous insuline, sueurs, tremblements et confusion, a sauté le repas de midi." },
        { o: "Ma fille diabétique ne répond plus bien, sa glycémie est à 0,40 sur le lecteur !", d: "Adolescente diabétique type 1, glycémie capillaire à 0,40 g/l, somnolente, ne peut plus avaler." },
        { o: "Un monsieur diabétique fait un malaise dans le magasin, il est tout pâle et en sueur.", d: "Malaise dans un supermarché chez un diabétique connu, pâle et en sueur, encore conscient." }
      ] },
    { id: "porte_ouverture", l: "Personne ne répondant pas aux appels / Ouverture de porte", n: { VSAV: 1, VTU: 1 }, sp: "urgences", pr: 2, prof: { cat: "amb", w: 1.5, scene: [25, 45] }, pzc: "U01", fam: "medical",
      syn: ["*ne répond pas aux appels", "*ouvrir la porte", "*n'ouvre pas", "*volets sont fermés", "*courrier s'accumule", "*derrière sa porte"],
      t: [
        { o: "Ma voisine de 82 ans n'ouvre pas, ses volets sont fermés depuis deux jours et le courrier s'accumule.", d: "Personne âgée vivant seule, aucun signe de vie depuis 2 jours, la porte est fermée à clé, pas de double des clés." },
        { o: "Ma mère ne répond pas aux appels depuis hier, je suis devant chez elle, la porte est fermée à clé.", d: "Fille devant le domicile, la télé est allumée à l'intérieur, sa mère ne répond ni au téléphone ni à la porte." },
        { o: "J'entends mon voisin appeler à l'aide derrière sa porte mais il n'arrive pas à venir ouvrir !", d: "Voix d'un homme âgé appelant à l'aide derrière une porte verrouillée, probablement tombé dans l'entrée." }
      ] },
    { id: "nid_guepes", l: "Nid de guêpes / frelons", n: { VTU: 1 }, pr: 1, prof: { cat: "fire", w: 1.5, scene: [20, 40] }, fam: "materiel",
      syn: ["*nid de guêpes", "*frelons", "*guêpes", "*essaim", "nid sous le toit"],
      t: [
        { o: "Bonjour, il y a un gros nid de frelons asiatiques dans la haie, juste à côté de la cour de l'école.", d: "Nid de frelons asiatiques d'environ 40 cm dans une haie, à proximité immédiate d'une école." },
        { o: "J'ai un nid de guêpes sous le toit, au-dessus de la chambre des enfants, il y en a partout.", d: "Nid de guêpes dans la toiture au-dessus d'une chambre, nombreuses guêpes qui entrent dans la maison." },
        { o: "Un essaim de frelons s'est installé dans le cabanon, mon père est allergique.", d: "Nid de frelons dans un abri de jardin, personne allergique au domicile, pas de piqûre pour l'instant." }
      ] },
    { id: "animal", l: "Animal en difficulté / errant sur la chaussée", n: { VTU: 1 }, pr: 1, prof: { cat: "fire", w: 0.8, scene: [30, 60] }, fam: "materiel",
      syn: ["*vaches", "*chevaux", "*chien est coincé", "*animal", "*cheval", "*troupeau", "*terrier"],
      t: [
        { o: "Il y a des vaches échappées sur la départementale, les voitures pilent !", d: "Une dizaine de vaches divaguent sur la route départementale, risque de collision, l'éleveur n'est pas joignable." },
        { o: "Un cheval est tombé dans un fossé plein d'eau, il n'arrive pas à remonter.", d: "Cheval coincé dans un fossé boueux, épuisé, la propriétaire est sur place." },
        { o: "Mon chien est coincé dans un terrier, on l'entend gémir mais on n'arrive pas à le sortir.", d: "Chien de chasse coincé dans un terrier depuis 2 h, inaccessible à la main." }
      ] },
    { id: "ascenseur", l: "Personne bloquée dans un ascenseur", n: { VTU: 1 }, pr: 1, prof: { cat: "fire", w: 0.5, scene: [20, 40] }, fam: "materiel",
      syn: ["*ascenseur", "*bloqué dans l'ascenseur", "*coincés dans l'ascenseur", "cabine bloquée"],
      t: [
        { o: "On est bloqués dans l'ascenseur entre deux étages, on est trois dont une personne âgée qui panique.", d: "Ascenseur bloqué entre le 3e et le 4e étage, 3 occupants, le dépanneur de l'ascensoriste annonce 2 h de délai." },
        { o: "Ma fille est coincée seule dans l'ascenseur de l'immeuble, elle a 8 ans et elle pleure.", d: "Enfant seule bloquée dans la cabine, contact vocal par la porte, pas de blessure." }
      ] },
    { id: "feu_poubelle", l: "Feu de poubelle / conteneur", n: { FPT: 1 }, pr: 1, prof: { cat: "fire", w: 1.5, scene: [20, 35] }, fam: "feu",
      syn: ["*poubelle", "*conteneur", "*benne", "*feu de poubelle", "local poubelles"],
      t: [
        { o: "Il y a un conteneur à poubelles qui brûle au pied de l'immeuble, les flammes montent vers les balcons !", d: "Conteneur de 660 litres en feu contre la façade, les flammes lèchent le balcon du 1er étage." },
        { o: "Une benne à verre est en feu sur le parking du supermarché.", d: "Feu de benne isolée sur un parking, fumée noire, pas de menace pour les bâtiments." },
        { o: "Ça brûle dans le local poubelles de la résidence, il y a de la fumée dans le hall.", d: "Feu dans le local poubelles, fumée qui envahit le hall d'entrée, résidents qui descendent." }
      ] },
    // --- Missions dédiées aux véhicules, cellules et remorques Alertes Spéciales (débloquées UNIQUEMENT après achat) ---
    { id: "feu_foret_aerien", l: "Méga-feu de forêt / Appui aérien bombardier", n: { CCF: 2, VL: 1 }, pr: 3, prof: { cat: "fire", w: 0.75, scene: [45, 85] }, fam: "feu",
      requireAny: ["CANADAIR", "DASH", "HBE", "ABE"], moneyBonus: 2400,
      syn: ["*feu de forêt", "*massif forestier", "*bois en feu", "*hectares brûlent", "*canadair", "*dash", "*flammes en forêt"],
      t: [
        { o: "Un gros feu vient de partir dans le bois au-dessus du village, plusieurs hectares brûlent et le vent pousse les flammes !", d: "Feu de massif forestier en progression rapide sur 4 hectares, fumée visible à 10 km, risque de propagation vers les habitations (appui aérien bombardier d'eau requis)." },
        { o: "La forêt brûle près de la départementale, le feu saute la piste et les flammes font dix mètres de haut !", d: "Feu d'espace naturel de grande ampleur, front actif de 300 m, fort vent, largages aériens nécessaires." }
      ] },
    { id: "feu_foret_genie", l: "Feu de massif / Ouverture pare-feu & contre-feu", n: { CCF: 2, VL: 1 }, pr: 3, prof: { cat: "fire", w: 0.65, scene: [50, 95] }, fam: "feu",
      requireAny: ["COGEFFO", "CE_COGEFFO", "VFT", "TRACTO", "UFR", "CCFP", "CCFS13"], moneyBonus: 2000,
      syn: ["*pare-feu", "*contre-feu", "*lisière en feu", "*massif inaccessible", "*piste forestière", "*broussailles épaisses"],
      t: [
        { o: "Le feu progresse dans les pins au cœur du massif, les pistes sont trop broussailleuses pour les camions classiques !", d: "Incendie forestier en terrain difficile nécessitant ouverture de layon pare-feu, feu tactique, retardant ou CCF pénétrant/13000." },
        { o: "Les flammes approchent de la lisière du lotissement, il faut couper la végétation et traiter au retardant en urgence !", d: "Menace directe sur lisière boisée, déploiement génie feux de forêt, tracto-niveleur ou unité retardant requis." }
      ] },
    { id: "incident_aeroport_sslia", l: "Incident aéronef / Feu moteur sur piste (SSLIA)", n: { FPT: 1, VSAV: 2, SMUR: 1 }, sp: "brules", pr: 3, prof: { cat: "fire", w: 0.55, scene: [45, 90] }, pzc: "B01", fam: "feu",
      requireAny: ["VIM", "VIML", "MAH", "VLCM"], moneyBonus: 2600,
      syn: ["*piste d'atterrissage", "*moteur d'avion", "*kérosène", "*aéronef", "*aéroport", "*aérodrome", "*sslia", "*sortie de piste"],
      t: [
        { o: "Tour de contrôle aérodrome : un bimoteur vient de faire une sortie de piste avec départ de feu moteur et fuite de kérosène !", d: "Incident aéronautique sur piste avec incendie moteur et occupants à évacuer, moyens mousse SSLIA (VIM / VIML / MAH / VLCM) requis." },
        { o: "Alerte piste ! De la fumée épaisse sort du train d'atterrissage d'un avion de tourisme à l'arrêt, les passagers doivent évacuer !", d: "Feu de train et risque embrasement carburant avion sur tarmac, attaque mousse rapide et moyen d'accès en hauteur SSLIA nécessaires." }
      ] },
    { id: "feu_entrepot_hydro", l: "Feu d'entrepôt / Cuve d'hydrocarbures (Mousse GP)", n: { FPT: 2, EPA: 1, VL: 1 }, pr: 3, prof: { cat: "fire", w: 0.65, scene: [55, 100] }, fam: "feu",
      requireAny: ["CE_EMUL", "R_LC", "FPTGP", "CCGC", "CE_CI", "ROBOT_SP", "REX"], moneyBonus: 2200,
      syn: ["*entrepôt", "*hydrocarbures", "*cuve de fioul", "*dépôt carburant", "*hangar industriel", "*fumée toxique noire"],
      t: [
        { o: "Un entrepôt de stockage de carburant et solvants est en feu dans la zone industrielle, énorme panache noir !", d: "Feu d'entrepôt industriel avec cuves de gasoil et solvants, fort rayonnement thermique (CeEMUL, rLC, FPTGP, CCGC ou Robot requis)." },
        { o: "Une cuve de fioul a pris feu derrière le dépôt logistique, on entend des explosions !", d: "Incendie de cuve d'hydrocarbures de 15 000 L dans une zone artisanale, risque de boil-over et attaque mousse grande puissance." }
      ] },
    { id: "feu_tunnel_parking", l: "Incendie en tunnel / Parking souterrain enfumé", n: { FPT: 2, VSAV: 1, VL: 1 }, pr: 3, prof: { cat: "fire", w: 0.6, scene: [50, 95] }, fam: "feu",
      requireAny: ["ROBOT_SP", "REX", "R_VEN", "VELD", "CE_ELD", "VARE", "CE_REV"], moneyBonus: 2000,
      syn: ["*parking souterrain en feu", "*tunnel enfumé", "*sous-sol en feu", "*fumée noire opaque", "*désenfumage", "*sous-sol"],
      t: [
        { o: "Plusieurs voitures brûlent au niveau -2 du parking souterrain, la fumée noire empêche toute visibilité !", d: "Feu de véhicules en sous-sol profond avec chaleur intense et fumées opaques, ventilation grand débit, ARI longue durée ou robot d'extinction requis." },
        { o: "Un utilitaire est en feu dans le tunnel routier, tout le tube est saturé de fumée toxique !", d: "Incendie en milieu confiné souterrain, reconnaissance longue durée (VELD/CeELD), désenfumage (rVEN/VARE) ou robot Colossus/REX nécessaires." }
      ] },
    { id: "sauvetage_grande_hauteur", l: "Sauvetage complexe grande hauteur / Toiture (> 25 m)", n: { FPT: 1, VSAV: 1 }, sp: "trauma", pr: 3, prof: { cat: "fire", w: 0.6, scene: [40, 80] }, pzc: "T01", fam: "medical",
      requireAny: ["BEA", "VIMP"], moneyBonus: 1800,
      syn: ["*grande hauteur", "*bras élévateur", "*nacelle bloquée", "*toit d'immeuble", "*silo", "*château d'eau"],
      t: [
        { o: "Un technicien s'est blessé en haut d'une toiture industrielle à 30 mètres de haut, l'accès par l'intérieur est condamné !", d: "Victime immobilisée sur une toiture élevée inaccessible par échelle standard, Bras Élévateur Articulé 32 m (BEA) ou VIMP requis." },
        { o: "Une nacelle de nettoyage de façade est bloquée en travers au 9e étage d'une tour, deux ouvriers sont paniqués !", d: "Personnes suspendues en grande hauteur à plus de 28 m, évacuation technique par BEA ou équipe cordiste VIMP nécessaire." }
      ] },
    { id: "fuite_chimique_nrbc", l: "Accident chimique / Fuite produit toxique (NRBC)", n: { FPT: 1, GAZ: 1, FDO: 1, VSAV: 1 }, sp: "urgences", pr: 3, prof: { cat: "fire", w: 0.6, scene: [45, 90] }, pzc: "U01", fam: "gaz",
      requireAny: ["CMIC", "CE_RCH", "VIRT", "VDIP"], moneyBonus: 2200,
      syn: ["*produit chimique", "*acide", "*chlore", "*nuage toxique", "*citerne percée", "*ammoniac"],
      t: [
        { o: "Un camion-citerne d'acide s'est percé sur le quai de déchargement, un nuage jaune pique les yeux !", d: "Fuite d'acide chlorhydrique sur citerne industrielle, deux salariés incommodés par les vapeurs (CMIC / CeRCH / VIRT / VDIP requis)." },
        { o: "Il y a une fuite de chlore dans le local technique de la piscine municipale, des gens toussent et sortent en courant !", d: "Dégagement de chlore gazeux dans un établissement recevant du public, détection et colmatage NRBC requis." }
      ] },
    { id: "alerte_radiologique", l: "Incident radiologique / Colis source radioactive (RAD)", n: { FPT: 1, FDO: 2, VSAV: 1 }, pr: 3, prof: { cat: "fire", w: 0.45, scene: [55, 100] }, fam: "gaz",
      requireAny: ["CE_RAD", "VIRT", "VDIP"], moneyBonus: 2500,
      syn: ["*radioactif", "*radiologique", "*trèfle radioactif", "*source radioactive", "*gammagraphe", "*dosimètre"],
      t: [
        { o: "Un colis marqué d'un trèfle radioactif s'est éventré en tombant d'un camion de transport médical sur le quai !", d: "Suspicion de rupture de confinement d'une source radiologique industrielle/médicale, zonage réflexe et dosimétrie CeRAD / VIRT / VDIP requis." },
        { o: "Le portique de détection radiologique du centre de tri vient de sonner sur une benne métallique !", d: "Alerte radiologique confirmée sur site industriel, levée de doute spectrométrique et cellule CeRAD / VDIP nécessaires." }
      ] },
    { id: "pollution_hydrocarbures_riviere", l: "Pollution rivière / Bassin par hydrocarbures (CeLP)", n: { VTU: 1, FDO: 1 }, pr: 2, prof: { cat: "fire", w: 0.6, scene: [45, 85] }, fam: "eau",
      requireAny: ["CE_LP"], moneyBonus: 1700,
      syn: ["*pollution rivière", "*fioul dans la rivière", "*barrage flottant", "*nappe de gasoil", "*cours d'eau pollué"],
      t: [
        { o: "Une cuve de gasoil s'est vidée dans le fossé et une grosse nappe irisée s'écoule dans la rivière !", d: "Pollution aux hydrocarbures en cours d'eau nécessitant pose de barrages flottants absorbants et écrémage (CeLP)." },
        { o: "Il y a des centaines de litres d'huile industrielle qui flottent sur le bassin du port fluvial !", d: "Déversement polluant sur plan d'eau, confinement rapide par cellule anti-pollution CeLP requis." }
      ] },
    { id: "inondation_pompage", l: "Inondation lourde / Parking souterrain noyé (Pompage)", n: { VTU: 1 }, pr: 2, prof: { cat: "fire", w: 0.75, scene: [40, 80] }, fam: "eau",
      requireAny: ["MPR", "VPL", "VSN", "EMB", "CE_EMB"], moneyBonus: 1600,
      syn: ["*parking souterrain", "*sous-sol noyé", "*inondation majeure", "*quartier inondé", "*eau jusqu'aux genoux", "*pompage"],
      t: [
        { o: "Le parking souterrain de la résidence est complètement noyé sous plus d'un mètre d'eau après l'orage !", d: "Submersion d'un parking souterrain de 60 places, 1,20 m d'eau, coffrets électriques menacés (MPR / VPL / EMB requis)." },
        { o: "La rivière a débordé dans toute la rue basse, plusieurs maisons sont encerclées par l'eau !", d: "Crue soudaine isolant un quartier résidentiel, besoin d'épuisement lourd et d'embarcations de sauvetage (MPR / VSN / EMB / CeEMB)." }
      ] },
    { id: "alimentation_hydraulique_rurale", l: "Feu de ferme isolée sans borne incendie (Alimentation)", n: { FPT: 2, VL: 1 }, pr: 3, prof: { cat: "fire", w: 0.65, scene: [50, 95] }, fam: "feu",
      requireAny: ["DA", "FDGP", "CE_DEV", "CCGC", "CE_CI", "CCFS13", "MPR"], moneyBonus: 1900,
      syn: ["*sans borne incendie", "*ferme isolée", "*hangar agricole en feu", "*point d'eau éloigné", "*alimentation en eau"],
      t: [
        { o: "Un énorme bâtiment agricole brûle en pleine campagne, il n'y a aucune borne incendie à moins d'un kilomètre !", d: "Feu de ferme isolée hors réseau hydrant, établissement grande longueur (DA / FDGP / CeDEV) ou porteur grande capacité (CCGC / CeCI / CCFS 13000) indispensable." },
        { o: "Un stockage de 300 bottes de paille est embrasé au bout du hameau, la réserve incendie est presque vide !", d: "Sinistre rural très consommateur d'eau, alimentation hydraulique continue requise." }
      ] },
    { id: "effondrement_usar", l: "Effondrement lourd / Recherche victimes ensevelies (USAR)", n: { FPT: 1, VSAV: 2, SMUR: 1 }, sp: "trauma", pr: 3, prof: { cat: "fire", w: 0.55, scene: [60, 110] }, pzc: "T01", fam: "feu",
      requireAny: ["FSD", "CE_SD", "VEC", "DRONE"], moneyBonus: 2400,
      syn: ["*effondrement lourd", "*dalle béton", "*décombres", "*usar", "*sauvetage déblaiement", "*étaiement"],
      t: [
        { o: "La dalle béton du chantier vient de s'effondrer sur le rez-de-chaussée, on entend deux ouvriers appeler sous les gravats !", d: "Effondrement structurel lourd avec victimes coincées sous béton, étaiement USAR (FSD / CeSD), équipe cynotechnique (VEC) ou drone thermique requis." },
        { o: "Un pignon d'immeuble ancien s'est écroulé dans la cour intérieure, plusieurs habitants ne répondent pas !", d: "Sinistre d'effondrement urbain majeur nécessitant découpe béton, sondage et recherche de victimes sous décombres." }
      ] },
    { id: "desincarceration_poids_lourd", l: "Accident poids lourd / Désincarcération lourde (SR Lourd / Grue)", n: { VSAV: 2, FPT: 1, SMUR: 1, FDO: 1, DEP: 1, DEP_PL: 1, GRUE: 1 }, sp: "trauma", pr: 3, prof: { cat: "fire", w: 0.65, scene: [45, 90] }, pzc: "T01", fam: "avp",
      requireAny: ["VSRS", "VSRL", "CE_SR", "R_SR", "CCRMSR", "VBAL", "DEV_BAL"], moneyBonus: 1900,
      syn: ["*poids lourd couché", "*semi-remorque", "*cabine écrasée", "*désincarcération lourde", "*carambolage camion"],
      t: [
        { o: "Un semi-remorque s'est couché en travers de la nationale sur une camionnette, les deux conducteurs sont incarcérés !", d: "Accident poids lourd grave avec cabine écrasée nécessitant vérins lourds, levage (VSRS / CeSR / rSR) et balisage d'axe (VBAL / DEV BAL)." },
        { o: "Un camion-benne a percuté une pile de pont sur la voie rapide, le chauffeur est bloqué dans la cabine déformée !", d: "Désincarcération lourde sur axe rapide avec sécurisation lumineuse et moyens SR renforcés." }
      ] },
    { id: "secours_voie_ferree_lorry", l: "Secours sur voie ferrée isolée / Tunnel SNCF (Lorry)", n: { VSAV: 1, FDO: 1 }, sp: "trauma", pr: 3, prof: { cat: "fire", w: 0.55, scene: [40, 80] }, pzc: "T02", fam: "avp",
      requireAny: ["LORRY"], moneyBonus: 1800,
      syn: ["*voie ferrée isolée", "*tunnel ferroviaire", "*cheminot blessé", "*train arrêté en pleine voie", "*lorry"],
      t: [
        { o: "Régulation SNCF : un agent de maintenance s'est gravement blessé sur les voies à 2 km de tout accès routier !", d: "Victime immobilisée en pleine voie ferrée inaccessible par route, engagement Lorry ferroviaire SDIS requis après coupure trafic." },
        { o: "Un voyageur fait une détresse médicale dans une rame TER arrêtée au milieu d'un tunnel ferroviaire !", d: "Intervention sanitaire difficile sur emprise ferroviaire nécessitant acheminement matériel et évacuation par Lorry." }
      ] },
    { id: "risque_animalier_veto", l: "Animal dangereux / Bétail blessé sur voie publique (VRAN/VLRV)", n: { FDO: 1 }, pr: 2, prof: { cat: "fire", w: 0.7, scene: [30, 60] }, fam: "route",
      requireAny: ["VRAN", "VLRV"], moneyBonus: 1400,
      syn: ["*taureau", "*cheval blessé", "*vache dans le fossé", "*serpent", "*animal exotique", "*sanglier blessé", "*vétérinaire"],
      t: [
        { o: "Un cheval s'est coincé dans un fossé profond le long de la route, il est blessé et très agité !", d: "Animal de grand gabarit en détresse nécessitant sanglage technique (VRAN) et prise en charge vétérinaire (VLRV)." },
        { o: "Un taureau échappé d'un pré charge les voitures sur la départementale, tout le monde reste enfermé !", d: "Risque animalier majeur sur voie publique, contention sécurisée ou télé-anesthésie par VRAN / VLRV requise." },
        { o: "On vient de trouver un gros serpent exotique dans le local technique de la résidence !", d: "Capture sécurisée de Nouvel Animal de Compagnie (NAC) par équipe spécialisée Risques Animaliers." }
      ] },
    { id: "secours_montagne_hors_piste", l: "Secours randonneur hors-piste / Zone blanche sans réseau", n: { VSAV: 1 }, sp: "trauma", pr: 2, prof: { cat: "fire", w: 0.65, scene: [40, 80] }, pzc: "T02", fam: "medical",
      requireAny: ["ULS", "VLTT_SP", "VQUAD_GN", "VQUAD_PN", "VSAT", "R_SAT", "DRONE"], moneyBonus: 1700,
      syn: ["*randonneur blessé", "*sentier escarpé", "*zone blanche", "*sans réseau", "*hors-piste", "*quad", "*massif isolé"],
      t: [
        { o: "Un randonneur s'est cassé la jambe sur un sentier escarpé en plein massif forestier, il n'y a quasiment aucun réseau !", d: "Secours en secteur isolé hors-piste et zone blanche radio : ULS / Quad PGHM-CRS / VLTT SP / Drone ou liaison satellite (VSAT / rSAT) requis." },
        { o: "Un coureur de trail est porté manquant depuis 2 h sur les crêtes par mauvais temps !", d: "Recherche rapide en terrain accidenté nécessitant engins tout-terrain légers, drone thermique et couverture transmissions." }
      ] },
    { id: "accident_bus_novi", l: "Collision car scolaire / Multi-victimes (Plan NOVI / PMA)", n: { VSAV: 3, FPTSR: 1, SMUR: 1, FDO: 1, DEP: 2, DEP_PL: 1, GRUE: 1 }, sp: "trauma", pr: 3, prof: { cat: "amb", w: 0.55, scene: [50, 95] }, pzc: "T01", fam: "avp",
      requireAny: ["PMA_BUS", "PLSSE", "VSSE", "VNOVI", "CE_NOVI", "R_SSE", "AR"], moneyBonus: 2600,
      syn: ["*car scolaire", "*autocar renversé", "*bus dans le fossé", "*plusieurs blessés dans le bus", "*novi", "*plan blanc"],
      t: [
        { o: "Un car scolaire vient de se coucher dans le fossé après un choc avec un camion, il y a plein de blessés à l'intérieur !", d: "Collision poids lourd contre autocar avec de nombreuses victimes à extraire et trier (Bus PMA / PLSSE / VSSE / V-NOVI / CeNOVI / rSSE / AR requis)." },
        { o: "Un car de tourisme s'est renversé au rond-point, une vingtaine de passagers sont blessés sur le bas-côté !", d: "Sinistre routier à nombreuses victimes nécessitant déploiement d'un Poste Médical Avancé et lots sanitaires NOVI." }
      ] },
    { id: "detresse_medicale_sssm", l: "Détresse grave en secteur isolé (Relais SSSM / AR)", n: { VSAV: 1 }, sp: "urgences", pr: 3, prof: { cat: "amb", w: 0.7, scene: [30, 55] }, pzc: "U01", fam: "medical",
      requireAny: ["VLI", "VRM", "PSE", "AR"], moneyBonus: 1400,
      syn: ["*douleur thoracique isolée", "*infirmier pompier", "*choc allergique sévère", "*médicalisation rapide"],
      t: [
        { o: "Mon mari fait un gros choc allergique après une piqûre en pleine campagne, sa gorge gonfle et il étouffe !", d: "Choc anaphylactique sévère loin du CHU, médicalisation rapide par VLI / VRM SSSM, PSE ou Ambulance de Réanimation (AR) requise." },
        { o: "Un agriculteur s'est écrasé le thorax sous un outil, il est conscient mais en grande détresse respiratoire !", d: "Traumatisme grave en secteur rural nécessitant prise en charge médicalisée rapide avant évacuation." }
      ] },
    { id: "transport_sanitaire_vsl", l: "Transport sanitaire assis / Consultation programmée (VSL)", n: {}, sp: "urgences", pr: 1, prof: { cat: "tp", w: 0.85, scene: [12, 22] }, pzc: "U04", fam: "medical",
      requireAny: ["VSL"], moneyBonus: 900,
      syn: ["*transport assis", "*vsl", "*dialyse", "*radiothérapie", "*consultation assise"],
      t: [
        { o: "Bonjour, c'est le secrétariat de dialyse : nous avons un patient autonome à transporter assis en VSL vers le centre hospitalier.", d: "Transport sanitaire assis programmé (dialyse / consultation spécialisée), véhicule VSL dédié." },
        { o: "Bonjour, ma mère sort de consultation et peut voyager assise, il nous faudrait un VSL pour son retour.", d: "Transport sanitaire léger assis sans nécessité de brancardage ni surveillance lourde." }
      ] },
    { id: "grand_sinistre_logistique", l: "Sinistre de longue durée / Relève & Soutien logistique", n: { FPT: 2, VSAV: 1 }, pr: 2, prof: { cat: "fire", w: 0.6, scene: [55, 100] }, fam: "feu",
      requireAny: ["CLOG", "VLOG", "CE_LOG", "VTP", "VSI", "VAT", "R_ATELIER", "VPCE", "VPCEG", "VTMR", "CE_PC", "VLCC", "VLCG", "VSAT", "R_SAT"], moneyBonus: 1800,
      syn: ["*sinistre longue durée", "*relève équipages", "*soutien logistique", "*incendie de chantier", "*zone artisanale"],
      t: [
        { o: "Un incendie ravage trois hangars dans la zone artisanale depuis déjà une heure, l'opération va durer toute la nuit !", d: "Sinistre de longue durée mobilisant de nombreux équipages : soutien logistique, commandement, relève personnels ou atelier requis." },
        { o: "Un vaste feu de stockage de bois et palettes mobilise plusieurs casernes, il faut assurer la relève et le ravitaillement !", d: "Chantier incendie prolongé nécessitant PC mobile (CePC / VLCC / VLCG / VSAT), soutien logistique (CLOG / VLOG / CeLOG / VTMR / VSI / VTP) ou atelier (VAT / rATELIER)." }
      ] },
    { id: "feu_rural_isole", l: "Feu de bâtiment agricole / Hameau rural", n: { FPT: 1, VSAV: 1 }, pr: 2, prof: { cat: "fire", w: 0.75, scene: [35, 70] }, fam: "feu",
      requireAny: ["CCRL", "CCRM", "CCRMSR", "CCFL", "CCFM", "CCFU", "VPI", "PSE"], moneyBonus: 1300,
      syn: ["*feu de grange", "*hameau rural", "*petite route", "*hangar à foin", "*feu de tracteur"],
      t: [
        { o: "Un tracteur et son tas de paille brûlent au fond d'un chemin étroit du hameau, ça menace la grange !", d: "Incendie en secteur rural à accès étroit, engin rural polyvalent (CCRL / CCRM / CCFU / CCFL / CCFM / VPI / PSE) parfaitement adapté." },
        { o: "Un feu de haie et d'abri de jardin se propage vers une maison isolée au bord du bois !", d: "Feu péri-forestier mixte nécessitant une attaque rapide polyvalente urbain/végétation." }
      ] },
    { id: "emeute_prison", l: "Incident grave / Mutinerie en milieu pénitentiaire (ERIS)", n: { FDO: 2, VSAV: 1 }, sp: "trauma", pr: 3, fdo: true, prof: { cat: "fdo", w: 0.55, scene: [35, 70] }, pzc: "T02", fam: "police",
      requireAny: ["ERIS", "TP_PEN"], moneyBonus: 2400,
      syn: ["*mutinerie", "*émeute en prison", "*détenus barricadés", "*maison d'arrêt", "*centre pénitentiaire", "*surveillant blessé"],
      t: [
        { o: "Ici le poste de contrôle pénitentiaire : une vingtaine de détenus refusent de regagner leurs cellules et ont barricadé la cour !", d: "Mutinerie en cours dans un quartier de détention, un surveillant légèrement blessé, renfort pénitentiaire ERIS / TP PEN requis." },
        { o: "Alerte sécurité établissement pénitentiaire : début d'émeute et feu de matelas dans l'aile B !", d: "Troubles graves en détention, plusieurs détenus hostiles, intervention ERIS et sécurisation de transfert requises." }
      ] },
    { id: "operation_tactique_fdo", l: "Individus armés retranchés / Opération tactique blindée", n: { FDO: 2, VSAV: 1 }, sp: "trauma", pr: 3, fdo: true, prof: { cat: "fdo", w: 0.6, scene: [45, 90] }, pzc: "T01", fam: "police",
      requireAny: ["BAC", "PVP", "VAAT", "VBC", "VA_INT", "VCT", "CG", "CO", "CU"], moneyBonus: 2200,
      syn: ["*braquage armé", "*individus armés retranchés", "*tirs sur la police", "*opération tactique", "*blindé"],
      t: [
        { o: "Trois individus cagoulés et armés de fusils viennent de se retrancher dans un entrepôt après un braquage qui a mal tourné !", d: "Opération tactique à haut risque avec auteurs armés, appui blindé (PVP / VAAT / VBC), BAC, armurerie (VA INT) ou commandement FDO (VCT / CO / CG / CU) requis." },
        { o: "Des coups de feu ont éclaté sur le parking de la zone commerciale, des hommes armés tiennent le hall !", d: "Intervention policière sensible sous menace armée, déploiement tactique et coordination FDO immédiate." }
      ] },
    { id: "maintien_ordre_barrage", l: "Manifestation tendue / Barriérage d'axe (CRS / GM)", n: { FDO: 2, VSAV: 1 }, pr: 3, fdo: true, prof: { cat: "fdo", w: 0.6, scene: [40, 85] }, fam: "police",
      requireAny: ["VR", "R_BP", "VSA"], moneyBonus: 1800,
      syn: ["*cortège sauvage", "*barriérage", "*manifestation tendue", "*blocage préfecture", "*crs"],
      t: [
        { o: "Un cortège non déclaré de 150 manifestants très agités remonte l'avenue vers la mairie avec des fumigènes !", d: "Trouble à l'ordre public nécessitant fermeture d'axe (rBP), reconnaissance CRS (VR) et soutien maintien de l'ordre (VSA)." },
        { o: "Des groupes hostiles tentent de forcer le barrage devant le bâtiment public, il faut verrouiller la rue !", d: "Déploiement de barrières anti-émeute et unités mobiles CRS requis pour contenir le rassemblement." }
      ] },
    { id: "enquete_subaquatique_fdo", l: "Recherche d'indice / Arme jetée dans un cours d'eau (VIS)", n: { FDO: 1 }, pr: 2, fdo: true, prof: { cat: "fdo", w: 0.55, scene: [35, 70] }, fam: "police",
      requireAny: ["VIS"], moneyBonus: 1600,
      syn: ["*arme jetée à l'eau", "*plongeurs police", "*enquête subaquatique", "*objet jeté dans le canal", "*voiture immergée"],
      t: [
        { o: "Des témoins ont vu le suspect d'une agression jeter une arme et un sac dans le canal depuis le pont !", d: "Recherche judiciaire en milieu aquatique, plongeurs enquêteurs VIS requis pour saisir les pièces à conviction." },
        { o: "Une voiture volée a été repérée immergée dans l'étang, le parquet demande une inspection subaquatique !", d: "Investigation judiciaire sous-marine par équipe spécialisée VIS." }
      ] },
    { id: "colis_explosif_fdo", l: "Sac suspect en gare / Intervention déminage FDO (VID)", n: { FDO: 2 }, pr: 3, fdo: true, prof: { cat: "fdo", w: 0.55, scene: [40, 80] }, fam: "police",
      requireAny: ["VID"], moneyBonus: 1900,
      syn: ["*sac suspect en gare", "*valise suspecte", "*déminage police", "*alerte colis", "*menace explosive"],
      t: [
        { o: "Sécurité SNCF : une mallette métallique cadenassée a été abandonnée devant les consignes, un bruit de tic-tac a été signalé !", d: "Colis hautement suspect en zone fréquentée, évacuation périmètre et intervention du Véhicule d'Intervention Déminage FDO (VID) requises." },
        { o: "Un colis anonyme avec poudre et fils apparents a été livré à l'accueil du bâtiment administratif !", d: "Levée de doute pyrotechnique urgente par unité de déminage FDO (VID)." }
      ] },
    { id: "patrouille_zone_pietonne", l: "Trouble & vol à la tire en parc / centre piéton", n: { FDO: 1 }, pr: 2, fdo: true, prof: { cat: "fdo", w: 0.75, scene: [25, 50] }, fam: "police",
      requireAny: ["TT_GN", "TT_PN", "TC_PN", "TV_PN", "TM_PN", "UTIL_GN", "VLTT_PN"], moneyBonus: 1200,
      syn: ["*vol à la tire", "*centre piéton", "*parc municipal", "*pickpocket", "*ruelle piétonne", "*promenade"],
      t: [
        { o: "Un pickpocket vient de voler plusieurs sacs sur le marché piéton et s'enfuit à pied à travers le parc !", d: "Délit en zone piétonne/parc exigeant une grande mobilité (patrouilles vélo TT_PN/TT_GN, moto TM_PN ou équipages PN/GN)." },
        { o: "Un groupe sème le trouble et importune les familles le long de la promenade interdite aux voitures !", d: "Sécurisation et contrôle en secteur piéton ou péri-urbain par patrouilles Police / Gendarmerie." }
      ] },
    { id: "crue_pompage_extreme", l: "Crue majeure & Tunnel noyé / Pompage exhaure 6 000 L/m (VEX)", n: { VTU: 1, EAU: 1 }, pr: 3, prof: { cat: "fire", w: 0.55, scene: [60, 130] }, fam: "eau",
      requireAny: ["VEX", "V_POMP_GD", "AEROGLISSEUR"], moneyBonus: 2300,
      syn: ["*exhaure", "*aéroglisseur", "*crue extrême", "*sous-sol submergé", "*marais inondé"],
      t: [
        { o: "La trémie souterraine est noyée sous trois mètres d'eau boueuse avec des voitures submergées !", d: "Crue majeure exigeant Véhicule d'Exhaure très grand débit (VEX 6 000 L/min) ou Aéroglisseur pour reconnaître la zone inondée." },
        { o: "Le marais a submergé tout le hameau, les barques touchent les clôtures sous 40 cm d'eau !", d: "Extraction et pompage lourd en zone peu profonde / inondée par Aéroglisseur ou VEX." }
      ] },
    { id: "secours_neige_chenille", l: "Blizzard / Naufragés isolés en neige ou marais (VCH / Aéroglisseur)", n: { VSAVHR: 1, FDO: 1 }, sp: "urgences", pr: 3, prof: { cat: "fire", w: 0.45, scene: [45, 90] }, pzc: "U02", fam: "eau",
      requireAny: ["VCH", "AEROGLISSEUR"], moneyBonus: 2100,
      syn: ["*chenillé", "*congères", "*enlisé marais", "*vasière", "*marée basse bloqué"],
      t: [
        { o: "Une famille est bloquée dans sa voiture ensevelie par les congères sur le plateau isolé, aucune ambulance ne passe !", d: "Accès impossible aux engins à roues : Véhicule Chenillé Tout-Terrain (VCH) ou Aéroglisseur indispensable pour rejoindre et extraire les victimes." },
        { o: "Deux pêcheurs à pied se sont enlisés dans les vasières à marée montante loin de la cale !", d: "Extraction critique sur vasière / zone boueuse par Aéroglisseur ou VCH." }
      ] },
    { id: "incendie_igh_42m", l: "Incendie Immeuble de Grande Hauteur (> 35 m · EPA 42m)", n: { FPT: 2, VSAV: 2, SMUR: 1, VL: 1 }, sp: "brules", pr: 3, prof: { cat: "fire", w: 0.45, scene: [80, 160] }, pzc: "U03", fam: "feu",
      requireAny: ["EPA_42"], moneyBonus: 2700,
      syn: ["*igh", "*tour en feu", "*12e étage", "*epa 42", "*gratte-ciel", "*grande hauteur 40m"],
      t: [
        { o: "Un violent incendie vient d'éclater au 13e étage de la tour résidentielle, plusieurs personnes crient à la fenêtre !", d: "Feu d'Immeuble de Grande Hauteur hors de portée des échelles 30 m : Échelle Pivotante Automatique 42 m (EPA 42) impérative." },
        { o: "Fumées noires au 11e étage de la tour de bureaux, des occupants sont réfugiés sur le balcon de façade !", d: "Sauvetage et attaque incendie en très grande hauteur par EPA 42m." }
      ] },
    { id: "commandement_mega_fdf", l: "Méga-Feu de Forêt multi-groupes / PC Colonne & Transmissions", n: { CCF: 2, CCFS: 1, VL: 1 }, pr: 3, prof: { cat: "fire", w: 0.45, scene: [80, 160] }, fam: "feu",
      requireAny: ["PCC_FDF", "VCOM", "BERCE_CARB"], moneyBonus: 2500,
      syn: ["*pc colonne", "*méga-feu", "*zone blanche forêt", "*relais radio", "*coordination fdf"],
      t: [
        { o: "Le feu de forêt s'étend sur trois secteurs en zone blanche radio, les groupes de CCF n'ont plus de coordination directe !", d: "Engagement d'un Poste de Commandement de Colonne FDF (PCC FDF) et du Véhicule Transmissions Tactiques (VCOM) pour rétablir les communications." },
        { o: "Quatre groupes d'intervention convergent sur le massif en flammes, il faut activer un PC de colonne FDF avancé !", d: "Direction tactique inter-groupes sur méga-feu forestier." }
      ] },
    { id: "deblaiement_eboulement_lourd", l: "Éboulement rocheux / Ensevelissement lourd (Pelleteuse USAR)", n: { VSR: 1, VSAV: 1, GRUE: 1, FDO: 1 }, sp: "trauma", pr: 3, prof: { cat: "fire", w: 0.45, scene: [60, 120] }, pzc: "T01", fam: "feu",
      requireAny: ["PELLE_SD"], moneyBonus: 2400,
      syn: ["*éboulement", "*falaise éboulée", "*pelleteuse", "*glissement de terrain", "*tranchée effondrée"],
      t: [
        { o: "Un pan de talus et des tonnes de rochers se sont éboulés sur une maison et la route, un engin de chantier est enseveli !", d: "Glissement de terrain majeur nécessitant dégagement mécanique lourd par Pelleteuse Sauvetage-Déblaiement USAR (PELLE SD) et Grue." },
        { o: "Une tranchée profonde s'est effondrée sur le chantier avec des tonnes de terre à évacuer d'urgence !", d: "Déblaiement sécurisé et recherche de victime par PELLE SD et secours routier." }
      ] },
    { id: "afflux_sang_plan_blanc", l: "Plan Blanc / Polytraumatisés · Chirurgie Mobile & Sang (UMM / EFS)", n: { SMUR: 1, VSAV: 2, PCM: 1 }, sp: "trauma", pr: 3, prof: { cat: "amb", w: 0.45, scene: [45, 95] }, pzc: "T01", fam: "medical",
      requireAny: ["UMM", "V_EFS"], moneyBonus: 2600,
      syn: ["*poches de sang", "*transfusion urgence", "*efs", "*chirurgie mobile", "*umm", "*hémorragie massive"],
      t: [
        { o: "Hôpital / SAMU 15 : plusieurs polytraumatisés en choc hémorragique saturant le déchocage, besoin urgent de sang O- et poste chirurgical avancé !", d: "Plan Blanc activé : acheminement prioritaire de culots sanguins par Véhicule EFS (V_EFS) et déploiement de l'Unité Médicale Mobile (UMM)." },
        { o: "Collision grave en zone isolée : l'évacuation prendra trop de temps sans réanimation chirurgicale avancée sur site et dotation sang EFS !", d: "Stabilisation damage control et transfusion préhospitalière par UMM / V_EFS." }
      ] },
    { id: "emeute_barricades_lourdes", l: "Émeute urbaine grave / Barricades lourdes (Centaure / Canon à Eau)", n: { FDO: 2, VSAV: 1 }, sp: "trauma", pr: 3, fdo: true, prof: { cat: "fdo", w: 0.45, scene: [55, 110] }, pzc: "T02", fam: "police",
      requireAny: ["CENTAURE", "CANON_EAU", "POL_EQUESTRE"], moneyBonus: 2500,
      syn: ["*centaure", "*barricade lourde", "*canon à eau", "*police montée", "*émeute violente"],
      t: [
        { o: "Des dizaines de fauteurs de troubles ont érigé des barricades enflammées avec des bennes et tirent des mortiers d'artifice sur les patrouilles !", d: "Rétablissement de l'ordre critique : blindé Centaure Gendarmerie pour dégager les barricades, Canon à Eau PN ou Brigade Équestre pour sécuriser les abords." },
        { o: "Une foule hostile déborde le dispositif autour du parc des expositions et saccage les véhicules !", d: "Engagement de moyens lourds maintien de l'ordre (CENTAURE / CANON EAU / POL ÉQUESTRE)." }
      ] },
    { id: "assistance_navire_haute_mer", l: "Navire en avarie moteur au large / Sauvetage hauturier (Abeille / Caïman)", n: { ABEILLE: 1, SNSM: 1, GMAR: 1, VSAV: 1 }, sp: "urgences", pr: 3, prof: { cat: "fire", w: 0.45, scene: [65, 130] }, pzc: "U02", fam: "mer_police", coastalOnly: true, mer: true,
      requireAny: ["CAIMAN_MN", "AVION_RECON"], moneyBonus: 3000,
      syn: ["*cargo en dérive", "*remorqueur abeille", "*caïman", "*surmar", "*haute mer", "*voie d'eau cargo"],
      t: [
        { o: "CROSS Jobourg : un cargo en panne totale de propulsion dérive dangereusement vers les hauts-fonds avec 18 marins à bord !", d: "Opération hauturière majeure : remorquage lourd par Remorqueur Abeille, hélitreuillage Caïman Marine Nationale NH90 et repérage aérien Surmar (AVION RECON)." },
        { o: "Balise EPIRB déclenchée au grand large dans une mer formée : le canot signale une voie d'eau et un marin blessé !", d: "Recherche hauturière par Avion Surmar et hélitreuillage tout-temps par Caïman MN / assistance Abeille." }
      ] },
    { id: "crash_aeroport_panther", l: "Feu d'avion long-courrier / Attaque mousse lourde (VMA Panther)", n: { VMA: 1, FPT: 1, VSAV: 2, SMUR: 1 }, sp: "brules", pr: 3, prof: { cat: "fire", w: 0.45, scene: [60, 120] }, pzc: "B01", fam: "feu",
      requireAny: ["VMA"], moneyBonus: 2800,
      syn: ["*panther", "*vma", "*mousse aéroportuaire", "*long-courrier", "*réservoir kérosène"],
      t: [
        { o: "Tour de contrôle : feu intense sous l'aile d'un gros porteur en fin de piste avec fuite de kérosène, attaque mousse lourde Panther demandée !", d: "Déploiement prioritaire VMA Panther 12 000 L pour refroidir et noyer la nappe de kérosène sous mousse haut foisonnement." },
        { o: "Dépôt de kérosène aéroportuaire en flammes à côté du terminal fret : engin VMA Panther requis d'urgence !", d: "Attaque au canon de toit Panther VMA 12 000 L et évacuation périmètre." }
      ] },
    { id: "avalanche_chenillette_montagne", l: "Avalanche / Village isolé sous la neige (CHENILLETTE)", n: { CHENILLETTE: 1, VSAVHR: 1, GRIMP: 1 }, sp: "urgences", pr: 3, prof: { cat: "fire", w: 0.45, scene: [55, 115] }, pzc: "U02", fam: "eau",
      requireAny: ["CHENILLETTE"], moneyBonus: 2500,
      syn: ["*avalanche", "*chenillette", "*col bloqué", "*enseveli sous la neige", "*piste enneigée"],
      t: [
        { o: "Une coulée de neige a coupé l'accès au hameau d'altitude et emporté deux randonneurs sur la piste forestière !", d: "Progression impossible aux véhicules à roues : engagement Chenillette Haute Montagne SDIS pour recherche avalanche et évacuation." },
        { o: "Tempête de neige majeure : un autocar est bloqué par 1,50 m de congères avec un patient cardiaque à bord !", d: "Projection Chenillette SDIS et mise à l'abri des victimes." }
      ] },
    { id: "decontamination_hopital_umdh", l: "Afflux contaminés NRBC / Décontamination hospitalière (UMDH)", n: { UMDH: 1, FPT: 1, SMUR: 1, VSAV: 2 }, sp: "urgences", pr: 3, prof: { cat: "fire", w: 0.45, scene: [65, 130] }, pzc: "U03", fam: "feu",
      requireAny: ["UMDH"], moneyBonus: 2700,
      syn: ["*umdh", "*décontamination hospitalière", "*nuage chimique hôpital", "*sas nrbc"],
      t: [
        { o: "Plan Blanc NRBC : une quinzaine de personnes contaminées par aérosol toxique se présentent aux urgences sans décontamination !", d: "Déploiement immédiat de l'Unité Mobile de Décontamination Hospitalière (UMDH) devant le SAU pour doucher et trier les victimes." },
        { o: "Accident chimique en zone industrielle : l'hôpital demande l'UMDH pour décontaminer en chaîne les blessés avant admission !", d: "Sas décontamination UMDH et appui CMIC / SMUR." }
      ] },
    { id: "evasan_aerienne_longue_distance", l: "Évacuation sanitaire aérienne inter-CHU (AVION EVASAN)", n: { AVION_EVASAN: 1, SMUR: 1 }, sp: "cardio", pr: 3, prof: { cat: "amb", w: 0.45, scene: [45, 95] }, pzc: "U01", fam: "medical",
      requireAny: ["AVION_EVASAN"], moneyBonus: 3200,
      syn: ["*avion evasan", "*evasan", "*transfert sanitaire aérien", "*réanimation saturée", "*pont aérien chu"],
      t: [
        { o: "SAMU Régional : les réanimations locales sont saturées, transfert aérien urgent de deux grands brûlés et polytraumatisés vers un CHU distant !", d: "Mission EVASAN prioritaire par Avion Sanitaire EVASAN avec équipe médicale embarquée." },
        { o: "Urgence néonatale / polytraumatisé isolé nécessitant un transfert sanitaire rapide par avion EVASAN vers le CHU référent !", d: "Projection Avion Sanitaire EVASAN et liaison piste SMUR." }
      ] },
    { id: "fausse_route", l: "Fausse route / Étouffement (corps étranger)", n: { VSAV: 1 }, sp: "urgences", pr: 2, prof: { cat: "amb", w: 2.2, scene: [15, 28] }, pzc: "U01", fam: "medical",
      syn: ["*fausse route", "*avalé de travers", "*morceau de", "*s'étouffe", "*étouffement", "en mangeant", "claques dans le dos", "tapes dans le dos", "heimlich", "suffoque"],
      t: [
        { o: "Ma grand-mère suffoque, elle a fait une fausse route en mangeant de la viande !", d: "Fausse route alimentaire, toux inefficace, la petite-fille a tenté des tapes dans le dos." },
        { o: "Mon fils de 4 ans a avalé un morceau de pomme de travers, il tousse très fort et a du mal à parler !", d: "Obstruction partielle des voies aériennes par un aliment chez un enfant conscient, toux efficace conservée." },
        { o: "Un client au restaurant s'étouffe avec un morceau de pain, on lui a fait les claques dans le dos et il vient de reprendre un peu son souffle !", d: "Fausse route alimentaire en voie de résolution après désobstruction, victime consciente, gorge irritée." }
      ] },
    { id: "traumatisme_membre", l: "Traumatisme de membre / Fracture / Entorse", n: { VSAV: 1 }, sp: "trauma", pr: 1, prof: { cat: "amb", w: 4.5, scene: [18, 30] }, pzc: "T02", fam: "medical",
      syn: ["*fracture", "*entorse", "*cheville", "*poignet", "*épaule déboîtée", "*jambe cassée", "*bras cassé", "*tordu la cheville", "*écraser la main", "*doigts très gonflés", "*doigts écrasés", "doublé de volume", "ne peut plus poser le pied"],
      t: [
        { o: "Mon fils s'est tordu violemment la cheville au foot, elle a doublé de volume et il ne peut plus poser le pied !", d: "Traumatisme de cheville au sport, œdème important, douleur vive à l'appui, conscient sans détresse vitale." },
        { o: "Ma femme est tombée dans l'escalier et s'est cassé le poignet, le bras est déformé mais elle est consciente.", d: "Fracture fermée du poignet suite à une chute, patiente consciente et calme." },
        { o: "Un ouvrier s'est fait écraser la main avec une caisse lourde, il a deux doigts très gonflés.", d: "Traumatisme de la main au travail, pas de plaie ouverte grave, conscient et respire normalement." }
      ] },
    { id: "crise_angoisse", l: "Crise d'angoisse / Hyperventilation", n: { VSAV: 1 }, sp: "urgences", pr: 1, prof: { cat: "amb", w: 2.8, scene: [15, 25] }, pzc: "U01", fam: "medical",
      syn: ["*crise d'angoisse", "*spasmophilie", "*crise de panique", "*fourmis dans les doigts", "*mains crispées", "panique complètement", "tremble de partout"],
      t: [
        { o: "Au secours, ma fille fait une crise d'angoisse, elle respire vite et elle a les mains crispées !", d: "Crise d'angoisse aiguë avec hyperventilation et tétanie des extrémités, consciente, sans antécédent cardiaque." },
        { o: "Je suis toute seule chez moi, j'ai le cœur qui bat très vite, des fourmis dans les doigts et je panique complètement !", d: "Attaque de panique isolée à domicile, parole possible, respiration rapide mais régulière." }
      ] },
    { id: "colique_renale", l: "Douleur aiguë (colique néphrétique / lombalgie)", n: { VSAV: 1 }, sp: "urgences", pr: 1, prof: { cat: "amb", w: 2.0, scene: [18, 28] }, pzc: "U01", fam: "medical",
      syn: ["*colique néphrétique", "*calculs", "*flanc droit", "*flanc gauche", "*bas du dos", "*lombalgie", "douleur atroce dans le dos"],
      t: [
        { o: "Mon mari est plié en deux depuis 20 minutes par une douleur atroce dans le bas du dos qui descend vers le ventre !", d: "Colique néphrétique probable, agitation antalgique, antécédent de calculs rénaux, conscient." },
        { o: "J'ai une douleur insupportable au flanc droit avec des nausées, impossible de rester assis ou allongé !", d: "Douleur lombaire latérale aiguë sans fièvre ni détresse respiratoire." }
      ] },
    { id: "coup_chaleur", l: "Coup de chaleur / Insolation / Déshydratation", n: { VSAV: 1 }, sp: "urgences", pr: 2, prof: { cat: "amb", w: 1.5, scene: [20, 32] }, pzc: "U01", fam: "medical",
      syn: ["*coup de chaleur", "*insolation", "*déshydratation", "*plein soleil", "peau brûlante", "ne transpire plus"],
      t: [
        { o: "Mon grand-père est très faible et confus après être resté en plein soleil dans son jardin, il a la peau brûlante !", d: "Coup de chaleur chez une personne âgée après exposition solaire, asthénie et céphalées." },
        { o: "Un coureur a fait un coup de chaleur sur le bord du chemin, il a des vertiges et des crampes.", d: "Épuisement à la chaleur après effort physique, crampes musculaires et nausées, conscient." }
      ] },
    { id: "morsure_piqure", l: "Piqûre / Morsure animale (sans détresse vitale)", n: { VSAV: 1 }, sp: "trauma", pr: 1, prof: { cat: "amb", w: 1.5, scene: [15, 25] }, pzc: "T02", fam: "medical",
      syn: ["*morsure", "*mordu", "*mordre", "*fait piquer", "*piqûre", "chien", "mollet", "gonfle localement", "respire tout à fait normalement"],
      t: [
        { o: "Ma fille s'est fait mordre au mollet par le chien du voisin, ça saigne un peu mais elle reste debout.", d: "Morsure canine au membre inférieur, plaie superficielle sans hémorragie artérielle ni choc." },
        { o: "Je me suis fait piquer plusieurs fois par des guêpes au bras, ça gonfle localement mais je respire tout à fait normalement.", d: "Piqûres multiples d'hyménoptères limitées au bras, pas de signes respiratoires ni d'œdème du visage." }
      ] },
    { id: "intoxication_co", l: "Suspicion d'intoxication au monoxyde de carbone (CO)", n: { FPT: 1, VSAV: 1 }, sp: "urgences", pr: 2, prof: { cat: "fire", w: 1.0, scene: [30, 50] }, pzc: "U03", fam: "feu",
      syn: ["*monoxyde de carbone", "*détecteur co", "*détecteur de monoxyde", "*poêle à pétrole", "*chaudière", "toute la famille a mal à la tête"],
      t: [
        { o: "Toute la famille a mal à la tête et des nausées depuis que le poêle à pétrole tourne dans le salon !", d: "Suspicion d'intoxication collective au monoxyde de carbone en milieu clos, céphalées et vertiges, occupants sortis." },
        { o: "Le détecteur de monoxyde de carbone bippe près de la chaudière et ma femme a des vertiges !", d: "Alarme détecteur CO domestique avec malaise léger d'une occupante, ventilation en cours." }
      ] },
    { id: "accident_travail", l: "Accident du travail / Chantier / Bricolage", n: { VSAV: 1, VTU: 1 }, sp: "trauma", pr: 2, prof: { cat: "amb", w: 1.6, scene: [20, 32] }, pzc: "T01", fam: "medical",
      syn: ["*accident du travail", "*accident de travail", "*sur un chantier", "*chantier", "*bricolage", "*meuleuse", "*scie circulaire", "*chute d'échafaudage", "*échafaudage", "*ouvrier", "*artisan", "*atelier", "blessé au travail", "tombé de l'échelle"],
      t: [
        { o: "Un ouvrier vient de chuter d'un échafaudage sur le chantier, il se plaint du dos et de la hanche !", d: "Chute de hauteur d'un ouvrier sur chantier (3m), suspicion de traumatisme rachis/bassin." },
        { o: "Mon collègue s'est blessé à l'avant-bras avec une meuleuse dans l'atelier, il saigne et a très mal !", d: "Accident de travail en atelier avec outil électroportatif, plaie profonde du membre supérieur." },
        { o: "Un couvreur est tombé de l'échelle sur le chantier, il est conscient mais ne peut plus bouger la jambe !", d: "Chute d'échelle d'un artisan sur chantier, traumatisme probable du membre inférieur." }
      ] },
    { id: "verglas_neige", l: "Verglas / Neige / Demande de salage ou sablage", n: { SALEUSE: 1, DENEIG: 1 }, pr: 1, prof: { cat: "fire", w: 1.4, scene: [20, 35] }, fam: "route",
      syn: ["*verglas", "*salage", "*sablage", "*sabler", "*saleuse", "*deneigeuse", "*déneigement", "*déneiger", "*neige", "*route verglacée", "*route glissante", "*plaque de verglas", "*véhicule de sablage", "chaussée glissante", "glissant"],
      t: [
        { o: "La chaussée est complètement verglacée dans la côte, deux voitures patinent et il faudrait un véhicule de salage ou sablage !", d: "Phénomène glissant localisé (verglas) nécessitant salage et sablage préventif d'urgence." },
        { o: "Il y a une grosse accumulation de neige sur la départementale, la circulation est bloquée, il faut déneiger et sabler !", d: "Chaussée enneigée entravant la circulation, demande d'engagement lame déneigeuse et saleuse." },
        { o: "C'est une vraie patinoire devant l'école avec le verglas de cette nuit, plusieurs voitures ont glissé !", d: "Zone de verglas matinal devant un établissement sensible, salage et sécurisation demandés." }
      ] },
    { id: "chaussee_souillee", l: "Chaussée souillée / Gravillons / Débris / Boue", n: { BALAY: 1, VDEP: 1 }, pr: 1, prof: { cat: "fire", w: 1.3, scene: [18, 30] }, fam: "route",
      syn: ["*chaussée souillée", "*nettoyage de chaussée", "*balayeuse", "*balayage", "*gravillons", "*terre sur la route", "*boue sur la route", "*débris sur la route", "*verre brisé sur la route", "*dépollution", "*absorbant", "nettoyer la chaussée", "dégager la chaussée"],
      t: [
        { o: "Un tracteur a perdu plein de terre et de boue sur la route dans le virage, il faut nettoyer la chaussée !", d: "Chaussée souillée par dépôt de terre agricole en sortie de virage, balayage mécanique requis." },
        { o: "Un camion a perdu son chargement de gravillons et de débris sur deux cents mètres au rond-point !", d: "Déversement accidentel de gravats et débris sur la voie publique nécessitant balayage et nettoyage." },
        { o: "Il y a du verre brisé et des débris sur toute la chaussée devant la place, il faudrait une balayeuse !", d: "Souillure et encombrement de chaussée par éclats de verre et débris nécessitant balayage et dépollution." }
      ] },
    { id: "curage_voirie", l: "Assainissement / Regard bouché / Hydrocurage", n: { HYDROC: 1, EAU: 1 }, pr: 1, prof: { cat: "fire", w: 1.1, scene: [22, 38] }, fam: "route",
      syn: ["*hydrocurage", "*hydrocureuse", "*curage", "*égout bouché", "*regard bouché", "*regard d'égout", "*avaloir bouché", "*caniveau bouché", "*égout", "*pompage voirie", "évacuation bouchée", "eaux usées"],
      t: [
        { o: "Les avaloirs d'eaux pluviales sont complètement bouchés au bas de la rue, il faudrait une hydrocureuse !", d: "Obturation d'avaloirs pluviaux sur voirie provoquant une accumulation d'eau, hydrocurage demandé." },
        { o: "Un regard d'égout déborde devant les commerces avec refoulement d'égout sur le trottoir !", d: "Refoulement de collecteur d'assainissement sur voie publique, intervention hydrocureuse et service des eaux." },
        { o: "Une canalisation est bouchée sous le passage souterrain, il faut un curage haute pression rapidement !", d: "Obstruction de réseau d'assainissement sous ouvrage routier, pompage haute pression et curage nécessaires." }
      ] }
  ];

  NEW_KW.forEach(k => {
    if (k.coastalOnly && typeof IS_COASTAL_DEPT !== "undefined" && !IS_COASTAL_DEPT) return;
    if (KEYWORDS.some(x => x.id === k.id)) return;
    const kw = { id: k.id, l: k.l, n: k.n, pr: k.pr, t: (k.t || k.s || []).map(x => x) };
    if (k.sp) kw.sp = k.sp;
    if (k.fdo) kw.fdo = true;
    if (k.coastalOnly) kw.coastalOnly = true;
    if (k.mer) kw.mer = true;
    if (Array.isArray(k.requireAny) && k.requireAny.length) kw.requireAny = k.requireAny.slice();
    if (k.moneyBonus) kw.moneyBonus = k.moneyBonus;
    // la 1re variante reste une phrase simple (utilisée comme repli ailleurs dans le jeu)
    if (typeof kw.t[0] === "object") kw.t.unshift(kw.t[0].o);
    KEYWORDS.push(kw);
    if (typeof KW_BY_ID !== "undefined") KW_BY_ID[k.id] = kw;   // indispensable : les moyens proposés viennent de KW_BY_ID
    if (typeof SYN !== "undefined") SYN[k.id] = k.syn;
    if (typeof KW_PZC !== "undefined" && k.pzc) KW_PZC[k.id] = k.pzc;
    if (typeof KW_PROFILE !== "undefined") KW_PROFILE[k.id] = k.prof;
    if (typeof KW_FAMILLE !== "undefined") KW_FAMILLE[k.id] = k.fam;
  });
  if (typeof MULTI_RANGE !== "undefined") {
    MULTI_RANGE.accident_bus_novi = [4, 7];
    MULTI_RANGE.incident_aeroport_sslia = [2, 4];
    MULTI_RANGE.effondrement_usar = [2, 5];
    MULTI_RANGE.desincarceration_poids_lourd = [2, 3];
  }
  // Le « malaise » générique représentait près d'un appel sur quatre : une partie passe aux nouveaux motifs
  if (typeof KW_PROFILE !== "undefined" && KW_PROFILE.malaise) KW_PROFILE.malaise.w = 7.5;
  if (typeof KW_PROFILE !== "undefined" && KW_PROFILE.chute) KW_PROFILE.chute.w = 6.5;

  // ---------- 2. Variantes supplémentaires pour les motifs existants ----------
  const MORE = {
    malaise: [
      { o: "Ma collègue vient de s'évanouir à son bureau, elle a repris connaissance mais elle est toute pâle.", d: "Perte de connaissance brève au travail, reprise de conscience, pâleur et nausées, à jeun depuis le matin." },
      { o: "Un monsieur a fait un malaise dans la file de la boulangerie, il est assis par terre, en sueur.", d: "Malaise d'un homme d'une soixantaine d'années, sueurs, dit avoir la tête qui tourne, pas de douleur thoracique." },
      { o: "Ma grand-mère a des vertiges, elle a failli tomber, elle dit que tout tourne.", d: "Vertiges rotatoires depuis le lever avec vomissements, pas de chute, consciente." },
      { o: "Mon fils de 15 ans est tombé dans les pommes pendant le cours de sport.", d: "Perte de connaissance pendant l'effort au collège, a repris connaissance, se plaint de palpitations." },
      { o: "Une dame âgée est assise sur un banc, elle ne va pas bien du tout, elle est pâle et ne répond presque plus.", d: "Passante très fatiguée, peu réactive, la peau froide, il fait très chaud aujourd'hui." },
      { o: "Mon mari a fait un malaise en jardinant, il s'est effondré, il est réveillé mais il ne se sent pas bien.", d: "Malaise avec chute dans le jardin, a repris connaissance, sueurs et grande fatigue, traité pour le cœur." }
    ],
    thorax: [
      { o: "Mon mari a une douleur dans la poitrine depuis une demi-heure, comme un étau, il est tout gris.", d: "Oppression thoracique depuis 30 min, irradiant dans la mâchoire, sueurs, fumeur de 58 ans." },
      { o: "J'ai mal à la poitrine depuis ce matin, ça serre et ça va dans le dos.", d: "Douleur thoracique constrictive irradiant dans le dos, diabétique, douleur persistante au repos." },
      { o: "Mon père se tient la poitrine, il dit qu'il a une barre sur le thorax, il a déjà fait un infarctus.", d: "Antécédent d'infarctus avec stent, récidive de douleur thoracique, sa trinitrine ne le soulage pas." },
      { o: "Un client du restaurant se plaint d'une douleur à la poitrine, il est en sueur et il a envie de vomir.", d: "Douleur thoracique brutale au cours d'un repas, sueurs et nausées, environ 50 ans." }
    ],
    acr: [
      { o: "Mon père vient de s'écrouler, il ne respire plus, qu'est-ce que je fais ?!", d: "Effondrement brutal devant témoin, aucune respiration, le fils peut faire le massage cardiaque s'il est guidé." },
      { o: "Un joueur s'est effondré sur le terrain de foot, il ne respire pas, on a un défibrillateur au club !", d: "Arrêt cardiaque sur un terrain de sport, défibrillateur disponible au club-house, plusieurs témoins." },
      { o: "J'ai trouvé ma mère inanimée dans son lit, elle est froide, elle ne respire plus…", d: "Découverte d'une personne inanimée au réveil, pas de respiration, peau froide, heure de l'arrêt inconnue." },
      { o: "Un homme s'est effondré dans le bus, il est bleu et il ne respire plus !", d: "Arrêt cardiaque dans un bus à l'arrêt, un passager commence le massage." }
    ],
    accouchement: [
      { o: "Ma femme va accoucher, les contractions sont toutes les deux minutes et on est coincés dans la voiture !", d: "Troisième enfant, travail rapide, contractions toutes les 2 minutes, véhicule arrêté sur le bas-côté." },
      { o: "Ma sœur a perdu les eaux, elle dit que le bébé arrive, elle a envie de pousser !", d: "Femme enceinte à terme, poche des eaux rompue, envie de pousser, la maternité est à 40 minutes." }
    ],
    convulsions: [
      { o: "Mon fils de 2 ans fait des convulsions, il est brûlant de fièvre et ses bras tremblent !", d: "Convulsion fébrile d'un enfant de 2 ans, fièvre à 40, crise en cours depuis 3 minutes." },
      { o: "Ma fille est épileptique, elle fait une crise qui ne s'arrête pas depuis cinq minutes.", d: "Crise convulsive prolongée chez une adolescente épileptique, plus de 5 minutes, ne reprend pas conscience." },
      { o: "Un homme fait une crise d'épilepsie dans la rue, il tremble par terre et bave.", d: "Crise convulsive sur la voie publique, s'est cogné la tête en tombant, la crise se termine." }
    ],
    detresse_resp: [
      { o: "Mon père a sa maladie des poumons et ce soir il étouffe, il n'arrive plus à respirer même avec son oxygène.", d: "Insuffisant respiratoire sous oxygène à domicile, essoufflement extrême, lèvres bleutées." },
      { o: "Mon bébé respire très vite et ça siffle, il a du mal à téter.", d: "Nourrisson de 4 mois, respiration rapide et sifflante, refuse le biberon, bronchiolite probable." }
    ],
    brulure: [
      { o: "Mon fils a renversé la casserole d'eau bouillante sur lui, il a la jambe toute rouge et des cloques !", d: "Brûlure par eau bouillante de la jambe d'un enfant de 4 ans, cloques, la mère refroidit sous l'eau." },
      { o: "Le barbecue a pris feu quand mon mari a mis de l'alcool, il est brûlé au visage et aux bras !", d: "Retour de flamme au barbecue après ajout d'alcool, brûlures du visage et des avant-bras, sourcils brûlés." }
    ],
    avp: [
      { o: "Une voiture vient de percuter un cycliste au rond-point, il est par terre et ne bouge plus beaucoup !", d: "Collision voiture-cycliste à un rond-point, cycliste au sol, casque cassé, conscient mais confus." },
      { o: "Un scooter a glissé et le jeune est tombé, il a mal à la jambe, il y a une voiture qui l'a touché.", d: "Accident scooter contre voiture, conducteur du scooter au sol, douleur de la jambe, l'automobiliste choqué." },
      { o: "Une voiture est dans le fossé, sur le toit, la conductrice est sortie mais elle saigne de la tête.", d: "Sortie de route avec retournement, conductrice sortie seule, plaie du cuir chevelu, enfant à l'arrière en pleurs." },
      { o: "Il y a eu un accrochage violent au carrefour, une voiture a grillé le feu.", d: "Collision latérale à un carrefour, deux voitures, un conducteur se plaint du cou, un airbag déclenché." }
    ],
    incendie: [
      { o: "Il y a de la fumée qui sort du garage de mon voisin, je crois qu'il y a le feu à l'intérieur !", d: "Feu de garage attenant à une maison, fumée épaisse, le voisin est absent, une voiture à l'intérieur." },
      { o: "Le feu a pris dans ma cuisine, la friteuse s'est enflammée, ça monte au plafond !", d: "Feu de friteuse qui se propage aux meubles de cuisine, famille évacuée dans le jardin." },
      { o: "Une grange est en feu au bout du chemin, il y a du foin dedans, les flammes sont énormes.", d: "Feu de bâtiment agricole avec stockage de foin, risque de propagation à l'étable voisine." },
      { o: "Ça sent le brûlé et il y a de la fumée qui sort des volets d'une maison, je ne sais pas s'il y a quelqu'un.", d: "Fumée s'échappant d'une habitation, occupants inconnus, voiture garée devant." }
    ],
    vegetation: [
      { o: "Le talus brûle le long de la voie ferrée, le vent pousse les flammes vers les maisons.", d: "Feu de talus sur 200 m en bordure de voie ferrée, vent fort orienté vers un lotissement." },
      { o: "Il y a un feu de champ de blé, la moissonneuse a pris feu au milieu !", d: "Moissonneuse-batteuse en feu dans un champ de blé sec, le feu s'étend rapidement." }
    ],
    feu_vehicule: [
      { o: "Une voiture brûle sur le parking de la gare, personne à l'intérieur.", d: "Véhicule en feu sur un parking, flammes visibles depuis l'habitacle, d'autres voitures garées à côté." },
      { o: "Mon camping-car a pris feu sur l'aire de repos, j'ai eu le temps de sortir avec ma femme.", d: "Camping-car en feu, occupants sortis indemnes, une bouteille de gaz à l'intérieur." }
    ],
    cheminee: [
      { o: "Il y a des flammes qui sortent du conduit de la cheminée sur le toit, ça fait un bruit d'avion !", d: "Feu de conduit de cheminée, ronflement important, la famille a fermé l'arrivée d'air du poêle." }
    ],
    gaz_odeur: [
      { o: "Ça sent très fort le gaz dans la cage d'escalier de l'immeuble depuis ce matin.", d: "Forte odeur de gaz dans les parties communes, origine inconnue, une vingtaine de logements." },
      { o: "Je rentre chez moi et ça sent le gaz partout dans la cuisine, je n'ai rien touché.", d: "Odeur de gaz à l'ouverture du domicile, la personne est ressortie sans actionner d'interrupteur." }
    ],
    arbre: [
      { o: "Un arbre est tombé sur une voiture garée, et il bloque toute la rue.", d: "Arbre déraciné par le vent sur un véhicule en stationnement, chaussée totalement obstruée, personne dans la voiture." }
    ],
    inondation: [
      { o: "L'eau monte dans ma cave, il y a déjà 40 centimètres et ça continue de monter.", d: "Cave inondée après de fortes pluies, chaudière menacée, l'eau continue de monter." }
    ],
    rixe: [
      { o: "Il y a une bagarre devant le bar, un homme a pris un coup de bouteille sur la tête !", d: "Rixe à la sortie d'un bar, un blessé à la tête par une bouteille, plusieurs individus alcoolisés." },
      { o: "Des jeunes se battent à l'arrêt de bus, il y en a un au sol qui saigne du visage.", d: "Bagarre entre plusieurs jeunes, un blessé au sol avec plaie du visage, les autres se dispersent." }
    ],
    disparition: [
      { o: "Mon père qui a la maladie d'Alzheimer est sorti de la maison et on ne le retrouve plus depuis deux heures.", d: "Personne âgée désorientée, partie à pied en pyjama et chaussons, la nuit va tomber." },
      { o: "Mon fils de 9 ans n'est pas rentré de l'école, ça fait trois heures, ce n'est pas du tout son habitude.", d: "Enfant de 9 ans non rentré de l'école, ses amis l'ont vu partir vers l'étang." }
    ],
    vol_cambriolage: [
      { o: "J'entends des bruits chez mes voisins qui sont en vacances, il y a une lampe torche qui bouge dans la maison.", d: "Intrusion en cours dans une maison inoccupée, faisceau de lampe torche, une fenêtre semble forcée." }
    ],
    violences_conjugales: [
      { o: "J'entends ma voisine hurler, son compagnon la frappe, ça cogne contre les murs !", d: "Violences en cours dans l'appartement voisin, cris de femme et bruits de coups, des enfants pleurent." }
    ],
    tapage: [
      { o: "Il est trois heures du matin, mes voisins font une fête avec la musique à fond, c'est la troisième fois cette semaine.", d: "Tapage nocturne avec musique très forte, une trentaine de personnes, les voisins ont déjà demandé d'arrêter." }
    ],
    exces_vitesse: [
      { o: "Une voiture roule à toute allure dans le lotissement, elle a failli renverser des enfants !", d: "Conduite dangereuse répétée dans un lotissement, plusieurs passages à grande vitesse." }
    ]
  };
  KEYWORDS.forEach(k => { if (MORE[k.id]) k.t.push(...MORE[k.id]); });

  // Mots-clés supplémentaires pour que le motif se remplisse seul avec ces nouvelles phrases
  const SYN_ADD = {
    malaise: ["*tombé dans les pommes", "*vertiges", "*tout tourne", "*ne va pas bien", "*ne me répond pas bien", "*s'évanouir"],
    acr: ["*effondré en arrêt", "*ne réagit à rien", "*ne respire plus"],
    accouchement: ["*perdu les eaux", "*bébé arrive", "*le travail s'accélère"],
    convulsions: ["*épilep", "*tremble de tout son corps", "*convulse"],
    detresse_resp: ["*souffle", "*cyanos", "suffoque", "*respire très vite", "*bébé respire", "*du mal à téter"],
    brulure: ["*cloques", "*huile bouillante", "*eau bouillante", "*brûlé au visage"],
    noyade: ["*rivière", "*dans le lac", "*pas remonté", "*coule", "*chaviré", "*catamaran", "*kayak", "*du lac", "*baigneur", "*au large"],
    avp_voie_rapide: ["*a88", "*a84", "*a29", "*a28", "*n13", "*n814", "*n158", "*rn13", "*l'autoroute", "*l'a13", "*bande d'arrêt", "*poids lourd", "*sur l'a", "*4-voies", "*d515", "*péage", "*voie médiane", "*périph", "*du périph"],
    avp_desincarceration: ["*quelqu'un de coincé", "*coincé dans sa voiture", "*désincarcérer"],
    avp: ["*scooter", "*sur le toit", "*accrochage", "*cycliste", "*grillé le feu"],
    incendie: ["*fumée qui sort", "*s'est enflammée", "*le feu a pris", "*il y a le feu", "*friteuse", "*grange est en feu", "*sent le brûlé"],
    vegetation: ["*talus", "*champ de blé", "*moissonneuse", "*voie ferrée", "*talus brûle"],
    feu_vehicule: ["*embrasée", "*a pris feu", "*voiture brûle", "*camping-car", "*utilitaire"],
    gaz: ["*dans toute la rue", "*passants"],
    gaz_odeur: ["*sent le gaz", "*sent très fort", "*sent très fortement", "*ça sent"],
    electrique: ["*ligne électrique", "*câble à terre", "*fil à terre", "*fils électriques par terre", "*poteau électrique"],
    eau_fuite: ["*rupture de canalisation communale", "*geyser"],
    inondation: ["*cave", "*l'eau monte", "*compteurs"],
    rixe: ["*se battent", "*coup de bouteille"],
    disparition: ["*égaré", "*n'est pas rentré", "*on ne le retrouve plus"],
    exces_vitesse: ["*pointes à", "*à toute allure", "*150"],
    rodeo: ["*font la course"],
    vol_cambriolage: ["*forcer", "*maison de mes voisins", "*lampe torche", "*porte est fracturée", "*en vacances"],
    vol_vehicule: ["*casser la vitre"],
    vol_violence: ["*arracher", "*pour me voler"],
    tentative_homicide: ["*poignardé", "*l'agresseur", "*à coups de couteau"],
    violences_conjugales: ["*la frappe", "*hurler", "*conjoint m'a frappée", "*enfermée"],
    individu_arme: ["*couteau", "*menace"],
    tapage: ["*fête", "*musique à fond", "*crie et casse"],
    degradations: ["*crève les pneus"]
  };
  if (typeof SYN !== "undefined") Object.keys(SYN_ADD).forEach(id => { if (SYN[id]) SYN[id].push(...SYN_ADD[id]); });

  // ---------- 3. Plus de rues, repères et noms ----------
  if (typeof RUES !== "undefined") RUES.push(
    "rue Pasteur", "rue Victor Hugo", "rue Jean Jaurès", "rue de la République", "rue de l'Église", "place du Marché",
    "rue des Lilas", "allée des Chênes", "rue du Stade", "chemin du Lavoir", "rue de la Libération", "rue des Rosiers",
    "rue Saint-Martin", "avenue du 6 Juin", "rue Guillaume le Conquérant", "rue de Bayeux", "rue du Bac", "rue des Prairies",
    "résidence les Peupliers", "rue de la Mare", "impasse du Verger", "rue des Pommiers", "rue de la Fontaine", "route de la Mer",
    "rue Gambetta", "rue du Château", "rue Émile Zola", "boulevard Leclerc", "rue des Cerisiers", "chemin de la Croix"
  );
  if (typeof PRE_H !== "undefined") PRE_H.push("Bernard", "Gérard", "Philippe", "Patrick", "Sébastien", "Mathieu", "Lucas", "Enzo", "Gabriel", "Louis", "François", "Didier", "Olivier", "Bruno");
  if (typeof PRE_F !== "undefined") PRE_F.push("Monique", "Françoise", "Sylvie", "Christine", "Laura", "Manon", "Chloé", "Emma", "Jade", "Pauline", "Aurélie", "Brigitte", "Josiane", "Karine");
  if (typeof NOM !== "undefined") NOM.push("Lebrun", "Lecomte", "Desmares", "Lemière", "Hébert", "Lebailly", "Vautier", "Lehoux", "Bertin", "Hue", "Fleury", "Le Goff", "Martin", "Petit", "Moreau");

  window.VISUAL_LANDMARKS = [
    "la maison avec le portail vert", "le pavillon avec la grande haie", "la maison aux volets bleus",
    "au fond de l'impasse", "à l'entrée du lotissement", "en face de l'arrêt de bus",
    "près du rond-point", "juste avant le pont", "le bâtiment au fond de la cour",
    "le portail en fer blanc", "le pavillon en briques rouges", "la maison d'angle avec le muret",
    "juste après le passage piéton", "la ferme au bout du chemin", "à côté du petit parking",
    "la porte d'entrée marron"
  ];
  window.POI_LANDMARKS = [
    "près de la mairie", "près de l'église", "en face de la boulangerie", "à côté du terrain de foot",
    "juste après la pharmacie", "à côté de l'école primaire", "derrière la salle des fêtes",
    "en face du cimetière", "à côté du Super U", "à côté du bar-tabac",
    "en face de la station-service", "au niveau du lavoir", "derrière la gendarmerie",
    "à côté du city-stade", "en face du monument aux morts", "au-dessus de la pizzeria", "près du collège"
  ];
  window.EXTRA_LANDMARKS = window.VISUAL_LANDMARKS.concat(window.POI_LANDMARKS);
  // Manières de décrocher, selon l'urgence
  window.CALL_PREFIX = {
    urgent: ["", "", "Allô ?! ", "Allô les pompiers ? ", "Vite ! ", "Allô, venez vite, ", "Oui allô… ", "S'il vous plaît, "],
    calme: ["", "", "Bonjour, ", "Oui bonjour, ", "Bonjour madame, ", "Bonjour monsieur, ", "Allô, bonjour, ", "Excusez-moi de vous déranger, "]
  };
})();
