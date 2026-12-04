// =========================================================================
// Miniatures des véhicules (v0.70)
// Silhouette SVG par type d'engin, utilisée dans les listes d'engins et sur la
// carte. Les gyrophares clignotent quand l'engin est en intervention et
// s'éteignent au retour en caserne.
// =========================================================================

// Fiche pédagogique de chaque type d'engin
const VEH_INFO = {
  VSAV:  { full: "Véhicule de Secours et d'Assistance aux Victimes", role: "L'ambulance des sapeurs-pompiers : malaises, chutes, blessés, détresses vitales. Brancarde et transporte la victime vers l'hôpital.", crew: "3 sapeurs-pompiers" },
  VTU:   { full: "Véhicule Tout Usage", role: "Opérations diverses sans urgence vitale : nids de guêpes, inondations, ouverture de porte, animaux, petits dégâts.", crew: "2 à 3 sapeurs-pompiers" },
  FPT:   { full: "Fourgon Pompe-Tonne", role: "L'engin d'incendie de base : citerne d'eau, pompe et lances pour éteindre les feux d'habitation, de véhicule ou de poubelle.", crew: "6 sapeurs-pompiers" },
  FPTSR: { full: "Fourgon Pompe-Tonne Secours Routier", role: "Fourgon incendie équipé aussi pour la désincarcération (cisailles, écarteurs) lors des accidents de la route.", crew: "6 sapeurs-pompiers" },
  EPA:   { full: "Échelle Pivotante Automatique", role: "Grande échelle (jusqu'à 30 m) : sauvetages en hauteur, attaque des feux par l'extérieur, accès aux étages et toitures.", crew: "3 sapeurs-pompiers" },
  CCF:   { full: "Camion-Citerne Feux de forêts", role: "4x4 tout-terrain avec grosse réserve d'eau pour les feux d'espaces naturels (champs, broussailles, bois).", crew: "4 sapeurs-pompiers" },
  SAV:   { full: "Sauvetage Aquatique / Plongeurs", role: "Équipe spécialisée pour les noyades, personnes à l'eau, véhicules immergés et recherches en mer ou rivière.", crew: "Plongeurs et sauveteurs aquatiques" },
  VL:    { full: "Véhicule de Liaison (chef de groupe)", role: "Amène un officier qui prend le commandement des opérations quand plusieurs engins sont engagés.", crew: "1 à 2 officiers" },
  VPC:   { full: "Véhicule Poste de Commandement", role: "Bureau mobile pour coordonner les grosses interventions (radio, cartographie, état-major).", crew: "Officiers et transmetteurs" },
  SMUR:  { full: "Service Mobile d'Urgence et de Réanimation (SAMU)", role: "Amène un médecin urgentiste et un infirmier : arrêt cardiaque, détresse grave, accident lourd. Médicalise la victime sur place.", crew: "Médecin, infirmier, ambulancier" },
  AMB:   { full: "Ambulance privée", role: "Transport sanitaire des patients sans détresse vitale, souvent à la demande du SAMU (transferts, retours à domicile).", crew: "2 ambulanciers" },
  POLICE:{ full: "Police nationale", role: "Sécurité en ville : vols, violences, rixes, individus dangereux, sécurisation des lieux et constatations.", crew: "2 à 3 policiers" },
  GEND:  { full: "Gendarmerie nationale", role: "Sécurité en zone rurale et périurbaine : mêmes missions que la police hors des grandes villes, plus la circulation sur les grands axes.", crew: "2 à 3 gendarmes" },
  PM:    { full: "Police Municipale", role: "Police de proximité communale : sécurisation de la voie publique, régulation de la circulation, tapage, dégradations, conflits de voisinage et primo-intervention en appui de la Police nationale et de la Gendarmerie.", crew: "2 policiers municipaux" },
  DIRNO: { full: "Direction Interdépartementale des Routes Nord-Ouest", role: "Balise et protège la chaussée (panneau à flèche lumineuse), nettoie la route après un accident sur une voie rapide.", crew: "Agents des routes" },
  DIR:   { full: "Direction Interdépartementale des Routes Nord-Ouest", role: "Balise et protège la chaussée (panneau à flèche lumineuse), nettoie la route après un accident sur une voie rapide.", crew: "Agents des routes" },
  ENEDIS:{ full: "Enedis – urgence électricité", role: "Coupe et sécurise le réseau électrique : câble à terre, poteau arraché, feu de transformateur.", crew: "Techniciens d'astreinte" },
  GAZ:   { full: "GRDF – urgence gaz", role: "Coupe l'arrivée de gaz et répare les fuites (odeur de gaz, conduite arrachée par des travaux).", crew: "Techniciens d'astreinte" },
  EAU:   { full: "Service des eaux", role: "Ferme les vannes et répare les conduites d'eau rompues (inondation de chaussée, geyser).", crew: "Techniciens d'astreinte" },
  DEP:     { full: "Dépanneuse agréée", role: "Remorque les véhicules accidentés ou en panne pour dégager la chaussée.", crew: "1 dépanneur" },
  GRUE:    { full: "Camion-Grue Lourd (Services Publics)", role: "Levage et relevage des charges lourdes, poids lourds couchés, décombres d'effondrement, wagons et conteneurs.", crew: "2 grutiers spécialisés" },
  SALEUSE: { full: "Camion Saleuse / Sableuse DIR", role: "Traite les zones de verglas, neige tassée ou chaussée glissante par épandage de sel et de sable fondant.", crew: "1 à 2 agents routiers DIR" },
  DENEIG:  { full: "Chasse-neige lame & saleuse DIR", role: "Dégage les routes enneigées et congères à la lame frontale tout en assurant le salage derrière lame.", crew: "1 à 2 agents routiers DIR" },
  BALAY:   { full: "Balayeuse mécanique / Laveuse de voirie", role: "Nettoie et aspire les gravillons, boue, verre brisé et débris après accident ou perte de chargement.", crew: "1 à 2 agents de voirie" },
  HYDROC:  { full: "Camion Hydrocureur haute pression", role: "Débouche les avaloirs pluviaux et égouts saturés par curage haute pression et pompage sur voirie.", crew: "2 agents assainissement" },
  VDEP:    { full: "Véhicule Dépollution & Absorbant", role: "Sécurise la chaussée souillée par huile, gazole ou boue via épandage d'absorbant routier et balisage.", crew: "1 à 2 agents routiers" },
  SOS:     { full: "SOS Médecins", role: "Médecin généraliste qui se déplace à domicile pour les consultations urgentes sans détresse vitale. Pas de gyrophare : il circule sans priorité.", crew: "1 médecin" },
  SNSM:  { full: "Canot / Vedette SNSM (Sauvetage en mer)", role: "Sauvetage en mer, navire en avarie, homme à la mer, noyade ou évacuation sanitaire au large.", crew: "4 à 6 sauveteurs bénévoles SNSM" },
  GMAR:  { full: "Vedette côtière Gendarmerie Maritime", role: "Police maritime, contrôle des navires, pêche illégale, pollution ou infraction en mer.", crew: "4 gendarmes maritimes" },
  POLMAR: { full: "Navire Anti-Pollution & NRBC Maritime / Fluvial (POLMAR)", role: "Lutte contre les pollutions d'hydrocarbures et risques chimiques en mer, estuaires, ports, lacs et rivières : barrages flottants, écrémage, pompage et caractérisation NRBC (équivalent nautique HYDROC + CMIC).", crew: "4 à 6 spécialistes POLMAR / NRBC" },
  BATEAU_POMPE: { full: "Bateau-Pompe Incendie Maritime & Fluvial", role: "Extinction des incendies de navires, ports et berges grâce à ses canons eau/mousse très haut débit alimentés par aspiration directe, et épuisement sur voies d'eau.", crew: "5 à 6 sapeurs-pompiers marins" },
  BLS:   { full: "Bateau Léger de Sauvetage SDIS (Semi-Rigide SAV)", role: "Embarcation rapide semi-rigide des plongeurs et sauveteurs aquatiques SDIS pour noyades, barques chavirées et sauvetages sur lacs, rivières, canaux et littoral.", crew: "3 à 4 plongeurs sauveteurs SAV" },
  VSM:   { full: "Vedette Sanitaire Médicalisée SAMU / SMUR (VSM)", role: "Vedette médicale rapide avec cabine de réanimation embarquée : médicalisation d'urgence et évacuation sanitaire sur mer, estuaire, lac ou fleuve.", crew: "Pilote, médecin urgentiste SAMU, infirmier" },
  BFL:   { full: "Vedette Brigade Fluviale / Nautique FDO", role: "Police des lacs, rivières, canaux et bassins : contrôle nautique, jet-skis, excès de vitesse sur l'eau, pêche illégale, alcoolémie à la barre et constatations judiciaires.", crew: "2 à 3 policiers / gendarmes nautiques" },
  PF:    { full: "Fourgon Mortuaire (Réquisition Pompes Funèbres · IML)", role: "Assure sur réquisition judiciaire (OPJ / Parquet) la levée de corps des victimes décédées et leur transport vers l'Institut Médico-Légal (IML) ou la chambre mortuaire du CHU.", crew: "2 agents funéraires agréés" },
  DRONE: { full: "Véhicule de Commandement Drone (VCD · Télépilotes + Drone Thermique)", role: "Se déplace par la route jusqu'à l'intervention puis déploie son drone télépiloté à caméra thermique : localise les disparus, détecte les foyers cachés, cartographie les catastrophes et guide les équipes.", crew: "1 à 2 télépilotes" },
  CANADAIR: { full: "Avion Bombardier d'Eau Canadair CL-415 (Sécurité Civile)", role: "Attaque aérienne massive des feux de forêt, végétation et grands incendies grâce à ses 6 000 L d'eau écopables en vol à 333 km/h.", crew: "2 pilotes Sécurité Civile" },
  DASH:  { full: "Avion Bombardier Dash-8 Q400MR (Sécurité Civile)", role: "Largage de 10 000 L de produit retardant ou d'eau à 420 km/h pour stopper la propagation des méga-feux de forêt et feux industriels.", crew: "2 pilotes Sécurité Civile" },
  ROBOT_SP: { full: "Robot d'Extinction Colossus (Sapeurs-Pompiers)", role: "Engin chenillé téléopéré équipé d'un canon à eau 2 500 L/min pour intervenir dans les zones trop dangereuses (effondrements, tunnels, feux industriels / SEVESO).", crew: "2 opérateurs téléguidage" },
  VPL:   { full: "Véhicule Plongeurs & Embarcation Légère (VPL / BRS)", role: "Renfort nautique rapide avec bateau léger pour les noyades, inondations majeures et secours sur plans d'eau.", crew: "3 à 4 plongeurs sauveteurs" },
  CMIC:  { full: "Cellule Mobile d'Intervention Chimique (CMIC / NRBC)", role: "Détection de gaz toxiques, colmatage chimique, décontamination et maîtrise des accidents industriels SEVESO / NRBC.", crew: "4 spécialistes risques chimiques" },
  PMA_BUS: { full: "Bus Médicalisé EVASAN / PMA Mobile (SAMU / SDIS)", role: "Unité lourde médicalisée pour la prise en charge et l'évacuation collective lors de catastrophes NOVI, Plan Blanc ou accidents de bus.", crew: "Médecin, 2 infirmiers, 2 conducteurs" },
  ERIS:  { full: "Équipe Régionale d'Intervention et de Sécurité (ERIS)", role: "Unité d'élite de l'Administration Pénitentiaire chargée de maîtriser les émeutes en prison et sécuriser les transferts à haut risque.", crew: "6 agents ERIS spécialisés" },
  TP_PEN: { full: "Fourgon de Transport Pénitentiaire (TP · Justice)", role: "Véhicule cellulaire blindé dédié aux transfèrements Tribunal ➔ Prison et aux transferts de détenus entre établissements pénitentiaires.", crew: "3 agents pénitentiaires d'escorte" },
  HBE:   { full: "Hélicoptère Bombardier d'Eau (HBE · Bambi Bucket)", role: "Attaque aérienne de précision sur les feux de végétation, lisières et zones escarpées avec écopage rapide sur plans d'eau.", crew: "Pilote + officier aéro-combat" },
  BEA:   { full: "Bras Élévateur Articulé 32 m (BEA)", role: "Nacelle articulée grande hauteur pour sauvetages difficiles, toitures, feux d'immeubles et entrepôts.", crew: "3 sapeurs-pompiers" },
  BAC:   { full: "Brigade Anti-Criminalité (BAC · Police Nationale)", role: "Patrouille d'intervention rapide spécialisée dans les flagrants délits, individus armés, violences urbaines et interpellations.", crew: "3 policiers BAC" },
  MPR:   { full: "Moto-Pompe Remorquable (MPR · 2 000 L/min)", role: "Remorque tractée apportant un pompage très haut débit pour les inondations lourdes, parkings noyés et alimentation des lances incendie.", crew: "Tractée par VTU/VL (2 SP)" },
  R_VEN: { full: "Remorque Ventilateur Grand Débit (rVEN)", role: "Remorque de désenfumage puissant pour parkings souterrains, tunnels, entrepôts et grands feux d'immeubles.", crew: "Tractée par VTU/VL (2 SP)" },
  EMB:   { full: "Remorque Embarcation de Sauvetage (EMB)", role: "Remorque porte-barque motorisée pour les évacuations lors d'inondations, crues et secours en rivière.", crew: "Tractée par VTU/VL (2 à 3 SP)" },
  CE_EMUL: { full: "Cellule Émulseur Mousse (CeEMUL · Berce VPCE)", role: "Cellule porte-émulseur haute capacité indispensable sur feux d'hydrocarbures, dépôts carburant et sites SEVESO.", crew: "Porteur VPCE (2 SP)" },
  CE_RCH:  { full: "Cellule Risques Chimiques & NRBC (CeRCH · Berce VPCE)", role: "Laboratoire mobile et matériel d'étanchéité / décontamination pour fuites toxiques et accidents industriels.", crew: "Porteur VPCE + spécialistes RCH" },
  CE_SD:   { full: "Cellule Sauvetage-Déblaiement USAR (CeSD · Berce VPCE)", role: "Matériel lourd d'étaiement, découpe béton, caméras endoscopiques et écoutes acoustiques pour effondrements.", crew: "Porteur VPCE + équipe USAR" },
  CE_NOVI: { full: "Cellule Nombreuses Victimes (CeNOVI · Berce VPCE)", role: "Déploie tentes PMA gonflables, brancards, oxygène et lots de triage lors de catastrophes multi-victimes.", crew: "Porteur VPCE (2 à 3 SP)" },
  CE_REV:  { full: "Cellule Éclairage, Ventilation & ARI (CeREV · Berce VPCE)", role: "Fournit mâts d'éclairage grande puissance et recharge des appareils respiratoires isolants sur sinistres longs.", crew: "Porteur VPCE (2 SP)" },
  R_SSE:   { full: "Remorque Situation Sanitaire Exceptionnelle (rSSE / PSM · SAMU)", role: "Poste Sanitaire Mobile sur remorque déployant des lots médicaux d'urgence pour 25+ blessés en Plan Blanc / NOVI.", crew: "Équipe logistique SAMU" },
  CCRM:    { full: "Camion-Citerne Rural Moyen (CCRM 4x4)", role: "Engin pompe polyvalent 4x4 capable d'attaquer aussi bien les feux urbains que les feux de forêts et chemins ruraux.", crew: "6 sapeurs-pompiers" },
  CCGC:    { full: "Camion-Citerne Grande Capacité 14 000 L (CCGC)", role: "Porteur d'eau lourd SDIS / Sécurité Civile alimentant les lances sur grands incendies et zones sans hydrants.", crew: "2 à 3 sapeurs-pompiers" },
  FPTGP:   { full: "Fourgon Pompe-Tonne Grande Puissance (FPTGP)", role: "Fourgon incendie lourd à pompe 3 000 L/min et canon de toit pour feux d'entrepôts et sites industriels.", crew: "6 sapeurs-pompiers" },
  VIM:     { full: "Véhicule d'Intervention Mousse Aéroportuaire (VIM · SSLIA)", role: "Camion 6x6 haute vitesse équipé de canons mousse/poudre pour crashs d'aéronefs et feux d'hydrocarbures massifs.", crew: "3 pompiers aéroportuaires" },
  FSD:     { full: "Fourgon Sauvetage-Déblaiement (FSD · USAR)", role: "Engin lourd de secours en milieux effondrés : grue, étaiement, découpe béton, caméras endoscopiques et écoutes.", crew: "6 spécialistes SD / USAR" },
  VPCE:    { full: "Véhicule Porte-Cellule (VPCE · Ampliroll)", role: "Camion porteur hydraulique acheminant et déposant les cellules spécialisées (mousse, chimie, USAR, NOVI, PC…).", crew: "2 sapeurs-pompiers" },
  PSE:     { full: "Premier Secours Évacuation (PSE · BSPP)", role: "Engin polyvalent unique réunissant une cellule ambulance VSAV et un bloc pompe incendie de première attaque.", crew: "5 à 6 sapeurs-pompiers" },
  VPI:     { full: "Véhicule de Première Intervention (VPI)", role: "Petit engin pompe très maniable idéal pour les centres anciens, ruelles étroites et départs rapides incendie.", crew: "3 à 4 sapeurs-pompiers" },
  VLI:     { full: "Véhicule Léger Infirmier (VLI · SSSM)", role: "Infirmier sapeur-pompier intervenant rapidement avec protocoles d'urgence (analgésie, réanimation) avant le SMUR.", crew: "1 infirmier ISP" },
  VLCC:    { full: "Véhicule de Liaison Chef de Colonne (VLCC)", role: "Officier supérieur assurant le commandement tactique d'une colonne de renforts sur sinistres majeurs et crises.", crew: "1 officier + conducteur" },
  VTP:     { full: "Véhicule Transport de Personnel (VTP)", role: "Minibus de relève et de soutien acheminant les renforts d'équipages sur les incendies longs et catastrophes.", crew: "Jusqu'à 9 sapeurs-pompiers" },
  VRAN:    { full: "Véhicule Risques Animaliers (VRAN)", role: "Capture et mise en sécurité d'animaux dangereux, bétail divaguant sur chaussée ou nouveaux animaux de compagnie.", crew: "2 à 3 spécialistes RAD" },
  VIRT:    { full: "Véhicule d'Intervention Risques Technologiques (VIRT)", role: "Première reconnaissance rapide chimique et radiologique, prélèvements et délimitation de zone d'exclusion.", crew: "3 spécialistes RCH / RAD" },
  LORRY:   { full: "Lorry Ferroviaire (SDIS)", role: "Véhicule léger rail-route acheminant rapidement matériel et sauveteurs directement sur les voies ferrées lors de déraillements.", crew: "2 à 3 sapeurs-pompiers" },
  R_LC:    { full: "Remorque Lance-Canon Grande Puissance (rLC · 4 000 L/min)", role: "Remorque canon à eau / mousse très haut débit pour protéger les cuves et attaquer les grands feux industriels.", crew: "Tractée depuis caserne" },
  R_SR:    { full: "Remorque Secours Routier (rSR)", role: "Remorque d'appui désincarcération (coussins de levage, étais, groupes hydrauliques) sur accidents graves.", crew: "Tractée depuis caserne" },
  R_ATELIER:{ full: "Remorque Atelier & Logistique (rATELIER)", role: "Atelier mobile de réparation, groupes électrogènes et soutien technique sur opérations prolongées.", crew: "Tractée depuis caserne" },
  CE_DEV:  { full: "Cellule Dévidoir Grande Longueur (CeDEV)", role: "Berce contenant 2 000 m de tuyaux gros diamètre pour établir une alimentation hydraulique longue distance.", crew: "Porteur VPCE (2 SP)" },
  CE_RAD:  { full: "Cellule Risques Radiologiques (CeRAD)", role: "Laboratoire mobile de détection radioactive, dosimétrie et chaîne de décontamination radiologique.", crew: "Porteur VPCE + équipe RAD" },
  CE_LP:   { full: "Cellule Anti-Pollution (CeLP)", role: "Barrages flottants, écrémeurs et absorbants pour endiguer les pollutions d'hydrocarbures sur rivières et ports.", crew: "Porteur VPCE (2 à 3 SP)" },
  CE_PC:   { full: "Cellule Poste de Commandement Avancé (CePC)", role: "Salle de commandement déployable avec transmissions satellite et cartographie pour les plans ORSEC.", crew: "Porteur VPCE + état-major" },
  CE_SR:   { full: "Cellule Secours Routier Lourd (CeSR)", role: "Matériel lourd de levage et désincarcération pour poids-lourds, autocars et wagons ferroviaires.", crew: "Porteur VPCE + équipe SR" },
  CE_ELD:  { full: "Cellule Exploration Longue Durée (CeELD)", role: "Appareils respiratoires isolants longue durée (circuit fermé) pour interventions en tunnels et grands sous-sols.", crew: "Porteur VPCE + équipe ELD" },
  CE_LOG:  { full: "Cellule Logistique & Soutien (CeLOG)", role: "Ravitaillement, tentes chauffées, abris et soutien sanitaire des intervenants sur crises majeures.", crew: "Porteur VPCE (2 SP)" },
  CE_CI:   { full: "Cellule Citerne Incendie 10 000 L (CeCI)", role: "Réserve d'eau amovible de 10 000 L déployable sur zone rurale, autoroute ou grand sinistre sans borne incendie.", crew: "Porteur VPCE (2 SP)" },
  PLSSE:   { full: "Poids Lourd Situation Sanitaire Exceptionnelle (PLSSE · SAMU)", role: "Camion lourd transportant un Poste Sanitaire Mobile complet (lots réanimation & chirurgie pour 50+ victimes).", crew: "Équipe logistique SAMU" },
  VSSE:    { full: "Véhicule Secours Sanitaire Exceptionnel (VSSE · SAMU)", role: "Fourgon sanitaire spécialisé pour crises NRBC-Bio, épidémies, décontamination médicale et Plan Blanc.", crew: "2 à 3 personnels SAMU" },
  VSL:     { full: "Véhicule Sanitaire Léger (VSL)", role: "Voiture sanitaire dédiée aux transports assis de patients (consultations, dialyses, sorties d'hospitalisation).", crew: "1 ambulancier" },
  AR:      { full: "Ambulance de Réanimation (AR · SAMU / SMUR)", role: "Ambulance lourde de réanimation équipée comme un box de soins intensifs pour transferts et urgences vitales UA.", crew: "Médecin, infirmier, ambulancier" },
  PVP:     { full: "Petit Véhicule Protégé (PVP · FDO)", role: "Blindé léger 4x4 résistant aux tirs pour approches tactiques, forcenés armés et violences urbaines.", crew: "4 agents tactiques" },
  VCT:     { full: "Véhicule de Commandement Tactique (VCT · Police Nationale)", role: "PC mobile police avec transmissions sécurisées et mât vidéo pour coordonner les opérations d'ordre public.", crew: "Officiers & opérateurs PN" },
  VBC:     { full: "Véhicule Blindé de Commandement (VBC · Gendarmerie)", role: "Engin blindé de commandement déployé en zone à haut risque, émeutes graves ou opérations majeures.", crew: "Officiers Gendarmerie Mobile" },
  VAAT:    { full: "Véhicule d'Appui et d'Assaut Tactique (VAAT)", role: "Engin tactique d'assaut doté de moyens de franchissement et d'échelle d'assaut pour interventions à haut risque.", crew: "6 opérateurs tactiques" },
  ABE:     { full: "Avion Bombardier d'Eau léger (ABE · Air Tractor AT-802)", role: "Avion bombardier d'eau agile pour largages rapides sur départs de feux de forêt et zones isolées.", crew: "1 pilote bombardier" },
  CCFL:    { full: "Camion-Citerne Feux de Forêts Léger (CCFL · 2 000 L)", role: "Engin 4x4 compact d'attaque initiale des feux de végétation et d'épuisement en zone rurale.", crew: "2 à 4 sapeurs-pompiers" },
  CCFM:    { full: "Camion-Citerne Feux de Forêts Moyen (CCFM · 4 000 L)", role: "Engin emblématique 4x4 de lutte directe contre les feux de forêt, broussailles et espaces naturels.", crew: "4 sapeurs-pompiers" },
  CCFP:    { full: "Camion-Citerne Feux de Forêts Pénétrant (CCFP)", role: "Camion-citerne tout-terrain à très haute capacité de franchissement et autoprotection pour pénétrer au cœur des massifs.", crew: "4 sapeurs-pompiers" },
  CCFS13:  { full: "Camion-Citerne Feux de Forêts Super 13 000 L (CCFS 13000)", role: "Porteur d'eau 6x6 géant de 13 000 L assurant ravitaillement massif et attaque lourde sur méga-feux.", crew: "2 à 3 sapeurs-pompiers" },
  CCFU:    { full: "Camion-Citerne Feux de Forêts Urbain (CCFU)", role: "Engin polyvalent capable de combattre aussi bien les feux de végétation que les feux urbains péri-forestiers.", crew: "4 à 6 sapeurs-pompiers" },
  CCRL:    { full: "Camion-Citerne Rural Léger (CCRL)", role: "Engin incendie polyvalent léger positionné en poste avancé pour intervenir vite sur tout type de feu.", crew: "4 sapeurs-pompiers" },
  CCRMSR:  { full: "Camion-Citerne Rural Moyen Secours Routier (CCRMSR)", role: "Engin tout-terrain mixte incendie urbain/forêt et désincarcération routière pour secteurs ruraux isolés.", crew: "6 sapeurs-pompiers" },
  DA:      { full: "Dévidoir Automobile (DA)", role: "Établissement de grandes longueurs de tuyaux (jusqu'à 4 km avec MPR) depuis un point d'eau naturel.", crew: "2 à 3 sapeurs-pompiers" },
  FDGP:    { full: "Fourgon Dévidoir Grande Puissance (FDGP)", role: "Fourgon pompe autonome équipé de 2 000 m de tuyaux gros diamètre pour alimenter un sinistre majeur.", crew: "3 à 4 sapeurs-pompiers" },
  CLOG:    { full: "Camion Logistique SDIS (CLOG)", role: "Poids lourd logistique assurant le réapprovisionnement massif en matériel sur les interventions de grande envergure.", crew: "2 sapeurs-pompiers" },
  VLOG:    { full: "Véhicule Logistique SDIS (VLOG)", role: "Fourgon logistique rapide pour acheminer consommables, tuyaux et renforts matériels sur zone.", crew: "2 sapeurs-pompiers" },
  COGEFFO: { full: "Véhicule Commando Génie Feux de Forêts (COGEFFO)", role: "Unité commando ouvrant des pare-feu par abattage, débroussaillage et brûlage tactique devant les incendies.", crew: "4 à 6 sapeurs-pompiers" },
  VFT:     { full: "Véhicule Feu Tactique (VFT)", role: "Équipe spécialisée allumant des contre-feux maîtrisés pour stopper la propagation d'un méga-feu.", crew: "3 spécialistes feu tactique" },
  MAH:     { full: "Moyen d'Accès en Hauteur SSLIA (MAH)", role: "Véhicule aéroportuaire à rampe d'évacuation rapide permettant de faire sortir les passagers d'un avion sinistré.", crew: "2 pompiers d'aéroport SSLIA" },
  VIML:    { full: "Véhicule d'Intervention Mousse Léger (VIML · SSLIA)", role: "Engin rapide mousse 4x4 dédié aux premières attaques sur pistes et incendies aéronautiques.", crew: "2 pompiers SSLIA" },
  VLCM:    { full: "Véhicule de Liaison Chef de Manœuvre (VLCM · SSLIA)", role: "Véhicule de commandement des opérations aéroportuaires coordonnant les engins VIM/VIML/MAH.", crew: "1 chef de manœuvre SSLIA" },
  VARE:    { full: "Véhicule Assistance Respiratoire et Éclairage (VARE)", role: "Recharge les bouteilles ARI sur place, ventile les locaux enfumés et éclaire les chantiers de nuit.", crew: "2 à 3 sapeurs-pompiers" },
  VAT:     { full: "Véhicule d'Assistance Technique (VAT · Atelier)", role: "Atelier mobile mécanique assurant l'entretien et le dépannage des engins de secours en opération.", crew: "2 mécaniciens SDIS" },
  VBAL:    { full: "Véhicule de Balisage et Signalisation (VBAL)", role: "Sécurise les accidents sur autoroutes et voies rapides par balisage lumineux et fléchage lourd.", crew: "2 sapeurs-pompiers" },
  VEC:     { full: "Véhicule Équipe Cynotechnique (VEC · SDIS)", role: "Transporte maîtres-chiens et chiens de recherche pour retrouver des personnes disparues ou ensevelies.", crew: "2 conducteurs cynotechniques" },
  VELD:    { full: "Véhicule d'Exploration de Longue Durée (VELD)", role: "Équipe dotée d'ARI à circuit fermé pour longues reconnaissances en tunnels, métros et grands sous-sols.", crew: "4 spécialistes ELD" },
  VIMP:    { full: "Véhicule d'Intervention en Milieu Périlleux (VIMP)", role: "Matériel spécialisé de sauvetage sur cordes et évacuation en hauteur ou profondeur (GRIMP).", crew: "4 à 5 sauveteurs IMP" },
  VLCG:    { full: "Véhicule de Liaison Chef de Groupe (VLCG)", role: "Officier chef de groupe prenant le commandement opérationnel dès qu'un sinistre mobilise plusieurs engins.", crew: "1 officier chef de groupe" },
  VLTT_SP: { full: "Véhicule de Liaison Tout-Terrain SDIS (VLTT SP)", role: "4x4 de reconnaissance forestière et de renfort d'équipage en zones non carrossables.", crew: "2 à 4 sapeurs-pompiers" },
  VLRV:    { full: "Véhicule Léger Radio Vétérinaire (VLRV)", role: "Vétérinaire sapeur-pompier assurant les soins d'urgence, la télé-anesthésie et la sécurisation d'animaux en détresse.", crew: "1 vétérinaire SP" },
  VRM:     { full: "Véhicule Radio Médicalisé (VRM · SSSM)", role: "Médecin sapeur-pompier intervenant en urgence pour stabiliser les victimes graves avant évacuation.", crew: "1 médecin + 1 infirmier SP" },
  VNOVI:   { full: "Véhicule Nombreuses Victimes (V-NOVI)", role: "Camion médical SDIS déployant lots de triage, oxygénothérapie collective et équipements PMA sur plan NOVI.", crew: "2 à 3 sapeurs-pompiers" },
  VPCEG:   { full: "Véhicule Porte-Cellule Grue (VPCEG)", role: "Porte-cellule ampliroll muni d'une grue hydraulique facilitant la dépose de berces et la manutention lourde.", crew: "2 sapeurs-pompiers" },
  VSAT:    { full: "Véhicule Satellite SDIS (VSAT)", role: "Établit une couverture radio/données par satellite en zone blanche lors de catastrophes majeures.", crew: "2 opérateurs transmissions" },
  VSI:     { full: "Véhicule de Soutien aux Intervenants (VSI)", role: "Ravitaille, réhydrate et assure le soutien sanitaire des personnels engagés sur sinistres prolongés.", crew: "2 personnels SSSM" },
  VSN:     { full: "Véhicule de Secours Nautiques (VSN)", role: "Tracte les embarcations de sauvetage et transporte l'équipe de sauveteurs aquatiques sur cours d'eau et littoraux.", crew: "3 sauveteurs aquatiques" },
  VSRL:    { full: "Véhicule de Secours Routier Léger (VSRL)", role: "Fourgon agile de désincarcération rapide et balisage sur accidents de la circulation.", crew: "3 sapeurs-pompiers" },
  VSRS:    { full: "Véhicule de Secours Routier Super (VSRS)", role: "Camion de désincarcération lourde doté de vérins haute puissance et treuil pour poids-lourds et autocars.", crew: "3 à 4 sapeurs-pompiers" },
  CE_COGEFFO:{ full: "Cellule Commando Génie Feux de Forêts (CeCOGEFFO)", role: "Berce contenant matériel de forestage, tronçonneuses lourdes et équipement de brûlage dirigé.", crew: "Porteur VPCE (2 SP)" },
  CE_EMB:  { full: "Cellule Embarcations (CeEMB)", role: "Berce transportant plusieurs barques de sauvetage pour reconnaissances et évacuations lors d'inondations massives.", crew: "Porteur VPCE (2 SP)" },
  DEV_BAL: { full: "Dévidoir de Balisage (DEV BAL)", role: "Remorque d'appoint permettant jusqu'à 10 balisages routiers consécutifs sur accidents en chaîne.", crew: "Tractée depuis caserne" },
  REX:     { full: "Robot Extincteur Remorquable (REX)", role: "Robot d'extinction téléopéré sur remorque pour attaquer les feux à haut risque thermique sans exposer le personnel.", crew: "Tracté depuis caserne" },
  R_SAT:   { full: "Remorque Satellite (rSAT)", role: "Remorque antenne satellite rétablissant les communications opérationnelles en zone sans réseau.", crew: "Tractée depuis caserne" },
  ULS:     { full: "Unité Légère de Secours (ULS)", role: "Buggy/UTV tout-terrain sur remorque dédié aux extractions rapides hors-piste et en haute montagne.", crew: "Tractée depuis caserne" },
  TRACTO:  { full: "Tracto-niveleur Sécurité Civile (TRACTO)", role: "Engin chenillé ouvrant des pistes forestières et créant des layons pare-feu pour stopper les incendies.", crew: "2 sapeurs-sauveteurs UIISC" },
  UFR:     { full: "Unité de Fabrication de Retardant (UFR · Sécurité Civile)", role: "Produit et achemine de grandes quantités de produit retardant pour alimenter les engins de lutte contre le feu.", crew: "2 à 3 sapeurs-sauveteurs" },
  VDIP:    { full: "Véhicule de Détection, Identification & Prélèvement (VDIP)", role: "Laboratoire mobile Sécurité Civile caractérisant les agents Nucléaires, Radiologiques, Biologiques et Chimiques.", crew: "3 spécialistes NRBC" },
  VTMR:    { full: "Véhicule Transport Marchandises & Ravitaillement (VTMR)", role: "Camion logistique Sécurité Civile acheminant restauration, vivres et matériel sur crises de longue durée.", crew: "2 sapeurs-sauveteurs" },
  CG:      { full: "Commandement de Groupement (CG · FDO)", role: "Achemine un capitaine de gendarmerie ou commandant de police pour diriger un groupement FDO.", crew: "1 officier supérieur FDO" },
  CO:      { full: "Commandement d'Opération (CO · FDO)", role: "Achemine un commandant de gendarmerie ou commissaire de police pour commander une opération d'ampleur.", crew: "1 commissaire / commandant" },
  CU:      { full: "Commandement d'Unité (CU · FDO)", role: "Achemine un lieutenant de gendarmerie ou capitaine de police pour encadrer les équipages sur place.", crew: "1 officier chef d'unité" },
  TC_PN:   { full: "Terminal Car de Police Nationale (TC PN)", role: "Fourgon de police-secours luttant contre la délinquance, gérant les conflits et sécurisant les accidents.", crew: "3 à 5 policiers nationaux" },
  TV_PN:   { full: "Terminal Voiture de Police Nationale (TV PN)", role: "Voiture de patrouille Police Nationale assurant primo-interventions, sécurisations et interpellations.", crew: "2 à 3 policiers nationaux" },
  TM_PN:   { full: "Terminal Moto de Police Nationale (TM PN)", role: "Motocycliste Police Nationale dédié à la surveillance d'axes, escortes prioritaires et interceptions.", crew: "1 motard Police Nationale" },
  UTIL_GN: { full: "Utilitaire de Gendarmerie Nationale (UTIL GN)", role: "Fourgonnette polyvalente de brigade : voie publique, balisage routier et sécurisation d'accidents.", crew: "2 à 3 gendarmes" },
  VA_INT:  { full: "Véhicule Armurerie Intervention (VA INT · FDO)", role: "Véhicule tactique réapprovisionnant en munitions et équipements les unités d'intervention sur crise majeure.", crew: "2 opérateurs tactiques" },
  VID:     { full: "Véhicule d'Intervention Déminage (VID · FDO)", role: "Achemine les démineurs des forces de l'ordre sur colis suspects et menaces explosives.", crew: "2 à 3 démineurs FDO" },
  VIS:     { full: "Véhicule d'Investigation Subaquatique (VIS · FDO)", role: "Enquêteurs plongeurs spécialisés dans les recherches d'indices, d'armes ou de victimes sous l'eau.", crew: "3 enquêteurs plongeurs" },
  VLTT_PN: { full: "Véhicule de Liaison Tout-Terrain Police Nationale (VLTT PN)", role: "4x4 Police Nationale intervenant en zones rurales, boisées ou terrains difficiles d'accès.", crew: "2 à 3 policiers nationaux" },
  VR:      { full: "Véhicule de Reconnaissance CRS (VR)", role: "Fourgon transportant les CRS sur opérations de maintien et de rétablissement de l'ordre.", crew: "6 à 8 policiers CRS" },
  VSA:     { full: "Véhicule de Soutien et d'Alimentation (VSA · FDO)", role: "Camion de soutien ravitaillant les compagnies CRS et escadrons de gendarmerie mobile sur le terrain.", crew: "2 personnels soutien FDO" },
  R_BP:    { full: "Remorque Barre-Pont (rBP · CRS / GM)", role: "Déploie rapidement des barrières métalliques lourdes pour verrouiller une rue lors d'une manifestation.", crew: "Tractée par VMO / VR" },
  TT_GN:   { full: "Terminal Transportable Vélo Gendarmerie (TT GN)", role: "VTT d'intervention offrant une grande mobilité dans les parcs, plages et centres piétons.", crew: "1 gendarme" },
  TT_PN:   { full: "Terminal Transportable Vélo Police Nationale (TT PN)", role: "VTT de patrouille urbaine agile pour interventions rapides en zones piétonnes et parcs.", crew: "1 policier" },
  VQUAD_GN:{ full: "Quad Gendarmerie PGHM (VQUAD GN)", role: "Quad tout-terrain des Pelotons de Gendarmerie de Haute Montagne pour recherches et sauvetages hors-piste.", crew: "1 à 2 gendarmes PGHM" },
  VQUAD_PN:{ full: "Quad Police CRS Montagne (VQUAD PN)", role: "Quad tout-terrain des CRS Montagne pour secours en zones escarpées, plages et massifs.", crew: "1 à 2 policiers CRS" },
  VSAV_BARI:     { full: "VSAV Bariatrique (SDIS)", role: "Ambulance SDIS équipée d'un brancard motorisé renforcé (jusqu'à 320 kg) pour évacuations médicales bariatriques.", crew: "3 sapeurs-pompiers" },
  VEX:           { full: "Véhicule d'Exhaure Grande Capacité (VEX)", role: "Camion de pompage très haut débit (6 000 L/min) dédié aux inondations majeures, tunnels et sous-sols noyés.", crew: "2 à 3 sapeurs-pompiers" },
  VCH:           { full: "Véhicule Chenillé Tout-Terrain (VCH)", role: "Engin amphibie chenillé type Hägglunds / Bandvagn pour secours en neige profonde, marais et zones isolées.", crew: "2 à 4 sapeurs-pompiers" },
  EPA_42:        { full: "Échelle Pivotante Automatique 42 m (EPA 42)", role: "Grande échelle de grande hauteur (42 m) pour sauvetages en façade d'Immeubles de Grande Hauteur (IGH).", crew: "3 sapeurs-pompiers" },
  PCC_FDF:       { full: "Poste de Commandement de Colonne FDF (PCC FDF)", role: "Camion PC tout-terrain coordonnant plusieurs groupes d'intervention sur feux de forêts de grande ampleur.", crew: "4 officiers & transmetteurs" },
  VPRO:          { full: "Véhicule de Protection / Bâchage (VPRO)", role: "Engin SDIS spécialisé dans la mise hors d'eau des toitures après tempête ou incendie et la sauvegarde des biens.", crew: "2 à 3 sapeurs-pompiers" },
  PELLE_SD:      { full: "Pelleteuse Sauvetage-Déblaiement USAR (PELLE SD)", role: "Engin de terrassement et déblaiement lourd sur chenilles pour ouvrir les accès sous décombres et éboulements.", crew: "2 spécialistes SD / USAR" },
  VCOM:          { full: "Véhicule Transmissions / Relais Radio Tactique (VCOM)", role: "Fourgon télécoms à mât pneumatique déployant des relais ANTARÈS / Nexus en zone blanche ou catastrophe.", crew: "2 transmetteurs SDIS" },
  SMUR_PED:      { full: "SMUR Pédiatrique & Néonatal (SAMU)", role: "Ambulance médicalisée dédiée aux transferts urgents néonataux et détresses vitales de l'enfant avec couveuse de réanimation.", crew: "Pédiatre urgentiste, puéricultrice & ambulancier" },
  SMUR_MOTO:     { full: "Moto Médicalisée SMUR (SAMU)", role: "Moto rapide permettant à un médecin urgentiste d'atteindre immédiatement une détresse vitale en trafic saturé.", crew: "1 médecin urgentiste" },
  VPSP:          { full: "VPSP Protection Civile / Croix-Rouge", role: "Véhicule de Premiers Secours à Personnes associatif renforçant le SUAP, les DPS événementiels et le Plan Blanc.", crew: "3 secouristes équipiers (PSE2)" },
  UMM:           { full: "Unité Médicale Mobile / PCA (SAMU / SC)", role: "Camion poste chirurgical avancé et réanimation de masse déployé sur catastrophes et tueries de masse.", crew: "5 médecins, IADE & infirmiers" },
  V_EFS:         { full: "Véhicule Établissement Français du Sang (V-EFS)", role: "Navette prioritaire acheminant poches de sang O-, plasma et plaquettes vers les déchocages et PMA.", crew: "1 conducteur agréé EFS" },
  CENTAURE:      { full: "Véhicule Blindé Polyvalent Centaure (Gendarmerie)", role: "Blindé à roues 4x4 modulaire (lame, tourelle optique, LBD/lacrymo) pour rétablissement de l'ordre et situations critiques.", crew: "3 à 8 gendarmes mobiles" },
  CANON_EAU:     { full: "Engin Lanceur d'Eau Lourd Police / CRS (CANON EAU)", role: "Camion citerne blindé haute pression équipé de canons à eau doubles pour dispersion et protection d'axes.", crew: "3 policiers CRS" },
  DOUANE:        { full: "Patrouille des Douanes Françaises (DOUANE)", role: "Équipage des Douanes assurant la surveillance portuaire, routière, la saisie de stupéfiants et le contrôle du fret.", crew: "2 agents des Douanes" },
  SENTINELLE:    { full: "Patrouille Militaire Sentinelle (ARMÉE)", role: "Section militaire déployée sur le territoire national pour protéger gares, aéroports et sites sensibles contre le terrorisme.", crew: "4 militaires Sentinelle" },
  POL_EQUESTRE:  { full: "Brigade Équestre FDO (POL ÉQUESTRE)", role: "Patrouille montée offrant une visibilité élevée dans les parcs, forêts, plages et grands rassemblements.", crew: "2 cavaliers FDO" },
  VOITURE_RADAR: { full: "Voiture-Radar ETM Banalisée (VOITURE RADAR)", role: "Véhicule banalisé équipé de capteurs vitesse embarqués pour la sécurité et le contrôle automatisé des axes.", crew: "1 à 2 agents FDO" },
  V_CYNO_EXPLO:  { full: "Véhicule Cynophile Détection Explosifs (CYNO EXPLO)", role: "Unité cynotechnique spécialisée dans la recherche d'explosifs sur bagages, colis suspects et grands événements.", crew: "2 maîtres-chiens & 2 chiens NEDEX" },
  ABEILLE:       { full: "Remorqueur Haute Mer / Assistance (ABEILLE)", role: "Puissant remorqueur de haute mer pour assistance aux navires en avarie, remorquage lourd et canons incendie mer.", crew: "10 marins sauveteurs" },
  JET_SKI_SAUV:  { full: "Jet-Ski / Scooter de Sauvetage (JET-SKI)", role: "Véhicule nautique à moteur agile avec planche de sauvetage pour extractions rapides dans les vagues et les 300 m.", crew: "1 à 2 sauveteurs aquatiques" },
  AEROGLISSEUR:  { full: "Aéroglisseur de Secours (AÉROGLISSEUR)", role: "Embarcation amphibie sur coussin d'air évoluant sur vasières, estrans à marée basse, glaces et rues inondées.", crew: "2 à 3 sauveteurs" },
  CAIMAN_MN:     { full: "Hélicoptère Caïman NH90 Marine Nationale (CAÏMAN MN)", role: "Hélicoptère lourd tout-temps de sauvetage en haute mer avec double treuil, FLIR et capacité d'emport sanitaire.", crew: "4 membres d'équipage Marine Nationale" },
  AVION_RECON:   { full: "Avion Reconnaissance Maritime Surmar (AVION SURMAR)", role: "Avion patrouilleur maritime Falcon/Surmar repérant naufragés, radeaux de survie et nappes de pollution au large.", crew: "4 personnels aéronavale" },
  DEP_PL:        { full: "Dépanneuse Poids Lourds Lourde (DÉPANNEUSE PL)", role: "Porteur lourd équipé de flèche télescopique et fourche panier pour remorquer semi-remorques, bus et autocars.", crew: "1 à 2 dépanneurs PL" },
  SNCF_INFRA:    { full: "Véhicule Rail-Route / Caténaire (SNCF RÉSEAU)", role: "Camion nacelle rail-route spécialisé dans la consignation caténaire 25 kV et la sécurisation des voies ferrées.", crew: "2 à 3 techniciens SNCF Réseau" },
  FOURRIERE:     { full: "Camion Plateau Fourrière (FOURRIÈRE)", role: "Véhicule d'enlèvement rapide dégageant les voitures gênantes, épaves et véhicules en stationnement dangereux.", crew: "1 opérateur fourrière" },
  ELAGUEUSE:     { full: "Camion Élagage & Nacelle Forestière (ÉLAGUEUSE)", role: "Véhicule équipé d'un bras d'élagage et broyeur pour dégager troncs lourds et branches menaçantes après tempête.", crew: "2 élagueurs spécialisés" },
  GROUPE_ELEC:   { full: "Camion Groupe Électrogène Secours (GROUPE ÉLEC)", role: "Centrale électrique mobile alimentant hôpitaux, PMA, relais radio et quartiers coupés du réseau.", crew: "2 techniciens énergie" },
  FOURGON_ANIM:  { full: "Fourgon Capture Animale / Faune Sauvage (CAPTURE ANIM.)", role: "Véhicule équipé de cages de contention et filets pour capturer sangliers, reptiles et faune sauvage errante.", crew: "2 spécialistes capture animale" },
  VMA:           { full: "Véhicule Mousse Aéroportuaire Lourd Panther 12 000 L (VMA)", role: "Engin 6x6 haute puissance avec canon de toit mousse et bouclier thermique pour feux d'aéronefs et dépôts hydrocarbures.", crew: "3 pompiers d'aéroport SSLIA" },
  CHENILLETTE:   { full: "Chenillette Neige & Avalanche Haute Montagne (CHENILLETTE)", role: "Véhicule chenillé grand froid progressant en poudreuse et congères sur avalanches et secteurs isolés.", crew: "2 à 4 sapeurs-pompiers" },
  EPC:           { full: "Échelle Pivotante Combinée 32 m (EPC)", role: "Grande échelle à bras articulé et nacelle permettant franchissements de toitures, balcons et sauvetages complexes.", crew: "3 sapeurs-pompiers" },
  V_POMP_GD:     { full: "Camion Moto-Pompe Grand Débit 10 000 L/min (POMPE GD)", role: "Station de pompage mobile très haut débit pour assèchement de crues massives et alimentation colonnes incendie.", crew: "2 à 3 sapeurs-pompiers" },
  BERCE_CARB:    { full: "Camion / Berce Avitailleur Carburant de Crise (BERCE CARB)", role: "Ravitaille groupes électrogènes hospitaliers, pompes de crue et engins engagés sur crises prolongées.", crew: "2 sapeurs-pompiers" },
  UMDH:          { full: "Unité Mobile de Décontamination Hospitalière (UMDH)", role: "Sas mobile de décontamination chimique et biologique déployé à l'entrée des urgences et PMA en Plan SEVESO / NRBC.", crew: "4 personnels hospitaliers NRBC" },
  AR_NEO:        { full: "Ambulance de Réanimation Néonatale (AR NÉO)", role: "Unité mobile de néonatologie avec couveuse de réanimation intensive et transfert inter-CHU sécurisé.", crew: "Néonatologiste, puéricultrice & ambulancier" },
  AVION_EVASAN:  { full: "Avion Sanitaire Évacuation Longue Distance (AVION EVASAN)", role: "Bi-turbopropulseur médicalisé assurant l'évacuation rapide de patients critiques vers les CHU inter-régionaux.", crew: "Équipage aérien & équipe médicale SMUR" },
  SUGE:          { full: "Équipe Sûreté Ferroviaire SNCF (SUGE)", role: "Agents armés de la Sûreté Générale SNCF sécurisant gares, rames et interventions sur le réseau ferré.", crew: "2 à 3 agents SUGE SNCF" },
  V_SONAR:       { full: "Vedette Sonar / Recherche Subaquatique Gendarmerie (V-SONAR)", role: "Vedette équipée d'un sonar remorqué haute définition localisant véhicules immergés, épaves et disparus.", crew: "3 gendarmes nautiques & plongeurs" },
  TMA:           { full: "Fourgon DIR / Autoroute avec Atténuateur de Chocs (TMA)", role: "Véhicule de protection mobile à coussin d'impact et panneau lumineux sécurisant voies rapides et carambolages.", crew: "2 agents DIR / autoroute" },
  CITERNE_EAU_POTABLE: { full: "Citerne Mobile d'Eau Potable Collectivités (CITERNE EAU)", role: "Citerne alimentaire assurant la distribution d'eau potable aux hôpitaux, EHPAD et communes après coupure ou crue.", crew: "1 à 2 agents service des eaux" }
};

