// =========================================================================
// Enquêtes judiciaires, Fiche Suspect, Tribunaux & Prisons (17) (v1.11)
//  - Module totalement indépendant de l'intervention en cours :
//    l'intervention crée un dossier « disponible » dans la section dédiée
//    avec son propre numéro d'enquête (ENQ-2026-XXXX) et le rappel complet
//    de l'intervention initiale.
//  - Le joueur décide s'il lance l'enquête ou la classe sans suite.
//  - Fiche suspect détaillée : Nom, Prénom, date de naissance, adresse,
//    profession, casier judiciaire (mentions B1), TAJ, FPR, chefs retenus.
//  - Actes terrain sur la carte (Interpellation, Audition GAV, Perquisition,
//    PTS, Réquisitions), déferrement Parquet, transport au Tribunal Judiciaire
//    et, en cas de condamnation ferme, transfert vers la Prison adaptée à la peine.
// =========================================================================
(function(){
  const esc = s => (typeof window !== "undefined" && typeof window.esc === "function")
    ? window.esc(s)
    : String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const _pruneEnqList = () => {
    if (typeof G === "undefined" || !Array.isArray(G.enquetes) || G.enquetes.length <= 40) return;
    const closedSet = new Set(["juge", "ecroue", "classee"]);
    for (let i = G.enquetes.length - 1; i >= 0 && G.enquetes.length > 40; i--) {
      if (!G.enquetes[i] || closedSet.has(G.enquetes[i].stage)) G.enquetes.splice(i, 1);
    }
  };
  const POLICE_TYPES = new Set([
    "POLICE", "GEND", "PM", "MOTO", "MOTOPN", "TM_PN", "VRI", "PSIG", "BAC", "ERIS", "TP_PEN",
    "PVP", "VCT", "VBC", "VAAT", "VA_INT", "VID", "VIS", "CG", "CO", "CU",
    "TC_PN", "TV_PN", "UTIL_GN", "VLTT_PN", "VR", "VSA", "R_BP", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN",
    "GIGN", "RAID", "NEGO", "ELE", "VBMO", "VMO",
    "TPI", "VLTT", "VLTP", "OPJ", "MOBILAB", "CYNOFDO", "HELIGEND", "GMAR", "BFL",
    "CENTAURE", "CANON_EAU", "DOUANE", "SENTINELLE", "POL_EQUESTRE", "VOITURE_RADAR", "V_CYNO_EXPLO"
  ]);

  const ENQ_SCENARIOS = {
    vol_cambriolage: {
      charges: ["Vol par effraction", "Dégradation de bien privé"],
      inGav: true, baseProof: 30, severity: 2,
      interroNote: "Suspect confronté aux traces d'effraction ; mentionne un complice et un garage de stockage.",
      perqPlace: "Garage / Box loué par le mis en cause",
      perqFound: "Pied-de-biche, gants, bijoux et matériel hi-fi volés saisis sous scellés.",
      ptsFound: "Empreintes papillaires relevées sur l'encadrement correspondant au FAED du suspect."
    },
    vol_vehicule: {
      charges: ["Vol de véhicule en bande organisée", "Recel"],
      inGav: false, baseProof: 20, severity: 2,
      interroNote: "Le suspect nie le vol mais reconnaît avoir conduit le véhicule sans clé (« emprunt »).",
      perqPlace: "Hangar mécanique / Domicile du suspect",
      perqFound: "Boîtier électronique de démarrage (mouse-jacking) et jeux de plaques falsifiées saisis.",
      ptsFound: "Traces ADN prélevées sur le volant et le levier de vitesses concordantes."
    },
    vol_violence: {
      charges: ["Vol avec violence", "ITT > 8 jours"],
      inGav: false, baseProof: 20, severity: 3,
      interroNote: "Reconnaissance partielle des faits ; tente de minimiser les coups portés à la victime.",
      perqPlace: "Appartement du suspect",
      perqFound: "Téléphone de la victime retrouvé dissimulé et vêtements portés lors de l'agression.",
      ptsFound: "Traces hématiques de la victime identifiées sur le blouson saisi."
    },
    tentative_homicide: {
      charges: ["Tentative d'homicide volontaire", "Port d'arme prohibé"],
      inGav: false, baseProof: 25, severity: 4,
      interroNote: "Audition longue en présence d'un avocat ; le mis en cause invoque une altercation préalable.",
      perqPlace: "Domicile principal du suspect",
      perqFound: "Couteau compatible avec la plaie et effets souillés saisis pour expertise.",
      ptsFound: "Correspondance ADN confirmée entre la lame saisie et la victime (pôle criminel)."
    },
    violences_conjugales: {
      charges: ["Violences habituelles par conjoint", "Menaces de mort réitérées"],
      inGav: true, baseProof: 35, severity: 3,
      interroNote: "Déclarations fluctuantes du mis en cause ; confrontations avec certificats médicaux et SMS.",
      perqPlace: "Domicile conjugal / Armoire sécurisée",
      perqFound: "Arme non déclarée et enregistrements vocaux de menaces saisis par les enquêteurs.",
      ptsFound: "Constatations photographiques des blessures et dégâts matériels exploités en procédure."
    },
    individu_arme: {
      charges: ["Menaces avec arme", "Détention illégale d'arme de catégorie B/C"],
      inGav: true, baseProof: 35, severity: 3,
      interroNote: "Le suspect reconnaît avoir exhibé une arme sous l'emprise de l'alcool.",
      perqPlace: "Domicile du mis en cause",
      perqFound: "Munitions supplémentaires et étui de transport saisis ; vérification FINIADA négative.",
      ptsFound: "Prélèvement de résidus de tir (GSR) positif sur les mains et manches."
    },
    rixe: {
      charges: ["Violences volontaires en réunion", "Trouble à l'ordre public"],
      inGav: true, baseProof: 25, severity: 2,
      interroNote: "Plusieurs protagonistes entendus ; désignation du principal auteur des coups.",
      perqPlace: "Domicile du principal auteur identifié",
      perqFound: "Matraque télescopique et gazeuse saisies au domicile.",
      ptsFound: "Relevés vidéosurveillance et traces biologiques exploités sur la scène de rixe."
    },
    stupefiants: {
      charges: ["Trafic de stupéfiants", "Acquisition et cession illicite"],
      inGav: true, baseProof: 30, severity: 3,
      interroNote: "Le suspect garde le silence (article 63-1 CPP) ; téléphone exploité.",
      perqPlace: "Appartement « nourrice » / Cave suspecte",
      perqFound: "420 g de résine de cannabis, 45 g de cocaïne, balance et 2 850 € en numéraire saisis.",
      ptsFound: "Tests colorimétriques et pesée judiciaire certifiés par le laboratoire PTS."
    },
    refus_obtemperer: {
      charges: ["Refus d'obtempérer aggravé", "Mise en danger de la vie d'autrui"],
      inGav: false, baseProof: 25, severity: 3,
      interroNote: "Le conducteur reconnaît la fuite par peur d'un contrôle sans permis ni assurance.",
      perqPlace: "Véhicule immobilisé & domicile du conducteur",
      perqFound: "Faux certificat d'assurance et téléphone géolocalisé sur l'axe de fuite saisis.",
      ptsFound: "Prélèvements peinture / impact corroborant le choc sur le lieu du délit de fuite."
    },
    degradations: {
      charges: ["Destruction / Dégradation de bien public", "Tag / Vandalisme"],
      inGav: true, baseProof: 25, severity: 1,
      interroNote: "Reconnaissance des faits après présentation des clichés de vidéoprotection.",
      perqPlace: "Chambre / Domicile du suspect",
      perqFound: "Bombes de peinture, couteau multifonction et carnet de repérages saisis.",
      ptsFound: "Comparaison de pigments et traces de semelles positive."
    },
    attentat: {
      charges: ["Association de malfaiteurs terroriste", "Tentative d'assassinat"],
      inGav: false, baseProof: 30, severity: 4,
      interroNote: "Audition sous régime dérogatoire ; exploitation des supports numériques engagée.",
      perqPlace: "Planque / Local loué par le mis en cause",
      perqFound: "Précurseurs chimiques, plans manuscrits et téléphones prépayés saisis.",
      ptsFound: "Analyse ADN, balistique et chimie explosive transmise au Parquet anti-terroriste."
    },
    prise_otages: {
      charges: ["Séquestration avec arme", "Extorsion sous contrainte"],
      inGav: true, baseProof: 35, severity: 4,
      interroNote: "Audition du preneur d'otages après examen psychiatrique en GAV.",
      perqPlace: "Domicile & véhicule du mis en cause",
      perqFound: "Liens, armes factices/réelles et courriers de menaces saisis.",
      ptsFound: "Relevés d'empreintes et exploitation des enregistrements d'appels d'urgence."
    },
    forcene: {
      charges: ["Violences sur dépositaires de l'autorité publique", "Usage d'arme"],
      inGav: true, baseProof: 30, severity: 3,
      interroNote: "Le suspect reconnaît les tirs d'intimidation après crise personnelle.",
      perqPlace: "Domicile du forcené",
      perqFound: "Armes de chasse, étuis percutés et bouteilles manipulées saisis sous scellés.",
      ptsFound: "Analyse balistique des impacts et dosage toxicologique positifs."
    },
    colis_suspect: {
      charges: ["Fausse alerte / Dépôt d'engin factice", "Troubles à la tranquillité publique"],
      inGav: false, baseProof: 20, severity: 2,
      interroNote: "Suspect confondu par la vidéosurveillance urbaine lors du dépôt du sac.",
      perqPlace: "Domicile du déposant identifié",
      perqFound: "Câbles, minuteur factice et ruban adhésif identique au paquet neutralisé.",
      ptsFound: "Empreintes digitales extraites sur le ruban adhésif par le MOBILAB."
    },
    trouble_ordre_public: {
      charges: ["Participation à un groupement violent", "Jets de projectiles sur forces de l'ordre"],
      inGav: true, baseProof: 25, severity: 2,
      interroNote: "Le meneur interpellé nie avoir lancé de projectiles malgré les témoins.",
      perqPlace: "Domicile / Local associatif du mis en cause",
      perqFound: "Mortiers d'artifice et cagoules saisis.",
      ptsFound: "Exploitation des images LBD / caméras-piétons confirmant l'identification."
    },
    exces_vitesse: {
      charges: ["Grand excès de vitesse (>50 km/h)", "Conduite mettant autrui en danger"],
      inGav: false, baseProof: 25, severity: 1,
      interroNote: "Conducteur entendu ; rétention immédiate du permis et immobilisation décidée.",
      perqPlace: "Garage / Véhicule du contrevenant",
      perqFound: "Calculateur moteur débridé et avertisseur illégal saisis.",
      ptsFound: "Extraction des données chronotachygraphe / calculateur OBD réalisée."
    },
    rodeo: {
      charges: ["Rodéo motorisé urbain", "Mise en danger délibérée"],
      inGav: false, baseProof: 25, severity: 2,
      interroNote: "Pilote identifié reconnaît sa participation aux figures dangereuses sur parking.",
      perqPlace: "Box / Cave de stationnement",
      perqFound: "Moto-cross non homologuée sans plaque saisie pour confiscation judiciaire.",
      ptsFound: "Traces pneumatiques et imagerie vidéo recoupées par l'OPJ."
    },
    controle_maritime: {
      charges: ["Infraction à la police des pêches / navigation", "Mise en danger dans la bande des 300 m"],
      inGav: false, baseProof: 28, severity: 2,
      interroNote: "Skipper du navire intercepté entendu par la Gendarmerie Maritime sur procès-verbal.",
      perqPlace: "Passerelle et soute du navire contrôlé",
      perqFound: "Journal de bord électronique, traceur GPS et engins de pêche saisis sous scellés.",
      ptsFound: "Relevés AIS, tracés radar sémaphore et clichés photographiques exploités."
    },
    controle_nautique_riviere: {
      charges: ["Navigation dangereuse en zone baignade / écluse", "Infraction au règlement de navigation fluviale ou pêche interdite"],
      inGav: false, baseProof: 28, severity: 2,
      interroNote: "Pilote de l'embarcation entendu par la brigade nautique / gendarmerie suite au contrôle sur le plan d'eau.",
      perqPlace: "Embarcation contrôlée et ponton de la base nautique",
      perqFound: "Permis bateau absent, matériel de pêche prohibé et éthylotest positif consignés sous scellés.",
      ptsFound: "Témoignages de la base nautique et constatations photographiques exploités par l'OPJ."
    },
    pollution_maritime: {
      charges: ["Rejet illicite d'hydrocarbures en mer (MARPOL)", "Atteinte à l'environnement marin"],
      inGav: false, baseProof: 25, severity: 3,
      interroNote: "Capitaine et chef mécanicien auditionnés sur la gestion des cuves et eaux de cale.",
      perqPlace: "Salle des machines et registre des hydrocarbures",
      perqFound: "Anomalies manifestes au registre des hydrocarbures et prélèvements comparatifs positifs.",
      ptsFound: "Analyse spectrométrique des prélèvements de nappe concordante avec le carburant du bord."
    },
    crise_carambolage: {
      charges: ["Homicides et blessures involontaires aggravés (vitesse / délit de fuite)", "Mise en danger délibérée de la vie d'autrui"],
      inGav: false, baseProof: 35, severity: 4,
      interroNote: "Le conducteur mis en cause reconnaît avoir circulé à vitesse excessive malgré le brouillard et tenté de quitter les lieux.",
      perqPlace: "Dépôt du transporteur / Domicile du conducteur identifié",
      perqFound: "Disques chronotachygraphes falsifiés, téléphone actif au moment du choc et pare-chocs endommagé saisis.",
      ptsFound: "Relevés d'impacts, peinture concordante et dépistage toxicologique positif validés par la PTS."
    },
    crise_ferroviaire: {
      charges: ["Entrave à la circulation ferroviaire ayant entraîné des blessés", "Dégradation volontaire / Sabotage d'infrastructure"],
      inGav: false, baseProof: 35, severity: 4,
      interroNote: "Audition serrée sur le repérage de la voie ferrée et le bornage téléphonique à proximité immédiate.",
      perqPlace: "Domicile du suspect et box technique",
      perqFound: "Outillage lourd de coupe, gilet haute visibilité volé et matériel ferroviaire saisis sous scellés.",
      ptsFound: "Traces ADN et empreintes d'outils sur les éclisses et dispositifs de voie confirmées par le labo PTS."
    },
    crise_attentat: {
      charges: ["Association de malfaiteurs terroriste criminelle", "Tentative d'assassinats en relation avec une entreprise terroriste"],
      inGav: false, baseProof: 40, severity: 4,
      interroNote: "Audition sous régime antiterroriste (PNAT) ; exploitation complète des supports chiffrés engagée.",
      perqPlace: "Planque / Box clandestin du suspect",
      perqFound: "Précurseurs chimiques, plans de repérage et téléphones dédiés saisis par les enquêteurs.",
      ptsFound: "Analyse ADN, résidus pyrotechniques et traces numériques concordantes transmises au Parquet."
    },
    crise_manifestation: {
      charges: ["Destruction par moyen dangereux et violences en réunion sur dépositaires", "Participation armée à un attroupement"],
      inGav: true, baseProof: 35, severity: 3,
      interroNote: "Le mis en cause est confronté aux images de vidéoprotection et reconnaît l'usage d'engins incendiaires.",
      perqPlace: "Domicile du principal auteur identifié",
      perqFound: "Mortiers d'artifice, bidon d'accélérant, cagoules et gants renforcés saisis sous scellés.",
      ptsFound: "Comparaison vestimentaire, ADN sur projectiles et bornage sur la place validés par la PTS."
    },
    crise_aerien: {
      charges: ["Falsification de certificats de navigabilité aéronautique", "Homicides et blessures involontaires par manquement délibéré"],
      inGav: true, baseProof: 35, severity: 4,
      interroNote: "Responsable technique confronté aux écarts majeurs entre registres de maintenance et pièces déposées.",
      perqPlace: "Hangar de maintenance / Bureau du responsable",
      perqFound: "Ordres de travail antidatés, pièces non certifiées et messagerie interne compromettante saisis.",
      ptsFound: "Expertise métallurgique et relevés BEA-PTS confirmant une négligence volontaire caractérisée."
    },
    crise_seveso: {
      charges: ["Violation délibérée des prescriptions ICPE / SEVESO", "Atteinte grave à l'environnement et mise en danger d'autrui"],
      inGav: true, baseProof: 35, severity: 4,
      interroNote: "Le cadre d'exploitation reconnaît avoir contourné une alarme critique pour maintenir la production.",
      perqPlace: "Poste de contrôle industriel & domicile du responsable",
      perqFound: "Journaux d'automates modifiés, bypass manuel de vanne de sécurité et notes internes saisis.",
      ptsFound: "Analyses physico-chimiques PTS et relevés capteurs confirmant une manipulation non conforme."
    },
    crise_epidemie: {
      charges: ["Violation délibérée des protocoles de biosécurité / REB", "Dissimulation volontaire d'exposition à agent pathogène"],
      inGav: true, baseProof: 35, severity: 4,
      interroNote: "Audition sous protocole sanitaire strict ; le mis en cause reconnaît avoir dissimulé la rupture de confinement.",
      perqPlace: "Local technique / Dossier qualité et domicile du responsable",
      perqFound: "Échantillons non tracés, registre de stérilisation falsifié et échanges mail dissimulés saisis.",
      ptsFound: "Séquençage biologique et prélèvements comparatifs certifiés par le laboratoire référent."
    },
    crise_effondrement: {
      charges: ["Mise en danger par travaux dissimulés sur structure porteuse / gaz", "Blessures et homicides involontaires aggravés"],
      inGav: false, baseProof: 35, severity: 4,
      interroNote: "L'intervenant / propriétaire nie d'abord toute modification structurelle avant la présentation des plans.",
      perqPlace: "Local professionnel de l'entreprise / Domicile du gérant",
      perqFound: "Factures dissimulées, outillage de démolition sans déclaration et photos avant sinistre saisis.",
      ptsFound: "Constatations d'ingénierie judiciaire PTS confirmant la section volontaire d'un élément porteur / conduite."
    },
    crise_feu_foret: {
      charges: ["Destruction de bois et forêts par incendie volontaire", "Mise en danger de la vie d'autrui"],
      inGav: false, baseProof: 30, severity: 4,
      interroNote: "Suspect interpellé puis entendu ; le bornage téléphonique le place sur plusieurs mises à feu successives.",
      perqPlace: "Véhicule utilitaire et domicile du suspect",
      perqFound: "Jerricans d'essence, allume-feu chimiques et briquets multiples retrouvés dans le véhicule.",
      ptsFound: "Traces d'hydrocarbures relevées par les chiens spécialisés et labo PTS concordantes sur la lisière."
    },
    crise_maritime_feu: {
      charges: ["Incendie volontaire / Manquement délibéré à la sécurité maritime sur navire à passagers", "Mise en danger de la vie d'autrui en mer"],
      inGav: true, baseProof: 35, severity: 4,
      interroNote: "Le responsable technique / mis en cause est confronté aux rapports du BEA-Mer et aux alarmes incendie neutralisées.",
      perqPlace: "Passerelle, salle des machines et bureaux de l'armateur",
      perqFound: "Registre de sécurité falsifié, détecteurs incendie shuntés et procès-verbaux d'inspection antidatés saisis.",
      ptsFound: "Prélèvements PTS / Gendarmerie Maritime confirmant un foyer anormal et neutralisation volontaire du dispositif CO2."
    },
    crise_maree_noire: {
      charges: ["Pollution maritime majeure par hydrocarbures (rejet / négligence aggravée)", "Falsification du registre des hydrocarbures et atteinte grave au littoral"],
      inGav: true, baseProof: 40, severity: 4,
      interroNote: "Le commandant et le chef mécanicien sont entendus par la Gendarmerie Maritime sur les transferts de soutes et le déroutage tardif.",
      perqPlace: "Passerelle, salle des machines et archives de bord du pétrolier",
      perqFound: "By-pass illégal de séparateur d'eaux mazoutées, registre des hydrocarbures falsifié et consignes écrites d'économie de carburant saisis.",
      ptsFound: "Analyse spectrométrique MOBILAB / POLMAR reliant formellement la nappe échouée aux soutes du navire."
    },
    crise_naufrage: {
      charges: ["Homicides et blessures involontaires aggravés en mer", "Violation du règlement international (RIPAM / veille passerelle) et délit de fuite maritime"],
      inGav: true, baseProof: 35, severity: 4,
      interroNote: "L'officier de quart est confronté aux enregistrements AIS, radar CROSS et données VDR de la passerelle.",
      perqPlace: "Passerelle du navire mis en cause et siège portuaire de la compagnie",
      perqFound: "Boîte noire maritime (VDR), journal de passerelle raturé et transpondeur AIS coupé volontairement saisis.",
      ptsFound: "Reconstitution radar CROSS-GMAR et dépistage toxicologique positif validés par la PTS."
    },
    crise_cargo_chimique: {
      charges: ["Transport illicite et non déclaré de matières dangereuses / toxiques en mer", "Atteinte grave à l'environnement marin et mise en danger de la vie d'autrui"],
      inGav: true, baseProof: 38, severity: 4,
      interroNote: "Le chargeur et le capitaine sont entendus sur l'absence de déclaration IMDG des conteneurs toxiques perdus en mer.",
      perqPlace: "Bureaux du transitaire portuaire et manifeste de bord du cargo",
      perqFound: "Double manifeste de cargaison frauduleux, factures falsifiées et certificats d'arrimage non conformes saisis.",
      ptsFound: "Analyses chimiques POLMAR / MOBILAB identifiant des substances classées hautement toxiques non déclarées."
    }
  };

  const DEFAULT_SCEN = {
    charges: ["Infraction pénale constatée par les forces de l'ordre"],
    inGav: true, baseProof: 25, severity: 2,
    interroNote: "Suspect entendu en garde à vue sur procès-verbal OPJ.",
    perqPlace: "Domicile du mis en cause",
    perqFound: "Éléments matériels et effets personnels pertinents saisis sous scellés.",
    ptsFound: "Constatations techniques et relevés photographiques versés au dossier."
  };

  const ACT_META = {
    interpellation: {
      label: "Interpellation du suspect",
      short: "Interpellation",
      pref: ["BAC", "OPJ", "PSIG", "PVP", "VAAT", "POLICE", "GEND", "TV_PN", "TC_PN", "UTIL_GN", "MOTO", "MOTOPN", "TM_PN", "VRI", "VLTP", "VLTT", "VLTT_PN", "CYNOFDO", "ERIS"],
      sec: 9
    },
    interrogatoire: {
      label: "Interrogatoire / Audition GAV",
      short: "Interrogatoire",
      pref: ["OPJ", "CO", "CG", "CU", "POLICE", "GEND", "TV_PN", "PSIG", "BAC"],
      sec: 8
    },
    perquisition: {
      label: "Perquisition judiciaire",
      short: "Perquisition",
      pref: ["OPJ", "PSIG", "BAC", "VIS", "POLICE", "GEND", "TV_PN", "TC_PN", "CYNOFDO", "VLTP", "VLTT", "VLTT_PN"],
      sec: 11
    },
    pts: {
      label: "Relevés PTS / Expertise",
      short: "PTS / Labo",
      pref: ["MOBILAB", "VIS", "OPJ", "POLICE", "GEND"],
      sec: 9
    },
    tribunal: {
      label: "Transfèrement Tribunal",
      short: "Escorte Tribunal",
      pref: ["TP_PEN", "TPI", "TC_PN", "POLICE", "GEND", "PSIG", "BAC"],
      sec: 4
    },
    prison: {
      label: "Transfèrement vers Prison",
      short: "Transfert Prison",
      pref: ["TP_PEN", "TPI", "POLICE", "GEND", "PSIG", "ERIS"],
      sec: 4
    },
    prison_inter_transfer: {
      label: "Transfert détenu inter-prison",
      short: "Transfert inter-prison",
      pref: ["TP_PEN", "TPI", "ERIS", "POLICE", "GEND", "PSIG"],
      sec: 4
    },
    prison_riot: {
      label: "Intervention anti-émeute pénitentiaire",
      short: "Anti-émeute Prison",
      pref: ["ERIS", "GIGN", "RAID", "VAAT", "PVP", "VBC", "VMO", "VBMO", "VR", "PSIG", "BAC", "POLICE", "GEND"],
      sec: 11
    }
  };

  const CASIER_POOL = [
    "11/2021 · Vol en réunion — 6 mois avec sursis probatoire (TJ)",
    "03/2023 · Outrage et rébellion sur FDO — 105h de TIG",
    "09/2022 · Dégradation volontaire de bien privé — 800 € d'amende",
    "06/2024 · Conduite sans permis / défaut d'assurance — 4 mois ferme aménagés",
    "02/2020 · Détention de stupéfiants — Stage de sensibilisation + sursis",
    "05/2024 · Violences volontaires sans ITT — 12 mois avec sursis simple"
  ];
  const PROFESSIONS = [
    "Sans emploi", "Manutentionnaire", "Livreur", "Intérimaire BTP",
    "Mécanicien auto", "Employé de commerce", "Cariste", "Serveur", "Auto-entrepreneur"
  ];

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const pad2 = n => String(n).padStart(2, "0");
  const pad4 = n => String(n).padStart(4, "0");
  const stamp = ts => (ts ? new Date(ts) : new Date()).toTimeString().slice(0, 5);

  function ensureStore(){
    if (typeof G === "undefined") return;
    if (!Array.isArray(G.enquetes)) G.enquetes = [];
    if (!G.nextEnqId) G.nextEnqId = 1;
  }

  /**
   * Tribunaux Judiciaires du département actif (Calvados réel ou généré partout en France).
   */
  function getCourts(){
    const deptCode = (typeof DEPT !== "undefined" && DEPT && DEPT.code) ? DEPT.code : "14";
    const isCalv = deptCode === "14" && !(typeof IS_GEN_DEPT !== "undefined" && IS_GEN_DEPT);
    if (isCalv) {
      return [
        { id: "tj_14_caen", name: "Tribunal Judiciaire de Caen", commune: "Caen", address: "Place Gambetta, 14000 Caen", level: "Tribunal Judiciaire & Pôle criminel", pos: [49.1806, -0.3698] },
        { id: "tj_14_lisieux", name: "Tribunal Judiciaire de Lisieux", commune: "Lisieux", address: "Place Henri-Chéron, 14100 Lisieux", level: "Tribunal Judiciaire Correctionnel", pos: [49.1455, 0.2286] }
      ];
    }
    const chef = (typeof DEPT !== "undefined" && DEPT && (DEPT.chefLieu || DEPT.nom)) ? (DEPT.chefLieu || DEPT.nom) : "Chef-lieu";
    let basePos = (typeof DEPT !== "undefined" && DEPT && Array.isArray(DEPT.centre_carte)) ? DEPT.centre_carte.slice() : [48.8566, 2.3522];
    if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
      const polBase = ALL_STATIONS.find(s => s.cat === "police" && /hôtel de police|commissariat/i.test(s.name || "") && Array.isArray(s.pos));
      if (polBase) basePos = [polBase.pos[0] + 0.0045, polBase.pos[1] - 0.0045];
    }
    return [
      { id: "tj_" + deptCode, name: "Tribunal Judiciaire de " + chef, commune: chef, address: "Palais de Justice, " + chef, level: "Tribunal Judiciaire & Parquet", pos: basePos }
    ];
  }
  window.getCourts = getCourts;

  /**
   * Établissements pénitentiaires (Maisons d'arrêt, Centres pénitentiaires & Centres de détention).
   */
  function getPrisons(){
    const deptCode = (typeof DEPT !== "undefined" && DEPT && DEPT.code) ? DEPT.code : "14";
    const deptNom = (typeof DEPT !== "undefined" && DEPT && DEPT.nom) ? DEPT.nom : "Département";
    const isCalv = deptCode === "14" && !(typeof IS_GEN_DEPT !== "undefined" && IS_GEN_DEPT);
    if (isCalv) {
      return [
        { id: "pr_14_caen_ma", name: "Maison d'arrêt de Caen", commune: "Caen", address: "Rue du Général Moulin, 14000 Caen", kind: "maison_arret", kindLabel: "Maison d'arrêt", desc: "Courtes peines (< 18 mois) & détention provisoire", cap: 430, pos: [49.1862, -0.3915] },
        { id: "pr_14_caen_ifs", name: "Centre pénitentiaire de Caen-Ifs", commune: "Ifs", address: "Rue de l'Avenir, 14123 Ifs", kind: "centre_penitentiaire", kindLabel: "Centre pénitentiaire", desc: "Peines moyennes à longues (18–36 mois)", cap: 550, pos: [49.1325, -0.3365] },
        { id: "pr_14_argentan", name: "Centre de détention d'Argentan", commune: "Argentan", address: "Route de Sées, 61200 Argentan", kind: "centre_detention", kindLabel: "Centre de détention", desc: "Longues peines (>= 30 mois) & criminelles", cap: 620, pos: [48.7425, -0.0255] }
      ];
    }
    const chef = (typeof DEPT !== "undefined" && DEPT && (DEPT.chefLieu || DEPT.nom)) ? (DEPT.chefLieu || DEPT.nom) : "Chef-lieu";
    const court = getCourts()[0];
    const refPos = (court && Array.isArray(court.pos)) ? court.pos : [48.8566, 2.3522];
    return [
      { id: "pr_" + deptCode + "_ma", name: "Maison d'arrêt de " + chef, commune: chef, address: "Secteur pénitentiaire, " + chef, kind: "maison_arret", kindLabel: "Maison d'arrêt", desc: "Courtes peines (< 18 mois) & détention provisoire", cap: 340, pos: [refPos[0] - 0.014, refPos[1] + 0.018] },
      { id: "pr_" + deptCode + "_cp", name: "Centre pénitentiaire de " + deptNom, commune: chef, address: "Pôle pénitentiaire, " + chef, kind: "centre_penitentiaire", kindLabel: "Centre pénitentiaire", desc: "Peines moyennes à longues (>= 18 mois)", cap: 520, pos: [refPos[0] + 0.024, refPos[1] - 0.026] }
    ];
  }
  window.getPrisons = getPrisons;

  function courtForPos(pos){
    const courts = getCourts();
    if (!pos || typeof km !== "function") return courts[0];
    return courts.slice().sort((a, b) => km(a.pos, pos) - km(b.pos, pos))[0] || courts[0];
  }

  function selectPrisonForPenalty(prisonMonths, fromPos){
    ensurePrisonsState();
    const prisons = getPrisons();
    if (!prisons.length) return null;
    const targetKind = prisonMonths >= 30 ? "centre_detention" : (prisonMonths >= 18 ? "centre_penitentiaire" : "maison_arret");
    const canHost = p => {
      const st = getPrisonStats(p.id);
      return st && !st.riotActive && st.free > 0;
    };
    const scoreOf = p => {
      const st = getPrisonStats(p.id);
      const kindMatch = p.kind === targetKind ? 0 : (targetKind === "centre_detention" && p.kind === "centre_penitentiaire" ? 1 : 2);
      const availPenalty = (!st || st.riotActive) ? 100 : (st.free <= 0 ? 50 : 0);
      const dist = (fromPos && typeof km === "function" && Array.isArray(p.pos)) ? km(p.pos, fromPos) : 0;
      return availPenalty * 1000 + kindMatch * 200 + dist;
    };
    const sorted = prisons.slice().sort((a, b) => scoreOf(a) - scoreOf(b));
    return sorted.find(canHost) || sorted[0];
  }

  // =========================================================================
  // GESTION DES PLACES EN PRISON, QUARTIERS SÉCURITÉ, TRANSFERTS & ÉMEUTES
  // =========================================================================
  const PRISON_EXPAND_COST = 12000;
  const PRISON_BG_NAMES = [
    "Karim BENALI", "Damien MOREAU", "Yanis TOURE", "Sébastien LECLERC", "Cédric GARNIER",
    "Julien ROUSSEAU", "Romain DUBOIS", "Anthony MERCIER", "Maxime LAURENT", "Florian SIMON",
    "Mehdi HADDAD", "Nicolas FAURE", "Jordan CHEVALIER", "Kévin PERRIN", "Alexandre BLANC",
    "Mickaël HENRY", "Vincent GAUTHIER", "Jérémy MOREL", "Fabien LEMOINE", "Dylan GIRARD",
    "Stéphane RENAUD", "Théo BONNET", "Arnaud FONTAINE", "Loïc GUERIN", "Guillaume MEYER"
  ];
  const PRISON_BG_CHARGES = [
    "Vol aggravé en réunion", "Trafic de stupéfiants", "Violences volontaires",
    "Refus d'obtempérer récidive", "Cambriolage en bande organisée", "Port d'arme prohibé",
    "Recel de véhicules volés", "Extorsion avec violences"
  ];

  function prisonWingsSpec(kind){
    if (kind === "centre_detention") return { capLow: 8, capHigh: 10 };
    if (kind === "centre_penitentiaire") return { capLow: 10, capHigh: 6 };
    return { capLow: 8, capHigh: 4 };
  }

  function makeBackgroundInmate(p, idx, wing, now){
    const nm = PRISON_BG_NAMES[(idx + (p.id ? p.id.charCodeAt(p.id.length - 1) : 0)) % PRISON_BG_NAMES.length];
    const aggr = wing === "high" ? (60 + ((idx * 13) % 33)) : (18 + ((idx * 11) % 30));
    const months = wing === "high" ? (24 + ((idx * 6) % 36)) : (6 + ((idx * 3) % 12));
    // Temps de peine restant en temps réel (3 à 11 min réelles, adapté par SPEED) pour voir les cellules se libérer en partie
    const durRealSec = 180 + ((idx * 53) % 480);
    return {
      id: `INM_${p.id}_${idx}_${Math.floor(Math.random() * 9000 + 1000)}`,
      name: nm,
      enqId: null,
      charges: PRISON_BG_CHARGES[idx % PRISON_BG_CHARGES.length],
      aggressiveness: aggr,
      requiredSec: aggr > 50 ? "high" : "low",
      wing,
      sentenceMonths: months,
      startAt: now - 30000,
      releaseAt: now + durRealSec * 1000,
      inTransfer: false,
      transferUnitId: null,
      transferToPrisonId: null
    };
  }

  function ensurePrisonsState(){
    if (typeof G === "undefined") return [];
    const defs = getPrisons();
    if (!Array.isArray(G.prisons)) G.prisons = [];
    const now = Date.now();
    defs.forEach(def => {
      let st = G.prisons.find(x => x && x.id === def.id);
      if (!st) {
        const spec = prisonWingsSpec(def.kind);
        const inmates = [];
        const initLow = Math.max(2, Math.round(spec.capLow * 0.55));
        const initHigh = Math.max(1, Math.round(spec.capHigh * 0.50));
        let k = 0;
        for (let i = 0; i < initLow; i++) inmates.push(makeBackgroundInmate(def, k++, "low", now));
        for (let i = 0; i < initHigh; i++) inmates.push(makeBackgroundInmate(def, k++, "high", now));
        st = {
          id: def.id,
          name: def.name,
          kind: def.kind,
          kindLabel: def.kindLabel,
          commune: def.commune,
          address: def.address,
          desc: def.desc,
          pos: def.pos.slice(),
          capLow: spec.capLow,
          capHigh: spec.capHigh,
          inmates,
          riot: { active: false, startedAt: 0, reason: "", unitId: null, unitName: "" },
          highTensionSince: 0,
          ecrousSession: 0
        };
        G.prisons.push(st);
      } else {
        st.name = def.name;
        st.kind = def.kind;
        st.kindLabel = def.kindLabel;
        st.commune = def.commune;
        st.address = def.address;
        st.desc = def.desc;
        st.pos = def.pos.slice();
        if (!Array.isArray(st.inmates)) st.inmates = [];
        if (!st.riot || typeof st.riot !== "object") st.riot = { active: false, startedAt: 0, reason: "", unitId: null, unitName: "" };
      }
      const specBase = prisonWingsSpec(def.kind);
      let wantLow = specBase.capLow;
      let wantHigh = specBase.capHigh;
      let wantRelief = 0;
      if (!st._appliedSpecs || typeof st._appliedSpecs !== "object") st._appliedSpecs = {};
      if (typeof getStationProg === "function") {
        try {
          const prProg = getStationProg("prison:" + def.id);
          const spArr = (prProg && Array.isArray(prProg.specs)) ? prProg.specs : [];
          if (spArr.includes("prison_wing_ext")) { wantLow += 2; wantHigh += 2; st._appliedSpecs.prison_wing_ext = true; }
          if (spArr.includes("prison_qhs_eris")) { wantHigh += 2; wantRelief += 25; st._appliedSpecs.prison_qhs_eris = true; }
          if (spArr.includes("prison_ucsa")) { wantRelief += 10; st._appliedSpecs.prison_ucsa = true; }
        } catch(e) {}
      }
      st.capLow = Math.max(st.capLow || 0, wantLow);
      st.capHigh = Math.max(st.capHigh || 0, wantHigh);
      st.tensionRelief = Math.max(st.tensionRelief || 0, wantRelief);
    });
    const validIds = new Set(defs.map(d => d.id));
    G.prisons = G.prisons.filter(p => p && validIds.has(p.id));
    return G.prisons;
  }
  window.ensurePrisonsState = ensurePrisonsState;

  function getPrisonState(prisonId){
    const list = ensurePrisonsState();
    return list.find(p => p.id === prisonId) || null;
  }
  window.getPrisonState = getPrisonState;

  function getPrisonStats(prisonId){
    const p = getPrisonState(prisonId);
    if (!p) return null;
    const inmates = Array.isArray(p.inmates) ? p.inmates : [];
    const capLow = Math.max(1, p.capLow || 8);
    const capHigh = Math.max(1, p.capHigh || 4);
    const cap = capLow + capHigh;
    const usedLow = inmates.filter(x => x && x.wing === "low").length;
    const usedHigh = inmates.filter(x => x && x.wing === "high").length;
    const used = usedLow + usedHigh;
    const freeLow = Math.max(0, capLow - usedLow);
    const freeHigh = Math.max(0, capHigh - usedHigh);
    const free = Math.max(0, cap - used);
    const pct = Math.min(100, Math.round((used / cap) * 100));
    const misplacedHighCount = inmates.filter(x => x && x.requiredSec === "high" && x.wing === "low").length;
    let tension = Math.round(Math.max(0, (pct - 55) * 1.45) + misplacedHighCount * 28);
    tension = Math.max(0, tension - Math.max(0, Number(p.tensionRelief) || 0));
    if (p.riot && p.riot.active) tension = 100;
    tension = Math.max(0, Math.min(100, tension));
    return {
      id: p.id, name: p.name, used, cap, free, pct,
      usedLow, capLow, freeLow, usedHigh, capHigh, freeHigh,
      misplacedHighCount, tension,
      riotActive: !!(p.riot && p.riot.active),
      isFull: free <= 0
    };
  }
  window.getPrisonStats = getPrisonStats;

  function getPrisonsSummary(){
    const list = ensurePrisonsState();
    let used = 0, cap = 0, fullCount = 0, highTensionCount = 0, riotCount = 0;
    list.forEach(p => {
      const s = getPrisonStats(p.id);
      if (!s) return;
      used += s.used; cap += s.cap;
      if (s.isFull) fullCount++;
      if (s.tension >= 70) highTensionCount++;
      if (s.riotActive) riotCount++;
    });
    return { used, cap, free: Math.max(0, cap - used), fullCount, highTensionCount, riotCount };
  }
  window.getPrisonsSummary = getPrisonsSummary;

  function computeAggressivenessForEnq(enq){
    const sev = (enq && enq.severity) || 2;
    const rec = !!(enq && enq.suspect && enq.suspect.casier && enq.suspect.casier.recidive);
    const base = sev >= 4 ? 78 : (sev === 3 ? 62 : (sev === 2 ? 40 : 25));
    return Math.min(96, base + (rec ? 14 : 0));
  }

  function admitInmateToPrison(prisonId, spec){
    const p = getPrisonState(prisonId);
    if (!p) return { ok: false, error: "Établissement introuvable." };
    const st = getPrisonStats(p.id);
    if (st.riotActive) return { ok: false, error: `Émeute en cours à ${p.name} : admissions bloquées.` };
    if (st.free <= 0) return { ok: false, error: `${p.name} est saturé (${st.used}/${st.cap} places).` };
    const aggr = Math.max(10, Math.min(99, Number(spec.aggressiveness) || 40));
    const reqSec = aggr > 50 ? "high" : "low";
    let wing = reqSec;
    let misplaced = false;
    if (reqSec === "high" && st.freeHigh <= 0) {
      wing = "low";
      misplaced = true; // Règle Alertes Spéciales : faute de place en Haute Séc., placement par défaut en Basse Séc. (risque d'émeute)
    } else if (reqSec === "low" && st.freeLow <= 0) {
      wing = "high";
    }
    const now = Date.now();
    const months = Math.max(6, Number(spec.sentenceMonths) || 12);
    const durRealSec = Math.max(120, Math.min(600, months * 12));
    const inm = {
      id: spec.id || `INM_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      name: spec.name || "Détenu",
      enqId: spec.enqId || null,
      charges: spec.charges || "Peine ferme",
      aggressiveness: aggr,
      requiredSec: reqSec,
      wing,
      sentenceMonths: months,
      startAt: now,
      releaseAt: spec.releaseAt || (now + durRealSec * 1000),
      inTransfer: false,
      transferUnitId: null,
      transferToPrisonId: null
    };
    p.inmates.unshift(inm);
    p.ecrousSession = (p.ecrousSession || 0) + 1;
    if (misplaced && typeof logEv === "function") {
      logEv(`⚠️ ${inm.name} (Agressivité ${aggr}%) placé en Basse Sécurité à ${p.name} faute de cellule Haute Sécurité — risque de tension / émeute !`, "warn", "p1");
    }
    return { ok: true, inmate: inm, misplaced };
  }
  window.admitInmateToPrison = admitInmateToPrison;

  function setEnqTargetPrison(enqId, prisonId){
    const enq = findEnq(enqId);
    const p = getPrisonState(prisonId);
    if (!enq || !p || enq.stage !== "attente_prison") return false;
    enq.prisonId = p.id;
    enq.prisonName = p.name;
    enq.prisonType = p.kindLabel;
    enq.prisonPos = p.pos.slice();
    addEnqTimeline(enq, "⛓️", `Affectation pénitentiaire modifiée vers ${p.name}.`);
    if (typeof emit === "function") emit();
    return true;
  }
  window.setEnqTargetPrison = setEnqTargetPrison;

  function reclassifyInmateHighSec(prisonId, inmateId){
    const p = getPrisonState(prisonId);
    if (!p) return false;
    const st = getPrisonStats(p.id);
    if (st.riotActive || st.freeHigh <= 0) return false;
    const inm = (p.inmates || []).find(x => x && x.id === inmateId && x.wing === "low");
    if (!inm) return false;
    inm.wing = "high";
    if (typeof logEv === "function") logEv(`🔒 ${inm.name} transféré en quartier Haute Sécurité à ${p.name} (tension réduite)`, "ok");
    if (typeof emit === "function") emit();
    return true;
  }
  window.reclassifyInmateHighSec = reclassifyInmateHighSec;

  function expandPrisonCells(prisonId){
    const p = getPrisonState(prisonId);
    if (!p) return { ok: false, error: "Prison introuvable." };
    if (typeof spendMoney !== "function" || !spendMoney(PRISON_EXPAND_COST, `Extension +4 cellules · ${p.name}`)) {
      if (typeof logEv === "function") logEv(`🔒 Budget insuffisant pour agrandir ${p.name} (${PRISON_EXPAND_COST.toLocaleString("fr-FR")} € requis).`, "warn");
      return { ok: false, error: "Budget insuffisant." };
    }
    p.capLow = (p.capLow || 8) + 2;
    p.capHigh = (p.capHigh || 4) + 2;
    if (typeof logEv === "function") logEv(`🏗️ Extension validée à ${p.name} : +2 cellules Basse Sécurité & +2 Haute Sécurité (capacité ${p.capLow + p.capHigh} places).`, "ok", "p2");
    if (typeof saveSession === "function") saveSession();
    if (typeof emit === "function") emit();
    return { ok: true, cap: p.capLow + p.capHigh };
  }
  window.expandPrisonCells = expandPrisonCells;

  function triggerPrisonRiot(prisonId, reason){
    const p = getPrisonState(prisonId);
    if (!p || (p.riot && p.riot.active)) return false;
    p.riot = {
      active: true,
      startedAt: Date.now(),
      reason: reason || "Tension carcérale élevée / surpopulation",
      unitId: null,
      unitName: ""
    };
    if (typeof logEv === "function") {
      logEv(`🚨 ÉMEUTE PÉNITENTIAIRE à ${p.name} (${p.riot.reason}) ! Admissions & peines gelées — engagez l'ERIS ou des FDO.`, "bad", "p1");
    }
    if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.showToast === "function") {
      window.R14Rewards.showToast("🚨 Émeute en prison !", `${p.name} : envoyez l'ERIS ou les FDO pour rétablir l'ordre.`, "⛓️");
    }
    if (typeof emit === "function") emit();
    return true;
  }
  window.triggerPrisonRiot = triggerPrisonRiot;

  function dispatchPrisonRiotControl(prisonId, unitId){
    const p = getPrisonState(prisonId);
    if (!p || !p.riot || !p.riot.active || p.riot.unitId) return false;
    const pref = ACT_META.prison_riot.pref;
    let u = unitId ? (G.units || []).find(x => String(x.id) === String(unitId)) : null;
    if (!isEnqUnitFree(u)) {
      const cands = (G.units || [])
        .filter(isEnqUnitFree)
        .map(x => ({ u: x, r: pref.indexOf(x.t) >= 0 ? pref.indexOf(x.t) : 50, d: (typeof km === "function" && Array.isArray(x.pos)) ? km(x.pos, p.pos) : 10 }))
        .sort((a, b) => (a.r - b.r) || (a.d - b.d));
      u = cands[0] ? cands[0].u : null;
    }
    if (!isEnqUnitFree(u)) {
      if (typeof logEv === "function") logEv("⚠️ Aucun équipage ERIS / FDO disponible pour maîtriser l'émeute.", "warn");
      return false;
    }
    if (typeof resetUnitMissionState === "function") resetUnitMissionState(u);
    u.mission = {
      id: "RIOT_" + p.id,
      title: `🚨 Anti-émeute · ${p.name}`,
      fiche: { commune: p.commune, address: p.address, remarks: `Émeute pénitentiaire · ${p.name}` },
      isEnquete: true,
      enqId: "RIOT_" + p.id,
      enqAct: "prison_riot",
      enqDone: false,
      prisonId: p.id,
      prisonName: p.name,
      prisonPos: p.pos.slice()
    };
    p.riot.unitId = u.id;
    p.riot.unitName = u.name;
    if (typeof setLeg === "function") setLeg(u, p.pos.slice(), 3, "go");
    if (typeof say === "function") say(u, `Alerte émeute pénitentiaire à ${p.name} : départ immédiat.`);
    if (typeof logEv === "function") logEv(`🛡️ ${u.name} engagé sur l'émeute pénitentiaire de ${p.name}`, "warn", "p1");
    if (typeof emit === "function") emit();
    return true;
  }
  window.dispatchPrisonRiotControl = dispatchPrisonRiotControl;

  function transferPrisonInmate(fromPrisonId, inmateId, toPrisonId, unitId){
    const pFrom = getPrisonState(fromPrisonId);
    const pTo = getPrisonState(toPrisonId);
    if (!pFrom || !pTo || pFrom.id === pTo.id) return false;
    const stFrom = getPrisonStats(pFrom.id);
    const stTo = getPrisonStats(pTo.id);
    if (stFrom.riotActive || stTo.riotActive) {
      if (typeof logEv === "function") logEv("⚠️ Transfert impossible : une émeute est en cours dans l'un des établissements.", "warn");
      return false;
    }
    if (stTo.free <= 0) {
      if (typeof logEv === "function") logEv(`⚠️ Transfert impossible : ${pTo.name} est complet (${stTo.used}/${stTo.cap}).`, "warn");
      return false;
    }
    const inm = (pFrom.inmates || []).find(x => x && x.id === inmateId && !x.inTransfer);
    if (!inm) return false;
    if (inm.lastTransferredAt && (Date.now() - inm.lastTransferredAt) < 180000) {
      if (typeof logEv === "function") logEv("⚠️ Transfert impossible : ce détenu vient déjà d'être transféré récemment (délai 3 min).", "warn");
      return false;
    }
    inm._transferJustified = !!(stFrom.pct >= 85 || (inm.requiredSec === "high" && inm.wing === "low" && stTo.freeHigh > 0));
    const pref = ACT_META.prison_inter_transfer.pref;
    let u = unitId ? (G.units || []).find(x => String(x.id) === String(unitId)) : null;
    if (!isEnqUnitFree(u)) {
      const cands = (G.units || [])
        .filter(isEnqUnitFree)
        .map(x => ({ u: x, r: pref.indexOf(x.t) >= 0 ? pref.indexOf(x.t) : 50, d: (typeof km === "function" && Array.isArray(x.pos)) ? km(x.pos, pFrom.pos) : 10 }))
        .sort((a, b) => (a.r - b.r) || (a.d - b.d));
      u = cands[0] ? cands[0].u : null;
    }
    if (!isEnqUnitFree(u)) {
      if (typeof logEv === "function") logEv("⚠️ Aucun fourgon TP PEN / TPI / FDO disponible pour ce transfert de détenu.", "warn");
      return false;
    }
    if (typeof resetUnitMissionState === "function") resetUnitMissionState(u);
    inm.inTransfer = true;
    inm.transferUnitId = u.id;
    inm.transferToPrisonId = pTo.id;
    u.mission = {
      id: "TRPR_" + inm.id,
      title: `Transfert Prison · ${inm.name}`,
      fiche: { commune: pFrom.commune, address: pFrom.name, remarks: `Transfert détenu ${pFrom.name} ➔ ${pTo.name}` },
      isEnquete: true,
      enqId: "TRPR_" + inm.id,
      enqAct: "prison_inter_pickup",
      enqDone: false,
      fromPrisonId: pFrom.id,
      toPrisonId: pTo.id,
      inmateId: inm.id,
      inmateName: inm.name,
      prisonName: pTo.name,
      prisonPos: pTo.pos.slice()
    };
    if (typeof setLeg === "function") setLeg(u, pFrom.pos.slice(), 3, "go");
    if (typeof say === "function") say(u, `Ordre de transfert inter-prison : ${inm.name} (${pFrom.name} ➔ ${pTo.name}).`);
    if (typeof logEv === "function") logEv(`🚐 ${u.name} engagé : transfert détenu ${inm.name} (${pFrom.name} ➔ ${pTo.name})`, "ok", "p2");
    if (typeof emit === "function") emit();
    return true;
  }
  window.transferPrisonInmate = transferPrisonInmate;

  function stepPrisons(now){
    const t = now || Date.now();
    const list = ensurePrisonsState();
    let changed = false;
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 5;
    list.forEach(p => {
      if (!p) return;
      if (p.riot && p.riot.active) {
        // Pendant une émeute, les peines sont gelées avec le vrai deltaMs (règle Alertes Spéciales)
        const riotDt = p._lastRiotStepAt ? Math.max(0, Math.min(5000, t - p._lastRiotStepAt)) : 1000;
        p._lastRiotStepAt = t;
        (p.inmates || []).forEach(inm => { if (inm && inm.releaseAt) inm.releaseAt += riotDt; });
        // Vérifier que l'unité anti-émeute est toujours active
        if (p.riot.unitId) {
          const ru = (G.units || []).find(u => u.id === p.riot.unitId);
          const alive = ru && ru.mission && ru.mission.enqAct === "prison_riot" && ru.mission.prisonId === p.id && ru.phase !== "back" && ru.status > 2;
          if (!alive) { p.riot.unitId = null; p.riot.unitName = ""; changed = true; }
        }
        return;
      }
      p._lastRiotStepAt = 0;
      // Fins de peine progressives qui libèrent des places
      const before = (p.inmates || []).length;
      if (before > 0) {
        const released = [];
        p.inmates = p.inmates.filter(inm => {
          if (!inm) return false;
          if (inm.inTransfer) {
            const tu = (G.units || []).find(u => u.id === inm.transferUnitId);
            const alive = tu && tu.mission && tu.mission.inmateId === inm.id && tu.phase !== "back" && tu.status > 2;
            if (!alive) { inm.inTransfer = false; inm.transferUnitId = null; inm.transferToPrisonId = null; }
            return true;
          }
          if (inm.releaseAt && t >= inm.releaseAt) {
            released.push(inm);
            return false;
          }
          return true;
        });
        if (released.length) {
          changed = true;
          if (typeof logEv === "function") {
            logEv(`🔓 Fin de peine à ${p.name} : ${released.map(r => r.name).join(", ")} libéré(s) (+${released.length} place libre).`, "ok");
          }
        }
      }
      // Vérification tension carcérale -> risque d'émeute uniquement si forte tension durable (>= 80 %)
      const st = getPrisonStats(p.id);
      if (st && st.tension >= 80 && st.used >= 4) {
        if (!p.highTensionSince) p.highTensionSince = t;
        const holdMs = Math.max(25000, Math.round(90000 / Math.max(1, spd / 5)));
        if ((t - p.highTensionSince) >= holdMs && Math.random() < 0.04) {
          const why = st.misplacedHighCount > 0
            ? `${st.misplacedHighCount} détenu(s) Haute Sécurité en quartier Basse Sécurité`
            : `Surpopulation critique (${st.used}/${st.cap} places)`;
          triggerPrisonRiot(p.id, why);
          p.highTensionSince = 0;
          changed = true;
        }
      } else {
        p.highTensionSince = 0;
      }
    });
    return changed;
  }
  window.stepPrisons = stepPrisons;

  function isPoliceUnit(u){
    return !!(u && POLICE_TYPES.has(u.t));
  }
  window.isPoliceUnit = isPoliceUnit;

  function pickGavStation(intUnits, scenePos, svc){
    const polUnit = (intUnits || []).find(u => isPoliceUnit(u) && u.t !== "GMAR" && u.t !== "BFL" && !u.sea && !u.isTrailer);
    if (polUnit && Array.isArray(polUnit.homePos)) {
      return { name: polUnit.st || (svc === "POLICE" ? "Commissariat de Police" : "Brigade de Gendarmerie"), pos: polUnit.homePos.slice() };
    }
    const wantType = svc === "POLICE" ? "police" : "gend";
    if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
      const cands = ALL_STATIONS.filter(s => s.cat === "police" && s.type !== "gmar" && s.type !== "bfl" && Array.isArray(s.pos));
      const typed = cands.filter(s => s.type === wantType);
      const pool = typed.length ? typed : cands;
      if (pool.length) {
        const best = (scenePos && typeof km === "function")
          ? pool.slice().sort((a, b) => km(a.pos, scenePos) - km(b.pos, scenePos))[0]
          : pool[0];
        return { name: best.name, pos: best.pos.slice() };
      }
    }
    const fallback = (scenePos && Array.isArray(scenePos)) ? scenePos.slice() : ((typeof DEPT !== "undefined" && DEPT && DEPT.centre_carte) ? DEPT.centre_carte.slice() : [49.1829, -0.3707]);
    return { name: svc === "POLICE" ? "Hôtel de Police" : "Brigade de Gendarmerie", pos: fallback };
  }

  function validCommuneList(){
    const base = (typeof REAL_COMMUNES !== "undefined" && REAL_COMMUNES.length)
      ? REAL_COMMUNES
      : (typeof COMMUNES !== "undefined" ? Object.keys(COMMUNES) : []);
    return base.filter(c => typeof COMMUNES !== "undefined" && COMMUNES[c] && !/^(CSP|CIS|CPI|Compagnie|Commissariat|Hôtel|Brigade|District|Centre|Agence|Service|Urgence|PSIG|SMUR|Ambulance|Dépannage)/i.test(c));
  }

  function genSearchSite(sceneCommune, scenePos){
    const communes = validCommuneList();
    const streets = (typeof RUES !== "undefined" && RUES.length) ? RUES : ["rue de la République", "avenue Jean Jaurès", "impasse des Lilas", "chemin du Moulin", "boulevard Victor Hugo"];
    const chosen = communes.length ? pick(communes) : (sceneCommune || "Secteur");
    const cPos = (typeof COMMUNES !== "undefined" && COMMUNES[chosen]) ? COMMUNES[chosen] : (scenePos || [49.1829, -0.3707]);
    const jitter = [cPos[0] + (Math.random() - 0.5) * 0.012, cPos[1] + (Math.random() - 0.5) * 0.014];
    const num = 2 + Math.floor(Math.random() * 88);
    return {
      commune: chosen,
      address: `${num} ${pick(streets)}, ${chosen}`,
      pos: jitter
    };
  }

  function genSuspect(scen, commune, scenePos){
    const fem = Math.random() < 0.22;
    const prenom = fem
      ? pick((typeof PRE_F !== "undefined" && PRE_F.length) ? PRE_F : ["Julie", "Camille", "Sarah", "Manon"])
      : pick((typeof PRE_H !== "undefined" && PRE_H.length) ? PRE_H : ["Kévin", "Dylan", "Mehdi", "Lucas", "Théo"]);
    const nom = pick((typeof NOM !== "undefined" && NOM.length) ? NOM : ["Morel", "Dupont", "Garnier", "Rousseau", "Lefebvre"]).toUpperCase();
    const age = 19 + Math.floor(Math.random() * 34);
    const birthYear = new Date().getFullYear() - age;
    const birthDate = `${pad2(1 + Math.floor(Math.random() * 28))}/${pad2(1 + Math.floor(Math.random() * 12))}/${birthYear}`;
    const communes = validCommuneList();
    const birthCity = communes.length ? pick(communes) : (commune || ((typeof DEPT !== "undefined" && DEPT && DEPT.chefLieu) || "France"));
    const homeSite = genSearchSite(commune, scenePos);

    const hasCasier = Math.random() < (scen.severity >= 3 ? 0.68 : 0.48);
    const mentions = [];
    if (hasCasier) {
      const nb = Math.random() < 0.45 ? 2 : 1;
      const pool = CASIER_POOL.slice().sort(() => Math.random() - 0.5);
      for (let i = 0; i < nb && i < pool.length; i++) mentions.push(pool[i]);
    }
    const taj = hasCasier || Math.random() < 0.35;

    return {
      prenom,
      nom,
      name: `${prenom} ${nom}`,
      age,
      birthDate,
      birthCity,
      sex: fem ? "femme" : "homme",
      address: homeSite.address,
      profession: pick(PROFESSIONS),
      inGav: !!scen.inGav,
      charges: scen.charges.slice(),
      casier: {
        hasCasier,
        count: mentions.length,
        mentions,
        taj,
        fpr: !scen.inGav,
        recidive: hasCasier && mentions.length >= 2
      },
      antecedents: hasCasier
        ? `Casier judiciaire (${mentions.length} mention${mentions.length > 1 ? "s" : ""})`
        : (taj ? "Casier vierge (B1 néant) · Signalé TAJ" : "Casier judiciaire vierge")
    };
  }

  function buildEnqueteObject(opts){
    ensureStore();
    const scen = ENQ_SCENARIOS[opts.kwId] || DEFAULT_SCEN;
    const court = courtForPos(opts.scenePos);
    const gav = pickGavStation(opts.units || [], opts.scenePos, opts.service);
    const searchSite = genSearchSite(opts.commune, opts.scenePos);
    const interpSite = scen.inGav === false ? genSearchSite(opts.commune, opts.scenePos) : null;
    const suspect = genSuspect(scen, opts.commune, opts.scenePos);
    if (opts.professionHint) suspect.profession = opts.professionHint;
    const idNum = G.nextEnqId++;
    const code = "ENQ-2026-" + pad4(idNum);

    const srcLabel = opts.criseId
      ? `la catastrophe ${opts.criseId} (${opts.crisisPlanCode || "COD"})`
      : `l'intervention #${opts.intId || "17"}`;
    const openMsg = suspect.inGav
      ? `Dossier ${code} ouvert suite à ${srcLabel} : suspect identifié et retenu (${gav.name}). En attente de décision.`
      : `Dossier ${code} ouvert suite à ${srcLabel} : suspect identifié en fuite (fiche FPR). En attente de décision.`;

    return {
      id: code,
      numId: idNum,
      intId: opts.intId || null,
      criseId: opts.criseId || null,
      kwId: opts.kwId || "vol_cambriolage",
      kwLabel: opts.kwLabel || "Affaire judiciaire (17)",
      born: Date.now(),
      updatedAt: Date.now(),
      launched: false,
      launchedAt: null,
      commune: opts.commune || "Secteur",
      sceneAddr: opts.sceneAddr || opts.commune || "Lieu des faits",
      scenePos: (opts.scenePos && Array.isArray(opts.scenePos)) ? opts.scenePos.slice() : gav.pos.slice(),
      isMaritime: !!opts.isMaritime,
      shorePos: (opts.shorePos && Array.isArray(opts.shorePos)) ? opts.shorePos.slice() : null,
      service: opts.service || "POLICE",
      gavStation: gav.name,
      gavPos: gav.pos,
      courtId: court.id,
      courtName: court.name,
      courtCommune: court.commune,
      courtPos: court.pos.slice(),
      prisonId: null,
      prisonName: null,
      prisonType: null,
      prisonPos: null,
      origin: {
        intId: opts.intId || null,
        criseId: opts.criseId || null,
        crisisPlanCode: opts.crisisPlanCode || "",
        openedAtStr: opts.openedAtStr || stamp(),
        kwLabel: opts.kwLabel || "Affaire judiciaire (17)",
        commune: opts.commune || "Secteur",
        address: opts.sceneAddr || opts.commune || "Lieu des faits",
        landmark: opts.landmark || "",
        remarks: opts.remarks || "",
        originFinding: opts.originFinding || "",
        victimsCount: opts.victimsCount || 0,
        unitsNames: opts.unitsNames || ""
      },
      suspect,
      proof: scen.baseProof,
      severity: scen.severity,
      stage: "disponible",
      acts: {
        interpellation: {
          done: suspect.inGav,
          activeUnitId: null,
          targetAddr: interpSite ? interpSite.address : (opts.sceneAddr || opts.commune),
          targetCommune: interpSite ? interpSite.commune : opts.commune,
          targetPos: interpSite ? interpSite.pos : (opts.scenePos || gav.pos.slice()),
          note: suspect.inGav ? "Interpellé sur les lieux lors de l'intervention initiale." : ""
        },
        interrogatoire: { done: false, activeUnitId: null, note: "" },
        perquisition: {
          done: false,
          activeUnitId: null,
          targetPlace: scen.perqPlace,
          targetAddr: searchSite.address,
          targetCommune: searchSite.commune,
          targetPos: searchSite.pos,
          note: ""
        },
        pts: { done: false, activeUnitId: null, note: "" },
        requisition: { done: false, note: "" }
      },
      courtEscortUnitId: null,
      courtEscortUnitName: null,
      prisonEscortUnitId: null,
      prisonEscortUnitName: null,
      tribunalArrivedAt: null,
      instructionStartAt: null,
      instructionDurMs: 0,
      ecrouStartAt: null,
      ecrouDurMs: 0,
      verdict: null,
      timeline: [{ t: stamp(), ico: "📥", msg: openMsg }],
      owner: opts.owner || null
    };
  }

  /**
   * Ajoute un dossier dans « Enquêtes disponibles » à partir d'une intervention 17,
   * sans impacter la fiche d'intervention active et sans le lancer automatiquement.
   */
  function maybeOpenEnqueteFromInt(it, unit){
    if (!it || it.isSecondary || it.isEnquete) return null;
    ensureStore();
    if (G.enquetes.some(e => e.intId === it.id)) return null;

    const kwId = (it.truth && it.truth.id) || (it.fiche && it.fiche.kw) || "";
    const kw = (typeof KW_BY_ID !== "undefined" && KW_BY_ID[kwId]) || it.truth || {};
    const fdoUnits = (it.units || []).filter(isPoliceUnit);
    if (unit && isPoliceUnit(unit) && !fdoUnits.includes(unit)) fdoUnits.push(unit);
    if (!fdoUnits.length) return null;

    const eligible = !!ENQ_SCENARIOS[kwId] || !!kw.fdo || kwId === "rixe";
    if (!eligible) return null;

    const gndFirst = fdoUnits.some(u => ["GEND", "PSIG", "GIGN", "VRI", "VLTT", "GMAR"].includes(u.t)) && !fdoUnits.some(u => u.t === "POLICE");
    const service = gndFirst ? "GEND" : ((typeof fdoTypeFor === "function" && fdoTypeFor(it)) || "POLICE");
    const pos = (typeof locOf === "function" && locOf(it)) || it.pos || null;
    const commune = (it.fiche && it.fiche.commune) || ((typeof DEPT !== "undefined" && DEPT && DEPT.chefLieu) || "Secteur");
    const addr = (it.fiche && it.fiche.address) || commune;
    const landmark = (it.fiche && it.fiche.landmark) || (it.call && it.call.dossier && it.call.dossier.location && it.call.dossier.location.landmark) || "";
    const remarks = (it.fiche && it.fiche.remarks) || (it.call && it.call.dossier && it.call.dossier.details) || "";
    const victimsCount = Array.isArray(it.victims) ? it.victims.length : 0;
    const unitsNames = fdoUnits.map(u => u.name).join(", ");

    const isMarInt = !!(it.maritimeSpot || (it.call && it.call.maritimeSpot) || (typeof isMaritimeMission === "function" && isMaritimeMission(it)));
    const enq = buildEnqueteObject({
      intId: it.id,
      openedAtStr: stamp(it.t0 || Date.now()),
      kwId: kwId || "vol_cambriolage",
      kwLabel: kw.l || "Affaire judiciaire",
      commune,
      sceneAddr: addr,
      landmark,
      remarks,
      victimsCount,
      unitsNames,
      scenePos: pos,
      isMaritime: isMarInt,
      shorePos: (isMarInt && typeof COMMUNES !== "undefined" && COMMUNES[commune]) ? COMMUNES[commune].slice() : null,
      service,
      units: fdoUnits,
      owner: it.owner || null
    });

    G.enquetes.unshift(enq);
    _pruneEnqList();
    if (typeof logEv === "function") logEv(`📥 Nouvelle enquête disponible ${enq.id} (suite à Interv. #${it.id} · ${enq.kwLabel})`, "info", "p3");
    if (typeof emit === "function") emit();
    return enq;
  }
  window.maybeOpenEnqueteFromInt = maybeOpenEnqueteFromInt;

  /**
   * Ouvre un dossier dans « Enquêtes disponibles » lorsqu'une enquête post-catastrophe
   * conclut à une origine suspecte / criminelle.
   */
  function openEnqueteFromCrise(crise, outcome){
    if (!crise) return null;
    ensureStore();
    const existing = G.enquetes.find(e => e.criseId && e.criseId === crise.id);
    if (existing) return existing;

    const svc = (outcome && outcome.service) || (/autoroute|forêt|ferroviaire|gendarmerie/i.test(`${crise.title} ${crise.address || ""}`) ? "GEND" : "POLICE");
    const enq = buildEnqueteObject({
      criseId: crise.id,
      crisisPlanCode: crise.planCode || "Cellule de Crise COD",
      openedAtStr: stamp(crise.born || Date.now()),
      kwId: (outcome && outcome.enqKwId) || "degradations",
      kwLabel: `Origine suspecte · ${crise.title}`,
      commune: crise.commune || "Secteur",
      sceneAddr: crise.address || crise.siteName || crise.commune || "Site catastrophe",
      landmark: crise.siteName || "",
      remarks: (outcome && outcome.detail) || crise.brief || "",
      originFinding: outcome ? `${outcome.originTitle || "Origine suspecte"} — ${outcome.detail || ""}` : "",
      victimsCount: Array.isArray(crise.victims) ? crise.victims.length : 0,
      unitsNames: (outcome && outcome.unitName) || "OPJ / PTS Cellule de Crise",
      scenePos: Array.isArray(crise.pos) ? crise.pos : null,
      isMaritime: !!crise.isMaritime,
      shorePos: Array.isArray(crise.shorePos) ? crise.shorePos : null,
      service: svc,
      professionHint: (outcome && outcome.professionHint) || null
    });

    G.enquetes.unshift(enq);
    _pruneEnqList();
    if (typeof logEv === "function") logEv(`⚖️ Nouvelle enquête judiciaire ${enq.id} (origine suspecte ${crise.id} · ${crise.title})`, "warn", "p1");
    if (typeof emit === "function") emit();
    return enq;
  }
  window.openEnqueteFromCrise = openEnqueteFromCrise;

  /**
   * Génère un dossier d'enquête disponible (pour test ou signalement 17).
   */
  function spawnTestEnquete(kwForce){
    ensureStore();
    const keys = Object.keys(ENQ_SCENARIOS);
    const kwId = (kwForce && ENQ_SCENARIOS[kwForce]) ? kwForce : pick(keys);
    const kw = (typeof KW_BY_ID !== "undefined" && KW_BY_ID[kwId]) || { l: "Affaire judiciaire (17)" };
    const communes = validCommuneList();
    const comm = communes.length ? pick(communes) : ((typeof DEPT !== "undefined" && DEPT && DEPT.chefLieu) || "Secteur");
    const basePos = (typeof COMMUNES !== "undefined" && COMMUNES[comm]) ? COMMUNES[comm].slice() : [49.1829, -0.3707];
    const svc = Math.random() < 0.65 ? "POLICE" : "GEND";
    const enq = buildEnqueteObject({
      intId: -Math.floor((Date.now() % 100000000) + Math.floor(Math.random() * 1000)),
      openedAtStr: stamp(),
      kwId,
      kwLabel: kw.l,
      commune: comm,
      sceneAddr: `${4 + Math.floor(Math.random() * 60)} ${(typeof RUES !== "undefined" && RUES.length) ? pick(RUES) : "rue Principale"}`,
      landmark: "Constatation initiale Forces de l'ordre (17)",
      remarks: "Procès-verbal initial transmis au service d'investigation pour décision de poursuite.",
      victimsCount: Math.random() < 0.5 ? 1 : 0,
      unitsNames: svc === "POLICE" ? "PATROUILLE POLICE 1" : "BRIGADE GENDARMERIE 1",
      scenePos: basePos,
      service: svc,
      units: [],
      owner: (typeof getCurrentUser === "function" && getCurrentUser()) || null
    });
    G.enquetes.unshift(enq);
    _pruneEnqList();
    if (typeof logEv === "function") logEv(`📥 Dossier disponible ${enq.id} (${enq.kwLabel} · ${enq.commune})`, "info", "p2");
    if (typeof emit === "function") emit();
    return enq;
  }
  window.spawnTestEnquete = spawnTestEnquete;

  function findEnq(enqId){
    ensureStore();
    return (G.enquetes || []).find(e => e.id === enqId) || null;
  }

  /**
   * Décision du joueur : lancer l'enquête choisie depuis « Enquêtes disponibles ».
   */
  function launchEnquete(enqId){
    const enq = findEnq(enqId);
    if (!enq || enq.stage !== "disponible") return false;
    enq.launched = true;
    enq.launchedAt = Date.now();
    enq.updatedAt = Date.now();
    enq.stage = enq.suspect.inGav ? "enquete" : "recherche";
    addEnqTimeline(enq, "🚀", `Enquête ${enq.id} officiellement ouverte par le régulateur (${enq.suspect.inGav ? "suspect en GAV" : "avis de recherche FPR actif"}).`);
    if (typeof logEv === "function") logEv(`🕵️ Enquête lancée : ${enq.id} — ${enq.suspect.name} (${enq.kwLabel})`, "ok", "p2");
    if (typeof emit === "function") emit();
    return true;
  }
  window.launchEnquete = launchEnquete;

  const ENQ_NON_GROUND_TYPES = new Set(["BFL", "R_BP", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN"]);
  function isEnqUnitFree(u, opts){
    if (!u || !isPoliceUnit(u) || u.brokenDown) return false;
    const allowSea = !!(opts && opts.allowSea);
    if (!allowSea && (u.sea || ENQ_NON_GROUND_TYPES.has(u.t) || u.isTrailer || u.t === "GMAR")) return false;
    if (allowSea && (ENQ_NON_GROUND_TYPES.has(u.t) && u.t !== "BFL" || u.isTrailer)) return false;
    return (u.status === 1 || u.status === 2) && (!u.mission || u.phase === "back" || u.mission.closed || u.mission.enqDone);
  }

  function getEnqActCandidates(enq, actType){
    if (typeof G === "undefined" || !Array.isArray(G.units)) return [];
    const meta = ACT_META[actType] || ACT_META.perquisition;
    const refPos = targetPosForAct(enq, actType);
    const allowSeaPts = !!(enq && enq.isMaritime && actType === "pts");
    return G.units
      .filter(u => isEnqUnitFree(u, { allowSea: allowSeaPts && (u.t === "GMAR" || u.t === "BFL") }))
      .map(u => {
        const rank = meta.pref.indexOf(u.t);
        const d = (typeof km === "function" && Array.isArray(u.pos) && Array.isArray(refPos))
          ? Math.round(km(u.pos, refPos) * 10) / 10
          : 99;
        return { u, rank: rank === -1 ? 50 : rank, d };
      })
      .sort((a, b) => (a.rank - b.rank) || (a.d - b.d));
  }
  window.getEnqActCandidates = getEnqActCandidates;

  function targetPosForAct(enq, actType, u){
    if (!enq) return [49.1829, -0.3707];
    if (actType === "interpellation") return (enq.acts.interpellation.targetPos || enq.shorePos || enq.scenePos || enq.gavPos).slice();
    if (actType === "perquisition") return (enq.acts.perquisition.targetPos || enq.shorePos || enq.scenePos || enq.gavPos).slice();
    if (actType === "pts") {
      if (enq.isMaritime && enq.shorePos && !(u && (u.sea || u.air || u.t === "GMAR" || u.t === "BFL"))) {
        return enq.shorePos.slice();
      }
      return (enq.scenePos || enq.shorePos || enq.gavPos).slice();
    }
    if (actType === "prison") return (enq.courtPos || enq.gavPos).slice();
    return (enq.gavPos || enq.shorePos || enq.scenePos).slice();
  }

  function addEnqTimeline(enq, ico, msg){
    enq.timeline = enq.timeline || [];
    enq.timeline.unshift({ t: stamp(), ico, msg });
    if (enq.timeline.length > 40) enq.timeline.pop();
    enq.updatedAt = Date.now();
  }

  function activeActForUnit(enq, uId){
    if (!enq) return null;
    if (enq.courtEscortUnitId === uId) return "tribunal";
    if (enq.prisonEscortUnitId === uId) return "prison";
    for (const k of ["interpellation", "interrogatoire", "perquisition", "pts"]) {
      if (enq.acts[k] && enq.acts[k].activeUnitId === uId) return k;
    }
    return null;
  }

  function dispatchEnqueteAct(enqId, actType, unitId){
    const enq = findEnq(enqId);
    if (!enq) return false;
    if (enq.stage === "disponible" || enq.stage === "classee" || enq.stage === "juge" || enq.stage === "ecroue") return false;
    if (actType === "interrogatoire" && !enq.suspect.inGav) return false;
    if (actType === "tribunal" && (enq.stage !== "pret_tribunal" || enq.courtEscortUnitId)) return false;
    if (actType === "prison" && (enq.stage !== "attente_prison" || enq.prisonEscortUnitId)) return false;
    if (actType === "prison" && enq.prisonId) {
      const pSt = getPrisonStats(enq.prisonId);
      if (pSt && pSt.riotActive) {
        if (typeof logEv === "function") logEv(`🚨 Transfert bloqué : une émeute est en cours à ${enq.prisonName}. Rétablissez l'ordre ou choisissez une autre prison.`, "bad");
        return false;
      }
      if (pSt && pSt.isFull) {
        if (typeof logEv === "function") logEv(`⛓️ ${enq.prisonName} est complet (${pSt.used}/${pSt.cap} places). Choisissez un autre établissement, transférez un détenu ou agrandissez la prison.`, "warn");
        return false;
      }
    }
    if (actType !== "tribunal" && actType !== "prison") {
      const a = enq.acts && enq.acts[actType];
      if (!a || a.done || a.activeUnitId) return false;
    }

    let u = unitId ? (G.units || []).find(x => x.id === +unitId) : null;
    const allowSeaForPts = !!(enq && enq.isMaritime && actType === "pts" && u && (u.t === "GMAR" || u.t === "BFL"));
    if (!isEnqUnitFree(u, { allowSea: allowSeaForPts })) {
      const cands = getEnqActCandidates(enq, actType);
      u = cands.length ? cands[0].u : null;
    }
    if (!isEnqUnitFree(u, { allowSea: !!(enq && enq.isMaritime && actType === "pts" && u && (u.t === "GMAR" || u.t === "BFL")) })) {
      if (typeof logEv === "function") logEv(`⚠️ Aucun équipage FDO disponible pour : ${(ACT_META[actType] || {}).label || actType}`, "warn");
      return false;
    }

    if (u.phase === "back" && u.mission && !u.mission.isEnquete && !u.mission.isSecondary && typeof addIntLog === "function") {
      addIntLog(u.mission, `${u.name} redéployé sur une enquête judiciaire pendant son retour`, "🔁");
    }
    if (typeof resetUnitMissionState === "function") resetUnitMissionState(u);
    u.hold = false;
    u.talk = null;
    u.releasedByCta = false;
    u.shownStatus = undefined;

    const meta = ACT_META[actType] || ACT_META.perquisition;
    const tgtPos = targetPosForAct(enq, actType, u);
    const missionAct = actType === "tribunal"
      ? "tribunal_pickup"
      : (actType === "prison" ? "prison_pickup" : actType);
    const destLabel = actType === "perquisition"
      ? enq.acts.perquisition.targetAddr
      : (actType === "pts"
        ? enq.sceneAddr
        : (actType === "interpellation"
          ? enq.acts.interpellation.targetAddr
          : (actType === "prison" ? enq.courtName : enq.gavStation)));

    u.mission = {
      id: enq.id,
      title: `${meta.short} · ${enq.suspect.name}`,
      fiche: { commune: enq.commune, address: destLabel, remarks: `${meta.label} (${enq.id})` },
      isEnquete: true,
      enqId: enq.id,
      enqAct: missionAct,
      enqDone: false,
      courtName: enq.courtName,
      courtPos: enq.courtPos.slice(),
      prisonName: enq.prisonName || null,
      prisonPos: Array.isArray(enq.prisonPos) ? enq.prisonPos.slice() : null
    };

    if (actType === "tribunal") {
      enq.courtEscortUnitId = u.id;
      enq.courtEscortUnitName = u.name;
      enq._courtArrived = false;
      enq.tribunalArrivedAt = null;
      enq.instructionStartAt = null;
      enq.instructionDurMs = 0;
      enq._courtDropLogged = false;
      enq._courtHandoverLogged = false;
      enq.stage = "en_transfert";
      addEnqTimeline(enq, "🚐", `${u.name} engagé pour prise en charge GAV (${enq.gavStation}) et transfèrement vers ${enq.courtName}.`);
    } else if (actType === "prison") {
      enq.prisonEscortUnitId = u.id;
      enq.prisonEscortUnitName = u.name;
      enq._prisonArrived = false;
      enq.prisonArrivedAt = null;
      enq.ecrouStartAt = null;
      enq.ecrouDurMs = 0;
      enq._prisonDropLogged = false;
      enq.stage = "transfert_prison";
      addEnqTimeline(enq, "⛓️", `${u.name} engagé pour extraction depuis ${enq.courtName} et transfèrement vers ${enq.prisonName}.`);
    } else {
      enq.acts[actType].activeUnitId = u.id;
      addEnqTimeline(enq, "🚓", `${u.name} engagé · ${meta.label} (${destLabel}).`);
    }

    if (typeof setLeg === "function") setLeg(u, tgtPos, 3, "go");
    if (typeof say === "function") say(u, `Ordre judiciaire reçu (${enq.id}) : ${meta.label} -> ${destLabel}`, "out");
    if (typeof logEv === "function") logEv(`⚖️ ${u.name} engagé : ${meta.label} (${enq.id})`, "ok", "p2");
    if (typeof emit === "function") emit();
    return true;
  }
  window.dispatchEnqueteAct = dispatchEnqueteAct;

  function runEnqueteRequisition(enqId){
    const enq = findEnq(enqId);
    if (!enq || enq.stage === "disponible" || !enq.acts || !enq.acts.requisition || enq.acts.requisition.done) return false;
    enq.acts.requisition.done = true;
    enq.acts.requisition.note = "Réquisitions caméras urbaines & bornage téléphonique positifs : itinéraire du suspect confirmé.";
    enq.proof = Math.min(100, (enq.proof || 0) + 15);
    addEnqTimeline(enq, "📹", "Réquisitions vidéo & bornage téléphonique exploitées (+15 % preuves).");
    if (typeof addScore === "function") addScore(10, `Réquisitions judiciaires (${enq.id})`);
    if (typeof emit === "function") emit();
    return true;
  }
  window.runEnqueteRequisition = runEnqueteRequisition;

  function requestParquetDeferrement(enqId){
    const enq = findEnq(enqId);
    if (!enq || (enq.stage !== "enquete" && enq.stage !== "recherche")) return false;
    if (!enq.suspect.inGav) {
      if (typeof logEv === "function") logEv(`⚠️ Impossible de déférer ${enq.id} : le suspect est toujours en fuite.`, "warn");
      return false;
    }
    enq.stage = "pret_tribunal";
    const avis = enq.proof >= 75 ? "dossier très solide (comparution immédiate)"
      : (enq.proof >= 45 ? "charges suffisantes" : "dossier fragile — risque de relaxe");
    addEnqTimeline(enq, "📋", `Parquet avisé : déferrement autorisé vers ${enq.courtName} (${avis}).`);
    if (typeof logEv === "function") logEv(`📋 ${enq.id} : Parquet autorise le transfert vers ${enq.courtName}`, "ok", "p2");
    if (typeof emit === "function") emit();
    return true;
  }
  window.requestParquetDeferrement = requestParquetDeferrement;

  function dismissEnquete(enqId){
    const enq = findEnq(enqId);
    if (!enq || (enq.stage !== "disponible" && enq.stage !== "enquete" && enq.stage !== "recherche" && enq.stage !== "pret_tribunal")) return false;
    enq.stage = "classee";
    // Rappeler immédiatement tous les moyens encore engagés sur ce dossier judiciaire
    if (typeof G !== "undefined" && Array.isArray(G.units)) {
      G.units.forEach(u => {
        if (u && u.mission && u.mission.isEnquete && u.mission.enqId === enq.id && u.phase !== "back" && u.status !== 2) {
          u.mission.enqDone = true;
          u.hold = false;
          u.talk = null;
          if (typeof returnToCaserne === "function") returnToCaserne(u);
        }
      });
    }
    if (enq.acts && typeof enq.acts === "object") {
      Object.values(enq.acts).forEach(a => { if (a) a.activeUnitId = null; });
    }
    enq.activeActId = null;
    enq.activeActUnitId = null;
    addEnqTimeline(enq, "📁", "Affaire classée sans suite sur décision du régulateur.");
    if (typeof emit === "function") emit();
    return true;
  }
  window.dismissEnquete = dismissEnquete;

  function speedFactorSec(baseSec){
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 10;
    return Math.max(2, Math.round(baseSec * (10 / Math.max(2, Math.min(25, spd)))));
  }

  function onEnqUnitArrive(u, now){
    if (!u || !u.mission || !u.mission.isEnquete) return false;
    const it = u.mission;
    const act = it.enqAct || "perquisition";
    const metaKey = act === "tribunal_pickup" ? "tribunal" : (act === "prison_pickup" ? "prison" : (act === "prison_inter_pickup" ? "prison_inter_transfer" : act));
    const meta = ACT_META[metaKey] || ACT_META.perquisition;
    u.status = 4;
    u.phase = "scene";
    u.sceneAt = now || Date.now();
    u.sceneDur = speedFactorSec(meta.sec) * 1000;
    u.reportAt = (now || Date.now()) + Math.min(u.sceneDur * 0.55, 4500);
    if (typeof say === "function") say(u, `Sur place · ${meta.label} en cours (${it.enqId})`);
    if (typeof logEv === "function") logEv(`📍 ${u.name} sur place pour ${meta.label} (${it.enqId})`, "ok");
    return true;
  }
  window.onEnqUnitArrive = onEnqUnitArrive;

  function onEnqSceneDone(u, now){
    if (!u || !u.mission || !u.mission.isEnquete) return false;
    const it = u.mission;
    const enq = findEnq(it.enqId);
    const act = it.enqAct;
    const scen = enq ? (ENQ_SCENARIOS[enq.kwId] || DEFAULT_SCEN) : DEFAULT_SCEN;

    if (act === "prison_riot") {
      const p = getPrisonState(it.prisonId);
      if (p && p.riot) {
        p.riot.active = false;
        p.riot.unitId = null;
        p.riot.unitName = "";
        p.highTensionSince = 0;
        // Profiter de la reprise en main pour replacer si possible un détenu Haute Séc. si une cellule s'est libérée
        const st = getPrisonStats(p.id);
        if (st && st.freeHigh > 0) {
          let moved = 0;
          (p.inmates || []).forEach(inm => {
            if (inm && inm.requiredSec === "high" && inm.wing === "low" && moved < st.freeHigh) {
              inm.wing = "high"; moved++;
            }
          });
        }
      }
      if (typeof markUnitMissionCompleted === "function") markUnitMissionCompleted(u);
      if (typeof addScore === "function") addScore(40, `Émeute pénitentiaire maîtrisée (${it.prisonName})`);
      if (typeof awardMoney === "function") awardMoney(u.t === "ERIS" ? 4500 : 3500, `Ordre rétabli à ${it.prisonName} (${u.name})`);
      if (typeof logEv === "function") logEv(`🛡️ ${u.name} a rétabli l'ordre à ${it.prisonName} — établissement réouvert !`, "ok", "p1");
      if (typeof say === "function") say(u, `Ordre rétabli à ${it.prisonName}, quartiers sécurisés.`);
      it.enqDone = true;
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      if (typeof emit === "function") emit();
      return true;
    }

    if (act === "prison_inter_pickup") {
      const pTo = getPrisonState(it.toPrisonId);
      it.enqAct = "prison_inter_transfer";
      it.enqDone = false;
      it.title = `Transfert Prison · ${it.inmateName || "Détenu"}`;
      if (typeof say === "function") say(u, `Détenu ${it.inmateName || ""} embarqué · transfert sous escorte vers ${it.prisonName} (Statut 7).`);
      if (typeof logEv === "function") logEv(`🚐 ${u.name} transfère ${it.inmateName || "détenu"} vers ${it.prisonName}`, "ok", "p2");
      if (typeof setLeg === "function" && pTo && Array.isArray(pTo.pos)) setLeg(u, pTo.pos.slice(), 7, "toHosp");
      if (typeof emit === "function") emit();
      return true;
    }

    if (act === "tribunal_pickup" && enq) {
      it.enqAct = "tribunal_escort";
      it.enqDone = false;
      it.title = `Escorte Tribunal · ${enq.suspect.name}`;
      enq.stage = "en_transfert";
      addEnqTimeline(enq, "🚐", `${u.name} prend en charge ${enq.suspect.name} · route vers ${enq.courtName}.`);
      if (typeof say === "function") say(u, `Levée d'écrou effectuée · détenu sous escorte vers ${enq.courtName} (Statut 7).`);
      if (typeof logEv === "function") logEv(`🚐 ${u.name} transfère ${enq.suspect.name} vers ${enq.courtName} (${enq.id})`, "ok", "p2");
      if (typeof setLeg === "function") setLeg(u, enq.courtPos.slice(), 7, "toHosp");
      if (typeof emit === "function") emit();
      return true;
    }

    if (act === "prison_pickup" && enq) {
      it.enqAct = "prison_escort";
      it.enqDone = false;
      it.title = `Transfert Prison · ${enq.suspect.name}`;
      enq.stage = "transfert_prison";
      addEnqTimeline(enq, "⛓️", `${u.name} extrait le condamné ${enq.suspect.name} du ${enq.courtName} · route vers ${enq.prisonName}.`);
      if (typeof say === "function") say(u, `Condamné pris en charge au greffe · escorte vers ${enq.prisonName} (Statut 7).`);
      if (typeof logEv === "function") logEv(`⛓️ ${u.name} transfère le condamné ${enq.suspect.name} vers ${enq.prisonName} (${enq.id})`, "ok", "p2");
      if (typeof setLeg === "function" && Array.isArray(enq.prisonPos)) setLeg(u, enq.prisonPos.slice(), 7, "toHosp");
      if (typeof emit === "function") emit();
      return true;
    }

    if (enq && enq.acts && enq.acts[act]) {
      const a = enq.acts[act];
      a.done = true;
      a.activeUnitId = null;
      if (act === "interpellation") {
        enq.suspect.inGav = true;
        if (enq.suspect.casier) enq.suspect.casier.fpr = false;
        if (enq.stage === "recherche") enq.stage = "enquete";
        a.note = `${u.name} a interpellé ${enq.suspect.name} et l'a placé en GAV (${enq.gavStation}).`;
        enq.proof = Math.min(100, (enq.proof || 0) + 15);
        addEnqTimeline(enq, "🚔", `Suspect interpellé et placé en garde à vue à ${enq.gavStation} (+15 % preuves).`);
        if (typeof addScore === "function") addScore(20, `Interpellation suspect (${enq.id})`);
      } else if (act === "interrogatoire") {
        a.note = scen.interroNote;
        enq.proof = Math.min(100, (enq.proof || 0) + 25);
        addEnqTimeline(enq, "🎙️", `Audition OPJ terminée : ${scen.interroNote} (+25 % preuves).`);
        if (typeof addScore === "function") addScore(15, `Interrogatoire judiciaire (${enq.id})`);
      } else if (act === "perquisition") {
        a.note = scen.perqFound;
        enq.proof = Math.min(100, (enq.proof || 0) + 30);
        addEnqTimeline(enq, "🚪", `Perquisition (${a.targetAddr}) : ${scen.perqFound} (+30 % preuves).`);
        if (typeof addScore === "function") addScore(25, `Perquisition réussie (${enq.id})`);
      } else if (act === "pts") {
        a.note = scen.ptsFound;
        enq.proof = Math.min(100, (enq.proof || 0) + 20);
        addEnqTimeline(enq, "🔬", `Expertise PTS : ${scen.ptsFound} (+20 % preuves).`);
        if (typeof addScore === "function") addScore(20, `Expertise PTS (${enq.id})`);
      }
      if (typeof logEv === "function") logEv(`✅ ${enq.id} · ${(ACT_META[act] || {}).label || act} terminé(e) (Solidité : ${enq.proof}%)`, "ok");
    }

    it.enqDone = true;
    if (typeof returnToCaserne === "function") returnToCaserne(u);
    if (typeof emit === "function") emit();
    return true;
  }
  window.onEnqSceneDone = onEnqSceneDone;

  function getInstructionSteps(enq, progress){
    const steps = [
      { key: "greffe", label: "Présentation au Parquet & enregistrement au greffe", start: 0, end: 0.30 },
      { key: "instruction", label: "Instruction du dossier & audition devant le magistrat", start: 0.30, end: 0.72 },
      { key: "delibere", label: "Délibéré du Tribunal & rédaction du jugement", start: 0.72, end: 1.0 }
    ];
    let current = steps[0];
    for (const s of steps) {
      if (progress >= s.start) current = s;
    }
    return { steps, current };
  }

  function getInstructionInfo(enq, now){
    if (!enq) return null;
    const t = now || Date.now();
    const start = enq.instructionStartAt || enq.tribunalArrivedAt || t;
    const dur = Math.max(1000, enq.instructionDurMs || speedFactorSec(20) * 1000);
    const elapsed = Math.max(0, t - start);
    const remMs = Math.max(0, dur - elapsed);
    const pct = Math.max(0, Math.min(100, Math.round((elapsed / dur) * 100)));
    const { steps, current } = getInstructionSteps(enq, elapsed / dur);
    return {
      start,
      dur,
      elapsed,
      remMs,
      remSec: Math.ceil(remMs / 1000),
      pct,
      stepKey: current.key,
      stepLabel: current.label,
      steps
    };
  }
  window.getEnqInstructionInfo = getInstructionInfo;

  function startTribunalInstruction(enq, now, unitName){
    if (!enq) return;
    const ts = now || Date.now();
    const alreadyInTrial = enq.stage === "au_tribunal" && enq.instructionStartAt;
    enq.stage = "au_tribunal";
    enq._courtArrived = true;
    enq._orphanSeenAt = null;
    if (!enq.tribunalArrivedAt) enq.tribunalArrivedAt = ts;
    if (!enq.instructionStartAt) enq.instructionStartAt = ts;
    if (!enq.instructionDurMs) enq.instructionDurMs = speedFactorSec(20) * 1000;
    if (unitName) enq.courtEscortUnitName = unitName;
    if (!alreadyInTrial && !enq._courtDropLogged) {
      enq._courtDropLogged = true;
      const durSec = Math.round(enq.instructionDurMs / 1000);
      addEnqTimeline(enq, "⚖️", `${unitName || "Convoi judiciaire"} arrivé au ${enq.courtName} : suspect remis au greffe, instruction en cours (~${durSec} s).`);
    }
  }

  function startPrisonIntake(enq, now, unitName){
    if (!enq) return;
    const ts = now || Date.now();
    const already = enq.stage === "ecrou_en_cours" && enq.ecrouStartAt;
    enq.stage = "ecrou_en_cours";
    enq._prisonArrived = true;
    enq._orphanSeenAt = null;
    if (!enq.prisonArrivedAt) enq.prisonArrivedAt = ts;
    if (!enq.ecrouStartAt) enq.ecrouStartAt = ts;
    if (!enq.ecrouDurMs) enq.ecrouDurMs = speedFactorSec(5) * 1000;
    if (unitName) enq.prisonEscortUnitName = unitName;
    if (!already && !enq._prisonDropLogged) {
      enq._prisonDropLogged = true;
      addEnqTimeline(enq, "🏛️", `${unitName || "Convoi pénitentiaire"} arrivé à ${enq.prisonName} : formalités d'écrou et fouille au greffe pénitentiaire.`);
    }
  }

  function finalizePrisonEcrou(enq, unitName, now){
    if (!enq || enq.stage === "ecroue") return false;
    const months = (enq.verdict && enq.verdict.prisonMonths) || 12;
    const monthsTxt = enq.verdict && enq.verdict.prisonMonths ? `${enq.verdict.prisonMonths} mois` : "exécution de peine";
    // Admission réelle dans la gestion des places de la prison cible (ou repli vers une prison libre si saturée entre-temps)
    let targetPrisonId = enq.prisonId;
    let adm = targetPrisonId ? admitInmateToPrison(targetPrisonId, {
      name: (enq.suspect && enq.suspect.name) || enq.id,
      enqId: enq.id,
      charges: (enq.suspect && Array.isArray(enq.suspect.charges) ? enq.suspect.charges.join(", ") : enq.kwLabel),
      aggressiveness: computeAggressivenessForEnq(enq),
      sentenceMonths: months
    }) : { ok: false };
    if (!adm.ok) {
      const alt = ensurePrisonsState().find(p => { const s = getPrisonStats(p.id); return s && !s.riotActive && s.free > 0; });
      if (alt) {
        enq.prisonId = alt.id;
        enq.prisonName = alt.name;
        enq.prisonType = alt.kindLabel;
        adm = admitInmateToPrison(alt.id, {
          name: (enq.suspect && enq.suspect.name) || enq.id,
          enqId: enq.id,
          charges: (enq.suspect && Array.isArray(enq.suspect.charges) ? enq.suspect.charges.join(", ") : enq.kwLabel),
          aggressiveness: computeAggressivenessForEnq(enq),
          sentenceMonths: months
        });
      }
    }
    if (!adm || !adm.ok) {
      enq.stage = "attente_prison";
      enq.prisonEscortUnitId = null;
      enq.ecrouStartAt = null;
      enq._orphanSeenAt = null;
      addEnqTimeline(enq, "⚠️", `Écrou impossible à ${enq.prisonName || "la prison"} : tous les établissements sont complets ou en émeute. Réessayez plus tard.`);
      if (typeof logEv === "function") logEv(`⛔ Écrou différé pour ${enq.suspect ? enq.suspect.name : enq.id} : aucune place de prison disponible.`, "warn", "p1");
      return false;
    }
    enq.stage = "ecroue";
    enq.ecrouAt = now || Date.now();
    enq.prisonEscortUnitId = null;
    enq._orphanSeenAt = null;
    const wingNote = adm.inmate
      ? ` · Quartier ${adm.inmate.wing === "high" ? "Haute Sécurité" : "Basse Sécurité"}${adm.misplaced ? " (⚠️ Haute Séc. saturée)" : ""}`
      : "";
    addEnqTimeline(enq, "🔒", `Écrou validé au greffe de ${enq.prisonName} (${unitName || enq.prisonEscortUnitName || "Escorte"}) : ${enq.suspect.name} incarcéré pour ${monthsTxt}${wingNote}.`);
    if (typeof addScore === "function") addScore(25, `Transfèrement prison (${enq.id})`);
    if (typeof awardMoney === "function") awardMoney(1500, `Écrou pénitentiaire validé (${enq.prisonName})`);
    if (typeof logEv === "function") logEv(`🔒 ${enq.suspect.name} écroué à ${enq.prisonName}${wingNote} (+25 pts · +1 500 €)`, "ok", "p2");
    if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.evaluateEnqueteReward === "function") {
      window.R14Rewards.evaluateEnqueteReward(enq, "ecrou");
    }
    return true;
  }

  function finalizeEnqueteTrial(enq, now){
    if (!enq || enq.stage === "attente_prison" || enq.stage === "juge" || enq.stage === "ecroue") return false;
    const v = computeVerdict(enq);
    enq.verdict = v;
    enq.courtEscortUnitId = null;
    enq.instructionCompletedAt = now || Date.now();
    enq._orphanSeenAt = null;
    if (v.needsPrisonTransfer && v.prisonName) {
      enq.prisonId = v.prisonId;
      enq.prisonName = v.prisonName;
      enq.prisonType = v.prisonType;
      enq.prisonPos = v.prisonPos;
      enq.stage = "attente_prison";
      addEnqTimeline(enq, "⚖️", `Verdict (${enq.courtName}) : ${v.label} — Transfèrement pénitentiaire requis vers ${v.prisonName}.`);
    } else {
      enq.stage = "juge";
      addEnqTimeline(enq, v.outcome === "relaxe" ? "⚠️" : "⚖️", `Verdict (${enq.courtName}) : ${v.label} — ${v.sentence}`);
    }
    if (typeof addScore === "function") addScore(v.bonusScore, `Jugement ${enq.id} (${v.outcome})`);
    if (typeof awardMoney === "function" && v.outcome !== "relaxe") {
      const moneyGain = v.outcome === "condamne" ? ((enq.proof || 0) >= 75 ? 4000 : 2500) : 1200;
      awardMoney(moneyGain, `Enquête judiciaire jugée (${enq.id})`);
    }
    if (typeof logEv === "function") logEv(`⚖️ Verdict ${enq.id} (${enq.suspect.name}) : ${v.label} (${v.bonusScore >= 0 ? "+" : ""}${v.bonusScore} pts)`, v.outcome === "relaxe" ? "warn" : "ok", "p2");
    if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.evaluateEnqueteReward === "function") {
      window.R14Rewards.evaluateEnqueteReward(enq, "trial");
    }
    return true;
  }

  function stepEnquetes(now){
    const t = now || Date.now();
    let changed = stepPrisons(t);
    const list = G.enquetes || [];
    if (!list.length) {
      if (changed && typeof emit === "function") emit();
      return changed;
    }

    for (const enq of list) {
      if (!enq) continue;

      if (enq.stage === "au_tribunal") {
        if (!enq.instructionStartAt || !enq.instructionDurMs) {
          startTribunalInstruction(enq, t, enq.courtEscortUnitName);
          changed = true;
        }
        const info = getInstructionInfo(enq, t);
        if (info && info.remMs <= 0) {
          if (finalizeEnqueteTrial(enq, t)) changed = true;
        }
        continue;
      }

      if (enq.stage === "ecrou_en_cours") {
        if (!enq.ecrouStartAt || !enq.ecrouDurMs) {
          startPrisonIntake(enq, t, enq.prisonEscortUnitName);
          changed = true;
        }
        const unit = enq.prisonEscortUnitId ? (G.units || []).find(u => u.id === enq.prisonEscortUnitId) : null;
        const unitDoneOrLeft = !unit || !unit.mission || unit.mission.enqId !== enq.id || unit.mission.enqDone || unit.phase === "back" || unit.status <= 2;
        if (unitDoneOrLeft && (t - (enq.ecrouStartAt || t)) >= (enq.ecrouDurMs || speedFactorSec(5) * 1000)) {
          if (finalizePrisonEcrou(enq, unit ? unit.name : enq.prisonEscortUnitName, t)) changed = true;
        }
        continue;
      }

      if (enq.stage === "en_transfert") {
        const u = enq.courtEscortUnitId ? (G.units || []).find(x => x.id === enq.courtEscortUnitId) : null;
        const activeStatus = u && (u.status === "A" || u.status > 2);
        const unitActiveOnLeg = u && u.mission && u.mission.isEnquete && u.mission.enqId === enq.id && !u.mission.enqDone && u.phase !== "back" && activeStatus;
        if (unitActiveOnLeg) {
          enq._orphanSeenAt = null;
          continue;
        }
        // Ne promouvoir au Tribunal que si l'arrivée physique au greffe (onEnqArriveCourt) a effectivement eu lieu.
        const arrivedAtCourt = !!(enq._courtArrived || enq.tribunalArrivedAt);
        const arrivedByMission = arrivedAtCourt && u && u.mission && u.mission.enqId === enq.id && (u.mission.enqDone || u.phase === "back") && (u.mission.enqAct === "tribunal_escort" || u.mission.enqAct === "tribunal");
        if (arrivedByMission) {
          startTribunalInstruction(enq, t, u.name);
          enq.courtEscortUnitId = null;
          changed = true;
          continue;
        }
        if (!enq._orphanSeenAt) {
          enq._orphanSeenAt = t;
        } else if (t - enq._orphanSeenAt >= 2000) {
          enq._orphanSeenAt = null;
          const prevName = u ? u.name : (enq.courtEscortUnitName || "Escorte");
          enq.courtEscortUnitId = null;
          enq._courtArrived = false;
          enq.tribunalArrivedAt = null;
          enq.stage = "pret_tribunal";
          addEnqTimeline(enq, "⚠️", `Escorte tribunal interrompue ou désynchronisée (${prevName}) — dossier remis prêt pour transfert vers ${enq.courtName}.`);
          changed = true;
        }
        continue;
      }

      if (enq.stage === "transfert_prison") {
        const u = enq.prisonEscortUnitId ? (G.units || []).find(x => x.id === enq.prisonEscortUnitId) : null;
        const activeStatus = u && (u.status === "A" || u.status > 2);
        const unitActiveOnLeg = u && u.mission && u.mission.isEnquete && u.mission.enqId === enq.id && !u.mission.enqDone && u.phase !== "back" && activeStatus;
        if (unitActiveOnLeg) {
          enq._orphanSeenAt = null;
          continue;
        }
        // Ne promouvoir en écrou que si l'arrivée physique à la prison (onEnqArriveCourt) a effectivement eu lieu.
        const arrivedAtPrison = !!(enq._prisonArrived || enq.prisonArrivedAt || enq.ecrouStartAt);
        const arrivedByMission = arrivedAtPrison && u && u.mission && u.mission.enqId === enq.id && (u.mission.enqDone || u.phase === "back") && u.mission.enqAct === "prison_escort";
        if (arrivedByMission) {
          startPrisonIntake(enq, t, u.name);
          enq.prisonEscortUnitId = null;
          changed = true;
          continue;
        }
        if (!enq._orphanSeenAt) {
          enq._orphanSeenAt = t;
        } else if (t - enq._orphanSeenAt >= 2000) {
          enq._orphanSeenAt = null;
          const prevName = u ? u.name : (enq.prisonEscortUnitName || "Escorte");
          enq.prisonEscortUnitId = null;
          enq._prisonArrived = false;
          enq.prisonArrivedAt = null;
          enq.stage = "attente_prison";
          addEnqTimeline(enq, "⚠️", `Transfèrement pénitentiaire interrompu (${prevName}) — dossier remis en attente de transfert vers ${enq.prisonName}.`);
          changed = true;
        }
        continue;
      }

      if (enq.stage === "enquete" || enq.stage === "recherche") {
        // Détection des actes orphelins sur enq.acts[k].activeUnitId ainsi que le champ legacy enq.activeActUnitId
        if (enq.acts && typeof enq.acts === "object") {
          Object.keys(enq.acts).forEach(actKey => {
            const actObj = enq.acts[actKey];
            if (!actObj || !actObj.activeUnitId) return;
            const au = (G.units || []).find(x => x.id === actObj.activeUnitId);
            const activeStatus = au && (au.status === "A" || au.status > 2);
            const unitActive = au && au.mission && au.mission.isEnquete && au.mission.enqId === enq.id && !au.mission.enqDone && au.phase !== "back" && activeStatus;
            if (!unitActive) {
              if (!actObj._orphanSeenAt) actObj._orphanSeenAt = t;
              else if (t - actObj._orphanSeenAt >= 2000) {
                actObj._orphanSeenAt = null;
                actObj.activeUnitId = null;
                if (actObj.status === "en_cours") actObj.status = "dispo";
                changed = true;
              }
            } else {
              actObj._orphanSeenAt = null;
            }
          });
        }
        if (enq.activeActUnitId) {
          const u = (G.units || []).find(x => x.id === enq.activeActUnitId);
          const activeStatus = u && (u.status === "A" || u.status > 2);
          const unitActive = u && u.mission && u.mission.isEnquete && u.mission.enqId === enq.id && !u.mission.enqDone && u.phase !== "back" && activeStatus;
          if (!unitActive) {
            if (!enq._orphanSeenAt) {
              enq._orphanSeenAt = t;
            } else if (t - enq._orphanSeenAt >= 2000) {
              enq._orphanSeenAt = null;
              enq.activeActId = null;
              enq.activeActUnitId = null;
              changed = true;
            }
          } else {
            enq._orphanSeenAt = null;
          }
        }
      }
    }

    if (changed && typeof emit === "function") emit();
    return changed;
  }
  window.stepEnquetes = stepEnquetes;

  function shiftEnquetesTimers(deltaMs){
    if (!deltaMs) return;
    for (const enq of (G.enquetes || [])) {
      if (!enq) continue;
      if (enq.instructionStartAt) enq.instructionStartAt += deltaMs;
      if (enq.tribunalArrivedAt) enq.tribunalArrivedAt += deltaMs;
      if (enq.prisonArrivedAt) enq.prisonArrivedAt += deltaMs;
      if (enq.ecrouStartAt) enq.ecrouStartAt += deltaMs;
      if (enq._orphanSeenAt) enq._orphanSeenAt += deltaMs;
    }
    if (Array.isArray(G.prisons)) {
      G.prisons.forEach(p => {
        if (!p) return;
        if (p.highTensionSince) p.highTensionSince += deltaMs;
        if (p.riot && p.riot.startedAt) p.riot.startedAt += deltaMs;
        if (p._lastRiotStepAt) p._lastRiotStepAt += deltaMs;
        (p.inmates || []).forEach(inm => {
          if (!inm) return;
          if (inm.startAt) inm.startAt += deltaMs;
          if (inm.releaseAt) inm.releaseAt += deltaMs;
        });
      });
    }
  }
  window.shiftEnquetesTimers = shiftEnquetesTimers;

  function rescaleEnquetesTimers(oldS, newS, now){
    if (!oldS || !newS || oldS === newS) return;
    const t = now || simNow();
    const clampSpd = s => Math.max(2, Math.min(25, s));
    const kInstr = (10 / clampSpd(newS)) / (10 / clampSpd(oldS));
    const ratio = oldS / newS;
    for (const enq of (G.enquetes || [])) {
      if (!enq) continue;
      if (enq.instructionStartAt && enq.instructionDurMs && enq.stage === "au_tribunal") {
        const elapsed = Math.max(0, t - enq.instructionStartAt);
        const newElapsed = elapsed * kInstr;
        enq.instructionDurMs = enq.instructionDurMs * kInstr;
        enq.instructionStartAt = t - newElapsed;
      }
      if (enq.ecrouStartAt && enq.ecrouDurMs && enq.stage === "ecrou_en_cours") {
        const elapsed = Math.max(0, t - enq.ecrouStartAt);
        const newElapsed = elapsed * kInstr;
        enq.ecrouDurMs = enq.ecrouDurMs * kInstr;
        enq.ecrouStartAt = t - newElapsed;
      }
    }
    if (Array.isArray(G.prisons)) {
      G.prisons.forEach(p => {
        if (!p) return;
        if (p.highTensionSince && p.highTensionSince < t) {
          p.highTensionSince = t - Math.max(0, t - p.highTensionSince) * ratio;
        }
      });
    }
  }
  window.rescaleEnquetesTimers = rescaleEnquetesTimers;

  function onEnqArriveCourt(u, now){
    if (!u || !u.mission || !u.mission.isEnquete) return false;
    const ts = now || Date.now();
    const it = u.mission;
    if (it.enqAct === "prison_inter_transfer") {
      u.status = 8;
      u.phase = "atHosp";
      u.sceneAt = ts;
      u.hospDur = speedFactorSec(3) * 1000;
      if (typeof say === "function") say(u, `Arrivé à ${it.prisonName}, admission du détenu transféré au greffe (Statut 8).`);
      if (typeof emit === "function") emit();
      return true;
    }
    const enq = findEnq(it.enqId);
    const isPrison = it.enqAct === "prison_escort" || it.enqAct === "prison";
    const isCourt = it.enqAct === "tribunal_escort" || it.enqAct === "tribunal";
    // Ne jamais valider une arrivée au Tribunal ou à la Prison pendant la phase préalable de prise en charge (pickup).
    if (!isPrison && !isCourt) return false;

    const tgtPos = enq ? (isPrison ? enq.prisonPos : enq.courtPos) : (isPrison ? it.prisonPos : it.courtPos);
    if (Array.isArray(tgtPos) && typeof km === "function") {
      const toOk = Array.isArray(u.to) && km(u.to, tgtPos) <= 1.2;
      const posOk = Array.isArray(u.pos) && km(u.pos, tgtPos) <= 1.2;
      if (!toOk && !posOk && !(u.legDur && u.legStart && (ts - u.legStart >= u.legDur))) return false;
    }

    u.status = 8;
    u.phase = "atHosp";
    u.sceneAt = ts;
    u.hospDur = speedFactorSec(4) * 1000;

    if (isPrison) {
      if (enq) {
        enq._prisonArrived = true;
        if (!enq.prisonArrivedAt) enq.prisonArrivedAt = ts;
        startPrisonIntake(enq, ts, u.name);
        if (typeof say === "function") say(u, `Arrivé à ${enq.prisonName}, remise du condamné au greffe pénitentiaire (Statut 8).`);
        if (typeof logEv === "function") logEv(`⛓️ ${u.name} arrivé à ${enq.prisonName} avec ${enq.suspect.name} (${enq.id})`, "ok", "p2");
      }
    } else if (enq) {
      enq._courtArrived = true;
      if (!enq.tribunalArrivedAt) enq.tribunalArrivedAt = ts;
      startTribunalInstruction(enq, ts, u.name);
      if (typeof say === "function") say(u, `Arrivé au ${enq.courtName}, suspect remis au greffe pour instruction (Statut 8).`);
      if (typeof logEv === "function") logEv(`⚖️ ${u.name} arrivé au ${enq.courtName} avec ${enq.suspect.name} (${enq.id})`, "ok", "p2");
    }
    if (typeof emit === "function") emit();
    return true;
  }
  window.onEnqArriveCourt = onEnqArriveCourt;

  function computeVerdict(enq){
    const proof = enq.proof || 0;
    const sev = enq.severity || 2;
    const rec = !!(enq.suspect && enq.suspect.casier && enq.suspect.casier.recidive);

    if (proof < 45) {
      return {
        outcome: "relaxe",
        label: "Relaxe / Remise en liberté (preuves insuffisantes)",
        sentence: "Faute de perquisition ou d'éléments matériels suffisants, le Tribunal prononce la relaxe.",
        prisonMonths: 0,
        needsPrisonTransfer: false,
        bonusScore: -10,
        judgedAt: Date.now()
      };
    }

    const forceFerme = proof >= 75 || (proof >= 55 && (sev >= 3 || rec));
    if (!forceFerme) {
      const m = sev >= 2 ? "12 mois de prison avec sursis probatoire + TIG" : "6 mois de sursis + 1 200 € d'amende";
      return {
        outcome: "sursis",
        label: "Condamnation avec sursis probatoire (libre sous contrôle)",
        sentence: `${m} · Aucun mandat de dépôt : transfèrement prison non requis.`,
        prisonMonths: 0,
        needsPrisonTransfer: false,
        bonusScore: 30,
        judgedAt: Date.now()
      };
    }

    const baseMonths = sev >= 4 ? 48 : (sev === 3 ? 24 : (sev === 2 ? 12 : 8));
    const prisonMonths = baseMonths + (rec ? 12 : 0);
    const prison = selectPrisonForPenalty(prisonMonths, enq.courtPos);
    const dureeStr = prisonMonths >= 24 ? `${Math.round(prisonMonths / 12)} ans de prison ferme` : `${prisonMonths} mois de prison ferme`;
    const recTag = rec ? " · Récidive retenue" : "";

    return {
      outcome: "condamne",
      label: `Condamnation ferme (${dureeStr}) + Mandat de dépôt`,
      sentence: `${dureeStr}${recTag} · ${enq.suspect.charges.join(", ")}. Affectation : ${prison ? prison.name : "Établissement pénitentiaire"}.`,
      prisonMonths,
      prisonId: prison ? prison.id : null,
      prisonName: prison ? prison.name : null,
      prisonType: prison ? prison.kindLabel : null,
      prisonPos: prison ? prison.pos.slice() : null,
      needsPrisonTransfer: true,
      bonusScore: 45 + sev * 10,
      judgedAt: Date.now()
    };
  }

  function onEnqAtCourtDone(u, now){
    if (!u || !u.mission || !u.mission.isEnquete) return false;
    const ts = now || Date.now();
    const it = u.mission;
    if (it.enqAct === "prison_inter_transfer") {
      const pFrom = getPrisonState(it.fromPrisonId);
      const pTo = getPrisonState(it.toPrisonId);
      if (pFrom && pTo) {
        const idx = (pFrom.inmates || []).findIndex(x => x && x.id === it.inmateId);
        if (idx >= 0) {
          const inm = pFrom.inmates[idx];
          const adm = admitInmateToPrison(pTo.id, {
            id: inm.id,
            name: inm.name,
            enqId: inm.enqId,
            charges: inm.charges,
            aggressiveness: inm.aggressiveness,
            sentenceMonths: inm.sentenceMonths,
            releaseAt: inm.releaseAt
          });
          if (adm.ok) {
            pFrom.inmates.splice(idx, 1);
            const bonusEur = inm._transferJustified ? 1200 : 0;
            if (adm.inmate) adm.inmate.lastTransferredAt = Date.now();
            inm.lastTransferredAt = Date.now();
            delete inm._transferJustified;
            if (typeof markUnitMissionCompleted === "function") markUnitMissionCompleted(u);
            if (bonusEur > 0 && typeof awardMoney === "function") awardMoney(bonusEur, `Transfert détenu ${inm.name} ➔ ${pTo.name}`);
            if (typeof logEv === "function") logEv(`⛓️ Transfert réussi : ${inm.name} admis à ${pTo.name}${bonusEur ? " (+1 200 €)" : ""}`, "ok", "p2");
          } else {
            inm.inTransfer = false; inm.transferUnitId = null; inm.transferToPrisonId = null;
            if (typeof logEv === "function") logEv(`⛔ Transfert annulé : réadmission refusée pour ${inm.name} à ${pTo.name} (complet ou émeute).`, "warn");
          }
        }
      }
      it.enqDone = true;
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      if (typeof emit === "function") emit();
      return true;
    }
    const enq = findEnq(it.enqId);
    const isPrison = it.enqAct === "prison_escort" || it.enqAct === "prison";
    const isCourt = it.enqAct === "tribunal_escort" || it.enqAct === "tribunal";

    if (!isPrison && !isCourt) {
      if (typeof onEnqUnitCanceled === "function") onEnqUnitCanceled(u);
      it.enqDone = true;
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      if (typeof emit === "function") emit();
      return false;
    }

    if (isPrison) {
      if (enq) {
        if (!enq._prisonArrived && !enq.prisonArrivedAt && !enq.ecrouStartAt) {
          enq.prisonEscortUnitId = null;
          enq.stage = "attente_prison";
          addEnqTimeline(enq, "⚠️", `${u.name} n'est pas parvenu à ${enq.prisonName} : transfèrement pénitentiaire annulé.`);
          it.enqDone = true;
          if (typeof returnToCaserne === "function") returnToCaserne(u);
          if (typeof emit === "function") emit();
          return false;
        }
        finalizePrisonEcrou(enq, u.name, ts);
      }
      it.enqDone = true;
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      if (typeof emit === "function") emit();
      return true;
    }

    if (enq) {
      if (!enq._courtArrived && !enq.tribunalArrivedAt) {
        enq.courtEscortUnitId = null;
        enq.stage = "pret_tribunal";
        addEnqTimeline(enq, "⚠️", `${u.name} n'est pas parvenu au ${enq.courtName} : déferrement suspendu.`);
        it.enqDone = true;
        if (typeof returnToCaserne === "function") returnToCaserne(u);
        if (typeof emit === "function") emit();
        return false;
      }
      if (enq.stage !== "au_tribunal" || !enq.instructionStartAt) {
        startTribunalInstruction(enq, ts, u.name);
      }
      enq.courtEscortUnitId = null;
      enq.courtEscortUnitName = u.name;
      if (!enq._courtHandoverLogged) {
        enq._courtHandoverLogged = true;
        addEnqTimeline(enq, "🚐", `${u.name} : remise du suspect validée au greffe du ${enq.courtName} — véhicule libéré pour retour caserne, instruction judiciaire en cours.`);
      }
      if (typeof say === "function") say(u, `Suspect remis au greffe du ${enq.courtName}, retour caserne.`);
      const info = getInstructionInfo(enq, ts);
      if (info && info.remMs <= 0) {
        finalizeEnqueteTrial(enq, ts);
      }
    }
    it.enqDone = true;
    if (typeof returnToCaserne === "function") returnToCaserne(u);
    if (typeof emit === "function") emit();
    return true;
  }
  window.onEnqAtCourtDone = onEnqAtCourtDone;

  function onEnqUnitCanceled(u){
    if (!u || !u.mission || !u.mission.isEnquete) return;
    if (u.mission.enqAct === "prison_riot") {
      const p = getPrisonState(u.mission.prisonId);
      if (p && p.riot && p.riot.unitId === u.id) { p.riot.unitId = null; p.riot.unitName = ""; }
      return;
    }
    if (u.mission.enqAct === "prison_inter_pickup" || u.mission.enqAct === "prison_inter_transfer") {
      const pFrom = getPrisonState(u.mission.fromPrisonId);
      const inm = pFrom && (pFrom.inmates || []).find(x => x && x.id === u.mission.inmateId);
      if (inm) { inm.inTransfer = false; inm.transferUnitId = null; inm.transferToPrisonId = null; }
      return;
    }
    const enq = findEnq(u.mission.enqId);
    if (!enq) return;
    const k = activeActForUnit(enq, u.id);
    if (k === "tribunal") {
      enq.courtEscortUnitId = null;
      enq.courtEscortUnitName = null;
      if (enq.stage === "en_transfert" || (enq.stage === "au_tribunal" && !enq._courtHandoverLogged)) {
        enq.stage = "pret_tribunal";
        enq._courtArrived = false;
        enq.tribunalArrivedAt = null;
        enq.instructionStartAt = null;
        enq.instructionDurMs = 0;
        enq._courtDropLogged = false;
      }
      addEnqTimeline(enq, "↩", `Escorte Tribunal ${u.name} annulée : suspect maintenu en attente de transfert.`);
    } else if (k === "prison") {
      enq.prisonEscortUnitId = null;
      enq.prisonEscortUnitName = null;
      if (enq.stage === "transfert_prison" || enq.stage === "ecrou_en_cours") {
        enq.stage = "attente_prison";
        enq._prisonArrived = false;
        enq.prisonArrivedAt = null;
        enq.ecrouStartAt = null;
        enq.ecrouDurMs = 0;
        enq._prisonDropLogged = false;
      }
      addEnqTimeline(enq, "↩", `Escorte Prison ${u.name} annulée : condamné maintenu au dépôt du Tribunal.`);
    } else if (k && enq.acts[k]) {
      enq.acts[k].activeUnitId = null;
      addEnqTimeline(enq, "↩", `Mission ${u.name} (${(ACT_META[k] || {}).short || k}) annulée.`);
    }
  }
  window.onEnqUnitCanceled = onEnqUnitCanceled;

  function enqRadioReport(u){
    if (!u || !u.mission || !u.mission.isEnquete) return false;
    const enq = findEnq(u.mission.enqId);
    const act = u.mission.enqAct;
    const msgMap = {
      interpellation: `${u.name} (${u.mission.enqId}) : secteur bouclé, contrôle d'identité et interpellation en cours.`,
      interrogatoire: `${u.name} (${u.mission.enqId}) : audition du mis en cause sur procès-verbal OPJ en cours.`,
      perquisition: `${u.name} (${u.mission.enqId}) : perquisition en cours avec inventaire des pièces à conviction.`,
      pts: `${u.name} (${u.mission.enqId}) : prélèvements PTS et relevés techniques en cours.`,
      tribunal_pickup: `${u.name} (${u.mission.enqId}) : levée d'écrou et mise sous escorte pour le Tribunal.`,
      prison_pickup: `${u.name} (${u.mission.enqId}) : extraction au dépôt du Tribunal pour transfert pénitentiaire.`
    };
    const msg = msgMap[act] || `${u.name} : opération judiciaire en cours.`;
    if (typeof say === "function") say(u, msg);
    if (enq) enq.updatedAt = Date.now();
    return true;
  }
  window.enqRadioReport = enqRadioReport;

  function enqTabBadgeCount(){
    ensureStore();
    const activeEnq = (G.enquetes || []).filter(e => !["juge", "ecroue", "classee"].includes(e.stage)).length;
    const riots = getPrisonsSummary().riotCount || 0;
    return activeEnq + riots;
  }
  window.enqTabBadgeCount = enqTabBadgeCount;

  function proofColor(p){
    return p >= 75 ? "#10b981" : (p >= 45 ? "#f59e0b" : "#ef4444");
  }

  function unitSelectHtml(enq, actType){
    const cands = getEnqActCandidates(enq, actType);
    if (!cands.length) return `<span style="color:var(--bad);font-size:11px">Aucun moyen FDO libre</span>`;
    const opts = cands.map(c => `<option value="${c.u.id}">${esc(c.u.name)} (${esc(c.u.t)} · ${c.d} km)</option>`).join("");
    return `<select id="sel_enq_${esc(enq.id)}_${actType}" class="enq-sel">${opts}</select>`;
  }

  function renderSuspectSheet(enq){
    const s = enq.suspect || {};
    const c = s.casier || {};
    const statusMap = {
      disponible: s.inGav ? `Retenu suite à l'intervention (${enq.gavStation})` : "En fuite (FPR actif) — En attente de lancement d'enquête",
      recherche: "En fuite · Avis de recherche FPR actif",
      enquete: `En garde à vue · ${enq.gavStation}`,
      pret_tribunal: `Déferrement autorisé · ${enq.courtName}`,
      en_transfert: `Sous escorte vers ${enq.courtName}`,
      au_tribunal: `En instruction / jugement au ${enq.courtName}`,
      attente_prison: `Condamné ferme · Attente transfert vers ${enq.prisonName}`,
      transfert_prison: `Sous escorte pénitentiaire vers ${enq.prisonName}`,
      ecrou_en_cours: `Formalités d'écrou à ${enq.prisonName}`,
      ecroue: `Incarcéré / Écroué à ${enq.prisonName}`,
      juge: (enq.verdict && enq.verdict.outcome === "relaxe") ? "Relaxé / Remis en liberté" : "Condamné avec sursis (libre sous contrôle)",
      classee: "Procédure classée sans suite"
    };
    let stTxt = statusMap[enq.stage] || "Identifié";
    if (enq.stage === "au_tribunal") {
      const info = getInstructionInfo(enq);
      stTxt = `Instruction au ${enq.courtName} — ${info.stepLabel} (~${fmtEnqDur(info.remSec)})`;
    } else if (enq.stage === "ecrou_en_cours" && enq.ecrouStartAt) {
      const remMs = Math.max(0, (enq.ecrouDurMs || speedFactorSec(5) * 1000) - (Date.now() - enq.ecrouStartAt));
      stTxt = `Formalités d'écrou à ${enq.prisonName} (~${fmtEnqDur(Math.ceil(remMs / 1000))})`;
    }
    const casierBadge = c.hasCasier
      ? `<span class="enq-casier-badge bad">⚠️ CASIER JUDICIAIRE (${c.count || (c.mentions ? c.mentions.length : 1)} mention${(c.count || 1) > 1 ? "s" : ""})${c.recidive ? " · RÉCIDIVE" : ""}</span>`
      : `<span class="enq-casier-badge clean">✅ CASIER VIERGE (B1 néant)</span>`;

    return `
      <div class="enq-suspect-box">
        <div class="esb-head">
          <div>
            <span class="esb-title">🪪 FICHE SUSPECT</span>
            <b class="esb-name">${esc(s.nom || "")} ${esc(s.prenom || s.name || "")}</b>
            <small class="esb-sub">${esc(String(s.age || "?"))} ans · Né(e) le ${esc(s.birthDate || "?")} à ${esc(s.birthCity || "?")}</small>
          </div>
          <div>${casierBadge}</div>
        </div>
        <div class="esb-grid">
          <div><span>Domicile connu :</span> <b>${esc(s.address || "Non renseigné")}</b></div>
          <div><span>Profession :</span> <b>${esc(s.profession || "Non déclarée")}</b></div>
          <div><span>Fichiers FDO :</span> <b>${c.taj ? "Fiché TAJ" : "Inconnu TAJ"}${c.fpr ? " · Fiche FPR active" : ""}</b></div>
          <div><span>Situation actuelle :</span> <b style="color:#93c5fd">${esc(stTxt)}</b></div>
        </div>
        <div class="esb-charges"><span>Chefs retenus :</span> ${esc((s.charges || []).join(" · "))}</div>
        ${c.mentions && c.mentions.length ? `
          <div class="esb-casier-list">
            <small>Antécédents inscrits au casier :</small>
            ${c.mentions.map(m => `<div>• ${esc(m)}</div>`).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderOriginBox(enq){
    const o = enq.origin || {};
    const title = o.criseId
      ? `📌 Origine : Catastrophe ${esc(String(o.criseId))}${o.crisisPlanCode ? ` (${esc(o.crisisPlanCode)})` : ""} · ${esc(o.openedAtStr || "")}`
      : `📌 Origine : Intervention initiale ${o.intId ? `#${esc(String(o.intId))}` : "(Procédure 17)"} · ${esc(o.openedAtStr || "")}`;
    return `
      <div class="enq-origin-box">
        <div class="eob-title">${title}</div>
        <div class="eob-grid">
          <div><span>Motif initial :</span> <b>${esc(o.kwLabel || enq.kwLabel)}</b></div>
          <div><span>Lieu initial :</span> <b>${esc(o.address || enq.sceneAddr)}</b>${o.landmark ? ` <small>(${esc(o.landmark)})</small>` : ""}</div>
          ${o.unitsNames ? `<div><span>${o.criseId ? "Enquête d'origine" : "Premiers intervenants"} :</span> <b>${esc(o.unitsNames)}</b></div>` : ""}
          ${o.victimsCount ? `<div><span>Victimes signalées :</span> <b>${Number(o.victimsCount) || 0}</b></div>` : ""}
        </div>
        ${o.originFinding ? `<div class="eob-rem" style="color:#fde68a"><b>🔍 Constatations d'origine :</b> ${esc(o.originFinding)}</div>` : (o.remarks ? `<div class="eob-rem">« ${esc(o.remarks)} »</div>` : "")}
      </div>
    `;
  }

  function simNow(){
    return (typeof simPaused !== "undefined" && simPaused && typeof pauseStartedAt !== "undefined" && pauseStartedAt) ? pauseStartedAt : Date.now();
  }

  function fmtEnqDur(sec){
    const s = Math.max(0, Math.round(sec || 0));
    return typeof fmtMinSec === "function" ? fmtMinSec(s) : `${s} s`;
  }

  function unitTimedRemainingSec(u, field){
    if (!u || !u.sceneAt) return 0;
    const dur = field === "hospDur" ? u.hospDur : u.sceneDur;
    if (!dur) return 0;
    return Math.max(0, Math.round((u.sceneAt + dur - simNow()) / 1000));
  }

  function renderConvoyPhaseLabel(enq, unit, kind){
    const isPrison = kind === "prison";
    const pickupPlace = isPrison ? (enq.courtName || "Tribunal") : (enq.gavStation || "Commissariat / Brigade");
    const pickupPos = isPrison ? (enq.courtPos || enq.gavPos) : (enq.gavPos || enq.scenePos);
    const destPlace = isPrison ? (enq.prisonName || "Prison") : (enq.courtName || "Tribunal Judiciaire");
    const destPos = isPrison ? enq.prisonPos : enq.courtPos;
    const isAtDestStage = isPrison ? enq.stage === "ecrou_en_cours" : enq.stage === "au_tribunal";

    if (isAtDestStage || (unit && unit.phase === "atHosp")) {
      const remAtDest = (unit && unit.phase === "atHosp") ? unitTimedRemainingSec(unit, "hospDur") : 0;
      const base = isPrison
        ? `Formalités d'écrou à ${esc(destPlace)}`
        : `Remise du suspect au greffe (${esc(destPlace)})`;
      return remAtDest > 0
        ? `${base} (fin dans ~<b>${esc(fmtEnqDur(remAtDest))}</b>)`
        : `${base} en cours…`;
    }

    if (!unit || unit.phase === "back" || unit.status <= 2 || !unit.mission || unit.mission.enqId !== enq.id) {
      return `Escorte en cours de réactualisation vers ${esc(destPlace)}`;
    }

    const dist = unit && typeof fmtDistRemain === "function" ? fmtDistRemain(unit) : "";
    let destLegEtaSec = 0;
    if (unit && Array.isArray(pickupPos) && Array.isArray(destPos) && typeof km === "function" && typeof etaSec === "function") {
      const dKm = km(pickupPos, destPos);
      destLegEtaSec = Math.max(dKm > 0.5 ? 15 : 5, etaSec(dKm, unit, true));
    }

    if (unit && unit.phase === "toHosp") {
      const rem = typeof remain === "function" ? remain(unit) : 0;
      const prefix = isPrison
        ? `Sous escorte pénitentiaire vers ${esc(destPlace)}`
        : `Sous escorte vers ${esc(destPlace)}`;
      const etaTxt = rem > 0 ? `arrivée dans ~<b>${esc(fmtEnqDur(rem))}</b>` : "arrivée imminente";
      return `${prefix} — ${etaTxt}${dist ? ` (${esc(dist)})` : ""}`;
    }

    if (unit && unit.phase === "scene") {
      const remScene = unitTimedRemainingSec(unit, "sceneDur");
      const totEta = remScene + destLegEtaSec;
      const actTxt = isPrison ? `Extraction du condamné au ${esc(pickupPlace)}` : `Prise en charge du suspect à ${esc(pickupPlace)}`;
      const stepPart = remScene > 0 ? ` (~<b>${esc(fmtEnqDur(remScene))}</b>)` : "";
      const destPart = totEta > 0 ? ` · arrivée ${esc(destPlace)} estimée dans ~<b>${esc(fmtEnqDur(totEta))}</b>` : "";
      return `${actTxt}${stepPart}${destPart}`;
    }

    if (unit && (unit.phase === "go" || unit.phase === "alert")) {
      const remGo = typeof remain === "function" ? remain(unit) : 0;
      const pickupDurSec = speedFactorSec((ACT_META[kind] || {}).sec || 4);
      const totEta = remGo + pickupDurSec + destLegEtaSec;
      const verb = unit.phase === "alert" ? `Départ vers ${esc(pickupPlace)} dans` : `En route vers ${esc(pickupPlace)}`;
      const goPart = `${verb} ~<b>${esc(fmtEnqDur(remGo))}</b>${dist && unit.phase === "go" ? ` (${esc(dist)})` : ""}`;
      const actTag = isPrison ? "extraction" : "prise en charge";
      const destPart = totEta > 0 ? ` (${actTag}) · arrivée ${esc(destPlace)} estimée dans ~<b>${esc(fmtEnqDur(totEta))}</b>` : ` (${actTag})`;
      return `${goPart}${destPart}`;
    }

    return isPrison
      ? `Extraction du condamné au ${esc(pickupPlace)}`
      : `Prise en charge du suspect à ${esc(pickupPlace)}`;
  }

  function renderConvoyBox(enq, unit, kind){
    const isPrison = kind === "prison";
    const ico = isPrison ? "⛓️" : "🚐";
    const title = isPrison ? "Convoi pénitentiaire" : "Convoi judiciaire";
    const unitName = unit ? unit.name : (isPrison ? (enq.prisonEscortUnitName || "Escorte") : (enq.courtEscortUnitName || "Escorte"));
    const focusPos = isPrison ? enq.prisonPos : enq.courtPos;
    const focusLbl = isPrison ? "📍 Prison" : "📍 Tribunal";
    const phaseLbl = renderConvoyPhaseLabel(enq, unit, kind);
    return `
      <div class="enq-court-box in-transit">
        <div><b>${ico} ${title} :</b> ${esc(unitName)} · ${phaseLbl}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${Array.isArray(focusPos) ? `<button class="btn btn-sm" data-enq-focus-pos="${focusPos.join(",")}">${focusLbl}</button>` : ""}
          ${unit ? `<button class="btn btn-sm acc" data-follow="${unit.id}">🗺 Suivre le convoi</button>` : ""}
        </div>
      </div>
    `;
  }

  function renderTribunalInstructionBox(enq, unit){
    const info = getInstructionInfo(enq);
    const escortName = (unit && unit.name) || enq.courtEscortUnitName || "Convoi judiciaire";
    let escortTxt;
    if (unit && unit.phase === "atHosp") {
      const remHand = unitTimedRemainingSec(unit, "hospDur");
      escortTxt = `Remise physique au greffe par ${esc(escortName)}${remHand > 0 ? ` (~${esc(fmtEnqDur(remHand))})` : ""}`;
    } else if (unit && unit.phase === "back") {
      escortTxt = `Suspect déposé par ${esc(escortName)} — véhicule en retour caserne`;
    } else {
      escortTxt = `Suspect déposé par ${esc(escortName)} — véhicule libéré / disponible`;
    }

    const stepPills = info.steps.map((s, idx) => {
      const active = s.key === info.stepKey;
      const done = info.pct >= Math.round(s.end * 100);
      const cls = active ? "active" : (done ? "done" : "");
      return `<span class="et-step ${cls}">${idx + 1}. ${esc(s.key === "greffe" ? "Greffe" : (s.key === "instruction" ? "Instruction" : "Délibéré"))}</span>`;
    }).join("");

    return `
      <div class="enq-court-box in-trial">
        <div class="et-head">
          <div>
            <b>⚖️ Instruction au ${esc(enq.courtName)} :</b> ${esc(info.stepLabel)}
          </div>
          <div class="et-eta">⏱️ Jugement dans ~<b>${esc(fmtEnqDur(info.remSec))}</b> (${info.pct}%)</div>
        </div>
        <div class="enq-trial-bar"><div class="enq-trial-fill" style="width:${info.pct}%"></div></div>
        <div class="et-foot">
          <div class="et-steps">${stepPills}</div>
          <div class="et-actions">
            <span class="et-escort">🚐 ${escortTxt}</span>
            ${Array.isArray(enq.courtPos) ? `<button class="btn btn-sm" data-enq-focus-pos="${enq.courtPos.join(",")}">📍 Tribunal</button>` : ""}
            ${unit && unit.phase && unit.phase !== "back" && unit.status > 2 ? `<button class="btn btn-sm acc" data-follow="${unit.id}">🗺 Suivre ${esc(unit.name)}</button>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  function renderPrisonIntakeBox(enq, unit){
    const start = enq.ecrouStartAt || Date.now();
    const dur = Math.max(1000, enq.ecrouDurMs || speedFactorSec(5) * 1000);
    const elapsed = Math.max(0, Date.now() - start);
    const pct = Math.max(0, Math.min(100, Math.round((elapsed / dur) * 100)));
    const remSec = (unit && unit.phase === "atHosp")
      ? unitTimedRemainingSec(unit, "hospDur")
      : Math.ceil(Math.max(0, dur - elapsed) / 1000);
    const escortName = (unit && unit.name) || enq.prisonEscortUnitName || "Convoi pénitentiaire";
    return `
      <div class="enq-court-box in-trial">
        <div class="et-head">
          <div><b>⛓️ Greffe de ${esc(enq.prisonName)} :</b> Formalités d'écrou &amp; fouille pénitentiaire</div>
          <div class="et-eta">⏱️ Écrou dans ~<b>${esc(fmtEnqDur(remSec))}</b> (${pct}%)</div>
        </div>
        <div class="enq-trial-bar"><div class="enq-trial-fill" style="width:${pct}%;background:#f59e0b"></div></div>
        <div class="et-foot">
          <span class="et-escort">🚐 Escorte : ${esc(escortName)}</span>
          <div class="et-actions">
            ${Array.isArray(enq.prisonPos) ? `<button class="btn btn-sm" data-enq-focus-pos="${enq.prisonPos.join(",")}">📍 Prison</button>` : ""}
            ${unit && unit.phase && unit.phase !== "back" && unit.status > 2 ? `<button class="btn btn-sm acc" data-follow="${unit.id}">🗺 Suivre</button>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  function renderActRow(enq, actType, title, placeTxt, btnLabel){
    const act = enq.acts[actType];
    const uActive = act.activeUnitId ? (G.units || []).find(u => u.id === act.activeUnitId) : null;
    if (act.done) {
      return `
        <div class="enq-act done">
          <div class="enq-act-head"><span>✅ <b>${esc(title)}</b></span><small>Terminé</small></div>
          <div class="enq-act-note">${esc(act.note)}</div>
        </div>
      `;
    }
    if (uActive) {
      let ph;
      if (uActive.phase === "alert") {
        const rem = typeof remain === "function" ? remain(uActive) : 0;
        ph = `Alerte départ (~${esc(fmtEnqDur(rem))})`;
      } else if (uActive.phase === "go") {
        const rem = typeof remain === "function" ? remain(uActive) : 0;
        const dist = typeof fmtDistRemain === "function" ? fmtDistRemain(uActive) : "";
        ph = `En route (~${esc(fmtEnqDur(rem))}${dist ? ` · ${esc(dist)}` : ""})`;
      } else {
        const remScene = unitTimedRemainingSec(uActive, "sceneDur");
        ph = remScene > 0 ? `Opération en cours (~${esc(fmtEnqDur(remScene))})` : "Opération en cours sur place";
      }
      return `
        <div class="enq-act active">
          <div class="enq-act-head"><span>🚓 <b>${esc(title)}</b></span><small style="color:#f5b301">${esc(uActive.name)} · ${ph}</small></div>
          <div class="enq-act-sub">📍 ${esc(placeTxt)} <button class="btn btn-sm" data-follow="${uActive.id}" style="margin-left:6px;padding:1px 6px;font-size:10px">🗺 Suivre</button></div>
        </div>
      `;
    }
    const disabled = actType === "interrogatoire" && !enq.suspect.inGav;
    return `
      <div class="enq-act ${disabled ? "locked" : ""}">
        <div class="enq-act-head">
          <span><b>${esc(title)}</b></span>
          ${enq.acts[actType].targetPos ? `<button class="btn btn-sm" data-enq-focus-pos="${enq.acts[actType].targetPos.join(",")}" title="Localiser sur la carte" style="padding:1px 6px;font-size:10px">📍 Carte</button>` : ""}
        </div>
        <div class="enq-act-sub">${esc(placeTxt)}</div>
        ${disabled
          ? `<div style="font-size:11px;color:var(--mut);margin-top:4px">🔒 Interpellation du suspect requise avant audition</div>`
          : `<div class="enq-act-ctrls">
               ${unitSelectHtml(enq, actType)}
               <button class="btn btn-sm acc" data-enq-act="${esc(enq.id)}:${actType}">${btnLabel}</button>
             </div>`
        }
      </div>
    `;
  }

  const ENQ_HIST_OPEN = (typeof window !== "undefined" ? (window._ENQ_HIST_OPEN = window._ENQ_HIST_OPEN || new Set()) : new Set());

  function renderEnqueteCard(enq){
    const stageLabels = {
      disponible: { txt: "Enquête disponible · En attente de décision", cls: "st-avail" },
      recherche: { txt: "Suspect en fuite · Interpellation requise", cls: "st-search" },
      enquete: { txt: `Garde à vue · ${enq.gavStation}`, cls: "st-gav" },
      pret_tribunal: { txt: `Parquet : Prêt pour transfert (${enq.courtName})`, cls: "st-ready" },
      en_transfert: { txt: `Transfèrement en cours -> ${enq.courtName}`, cls: "st-transit" },
      au_tribunal: { txt: `Instruction / Jugement au ${enq.courtName}`, cls: "st-court" },
      attente_prison: { txt: `Condamné · Transfert requis -> ${enq.prisonName}`, cls: "st-prison-wait" },
      transfert_prison: { txt: `Convoi pénitentiaire -> ${enq.prisonName}`, cls: "st-prison-go" },
      ecrou_en_cours: { txt: `Mise sous écrou à ${enq.prisonName}`, cls: "st-prison-go" },
      ecroue: { txt: `Écroué · ${enq.prisonName}`, cls: "st-ecrou" },
      juge: { txt: enq.verdict ? enq.verdict.label : "Jugé", cls: "st-done" },
      classee: { txt: "Classée sans suite", cls: "st-closed" }
    };
    const st = stageLabels[enq.stage] || stageLabels.enquete;
    const pCol = proofColor(enq.proof || 0);
    const escortUnit = enq.courtEscortUnitId ? (G.units || []).find(u => u.id === enq.courtEscortUnitId) : null;
    const prisonUnit = enq.prisonEscortUnitId ? (G.units || []).find(u => u.id === enq.prisonEscortUnitId) : null;

    let actionBlock = "";
    if (enq.stage === "disponible") {
      actionBlock = `
        <div class="enq-decision-bar">
          <div>
            <b>Décision régulateur / OPJ :</b> décidez si vous ouvrez l'enquête pour engager vos moyens ou si vous classez l'affaire.
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-sm acc-green" data-enq-launch="${esc(enq.id)}">🚀 Lancer l'enquête</button>
            <button class="btn btn-sm" data-enq-dismiss="${esc(enq.id)}" style="border-color:#475569;color:#cbd5e1">📁 Classer sans suite</button>
          </div>
        </div>
      `;
    } else if (enq.stage === "ecroue" && enq.verdict) {
      actionBlock = `
        <div class="enq-verdict-box condamne">
          <div class="evb-title">🔒 Condamné &amp; Écroué · ${esc(enq.prisonName || "Prison")}</div>
          <div class="evb-label">${esc(enq.verdict.label)} (${esc(enq.courtName)})</div>
          <div class="evb-sent">${esc(enq.verdict.sentence)}</div>
        </div>
      `;
    } else if (enq.stage === "ecrou_en_cours") {
      actionBlock = renderPrisonIntakeBox(enq, prisonUnit);
    } else if (enq.stage === "transfert_prison") {
      actionBlock = renderConvoyBox(enq, prisonUnit, "prison");
    } else if (enq.stage === "attente_prison" && enq.verdict) {
      const prisonsList = ensurePrisonsState();
      const curPStat = enq.prisonId ? getPrisonStats(enq.prisonId) : null;
      const blocked = !!(curPStat && (curPStat.isFull || curPStat.riotActive));
      const reqAggr = computeAggressivenessForEnq(enq);
      const reqSecLbl = reqAggr > 50 ? `🔥 Haute Sécurité (${reqAggr}%)` : `🟢 Basse Sécurité (${reqAggr}%)`;
      const prisonOpts = prisonsList.map(p => {
        const s = getPrisonStats(p.id);
        const tag = s.riotActive ? "🚨 ÉMEUTE" : (s.isFull ? "COMPLET" : `${s.free} pl. libres (BS:${s.freeLow} · HS:${s.freeHigh})`);
        return `<option value="${esc(p.id)}" ${p.id === enq.prisonId ? "selected" : ""}>${esc(p.name)} — ${s.used}/${s.cap} · ${tag}</option>`;
      }).join("");
      actionBlock = `
        <div class="enq-verdict-box condamne" style="margin-bottom:8px">
          <div class="evb-title">⚖️ Jugement rendu · ${esc(enq.courtName)} (${(Number(enq.verdict.bonusScore) || 0) >= 0 ? "+" : ""}${Number(enq.verdict.bonusScore) || 0} pts)</div>
          <div class="evb-label">${esc(enq.verdict.label)}</div>
          <div class="evb-sent">${esc(enq.verdict.sentence)}</div>
        </div>
        <div class="enq-court-box ready" style="border-color:${blocked ? "#ef4444" : "#f59e0b"};background:${blocked ? "rgba(239,68,68,.10)" : "rgba(245,158,11,.09)"}">
          <div style="margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <span><b>⛓️ Transfèrement pénitentiaire requis :</b> ${reqSecLbl} · ${Number(enq.verdict.prisonMonths) || 0} mois ferme</span>
            ${enq.prisonPos ? `<button class="btn btn-sm" data-enq-focus-pos="${esc(enq.prisonPos.join(","))}" style="padding:1px 7px;font-size:10.5px">📍 Voir prison</button>` : ""}
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
            <label style="font-size:11px;color:#cbd5e1">Établissement :</label>
            <select class="enq-sel" data-enq-prison-select="${esc(enq.id)}" style="flex:1;min-width:220px">${prisonOpts}</select>
          </div>
          ${blocked ? `<div style="font-size:11px;color:#fca5a5;margin-bottom:6px">⚠️ ${curPStat.riotActive ? "Émeute en cours dans cette prison : choisissez un autre établissement ou rétablissez l'ordre." : "Cette prison est complète : sélectionnez un autre établissement, transférez un détenu ou agrandissez les cellules dans « 🏛️ Tribunaux & Prisons »."}</div>` : ""}
          <div class="enq-act-ctrls">
            ${unitSelectHtml(enq, "prison")}
            <button class="btn btn-sm acc-green" data-enq-prison="${esc(enq.id)}" ${blocked ? "disabled" : ""}>⛓️ Transférer à la prison (+25 pts · +1 500 €)</button>
          </div>
        </div>
      `;
    } else if (enq.stage === "juge" && enq.verdict) {
      const safeOut = ["relaxe", "sursis", "ferme", "condamne"].includes(enq.verdict.outcome) ? enq.verdict.outcome : "condamne";
      actionBlock = `
        <div class="enq-verdict-box ${safeOut}">
          <div class="evb-title">⚖️ Jugement rendu · ${esc(enq.courtName)} (${(Number(enq.verdict.bonusScore) || 0) >= 0 ? "+" : ""}${Number(enq.verdict.bonusScore) || 0} pts)</div>
          <div class="evb-label">${esc(enq.verdict.label)}</div>
          <div class="evb-sent">${esc(enq.verdict.sentence)}</div>
        </div>
      `;
    } else if (enq.stage === "au_tribunal") {
      actionBlock = renderTribunalInstructionBox(enq, escortUnit);
    } else if (enq.stage === "en_transfert") {
      actionBlock = renderConvoyBox(enq, escortUnit, "tribunal");
    } else if (enq.stage === "pret_tribunal") {
      actionBlock = `
        <div class="enq-court-box ready">
          <div style="margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <span><b>⚖️ Déferrement autorisé vers :</b> ${esc(enq.courtName)}</span>
            <button class="btn btn-sm" data-enq-focus-pos="${esc(enq.courtPos.join(","))}" style="padding:1px 7px;font-size:10.5px">📍 Voir tribunal</button>
          </div>
          ${enq.proof < 45 ? `<span style="color:#f87171;font-size:11px;display:block;margin-bottom:5px">⚠️ Solidité faible (${enq.proof}%) : pensez à terminer perquisition / audition pour éviter une relaxe !</span>` : ""}
          <div class="enq-act-ctrls">
            ${unitSelectHtml(enq, "tribunal")}
            <button class="btn btn-sm acc-green" data-enq-tribunal="${esc(enq.id)}">🚐 Transférer au Tribunal</button>
          </div>
        </div>
      `;
    } else if (enq.stage === "enquete") {
      actionBlock = `
        <div class="enq-court-box">
          <button class="btn btn-sm" data-enq-parquet="${esc(enq.id)}" style="border-color:#60a5fa;color:#93c5fd">📋 Clôturer GAV &amp; Demander déferrement au Parquet</button>
          <span style="font-size:11px;color:var(--mut)">${enq.proof >= 75 ? "✅ Dossier solide" : (enq.proof >= 45 ? "🟡 Preuves moyennes" : "⚠️ Preuves insuffisantes (<45 %)")}</span>
        </div>
      `;
    }

    const isLaunchedActive = ["recherche", "enquete", "pret_tribunal", "en_transfert", "au_tribunal"].includes(enq.stage);
    const isFinished = ["juge", "ecroue", "classee"].includes(enq.stage);
    const canClose = ["enquete", "recherche", "pret_tribunal"].includes(enq.stage);

    return `
      <div class="enq-card ${isFinished ? "done" : ""}">
        <div class="enq-card-top">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="enq-id">N° ${esc(enq.id)}</span>
            <span class="enq-svc ${enq.service === "POLICE" ? "pol" : "gnd"}">${enq.service === "POLICE" ? "🚓 Police Nationale" : "👮 Gendarmerie"}</span>
            <span style="font-size:11.5px;color:#cbd5e1">${esc(enq.kwLabel)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="enq-stage ${st.cls}">${esc(st.txt)}</span>
            ${canClose ? `<button class="btn-sec-dismiss" data-enq-dismiss="${esc(enq.id)}" title="Classer sans suite">✖</button>` : ""}
          </div>
        </div>

        ${renderOriginBox(enq)}
        ${renderSuspectSheet(enq)}

        ${enq.stage !== "disponible" && enq.stage !== "classee" ? `
          <div class="enq-proof-row">
            <span>Solidité du dossier / Preuves : <b style="color:${pCol}">${enq.proof || 0}%</b></span>
            <div class="enq-proof-track"><div class="enq-proof-fill" style="width:${Math.min(100, enq.proof || 0)}%;background:${pCol}"></div></div>
          </div>
        ` : ""}

        ${isLaunchedActive && !["en_transfert", "au_tribunal"].includes(enq.stage) ? `
          <div class="enq-acts-grid">
            ${!enq.suspect.inGav ? renderActRow(enq, "interpellation", "🎯 Interpellation du suspect", enq.acts.interpellation.targetAddr, "🚓 Interpeller") : ""}
            ${renderActRow(enq, "interrogatoire", "🎙️ Interrogatoire / Audition GAV", enq.gavStation, "🎙️ Auditionner")}
            ${renderActRow(enq, "perquisition", "🚪 Perquisition", `${enq.acts.perquisition.targetPlace} · ${enq.acts.perquisition.targetAddr}`, "🚪 Perquisitionner")}
            ${renderActRow(enq, "pts", "🔬 Relevés PTS / Expertise", enq.sceneAddr, "🔬 Envoyer PTS")}
            <div class="enq-act ${enq.acts.requisition.done ? "done" : ""}">
              <div class="enq-act-head"><span>📹 <b>Réquisitions vidéo &amp; téléphonie</b></span>${enq.acts.requisition.done ? "<small>Exploitées</small>" : ""}</div>
              ${enq.acts.requisition.done
                ? `<div class="enq-act-note">${esc(enq.acts.requisition.note)}</div>`
                : `<div class="enq-act-ctrls"><span class="enq-act-sub" style="margin:0;flex:1">Bornage téléphonique + caméras</span><button class="btn btn-sm acc" data-enq-req="${esc(enq.id)}">📹 Exploiter (+15%)</button></div>`
              }
            </div>
          </div>
        ` : ""}

        ${actionBlock}

        ${enq.timeline && enq.timeline.length ? `
          <details class="enq-hist-details" data-enq-hist="${esc(enq.id)}"${ENQ_HIST_OPEN.has(String(enq.id)) ? " open" : ""}>
            <summary>📜 Journal de procédure (${enq.timeline.length} acte${enq.timeline.length > 1 ? "s" : ""})</summary>
            <div class="enq-timeline">
              ${enq.timeline.map(e => `<div><small>${esc(e.t)}</small> ${esc(e.ico)} ${esc(e.msg)}</div>`).join("")}
            </div>
          </details>
        ` : ""}
      </div>
    `;
  }

  function renderJusticeInfra(){
    const courts = getCourts();
    const prisons = getPrisons();
    const list = G.enquetes || [];

    return `
      <div class="sec-section-title">⚖️ Tribunaux Judiciaires du ressort (${courts.length})</div>
      <div class="enq-infra-grid">
        ${courts.map(c => {
          const inCourtList = list.filter(e => e.courtId === c.id && e.stage === "au_tribunal");
          const nPending = list.filter(e => e.courtId === c.id && ["pret_tribunal", "en_transfert", "au_tribunal"].includes(e.stage)).length;
          const nJudged = list.filter(e => e.courtId === c.id && ["attente_prison", "transfert_prison", "ecrou_en_cours", "ecroue", "juge"].includes(e.stage)).length;
          const trialLines = inCourtList.map(e => {
            const info = getInstructionInfo(e);
            const sName = e.suspect ? `${e.suspect.nom || ""} ${e.suspect.prenom || e.suspect.name || ""}`.trim() : e.id;
            return `<div class="eic-d">⚖️ En instruction : <b>${esc(sName)}</b> (${esc(e.id)}) · jugement dans ~${esc(fmtEnqDur(info.remSec))}</div>`;
          }).join("");
          return `
            <div class="enq-infra-card court">
              <div class="eic-h"><span>⚖️ <b>${esc(c.name)}</b></span><small>${esc(c.level || "Tribunal Judiciaire")}</small></div>
              <div class="eic-a">📍 ${esc(c.address || c.commune)}</div>
              ${trialLines}
              <div class="eic-f">
                <span>À juger / instruction : <b>${nPending}</b> (dont <b>${inCourtList.length}</b> au greffe) · Jugés : <b>${nJudged}</b></span>
                <button class="btn btn-sm" data-enq-focus-pos="${c.pos.join(",")}">📍 Carte</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>

      <div class="sec-section-title" style="margin-top:16px">⛓️ Gestion des Places en Prison, Quartiers de Sécurité &amp; Transferts (${prisons.length})</div>
      <div class="enq-infra-grid prison-mgmt-grid">
        ${ensurePrisonsState().map(p => {
          const st = getPrisonStats(p.id);
          const nWait = list.filter(e => e.prisonId === p.id && ["attente_prison", "transfert_prison", "ecrou_en_cours"].includes(e.stage)).length;
          const otherPrisons = ensurePrisonsState().filter(o => o.id !== p.id);
          const nowT = simNow();
          const occCol = st.riotActive ? "#ef4444" : (st.pct >= 90 ? "#ef4444" : (st.pct >= 72 ? "#f59e0b" : "#10b981"));
          const tenCol = st.tension >= 75 ? "#ef4444" : (st.tension >= 45 ? "#f59e0b" : "#38bdf8");
          const canExpand = typeof G !== "undefined" && (G.money || 0) >= PRISON_EXPAND_COST;
          const riotCands = st.riotActive ? (G.units || []).filter(isEnqUnitFree).map(u => ({
            u,
            r: ACT_META.prison_riot.pref.indexOf(u.t) >= 0 ? ACT_META.prison_riot.pref.indexOf(u.t) : 50,
            d: typeof km === "function" ? Math.round(km(u.pos, p.pos)) : 10
          })).sort((a, b) => (a.r - b.r) || (a.d - b.d)).slice(0, 8) : [];

          return `
            <div class="enq-infra-card prison ${st.riotActive ? "prison-riot-card" : ""}">
              <div class="eic-h">
                <span>⛓️ <b>${esc(p.name)}</b></span>
                <small style="color:${st.riotActive ? "#fca5a5" : (st.isFull ? "#f87171" : "#93c5fd")}">${st.riotActive ? "🚨 ÉMEUTE EN COURS" : (st.isFull ? "COMPLET" : esc(p.kindLabel))}</small>
              </div>
              <div class="eic-a">📍 ${esc(p.address || p.commune)} · ${esc(p.desc || "")}</div>

              <div class="prison-occ-wrap">
                <div class="prison-occ-head">
                  <span>Occupation : <b style="color:${occCol}">${st.used} / ${st.cap} places</b> (${st.pct}% · ${st.free} libre${st.free > 1 ? "s" : ""})</span>
                  <span>Tension : <b style="color:${tenCol}">${st.tension}%</b></span>
                </div>
                <div class="prison-occ-bar"><i style="width:${st.pct}%;background:${occCol}"></i></div>
                <div class="prison-wings-row">
                  <span class="pw-pill low">🟢 Basse Séc. : <b>${st.usedLow}/${st.capLow}</b></span>
                  <span class="pw-pill high">🔥 Haute Séc. : <b>${st.usedHigh}/${st.capHigh}</b></span>
                  ${st.misplacedHighCount ? `<span class="pw-pill warn">⚠️ ${st.misplacedHighCount} HS en Basse Séc.</span>` : ""}
                </div>
              </div>

              ${st.riotActive ? `
                <div class="prison-riot-box">
                  <div style="font-weight:700;color:#fca5a5;margin-bottom:4px">🚨 ÉMEUTE PÉNITENTIAIRE — ${esc(p.riot.reason || "Troubles graves")}</div>
                  <div style="font-size:11px;color:#fecaca;margin-bottom:6px">Admissions et fins de peine gelées jusqu'au rétablissement de l'ordre (+3 500 € · +4 500 € avec ERIS).</div>
                  ${p.riot.unitId ? `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                      <span style="color:#fde68a;font-size:11.5px">🛡️ <b>${esc(p.riot.unitName || "Renfort")}</b> engagé sur l'émeute…</span>
                      <button type="button" class="btn btn-xs acc" data-follow="${p.riot.unitId}">🎯 Suivre</button>
                    </div>
                  ` : `
                    <div class="enq-act-ctrls">
                      ${riotCands.length
                        ? `<select id="sel_riot_${esc(p.id)}" class="enq-sel">${riotCands.map(c => `<option value="${c.u.id}">${esc(c.u.name)} (${esc(c.u.t)} · ${c.d} km)</option>`).join("")}</select>
                           <button type="button" class="btn btn-sm red" data-prison-riot-go="${esc(p.id)}">🛡️ Engager anti-émeute</button>`
                        : `<span style="font-size:11px;color:#fca5a5">Aucun moyen ERIS / FDO disponible</span>`
                      }
                    </div>
                  `}
                </div>
              ` : ""}

              <div class="eic-f" style="margin-top:8px;flex-wrap:wrap;gap:6px">
                <span>Convois en cours : <b>${nWait}</b> · Écroués session : <b>${p.ecrousSession || 0}</b></span>
                <div style="display:flex;gap:5px;flex-wrap:wrap">
                  <button type="button" class="btn btn-xs ${canExpand ? "acc-green" : ""}" data-prison-expand="${esc(p.id)}" ${canExpand ? "" : "disabled"} title="Ajouter +2 places Basse Séc. et +2 places Haute Séc. pour 12 000 €">🏗️ +4 places (${typeof fmtEur === "function" ? fmtEur(PRISON_EXPAND_COST) : "12 000 €"})</button>
                  <button type="button" class="btn btn-xs" data-enq-focus-pos="${p.pos.join(",")}">📍 Carte</button>
                </div>
              </div>

              <details class="prison-inmates-details" ${st.misplacedHighCount > 0 || st.pct >= 85 ? "open" : ""}>
                <summary>👥 Détenus présents (${(p.inmates || []).length}) — fins de peine &amp; transferts</summary>
                <div class="prison-inmates-list">
                  ${(p.inmates || []).length ? (p.inmates || []).map(inm => {
                    const remSec = inm.releaseAt ? Math.max(0, Math.ceil((inm.releaseAt - nowT) / 1000)) : 0;
                    const isMis = inm.requiredSec === "high" && inm.wing === "low";
                    const canReclass = isMis && !st.riotActive && st.freeHigh > 0 && !inm.inTransfer;
                    const destOpts = otherPrisons.map(o => {
                      const os = getPrisonStats(o.id);
                      return `<option value="${esc(o.id)}" ${os.isFull || os.riotActive ? "disabled" : ""}>${esc(o.name)} (${os.free} pl. libres)</option>`;
                    }).join("");
                    return `
                      <div class="prison-inmate-row ${isMis ? "misplaced" : ""}">
                        <div class="pir-info">
                          <b>${esc(inm.name)}</b>
                          <span class="pir-badge ${inm.wing === "high" ? "high" : "low"}">${inm.wing === "high" ? "🔥 Haute Séc." : "🟢 Basse Séc."} · Aggr. ${Number(inm.aggressiveness) || 0}%</span>
                          ${isMis ? `<span class="pir-badge warn">⚠️ À passer en HS</span>` : ""}
                          <div class="pir-sub">${esc(inm.charges || "Peine ferme")} · ${inm.inTransfer ? "🚐 Transfert en cours…" : `Fin de peine ~<b>${esc(fmtEnqDur(remSec))}</b>`}</div>
                        </div>
                        <div class="pir-actions">
                          ${canReclass ? `<button type="button" class="btn btn-xs acc" data-prison-reclass="${esc(p.id)}:${esc(inm.id)}" title="Déplacer en cellule Haute Sécurité dans cet établissement">⬆ Haute Séc.</button>` : ""}
                          ${!inm.inTransfer && !st.riotActive && otherPrisons.length ? `
                            <select class="enq-sel pir-sel" id="sel_tr_${esc(inm.id)}">${destOpts}</select>
                            <button type="button" class="btn btn-xs" data-prison-transfer="${esc(p.id)}:${esc(inm.id)}" title="Envoyer un fourgon TP PEN / TPI / FDO transférer ce détenu (+1 200 €)">🚐 Transférer</button>
                          ` : (inm.inTransfer && inm.transferUnitId ? `<button type="button" class="btn btn-xs acc" data-follow="${esc(inm.transferUnitId)}">🎯 Suivre</button>` : "")}
                        </div>
                      </div>
                    `;
                  }).join("") : `<div style="font-size:11px;color:var(--mut);padding:6px">Aucune personne détenue actuellement.</div>`}
                </div>
              </details>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function enqPane(){
    ensureStore();
    const list = G.enquetes || [];
    const avail = list.filter(e => e.stage === "disponible");
    const active = list.filter(e => ["recherche", "enquete", "pret_tribunal", "en_transfert", "au_tribunal"].includes(e.stage));
    const prisonQueue = list.filter(e => ["attente_prison", "transfert_prison", "ecrou_en_cours"].includes(e.stage));
    const closed = list.filter(e => ["juge", "ecroue", "classee"].includes(e.stage));

    const sub = window._enqSubTab || "all";

    const pSum = getPrisonsSummary();
    let h = `
      <div class="sec-top-bar">
        <div>
          <h3 style="margin:0;color:#fff;font-size:16px;font-weight:700">⚖️ Module Enquêtes judiciaires, Tribunaux &amp; Prisons (17)</h3>
          <small style="color:var(--mut)">Dossiers disponibles · Fiches suspects · Jugements · Gestion des places en prison (${pSum.used}/${pSum.cap} places occupées${pSum.riotCount ? ` · 🚨 ${pSum.riotCount} ÉMEUTE` : ""})</small>
        </div>
        <div class="sec-top-actions">
          <button class="btn btn-secondary" data-enq-spawn="1" style="border-color:#3b82f6;color:#93c5fd">➕ Nouveau dossier (17)</button>
        </div>
      </div>

      ${pSum.riotCount > 0 ? `
        <div class="enq-nav-banner warn" style="border-color:#ef4444;background:rgba(239,68,68,.16);color:#fecaca;margin-bottom:8px">
          <span>🚨 <b>${pSum.riotCount} émeute(s) pénitentiaire(s) en cours !</b> Engagez l'ERIS ou les FDO pour rétablir l'ordre et débloquer les admissions.</span>
          <button class="btn btn-sm red" data-enq-subtab="lieux">🛡️ Gérer les Prisons</button>
        </div>
      ` : ""}

      <div class="enq-subtabs">
        <button class="btn btn-sm ${sub === "all" ? "acc" : ""}" data-enq-subtab="all">Vue globale (${list.length})</button>
        <button class="btn btn-sm ${sub === "dispo" ? "acc" : ""}" data-enq-subtab="dispo">📥 Disponibles (${avail.length})</button>
        <button class="btn btn-sm ${sub === "cours" ? "acc" : ""}" data-enq-subtab="cours">🕵️ Enquêtes lancées (${active.length})</button>
        <button class="btn btn-sm ${sub === "prison" ? "acc" : ""}" data-enq-subtab="prison">⛓️ Transferts (${prisonQueue.length})</button>
        <button class="btn btn-sm ${sub === "lieux" ? "acc" : ""}" data-enq-subtab="lieux">🏛️ Tribunaux &amp; Prisons (${pSum.used}/${pSum.cap}${pSum.riotCount ? " 🚨" : ""})</button>
        <button class="btn btn-sm ${sub === "arch" ? "acc" : ""}" data-enq-subtab="arch">🗂️ Archives (${closed.length})</button>
      </div>
    `;

    if (sub === "lieux") {
      return h + renderJusticeInfra();
    }

    if (!list.length && sub === "all") {
      return h + `
        <div class="empty" style="margin-bottom:16px">
          Aucune enquête disponible pour le moment.<br>
          À l'issue des interventions Police / Gendarmerie (cambriolage, trafic, agression, refus d'obtempérer…), les dossiers apparaissent ici pour que <b>vous décidiez de lancer l'enquête</b>, ou cliquez sur <b>« ➕ Nouveau dossier (17) »</b>.
        </div>
      ` + renderJusticeInfra();
    }

    if ((sub === "all" || sub === "dispo") && avail.length) {
      h += `<div class="sec-section-title">📥 Enquêtes disponibles — En attente de votre décision (${avail.length})</div>`;
      h += `<div class="enq-list">${avail.map(renderEnqueteCard).join("")}</div>`;
    } else if (sub === "dispo" && !avail.length) {
      h += `<div class="empty">Aucune enquête en attente de lancement.</div>`;
    }

    const recentJudged = closed.filter(e => e.instructionCompletedAt && (Date.now() - e.instructionCompletedAt) < 120000);
    if (sub === "cours") {
      if (prisonQueue.length) {
        h += `<div class="enq-nav-banner warn"><span>⛓️ <b>${prisonQueue.length} condamné${prisonQueue.length > 1 ? "s" : ""} ferme</b> jugé${prisonQueue.length > 1 ? "s" : ""} en attente ou en cours de transfèrement vers une prison.</span><button class="btn btn-sm acc" data-enq-subtab="prison">Ouvrir Prisons &amp; Transferts (${prisonQueue.length})</button></div>`;
      }
      if (recentJudged.length) {
        const last = recentJudged[0];
        const sName = last.suspect ? `${last.suspect.nom || ""} ${last.suspect.prenom || last.suspect.name || ""}`.trim() : last.id;
        h += `<div class="enq-nav-banner info"><span>⚖️ Verdict récent : <b>${esc(sName)}</b> (${esc(last.id)}) — ${esc(last.verdict ? last.verdict.label : "Jugé")}.</span><button class="btn btn-sm" data-enq-subtab="arch">Voir Archives (${closed.length})</button></div>`;
      }
    }

    if ((sub === "all" || sub === "cours") && active.length) {
      h += `<div class="sec-section-title" style="margin-top:14px">🕵️ Enquêtes lancées &amp; audiences Tribunal (${active.length})</div>`;
      h += `<div class="enq-list">${active.map(renderEnqueteCard).join("")}</div>`;
    } else if (sub === "cours" && !active.length) {
      h += `<div class="empty">Aucune enquête lancée ou en instruction au Tribunal pour le moment.${closed.length && !recentJudged.length ? ` <button class="btn btn-sm" data-enq-subtab="arch" style="margin-left:8px">🗂️ Voir les verdicts (${closed.length})</button>` : ""}</div>`;
    }

    if ((sub === "all" || sub === "prison") && prisonQueue.length) {
      h += `<div class="sec-section-title" style="margin-top:14px">⛓️ Condamnations fermes — Transfèrements Prison (${prisonQueue.length})</div>`;
      h += `<div class="enq-list">${prisonQueue.map(renderEnqueteCard).join("")}</div>`;
    } else if (sub === "prison" && !prisonQueue.length) {
      h += `<div class="empty">Aucun condamné en attente de transfert vers une prison.</div>`;
    }

    if ((sub === "all" || sub === "arch") && closed.length) {
      h += `<div class="sec-section-title" style="margin-top:14px">🗂️ Décisions exécutées &amp; archives (${closed.length})</div>`;
      h += `<div class="enq-list">${closed.map(renderEnqueteCard).join("")}</div>`;
    } else if (sub === "arch" && !closed.length) {
      h += `<div class="empty">Aucun dossier jugé, écroué ou classé pour le moment.</div>`;
    }

    return h;
  }
  window.enqPane = enqPane;
})();
