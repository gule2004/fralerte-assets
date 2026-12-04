// =========================================================================
// ÉCONOMIE (€), BOUTIQUE VÉHICULES / REMORQUES & BANDEAU HUD (v2.18)
// Inspiré d'Alertes Spéciales (version claire et sans surcharge) :
//  - Gains automatiques en € sur chaque intervention, catastrophe, enquête,
//    écrou prison, transfert inter-prison, maîtrise d'émeute et défi de garde.
//  - Achat de nouveaux véhicules spécialisés (Drone, Canadair, Dash-8, HBE,
//    Robot Colossus, BEA, CMIC, VPL, Bus PMA, BAC, ERIS, TP Pénitentiaire),
//    de remorques/cellules (MPR, rVEN, EMB, CeEMUL, CeRCH, CeSD, CeNOVI,
//    CeREV, rSSE) et de renforts classiques, affectés à une caserne au choix.
//  - Revente intelligente : 100 % remboursé si 0 mission effectuée, 50 % sinon.
//  - Bandeau de bord opérationnel inspiré d'Alertes Spéciales (téléphone,
//    grade/XP, trésorerie €, bouton SGA clignotant, raccourcis Boutique & Prisons).
// =========================================================================
(function(){
  const STARTING_BUDGET_EUR = 25000;
  const CUSTOM_UNIT_ID_BASE = 100000;

  const SHOP_CATALOG = [
    // --- ✈️ SÉCURITÉ CIVILE, AÉRIENS & SPÉCIAUX (Alertes Spéciales) ---
    { t: "DRONE",    group: "speciaux", cat: "fire",     price: 12000, tag: "Véhicule Drone · Thermique", badge: "🛸", desc: "Véhicule de commandement télépilote (route) déployant un drone thermique en vol sur place : localisation rapide sur feux, disparitions, décombres et crises." },
    { t: "ABE",      group: "speciaux", cat: "fire",     price: 54000, tag: "Avion 3 100 L · AT-802",   badge: "✈️", desc: "Avion Bombardier d'Eau léger Air Tractor AT-802 : largages rapides sur départs de feux de forêt." },
    { t: "CANADAIR", group: "speciaux", cat: "fire",     price: 65000, tag: "Avion 6 000 L · CL-415",   badge: "✈️", desc: "Canadair CL-415 Sécurité Civile : attaque aérienne massive des feux de forêt et méga-feux." },
    { t: "DASH",     group: "speciaux", cat: "fire",     price: 85000, tag: "Avion 10 000 L Retardant", badge: "✈️", desc: "Dash-8 Q400MR Sécurité Civile : largage haute capacité de produit retardant anti-propagation." },
    { t: "HBE",      group: "speciaux", cat: "fire",     price: 48000, tag: "Hélico Bombardier",        badge: "🚁", desc: "Hélicoptère Bombardier d'Eau (Bambi Bucket) : largages précis sur feux de forêt et zones escarpées." },
    { t: "DRAGON",   group: "speciaux", cat: "fire",     price: 95000, tag: "Hélico Sécurité Civile",   badge: "🚁", desc: "Hélicoptère Dragon Sécurité Civile (260 km/h) : hélitreuillage, mer, falaises et évacuations UA." },
    { t: "TRACTO",   group: "speciaux", cat: "fire",     price: 29000, tag: "Sécurité Civile · Génie",  badge: "🚜", desc: "Tracto-niveleur Sécurité Civile : ouverture de pistes forestières et création de layons pare-feu." },
    { t: "UFR",      group: "speciaux", cat: "fire",     price: 34000, tag: "Sécurité Civile · Retard.",badge: "🧪", desc: "Unité de Fabrication de Retardant Sécurité Civile : ravitaillement en retardant des engins FDF." },
    { t: "VDIP",     group: "speciaux", cat: "fire",     price: 32000, tag: "Sécurité Civile · NRBC",   badge: "☣️", desc: "Véhicule Détection, Identification & Prélèvement Sécurité Civile : analyse agents NRBC." },
    { t: "VTMR",     group: "speciaux", cat: "fire",     price: 24000, tag: "Sécurité Civile · Log.",   badge: "🚚", desc: "Véhicule Transport Marchandises & Ravitaillement Sécurité Civile : soutien logistique de crise." },
    { t: "DEMIN",    group: "speciaux", cat: "security", price: 30000, tag: "DEMI · Déminage NEDEX",    badge: "💣", desc: "Démineurs Sécurité Civile (DEMI) : neutralisation de colis suspects et munitions de guerre." },
    { t: "ROBOT_SP", group: "speciaux", cat: "fire",     price: 28000, tag: "Extinction Robot",         badge: "🤖", desc: "Robot chenillé Colossus (canon 2 500 L/min) pour feux d'immeubles, tunnels, entrepôts et SEVESO." },
    { t: "VIM",      group: "speciaux", cat: "fire",     price: 46000, tag: "SSLIA Aéroport 6x6",       badge: "✈️", desc: "Véhicule d'Intervention Mousse lourd SSLIA 6x6 : crash aéronef et grands feux d'hydrocarbures." },
    { t: "VIML",     group: "speciaux", cat: "fire",     price: 34000, tag: "SSLIA Mousse Léger",       badge: "✈️", desc: "Véhicule d'Intervention Mousse Léger SSLIA 4x4 : attaque rapide sur pistes et accidents aériens." },
    { t: "MAH",      group: "speciaux", cat: "fire",     price: 38000, tag: "SSLIA Accès Hauteur",      badge: "🪜", desc: "Moyen d'Accès en Hauteur SSLIA : rampe d'évacuation rapide des passagers d'aéronefs." },
    { t: "VLCM",     group: "speciaux", cat: "fire",     price: 18000, tag: "SSLIA Chef Manœuvre",      badge: "✈️", desc: "Véhicule de Liaison Chef de Manœuvre SSLIA : commandement des opérations aéroportuaires." },
    { t: "BEA",      group: "speciaux", cat: "fire",     price: 38000, tag: "Grande Hauteur 32m",       badge: "🏗️", desc: "Bras Élévateur Articulé 32 m : sauvetages complexes en hauteur et attaque de toiture." },
    { t: "CMIC",     group: "speciaux", cat: "fire",     price: 36000, tag: "Chimique / NRBC",          badge: "☣️", desc: "Cellule Mobile d'Intervention Chimique : fuites toxiques, gaz dangereux, SEVESO et alertes NRBC." },
    { t: "VPL",      group: "speciaux", cat: "fire",     price: 22000, tag: "Plongeurs / BRS",          badge: "🚤", desc: "Véhicule Plongeurs & Embarcation Légère pour noyades, crues et inondations majeures." },
    { t: "PMA_BUS",  group: "speciaux", cat: "health",   price: 45000, tag: "EVASAN / PMA Mobile",      badge: "🚌", desc: "Bus médicalisé de transport collectif & examen PMA pour accidents de bus, Plan Blanc et NOVI." },
    { t: "BAC",      group: "speciaux", cat: "security", price: 20000, tag: "Police Rapide",            badge: "⚡", desc: "Brigade Anti-Criminalité : intervention ultra-rapide sur individus armés, violences et flagrants délits." },
    { t: "ERIS",     group: "speciaux", cat: "security", price: 32000, tag: "Anti-Émeute Prison",       badge: "🛡️", desc: "Unité d'élite de l'Administration Pénitentiaire : maîtrise les émeutes en prison et sécurise la Haute Sécurité." },
    { t: "TP_PEN",   group: "speciaux", cat: "security", price: 18000, tag: "Pénitentiaire",            badge: "⛓️", desc: "Fourgon cellulaire blindé dédié aux transfèrements Tribunal ➔ Prison et transferts inter-prisons." },
    { t: "SNSM",         group: "speciaux", cat: "fire",     price: 36000, tag: "Sauvetage en Mer",         badge: "🛟", desc: "Canot Tous Temps / Vedette SNSM : sauvetage au large, navire en détresse et remorquage maritime.", coastalOnly: true },
    { t: "GMAR",         group: "speciaux", cat: "security", price: 38000, tag: "Gendarmerie Maritime",     badge: "⚓", desc: "Vedette côtière Gendarmerie Maritime : police des pêches, pollution maritime et interception en mer.", coastalOnly: true },
    { t: "POLMAR",       group: "speciaux", cat: "fire",     price: 42000, tag: "Anti-Pollution & NRBC Mer",badge: "🛢️", desc: "Navire POLMAR : barrages flottants, écrémage hydrocarbures et caractérisation chimique/NRBC en mer, lac ou rivière." },
    { t: "BATEAU_POMPE", group: "speciaux", cat: "fire",     price: 44000, tag: "Bateau-Pompe Incendie",    badge: "🚤", desc: "Bateau-Pompe SDIS : canons eau/mousse très haut débit sur feux de navire, ports et épuisement voies d'eau." },
    { t: "BLS",          group: "speciaux", cat: "fire",     price: 24000, tag: "Semi-Rigide SAV Lacs",     badge: "🛟", desc: "Bateau Léger de Sauvetage (BLS) : embarcation rapide plongeurs SAV pour lacs, rivières, canaux et littoral." },
    { t: "VSM",          group: "speciaux", cat: "health",   price: 40000, tag: "Vedette SMUR Médicalisée", badge: "🩺", desc: "Vedette Sanitaire Médicalisée SAMU/SMUR : médicalisation d'urgence et évacuation sur mer, lac ou fleuve." },
    { t: "BFL",          group: "speciaux", cat: "security", price: 34000, tag: "Brigade Fluviale FDO",     badge: "⚓", desc: "Vedette Brigade Fluviale / Nautique FDO : contrôle des lacs, rivières, jet-skis, pêche illégale et police de l'eau." },
    { t: "ABEILLE",      group: "speciaux", cat: "fire",     price: 78000, tag: "Remorqueur Haute Mer",     badge: "🚢", desc: "Remorqueur d'Assistance & Sauvetage Haute Mer (Abeille) : remorquage navires, incendie lourd mer et assistance maritime.", coastalOnly: true },
    { t: "JET_SKI_SAUV", group: "speciaux", cat: "fire",     price: 15000, tag: "Jet-Ski Côtière 300m",     badge: "🌊", desc: "Jet-Ski de Sauvetage Côtière : interventions ultra-rapides dans les vagues et zone des 300 m.", coastalOnly: true },
    { t: "AEROGLISSEUR", group: "speciaux", cat: "fire",     price: 52000, tag: "Aéroglisseur Amphibie",    badge: "🌬️", desc: "Aéroglisseur de Secours : franchissement vasières, estrans à marée basse, glaces et zones inondées." },
    { t: "CAIMAN_MN",    group: "speciaux", cat: "fire",     price: 110000, tag: "Hélico NH90 Marine Nat.", badge: "🚁", desc: "Hélicoptère Caïman NH90 Marine Nationale : hélitreuillage hauturier lourd par gros temps.", coastalOnly: true },
    { t: "AVION_RECON",  group: "speciaux", cat: "fire",     price: 92000, tag: "Avion Surmar · Patrouille",badge: "✈️", desc: "Avion Reconnaissance Maritime Surmar : repérage longue portée des naufragés et pollutions en haute mer.", coastalOnly: true },

    // --- 🚛 TOUTES LES REMORQUES & CELLULES (100 % Wiki Alertes Spéciales) ---
    { t: "MPR",       group: "remorques", cat: "fire",     price: 11000, tag: "Remorque · 2 000 L/min", badge: "🚛", desc: "Moto-Pompe Remorquable (MPR) : pompage inondations lourdes, parkings noyés et alimentation incendie." },
    { t: "EMB",       group: "remorques", cat: "fire",     price: 12000, tag: "Remorque Barque",        badge: "🚤", desc: "Remorque Embarcation motorisée (EMB) : évacuation et secours en zones inondées et rivières." },
    { t: "R_VEN",     group: "remorques", cat: "fire",     price: 13000, tag: "rVEN · Ventilateur",     badge: "💨", desc: "Remorque Ventilateur Grand Débit (rVEN) : désenfumage puissant des immeubles, parkings et tunnels." },
    { t: "DEV_BAL",   group: "remorques", cat: "fire",     price: 9500,  tag: "Dévidoir Balisage",      badge: "🚧", desc: "Dévidoir de Balisage (DEV BAL) : permet jusqu'à 10 balisages routiers consécutifs sur accidents." },
    { t: "R_SR",      group: "remorques", cat: "fire",     price: 14000, tag: "rSR · Secours Routier",  badge: "🔧", desc: "Remorque Secours Routier (rSR) : renfort coussins de levage, étais et désincarcération." },
    { t: "R_LC",      group: "remorques", cat: "fire",     price: 16000, tag: "rLC · Canon 4 000 L/m",  badge: "🔥", desc: "Remorque Lance-Canon Grande Puissance (rLC) : attaque mousse/eau massive sur feux industriels." },
    { t: "R_ATELIER", group: "remorques", cat: "fire",     price: 13500, tag: "rATELIER · Technique",   badge: "🛠️", desc: "Remorque Atelier (rATELIER) : outillage lourd, groupes électrogènes et maintenance engins." },
    { t: "REX",       group: "remorques", cat: "fire",     price: 26000, tag: "REX · Robot Extincteur", badge: "🤖", desc: "Robot Extincteur Remorquable (REX) : robot téléopéré tracté pour feux à haut risque thermique." },
    { t: "R_SAT",     group: "remorques", cat: "fire",     price: 15000, tag: "rSAT · Satellite",       badge: "📡", desc: "Remorque Satellite (rSAT) : couverture radio/données satellite en zone sans réseau." },
    { t: "ULS",       group: "remorques", cat: "fire",     price: 17000, tag: "ULS · Buggy Montagne",   badge: "🏔️", desc: "Unité Légère de Secours (ULS) sur remorque : buggy tout-terrain pour hors-piste et haute montagne." },
    { t: "LORRY",     group: "remorques", cat: "fire",     price: 18500, tag: "Lorry Ferroviaire",      badge: "🚆", desc: "Lorry Ferroviaire SDIS : acheminement matériel et sauveteurs directement sur les voies ferrées." },
    { t: "CE_CI",     group: "remorques", cat: "fire",     price: 18000, tag: "CeCI · Citerne 10 000L", badge: "💧", desc: "Cellule Citerne Incendie (CeCI) : réserve d'eau amovible 10 000 L en zone sans hydrant." },
    { t: "CE_COGEFFO",group: "remorques", cat: "fire",     price: 19500, tag: "CeCOGEFFO · FDF",        badge: "🌲", desc: "Cellule Commando Génie Feux de Forêts : matériel de forestage, abattage et brûlage dirigé." },
    { t: "CE_DEV",    group: "remorques", cat: "fire",     price: 17500, tag: "CeDEV · 2 000 m Tuyaux", badge: "🚒", desc: "Cellule Dévidoir Grande Longueur (CeDEV) : établissement hydraulique sur 2 000 m." },
    { t: "CE_ELD",    group: "remorques", cat: "fire",     price: 21000, tag: "CeELD · ARI Longue Dur.",badge: "🫁", desc: "Cellule Exploration Longue Durée (CeELD) : ARI circuit fermé pour tunnels et grands sous-sols." },
    { t: "CE_EMB",    group: "remorques", cat: "fire",     price: 19000, tag: "CeEMB · Multi-Barques",  badge: "🚤", desc: "Cellule Embarcations (CeEMB) : lot multi-barques pour crues centennales et inondations." },
    { t: "CE_EMUL",   group: "remorques", cat: "fire",     price: 19000, tag: "CeEMUL · Mousse",        badge: "🫧", desc: "Cellule Émulseur (CeEMUL) : extinction mousse sur feux d'hydrocarbures, entrepôts et SEVESO." },
    { t: "CE_LOG",    group: "remorques", cat: "fire",     price: 15500, tag: "CeLOG · Logistique",     badge: "📦", desc: "Cellule Logistique (CeLOG) : ravitaillement, tentes chauffées et soutien longue durée." },
    { t: "CE_LP",     group: "remorques", cat: "fire",     price: 20500, tag: "CeLP · Anti-Pollution",  badge: "🛢️", desc: "Cellule Anti-Pollution (CeLP) : barrages flottants et récupération d'hydrocarbures." },
    { t: "CE_NOVI",   group: "remorques", cat: "fire",     price: 22000, tag: "CeNOVI · PMA / Triage",  badge: "⛺", desc: "Cellule Nombreuses Victimes (CeNOVI) : tentes PMA gonflables, brancards et oxygène de masse." },
    { t: "CE_PC",     group: "remorques", cat: "fire",     price: 23000, tag: "CePC · Commandement",    badge: "📡", desc: "Cellule Poste de Commandement (CePC) : salle de crise mobile et transmissions COD." },
    { t: "CE_RAD",    group: "remorques", cat: "fire",     price: 26000, tag: "CeRAD · Radiologique",   badge: "☢️", desc: "Cellule Risques Radiologiques (CeRAD) : détection gamma/alpha, zonage et décontamination." },
    { t: "CE_RCH",    group: "remorques", cat: "fire",     price: 24000, tag: "CeRCH · Chimique NRBC",  badge: "☣️", desc: "Cellule Risques Chimiques (CeRCH) : détection toxique, colmatage et décontamination NRBC." },
    { t: "CE_REV",    group: "remorques", cat: "fire",     price: 15000, tag: "CeREV · Éclairage/ARI",  badge: "💡", desc: "Cellule Éclairage & ARI (CeREV) : mâts d'éclairage chantier nuit et recharge air respirable." },
    { t: "CE_SD",     group: "remorques", cat: "fire",     price: 25000, tag: "CeSD · USAR Décombres",  badge: "🧱", desc: "Cellule Sauvetage-Déblaiement (CeSD) : étaiement, découpe béton et recherche sous décombres." },
    { t: "CE_SR",     group: "remorques", cat: "fire",     price: 22500, tag: "CeSR · SR Lourd PL",     badge: "🔧", desc: "Cellule Secours Routier Lourd (CeSR) : levage et désincarcération poids lourds, cars et trains." },
    { t: "R_SSE",     group: "remorques", cat: "health",   price: 20000, tag: "rSSE · Remorque SAMU",   badge: "🏥", desc: "Remorque Situation Sanitaire Exceptionnelle SAMU (rSSE) : lots médicaux PSM & Plan Blanc." },
    { t: "R_BP",      group: "remorques", cat: "security", price: 14800, tag: "rBP · Barre-Pont CRS",   badge: "🚧", desc: "Remorque Barre-Pont (rBP) : déploie des barrières anti-émeute pour bloquer une rue." },
    { t: "TT_GN",     group: "remorques", cat: "security", price: 6500,  tag: "TT GN · Vélo Gend.",     badge: "🚲", desc: "Terminal Transportable Vélo Gendarmerie (TT_GN) : patrouille haute mobilité hors axe." },
    { t: "TT_PN",     group: "remorques", cat: "security", price: 6500,  tag: "TT PN · Vélo Police",    badge: "🚲", desc: "Terminal Transportable Vélo Police Nationale (TT_PN) : patrouille urbaine et parcs." },
    { t: "VQUAD_GN",  group: "remorques", cat: "security", price: 12500, tag: "VQUAD GN · PGHM",        badge: "🏍️", desc: "Quad Gendarmerie Nationale (VQUAD_GN) : secours montagne et pistes PGHM." },
    { t: "VQUAD_PN",  group: "remorques", cat: "security", price: 12500, tag: "VQUAD PN · CRS Mont.",   badge: "🏍️", desc: "Quad Police Nationale (VQUAD_PN) : secours montagne et sentiers CRS Montagne." },

    // --- 🚒 INCENDIES & SECOURS SDIS (100 % Wiki Alertes Spéciales) ---
    { t: "VSAV",     group: "fire", cat: "fire", price: 14000, tag: "Secours Victimes",         badge: "🚒", desc: "Véhicule de Secours et d'Assistance aux Victimes : colonne vertébrale du secours d'urgence." },
    { t: "VSAVHR",   group: "fire", cat: "fire", price: 18000, tag: "VSAV 4x4 Hors-Route",      badge: "🚒", desc: "VSAV 4x4 Hors-Route : extraction de victimes sur plages, forêts et terrains escarpés." },
    { t: "PSE",      group: "fire", cat: "fire", price: 24000, tag: "Mixte Feu + VSAV (BSPP)",  badge: "🚒", desc: "Premier Secours Évacuation BSPP : combine cellule ambulance VSAV et pompe incendie." },
    { t: "VLI",      group: "fire", cat: "fire", price: 16500, tag: "Infirmier SSSM",           badge: "🩺", desc: "Véhicule Léger Infirmier : soins infirmiers d'urgence et protocoles avant arrivée SMUR." },
    { t: "VRM",      group: "fire", cat: "fire", price: 21000, tag: "Radio Médicalisé SSSM",    badge: "🩺", desc: "Véhicule Radio Médicalisé (VRM) : médecin sapeur-pompier stabilisant les détresses vitales." },
    { t: "VNOVI",    group: "fire", cat: "fire", price: 27000, tag: "V-NOVI · Plan NOVI",       badge: "🏥", desc: "Véhicule Nombreuses Victimes (V-NOVI) : triage collectif et oxygénothérapie de masse SDIS." },
    { t: "VSI",      group: "fire", cat: "fire", price: 14500, tag: "Soutien Intervenants",     badge: "🚑", desc: "Véhicule de Soutien aux Intervenants (VSI) : ravitaillement et repos des équipages sur site." },
    { t: "FPT",      group: "fire", cat: "fire", price: 22000, tag: "Fourgon Pompe-Tonne",      badge: "🚒", desc: "Fourgon Pompe-Tonne standard (3 000 L) : polyvalent pour tous les incendies urbains." },
    { t: "FPTL",     group: "fire", cat: "fire", price: 18500, tag: "Fourgon Pompe Léger",      badge: "🚒", desc: "Fourgon Pompe-Tonne Léger : compact et rapide pour centres anciens et accès étroits." },
    { t: "FPTGP",    group: "fire", cat: "fire", price: 32000, tag: "Grande Puissance",         badge: "🚒", desc: "Fourgon Pompe-Tonne Grande Puissance : pompe haut débit pour feux d'entrepôts et usines." },
    { t: "FPTSR",    group: "fire", cat: "fire", price: 26000, tag: "Incendie & Désincarc.",    badge: "🚒", desc: "Fourgon Pompe-Tonne Secours Routier : lutte incendie + désincarcération (cisailles/écarteurs)." },
    { t: "FPTSR_RR", group: "fire", cat: "fire", price: 34000, tag: "Rail-Route Ferroviaire",   badge: "🚆", desc: "FPTSR Rail-Route (FPTSR-RR) : essieux ferroviaires pour interventions sur voies ferrées et tunnels." },
    { t: "VPI",      group: "fire", cat: "fire", price: 14500, tag: "1ère Intervention",        badge: "🚒", desc: "Véhicule de Première Intervention : petit engin pompe agile pour feux naissants." },
    { t: "CCRL",     group: "fire", cat: "fire", price: 17500, tag: "Rural Léger",              badge: "🚒", desc: "Camion-Citerne Rural Léger : poste avancé rapide pour attaquer tout type de feu rural." },
    { t: "CCRM",     group: "fire", cat: "fire", price: 22500, tag: "Rural Moyen 4x4",          badge: "🚒", desc: "Camion-Citerne Rural Moyen : polyvalent feu urbain et feu de végétation." },
    { t: "CCRMSR",   group: "fire", cat: "fire", price: 27500, tag: "Rural + Secours Routier",  badge: "🚒", desc: "Camion-Citerne Rural Moyen Secours Routier : feu urbain/forêt + désincarcération isolée." },
    { t: "CCF",      group: "fire", cat: "fire", price: 20000, tag: "Feux de Forêt 4x4",        badge: "🌲", desc: "Camion-Citerne Feux de Forêts 4x4 : lutte contre les feux d'espaces naturels." },
    { t: "CCFL",     group: "fire", cat: "fire", price: 17000, tag: "FDF Léger 2 000 L",        badge: "🌲", desc: "Camion-Citerne Feux de Forêts Léger (CCFL) : accès rapides pistes étroites et épuisements." },
    { t: "CCFM",     group: "fire", cat: "fire", price: 21500, tag: "FDF Moyen 4 000 L",        badge: "🌲", desc: "Camion-Citerne Feux de Forêts Moyen (CCFM) : engin emblématique d'attaque des feux de forêt." },
    { t: "CCFP",     group: "fire", cat: "fire", price: 28000, tag: "FDF Pénétrant Blindé",     badge: "🌲", desc: "Camion-Citerne Feux de Forêts Pénétrant (CCFP) : franchissement extrême au cœur des massifs." },
    { t: "CCFS",     group: "fire", cat: "fire", price: 30000, tag: "CCFS 8000 · Porteur",      badge: "🌲", desc: "Camion-Citerne Feux de Forêts Super 8 000 L : ravitaillement et attaque massive FDF." },
    { t: "CCFS13",   group: "fire", cat: "fire", price: 38000, tag: "CCFS 13000 · 6x6",         badge: "🌲", desc: "Camion-Citerne Feux de Forêts Super 13 000 L 6x6 : porteur d'eau géant sur méga-feux." },
    { t: "CCFU",     group: "fire", cat: "fire", price: 23500, tag: "FDF Urbain Mixte",         badge: "🚒", desc: "Camion-Citerne Feux de Forêts Urbain (CCFU) : mixte feux de végétation et feux urbains." },
    { t: "CCI",      group: "fire", cat: "fire", price: 31000, tag: "Citerne Incendie 12 000L", badge: "💧", desc: "Camion-Citerne Incendie : alimentation hydraulique massive pour feux industriels." },
    { t: "CCGC",     group: "fire", cat: "fire", price: 35000, tag: "Grande Capacité 14 000L",  badge: "💧", desc: "Camion-Citerne Grande Capacité 14 000 L : réserve d'eau mobile sur zones sans borne." },
    { t: "FMOGP",    group: "fire", cat: "fire", price: 36000, tag: "Fourgon Mousse GP",        badge: "🫧", desc: "Fourgon Mousse Grande Puissance : feux d'hydrocarbures, entrepôts et sites SEVESO." },
    { t: "CDHR",     group: "fire", cat: "fire", price: 24000, tag: "Dévidoir Hors-Route",      badge: "🚒", desc: "Camion Dévidoir Hors-Route : déploiement de 2 000 m de tuyaux en terrains difficiles." },
    { t: "DA",       group: "fire", cat: "fire", price: 25500, tag: "Dévidoir Automobile 4km",  badge: "🚒", desc: "Dévidoir Automobile (DA) : alimentation hydraulique longue distance jusqu'à 4 km avec MPR." },
    { t: "FDGP",     group: "fire", cat: "fire", price: 33000, tag: "Fourgon Dévidoir GP",      badge: "🚒", desc: "Fourgon Dévidoir Grande Puissance (FDGP) : pompe haut débit autonome + 2 000 m de tuyaux." },
    { t: "COGEFFO",  group: "fire", cat: "fire", price: 24500, tag: "Commando Génie FDF",       badge: "🌲", desc: "Commando Génie Feux de Forêts : abattage, débroussaillage et création de pare-feu." },
    { t: "VFT",      group: "fire", cat: "fire", price: 21000, tag: "Véhicule Feu Tactique",    badge: "🔥", desc: "Véhicule Feu Tactique : allumage de contre-feux maîtrisés devant un front d'incendie." },
    { t: "EPA",      group: "fire", cat: "fire", price: 32000, tag: "Grande Échelle 30m",       badge: "🪜", desc: "Échelle Pivotante Automatique 30 m : sauvetages en façade et attaque de toitures." },
    { t: "VSR",      group: "fire", cat: "fire", price: 22000, tag: "Secours Routier",          badge: "🔧", desc: "Véhicule de Secours Routier : désincarcération, calage et éclairage sur accidents graves." },
    { t: "VSRL",     group: "fire", cat: "fire", price: 18500, tag: "SR Léger Rapide",          badge: "🔧", desc: "Véhicule de Secours Routier Léger (VSRL) : désincarcération agile et balisage rapide." },
    { t: "VSRS",     group: "fire", cat: "fire", price: 29500, tag: "SR Super PL / Car",        badge: "🔧", desc: "Véhicule de Secours Routier Super (VSRS) : vérins lourds et treuil pour poids lourds et cars." },
    { t: "FSD",      group: "fire", cat: "fire", price: 31000, tag: "Sauvetage-Déblaiement",    badge: "🧱", desc: "Fourgon Sauvetage-Déblaiement USAR : étaiement, découpe béton et effondrements." },
    { t: "VTU",      group: "fire", cat: "fire", price: 11500, tag: "Véhicule Tout Usage",      badge: "🛠️", desc: "Véhicule Tout Usage : bâchage, épuisement, tronçonnage et opérations diverses." },
    { t: "VTUBAL",   group: "fire", cat: "fire", price: 13500, tag: "VTU Balisage",             badge: "🚧", desc: "VTU Balisage & Signalisation : sécurisation d'urgence sur autoroutes et voies rapides." },
    { t: "VBAL",     group: "fire", cat: "fire", price: 15500, tag: "Balisage Lourd",           badge: "🚧", desc: "Véhicule de Balisage SDIS (VBAL) : flèche lumineuse et sécurisation lourde d'accidents." },
    { t: "VARE",     group: "fire", cat: "fire", price: 20000, tag: "ARI & Éclairage",          badge: "💡", desc: "Véhicule Assistance Respiratoire & Éclairage : recharge ARI, ventilation et projecteurs." },
    { t: "VELD",     group: "fire", cat: "fire", price: 23000, tag: "Exploration Longue Dur.",  badge: "🫁", desc: "Véhicule d'Exploration Longue Durée : reconnaissance en tunnels/parkings sous ARI circuit fermé." },
    { t: "VIRT",     group: "fire", cat: "fire", price: 25000, tag: "Risques Technologiques",   badge: "☣️", desc: "Véhicule Intervention Risques Technologiques : reconnaissance chimique et radiologique." },
    { t: "CYNO",     group: "fire", cat: "fire", price: 15000, tag: "Maître-chien SDIS",        badge: "🐕", desc: "Équipe cynotechnique SDIS : recherche de personnes disparues et victimes sous décombres." },
    { t: "VEC",      group: "fire", cat: "fire", price: 16000, tag: "Équipe Cynotechnique",     badge: "🐕", desc: "Véhicule Équipe Cynotechnique (VEC) : transport maîtres-chiens recherche et sauvetage." },
    { t: "GRIMP",    group: "fire", cat: "fire", price: 22000, tag: "Milieu Périlleux",         badge: "🧗", desc: "Équipe GRIMP cordistes : sauvetages en falaises, puits, grues et grandes hauteurs." },
    { t: "VIMP",     group: "fire", cat: "fire", price: 23000, tag: "Intervention Milieu Pér.", badge: "🧗", desc: "Véhicule d'Intervention en Milieu Périlleux (VIMP) : ateliers cordes et évacuations complexes." },
    { t: "SAV",      group: "fire", cat: "fire", price: 19000, tag: "Sauvetage Aquatique",      badge: "🤿", desc: "Véhicule Sauvetage Aquatique & Plongeurs : recherches et secours sur rivières et lacs." },
    { t: "VSN",      group: "fire", cat: "fire", price: 20500, tag: "Secours Nautiques",        badge: "🚤", desc: "Véhicule de Secours Nautiques (VSN) : traction embarcations et sauveteurs aquatiques." },
    { t: "VRAN",     group: "fire", cat: "fire", price: 14500, tag: "Risques Animaliers",       badge: "🐾", desc: "Véhicule Risques Animaliers (VRAN) : capture d'animaux dangereux et bétail sur route." },
    { t: "VLRV",     group: "fire", cat: "fire", price: 16500, tag: "Radio Vétérinaire",        badge: "🐾", desc: "Véhicule Léger Radio Vétérinaire (VLRV) : soins vétérinaires d'urgence et télé-anesthésie." },
    { t: "VL",       group: "fire", cat: "fire", price: 11000, tag: "VL Commandement",          badge: "📡", desc: "Véhicule de Liaison SDIS : reconnaissance rapide et commandement de premier niveau." },
    { t: "VLCG",     group: "fire", cat: "fire", price: 13500, tag: "Chef de Groupe",           badge: "📡", desc: "Véhicule de Liaison Chef de Groupe (VLCG) : direction tactique d'un groupe d'engins." },
    { t: "VLCC",     group: "fire", cat: "fire", price: 17000, tag: "Chef de Colonne",          badge: "📡", desc: "Véhicule de Liaison Chef de Colonne (VLCC) : commandement de colonne sur crises majeures." },
    { t: "VLTT_SP",  group: "fire", cat: "fire", price: 13500, tag: "VLTT 4x4 SDIS",            badge: "🚙", desc: "Véhicule de Liaison Tout-Terrain SDIS : 4x4 reconnaissance pistes et renfort équipage." },
    { t: "VPC",      group: "fire", cat: "fire", price: 26000, tag: "Poste Commandement",       badge: "📡", desc: "Véhicule Poste de Commandement : coordination interservices sur sinistres d'ampleur." },
    { t: "VSAT",     group: "fire", cat: "fire", price: 21500, tag: "Satellite Télécom",        badge: "🛰️", desc: "Véhicule Satellite (VSAT) : liaison satellite de commandement en zone sans réseau." },
    { t: "VPCE",     group: "fire", cat: "fire", price: 21000, tag: "Porte-Cellule Ampliroll",  badge: "🚛", desc: "Véhicule Porte-Cellule (VPCE) : transport et dépose des berces/cellules spécialisées." },
    { t: "VPCEG",    group: "fire", cat: "fire", price: 27000, tag: "Porte-Cellule Grue",       badge: "🏗️", desc: "Véhicule Porte-Cellule Grue (VPCEG) : bras ampliroll + grue hydraulique de manutention." },
    { t: "CLOG",     group: "fire", cat: "fire", price: 21000, tag: "Camion Logistique",        badge: "📦", desc: "Camion Logistique (CLOG) : réapprovisionnement lourd en matériel sur grands sinistres." },
    { t: "VLOG",     group: "fire", cat: "fire", price: 14500, tag: "Véhicule Logistique",      badge: "📦", desc: "Véhicule Logistique (VLOG) : livraison rapide de matériel, tuyaux et consommables." },
    { t: "VTP",      group: "fire", cat: "fire", price: 12500, tag: "Transport Personnel",      badge: "🚐", desc: "Véhicule Transport de Personnel (VTP) : relève des équipages sur longues opérations." },
    { t: "VAT",      group: "fire", cat: "fire", price: 15000, tag: "Assistance Atelier",       badge: "🛠️", desc: "Véhicule d'Assistance Technique (VAT) : dépannage et maintenance des engins sur zone." },
    { t: "VSAV_BARI", group: "fire", cat: "fire", price: 21000, tag: "VSAV Bariatrique 320kg",  badge: "🚑", desc: "VSAV Bariatrique SDIS : cellule renforcée et brancard motorisé pour relevage et transport lourd." },
    { t: "VEX",      group: "fire", cat: "fire", price: 34000, tag: "Exhaure 6 000 L/min",      badge: "🌊", desc: "Véhicule d'Exhaure Grande Capacité : pompage massif des crues, parkings et tunnels inondés." },
    { t: "VCH",      group: "fire", cat: "fire", price: 36000, tag: "Chenillé Neige / Marais",  badge: "🚜", desc: "Véhicule Chenillé Tout-Terrain : secours en forte neige, tourbières et zones impraticables." },
    { t: "EPA_42",   group: "fire", cat: "fire", price: 46000, tag: "Grande Échelle IGH 42m",   badge: "🪜", desc: "Échelle Pivotante Automatique 42 m : sauvetage et attaque incendie sur Immeubles de Grande Hauteur." },
    { t: "PCC_FDF",  group: "fire", cat: "fire", price: 35000, tag: "PC Colonne Feux Forêts",   badge: "📡", desc: "Poste de Commandement de Colonne FDF : direction tactique de colonnes sur méga-feux." },
    { t: "VPRO",     group: "fire", cat: "fire", price: 16500, tag: "Protection & Bâchage",     badge: "🛡️", desc: "Véhicule de Protection SDIS : bâchage toitures sinistrées, préservation des biens et épuisement." },
    { t: "PELLE_SD", group: "fire", cat: "fire", price: 39000, tag: "Pelleteuse USAR Déblai",   badge: "🚜", desc: "Pelleteuse Sauvetage-Déblaiement USAR : dégagement de gravats, talus et éboulements lourds." },
    { t: "VCOM",     group: "fire", cat: "fire", price: 24500, tag: "Transmissions Radio SDIS", badge: "📡", desc: "Véhicule Transmissions Tactiques : mât relais radio ANTARÈS en zone blanche ou catastrophe." },
    { t: "VMA",      group: "fire", cat: "fire", price: 64000, tag: "Panther 12 000 L SSLIA",   badge: "🛫", desc: "Véhicule Mousse Aéroportuaire lourd Panther 6x6 : 12 000 L eau/mousse sur crashs et feux hydrocarbures." },
    { t: "CHENILLETTE", group: "fire", cat: "fire", price: 38000, tag: "Chenillette Neige/Aval.",badge: "❄️", desc: "Chenillette Haute Montagne SDIS : secours sur avalanches, congères épaisses et routes coupées." },
    { t: "EPC",      group: "fire", cat: "fire", price: 36000, tag: "Échelle Combinée 32m",    badge: "🪜", desc: "Échelle Pivotante Combinée 32 m à nacelle articulée : sauvetage complexe en façade et toitures." },
    { t: "V_POMP_GD", group: "fire", cat: "fire", price: 44000, tag: "Pompe Grand Débit 10k",  badge: "🌊", desc: "Camion Moto-Pompe Grand Débit 10 000 L/min : pompage massif inondations et alimentation colonnes." },
    { t: "BERCE_CARB", group: "fire", cat: "fire", price: 29000, tag: "Avitailleur Carburant",  badge: "⛽", desc: "Berce Carburant de Crise : ravitaille groupes électrogènes, pompes et colonnes FDF longue durée." },

    // --- 🚑 URGENCES MÉDICALES SAMU & TRANSPORTS SANITAIRES PRIVÉS (100 % Wiki) ---
    { t: "SMUR",     group: "health", cat: "health",   price: 24000, tag: "VLM · VL Médicale SAMU",  badge: "🩺", desc: "Véhicule Léger Médicalisé (SMUR / VLM) : médecin urgentiste couvrant les détresses vitales P1." },
    { t: "UMH",      group: "health", cat: "health",   price: 34000, tag: "Unité Mobile Hospit.",    badge: "🚑", desc: "Unité Mobile Hospitalière (UMH) : soins intensifs et évacuation médicalisée autonome." },
    { t: "AR",       group: "health", cat: "health",   price: 36000, tag: "Ambulance Réanimation",   badge: "🚑", desc: "Ambulance de Réanimation (AR) : vecteur lourd de réanimation et transport UA médicalisé." },
    { t: "HELISMUR", group: "health", cat: "health",   price: 90000, tag: "Hélico SAMU · 260 km/h",  badge: "🚁", desc: "Hélicoptère SMUR (HELISMUR) : évacuations urgences absolues et médicalisation rapide." },
    { t: "PCM",      group: "health", cat: "health",   price: 32000, tag: "Poste Commandement Méd.", badge: "🏥", desc: "Poste de Commandement Médical (PCM) : coordination SAMU sur Plan Blanc et NOVI." },
    { t: "VLDSM",    group: "health", cat: "health",   price: 20000, tag: "VL DSM · Dir. Médicaux",  badge: "🩺", desc: "Véhicule Léger Directeur des Secours Médicaux (VL DSM) : direction du triage PMA." },
    { t: "CUMP",     group: "health", cat: "health",   price: 17000, tag: "VL CUMP · Médico-Psy",    badge: "🧠", desc: "Cellule d'Urgence Médico-Psychologique (VL CUMP) : soutien psychologique sur traumatismes." },
    { t: "PLSSE",    group: "health", cat: "health",   price: 42000, tag: "Poids Lourd SSE / PSM",   badge: "🚚", desc: "Poids Lourd Situations Sanitaires Exceptionnelles (PLSSE) : Poste Sanitaire Mobile 50+ blessés." },
    { t: "VSSE",     group: "health", cat: "health",   price: 28000, tag: "Secours Sanit. Except.",  badge: "☣️", desc: "Véhicule Secours Sanitaire Exceptionnel (VSSE) : renfort NRBC, épidémie et Plan Blanc." },
    { t: "AMB",      group: "health", cat: "health",   price: 12000, tag: "ATSU · Ambulance Privée", badge: "🚑", desc: "Ambulance de Transport et Soins d'Urgence (AMB / ATSU) : transports sanitaires et évacuations UR." },
    { t: "VSL",      group: "health", cat: "health",   price: 9000,  tag: "Sanitaire Léger Assis",   badge: "🚗", desc: "Véhicule Sanitaire Léger (VSL) : transports assis, consultations et sorties d'hospitalisation." },
    { t: "SOS",      group: "health", cat: "health",   price: 13000, tag: "Médecine de Ville",       badge: "🩺", desc: "SOS Médecins : visites médicales à domicile et permanences de soins hors régulation." },
    { t: "SMUR_PED", group: "health", cat: "health",   price: 33000, tag: "SMUR Pédiatrique",         badge: "👶", desc: "SMUR Pédiatrique & Néonatal : réanimation et couveuse de transfert hautement spécialisée." },
    { t: "SMUR_MOTO",group: "health", cat: "health",   price: 22000, tag: "Moto Médicalisée SAMU",    badge: "🏍️", desc: "Moto Médicalisée SMUR : urgentiste projeté en priorité absolue en zone urbaine congestionnée." },
    { t: "VPSP",     group: "health", cat: "health",   price: 16000, tag: "Protection Civile / CRF",  badge: "🧡", desc: "VPSP Associatif (Protection Civile / Croix-Rouge) : secours à victimes et postes événementiels." },
    { t: "UMM",      group: "health", cat: "health",   price: 58000, tag: "Unité Médicale Mobile",    badge: "🏥", desc: "Unité Médicale Mobile / Poste Chirurgical Avancé : triage lourd et chirurgie de crise." },
    { t: "V_EFS",    group: "health", cat: "health",   price: 23000, tag: "EFS · Transport Sang",     badge: "🩸", desc: "Véhicule Établissement Français du Sang : acheminement urgent de culots O- et plasma vers hôpitaux/PMA." },
    { t: "UMDH",     group: "health", cat: "health",   price: 48000, tag: "Décontam. Hospitalière", badge: "☣️", desc: "Unité Mobile de Décontamination Hospitalière (UMDH) : sas NRBC massif à l'entrée du SAU/CHU." },
    { t: "AR_NEO",   group: "health", cat: "health",   price: 39000, tag: "Réa Néonatale / Couveuse",badge: "👶", desc: "Ambulance de Réanimation Néonatale (AR NÉO) : transport intensif pédiatrique/néonatal inter-CHU." },
    { t: "AVION_EVASAN", group: "health", cat: "health", price: 115000, tag: "Avion Sanitaire EVASAN", badge: "✈️", desc: "Avion Sanitaire EVASAN longue distance : évacuations médicalisées rapides vers CHU régionaux." },
    { t: "PF",       group: "health", cat: "services", price: 11000, tag: "Pompes Funèbres / IML",   badge: "🚐", desc: "Fourgon Pompes Funèbres (PF) : levée de corps sur réquisition et transfert vers l'IML." },

    // --- 🚓 FORCES DE L'ORDRE POLICE, GENDARMERIE & PRISON (100 % Wiki) ---
    { t: "POLICE",   group: "security", cat: "security", price: 14000, tag: "Patrouille Police",       badge: "🚓", desc: "Patrouille Police Nationale polyvalente pour voie publique, conflits et interpellations." },
    { t: "PM",       group: "security", cat: "security", price: 12000, tag: "Police Municipale",       badge: "🛡️", desc: "Patrouille de Police Municipale (PM) : sécurité de proximité, circulation, tapage et primo-intervention." },
    { t: "TV_PN",    group: "security", cat: "security", price: 14500, tag: "Terminal Voiture PN",     badge: "🚓", desc: "Terminal Voiture de Police Nationale (TV_PN) : police-secours, sécurisation et interpellations." },
    { t: "TC_PN",    group: "security", cat: "security", price: 16500, tag: "Terminal Car PN",         badge: "🚐", desc: "Terminal Car de Police Nationale (TC_PN) : fourgon patrouille, conflits et balisage routier." },
    { t: "TM_PN",    group: "security", cat: "security", price: 15500, tag: "Terminal Moto PN",        badge: "🏍️", desc: "Terminal Moto de Police Nationale (TM_PN) : surveillance d'axes, escortes et interceptions." },
    { t: "MOTOPN",   group: "security", cat: "security", price: 15000, tag: "Motards Police",          badge: "🏍️", desc: "Motocyclistes Police Nationale : escortes prioritaires, régulation trafic et interceptions." },
    { t: "VLTT_PN",  group: "security", cat: "security", price: 17500, tag: "4x4 Tout-Terrain PN",     badge: "🚙", desc: "Véhicule Liaison Tout-Terrain Police Nationale (VLTT_PN) : recherches et terrains difficiles." },
    { t: "GEND",     group: "security", cat: "security", price: 14000, tag: "VL GN · Gendarmerie",     badge: "👮", desc: "Patrouille Gendarmerie Nationale (VL_GN) : sécurisation zones rurales, axes rapides et enquêtes." },
    { t: "UTIL_GN",  group: "security", cat: "security", price: 15500, tag: "Fourgonnette Gend.",      badge: "🚐", desc: "Utilitaire Gendarmerie Nationale (UTIL_GN) : patrouille brigade, balisage et voie publique." },
    { t: "MOTO",     group: "security", cat: "security", price: 15000, tag: "MOTO GN · EDSR",          badge: "🏍️", desc: "Motocyclistes Gendarmerie (MOTO_GN) : interceptions rapides, autoroutes et escortes VIP." },
    { t: "VRI",      group: "security", cat: "security", price: 24000, tag: "Alpine A110 · ERI",       badge: "🏎️", desc: "Véhicule Rapide d'Intervention Gendarmerie : interception haute vitesse sur autoroute." },
    { t: "PSIG",     group: "security", cat: "security", price: 19000, tag: "Peloton Intervention",    badge: "🛡️", desc: "PSIG Gendarmerie : interventions sensibles, flagrants délits et interpellations à risque." },
    { t: "VLTT",     group: "security", cat: "security", price: 17000, tag: "VLTT GN · 4x4 Gend.",     badge: "🚙", desc: "4x4 Tout-Terrain Gendarmerie (VLTT_GN) : recherches de personnes en forêts et pistes." },
    { t: "TPI",      group: "security", cat: "security", price: 16000, tag: "Fourgon Interpellés",     badge: "🚐", desc: "Transport de Personnes Interpellées (TPI) : évacuation d'interpellés et escortes Tribunal." },
    { t: "OPJ",      group: "security", cat: "security", price: 18000, tag: "VL OPJ · Enquêteur",      badge: "🕵️", desc: "Officier de Police Judiciaire (VLOPJ) : auditions GAV, perquisitions et constatations." },
    { t: "MOBILAB",  group: "security", cat: "security", price: 26000, tag: "PTS · Identité Judic.",   badge: "🔬", desc: "Laboratoire Mobile Police Technique et Scientifique : empreintes, ADN et criminalistique." },
    { t: "VIS",      group: "security", cat: "security", price: 22000, tag: "Plongeurs Enquêteurs",    badge: "🤿", desc: "Véhicule d'Investigation Subaquatique (VIS) : recherches judiciaires et preuves sous l'eau." },
    { t: "CYNOFDO",  group: "security", cat: "security", price: 16500, tag: "Cynophile FDO",           badge: "🐕", desc: "Équipe cynophile Police/Gendarmerie : détection d'explosifs, stupéfiants et pistage." },
    { t: "NEGO",     group: "security", cat: "security", price: 21000, tag: "Négociateur Crise",       badge: "🎙️", desc: "Équipe de négociation FDO : gestion de crise, forcenés retranchés et prises d'otages." },
    { t: "VID",      group: "security", cat: "security", price: 27000, tag: "Déminage FDO",            badge: "💣", desc: "Véhicule d'Intervention Déminage FDO (VID) : levée de doute et neutralisation d'explosifs." },
    { t: "CU",       group: "security", cat: "security", price: 17000, tag: "Commandement Unité",      badge: "⭐", desc: "Véhicule Commandement d'Unité (CU) : lieutenant/capitaine coordonnant les équipages." },
    { t: "CG",       group: "security", cat: "security", price: 20500, tag: "Commandement Group.",     badge: "⭐", desc: "Véhicule Commandement de Groupement (CG) : capitaine/commandant sur opérations majeures." },
    { t: "CO",       group: "security", cat: "security", price: 24500, tag: "Commandement Opér.",      badge: "🌟", desc: "Véhicule Commandement d'Opération (CO) : commandant/commissaire dirigeant la crise FDO." },
    { t: "VCT",      group: "security", cat: "security", price: 26500, tag: "PC Tactique Police",      badge: "📡", desc: "Véhicule de Commandement Tactique (VCT) : PC mobile Police Nationale et mât vidéo." },
    { t: "VBC",      group: "security", cat: "security", price: 32000, tag: "Blindé Commandement",     badge: "🛡️", desc: "Véhicule Blindé de Commandement (VBC) : PC blindé Gendarmerie en zone hostile ou émeute." },
    { t: "PVP",      group: "security", cat: "security", price: 30000, tag: "Petit Véhicule Protégé",  badge: "🛡️", desc: "Petit Véhicule Protégé (PVP) : blindé léger 4x4 pour forcenés armés et violences urbaines." },
    { t: "VLTP",     group: "security", cat: "security", price: 27000, tag: "Tactique Polyvalent",     badge: "🛡️", desc: "Véhicule Léger Tactique et Polyvalent (VLTP) : appui tactique rapide et protection VIP." },
    { t: "VAAT",     group: "security", cat: "security", price: 35000, tag: "Appui & Assaut Tact.",    badge: "🛡️", desc: "Véhicule d'Appui et d'Assaut Tactique (VAAT) : colonne d'assaut avec échelle tactique." },
    { t: "VA_INT",   group: "security", cat: "security", price: 28000, tag: "Armurerie Intervention",  badge: "🛡️", desc: "Véhicule Armurerie Intervention (VA INT) : réapprovisionnement tactique des unités." },
    { t: "VMO",      group: "security", cat: "security", price: 24000, tag: "Maintien de l'Ordre",     badge: "🛡️", desc: "Véhicule de Maintien de l'Ordre (VMO) : fourgon peloton Gendarmerie Mobile / CRS." },
    { t: "VR",       group: "security", cat: "security", price: 23500, tag: "Reconnaissance CRS",      badge: "🛡️", desc: "Véhicule de Reconnaissance CRS (VR) : transport de section CRS maintien de l'ordre." },
    { t: "VBMO",     group: "security", cat: "security", price: 36000, tag: "Blindé Barricades",       badge: "🛡️", desc: "Véhicule Blindé Maintien de l'Ordre (VBMO) : dégagement de barricades à lame frontale." },
    { t: "ELE",      group: "security", cat: "security", price: 38000, tag: "Engin Lanceur d'Eau",     badge: "💦", desc: "Engin Lanceur d'Eau (ELE) : canon à eau blindé face aux troubles graves à l'ordre public." },
    { t: "VSA",      group: "security", cat: "security", price: 19500, tag: "Soutien & Alimentation",  badge: "🚚", desc: "Véhicule de Soutien et d'Alimentation (VSA) : ravitaillement des unités mobiles FDO." },
    { t: "GIGN",     group: "security", cat: "security", price: 55000, tag: "Forces Spéciales GN",     badge: "🎯", desc: "Groupe d'Intervention de la Gendarmerie Nationale : otages, forcené armé, attentat." },
    { t: "RAID",     group: "security", cat: "security", price: 55000, tag: "Forces Spéciales PN",     badge: "🎯", desc: "RAID Police Nationale : situations extrêmes en zone police, terrorisme et otages." },
    { t: "HELIGEND", group: "security", cat: "security", price: 75000, tag: "HELI_GN · Hélico Gend.",  badge: "🚁", desc: "Hélicoptère Gendarmerie (HELI_GN) : caméra thermique, recherches, poursuites et escortes." },
    { t: "CENTAURE", group: "security", cat: "security", price: 54000, tag: "Blindé Centaure GN",       badge: "🛡️", desc: "Blindé Centaure Gendarmerie : rétablissement de l'ordre lourd, dégagement barricades et appui tactique." },
    { t: "CANON_EAU",group: "security", cat: "security", price: 46000, tag: "Canon à Eau Police CRS",   badge: "💦", desc: "Véhicule Canon à Eau Police Nationale / CRS : dispersion émeutes graves et maintien d'ordre." },
    { t: "DOUANE",   group: "security", cat: "security", price: 18500, tag: "Patrouille Douanes FR",    badge: "🛃", desc: "Douanes Françaises : interception routière, portuaire, lutte contre les trafics et stupéfiants." },
    { t: "SENTINELLE", group: "security", cat: "security", price: 21000, tag: "Patrouille Sentinelle",   badge: "🎖️", desc: "Opération Sentinelle (Armées) : sécurisation gares, aéroports et points sensibles anti-terrorisme." },
    { t: "POL_EQUESTRE", group: "security", cat: "security", price: 19500, tag: "Brigade Équestre FDO", badge: "🐎", desc: "Police / Gendarmerie à Cheval : surveillance parcs, plages, massifs et encadrement de foules." },
    { t: "VOITURE_RADAR", group: "security", cat: "security", price: 16500, tag: "Voiture-Radar ETM",   badge: "📷", desc: "Voiture-Radar Banalisée FDO : contrôle vitesse mobile et sécurisation grands axes." },
    { t: "V_CYNO_EXPLO",  group: "security", cat: "security", price: 24000, tag: "Cyno Explosifs NEDEX",badge: "🐕", desc: "Véhicule Cynophile Détection Explosifs : levée de doute bagages suspects et sécurisation sites." },
    { t: "SUGE",          group: "security", cat: "security", price: 19000, tag: "Sûreté Ferroviaire SNCF", badge: "🚆", desc: "Équipe SUGE SNCF : sécurisation gares, rames et interventions sur le réseau ferroviaire." },
    { t: "V_SONAR",       group: "security", cat: "security", price: 32000, tag: "Vedette Sonar Gend.",    badge: "🛥️", desc: "Vedette Sonar Gendarmerie : recherche subaquatique d'épaves, véhicules immergés et naufragés." },

    // --- 🛠️ SERVICES TECHNIQUES & VOIRIE (100 % Wiki Alertes Spéciales + Voirie) ---
    { t: "DIRNO",    group: "services", cat: "services", price: 12000, tag: "FEI · Entretien Route",   badge: "🛣️", desc: "Fourgon d'Entretien & Intervention (FEI / DIRNO) : balisage d'urgence et sécurisation axes." },
    { t: "DEP",      group: "services", cat: "services", price: 13000, tag: "DUP · Dépanneuse",        badge: "🚗", desc: "Dépanneuse Utilitaire Polyvalente (DUP / DEP) : treuillage et évacuation de véhicules." },
    { t: "ENEDIS",   group: "services", cat: "services", price: 14000, tag: "UTIL E · Électricité",    badge: "⚡", desc: "Urgence Électricité (UTIL E / ENEDIS) : mise hors tension et sécurisation lignes." },
    { t: "NACELLE",  group: "services", cat: "services", price: 19000, tag: "Camion Nacelle Hauteur",  badge: "🏗️", desc: "Camion Nacelle Services Techniques : travaux en hauteur, câbles aériens et caméras." },
    { t: "GAZ",      group: "services", cat: "services", price: 14500, tag: "UTIL G · Urgence Gaz",    badge: "🔥", desc: "Urgence Gaz (UTIL G / GRDF) : explosimétrie, barrage conduite et sécurisation fuite." },
    { t: "EAU",      group: "services", cat: "services", price: 13500, tag: "UTIL EAU · Réseau Eau",   badge: "💧", desc: "Urgence Eau (UTIL EAU) : fermeture vanne, contrôle potable et rupture canalisation." },
    { t: "SALEUSE",  group: "services", cat: "services", price: 15500, tag: "Viabilité · Salage",      badge: "❄️", desc: "Camion Saleuse : traitement préventif et curatif du verglas sur routes et échangeurs." },
    { t: "DENEIG",   group: "services", cat: "services", price: 18000, tag: "Viabilité · Chasse-Neige",badge: "❄️", desc: "Chasse-Neige à lame frontale : dégagement des axes enneigés et salage arrière." },
    { t: "BALAY",    group: "services", cat: "services", price: 14500, tag: "Balayeuse Voirie",        badge: "🧹", desc: "Balayeuse mécanique : nettoyage débris d'accidents, gravats et boues sur chaussée." },
    { t: "HYDROC",   group: "services", cat: "services", price: 18500, tag: "Hydrocureuse Pompage",    badge: "🌊", desc: "Camion Hydrocureur : débouchage regards et pompage des eaux souillées ou inondations." },
    { t: "VDEP",     group: "services", cat: "services", price: 16500, tag: "Dépollution Chaussée",    badge: "🛢️", desc: "Véhicule Dépollution Chaussée : traitement des déversements d'huile et hydrocarbures." },
    { t: "GRUE",     group: "services", cat: "services", price: 38000, tag: "Levage Lourd 80t",        badge: "🏗️", desc: "Camion-Grue de levage lourd Services Publics : relevage poids lourds, wagons, conteneurs, arbres géants et dalles béton." },
    { t: "DEP_PL",      group: "services", cat: "services", price: 29000, tag: "Dépanneuse Poids Lourds", badge: "🚛", desc: "Dépanneuse Poids Lourds : treuillage et remorquage de semi-remorques, autocars et poids lourds." },
    { t: "SNCF_INFRA",  group: "services", cat: "services", price: 27000, tag: "Rail-Route SNCF Réseau",  badge: "🚆", desc: "Camion Caténaire / Rail SNCF Réseau : coupure d'urgence 25 kV et sécurisation des emprises ferroviaires." },
    { t: "FOURRIERE",   group: "services", cat: "services", price: 13500, tag: "Plateau Fourrière",       badge: "🚙", desc: "Camion Plateau Fourrière : enlèvement rapide de véhicules gênants, ventouses et épaves légères." },
    { t: "ELAGUEUSE",   group: "services", cat: "services", price: 18500, tag: "Élagage & Abattage",      badge: "🌳", desc: "Camion Élagage & Nacelle : tronçonnage en hauteur, branches dangereuses et dégagement d'arbres lourds." },
    { t: "GROUPE_ELEC", group: "services", cat: "services", price: 24000, tag: "Groupe Électrogène Mobile",badge: "🔌", desc: "Camion Groupe Électrogène : réalimentation de secours pour hôpitaux, PMA et réseaux critiques." },
    { t: "FOURGON_ANIM",group: "services", cat: "services", price: 15500, tag: "Capture Faune Sauvage",   badge: "🐗", desc: "Fourgon Capture Animale : intervention sur sangliers, faune sauvage en ville et NAC." },
    { t: "TMA",         group: "services", cat: "services", price: 24000, tag: "Fourgon Atténuateur DIR", badge: "🚧", desc: "Fourgon DIR avec Atténuateur de Chocs (TMA) : sécurisation et protection mobile sur voies rapides." },
    { t: "CITERNE_EAU_POTABLE", group: "services", cat: "services", price: 22000, tag: "Citerne Eau Potable", badge: "🚰", desc: "Citerne Mobile Eau Potable : approvisionnement des hôpitaux, EHPAD et communes après coupure ou crue." }
  ];

  const SHOP_BY_TYPE = Object.fromEntries(SHOP_CATALOG.map(x => [x.t, x]));
  window.SHOP_CATALOG = SHOP_CATALOG;
  window.SHOP_BY_TYPE = SHOP_BY_TYPE;

  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function fmtEur(n){
    const v = Math.round(Number(n) || 0);
    const sign = v < 0 ? "-" : "";
    const abs = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return `${sign}${abs} €`;
  }
  window.fmtEur = fmtEur;

  function ensureBudgetStore(){
    if (typeof G === "undefined" || !G) return;
    if (typeof G.money !== "number" || !Number.isFinite(G.money)) G.money = STARTING_BUDGET_EUR;
    if (!Array.isArray(G.moneyHistory)) G.moneyHistory = [];
    if (!Array.isArray(G.customUnits)) G.customUnits = [];
  }
  window.ensureBudgetStore = ensureBudgetStore;

  function _playerFleetKey(username){
    const u = String(username || (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "__guest").trim().toLowerCase();
    return "r14_player_fleet_" + (u || "__guest");
  }

  // Sauvegarde permanente du budget (€), de l'historique et des véhicules achetés sur le COMPTE JOUEUR
  // (conservés même si le joueur quitte, ferme ou change de session ou de département).
  function savePlayerFleetToAccount(opts){
    if (typeof G === "undefined" || !G) return null;
    ensureBudgetStore();
    opts = opts || {};
    const now = Date.now();
    let curResetAt = Math.max(0, Number(G._progressionResetAt) || 0);
    let accObj = null;
    let accsList = null;
    const u = typeof getCurrentUser === "function" ? getCurrentUser() : "";
    try {
      if (u && typeof getAccounts === "function") {
        accsList = getAccounts();
        accObj = Array.isArray(accsList) ? accsList.find(a => a && a.username && a.username.toLowerCase() === u.toLowerCase()) : null;
        if (accObj && Number(accObj.progressionResetAt) > curResetAt) curResetAt = Number(accObj.progressionResetAt);
      }
    } catch (e) {}
    const payload = {
      money: Math.max(0, Math.round(Number(G.money) || 0)),
      customUnits: (G.customUnits || []).map(s => Object.assign({}, s, {
        homePos: Array.isArray(s.homePos) && s.homePos.length === 2 ? s.homePos.slice() : [49.1829, -0.3707]
      })),
      moneyHistory: (G.moneyHistory || []).slice(0, 35),
      fleetUpdatedAt: now,
      progressionResetAt: curResetAt
    };
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(_playerFleetKey(), JSON.stringify(payload));
      }
    } catch (e) {}
    try {
      if (accObj && typeof saveAccounts === "function") {
        accObj.money = payload.money;
        accObj.customUnits = payload.customUnits;
        accObj.moneyHistory = payload.moneyHistory;
        accObj.fleetUpdatedAt = payload.fleetUpdatedAt;
        if (curResetAt > 0) accObj.progressionResetAt = curResetAt;
        saveAccounts(accsList);
      }
      if (!opts.skipSync && typeof window !== "undefined" && typeof window.scheduleAccountStatsSync === "function") {
        window.scheduleAccountStatsSync();
      }
    } catch (e) {}
    return payload;
  }
  window.savePlayerFleetToAccount = savePlayerFleetToAccount;

  // Recharge le budget (€) et les véhicules achetés rattachés au compte du joueur
  function loadPlayerFleetFromAccount(opts){
    if (typeof G === "undefined" || !G) return false;
    ensureBudgetStore();
    opts = opts || {};
    const u = String((opts.fromAccount && opts.fromAccount.username) || (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "").trim();
    let accObj = opts.fromAccount || null;
    if (!accObj && u && typeof getAccounts === "function") {
      try {
        const accs = getAccounts();
        accObj = Array.isArray(accs) ? accs.find(a => a && a.username && a.username.toLowerCase() === u.toLowerCase()) : null;
      } catch (e) {}
    }
    let localObj = null;
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(_playerFleetKey(u));
        if (raw) localObj = JSON.parse(raw);
      }
    } catch (e) {}

    if (accObj && Number(accObj.progressionResetAt) > 0) {
      G._progressionResetAt = Math.max(Number(G._progressionResetAt) || 0, Number(accObj.progressionResetAt));
      if (localObj && Number(accObj.progressionResetAt) > (Number(localObj.progressionResetAt) || 0)) {
        localObj = null;
      }
    }

    // Choisir la source la plus récente (ou la plus complète si les deux existent)
    const accHas = !!(accObj && (typeof accObj.money === "number" || Array.isArray(accObj.customUnits)));
    const locHas = !!(localObj && (typeof localObj.money === "number" || Array.isArray(localObj.customUnits)));
    if (!accHas && !locHas) return false;

    const accTs = accHas ? (Number(accObj.fleetUpdatedAt) || ((Array.isArray(accObj.customUnits) && accObj.customUnits.length) ? 1 : 0)) : -1;
    const locTs = locHas ? (Number(localObj.fleetUpdatedAt) || ((Array.isArray(localObj.customUnits) && localObj.customUnits.length) ? 1 : 0)) : -1;
    const src = (locTs > accTs) ? localObj : (accHas ? accObj : localObj);
    if (!src) return false;

    if (typeof src.money === "number" && Number.isFinite(src.money)) {
      G.money = Math.max(0, Math.round(src.money));
    }
    if (Array.isArray(src.moneyHistory)) {
      G.moneyHistory = src.moneyHistory.slice(0, 35);
    }
    if (Array.isArray(src.customUnits)) {
      restoreCustomUnitsIntoFleet(src.customUnits);
    }
    savePlayerFleetToAccount({ skipSync: !!opts.skipSync });
    updateMoneyHud();
    return true;
  }
  window.loadPlayerFleetFromAccount = loadPlayerFleetFromAccount;

  let _lastMoneyFlash = null;
  function awardMoney(amount, reason, opts){
    ensureBudgetStore();
    const delta = Math.round(Number(amount) || 0);
    if (!delta) return 0;
    opts = opts || {};
    G.money = Math.max(0, (G.money || 0) + delta);
    const entry = {
      t: new Date().toTimeString().slice(0, 5),
      at: Date.now(),
      amount: delta,
      reason: String(reason || (delta > 0 ? "Prime opérationnelle" : "Dépense flotte"))
    };
    G.moneyHistory.unshift(entry);
    if (G.moneyHistory.length > 35) G.moneyHistory.length = 35;
    _lastMoneyFlash = { delta, at: Date.now(), reason: entry.reason };
    if (!opts.silent && typeof logEv === "function") {
      logEv(`💶 ${delta > 0 ? "+" : ""}${fmtEur(delta)} · ${entry.reason} (Solde : ${fmtEur(G.money)})`, delta > 0 ? "ok" : "warn");
    }
    savePlayerFleetToAccount({ skipSync: !!opts.skipSync });
    updateMoneyHud();
    return delta;
  }
  window.awardMoney = awardMoney;

  function spendMoney(amount, reason){
    ensureBudgetStore();
    const raw = Number(amount);
    if (!Number.isFinite(raw) || raw <= 0) return false;
    const cost = Math.round(raw);
    if (cost <= 0) return false;
    if ((G.money || 0) < cost) return false;
    awardMoney(-cost, reason || "Investissement matériel", { silent: true });
    return true;
  }
  window.spendMoney = spendMoney;

  function getStationsForShop(cat, showAll){
    const out = [];
    const seen = new Set();
    const pushSt = (key, name, city, stCat, pos, badge, type) => {
      if (!name || !Array.isArray(pos) || pos.length < 2 || !Number.isFinite(pos[0]) || !Number.isFinite(pos[1])) return;
      const k = String(key || name);
      if (seen.has(k)) return;
      seen.add(k);
      out.push({ key: k, rawId: key, name, city: city || name, cat: stCat || "fire", pos: pos.slice(), badge: badge || "", type: type || "" });
    };

    if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
      ALL_STATIONS.forEach(s => {
        if (!s || !Array.isArray(s.pos)) return;
        const stCat = s.cat === "police" ? "security" : (s.cat || "fire");
        if (!showAll && cat && stCat !== cat) return;
        const b = stCat === "fire" ? ((s.type === "snsm" || s.type === "nautic") ? "⚓" : "🚒") : (stCat === "health" ? (s.type === "nautic_med" ? "🚤" : "🚑") : (stCat === "security" ? (s.type === "pm" ? "🛡️" : ((s.type === "gmar" || s.type === "bfl") ? "⚓" : "🚓")) : "🛠️"));
        pushSt(s.rawId || s.id || s.name, s.name, s.city, stCat, s.pos, b, s.type || "");
      });
    }

    if ((showAll || cat === "health") && typeof HOSPITALS !== "undefined" && Array.isArray(HOSPITALS)) {
      HOSPITALS.forEach(h => {
        if (!h || !Array.isArray(h.pos)) return;
        if (/CHU|CH |Centre Hospitalier/i.test(h.n || "")) {
          pushSt("hosp_" + h.id, "Base SAMU · " + h.n, h.c, "health", h.pos, "🏥", "hospital");
        }
      });
    }

    if ((showAll || cat === "security") && typeof getPrisons === "function") {
      getPrisons().forEach(p => {
        if (!p || !Array.isArray(p.pos)) return;
        pushSt("prison_" + p.id, "Pôle Pénitentiaire · " + p.name, p.commune, "security", p.pos, "⛓️");
      });
    }

    // Repli garanti si une catégorie est vide sur un département généré
    if (!out.length && !showAll) return getStationsForShop(null, true);
    out.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    return out;
  }
  window.getStationsForShop = getStationsForShop;

  function buildCustomUnitFromSpec(spec){
    const t = spec.t;
    const isAir = Array.isArray(window.AIR_TYPES) ? window.AIR_TYPES.includes(t) : ["HELISMUR", "DRAGON", "HELIGEND", "CANADAIR", "DASH", "HBE", "ABE", "CAIMAN_MN", "AVION_RECON", "AVION_EVASAN"].includes(t);
    const isSea = Array.isArray(window.SEA_TYPES) ? window.SEA_TYPES.includes(t) : ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"].includes(t);
    const isTr = !!(typeof TYPES !== "undefined" && TYPES[t] && TYPES[t].isTrailer);
    const p = Array.isArray(spec.homePos) && spec.homePos.length === 2 ? spec.homePos.slice() : [49.1829, -0.3707];
    return {
      id: spec.id,
      t,
      stId: spec.stId || spec.st,
      st: spec.st,
      name: spec.name,
      status: 2,
      phase: null,
      homePos: p.slice(),
      pos: p.slice(),
      mission: null,
      extra: true,
      air: isAir,
      sea: isSea,
      isTrailer: isTr,
      customBought: true,
      boughtPrice: spec.boughtPrice || (SHOP_BY_TYPE[t] ? SHOP_BY_TYPE[t].price : 15000),
      boughtAt: spec.boughtAt || Date.now(),
      missionsDone: spec.missionsDone || 0
    };
  }
  window.buildCustomUnitFromSpec = buildCustomUnitFromSpec;

  function restoreCustomUnitsIntoFleet(customList){
    if (typeof G === "undefined" || !Array.isArray(G.units)) return;
    ensureBudgetStore();
    const list = Array.isArray(customList) ? customList : G.customUnits;
    const allSts = getStationsForShop(null, true);
    const resolveStForDept = (spec) => {
      const origDept = spec.originDept || spec.dept || ((typeof DEPT !== "undefined" && DEPT && DEPT.code) || "14");
      const origSt = spec.originSt || spec.st || "Centre Principal";
      const origStId = spec.originStId || spec.stId || origSt;
      const origHomePos = Array.isArray(spec.originHomePos) && spec.originHomePos.length === 2 ? spec.originHomePos.slice() : (Array.isArray(spec.homePos) && spec.homePos.length === 2 ? spec.homePos.slice() : [49.1829, -0.3707]);
      if (!allSts.length) return { st: origSt, stId: origStId, homePos: origHomePos, originDept: origDept, originSt: origSt, originStId: origStId, originHomePos: origHomePos };
      const exact = allSts.find(s => String(s.key) === String(origStId) || String(s.name) === String(origSt));
      if (exact) return { st: exact.name, stId: exact.rawId || exact.key, homePos: exact.pos.slice(), originDept: origDept, originSt: exact.name, originStId: exact.rawId || exact.key, originHomePos: exact.pos.slice() };
      // Si le joueur ouvre une session dans un autre département, rattacher temporairement à une caserne locale compatible SANS écraser la caserne d'origine !
      const itemCat = (SHOP_BY_TYPE[spec.t] && SHOP_BY_TYPE[spec.t].cat) || "fire";
      const isSeaT = (typeof window !== "undefined" && Array.isArray(window.SEA_TYPES)) ? window.SEA_TYPES.includes(spec.t) : ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"].includes(spec.t);
      const seaSt = isSeaT ? allSts.find(s => ["snsm", "nautic", "nautic_med", "gmar", "bfl"].includes(s.type)) : null;
      const fallbackSt = seaSt || getStationsForShop(itemCat, false)[0] || allSts[0];
      return { st: fallbackSt.name, stId: fallbackSt.rawId || fallbackSt.key, homePos: fallbackSt.pos.slice(), originDept: origDept, originSt: origSt, originStId: origStId, originHomePos: origHomePos };
    };
    G.customUnits = list.map(s => {
      const resolved = resolveStForDept(s);
      return Object.assign({}, s, resolved);
    });
    const keepIds = new Set(G.customUnits.map(s => s.id));
    // Retirer d'anciens customBought absents du snapshot entrant (et nettoyer leurs marqueurs carte)
    const mRef = (typeof window !== "undefined" && window.map) || (typeof map !== "undefined" ? map : null);
    G.units = G.units.filter(u => {
      if (u && u.customBought && !keepIds.has(u.id)) {
        try { if (u.mk && mRef && typeof mRef.removeLayer === "function") mRef.removeLayer(u.mk); } catch (_) {}
        try { if (u.routeLine && mRef && typeof mRef.removeLayer === "function") mRef.removeLayer(u.routeLine); } catch (_) {}
        return false;
      }
      return true;
    });
    G.customUnits.forEach(spec => {
      const existing = G.units.find(u => u.id === spec.id);
      if (existing) {
        existing.st = spec.st;
        existing.stId = spec.stId || spec.st;
        existing.name = spec.name;
        existing.homePos = spec.homePos.slice();
        existing.customBought = true;
        existing.boughtPrice = spec.boughtPrice || existing.boughtPrice;
        existing.missionsDone = Math.max(existing.missionsDone || 0, spec.missionsDone || 0);
        if (existing.status === 2) existing.pos = spec.homePos.slice();
      } else {
        const nu = buildCustomUnitFromSpec(spec);
        if (typeof initUnitWaterTank === "function") initUnitWaterTank(nu, true);
        G.units.push(nu);
      }
    });
  }
  window.restoreCustomUnitsIntoFleet = restoreCustomUnitsIntoFleet;

  function getUnlockedMissionsForVehicle(type){
    if (!type || typeof KEYWORDS === "undefined" || !Array.isArray(KEYWORDS)) return [];
    return KEYWORDS.filter(k => k && Array.isArray(k.requireAny) && k.requireAny.includes(type));
  }
  window.getUnlockedMissionsForVehicle = getUnlockedMissionsForVehicle;

  function buyShopVehicle(type, stationKey, customName){
    ensureBudgetStore();
    const item = SHOP_BY_TYPE[type];
    if (!item) return { ok: false, error: "Véhicule inconnu dans le catalogue." };
    if ((G.money || 0) < item.price) {
      return { ok: false, error: `Budget insuffisant (${fmtEur(G.money)} disponibles pour ${fmtEur(item.price)} requis).` };
    }
    const allSts = getStationsForShop(null, true);
    let st = allSts.find(s => String(s.key) === String(stationKey) || String(s.name) === String(stationKey));
    if (!st) {
      const isSeaT = (typeof window !== "undefined" && Array.isArray(window.SEA_TYPES)) ? window.SEA_TYPES.includes(type) : ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"].includes(type);
      const seaSt = isSeaT ? allSts.find(s => ["snsm", "nautic", "nautic_med", "gmar", "bfl"].includes(s.type)) : null;
      st = seaSt || getStationsForShop(item.cat, false)[0] || allSts[0];
    }
    if (!st) return { ok: false, error: "Aucune caserne disponible pour affecter ce véhicule." };

    const maxId = (G.units || []).reduce((m, u) => Math.max(m, Number(u.id) || 0), CUSTOM_UNIT_ID_BASE);
    const newId = Math.max(CUSTOM_UNIT_ID_BASE + 1, maxId + 1);
    const sameCount = (G.units || []).filter(u => u.t === type).length + 1;
    const typeLabel = (typeof TYPES !== "undefined" && TYPES[type] && TYPES[type].n) ? TYPES[type].n : type;
    const shortCity = String(st.city || st.name).replace(/^(CSP|CIS|CPI|Commissariat|Brigade|Base SAMU ·|Pôle Pénitentiaire ·)\s*/i, "").trim().toUpperCase();
    const cleanCustom = String(customName || "").trim().slice(0, 40);
    const finalName = cleanCustom || `${typeLabel} ${shortCity} #${sameCount}`;

    const lockedBefore = getUnlockedMissionsForVehicle(type).filter(k =>
      typeof fleetHasUnlockedKeyword === "function" ? !fleetHasUnlockedKeyword(k) : true
    );

    if (!spendMoney(item.price, `Achat ${finalName} (${st.name})`)) {
      return { ok: false, error: "Budget insuffisant." };
    }

    const spec = {
      id: newId,
      t: type,
      dept: (typeof window !== "undefined" && window.DEPT && window.DEPT.code) || "14",
      stId: st.rawId || st.key,
      st: st.name,
      name: finalName,
      homePos: st.pos.slice(),
      boughtPrice: item.price,
      boughtAt: Date.now(),
      missionsDone: 0
    };
    const unit = buildCustomUnitFromSpec(spec);
    if (typeof initUnitWaterTank === "function") initUnitWaterTank(unit, true);
    G.customUnits.push(spec);
    G.units.push(unit);
    savePlayerFleetToAccount();

    const newlyUnlocked = lockedBefore.filter(k =>
      typeof fleetHasUnlockedKeyword === "function" ? fleetHasUnlockedKeyword(k) : true
    );

    if (typeof logEv === "function") {
      logEv(`🛒 Véhicule acheté : ${finalName} [${typeLabel}] affecté à ${st.name} (-${fmtEur(item.price)})`, "ok", "p2");
      if (newlyUnlocked.length) {
        logEv(`🎯 Nouvelles missions débloquées : ${newlyUnlocked.map(k => k.l).join(" · ")}`, "ok", "p2");
      }
    }
    if (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.showToast === "function") {
      const unlockTxt = newlyUnlocked.length
        ? ` 🎯 Débloque : ${newlyUnlocked.map(k => k.l).slice(0, 2).join(", ")}${newlyUnlocked.length > 2 ? "…" : ""}`
        : "";
      window.R14Rewards.showToast("Nouveau moyen affecté !", `${finalName} est disponible à ${st.name}.${unlockTxt}`, item.badge || "🛒");
    }
    if (typeof saveSession === "function") saveSession();
    if (typeof emit === "function") emit();
    updateMoneyHud();
    return { ok: true, unit, spec, newlyUnlocked: newlyUnlocked.map(k => k.id) };
  }
  window.buyShopVehicle = buyShopVehicle;

  function reassignCustomVehicle(unitId, stationKey){
    ensureBudgetStore();
    const u = (G.units || []).find(x => String(x.id) === String(unitId) && x.customBought);
    if (!u) return { ok: false, error: "Véhicule acheté introuvable." };
    if (u.status !== 2 || u.mission) return { ok: false, error: "Le véhicule doit être disponible en caserne (Statut 2) pour être réaffecté." };
    const allSts = getStationsForShop(null, true);
    const st = allSts.find(s => String(s.key) === String(stationKey) || String(s.name) === String(stationKey));
    if (!st) return { ok: false, error: "Caserne de destination introuvable." };
    u.st = st.name;
    u.stId = st.rawId || st.key;
    u.homePos = st.pos.slice();
    u.pos = st.pos.slice();
    const spec = G.customUnits.find(s => String(s.id) === String(unitId));
    if (spec) {
      spec.st = st.name;
      spec.stId = st.rawId || st.key;
      spec.homePos = st.pos.slice();
      spec.originSt = st.name;
      spec.originStId = st.rawId || st.key;
      spec.originHomePos = st.pos.slice();
      spec.originDept = (typeof DEPT !== "undefined" && DEPT && DEPT.code) ? DEPT.code : (spec.originDept || "14");
    }
    savePlayerFleetToAccount();
    if (typeof logEv === "function") logEv(`🔄 ${u.name} réaffecté à ${st.name}`, "ok");
    if (typeof saveSession === "function") saveSession();
    if (typeof emit === "function") emit();
    return { ok: true, unit: u };
  }
  window.reassignCustomVehicle = reassignCustomVehicle;

  function sellCustomVehicle(unitId){
    ensureBudgetStore();
    const idx = (G.units || []).findIndex(x => String(x.id) === String(unitId) && x.customBought);
    if (idx < 0) return { ok: false, error: "Véhicule acheté introuvable." };
    const u = G.units[idx];
    if (u.status !== 2 || u.mission) return { ok: false, error: "Impossible de revendre un véhicule actuellement engagé." };
    const basePrice = u.boughtPrice || (SHOP_BY_TYPE[u.t] ? SHOP_BY_TYPE[u.t].price : 10000);
    // Règle Alertes Spéciales : 100 % remboursé si 0 mission effectuée, sinon 50 %
    const isUnused = !(u.missionsDone > 0);
    const refund = isUnused ? basePrice : Math.round(basePrice * 0.5);
    const name = u.name;
    if (typeof asReleasePairedCarrier === "function") asReleasePairedCarrier(u);
    try {
      const mRef = (typeof window !== "undefined" && window.map) || (typeof map !== "undefined" ? map : null);
      if (mRef && typeof mRef.removeLayer === "function") {
        if (u.mk) mRef.removeLayer(u.mk);
        if (u.routeLine) mRef.removeLayer(u.routeLine);
        if (typeof unitMarkers !== "undefined" && unitMarkers && unitMarkers[u.id]) { mRef.removeLayer(unitMarkers[u.id]); delete unitMarkers[u.id]; }
        if (typeof unitRouteLayers !== "undefined" && unitRouteLayers && unitRouteLayers[u.id]) { mRef.removeLayer(unitRouteLayers[u.id]); delete unitRouteLayers[u.id]; }
      }
      if (typeof focus !== "undefined" && focus && focus.t === "u" && String(focus.id) === String(u.id)) focus = null;
    } catch (_) {}
    G.units.splice(idx, 1);
    G.customUnits = G.customUnits.filter(s => String(s.id) !== String(unitId));
    awardMoney(refund, `Revente ${name} (${isUnused ? "100 % · 0 mission" : "50 %"})`);
    savePlayerFleetToAccount();
    if (typeof saveSession === "function") saveSession();
    if (typeof emit === "function") emit();
    return { ok: true, refund, isUnused };
  }
  window.sellCustomVehicle = sellCustomVehicle;

  function markUnitMissionCompleted(u){
    if (!u || !u.customBought) return;
    u.missionsDone = (u.missionsDone || 0) + 1;
    if (typeof G !== "undefined" && Array.isArray(G.customUnits)) {
      const spec = G.customUnits.find(s => s.id === u.id);
      if (spec) spec.missionsDone = u.missionsDone;
    }
    savePlayerFleetToAccount();
  }
  window.markUnitMissionCompleted = markUnitMissionCompleted;

  function openShopForStation(stationKey){
    window._shopPreselectStation = stationKey || "";
    window._shopCat = "speciaux";
    window._shopSub = "buy";
    if (typeof window.openFlotteTab === "function") window.openFlotteTab();
  }
  window.openShopForStation = openShopForStation;

  function renderFlotteBudgetPane(){
    ensureBudgetStore();
    const money = G.money || 0;
    const sub = window._shopSub || "buy";
    const cat = window._shopCat || "speciaux";
    const query = String(window._shopQuery || "").trim();
    const qNorm = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const isCoastal = (typeof IS_COASTAL_DEPT === "undefined") ? true : !!IS_COASTAL_DEPT;
    const availCatalog = SHOP_CATALOG.filter(x => !x.coastalOnly || isCoastal);
    const showAllSt = !!window._shopAllStations;
    const preSt = window._shopPreselectStation || "";
    const myUnits = (G.units || []).filter(u => u && u.customBought);
    const hist = Array.isArray(G.moneyHistory) ? G.moneyHistory : [];
    const affordableCount = availCatalog.filter(x => money >= x.price).length;

    const groupTabs = [
      { id: "all",       label: `🌐 Tout (${availCatalog.length})` },
      { id: "speciaux",  label: `✈️ Spéciaux & Séc. Civ. (${availCatalog.filter(x => x.group === "speciaux").length})` },
      { id: "remorques", label: `🚛 Remorques & Cellules (${availCatalog.filter(x => x.group === "remorques").length})` },
      { id: "fire",      label: `🚒 Pompiers (${availCatalog.filter(x => x.group === "fire").length})` },
      { id: "health",    label: `🚑 Santé / Privé (${availCatalog.filter(x => x.group === "health").length})` },
      { id: "security",  label: `🚓 Forces de l'Ordre (${availCatalog.filter(x => x.group === "security").length})` },
      { id: "services",  label: `🛠️ Services Tech. (${availCatalog.filter(x => x.group === "services").length})` }
    ];

    const stationList = getStationsForShop(cat === "all" || cat === "speciaux" || cat === "remorques" ? null : cat, showAllSt || cat === "all" || cat === "speciaux" || cat === "remorques");
    const preStObj = preSt ? stationList.find(s => String(s.key) === String(preSt) || String(s.name) === String(preSt)) : null;

    let bodyHtml = "";
    if (sub === "buy") {
      const items = availCatalog.filter(x => {
        if (!qNorm && cat !== "all" && x.group !== cat) return false;
        if (!qNorm) return true;
        const info = (typeof TYPES !== "undefined" && TYPES[x.t]) || {};
        const linked = getUnlockedMissionsForVehicle(x.t);
        const hay = `${x.t} ${info.n || ""} ${info.d || ""} ${x.tag || ""} ${x.desc || ""} ${linked.map(k => k.l).join(" ")}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return hay.includes(qNorm);
      });
      const stOptionsFor = (itemCat) => {
        const list = getStationsForShop(showAllSt ? null : itemCat, showAllSt);
        const selKey = preSt && list.some(s => String(s.key) === String(preSt) || String(s.name) === String(preSt))
          ? preSt
          : (list[0] ? list[0].key : "");
        return list.map(s => `<option value="${esc(s.key)}" ${String(s.key) === String(selKey) || String(s.name) === String(selKey) ? "selected" : ""}>${s.badge} ${esc(s.name)} (${esc(s.city)})</option>`).join("");
      };

      bodyHtml = `
        <div class="shop-search-row">
          <input type="search" id="shopSearchInp" class="shop-search-inp" value="${esc(query)}" placeholder="🔍 Rechercher un véhicule, cellule ou remorque (ex: Canadair, CCFS, CeEMUL, VIM, PVP, ATSU, FEI, MPR...)" autocomplete="off">
          <span style="font-size:11.5px;color:var(--mut);white-space:nowrap"><b>${items.length}</b> / ${availCatalog.length} engins</span>
        </div>
        <div class="shop-cat-bar">
          ${groupTabs.map(g => `<button type="button" class="btn btn-sm ${!qNorm && cat === g.id ? "acc" : ""}" data-shop-cat="${g.id}">${g.label}</button>`).join("")}
          <label class="shop-all-st-toggle" title="Permettre d'affecter n'importe quel véhicule à n'importe quelle caserne ou base du département">
            <input type="checkbox" data-shop-all-st="1" ${showAllSt ? "checked" : ""}> Toutes les bases
          </label>
        </div>
        ${preStObj ? `
          <div class="shop-preselect-banner">
            <span>📍 Affectation présélectionnée : <b>${esc(preStObj.name)}</b> (${esc(preStObj.city)})</span>
            <button type="button" class="btn btn-xs" data-shop-clear-st="1">✕ Changer</button>
          </div>
        ` : ""}
        <div class="shop-grid">
          ${items.length ? items.map(it => {
            const canAfford = money >= it.price;
            const info = (typeof TYPES !== "undefined" && TYPES[it.t]) || { n: it.t, c: "#3b82f6" };
            const ownedCnt = (G.units || []).filter(u => u.t === it.t).length;
            const svg = (typeof vehSVG === "function") ? vehSVG(it.t, { w: 78, lit: true }) : "";
            const linkedKws = getUnlockedMissionsForVehicle(it.t);
            const allUnlocked = linkedKws.length > 0 && linkedKws.every(k => typeof fleetHasUnlockedKeyword === "function" ? fleetHasUnlockedKeyword(k) : ownedCnt > 0);
            const unlockHtml = linkedKws.length ? (() => {
              const names = linkedKws.map(k => k.l.replace(/\s*\([^)]*\)\s*$/, "")).join(" · ");
              const maxBonus = Math.max(...linkedKws.map(k => Number(k.moneyBonus) || 0));
              const tipTxt = linkedKws.map(k => `${k.l}${k.moneyBonus ? ` (+${fmtEur(k.moneyBonus)})` : ""}`).join("\n");
              return `<div class="shop-unlocks ${allUnlocked ? "unlocked" : ""}" title="${esc(tipTxt)}">${allUnlocked ? "✅ Missions actives" : "🎯 Débloque"} : <b>${esc(names)}</b>${maxBonus > 0 ? ` <span>(+${fmtEur(maxBonus)})</span>` : ""}</div>`;
            })() : "";
            return `
              <div class="shop-card ${canAfford ? "" : "locked"}">
                <div class="shop-card-top">
                  <div class="shop-card-veh" data-veh-tip="${esc(it.t)}">${svg}</div>
                  <div class="shop-card-head">
                    <div class="shop-card-title">
                      <span class="tb" style="background:${info.c || "#3b82f6"}">${esc(info.n || it.t)}</span>
                      <span class="shop-tag">${esc(it.tag)}</span>
                    </div>
                    <div class="shop-card-price ${canAfford ? "ok" : "bad"}">${fmtEur(it.price)}</div>
                    <small class="shop-owned">En service dans le dép. : <b>${ownedCnt}</b>${info.isTrailer ? " · Attelage auto caserne" : ""}</small>
                  </div>
                </div>
                <p class="shop-card-desc">${esc(it.desc)}</p>
                ${unlockHtml}
                <div class="shop-buy-row">
                  <select class="shop-st-sel" id="shopSt_${esc(it.t)}" aria-label="Caserne d'affectation">
                    ${stOptionsFor(it.cat)}
                  </select>
                  <button type="button" class="btn btn-sm ${canAfford ? "acc-green" : ""}" data-shop-buy="${esc(it.t)}" ${canAfford ? "" : "disabled"} title="${canAfford ? "Acheter et mettre immédiatement en service dans la caserne choisie" : "Budget insuffisant"}">
                    ${canAfford ? "🛒 Acheter" : "🔒 Fonds insuffisants"}
                  </button>
                </div>
              </div>
            `;
          }).join("") : `<div class="empty">Aucun véhicule ne correspond à « ${esc(query)} ».</div>`}
        </div>
      `;
    } else if (sub === "fleet") {
      const allSts = getStationsForShop(null, true);
      bodyHtml = myUnits.length ? `
        <div class="shop-fleet-hint">
          💡 <b>Règle de revente (type Alertes Spéciales) :</b> un véhicule qui n'a encore effectué <b>aucune intervention</b> est remboursé à <b>100 %</b> ; au-delà, la revente rembourse <b>50 %</b>.
        </div>
        <div class="shop-fleet-list">
          ${myUnits.map(u => {
            const busy = u.status !== 2 || !!u.mission;
            const unused = !(u.missionsDone > 0);
            const baseP = u.boughtPrice || (SHOP_BY_TYPE[u.t] ? SHOP_BY_TYPE[u.t].price : 10000);
            const refund = unused ? baseP : Math.round(baseP * 0.5);
            const stCode = typeof sd === "function" ? sd(u) : u.status;
            const stLbl = typeof statusLabelForUnit === "function" ? statusLabelForUnit(u, stCode) : "";
            return `
              <div class="shop-fleet-row">
                <div class="sfr-left">
                  ${typeof vehChip === "function" ? vehChip(u, { w: 46 }) : esc(u.t)}
                  <div>
                    <b>${esc(u.name)}</b> <span class="st s${stCode}" style="font-size:10px">${stCode} · ${esc(stLbl)}</span>
                    <div style="font-size:11px;color:var(--mut)">📍 ${esc(u.st)} · <b>${u.missionsDone || 0}</b> mission(s) · Acheté ${fmtEur(baseP)}</div>
                  </div>
                </div>
                <div class="sfr-actions">
                  <select class="shop-st-sel compact" id="reassignSt_${esc(u.id)}" ${busy ? "disabled" : ""}>
                    ${allSts.map(s => `<option value="${esc(s.key)}" ${s.name === u.st ? "selected" : ""}>${s.badge} ${esc(s.name)}</option>`).join("")}
                  </select>
                  <button type="button" class="btn btn-sm" data-shop-reassign="${esc(u.id)}" ${busy ? "disabled" : ""} title="Déplacer ce véhicule vers la caserne sélectionnée">🔄 Affecter</button>
                  <button type="button" class="btn btn-sm" data-follow="${esc(u.id)}">🎯 Carte</button>
                  <button type="button" class="btn btn-sm red" data-shop-sell="${esc(u.id)}" ${busy ? "disabled" : ""} title="Revendre ce véhicule (+${fmtEur(refund)})">💶 Vendre (+${fmtEur(refund)})</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="empty">
          Aucun véhicule acheté pour le moment.<br>
          Gagnez de l'argent en réussissant vos interventions, enquêtes et catastrophes, puis équipez vos casernes dans l'onglet <b>🛒 Boutique</b> (Drone, Canadair, Dash-8, Robot Colossus, ERIS, Remorques MPR/CeEMUL/CeSD…).
        </div>
      `;
    } else {
      bodyHtml = hist.length ? `
        <div class="shop-hist-list">
          ${hist.map(e => `
            <div class="shop-hist-row ${e.amount >= 0 ? "pos" : "neg"}">
              <span class="shr-time">${esc(e.t || "--:--")}</span>
              <span class="shr-reason">${esc(e.reason)}</span>
              <b class="shr-amt">${e.amount >= 0 ? "+" : ""}${fmtEur(e.amount)}</b>
            </div>
          `).join("")}
        </div>
      ` : `<div class="empty">Aucune opération budgétaire enregistrée sur cette session. Clôturez une intervention pour percevoir votre première dotation !</div>`;
    }

    return `
      <div class="shop-wrap">
        <div class="shop-banner">
          <div>
            <h3 style="margin:0;color:#fff;font-size:16px">🛒 Flotte, Achats de Véhicules &amp; Budget Opérationnel</h3>
            <small style="color:#94a3b8">Votre trésorerie (€) et vos véhicules achetés sont rattachés à votre <b>compte joueur</b> (conservés même si vous quittez ou changez de session). Les missions spécialisées ne sont proposées qu'une fois l'engin correspondant acheté.</small>
          </div>
          <div class="shop-balance-box">
            <small>TRÉSORERIE DISPONIBLE</small>
            <b>💶 ${fmtEur(money)}</b>
            <span>${affordableCount} véhicule(s) achetable(s)</span>
          </div>
        </div>
        <div class="enq-subtabs" style="margin-bottom:10px">
          <button type="button" class="btn btn-sm ${sub === "buy" ? "acc" : ""}" data-shop-sub="buy">🛒 Boutique (${SHOP_CATALOG.length})</button>
          <button type="button" class="btn btn-sm ${sub === "fleet" ? "acc" : ""}" data-shop-sub="fleet">🚒 Ma flotte achetée (${myUnits.length})</button>
          <button type="button" class="btn btn-sm ${sub === "hist" ? "acc" : ""}" data-shop-sub="hist">📒 Journal budgétaire (${hist.length})</button>
          <button type="button" class="btn btn-sm" data-open-as-hub="stations" title="Gérer les niveaux XP, places de garage et spécialités (Atelier 20 000 €)">🏢 Centres, Garages &amp; Atelier</button>
        </div>
        ${bodyHtml}
      </div>
    `;
  }
  window.renderFlotteBudgetPane = renderFlotteBudgetPane;

  // =========================================================================
  // BANDEAU DE BORD OPÉRATIONNEL INSPIRÉ D'ALERTES SPÉCIALES (#asHudDock)
  // =========================================================================
  function ensureAlertesHudDock(){
    if (typeof document === "undefined" || !document.body) return null;
    let dock = document.getElementById("asHudDock");
    if (!dock) {
      dock = document.createElement("div");
      dock.id = "asHudDock";
      dock.className = "as-hud-dock";
      dock.style.display = "none";
      dock.innerHTML = `
        <div class="as-hud-left">
          <button type="button" class="as-hud-btn as-phone" id="asHudPhone" title="Statut ligne d'appels d'urgence (Vert : actifs · Rouge : en pause)">📞 <span id="asHudPhoneTxt">Appels ON</span></button>
          <div class="as-hud-xp" id="asHudXp" title="Grade, XP et Carrière opérateur">
            <span class="as-xp-lvl" id="asHudRank">Caporal</span>
            <span class="as-xp-val" id="asHudXpVal">0 XP</span>
          </div>
          <button type="button" class="as-hud-btn as-money" id="asHudMoney" title="Trésorerie disponible — ouvrir la Boutique de véhicules">💶 <b id="asHudMoneyVal">25 000 €</b><span id="asHudMoneyDelta" class="as-money-delta"></span></button>
          <button type="button" class="as-hud-btn as-weather" id="asHudWeather" title="Météo en direct sur votre département — cliquer pour actualiser et afficher le bulletin">🌤️ <span id="asHudWeatherVal">Météo…</span></button>
        </div>
        <div class="as-hud-right">
          <button type="button" class="as-hud-btn as-sga" id="asHudSga" title="Système de Gestion des Alertes : appels entrants, demandes radio, crises ou émeutes">🚨 <span id="asHudSgaTxt">SGA · Calme</span></button>
          <button type="button" class="as-hud-btn" id="asHudShop" title="Acheter des véhicules, avions, drones et remorques pour vos casernes">🛒 Boutique <b id="asHudShopCnt">0</b></button>
          <button type="button" class="as-hud-btn" id="asHudPrisons" title="Gérer les places en prison, quartiers de sécurité, transferts et émeutes">⛓️ Prisons <b id="asHudPrisonsVal">--</b></button>
          <button type="button" class="as-hud-btn" id="asHudChallenges" title="Voir les ordres de mission de la garde (+2 000 € chacun)">🎯 Défis <b id="asHudChalVal">0/3</b></button>
          <button type="button" class="as-hud-min" id="asHudMin" title="Réduire / Agrandir la barre de commande">▾</button>
        </div>
      `;
      document.body.appendChild(dock);

      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", fn);
      };
      bind("asHudPhone", () => {
        const ringing = (typeof G !== "undefined" && Array.isArray(G.calls)) ? G.calls.filter(c => c.state === "ringing") : [];
        if (ringing.length) {
          if (typeof answerCall === "function") {
            const itAns = answerCall(ringing[0].id);
            if (itAns && typeof selectIntervention === "function") selectIntervention(itAns.id);
            if (typeof draw === "function") draw();
          } else if (typeof takeCall === "function") {
            takeCall(ringing[0].id);
          }
          if (typeof sync === "function") sync();
          return;
        }
        const bPause = document.getElementById("bPauseCalls");
        if (bPause && bPause.style.display !== "none") {
          bPause.click();
        } else if (typeof openFlotteTab === "function") {
          const bTake = document.getElementById("bTakeNext");
          if (bTake && !bTake.disabled) bTake.click();
        }
      });
      bind("asHudXp", () => {
        const pRw = document.getElementById("pRewardsTop");
        const pUs = document.getElementById("pUserTop");
        if (pRw && pRw.style.display !== "none") pRw.click();
        else if (pUs) pUs.click();
      });
      bind("asHudMoney", () => { if (typeof window.openFlotteTab === "function") window.openFlotteTab(); });
      bind("asHudWeather", () => {
        if (window.FR112Weather) {
          window.FR112Weather.showDetails();
          window.FR112Weather.refresh(true);
        }
      });
      bind("asHudShop", () => { if (typeof window.openFlotteTab === "function") window.openFlotteTab(); });
      bind("asHudPrisons", () => {
        window._enqSubTab = "lieux";
        if (typeof window.openEnqTab === "function") window.openEnqTab();
      });
      bind("asHudChallenges", () => {
        const pRw = document.getElementById("pRewardsTop");
        const pUs = document.getElementById("pUserTop");
        if (pRw && pRw.style.display !== "none") pRw.click();
        else if (pUs) pUs.click();
      });
      bind("asHudSga", () => {
        // Priorité SGA : Émeute prison -> Crise active -> Appel sonnant -> Radio Statut 5 -> Interventions en cours
        if (typeof getPrisonsSummary === "function" && getPrisonsSummary().riotCount > 0) {
          window._enqSubTab = "lieux";
          if (typeof window.openEnqTab === "function") window.openEnqTab();
          return;
        }
        const actCrise = (typeof G !== "undefined" && Array.isArray(G.crises)) ? G.crises.find(c => c.stage === "active") : null;
        if (actCrise && typeof openCriseFiche === "function") {
          openCriseFiche(actCrise.id, { openCriseTab: true });
          return;
        }
        const ringing = (typeof G !== "undefined" && Array.isArray(G.calls)) ? G.calls.filter(c => c.state === "ringing") : [];
        if (ringing.length) {
          if (typeof answerCall === "function") {
            const itAns = answerCall(ringing[0].id);
            if (itAns && typeof selectIntervention === "function") selectIntervention(itAns.id);
            if (typeof draw === "function") draw();
          } else if (typeof takeCall === "function") {
            takeCall(ringing[0].id);
          }
          if (typeof sync === "function") sync();
          return;
        }
        const talkU = (typeof G !== "undefined" && Array.isArray(G.units)) ? G.units.find(u => u.talk) : null;
        if (talkU && typeof window.openTabById === "function") {
          window.openTabById("radio");
          return;
        }
        if (typeof window.openTabById === "function") window.openTabById("ints");
      });
      bind("asHudMin", () => {
        dock.classList.toggle("minimized");
        const btn = document.getElementById("asHudMin");
        if (btn) btn.textContent = dock.classList.contains("minimized") ? "▴" : "▾";
        document.body.classList.toggle("as-hud-on", !dock.classList.contains("minimized") && dock.style.display !== "none");
      });
    }
    return dock;
  }

  function updateMoneyHud(){
    if (typeof document === "undefined") return;
    ensureBudgetStore();
    const money = (typeof G !== "undefined" && G) ? (G.money || 0) : STARTING_BUDGET_EUR;
    const pTop = document.getElementById("pMoneyTop");
    if (pTop) {
      pTop.textContent = `💶 ${fmtEur(money)}`;
    }
    const dock = ensureAlertesHudDock();
    if (!dock) return;
    const portal = document.getElementById("portalScreen");
    const postes = document.getElementById("postesScreen");
    const inGame = !!(typeof sessionActive !== "undefined" && sessionActive)
      && (!portal || portal.style.display === "none")
      && (!postes || postes.hidden);
    dock.style.display = inGame ? "flex" : "none";
    const isMin = !!(dock.classList && typeof dock.classList.contains === "function" && dock.classList.contains("minimized"));
    if (document.body && document.body.classList && typeof document.body.classList.toggle === "function") {
      document.body.classList.toggle("as-hud-on", inGame && !isMin);
    }
    if (!inGame) return;

    const mv = document.getElementById("asHudMoneyVal");
    if (mv) mv.textContent = fmtEur(money);
    const md = document.getElementById("asHudMoneyDelta");
    if (md) {
      if (_lastMoneyFlash && (Date.now() - _lastMoneyFlash.at) < 4500) {
        md.textContent = `${_lastMoneyFlash.delta > 0 ? "+" : ""}${fmtEur(_lastMoneyFlash.delta)}`;
        md.className = "as-money-delta " + (_lastMoneyFlash.delta > 0 ? "pos" : "neg");
      } else {
        md.textContent = "";
        md.className = "as-money-delta";
      }
    }

    const phoneBtn = document.getElementById("asHudPhone");
    const phoneTxt = document.getElementById("asHudPhoneTxt");
    const ringing = (G && Array.isArray(G.calls)) ? G.calls.filter(c => c.state === "ringing").length : 0;
    const isPausedCalls = !!(typeof callsPaused !== "undefined" && callsPaused);
    if (phoneBtn && phoneTxt) {
      phoneBtn.classList.toggle("paused", isPausedCalls);
      phoneBtn.classList.toggle("ringing", !isPausedCalls && ringing > 0);
      phoneTxt.textContent = isPausedCalls ? "Appels OFF" : (ringing > 0 ? `Appel (${ringing})` : "Appels ON");
    }

    const rankEl = document.getElementById("asHudRank");
    const xpEl = document.getElementById("asHudXpVal");
    if (rankEl && xpEl && window.R14Rewards && typeof getCurrentUser === "function") {
      const uName = getCurrentUser();
      const acc = (typeof getUserProfile === "function" && uName) ? getUserProfile(uName) : null;
      if (acc) {
        const info = window.R14Rewards.getRankProgress(acc);
        rankEl.textContent = `${info.current.icon} ${info.officialRank}`;
        xpEl.textContent = `${info.xp} XP`;
      }
    }

    const shopCnt = document.getElementById("asHudShopCnt");
    if (shopCnt) shopCnt.textContent = String(SHOP_CATALOG.filter(x => money >= x.price).length);

    const pBtn = document.getElementById("asHudPrisons");
    const pVal = document.getElementById("asHudPrisonsVal");
    const pSum = (typeof getPrisonsSummary === "function") ? getPrisonsSummary() : null;
    if (pBtn && pVal && pSum) {
      pVal.textContent = pSum.riotCount > 0 ? `🚨 ÉMEUTE (${pSum.riotCount})` : `${pSum.used}/${pSum.cap}`;
      pBtn.classList.toggle("alert-red", pSum.riotCount > 0 || pSum.fullCount > 0);
      pBtn.classList.toggle("alert-warn", pSum.riotCount === 0 && pSum.fullCount === 0 && pSum.highTensionCount > 0);
    }

    const chVal = document.getElementById("asHudChalVal");
    if (chVal && G && Array.isArray(G.shiftChallenges)) {
      const done = G.shiftChallenges.filter(c => c && c.done).length;
      chVal.textContent = `${done}/${G.shiftChallenges.length || 3}`;
    }

    const sgaBtn = document.getElementById("asHudSga");
    const sgaTxt = document.getElementById("asHudSgaTxt");
    if (sgaBtn && sgaTxt) {
      const talks = (G && Array.isArray(G.units)) ? G.units.filter(u => u.talk).length : 0;
      const crises = (G && Array.isArray(G.crises)) ? G.crises.filter(c => c.stage === "active").length : 0;
      const riots = pSum ? pSum.riotCount : 0;
      const totAlerts = ringing + talks + crises + riots;
      sgaBtn.classList.toggle("flash", totAlerts > 0);
      if (riots > 0) sgaTxt.textContent = `SGA · ÉMEUTE PRISON (${riots})`;
      else if (crises > 0) sgaTxt.textContent = `SGA · CRISE COD (${crises})`;
      else if (ringing > 0) sgaTxt.textContent = `SGA · ${ringing} APPEL${ringing > 1 ? "S" : ""}`;
      else if (talks > 0) sgaTxt.textContent = `SGA · ${talks} RADIO`;
      else sgaTxt.textContent = "SGA · Veille";
    }
    if (window.FR112Weather) {
      window.FR112Weather.maybeAutoRefresh();
      window.FR112Weather.renderUi();
    }
  }
  window.updateMoneyHud = updateMoneyHud;

  // =========================================================================
  // MÉTÉO EN DIRECT PAR DÉPARTEMENT (proxy /api/weather + fallback local)
  // =========================================================================
  const WEATHER_REFRESH_MS = 10 * 60 * 1000;
  function buildSeasonalFallback(lat, lon, deptName){
    const now = new Date();
    const m = now.getMonth(); // 0-11
    const h = now.getHours();
    const isDay = h >= 7 && h < 20;
    const baseT = [5, 6, 9, 12, 16, 20, 23, 23, 19, 14, 9, 6][m];
    const tempC = Math.round((baseT + (isDay ? 2 : -2)) * 10) / 10;
    return {
      lat, lon, deptName,
      tempC, feelsC: tempC, humidity: 72, windKmh: 16, gustKmh: 24, precipMm: 0, cloudPct: 40,
      isDay, weatherCode: 2,
      condition: "cloudy", label: "Météo locale (hors-ligne)", icon: isDay ? "🌤️" : "🌙",
      vigilance: "verte",
      impact: "Conditions normales · Circulation fluide",
      source: "fallback",
      updatedAt: Date.now()
    };
  }

  const FR112Weather = {
    current: null,
    _lastKey: "",
    _lastFetchAt: 0,
    _inflight: false,
    getDeptCoords(){
      const d = (typeof window !== "undefined" && window.DEPT) ? window.DEPT : null;
      const c = d && Array.isArray(d.centre_carte) && d.centre_carte.length >= 2 ? d.centre_carte : [49.1829, -0.3707];
      const lat = Number.isFinite(+c[0]) ? +c[0] : 49.1829;
      const lon = Number.isFinite(+c[1]) ? +c[1] : -0.3707;
      const name = (d && (d.nom || d.name)) || "Calvados";
      return { lat, lon, name, key: `${lat.toFixed(1)},${lon.toFixed(1)}` };
    },
    maybeAutoRefresh(){
      const { key } = this.getDeptCoords();
      const stale = !this._lastFetchAt || (Date.now() - this._lastFetchAt) > WEATHER_REFRESH_MS;
      if (key !== this._lastKey || stale) {
        this.refresh(false);
      }
    },
    async refresh(force){
      if (this._inflight) return this.current;
      const { lat, lon, name, key } = this.getDeptCoords();
      if (!force && this.current && this._lastKey === key && (Date.now() - this._lastFetchAt) < WEATHER_REFRESH_MS) {
        this.renderUi();
        return this.current;
      }
      this._inflight = true;
      this._lastKey = key;
      this._lastFetchAt = Date.now();
      try {
        if (typeof fetch === "function") {
          const url = `api/weather?lat=${encodeURIComponent(lat.toFixed(4))}&lon=${encodeURIComponent(lon.toFixed(4))}`;
          const res = await fetch(url, { cache: "no-store" });
          if (res && res.ok) {
            const j = await res.json();
            if (j && j.ok) {
              this.current = Object.assign({}, j, { deptName: name });
              this.renderUi();
              return this.current;
            }
          }
        }
      } catch (e) {}
      finally {
        this._inflight = false;
      }
      if (!this.current || this.current.deptName !== name) {
        this.current = buildSeasonalFallback(lat, lon, name);
      }
      this.renderUi();
      return this.current;
    },
    renderUi(){
      if (typeof document === "undefined") return;
      const w = this.current;
      const topEl = document.getElementById("pWeatherTop");
      const hudBtn = document.getElementById("asHudWeather");
      const hudVal = document.getElementById("asHudWeatherVal");
      if (!w) {
        if (topEl) topEl.textContent = "🌤️ Météo…";
        if (hudVal) hudVal.textContent = "Météo…";
        return;
      }
      const vigDot = w.vigilance === "orange" ? "🟠" : (w.vigilance === "jaune" ? "🟡" : "🟢");
      const shortTxt = `${w.icon} ${Math.round(w.tempC)}°C · ${w.label}`;
      const hudTxt = `${w.icon} ${Math.round(w.tempC)}°C · ${w.windKmh} km/h`;
      const tip = `Météo en direct — ${w.deptName || "Département"}\n${w.label} · ${w.tempC}°C (ressenti ${w.feelsC}°C)\nVent ${w.windKmh} km/h (rafales ${w.gustKmh} km/h) · Pluie ${w.precipMm} mm/h · Humidité ${w.humidity}%\nVigilance ${w.vigilance.toUpperCase()} : ${w.impact}\nCliquer pour actualiser et afficher le bulletin.`;
      if (topEl) {
        topEl.textContent = `${shortTxt} ${vigDot}`;
        topEl.title = tip;
        topEl.dataset.vigilance = w.vigilance || "verte";
      }
      if (hudBtn && hudVal) {
        hudVal.textContent = hudTxt;
        hudBtn.title = tip;
        hudBtn.dataset.vigilance = w.vigilance || "verte";
      }
    },
    showDetails(){
      const w = this.current || buildSeasonalFallback(49.1829, -0.3707, this.getDeptCoords().name);
      const vigTag = w.vigilance === "orange" ? "🟠 VIGILANCE ORANGE" : (w.vigilance === "jaune" ? "🟡 VIGILANCE JAUNE" : "🟢 Vigilance verte");
      const msg = `${w.icon} Météo en direct (${w.deptName || "Secteur"}) : ${w.label}, ${w.tempC}°C (ressenti ${w.feelsC}°C), vent ${w.windKmh} km/h (rafales ${w.gustKmh} km/h), pluie ${w.precipMm} mm/h — ${vigTag} · ${w.impact}`;
      if (typeof logEv === "function") logEv(msg, w.vigilance === "orange" ? "warn" : "ok", w.vigilance === "orange" ? "p2" : "p3");
    },
    getKeywordWeightMultiplier(kwId){
      const w = this.current;
      if (!w || !kwId) return 1;
      const cond = w.condition;
      if (cond === "storm") {
        if (["inondation", "inondation_pompage", "crue_pompage_extreme", "bache_toiture_tempete", "panne_electrique_hopital", "assistance_navire_haute_mer", "sauvetage_bande_300m", "pollution_hydrocarbures_riviere", "sauvetage_mer", "navire_detresse", "embarcation_derive_lac", "arbre", "electrique"].includes(kwId)) return 1.85;
        if (["avp", "avp_voie_rapide", "avp_desincarceration", "desincarceration_poids_lourd", "secours_montagne_hors_piste", "hydro"].includes(kwId)) return 1.45;
      } else if (cond === "rain") {
        if (["inondation", "inondation_pompage", "crue_pompage_extreme", "bache_toiture_tempete", "pollution_hydrocarbures_riviere", "eau_fuite", "curage_voirie"].includes(kwId)) return 1.45;
        if (["avp", "avp_voie_rapide", "desincarceration_poids_lourd", "hydro", "chaussee_souillee"].includes(kwId)) return 1.3;
      } else if (cond === "snow" || (typeof w.tempC === "number" && w.tempC <= 1)) {
        if (["verglas_neige", "secours_neige_chenille"].includes(kwId)) return 2.2;
        if (["avp", "avp_voie_rapide", "desincarceration_poids_lourd", "secours_montagne_hors_piste", "chute", "intoxication_co", "cheminee"].includes(kwId)) return 1.35;
      } else if (cond === "fog") {
        if (["avp", "avp_voie_rapide", "avp_desincarceration", "desincarceration_poids_lourd", "incident_aeroport_sslia", "sauvetage_mer", "assistance_navire_haute_mer"].includes(kwId)) return 1.4;
      } else if (cond === "heat" || (typeof w.tempC === "number" && w.tempC >= 27)) {
        if (["vegetation", "feu_foret_aerien", "feu_foret_genie", "commandement_mega_fdf", "alimentation_hydraulique_rurale", "coup_chaleur"].includes(kwId)) return 1.9;
        if (["malaise", "noyade", "sauvetage_mer", "sauvetage_bande_300m", "embarcation_derive_lac", "controle_maritime", "controle_nautique_riviere"].includes(kwId)) return 1.35;
      }
      return 1;
    },
    getRoadSpeedFactor(u){
      const w = this.current;
      if (!w || !u) return 1;
      const airList = (typeof AIR_TYPES !== "undefined" && Array.isArray(AIR_TYPES)) ? AIR_TYPES : ["HELISMUR", "DRAGON", "HELIGEND", "CANADAIR", "DASH", "HBE", "ABE", "CAIMAN_MN", "AVION_RECON", "AVION_EVASAN"];
      const seaList = (typeof SEA_TYPES !== "undefined" && Array.isArray(SEA_TYPES)) ? SEA_TYPES : ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "EMB", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"];
      if ((typeof isAirUnit === "function" && isAirUnit(u)) || airList.includes(u.t)) return 1;
      if ((typeof isMaritimeUnit === "function" && isMaritimeUnit(u)) || seaList.includes(u.t)) return 1;
      if (w.condition === "storm" || w.condition === "snow") return 0.90;
      if (w.condition === "rain" || w.condition === "fog") return 0.95;
      return 1;
    }
  };
  window.FR112Weather = FR112Weather;

  function wipeUserLocalProgressionCaches(target){
    if (typeof localStorage === "undefined") return;
    const prefixes = ["r14_player_fleet_", "r14_fleet_", "r14_pass_ops_v4_", "r14_story_v4_", "r14_stations_v4_", "r14_rmed_hosp_"];
    const tStr = String(target || "").trim();
    if (!tStr || tStr === "*") {
      const toRemove = [];
      if (typeof localStorage.length === "number" && typeof localStorage.key === "function") {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && prefixes.some(p => k.startsWith(p))) toRemove.push(k);
        }
      } else if (localStorage._m && typeof localStorage._m === "object") {
        Object.keys(localStorage._m).forEach(k => {
          if (prefixes.some(p => k.startsWith(p))) toRemove.push(k);
        });
      }
      toRemove.forEach(k => { try { localStorage.removeItem(k); } catch (_) {} });
      return;
    }
    const low = tStr.toLowerCase();
    const norm = low.replace(/[^a-z0-9_-]/g, "_") || "operateur";
    const variants = Array.from(new Set([low, norm, "__guest", "guest", "operateur"].filter((v, idx) => idx < 2 || !tStr)));
    prefixes.forEach(p => {
      variants.forEach(v => { try { localStorage.removeItem(p + v); } catch (_) {} });
    });
  }
  window.wipeUserLocalProgressionCaches = wipeUserLocalProgressionCaches;

  function resetPlayerProgressionLocal(opts){
    opts = opts || {};
    const scope = String(opts.scope || "self").trim().toLowerCase();
    const resetAt = Math.max(Date.now(), Number(opts.resetAt) || Date.now());
    const curU = (typeof getCurrentUser === "function" ? getCurrentUser() : "") || "";
    const targetU = scope === "user" ? String(opts.username || "").trim() : (scope === "self" ? curU : "*");

    wipeUserLocalProgressionCaches(scope === "all" ? "*" : targetU);

    // Mise à jour des comptes stockés localement dans r14_accounts
    try {
      const hasAccFn = typeof getAccounts === "function" && typeof saveAccounts === "function";
      const list = hasAccFn ? getAccounts() : (typeof localStorage !== "undefined" ? (JSON.parse(localStorage.getItem("r14_accounts") || "[]") || []) : []);
      if (Array.isArray(list)) {
        let touched = false;
        list.forEach(a => {
          if (!a || !a.username) return;
          const match = scope === "all" || (targetU && a.username.toLowerCase() === targetU.toLowerCase());
          if (!match) return;
          a.score = 0;
          a.handled = 0;
          a.money = STARTING_BUDGET_EUR;
          a.customUnits = [];
          a.moneyHistory = [];
          a.rewards = (typeof window !== "undefined" && window.R14Rewards && typeof window.R14Rewards.normalizeRewards === "function")
            ? window.R14Rewards.normalizeRewards(null, { score: 0, handled: 0 })
            : null;
          a.rank = a.isAdmin ? "Commandant" : "Caporal";
          a.fleetUpdatedAt = resetAt;
          a.progressionResetAt = resetAt;
          touched = true;
        });
        if (touched) {
          if (hasAccFn) saveAccounts(list);
          else if (typeof localStorage !== "undefined") localStorage.setItem("r14_accounts", JSON.stringify(list));
        }
      }
    } catch (_) {}

    const affectsCurrent = scope === "all"
      || !targetU
      || (curU && targetU.toLowerCase() === curU.toLowerCase());

    if (affectsCurrent && typeof G !== "undefined" && G) {
      G.score = 0;
      G.handled = 0;
      G.missed = 0;
      G.streak = 0;
      G.money = STARTING_BUDGET_EUR;
      G.moneyHistory = [];
      G._progressionResetAt = resetAt;
      G.customUnits = [];
      delete G.passOps;
      delete G.storyState;
      delete G.stationProg;
      delete G.hospUpgrades;
      if (Array.isArray(G.units)) {
        const mRef = (typeof window !== "undefined" && window.map) || (typeof map !== "undefined" ? map : null);
        G.units = G.units.filter(u => {
          if (u && u.customBought) {
            try { if (u.mk && mRef && typeof mRef.removeLayer === "function") mRef.removeLayer(u.mk); } catch (_) {}
            try { if (u.routeLine && mRef && typeof mRef.removeLayer === "function") mRef.removeLayer(u.routeLine); } catch (_) {}
            return false;
          }
          return true;
        });
      }
      if (Array.isArray(G.hosp)) {
        G.hosp.forEach(h => { if (h) { delete h.services; delete h.extraBeds; } });
      }
      savePlayerFleetToAccount({ skipSync: true });
      if (typeof saveSession === "function") { try { saveSession(); } catch (_) {} }
    }

    try { updateMoneyHud(); } catch (_) {}
    try { if (window.R14Rewards && typeof window.R14Rewards.drawRewardHUD === "function") window.R14Rewards.drawRewardHUD(); } catch (_) {}
    try { if (typeof drawTop === "function") drawTop(); } catch (_) {}
    try { if (typeof updateUserUI === "function") updateUserUI(); } catch (_) {}
    try { if (typeof sync === "function") sync(); } catch (_) {}
    return { ok: true, scope, resetAt, affectsCurrent };
  }
  window.resetPlayerProgressionLocal = resetPlayerProgressionLocal;

  // Migration client one-shot BÊTA v4.3 : remet à 0 les progressions et achats locaux précédents
  try {
    if (typeof localStorage !== "undefined" && !localStorage.getItem("r14_fresh_reset_v43")) {
      const existingRaw = localStorage.getItem("r14_accounts");
      if (existingRaw) {
        const ts43 = Date.now();
        wipeUserLocalProgressionCaches("*");
        const accs43 = JSON.parse(existingRaw || "[]");
        if (Array.isArray(accs43)) {
          let dirty43 = false;
          accs43.forEach(a => {
            if (!a || !a.username || Number(a.progressionResetAt) > 0) return;
            a.score = 0;
            a.handled = 0;
            a.money = STARTING_BUDGET_EUR;
            a.customUnits = [];
            a.moneyHistory = [];
            a.rewards = null;
            a.rank = a.isAdmin ? "Commandant" : "Caporal";
            a.fleetUpdatedAt = ts43;
            a.progressionResetAt = ts43;
            dirty43 = true;
          });
          if (dirty43) localStorage.setItem("r14_accounts", JSON.stringify(accs43));
        }
      } else {
        wipeUserLocalProgressionCaches("*");
      }
      localStorage.setItem("r14_fresh_reset_v43", String(Date.now()));
    }
  } catch (_) {}

  try { loadPlayerFleetFromAccount({ skipSync: true }); } catch (e) {}
})();