// Livrée et silhouette de chaque type
const VEH_STYLE = {
  VSAV:  { shape: "van",    body: "#d32f2f", stripe: "#ffffff", light: "blue" },
  VTU:   { shape: "van",    body: "#d32f2f", stripe: "#ffffff", light: "blue" },
  FPT:   { shape: "truck",  body: "#c62828", stripe: "#ffffff", light: "blue" },
  FPTSR: { shape: "truck",  body: "#b71c1c", stripe: "#ffd54f", light: "blue" },
  EPA:   { shape: "ladder", body: "#c62828", stripe: "#ffffff", light: "blue" },
  CCF:   { shape: "ccf",    body: "#c62828", stripe: "#ffffff", light: "blue" },
  SAV:   { shape: "van",    body: "#d32f2f", stripe: "#29b6f6", light: "blue" },
  VL:    { shape: "car",    body: "#d32f2f", stripe: "#ffffff", light: "blue" },
  VPC:   { shape: "truck",  body: "#c62828", stripe: "#7e57c2", light: "blue" },
  SMUR:  { shape: "car",    body: "#f5f5f5", stripe: "#1e88e5", light: "blue", stripe2: "#ff7043" },
  AMB:   { shape: "van",    body: "#fafafa", stripe: "#1e88e5", light: "blue" },
  POLICE:{ shape: "car",    body: "#f5f5f5", stripe: "#1565c0", light: "blue", stripe2: "#e53935" },
  GEND:  { shape: "car",    body: "#1a3c8c", stripe: "#ffffff", light: "blue" },
  PM:    { shape: "suv34",  body: "#f8fafc", stripe: "#0284c7", light: "blue" },
  DIRNO: { shape: "pickup",   body: "#fafafa", stripe: "#ff8f00", light: "orange" },
  DIR:   { shape: "pickup",   body: "#fafafa", stripe: "#ff8f00", light: "orange" },
  ENEDIS:{ shape: "van",      body: "#fafafa", stripe: "#00a8a8", light: "orange" },
  GAZ:   { shape: "van",      body: "#fafafa", stripe: "#1e88e5", light: "orange", stripe2: "#ffc400" },
  EAU:   { shape: "van",      body: "#fafafa", stripe: "#0288d1", light: "orange" },
  DEP:   { shape: "tow",      body: "#ffb300", stripe: "#263238", light: "orange" },
  SALEUSE:{ shape: "plowsalt34", body: "#f97316", stripe: "#ffffff", light: "orange" },
  DENEIG:{ shape: "plowsalt34", body: "#f59e0b", stripe: "#1e293b", light: "orange" },
  BALAY: { shape: "sweeper34",  body: "#f8fafc", stripe: "#eab308", light: "orange" },
  HYDROC:{ shape: "tanker34",   body: "#0288d1", stripe: "#facc15", light: "orange" },
  VDEP:  { shape: "van34",      body: "#f8fafc", stripe: "#f59e0b", light: "orange" },
  GRUE:  { shape: "truck34",    body: "#f59e0b", stripe: "#ea580c", light: "orange" },
  VSAV_BARI:     { shape: "van",       body: "#d32f2f", stripe: "#facc15", light: "blue" },
  VEX:           { shape: "truck34",   body: "#b91c1c", stripe: "#38bdf8", light: "blue" },
  VCH:           { shape: "truck34",   body: "#dc2626", stripe: "#ffffff", light: "blue" },
  EPA_42:        { shape: "ladder",    body: "#c62828", stripe: "#ffffff", light: "blue" },
  PCC_FDF:       { shape: "truck34",   body: "#b91c1c", stripe: "#f97316", light: "blue" },
  VPRO:          { shape: "van34",     body: "#dc2626", stripe: "#38bdf8", light: "blue" },
  PELLE_SD:      { shape: "truck34",   body: "#b45309", stripe: "#facc15", light: "blue" },
  VCOM:          { shape: "van34",     body: "#7c3aed", stripe: "#facc15", light: "blue" },
  SMUR_PED:      { shape: "van34",     body: "#f8fafc", stripe: "#0ea5e9", light: "blue" },
  SMUR_MOTO:     { shape: "moto34",    body: "#facc15", stripe: "#0284c7", light: "blue" },
  VPSP:          { shape: "van34",     body: "#f8fafc", stripe: "#f97316", light: "blue" },
  UMM:           { shape: "truck34",   body: "#f8fafc", stripe: "#0284c7", light: "blue" },
  V_EFS:         { shape: "van34",     body: "#f8fafc", stripe: "#dc2626", light: "blue" },
  CENTAURE:      { shape: "armored34", body: "#1e3a8a", stripe: "#ef4444", light: "blue" },
  CANON_EAU:     { shape: "truck34",   body: "#1d4ed8", stripe: "#ffffff", light: "blue" },
  DOUANE:        { shape: "car",       body: "#f8fafc", stripe: "#15803d", light: "blue" },
  SENTINELLE:    { shape: "van34",     body: "#4d7c0f", stripe: "#3f6212", light: null },
  POL_EQUESTRE:  { shape: "van34",     body: "#0f766e", stripe: "#1e3a8a", light: "blue" },
  VOITURE_RADAR: { shape: "car",       body: "#334155", stripe: "#94a3b8", light: null },
  V_CYNO_EXPLO:  { shape: "van34",     body: "#1e40af", stripe: "#facc15", light: "blue" },
  ABEILLE:       { shape: "boat34",    body: "#0369a1", stripe: "#facc15", light: "blue" },
  JET_SKI_SAUV:  { shape: "boat34",    body: "#ea580c", stripe: "#facc15", light: "blue" },
  AEROGLISSEUR:  { shape: "boat34",    body: "#0284c7", stripe: "#ea580c", light: "blue" },
  CAIMAN_MN:     { shape: "heli34",    body: "#1e3a8a", stripe: "#dc2626", light: "blue" },
  AVION_RECON:   { shape: "plane34",   body: "#f8fafc", stripe: "#1d4ed8", light: "blue" },
  DEP_PL:        { shape: "tow",       body: "#f59e0b", stripe: "#1e293b", light: "orange" },
  SNCF_INFRA:    { shape: "truck34",   body: "#f8fafc", stripe: "#0f766e", light: "orange" },
  FOURRIERE:     { shape: "tow",       body: "#f8fafc", stripe: "#f59e0b", light: "orange" },
  ELAGUEUSE:     { shape: "truck34",   body: "#65a30d", stripe: "#facc15", light: "orange" },
  GROUPE_ELEC:   { shape: "truck34",   body: "#0891b2", stripe: "#facc15", light: "orange" },
  FOURGON_ANIM:  { shape: "van34",     body: "#b45309", stripe: "#facc15", light: "orange" },
  SOS:   { shape: "car",    body: "#fafafa", stripe: "#2e7d32", light: null },
  SNSM:  { shape: "boat34", body: "#f97316", stripe: "#ffffff", light: "blue" },
  GMAR:  { shape: "boat34", body: "#172554", stripe: "#ffffff", light: "blue" },
  POLMAR: { shape: "boat34", body: "#1e3a8a", stripe: "#f97316", light: "blue" },
  BATEAU_POMPE: { shape: "boat34", body: "#dc2626", stripe: "#facc15", light: "blue" },
  BLS:   { shape: "boat34", body: "#ef4444", stripe: "#facc15", light: "blue" },
  VSM:   { shape: "boat34", body: "#f8fafc", stripe: "#0ea5e9", light: "blue" },
  BFL:   { shape: "boat34", body: "#1e3a8a", stripe: "#3b82f6", light: "blue" },
  PF:    { shape: "van34",  body: "#1e293b", stripe: "#94a3b8", light: null },
  DRONE: { shape: "drone34", body: "#dc2626", stripe: "#facc15", light: "blue" },
  CANADAIR: { shape: "plane34", body: "#facc15", stripe: "#dc2626", light: "blue" },
  DASH:  { shape: "plane34", body: "#f8fafc", stripe: "#dc2626", light: "blue" },
  ROBOT_SP: { shape: "robot34", body: "#b91c1c", stripe: "#facc15", light: "blue" },
  VPL:   { shape: "van34",  body: "#c8102e", stripe: "#0284c7", light: "blue" },
  CMIC:  { shape: "truck34", body: "#eab308", stripe: "#dc2626", light: "blue" },
  PMA_BUS: { shape: "truck34", body: "#f8fafc", stripe: "#0ea5e9", light: "blue" },
  ERIS:  { shape: "armored34", body: "#0f172a", stripe: "#2563eb", light: "blue" },
  TP_PEN: { shape: "van34", body: "#f8fafc", stripe: "#1e3a8a", light: "blue" },
  HBE:   { shape: "heli34", body: "#f97316", stripe: "#facc15", light: "blue" },
  BEA:   { shape: "ladder34", body: "#b91c1c", stripe: "#facc15", light: "blue" },
  BAC:   { shape: "sport34", body: "#1e293b", stripe: "#3b82f6", light: "blue" },
  MPR:   { shape: "trailer34", body: "#c8102e", stripe: "#0284c7", light: "blue" },
  R_VEN: { shape: "trailer34", body: "#c8102e", stripe: "#f97316", light: "blue" },
  EMB:   { shape: "trailer34", body: "#c8102e", stripe: "#0ea5e9", light: "blue" },
  CE_EMUL: { shape: "trailer34", body: "#b91c1c", stripe: "#facc15", light: "blue" },
  CE_RCH:  { shape: "trailer34", body: "#eab308", stripe: "#dc2626", light: "blue" },
  CE_SD:   { shape: "trailer34", body: "#b45309", stripe: "#facc15", light: "blue" },
  CE_NOVI: { shape: "trailer34", body: "#c8102e", stripe: "#38bdf8", light: "blue" },
  CE_REV:  { shape: "trailer34", body: "#475569", stripe: "#facc15", light: "blue" },
  R_SSE:   { shape: "trailer34", body: "#f8fafc", stripe: "#0284c7", light: "blue" },
  CCRM:    { shape: "truck34",   body: "#c8102e", stripe: "#facc15", light: "blue" },
  CCGC:    { shape: "truck34",   body: "#b91c1c", stripe: "#facc15", light: "blue" },
  FPTGP:   { shape: "truck34",   body: "#991b1b", stripe: "#facc15", light: "blue" },
  VIM:     { shape: "truck34",   body: "#dc2626", stripe: "#bef264", light: "blue" },
  FSD:     { shape: "truck34",   body: "#b45309", stripe: "#facc15", light: "blue" },
  VPCE:    { shape: "truck34",   body: "#c8102e", stripe: "#facc15", light: "blue" },
  PSE:     { shape: "van34",     body: "#dc2626", stripe: "#f8fafc", light: "blue" },
  VPI:     { shape: "truck34",   body: "#ef4444", stripe: "#facc15", light: "blue" },
  VLI:     { shape: "suv34",     body: "#dc2626", stripe: "#facc15", light: "blue" },
  VLCC:    { shape: "suv34",     body: "#b91c1c", stripe: "#f8fafc", light: "blue" },
  VTP:     { shape: "van34",     body: "#dc2626", stripe: "#facc15", light: "blue" },
  VRAN:    { shape: "pickup34",  body: "#b45309", stripe: "#facc15", light: "blue" },
  VIRT:    { shape: "van34",     body: "#ca8a04", stripe: "#dc2626", light: "blue" },
  LORRY:   { shape: "trailer34", body: "#b91c1c", stripe: "#facc15", light: "blue" },
  R_LC:    { shape: "trailer34", body: "#dc2626", stripe: "#facc15", light: null },
  R_SR:    { shape: "trailer34", body: "#c8102e", stripe: "#facc15", light: "blue" },
  R_ATELIER:{ shape: "trailer34", body: "#475569", stripe: "#facc15", light: null },
  CE_DEV:  { shape: "trailer34", body: "#dc2626", stripe: "#facc15", light: null },
  CE_RAD:  { shape: "trailer34", body: "#eab308", stripe: "#1e293b", light: null },
  CE_LP:   { shape: "trailer34", body: "#0284c7", stripe: "#f97316", light: null },
  CE_PC:   { shape: "trailer34", body: "#c8102e", stripe: "#facc15", light: null },
  CE_SR:   { shape: "trailer34", body: "#b91c1c", stripe: "#facc15", light: null },
  CE_ELD:  { shape: "trailer34", body: "#475569", stripe: "#facc15", light: null },
  CE_LOG:  { shape: "trailer34", body: "#64748b", stripe: "#facc15", light: null },
  CE_CI:   { shape: "trailer34", body: "#dc2626", stripe: "#facc15", light: null },
  PLSSE:   { shape: "truck34",   body: "#eab308", stripe: "#0ea5e9", light: "blue" },
  VSSE:    { shape: "van34",     body: "#eab308", stripe: "#16a34a", light: "blue" },
  VSL:     { shape: "suv34",     body: "#f8fafc", stripe: "#1d4ed8", light: null },
  AR:      { shape: "van34",     body: "#eab308", stripe: "#16a34a", light: "blue" },
  PVP:     { shape: "armored34", body: "#1e3a8a", stripe: "#60a5fa", light: "blue" },
  VCT:     { shape: "van34",     body: "#cbd5e1", stripe: "#1d4ed8", light: "blue" },
  VBC:     { shape: "armored34", body: "#172554", stripe: "#60a5fa", light: "blue" },
  VAAT:    { shape: "armored34", body: "#111827", stripe: "#3b82f6", light: "blue" },
  ABE:     { shape: "plane34",   body: "#facc15", stripe: "#dc2626", light: "blue" },
  CCFL:    { shape: "truck34",   body: "#dc2626", stripe: "#facc15", light: "blue" },
  CCFM:    { shape: "truck34",   body: "#c8102e", stripe: "#facc15", light: "blue" },
  CCFP:    { shape: "truck34",   body: "#991b1b", stripe: "#facc15", light: "blue" },
  CCFS13:  { shape: "truck34",   body: "#7f1d1d", stripe: "#facc15", light: "blue" },
  CCFU:    { shape: "truck34",   body: "#dc2626", stripe: "#facc15", light: "blue" },
  CCRL:    { shape: "truck34",   body: "#ef4444", stripe: "#facc15", light: "blue" },
  CCRMSR:  { shape: "truck34",   body: "#b91c1c", stripe: "#facc15", light: "blue" },
  DA:      { shape: "truck34",   body: "#c8102e", stripe: "#facc15", light: "blue" },
  FDGP:    { shape: "truck34",   body: "#991b1b", stripe: "#facc15", light: "blue" },
  CLOG:    { shape: "truck34",   body: "#b91c1c", stripe: "#facc15", light: "blue" },
  VLOG:    { shape: "van34",     body: "#dc2626", stripe: "#f8fafc", light: "blue" },
  COGEFFO: { shape: "truck34",   body: "#b45309", stripe: "#facc15", light: "blue" },
  VFT:     { shape: "truck34",   body: "#ea580c", stripe: "#facc15", light: "blue" },
  MAH:     { shape: "ladder34",  body: "#84cc16", stripe: "#dc2626", light: "blue" },
  VIML:    { shape: "truck34",   body: "#84cc16", stripe: "#dc2626", light: "blue" },
  VLCM:    { shape: "suv34",     body: "#84cc16", stripe: "#dc2626", light: "blue" },
  VARE:    { shape: "van34",     body: "#dc2626", stripe: "#f8fafc", light: "blue" },
  VAT:     { shape: "van34",     body: "#64748b", stripe: "#facc15", light: "orange" },
  VBAL:    { shape: "van34",     body: "#f59e0b", stripe: "#dc2626", light: "blue" },
  VEC:     { shape: "pickup34",  body: "#a16207", stripe: "#facc15", light: "blue" },
  VELD:    { shape: "truck34",   body: "#475569", stripe: "#f97316", light: "blue" },
  VIMP:    { shape: "van34",     body: "#dc2626", stripe: "#111827", light: "blue" },
  VLCG:    { shape: "suv34",     body: "#c8102e", stripe: "#facc15", light: "blue" },
  VLTT_SP: { shape: "suv34",     body: "#dc2626", stripe: "#facc15", light: "blue" },
  VLRV:    { shape: "suv34",     body: "#dc2626", stripe: "#16a34a", light: "blue" },
  VRM:     { shape: "suv34",     body: "#f8fafc", stripe: "#dc2626", light: "blue" },
  VNOVI:   { shape: "truck34",   body: "#dc2626", stripe: "#f8fafc", light: "blue" },
  VPCEG:   { shape: "truck34",   body: "#b91c1c", stripe: "#facc15", light: "blue" },
  VSAT:    { shape: "van34",     body: "#dc2626", stripe: "#f8fafc", light: "blue" },
  VSI:     { shape: "van34",     body: "#dc2626", stripe: "#f8fafc", light: "blue" },
  VSN:     { shape: "van34",     body: "#dc2626", stripe: "#0284c7", light: "blue" },
  VSRL:    { shape: "van34",     body: "#ef4444", stripe: "#facc15", light: "blue" },
  VSRS:    { shape: "truck34",   body: "#991b1b", stripe: "#facc15", light: "blue" },
  CE_COGEFFO:{ shape: "trailer34", body: "#b45309", stripe: "#facc15", light: null },
  CE_EMB:  { shape: "trailer34", body: "#0284c7", stripe: "#f97316", light: null },
  DEV_BAL: { shape: "trailer34", body: "#f59e0b", stripe: "#dc2626", light: "orange" },
  REX:     { shape: "trailer34", body: "#b91c1c", stripe: "#facc15", light: "blue" },
  R_SAT:   { shape: "trailer34", body: "#7c3aed", stripe: "#f8fafc", light: null },
  ULS:     { shape: "trailer34", body: "#dc2626", stripe: "#facc15", light: "blue" },
  TRACTO:  { shape: "plowsalt34", body: "#f59e0b", stripe: "#1d4ed8", light: "blue" },
  UFR:     { shape: "truck34",   body: "#f59e0b", stripe: "#1d4ed8", light: "blue" },
  VDIP:    { shape: "truck34",   body: "#eab308", stripe: "#1d4ed8", light: "blue" },
  VTMR:    { shape: "truck34",   body: "#f59e0b", stripe: "#1d4ed8", light: "blue" },
  CG:      { shape: "suv34",     body: "#1e3a8a", stripe: "#f8fafc", light: "blue" },
  CO:      { shape: "sport34",   body: "#0f172a", stripe: "#60a5fa", light: "blue" },
  CU:      { shape: "suv34",     body: "#1d4ed8", stripe: "#f8fafc", light: "blue" },
  TC_PN:   { shape: "van34",     body: "#f8fafc", stripe: "#1d4ed8", light: "blue" },
  TV_PN:   { shape: "suv34",     body: "#f8fafc", stripe: "#1d4ed8", light: "blue" },
  TM_PN:   { shape: "moto34",    body: "#f8fafc", stripe: "#1d4ed8", light: "blue" },
  UTIL_GN: { shape: "van34",     body: "#1e3a8a", stripe: "#f8fafc", light: "blue" },
  VA_INT:  { shape: "armored34", body: "#111827", stripe: "#64748b", light: "blue" },
  VID:     { shape: "van34",     body: "#1e40af", stripe: "#facc15", light: "blue" },
  VIS:     { shape: "van34",     body: "#172554", stripe: "#38bdf8", light: "blue" },
  VLTT_PN: { shape: "suv34",     body: "#f8fafc", stripe: "#1d4ed8", light: "blue" },
  VR:      { shape: "van34",     body: "#1e3a8a", stripe: "#ef4444", light: "blue" },
  VSA:     { shape: "truck34",   body: "#1e3a8a", stripe: "#cbd5e1", light: "blue" },
  R_BP:    { shape: "trailer34", body: "#1e3a8a", stripe: "#f8fafc", light: null },
  TT_GN:   { shape: "moto34",    body: "#1e3a8a", stripe: "#f8fafc", light: "blue" },
  TT_PN:   { shape: "moto34",    body: "#f8fafc", stripe: "#1d4ed8", light: "blue" },
  VQUAD_GN:{ shape: "suv34",     body: "#1e3a8a", stripe: "#f8fafc", light: "blue" },
  VQUAD_PN:{ shape: "suv34",     body: "#f8fafc", stripe: "#1d4ed8", light: "blue" }
};

