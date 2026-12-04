// =========================================================================
// Activité en cours de chaque engin engagé + temps restant (v0.91)
// Utilisé par « Engins engagés », « Ressources », le suivi d'intervention
// et l'info-bulle des engins sur la carte.
// =========================================================================
(function(){
  const fam = it => {
    const id = it && ((it.truth && it.truth.id) || (it.fiche && it.fiche.kw)) || "";
    const kw = (typeof KW_BY_ID !== "undefined" && KW_BY_ID[id]) || {};
    const f = (typeof KW_FAMILLE !== "undefined" && KW_FAMILLE[id]) || "";
    return { id, kw, f,
      transport: !!(it && (it.isSecondary || (it.call && it.call.transport) || id === "transport")),
      fdo: !!kw.fdo || f === "police",
      feu: f === "feu" || /incendie|feu|cheminee|vegetation/.test(id),
      avp: id.indexOf("avp") === 0 };
  };

  function steps(u, it){
    const F = fam(it), t = u.t;
    if (it && it.isEnquete) {
      if (it.enqAct === "interpellation") return ["Localisation et bouclage du secteur", "Contrôle d'identité et interpellation du suspect", "Notification des droits et conduite en garde à vue"];
      if (it.enqAct === "interrogatoire") return ["Préparation du procès-verbal d'audition", "Interrogatoire du mis en cause par OPJ", "Clôture de l'audition et versement au dossier"];
      if (it.enqAct === "perquisition") return ["Transport et sécurisation du lieu perquisitionné", "Fouille des locaux et recherche d'indices", "Mise sous scellés des pièces à conviction"];
      if (it.enqAct === "pts") return ["Fixation photographique des scènes", "Relevés d'empreintes et prélèvements ADN", "Analyse technique et rédaction du rapport PTS"];
      if (it.enqAct === "tribunal_pickup") return ["Arrivée au service de garde à vue", "Levée d'écrou et fouille de sécurité", "Embarquement du suspect sous escorte"];
      if (it.enqAct === "tribunal_escort") return ["Transport du suspect sous escorte vers le Tribunal", "Sécurisation de l'accès au palais de justice", "Présentation au greffe du Tribunal"];
      if (it.enqAct === "prison_pickup") return ["Arrivée au dépôt du Tribunal", "Vérification du mandat de dépôt", "Embarquement du condamné sous escorte"];
      if (it.enqAct === "prison_escort") return ["Transfèrement sous escorte pénitentiaire", "Sécurisation de l'accès établissement", "Remise au greffe pénitentiaire"];
      if (it.enqAct === "prison_inter_transfer") return ["Extraction sécurisée du détenu", "Transfert cellulaire inter-prisons", "Admission au nouvel établissement"];
      if (it.enqAct === "prison_riot") return ["Déploiement dispositif anti-émeute ERIS/FDO", "Reprise des quartiers et sécurisation cellules", "Rétablissement complet de l'ordre pénitentiaire"];
    }
    if (it && it.isCrise) {
      if (u.smurRelay) {
        return [
          "Jonction au PMA / PC SMUR",
          "Relais brancardage · prêt pour évacuation",
          "En attente d'orientation transport COD"
        ];
      }
      return [
        "Prise de poste sur zone préfectorale COD",
        "Exécution · " + (it.slotLabel || "Plan ORSEC Préfet"),
        "Compte rendu de secteur à la Cellule de Crise"
      ];
    }
    // En Mode Assisté, utiliser la chaîne d'actions officielles Alertes Spéciales adaptée au véhicule et à la situation !
    if (typeof getAssistedActionChain === "function" && it && !it.isSecondary && !it.isEnquete && !it.isCrise) {
      const asChain = getAssistedActionChain(u, it);
      if (Array.isArray(asChain) && asChain.length) return asChain;
    }
    if (t === "UMH") return F.transport
      ? ["Installation du patient médicalisé", "Vérification du monitorage de transport"]
      : ["Examen médical de réanimation", "Traitements et monitorage", "Conditionnement et installation pour évacuation"];
    if (["VSAV", "AMB", "VSAVHR", "ASSU", "AR", "VSL", "PSE", "PMA_BUS"].includes(t)) {
      const isSmurRelay = !!(u.smurRelay || (it && typeof hasSmurMedicalBilanOnScene === "function" && hasSmurMedicalBilanOnScene(it, u)));
      if (F.transport) return ["Installation du patient sur le brancard", "Vérification des documents de transport"];
      if (isSmurRelay) return ["Relais équipe médicale SMUR", "Brancardage & installation sous monitorage", "Prêt pour évacuation médicalisée"];
      return (F.kw.sp || F.avp ? ["Bilan secouriste", "Gestes de secours et surveillance", "Conditionnement de la victime", "Brancardage, installation dans le véhicule"]
        : ["Reconnaissance, recherche de victime", "Soutien des équipes", "Soutien sanitaire des intervenants"]);
    }
    if (t === "SMUR") return ["Examen médical", "Traitements et monitorage", "Médicalisation, préparation de l'évacuation"];
    if (t === "HELISMUR") return ["Posé, médecin auprès des victimes", "Traitements", "Préparation de l'évacuation héliportée"];
    if (["FPT", "FPTSR", "EPA", "CCF", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCFU", "CCRM", "CCRL", "CCRMSR", "CCGC", "FPTGP", "FPTL", "VPI", "VIM", "VIML", "FDGP", "DA"].includes(t)) {
      if (F.feu) return ["Reconnaissance", "Établissement des lances, attaque du feu", "Extinction", "Déblai, ventilation, surveillance", "Rangement du matériel"];
      if (F.id === "avp_bus") return ["Reconnaissance et balisage", "Accès habitacle et fouille rangée par rangée", "Extraction & mise en sécurité des passagers", "Nettoyage de la chaussée"];
      if (F.avp) return ["Reconnaissance et balisage", "Calage du véhicule, protection incendie", "Dégagement / désincarcération des victimes", "Nettoyage de la chaussée"];
      if (/effondrement/.test(F.id)) return ["Reconnaissance", "Étaiement, sécurisation de la structure", "Déblaiement", "Rangement du matériel"];
      return ["Reconnaissance", "Opération en cours", "Rangement du matériel"];
    }
    if (t === "VTU") return ["Reconnaissance", "Opération technique (bâchage, épuisement, tronçonnage…)", "Rangement du matériel"];
    if (t === "VL" || t === "VPC") return ["Prise de commandement", "Coordination des moyens", "Point de situation au CODIS"];
    if (t === "SAV") return ["Reconnaissance nautique", "Plongeurs à l'eau, recherche", "Remontée et rangement"];
    if (["POLICE", "GEND", "PM", "MOTO", "MOTOPN", "TC_PN", "TV_PN", "TM_PN", "UTIL_GN", "VLTT_PN", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN"].includes(t)) return F.fdo
      ? ["Prise de contact, sécurisation", "Recherche / interpellation", "Constatations, audition des témoins", "Rédaction de la procédure"]
      : ["Sécurisation de la zone", "Régulation de la circulation", "Constatations d'usage"];
    const S = {
      CYNO: ["Reconnaissance du secteur", "Recherche avec les chiens", "Exploitation des marquages"],
      CYNOFDO: ["Préparation du chien", F.id === "stupefiants" ? "Recherche de stupéfiants" : (F.id === "colis_suspect" ? "Détection d'explosifs" : "Pistage"), "Compte rendu"],
      SNSM: ["Appareillage / Route mer", "Approche & récupération / remorquage", "Mise en sécurité au port"],
      GMAR: ["Appareillage vedette", "Contrôle / interception maritime", "Constatations & procès-verbal"],
      POLMAR: ["Déploiement barrage flottant POLMAR", "Écrémage & pompage hydrocarbures / mesures NRBC", "Récupération & dépollution du plan d'eau"],
      BATEAU_POMPE: ["Mise en station bateau-pompe", "Attaque canons eau/mousse haut débit & épuisement", "Refroidissement coque & surveillance"],
      BLS: ["Mise à l'eau rapide semi-rigide BLS", "Approche & sauvetage aquatique / plongeurs", "Évacuation sur la berge & bilan"],
      VSM: ["Approche vedette médicale SAMU", "Examen médical & stabilisation à bord", "Évacuation sanitaire nautique vers quai / CHU"],
      BFL: ["Interception vedette Brigade Fluviale", "Contrôle nautique / alcoolémie / sécurité", "Verbalisation & sécurisation du plan d'eau"],
      DRAGON: ["Reconnaissance aérienne", "Hélitreuillage", "Évacuation de la victime"],
      HELIGEND: ["Survol de la zone", "Recherche à la caméra thermique", "Guidage des équipes au sol"],
      DRONE: ["Mise en station du Véhicule Commandement Drone", "Décollage & survol caméra thermique du drone", "Posé, rangement du drone dans le VCD & guidage"],
      CANADAIR: ["Passage de reconnaissance aérienne", "Largage 6 000 L d'eau sur front de flammes", "Écopage & appui extinction"],
      DASH: ["Approche bombardier Dash-8", "Largage 10 000 L de produit retardant", "Barrière anti-propagation confirmée"],
      HBE: ["Survol incendie & repérage", "Largage Bambi Bucket sur foyer", "Écopage rapide & appui sol"],
      BEA: ["Mise en station stabilisateurs BEA", "Déploiement bras articulé 32 m", "Sauvetage / attaque grande hauteur"],
      BAC: ["Intervention rapide BAC", "Neutralisation & interpellation", "Sécurisation secteur & remise OPJ"],
      MPR: ["Mise en batterie moto-pompe MPR", "Pompage haut débit 2 000 L/min", "Épuisement / alimentation hydraulique"],
      R_VEN: ["Positionnement ventilateur grand débit", "Désenfumage & mise en surpression", "Contrôle atmosphère & rangement"],
      EMB: ["Mise à l'eau embarcation légère", "Reconnaissance & évacuation nautique", "Relevage remorque & bilan"],
      CE_EMUL: ["Dépose cellule émulseur CeEMUL", "Établissement tapis mousse hydrocarbures", "Surveillance points chauds"],
      CE_RCH: ["Déploiement cellule chimique CeRCH", "Détection toxique & colmatage fuite", "Décontamination & levée périmètre"],
      CE_SD: ["Déploiement cellule USAR CeSD", "Étaiement & dégagement décombres", "Sécurisation structure"],
      CE_NOVI: ["Déploiement tentes & lots CeNOVI", "Appui logistique PMA & oxygène", "Reconditionnement matériel NOVI"],
      CE_REV: ["Déploiement mâts éclairage CeREV", "Éclairage zone & recharge ARI", "Repli chantier"],
      R_SSE: ["Ouverture remorque PSM / rSSE SAMU", "Dotation médicale Plan Blanc / PMA", "Inventaire & repli SAMU"],
      ROBOT_SP: ["Déploiement robot chenillé Colossus", "Attaque canon à eau 2 500 L/min en zone à risque", "Refroidissement & sécurisation"],
      VPL: ["Mise à l'eau embarcation légère VPL", "Recherche & sauvetage nautique plongeurs", "Sécurisation des personnes"],
      CMIC: ["Mesures chimiques & périmètre NRBC", "Colmatage fuite & neutralisation", "Décontamination & levée de doute"],
      PMA_BUS: ["Déploiement bus médicalisé EVASAN / PMA", "Triage & stabilisation collective", "Préparation évacuation médicalisée"],
      ERIS: ["Engagement unité pénitentiaire ERIS", "Maîtrise des troubles & sécurisation quartier", "Reprise en main complète"],
      TP_PEN: ["Contrôle greffe & embarquement sécurisé", "Convoi pénitentiaire blindé", "Remise au greffe établissement"],
      ABE: ["Reconnaissance aérienne feu de forêt", "Largage 3 100 L Air Tractor AT-802", "Rotation écopage & surveillance"],
      FSD: ["Reconnaissance structurelle USAR", "Étaiement & découpe béton", "Dégagement victimes sous décombres"],
      VPCE: ["Manœuvre bras ampliroll", "Dépose de la cellule sur zone", "Repli & disponibilité porte-cellule"],
      VPCEG: ["Stabilisation vérins & grue", "Dépose cellule & manutention lourde", "Repli bras ampliroll"],
      VLI: ["Bilan infirmier SSSM d'urgence", "Soins & protocole analgésie/réa", "Transmission à l'équipe de transport"],
      VRM: ["Examen médical SSSM sur zone", "Stabilisation détresse vitale", "Accompagnement médicalisé"],
      VLCC: ["Prise de commandement Chef de Colonne", "Coordination inter-groupes", "Point de situation CODIS"],
      VLCG: ["Prise de commandement Chef de Groupe", "Répartition des missions engins", "Point de situation CTA"],
      VLCM: ["Prise de commandement SSLIA", "Coordination attaque mousse piste", "Bilan sécurité aéroportuaire"],
      VTP: ["Acheminement équipages de relève", "Soutien logistique personnels", "Rotation caserne"],
      VSI: ["Installation zone de repos SSSM", "Ravitaillement & hydratation SP", "Suivi santé intervenants"],
      VRAN: ["Approche & périmètre animalier", "Capture / contention sécurisée", "Mise en sécurité de l'animal"],
      VLRV: ["Examen vétérinaire d'urgence", "Soin / télé-anesthésie sécurisée", "Prise en charge animal"],
      VIRT: ["Reconnaissance risques technologiques", "Détection chimique / radiologique", "Délimitation zone d'exclusion"],
      LORRY: ["Enraillement lorry sur voie ferrée", "Acheminement matériel & sauveteurs", "Évacuation voie ferrée"],
      R_LC: ["Positionnement remorque canon 4 000 L/min", "Attaque mousse / eau grande portée", "Refroidissement & repli"],
      R_SR: ["Déploiement matériel remorque SR", "Appui calage & désincarcération", "Reconditionnement"],
      R_ATELIER: ["Mise en œuvre atelier mobile", "Dépannage & groupe électrogène", "Repli technique"],
      CE_DEV: ["Dépose berce CeDEV", "Établissement 2 000 m de tuyaux", "Alimentation grand débit"],
      CE_RAD: ["Déploiement cellule radiologique CeRAD", "Dosimétrie & zonage radiologique", "Décontamination & levée"],
      CE_LP: ["Dépose cellule CeLP anti-pollution", "Pose barrages flottants absorbants", "Récupération hydrocarbures"],
      CE_PC: ["Installation salle de crise CePC", "Transmissions & cartographie COD", "Direction opérationnelle"],
      CE_SR: ["Déploiement vérins lourds CeSR", "Désincarcération PL / autocar", "Reconditionnement cellule"],
      CE_ELD: ["Équipement ARI circuit fermé CeELD", "Exploration longue durée fumées", "Relève & reconditionnement"],
      CE_LOG: ["Dépose cellule logistique CeLOG", "Distribution consommables & tentes", "Soutien longue durée"],
      CE_CI: ["Dépose citerne 10 000 L CeCI", "Alimentation hydraulique continue", "Remplissage & repli"],
      CE_COGEFFO: ["Dépose cellule forestage CeCOGEFFO", "Appui matériel coupe & brûlage", "Repli forestier"],
      CE_EMB: ["Dépose berce multi-barques CeEMB", "Mise à l'eau embarcations", "Évacuations zones inondées"],
      DEV_BAL: ["Déploiement dévidoir de balisage", "Pose cônes & signalisation axe", "Repli balisage"],
      REX: ["Déchargement robot REX", "Attaque canon en zone à risque", "Refroidissement & rembarquement"],
      R_SAT: ["Pointage antenne remorque rSAT", "Activation liaison satellite", "Maintien couverture radio"],
      ULS: ["Déchargement UTV tout-terrain ULS", "Reconnaissance hors-piste / montagne", "Extraction victime vers route"],
      CLOG: ["Déchargement camion logistique CLOG", "Réapprovisionnement engins sur site", "Gestion flux matériel"],
      VLOG: ["Livraison consommables VLOG", "Appui matériel aux équipes", "Retour base logistique"],
      COGEFFO: ["Reconnaissance lisière forestière", "Abattage & création pare-feu", "Surveillance points chauds"],
      VFT: ["Analyse vent & relief", "Allumage contre-feu tactique contrôlé", "Extinction bordures"],
      MAH: ["Approche fuselage aéronef", "Déploiement rampe d'évacuation MAH", "Extraction rapide passagers"],
      VARE: ["Déploiement mâts d'éclairage VARE", "Ventilation & recharge bouteilles ARI", "Repli chantier"],
      VAT: ["Diagnostic mécanique sur zone", "Réparation / dépannage engin SDIS", "Remise en état opérationnel"],
      VBAL: ["Positionnement flèche lumineuse VBAL", "Balisage lourd voies rapides", "Sécurisation chantier"],
      VEC: ["Reconnaissance secteur cynotechnique", "Recherche victimes avec les chiens", "Exploitation marquages"],
      VELD: ["Engagement binômes ARI longue durée", "Reconnaissance tunnel / parking", "Sécurisation & sortie"],
      VIMP: ["Installation ateliers de cordes VIMP", "Descente & sécurisation victime", "Remontée en civière"],
      VLTT_SP: ["Reconnaissance pistes 4x4 SDIS", "Acheminement renforts équipage", "Bilan secteur"],
      VNOVI: ["Déploiement lots médicaux V-NOVI", "Triage & oxygénothérapie collective", "Appui chaîne PMA"],
      VSAT: ["Déploiement parabole VSAT", "Établissement liaison satellite SDIS", "Relais transmissions"],
      VSN: ["Mise à l'eau embarcation VSN", "Sauvetage aquatique & recherche", "Mise en sécurité rive"],
      TRACTO: ["Abaissement lame tracto-niveleur", "Ouverture piste & layon pare-feu", "Sécurisation lisière"],
      UFR: ["Mise en œuvre unité retardant UFR", "Fabrication & remplissage retardant", "Approvisionnement engins FDF"],
      VDIP: ["Prélèvements atmosphériques VDIP", "Caractérisation agent NRBC", "Compte rendu Sécurité Civile"],
      VTMR: ["Déploiement ravitaillement VTMR", "Logistique & restauration colonnes", "Soutien longue durée"],
      PLSSE: ["Déploiement PSM lourd PLSSE SAMU", "Installation lots réanimation PMA", "Soutien Plan Blanc 50+ victimes"],
      VSSE: ["Déploiement module VSSE SAMU", "Prise en charge NRBC / Plan Blanc", "Décontamination & triage"],
      PVP: ["Approche sous blindage PVP", "Appui tactique périmètre à risque", "Sécurisation zone"],
      VCT: ["Installation PC Tactique VCT", "Coordination vidéo & radio Police", "Direction dispositif"],
      VBC: ["Déploiement blindé PC VBC", "Commandement zone hostile / émeute", "Coordination colonnes"],
      VAAT: ["Mise en place colonne d'assaut VAAT", "Franchissement & sécurisation", "Reprise contrôle site"],
      CG: ["Prise de commandement Groupement FDO", "Coordination unités Police / Gend.", "Compte rendu autorité"],
      CO: ["Direction opérationnelle CO FDO", "Supervision dispositif majeur", "Bilan Préfecture / Parquet"],
      CU: ["Encadrement unité CU FDO", "Répartition missions équipages", "Compte rendu hiérarchique"],
      VA_INT: ["Déploiement armurerie mobile VA INT", "Réapprovisionnement unités tactiques", "Sécurisation matériel"],
      VID: ["Bouclage & reconnaissance VID", "Analyse / neutralisation objet suspect", "Levée du périmètre"],
      VIS: ["Mise à l'eau plongeurs enquêteurs VIS", "Recherches d'indices subaquatiques", "Mise sous scellés"],
      VR: ["Déploiement peloton CRS VR", "Maintien & rétablissement de l'ordre", "Sécurisation secteur"],
      VSA: ["Mise en place soutien VSA FDO", "Ravitaillement forces mobiles", "Logistique opérationnelle"],
      R_BP: ["Déploiement barrières remorque rBP", "Fermeture d'axe manifestation", "Repli dispositif"],
      GIGN: ["Mise en place du dispositif", "Négociation", "Intervention", "Sécurisation et fouille"],
      RAID: ["Mise en place du dispositif", "Négociation", "Intervention", "Sécurisation et fouille"],
      DEMIN: ["Analyse à distance", "Approche au robot", "Neutralisation / enlèvement", "Levée du périmètre"],
      GRIMP: ["Installation des ateliers de corde", "Accès à la victime", "Évacuation sur cordes"],
      ENEDIS: ["Diagnostic", "Mise hors tension", "Sécurisation du réseau"],
      GAZ: ["Mesures d'explosimétrie", "Coupure, barrage", "Réparation provisoire"],
      EAU: ["Recherche de la vanne", "Fermeture du réseau", "Réparation"],
      DIRNO: ["Pose du balisage", "Neutralisation de voie", "Nettoyage de la chaussée"],
      DIR: ["Pose du balisage", "Neutralisation de voie", "Nettoyage de la chaussée"],
      SALEUSE: ["Balisage chantier mobile", "Épandage sel & sable fondant", "Contrôle d'adhérence chaussée"],
      DENEIG: ["Abaissement lame de déneigement", "Dégagement voie enneigée", "Salage préventif derrière lame"],
      BALAY: ["Mise en rotation des brosses", "Arrosage & aspiration débris", "Remise au propre de la chaussée"],
      HYDROC: ["Positionnement sur regard", "Hydrocurage haute pression", "Pompage & rétablissement écoulement"],
      VDEP: ["Balisage zone souillée", "Épandage d'absorbant routier", "Récupération & dépollution chaussée"],
      DEP: ["Arrimage du véhicule", "Remorquage ➔ garage le plus proche"],
      GRUE: ["Calage des stabilisateurs hydrauliques", "Élingage et levage de la charge lourde", "Sécurisation et dégagement de la zone"],
      SOS: ["Consultation", "Prescription"],
      VSAV_BARI: ["Préparation brancard bariatrique", "Relevage assisté et bilan victime", "Conditionnement sécurisé"],
      VEX: ["Mise en station motopompe d'exhaure VEX", "Établissement tuyaux très grand débit 6 000 L/min", "Épuisement et contrôle niveau d'eau"],
      VCH: ["Engagement véhicule chenillé tout-terrain", "Franchissement neige / marais et secours", "Extraction victime vers axe praticable"],
      EPA_42: ["Calage stabilisateurs grande portée", "Déploiement échelle 42 m sur façade IGH", "Sauvetage et attaque grande hauteur"],
      PCC_FDF: ["Installation PC de colonne Feux de Forêts", "Coordination tactique groupes & moyens aériens", "Bilan CODIS sectoriel"],
      VPRO: ["Reconnaissance dégâts des eaux / toiture", "Bâchage de protection et aspiration résiduelle", "Mise hors d'eau du bâtiment"],
      PELLE_SD: ["Positionnement pelleteuse USAR sur stabilisateurs", "Déblaiement gravats et blocs lourds", "Sécurisation des tranchées d'accès"],
      VCOM: ["Déploiement mât radio pneumatique VCOM", "Activation relais tactique ANTARÈS", "Couverture transmissions interservices"],
      SMUR_PED: ["Préparation couveuse de réanimation néonatale", "Examen médical pédiatrique urgent", "Conditionnement transfert CHU"],
      SMUR_MOTO: ["Progression rapide interfile SMUR Moto", "Gestes de sauvetage et médicalisation immédiate", "Transmission au vecteur d'évacuation"],
      VPSP: ["Mise en œuvre équipe secouriste VPSP", "Bilan, premiers soins et oxygénothérapie", "Surveillance ou évacuation vers CHU"],
      UMM: ["Déploiement Unité Médicale Mobile / PCA", "Triage médico-chirurgical et déchocage lourd", "Régulation évacuations Plan Blanc"],
      V_EFS: ["Acheminement prioritaire caisses sang & plasma EFS", "Remise culots sanguins au déchocage / PMA", "Traçabilité hémovigilance"],
      CENTAURE: ["Approche véhicule blindé Centaure", "Dégagement barricades / sécurisation sous blindage", "Reprise et contrôle du secteur"],
      CANON_EAU: ["Mise en batterie engin lanceur d'eau", "Tirs de dispersion et protection d'axe", "Sécurisation périmètre CRS"],
      DOUANE: ["Contrôle douanier et fouille véhicule / fret", "Vérification marchandises & stupéfiants", "Procédure et retenue douanière"],
      SENTINELLE: ["Déploiement patrouille Sentinelle", "Bouclage et protection site sensible", "Veille anti-terroriste coordonnée FDO"],
      POL_EQUESTRE: ["Patrouille montée brigade équestre", "Surveillance secteur difficile / canalisation foule", "Point de situation FDO"],
      VOITURE_RADAR: ["Positionnement axe accidentogène", "Contrôle vitesse automatisé ETM", "Relevé infractions routières"],
      V_CYNO_EXPLO: ["Mise en œuvre chien détection explosifs", "Balayage olfactif bagages / colis / zone", "Levée de doute NEDEX"],
      ABEILLE: ["Approche remorqueur haute mer Abeille", "Passage remorque / attaque canons incendie mer", "Assistance et sécurisation navire"],
      JET_SKI_SAUV: ["Mise à l'eau jet-ski de sauvetage", "Extraction rapide nageur dans les rouleaux", "Débarquement sur plage et bilan"],
      AEROGLISSEUR: ["Approche aéroglisseur sur vasière / eau", "Embarquement naufragés isolés par marée", "Transfert rapide vers quai côtier"],
      CAIMAN_MN: ["Vol stationnaire hélico Caïman NH90", "Hélitreuillage tout-temps en haute mer", "Évacuation sanitaire vers hôpital"],
      AVION_RECON: ["Patrouille aérienne Surmar haute mer", "Détection radar/FLIR naufragés et nappes", "Guidage bâtiments et secours mer"],
      DEP_PL: ["Calage dépanneuse poids lourds 4x8", "Treuillage / levage semi-remorque ou autocar", "Remorquage ➔ garage poids lourds"],
      SNCF_INFRA: ["Enraillement véhicule SNCF Réseau", "Consignation caténaire 25 kV & mise à la terre", "Autorisation d'accès voies ferrées"],
      FOURRIERE: ["Arrimage véhicule gênant sur plateau", "Constatation enlèvement avec FDO", "Évacuation vers parc fourrière"],
      ELAGUEUSE: ["Stabilisation nacelle d'élagage forestière", "Découpe branches / tronc menaçant et broyage", "Libération complète de la voirie"],
      GROUPE_ELEC: ["Positionnement centrale mobile GROUPE ÉLEC", "Raccordement TGBT et démarrage générateur", "Réalimentation électrique sécurisée"],
      FOURGON_ANIM: ["Approche sécurisée capture animale", "Filet / cage de contention faune sauvage", "Transfert hors zone habitée"],
      VMA: ["Mise en batterie Panther 12 000 L", "Attaque mousse très haut débit canon de toit", "Refroidissement fuselage / cuves & sécurisation"],
      CHENILLETTE: ["Progression chenillée hors-route / congères", "Recherche et extraction victimes d'avalanche", "Évacuation vers axe routier dégagé"],
      EPC: ["Mise en station stabilisateurs EPC 32m", "Déploiement bras articulé & sauvetage nacelle", "Attaque toiture & repli échelle"],
      V_POMP_GD: ["Raccordement lignes aspiration grand débit", "Pompage 10 000 L/min / alimentation continue", "Contrôle décrue & repli tuyaux"],
      BERCE_CARB: ["Sécurisation aire d'avitaillement", "Ravitaillement carburant engins & groupes", "Contrôle réserves & disponibilité"],
      UMDH: ["Déploiement sas décontamination hospitalier", "Douchage NRBC & triage patients avant SAU", "Levée zone contaminée & repli"],
      AR_NEO: ["Stabilisation couveuse de réanimation néonatale", "Monitorage intensif nouveau-né & perfusion", "Brancardage sécurisé vers CHU"],
      AVION_EVASAN: ["Embarquement sanitaire & mise sous O2", "Vol sanitaire longue distance inter-CHU", "Transfert équipe médicale piste"],
      SUGE: ["Patrouille armée gare / emprise SNCF", "Maîtrise individu & sécurisation voyageurs", "Remise OPJ & bilan sûreté"],
      V_SONAR: ["Mise à l'eau poisson sonar remorqué", "Balayage acoustique fond & repérage cible", "Guidage plongeurs & sécurisation plan d'eau"],
      TMA: ["Activation panneau lumineux & atténuateur TMA", "Protection chantier balisage sur voie rapide", "Escorte levée de chantier"],
      CITERNE_EAU_POTABLE: ["Contrôle sanitaire & raccordement citerne", "Distribution eau potable hôpital / population", "Surveillance autonomie & retour"]
    };
    return S[t] || ["Reconnaissance", "Opération en cours"];
  }

  const hospName = (u, it) => {
    const vic = it && it.victims && it.victims.find(v => v.id === u.transportVictimId);
    const hid = (vic && vic.dest) || (it && it.fiche && it.fiche.dest);
    const h = hid && typeof HOSPITALS !== "undefined" ? HOSPITALS.find(x => x.id === hid) : null;
    return h ? h.n : "l'hôpital";
  };

  // { ic, txt, rem (s réelles ou null), tot, col, sub }
  function unitActivity(u){
    if (!u) return null;
    const now = (typeof simPaused !== "undefined" && simPaused && pauseStartedAt) ? pauseStartedAt : Date.now();
    const it = u.mission && (u.mission.isSecondary ? u.mission : ((G.ints || []).find(i => i.id === (u.mission.id || u.mission)) || u.mission));
    const left = (end) => Math.max(0, Math.round((end - now) / 1000));
    const leg = () => ({ rem: u.legDur ? left(u.legStart + u.legDur) : null, tot: u.legDur ? u.legDur / 1000 : null });
    const isSea = (window.SEA_TYPES || ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"]).includes(u.t);
    switch (u.phase) {
      case "alert": return { ic: "⏳", txt: isSea ? "Alerte équipage : appareillage en cours" : "Alerte : équipage au rassemblement", rem: left(u.alertUntil), tot: (u.alertDur || 0) / 1000, col: "#ffa726", lbl: "départ dans" };
      case "refill_go":
        return Object.assign({ ic: "💧", txt: "Citerne vide · Réappro eau → " + (u.refillStationName || "caserne proche"), col: "#38bdf8", lbl: "caserne dans" }, leg());
      case "maritime_to_shore": {
        const nbSh = Array.isArray(u.criseShuttleVictimIds) ? u.criseShuttleVictimIds.length : 0;
        const shIc = (u.air || ["DRAGON", "HELISMUR", "HELIGEND"].includes(u.t)) ? "🚁" : "⛵";
        const shDest = (it && it.shoreName) ? it.shoreName : "quai PMA côte";
        return Object.assign({ ic: shIc, txt: "Débarquement " + (nbSh > 0 ? nbSh + " victime(s) " : "victimes ") + "→ " + shDest, col: "#06b6d4", lbl: "quai PMA dans" }, leg());
      }
      case "maritime_return_sea": {
        const shIc = (u.air || ["DRAGON", "HELISMUR", "HELIGEND"].includes(u.t)) ? "🚁" : "⛵";
        return Object.assign({ ic: shIc, txt: "Retour site catastrophe en mer (reprise recherches)", col: "#38bdf8", lbl: "retour zone dans" }, leg());
      }
      case "int_maritime_to_shore": {
        const nbSh = Array.isArray(u.intShuttleVictimIds) ? u.intShuttleVictimIds.length : 0;
        const shIc = (u.air || ["DRAGON", "HELISMUR", "HELIGEND"].includes(u.t)) ? "🚁" : "⛵";
        const shDest = (it && it.shoreName) ? it.shoreName : "quai côtier";
        return Object.assign({ ic: shIc, txt: "Navette mer ➔ côte (" + (nbSh > 0 ? nbSh + " victime(s)" : "victime") + " → " + shDest + ")", col: "#06b6d4", lbl: "quai dans" }, leg());
      }
      case "int_maritime_return_sea": {
        const shIc = (u.air || ["DRAGON", "HELISMUR", "HELIGEND"].includes(u.t)) ? "🚁" : "⛵";
        return Object.assign({ ic: shIc, txt: "Retour sur zone en mer (reprise secours)", col: "#38bdf8", lbl: "retour mer dans" }, leg());
      }
      case "int_maritime_tow_port":
        return Object.assign({ ic: "🚢", txt: "Remorquage navire en perdition ➔ " + (u.towPortName || (it && it.shoreName) || "port le plus proche"), col: "#0284c7", lbl: "au port dans" }, leg());
      case "atPort": {
        const pRem = u.portDur ? left((u.sceneAt || now) + u.portDur) : null;
        return { ic: "⚓", txt: "Mise à quai & amarrage navire remorqué (" + (u.towPortName || "port") + ")", rem: pRem, tot: (u.portDur || 8000) / 1000, col: "#38bdf8", lbl: "retour port dans" };
      }
      case "toGarage":
        return Object.assign({ ic: "🚗", txt: "Remorquage véhicule accidenté ➔ " + (u.garageDestName || "garage le plus proche"), col: "#f59e0b", lbl: "au garage dans" }, leg());
      case "atGarage": {
        const gRem = u.garageDur ? left((u.sceneAt || now) + u.garageDur) : null;
        return { ic: "🔧", txt: "Dépose véhicule accidenté (" + (u.garageDestName || "garage") + ")", rem: gRem, tot: (u.garageDur || 8000) / 1000, col: "#fbbf24", lbl: "retour base dans" };
      }
      case "refill": {
        const refDur = Math.max(3, Math.round((u.refillDur || 8000) / 1000));
        const refRem = u.refillStartedAt ? left(u.refillStartedAt + (u.refillDur || 8000)) : refDur;
        const pctW = u.waterCap ? Math.round(((u.waterLevel || 0) / u.waterCap) * 100) : 0;
        return { ic: "💧", txt: "Remplissage citerne (" + pctW + " %) · " + (u.refillStationName || "Caserne"), rem: refRem, tot: refDur, col: "#38bdf8", lbl: "plein dans" };
      }
      case "go":
        if (u._returningFromRefill) return Object.assign({ ic: "💧", txt: "Citerne pleine · Retour sur l'incendie", col: "#38bdf8", lbl: "retour feu dans" }, leg());
        if (it && it.isCrise && it.isCriseDcdEvac) return Object.assign({ ic: "🚐", txt: "Réquisition IML · En route pour levée de corps", col: "#94a3b8", lbl: "arrivée sur zone dans" }, leg());
        if (it && it.isCrise) return Object.assign({ ic: "🏛️", txt: "Cellule de Crise COD · " + (it.slotLabel || "En route"), col: "#c084fc", lbl: "arrivée dans" }, leg());
        if (it && it.isEnquete) return Object.assign({ ic: "🚓", txt: "En route · " + ((it.fiche && it.fiche.remarks) || "Mission judiciaire"), col: "#60a5fa", lbl: "arrivée dans" }, leg());
        if (isSea) {
          const seaIc = u.t === "SNSM" ? "🛟" : (u.t === "POLMAR" ? "🛢️" : (u.t === "BATEAU_POMPE" ? "🚒" : (u.t === "VSM" ? "🩺" : (u.t === "BLS" ? "🚤" : "⚓"))));
          return Object.assign({ ic: seaIc, txt: "Appareillage · En route sur l'eau", col: "#38bdf8", lbl: "arrivée dans" }, leg());
        }
        return Object.assign({ ic: "🚨", txt: "En route vers l'intervention", col: "#ffd54a", lbl: "arrivée dans" }, leg());
      case "toHosp":
        if (it && it.isCrise && it.isCriseDcdEvac) return Object.assign({ ic: "🚐", txt: "Transport funéraire vers " + (it.imlName || "l'IML / Chambre mortuaire"), col: "#94a3b8", lbl: "arrivée IML dans" }, leg());
        if (it && it.isCrise && !it.isCriseEvac) return Object.assign({ ic: "🚔", txt: "Escorte officielle VIP · " + (it.slotLabel || "Cortège Préfet"), col: "#38bdf8", lbl: "étape dans" }, leg());
        if (it && it.isEnquete) {
          const isPrison = it.enqAct === "prison_escort" || it.enqAct === "prison_inter_transfer";
          const isInter = it.enqAct === "prison_inter_transfer";
          return Object.assign({
            ic: isPrison ? "⛓️" : "⚖️",
            txt: isInter
              ? ("Transfert détenu inter-prison vers " + (it.prisonName || "Prison"))
              : (isPrison ? ("Transfèrement condamné vers " + (it.prisonName || "Prison")) : ("Transfèrement suspect vers " + (it.courtName || "Tribunal Judiciaire"))),
            col: isPrison ? "#f59e0b" : "#60a5fa",
            lbl: isPrison ? "arrivée prison dans" : "arrivée tribunal dans"
          }, leg());
        }
        return Object.assign({ ic: (u.t === "HELISMUR" || u.t === "DRAGON") ? "🚁" : (u.t === "VSM" ? "🚤" : "🚑"), txt: ((u.t === "HELISMUR" || u.t === "DRAGON") ? "Évacuation héliportée vers " : (u.t === "VSM" ? "Évacuation nautique médicalisée vers " : (u.t === "SMUR" ? "Escorte du transport vers " : "Évacuation vers "))) + hospName(u, it), col: "#c78bff", lbl: "arrivée dans" }, leg());
      case "atHosp": {
        if (it && it.isCrise && it.isCriseDcdEvac) {
          return { ic: "🏛️", txt: "Remise du corps à " + (it.imlName || "l'IML / Chambre mortuaire"), rem: u.hospDur ? left(u.sceneAt + u.hospDur) : null, tot: (u.hospDur || 0) / 1000, col: "#94a3b8", lbl: "véhicule libéré dans" };
        }
        if (it && it.isEnquete) {
          const isPrison = it.enqAct === "prison_escort" || it.enqAct === "prison_inter_transfer" || it.enqAct === "prison";
          return {
            ic: isPrison ? "⛓️" : "🏛️",
            txt: isPrison ? ("Remise du détenu au greffe (" + (it.prisonName || "Prison") + ")") : ("Remise du suspect au greffe (" + (it.courtName || "Tribunal") + ")"),
            rem: u.hospDur ? left(u.sceneAt + u.hospDur) : null,
            tot: (u.hospDur || 0) / 1000,
            col: isPrison ? "#fcd34d" : "#93c5fd",
            lbl: "véhicule libéré dans"
          };
        }
        if (u.talk && u.talk.expertAction) return { ic: "🎓", txt: u.talk.expertAction.shortStatus || "Transmission terminée · attend ordre CTA", rem: null, sub: "en attente de votre ordre (onglet Radio)", col: "#f59e0b" };
        if (u.hold && u.expertStage === "standby") return { ic: "⏸️", txt: u.expertActionLabel || "En attente sur secteur hôpital", rem: null, sub: "maintenu en attente (ordre CTA / Radio)", col: "#38bdf8" };
        return { ic: "🏥", txt: "Transmission aux urgences, désinfection", rem: u.hospDur ? left(u.sceneAt + u.hospDur) : null, tot: (u.hospDur || 0) / 1000, col: "#7fd1ff", lbl: "disponible dans" };
      }
      case "back": {
        let txt = isSea ? "Retour port d'attache (disponible radio)" : "Retour caserne (disponible radio)";
        if (it && it.isEnquete) {
          const doneLabels = {
            interpellation: "Interpellation terminée",
            interrogatoire: "Audition GAV terminée",
            perquisition: "Perquisition terminée",
            pts: "Relevés PTS terminés",
            tribunal_pickup: "Escorte Tribunal terminée",
            tribunal_escort: "Escorte Tribunal terminée",
            prison_pickup: "Transfert Prison terminé",
            prison_escort: "Transfert Prison terminé"
          };
          txt = "Retour commissariat · " + (doneLabels[it.enqAct] || "Mission judiciaire terminée");
        }
        return Object.assign({ ic: "⮌", txt, col: "#3fbf7f", lbl: isSea ? "au port dans" : "en caserne dans" }, leg());
      }
      case "scene": {
        if (typeof getSignalingHoldReason === "function" && typeof isSignalingUnit === "function" && isSignalingUnit(u)) {
          const sigWhy = getSignalingHoldReason(it, u);
          if (sigWhy) return { ic: "🚧", txt: "Balisage maintenu · " + sigWhy, rem: null, sub: "maintenu jusqu'à libération de la zone", col: "#f59e0b" };
        }
        if (u.talk && u.talk.expertAction && u.talk.expertAction.isShoreWait) {
          return { ic: "🎓", txt: u.talk.expertAction.shortStatus || "Au quai · Attend débarquement victime", rem: null, sub: "en attente de votre ordre (onglet Radio)", col: "#f59e0b" };
        }
        const waitShoreLand = !!(
          u.waitingForShoreVictim
          || u.expertStage === "shore_wait"
          || (typeof isLandUnitWaitingForSeaVictims === "function" && typeof isLandCareOrTransportUnit === "function" && isLandCareOrTransportUnit(u) && isLandUnitWaitingForSeaVictims(it, u))
          || (typeof isMaritimeInt === "function" && it && isMaritimeInt(it) && typeof isMaritimeUnit === "function" && !isMaritimeUnit(u) && typeof isAirUnit === "function" && !isAirUnit(u) && ((typeof isTransportUnit === "function" && isTransportUnit(u)) || (typeof isMedicalUnit === "function" && isMedicalUnit(u))) && Array.isArray(it.victims) && it.victims.some(v => v && v.atSea && (!v.status || v.status === "sur_place")) && !it.victims.some(v => v && !v.atSea && (!v.status || v.status === "sur_place")))
        );
        if (waitShoreLand) {
          return { ic: "⛵", txt: "En attente au quai (" + ((it && it.shoreName) || "côte") + ") · débarquement victime en cours", rem: null, sub: "en attente du débarquement côtier", col: "#38bdf8" };
        }
        if (typeof getSmurWaitReason === "function" && it && !it.isCrise && !it.isSecondary && !it.isEnquete) {
          const smurWhy = getSmurWaitReason(it, u);
          if (smurWhy) {
            const medScene = (it.units || []).some(x => x && x.id !== u.id && x.phase === "scene" && (typeof isMedicalUnit === "function" ? isMedicalUnit(x) : x.t === "SMUR"));
            return { ic: "🩺", txt: medScene ? "Attend fin d'examen médical SMUR" : "Attend renfort & examen médical SMUR", rem: null, sub: medScene ? "en attente de fin d'examen SMUR" : "en attente d'arrivée du SMUR", col: medScene ? "#38bdf8" : "#f59e0b" };
          }
        }
        if (u.waitingFor || u.waitingForReinforcement) return { ic: "⏳", txt: "Attend " + (u.waitingFor || "le renfort demandé"), rem: null, sub: "en attente de renfort sur zone", col: "#f59e0b" };
        if (u.talk && u.talk.expertAction) return { ic: "🎓", txt: u.talk.expertAction.shortStatus || "Attend votre ordre d'action", rem: null, sub: "en attente de votre ordre (onglet Radio)", col: "#f59e0b" };
        if (u.talk && u.talk.ask) return { ic: "📻", txt: "Attend votre réponse à la radio", rem: null, sub: "en attente de votre réponse (onglet Radio)", col: "#f59e0b" };
        const isPmaStandby = !!(u.expertStage === "pma_standby" || (it && it.isCrise && u.mission && u.mission.isCrisePmaStandby));
        const isDispositifHold = !!(u.expertStage === "dispositif_hold" || (it && it.isCrise && u.mission && u.mission.isCriseDispositifHold));
        if (u.criseRescueVictimName && u.criseRescueEndAt && u.criseRescueStartedAt && it && it.isCrise && (u.hold || isDispositifHold || isPmaStandby)) {
          return { ic: "🚒", txt: "Dégagement & mise en sécurité · " + u.criseRescueVictimName, rem: left(u.criseRescueEndAt), tot: Math.max(1, (u.criseRescueEndAt - u.criseRescueStartedAt) / 1000), col: "#f59e0b", lbl: "mise en sécurité dans" };
        }
        if (u.criseExamVictimName && u.criseExamEndAt && u.criseExamStartedAt && it && it.isCrise && (u.hold || isPmaStandby)) {
          return { ic: "🩺", txt: "Examen médical · " + u.criseExamVictimName, rem: left(u.criseExamEndAt), tot: Math.max(1, (u.criseExamEndAt - u.criseExamStartedAt) / 1000), col: "#38bdf8", lbl: "bilan patient dans" };
        }
        if (u.hold && (u.expertStage === "standby" || isPmaStandby || isDispositifHold)) {
          const isTransportPma = isPmaStandby && ["VSAV", "VSAVHR", "AMB", "ASSU", "AR", "VSL"].includes(u.t);
          return {
            ic: isTransportPma ? "🚑" : (isPmaStandby ? "🏥" : (isDispositifHold ? "🛡️" : "⏸️")),
            txt: u.expertActionLabel || (isTransportPma ? "Relais PMA / SMUR · Prêt pour évacuation" : (isPmaStandby ? "Positionné au PMA · disponible pour examen / évacuation" : (isDispositifHold ? "Maintenu en dispositif COD · secteur actif" : "Maintenu en attente sur les lieux"))),
            rem: null,
            sub: (isPmaStandby || isDispositifHold) ? null : "maintenu en attente (ordre CTA / Radio)",
            col: "#38bdf8"
          };
        }
        if (u.hold) {
          return {
            ic: "⏸️",
            txt: u.expertActionLabel || ((it && it.isCrise) ? "Maintenu en dispositif sur zone COD" : "Maintenu sur les lieux · en attente d'ordre"),
            rem: null,
            sub: (it && it.isCrise) ? null : "maintenu en attente (ordre CTA / Radio)",
            col: "#38bdf8"
          };
        }
        const st = steps(u, it), durMs = u.sceneDur || 0;
        if (durMs >= 43200000) {
          return { ic: isPmaStandby ? "🏥" : (isDispositifHold ? "🛡️" : "⏸️"), txt: u.expertActionLabel || (isPmaStandby ? "Positionné au PMA · disponible pour examen / évacuation" : (isDispositifHold ? "Maintenu en dispositif COD · secteur actif" : "Maintenu sur les lieux")), rem: null, col: "#38bdf8" };
        }
        const end = (u.sceneAt || now) + durMs;
        if (u.reportAt && u.reportAt > now && !u.expertActionLabel) return { ic: "📍", txt: st[0], rem: left(u.reportAt), tot: (u.reportAt - (u.sceneAt || now)) / 1000, col: "#ff9d4a", lbl: "compte rendu dans", step: 1, nSteps: st.length };
        if (now > end) {
          if (u.t === "SMUR") return { ic: "🩺", txt: "Reste auprès du patient jusqu'à son évacuation", rem: null, sub: "maintenu jusqu'à l'évacuation du patient", col: "#38bdf8" };
          return { ic: "🛡", txt: ["POLICE", "GEND", "PM", "MOTO", "CYNOFDO", "GMAR", "BFL"].includes(u.t) ? "Maintient le périmètre, attend les autres moyens" : "Sécurise les lieux, attend les autres moyens", rem: null, sub: "en attente des autres moyens engagés", col: "#f59e0b" };
        }
        const f = Math.min(0.999, Math.max(0, (now - u.sceneAt) / Math.max(1, durMs)));
        const i = st.length > 1 ? 1 + Math.min(st.length - 2, Math.floor(f * (st.length - 1))) : 0;
        let txt = u.expertStage === "working" && u.expertActionLabel ? u.expertActionLabel : st[i];
        if (it && it.isCrise && u.criseRescueVictimName) txt += " · Secours " + u.criseRescueVictimName;
        else if (it && it.isCrise && u.criseExamVictimName) txt += " · Examen " + u.criseExamVictimName;
        else if (it && !it.isCrise && u.intRescueVictimName && u.intRescueEndAt && u.intRescueStartedAt) {
          return { ic: "🚒", txt: "Extraction & mise en sécurité · " + u.intRescueVictimName, rem: left(u.intRescueEndAt), tot: Math.max(1, (u.intRescueEndAt - u.intRescueStartedAt) / 1000), col: "#f59e0b", lbl: "mise en sécurité dans", step: i + 1, nSteps: st.length };
        }
        return { ic: u.criseRescueVictimName ? "🚒" : ((u.medicalized || (it && it.isCrise && u.criseExamVictimName)) ? "🩺" : "📍"), txt, rem: left(end), tot: durMs / 1000, col: u.medicalized ? "#38bdf8" : "#ff9d4a", lbl: "fin d'opération dans", step: i + 1, nSteps: st.length };
      }
    }
    return null;
  }
  window.unitActivity = unitActivity;

  const fmt = s => {
    if (typeof fmtMinSec === "function") return fmtMinSec(s);
    const sec = Math.max(0, Math.round(s || 0));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const rs = sec % 60;
    const ss = rs < 10 ? "0" + rs : rs;
    if (h > 0) return h + " h " + (m < 10 ? "0" + m : m) + " min " + ss + " s";
    return m > 0 ? (m + " min " + ss + " s") : (rs + " s");
  };
  const gameMin = s => {
    if (typeof SPEED === "undefined" || SPEED <= 1) return "";
    const gm = Math.max(1, Math.round(s * SPEED / 60));
    if (gm >= 60) {
      const gh = Math.floor(gm / 60), grm = gm % 60;
      return ` <small class="act-game" title="Durée en temps de jeu">≈ ${gh} h${grm ? " " + (grm < 10 ? "0" + grm : grm) : ""} de jeu</small>`;
    }
    return ` <small class="act-game" title="Durée en temps de jeu">≈ ${gm} min de jeu</small>`;
  };

  window.unitActivityHtml = function(u){
    const a = unitActivity(u);
    if (!a) return "";
    const dist = typeof fmtDistRemain === "function" && ["go", "toHosp", "toGarage", "back", "alert", "refill_go", "maritime_to_shore", "maritime_return_sea", "int_maritime_to_shore", "int_maritime_return_sea"].includes(u.phase) ? fmtDistRemain(u) : "";
    const pct = a.rem != null && a.tot ? Math.max(2, Math.min(100, Math.round((1 - a.rem / a.tot) * 100))) : null;
    const wGauge = (typeof waterGaugeHtml === "function" && u && u.waterCap > 0) ? waterGaugeHtml(u) : "";
    return `<div class="act-cell">
      <div class="act-txt" style="color:${a.col}">${a.ic} ${esc(a.txt)}${a.nSteps > 1 ? ` <small class="act-step">étape ${a.step}/${a.nSteps}</small>` : ""}</div>
      ${a.rem != null ? `<div class="act-time"><span>${a.lbl} <b>${fmt(a.rem)}</b>${gameMin(a.rem)}${dist ? " · " + dist : ""}</span></div>` : `<div class="act-time"><span>${esc(a.sub || "durée indéterminée")}</span></div>`}
      ${pct != null ? `<div class="act-bar"><i style="width:${pct}%;background:${a.col}"></i></div>` : ""}
      ${wGauge}
    </div>`;
  };
  window.unitActivityText = function(u){
    const a = unitActivity(u);
    if (!a) return "";
    return a.txt + (a.rem != null ? " (" + fmt(a.rem) + ")" : "");
  };

  const css = document.createElement("style");
  css.textContent = `
    .act-cell{display:flex;flex-direction:column;gap:2px;min-width:170px}
    .act-txt{font-weight:600;font-size:12px;line-height:1.25}
    .act-step{color:var(--mut);font-weight:400;font-size:10px}
    .act-time{font-size:11px;color:#cbd5e1}
    .act-game{color:var(--mut);font-size:10px}
    .act-bar{height:4px;border-radius:2px;background:#1e293b;overflow:hidden;margin-top:2px}
    .act-bar i{display:block;height:100%;border-radius:2px;transition:width .8s linear}
  `;
  document.head.appendChild(css);
})();