// Un engin a ses gyrophares allumés quand il roule vers l'intervention, est sur les lieux ou transporte une victime
function vehLightsOn(u){
  if (!u || !u.mission) return false;
  return ["go", "scene", "toHosp", "toGarage", "refill_go", "maritime_to_shore", "maritime_return_sea", "int_maritime_to_shore", "int_maritime_return_sea"].includes(u.phase);
}

// Silhouette SVG d'un engin (vue de profil, tournée vers la droite)
// Livrées réalistes (v0.97), inspirées des véhicules français réels :
//  - sapeurs-pompiers : rouge, bande rétroréfléchissante jaune à damiers rouges, chevrons à l'arrière ;
//  - SAMU / SMUR : blanc, damiers jaune / vert ou bande orange, inscription SAMU ;
//  - ambulances privées : blanc, bande bleue, étoile de vie ;
//  - Police nationale : blanc, bande bleue et liseré rouge ; Gendarmerie : bleu nuit, bande bleu / blanc ;
//  - services (DIRNO, Enedis, GRDF, eaux, dépannage) : couleurs d'entreprise, gyrophares orange.
// Livrées françaises réalistes en vue 3/4 avant (v1.00)
const VEH_LIVERY = {
  VSAV:     { shape: "van34",     body: "#c8102e", bumper: "#facc15", roof: "#f8fafc", band: "stripeY",  chevFront: true, label: "VSAV", lc: "#fff", rearChev: true },
  VTU:      { shape: "van34",     body: "#c8102e", bumper: "#f1f5f9", roof: "#c8102e", band: "stripeY",  chevFront: true, label: "VTU", lc: "#fff", short: true, ladderTop: true },
  SAV:      { shape: "van34",     body: "#c8102e", bumper: "#facc15", roof: "#c8102e", band: "stripeB",  chevFront: true, label: "PLONGEURS", lc: "#fff", boat: true },
  CYNO:     { shape: "van34",     body: "#c8102e", bumper: "#f1f5f9", roof: "#c8102e", band: "stripeY",  chevFront: true, label: "CYNO", lc: "#fff", short: true, vents: true },
  GRIMP:    { shape: "van34",     body: "#c8102e", bumper: "#facc15", roof: "#c8102e", band: "stripeY",  chevFront: true, label: "GRIMP", lc: "#fff", short: true },
  FPT:      { shape: "truck34",   body: "#c8102e", bumper: "#f1f5f9", shutter: "#facc15", chevFront: true, label: "FPT", reel: true },
  FPTL:     { shape: "truck34",   body: "#c8102e", bumper: "#f1f5f9", shutter: "#facc15", chevFront: true, label: "FPTL", short: true, ladderTop: true },
  FPTSR:    { shape: "truck34",   body: "#c8102e", bumper: "#facc15", shutter: "#facc15", chevFront: true, label: "FPTSR", reel: true, winch: true },
  VSR:      { shape: "truck34",   body: "#c8102e", bumper: "#facc15", shutter: "#facc15", chevFront: true, label: "VSR", short: true, winch: true },
  VPC:      { shape: "truck34",   body: "#c8102e", bumper: "#f1f5f9", shutter: "#e2e8f0", chevFront: true, label: "PC", mast: true },
  EPA:      { shape: "ladder34",  body: "#c8102e", bumper: "#facc15", shutter: "#facc15", chevFront: true },
  CCF:      { shape: "truck34",   body: "#c8102e", bumper: "#facc15", shutter: "#facc15", chevFront: true, offroad: true, rops: true, bullbar: true },
  CCFS:     { shape: "truck34",   body: "#c8102e", bumper: "#f8fafc", roof: "#f8fafc", shutter: "#facc15", chevFront: true, offroad: true, rops: true, bullbar: true, dualRear: true },
  FMOGP:    { shape: "truck34",   body: "#b91c1c", bumper: "#f1f5f9", shutter: "#facc15", chevFront: true, offroad: true, cannon: true, dualRear: true },
  VL:       { shape: "suv34",     body: "#c8102e", band: "stripeY", chevFront: true, label: "CDG", lc: "#fff", roofRails: true },
  CCI:      { shape: "truck34",   body: "#dc2626", bumper: "#1e293b", shutter: "#facc15", tank: true },
  CDHR:     { shape: "truck34",   body: "#dc2626", bumper: "#1e293b", shutter: "#facc15" },
  FPTSR_RR: { shape: "truck34",   body: "#b91c1c", bumper: "#f8fafc", shutter: "#facc15", band: "stripeY" },
  VSAVHR:   { shape: "van34",     body: "#dc2626", bumper: "#eab308", band: "stripeY" },
  VTUBAL:   { shape: "van34",     body: "#dc2626", bumper: "#1e293b", band: "stripeY" },

  SMUR:     { shape: "suv34",     body: "#f8fafc", band: "samuYG", chevFront: true, label: "SMUR", lc: "#1d4ed8", star: true, roofRails: true },
  UMH:      { shape: "van34",     body: "#f8fafc", bumper: "#1e293b", roof: "#f8fafc", band: "samuY", label: "SAMU", lc: "#1d4ed8", star: true, box: true },
  PCM:      { shape: "truck34",   body: "#e5e018", bumper: "#1e293b", shutter: "#d9d414", label: "SAMU", star: true, samuBox: true },
  CUMP:     { shape: "van34",     body: "#f8fafc", bumper: "#1e293b", roof: "#f8fafc", band: "samuY", chevFront: true, label: "CUMP", lc: "#1d4ed8", star: true, short: true },
  VLDSM:    { shape: "suv34",     body: "#eab308", band: "samuYG", chevFront: true, label: "DSM", lc: "#1d4ed8", star: true, roofRails: true },
  AMB:      { shape: "van34",     body: "#f8fafc", bumper: "#181c22", roof: "#f8fafc", band: "stripeK", label: "ASSU", lc: "#1565c0", star: true },
  SOS:      { shape: "suv34",     body: "#f8fafc", band: "stripeK", label: "VSL", lc: "#15803d", star: true, light: null },

  POLICE:   { shape: "suv34",     body: "#74808f", band: "policeFR", label: "POLICE", lc: "#fff", roofRails: true },
  GEND:     { shape: "suv34",     body: "#1b3b8c", band: "gendFR", chevFront: true, label: "GEND", lc: "#fff", roofRails: true },
  PM:       { shape: "suv34",     body: "#f8fafc", band: "stripeB", label: "PM", lc: "#fff", roofRails: true },
  PSIG:     { shape: "suv34",     body: "#1b3b8c", band: "gendFR", chevFront: true, label: "PSIG", lc: "#fff", roofRails: true },
  VRI:      { shape: "sport34",   body: "#1d4ed8", band: "gendFR", chevFront: true, label: "VRI", lc: "#fff" },
  MOTO:     { shape: "moto34",    body: "#1b3b8c", accent: "#d9f99d", trim: "#f8fafc" },
  MOTOPN:   { shape: "moto34",    body: "#f8fafc", accent: "#fde047", trim: "#1d4ed8" },
  CYNOFDO:  { shape: "van34",     body: "#1b3b8c", bumper: "#1e293b", roof: "#1b3b8c", band: "gendFR", chevFront: true, label: "CYNO", lc: "#fff", short: true, vents: true },
  MOBILAB:  { shape: "van34",     body: "#2e246e", bumper: "#1e293b", roof: "#2e246e", band: "stripeW", label: "PTS", lc: "#fff", short: true },
  GIGN:     { shape: "armored34", body: "#1e293b", band: "stripeB", label: "GIGN", lc: "#e2e8f0" },
  RAID:     { shape: "armored34", body: "#14161a", band: "stripeS", label: "RAID", lc: "#e2e8f0" },
  ELE:      { shape: "armored34", body: "#525c68", band: "policeFR", label: "ELE", lc: "#fff", ele: true },
  NEGO:     { shape: "suv34",     body: "#f8fafc", band: "stripeB", label: "NÉGO", lc: "#1e40af", roofRails: true },
  VBMO:     { shape: "armored34", body: "#1d4ed8", band: "stripeB", label: "VBMO", lc: "#fff" },
  VMO:      { shape: "van34",     body: "#1d4ed8", bumper: "#1e293b", roof: "#1d4ed8", band: "gendFR", label: "VMO", lc: "#fff", short: true },
  TPI:      { shape: "van34",     body: "#e2e8f0", bumper: "#1e293b", band: "policeFR", label: "TPI", lc: "#1e3a8a" },
  VLTT:     { shape: "suv34",     body: "#4d5e3c", band: "stripeW", label: "VLTT", lc: "#fff", roofRails: true },
  VLTP:     { shape: "suv34",     body: "#111827", band: "stripeS", label: "VLTP", lc: "#e2e8f0", roofRails: true },
  OPJ:      { shape: "suv34",     body: "#52525b", band: "stripeS", label: "OPJ", lc: "#fff", roofRails: true },
  DEMIN:    { shape: "van34",     body: "#f8fafc", bumper: "#1e293b", roof: "#f8fafc", band: "checksRW", label: "DÉMINAGE", lc: "#b91c1c", short: true },

  DIRNO:    { shape: "pickup34",   body: "#f8fafc", band: "chevO", light: "orange" },
  DIR:      { shape: "pickup34",   body: "#f8fafc", band: "chevO", light: "orange" },
  ENEDIS:   { shape: "van34",      body: "#1e5cc8", bumper: "#1e293b", roof: "#1e5cc8", band: "enedis", chevFront: true, label: "enedis", lc: "#fff", light: "orange", short: true },
  NACELLE:  { shape: "truck34",    body: "#1d4ed8", bumper: "#1e293b", band: "checksRW", label: "NACELLE", lc: "#fff", light: "orange" },
  GAZ:      { shape: "van34",      body: "#f8fafc", bumper: "#1e293b", roof: "#f8fafc", band: "grdf", chevFront: true, label: "GRDF", lc: "#00a3e0", light: "orange", short: true },
  EAU:      { shape: "van34",      body: "#f8fafc", bumper: "#1e293b", roof: "#f8fafc", band: "stripeB", chevFront: true, label: "EAU", lc: "#0288d1", light: "orange", short: true },
  DEP:      { shape: "tow34",      body: "#f8fafc", band: "checksK", chevFront: true, light: "orange" },
  SALEUSE:  { shape: "plowsalt34", body: "#f97316", hopper: "#f59e0b", band: "chevO", chevFront: true, label: "SALAGE", lc: "#fff", light: "orange" },
  DENEIG:   { shape: "plowsalt34", body: "#f97316", hopper: "#eab308", plow: true, band: "chevO", chevFront: true, label: "DÉNEIG.", lc: "#fff", light: "orange" },
  BALAY:    { shape: "sweeper34",  body: "#f8fafc", hopper: "#e2e8f0", band: "chevO", chevFront: true, label: "VOIRIE", lc: "#b45309", light: "orange" },
  HYDROC:   { shape: "tanker34",   body: "#0288d1", tank: "#cbd5e1", band: "chevO", chevFront: true, label: "HYDRO", lc: "#0f172a", light: "orange" },
  VDEP:     { shape: "van34",      body: "#f8fafc", bumper: "#1e293b", roof: "#f59e0b", band: "chevO", chevFront: true, label: "DÉPOLL", lc: "#0f172a", light: "orange", short: true },
  GRUE:     { shape: "truck34",    body: "#f59e0b", bumper: "#1e293b", shutter: "#334155", band: "chevO", chevFront: true, label: "GRUE 80T", lc: "#0f172a", light: "orange" },

  HELISMUR: { shape: "heli34",    body: "#eab308", nose: "#1e1b4b", tail: "#1e1b4b", med: true, light: "blue" },
  DRAGON:   { shape: "heli34",    body: "#facc15", nose: "#dc2626", tail: "#dc2626", stripe: "#dc2626", hoist: true, light: "blue" },
  HELIGEND: { shape: "heli34",    body: "#1b3b8c", nose: "#172554", tail: "#1b3b8c", stripe: "#fff", flir: true, hoist: true, light: "blue" },
  SNSM:     { shape: "boat34",    body: "#ea580c", cabin: "#f8fafc", stripe: "#ffffff", label: "SNSM", light: "blue" },
  GMAR:     { shape: "boat34",    body: "#172554", cabin: "#f8fafc", stripe: "#ef4444", tricolor: true, label: "GENDARMERIE", light: "blue" },
  POLMAR:   { shape: "boat34",    body: "#172554", cabin: "#f8fafc", stripe: "#f97316", label: "POLMAR", light: "blue" },
  BATEAU_POMPE: { shape: "boat34", body: "#dc2626", cabin: "#f8fafc", stripe: "#facc15", label: "BAT-POMPE", light: "blue" },
  BLS:      { shape: "boat34",    body: "#ef4444", cabin: "#f8fafc", stripe: "#facc15", label: "BLS SAV", light: "blue" },
  VSM:      { shape: "boat34",    body: "#f8fafc", cabin: "#f8fafc", stripe: "#0ea5e9", label: "VSM SAMU", light: "blue" },
  BFL:      { shape: "boat34",    body: "#1e3a8a", cabin: "#f8fafc", stripe: "#3b82f6", tricolor: true, label: "FLUVIALE", light: "blue" },
  PF:       { shape: "van34",     body: "#1e293b", bumper: "#0f172a", roof: "#1e293b", band: "stripeS", label: "PF · IML", lc: "#e2e8f0", light: null, short: true },
  DRONE:    { shape: "drone34",   body: "#dc2626", accent: "#facc15", label: "DRONE", light: "blue" },
  CANADAIR: { shape: "plane34",   body: "#facc15", wing: "#dc2626", tail: "#dc2626", floats: true, label: "CL-415", light: "blue" },
  DASH:     { shape: "plane34",   body: "#f8fafc", wing: "#dc2626", tail: "#1d4ed8", floats: false, label: "DASH-8", light: "blue" },
  ROBOT_SP: { shape: "robot34",   body: "#c8102e", accent: "#facc15", label: "COLOSSUS", light: "blue" },
  VPL:      { shape: "van34",     body: "#c8102e", bumper: "#facc15", roof: "#c8102e", band: "stripeB", chevFront: true, label: "VPL", lc: "#fff", boat: true },
  CMIC:     { shape: "truck34",   body: "#eab308", bumper: "#1e293b", shutter: "#dc2626", chevFront: true, label: "CMIC", lc: "#fff" },
  PMA_BUS:  { shape: "truck34",   body: "#f8fafc", bumper: "#0284c7", shutter: "#e0f2fe", band: "samuY", label: "BUS PMA", lc: "#0369a1", star: true, samuBox: true },
  ERIS:     { shape: "armored34", body: "#0f172a", band: "policeFR", label: "ERIS", lc: "#e2e8f0" },
  TP_PEN:   { shape: "van34",     body: "#f8fafc", bumper: "#1e293b", roof: "#1e3a8a", band: "gendFR", label: "TP PEN", lc: "#1e3a8a" },
  HBE:      { shape: "heli34",    body: "#f97316", nose: "#b91c1c", tail: "#facc15", stripe: "#facc15", hoist: true, light: "blue" },
  BEA:      { shape: "ladder34",  body: "#b91c1c", bumper: "#facc15", shutter: "#facc15", chevFront: true },
  BAC:      { shape: "sport34",   body: "#1e293b", band: "policeFR", label: "BAC", lc: "#fff" },
  MPR:      { shape: "trailer34", body: "#c8102e", pod: "#0284c7", accent: "#facc15", label: "MPR", lc: "#fff", isCell: false },
  R_VEN:    { shape: "trailer34", body: "#c8102e", pod: "#ea580c", accent: "#facc15", label: "rVEN", lc: "#fff", isCell: false },
  EMB:      { shape: "trailer34", body: "#c8102e", pod: "#0369a1", accent: "#f8fafc", label: "EMB", lc: "#fff", isCell: false },
  CE_EMUL:  { shape: "trailer34", body: "#c8102e", pod: "#dc2626", accent: "#facc15", label: "CeEMUL", lc: "#fff", isCell: true },
  CE_RCH:   { shape: "trailer34", body: "#c8102e", pod: "#eab308", accent: "#1e293b", label: "CeRCH", lc: "#1e293b", isCell: true },
  CE_SD:    { shape: "trailer34", body: "#c8102e", pod: "#b45309", accent: "#facc15", label: "CeSD", lc: "#fff", isCell: true },
  CE_NOVI:  { shape: "trailer34", body: "#c8102e", pod: "#0284c7", accent: "#f8fafc", label: "CeNOVI", lc: "#fff", isCell: true },
  CE_REV:   { shape: "trailer34", body: "#c8102e", pod: "#334155", accent: "#facc15", label: "CeREV", lc: "#fff", isCell: true },
  R_SSE:    { shape: "trailer34", body: "#f8fafc", pod: "#0284c7", accent: "#facc15", label: "rSSE", lc: "#fff", isCell: false },
  VSAV_BARI:     { shape: "van34",     body: "#c8102e", band: "samuY", label: "VSAV BARI", lc: "#fff", light: "blue" },
  VEX:           { shape: "truck34",   body: "#c8102e", label: "EXHAURE", lc: "#fff", light: "blue" },
  VCH:           { shape: "truck34",   body: "#dc2626", label: "CHENILLÉ", lc: "#fff", light: "blue" },
  EPA_42:        { shape: "ladder34",  body: "#c8102e", label: "EPA 42", lc: "#fff", light: "blue" },
  PCC_FDF:       { shape: "truck34",   body: "#b91c1c", label: "PCC FDF", lc: "#fff", light: "blue" },
  VPRO:          { shape: "van34",     body: "#c8102e", label: "VPRO", lc: "#fff", light: "blue" },
  PELLE_SD:      { shape: "truck34",   body: "#b45309", label: "USAR", lc: "#fff", light: "blue" },
  VCOM:          { shape: "van34",     body: "#7c3aed", label: "VCOM", lc: "#fff", light: "blue" },
  SMUR_PED:      { shape: "van34",     body: "#f8fafc", band: "samuY", label: "SMUR PÉD", lc: "#0284c7", light: "blue" },
  SMUR_MOTO:     { shape: "moto34",    body: "#facc15", label: "SMUR MOTO", lc: "#0f172a", light: "blue" },
  VPSP:          { shape: "van34",     body: "#f8fafc", label: "VPSP", lc: "#ea580c", light: "blue" },
  UMM:           { shape: "truck34",   body: "#f8fafc", label: "UMM PCA", lc: "#0369a1", light: "blue" },
  V_EFS:         { shape: "van34",     body: "#f8fafc", label: "EFS SANG", lc: "#dc2626", light: "blue" },
  CENTAURE:      { shape: "armored34", body: "#1e3a8a", band: "policeFR", label: "CENTAURE", lc: "#fff", light: "blue" },
  CANON_EAU:     { shape: "truck34",   body: "#1d4ed8", band: "policeFR", label: "CANON EAU", lc: "#fff", light: "blue" },
  DOUANE:        { shape: "suv34",     body: "#f8fafc", label: "DOUANES", lc: "#15803d", light: "blue" },
  SENTINELLE:    { shape: "van34",     body: "#4d7c0f", label: "SENTINELLE", lc: "#fff", light: null },
  POL_EQUESTRE:  { shape: "van34",     body: "#0f766e", label: "ÉQUESTRE", lc: "#fff", light: "blue" },
  VOITURE_RADAR: { shape: "suv34",     body: "#334155", label: "RADAR ETM", lc: "#fff", light: null },
  V_CYNO_EXPLO:  { shape: "van34",     body: "#1e40af", label: "CYNO EXPLO", lc: "#fff", light: "blue" },
  ABEILLE:       { shape: "boat34",    body: "#0369a1", label: "ABEILLE", lc: "#fff", light: "blue" },
  JET_SKI_SAUV:  { shape: "boat34",    body: "#ea580c", label: "JET-SKI", lc: "#fff", light: "blue" },
  AEROGLISSEUR:  { shape: "boat34",    body: "#0284c7", label: "AÉROGLIS.", lc: "#fff", light: "blue" },
  CAIMAN_MN:     { shape: "heli34",    body: "#1e3a8a", label: "CAÏMAN MN", lc: "#fff", light: "blue" },
  AVION_RECON:   { shape: "plane34",   body: "#f8fafc", label: "SURMAR", lc: "#1d4ed8", light: "blue" },
  DEP_PL:        { shape: "tow34",     body: "#f59e0b", label: "DÉP. PL", lc: "#0f172a", light: "orange" },
  SNCF_INFRA:    { shape: "truck34",   body: "#f8fafc", label: "SNCF", lc: "#0f766e", light: "orange" },
  FOURRIERE:     { shape: "tow34",     body: "#f8fafc", label: "FOURRIÈRE", lc: "#b45309", light: "orange" },
  ELAGUEUSE:     { shape: "truck34",   body: "#65a30d", label: "ÉLAGUEUSE", lc: "#fff", light: "orange" },
  GROUPE_ELEC:   { shape: "truck34",   body: "#0891b2", label: "GRP ÉLEC", lc: "#fff", light: "orange" },
  FOURGON_ANIM:  { shape: "van34",     body: "#b45309", label: "FAUNE", lc: "#fff", light: "orange" },
  VMA:           { shape: "truck34",   body: "#dc2626", label: "PANTHER", lc: "#fff", light: "blue" },
  CHENILLETTE:   { shape: "truck34",   body: "#b91c1c", label: "NEIGE", lc: "#fff", light: "blue" },
  EPC:           { shape: "ladder34",  body: "#c62828", label: "EPC 32", lc: "#fff", light: "blue" },
  V_POMP_GD:     { shape: "truck34",   body: "#b91c1c", label: "POMPE GD", lc: "#fff", light: "blue" },
  BERCE_CARB:    { shape: "tanker34",  body: "#ea580c", label: "CARB", lc: "#fff", light: "blue" },
  UMDH:          { shape: "truck34",   body: "#f8fafc", label: "UMDH", lc: "#eab308", light: "blue" },
  AR_NEO:        { shape: "van34",     body: "#f8fafc", label: "AR NÉO", lc: "#0284c7", light: "blue" },
  AVION_EVASAN:  { shape: "plane34",   body: "#f8fafc", label: "EVASAN", lc: "#0284c7", light: "blue" },
  SUGE:          { shape: "suv34",     body: "#f8fafc", label: "SUGE", lc: "#1e3a8a", light: "blue" },
  V_SONAR:       { shape: "boat34",    body: "#1e3a8a", label: "SONAR", lc: "#fff", light: "blue" },
  TMA:           { shape: "truck34",   body: "#f8fafc", label: "TMA DIR", lc: "#f59e0b", light: "orange" },
  CITERNE_EAU_POTABLE: { shape: "tanker34", body: "#f8fafc", label: "EAU POT.", lc: "#0891b2", light: "orange" }
};

// Sprites PNG haute fidélité uniformes 3/4 avant-gauche (assets/vehicles/*.png — 210 engins, aéronefs, remorques & cellules)
const VEH_SPRITES = {
  VSAV: "VSAV", VSAVHR: "VSAVHR", VTU: "VTU", VTUBAL: "VTUBAL", SAV: "SAV", CYNO: "CYNO", CYNOFDO: "CYNOFDO", GRIMP: "GRIMP",
  FPT: "FPT", FPTL: "FPTL", FPTSR: "FPTSR", FPTSR_RR: "FPTSR_RR", VSR: "VSR", VPC: "VPC", EPA: "EPA",
  CCF: "CCF", CCFS: "CCFS", CCI: "CCI", CDHR: "CDHR", FMOGP: "FMOGP", VL: "VL",
  CCRM: "CCRM", CCGC: "CCGC", FPTGP: "FPTGP", VIM: "VIM", FSD: "FSD", VPCE: "VPCE",
  PSE: "PSE", VPI: "VPI", VLI: "VLI", VLCC: "VLCC", VTP: "VTP", VRAN: "VRAN", VIRT: "VIRT", LORRY: "LORRY",
  DRONE: "VDRONE", VDRONE: "VDRONE", DRONE_UAV: "DRONE", CANADAIR: "CANADAIR", DASH: "DASH", HBE: "HBE", BEA: "BEA", ROBOT_SP: "ROBOT_SP", VPL: "VPL", CMIC: "CMIC",
  ABE: "ABE", CCFL: "CCFL", CCFM: "CCFM", CCFP: "CCFP", CCFS13: "CCFS13", CCFU: "CCFU", CCRL: "CCRL", CCRMSR: "CCRMSR",
  DA: "DA", FDGP: "FDGP", CLOG: "CLOG", VLOG: "VLOG", COGEFFO: "COGEFFO", VFT: "VFT", MAH: "MAH", VIML: "VIML", VLCM: "VLCM",
  VARE: "VARE", VAT: "VAT", VBAL: "VBAL", VEC: "VEC", VELD: "VELD", VIMP: "VIMP", VLCG: "VLCG", VLTT_SP: "VLTT_SP",
  VLRV: "VLRV", VRM: "VRM", VNOVI: "VNOVI", VPCEG: "VPCEG", VSAT: "VSAT", VSI: "VSI", VSN: "VSN", VSRL: "VSRL", VSRS: "VSRS",
  MPR: "MPR", R_VEN: "R_VEN", EMB: "EMB", R_LC: "R_LC", R_SR: "R_SR", R_ATELIER: "R_ATELIER", R_SSE: "R_SSE",
  CE_DEV: "CE_DEV", CE_EMUL: "CE_EMUL", CE_RCH: "CE_RCH", CE_SD: "CE_SD", CE_NOVI: "CE_NOVI", CE_REV: "CE_REV",
  CE_RAD: "CE_RAD", CE_LP: "CE_LP", CE_PC: "CE_PC", CE_SR: "CE_SR", CE_ELD: "CE_ELD", CE_LOG: "CE_LOG", CE_CI: "CE_CI",
  CE_COGEFFO: "CE_COGEFFO", CE_EMB: "CE_EMB", DEV_BAL: "DEV_BAL", REX: "REX", R_SAT: "R_SAT", ULS: "ULS",
  TRACTO: "TRACTO", UFR: "UFR", VDIP: "VDIP", VTMR: "VTMR",
  SMUR: "SMUR", UMH: "UMH", AR: "AR", PCM: "PCM", CUMP: "CUMP", VLDSM: "VLDSM", PMA_BUS: "PMA_BUS", PLSSE: "PLSSE", VSSE: "VSSE",
  AMB: "AMB", VSL: "VSL", SOS: "SOS", PF: "PF",
  POLICE: "POLICE", GEND: "GEND", PM: "PM", BAC: "BAC", PSIG: "PSIG", VRI: "VRI", MOTO: "MOTO", MOTOPN: "MOTOPN",
  MOBILAB: "MOBILAB", GIGN: "GIGN", RAID: "RAID", ELE: "ELE", NEGO: "NEGO", VBMO: "VBMO", VMO: "VMO", TPI: "TPI",
  TP_PEN: "TP_PEN", ERIS: "ERIS", PVP: "PVP", VCT: "VCT", VBC: "VBC", VAAT: "VAAT",
  CG: "CG", CO: "CO", CU: "CU", TC_PN: "TC_PN", TV_PN: "TV_PN", TM_PN: "TM_PN", UTIL_GN: "UTIL_GN",
  VA_INT: "VA_INT", VID: "VID", VIS: "VIS", VLTT_PN: "VLTT_PN", VR: "VR", VSA: "VSA",
  R_BP: "R_BP", TT_GN: "TT_GN", TT_PN: "TT_PN", VQUAD_GN: "VQUAD_GN", VQUAD_PN: "VQUAD_PN",
  VLTT: "VLTT", VLTP: "VLTP", OPJ: "OPJ", DEMIN: "DEMIN",
  DIRNO: "DIRNO", DIR: "DIRNO", ENEDIS: "ENEDIS", NACELLE: "NACELLE", GAZ: "GAZ", EAU: "EAU", DEP: "DEP",
  SALEUSE: "SALEUSE", DENEIG: "DENEIG", BALAY: "BALAY", HYDROC: "HYDROC", VDEP: "VDEP", GRUE: "GRUE",
  HELISMUR: "HELISMUR", DRAGON: "DRAGON", HELIGEND: "HELIGEND",
  SNSM: "SNSM", GMAR: "GMAR", POLMAR: "POLMAR", BATEAU_POMPE: "BATEAU_POMPE", BLS: "BLS", VSM: "VSM", BFL: "BFL",
  VSAV_BARI: "VSAV_BARI", VEX: "VEX", VCH: "VCH", EPA_42: "EPA_42", PCC_FDF: "PCC_FDF", VPRO: "VPRO", PELLE_SD: "PELLE_SD", VCOM: "VCOM",
  SMUR_PED: "SMUR_PED", SMUR_MOTO: "SMUR_MOTO", VPSP: "VPSP", UMM: "UMM", V_EFS: "V_EFS",
  CENTAURE: "CENTAURE", CANON_EAU: "CANON_EAU", DOUANE: "DOUANE", SENTINELLE: "SENTINELLE", POL_EQUESTRE: "POL_EQUESTRE", VOITURE_RADAR: "VOITURE_RADAR", V_CYNO_EXPLO: "V_CYNO_EXPLO",
  ABEILLE: "ABEILLE", JET_SKI_SAUV: "JET_SKI_SAUV", AEROGLISSEUR: "AEROGLISSEUR", CAIMAN_MN: "CAIMAN_MN", AVION_RECON: "AVION_RECON",
  DEP_PL: "DEP_PL", SNCF_INFRA: "SNCF_INFRA", FOURRIERE: "FOURRIERE", ELAGUEUSE: "ELAGUEUSE", GROUPE_ELEC: "GROUPE_ELEC", FOURGON_ANIM: "FOURGON_ANIM",
  VMA: "VMA", CHENILLETTE: "CHENILLETTE", EPC: "EPC", V_POMP_GD: "V_POMP_GD", BERCE_CARB: "BERCE_CARB", UMDH: "UMDH",
  AR_NEO: "AR_NEO", AVION_EVASAN: "AVION_EVASAN", SUGE: "SUGE", V_SONAR: "V_SONAR", TMA: "TMA", CITERNE_EAU_POTABLE: "CITERNE_EAU_POTABLE"
};

// Silhouette SVG / Sprite PNG d'un engin (vue 3/4 avant réaliste) — repère 128 × 64
function vehSVG(type, opt){
  opt = opt || {};
  const old = (typeof VEH_STYLE !== "undefined" && VEH_STYLE[type]) || {};
  const L = Object.assign({ shape: "van34", body: old.body || (TYPES[type] && TYPES[type].c) || "#607d8b", band: "stripeW", bc: old.stripe || "#ffffff", light: old.light === undefined ? "blue" : old.light }, VEH_LIVERY[type] || {});
  if (VEH_LIVERY[type] && VEH_LIVERY[type].light === undefined) L.light = old.light === undefined ? "blue" : old.light;
  const w = opt.w || 44, h = Math.round(w / 2);
  const ph = opt.lit ? ` style="--vph:-${Date.now() % 600}ms"` : "";
  const spr = VEH_SPRITES[type];
  if (spr) {
    const vTag = (typeof APP_VERSION !== "undefined") ? APP_VERSION : "1.20";
    const on = L.light === "orange" ? "#ffab00" : "#2f7bff";
    const halos = (opt.lit && L.light)
      ? `<circle class="veh-halo veh-la" cx="56" cy="8" r="6" fill="${on}"/><circle class="veh-halo veh-lb" cx="72" cy="8" r="6" fill="${on}"/>`
      : "";
    // Les sprites PNG regardent vers la gauche : on les retourne vers la droite par défaut, et on garde l'orientation gauche quand opt.flip est vrai
    const orient = opt.flip ? "" : ` transform="translate(128 0) scale(-1 1)"`;
    return `<svg class="veh-svg${opt.lit ? " veh-on" : ""}" viewBox="-3 -1 134 64" width="${w}" height="${h}"${ph} aria-hidden="true"><g${orient}><image href="assets/vehicles/${spr}.png?v=${vTag}" x="4" y="2" width="120" height="60" preserveAspectRatio="xMidYMid meet"/></g>${halos}</svg>`;
  }
  const big = w >= 60;
  const dk = "#111827", B = L.body;
  const uid = "v" + Math.random().toString(36).slice(2, 7);
  const gid = uid + "g", sid = uid + "s", cid = uid + "c";
  let defs = `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b424d"/><stop offset=".45" stop-color="#282d35"/><stop offset="1" stop-color="#181c22"/></linearGradient>
    <linearGradient id="${sid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>`;
  const G = `url(#${gid})`, SH = `url(#${sid})`;

  // Roue en perspective 3/4 (ellipse + pneu sombre + jante alliage détaillée)
  const wheel34 = (x, y, rx, ry, knobby) => `<ellipse cx="${x}" cy="${y}" rx="${rx + 1.4}" ry="${ry + 1.4}" fill="#090d14" opacity=".55"/>` +
    (knobby ? `<ellipse cx="${x}" cy="${y}" rx="${rx + .7}" ry="${ry + .7}" fill="#171717" stroke="#0a0a0a" stroke-width="1.2" stroke-dasharray="2.2 1.4"/>` : "") +
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#1c2026" stroke="#0f172a" stroke-width=".6"/>` +
    `<ellipse cx="${x + .4}" cy="${y}" rx="${rx * .58}" ry="${ry * .6}" fill="#9ca3af"/>` +
    `<ellipse cx="${x + .4}" cy="${y}" rx="${rx * .58}" ry="${ry * .6}" fill="none" stroke="#4b5563" stroke-width=".7" stroke-dasharray="1.8 1.5"/>` +
    `<ellipse cx="${x + .6}" cy="${y}" rx="${rx * .2}" ry="${ry * .2}" fill="#1f2937"/>`;

  // Ombre au sol + roues opposées qui dépassent légèrement sous le châssis (profondeur 3D)
  const underShadow = (y) => `<ellipse cx="64" cy="${y}" rx="54" ry="4" fill="#000" opacity=".28"/><ellipse cx="106" cy="${y - 2}" rx="6" ry="3.5" fill="#181c22"/>`;

  // Chevrons rouge/jaune sur le capot ou la calandre avant
  const chevHood = (x1, y1, x2, y2, hgt) => {
    let s = `<path d="M${x1} ${y1} L${x2} ${y2} L${x2} ${y2 + hgt} L${x1} ${y1 + hgt} Z" fill="#facc15"/>`;
    for (let i = 0; i < 5; i++) {
      const t0 = i * 0.2, t1 = t0 + 0.1;
      const ax = x1 + (x2 - x1) * t0, ay = y1 + (y2 - y1) * t0;
      const bx = x1 + (x2 - x1) * t1, by = y1 + (y2 - y1) * t1;
      s += `<path d="M${ax.toFixed(1)} ${ay.toFixed(1)} L${bx.toFixed(1)} ${by.toFixed(1)} L${(bx - 2).toFixed(1)} ${(by + hgt).toFixed(1)} L${(ax - 2).toFixed(1)} ${(ay + hgt).toFixed(1)} Z" fill="#dc2626"/>`;
    }
    return s;
  };

  // Bandes latérales 3/4
  const sideBand = (x1, y1, x2, y2, hgt) => {
    if (L.band === "policeFR") {
      return `<path d="M${x1} ${y1} L${x2} ${y2} L${x2} ${y2 + hgt} L${x1} ${y1 + hgt} Z" fill="#1e3a8a"/>
        <path d="M${x1 + 30} ${y1 - 1} L${x1 + 36} ${y1 - 1.5} L${x1 + 33} ${y1 + hgt + 1} L${x1 + 27} ${y1 + hgt + 1} Z" fill="#ffffff"/>
        <path d="M${x1 + 36} ${y1 - 1.5} L${x1 + 42} ${y1 - 2} L${x1 + 39} ${y1 + hgt + 1} L${x1 + 33} ${y1 + hgt + 1} Z" fill="#dc2626"/>`;
    }
    if (L.band === "gendFR") {
      return `<path d="M${x1} ${y1} L${x2} ${y2} L${x2} ${y2 + hgt * .7} L${x1} ${y1 + hgt * .7} Z" fill="#ffffff" opacity=".95"/>
        <path d="M${x1} ${y1 + hgt * .7} L${x2} ${y2 + hgt * .7} L${x2} ${y2 + hgt} L${x1} ${y1 + hgt} Z" fill="#60a5fa"/>`;
    }
    if (L.band === "samuYG" || L.band === "samuY") {
      return `<path d="M${x1} ${y1} L${x2} ${y2} L${x2} ${y2 + hgt} L${x1} ${y1 + hgt} Z" fill="#facc15"/>` +
        (L.band === "samuYG" ? `<path d="M${x1} ${y1 + hgt} L${x2} ${y2 + hgt} L${x2} ${y2 + hgt + 2} L${x1} ${y1 + hgt + 2} Z" fill="#16a34a"/>` : "");
    }
    if (L.band === "checksRW") {
      let s = `<path d="M${x1} ${y1} L${x2} ${y2} L${x2} ${y2 + hgt} L${x1} ${y1 + hgt} Z" fill="#fff"/>`;
      for (let i = 0; i < 7; i++) {
        const tx = x1 + i * ((x2 - x1) / 7), ty = y1 + i * ((y2 - y1) / 7);
        s += `<rect x="${tx.toFixed(1)}" y="${(ty + (i % 2 ? hgt / 2 : 0)).toFixed(1)}" width="${((x2 - x1) / 7).toFixed(1)}" height="${(hgt / 2).toFixed(1)}" fill="#dc2626"/>`;
      }
      return s;
    }
    if (L.band === "chevO") {
      let s = `<path d="M${x1} ${y1} L${x2} ${y2} L${x2} ${y2 + hgt} L${x1} ${y1 + hgt} Z" fill="#fff"/>`;
      for (let i = 0; i < 6; i++) {
        const tx = x1 + i * ((x2 - x1) / 6), ty = y1 + i * ((y2 - y1) / 6);
        s += `<path d="M${tx.toFixed(1)} ${(ty + hgt).toFixed(1)} L${(tx + 3).toFixed(1)} ${ty.toFixed(1)} L${(tx + 6).toFixed(1)} ${ty.toFixed(1)} L${(tx + 3).toFixed(1)} ${(ty + hgt).toFixed(1)} Z" fill="#ff6d00"/>`;
      }
      return s;
    }
    const c = L.band === "stripeY" ? "#facc15" : L.band === "stripeB" ? "#38bdf8" : L.band === "ambB" ? "#1d4ed8" : L.band === "sosG" ? "#16a34a" : L.band === "enedis" ? "#1aa64a" : L.band === "grdf" ? "#00a3e0" : L.band === "stripeS" ? "#94a3b8" : L.band === "stripeK" ? "#1f2937" : "#ffffff";
    return `<path d="M${x1} ${y1} L${x2} ${y2} L${x2} ${y2 + hgt} L${x1} ${y1 + hgt} Z" fill="${c}"/>`;
  };

  const star = (x, y, r) => L.star ? `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#1565c0"/>${[0, 60, 120].map(a => `<rect x="${-r * .22}" y="${-r * .8}" width="${r * .44}" height="${r * 1.6}" fill="#fff" transform="rotate(${a})"/>`).join("")}</g>` : "";
  const text = (x, y, size, maxW) => (big && L.label) ? `<text x="${x}" y="${y}" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="${size}" fill="${L.lc || "#fff"}" text-anchor="middle" textLength="${Math.min(maxW, L.label.length * size * .6)}" lengthAdjust="spacingAndGlyphs">${L.label}</text>` : "";

  let body = "", roof = null;
  switch (L.shape) {
    case "suv34": { // SUV / Break 3/4 avant (Peugeot 5008 / Skoda Enyaq / Mégane)
      const P = "M10 42 L9 30 Q10 25 16 23 L32 13 Q36 10 43 10 L75 10 Q80 10 84 14 L96 24 L114 28 Q121 30 121 37 L120 46 Q119 49 114 49 L14 47 Q10 46 10 42 Z";
      defs += `<clipPath id="${cid}"><path d="${P}"/></clipPath>`;
      body = `
        ${underShadow(52)}
        ${L.roofRails ? `<path d="M36 10 L76 10" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/>` : ""}
        <path d="${P}" fill="${B}" stroke="${dk}" stroke-width=".65"/>
        <g clip-path="url(#${cid})">${sideBand(9, 34, 78, 37, 5.2)}</g>
        <!-- Pare-brise 3/4 avant et vitres latérales fumées -->
        <path d="M74 12.5 L83 12.5 L95 24.5 L77 26 Z" fill="${G}" stroke="${dk}" stroke-width=".55"/>
        <path d="M33 13.5 L69 13.5 L72 25 L24 23.5 Z" fill="${G}" stroke="${dk}" stroke-width=".55"/>
        <line x1="51" y1="13.5" x2="51" y2="24.5" stroke="${dk}" stroke-width="1.1"/>
        <!-- Face avant 3/4 : calandre, phares gris/blanc réalistes, plaque, chevrons capot -->
        ${L.chevFront ? chevHood(85, 25.5, 114, 29.5, 3.8) : ""}
        <path d="M90 34 L112 35 L110 41 L91 40 Z" fill="#181c22" stroke="${dk}" stroke-width=".5"/>
        <path d="M80 31 L89 32 L87 35.5 L79 34.5 Z" fill="#d1d5db" stroke="${dk}" stroke-width=".45"/>
        <path d="M113 33 L120 34 L119 37.5 L112 36.5 Z" fill="#d1d5db" stroke="${dk}" stroke-width=".45"/>
        <rect x="96" y="42" width="11" height="3.2" rx=".7" fill="#f8fafc" stroke="${dk}" stroke-width=".4"/>
        <path d="M10 44 L120 47 L119 49 L12 47 Z" fill="#181c22"/>
        <path d="${P}" fill="${SH}"/>
        ${star(44, 31, 4.8)}${L.star ? star(98, 28, 3.4) : ""}
        ${text(58, 43, 6, 40)}
        ${wheel34(32, 46, 7.2, 8.2)}${wheel34(82, 49, 7.8, 8.8)}`;
      roof = { x: 52, y: 7, w: 22 };
      break;
    }
    case "sport34": { // VRI Alpine A110 Gendarmerie 3/4 avant
      const P = "M10 43 L11 33 Q14 27 24 25 L42 16 Q48 13 62 13 L78 13 Q84 13 92 22 L114 28 Q121 31 121 38 L119 46 Q117 48 111 48 L14 47 Q10 46 10 43 Z";
      defs += `<clipPath id="${cid}"><path d="${P}"/></clipPath>`;
      body = `<path d="${P}" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <g clip-path="url(#${cid})">${sideBand(9, 36, 78, 39, 3.8)}</g>
        <path d="M68 15 L79 15 L93 25 L74 26 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <path d="M40 16.5 L64 15.5 L68 25.5 L31 25 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        ${chevHood(88, 25.5, 114, 30, 3.8)}
        <circle cx="84" cy="33" r="2.6" fill="#fef08a" stroke="${dk}" stroke-width=".5"/>
        <circle cx="115" cy="35" r="2.3" fill="#fef08a" stroke="${dk}" stroke-width=".5"/>
        <path d="M92 38 L111 39 L109 44 L93 43 Z" fill="#0f172a"/>
        <rect x="97" y="44" width="10" height="2.8" rx=".6" fill="#f8fafc"/>
        <path d="${P}" fill="${SH}"/>
        ${text(52, 43, 5.5, 34)}
        ${wheel34(32, 46, 7.2, 8.2)}${wheel34(82, 48, 7.8, 8.6)}`;
      roof = { x: 56, y: 10, w: 16 };
      break;
    }
    case "van34": { // Fourgon 3/4 avant (ASSU Ducato, VSAV Sprinter/Master, VTU, UMH)
      const short = !!L.short, box = !!L.box;
      const x0 = short ? 16 : 8;
      const P = `M${x0} 47 L${x0} ${box ? 11 : 13} Q${x0} 8 ${x0 + 5} 8 L72 8 Q78 8 83 13 L95 25 L114 29 Q120 31 120 38 L119 48 Q118 50 113 50 L${x0 + 3} 49 Z`;
      defs += `<clipPath id="${cid}"><path d="${P}"/></clipPath>`;
      body = `
        ${underShadow(53)}
        ${L.boat ? `<path d="M16 6 L66 6 L63 8.5 L19 8.5 Z" fill="#f97316" stroke="${dk}" stroke-width=".5"/>` : ""}
        ${L.ladderTop ? `<g stroke="#cbd5e1" stroke-width="1.1"><line x1="20" y1="6" x2="72" y2="6"/><line x1="20" y1="8" x2="72" y2="8"/></g>` : ""}
        <path d="${P}" fill="${B}" stroke="${dk}" stroke-width=".65"/>
        ${L.roof && L.roof !== B ? `<path d="M${x0 + 1} 12 Q${x0 + 1} 8 ${x0 + 5} 8 L72 8 Q77 8 81 12 Z" fill="${L.roof}"/>` : ""}
        <g clip-path="url(#${cid})">${sideBand(x0 - 1, 34, 78, 38, 5.5)}</g>
        <!-- Pare-brise 3/4 avant + vitre latérale fumée -->
        <path d="M74 12 L82 12 L94 25 L76 26 Z" fill="${G}" stroke="${dk}" stroke-width=".55"/>
        <path d="M52 13 L70 13 L71 25 L52 24 Z" fill="${G}" stroke="${dk}" stroke-width=".55"/>
        ${type === "AMB" ? `<rect x="20" y="13" width="24" height="10" rx="1" fill="${G}" stroke="${dk}" stroke-width=".5"/>` : ""}
        ${L.vents ? `<g fill="#334155">${[0, 1, 2, 3].map(i => `<rect x="${x0 + 8 + i * 3.5}" y="20" width="2" height="7" rx=".6"/>`).join("")}</g>` : ""}
        <!-- Capot chevrons + Calandre + Phares gris/blanc + Pare-chocs -->
        ${L.chevFront ? chevHood(87, 25.5, 113, 30, 3.8) : ""}
        <path d="M89 35 L112 36 L110 42 L90 41 Z" fill="#181c22" stroke="${dk}" stroke-width=".5"/>
        <path d="M79 31.5 L88 33 L86 36.5 L78 35 Z" fill="#d1d5db" stroke="${dk}" stroke-width=".45"/>
        <path d="M113 33.5 L119.5 34.5 L118.5 38 L112 37 Z" fill="#d1d5db" stroke="${dk}" stroke-width=".45"/>
        <path d="M76 42 L119 44 L118 49 L76 48 Z" fill="${L.bumper || "#181c22"}" stroke="${dk}" stroke-width=".5"/>
        <rect x="95" y="44" width="11" height="3" rx=".6" fill="#f8fafc" stroke="${dk}" stroke-width=".4"/>
        <path d="${P}" fill="${SH}"/>
        ${star(38, 28, 5)}${L.star ? star(98, 28, 3.8) : ""}
        ${text(42, 43, 6.2, 42)}
        ${wheel34(short ? 32 : 28, 48, 7.2, 8.2)}${wheel34(82, 50, 7.8, 8.8)}`;
      roof = { x: 64, y: 5, w: 18 };
      if (type === "AMB" || type === "VSAV" || type === "UMH") roof.rear = { x: x0 + 4, y: 5, w: 14 };
      break;
    }
    case "truck34":
    case "ladder34": { // Poids lourd 3/4 avant (FPT, CCF, CCFS, FMOGP, EPA, PCM)
      const lad = L.shape === "ladder34";
      const box = `M6 46 L6 12 Q6 10 9 10 L70 10 L70 48 Z`;
      const cab = `M71 49 L71 10 Q71 8 74 8 L104 8 Q108 8 110 12 L116 32 L116 48 Q116 50 113 50 L74 50 Z`;
      body = `
        ${L.cannon ? `<path d="M36 10 L36 5 L46 3" stroke="#cbd5e1" stroke-width="2" fill="none"/><circle cx="36" cy="8" r="2.2" fill="#334155"/>` : ""}
        ${L.mast ? `<line x1="20" y1="10" x2="20" y2="2" stroke="#94a3b8" stroke-width="2"/><circle cx="20" cy="2" r="2.2" fill="#e2e8f0"/>` : ""}
        <path d="${box}" fill="${B}" stroke="${dk}" stroke-width=".9"/>
        <!-- Rideaux latéraux jaunes sur le caisson -->
        <rect x="12" y="15" width="24" height="24" rx="1" fill="${L.shutter || "#facc15"}" stroke="${dk}" stroke-width=".6"/>
        <rect x="40" y="15" width="24" height="24" rx="1" fill="${L.shutter || "#facc15"}" stroke="${dk}" stroke-width=".6"/>
        ${[19, 23, 27, 31, 35].map(y => `<line x1="12" x2="36" y1="${y}" y2="${y}" stroke="#ca8a04" stroke-width=".45"/><line x1="40" x2="64" y1="${y}" y2="${y}" stroke="#ca8a04" stroke-width=".45"/>`).join("")}
        ${L.reel ? `<circle cx="5" cy="41" r="4.5" fill="#cbd5e1" stroke="${dk}" stroke-width=".7"/><circle cx="5" cy="41" r="2" fill="#c8102e"/>` : ""}
        <!-- Cabine 3/4 -->
        <path d="${cab}" fill="${B}" stroke="${dk}" stroke-width="1"/>
        ${L.roof ? `<path d="M72 13 L72 8 L105 8 L108 13 Z" fill="${L.roof}"/>` : ""}
        <path d="M84 13 L107 13 L112 27 L84 27 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <path d="M74 13 L82 13 L82 26 L74 26 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        ${L.rops ? `<path d="M71 48 L71 7 L107 7 L115 30" fill="none" stroke="#1e293b" stroke-width="1.5"/>` : ""}
        ${L.chevFront ? chevHood(84, 29, 114, 30, 4.2) : ""}
        <rect x="86" y="34" width="24" height="6" rx="1" fill="#1e293b"/>
        <rect x="82" y="42" width="34" height="6" rx="1" fill="${L.bumper || "#f1f5f9"}" stroke="${dk}" stroke-width=".5"/>
        <rect x="82" y="36" width="4" height="3.2" rx=".7" fill="#fef08a"/><rect x="111" y="36" width="4" height="3.2" rx=".7" fill="#fef08a"/>
        ${L.bullbar ? `<path d="M81 47 L81 36 L116 36 L116 47" fill="none" stroke="#e2e8f0" stroke-width="1.6"/>` : ""}
        ${L.winch ? `<rect x="95" y="43.5" width="8" height="3.5" rx=".6" fill="#334155"/>` : ""}
        <path d="${box}" fill="${SH}"/><path d="${cab}" fill="${SH}"/>
        ${star(24, 27, 5)}
        ${text(52, 45, 5.5, 32)}
        ${wheel34(22, 48, 7.6, 8.6, L.offroad)}${L.dualRear ? wheel34(38, 49, 7.4, 8.4, L.offroad) : ""}${wheel34(80, 50, 8, 9, L.offroad)}`;
      if (lad) {
        body += `<g stroke="#e2e8f0" stroke-width="1.2"><line x1="8" y1="6.5" x2="114" y2="2.5"/><line x1="8" y1="10" x2="114" y2="6.2"/>${Array.from({ length: 20 }, (_, i) => `<line x1="${12 + i * 5}" y1="${6.3 - i * .18}" x2="${12 + i * 5}" y2="${9.8 - i * .18}"/>`).join("")}</g>
          <path d="M108 1 L119 1 L118 7.5 L108 7.5 Z" fill="#facc15" stroke="${dk}" stroke-width=".6"/>`;
      }
      roof = { x: 85, y: 4.5, w: 18 };
      break;
    }
    case "armored34": { // Blindé GIGN / RAID / ELE (Canon à eau)
      const P = "M8 47 L8 16 Q8 12 13 12 L84 12 Q89 12 93 16 L104 26 L116 30 Q120 32 120 38 L119 48 L12 48 Z";
      defs += `<clipPath id="${cid}"><path d="${P}"/></clipPath>`;
      body = `
        ${L.ele ? `<path d="M74 12 L74 6 L84 4 M92 12 L92 6 L102 4" stroke="#cbd5e1" stroke-width="2" fill="none"/>` : `<rect x="44" y="8.5" width="16" height="3.5" rx="1" fill="#1e293b" stroke="${dk}" stroke-width=".6"/>`}
        <path d="${P}" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <g clip-path="url(#${cid})">${sideBand(7, 34, 78, 37, 4.8)}</g>
        <path d="M78 15 L89 15 L100 25 L80 25 Z" fill="${G}" stroke="${dk}" stroke-width=".8"/>
        <rect x="24" y="16" width="20" height="8" rx="1" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <rect x="48" y="16" width="22" height="8" rx="1" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <rect x="92" y="34" width="22" height="6" rx="1" fill="#0f172a"/>
        <rect x="86" y="35" width="4" height="3" fill="#fef08a"/><rect x="115" y="35" width="4" height="3" fill="#fef08a"/>
        ${L.ele ? `<path d="M84 48 L96 40 L124 44 L118 52 Z" fill="#334155" stroke="${dk}" stroke-width=".8"/>` : `<path d="M84 48 L84 35 L119 35 L119 48" fill="none" stroke="#111827" stroke-width="2"/>`}
        <path d="${P}" fill="${SH}"/>
        ${text(48, 31, 6.5, 42)}
        ${wheel34(26, 48, 7.8, 8.8, true)}${wheel34(84, 50, 8.2, 9.2, true)}`;
      roof = { x: 76, y: 8.5, w: 16 };
      break;
    }
    case "pickup34": { // DIRNO / DIR : Pick-up 3/4 avec panneau FLR
      const P = "M10 46 L10 26 L56 26 L56 12 Q56 10 60 10 L82 10 Q86 10 90 14 L98 24 L115 28 Q121 30 121 37 L120 47 L13 47 Z";
      defs += `<clipPath id="${cid}"><path d="${P}"/></clipPath>`;
      body = `
        <rect x="12" y="4" width="32" height="20" rx="2" fill="#1e242c" stroke="${dk}" stroke-width=".7"/>
        <path d="M17 14 h18 l-5 -5 M35 14 l-5 5" stroke="${opt.lit ? "#ffb300" : "#6b5a2a"}" stroke-width="2.8" fill="none" stroke-linecap="round" class="${opt.lit ? "veh-arrow" : ""}"/>
        <path d="${P}" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <g clip-path="url(#${cid})">${sideBand(8, 34, 80, 37, 5.5)}</g>
        <path d="M74 13 L84 13 L95 25 L76 25 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <path d="M59 13 L71 13 L72 24 L59 24 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <rect x="92" y="34" width="21" height="6" rx="1" fill="#1e293b"/>
        <rect x="86" y="34" width="4" height="3" fill="#fef08a"/><rect x="115" y="34" width="4" height="3" fill="#fef08a"/>
        <path d="${P}" fill="${SH}"/>
        ${wheel34(28, 47, 7.2, 8.2)}${wheel34(84, 49, 7.8, 8.8)}`;
      roof = { x: 62, y: 7, w: 18 };
      break;
    }
    case "tow34": { // Dépanneuse plateau 3/4
      const cab = "M76 49 L76 12 Q76 9 80 9 L102 9 Q106 9 109 13 L116 32 L116 48 L79 49 Z";
      body = `
        <path d="M6 40 L75 40 L75 47 L6 47 Z" fill="#37474f" stroke="${dk}" stroke-width=".8"/>
        <path d="M7 40 L20 31 L74 31 L74 40 Z" fill="#64748b" stroke="${dk}" stroke-width=".6"/>
        ${sideBand(6, 41.5, 74, 41.5, 4)}
        <path d="${cab}" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <path d="M87 12 L105 12 L112 27 L87 27 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <rect x="88" y="34" width="22" height="6" rx="1" fill="#1e293b"/>
        <rect x="82" y="35" width="4" height="3" fill="#fef08a"/><rect x="112" y="35" width="4" height="3" fill="#fef08a"/>
        <path d="${cab}" fill="${SH}"/>
        ${wheel34(22, 48, 7, 8)}${wheel34(38, 49, 7, 8)}${wheel34(84, 50, 7.8, 8.8)}`;
      roof = { x: 82, y: 6, w: 16 };
      break;
    }
    case "moto34": { // Moto BMW R 1250 RT 3/4 avant (bleu/blanc + bandes jaune fluo)
      body = `
        ${wheel34(28, 48, 7.5, 9.2)}${wheel34(88, 50, 8, 9.8)}
        <path d="M28 48 L46 33 L74 33 L88 50" stroke="#334155" stroke-width="3" fill="none"/>
        <rect x="56" y="35" width="11" height="7" rx="2" fill="#94a3b8" stroke="${dk}" stroke-width=".6"/>
        <!-- Carénage 3/4 bleu & blanc + bande jaune fluo -->
        <path d="M32 34 Q36 22 54 21 L78 21 Q90 21 96 29 L94 38 L78 42 L40 42 Z" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <path d="M46 28 L88 29 L86 34 L44 33 Z" fill="${L.accent || "#d9f99d"}"/>
        <path d="M52 22 L76 22 L76 27 L52 27 Z" fill="${L.trim || "#f8fafc"}"/>
        <!-- Pare-brise haut transparent + valise latérale + feu arrière -->
        <path d="M78 21 L86 8 L94 10 L90 23 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <rect x="20" y="25" width="16" height="11" rx="2.5" fill="${L.trim || "#f8fafc"}" stroke="${dk}" stroke-width=".8"/>
        <rect x="22" y="29" width="12" height="2.5" fill="${L.accent || "#d9f99d"}"/>
        <rect x="24" y="13" width="2" height="12" fill="#475569"/>
        <circle cx="92" cy="27" r="2.6" fill="#fef08a" stroke="${dk}" stroke-width=".5"/>
        <circle cx="58" cy="10" r="5.5" fill="#f8fafc" stroke="${dk}" stroke-width=".8"/>
        <path d="M52 16 L65 16 L70 27 L50 27 Z" fill="#1e293b"/><rect x="54" y="17.5" width="10" height="5" rx="1" fill="#d9f99d" opacity=".9"/>`;
      roof = { x: 20, y: 10, w: 10 };
      break;
    }
    case "heli34": { // Airbus Helicopters H135 / H145 3/4 avant (Fenestron, patins, HÉLISMUR jaune/bleu)
      body = `
        <path d="M54 47 L50 55 M84 47 L88 55 M40 55.5 L100 55.5" stroke="${dk}" stroke-width="1.9" stroke-linecap="round"/>
        <!-- Poutre de queue + empennage + fuselage -->
        <path d="M52 22 Q36 22 30 29 L8 27 L4 16 L-1 16 L3 35 L34 38 Q42 47 62 47 L92 47 Q110 47 116 37 Q118 28 106 22 Q94 17 76 17 L62 17 Q56 17 52 22 Z" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <!-- Nez / dérive couleur secondaire (bleu nuit sur HÉLISMUR, rouge sur DRAGON) -->
        ${L.nose ? `<path d="M96 20 Q112 23 116 34 Q112 45 96 47 L90 47 L96 20 Z" fill="${L.nose}"/>` : ""}
        ${L.tail ? `<path d="M0 16 L12 16 L16 36 L3 35 Z" fill="${L.tail}"/>` : ""}
        ${L.stripe ? `<path d="M30 33 L114 33 L112 37 L32 37 Z" fill="${L.stripe}" opacity=".95"/>` : ""}
        <!-- Verrière cockpit 3/4 -->
        <path d="M90 20 Q106 21 112 31 L93 32 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <rect x="64" y="21" width="22" height="10" rx="2" fill="${G}" stroke="${dk}" stroke-width=".6"/>
        <!-- Fenestron caréné -->
        <circle cx="9" cy="27.5" r="7" fill="${L.tail || B}" stroke="${dk}" stroke-width=".9"/>
        <circle cx="9" cy="27.5" r="4.4" fill="#1e293b" stroke="${dk}" stroke-width=".6"/>
        <circle cx="9" cy="27.5" r="1.6" fill="#94a3b8"/>
        <!-- Capot biturbine + rotor principal -->
        <rect x="58" y="10" width="22" height="8" rx="2.5" fill="${B}" stroke="${dk}" stroke-width=".7"/>
        <rect x="67" y="5.5" width="4" height="5" fill="${dk}"/>
        <rect class="${opt.lit ? "veh-rotor" : ""}" x="10" y="4" width="114" height="2.2" rx="1.1" fill="#334155"/>
        ${L.hoist ? `<rect x="81" y="16.5" width="6" height="3" rx="1" fill="#94a3b8" stroke="${dk}" stroke-width=".5"/><line x1="84" y1="19.5" x2="84" y2="22.5" stroke="#475569" stroke-width=".8"/>` : ""}
        ${L.flir ? `<circle cx="109" cy="45" r="3" fill="#1e293b" stroke="#64748b" stroke-width=".6"/>` : ""}
        ${L.med ? `<g transform="translate(52 33)"><circle r="4.5" fill="#1565c0"/>${[0, 60, 120].map(a => `<rect x="-1" y="-3.4" width="2" height="6.8" fill="#fff" transform="rotate(${a})"/>`).join("")}</g>` : ""}
        <path d="M52 22 Q36 22 30 29 L8 27 L4 16 L-1 16 L3 35 L34 38 Q42 47 62 47 L92 47 Q110 47 116 37 Q118 28 106 22 Q94 17 76 17 L62 17 Q56 17 52 22 Z" fill="${SH}"/>`;
      roof = null;
      break;
    }
    case "boat34": { // Vedette côtière / Canot SNSM 3/4 avant (secours maritime)
      body = `
        <path d="M12 34 L104 34 L120 43 Q106 53 84 53 L26 53 Q12 50 8 42 Z" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <path d="M8 40 L118 40 L114 44 L10 44 Z" fill="#1e293b"/>
        <path d="M28 21 L76 21 L88 34 L22 34 Z" fill="${L.cabin || "#f8fafc"}" stroke="${dk}" stroke-width=".9"/>
        <path d="M62 24 L74 24 L82 32 L62 32 Z" fill="${G}" stroke="${dk}" stroke-width=".6"/>
        <rect x="34" y="24" width="22" height="7" rx="1.2" fill="${G}" stroke="${dk}" stroke-width=".6"/>
        ${L.tricolor ? `<polygon points="82,42 90,42 84,52 76,52" fill="#2563eb"/><polygon points="89,42 97,42 91,52 83,52" fill="#fff"/><polygon points="96,42 104,42 98,52 90,52" fill="#dc2626"/>` : ""}
        <text x="56" y="50" text-anchor="middle" font-size="6.8" font-weight="900" font-family="Arial,sans-serif" fill="#fff">${L.label || "MER"}</text>
        <path d="M12 34 L104 34 L120 43 Q106 53 84 53 L26 53 Q12 50 8 42 Z" fill="${SH}"/>`;
      roof = { x: 46, y: 17, w: 12 };
      break;
    }
    case "plowsalt34": { // Camion Saleuse / Sableuse / Chasse-neige 3/4 avant
      const cab = "M76 48 L76 11 Q76 8 80 8 L102 8 Q106 8 109 13 L116 32 L116 47 L79 48 Z";
      body = `
        ${underShadow(52)}
        <path d="M12 40 L74 40 L74 46 L12 46 Z" fill="#334155" stroke="${dk}" stroke-width=".7"/>
        <path d="M10 38 L16 20 L68 20 L73 38 Z" fill="${L.hopper || "#f59e0b"}" stroke="${dk}" stroke-width=".85"/>
        <path d="M16 20 L68 20 L64 14 L20 14 Z" fill="#cbd5e1" stroke="${dk}" stroke-width=".6"/>
        ${sideBand(12, 32, 72, 32, 4.5)}
        <path d="M4 37 L12 37 L10 47 L2 47 Z" fill="#1e293b" stroke="${dk}" stroke-width=".6"/>
        <rect x="3" y="45" width="7" height="3.2" rx="1" fill="#eab308"/>
        <path d="${cab}" fill="${B}" stroke="${dk}" stroke-width=".9"/>
        <path d="M87 11 L105 11 L112 27 L87 27 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        ${L.chevFront ? chevHood(94, 28, 114, 30.5, 3.6) : ""}
        <rect x="88" y="34" width="22" height="6" rx="1" fill="#1e293b"/>
        <rect x="82" y="35" width="4" height="3" fill="#fef08a"/><rect x="112" y="35" width="4" height="3" fill="#fef08a"/>
        ${L.plow ? `<path d="M111 35 L126 37 L128 50 L113 48 Z" fill="#facc15" stroke="${dk}" stroke-width=".9"/><path d="M112 45 L127.5 47 L128 50.5 L112.5 48.5 Z" fill="#1e293b"/>` : ""}
        <path d="${cab}" fill="${SH}"/>
        ${text(42, 29, 6, 44)}
        ${wheel34(26, 47, 7.2, 8.2, true)}${wheel34(84, 49, 7.8, 8.8, true)}`;
      roof = { x: 82, y: 5, w: 18 };
      break;
    }
    case "sweeper34": { // Balayeuse mécanique / Laveuse de voirie 3/4 avant
      const P = "M12 46 L12 16 Q12 11 18 11 L78 11 Q84 11 89 15 L102 25 L114 29 Q119 31 119 38 L118 47 L16 47 Z";
      defs += `<clipPath id="${cid}"><path d="${P}"/></clipPath>`;
      body = `
        ${underShadow(52)}
        <path d="${P}" fill="${B}" stroke="${dk}" stroke-width=".85"/>
        <path d="M14 14 L74 14 L74 36 L14 36 Z" fill="${L.hopper || "#e2e8f0"}" stroke="${dk}" stroke-width=".6"/>
        <g clip-path="url(#${cid})">${sideBand(11, 33, 82, 36, 5)}</g>
        <path d="M77 14 L87 14 L99 25 L79 25 Z" fill="${G}" stroke="${dk}" stroke-width=".65"/>
        <rect x="52" y="15" width="21" height="10" rx="1" fill="${G}" stroke="${dk}" stroke-width=".6"/>
        <ellipse cx="44" cy="49" rx="9" ry="4" fill="#334155" stroke="#eab308" stroke-width="1" stroke-dasharray="2.4 1.6"/>
        <ellipse cx="64" cy="50" rx="8" ry="3.5" fill="#334155" stroke="#eab308" stroke-width="1" stroke-dasharray="2.4 1.6"/>
        <rect x="92" y="34" width="20" height="5.5" rx="1" fill="#1e293b"/>
        <rect x="85" y="35" width="4" height="3" fill="#fef08a"/><rect x="114" y="35" width="4" height="3" fill="#fef08a"/>
        <path d="${P}" fill="${SH}"/>
        ${text(44, 29, 6, 40)}
        ${wheel34(24, 48, 6.8, 7.8)}${wheel34(84, 49, 7.6, 8.6)}`;
      roof = { x: 76, y: 7, w: 16 };
      break;
    }
    case "tanker34": { // Hydrocureuse / Citerne d'assainissement haute pression 3/4 avant
      const cab = "M76 48 L76 11 Q76 8 80 8 L102 8 Q106 8 109 13 L116 32 L116 47 L79 48 Z";
      body = `
        ${underShadow(52)}
        <path d="M12 40 L74 40 L74 46 L12 46 Z" fill="#1e293b"/>
        <rect x="8" y="12" width="66" height="27" rx="11" fill="${L.tank || "#cbd5e1"}" stroke="${dk}" stroke-width=".9"/>
        ${sideBand(10, 26, 73, 26, 4.5)}
        <circle cx="14" cy="25" r="7" fill="#334155" stroke="#f59e0b" stroke-width="1.3"/>
        <circle cx="14" cy="25" r="3" fill="#0f172a"/>
        <path d="${cab}" fill="${B}" stroke="${dk}" stroke-width=".9"/>
        <path d="M87 11 L105 11 L112 27 L87 27 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <rect x="88" y="34" width="22" height="6" rx="1" fill="#1e293b"/>
        <rect x="82" y="35" width="4" height="3" fill="#fef08a"/><rect x="112" y="35" width="4" height="3" fill="#fef08a"/>
        <path d="${cab}" fill="${SH}"/>
        ${text(43, 22, 6, 42)}
        ${wheel34(26, 48, 7.2, 8.2)}${wheel34(84, 49, 7.8, 8.8)}`;
      roof = { x: 82, y: 5, w: 18 };
      break;
    }
    case "drone34": { // Drone quadricoptère thermique de reconnaissance SDIS / FDO
      const acc = L.accent || "#facc15";
      body = `
        <ellipse cx="64" cy="54" rx="28" ry="4" fill="#000" opacity=".28"/>
        <line x1="22" y1="22" x2="106" y2="38" stroke="#334155" stroke-width="4.2" stroke-linecap="round"/>
        <line x1="22" y1="38" x2="106" y2="22" stroke="#334155" stroke-width="4.2" stroke-linecap="round"/>
        <g class="veh-rotor">
          <ellipse cx="22" cy="20" rx="18" ry="3.2" fill="#94a3b8" opacity=".75"/>
          <ellipse cx="106" cy="20" rx="18" ry="3.2" fill="#94a3b8" opacity=".75"/>
          <ellipse cx="24" cy="37" rx="16" ry="2.8" fill="#cbd5e1" opacity=".7"/>
          <ellipse cx="104" cy="37" rx="16" ry="2.8" fill="#cbd5e1" opacity=".7"/>
        </g>
        <circle cx="22" cy="22" r="3.4" fill="${acc}" stroke="#0f172a" stroke-width=".9"/>
        <circle cx="106" cy="22" r="3.4" fill="${acc}" stroke="#0f172a" stroke-width=".9"/>
        <circle cx="24" cy="38" r="3" fill="${acc}" stroke="#0f172a" stroke-width=".9"/>
        <circle cx="104" cy="38" r="3" fill="${acc}" stroke="#0f172a" stroke-width=".9"/>
        <rect x="46" y="21" width="36" height="16" rx="6" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <rect x="52" y="24" width="24" height="5" rx="2" fill="${acc}"/>
        <circle cx="64" cy="40" r="6" fill="#0f172a" stroke="#64748b" stroke-width="1.2"/>
        <circle cx="64" cy="40" r="2.8" fill="#38bdf8"/>
        <path d="M50 37 L44 49 M78 37 L84 49 M40 49 L52 49 M76 49 L88 49" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/>`;
      roof = { x: 56, y: 17, w: 16 };
      break;
    }
    case "plane34": { // Avion bombardier d'eau Sécurité Civile (Canadair CL-415 / Dash-8)
      const wg = L.wing || "#dc2626";
      const tl = L.tail || "#dc2626";
      body = `
        <ellipse cx="64" cy="56" rx="44" ry="4.5" fill="#000" opacity=".25"/>
        <path d="M12 22 L28 9 L36 9 L30 27 Z" fill="${tl}" stroke="${dk}" stroke-width=".8"/>
        <path d="M14 14 L34 14 L34 17 L14 17 Z" fill="${B}" stroke="${dk}" stroke-width=".6"/>
        <path d="M14 31 Q16 24 28 24 L94 24 Q112 24 120 33 Q114 40 94 40 L26 39 Q14 38 14 31 Z" fill="${B}" stroke="${dk}" stroke-width=".95"/>
        <path d="M22 32 L106 32 L104 35 L20 35 Z" fill="${wg}"/>
        <path d="M40 25 L88 18 L92 22 L48 29 Z" fill="${wg}" stroke="${dk}" stroke-width=".8"/>
        <path d="M54 34 L100 44 L94 47 L46 37 Z" fill="${wg}" stroke="${dk}" stroke-width=".8"/>
        <ellipse cx="68" cy="22" rx="4" ry="7" fill="#334155" opacity=".75"/>
        <ellipse cx="78" cy="39" rx="4" ry="7" fill="#334155" opacity=".75"/>
        <path d="M96 26 L108 26 L114 32 L96 32 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        ${L.floats ? `<rect x="44" y="45" width="22" height="5" rx="2.5" fill="${wg}" stroke="${dk}" stroke-width=".7"/><line x1="55" y1="39" x2="55" y2="45" stroke="#1e293b" stroke-width="1.6"/>` : ""}
        ${text(58, 31, 6, 44)}`;
      roof = null;
      break;
    }
    case "robot34": { // Robot chenillé d'extinction incendie Colossus
      const acc = L.accent || "#facc15";
      body = `
        ${underShadow(53)}
        <rect x="20" y="34" width="88" height="17" rx="8" fill="#1e293b" stroke="#0f172a" stroke-width="1.2"/>
        <circle cx="32" cy="42.5" r="5.5" fill="#475569" stroke="${acc}" stroke-width="1.3"/>
        <circle cx="53" cy="42.5" r="5" fill="#475569" stroke="#94a3b8" stroke-width="1.1"/>
        <circle cx="75" cy="42.5" r="5" fill="#475569" stroke="#94a3b8" stroke-width="1.1"/>
        <circle cx="96" cy="42.5" r="5.5" fill="#475569" stroke="${acc}" stroke-width="1.3"/>
        <path d="M26 34 L34 20 L92 20 L102 34 Z" fill="${B}" stroke="${dk}" stroke-width="1"/>
        <rect x="34" y="25" width="60" height="4.5" fill="${acc}"/>
        <rect x="52" y="11" width="22" height="10" rx="2" fill="#334155" stroke="#0f172a" stroke-width=".9"/>
        <path d="M74 15 L106 8 L108 13 L74 19 Z" fill="#94a3b8" stroke="#0f172a" stroke-width=".8"/>
        <circle cx="108" cy="10.5" r="2.8" fill="#38bdf8"/>
        ${text(64, 24, 5.6, 48)}`;
      roof = { x: 40, y: 15, w: 12 };
      break;
    }
    case "trailer34": { // Remorque spécialisée attelée ou Berce / Cellule VPCE 3/4 avant
      const pod = L.pod || "#dc2626";
      const acc = L.accent || "#facc15";
      const isCell = !!L.isCell;
      const cab = "M76 47 L76 16 Q76 12 81 12 L102 12 Q107 12 110 17 L117 31 L117 46 L78 47 Z";
      body = `
        ${underShadow(52)}
        ${isCell
          ? `<rect x="8" y="40" width="70" height="5.5" rx="1.5" fill="#1e293b"/>
             <rect x="10" y="13" width="64" height="27" rx="3" fill="${pod}" stroke="${dk}" stroke-width=".95"/>
             <rect x="12" y="29" width="60" height="4.5" fill="${acc}"/>
             <line x1="28" y1="14" x2="28" y2="39" stroke="#000" stroke-opacity=".22" stroke-width="1"/>
             <line x1="56" y1="14" x2="56" y2="39" stroke="#000" stroke-opacity=".22" stroke-width="1"/>`
          : `<line x1="65" y1="41" x2="78" y2="41" stroke="#64748b" stroke-width="3" stroke-linecap="round"/>
             <rect x="10" y="19" width="56" height="23" rx="4" fill="${pod}" stroke="${dk}" stroke-width=".95"/>
             <rect x="12" y="33" width="52" height="4" fill="${acc}"/>
             <rect x="15" y="22" width="14" height="8" rx="1.5" fill="#1e293b" opacity=".55"/>`}
        <path d="${cab}" fill="${B}" stroke="${dk}" stroke-width=".9"/>
        <path d="M87 15 L104 15 L112 28 L87 28 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <rect x="89" y="34" width="21" height="5.5" rx="1" fill="#1e293b"/>
        <rect x="83" y="35" width="4" height="3" fill="#fef08a"/><rect x="112" y="35" width="4" height="3" fill="#fef08a"/>
        <path d="${cab}" fill="${SH}"/>
        ${text(isCell ? 42 : 38, 27, 5.8, 48)}
        ${wheel34(26, 48, 6.2, 7.2)}${isCell ? wheel34(48, 48, 6.2, 7.2) : ""}${wheel34(88, 48, 7.2, 8.2)}`;
      roof = { x: 82, y: 8.5, w: 16 };
      break;
    }
    default: {
      const box = "M14 45 L14 21 Q14 15 21 15 L88 15 Q96 15 103 24 L112 28 L113 44 L16 45 Z";
      body = `
        ${underShadow(52)}
        <path d="${box}" fill="${B}" stroke="${dk}" stroke-width=".95"/>
        <path d="M84 18 L99 18 L106 27 L84 27 Z" fill="${G}" stroke="${dk}" stroke-width=".7"/>
        <path d="${box}" fill="${SH}"/>
        ${text(48, 35, 6.4, 58)}
        ${wheel34(34, 46, 6.8, 7.8)}${wheel34(92, 46, 6.8, 7.8)}`;
      roof = { x: 52, y: 11.5, w: 18 };
      break;
    }
  }

  // Rampe de gyrophares (bleus ou orange) — elle clignote quand l'engin est en mission
  const bar = r => {
    if (!r || !L.light) return "";
    const on = L.light === "orange" ? "#ffab00" : "#2f7bff", off = "#4a5563", c = opt.lit ? on : off;
    return `<g class="veh-bar">
      ${opt.lit ? `<circle class="veh-halo veh-la" cx="${r.x + 3}" cy="${r.y + 1.5}" r="7" fill="${on}"/><circle class="veh-halo veh-lb" cx="${r.x + r.w - 3}" cy="${r.y + 1.5}" r="7" fill="${on}"/>` : ""}
      <rect x="${r.x}" y="${r.y - .5}" width="${r.w}" height="4.4" rx="1.8" fill="#20262e"/>
      <rect class="${opt.lit ? "veh-la" : ""}" x="${r.x + .8}" y="${r.y + .2}" width="${r.w / 2 - 1.2}" height="3" rx="1.2" fill="${c}"/>
      <rect class="${opt.lit ? "veh-lb" : ""}" x="${r.x + r.w / 2 + .4}" y="${r.y + .2}" width="${r.w / 2 - 1.2}" height="3" rx="1.2" fill="${c}"/>
    </g>`;
  };
  const flip = opt.flip ? ` transform="translate(128 0) scale(-1 1)"` : "";
  // Le texte ne doit pas être affiché à l'envers quand l'engin roule vers la gauche
  const svgBody = opt.flip ? body.replace(/<text /g, `<text transform="scale(-1 1)" `).replace(/<text transform="scale\(-1 1\)" x="([\d.]+)"/g, (m, x) => `<text transform="scale(-1 1)" x="${-x}"`) : body;
  return `<svg class="veh-svg${opt.lit ? " veh-on" : ""}" viewBox="-3 -1 134 64" width="${w}" height="${h}"${ph} aria-hidden="true"><defs>${defs}</defs><g${flip}>${svgBody}${bar(roof)}${roof && roof.rear ? bar(roof.rear) : ""}</g></svg>`;
}

// Texte de l'info-bulle (attribut title)
function vehTitle(type){
  const i = VEH_INFO[type];
  if (!i) return (TYPES[type] && TYPES[type].d) || type;
  return `${(TYPES[type] && TYPES[type].n) || type} — ${i.full}\n\nÀ quoi il sert : ${i.role}\nÉquipage : ${i.crew}`;
}

// Pastille « miniature + code type » utilisée dans les listes
function vehChip(u, opt){
  opt = opt || {};
  const t = u.t || u;
  const col = (TYPES[t] && TYPES[t].c) || "#4aa3ff";
  const uidAttr = (typeof u === "object" && u && u.id != null) ? ` data-unit-id="${u.id}"` : "";
  return `<span class="veh-chip" data-veh-tip="${t}"${uidAttr}>${vehSVG(t, { w: opt.w || 40, lit: opt.lit !== undefined ? opt.lit : (typeof u === "object" && vehLightsOn(u)) })}<span class="tb" style="background:${col}">${(TYPES[t] && TYPES[t].n) || t}</span></span>`;
}

// Contenu HTML enrichi de l'info-bulle : affiche en temps réel l'action en cours sur un véhicule précis
function buildUnitLiveTooltipHtml(u, typeOverride){
  const t = (u && u.t) || typeOverride;
  const i = VEH_INFO[t];
  const eHtml = s => typeof esc === "function" ? esc(s) : String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
  if (!u) {
    if (!i) return "";
    return `<div class="veh-tip-head">${vehSVG(t, { w: 76, lit: true })}<div><b>${eHtml((TYPES[t] && TYPES[t].n) || t)}</b><small>${eHtml(i.full)}</small></div></div>
      <div class="veh-tip-role"><b>À quoi il sert :</b> ${eHtml(i.role)}</div><div class="veh-tip-crew">👥 ${eHtml(i.crew)}</div>`;
  }
  const stCode = typeof sd === "function" ? sd(u) : (u.status || 2);
  const stText = typeof statusLabelForUnit === "function" ? statusLabelForUnit(u) : ("Statut " + stCode);
  const a = typeof unitActivity === "function" ? unitActivity(u) : null;
  let liveHtml = "";
  if (u.brokenDown) {
    liveHtml += `<div class="veh-tip-act" style="border-left-color:#ef4444">🔧 <b>En panne mécanique</b>${u.breakdownReason ? " · " + eHtml(u.breakdownReason) : ""}</div>`;
  } else if (a) {
    const col = a.col || "#38bdf8";
    const fmt = s => typeof fmtMinSec === "function" ? fmtMinSec(s) : (Math.floor(s / 60) + " min " + (s % 60) + " s");
    const travelPhases = ["go", "toHosp", "toGarage", "back", "alert", "refill_go", "maritime_to_shore", "maritime_return_sea", "int_maritime_to_shore", "int_maritime_return_sea"];
    const dist = (typeof fmtDistRemain === "function" && travelPhases.includes(u.phase)) ? fmtDistRemain(u) : "";
    const pct = (a.rem != null && a.tot > 0) ? Math.max(3, Math.min(100, Math.round((1 - a.rem / a.tot) * 100))) : null;
    liveHtml += `<div class="veh-tip-act" style="border-left-color:${col}">${a.ic || "📍"} <b>${eHtml(a.txt)}</b></div>`;
    if (a.rem != null || dist) {
      const remTxt = a.rem != null ? `${a.lbl ? eHtml(a.lbl) + " " : ""}<b>${eHtml(fmt(a.rem))}</b>` : "";
      liveHtml += `<div class="veh-tip-meta">${remTxt}${remTxt && dist ? " · " : ""}${eHtml(dist)}</div>`;
    }
    if (pct != null) {
      liveHtml += `<div class="veh-tip-prog"><i style="width:${pct}%;background:${col}"></i></div>`;
    }
  } else {
    liveHtml += `<div class="veh-tip-act" style="border-left-color:#22c55e">✅ <b>Disponible en caserne</b>${u.st ? " (" + eHtml(u.st) + ")" : ""}</div>`;
  }

  const extras = [];
  if (u.asCurrentActionId && typeof AS_ACTIONS !== "undefined" && AS_ACTIONS[u.asCurrentActionId]) {
    const actObj = AS_ACTIONS[u.asCurrentActionId];
    if (!a || !a.txt || !a.txt.includes(actObj.label)) {
      extras.push(`⚙️ Action : ${eHtml(actObj.label)}`);
    }
  }
  if (u.talk && u.talk.expertAction) {
    extras.push(`🎓 Ordre attendu : ${eHtml(u.talk.expertAction.title || u.talk.expertAction.shortStatus || "Décision requise")}`);
  } else if (u.talk && u.talk.text) {
    extras.push(`📻 Radio : ${eHtml(String(u.talk.text).slice(0, 120))}`);
  }
  if (u.waterCap > 0) {
    const pctW = Math.round(((u.waterLevel || 0) / u.waterCap) * 100);
    extras.push(`💧 Citerne : ${Math.round(u.waterLevel || 0)} / ${u.waterCap} L (${pctW} %)`);
  }
  if (typeof u.energy === "number" && u.energy < 80) {
    extras.push(`⚡ Énergie équipage : ${Math.round(u.energy)} %`);
  }
  const extraHtml = extras.length ? `<div class="veh-tip-extra">${extras.map(x => `<div>${x}</div>`).join("")}</div>` : "";
  const footTxt = i ? `${i.full} · 👥 ${i.crew}` : ((TYPES[t] && TYPES[t].d) || "");

  return `<div class="veh-tip-head">${vehSVG(t, { w: 64, lit: vehLightsOn(u) })}<div><b>${eHtml(u.name || ((TYPES[t] && TYPES[t].n) || t))}</b><small>${u.st ? eHtml(u.st) + " · " : ""}<span class="veh-tip-st"><span class="st s${stCode}">${stCode}</span> ${eHtml(stText)}</span></small></div></div>
    <div class="veh-tip-live">${liveHtml}${extraHtml}</div>
    ${footTxt ? `<div class="veh-tip-foot">${eHtml(footTxt)}</div>` : ""}`;
}
if (typeof window !== "undefined") window.buildUnitLiveTooltipHtml = buildUnitLiveTooltipHtml;

// Info-bulle riche au survol (remplace le title natif, plus lisible).
// Elle reste affichée tant que la souris est sur l'engin, même quand la liste
// se rafraîchit, et disparaît avec un petit délai quand on s'éloigne.
(function(){
  let tip = null, cur = null, hideT = null;
  function show(t, ev, uid, forceRefresh){
    const u = (uid && typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.find(x => x && String(x.id) === String(uid))
      : null;
    const i = VEH_INFO[t];
    if (!u && !i) return;
    clearTimeout(hideT); hideT = null;
    if (!tip) { tip = document.createElement("div"); tip.className = "veh-tip"; document.body.appendChild(tip); }
    const key = u ? ("u:" + u.id) : ("t:" + t);
    if (cur !== key || forceRefresh || tip.style.display !== "block") {
      tip.innerHTML = buildUnitLiveTooltipHtml(u, t);
      cur = key;
    }
    tip.style.display = "block";
    place(ev);
  }
  function place(ev){
    if (!tip || tip.style.display !== "block" || !ev) return;
    const pad = 14, r = tip.getBoundingClientRect();
    let x = ev.clientX + pad, y = ev.clientY + pad;
    if (x + r.width > innerWidth - 6) x = ev.clientX - r.width - pad;
    if (y + r.height > innerHeight - 6) y = ev.clientY - r.height - pad;
    tip.style.left = Math.max(4, x) + "px"; tip.style.top = Math.max(4, y) + "px";
  }
  function hideSoon(){
    if (hideT) return; // déjà programmé
    hideT = setTimeout(() => { hideT = null; if (tip) tip.style.display = "none"; cur = null; }, 350);
  }
  // On regarde l'élément réellement sous la souris (la liste peut avoir été redessinée entre-temps)
  function coordsOf(ev, v){
    if (ev && typeof ev.clientX === "number" && (ev.clientX || ev.clientY)) return { clientX: ev.clientX, clientY: ev.clientY };
    const r = v && v.getBoundingClientRect ? v.getBoundingClientRect() : null;
    return r ? { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 } : { clientX: 60, clientY: 60 };
  }
  function checkByPoint(pt){
    const el = document.elementFromPoint(pt.clientX, pt.clientY);
    const v = el && el.closest && el.closest("[data-veh-tip]");
    if (v) {
      const uid = v.getAttribute("data-unit-id");
      show(v.getAttribute("data-veh-tip"), pt, uid, !!uid);
    } else if (tip && tip.style.display === "block") {
      hideSoon();
    }
  }
  let last = null;
  let rafId = 0;
  document.addEventListener("mousemove", ev => {
    last = { clientX: ev.clientX, clientY: ev.clientY };
    // Évite document.elementFromPoint() synchrone à chaque pixel de souris (reflow forcé)
    const v = ev.target && ev.target.closest && ev.target.closest("[data-veh-tip]");
    if (v) {
      const t = v.getAttribute("data-veh-tip");
      const uid = v.getAttribute("data-unit-id");
      const key = uid ? ("u:" + uid) : ("t:" + t);
      if (cur !== key || !tip || tip.style.display !== "block") {
        show(t, last, uid, true);
      } else if (!rafId) {
        rafId = requestAnimationFrame(() => { rafId = 0; if (last) place(last); });
      }
    } else if (tip && tip.style.display === "block") {
      hideSoon();
    }
  }, { passive: true });
  // rafraîchissement des listes : on revérifie et met à jour l'action en direct uniquement si l'infobulle est affichée
  setInterval(() => { if (last && tip && tip.style.display === "block") checkByPoint(last); }, 400);
  document.addEventListener("wheel", () => { if (tip) tip.style.display = "none"; cur = null; }, { passive: true });
  document.addEventListener("click", ev => {
    const v = ev.target && ev.target.closest && ev.target.closest("[data-veh-tip]");
    if (v) {
      const pt = coordsOf(ev, v);
      last = pt;
      show(v.getAttribute("data-veh-tip"), pt, v.getAttribute("data-unit-id"), true);
    } else if (tip && tip.style.display === "block") {
      clearTimeout(hideT); hideT = null; tip.style.display = "none"; cur = null; last = null;
    }
  });
})();
