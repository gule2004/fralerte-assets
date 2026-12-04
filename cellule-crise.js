// =========================================================================
// MODULE CELLULE DE CRISE & PLANS PRÉFECTORAUX (BÊTA v2.10)
// Plans majeurs déclenchés EXCLUSIVEMENT par le Préfet / COD (jamais par appel) :
//   - Déraillement de train (ORSEC / NOVI Ferroviaire · Plan Blanc dès 40 victimes)
//   - Attentat (Vigipirate Urgence Attentat / Plan Blanc)
//   - Tempête majeure (Vigilance Rouge Vents Violents)
//   - Inondation / Crue majeure (ORSEC Inondation)
//   - Manifestation d'ampleur (Maintien de l'ordre Préfecture)
//   - Protection personnalité VIP & Escorte officielle multi-étapes
//   - Crash d'avion (ORSEC Aéro / Plan SATER · Plan Blanc)
//   - Accident industriel SEVESO (PPI Préfectoral · Plan Blanc)
//   - Alerte Épidémie / Foyer Biologique Aigu (ORSEC Sanitaire REB / NRBC Bio · Plan Blanc)
//   - Effondrement d'immeuble / Recherche décombres (ORSEC USAR / Plan NOVI)
//   - Méga-feu de forêt & Interface urbaine (ORSEC Feux de Forêts)
//   - Carambolage massif autoroutier / Poids lourds (ORSEC Autoroute / NOVI)
//   - Incendie sur paquebot de croisière en mer (ORSEC Maritime / NOVI Mer)
//   - Marée noire majeure / Naufrage pétrolier (Plan POLMAR Mer & Terre)
//   - Naufrage / Collision de ferry & Évacuation massive en mer (ORSEC / SATER Mer)
//   - Cargo chimique en avarie / Perte de conteneurs toxiques (ORSEC Maritime NRBC)
// =========================================================================
(function(){
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const pad3 = n => String(n).padStart(3, "0");
  const stamp = ts => (ts ? new Date(ts) : new Date()).toTimeString().slice(0, 5);

  const CRISE_MEDIA_MAP = {
    deraillement_train: "assets/crises/deraillement_train.jpg",
    attentat_crise: "assets/crises/attentat_crise.jpg",
    tempete_rouge: "assets/crises/tempete_rouge.jpg",
    inondation_majeure: "assets/crises/inondation_majeure.jpg",
    manifestation_ampleur: "assets/crises/manifestation_ampleur.jpg",
    protection_vip: "assets/crises/protection_vip.jpg",
    crash_avion: "assets/crises/crash_avion.jpg",
    crise_seveso: "assets/crises/crise_seveso.jpg",
    alerte_epidemie: "assets/crises/alerte_epidemie.jpg",
    effondrement_immeuble: "assets/crises/effondrement_immeuble.jpg",
    feu_foret_majeur: "assets/crises/feu_foret_majeur.jpg",
    carambolage_autoroute: "assets/crises/carambolage_autoroute.jpg",
    feu_paquebot: "assets/crises/feu_paquebot.jpg",
    maree_noire: "assets/crises/maree_noire.jpg",
    naufrage_ferry: "assets/crises/naufrage_ferry.jpg",
    conteneurs_toxiques_mer: "assets/crises/conteneurs_toxiques_mer.jpg"
  };

  const CRISE_VIDEO_MAP = {
    deraillement_train: "assets/crises/deraillement_train.mp4",
    attentat_crise: "assets/crises/attentat_crise.mp4",
    tempete_rouge: "assets/crises/tempete_rouge.mp4",
    inondation_majeure: "assets/crises/inondation_majeure.mp4",
    manifestation_ampleur: "assets/crises/manifestation_ampleur.mp4",
    protection_vip: "assets/crises/protection_vip.mp4",
    crash_avion: "assets/crises/crash_avion.mp4",
    crise_seveso: "assets/crises/crise_seveso.mp4",
    alerte_epidemie: "assets/crises/alerte_epidemie.mp4",
    effondrement_immeuble: "assets/crises/effondrement_immeuble.mp4",
    feu_foret_majeur: "assets/crises/feu_foret_majeur.mp4",
    carambolage_autoroute: "assets/crises/carambolage_autoroute.mp4"
  };
  window.CRISE_VIDEO_MAP = CRISE_VIDEO_MAP;
  function safeCriseAsset(u){
    const s = String(u || "").trim();
    return /^assets\/[a-zA-Z0-9._\/-]+$/.test(s) ? s : "";
  }
  function getCriseVideoSrc(c){
    if (!c) return "";
    const mv = safeCriseAsset(c.mediaVideo);
    if (mv) return mv;
    return (c.scenId && CRISE_VIDEO_MAP[c.scenId]) ? CRISE_VIDEO_MAP[c.scenId] : "";
  }

  const CRISE_SCENARIOS = {
    deraillement_train: {
      id: "deraillement_train",
      title: "Déraillement de train voyageurs",
      planCode: "ORSEC · NOVI FERROVIAIRE",
      severity: "critique",
      severityLabel: "PLAN NOVI / CRISE",
      icon: "🚆",
      locKind: "rail",
      mediaFx: "smoke_fire",
      victimsCount: 48,
      victimsRange: [18, 100],
      victimProfile: { ua: 5, ur: 9, eu: 6, dcd: 2, pzcUa: "C01", pzcUr: "T02", pzcEu: "C06", injuries: ["Polytraumatisme grave après choc ferroviaire", "Traumatisme thoracique et fracture fémorale", "Fracture ouverte tibia-péroné", "Traumatisme crânien avec perte de connaissance", "Plaie profonde et état de choc", "Lombalgies violentes et contusions multiples", "État de stress aigu (impliqué valide)"] },
      brief: "Sortie de voie d'une rame voyageurs TER avec multiples voitures couchées, caténaire sectionnée et plus de 20 blessés. Activation immédiate du Plan NOVI et déploiement d'une colonne lourde interservices.",
      baseScore: 340,
      baseXp: 115,
      phases: [
        {
          id: "p1",
          title: "Bouclage ferroviaire, COS & Désincarcération Rail-Route",
          order: "Ordres du Préfet : geler le trafic SNCF, couper la caténaire haute tension, installer le PC COS et engager la désincarcération multi-rames.",
          sec: 55,
          slots: [
            { id: "s1", label: "Commandement Opérationnel (VPC / COS)", accept: ["VPC", "VL", "VCOM"] },
            { id: "s2", label: "Bouclage FDO secteur ferroviaire #1", accept: ["GEND", "POLICE", "SUGE", "PSIG", "SENTINELLE"] },
            { id: "s3", label: "Périmètre & Contrôle abords gare #2", accept: ["POLICE", "GEND", "SUGE", "PSIG"] },
            { id: "s4", label: "Régulation couloirs d'accès secours (Motos)", accept: ["MOTO", "MOTOPN", "VRI", "POLICE", "SMUR_MOTO"] },
            { id: "s5", label: "Coupure caténaire & Risque électrique", accept: ["SNCF_INFRA", "ENEDIS", "NACELLE", "VTU"] },
            { id: "s6", label: "Secours Rail-Route / Désincarcération #1", accept: ["FPTSR_RR", "SNCF_INFRA", "SUGE", "FPTSR", "VSR", "FPT"] },
            { id: "s7", label: "Désincarcération lourde rames #2", accept: ["VSR", "PELLE_SD", "FPTSR", "FPT"] },
            { id: "s8", label: "Protection incendie & Accès rames couchées #3", accept: ["FPT", "EPA", "EPC", "FPTL"] },
            { id: "s9", label: "Reconnaissance & Éclairage lourd de zone", accept: ["VTUBAL", "VTU", "EPA", "EPC"] }
          ]
        },
        {
          id: "p2",
          title: "Plan NOVI · PMA, Plan Blanc & Norias sanitaires massives",
          order: "Ordres du Préfet : installer le PC Médical (PCM/DSM), activer le Plan Blanc (dès 40 victimes) et engager les colonnes d'ambulances pour évacuation.",
          sec: 68,
          slots: [
            { id: "s10", label: "Commandement médical PMA (PCM / DSM)", accept: ["PCM", "VLDSM", "UMM", "SMUR", "UMH"] },
            { id: "s11", label: "Équipe médicale déchocage SMUR #1", accept: ["SMUR", "UMH", "UMM", "SMUR_MOTO"] },
            { id: "s12", label: "Équipe médicale PMA SMUR / UMH #2", accept: ["UMH", "UMM", "V_EFS", "SMUR"] },
            { id: "s13", label: "Hélismur / Évacuation aérienne UA (HéliSMUR / EVASAN)", accept: ["HELISMUR", "AVION_EVASAN", "SMUR"] },
            { id: "s13b", label: "Hélicoptère Sécurité Civile DRAGON · Appui & évac. UA", accept: ["DRAGON", "HELISMUR", "AVION_EVASAN"] },
            { id: "s14", label: "Vecteur évacuation UA #1 (VSAV / AR NÉO)", accept: ["VSAV", "VSAVHR", "VSAV_BARI", "AR_NEO", "AMB"] },
            { id: "s15", label: "Vecteur évacuation UA #2 (VSAV)", accept: ["VSAV", "VSAVHR", "VPSP", "AMB"] },
            { id: "s16", label: "Vecteur évacuation UA #3 (VSAV)", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s17", label: "Vecteur évacuation UR #4 (VSAV)", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s18", label: "Vecteur évacuation UR #5 (AMB)", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s19", label: "Vecteur évacuation UR #6 (AMB)", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s20", label: "Appui incendie & Alimentation PMA", accept: ["FPT", "CDHR", "VTU", "GROUPE_ELEC", "V_EFS"] }
          ]
        },
        {
          id: "p3",
          title: "Soutien CUMP, Constatations BEA-TT & Remise en voie",
          order: "Ordres du Préfet : soutenir les impliqués (CUMP), figer les constatations judiciaires (OPJ/PTS/BEA-TT) et dégager les abords.",
          sec: 48,
          slots: [
            { id: "s21", label: "Cellule médico-psychologique (CUMP)", accept: ["CUMP", "SMUR", "VSAV"] },
            { id: "s22", label: "Enquête judiciaire OPJ / BEA-TT", accept: ["OPJ", "GEND", "POLICE"] },
            { id: "s23", label: "Police technique (MOBILAB / PTS)", accept: ["MOBILAB", "OPJ", "GEND"] },
            { id: "s24", label: "Relève sanitaire & Impliqués", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s25", label: "Relevage rames lourd (Camion-Grue GRUE / DEP PL / PELLE SD)", accept: ["GRUE", "DEP_PL", "PELLE_SD", "DEP", "DIRNO", "DIR", "BALAY"] }
          ]
        }
      ]
    },

    attentat_crise: {
      id: "attentat_crise",
      title: "Attentat / Menace terroriste multisite",
      planCode: "VIGIPIRATE URGENCE ATTENTAT · PLAN BLANC",
      severity: "critique",
      severityLabel: "URGENCE ATTENTAT",
      icon: "🛡️",
      locKind: "public",
      mediaFx: "strobe_night",
      victimsCount: 45,
      victimsRange: [16, 95],
      victimProfile: { ua: 7, ur: 10, eu: 5, dcd: 2, pzcUa: "C01", pzcUr: "T01", pzcEu: "C06", injuries: ["Blessure par souffle / polycriblage critique", "Hémorragie sévère membre inférieur (garrot posé)", "Traumatisme thoracique pénétrant", "Blast auriculaire et détresse respiratoire", "Plaies multiples par éclats", "Contusions suite bousculade / chute", "Choc psychologique aigu post-traumatique"] },
      brief: "Attaque coordonnée signalée sur secteur à forte affluence avec nombreuses victimes. Le Préfet active la Cellule de Crise COD, le niveau Urgence Attentat et engage les colonnes d'intervention.",
      baseScore: 360,
      baseXp: 125,
      phases: [
        {
          id: "p1",
          title: "Zone d'exclusion, Forces spéciales & Levée de doute",
          order: "Ordres du Préfet : boucler hermétiquement le quartier, engager les forces spéciales (RAID/GIGN) et lever le doute pyrotechnique sur zone rouge.",
          sec: 55,
          slots: [
            { id: "s1", label: "Colonne tactique Forces Spéciales (RAID / GIGN / CENTAURE)", accept: ["RAID", "GIGN", "CENTAURE", "VLTP"] },
            { id: "s2", label: "Appui tactique blindé / Sentinelle #1", accept: ["PSIG", "CENTAURE", "SENTINELLE", "VBMO", "VMO", "POLICE", "GEND"] },
            { id: "s3", label: "Bouclage hermétique périmètre FDO #1", accept: ["POLICE", "GEND", "PM", "SUGE", "SENTINELLE"] },
            { id: "s4", label: "Bouclage périmètre élargi FDO #2", accept: ["GEND", "POLICE", "SUGE", "PSIG", "SENTINELLE"] },
            { id: "s5", label: "Déminage NEDEX (robot & neutralisation)", accept: ["DEMIN", "POLICE", "GEND"] },
            { id: "s6", label: "Cynophile détection explosifs (CYNO / CYNO EXPLO)", accept: ["V_CYNO_EXPLO", "CYNOFDO", "DEMIN", "POLICE"] },
            { id: "s7", label: "Couloirs motards pour secours & évacuations", accept: ["MOTOPN", "MOTO", "SMUR_MOTO", "VRI", "POLICE"] },
            { id: "s8", label: "Poste de Commandement Interservices (VPC / VCOM)", accept: ["VPC", "VL", "VCOM"] }
          ]
        },
        {
          id: "p2",
          title: "Plan Blanc · Damage Control & Chaîne d'évacuation",
          order: "Ordres du Préfet : installer le PMA hors zone rouge, activer le Plan Blanc (dès 40 victimes) et lancer les norias sanitaires sous escorte.",
          sec: 68,
          slots: [
            { id: "s9", label: "Commandement médical Plan Blanc (PCM / UMM / DSM)", accept: ["PCM", "VLDSM", "UMM", "SMUR", "UMH"] },
            { id: "s10", label: "Médicalisation Damage Control SMUR #1", accept: ["SMUR", "UMH", "UMM", "SMUR_MOTO"] },
            { id: "s11", label: "Renfort médical UMH / Sang EFS #2", accept: ["UMH", "UMM", "V_EFS", "SMUR"] },
            { id: "s12", label: "Évacuation héliportée Hélismur / EVASAN", accept: ["HELISMUR", "AVION_EVASAN", "SMUR"] },
            { id: "s12b", label: "Hélicoptère Sécurité Civile DRAGON · Appui & évac. UA", accept: ["DRAGON", "HELISMUR", "AVION_EVASAN"] },
            { id: "s13", label: "Extraction blessés UA VSAV / AR NÉO #1", accept: ["VSAV", "VSAVHR", "VSAV_BARI", "AR_NEO", "AMB"] },
            { id: "s14", label: "Extraction blessés UA VSAV #2", accept: ["VSAV", "VSAVHR", "VPSP", "AMB"] },
            { id: "s15", label: "Extraction blessés UA VSAV #3", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s16", label: "Extraction blessés UR VSAV #4", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s17", label: "Extraction blessés UR AMB #5", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s18", label: "Extraction blessés UR AMB #6", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s19", label: "Protection incendie & Éclairage PMA", accept: ["FPT", "FPTSR", "VTUBAL", "VTU"] }
          ]
        },
        {
          id: "p3",
          title: "Police technique (PTS), CUMP & Levée du confinement",
          order: "Ordres du Préfet : figer la scène judiciaire (PTS/SDAT), accompagner les témoins (CUMP) et sécuriser la réouverture.",
          sec: 50,
          slots: [
            { id: "s20", label: "PTS / Laboratoire criminalistique (MOBILAB)", accept: ["MOBILAB", "OPJ", "POLICE"] },
            { id: "s21", label: "Investigation OPJ / Négociation", accept: ["OPJ", "NEGO", "GEND", "POLICE"] },
            { id: "s22", label: "Cellule d'urgence médico-psy (CUMP) #1", accept: ["CUMP", "SMUR"] },
            { id: "s23", label: "Appui sanitaire post-crise CUMP #2", accept: ["VSAV", "CUMP", "AMB"] },
            { id: "s24", label: "Neutralisation axes & Balayage voirie", accept: ["BALAY", "DIRNO", "VTUBAL", "DEP"] },
            { id: "s25", label: "Surveillance & Contrôle réouverture FDO", accept: ["POLICE", "GEND", "PSIG"] }
          ]
        }
      ]
    },

    tempete_rouge: {
      id: "tempete_rouge",
      title: "Tempête majeure · Vigilance Rouge",
      planCode: "ORSEC INTEMPÉRIES · VIGILANCE ROUGE",
      severity: "majeur",
      severityLabel: "VIGILANCE ROUGE",
      icon: "🌪️",
      locKind: "public",
      isNatural: true,
      mediaFx: "storm_rain",
      victimsCount: 14,
      victimsRange: [5, 28],
      victimProfile: { ua: 2, ur: 5, eu: 3, dcd: 0, pzcUa: "T02", pzcUr: "T03", pzcEu: "C06", injuries: ["Chute de branche lourde : traumatisme crânien", "Chute de matériau toiture : fracture épaule", "Electrisation modérée près câble au sol", "Hypothermie et plaies légères", "Personne bloquée en véhicule sous arbre"] },
      brief: "Rafales supérieures à 135 km/h sur le département : toitures arrachées, câbles haute tension au sol et axes coupés. Coordination COD préfectorale multi-services activée.",
      baseScore: 260,
      baseXp: 85,
      phases: [
        {
          id: "p1",
          title: "Coupures haute tension, Élagage & Coupure des axes",
          order: "Ordres du Préfet : mettre hors tension les lignes arrachées, fermer les axes dangereux et dégager les arbres menaçants.",
          sec: 48,
          slots: [
            { id: "s1", label: "Urgence Électricité ENEDIS #1", accept: ["ENEDIS", "GROUPE_ELEC", "NACELLE", "VTU"] },
            { id: "s2", label: "Nacelle Haute Tension & Élagage #2", accept: ["ELAGUEUSE", "NACELLE", "ENEDIS", "EPA"] },
            { id: "s3", label: "Grande Échelle / Bâchage toitures (VPRO / EPC / EPA)", accept: ["VPRO", "EPC", "EPA", "VTU", "FPT"] },
            { id: "s4", label: "Équipe tronçonnage & Déblaiement #1", accept: ["ELAGUEUSE", "VTU", "FPTL", "FPT"] },
            { id: "s5", label: "Équipe sauvetage & Bâchage #2 (VPRO)", accept: ["VPRO", "FPTSR", "FPT", "VTU"] },
            { id: "s6", label: "Coupure circulation FDO #1", accept: ["GEND", "POLICE", "PSIG"] },
            { id: "s7", label: "Déviations rapides FDO (Motos)", accept: ["MOTO", "MOTOPN", "POLICE", "GEND"] }
          ]
        },
        {
          id: "p2",
          title: "Dégagement des axes vitaux & Secours sinistrés",
          order: "Ordres du Préfet : installer le PC terrain, rétablir les itinéraires hospitaliers et prendre en charge les blessés.",
          sec: 56,
          slots: [
            { id: "s8", label: "PC Avancé terrain SDIS (VPC / VL)", accept: ["VPC", "VL", "VCOM"] },
            { id: "s9", label: "Voirie / Lame / Déblaiement chaussée #1", accept: ["DIRNO", "DIR", "DENEIG", "VCH", "CHENILLETTE", "ELAGUEUSE"] },
            { id: "s10", label: "Appui voirie & Balisage nocturne #2 (TMA / VTUBAL)", accept: ["TMA", "VTUBAL", "DIRNO", "BALAY"] },
            { id: "s11", label: "Commandement médical terrain SMUR", accept: ["SMUR", "UMH", "PCM"] },
            { id: "s12", label: "Secours victimes sinistrées VSAV / Chenillette #1", accept: ["VSAV", "VSAVHR", "VCH", "CHENILLETTE", "AMB"] },
            { id: "s13", label: "Secours victimes sinistrées VSAV #2", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s14", label: "Secours victimes sinistrées AMB #3", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s15", label: "Dépannage & Relevage lourd (DEP / DEP PL / GRUE)", accept: ["DEP", "DEP_PL", "GRUE", "DIRNO"] }
          ]
        },
        {
          id: "p3",
          title: "Sécurisation réseaux & Bilan préfectoral",
          order: "Ordres du Préfet : vérifier l'intégrité gaz/eau/électricité et préparer la levée de la vigilance rouge.",
          sec: 42,
          slots: [
            { id: "s16", label: "Contrôle sécurité réseau Gaz", accept: ["GAZ", "VTU"] },
            { id: "s17", label: "Réalimentation électrique & Carburant (GROUPE ÉLEC / BERCE CARB)", accept: ["GROUPE_ELEC", "BERCE_CARB", "ENEDIS", "NACELLE"] },
            { id: "s18", label: "Contrôle Eau potable, Exhaure & Pompe GD", accept: ["CITERNE_EAU_POTABLE", "EAU", "V_POMP_GD", "HYDROC", "VEX"] },
            { id: "s19", label: "Balayage & Remise en état voirie", accept: ["BALAY", "DIRNO"] },
            { id: "s20", label: "Ronde de levée de vigilance FDO", accept: ["GEND", "POLICE", "PM"] }
          ]
        }
      ]
    },

    inondation_majeure: {
      id: "inondation_majeure",
      title: "Inondation majeure / Crue & Submersion",
      planCode: "ORSEC INONDATION · CRUE CENTENNALE",
      severity: "majeur",
      severityLabel: "CRUE MAJEURE",
      icon: "🌊",
      locKind: "water",
      isNatural: true,
      mediaFx: "flood_rain",
      victimsCount: 22,
      victimsRange: [8, 45],
      victimProfile: { ua: 2, ur: 7, eu: 5, dcd: 0, pzcUa: "C03", pzcUr: "C06", pzcEu: "C06", injuries: ["Hypothermie sévère après immersion prolongée", "Noyade stade 2 secourue par hélitreuillage", "Hypothermie modérée (évacué par embarcation)", "Plaie membre inférieur dans eau souillée", "Détresse respiratoire post-inhalation d'eau", "Personne âgée isolée évacuée en sécurité"] },
      brief: "Débordement rapide et montée des eaux submergeant habitations et axes stratégiques. Le Préfet déclenche le dispositif lourd ORSEC Inondation multi-équipes.",
      baseScore: 280,
      baseXp: 90,
      phases: [
        {
          id: "p1",
          title: "Sauvetage aquatique, Commandement & Bouclage axes noyés",
          order: "Ordres du Préfet : évacuer d'urgence les habitants isolés par les eaux (plongeurs, embarcations, héliportage), installer le PC COS et fermer les routes submergées.",
          sec: 55,
          slots: [
            { id: "s1", label: "Commandement COD terrain (VPC / VL)", accept: ["VPC", "VL"] },
            { id: "s2", label: "Sauvetage aquatique / Aéroglisseur / Chenillette / VCH #1", accept: ["AEROGLISSEUR", "VCH", "CHENILLETTE", "SAV", "VTU"] },
            { id: "s3", label: "Sauvetage aquatique / Embarcations & Plongeurs #2", accept: ["AEROGLISSEUR", "BLS", "SAV", "BFL", "FPT"] },
            { id: "s4", label: "Hélitreuillage Dragon / Caïman MN / HéliGend", accept: ["DRAGON", "CAIMAN_MN", "HELIGEND"] },
            { id: "s5", label: "Balisage routes coupées DIRNO", accept: ["DIRNO", "DIR", "VTUBAL"] },
            { id: "s6", label: "Bouclage routes inondées Gendarmerie", accept: ["GEND", "POLICE", "PSIG"] },
            { id: "s7", label: "Régulation ponts & déviations FDO", accept: ["POLICE", "MOTO", "GEND"] }
          ]
        },
        {
          id: "p2",
          title: "PMA Hypothermies, Pompage lourd & Norias d'évacuation",
          order: "Ordres du Préfet : ouvrir le PMA pour les hypothermies, engager les colonnes sanitaires (VSAVHR/VSAV/AMB) et lancer le pompage lourd sur les points bas.",
          sec: 64,
          slots: [
            { id: "s8", label: "Commandement médical & Hypothermies (PCM / SMUR / UMH)", accept: ["PCM", "VLDSM", "SMUR", "UMH"] },
            { id: "s9", label: "Médicalisation SMUR / HéliSMUR", accept: ["SMUR", "UMH", "HELISMUR"] },
            { id: "s10", label: "Prise en charge hors-route VSAVHR / VCH / Chenillette #1", accept: ["VSAVHR", "VCH", "CHENILLETTE", "VSAV", "AMB"] },
            { id: "s11", label: "Évacuation sinistrés VSAV #2", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s12", label: "Évacuation sinistrés AMB #3", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s13", label: "Renfort sanitaire sinistrés VSAV #4", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s14", label: "Exhaure & Pompe Grand Débit (V_POMP_GD / VEX / HYDROC #1)", accept: ["V_POMP_GD", "VEX", "HYDROC", "VTU", "DIRNO"] },
            { id: "s15", label: "Pompage grande capacité FPT / V_POMP_GD / VEX / CDHR #1", accept: ["V_POMP_GD", "VEX", "FPT", "FPTL", "CDHR"] },
            { id: "s16", label: "Appui pompage & Bâchage #2", accept: ["VEX", "V_POMP_GD", "VPRO", "CDHR", "CCFS", "CCF", "FPT"] },
            { id: "s16b", label: "Dépannage véhicules noyés", accept: ["DEP", "VTU"] }
          ]
        },
        {
          id: "p3",
          title: "Sécurisation réseaux & Réouverture",
          order: "Ordres du Préfet : contrôler les réseaux eau potable, électricité et gaz avant réintégration des riverains.",
          sec: 45,
          slots: [
            { id: "s17", label: "Contrôle & Distribution Eau potable (CITERNE EAU / EAU / POMPE GD)", accept: ["CITERNE_EAU_POTABLE", "EAU", "V_POMP_GD", "HYDROC", "VEX"] },
            { id: "s18", label: "Sécurisation Électricité & Carburant (GROUPE ÉLEC / BERCE CARB)", accept: ["ENEDIS", "GROUPE_ELEC", "BERCE_CARB", "NACELLE"] },
            { id: "s19", label: "Sécurisation réseau Gaz", accept: ["GAZ", "VTU"] },
            { id: "s20", label: "Nettoyage boues / Balayage voirie", accept: ["BALAY", "DIRNO", "HYDROC"] },
            { id: "s21", label: "Soutien sinistrés CUMP / VSAV", accept: ["CUMP", "VSAV"] }
          ]
        }
      ]
    },

    manifestation_ampleur: {
      id: "manifestation_ampleur",
      title: "Manifestation d'ampleur & Troubles publics",
      planCode: "PRÉFECTURE · MAINTIEN DE L'ORDRE",
      severity: "majeur",
      severityLabel: "ORDRE PUBLIC",
      icon: "🪧",
      locKind: "prefecture",
      mediaFx: "flare_smoke",
      victimsCount: 20,
      victimsRange: [8, 44],
      victimProfile: { ua: 2, ur: 6, eu: 4, dcd: 0, pzcUa: "T01", pzcUr: "T02", pzcEu: "C05", injuries: ["Traumatisme crânien par projectile", "Brûlure thermique par engin pyrotechnique", "Gêne respiratoire importante aux gaz lacrymogènes", "Fracture poignet lors de mouvement de foule", "Plaie arcade et contusions"] },
      brief: "Rassemblement massif dégénérant aux abords des bâtiments officiels avec barricades, feux urbains et blessés. La Préfecture coordonne un dispositif lourd de maintien de l'ordre.",
      baseScore: 265,
      baseXp: 85,
      phases: [
        {
          id: "p1",
          title: "Protection Préfecture & Colonnes Forces Mobiles",
          order: "Ordres du Préfet : tenir les bâtiments publics, dégager les barricades et canaliser le cortège.",
          sec: 50,
          slots: [
            { id: "s1", label: "Force mobile blindée (CENTAURE / VBMO / VMO) #1", accept: ["CENTAURE", "VBMO", "VMO", "PSIG"] },
            { id: "s2", label: "Colonne maintien de l'ordre (VMO / POL. ÉQUESTRE) #2", accept: ["VMO", "VBMO", "CENTAURE", "POL_EQUESTRE", "POLICE", "GEND"] },
            { id: "s3", label: "Engin lanceur d'eau (CANON EAU / ELE)", accept: ["CANON_EAU", "ELE", "VMO", "VBMO"] },
            { id: "s4", label: "Section intervention FDO #1", accept: ["PSIG", "POLICE", "GEND", "POL_EQUESTRE"] },
            { id: "s5", label: "Bouclage axes officiels FDO #2", accept: ["POLICE", "GEND", "PM", "POL_EQUESTRE"] },
            { id: "s6", label: "Motards régulation & Renseignement", accept: ["MOTOPN", "MOTO", "POLICE", "SMUR_MOTO"] },
            { id: "s7", label: "PC Préfecture / Commandement terrain", accept: ["VPC", "VL"] }
          ]
        },
        {
          id: "p2",
          title: "Maîtrise des feux urbains & Secours protégés",
          order: "Ordres du Préfet : éteindre les feux de barricades, médicaliser et extraire les blessés sous protection FDO.",
          sec: 56,
          slots: [
            { id: "s8", label: "Commandement médical & SMUR protégé", accept: ["SMUR", "SMUR_MOTO", "PCM", "UMH"] },
            { id: "s9", label: "Secours médical protégé VSAV #1", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s10", label: "Secours médical protégé VSAV #2", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s11", label: "Renfort évacuation blessés AMB #3", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s12", label: "Extinction feux urbains / Barricades #1", accept: ["FPT", "FPTL", "VTU"] },
            { id: "s13", label: "Appui extinction mobilier urbain #2", accept: ["FPTL", "FPT", "VTU"] },
            { id: "s14", label: "Évacuation interpellés (TPI / FDO)", accept: ["TPI", "PSIG", "POLICE"] },
            { id: "s15", label: "Appui sécurisation secteur FDO", accept: ["POLICE", "GEND", "PSIG"] }
          ]
        },
        {
          id: "p3",
          title: "Réouverture des axes & Constatations",
          order: "Ordres du Préfet : déblayer les débris, réparer le mobilier et rouvrir la circulation sous surveillance FDO.",
          sec: 42,
          slots: [
            { id: "s16", label: "Balayage & Nettoyage chaussée", accept: ["BALAY", "DIRNO"] },
            { id: "s17", label: "Signalisation & Déviations voirie", accept: ["VTUBAL", "DIRNO", "DIR"] },
            { id: "s18", label: "Dégagement épaves / Fourrière (FOURRIÈRE / DEP)", accept: ["FOURRIERE", "DEP", "VTU"] },
            { id: "s19", label: "Police judiciaire / Constatations OPJ", accept: ["OPJ", "MOBILAB", "POLICE"] },
            { id: "s20", label: "Surveillance réouverture FDO", accept: ["POLICE", "GEND", "PM"] }
          ]
        }
      ]
    },

    protection_vip: {
      id: "protection_vip",
      title: "Protection VIP & Escorte officielle",
      planCode: "PRÉFECTURE · PROTECTION & ESCORTE VIP",
      severity: "special",
      severityLabel: "ESCORTE VIP",
      icon: "🚔",
      locKind: "vip",
      noInvestigation: true,
      mediaFx: "strobe_night",
      isEscort: true,
      victimsCount: 0,
      brief: "Visite officielle d'une haute personnalité de l'État placée sous haute protection préfectorale. Sécurisez le point d'arrivée et escortez la bulle officielle sur l'ensemble du parcours.",
      baseScore: 280,
      baseXp: 95,
      phases: [
        {
          id: "p1",
          title: "Reconnaissance, Déminage & Verrouillage point d'accueil",
          order: "Ordres du Préfet (Étape 1) : effectuer le déminage pyrotechnique, verrouiller les carrefours et positionner les éclaireurs motards.",
          sec: 42,
          escortLeg: null,
          slots: [
            { id: "s1", label: "Déminage NEDEX point d'accueil", accept: ["DEMIN", "POLICE", "GEND"] },
            { id: "s2", label: "Cynophile détection explosifs (CYNO EXPLO)", accept: ["V_CYNO_EXPLO", "CYNOFDO", "DEMIN", "GEND"] },
            { id: "s3", label: "Éclaireurs motards / Ouverture axe", accept: ["MOTO", "MOTOPN", "VRI"] },
            { id: "s4", label: "Bouclage point d'accueil FDO / Sentinelle #1", accept: ["POLICE", "GEND", "PSIG", "SENTINELLE"] },
            { id: "s5", label: "Appui sécurisation carrefours FDO #2", accept: ["GEND", "POLICE", "PM", "POL_EQUESTRE"] }
          ]
        },
        {
          id: "p2",
          title: "Escorte cortège VIP · Accueil → Préfecture",
          order: "Ordres du Préfet (Étape 2) : former la bulle d'escorte officielle et acheminer le cortège jusqu'à la Préfecture.",
          sec: 52,
          escortLeg: [0, 1],
          slots: [
            { id: "s6", label: "Escorte motards tête de cortège", accept: ["MOTOPN", "MOTO", "VRI", "SMUR_MOTO"] },
            { id: "s7", label: "Motards fermeture carrefours #2", accept: ["MOTO", "MOTOPN", "POLICE"] },
            { id: "s8", label: "Protection rapprochée (VLTP / RAID / GIGN)", accept: ["VLTP", "RAID", "GIGN", "PSIG"] },
            { id: "s9", label: "Appui escorte Gendarmerie / Police / Douanes", accept: ["GEND", "POLICE", "PSIG", "DOUANE"] },
            { id: "s10", label: "Véhicule de réserve / Appui axe", accept: ["POLICE", "GEND", "VRI"] },
            { id: "s11", label: "Couverture aérienne cortège", accept: ["HELIGEND", "DRAGON", "POLICE"] }
          ]
        },
        {
          id: "p3",
          title: "Transfert officiel · Préfecture → Destination finale",
          order: "Ordres du Préfet (Étape 3) : escorter la personnalité vers le site officiel final avec dispositif médical suiveur.",
          sec: 45,
          escortLeg: [1, 2],
          slots: [
            { id: "s12", label: "Motards escorte transfert VIP", accept: ["MOTOPN", "MOTO", "VRI"] },
            { id: "s13", label: "Protection rapprochée transfert (VLTP / PSIG)", accept: ["VLTP", "PSIG", "GEND", "POLICE"] },
            { id: "s14", label: "Sécurisation arrivée site FDO", accept: ["POLICE", "GEND", "VRI"] },
            { id: "s15", label: "Soutien médical suiveur (SMUR / PCM)", accept: ["SMUR", "UMH", "PCM"] },
            { id: "s16", label: "Ambulance suiveuse cortège (VSAV)", accept: ["VSAV", "AMB"] }
          ]
        }
      ]
    },

    crash_avion: {
      id: "crash_avion",
      title: "Crash d'aéronef / Accident aérien",
      planCode: "ORSEC AÉRO · PLAN SATER",
      severity: "critique",
      severityLabel: "PLAN SATER",
      icon: "✈️",
      locKind: "airport",
      mediaFx: "smoke_fire",
      victimsCount: 52,
      victimsRange: [20, 100],
      victimProfile: { ua: 6, ur: 8, eu: 4, dcd: 2, pzcUa: "B01", pzcUr: "T01", pzcEu: "C06", injuries: ["Brûlures étendues et inhalation de fumées", "Polytraumatisme sévère par décélération", "Fracture rachis / membre inférieur", "Traumatisme facial et détresse respiratoire", "Brûlures thermiques 2e degré", "Commotion et choc psychologique aigu"] },
      brief: "Sortie de piste et crash d'un appareil commercial avec feu de kérosène et nombreuses victimes. Le Préfet déclenche le Plan SATER / ORSEC Aéro et mobilise l'ensemble des colonnes.",
      baseScore: 345,
      baseXp: 115,
      phases: [
        {
          id: "p1",
          title: "Attaque mousse kérosène, Alimentation & Désincarcération",
          order: "Ordres du Préfet : établir les lances à mousse grande puissance, alimenter en eau, boucler la piste et extraire les passagers du fuselage.",
          sec: 55,
          slots: [
            { id: "s1", label: "Commandement COS / PC Aéro (VPC / VCOM)", accept: ["VPC", "VL", "VCOM"] },
            { id: "s2", label: "Mousse aéro Panther / Grande puissance #1 (VMA / FMOGP / CCI)", accept: ["VMA", "FMOGP", "CCI", "FPT"] },
            { id: "s3", label: "Attaque incendie kérosène #2 (VMA / FPT / FPTSR)", accept: ["VMA", "FPT", "FPTSR", "FMOGP"] },
            { id: "s4", label: "Alimentation eau grande capacité & Carburant (CDHR / CCFS / BERCE CARB)", accept: ["CDHR", "CCFS", "CCF", "FPT", "GROUPE_ELEC", "BERCE_CARB"] },
            { id: "s5", label: "Désincarcération lourde fuselage (VSR / PELLE SD)", accept: ["VSR", "PELLE_SD", "FPTSR", "FPT"] },
            { id: "s6", label: "Éclairage & Sauvetage en hauteur (EPC / EPA / VTUBAL)", accept: ["EPC", "EPA", "VTUBAL", "VTU"] },
            { id: "s7", label: "Bouclage périmètre piste Gendarmerie / GTA", accept: ["GEND", "POLICE", "PSIG"] },
            { id: "s8", label: "Couloir accès secours FDO", accept: ["MOTO", "MOTOPN", "POLICE", "GEND", "SMUR_MOTO"] }
          ]
        },
        {
          id: "p2",
          title: "Plan Blanc Aéro · Triage PMA & Norias héli/routières",
          order: "Ordres du Préfet : activer le Plan Blanc (dès 40 victimes), installer le PCM et évacuer les grands brûlés et blessés graves.",
          sec: 68,
          slots: [
            { id: "s9", label: "Commandement médical (PCM / UMM / DSM)", accept: ["PCM", "VLDSM", "UMM", "SMUR", "UMH"] },
            { id: "s10", label: "Évacuation aérienne Hélismur / AVION EVASAN", accept: ["HELISMUR", "AVION_EVASAN", "SMUR"] },
            { id: "s10b", label: "Hélicoptère Sécurité Civile DRAGON · Appui & évac. UA", accept: ["DRAGON", "HELISMUR", "AVION_EVASAN"] },
            { id: "s11", label: "Équipe Médicale SMUR / UMH #1", accept: ["SMUR", "UMM", "UMH"] },
            { id: "s12", label: "Équipe Médicale SMUR / UMH #2", accept: ["UMH", "V_EFS", "SMUR"] },
            { id: "s13", label: "Évacuation passagers UA VSAV / AR NÉO #1", accept: ["VSAV", "VSAVHR", "AR_NEO", "AMB"] },
            { id: "s14", label: "Évacuation passagers UA VSAV #2", accept: ["VSAV", "VSAVHR", "VPSP", "AMB"] },
            { id: "s15", label: "Évacuation passagers UA VSAV #3", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s16", label: "Évacuation passagers UR VSAV #4", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s17", label: "Évacuation passagers UR AMB #5", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s18", label: "Évacuation impliqués AMB #6", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s19", label: "Dépollution kérosène (VDEP)", accept: ["VDEP", "VTU", "HYDROC"] }
          ]
        },
        {
          id: "p3",
          title: "Soutien CUMP, Gel de scène BEA & Dégagement piste",
          order: "Ordres du Préfet : accompagner les rescapés (CUMP), préserver les indices pour le BEA et nettoyer émulseurs et débris.",
          sec: 48,
          slots: [
            { id: "s20", label: "Cellule médico-psychologique (CUMP)", accept: ["CUMP", "SMUR", "VSAV"] },
            { id: "s21", label: "Constatations judiciaires OPJ / BEA", accept: ["OPJ", "GEND", "POLICE"] },
            { id: "s22", label: "Police technique (MOBILAB / PTS)", accept: ["MOBILAB", "OPJ"] },
            { id: "s23", label: "Pompage émulseur / Hydrocurage", accept: ["HYDROC", "EAU", "VDEP"] },
            { id: "s24", label: "Dégagement fuselage lourd, Balayage & Piste (GRUE / DEP PL / BALAY)", accept: ["GRUE", "DEP_PL", "PELLE_SD", "BALAY", "DIRNO", "DEP"] },
            { id: "s25", label: "Relève sanitaire & Impliqués", accept: ["VSAV", "AMB"] }
          ]
        }
      ]
    },

    crise_seveso: {
      id: "crise_seveso",
      title: "Accident industriel SEVESO / Nuage toxique",
      planCode: "PPI SEVESO · RISQUE TECHNOLOGIQUE",
      severity: "critique",
      severityLabel: "PLAN PPI / SEVESO",
      icon: "☣️",
      locKind: "industrial",
      mediaFx: "smoke_fire",
      victimsCount: 38,
      victimsRange: [12, 75],
      victimProfile: { ua: 4, ur: 8, eu: 6, dcd: 0, pzcUa: "C04", pzcUr: "U03", pzcEu: "C06", injuries: ["Intoxication sévère vapeurs chimiques (détresse respi.)", "Brûlure chimique cutanée et oculaire", "Œdème laryngé débutant par exposition toxique", "Toux irritative intense et vertiges", "Exposition préventive en zone sous le vent"] },
      brief: "Explosion suivie d'une fuite chimique sur site SEVESO seuil haut avec panache toxique. Le Préfet déclenche le PPI, le confinement des populations et le Plan Blanc toxicologique.",
      baseScore: 325,
      baseXp: 110,
      phases: [
        {
          id: "p1",
          title: "Bouclage périmètre PPI, Barrages & Coupure énergies",
          order: "Ordres du Préfet : verrouiller tous les axes dans le rayon PPI, couper gaz/électricité et installer le PC de Crise hors panache.",
          sec: 52,
          slots: [
            { id: "s1", label: "Commandement COD terrain (VPC / VCOM)", accept: ["VPC", "VL", "VCOM"] },
            { id: "s2", label: "Bouclage FDO périmètre PPI #1", accept: ["POLICE", "GEND", "PSIG"] },
            { id: "s3", label: "Bouclage FDO secteur sous le vent #2", accept: ["GEND", "POLICE", "PSIG"] },
            { id: "s4", label: "Déviations & Barrages motards FDO", accept: ["MOTO", "MOTOPN", "VRI"] },
            { id: "s5", label: "Neutralisation axes routiers PPI (TMA / DIRNO)", accept: ["TMA", "DIRNO", "DIR", "VTUBAL"] },
            { id: "s6", label: "Mesures & Barrage réseau Gaz", accept: ["GAZ", "VTU"] },
            { id: "s7", label: "Consignation haute tension ENEDIS / Groupe Élec", accept: ["ENEDIS", "GROUPE_ELEC", "NACELLE"] }
          ]
        },
        {
          id: "p2",
          title: "Abattage vapeurs toxiques, Décontamination & Plan Blanc",
          order: "Ordres du Préfet : abattre le panache sous rideau d'eau/mousse, décontaminer et activer le Plan Blanc (dès 40 victimes).",
          sec: 64,
          slots: [
            { id: "s8", label: "Fourgon Mousse Grande Puissance (VMA / FMOGP / CCI)", accept: ["VMA", "FMOGP", "CCI", "FPT"] },
            { id: "s9", label: "Protection thermique & Rideau d'eau #1", accept: ["FPT", "FPTSR", "CCF"] },
            { id: "s10", label: "Alimentation lances / Pompe Grand Débit #2", accept: ["CDHR", "CCFS", "V_POMP_GD", "VEX", "FPT"] },
            { id: "s11", label: "Décontamination Hospitalière & Confinement (UMDH / VDEP)", accept: ["UMDH", "VDEP", "HYDROC", "VTU"] },
            { id: "s12", label: "Commandement médical NRBC (PCM / UMM / DSM)", accept: ["PCM", "VLDSM", "UMM", "UMDH", "SMUR"] },
            { id: "s13", label: "Équipe Médicale Toxicologie SMUR / UMH #1", accept: ["SMUR", "UMM", "UMDH", "UMH"] },
            { id: "s14", label: "Équipe Médicale SMUR / UMH #2", accept: ["UMH", "UMM", "SMUR"] },
            { id: "s14b", label: "Hélicoptère Sécurité Civile DRAGON / EVASAN · Appui & évac. UA", accept: ["DRAGON", "HELISMUR", "AVION_EVASAN"] },
            { id: "s15", label: "Évacuation intoxiqués VSAV #1", accept: ["VSAV", "VSAVHR", "AMB"] },
            { id: "s16", label: "Évacuation intoxiqués VSAV #2", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s17", label: "Évacuation exposés AMB #3", accept: ["AMB", "VPSP", "VSAV"] }
          ]
        },
        {
          id: "p3",
          title: "Contrôle sanitaire, Assainissement & Levée PPI",
          order: "Ordres du Préfet : suivre les riverains exposés, pomper les bassins pollués et préparer la levée du PPI.",
          sec: 46,
          slots: [
            { id: "s18", label: "Contrôle exposés & Soutien CUMP", accept: ["CUMP", "SMUR", "VSAV"] },
            { id: "s19", label: "Hydrocurage réseaux & Eaux d'extinction", accept: ["HYDROC", "VDEP"] },
            { id: "s20", label: "Contrôle & Distribution Eau potable (CITERNE EAU / EAU)", accept: ["CITERNE_EAU_POTABLE", "EAU", "HYDROC"] },
            { id: "s21", label: "Contrôle ENEDIS & Balayage zone", accept: ["ENEDIS", "BALAY", "DIRNO"] },
            { id: "s22", label: "Prélèvements PTS / MOBILAB", accept: ["MOBILAB", "OPJ"] },
            { id: "s23", label: "Constatations & Levée PPI FDO", accept: ["OPJ", "GEND", "POLICE"] }
          ]
        }
      ]
    },

    alerte_epidemie: {
      id: "alerte_epidemie",
      title: "Alerte Épidémie / Foyer Biologique Aigu",
      planCode: "ORSEC SANITAIRE · PLAN REB / NRBC BIO",
      severity: "critique",
      severityLabel: "ALERTE ÉPIDÉMIE / NRBC",
      icon: "🦠",
      locKind: "health",
      mediaFx: "bio_alert",
      victimsCount: 44,
      victimsRange: [15, 85],
      victimProfile: { ua: 5, ur: 9, eu: 5, dcd: 1, pzcUa: "M04", pzcUr: "M04", pzcEu: "C06", injuries: ["Syndrome infectieux aigu avec détresse respiratoire", "Forte hyperthermie, choc septique suspecté", "Fièvre hémorragique / isolement strict requis", "Symptomatologie respiratoire fébrile aiguë", "Cas contact à haut risque en isolement préventif", "Détresse anxieuse en zone de confinement"] },
      brief: "Cluster épidémique sévère à haute contagiosité signalé avec plus de 20 patients symptomatiques. Le Préfet active le Plan ORSEC Sanitaire (REB), le bouclage biomédical et la chaîne de décontamination.",
      baseScore: 340,
      baseXp: 115,
      phases: [
        {
          id: "p1",
          title: "Confinement sanitaire, Bouclage FDO & Prélèvements NRBC",
          order: "Ordres du Préfet : instaurer le cordon sanitaire, installer le PC Commandement et engager les équipes d'analyse biologique et de sas de décontamination.",
          sec: 55,
          slots: [
            { id: "s1", label: "Commandement COD & Crise Sanitaire (VPC / VCOM)", accept: ["VPC", "VL", "VCOM"] },
            { id: "s2", label: "Cordon sanitaire FDO Police / Gend. / Sentinelle #1", accept: ["POLICE", "GEND", "PSIG", "SENTINELLE"] },
            { id: "s3", label: "Contrôle flux & Accès secteur FDO #2", accept: ["GEND", "POLICE", "PSIG", "SENTINELLE"] },
            { id: "s4", label: "Escortes motards couloirs prélèvements", accept: ["MOTO", "MOTOPN", "VRI"] },
            { id: "s5", label: "Laboratoire mobile prélèvements Bio (MOBILAB / DEMIN)", accept: ["MOBILAB", "DEMIN", "OPJ"] },
            { id: "s6", label: "Unité décontamination Hospitalière & Sas NRBC (UMDH / VDEP / VTU)", accept: ["UMDH", "VDEP", "VTU", "VTUBAL"] },
            { id: "s7", label: "Appui logistique & Eau potable confinement (FPT / GROUPE ÉLEC / CITERNE EAU)", accept: ["FPT", "VTUBAL", "GROUPE_ELEC", "CITERNE_EAU_POTABLE", "VTU"] }
          ]
        },
        {
          id: "p2",
          title: "Plan Blanc Sanitaire, PMA Biomédical & Chaîne d'évacuation REB",
          order: "Ordres du Préfet : ouvrir le PC Médical (PCM / DSM), déclencher le Plan Blanc (dès 40 victimes) et évacuer les cas critiques sous protocole REB.",
          sec: 68,
          slots: [
            { id: "s8a", label: "Direction des Secours Médicaux PMA (PCM / UMM / UMDH / DSM)", accept: ["PCM", "VLDSM", "UMM", "UMDH", "SMUR"] },
            { id: "s8", label: "Équipe Médicale SMUR / Infectieux #1", accept: ["SMUR", "UMM", "UMH"] },
            { id: "s9", label: "Équipe Médicale Réanimation UMH / Sang EFS #2", accept: ["UMH", "UMM", "V_EFS", "SMUR"] },
            { id: "s10", label: "Transfert haute sécurité Hélismur / AVION EVASAN", accept: ["HELISMUR", "AVION_EVASAN", "SMUR"] },
            { id: "s10b", label: "Hélicoptère Sécurité Civile DRAGON · Appui aérien sanitaire", accept: ["DRAGON", "HELISMUR", "AVION_EVASAN"] },
            { id: "s11", label: "Vecteur isolement biologique VSAV / AR NÉO #1", accept: ["VSAV", "VSAVHR", "AR_NEO", "AMB"] },
            { id: "s12", label: "Vecteur isolement biologique VSAV #2", accept: ["VSAV", "VSAVHR", "VPSP", "AMB"] },
            { id: "s13", label: "Vecteur évacuation UR VSAV #3", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s14", label: "Vecteur évacuation UR VSAV #4", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s15", label: "Vecteur évacuation cas modérés AMB #5", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s17", label: "Désinfection périmètre & Eaux souillées (HYDROC / VDEP)", accept: ["HYDROC", "VDEP"] }
          ]
        },
        {
          id: "p3",
          title: "Bio-nettoyage, Contrôle Eau/Réseaux & Soutien CUMP",
          order: "Ordres du Préfet : assainir le site, contrôler l'eau potable et les réseaux d'évacuation et déployer la CUMP.",
          sec: 48,
          slots: [
            { id: "s18", label: "Cellule médico-psychologique CUMP", accept: ["CUMP", "SMUR", "VSAV"] },
            { id: "s19", label: "Contrôle qualité réseau Eau potable", accept: ["EAU", "HYDROC"] },
            { id: "s20", label: "Bio-nettoyage & Désinfection voirie", accept: ["VDEP", "BALAY", "HYDROC"] },
            { id: "s21", label: "Traçabilité ARS & Enquête épidémiologique OPJ", accept: ["OPJ", "GEND", "POLICE"] },
            { id: "s22", label: "Signalisation & Réouverture périmètre", accept: ["DIRNO", "DIR", "BALAY"] }
          ]
        }
      ]
    },

    effondrement_immeuble: {
      id: "effondrement_immeuble",
      title: "Effondrement d'immeuble / Recherche décombres",
      planCode: "ORSEC USAR · PLAN NOVI",
      severity: "critique",
      severityLabel: "EFFONDREMENT USAR",
      icon: "🏚️",
      locKind: "building",
      mediaFx: "smoke_fire",
      victimsCount: 42,
      victimsRange: [14, 80],
      victimProfile: { ua: 6, ur: 7, eu: 3, dcd: 2, pzcUa: "C01", pzcUr: "T02", pzcEu: "C06", injuries: ["Syndrome d'écrasement (Crush syndrome) critique", "Polytraumatisme et ensevelissement prolongé", "Fracture bassin et détresse respiratoire poussières", "Fracture ouverte membre supérieur", "Hypothermie et plaies contuses multiples", "État de choc aigu (rescapé indemne)"] },
      brief: "Effondrement partiel d'un immeuble collectif R+5 suite à une probable déflagration de gaz. Le Préfet active le Plan NOVI / Sauvetage-Déblaiement (USAR) avec équipes cynotechniques et GRIMP.",
      baseScore: 335,
      baseXp: 110,
      phases: [
        {
          id: "p1",
          title: "Coupure fluides (Gaz/Élec), Cynotechnie & Reconnaissance USAR",
          order: "Ordres du Préfet : couper gaz et électricité, sécuriser les façades instables et lancer immédiatement les recherches cynotechniques et GRIMP.",
          sec: 55,
          slots: [
            { id: "s1", label: "Commandement Opérationnel (VPC / VCOM)", accept: ["VPC", "VL", "VCOM"] },
            { id: "s2", label: "Équipe cynotechnique recherche victimes (CYNO)", accept: ["CYNO", "CYNOFDO", "VTU"] },
            { id: "s3", label: "Reconnaissance & Secours vertical (GRIMP / EPC)", accept: ["GRIMP", "EPC", "EPA", "EPA_42", "VSR"] },
            { id: "s4", label: "Grande échelle / Évacuation étages menacés (EPA 42m / EPC / EPA)", accept: ["EPA_42", "EPC", "EPA", "FPT"] },
            { id: "s5", label: "Sauvetage-Déblaiement lourd (PELLE SD / VSR / FPTSR)", accept: ["PELLE_SD", "VSR", "FPTSR", "FPT"] },
            { id: "s6", label: "Protection incendie & Extinction points chauds (FPT)", accept: ["FPT", "FPTL"] },
            { id: "s7", label: "Urgence coupure Gaz (GRDF / GAZ)", accept: ["GAZ", "VTU"] },
            { id: "s8", label: "Consignation Électricité & Carburant (ENEDIS / GROUPE ÉLEC / BERCE CARB)", accept: ["ENEDIS", "GROUPE_ELEC", "BERCE_CARB", "NACELLE"] }
          ]
        },
        {
          id: "p2",
          title: "Extraction victimes ensevelies, PMA & Plan Blanc",
          order: "Ordres du Préfet : médicaliser les victimes extraites (crush syndrome), activer le Plan Blanc (dès 40 victimes) et lancer les évacuations.",
          sec: 65,
          slots: [
            { id: "s9", label: "Commandement médical PMA (PCM / UMM / DSM)", accept: ["PCM", "VLDSM", "UMM", "SMUR"] },
            { id: "s10", label: "Médicalisation déchocage SMUR #1", accept: ["SMUR", "UMM", "UMH"] },
            { id: "s11", label: "Renfort médical UMH / Sang EFS #2", accept: ["UMH", "UMM", "V_EFS", "SMUR"] },
            { id: "s12", label: "Évacuation héliportée Hélismur", accept: ["HELISMUR", "SMUR"] },
            { id: "s12b", label: "Hélicoptère Sécurité Civile DRAGON · Appui & évac. UA", accept: ["DRAGON", "HELISMUR"] },
            { id: "s13", label: "Vecteur évacuation UA VSAV #1", accept: ["VSAV", "VSAVHR", "AMB"] },
            { id: "s14", label: "Vecteur évacuation UA VSAV #2", accept: ["VSAV", "VSAVHR", "VPSP", "AMB"] },
            { id: "s15", label: "Vecteur évacuation UR VSAV #3", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s16", label: "Vecteur évacuation UR AMB #4", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s17", label: "Éclairage & Balisage chantier nuit (VTUBAL / VTU)", accept: ["VTUBAL", "VTU"] },
            { id: "s18", label: "Bouclage secteur effondré FDO", accept: ["POLICE", "GEND", "PSIG"] }
          ]
        },
        {
          id: "p3",
          title: "Étaiement, Soutien psychologique CUMP & Enquête",
          order: "Ordres du Préfet : accompagner les familles et sinistrés (CUMP), sécuriser les réseaux d'eau et diligenter les constatations judiciaires.",
          sec: 48,
          slots: [
            { id: "s19", label: "Cellule médico-psychologique (CUMP)", accept: ["CUMP", "SMUR", "VSAV"] },
            { id: "s20", label: "Enquête causes déflagration OPJ / Police", accept: ["OPJ", "POLICE", "GEND"] },
            { id: "s21", label: "Laboratoire PTS (MOBILAB)", accept: ["MOBILAB", "OPJ"] },
            { id: "s22", label: "Contrôle canalisations Eau & Balayage", accept: ["EAU", "BALAY", "DIRNO"] },
            { id: "s23", label: "Levage dalles béton & Pelleteuse USAR (GRUE / PELLE SD)", accept: ["GRUE", "PELLE_SD", "DEP", "DIRNO", "VTU"] }
          ]
        }
      ]
    },

    feu_foret_majeur: {
      id: "feu_foret_majeur",
      title: "Méga-feu de forêt & Interface urbaine",
      planCode: "ORSEC FEUX DE FORÊTS · COLONNE GIFF",
      severity: "majeur",
      severityLabel: "ORSEC FEU FORÊT",
      icon: "🌲",
      locKind: "forest",
      mediaFx: "smoke_fire",
      victimsCount: 22,
      victimsRange: [8, 46],
      victimProfile: { ua: 3, ur: 7, eu: 6, dcd: 0, pzcUa: "B01", pzcUr: "T03", pzcEu: "C06", injuries: ["Intoxication aiguë aux fumées et détresse respiratoire", "Brûlures thermiques 2e degré visage et mains", "Coup de chaleur et déshydratation sévère", "Inhalation de fumées modérée lors d'évacuation", "Chute en lisière : traumatisme cheville", "Impliqué évacué en point de regroupement"] },
      brief: "Incendie de forêt hors contrôle menaçant plusieurs hameaux et axes routiers sous fort vent sec. Le Préfet engage les Groupes d'Intervention Feux de Forêts (CCF/CCFS), moyens aériens et évacuation de riverains.",
      baseScore: 310,
      baseXp: 100,
      phases: [
        {
          id: "p1",
          title: "Groupes Feux de Forêts (GIFF), Largages & Évacuation riverains",
          order: "Ordres du Préfet : établir les lignes d'arrêt feux de forêts (CCF/CCFS/CCI), engager l'appui aérien Dragon et évacuer les hameaux exposés.",
          sec: 52,
          slots: [
            { id: "s1", label: "Commandement PC Colonne Feux de Forêts (PCC FDF / VCOM / VPC)", accept: ["PCC_FDF", "VCOM", "VPC", "VL"] },
            { id: "s2", label: "Camion Citerne Feux de Forêts CCF #1", accept: ["CCF", "CCFS", "VCH", "FPT"] },
            { id: "s3", label: "Camion Citerne Feux de Forêts CCF #2", accept: ["CCF", "CCFS", "FPT"] },
            { id: "s4", label: "Citerne Super Feux de Forêts CCFS #3", accept: ["CCFS", "CCF", "CCI"] },
            { id: "s5", label: "Camion Citerne Incendie & Élagage lisière (CCI / ÉLAGUEUSE)", accept: ["CCI", "CDHR", "CCFS", "ELAGUEUSE"] },
            { id: "s6", label: "Appui aérien & Guidage feu (DRAGON / SURMAR / HELIGEND)", accept: ["DRAGON", "HELIGEND", "AVION_RECON", "VLTT"] },
            { id: "s7", label: "Évacuation hameaux & Bouclage FDO", accept: ["GEND", "POLICE", "PSIG"] },
            { id: "s8", label: "Reconnaissance pistes forestières (VLTT / VCH / MOTO)", accept: ["VLTT", "VCH", "MOTO", "GEND"] }
          ]
        },
        {
          id: "p2",
          title: "Défense points sensibles, Plan Blanc fumées & Secours",
          order: "Ordres du Préfet : défendre les habitations en interface urbaine, activer le Plan Blanc (dès 40 victimes) et évacuer les personnes intoxiquées.",
          sec: 60,
          slots: [
            { id: "s9", label: "Alimentation lances grande capacité & Carburant (CDHR / POMPE GD / BERCE CARB)", accept: ["CDHR", "V_POMP_GD", "BERCE_CARB", "FPT", "CCFS"] },
            { id: "s10", label: "Protection points sensibles (FMOGP / FPT)", accept: ["FMOGP", "FPT", "CCF"] },
            { id: "s11", label: "Commandement médical PMA (PCM / SMUR)", accept: ["PCM", "VLDSM", "SMUR"] },
            { id: "s12", label: "Équipe Médicale SMUR / UMH", accept: ["SMUR", "UMH"] },
            { id: "s13", label: "Secours tout-terrain VSAVHR / VCH #1", accept: ["VSAVHR", "VCH", "VSAV", "AMB"] },
            { id: "s14", label: "Évacuation intoxiqués VSAV #2", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s15", label: "Évacuation impliqués VSAV #3", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s16", label: "Fermeture axes enfumés FDO", accept: ["POLICE", "GEND", "MOTO"] },
            { id: "s17", label: "Signalisation & Déviations routières (TMA / DIRNO)", accept: ["TMA", "DIRNO", "DIR", "VTUBAL"] }
          ]
        },
        {
          id: "p3",
          title: "Noyage lisières, Réseaux & Enquête départ de feu",
          order: "Ordres du Préfet : noyer les lisières sous surveillance, vérifier lignes électriques/eau et rechercher les causes du départ de feu.",
          sec: 45,
          slots: [
            { id: "s18", label: "Noyage & Surveillance lisières (CCF / FPT)", accept: ["CCF", "FPT", "CCFS"] },
            { id: "s19", label: "Vérification lignes haute tension ENEDIS", accept: ["ENEDIS", "NACELLE"] },
            { id: "s20", label: "Vérification pression bornes & Eau (EAU)", accept: ["EAU", "HYDROC"] },
            { id: "s21", label: "Soutien évacués CUMP / VSAV", accept: ["CUMP", "VSAV"] },
            { id: "s22", label: "Enquête départ de feu OPJ / Gendarmerie", accept: ["OPJ", "GEND", "POLICE"] }
          ]
        }
      ]
    },

    carambolage_autoroute: {
      id: "carambolage_autoroute",
      title: "Carambolage massif autoroutier / Poids lourds",
      planCode: "ORSEC AUTOROUTE · PLAN NOVI",
      severity: "critique",
      severityLabel: "NOVI AUTOROUTE",
      icon: "🛣️",
      locKind: "motorway",
      mediaFx: "smoke_fire",
      victimsCount: 54,
      victimsRange: [18, 90],
      victimProfile: { ua: 5, ur: 10, eu: 5, dcd: 2, pzcUa: "T01", pzcUr: "T02", pzcEu: "C06", injuries: ["Polytraumatisme grave après incarcération VL/PL", "Traumatisme thoracique et hémopneumothorax", "Fracture ouverte fémur et état de choc", "Traumatisme cervical / rachis dorso-lombaire", "Plaies faciales multiples par pare-brise", "Commotion et choc émotionnel (impliqué valide)"] },
      brief: "Carambolage en chaîne dans un brouillard dense impliquant 18 véhicules dont un poids lourd et un autocar. Neutralisation totale de l'autoroute et activation immédiate du Plan NOVI.",
      baseScore: 345,
      baseXp: 115,
      phases: [
        {
          id: "p1",
          title: "Neutralisation autoroute, Balisage lourd & Désincarcération",
          order: "Ordres du Préfet : fermer les deux sens de circulation, sécuriser l'arrière du bouchon et lancer les ateliers de désincarcération multiple.",
          sec: 55,
          slots: [
            { id: "s1", label: "Commandement PC Autoroute (VPC / VL)", accept: ["VPC", "VL"] },
            { id: "s2", label: "Balisage amont / Fourgon Atténuateur DIR (TMA / DIRNO #1)", accept: ["TMA", "DIRNO", "DIR", "VTUBAL"] },
            { id: "s3", label: "Neutralisation bretelles DIR #2", accept: ["DIRNO", "TMA", "VTUBAL", "DIR"] },
            { id: "s4", label: "Fermeture & Intercepteur autoroute (GEND / VRI / RADAR)", accept: ["GEND", "VRI", "VOITURE_RADAR", "POLICE"] },
            { id: "s5", label: "Escorte motards ouverture couloir secours", accept: ["MOTO", "MOTOPN", "SMUR_MOTO", "VRI"] },
            { id: "s6", label: "Désincarcération multiple FPTSR #1", accept: ["FPTSR", "VSR", "FPT"] },
            { id: "s7", label: "Désincarcération lourde autocar / PL VSR #2", accept: ["VSR", "FPTSR", "FPT"] },
            { id: "s8", label: "Protection incendie / Feu PL (FMOGP / FPT)", accept: ["FMOGP", "FPT", "FPTL"] }
          ]
        },
        {
          id: "p2",
          title: "PMA Autoroutier, Plan Blanc (≥40 victimes) & Norias héli/routières",
          order: "Ordres du Préfet : monter le PMA sur bande d'arrêt d'urgence, activer le Plan Blanc (dès 40 victimes), poser HéliSMUR sur chaussée neutralisée et lancer les évacuations.",
          sec: 65,
          slots: [
            { id: "s9", label: "Commandement médical PMA (PCM / UMM / DSM)", accept: ["PCM", "VLDSM", "UMM", "SMUR"] },
            { id: "s10", label: "Posé autoroutier HéliSMUR / EVASAN", accept: ["HELISMUR", "AVION_EVASAN", "SMUR"] },
            { id: "s10b", label: "Hélicoptère Sécurité Civile DRAGON · Posé autoroutier UA", accept: ["DRAGON", "HELISMUR"] },
            { id: "s11", label: "Équipe Médicale SMUR / SMUR Moto / Sang EFS #1", accept: ["SMUR", "SMUR_MOTO", "UMM", "V_EFS", "UMH"] },
            { id: "s12", label: "Équipe Médicale SMUR Pédiatrique / AR NÉO / UMH #2", accept: ["UMH", "SMUR_PED", "AR_NEO", "SMUR"] },
            { id: "s13", label: "Évacuation UA VSAV / Bariatrique / AR NÉO #1", accept: ["VSAV", "VSAVHR", "VSAV_BARI", "AR_NEO", "AMB"] },
            { id: "s14", label: "Évacuation UA VSAV #2", accept: ["VSAV", "VSAVHR", "VPSP", "AMB"] },
            { id: "s15", label: "Évacuation UA VSAV #3", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s16", label: "Évacuation UR VSAV #4", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s17", label: "Évacuation UR AMB #5", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s18", label: "Évacuation passagers car AMB #6", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s19", label: "Traitement fuite hydrocarbures PL (VDEP)", accept: ["VDEP", "HYDROC", "VTU"] }
          ]
        },
        {
          id: "p3",
          title: "Dépannage poids lourds, Constatations & Réouverture axe",
          order: "Ordres du Préfet : évacuer les épaves et poids lourds, laver la chaussée, soutenir les impliqués (CUMP) et rouvrir l'autoroute.",
          sec: 48,
          slots: [
            { id: "s20", label: "Relevage poids lourds & Dépanneuse PL (DEP PL / GRUE #1)", accept: ["DEP_PL", "GRUE", "DEP", "DIRNO"] },
            { id: "s21", label: "Évacuation épaves & Fourrière (DEP / FOURRIÈRE #2)", accept: ["DEP", "DEP_PL", "FOURRIERE", "GRUE", "VTU", "DIRNO"] },
            { id: "s22", label: "Balayage débris & Lavage chaussée", accept: ["BALAY", "HYDROC", "VDEP"] },
            { id: "s23", label: "Constatations accident mortel OPJ / GEND", accept: ["OPJ", "GEND", "POLICE"] },
            { id: "s24", label: "Soutien impliqués CUMP / VSAV", accept: ["CUMP", "VSAV", "AMB"] }
          ]
        }
      ]
    },

    feu_paquebot: {
      id: "feu_paquebot",
      title: "Incendie sur paquebot de croisière en mer",
      planCode: "ORSEC MARITIME · NOVI MER · FEU DE NAVIRE",
      severity: "critique",
      severityLabel: "FEU PAQUEBOT / NOVI MER",
      icon: "🚢",
      locKind: "maritime_cruise",
      isMaritime: true,
      coastalOnly: true,
      mediaFx: "maritime_fire",
      victimsCount: 64,
      victimsRange: [28, 100],
      victimProfile: {
        ua: 7, ur: 12, eu: 8, dcd: 1,
        pzcUa: "B01", pzcUr: "T03", pzcEu: "C06",
        injuries: [
          "Intoxication aiguë aux fumées en coursives / détresse respiratoire",
          "Brûlures thermiques 2e degré et inhalation de suies",
          "Hypothermie sévère après mise à l'eau en canot de sauvetage",
          "Traumatisme thoracique lors de l'évacuation sur pont glissant",
          "Fracture membre inférieur lors du transbordement en vedette",
          "Inhalation de fumées modérée et choc psychologique aigu",
          "Passager rescapé valide (bilan de contrôle PMA portuaire)"
        ]
      },
      brief: "Incendie violent déclaré en salle des machines et ponts cabines d'un paquebot de croisière au large avec plus de 800 passagers à bord. Le Préfet maritime et le Préfet activent le Plan ORSEC Maritime / NOVI Mer, l'attaque par bateaux-pompes, les hélitreuillages et le PMA d'accueil portuaire.",
      baseScore: 380,
      baseXp: 130,
      phases: [
        {
          id: "p1",
          title: "Attaque feu de navire, Sauvetage mer & Sécurisation portuaire",
          order: "Ordres du Préfet & Préfet maritime : attaquer l'incendie avec les bateaux-pompes, lancer les canots SNSM / BLS et l'hélitreuillage DRAGON, et boucler le quai d'accueil.",
          sec: 58,
          slots: [
            { id: "s1", label: "Commandement COD & PC Portuaire (VPC / VCOM)", accept: ["VPC", "VL", "VCOM"] },
            { id: "s2", label: "Attaque incendie haute puissance mer #1 (ABEILLE / BATEAU-POMPE)", accept: ["ABEILLE", "BATEAU_POMPE", "SNSM", "FPT"] },
            { id: "s3", label: "Appui canons eau/mousse mer #2 (BATEAU-POMPE / ABEILLE)", accept: ["BATEAU_POMPE", "ABEILLE", "POLMAR", "SNSM"] },
            { id: "s4", label: "Canot tout-temps sauvetage passagers SNSM #1", accept: ["SNSM", "BLS", "JET_SKI_SAUV", "AEROGLISSEUR", "VSM"] },
            { id: "s5", label: "Navette évacuation embarcations SNSM / BLS #2", accept: ["SNSM", "BLS", "AEROGLISSEUR", "JET_SKI_SAUV", "SAV"] },
            { id: "s6", label: "Hélitreuillage & Reconnaissance aérienne (CAÏMAN MN / DRAGON / SURMAR)", accept: ["CAIMAN_MN", "DRAGON", "AVION_RECON", "HELISMUR", "HELIGEND"] },
            { id: "s7", label: "Police du plan d'eau & Douanes (GMAR / V-SONAR / DOUANE)", accept: ["GMAR", "V_SONAR", "BFL", "DOUANE", "GEND"] },
            { id: "s8", label: "Bouclage quai de débarquement FDO", accept: ["POLICE", "GEND", "PM", "PSIG"] }
          ]
        },
        {
          id: "p2",
          title: "Plan NOVI Mer · Médicalisation en mer, PMA Portuaire & Plan Blanc",
          order: "Ordres du Préfet : engager la Vedette SMUR en mer, installer le PMA portuaire (PCM/DSM), activer le Plan Blanc (dès 40 victimes) et lancer les norias sanitaires depuis le quai.",
          sec: 70,
          slots: [
            { id: "s9", label: "Vedette Sanitaire Médicalisée SAMU en mer (VSM)", accept: ["VSM", "SMUR", "UMH"] },
            { id: "s10", label: "Commandement médical PMA portuaire (PCM / UMM / DSM)", accept: ["PCM", "VLDSM", "UMM", "SMUR", "VSM"] },
            { id: "s11", label: "Évacuation aérienne UA directe (CAÏMAN MN / AVION EVASAN / HéliSMUR)", accept: ["CAIMAN_MN", "AVION_EVASAN", "HELISMUR", "DRAGON", "VSM"] },
            { id: "s12", label: "Équipe Médicale déchocage quai SMUR #1", accept: ["SMUR", "UMM", "UMH", "VSM"] },
            { id: "s13", label: "Équipe Médicale PMA portuaire UMH / Sang EFS #2", accept: ["UMH", "UMM", "V_EFS", "SMUR"] },
            { id: "s14", label: "Noria portuaire UA VSAV #1", accept: ["VSAV", "VSAVHR", "AMB"] },
            { id: "s15", label: "Noria portuaire UA VSAV #2", accept: ["VSAV", "VSAVHR", "VPSP", "AMB"] },
            { id: "s16", label: "Noria portuaire UR VSAV #3", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s17", label: "Noria portuaire UR VSAV #4", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s18", label: "Évacuation rescapés quai AMB #5", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s19", label: "Évacuation rescapés quai AMB #6", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s20", label: "Prévention pollution hydrocarbures soute (POLMAR)", accept: ["POLMAR", "VDEP", "CE_LP"] }
          ]
        },
        {
          id: "p3",
          title: "Soutien CUMP rescapés, Refroidissement coque & Enquête BEA-Mer",
          order: "Ordres du Préfet : accompagner les passagers débarqués (CUMP), refroidir la coque contre toute reprise et lancer les constatations maritimes GMAR / OPJ.",
          sec: 48,
          slots: [
            { id: "s21", label: "Cellule médico-psychologique CUMP portuaire", accept: ["CUMP", "SMUR", "VSAV"] },
            { id: "s22", label: "Refroidissement coque & Remorquage haute mer (ABEILLE / BATEAU-POMPE)", accept: ["BATEAU_POMPE", "ABEILLE", "SNSM", "FPT"] },
            { id: "s23", label: "Constatations maritimes GMAR / OPJ / BEA-Mer", accept: ["GMAR", "OPJ", "GEND", "POLICE"] },
            { id: "s24", label: "Relève sanitaire terminal passagers", accept: ["VSAV", "AMB"] },
            { id: "s25", label: "Sécurisation flux passagers débarqués FDO", accept: ["POLICE", "GEND", "PM"] }
          ]
        }
      ]
    },

    maree_noire: {
      id: "maree_noire",
      title: "Marée noire majeure / Naufrage pétrolier (Plan POLMAR)",
      planCode: "PLAN POLMAR MER & TERRE · ORSEC LITTORAL",
      severity: "critique",
      severityLabel: "PLAN POLMAR · MARÉE NOIRE",
      icon: "🛢️",
      locKind: "maritime_oil",
      isMaritime: true,
      coastalOnly: true,
      mediaFx: "maritime_oil",
      victimsCount: 12,
      victimsRange: [4, 18],
      victimProfile: {
        ua: 2, ur: 5, eu: 3, dcd: 0,
        pzcUa: "C04", pzcUr: "U03", pzcEu: "C06",
        injuries: [
          "Intoxication aiguë aux vapeurs d'hydrocarbures (H2S / benzène)",
          "Brûlure chimique cutanée et oculaire au fioul lourd",
          "Hypothermie après évacuation de l'équipage du pétrolier",
          "Nausées, céphalées intenses et irritation bronchique",
          "Intervenant littoral exposé lors de la pose des barrages flottants"
        ]
      },
      brief: "Échouement et brèche de coque d'un pétrolier libérant une marée noire de plusieurs milliers de tonnes de fioul lourd dérivant vers les plages, ports et parcs ostréicoles. Le Préfet déclenche le Plan POLMAR Mer & Terre.",
      baseScore: 350,
      baseXp: 120,
      phases: [
        {
          id: "p1",
          title: "Endiguement POLMAR en mer, Barrages flottants & Sécurisation équipage",
          order: "Ordres du Préfet : déployer immédiatement les navires POLMAR et barrages flottants autour de la nappe, protéger le pétrolier contre l'embrasement et fermer le littoral menacé.",
          sec: 55,
          slots: [
            { id: "s1", label: "Commandement COD & PC POLMAR littoral (VPC / VL)", accept: ["VPC", "VL"] },
            { id: "s2", label: "Navire Anti-Pollution & Barrages flottants POLMAR #1", accept: ["POLMAR", "VDEP", "CE_LP"] },
            { id: "s3", label: "Navire écrémage & Caractérisation chimique POLMAR #2", accept: ["POLMAR", "CMIC", "VDEP"] },
            { id: "s4", label: "Évacuation équipage & Assistance remorqueur (ABEILLE / SNSM)", accept: ["ABEILLE", "SNSM", "BLS", "VSM"] },
            { id: "s5", label: "Protection incendie hydrocarbures en mer (BATEAU-POMPE)", accept: ["BATEAU_POMPE", "ABEILLE", "FMOGP", "FPT"] },
            { id: "s6", label: "Repérage aérien étendue de la nappe (SURMAR / HÉLI / DRAGON)", accept: ["AVION_RECON", "HELIGEND", "DRAGON", "DRONE"] },
            { id: "s7", label: "Police maritime & Douanes (GMAR / DOUANE)", accept: ["GMAR", "BFL", "DOUANE", "GEND"] },
            { id: "s8", label: "Fermeture plages & Littoral exposé FDO", accept: ["GEND", "POLICE", "PM"] }
          ]
        },
        {
          id: "p2",
          title: "Plan POLMAR Terre · Pompage littoral, Risque chimique & Secours",
          order: "Ordres du Préfet : pomper les nappes arrivant en port/estuaire, contrôler la toxicité atmosphérique et évacuer les marins et riverains intoxiqués.",
          sec: 64,
          slots: [
            { id: "s9", label: "Vedette Médicalisée SAMU / Marins intoxiqués (VSM)", accept: ["VSM", "SMUR", "UMH"] },
            { id: "s10", label: "Pompage lourd & Récupération fioul portuaire (HYDROC)", accept: ["HYDROC", "VDEP", "POLMAR"] },
            { id: "s11", label: "Dépollution & Barrages d'estuaire (VDEP / CeLP)", accept: ["VDEP", "CE_LP", "VTU"] },
            { id: "s12", label: "Cellule Risques Chimiques / Mesures vapeurs (CMIC / FPT)", accept: ["CMIC", "FMOGP", "FPT", "POLMAR"] },
            { id: "s13", label: "Semi-rigide & Aéroglisseur pose barrages (BLS / AÉROGLISSEUR)", accept: ["AEROGLISSEUR", "BLS", "SAV", "SNSM"] },
            { id: "s14", label: "Médicalisation quai SMUR / PCM", accept: ["SMUR", "PCM", "UMH"] },
            { id: "s15", label: "Prise en charge intoxiqués VSAV #1", accept: ["VSAV", "VSAVHR", "AMB"] },
            { id: "s16", label: "Prise en charge intoxiqués VSAV #2", accept: ["VSAV", "AMB"] },
            { id: "s17", label: "Balisage & Fermeture accès côtiers (DIR / PM)", accept: ["DIRNO", "VTUBAL", "PM", "GEND"] }
          ]
        },
        {
          id: "p3",
          title: "Décontamination littoral, Prélèvements judiciaires & Suivi",
          order: "Ordres du Préfet : poursuivre le pompage côtier, effectuer les prélèvements judiciaires d'empreinte hydrocarbures (MOBILAB / GMAR) et maintenir l'interdiction de baignade.",
          sec: 48,
          slots: [
            { id: "s18", label: "Pompage & Hydrocurage quais/plages", accept: ["HYDROC", "VDEP", "EAU"] },
            { id: "s19", label: "Prélèvements spectrométriques PTS / MOBILAB", accept: ["MOBILAB", "OPJ", "GMAR"] },
            { id: "s20", label: "Enquête maritime & Registre hydrocarbures (GMAR / OPJ)", accept: ["GMAR", "OPJ", "GEND"] },
            { id: "s21", label: "Nettoyage & Évacuation déchets souillés", accept: ["BALAY", "DIRNO", "VTU"] },
            { id: "s22", label: "Surveillance interdiction baignade & pêche", accept: ["PM", "GEND", "POLICE"] }
          ]
        }
      ]
    },

    naufrage_ferry: {
      id: "naufrage_ferry",
      title: "Naufrage / Collision de ferry & Évacuation massive en mer",
      planCode: "ORSEC MARITIME · PLAN NOVI / SATER MER",
      severity: "critique",
      severityLabel: "NAUFRAGE FERRY / NOVI MER",
      icon: "⛴️",
      locKind: "maritime_ferry",
      isMaritime: true,
      coastalOnly: true,
      mediaFx: "maritime_storm",
      victimsCount: 58,
      victimsRange: [24, 95],
      victimProfile: {
        ua: 6, ur: 11, eu: 6, dcd: 2,
        pzcUa: "C03", pzcUr: "T02", pzcEu: "C06",
        injuries: [
          "Noyade stade 3 repêchée par vedette — détresse respiratoire",
          "Hypothermie sévère (< 32 °C) après immersion en Manche",
          "Polytraumatisme suite au choc de collision navire",
          "Fracture ouverte membre supérieur dans les radeaux de survie",
          "Hypothermie modérée et inhalation d'eau de mer",
          "Contusions multiples et état de choc aigu (rescapé)"
        ]
      },
      brief: "Collision violente par brouillard entre un ferry transmanche et un cargo : forte gîte, voie d'eau majeure et dizaines de passagers évacués dans les radeaux de survie et à la mer. Plan NOVI Mer & SATER Maritime déclenchés.",
      baseScore: 375,
      baseXp: 125,
      phases: [
        {
          id: "p1",
          title: "Repêchage naufragés, Épuisement voie d'eau & Hélitreuillage massif",
          order: "Ordres du Préfet & CROSS : engager tous les canots SNSM et semi-rigides BLS/SAV pour repêcher les radeaux, pomper la voie d'eau avec le Bateau-Pompe et hélitreuiller les naufragés en détresse.",
          sec: 58,
          slots: [
            { id: "s1", label: "Commandement COD & PC Maritime portuaire (VPC / VCOM)", accept: ["VPC", "VL", "VCOM"] },
            { id: "s2", label: "Canot tout-temps repêchage naufragés SNSM / ABEILLE #1", accept: ["SNSM", "ABEILLE", "BLS", "VSM"] },
            { id: "s3", label: "Vedette sauvetage radeaux & Bande côtière #2", accept: ["SNSM", "BLS", "AEROGLISSEUR", "JET_SKI_SAUV", "SAV"] },
            { id: "s4", label: "Semi-rigide & Aéroglisseur plongeurs BLS / SAV #3", accept: ["BLS", "AEROGLISSEUR", "JET_SKI_SAUV", "SAV", "SNSM"] },
            { id: "s5", label: "Épuisement voie d'eau & Remorquage (BATEAU-POMPE / ABEILLE)", accept: ["BATEAU_POMPE", "ABEILLE", "SNSM", "POLMAR"] },
            { id: "s6", label: "Hélitreuillage massif naufragés (CAÏMAN MN / DRAGON)", accept: ["CAIMAN_MN", "DRAGON", "HELISMUR", "HELIGEND"] },
            { id: "s7", label: "Quadrillage aérien radeaux à la dérive (SURMAR / HÉLI GEND)", accept: ["AVION_RECON", "HELIGEND", "DRAGON", "DRONE"] },
            { id: "s8", label: "Sécurisation chenal, Sonar & Douanes (GMAR / V-SONAR / DOUANE)", accept: ["GMAR", "V_SONAR", "BFL", "DOUANE", "GEND"] }
          ]
        },
        {
          id: "p2",
          title: "Plan Blanc Maritime · Médicalisation hypothermies & Norias sanitaires",
          order: "Ordres du Préfet : médicaliser les hypothermies graves en mer (VSM / HéliSMUR) et au PMA portuaire (PCM / SMUR), activer le Plan Blanc (dès 40 victimes) et évacuer vers les hôpitaux.",
          sec: 70,
          slots: [
            { id: "s9", label: "Vedette Sanitaire Médicalisée SAMU en mer (VSM)", accept: ["VSM", "SMUR", "UMH"] },
            { id: "s10", label: "Évacuation aérienne UA hypothermies (CAÏMAN MN / AVION EVASAN / HéliSMUR)", accept: ["CAIMAN_MN", "AVION_EVASAN", "HELISMUR", "DRAGON", "VSM"] },
            { id: "s11", label: "PC Médical & Triage hypothermies quai (PCM / UMM / DSM)", accept: ["PCM", "VLDSM", "UMM", "SMUR"] },
            { id: "s12", label: "Équipe Médicale réchauffement SMUR #1", accept: ["SMUR", "UMM", "UMH"] },
            { id: "s13", label: "Équipe Médicale PMA portuaire UMH / Sang EFS #2", accept: ["UMH", "UMM", "V_EFS", "SMUR"] },
            { id: "s14", label: "Noria portuaire UA VSAV #1", accept: ["VSAV", "VSAVHR", "AMB"] },
            { id: "s15", label: "Noria portuaire UA VSAV #2", accept: ["VSAV", "VSAVHR", "VPSP", "AMB"] },
            { id: "s16", label: "Noria portuaire UR VSAV #3", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s17", label: "Noria portuaire UR VSAV #4", accept: ["VSAV", "VPSP", "AMB"] },
            { id: "s18", label: "Évacuation rescapés quai AMB #5", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s19", label: "Évacuation rescapés quai AMB #6", accept: ["AMB", "VPSP", "VSAV"] },
            { id: "s20", label: "Prévention fuite carburants épave (POLMAR)", accept: ["POLMAR", "VDEP", "CE_LP"] }
          ]
        },
        {
          id: "p3",
          title: "Accueil familles CUMP, Recherches disparus & Enquête collision",
          order: "Ordres du Préfet : ouvrir la cellule d'accueil des familles (CUMP), poursuivre les recherches subaquatiques et diligenter l'enquête collision maritime GMAR / OPJ.",
          sec: 48,
          slots: [
            { id: "s21", label: "Cellule médico-psychologique CUMP terminal", accept: ["CUMP", "SMUR", "VSAV"] },
            { id: "s22", label: "Recherche plongeurs & Surveillance épave (BLS / SAV)", accept: ["BLS", "SAV", "SNSM"] },
            { id: "s23", label: "Constatations collision & AIS (GMAR / OPJ)", accept: ["GMAR", "OPJ", "GEND"] },
            { id: "s24", label: "Bouclage gare maritime & Accueil familles", accept: ["POLICE", "GEND", "PM"] },
            { id: "s25", label: "Relève sanitaire terminal maritime", accept: ["VSAV", "AMB"] }
          ]
        }
      ]
    },

    conteneurs_toxiques_mer: {
      id: "conteneurs_toxiques_mer",
      title: "Cargo chimique en avarie / Perte de conteneurs toxiques",
      planCode: "ORSEC MARITIME · NRBC CHIMIQUE MER & PORT",
      severity: "critique",
      severityLabel: "NRBC MARITIME / CHIMIQUE",
      icon: "☣️",
      locKind: "maritime_chem",
      isMaritime: true,
      coastalOnly: true,
      mediaFx: "maritime_chem",
      victimsCount: 26,
      victimsRange: [10, 46],
      victimProfile: {
        ua: 4, ur: 8, eu: 5, dcd: 0,
        pzcUa: "C04", pzcUr: "U03", pzcEu: "C06",
        injuries: [
          "Intoxication sévère par nuage chloré / toxique maritime",
          "Brûlure chimique oculaire et respiratoire (équipage cargo)",
          "Œdème bronchique débutant après exposition fûts dérivants",
          "Malaise et vomissements par vapeurs sur quai portuaire",
          "Exposition préventive en zone sous le vent portuaire"
        ]
      },
      brief: "Incendie et avarie de cargaison sur un porte-conteneurs chimique aux approches du port : perte de conteneurs de produits toxiques à la dérive et panache irritant menaçant le littoral. Plan ORSEC Maritime NRBC activé.",
      baseScore: 360,
      baseXp: 120,
      phases: [
        {
          id: "p1",
          title: "Reconnaissance NRBC mer, Abattage nuage & Confinement portuaire",
          order: "Ordres du Préfet : abattre le panache toxique en mer (Bateau-Pompe / POLMAR), repérer les conteneurs à la dérive, évacuer l'équipage et confiner la zone portuaire.",
          sec: 55,
          slots: [
            { id: "s1", label: "Commandement COD & PC NRBC Portuaire (VPC / VL)", accept: ["VPC", "VL"] },
            { id: "s2", label: "Navire NRBC & Caractérisation chimique POLMAR #1", accept: ["POLMAR", "CMIC", "VDEP"] },
            { id: "s3", label: "Rideau d'eau & Refroidissement conteneurs (BATEAU-POMPE / ABEILLE)", accept: ["BATEAU_POMPE", "ABEILLE", "FMOGP", "FPT"] },
            { id: "s4", label: "Évacuation équipage intoxiqué (SNSM / VSM)", accept: ["SNSM", "VSM", "BLS", "AEROGLISSEUR"] },
            { id: "s5", label: "Zone d'exclusion nautique, Sonar & Douanes (GMAR / V-SONAR / DOUANE)", accept: ["GMAR", "V_SONAR", "BFL", "DOUANE", "GEND"] },
            { id: "s6", label: "Repérage aérien conteneurs dérivants (SURMAR / CAÏMAN MN / DRAGON)", accept: ["AVION_RECON", "CAIMAN_MN", "DRAGON", "HELIGEND", "DRONE"] },
            { id: "s7", label: "Bouclage zone portuaire & Plages FDO #1", accept: ["POLICE", "GEND", "PM"] },
            { id: "s8", label: "Confinement abords & Barrages routiers FDO #2", accept: ["GEND", "MOTO", "DIRNO"] }
          ]
        },
        {
          id: "p2",
          title: "Décontamination portuaire, PMA Toxicologique & Récupération fûts",
          order: "Ordres du Préfet : confiner les fûts récupérés, ouvrir la chaîne de décontamination et le PMA toxicologique portuaire et évacuer les marins/dockers intoxiqués.",
          sec: 65,
          slots: [
            { id: "s9", label: "Navire POLMAR récupération & confinement mer #2", accept: ["POLMAR", "BLS", "VDEP"] },
            { id: "s10", label: "Vedette Sanitaire Médicalisée SAMU en mer (VSM)", accept: ["VSM", "SMUR", "UMH"] },
            { id: "s11", label: "Commandement médical NRBC quai (PCM / DSM)", accept: ["PCM", "VLDSM", "SMUR"] },
            { id: "s12", label: "Équipe Médicale Toxicologie SMUR / UMH", accept: ["SMUR", "UMH"] },
            { id: "s13", label: "Évacuation aérienne UA (CAÏMAN MN / HéliSMUR / DRAGON)", accept: ["CAIMAN_MN", "HELISMUR", "DRAGON", "VSM"] },
            { id: "s14", label: "Décontamination Hospitalière & Mesures quai (UMDH / CMIC / VDEP / FMOGP)", accept: ["UMDH", "CMIC", "VDEP", "FMOGP", "FPT"] },
            { id: "s15", label: "Évacuation intoxiqués VSAV #1", accept: ["VSAV", "VSAVHR", "AMB"] },
            { id: "s16", label: "Évacuation intoxiqués VSAV #2", accept: ["VSAV", "AMB"] },
            { id: "s17", label: "Évacuation exposés port AMB #3", accept: ["AMB", "VSAV"] }
          ]
        },
        {
          id: "p3",
          title: "Assainissement littoral, Analyses PTS & Enquête manifeste",
          order: "Ordres du Préfet : contrôler la qualité des eaux portuaires, prélever les résidus toxiques (MOBILAB) et auditer le manifeste de cargaison dangereuse (GMAR / OPJ).",
          sec: 48,
          slots: [
            { id: "s18", label: "Manutention conteneurs quai & Hydrocurage (GRUE / HYDROC)", accept: ["GRUE", "HYDROC", "EAU", "VDEP"] },
            { id: "s19", label: "Prélèvements toxiques MOBILAB / PTS", accept: ["MOBILAB", "OPJ", "GMAR"] },
            { id: "s20", label: "Enquête manifeste cargaison dangereuse (GMAR / OPJ)", accept: ["GMAR", "OPJ", "POLICE"] },
            { id: "s21", label: "Soutien psychologique CUMP & Suivi riverains", accept: ["CUMP", "VSAV"] },
            { id: "s22", label: "Levée confinement & Surveillance littoral FDO", accept: ["POLICE", "GEND", "PM"] }
          ]
        }
      ]
    }
  };

  const CRISE_ORIGIN_PROFILES = {
    attentat_crise: {
      suspectChance: 1.0,
      enqKwId: "crise_attentat",
      service: "POLICE",
      professionHint: "Sans profession connue / Fiché S",
      suspectOutcomes: [
        { originTitle: "Attentat terroriste préparé (engin improvisé)", detail: "Les prélèvements PTS (traces chimiques TATP / téléphonie) identifient un auteur principal en fuite." },
        { originTitle: "Action armée coordonnée revendiquée", detail: "Vidéoprotection, ADN et bornage GSM concordent sur un suspect déjà signalé TAJ/FPR." }
      ],
      accidentalOutcomes: []
    },
    manifestation_ampleur: {
      suspectChance: 0.80,
      enqKwId: "crise_manifestation",
      service: "POLICE",
      professionHint: "Militant radical / Intérimaire",
      suspectOutcomes: [
        { originTitle: "Auteur de jets de projectiles et engins incendiaires", detail: "Caméras urbaines et témoignages FDO permettent d'identifier formellement un meneur violent." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Mouvement de foule sans auteur individualisé", detail: "L'exploitation vidéo n'a pas permis d'identifier formellement un suspect isolé à poursuivre." }
      ]
    },
    carambolage_autoroute: {
      suspectChance: 0.48,
      enqKwId: "crise_carambolage",
      service: "GEND",
      professionHint: "Chauffeur routier / Conducteur mis en cause",
      suspectOutcomes: [
        { originTitle: "Conduite à vitesse excessive sous stupéfiants et délit de fuite", detail: "Relevés télépéage, caméras autoroute et traces de peinture identifient le véhicule déclencheur." },
        { originTitle: "Falsification chronotachygraphe sur poids lourd surchargé", detail: "L'expertise mécanique révèle une fraude aux temps de conduite à l'origine du suraccident." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Banc de brouillard soudain & éclatement pneumatique", detail: "L'expertise accidentologique confirme l'éclatement fortuit d'un pneu avant sans faute pénale." },
        { category: "accidentel", originTitle: "Verglas localisé & rupture mécanique imprévisible", detail: "Aucune vitesse excessive ni alcoolémie/stupéfiants relevés chez les conducteurs impliqués." }
      ]
    },
    deraillement_train: {
      suspectChance: 0.35,
      enqKwId: "crise_ferroviaire",
      service: "GEND",
      professionHint: "Individu suspect / Ancien sous-traitant",
      suspectOutcomes: [
        { originTitle: "Sabotage volontaire sur éclisse et dépôt d'obstacle ferroviaire", detail: "La PTS relève des marques de disqueuse récentes et un ADN suspect sur la zone de déraillement." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Rupture de rail par fatigue thermique (SNCF Réseau)", detail: "L'expertise BEA-TT conclut à une fissure interne du champignon de rail sans acte malveillant." },
        { category: "accidentel", originTitle: "Défaillance d'un essieu porteur en courbe", detail: "Origine purement technique confirmée par l'enregistrement Atess et le BEA-TT." }
      ]
    },
    crash_avion: {
      suspectChance: 0.25,
      enqKwId: "crise_aerien",
      service: "GEND",
      professionHint: "Responsable maintenance aéronautique",
      suspectOutcomes: [
        { originTitle: "Falsification de dossier de navigabilité et pièce non conforme", detail: "Les enquêteurs GTA/BEA découvrent des bons de révision antidatés sur la gouverne défaillante." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Ingestion aviaire & cisaillement de vent en finale", detail: "Les boîtes noires (CVR/FDR) établissent une cause strictement météorologique et aviaire." },
        { category: "accidentel", originTitle: "Fuite hydraulique imprévisible à l'atterrissage", detail: "Aucune malveillance ni fraude détectée sur l'aéronef par la commission BEA." }
      ]
    },
    crise_seveso: {
      suspectChance: 0.42,
      enqKwId: "crise_seveso",
      service: "GEND",
      professionHint: "Responsable d'exploitation industrielle",
      suspectOutcomes: [
        { originTitle: "Contournement volontaire d'alarme critique et non-conformité ICPE", detail: "Les logs automates montrent la désactivation manuelle d'une soupape de sécurité avant l'explosion." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Rupture fortuite de joint haute pression sous contrainte", detail: "L'inspection DREAL/PTS confirme un aléa matériel sans manquement délibéré." }
      ]
    },
    alerte_epidemie: {
      suspectChance: 0.35,
      enqKwId: "crise_epidemie",
      service: "POLICE",
      professionHint: "Responsable laboratoire / Biosécurité",
      suspectOutcomes: [
        { originTitle: "Dissimulation délibérée de rupture de confinement biologique", detail: "Les prélèvements MOBILAB et registres internes révèlent une exposition cachée volontairement." }
      ],
      accidentalOutcomes: [
        { category: "naturel", originTitle: "Émergence infectieuse naturelle / contamination accidentelle", detail: "L'enquête sanitaire ARS-OPJ conclut à un foyer naturel sans acte malveillant." }
      ]
    },
    effondrement_immeuble: {
      suspectChance: 0.45,
      enqKwId: "crise_effondrement",
      service: "POLICE",
      professionHint: "Gérant travaux / Propriétaire bailleur",
      suspectOutcomes: [
        { originTitle: "Démolition illégale de mur porteur & détérioration conduite gaz", detail: "Les constatations révèlent des travaux clandestins sans étaiement ni déclaration préalable." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Rupture vétuste de canalisation souterraine / cavité karstique", detail: "L'expertise bâti et GRDF exclut toute intervention humaine illicite." }
      ]
    },
    feu_foret_majeur: {
      suspectChance: 0.50,
      enqKwId: "crise_feu_foret",
      service: "GEND",
      professionHint: "Suspect interpellé secteur forestier",
      suspectOutcomes: [
        { originTitle: "Départ de feu volontaire (pyromanie / mises à feu multiples)", detail: "Les chiens spécialisés détectent des traces d'hydrocarbures à 3 foyers distincts ; bornage GSM concordant." }
      ],
      accidentalOutcomes: [
        { category: "naturel", originTitle: "Impact de foudre sec sur massif forestier", detail: "Les relevés Météo-France et ONF confirment un allumage naturel par foudre sèche sans suspect." },
        { category: "accidentel", originTitle: "Étincelle accidentelle d'engin agricole en lisière", detail: "Origine accidentelle confirmée sur parcelle moissonnée, sans intention délictueuse." }
      ]
    },
    feu_paquebot: {
      suspectChance: 0.42,
      enqKwId: "crise_maritime_feu",
      service: "GEND",
      professionHint: "Chef mécanicien / Responsable sécurité armement",
      suspectOutcomes: [
        { originTitle: "Neutralisation volontaire d'alarmes incendie et non-conformité majeure", detail: "Le BEA-Mer et la Gendarmerie Maritime découvrent des détecteurs shuntés et un registre de sécurité falsifié." },
        { originTitle: "Départ de feu volontaire en pont garage / soute", detail: "Des traces d'accélérant et les caméras de coursives mettent en cause un individu à bord." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Rupture de durite haute pression sur groupe électrogène", detail: "L'expertise BEA-Mer confirme une projection de gazole sur collecteur chaud sans faute pénale." },
        { category: "accidentel", originTitle: "Court-circuit sur tableau électrique auxiliaire en salle machines", detail: "Origine purement technique confirmée par les experts maritimes et la PTS." }
      ]
    },
    maree_noire: {
      suspectChance: 0.58,
      enqKwId: "crise_maree_noire",
      service: "GEND",
      professionHint: "Commandant de navire / Chef mécanicien",
      suspectOutcomes: [
        { originTitle: "Dégazage volontaire dissimulé et falsification du registre des hydrocarbures", detail: "La Gendarmerie Maritime saisit un tuyau de by-pass illégal et un registre d'hydrocarbures truqué." },
        { originTitle: "Refus d'assistance préventive et navigation à risque en zone côtière", detail: "Les échanges VHF et données AIS montrent un refus délibéré de remorquage pour raison financière." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Avarie soudaine de barre par forte houle côtière", detail: "Le rapport BEA-Mer établit une casse hydraulique imprévisible du safran malgré un entretien conforme." }
      ]
    },
    naufrage_ferry: {
      suspectChance: 0.46,
      enqKwId: "crise_naufrage",
      service: "GEND",
      professionHint: "Officier de quart / Capitaine navire tiers",
      suspectOutcomes: [
        { originTitle: "Absence de veille passerelle sous alcool et délit de fuite du cargo abordeur", detail: "Les enregistrements radar CROSS et le relevé VDR identifient le navire ayant coupé son AIS après l'abordage." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Banc de brouillard brutal et panne radar dans le rail de séparation", detail: "L'enquête BEA-Mer confirme une avarie simultanée sans manquement pénal caractérisé." }
      ]
    },
    conteneurs_toxiques_mer: {
      suspectChance: 0.55,
      enqKwId: "crise_cargo_chimique",
      service: "GEND",
      professionHint: "Transitaire maritime / Capitaine du porte-conteneurs",
      suspectOutcomes: [
        { originTitle: "Cargaison toxique non déclarée (fraude au manifeste IMDG)", detail: "Les analyses POLMAR / MOBILAB révèlent des produits hautement toxiques chargés sous fausse déclaration." }
      ],
      accidentalOutcomes: [
        { category: "accidentel", originTitle: "Rupture de saisissage par coup de roulis paramétrique", detail: "L'inspection maritime confirme un arrimage conforme cédé sous une lame scélérate exceptionnelle." }
      ]
    }
  };

  function buildInitialCriseInvestigation(tpl){
    const eligible = !!(tpl && !tpl.isNatural && !tpl.noInvestigation);
    return {
      eligible,
      naturalSkipReason: tpl && tpl.isNatural
        ? "Catastrophe d'origine naturelle (météo / crue) — aucune enquête judiciaire requise."
        : (tpl && tpl.noInvestigation ? "Dispositif préventif sans sinistre — aucune enquête requise." : ""),
      status: "none",
      unitId: null,
      unitName: "",
      startedAt: 0,
      endAt: 0,
      originCategory: "",
      originTitle: "",
      conclusionText: "",
      suspectDetected: false,
      enqId: null
    };
  }

  function ensureCriseInvestigation(c){
    if (!c) return null;
    const tpl = CRISE_SCENARIOS[c.scenId] || null;
    if (!c.investigation || typeof c.investigation !== "object") {
      c.investigation = buildInitialCriseInvestigation(tpl);
    }
    return c.investigation;
  }

  function ensureCriseStore(){
    if (typeof G === "undefined") return;
    if (!Array.isArray(G.crises)) G.crises = [];
    if (!G.nextCriseId) G.nextCriseId = 1;
    if (!G.lastCriseSpawnAt) G.lastCriseSpawnAt = Date.now();
  }

  function deptInfo(){
    const d = (typeof window !== "undefined" && window.DEPT) ? window.DEPT : (typeof DEPT !== "undefined" ? DEPT : null);
    const code = (d && d.code) || "14";
    const nom = (d && d.nom) || "Calvados";
    const chef = (d && (d.chefLieu || d.nom)) || "Caen";
    const center = (d && Array.isArray(d.centre_carte)) ? d.centre_carte.slice() : [49.1829, -0.3707];
    const isCalv = code === "14" && !(typeof IS_GEN_DEPT !== "undefined" && IS_GEN_DEPT);
    return { code, nom, chef, center, isCalv };
  }

  function resolveCriseLocation(kind){
    const di = deptInfo();
    const C = typeof COMMUNES !== "undefined" ? COMMUNES : {};
    const stationPos = (re, fallback) => {
      if (typeof ALL_STATIONS !== "undefined" && Array.isArray(ALL_STATIONS)) {
        const s = ALL_STATIONS.find(x => re.test(x.name || "") && Array.isArray(x.pos));
        if (s) return s.pos.slice();
      }
      return fallback.slice();
    };
    const cityPos = (name, offLat, offLon) => {
      if (name && Array.isArray(C[name])) return C[name].slice();
      return [di.center[0] + (offLat || 0), di.center[1] + (offLon || 0)];
    };

    if (String(kind || "").startsWith("maritime")) {
      if (di.isCalv) {
        const calvSeaZones = {
          maritime_cruise: [
            { commune: "Ouistreham", siteName: "Large de Ouistreham · Chenal maritime Ferry / Paquebots (Manche)", address: "Au large de la Grande Rade d'Ouistreham (2 milles), 14150 Ouistreham", pos: [49.3220, -0.2490], shorePos: [49.2845, -0.2472], shoreName: "Gare Maritime & Port de Ouistreham (PMA Portuaire)" },
            { commune: "Honfleur", siteName: "Estuaire de la Seine · Large du Port d'Honfleur", address: "Chenal maritime de l'Estuaire de la Seine (2 milles), 14600 Honfleur", pos: [49.4420, 0.1980], shorePos: [49.4242, 0.2358], shoreName: "Avant-Port & Terminal Croisière d'Honfleur (PMA Portuaire)" },
            { commune: "Deauville", siteName: "Large de Deauville-Trouville · Baie de Seine", address: "Zone maritime au large de Deauville-Trouville (2,2 milles), 14800 Deauville", pos: [49.3890, 0.0420], shorePos: [49.3643, 0.0785], shoreName: "Port & Quai de Trouville-Deauville (PMA Portuaire)" }
          ],
          maritime_oil: [
            { commune: "Port-en-Bessin-Huppain", siteName: "Large de Port-en-Bessin · Baie de Seine (Échouement Pétrolier)", address: "Atterrages maritimes de Port-en-Bessin (1,8 mille), 14520 Port-en-Bessin-Huppain", pos: [49.3780, -0.7540], shorePos: [49.3484, -0.7551], shoreName: "Port & Base POLMAR de Port-en-Bessin" },
            { commune: "Honfleur", siteName: "Estuaire de la Seine · Chenal Pétrolier d'Honfleur", address: "Estuaire de la Seine / Large d'Honfleur (1,6 mille), 14600 Honfleur", pos: [49.4380, 0.2050], shorePos: [49.4242, 0.2358], shoreName: "Base Maritime POLMAR & Port d'Honfleur" },
            { commune: "Courseulles-sur-Mer", siteName: "Large de la Côte de Nacre · Courseulles / Arromanches", address: "Bande côtière au large de Courseulles-sur-Mer (2 milles), 14470 Courseulles-sur-Mer", pos: [49.3640, -0.4560], shorePos: [49.3353, -0.4613], shoreName: "Port de Courseulles-sur-Mer (PC POLMAR)" }
          ],
          maritime_ferry: [
            { commune: "Ouistreham", siteName: "Chenal Transmanche · Large de Ouistreham (Collision Ferry)", address: "Axe maritime Caen-Ouistreham / Portsmouth (2,4 milles), 14150 Ouistreham", pos: [49.3290, -0.2460], shorePos: [49.2845, -0.2472], shoreName: "Terminal Ferry & Gare Maritime de Ouistreham" },
            { commune: "Courseulles-sur-Mer", siteName: "Large de Courseulles / Luc-sur-Mer · Rail de Manche", address: "Au large de la Côte de Nacre (2,2 milles), 14470 Courseulles-sur-Mer", pos: [49.3660, -0.4220], shorePos: [49.3353, -0.4613], shoreName: "Port de Courseulles-sur-Mer (PMA Littoral)" },
            { commune: "Dives-sur-Mer", siteName: "Large de Cabourg / Dives-sur-Mer · Baie de Seine", address: "Au large de l'estuaire de la Dives (2 milles), 14160 Dives-sur-Mer", pos: [49.3280, -0.1040], shorePos: [49.2940, -0.0941], shoreName: "Port Guillaume · Dives-Cabourg (PMA Portuaire)" }
          ],
          maritime_chem: [
            { commune: "Honfleur", siteName: "Chenal Maritime de la Seine · Large d'Honfleur (Cargo Chimique)", address: "Approches portuaires d'Honfleur / Estuaire Seine (1,8 mille), 14600 Honfleur", pos: [49.4390, 0.2090], shorePos: [49.4242, 0.2358], shoreName: "Port de Commerce & Base POLMAR d'Honfleur" },
            { commune: "Ouistreham", siteName: "Avant-Port & Rade d'Ouistreham (Porte-Conteneurs NRBC)", address: "Rade extérieure du Port de Caen-Ouistreham (1,7 mille), 14150 Ouistreham", pos: [49.3170, -0.2510], shorePos: [49.2845, -0.2472], shoreName: "Zone Portuaire & Base POLMAR de Ouistreham" },
            { commune: "Port-en-Bessin-Huppain", siteName: "Large de Port-en-Bessin / Omaha Beach (Conteneurs à la dérive)", address: "Secteur maritime Baie de Seine (2 milles), 14520 Port-en-Bessin-Huppain", pos: [49.3810, -0.7610], shorePos: [49.3484, -0.7551], shoreName: "Quai & Port de Port-en-Bessin (Zone Décontamination)" }
          ]
        };
        const chosen = pick(calvSeaZones[kind] || calvSeaZones.maritime_cruise);
        return {
          commune: chosen.commune,
          siteName: chosen.siteName,
          address: chosen.address,
          pos: chosen.pos.slice(),
          shorePos: chosen.shorePos.slice(),
          shoreName: chosen.shoreName
        };
      }
      const mSpots = (typeof MARITIME_SPOTS !== "undefined" && Array.isArray(MARITIME_SPOTS) && MARITIME_SPOTS.length)
        ? MARITIME_SPOTS.filter(sp => sp && Array.isArray(sp.pos) && sp.pos.length === 2)
        : [];
      const wSpots = (typeof WATER_SPOTS !== "undefined" && Array.isArray(WATER_SPOTS) && WATER_SPOTS.length)
        ? WATER_SPOTS.filter(sp => sp && Array.isArray(sp.pos) && sp.pos.length === 2)
        : [];
      const seaW = wSpots.filter(sp => sp.type === "mer");
      const spot = mSpots.length ? pick(mSpots) : (seaW.length ? pick(seaW) : (wSpots.length ? pick(wSpots) : null));
      if (spot) {
        const comm = spot.commune || di.chef;
        const shorePt = (Array.isArray(C[comm]) ? C[comm].slice() : null)
          || stationPos(/snsm|polmar|port|nautic|gmar/i, [spot.pos[0] - 0.012, spot.pos[1] + 0.008]);
        const isSea = mSpots.length > 0 || spot.type === "mer";
        return {
          commune: comm,
          siteName: `${spot.zone || spot.landmark || ("Large de " + comm)} · ${isSea ? "Zone Maritime" : "Axe Fluvial / Port"}`,
          address: spot.addr || `Zone maritime / portuaire au large de ${comm}`,
          pos: spot.pos.slice(),
          shorePos: shorePt.slice(),
          shoreName: `Port & Quai d'accueil PMA (${comm})`
        };
      }
      const baseW = cityPos(di.chef, 0, 0);
      return {
        commune: di.chef,
        siteName: `Plan d'eau & Port fluvial principal (${di.chef})`,
        address: `Quai portuaire, ${di.chef}`,
        pos: [baseW[0] + 0.006, baseW[1] + 0.008],
        shorePos: baseW.slice(),
        shoreName: `Quai d'accueil PMA (${di.chef})`
      };
    }

    if (kind === "motorway") {
      const mSpots = (typeof MOTORWAY_SPOTS !== "undefined" && Array.isArray(MOTORWAY_SPOTS))
        ? MOTORWAY_SPOTS.filter(sp => sp && Array.isArray(sp.pos) && sp.pos.length === 2)
        : [];
      if (mSpots.length) {
        const fastPool = mSpots.filter(sp =>
          /\b(a\s*\d+|rn?\s*\d+|n\s*\d+|d\s*515)\b|autoroute|voie\s*express|voie\s*rapide|2x2|p[ée]riph|rocade/i.test(`${sp.axis || ""} ${sp.addr || ""}`)
        );
        const ms = pick(fastPool.length ? fastPool : mSpots);
        const comm = ms.commune || di.chef;
        const cp = (typeof lookupPostalCodeSync === "function") ? (lookupPostalCodeSync(comm) || "") : "";
        const cpComm = [cp, comm].filter(Boolean).join(" ");
        const baseAddr = ms.addr || "";
        const hasCp = /\b\d{5}\b/.test(baseAddr);
        const addrFinal = baseAddr
          ? (hasCp || !cpComm ? baseAddr : `${baseAddr}, ${cpComm}`)
          : cpComm;
        return {
          commune: comm,
          siteName: ms.landmark ? `${ms.axis || "Axe autoroutier"} · ${ms.landmark}` : (ms.axis || `Axe autoroutier (${comm})`),
          address: addrFinal,
          pos: ms.pos.slice()
        };
      }
      const baseM = cityPos(di.chef, 0, 0);
      return {
        commune: di.chef,
        siteName: `Axe autoroutier / Voie rapide majeure (${di.chef})`,
        address: `Échangeur routier principal, ${di.chef}`,
        pos: [baseM[0] - 0.019, baseM[1] + 0.026]
      };
    }

    if (di.isCalv) {
      if (kind === "rail") {
        return pick([
          { commune: "Caen", siteName: "Gare SNCF de Caen · Voies principales", address: "Place de la Gare, 14000 Caen", pos: [49.1763, -0.3476] },
          { commune: "Lisieux", siteName: "Gare SNCF de Lisieux · Axe Paris-Cherbourg", address: "Place Pierre-Sémard, 14100 Lisieux", pos: [49.1394, 0.2314] },
          { commune: "Mézidon-Canon", siteName: "Nœud ferroviaire de Mézidon-Canon", address: "Place de la Gare, 14270 Mézidon-Canon", pos: [49.0708, -0.0748] },
          { commune: "Bayeux", siteName: "Gare SNCF de Bayeux · Passage à niveau", address: "Place de la Gare, 14400 Bayeux", pos: [49.2696, -0.6987] }
        ]);
      }
      if (kind === "airport") {
        return { commune: "Carpiquet", siteName: "Aéroport de Caen-Carpiquet · Piste & Zone d'approche", address: "Route de Caumont, 14650 Carpiquet", pos: [49.1733, -0.4500] };
      }
      if (kind === "water") {
        return pick([
          { commune: "Caen", siteName: "Presqu'île & Rives de l'Orne (Crue majeure)", address: "Quai Vendeuvre / Cours Montalivet, 14000 Caen", pos: [49.1801, -0.3518] },
          { commune: "Ouistreham", siteName: "Zone portuaire & Estuaire de l'Orne", address: "Avenue du Grand-Large, 14150 Ouistreham", pos: [49.2836, -0.2494] },
          { commune: "Lisieux", siteName: "Vallée de la Touques · Quartier bas", address: "Boulevard Duchesne-Fournet, 14100 Lisieux", pos: [49.1462, 0.2238] },
          { commune: "Cabourg", siteName: "Estuaire de la Dives & Littoral", address: "Avenue de la Mer, 14390 Cabourg", pos: [49.2932, -0.1145] }
        ]);
      }
      if (kind === "prefecture") {
        return { commune: "Caen", siteName: "Préfecture du Calvados & Place Gambetta", address: "Rue Saint-Laurent, 14000 Caen", pos: [49.1811, -0.3679] };
      }
      if (kind === "industrial") {
        return pick([
          { commune: "Colombelles", siteName: "Zone Industrialo-Portuaire Caen-Colombelles", address: "Cours Jean-Jaurès / Zone portuaire, 14460 Colombelles", pos: [49.2055, -0.3052] },
          { commune: "Mondeville", siteName: "Zone Industrielle Sud-Est Mondeville-Cormelles", address: "Rue Henri-Spijkers, 14120 Mondeville", pos: [49.1636, -0.3046] },
          { commune: "Honfleur", siteName: "Zone Industrielle & Dépôts Portuaires d'Honfleur", address: "Zone Industrielle Portuaire, 14600 Honfleur", pos: [49.4231, 0.2512] }
        ]);
      }
      if (kind === "vip") {
        const wps = [
          { label: "Départ · Aéroport Caen-Carpiquet", name: "Aéroport de Caen-Carpiquet", commune: "Carpiquet", pos: [49.1733, -0.4500] },
          { label: "Étape · Préfecture du Calvados", name: "Préfecture du Calvados", commune: "Caen", pos: [49.1811, -0.3679] },
          { label: "Arrivée · Mémorial / Gare de Caen", name: "Mémorial de Caen · Cité de la Paix", commune: "Caen", pos: [49.1977, -0.3842] }
        ];
        return {
          commune: "Carpiquet → Caen",
          siteName: "Cortège officiel · Aéroport → Préfecture → Mémorial de Caen",
          address: "Route de Caumont / Périphérique / Rue Saint-Laurent",
          pos: wps[0].pos.slice(),
          routePoints: wps
        };
      }
      if (kind === "health") {
        return pick([
          { commune: "Caen", siteName: "Pôle Santé Côte de Nacre / Campus Hospitalier", address: "Avenue de la Côte de Nacre, 14000 Caen", pos: [49.2054, -0.3596] },
          { commune: "Hérouville-Saint-Clair", siteName: "Centre Hospitalier & Établissement Recevant du Public (ERP)", address: "Place François-Mitterrand, 14200 Hérouville-Saint-Clair", pos: [49.2036, -0.3289] },
          { commune: "Lisieux", siteName: "Centre Hospitalier Robert-Bisson & Pôle Sanitaire", address: "Rue Roger-Aini, 14100 Lisieux", pos: [49.1404, 0.2412] }
        ]);
      }
      if (kind === "building") {
        return pick([
          { commune: "Caen", siteName: "Quartier Grâce-de-Dieu / Immeuble d'habitation R+5", address: "Avenue du 6-Juin / Quartier Grâce-de-Dieu, 14000 Caen", pos: [49.1704, -0.3702] },
          { commune: "Hérouville-Saint-Clair", siteName: "Quartier Les Belles-Portes · Immeuble collectif R+6", address: "Boulevard des Belles-Portes, 14200 Hérouville-Saint-Clair", pos: [49.2072, -0.3335] },
          { commune: "Vire-Normandie", siteName: "Centre historique de Vire · Îlot ancien effondré", address: "Rue du Haut-Chemin, 14500 Vire-Normandie", pos: [48.8384, -0.8886] }
        ]);
      }
      if (kind === "forest") {
        return pick([
          { commune: "Cinglais / Grimbosq", siteName: "Forêt domaniale de Grimbosq · Massif boisé", address: "Route forestière de Grimbosq, 14220 Mutrécy", pos: [49.0488, -0.4392] },
          { commune: "Thury-Harcourt", siteName: "Suisse Normande · Massif boisé & Vallée de l'Orne", address: "Route de Saint-Omer, 14220 Thury-Harcourt", pos: [48.9838, -0.4785] },
          { commune: "Saint-Gatien-des-Bois", siteName: "Forêt de Saint-Gatien · Côte Fleurie", address: "D579 / Massif de Saint-Gatien, 14130 Saint-Gatien-des-Bois", pos: [49.3496, 0.1842] }
        ]);
      }
      return pick([
        { commune: "Caen", siteName: "Centre-ville de Caen · Place Saint-Sauveur / Bouchard", address: "Place Saint-Sauveur, 14000 Caen", pos: [49.1835, -0.3698] },
        { commune: "Mondeville", siteName: "Pôle Commercial & Secteur Mondeville 2", address: "Cours de l'Europe, 14120 Mondeville", pos: [49.1652, -0.3059] },
        { commune: "Hérouville-Saint-Clair", siteName: "Pôle urbain & Avenue du Mont-Saint-Michel", address: "Avenue du Mont-Saint-Michel, 14200 Hérouville-Saint-Clair", pos: [49.2041, -0.3264] }
      ]);
    }

    const base = cityPos(di.chef, 0, 0);
    const polPos = stationPos(/h[ôo]tel de police|commissariat/i, [base[0] + 0.004, base[1] - 0.005]);
    const townNames = (typeof REAL_COMMUNES !== "undefined" && Array.isArray(REAL_COMMUNES) && REAL_COMMUNES.length)
      ? REAL_COMMUNES.filter(n => Array.isArray(C[n]))
      : Object.keys(C).filter(n => !/^(CSP|CIS|CPI|SMUR|Ambulances|Commissariat|Brigade|Centre|Agence)/.test(n) && Array.isArray(C[n]));
    const secTown = townNames.find(n => n !== di.chef) || di.chef;
    const secPos = cityPos(secTown, 0.035, 0.042);

    if (kind === "rail") return { commune: di.chef, siteName: `Gare SNCF de ${di.chef} · Voie ferrée`, address: `Place de la Gare, ${di.chef}`, pos: [base[0] - 0.006, base[1] + 0.008] };
    if (kind === "airport") return { commune: di.chef, siteName: `Aérodrome / Aéroport de ${di.chef}`, address: `Zone aéroportuaire, ${di.chef}`, pos: [base[0] + 0.028, base[1] - 0.034] };
    if (kind === "water") {
      const wSpots = (typeof WATER_SPOTS !== "undefined" && Array.isArray(WATER_SPOTS)) ? WATER_SPOTS : [];
      if (wSpots.length && Array.isArray(wSpots[0].pos)) {
        const w = pick(wSpots);
        return { commune: w.commune || di.chef, siteName: `${w.name || "Cours d'eau / Littoral"} · Crue majeure`, address: `Secteur inondable, ${w.commune || di.chef}`, pos: w.pos.slice() };
      }
      return { commune: secTown, siteName: `Zone fluviale / Rive de ${secTown}`, address: `Quais et points bas, ${secTown}`, pos: secPos };
    }
    if (kind === "prefecture") return { commune: di.chef, siteName: `Préfecture de ${di.nom} (${di.chef})`, address: `Place de la Préfecture, ${di.chef}`, pos: polPos };
    if (kind === "industrial") return { commune: di.chef, siteName: `Zone Industrielle SEVESO de ${di.chef}`, address: `Parc Industriel & Logistique, ${di.chef}`, pos: [base[0] - 0.024, base[1] + 0.031] };
    if (kind === "vip") {
      const wps = [
        { label: `Départ · Gare / Héliport de ${di.chef}`, name: `Accueil officiel ${di.chef}`, commune: di.chef, pos: [base[0] + 0.022, base[1] - 0.028] },
        { label: `Étape · Préfecture de ${di.nom}`, name: `Préfecture (${di.chef})`, commune: di.chef, pos: polPos },
        { label: `Arrivée · Hôtel de Ville / Site officiel (${secTown})`, name: `Site officiel ${secTown}`, commune: secTown, pos: [base[0] - 0.015, base[1] + 0.022] }
      ];
      return {
        commune: `${di.chef} → ${secTown}`,
        siteName: `Cortège officiel VIP · ${di.nom}`,
        address: `Itinéraire sécurisé Préfecture (${di.chef})`,
        pos: wps[0].pos.slice(),
        routePoints: wps
      };
    }
    if (kind === "health") return { commune: di.chef, siteName: `Pôle Sanitaire / Hôpital de ${di.chef}`, address: `Quartier Hospitalier, ${di.chef}`, pos: [base[0] + 0.014, base[1] - 0.012] };
    if (kind === "building") return { commune: di.chef, siteName: `Quartier résidentiel · Immeuble R+5 (${di.chef})`, address: `Avenue de la République, ${di.chef}`, pos: [base[0] - 0.008, base[1] - 0.011] };
    if (kind === "forest") return { commune: secTown, siteName: `Massif forestier & Zone boisée de ${secTown}`, address: `Route forestière principale, ${secTown}`, pos: [secPos[0] + 0.025, secPos[1] + 0.028] };
    return { commune: di.chef, siteName: `Centre-ville & Pôle public de ${di.chef}`, address: `Place Centrale, ${di.chef}`, pos: base };
  }

  const CRISE_PLAN_BLANC_THRESHOLD = 40;
  window.CRISE_PLAN_BLANC_THRESHOLD = CRISE_PLAN_BLANC_THRESHOLD;

  function rollCriseVictimCount(tpl, forcedCount){
    if (typeof forcedCount === "number" && !isNaN(forcedCount)) {
      return Math.max(0, Math.min(100, Math.round(forcedCount)));
    }
    if (!tpl) return 0;
    if (Array.isArray(tpl.victimsRange) && tpl.victimsRange.length >= 2) {
      const lo = Math.max(0, Math.min(100, Math.round(Number(tpl.victimsRange[0]) || 0)));
      const hi = Math.max(lo, Math.min(100, Math.round(Number(tpl.victimsRange[1]) || lo)));
      if (hi <= 0) return 0;
      return lo + Math.floor(Math.random() * (hi - lo + 1));
    }
    return typeof tpl.victimsCount === "number" ? Math.max(0, Math.min(100, tpl.victimsCount)) : 0;
  }

  function buildCriseVictims(tpl, forcedCount){
    const count = rollCriseVictimCount(tpl, forcedCount);
    if (!count || !tpl || !tpl.victimProfile) return [];
    const prof = tpl.victimProfile;
    const preH = (typeof PRE_H !== "undefined" && Array.isArray(PRE_H)) ? PRE_H : ["Lucas", "Thomas", "Julien", "Antoine", "Marc", "Nicolas", "Paul"];
    const preF = (typeof PRE_F !== "undefined" && Array.isArray(PRE_F)) ? PRE_F : ["Camille", "Léa", "Manon", "Claire", "Sophie", "Chloé", "Emma"];
    const noms = (typeof NOM !== "undefined" && Array.isArray(NOM)) ? NOM : ["Martin", "Bernard", "Dubois", "Robert", "Richard", "Petit", "Durand", "Leroy"];
    const list = [];
    const roles = [];
    const baseSum = Math.max(1, (prof.ua || 0) + (prof.ur || 0) + (prof.eu || 0) + (prof.dcd || 0));
    const nUa = (prof.ua || 0) > 0 ? Math.max(count >= 4 ? 1 : 0, Math.min(count, Math.round(count * (prof.ua || 0) / baseSum))) : 0;
    const nDcd = (prof.dcd || 0) > 0 ? Math.min(Math.max(0, count - nUa), Math.round(count * (prof.dcd || 0) / baseSum)) : 0;
    const nEu = (prof.eu || 0) > 0 ? Math.min(Math.max(0, count - nUa - nDcd), Math.round(count * (prof.eu || 0) / baseSum)) : 0;
    const nUr = Math.max(0, count - nUa - nDcd - nEu);
    for (let i = 0; i < nUa; i++) roles.push("UA");
    for (let i = 0; i < nUr; i++) roles.push("UR");
    for (let i = 0; i < nEu; i++) roles.push("EU");
    for (let i = 0; i < nDcd; i++) roles.push("DCD");
    while (roles.length < count) roles.push("UR");
    if (roles.length > count) roles.length = count;

    // Mélange Fisher-Yates pour découvrir un profil mixte (UA, UR, EU, DCD) à chaque vague
    for (let i = roles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = roles[i];
      roles[i] = roles[j];
      roles[j] = tmp;
    }
    const prioIdx = roles.findIndex(r => r === "UA");
    const altIdx = prioIdx >= 0 ? prioIdx : roles.findIndex(r => r === "UR");
    if (altIdx > 0) {
      const tmp = roles[0];
      roles[0] = roles[altIdx];
      roles[altIdx] = tmp;
    }

    for (let idx = 0; idx < count; idx++) {
      const cat = roles[idx];
      const sex = idx % 2 === 0 ? "homme" : "femme";
      const name = pick(sex === "homme" ? preH : preF) + " " + pick(noms);
      const age = 19 + Math.floor(Math.random() * 56);
      const injList = Array.isArray(prof.injuries) && prof.injuries.length ? prof.injuries : ["Traumatisme multiple"];
      const complaint = cat === "DCD"
        ? "Victime décédée sur les lieux (constat médical PMA / IML)"
        : injList[idx % injList.length];
      const pzc = cat === "UA" ? (prof.pzcUa || "C01") : (cat === "DCD" ? "C02" : (cat === "EU" ? (prof.pzcEu || "C06") : (prof.pzcUr || "T02")));
      const conscious = cat === "DCD" ? "non" : (cat === "UA" && idx % 2 === 0 ? "non" : "oui");
      const breathing = cat === "DCD" ? "non" : (cat === "UA" ? "difficile" : "oui");
      list.push({
        id: idx + 1,
        name,
        age,
        sex,
        triage: cat, // UA, UR, EU, DCD
        complaint,
        pzc,
        conscious,
        breathing,
        status: cat === "DCD" ? "decede" : "sur_place",
        rescueStatus: "en_zone", // "en_zone" | "en_securisation" | "en_securite"
        rescueStartedAt: 0,
        rescueEndAt: 0,
        rescueUnitId: null,
        rescueUnitName: "",
        examStatus: "attente", // "attente" | "en_cours" | "examine"
        examStartedAt: 0,
        examEndAt: 0,
        examUnitId: null,
        examUnitName: "",
        dest: "",
        hospitalId: "",
        transportUnitId: null
      });
    }
    return list;
  }

  function discoveryWaveIntervalMs(c){
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 10;
    let baseMs = 24000 * (10 / Math.max(2, Math.min(20, spd)));
    if (c && typeof criseUnitsFor === "function") {
      const sceneU = criseUnitsFor(c).filter(u =>
        u.mission && !u.mission.isCriseEvac && !u.mission.isCriseInv &&
        u.phase !== "back" && (u.status === 4 || u.phase === "scene" || u.mission.isCrisePmaStandby || u.mission.isCriseDispositifHold)
      );
      const specRescue = sceneU.filter(u => CRISE_SEARCH_RESCUE_TYPES.includes(u.t));
      const cynoUnits = specRescue.filter(u => u.t === "CYNO" || u.t === "CYNOFDO");
      if (cynoUnits.length >= 1) baseMs *= 0.65;
      else if (specRescue.length >= 2) baseMs *= 0.9;
      else if (!specRescue.length) baseMs *= 1.35;
      const pendLen = (c.victimDiscovery && Array.isArray(c.victimDiscovery.pending)) ? c.victimDiscovery.pending.length : 0;
      const totLen = (c.victimDiscovery && c.victimDiscovery.totalCount) || 0;
      if (totLen >= 40 && pendLen >= 18) baseMs *= 0.78;
    }
    return Math.max(8000, Math.min(54000, Math.round(baseMs)));
  }

  function ensureCriseDiscovery(c){
    if (!c || typeof c !== "object") return null;
    const vLen = Array.isArray(c.victims) ? c.victims.length : 0;
    if (!c.victimDiscovery || typeof c.victimDiscovery !== "object") {
      c.victimDiscovery = {
        pending: [],
        totalCount: vLen,
        initialCount: vLen,
        wave: vLen > 0 ? 1 : 0,
        nextAt: 0,
        lastWaveAt: c.born || Date.now(),
        done: true
      };
      return c.victimDiscovery;
    }
    const d = c.victimDiscovery;
    if (!Array.isArray(d.pending)) d.pending = [];
    const knownTotal = vLen + d.pending.length;
    if (typeof d.totalCount !== "number" || d.totalCount < knownTotal) d.totalCount = knownTotal;
    if (typeof d.initialCount !== "number") d.initialCount = vLen;
    if (typeof d.wave !== "number") d.wave = vLen > 0 ? 1 : 0;
    if (typeof d.nextAt !== "number") d.nextAt = 0;
    if (typeof d.lastWaveAt !== "number") d.lastWaveAt = c.born || Date.now();
    d.done = d.pending.length === 0;
    return d;
  }

  function speedFactorSec(baseSec){
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 10;
    // Crises préfectorales : rythme durable pour éviter un désengagement trop rapide des colonnes
    return Math.max(40, Math.round(baseSec * 2.2 * (10 / Math.max(2, Math.min(20, spd)))));
  }

  function findCrise(criseId){
    ensureCriseStore();
    return G.crises.find(c => c.id === criseId) || null;
  }

  function addCriseJournal(c, ic, txt){
    if (!c) return;
    c.journal = Array.isArray(c.journal) ? c.journal : [];
    c.journal.push({ time: stamp(), ic: ic || "🏛️", txt: String(txt || "") });
    if (c.journal.length > 50) c.journal = c.journal.slice(-50);
    c.updatedAt = Date.now();
  }

  function addCriseMessage(c, from, text, opts){
    if (!c || !text) return;
    const o = opts || {};
    c.messages = Array.isArray(c.messages) ? c.messages : [];
    c.messages.push({
      time: stamp(),
      from: String(from || "COD"),
      dir: o.dir || "in",
      role: o.role || "unit",
      unitId: o.unitId || null,
      text: String(text)
    });
    if (c.messages.length > 80) c.messages = c.messages.slice(-80);
    c.updatedAt = Date.now();
  }

  function currentPhase(c){
    if (!c || !Array.isArray(c.phases)) return null;
    return c.phases[c.phaseIdx] || null;
  }

  function currentTargetPos(c){
    const ph = currentPhase(c);
    if (c && c.isEscort && Array.isArray(c.routePoints) && c.routePoints.length >= 2) {
      if (ph && Array.isArray(ph.escortLeg)) return c.routePoints[ph.escortLeg[0]].pos.slice();
      return c.routePoints[0].pos.slice();
    }
    return c && Array.isArray(c.pos) ? c.pos.slice() : [49.1829, -0.3707];
  }

  function isCriseSeaOrAirUnit(u){
    if (!u) return false;
    if (u.sea || u.air) return true;
    const seaList = (typeof SEA_TYPES !== "undefined" && Array.isArray(SEA_TYPES)) ? SEA_TYPES : ["SNSM", "GMAR", "POLMAR", "BATEAU_POMPE", "BLS", "VSM", "BFL", "ABEILLE", "JET_SKI_SAUV", "AEROGLISSEUR", "V_SONAR"];
    const airList = (typeof AIR_TYPES !== "undefined" && Array.isArray(AIR_TYPES)) ? AIR_TYPES : ["HELISMUR", "DRAGON", "HELIGEND", "CANADAIR", "DASH", "HBE", "ABE", "CAIMAN_MN", "AVION_RECON", "AVION_EVASAN"];
    return seaList.includes(u.t) || airList.includes(u.t);
  }

  function targetPosForCriseUnit(c, u){
    if (c && !c.isEscort && Array.isArray(c.shorePos) && c.shorePos.length === 2 && u && !isCriseSeaOrAirUnit(u)) {
      return c.shorePos.slice();
    }
    return currentTargetPos(c);
  }
  window.targetPosForCriseUnit = targetPosForCriseUnit;

  function isCoastalDeptForCrise(){
    if (typeof IS_COASTAL_DEPT !== "undefined") return !!IS_COASTAL_DEPT;
    if (typeof MARITIME_SPOTS !== "undefined" && Array.isArray(MARITIME_SPOTS) && MARITIME_SPOTS.length > 0) return true;
    return deptInfo().isCalv;
  }

  function criseHospPool(c, pzcCode){
    if (typeof G === "undefined" || !Array.isArray(G.hosp)) return [];
    const p = (c && Array.isArray(c.pos)) ? c.pos : [49.1829, -0.3707];
    const pz = pzcCode && typeof PZ !== "undefined" ? PZ[pzcCode] : null;
    const dep = pz ? pz.dep : null;
    return G.hosp.map(h => {
      const hPos = h.pos || (typeof COMMUNES !== "undefined" ? COMMUNES[h.c] : null) || p;
      const d = (typeof km === "function") ? Math.round(km(p, hPos)) : 10;
      const sp = Array.isArray(h.sp) ? h.sp : [];
      const ok = dep ? sp.includes(dep) : (sp.includes("urgences") || sp.includes("trauma") || sp.length > 0);
      const cap = h.cap || 12;
      const load = h.load || 0;
      const free = Math.max(0, cap - load);
      return { h, d, ok, free, full: free <= 0, planBlanc: !!h.planBlanc };
    }).sort((a, b) => (b.planBlanc - a.planBlanc) || (b.ok - a.ok) || (a.full - b.full) || (a.d - b.d));
  }
  window.criseHospPool = criseHospPool;

  // =========================================================================
  // PLAN BLANC HOSPITALIER (dès 40 victimes ou demande Cellule de Crise / DSM)
  // =========================================================================
  function activatePlanBlancForCrise(criseId, opts){
    const c = findCrise(criseId);
    if (!c || typeof G === "undefined" || !Array.isArray(G.hosp)) return false;
    opts = opts || {};
    const p = Array.isArray(c.pos) ? c.pos : [49.1829, -0.3707];
    const ranked = G.hosp.map(h => {
      const hPos = h.pos || (typeof COMMUNES !== "undefined" ? COMMUNES[h.c] : null) || p;
      const d = (typeof km === "function") ? Math.round(km(p, hPos)) : 15;
      const sp = Array.isArray(h.sp) ? h.sp : [];
      const hasUrg = sp.includes("urgences") || sp.includes("trauma") || sp.includes("cardio") || h.cat === "chu" || h.cat === "ch";
      return { h, d, hasUrg };
    }).sort((a, b) => (b.hasUrg - a.hasUrg) || (a.d - b.d));

    const expectedTotal = Math.max(
      Array.isArray(c.victims) ? c.victims.length : 0,
      (c.victimDiscovery && c.victimDiscovery.totalCount) || 0,
      c.plannedVictimsCount || 0
    );
    const maxHosp = expectedTotal >= 60 ? 10 : 8;
    const nearby = ranked.filter(x => x.hasUrg && x.d <= 75);
    const chosen = (nearby.length >= 4 ? nearby : ranked.slice(0, Math.min(6, ranked.length))).slice(0, maxHosp);
    let addedBeds = 0;
    const activatedNames = [];
    c.planBlancHospIds = [];

    chosen.forEach(({ h }) => {
      if (typeof window.activateHospitalPlanBlanc === "function") {
        const r = window.activateHospitalPlanBlanc(h.id, { criseId: c.id, silent: true, manual: false });
        if (r && r.ok) addedBeds += (r.addedBeds || 0);
      } else {
        if (!h.baseCap) h.baseCap = h.cap || 12;
        const newCap = expectedTotal >= 60
          ? Math.max(h.baseCap + 32, Math.round(h.baseCap * 2.8))
          : Math.max(h.baseCap + 25, Math.round(h.baseCap * 2.5));
        if (!h.planBlanc) addedBeds += Math.max(0, newCap - (h.cap || h.baseCap));
        h.cap = newCap;
        h.planBlanc = true;
        h.planBlancCriseId = c.id;
      }
      c.planBlancHospIds.push(h.id);
      activatedNames.push(`${h.n} (${h.cap} lits)`);
    });

    const wasAlreadyActive = !!c.planBlancActive;
    c.planBlancActive = true;
    c.planBlancAt = c.planBlancAt || Date.now();
    c.planBlancRequested = false;

    // Clôturer les demandes radio en attente liées à ce Plan Blanc
    if (Array.isArray(G.units)) {
      G.units.forEach(u => {
        if (u.talk && u.talk.isPlanBlancRequest && u.talk.criseId === c.id) {
          u.talk = null;
          if (typeof say === "function") say(u, `Reçu CTA, Plan Blanc confirmé sur ${chosen.length} hôpitaux de proximité (+${addedBeds} lits débloqués).`, "in");
        }
      });
    }

    addCriseJournal(c, "🏥", `PLAN BLANC ACTIVÉ par la Cellule de Crise : +${addedBeds} lits débloqués sur ${chosen.length} hôpitaux (${activatedNames.slice(0, 4).join(", ")}${chosen.length > 4 ? "…" : ""}).`);
    addCriseMessage(c, "ARS / SAMU · PLAN BLANC", `🏥 PLAN BLANC ACTIVÉ (${c.id}) : rappel des équipes chirurgicales et déprogrammation sur ${chosen.length} établissements (+${addedBeds} lits d'urgence disponibles).`, { role: "cod" });
    if (typeof addScore === "function" && !opts.silent && !wasAlreadyActive && !c.planBlancScoreAwarded) {
      c.planBlancScoreAwarded = true;
      addScore(35, `Activation Plan Blanc (${c.id})`);
    }
    if (typeof logEv === "function") logEv(`🏥 PLAN BLANC ACTIVÉ (${c.id}) : ${chosen.length} hôpitaux à proximité (+${addedBeds} lits débloqués)`, "ok", "p1");
    if (Array.isArray(G.radio)) {
      const pbRadioTxt = `🏥 Plan Blanc déclenché pour ${c.id} (${c.victims ? c.victims.length : 0} victimes) : ${activatedNames.slice(0, 3).join(", ")}.`;
      G.radio.unshift({
        t: stamp(),
        id: c.id,
        u: "ARS / SAMU · PLAN BLANC",
        unit: "ARS / SAMU · PLAN BLANC",
        text: pbRadioTxt,
        msg: pbRadioTxt,
        dir: "in"
      });
    }
    if (typeof emit === "function") emit();
    return true;
  }
  window.activatePlanBlancForCrise = activatePlanBlancForCrise;

  function deactivatePlanBlancForCrise(criseId){
    if (typeof G === "undefined" || !Array.isArray(G.hosp)) return;
    const otherActive = (G.crises || []).find(x => x && x.id !== criseId && x.stage === "active" && x.planBlancActive);
    G.hosp.forEach(h => {
      if (h.planBlanc && (!h.planBlancCriseId || h.planBlancCriseId === criseId)) {
        if (otherActive && Array.isArray(otherActive.planBlancHospIds) && otherActive.planBlancHospIds.includes(h.id)) {
          h.planBlancCriseId = otherActive.id;
          return;
        }
        if (h.planBlancManual) {
          h.planBlancCriseId = null;
          return;
        }
        if (typeof window.deactivateHospitalPlanBlanc === "function") {
          window.deactivateHospitalPlanBlanc(h.id, { silent: true });
        } else {
          if (h.baseCap) h.cap = h.baseCap;
          h.planBlanc = false;
          h.planBlancCriseId = null;
        }
      }
    });
  }
  window.deactivatePlanBlancForCrise = deactivatePlanBlancForCrise;

  // =========================================================================
  // ACCÈS PMA / TRIAGE, ORIENTATION & ÉVACUATION DES VICTIMES DE CATASTROPHE
  // =========================================================================
  const CRISE_PMA_TYPES = ["PCM", "VLDSM", "SMUR", "UMH", "AR", "AR_NEO", "HELISMUR", "AVION_EVASAN", "VSM", "PMA_BUS", "PLSSE", "VSSE", "UMDH", "VNOVI", "CE_NOVI", "R_SSE"];
  const CRISE_TRANSPORT_TYPES = ["VSAV", "VSAVHR", "VSAV_BARI", "PSE", "AMB", "ASSU", "UMH", "AR", "AR_NEO", "HELISMUR", "AVION_EVASAN", "DRAGON", "VSM", "VSL", "PMA_BUS"];
  const CRISE_EXAM_TYPES = ["PCM", "VLDSM", "SMUR", "UMH", "HELISMUR", "AVION_EVASAN", "VSM", "AR", "AR_NEO", "VLI", "VRM", "VSSE", "PLSSE", "UMDH", "VNOVI", "VSAV", "VSAVHR", "VSAV_BARI", "PSE", "PMA_BUS", "CE_NOVI", "R_SSE"];
  const CRISE_SEARCH_RESCUE_TYPES = [
    "DRONE", "CYNO", "CYNOFDO", "VEC", "CE_SD", "FSD", "GRIMP", "VIMP", "FPTSR", "FPTSR_RR", "LORRY", "VSR", "VSRL", "VSRS", "CE_SR", "R_SR",
    "FPT", "FPTL", "FPTGP", "CCRM", "CCRL", "CCRMSR", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCFU", "CCGC", "CE_CI", "VIM", "VIML", "VMA", "MAH", "VPI", "PSE",
    "ROBOT_SP", "REX", "BEA", "EPC", "EPA_42", "SAV", "VPL", "VSN", "EMB", "CE_EMB", "SNSM", "BATEAU_POMPE", "POLMAR", "BLS", "VSM", "GMAR", "BFL", "V_SONAR", "ABEILLE", "CAIMAN_MN", "JET_SKI_SAUV", "AEROGLISSEUR", "DRAGON", "HELISMUR", "HELIGEND", "EPA", "VTU", "VTUBAL", "VBAL", "VDEP", "CCF",
    "CANADAIR", "DASH", "HBE", "ABE", "COGEFFO", "CE_COGEFFO", "VFT", "TRACTO", "UFR", "CMIC", "CE_RCH", "CE_RAD", "VIRT", "VDIP", "CE_ELD", "VELD", "ULS", "VLTT_SP", "CHENILLETTE", "VCH",
    "RAID", "GIGN", "ERIS", "BAC", "PVP", "VAAT", "VIS", "VLTT_PN", "VQUAD_GN", "VQUAD_PN"
  ];
  const CRISE_RESCUE_EXTRACTION_TYPES = [
    "DRONE", "CYNO", "CYNOFDO", "VEC", "CE_SD", "FSD", "FPTSR", "FPTSR_RR", "LORRY", "VSR", "VSRL", "VSRS", "CE_SR", "R_SR", "GRIMP", "VIMP",
    "FPT", "FPTL", "FPTGP", "CCRM", "CCRL", "CCRMSR", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCFU", "CCGC", "CE_CI", "VIM", "VIML", "VMA", "MAH", "VPI", "PSE",
    "ROBOT_SP", "REX", "BEA", "EPC", "EPA_42", "EPA", "SAV", "VPL", "VSN", "EMB", "CE_EMB", "SNSM", "BATEAU_POMPE", "POLMAR", "BLS", "VSM", "GMAR", "BFL", "V_SONAR", "ABEILLE", "CAIMAN_MN", "JET_SKI_SAUV", "AEROGLISSEUR", "DRAGON", "HELISMUR", "HELIGEND", "CCF", "CANADAIR", "DASH", "HBE", "ABE", "COGEFFO", "CE_COGEFFO", "VFT", "TRACTO", "UFR",
    "CCI", "FMOGP", "CE_EMUL", "R_LC", "DA", "FDGP", "CE_DEV", "CMIC", "CE_RCH", "CE_RAD", "CE_LP", "VIRT", "VDIP", "CE_ELD", "VELD",
    "VTU", "MPR", "V_POMP_GD", "R_VEN", "CE_REV", "VARE", "VTUBAL", "VBAL", "DEV_BAL", "VDEP", "ULS", "VLTT_SP", "CHENILLETTE", "VCH", "RAID", "GIGN", "ERIS", "BAC", "PVP", "VAAT", "VIS", "VQUAD_GN", "VQUAD_PN"
  ];
  const CRISE_HOLD_DISPOSITIF_TYPES = [
    "VPC", "VL", "VLCC", "VLCG", "VLCM", "CE_PC", "VSAT", "R_SAT",
    "POLICE", "GEND", "PM", "GMAR", "BFL", "V_SONAR", "SUGE", "PSIG", "BAC", "ERIS", "TP_PEN", "PVP", "VCT", "VBC", "VAAT", "VA_INT", "VID", "VIS", "CG", "CO", "CU",
    "TC_PN", "TV_PN", "TM_PN", "UTIL_GN", "VLTT", "VLTT_PN", "VR", "VSA", "R_BP", "TT_GN", "TT_PN", "VQUAD_GN", "VQUAD_PN",
    "MOTO", "MOTOPN", "VRI", "VLTP", "NEGO", "DEMIN", "DIRNO", "DIR", "VTUBAL", "VBAL", "DEV_BAL", "TMA", "VBMO", "VMO", "ELE", "RAID", "GIGN",
    "FPTSR_RR", "LORRY", "FPTSR", "VSR", "VSRL", "VSRS", "CE_SR", "R_SR", "FSD", "FPT", "FPTL", "FPTGP", "CCRM", "CCRL", "CCRMSR", "VPI", "PSE",
    "FMOGP", "VIM", "VIML", "VMA", "MAH", "CCI", "CCGC", "CE_CI", "CDHR", "DA", "FDGP", "CE_DEV", "CCF", "CCFL", "CCFM", "CCFP", "CCFS", "CCFS13", "CCFU",
    "CANADAIR", "DASH", "HBE", "ABE", "COGEFFO", "CE_COGEFFO", "VFT", "TRACTO", "UFR", "ROBOT_SP", "REX", "BEA", "EPC", "EPA_42",
    "EPA", "VTU", "VDEP", "CYNO", "CYNOFDO", "VEC", "DRONE", "GRIMP", "VIMP", "SAV", "VPL", "VSN", "EMB", "CE_EMB", "SNSM", "BATEAU_POMPE", "POLMAR", "BLS", "ABEILLE", "CAIMAN_MN", "JET_SKI_SAUV", "AEROGLISSEUR", "HELIGEND",
    "CMIC", "VIRT", "VDIP", "CE_EMUL", "CE_RCH", "CE_RAD", "CE_LP", "CE_SD", "CE_NOVI", "CE_REV", "VARE", "CE_ELD", "VELD", "CE_LOG", "CLOG", "VLOG", "VTMR", "BERCE_CARB", "VPCE", "VPCEG", "VTP", "VSI", "VAT", "R_ATELIER",
    "MPR", "V_POMP_GD", "CITERNE_EAU_POTABLE", "R_VEN", "R_LC", "R_SSE", "PLSSE", "VSSE", "UMDH", "VNOVI", "ULS", "VLTT_SP", "CHENILLETTE", "VCH"
  ];
  function isCrisePmaType(t){ return CRISE_PMA_TYPES.includes(t); }
  function isCriseTransportType(t){ return CRISE_TRANSPORT_TYPES.includes(t); }
  function getCriseUnitHoldReason(u){
    if (!u || !u.mission || !u.mission.isCrise || u.phase === "back") return "";
    const c = findCrise(u.mission.criseId);
    if (!c || c.stage !== "active" || c.isEscort) return "";
    if (u.mission.isCriseInv || u.mission.isCriseEvac) return "";
    if (["POLICE", "GEND", "PM", "GMAR", "BFL", "V_SONAR", "SUGE", "PSIG", "BAC", "PVP", "VCT", "VBC", "VAAT", "CG", "CO", "CU", "TC_PN", "TV_PN", "TM_PN", "UTIL_GN", "VLTT_PN", "VR", "R_BP", "MOTO", "MOTOPN", "VRI", "RAID", "GIGN", "VBMO", "VMO", "ELE", "VLTP", "CYNOFDO"].includes(u.t)) {
      return `Sécurisation du périmètre ${c.id} obligatoire jusqu'à la fin de la crise`;
    }
    return "";
  }
  window.getCriseUnitHoldReason = getCriseUnitHoldReason;
  const CRISE_PHASE2_MED_TYPES = ["PCM", "VLDSM", "SMUR", "UMH", "HELISMUR", "AVION_EVASAN", "VSM", "VSAV", "VSAVHR", "VSAV_BARI", "PSE", "AMB", "ASSU", "AR", "AR_NEO", "VSL", "VLI", "VRM", "PLSSE", "VSSE", "UMDH", "VNOVI", "PMA_BUS", "CUMP"];
  function slotAcceptsMedicalOrTransport(slot){
    if (!slot || !Array.isArray(slot.accept)) return false;
    return slot.accept.some(t => CRISE_PHASE2_MED_TYPES.includes(t));
  }
  function phaseHasMedicalOrTransportSlot(ph){
    if (!ph || !Array.isArray(ph.slots)) return false;
    return ph.slots.some(slotAcceptsMedicalOrTransport);
  }
  function isMaritimeShuttleCrise(c){
    return !!(c && c.isMaritime && Array.isArray(c.shorePos) && c.shorePos.length === 2 && Array.isArray(c.pos) && c.pos.length === 2);
  }
  window.isMaritimeShuttleCrise = isMaritimeShuttleCrise;

  function criseMaritimeShuttleCap(t){
    if (t === "SNSM" || t === "AVION_EVASAN" || t === "ABEILLE" || t === "CAIMAN_MN") return 4;
    if (t === "BATEAU_POMPE" || t === "AEROGLISSEUR") return 3;
    if (["BLS", "VSM", "POLMAR", "GMAR", "BFL", "V_SONAR", "DRAGON", "HELISMUR", "HELIGEND", "SAV"].includes(t)) return 2;
    if (t === "JET_SKI_SAUV") return 1;
    return 0;
  }
  window.criseMaritimeShuttleCap = criseMaritimeShuttleCap;

  function criseUnitRescueCap(t, c){
    if (isMaritimeShuttleCrise(c)) return criseMaritimeShuttleCap(t);
    if (["FPTSR", "FPTSR_RR", "VSR", "GRIMP", "SAV", "SNSM", "BLS", "BATEAU_POMPE"].includes(t)) return 2;
    return CRISE_RESCUE_EXTRACTION_TYPES.includes(t) ? 1 : 0;
  }
  window.criseUnitRescueCap = criseUnitRescueCap;

  function criseVictimRescueMs(t, c){
    let baseSec;
    if (isMaritimeShuttleCrise(c)) {
      baseSec = ["SNSM", "BLS", "VSM", "DRAGON", "HELISMUR"].includes(t) ? 9 : 11;
    } else {
      baseSec = ["CYNO", "CYNOFDO", "FPTSR", "FPTSR_RR", "VSR", "GRIMP", "SAV", "SNSM", "BLS"].includes(t)
        ? 13
        : (["FPT", "FPTL", "EPA", "CCF", "CCFS", "VDEP", "BATEAU_POMPE", "POLMAR", "VSM", "DRAGON", "RAID", "GIGN"].includes(t) ? 17 : 20);
    }
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 10;
    return Math.max(4500, Math.min(45000, Math.round(baseSec * 1000 * (10 / Math.max(2, Math.min(20, spd))))));
  }
  function criseUnitExamCap(t){
    if (t === "PCM") return 2;
    return CRISE_EXAM_TYPES.includes(t) ? 1 : 0;
  }
  function criseVictimExamMs(t){
    const baseSec = t === "PCM" ? 12 : (["VLDSM", "SMUR", "UMH", "HELISMUR", "AR"].includes(t) ? 13 : 19);
    const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 10;
    return Math.max(5500, Math.min(42000, Math.round(baseSec * 1000 * (10 / Math.max(2, Math.min(20, spd))))));
  }
  function clearUnitCriseExam(u){
    if (!u) return;
    u.criseExamVictimId = null;
    u.criseExamVictimName = "";
    u.criseExamStartedAt = 0;
    u.criseExamEndAt = 0;
  }
  function clearUnitCriseOps(u){
    clearUnitCriseExam(u);
    clearUnitRescueFields(u);
    if (u) u.criseShuttleVictimIds = [];
  }
  function isVictimSecured(v){
    return !!(v && v.rescueStatus === "en_securite");
  }
  function isVictimExamined(v){
    return !!(v && v.examStatus === "examine");
  }
  function ensureVictimRescueState(v, autoSecureLegacy){
    if (!v || typeof v !== "object") return v;
    const valid = v.rescueStatus === "en_zone" || v.rescueStatus === "en_securisation" || v.rescueStatus === "en_debarquement" || v.rescueStatus === "en_securite";
    if (!valid) {
      v.rescueStatus = (autoSecureLegacy || v.examStatus === "examine" || v.status === "en_transport" || v.status === "arrive_hopital" || !!v.hospitalId) ? "en_securite" : "en_zone";
    }
    if (typeof v.rescueStartedAt !== "number") v.rescueStartedAt = 0;
    if (typeof v.rescueEndAt !== "number") v.rescueEndAt = 0;
    if (v.rescueUnitId === undefined) v.rescueUnitId = null;
    if (typeof v.rescueUnitName !== "string") v.rescueUnitName = "";
    return v;
  }
  function ensureVictimExamState(v, autoExamineLegacy){
    if (!v || typeof v !== "object") return v;
    ensureVictimRescueState(v, autoExamineLegacy);
    const valid = v.examStatus === "attente" || v.examStatus === "en_cours" || v.examStatus === "examine";
    if (!valid) {
      v.examStatus = (autoExamineLegacy || v.status === "en_transport" || v.status === "arrive_hopital" || !!v.hospitalId) ? "examine" : "attente";
    }
    if (typeof v.examStartedAt !== "number") v.examStartedAt = 0;
    if (typeof v.examEndAt !== "number") v.examEndAt = 0;
    if (v.examUnitId === undefined) v.examUnitId = null;
    if (typeof v.examUnitName !== "string") v.examUnitName = "";
    return v;
  }

  function hasViableSurPlaceVictims(c){
    if (!c || !Array.isArray(c.victims)) return false;
    return c.victims.some(v => {
      if (!v) return false;
      if (v.rescueStatus === "en_zone" || v.rescueStatus === "en_securisation" || v.rescueStatus === "en_debarquement") return true;
      if (v.examStatus === "attente" || v.examStatus === "en_cours") return true;
      return v.triage !== "DCD" && (v.status === "sur_place" || !v.status);
    });
  }

  function hasPendingViableVictims(c){
    if (!c || !c.victimDiscovery || !Array.isArray(c.victimDiscovery.pending)) return false;
    return c.victimDiscovery.pending.some(v => v && v.triage !== "DCD");
  }

  function hasViableVictimsRemaining(c){
    return hasViableSurPlaceVictims(c) || hasPendingViableVictims(c);
  }

  function criseUnitsFor(c){
    if (!c || typeof G === "undefined" || !Array.isArray(G.units)) return [];
    return G.units.filter(u => u && u.mission && u.mission.isCrise && u.mission.criseId === c.id);
  }

  function clearUnitRescueFields(u){
    if (!u) return;
    u.criseRescueVictimId = null;
    u.criseRescueVictimName = "";
    u.criseRescueStartedAt = 0;
    u.criseRescueEndAt = 0;
  }

  function launchCriseMaritimeShoreShuttle(c, u, boardedVictims, now){
    if (!c || !u || !Array.isArray(boardedVictims) || !boardedVictims.length || !Array.isArray(c.shorePos)) return false;
    now = now || Date.now();
    const shorePos = c.shorePos.slice();
    const shoreLabel = c.shoreName || ("Quai PMA · " + (c.commune || "Côte"));
    const isAirCarrier = !!(u.air || ["DRAGON", "HELISMUR", "HELIGEND"].includes(u.t));
    const ic = isAirCarrier ? "🚁" : "⛵";

    u.criseShuttleVictimIds = boardedVictims.map(v => v.id);
    if (u.mission) u.mission.shoreName = shoreLabel;
    clearUnitRescueFields(u);
    if (u.talk && !u.talk.isPlanBlancRequest) u.talk = null;
    u.expertStage = "working";
    u.hold = false;

    if (typeof setLeg === "function") {
      setLeg(u, shorePos, 7, "maritime_to_shore");
    } else {
      u.from = Array.isArray(u.pos) ? u.pos.slice() : c.pos.slice();
      u.to = shorePos;
      const dKm = (typeof km === "function") ? km(u.from, shorePos) : 3.5;
      u.legDur = Math.max(10000, (typeof etaSec === "function" ? etaSec(dKm, u, false) : Math.max(12, dKm * 45)) * 1000);
      u.status = 7;
      u.phase = "maritime_to_shore";
      u.legStart = now;
      u.route = null;
      if (typeof window !== "undefined" && typeof window.routeHook === "function") window.routeHook(u);
    }
    u.legStart = now;

    const etaEnd = u.legStart + (u.legDur || 15000);
    boardedVictims.forEach(v => {
      v.rescueStatus = "en_debarquement";
      v.rescueStartedAt = now;
      v.rescueEndAt = etaEnd;
      v.rescueUnitId = u.id;
      v.rescueUnitName = u.name;
    });

    const nV = boardedVictims.length;
    const verb = isAirCarrier ? "hélitreuillé" : "embarqué";
    addCriseJournal(c, ic, `${u.name} a ${verb} ${nV} victime(s) en mer et met le cap vers la côte (${shoreLabel}) pour les débarquer en sécurité au PMA.`);
    addCriseMessage(c, u.name, `${ic} ${nV} victime(s) à bord ! Navette mer ➔ côte vers ${shoreLabel} pour débarquement au PMA, puis retour sur le site pour poursuivre les recherches.`, { unitId: u.id });
    if (typeof say === "function") say(u, `Navette mer ➔ côte : débarquement de ${nV} victime(s) vers ${shoreLabel}`);
    if (typeof logEv === "function") logEv(`${ic} ${u.name} ramène ${nV} victime(s) vers la côte (${shoreLabel})`, "ok", "p2");
    c.updatedAt = now;
    return true;
  }

  function onCriseMaritimeArriveShore(u, now){
    if (!u || !u.mission || !u.mission.isCrise) return false;
    now = now || Date.now();
    const it = u.mission;
    const c = findCrise(it.criseId);
    const isAirCarrier = !!(u.air || ["DRAGON", "HELISMUR", "HELIGEND"].includes(u.t));
    const ic = isAirCarrier ? "🚁" : "⛵";

    if (c && Array.isArray(c.shorePos)) u.pos = c.shorePos.slice();
    else if (Array.isArray(u.to)) u.pos = u.to.slice();

    const shuttleIds = new Set((Array.isArray(u.criseShuttleVictimIds) ? u.criseShuttleVictimIds : []).map(String));
    const landed = [];
    if (c && Array.isArray(c.victims)) {
      c.victims.forEach(v => {
        if (!v) return;
        if (v.rescueStatus === "en_debarquement" && (shuttleIds.has(String(v.id)) || v.rescueUnitId === u.id)) {
          v.rescueStatus = "en_securite";
          v.rescueEndAt = now;
          v.rescueUnitId = u.id;
          v.rescueUnitName = u.name;
          landed.push(v);
        }
      });
    }
    u.criseShuttleVictimIds = [];

    if (!c || c.stage !== "active") {
      clearUnitCriseOps(u);
      it.criseDone = true;
      it.isCrisePmaStandby = false;
      it.isCriseDispositifHold = false;
      u.hold = false;
      u.expertStage = null;
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      if (typeof emit === "function") emit();
      return true;
    }

    const shoreLabel = c.shoreName || ("Quai PMA · " + (c.commune || "Côte"));
    const secTotal = Array.isArray(c.victims) ? c.victims.filter(isVictimSecured).length : 0;
    const disc = ensureCriseDiscovery(c);
    const hasMoreOffshore = (Array.isArray(c.victims) && c.victims.some(v => v && (v.rescueStatus === "en_zone" || v.rescueStatus === "en_securisation")))
      || !!(disc && !disc.done && disc.pending.length > 0);

    if (landed.length > 0) {
      addCriseJournal(c, "✅", `${u.name} a débarqué ${landed.length} victime(s) en sécurité à terre (${shoreLabel}) · Total en sécurité : ${secTotal}/${c.victims.length} — prise en charge médicale PMA/SMUR ouverte.`);
      addCriseMessage(c, u.name, `✅ ${landed.length} victime(s) déposée(s) en sécurité au quai (${shoreLabel}). ${hasMoreOffshore ? "Retour immédiat sur le site de la catastrophe en mer pour continuer les recherches !" : "Retour sur zone en mer pour maintien du dispositif et vérification finale."}`, { unitId: u.id });
      if (typeof say === "function") say(u, `${landed.length} victime(s) déposée(s) au quai (${shoreLabel}) · retour site catastrophe`);
      if (typeof logEv === "function") logEv(`✅ ${u.name} a débarqué ${landed.length} victime(s) en sécurité à ${shoreLabel}`, "ok");
    }

    // Valider le créneau de phase si son chrono est déjà arrivé à terme pendant la navette
    if (it.slotId && !it.criseDone && u.sceneAt && u.sceneDur && (now - u.sceneAt >= u.sceneDur)) {
      const ph = c.phases && c.phases[it.phaseIdx];
      const sl = ph && ph.slots ? ph.slots.find(s => s.id === it.slotId) : null;
      if (sl && sl.unitId === u.id && sl.state !== "done") sl.state = "done";
      it.criseDone = true;
      const isPmaOrTrans = isCrisePmaType(u.t) || isCriseTransportType(u.t);
      it.isCrisePmaStandby = isPmaOrTrans;
      it.isCriseDispositifHold = !isPmaOrTrans;
      maybeAdvanceCrisePhase(c);
    }

    // Lancer aussitôt les examens médicaux au PMA côtier pour les victimes qui viennent d'être débarquées
    tickCriseVictimExams(c, now, { noEmit: true });

    if (c.stage !== "active") {
      if (typeof emit === "function") emit();
      return true;
    }

    // Retour automatique vers le site de la catastrophe en mer (poursuivre recherches & sauvetages)
    const seaPos = Array.isArray(c.pos) ? c.pos.slice() : u.pos.slice();
    if (typeof setLeg === "function") {
      setLeg(u, seaPos, 3, "maritime_return_sea");
    } else {
      u.from = u.pos.slice();
      u.to = seaPos;
      const dKm = (typeof km === "function") ? km(u.from, seaPos) : 3.5;
      u.legDur = Math.max(10000, (typeof etaSec === "function" ? etaSec(dKm, u, false) : Math.max(12, dKm * 45)) * 1000);
      u.status = 3;
      u.phase = "maritime_return_sea";
      u.legStart = now;
      u.route = null;
      if (typeof window !== "undefined" && typeof window.routeHook === "function") window.routeHook(u);
    }
    u.legStart = now;
    u.hold = false;
    c.updatedAt = now;
    if (typeof emit === "function") emit();
    return true;
  }
  window.onCriseMaritimeArriveShore = onCriseMaritimeArriveShore;

  function onCriseMaritimeReturnSea(u, now){
    if (!u || !u.mission || !u.mission.isCrise) return false;
    now = now || Date.now();
    const it = u.mission;
    const c = findCrise(it.criseId);
    const isAirCarrier = !!(u.air || ["DRAGON", "HELISMUR", "HELIGEND"].includes(u.t));
    const ic = isAirCarrier ? "🚁" : "⛵";

    if (!c || c.stage !== "active") {
      clearUnitCriseOps(u);
      it.criseDone = true;
      it.isCrisePmaStandby = false;
      it.isCriseDispositifHold = false;
      u.hold = false;
      u.expertStage = null;
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      if (typeof emit === "function") emit();
      return true;
    }

    if (Array.isArray(c.pos)) u.pos = c.pos.slice();
    u.status = 4;
    u.phase = "scene";
    u.to = null;
    u.from = null;
    u.route = null;
    u.legStart = 0;
    u.legDur = 0;

    // Vérifier si le créneau d'origine s'est terminé durant l'aller-retour
    if (it.slotId && !it.criseDone && u.sceneAt && u.sceneDur && (now - u.sceneAt >= u.sceneDur)) {
      const ph = c.phases && c.phases[it.phaseIdx];
      const sl = ph && ph.slots ? ph.slots.find(s => s.id === it.slotId) : null;
      if (sl && sl.unitId === u.id && sl.state !== "done") sl.state = "done";
      it.criseDone = true;
      const isPmaOrTrans = isCrisePmaType(u.t) || isCriseTransportType(u.t);
      it.isCrisePmaStandby = isPmaOrTrans;
      it.isCriseDispositifHold = !isPmaOrTrans;
      maybeAdvanceCrisePhase(c);
      if (c.stage !== "active") {
        if (typeof emit === "function") emit();
        return true;
      }
    }

    if (it.criseDone || it.isCriseDispositifHold || it.isCrisePmaStandby) {
      const isPmaOrTrans = isCrisePmaType(u.t) || isCriseTransportType(u.t);
      it.isCrisePmaStandby = isPmaOrTrans;
      it.isCriseDispositifHold = !isPmaOrTrans;
      u.hold = true;
      u.expertStage = isPmaOrTrans ? "pma_standby" : "dispositif_hold";
      u.sceneDur = 0;
    } else {
      u.hold = false;
      u.expertStage = "working";
    }

    // Reprise immédiate des recherches en mer : découvrir de nouvelles victimes si besoin
    const disc = ensureCriseDiscovery(c);
    const inZoneNow = Array.isArray(c.victims) ? c.victims.filter(v => v && v.rescueStatus === "en_zone").length : 0;
    const cap = Math.max(1, criseMaritimeShuttleCap(u.t));
    if (disc && !disc.done && disc.pending.length > 0 && inZoneNow < cap) {
      const want = Math.min(disc.pending.length, Math.max(1, cap - inZoneNow));
      discoverNextCriseVictims(c, want, {
        now,
        by: u.name,
        unitId: u.id,
        reporterUnit: u,
        reason: "reprise des recherches en mer après débarquement côtier",
        noEmit: true
      });
    }

    const remOffshore = Array.isArray(c.victims) ? c.victims.filter(v => v && v.rescueStatus === "en_zone").length : 0;
    addCriseJournal(c, ic, `${u.name} de retour sur le site de la catastrophe en mer (${c.siteName})${remOffshore > 0 ? ` — reprise immédiate des recherches et embarquement (${remOffshore} victime(s) en zone).` : " — recherches en cours / veille nautique active."}`);
    if (typeof say === "function") say(u, `De retour sur le site catastrophe (${c.siteName}) · reprise des recherches`);

    // Ré-embarquer immédiatement la vague suivante de victimes
    tickCriseVictimRescues(c, now, { noEmit: true });
    c.updatedAt = now;
    if (typeof emit === "function") emit();
    return true;
  }
  window.onCriseMaritimeReturnSea = onCriseMaritimeReturnSea;

  function tickCriseVictimRescues(c, now, opts){
    if (!c) return false;
    now = now || Date.now();
    const units = criseUnitsFor(c);
    if (c.stage !== "active" || !Array.isArray(c.victims) || !c.victims.length) {
      units.forEach(clearUnitRescueFields);
      return false;
    }
    const isMaritimeShuttle = isMaritimeShuttleCrise(c);
    const rescueExUnits = units.filter(u =>
      !u.brokenDown &&
      u.mission && !u.mission.isCriseEvac && !u.mission.isCriseInv &&
      u.phase !== "back" && u.phase !== "maritime_to_shore" && u.phase !== "maritime_return_sea" &&
      (u.status === 4 || u.phase === "scene" || u.mission.isCriseDispositifHold || u.mission.isCrisePmaStandby) &&
      criseUnitRescueCap(u.t, c) > 0
    ).sort((a, b) => {
      if (isMaritimeShuttle) {
        const mA = ["SNSM", "BLS", "VSM", "DRAGON", "HELISMUR"].includes(a.t) ? 1 : 0;
        const mB = ["SNSM", "BLS", "VSM", "DRAGON", "HELISMUR"].includes(b.t) ? 1 : 0;
        return (mB - mA) || (criseMaritimeShuttleCap(b.t) - criseMaritimeShuttleCap(a.t));
      }
      const rA = ["CYNO", "CYNOFDO", "FPTSR", "FPTSR_RR", "VSR", "GRIMP", "SAV"].includes(a.t) ? 1 : 0;
      const rB = ["CYNO", "CYNOFDO", "FPTSR", "FPTSR_RR", "VSR", "GRIMP", "SAV"].includes(b.t) ? 1 : 0;
      return rB - rA;
    });
    const unitMap = new Map(rescueExUnits.map(u => [u.id, u]));

    // Filet de sécurité : si une victime est en débarquement mais que son navire n'est plus en navette côte, la remettre en zone
    c.victims.forEach(v => {
      ensureVictimExamState(v, false);
      if (v.rescueStatus !== "en_debarquement") return;
      const carrier = units.find(u => u.id === v.rescueUnitId && u.phase === "maritime_to_shore");
      if (!carrier) {
        v.rescueStatus = "en_zone";
        v.rescueStartedAt = 0;
        v.rescueEndAt = 0;
        v.rescueUnitId = null;
        v.rescueUnitName = "";
      } else if (carrier.legStart && carrier.legDur) {
        v.rescueEndAt = carrier.legStart + carrier.legDur;
      }
    });

    let completedNow = 0;
    let startedNow = 0;
    let shuttlesLaunched = 0;
    const boardedByUnit = new Map();

    c.victims.forEach(v => {
      if (v.rescueStatus !== "en_securisation") return;
      const rUnit = v.rescueUnitId ? unitMap.get(v.rescueUnitId) : null;
      if (!rUnit) {
        v.rescueStatus = "en_zone";
        v.rescueStartedAt = 0;
        v.rescueEndAt = 0;
        v.rescueUnitId = null;
        v.rescueUnitName = "";
        return;
      }
      if (now >= (v.rescueEndAt || 0)) {
        if (isMaritimeShuttle) {
          if (!boardedByUnit.has(rUnit.id)) boardedByUnit.set(rUnit.id, []);
          boardedByUnit.get(rUnit.id).push(v);
        } else {
          v.rescueStatus = "en_securite";
          v.rescueEndAt = now;
          completedNow++;
        }
      }
    });

    // Sur catastrophe maritime : une fois les victimes embarquées en mer, le navire/hélico fait l'aller vers la côte pour les déposer au quai PMA
    const launchedUnitIds = new Set();
    if (isMaritimeShuttle && boardedByUnit.size > 0) {
      boardedByUnit.forEach((boardedList, uid) => {
        const rUnit = unitMap.get(uid);
        if (!rUnit || !boardedList.length) return;
        // Gérer toute autre victime encore en fin d'embarquement sur le même navire
        c.victims.forEach(v => {
          if (v && v.rescueStatus === "en_securisation" && v.rescueUnitId === uid && !boardedList.includes(v)) {
            if ((v.rescueEndAt || 0) - now <= 2500) {
              boardedList.push(v);
            } else {
              v.rescueStatus = "en_zone";
              v.rescueStartedAt = 0;
              v.rescueEndAt = 0;
              v.rescueUnitId = null;
              v.rescueUnitName = "";
            }
          }
        });
        if (launchCriseMaritimeShoreShuttle(c, rUnit, boardedList, now)) {
          launchedUnitIds.add(uid);
          shuttlesLaunched++;
        }
      });
    }

    const activeOnSeaUnits = launchedUnitIds.size
      ? rescueExUnits.filter(u => !launchedUnitIds.has(u.id))
      : rescueExUnits;

    if (activeOnSeaUnits.length > 0) {
      const loadMap = new Map();
      activeOnSeaUnits.forEach(u => loadMap.set(u.id, []));
      c.victims.forEach(v => {
        if (v.rescueStatus === "en_securisation" && v.rescueUnitId && loadMap.has(v.rescueUnitId)) {
          loadMap.get(v.rescueUnitId).push(v);
        }
      });
      const pendingRescue = c.victims.filter(v => v.rescueStatus === "en_zone");
      for (const u of activeOnSeaUnits) {
        const cap = criseUnitRescueCap(u.t, c);
        const list = loadMap.get(u.id);
        while (list.length < cap && pendingRescue.length > 0) {
          const v = pendingRescue.shift();
          const dur = criseVictimRescueMs(u.t, c);
          v.rescueStatus = "en_securisation";
          v.rescueStartedAt = now;
          v.rescueEndAt = now + dur;
          v.rescueUnitId = u.id;
          v.rescueUnitName = u.name;
          list.push(v);
          startedNow++;
        }
      }
      units.forEach(u => {
        const list = loadMap.get(u.id);
        if (list && list.length > 0) {
          const cur = list.slice().sort((a, b) => a.rescueEndAt - b.rescueEndAt)[0];
          u.criseRescueVictimId = cur.id;
          u.criseRescueVictimName = list.length > 1 ? `${cur.name} (+${list.length - 1})` : cur.name;
          u.criseRescueStartedAt = cur.rescueStartedAt;
          u.criseRescueEndAt = cur.rescueEndAt;
        } else {
          clearUnitRescueFields(u);
        }
      });
    } else {
      units.forEach(clearUnitRescueFields);
    }

    if (completedNow > 0) {
      c.updatedAt = now;
      const secList = c.victims.filter(isVictimSecured);
      const unsecLeft = c.victims.length - secList.length;
      if (secList.length === completedNow) {
        addCriseJournal(c, "🚒", `Premières victimes dégagées et mises en sécurité par les secours (${secList.length}/${c.victims.length}) — prise en charge médicale PMA/SMUR possible.`);
      } else if (unsecLeft === 0) {
        addCriseJournal(c, "✅", `Toutes les victimes recensées (${secList.length}) ont été dégagées et mises en sécurité vers la zone PMA.`);
      }
    }
    if ((completedNow > 0 || startedNow > 0 || shuttlesLaunched > 0) && !(opts && opts.noEmit) && typeof emit === "function") {
      emit();
    }
    return completedNow > 0 || startedNow > 0 || shuttlesLaunched > 0;
  }
  window.tickCriseVictimRescues = tickCriseVictimRescues;

  function tickCriseVictimExams(c, now, opts){
    if (!c) return false;
    now = now || Date.now();
    const units = criseUnitsFor(c);
    if (c.stage !== "active" || !Array.isArray(c.victims) || !c.victims.length) {
      units.forEach(clearUnitCriseExam);
      return false;
    }
    const medAcc = criseMedicalAccess(c);
    const isMarSh = isMaritimeShuttleCrise(c);
    const rawExaminers = medAcc.pmaOnScene
      ? units.filter(u =>
          !u.brokenDown &&
          u.mission && !u.mission.isCriseEvac && !u.mission.isCriseInv &&
          u.phase !== "back" && u.phase !== "maritime_to_shore" && u.phase !== "maritime_return_sea" &&
          !(isMarSh && u.sea) &&
          (u.status === 4 || u.phase === "scene" || u.mission.isCrisePmaStandby) &&
          criseUnitExamCap(u.t) > 0
        ).sort((a, b) => (isCrisePmaType(b.t) ? 1 : 0) - (isCrisePmaType(a.t) ? 1 : 0))
      : [];
    const hasLandShoreExaminer = rawExaminers.some(u => !u.air && !u.sea);
    const activeExaminers = (isMarSh && hasLandShoreExaminer)
      ? rawExaminers.filter(u => !["DRAGON", "HELISMUR", "HELIGEND"].includes(u.t))
      : rawExaminers;
    const unitMap = new Map(activeExaminers.map(u => [u.id, u]));

    let completedNow = 0;
    let startedNow = 0;
    c.victims.forEach(v => {
      ensureVictimExamState(v, false);
      if (v.examStatus !== "en_cours") return;
      const exUnit = v.examUnitId ? unitMap.get(v.examUnitId) : null;
      if (!exUnit || !isVictimSecured(v)) {
        v.examStatus = "attente";
        v.examStartedAt = 0;
        v.examEndAt = 0;
        v.examUnitId = null;
        v.examUnitName = "";
        return;
      }
      if (now >= (v.examEndAt || 0)) {
        v.examStatus = "examine";
        v.examEndAt = now;
        completedNow++;
      }
    });

    if (activeExaminers.length > 0) {
      const loadMap = new Map();
      activeExaminers.forEach(u => loadMap.set(u.id, []));
      c.victims.forEach(v => {
        if (v.examStatus === "en_cours" && v.examUnitId && loadMap.has(v.examUnitId)) {
          loadMap.get(v.examUnitId).push(v);
        }
      });
      const pendingExam = c.victims.filter(v => v.examStatus === "attente" && isVictimSecured(v));
      for (const u of activeExaminers) {
        const cap = criseUnitExamCap(u.t);
        const list = loadMap.get(u.id);
        while (list.length < cap && pendingExam.length > 0) {
          const v = pendingExam.shift();
          const dur = criseVictimExamMs(u.t);
          v.examStatus = "en_cours";
          v.examStartedAt = now;
          v.examEndAt = now + dur;
          v.examUnitId = u.id;
          v.examUnitName = u.name;
          list.push(v);
          startedNow++;
        }
      }
      units.forEach(u => {
        const list = loadMap.get(u.id);
        if (list && list.length > 0) {
          const cur = list.slice().sort((a, b) => a.examEndAt - b.examEndAt)[0];
          u.criseExamVictimId = cur.id;
          u.criseExamVictimName = list.length > 1 ? `${cur.name} (+${list.length - 1})` : cur.name;
          u.criseExamStartedAt = cur.examStartedAt;
          u.criseExamEndAt = cur.examEndAt;
        } else {
          clearUnitCriseExam(u);
        }
      });
    } else {
      units.forEach(clearUnitCriseExam);
    }

    if (completedNow > 0) {
      c.updatedAt = now;
      const exList = c.victims.filter(isVictimExamined);
      const unexLeft = c.victims.length - exList.length;
      const disc = ensureCriseDiscovery(c);
      const provTag = (disc && !disc.done && disc.pending.length > 0) ? " (découverte en cours)" : "";
      if (unexLeft === 0) {
        const ua = exList.filter(v => v.triage === "UA").length;
        const ur = exList.filter(v => v.triage === "UR").length;
        const eu = exList.filter(v => v.triage === "EU").length;
        const dcd = exList.filter(v => v.triage === "DCD").length;
        addCriseJournal(c, "🩺", `Examens cliniques PMA terminés (${exList.length} victime(s)${provTag}) : ${ua} UA, ${ur} UR, ${eu} impliqués${dcd ? `, ${dcd} DCD` : ""} — orientation hospitalière ouverte.`);
        addCriseMessage(c, c.pmaUnitName || "DSM · PMA", `🩺 Bilans individuels terminés pour les ${exList.length} victime(s) recensée(s)${provTag} : ${ua} UA, ${ur} UR, ${eu} impliqués${dcd ? `, ${dcd} DCD` : ""}. Orientation vers les hôpitaux possible.`);
      } else if (exList.length === completedNow) {
        addCriseJournal(c, "🩺", `Premiers examens patients validés au PMA (${exList.length}/${c.victims.length}) — orientation individuelle débloquée au fur et à mesure des bilans.`);
      }
      if (!hasViableVictimsRemaining(c)) {
        releaseCrisePmaStandbyUnits(c);
      }
    }
    if ((completedNow > 0 || startedNow > 0) && !(opts && opts.noEmit) && typeof emit === "function") {
      emit();
    }
    return completedNow > 0 || startedNow > 0;
  }
  window.tickCriseVictimExams = tickCriseVictimExams;

  function criseMedicalAccess(c){
    if (!c) {
      return {
        pmaEngaged: false,
        pmaOnScene: false,
        transportEngaged: false,
        transportOnScene: false,
        canSeeTriage: false,
        canOrient: false,
        canEvacuate: false,
        pmaUnits: [],
        transUnits: []
      };
    }
    const units = criseUnitsFor(c);
    const activeNonBack = u => u.phase !== "back" && (!u.mission.criseDone || u.mission.isCrisePmaStandby);
    const notShuttle = u => u.phase !== "maritime_to_shore" && u.phase !== "maritime_return_sea";
    const pmaUnits = units.filter(u => isCrisePmaType(u.t) && activeNonBack(u));
    const transUnits = units.filter(u => isCriseTransportType(u.t) && activeNonBack(u));
    const pmaOnScene = !!c.pmaActive || pmaUnits.some(u => notShuttle(u) && (u.status === 4 || u.phase === "scene" || u.mission.isCrisePmaStandby));
    const pmaEngaged = pmaOnScene || pmaUnits.length > 0;
    const transportOnScene = transUnits.some(u => !u.mission.isCriseEvac && notShuttle(u) && (u.status === 4 || u.phase === "scene" || u.mission.isCrisePmaStandby));
    const transportEngaged = transUnits.length > 0;
    const canSeeTriage = pmaOnScene || c.stage !== "active";
    const canOrient = c.stage === "active" && pmaOnScene && transportEngaged;
    return {
      pmaEngaged,
      pmaOnScene,
      pmaUnits,
      transportEngaged,
      transportOnScene,
      transUnits,
      canSeeTriage,
      canOrient,
      canEvacuate: canOrient
    };
  }
  window.criseMedicalAccess = criseMedicalAccess;

  function releaseCrisePmaStandbyUnits(c){
    if (!c || typeof G === "undefined" || !Array.isArray(G.units)) return 0;
    let released = 0;
    G.units.forEach(u => {
      if (u && u.mission && u.mission.isCrise && u.mission.criseId === c.id && u.mission.isCrisePmaStandby) {
        if (c.stage === "active" && (u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea")) return;
        u.mission.isCrisePmaStandby = false;
        u.mission.criseDone = true;
        u.hold = false;
        u.expertStage = null;
        u.sceneDur = 0;
        clearUnitCriseOps(u);
        if (typeof returnToCaserne === "function") returnToCaserne(u);
        released++;
      }
    });
    return released;
  }

  function releaseCriseDispositifHoldUnits(c){
    if (!c || typeof G === "undefined" || !Array.isArray(G.units)) return 0;
    let released = 0;
    G.units.forEach(u => {
      if (u && u.mission && u.mission.isCrise && u.mission.criseId === c.id && u.mission.isCriseDispositifHold) {
        if (c.stage === "active" && (u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea")) return;
        u.mission.isCriseDispositifHold = false;
        u.mission.criseDone = true;
        u.hold = false;
        u.expertStage = null;
        u.sceneDur = 0;
        clearUnitCriseOps(u);
        if (typeof returnToCaserne === "function") returnToCaserne(u);
        released++;
      }
    });
    return released;
  }

  function setCriseVictimDest(criseId, vid, hospId){
    const c = findCrise(criseId);
    if (!c || !Array.isArray(c.victims)) return false;
    const med = criseMedicalAccess(c);
    if (!med.canOrient) return false;
    const v = c.victims.find(x => String(x.id) === String(vid));
    if (!v || v.triage === "DCD" || !isVictimExamined(v)) return false;
    v.dest = hospId || "";
    v.hospitalId = hospId || "";
    const h = hospId && typeof G !== "undefined" && Array.isArray(G.hosp) ? G.hosp.find(x => x.id === hospId) : null;
    if (h) {
      addCriseMessage(c, "CTA · RÉGULATION", `Orientation ${v.name} (${v.triage}) ➔ ${h.n}.`, { dir: "out", role: "cta" });
    }
    if (typeof emit === "function") emit();
    return true;
  }
  window.setCriseVictimDest = setCriseVictimDest;

  function autoOrientCriseVictims(criseId){
    const c = findCrise(criseId);
    if (!c || !Array.isArray(c.victims)) return 0;
    const med = criseMedicalAccess(c);
    if (!med.canOrient) return 0;
    const waiting = c.victims.filter(v => v.triage !== "DCD" && isVictimExamined(v) && (v.status === "sur_place" || !v.status) && !v.hospitalId);
    if (!waiting.length) return 0;
    if (c.victims.length >= CRISE_PLAN_BLANC_THRESHOLD && !c.planBlancActive) {
      activatePlanBlancForCrise(c.id, { silent: true });
    }
    const simFree = {};
    let count = 0;
    waiting.forEach(v => {
      const pool = criseHospPool(c, v.pzc);
      if (!pool.length) return;
      const pickItem = pool.find(item => {
        const left = simFree[item.h.id] !== undefined ? simFree[item.h.id] : item.free;
        return left > 0;
      }) || pool[0];
      if (!pickItem) return;
      v.dest = pickItem.h.id;
      v.hospitalId = pickItem.h.id;
      const curFree = simFree[pickItem.h.id] !== undefined ? simFree[pickItem.h.id] : pickItem.free;
      simFree[pickItem.h.id] = Math.max(0, curFree - 1);
      count++;
    });
    if (count > 0) {
      addCriseJournal(c, "🏥", `Régulation SAMU/PMA : ${count} victime(s) orientée(s) vers les hôpitaux adaptés.`);
      addCriseMessage(c, "DSM · PMA", `📋 Plan d'évacuation validé : ${count} victime(s) orientée(s) vers les services d'accueil.`, { role: "unit" });
      if (typeof emit === "function") emit();
    }
    return count;
  }
  window.autoOrientCriseVictims = autoOrientCriseVictims;

  function pickEvacUnitForCrise(c, v){
    if (!c || typeof G === "undefined" || !Array.isArray(G.units)) return null;
    const p = Array.isArray(c.pos) ? c.pos : [49.1829, -0.3707];
    const dist = u => (typeof km === "function" && Array.isArray(u.pos)) ? km(u.pos, p) : 0;
    const eta = u => {
      const d = dist(u);
      if (typeof etaSec === "function") return etaSec(d, u, true);
      return (u.t === "HELISMUR" || u.t === "DRAGON") ? (d / 240) * 3600 : d * 60;
    };
    const isUa = !!(v && v.triage === "UA");
    const isAirEvac = u => u && (u.t === "HELISMUR" || u.t === "DRAGON");
    const uaTier = u => !isUa ? 1 : (isAirEvac(u) ? 0 : (u.t === "UMH" ? 1 : 2));
    const isMarShuttle = isMaritimeShuttleCrise(c);
    const transPool = G.units.filter(u => isCriseTransportType(u.t) && !(isMarShuttle && u.sea));

    const seaVictimsRemaining = isMarShuttle && Array.isArray(c.victims) && c.victims.some(cv => cv && (cv.atSea || cv.rescueStatus !== "en_securite"));
    // 1) Priorité absolue : véhicules de transport déjà SUR PLACE sur la crise (hélicos/UMH en tête pour UA)
    const onScene = transPool.filter(u =>
      u.mission && u.mission.isCrise && u.mission.criseId === c.id &&
      !u.mission.isCriseEvac && !u.mission.isCriseEvacQueued && !u.mission.isCriseDcdEvac &&
      !u.criseRescueVictimId &&
      !(isMarShuttle && isAirEvac(u) && (seaVictimsRemaining || (u.mission.slotId && c.phases && c.phases[u.mission.phaseIdx] && Array.isArray(c.phases[u.mission.phaseIdx].slots) && c.phases[u.mission.phaseIdx].slots.some(sl => sl.id === u.mission.slotId && sl.state !== "done")))) &&
      u.phase !== "back" && u.phase !== "maritime_to_shore" && u.phase !== "maritime_return_sea" &&
      (u.status === 4 || u.phase === "scene" || u.mission.isCrisePmaStandby)
    );
    if (onScene.length) {
      onScene.sort((a, b) =>
        (uaTier(a) - uaTier(b)) ||
        (!!a.criseExamVictimId - !!b.criseExamVictimId) ||
        (!!b.mission.isCrisePmaStandby - !!a.mission.isCrisePmaStandby) ||
        (!!b.mission.criseDone - !!a.mission.criseDone) ||
        (dist(a) - dist(b))
      );
      return onScene[0];
    }

    // 2) Pour une UA critique : mobiliser en priorité un hélicoptère libre (HéliSMUR / DRAGON) s'il est disponible
    if (isUa) {
      const idleAir = transPool
        .filter(u => unitIsIdle(u) && isAirEvac(u))
        .sort((a, b) => eta(a) - eta(b))[0];
      if (idleAir) return idleAir;
    }

    // 3) Véhicules de transport déjà EN ROUTE ou en alerte vers cette crise
    const enRoute = transPool.filter(u =>
      u.mission && u.mission.isCrise && u.mission.criseId === c.id &&
      !u.mission.isCriseEvac && !u.mission.isCriseEvacQueued && !u.mission.isCriseDcdEvac &&
      !(isMarShuttle && (u.t === "DRAGON" || u.t === "HELISMUR") && u.mission.phaseIdx === 0 && u.mission.slotId && !u.mission.criseDone) &&
      (u.phase === "alert" || u.phase === "go" || u.phase === "route")
    );
    if (enRoute.length) {
      const remTime = u => (typeof remain === "function" ? remain(u) : eta(u) * 1000);
      enRoute.sort((a, b) => (uaTier(a) - uaTier(b)) || (remTime(a) - remTime(b)));
      return enRoute[0];
    }

    // 4) Enfin : véhicule disponible libre le plus rapide en temps réel (ETA, pas distance brute, ce qui valorise DRAGON/HéliSMUR)
    return transPool
      .filter(u => unitIsIdle(u))
      .sort((a, b) => (!!a.renfort - !!b.renfort) || (uaTier(a) - uaTier(b)) || (eta(a) - eta(b)))[0] || null;
  }

  function getCriseImlDest(c){
    const hosps = (typeof G !== "undefined" && Array.isArray(G.hosp) && G.hosp.length)
      ? G.hosp
      : (typeof HOSPITALS !== "undefined" && Array.isArray(HOSPITALS) ? HOSPITALS : []);
    if (!hosps.length) {
      const p = (c && Array.isArray(c.pos)) ? c.pos.slice() : [49.1829, -0.3707];
      return { id: "IML_LOCAL", hospId: null, n: "IML / Chambre mortuaire départementale", c: (c && c.commune) || "Préfecture", pos: p };
    }
    const chu = hosps.find(h => /CHU|Universitaire/i.test(h.n || ""))
      || hosps.slice().sort((a, b) => (b.cap || 0) - (a.cap || 0))[0];
    const hPos = (chu.pos || (typeof COMMUNES !== "undefined" && COMMUNES[chu.c]) || (c && c.pos) || [49.1829, -0.3707]).slice();
    return {
      id: "IML_" + chu.id,
      hospId: chu.id,
      n: `IML / Chambre mortuaire · ${chu.n}`,
      c: chu.c || (c && c.commune) || "",
      pos: hPos
    };
  }
  window.getCriseImlDest = getCriseImlDest;

  function pickPfUnitForCrise(c){
    if (typeof G === "undefined" || !Array.isArray(G.units)) return null;
    const p = (c && Array.isArray(c.pos)) ? c.pos : [49.1829, -0.3707];
    const dist = u => (typeof km === "function" && Array.isArray(u.pos)) ? km(u.pos, p) : 0;
    const idlePf = G.units
      .filter(u => u && u.t === "PF" && unitIsIdle(u))
      .sort((a, b) => dist(a) - dist(b))[0];
    if (idlePf) return idlePf;
    // Réquisition préfectorale d'un fourgon mortuaire privé supplémentaire si tous les PF locaux sont déjà engagés
    const iml = getCriseImlDest(c);
    const maxId = G.units.reduce((m, u) => Math.max(m, u.id || 0), 0);
    const pfCount = G.units.filter(u => u && u.t === "PF").length + 1;
    const reqUnit = {
      id: maxId + 1,
      t: "PF",
      stId: "Réquisition PF / IML",
      st: "Pompes Funèbres agréées (Réquisition)",
      name: `POMPES FUNÈBRES RÉQ. #${pfCount}`,
      status: 2,
      homePos: iml.pos.slice(),
      pos: iml.pos.slice(),
      mission: null,
      extra: true,
      requisitioned: true
    };
    G.units.push(reqUnit);
    return reqUnit;
  }

  function evacuateCriseDcdVictim(criseId, vid){
    const c = findCrise(criseId);
    if (!c || !Array.isArray(c.victims)) return false;
    const v = c.victims.find(x => String(x.id) === String(vid));
    if (!v || v.triage !== "DCD" || !isVictimExamined(v)) return false;
    if (v.status === "en_transport_iml" || v.status === "admis_iml") return false;
    const iml = getCriseImlDest(c);
    const u = pickPfUnitForCrise(c);
    if (!u) return false;
    if (typeof resetUnitMissionState === "function") resetUnitMissionState(u);
    const targetPos = targetPosForCriseUnit(c, u) || (Array.isArray(c.pos) ? c.pos.slice() : iml.pos.slice());
    u.mission = {
      id: c.id,
      isCrise: true,
      isCriseEvac: false,
      isCriseDcdEvac: true,
      victimId: v.id,
      victims: c.victims,
      criseId: c.id,
      criseDone: false,
      imlName: iml.n,
      imlPos: iml.pos.slice(),
      slotLabel: `Levée de corps IML · ${v.name}`,
      title: `🚐 Réquisition IML ${c.id} · ${v.name}`,
      fiche: { commune: c.commune, address: c.address, remarks: `Levée de corps IML (${c.id})` }
    };
    u.transportVictimId = v.id;
    u.from = Array.isArray(u.pos) ? u.pos.slice() : iml.pos.slice();
    u.to = targetPos;
    u.phase = "go";
    u.status = 3;
    u.legStart = Date.now();
    const d = (typeof km === "function") ? km(u.from, u.to) : 10;
    u.legDur = Math.max(9000, (typeof etaSec === "function" ? etaSec(d, u, false) : Math.max(15, d * 55)) * 1000);
    if (typeof window !== "undefined" && typeof window.routeHook === "function") window.routeHook(u);
    v.status = "en_transport_iml";
    v.imlName = iml.n;
    v.transportUnitId = u.id;
    if (!Array.isArray(c.engagedUnitIds)) c.engagedUnitIds = [];
    if (!c.engagedUnitIds.includes(u.id)) c.engagedUnitIds.push(u.id);
    addCriseJournal(c, "🕊", `Réquisition judiciaire : ${u.name} engagé pour levée de corps de ${v.name} (DCD) vers ${iml.n}.`);
    addCriseMessage(c, u.name, `🚐 Réquisition Parquet/OPJ reçue : en route vers ${c.siteName} pour levée de corps de ${v.name} et transport vers ${iml.n}.`, { unitId: u.id });
    if (typeof say === "function") say(u, `Réquisition IML : levée de corps ${v.name} ➔ ${iml.n}`);
    if (typeof logEv === "function") logEv(`🚐 ${u.name} réquisitionné pour levée de corps (${v.name} ➔ ${iml.n})`, "ok");
    if (typeof emit === "function") emit();
    return true;
  }
  window.evacuateCriseDcdVictim = evacuateCriseDcdVictim;

  function evacuateAllCriseDcd(criseId){
    const c = findCrise(criseId);
    if (!c || !Array.isArray(c.victims)) return 0;
    const list = c.victims.filter(v => v && v.triage === "DCD" && isVictimExamined(v) && (v.status === "decede" || v.status === "sur_place" || !v.status) && !v.transportUnitId);
    let n = 0;
    list.forEach(v => { if (evacuateCriseDcdVictim(criseId, v.id)) n++; });
    return n;
  }
  window.evacuateAllCriseDcd = evacuateAllCriseDcd;

  function isCriseMedicalOrPmaPresent(c, excludeUnitId){
    if (!c) return false;
    if (c.pmaActive) return true;
    if (typeof G === "undefined" || !Array.isArray(G.units)) return false;
    return G.units.some(x =>
      x && x.id !== excludeUnitId &&
      x.mission && x.mission.isCrise && x.mission.criseId === c.id &&
      x.phase !== "back" &&
      (x.status === 4 || x.phase === "scene" || x.mission.isCrisePmaStandby) &&
      isCrisePmaType(x.t)
    );
  }
  window.isCriseMedicalOrPmaPresent = isCriseMedicalOrPmaPresent;

  function getCriseTransportPromptData(criseId, unitId){
    const c = findCrise(criseId);
    if (!c) return null;
    const pmaPresent = isCriseMedicalOrPmaPresent(c, unitId);
    const pmaUnit = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.find(x => x && x.id !== unitId && x.mission && x.mission.isCrise && x.mission.criseId === c.id && x.phase !== "back" && (x.status === 4 || x.phase === "scene" || x.mission.isCrisePmaStandby) && isCrisePmaType(x.t))
      : null;
    const pmaName = c.pmaUnitName || (pmaUnit ? pmaUnit.name : "PC Médical / SMUR");
    const victims = Array.isArray(c.victims) ? c.victims : [];
    const prioRank = v => v.triage === "UA" ? 0 : (v.triage === "UR" ? 1 : 2);
    const examinedReady = victims
      .filter(v => v && v.triage !== "DCD" && isVictimExamined(v) && (v.status === "sur_place" || !v.status))
      .sort((a, b) => prioRank(a) - prioRank(b));
    // Éviter de proposer la même victime à 2 VSAV qui demandent en même temps leur transport
    const targetedIds = new Set(
      (typeof G !== "undefined" && Array.isArray(G.units) ? G.units : [])
        .filter(x => x && x.id !== unitId && x.mission && x.mission.isCrise && x.mission.criseId === c.id && x.talk && x.talk.expertAction && x.talk.expertAction.victimId != null)
        .map(x => String(x.talk.expertAction.victimId))
    );
    const victim = examinedReady.find(v => !targetedIds.has(String(v.id))) || examinedReady[0] || null;
    let hospChoices = [];
    let preHosp = null;
    if (victim) {
      const pool = criseHospPool(c, victim.pzc);
      hospChoices = pool.map(x => ({ id: x.h.id, n: x.h.n, c: x.h.c, d: x.d, ok: x.ok, full: x.full }));
      const targetDest = victim.hospitalId || victim.dest || "";
      preHosp = hospChoices.find(x => x.id === targetDest) || hospChoices[0] || null;
    }
    return {
      c,
      pmaPresent,
      pmaName,
      victim,
      preHosp,
      hospChoices,
      examinedPendingCount: examinedReady.length,
      totalVictims: victims.length
    };
  }
  window.getCriseTransportPromptData = getCriseTransportPromptData;

  function positionCriseUnitAtPma(unitId){
    if (typeof G === "undefined" || !Array.isArray(G.units)) return false;
    const u = G.units.find(x => x.id === unitId);
    if (!u || !u.mission || !u.mission.isCrise) return false;
    const it = u.mission;
    const c = findCrise(it.criseId);
    if (!c) return false;
    const nowDone = Date.now();
    if (it.slotId) {
      const ph = c.phases && c.phases[it.phaseIdx];
      const sl = ph && ph.slots ? ph.slots.find(s => s.id === it.slotId) : null;
      if (sl && sl.unitId === u.id && sl.state !== "done") sl.state = "done";
    }
    u.smurRelay = true;
    u.medicalized = true;
    it.criseDone = true;
    it.isCrisePmaStandby = true;
    it.isCriseDispositifHold = false;
    u.status = 4;
    u.phase = "scene";
    u.hold = true;
    u.talk = null;
    u.expertStage = "pma_standby";
    u.expertActionLabel = "Relais PMA / SMUR · Prêt pour évacuation";
    u.sceneAt = nowDone;
    u.sceneDur = 0;
    u.reportAt = 0;
    maybeAdvanceCrisePhase(c);
    tickCriseVictimExams(c, nowDone, { noEmit: true });
    addCriseJournal(c, "🚑", `${u.name} positionné au PMA en relais du ${c.pmaUnitName || "SMUR"} — prêt directement pour le transport (aucun nouveau bilan).`);
    addCriseMessage(c, u.name, `🚑 Relais ${c.pmaUnitName || "PMA / SMUR"} : bilan médical déjà réalisé, ${u.name} est prêt au PMA pour évacuation immédiate.`, { unitId: u.id });
    if (typeof say === "function") say(u, `Relais PMA / SMUR · Prêt pour évacuation (${c.id})`);
    if (typeof emit === "function") emit();
    return true;
  }
  window.positionCriseUnitAtPma = positionCriseUnitAtPma;

  function evacuateCriseVictimWithUnit(criseId, vid, unitId, hospId){
    const c = findCrise(criseId);
    if (!c || !Array.isArray(c.victims) || typeof G === "undefined" || !Array.isArray(G.units)) return false;
    const u = G.units.find(x => x.id === unitId);
    if (!u || !u.mission || !u.mission.isCrise || u.mission.criseId !== c.id) return false;
    const prioRank = x => x.triage === "UA" ? 0 : (x.triage === "UR" ? 1 : 2);
    let v = (vid != null) ? c.victims.find(x => String(x.id) === String(vid) && x.triage !== "DCD" && isVictimExamined(x) && (x.status === "sur_place" || !x.status)) : null;
    if (!v) {
      v = c.victims
        .filter(x => x && x.triage !== "DCD" && isVictimExamined(x) && (x.status === "sur_place" || !x.status))
        .sort((a, b) => prioRank(a) - prioRank(b))[0] || null;
    }
    if (!v) return positionCriseUnitAtPma(u.id);
    const targetHospId = hospId || v.hospitalId || v.dest || (criseHospPool(c, v.pzc)[0]?.h?.id) || "";
    const h = Array.isArray(G.hosp) ? G.hosp.find(x => x.id === targetHospId) : null;
    if (!h) return false;
    if (u.mission.slotId && !u.mission.criseDone) {
      const ph = c.phases && c.phases[u.mission.phaseIdx];
      const sl = ph && ph.slots ? ph.slots.find(s => s.id === u.mission.slotId) : null;
      if (sl && sl.unitId === u.id && sl.state !== "done") sl.state = "done";
    }
    u.talk = null;
    u.hold = false;
    u.smurRelay = true;
    u.medicalized = true;
    u.expertStage = "toHosp";
    u.expertActionLabel = `Évacuation ${v.name} ➔ ${h.n}`;
    u.lastHospName = h.n;
    u.sceneDur = 0;
    u.reportAt = 0;
    clearUnitCriseExam(u);
    u.mission = {
      id: c.id,
      isCrise: true,
      isCriseEvac: true,
      victimId: v.id,
      victims: c.victims,
      criseId: c.id,
      criseDone: false,
      title: `🚑 Évacuation ${c.id} · ${v.name}`,
      fiche: { commune: c.commune, address: c.address, remarks: `${c.planCode} (${c.id})` }
    };
    u.transportVictimId = v.id;
    u.hosp = h;
    u.status = 7;
    const hPos = (h.pos || (typeof COMMUNES !== "undefined" && COMMUNES[h.c]) || u.pos || c.pos).slice();
    if (typeof setLeg === "function") setLeg(u, hPos, 7, "toHosp");
    h.load = (h.load || 0) + 1;
    v.dest = h.id;
    v.hospitalId = h.id;
    v.status = "en_transport";
    v.transportUnitId = u.id;
    if (window._expertHospOpen) delete window._expertHospOpen[u.id];
    maybeAdvanceCrisePhase(c);
    tickCriseVictimExams(c, Date.now(), { noEmit: true });
    if (!hasViableVictimsRemaining(c)) releaseCrisePmaStandbyUnits(c);
    addCriseMessage(c, u.name, `🚑 Relais ${c.pmaUnitName || "PMA / SMUR"} : prise en charge directe de ${v.name} (${v.triage}), départ immédiat vers ${h.n} (Statut 7).`, { unitId: u.id });
    if (typeof say === "function") say(u, `Relais PMA · Évacuation ${v.name} ➔ ${h.n} (Statut 7)`);
    if (typeof logEv === "function") logEv(`🚑 ${u.name} (relais PMA/SMUR) évacue ${v.name} (${v.triage}) ➔ ${h.n}`, "ok", "p2");
    if (typeof emit === "function") emit();
    return true;
  }
  window.evacuateCriseVictimWithUnit = evacuateCriseVictimWithUnit;

  function evacuateCriseVictim(criseId, vid){
    const c = findCrise(criseId);
    if (!c || !Array.isArray(c.victims)) return false;
    const med = criseMedicalAccess(c);
    if (!med.canEvacuate) return false;
    const v = c.victims.find(x => String(x.id) === String(vid));
    if (!v || v.triage === "DCD" || !isVictimExamined(v) || v.status === "en_transport" || v.status === "arrive_hopital") return false;
    if (!v.hospitalId) {
      const pool = criseHospPool(c, v.pzc);
      if (pool[0]) { v.dest = pool[0].h.id; v.hospitalId = pool[0].h.id; }
    }
    const h = (typeof G !== "undefined" && Array.isArray(G.hosp)) ? G.hosp.find(x => x.id === v.hospitalId) : null;
    if (!h) return false;
    const u = pickEvacUnitForCrise(c, v);
    if (!u) return false;

    const onThisCrise = !!(u.mission && u.mission.isCrise && u.mission.criseId === c.id && !u.mission.isCriseEvac);
    const alreadyOnScene = onThisCrise && u.phase !== "back" && (u.status === 4 || u.phase === "scene" || u.mission.isCrisePmaStandby);
    const alreadyEnRoute = onThisCrise && (u.phase === "alert" || u.phase === "go" || u.phase === "route");

    if (alreadyOnScene) {
      if (u.mission.slotId && !u.mission.criseDone) {
        const ph = c.phases && c.phases[u.mission.phaseIdx];
        const sl = ph && ph.slots ? ph.slots.find(s => s.id === u.mission.slotId) : null;
        if (sl && sl.unitId === u.id && sl.state !== "done") sl.state = "done";
      }
      if (u.talk && u.talk.criseId === c.id) u.talk = null;
      u.hold = false;
      u.expertStage = null;
      u.sceneDur = 0;
      u.reportAt = 0;
      clearUnitCriseExam(u);
      u.mission = {
        id: c.id,
        isCrise: true,
        isCriseEvac: true,
        victimId: v.id,
        victims: c.victims,
        criseId: c.id,
        criseDone: false,
        title: `🚑 Évacuation ${c.id} · ${v.name}`,
        fiche: { commune: c.commune, address: c.address, remarks: `${c.planCode} (${c.id})` }
      };
      u.transportVictimId = v.id;
      u.hosp = h;
      u.status = 7;
      const hPos = (h.pos || (typeof COMMUNES !== "undefined" && COMMUNES[h.c]) || u.pos || c.pos).slice();
      if (typeof setLeg === "function") setLeg(u, hPos, 7, "toHosp");
      h.load = (h.load || 0) + 1;
      v.status = "en_transport";
      v.transportUnitId = u.id;
      maybeAdvanceCrisePhase(c);
      tickCriseVictimExams(c, Date.now(), { noEmit: true });
      if (!hasViableVictimsRemaining(c)) releaseCrisePmaStandbyUnits(c);
      addCriseMessage(c, u.name, `🚑 Prise en charge directe au PMA de ${v.name} (${v.triage}), départ immédiat vers ${h.n} (Statut 7).`, { unitId: u.id });
      if (typeof say === "function") say(u, `Évacuation ${v.name} ➔ ${h.n} (Statut 7)`);
      if (typeof logEv === "function") logEv(`🚑 ${u.name} (sur place) évacue ${v.name} (${v.triage}) ➔ ${h.n}`, "ok", "p2");
      if (typeof emit === "function") emit();
      return true;
    }

    if (alreadyEnRoute) {
      u.mission.isCriseEvacQueued = true;
      u.mission.queuedVictimId = v.id;
      u.mission.title = `🚑 Évacuation ${c.id} · ${v.name}`;
      u.transportVictimId = v.id;
      v.status = "en_transport";
      v.transportUnitId = u.id;
      if (!hasViableVictimsRemaining(c)) releaseCrisePmaStandbyUnits(c);
      addCriseMessage(c, u.name, `🚑 En route vers ${c.id} : affecté à l'évacuation de ${v.name} (${v.triage}) ➔ ${h.n} dès l'arrivée au PMA.`, { unitId: u.id });
      if (typeof logEv === "function") logEv(`🚑 ${u.name} (en route) affecté à ${v.name} (${v.triage}) ➔ ${h.n}`, "ok", "p2");
      if (typeof emit === "function") emit();
      return true;
    }

    if (typeof resetUnitMissionState === "function") resetUnitMissionState(u);
    const targetPos = targetPosForCriseUnit(c, u) || (Array.isArray(c.pos) ? c.pos.slice() : [49.1829, -0.3707]);
    u.mission = {
      id: c.id,
      isCrise: true,
      isCriseEvac: true,
      victimId: v.id,
      victims: c.victims,
      criseId: c.id,
      criseDone: false,
      title: `🚑 Évacuation ${c.id} · ${v.name}`,
      fiche: { commune: c.commune, address: c.address, remarks: `${c.planCode} (${c.id})` }
    };
    u.transportVictimId = v.id;
    u.from = Array.isArray(u.pos) ? u.pos.slice() : targetPos.slice();
    u.to = targetPos.slice();
    u.phase = "alert";
    u.status = "A";
    u.alertDur = 4000;
    u.alertUntil = Date.now() + u.alertDur;
    u.legStart = u.alertUntil;
    const d = (typeof km === "function") ? km(u.from, u.to) : 4;
    u.legDur = Math.max(8000, (typeof etaSec === "function" ? etaSec(d, u, true) : 12) * 1000);
    u.shownStatus = undefined;
    u._lastStatus = "A";
    u._engagedAt = Date.now();
    if (typeof window !== "undefined" && typeof window.routeHook === "function") window.routeHook(u);

    v.status = "en_transport";
    v.transportUnitId = u.id;
    if (!hasViableVictimsRemaining(c)) releaseCrisePmaStandbyUnits(c);
    addCriseMessage(c, u.name, `🚑 Engagé pour évacuer ${v.name} (${v.triage}) vers ${h.n}.`, { unitId: u.id });
    if (typeof logEv === "function") logEv(`🚑 ${u.name} déclenché sur ${c.id} pour évacuer ${v.name} (${v.triage}) ➔ ${h.n}`, "ok", "p2");
    if (typeof emit === "function") emit();
    return true;
  }
  window.evacuateCriseVictim = evacuateCriseVictim;

  function evacuateOrientedCriseVictims(criseId){
    const c = findCrise(criseId);
    if (!c || !Array.isArray(c.victims)) return 0;
    const med = criseMedicalAccess(c);
    if (!med.canEvacuate) return 0;
    const ready = c.victims.filter(v => isVictimExamined(v) && v.triage !== "DCD" && v.hospitalId && (v.status === "sur_place" || !v.status));
    let launched = 0;
    ready.forEach(v => {
      if (evacuateCriseVictim(c.id, v.id)) launched++;
    });
    if (launched > 0) addCriseJournal(c, "🚑", `${launched} vecteur(s) engagé(s) pour l'évacuation des victimes orientées.`);
    return launched;
  }
  window.evacuateOrientedCriseVictims = evacuateOrientedCriseVictims;

  function onCriseEvacArriveHosp(u, now){
    if (!u || !u.mission || (!u.mission.isCriseEvac && !u.mission.isCriseDcdEvac)) return;
    const c = findCrise(u.mission.criseId);
    if (!c || !Array.isArray(c.victims)) return;
    const v = c.victims.find(x => x.id === (u.transportVictimId || u.mission.victimId));
    if (u.mission.isCriseDcdEvac) {
      const imlName = u.mission.imlName || (v && v.imlName) || "IML / Chambre mortuaire";
      if (v) {
        v.status = "admis_iml";
        addCriseMessage(c, u.name, `🏛️ ${v.name} (DCD) pris en charge à ${imlName}.`, { unitId: u.id });
        addCriseJournal(c, "🕊", `Corps de ${v.name} déposé à ${imlName} (${u.name}).`);
        if (typeof logEv === "function") logEv(`🕊 ${v.name} (${c.id}) remis à ${imlName}`, "ok");
      }
      u.mission.criseDone = true;
      return;
    }
    if (v) {
      v.status = "arrive_hopital";
      const h = (typeof G !== "undefined" && Array.isArray(G.hosp)) ? G.hosp.find(x => x.id === v.hospitalId) : null;
      const hName = h ? h.n : "Hôpital d'accueil";
      if (h && typeof admitPatientToHospitalRmed === "function") {
        admitPatientToHospitalRmed(h, { id: c.id, fiche: { kw: c.key, pzc: v.pzc, remarks: c.title }, truth: { l: c.title } }, v);
      }
      addCriseMessage(c, u.name, `🏥 ${v.name} (${v.triage}) admis à ${hName} (Statut 8).`, { unitId: u.id });
      addCriseJournal(c, "🏥", `${v.name} évacué et admis à ${hName} (${u.name}).`);
      if (typeof logEv === "function") logEv(`🏥 ${v.name} (${c.id}) admis à ${hName}`, "ok");
    }
    u.mission.criseDone = true;
    if (!hasViableVictimsRemaining(c)) releaseCrisePmaStandbyUnits(c);
  }
  window.onCriseEvacArriveHosp = onCriseEvacArriveHosp;

  function maybeTriggerPlanBlancThreshold(c, reporterUnit){
    if (!c || c.stage !== "active" || !Array.isArray(c.victims)) return false;
    if (c.victims.length < CRISE_PLAN_BLANC_THRESHOLD) return false;
    if (!c.planBlancRequired) {
      c.planBlancRequired = true;
      addCriseJournal(c, "🏥", `Seuil Plan Blanc atteint : ${c.victims.length} victimes désormais recensées (seuil ${CRISE_PLAN_BLANC_THRESHOLD}). Activation du Plan Blanc demandée par la Cellule de Crise.`);
      addCriseMessage(c, "CELLULE DE CRISE · ARS", `⚠️ Bilan réévalué : ${c.victims.length} victimes recensées (≥ ${CRISE_PLAN_BLANC_THRESHOLD}). Merci d'activer le Plan Blanc sur les hôpitaux à proximité et de préparer l'orientation des blessés.`, { role: "cod" });
    }
    if (!c.planBlancActive && !c.planBlancRequested) {
      let reqU = reporterUnit;
      if (!reqU || !reqU.mission || reqU.mission.criseId !== c.id || reqU.phase === "back") {
        const units = criseUnitsFor(c).filter(u =>
          u.mission && !u.mission.isCriseEvac && !u.mission.isCriseInv &&
          u.phase !== "back" && (u.status === 4 || u.phase === "scene" || u.mission.isCrisePmaStandby || u.mission.isCriseDispositifHold)
        );
        reqU = units.find(u => ["PCM", "VLDSM", "SMUR", "UMH", "HELISMUR", "VSAV", "VPC"].includes(u.t)) || units[0] || null;
      }
      if (reqU) {
        c.planBlancRequested = true;
        const pbTxt = `🚨 ${reqU.name} pour CTA / COD (${c.id}) : le bilan atteint le seuil de ${CRISE_PLAN_BLANC_THRESHOLD} victimes (${c.victims.length} victimes recensées) ! Les urgences locales vont saturer : demandons l'ACTIVATION DU PLAN BLANC sur les hôpitaux à proximité !`;
        addCriseMessage(c, `${reqU.name} · ALERTE PLAN BLANC`, pbTxt, { unitId: reqU.id });
        // Ne jamais écraser un ordre expertAction en attente sur l'engin (éviter tout deadlock en Mode Expert)
        const talkHost = (reqU.talk && reqU.talk.expertAction)
          ? (criseUnitsFor(c).find(x => x && x.phase !== "back" && (!x.talk || !x.talk.expertAction)) || null)
          : reqU;
        if (talkHost) {
          talkHost.talk = {
            text: pbTxt,
            isPlanBlancRequest: true,
            criseId: c.id,
            ask: null,
            at: Date.now()
          };
        }
        if (typeof logEv === "function") logEv(`🏥 ${reqU.name} demande l'activation du Plan Blanc sur ${c.id} (${c.victims.length} victimes)`, "warn", "p1");
      }
    }
    return true;
  }

  function discoverNextCriseVictims(cOrId, maxCount, opts){
    const c = (typeof cOrId === "string") ? findCrise(cOrId) : cOrId;
    if (!c || !Array.isArray(c.victims)) return [];
    const disc = ensureCriseDiscovery(c);
    if (!disc || !disc.pending.length) {
      if (disc) disc.done = true;
      return [];
    }
    const o = opts || {};
    const now = o.now || Date.now();
    const count = Math.max(1, Math.min(disc.pending.length, Number(maxCount) || 1));
    const batch = disc.pending.splice(0, count);
    batch.forEach(v => ensureVictimExamState(v, false));
    c.victims.push(...batch);
    disc.wave = (disc.wave || 1) + 1;
    disc.lastWaveAt = now;
    disc.done = disc.pending.length === 0;
    disc.nextAt = disc.done ? 0 : (now + discoveryWaveIntervalMs(c));

    const medAcc = criseMedicalAccess(c);
    const byTxt = o.by ? ` (${o.by})` : "";
    const reasonTxt = o.reason ? ` — ${o.reason}` : "";
    let detailTxt = "";
    if (medAcc.canSeeTriage && batch.every(isVictimExamined)) {
      const bUa = batch.filter(v => v.triage === "UA").length;
      const bUr = batch.filter(v => v.triage === "UR").length;
      const bEu = batch.filter(v => v.triage === "EU").length;
      const bDcd = batch.filter(v => v.triage === "DCD").length;
      const parts = [];
      if (bUa) parts.push(`${bUa} UA`);
      if (bUr) parts.push(`${bUr} UR`);
      if (bEu) parts.push(`${bEu} impl.`);
      if (bDcd) parts.push(`${bDcd} DCD`);
      detailTxt = parts.length ? ` (${parts.join(", ")})` : "";
    } else if (medAcc.pmaOnScene) {
      detailTxt = " (à examiner au PMA avant orientation)";
    }
    const nNew = batch.length;
    const totalNow = c.victims.length;
    const provMark = disc.done ? "bilan consolidé" : "reconnaissance en cours";
    addCriseJournal(c, "🔍", `+${nNew} nouvelle(s) victime(s) découverte(s)${detailTxt}${byTxt}${reasonTxt} · Bilan : ${totalNow} recensée(s) (${provMark}).`);
    addCriseMessage(c, o.by || "COS · RECONNAISSANCE", `🔍 Découverte progressive${reasonTxt} : +${nNew} victime(s)${detailTxt}. Total recensé sur zone : ${totalNow}${disc.done ? " (bilan consolidé)." : " (recherches toujours en cours)."}`, { unitId: o.unitId || null });
    if (disc.done && typeof logEv === "function" && !o.silentLog) {
      logEv(`🔍 ${c.id} · Bilan consolidé : ${totalNow} victimes recensées au total sur zone.`, "warn");
    } else if (typeof logEv === "function" && !o.silentLog) {
      logEv(`🔍 ${c.id} · +${nNew} victime(s) découverte(s) (${totalNow} recensées à ce stade)`, "mut");
    }
    maybeTriggerPlanBlancThreshold(c, o.reporterUnit || null);
    if (c.stage === "active") {
      tickCriseVictimRescues(c, now, { noEmit: true });
      tickCriseVictimExams(c, now, { noEmit: true });
      if (!hasViableVictimsRemaining(c)) releaseCrisePmaStandbyUnits(c);
    }
    c.updatedAt = Date.now();
    if (!o.noEmit && typeof emit === "function") emit();
    return batch;
  }
  window.discoverNextCriseVictims = discoverNextCriseVictims;

  function revealAllCriseVictims(cOrId, opts){
    const c = (typeof cOrId === "string") ? findCrise(cOrId) : cOrId;
    if (!c) return [];
    const disc = ensureCriseDiscovery(c);
    if (!disc || !disc.pending.length) return [];
    return discoverNextCriseVictims(c, disc.pending.length, Object.assign({ reason: "bouclage complet du périmètre" }, opts || {}));
  }
  window.revealAllCriseVictims = revealAllCriseVictims;

  function spawnCrise(scenId, opts){
    ensureCriseStore();
    opts = opts || {};
    const allKeys = Object.keys(CRISE_SCENARIOS);
    const coastalNow = isCoastalDeptForCrise();
    const eligibleKeys = coastalNow ? allKeys : allKeys.filter(k => !CRISE_SCENARIOS[k].coastalOnly);
    const keys = eligibleKeys.length ? eligibleKeys : allKeys;
    const chosenId = (scenId && CRISE_SCENARIOS[scenId]) ? scenId : pick(keys);
    const tpl = CRISE_SCENARIOS[chosenId];
    const loc = resolveCriseLocation(tpl.locKind);
    const now = Date.now();
    const id = "COD-" + pad3(G.nextCriseId++);

    const phases = tpl.phases.map((p, idx) => ({
      id: p.id,
      title: p.title,
      order: p.order,
      sec: p.sec,
      escortLeg: Array.isArray(p.escortLeg) ? p.escortLeg.slice() : null,
      status: idx === 0 ? "active" : "pending",
      slots: p.slots.map(s => ({
        id: s.id,
        label: s.label,
        accept: s.accept.slice(),
        unitId: null,
        unitName: null,
        state: "pending"
      }))
    }));

    const di = deptInfo();
    const allVictims = buildCriseVictims(tpl, typeof opts.victimsCount === "number" ? opts.victimsCount : undefined);
    const initCount = allVictims.length === 0
      ? 0
      : (allVictims.length >= 50 ? 3 : Math.min(2, Math.max(1, Math.floor(allVictims.length / 8))));
    const victims = allVictims.slice(0, initCount);
    const pendingVictims = allVictims.slice(initCount);
    const needsPlanBlanc = victims.length >= CRISE_PLAN_BLANC_THRESHOLD;
    const c = {
      id,
      scenId: tpl.id,
      title: tpl.title,
      planCode: tpl.planCode,
      severity: tpl.severity,
      severityLabel: tpl.severityLabel,
      icon: tpl.icon,
      isMaritime: !!tpl.isMaritime,
      mediaImg: CRISE_MEDIA_MAP[tpl.id] || "",
      mediaVideo: CRISE_VIDEO_MAP[tpl.id] || "",
      mediaFx: tpl.mediaFx || "smoke_fire",
      authority: `${tpl.isMaritime ? "Préfet Maritime & " : ""}Préfet ${di.code === "14" ? "du Calvados" : "(" + di.nom + ")"} · COD`,
      stage: "active",
      phaseIdx: 0,
      born: now,
      updatedAt: now,
      closedAt: 0,
      acknowledged: false,
      commune: loc.commune,
      siteName: loc.siteName,
      address: loc.address,
      pos: loc.pos.slice(),
      shorePos: Array.isArray(loc.shorePos) ? loc.shorePos.slice() : null,
      shoreName: loc.shoreName || "",
      isEscort: !!tpl.isEscort,
      routePoints: Array.isArray(loc.routePoints) ? loc.routePoints.map(wp => Object.assign({}, wp, { pos: wp.pos.slice() })) : null,
      convoyPos: (tpl.isEscort && Array.isArray(loc.routePoints)) ? loc.routePoints[0].pos.slice() : null,
      convoyStart: 0,
      convoyDur: 0,
      convoyLegIdx: 0,
      convoyStarted: false,
      phases,
      victims,
      victimDiscovery: {
        pending: pendingVictims,
        totalCount: allVictims.length,
        initialCount: victims.length,
        wave: victims.length > 0 ? 1 : 0,
        nextAt: pendingVictims.length ? (now + discoveryWaveIntervalMs()) : 0,
        lastWaveAt: now,
        done: pendingVictims.length === 0
      },
      pmaActive: false,
      pmaUnitName: "",
      crisePropUnits: {},
      removedPropSlotIds: [],
      planBlancRequired: needsPlanBlanc,
      planBlancActive: false,
      planBlancRequested: false,
      planBlancHospIds: [],
      journal: [],
      messages: [],
      engagedUnitIds: [],
      investigation: buildInitialCriseInvestigation(tpl),
      rewarded: false,
      scoreAwarded: 0,
      baseScore: tpl.baseScore,
      baseXp: tpl.baseXp
    };

    addCriseJournal(c, "🏛️", `Arrêté préfectoral (${opts.manual ? "Activation COD" : "Déclenchement Préfet"}) : ${tpl.planCode} activé — ${loc.siteName}.`);
    addCriseJournal(c, "📢", phases[0].order);
    if (pendingVictims.length > 0) {
      addCriseJournal(c, "🔍", `Premier bilan provisoire : ${victims.length} victime(s) signalée(s) — reconnaissance et découverte progressive des autres victimes en cours.`);
    }
    if (needsPlanBlanc) {
      addCriseJournal(c, "🏥", `Alerte victimes en masse : ${victims.length} victimes dénombrées (≥ ${CRISE_PLAN_BLANC_THRESHOLD}). Activation du Plan Blanc demandée par la Cellule de Crise.`);
    }

    addCriseMessage(c, `PRÉFET · COD ${di.code}`, `🚨 [${c.planCode}] ${c.title} à ${c.commune} (${c.siteName}). ${tpl.brief}`, { role: "cod" });
    addCriseMessage(c, "PRÉFET · COD ORDRE 1", phases[0].order, { role: "cod" });
    if (needsPlanBlanc) {
      addCriseMessage(c, "CELLULE DE CRISE · ARS", `⚠️ Bilan préliminaire : ${victims.length} victimes (≥ ${CRISE_PLAN_BLANC_THRESHOLD}). Merci d'activer le Plan Blanc sur les hôpitaux à proximité et de préparer l'orientation des blessés.`, { role: "cod" });
    }

    G.crises.unshift(c);
    G.lastCriseSpawnAt = now;

    if (typeof logEv === "function") {
      logEv(`🏛️ PRÉFET · Cellule de Crise COD activée (${c.id}) : ${tpl.title} à ${loc.commune}${victims.length ? ` (${victims.length} victimes signalées${pendingVictims.length ? ", bilan provisoire" : ""})` : ""}.`, "warn", "p1");
    }
    if (typeof G !== "undefined" && Array.isArray(G.radio)) {
      G.radio.unshift({
        t: stamp(),
        id: c.id,
        unit: "PRÉFECTURE · COD " + di.code,
        u: "PRÉFECTURE · COD " + di.code,
        text: `${tpl.icon} [${c.planCode}] ${tpl.title} — ${loc.siteName}${victims.length ? ` · ${victims.length} victimes signalées${pendingVictims.length ? " (provisoire)" : ""}` : ""}.`,
        msg: `${tpl.icon} [${c.planCode}] ${tpl.title} — ${loc.siteName}.`,
        dir: "in"
      });
      if (G.radio.length > 250) G.radio.length = 250;
    }

    // Sélectionner automatiquement la fiche catastrophe si aucune fiche n'est ouverte
    if (typeof window !== "undefined" && typeof window.onCriseSpawnedSelect === "function") {
      window.onCriseSpawnedSelect(c.id);
    }
    if (!opts.silentModal && typeof openCriseAlertModal === "function") {
      openCriseAlertModal(c);
    }
    if (typeof emit === "function") emit();
    return c;
  }
  window.spawnCrise = spawnCrise;

  // Catégories larges de repli pour ne jamais bloquer un joueur dans un petit département
  function fallbackCategoryForTypes(accept){
    const s = new Set(accept);
    if (["POLMAR", "BATEAU_POMPE", "SNSM", "BLS", "VSM", "GMAR", "BFL"].some(x => s.has(x))) {
      return u => ["POLMAR", "BATEAU_POMPE", "SNSM", "BLS", "VSM", "GMAR", "BFL", "SAV", "DRAGON", "HELISMUR", "HELIGEND"].includes(u.t);
    }
    if (["GIGN","RAID","DEMIN","CYNOFDO","POLICE","GEND","PM","MOTO","MOTOPN","VRI","PSIG","VLTP","OPJ","MOBILAB","VBMO","VMO","ELE","TPI","NEGO"].some(x => s.has(x))) {
      return u => ["POLICE","GEND","PM","GMAR","BFL","MOTO","MOTOPN","PSIG","VRI","VLTP","OPJ","GIGN","RAID","DEMIN","CYNOFDO","MOBILAB","VBMO","VMO","ELE","TPI","NEGO"].includes(u.t);
    }
    if (["SMUR","UMH","HELISMUR","VSM","PCM","VLDSM","CUMP","VSAV","VSAVHR","AMB","ASSU","AR","VSL"].some(x => s.has(x))) {
      return u => ["VSAV","VSAVHR","AMB","ASSU","AR","VSL","SMUR","UMH","HELISMUR","VSM","PCM","VLDSM","CUMP"].includes(u.t);
    }
    if (["DIRNO","DIR","DENEIG","SALEUSE","BALAY","HYDROC","VDEP","ENEDIS","NACELLE","GAZ","EAU","DEP"].some(x => s.has(x))) {
      return u => ["DIRNO","DIR","DENEIG","SALEUSE","BALAY","HYDROC","VDEP","ENEDIS","NACELLE","GAZ","EAU","DEP","VTU","VTUBAL","POLMAR"].includes(u.t);
    }
    return u => ["FPT","FPTSR","FPTSR_RR","FPTL","VSR","CCF","CCFS","FMOGP","CCI","CDHR","EPA","VTU","VTUBAL","SAV","VL","VPC","DRAGON","BATEAU_POMPE","SNSM","BLS"].includes(u.t);
  }

  function unitIsIdle(u){
    if (!u) return false;
    if (u.mission && (u.mission.isCrisePmaStandby || u.mission.isCriseDispositifHold)) return false;
    if (u.mission && !u.mission.closed && !(u.mission.isEnquete && u.mission.enqDone) && !(u.mission.isCrise && u.mission.criseDone)) return false;
    return u.status === 2 || u.status === 1;
  }

  function findCandidatesForCriseSlot(c, slot, limit){
    if (typeof G === "undefined" || !Array.isArray(G.units)) return [];
    const target = currentTargetPos(c);
    const accept = Array.isArray(slot.accept) ? slot.accept : [];
    const acceptIdx = t => {
      const i = accept.indexOf(t);
      return i >= 0 ? i : 99;
    };
    const dist = u => (typeof km === "function" && Array.isArray(u.pos)) ? km(u.pos, target) : 0;
    const canReach = u => (typeof canMaritimeUnitReach !== "function" || canMaritimeUnitReach(u, c, target).ok);

    let pool = G.units.filter(u => unitIsIdle(u) && !u.renfort && accept.includes(u.t) && canReach(u));
    pool.sort((a, b) => (acceptIdx(a.t) - acceptIdx(b.t)) || (dist(a) - dist(b)));

    const renforts = G.units.filter(u => unitIsIdle(u) && u.renfort && accept.includes(u.t) && canReach(u));
    renforts.sort((a, b) => (acceptIdx(a.t) - acceptIdx(b.t)) || (dist(a) - dist(b)));

    let res = pool.concat(renforts);
    if (!res.length) {
      const catFn = fallbackCategoryForTypes(accept);
      res = G.units.filter(u => unitIsIdle(u) && catFn(u) && canReach(u))
        .sort((a, b) => (!!a.renfort - !!b.renfort) || (dist(a) - dist(b)));
    }
    if (!res.length) {
      const allowMed = slotAcceptsMedicalOrTransport(slot);
      const basePool = allowMed
        ? G.units.filter(u => unitIsIdle(u) && canReach(u))
        : G.units.filter(u => unitIsIdle(u) && !CRISE_PHASE2_MED_TYPES.includes(u.t) && canReach(u));
      res = basePool.sort((a, b) => (!!a.renfort - !!b.renfort) || (dist(a) - dist(b)));
    }
    return limit ? res.slice(0, limit) : res;
  }
  window.findCandidatesForCriseSlot = findCandidatesForCriseSlot;

  function assignCriseUnitLeg(u, c, missionObj, targetPos){
    if (u.mission && u.mission.isCrise && !u.mission.criseDone) {
      onCriseUnitCanceled(u);
    }
    const fromReturn = u.phase === "back";
    if (typeof resetUnitMissionState === "function") resetUnitMissionState(u);

    u.mission = missionObj;
    u.from = Array.isArray(u.pos) ? u.pos.slice() : targetPos.slice();
    u.to = targetPos.slice();
    u.phase = "alert";
    u.status = "A";
    const alertSec = fromReturn ? 6 : (typeof getAlertDelaySec === "function" ? Math.min(20, getAlertDelaySec(u)) : 10);
    u.alertDur = alertSec * 1000;
    u.alertUntil = Date.now() + u.alertDur;
    u.legStart = u.alertUntil;
    const d = (typeof km === "function") ? km(u.from, u.to) : 5;
    u.legDur = Math.max(10000, (typeof etaSec === "function" ? etaSec(d, u, true) : Math.max(12, d * 40)) * 1000);
    u.shownStatus = undefined;
    u._lastStatus = "A";
    u._engagedAt = Date.now();
    if (typeof window !== "undefined" && typeof window.routeHook === "function") window.routeHook(u);
    c.acknowledged = true;
    if (!Array.isArray(c.engagedUnitIds)) c.engagedUnitIds = [];
    if (!c.engagedUnitIds.includes(u.id)) c.engagedUnitIds.push(u.id);
    return d;
  }

  function dispatchCriseSlot(criseId, slotId, unitId){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return false;
    const ph = currentPhase(c);
    if (!ph) return false;
    const slot = (ph.slots || []).find(s => s.id === slotId);
    if (!slot || slot.state === "done") return false;

    const u = unitId ? G.units.find(x => x.id == unitId) : findCandidatesForCriseSlot(c, slot, 1)[0];
    if (!u || !unitIsIdle(u)) return false;

    const targetPos = targetPosForCriseUnit(c, u);
    const d = assignCriseUnitLeg(u, c, {
      id: c.id,
      isCrise: true,
      criseId: c.id,
      phaseIdx: c.phaseIdx,
      slotId: slot.id,
      slotLabel: slot.label,
      criseDone: false,
      title: `${c.icon} ${c.title} · ${slot.label}`,
      fiche: {
        commune: c.commune,
        address: c.address,
        remarks: `${c.planCode} (${c.id})`
      }
    }, targetPos);

    slot.unitId = u.id;
    slot.unitName = u.name;
    slot.state = "enroute";

    addCriseJournal(c, "🚨", `COD : ${u.name}${u.renfort ? " (Renfort hors-dépt)" : ""} mobilisé sur « ${slot.label} » (${Math.round(d)} km).`);
    addCriseMessage(c, `CTA ➔ ${u.name}`, `Ordre COD (${c.id}) : « ${slot.label} », départ immédiat vers ${c.siteName}.`, { dir: "out", role: "cta", unitId: u.id });
    addCriseMessage(c, u.name, `Reçu CTA / COD, ${u.name} engagé en route (${Math.round(d)} km).`, { unitId: u.id });
    if (typeof say === "function") say(u, `Ordre préfectoral COD (${c.id}) reçu · départ vers ${c.commune}`);
    if (typeof logEv === "function") logEv(`🏛️ ${u.name} engagé sur Cellule de Crise ${c.id} (${slot.label})`, "ok", "p1");
    if (typeof emit === "function") emit();
    return true;
  }
  window.dispatchCriseSlot = dispatchCriseSlot;

  function dispatchCrisePhaseAuto(criseId){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return 0;
    const ph = currentPhase(c);
    if (!ph) return 0;
    let count = 0;
    (ph.slots || []).forEach(slot => {
      if (slot.state === "pending") {
        if (dispatchCriseSlot(criseId, slot.id, null)) count++;
      }
    });
    return count;
  }
  window.dispatchCrisePhaseAuto = dispatchCrisePhaseAuto;

  function proposeCrise(criseIdOrObj){
    const c = typeof criseIdOrObj === "string" ? findCrise(criseIdOrObj) : criseIdOrObj;
    if (!c || c.stage !== "active") return [];
    const ph = currentPhase(c);
    if (!ph || !Array.isArray(ph.slots)) return [];
    c.crisePropUnits = (c.crisePropUnits && typeof c.crisePropUnits === "object") ? c.crisePropUnits : {};
    c.removedPropSlotIds = Array.isArray(c.removedPropSlotIds) ? c.removedPropSlotIds : [];
    const removedSet = new Set(c.removedPropSlotIds);
    const usedIds = new Set();
    const p = currentTargetPos(c);
    const dist = u => (typeof km === "function" && Array.isArray(u.pos)) ? Math.round(km(u.pos, p)) : 0;

    // Préserver les choix déjà personnalisés qui restent disponibles
    const out = [];
    ph.slots.forEach(slot => {
      if (slot.state !== "pending" || removedSet.has(slot.id)) return;
      let chosen = null;
      const prevId = c.crisePropUnits[slot.id];
      if (prevId != null && typeof G !== "undefined" && Array.isArray(G.units)) {
        const uPrev = G.units.find(x => String(x.id) === String(prevId));
        if (uPrev && unitIsIdle(uPrev) && !usedIds.has(uPrev.id)) chosen = uPrev;
      }
      if (!chosen) {
        const cands = findCandidatesForCriseSlot(c, slot, 32);
        chosen = cands.find(u => !usedIds.has(u.id)) || cands[0] || null;
      }
      if (chosen) {
        usedIds.add(chosen.id);
        c.crisePropUnits[slot.id] = chosen.id;
        out.push({ slot, unit: chosen, dist: dist(chosen) });
      }
    });
    return out;
  }
  window.proposeCrise = proposeCrise;

  function swapCriseProp(criseId, slotId){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return false;
    const ph = currentPhase(c);
    const slot = ph && Array.isArray(ph.slots) ? ph.slots.find(s => s.id === slotId) : null;
    if (!slot || slot.state !== "pending") return false;
    c.crisePropUnits = (c.crisePropUnits && typeof c.crisePropUnits === "object") ? c.crisePropUnits : {};
    const curId = c.crisePropUnits[slotId];
    const otherUsed = new Set();
    Object.keys(c.crisePropUnits).forEach(k => {
      if (k !== slotId && c.crisePropUnits[k] != null) otherUsed.add(String(c.crisePropUnits[k]));
    });
    const cands = findCandidatesForCriseSlot(c, slot, 32).filter(u => !otherUsed.has(String(u.id)));
    if (!cands.length) return false;
    const idx = cands.findIndex(u => String(u.id) === String(curId));
    const next = cands[(idx + 1) % cands.length];
    c.crisePropUnits[slotId] = next.id;
    if (typeof emit === "function") emit();
    return true;
  }
  window.swapCriseProp = swapCriseProp;

  function removeCriseProp(criseId, slotId){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return false;
    c.removedPropSlotIds = Array.isArray(c.removedPropSlotIds) ? c.removedPropSlotIds : [];
    if (!c.removedPropSlotIds.includes(slotId)) c.removedPropSlotIds.push(slotId);
    if (c.crisePropUnits) delete c.crisePropUnits[slotId];
    if (typeof emit === "function") emit();
    return true;
  }
  window.removeCriseProp = removeCriseProp;

  function resetCriseProp(criseId){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return false;
    c.removedPropSlotIds = [];
    c.crisePropUnits = {};
    proposeCrise(c);
    if (typeof emit === "function") emit();
    return true;
  }
  window.resetCriseProp = resetCriseProp;

  function dispatchCriseProposed(criseId){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return 0;
    const list = proposeCrise(c);
    let count = 0;
    list.forEach(item => {
      if (item && item.slot && item.unit && dispatchCriseSlot(c.id, item.slot.id, item.unit.id)) {
        count++;
      }
    });
    return count;
  }
  window.dispatchCriseProposed = dispatchCriseProposed;

  function dispatchUnitToCrise(criseId, unitId){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return false;
    const u = (typeof G !== "undefined" && Array.isArray(G.units)) ? G.units.find(x => String(x.id) === String(unitId)) : null;
    if (!u || !unitIsIdle(u)) return false;

    const ph = currentPhase(c);
    if (ph && Array.isArray(ph.slots)) {
      const exactSlot = ph.slots.find(s => s.state === "pending" && Array.isArray(s.accept) && s.accept.includes(u.t));
      if (exactSlot) return dispatchCriseSlot(c.id, exactSlot.id, u.id);
    }

    const targetPos = targetPosForCriseUnit(c, u);
    const d = assignCriseUnitLeg(u, c, {
      id: c.id,
      isCrise: true,
      criseId: c.id,
      phaseIdx: c.phaseIdx,
      slotId: null,
      slotLabel: `Renfort COD (${u.t})`,
      criseDone: false,
      title: `${c.icon} ${c.title} · Renfort ${u.name}`,
      fiche: { commune: c.commune, address: c.address, remarks: `${c.planCode} (${c.id})` }
    }, targetPos);

    addCriseJournal(c, "🚒", `Renfort libre COD : ${u.name} [${u.t}] engagé vers ${c.commune} (${Math.round(d)} km).`);
    addCriseMessage(c, `CTA ➔ ${u.name}`, `Ordre renfort COD (${c.id}) : ralliement immédiat sur ${c.siteName}.`, { dir: "out", role: "cta", unitId: u.id });
    addCriseMessage(c, u.name, `Reçu CTA / COD, renfort ${u.name} en route (${Math.round(d)} km).`, { unitId: u.id });
    if (typeof say === "function") say(u, `Renfort COD (${c.id}) · départ vers ${c.commune}`);
    if (typeof logEv === "function") logEv(`🏛️ ${u.name} engagé en renfort COD sur ${c.id}`, "ok", "p1");
    if (typeof emit === "function") emit();
    return true;
  }
  window.dispatchUnitToCrise = dispatchUnitToCrise;

  function dispatchCriseQuickType(criseId, kind){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active" || typeof G === "undefined" || !Array.isArray(G.units)) return false;
    const types = kind === "pma" ? CRISE_PMA_TYPES : CRISE_TRANSPORT_TYPES;
    const p = currentTargetPos(c);
    const dist = u => (typeof km === "function" && Array.isArray(u.pos)) ? km(u.pos, p) : 0;
    const rank = t => {
      const i = types.indexOf(t);
      return i >= 0 ? i : 99;
    };
    const cand = G.units
      .filter(u => unitIsIdle(u) && types.includes(u.t))
      .sort((a, b) => (!!a.renfort - !!b.renfort) || (rank(a.t) - rank(b.t)) || (dist(a) - dist(b)))[0];
    if (!cand) return false;
    return dispatchUnitToCrise(c.id, cand.id);
  }
  window.dispatchCriseQuickType = dispatchCriseQuickType;

  const CRISE_INV_TYPES = ["GMAR", "OPJ", "MOBILAB", "BFL", "GEND", "POLICE", "PM", "PSIG", "CYNOFDO", "MOTO", "MOTOPN", "VRI", "VLTP"];
  function findCriseInvCandidates(c, limit){
    if (!c || typeof G === "undefined" || !Array.isArray(G.units)) return [];
    const p = Array.isArray(c.pos) ? c.pos : currentTargetPos(c);
    const dist = u => (typeof km === "function" && Array.isArray(u.pos)) ? km(u.pos, p) : 0;
    const isMar = !!(c && c.isMaritime);
    const rank = t => {
      if (!isMar && (t === "GMAR" || t === "BFL")) return 98;
      const i = CRISE_INV_TYPES.indexOf(t);
      return i >= 0 ? i : 99;
    };
    const list = G.units
      .filter(u => unitIsIdle(u) && CRISE_INV_TYPES.includes(u.t) && (isMar || (u.t !== "GMAR" && u.t !== "BFL")))
      .sort((a, b) => (!!a.renfort - !!b.renfort) || (rank(a.t) - rank(b.t)) || (dist(a) - dist(b)));
    return limit ? list.slice(0, limit) : list;
  }
  window.findCriseInvCandidates = findCriseInvCandidates;

  function resolveCriseInvestigation(c, opts){
    if (!c) return null;
    opts = opts || {};
    const inv = ensureCriseInvestigation(c);
    if (!inv || !inv.eligible) return null;
    if (["concluded_natural", "concluded_accidental", "suspect_detected"].includes(inv.status)) return inv;

    const prof = CRISE_ORIGIN_PROFILES[c.scenId] || {
      suspectChance: 0.4,
      enqKwId: "degradations",
      service: "POLICE",
      professionHint: null,
      suspectOutcomes: [{ originTitle: "Origine suspecte / infraction constatée", detail: "Les constatations révèlent un manquement délibéré ou un acte malveillant." }],
      accidentalOutcomes: [{ category: "accidentel", originTitle: "Origine accidentelle confirmée", detail: "Aucune infraction ni tiers suspect identifié par les enquêteurs." }]
    };

    const canSuspect = Array.isArray(prof.suspectOutcomes) && prof.suspectOutcomes.length > 0;
    const canAcc = Array.isArray(prof.accidentalOutcomes) && prof.accidentalOutcomes.length > 0;
    let isSuspect = false;
    if (opts.forceOutcome === "suspect" && canSuspect) isSuspect = true;
    else if ((opts.forceOutcome === "accidental" || opts.forceOutcome === "natural") && canAcc) isSuspect = false;
    else if (!canAcc) isSuspect = canSuspect;
    else if (!canSuspect) isSuspect = false;
    else isSuspect = Math.random() < (prof.suspectChance || 0.4);

    if (isSuspect) {
      const picked = pick(prof.suspectOutcomes);
      inv.status = "suspect_detected";
      inv.suspectDetected = true;
      inv.originCategory = "criminel";
      inv.originTitle = picked.originTitle;
      inv.conclusionText = picked.detail;
      inv.endAt = Date.now();
      let enq = null;
      if (typeof window !== "undefined" && typeof window.openEnqueteFromCrise === "function") {
        enq = window.openEnqueteFromCrise(c, {
          enqKwId: prof.enqKwId,
          service: prof.service,
          professionHint: prof.professionHint,
          originTitle: picked.originTitle,
          detail: picked.detail,
          unitName: inv.unitName || "OPJ / PTS Cellule de Crise"
        });
      }
      if (enq && enq.id) inv.enqId = enq.id;
      const enqTxt = inv.enqId ? ` — Dossier ${enq.id} ouvert dans « ⚖️ Enquêtes »` : "";
      addCriseJournal(c, "🚨", `Enquête d'origine SUSPECTE : ${inv.originTitle}${enqTxt}.`);
      addCriseMessage(c, inv.unitName || "OPJ · PTS", `🚨 Origine suspecte / criminelle établie sur ${c.id} : ${inv.originTitle}. ${inv.conclusionText}${enqTxt}.`, { role: "cod" });
      if (typeof addScore === "function") addScore(60, `Origine suspecte élucidée (${c.id})`);
      if (typeof logEv === "function") logEv(`⚖️ Suspect identifié suite à ${c.id} (${c.title}) : ${inv.originTitle}${enqTxt}`, "warn", "p1");
    } else {
      const wantNat = opts.forceOutcome === "natural";
      const poolAcc = wantNat ? prof.accidentalOutcomes.filter(x => x.category === "naturel") : prof.accidentalOutcomes;
      const picked = pick(poolAcc.length ? poolAcc : prof.accidentalOutcomes);
      const cat = picked.category || "accidentel";
      inv.status = cat === "naturel" ? "concluded_natural" : "concluded_accidental";
      inv.suspectDetected = false;
      inv.originCategory = cat;
      inv.originTitle = picked.originTitle;
      inv.conclusionText = picked.detail;
      inv.endAt = Date.now();
      addCriseJournal(c, "✅", `Enquête d'origine terminée (${cat}) : ${inv.originTitle}. Aucun suspect retenu.`);
      addCriseMessage(c, inv.unitName || "OPJ · PTS", `✅ Origine établie (${cat}) sur ${c.id} : ${inv.originTitle}. ${inv.conclusionText} Aucune poursuite pénale.`, { role: "cod" });
      if (typeof addScore === "function") addScore(40, `Origine catastrophe élucidée (${c.id})`);
      if (typeof logEv === "function") logEv(`🔍 Origine de ${c.id} établie (${cat}) : ${inv.originTitle}`, "ok");
    }
    c.updatedAt = Date.now();
    if (typeof emit === "function") emit();
    return inv;
  }
  window.resolveCriseInvestigation = resolveCriseInvestigation;

  function launchCriseOriginInvestigation(criseId, unitId, opts){
    const c = findCrise(criseId);
    if (!c) return false;
    opts = opts || {};
    const inv = ensureCriseInvestigation(c);
    if (!inv || !inv.eligible) return false;
    if (inv.status !== "none") return false;
    if (c.stage === "active" && c.phaseIdx < (c.phases ? c.phases.length - 1 : 0) && !opts.allowEarly) return false;

    const u = unitId
      ? ((typeof G !== "undefined" && Array.isArray(G.units)) ? G.units.find(x => String(x.id) === String(unitId) && unitIsIdle(x)) : null)
      : findCriseInvCandidates(c, 1)[0];

    const now = Date.now();
    if (u && !opts.instant) {
      const targetPos = targetPosForCriseUnit(c, u);
      const d = assignCriseUnitLeg(u, c, {
        id: c.id,
        isCrise: true,
        isCriseInv: true,
        criseId: c.id,
        phaseIdx: c.phaseIdx,
        slotId: null,
        slotLabel: "Enquête d'origine OPJ/PTS",
        criseDone: false,
        title: `🔍 Enquête d'origine · ${c.id} (${c.title})`,
        fiche: { commune: c.commune, address: c.address, remarks: `Origine sinistre ${c.planCode}` }
      }, targetPos);
      inv.status = "enroute";
      inv.unitId = u.id;
      inv.unitName = u.name;
      inv.startedAt = now;
      inv.endAt = 0;
      addCriseJournal(c, "🔍", `Enquête d'origine ouverte : ${u.name} [${u.t}] dépêché sur place (${Math.round(d)} km).`);
      addCriseMessage(c, `CTA ➔ ${u.name}`, `Réquisition enquête origine sinistre (${c.id}) : constatations PTS/OPJ sur ${c.siteName}.`, { dir: "out", role: "cta", unitId: u.id });
      addCriseMessage(c, u.name, `Reçu CTA, ${u.name} en route pour enquête sur l'origine de la catastrophe (${Math.round(d)} km).`, { unitId: u.id });
      if (typeof say === "function") say(u, `Enquête d'origine ${c.id} · départ vers ${c.commune}`);
      if (typeof logEv === "function") logEv(`🔍 Enquête d'origine lancée sur ${c.id} (${u.name})`, "info", "p2");
    } else if (opts.instant) {
      inv.unitId = u ? u.id : null;
      inv.unitName = u ? u.name : "Cellule d'expertise COD / Parquet";
      inv.startedAt = now;
      resolveCriseInvestigation(c, opts);
      return true;
    } else {
      const durMs = speedFactorSec(8) * 1000;
      inv.status = "analyzing";
      inv.unitId = null;
      inv.unitName = "Cellule d'expertise COD / Parquet";
      inv.startedAt = now;
      inv.endAt = now + durMs;
      addCriseJournal(c, "🔬", `Enquête d'origine lancée via la Cellule d'expertise COD / Parquet (aucun FDO libre à proximité).`);
      addCriseMessage(c, "PARQUET · COD", `🔬 Analyse technique & réquisitions d'origine lancées pour ${c.id}…`, { role: "cod" });
      if (typeof logEv === "function") logEv(`🔍 Expertise d'origine lancée pour ${c.id} (Cellule COD)`, "info", "p2");
    }
    c.updatedAt = now;
    if (typeof emit === "function") emit();
    return true;
  }
  window.launchCriseOriginInvestigation = launchCriseOriginInvestigation;

  function onCriseUnitArrive(u, now){
    if (!u || !u.mission || !u.mission.isCrise) return false;
    const it = u.mission;
    const c = findCrise(it.criseId);
    now = now || Date.now();

    // Si ce véhicule en route vient d'être affecté à une victime spécifique dès son arrivée au PMA
    if (it.isCriseEvacQueued && it.queuedVictimId && c && Array.isArray(c.victims)) {
      if (it.slotId) {
        const phQ = c.phases && c.phases[it.phaseIdx];
        const slQ = phQ && phQ.slots ? phQ.slots.find(s => s.id === it.slotId) : null;
        if (slQ && slQ.unitId === u.id && slQ.state !== "done") slQ.state = "done";
        maybeAdvanceCrisePhase(c);
      }
      it.isCriseEvacQueued = false;
      it.isCriseEvac = true;
      it.victimId = it.queuedVictimId;
      u.transportVictimId = it.queuedVictimId;
    }

    // Cas particulier : fourgon mortuaire réquisitionné pour levée de corps DCD vers IML / Chambre mortuaire
    if (it.isCriseDcdEvac && c && Array.isArray(c.victims)) {
      const v = c.victims.find(x => x.id === it.victimId);
      const iml = (it.imlPos && it.imlName) ? { n: it.imlName, pos: it.imlPos } : getCriseImlDest(c);
      if (v && iml) {
        u.transportVictimId = v.id;
        u.status = 7;
        if (typeof setLeg === "function") setLeg(u, iml.pos.slice(), 7, "toHosp");
        addCriseMessage(c, u.name, `🚐 Levée de corps effectuée pour ${v.name} (DCD) — transport funéraire vers ${iml.n}.`, { unitId: u.id });
        if (typeof say === "function") say(u, `Transport IML · ${v.name} ➔ ${iml.n}`);
        if (typeof emit === "function") emit();
        return true;
      }
      if (v && v.status === "en_transport_iml") {
        v.status = "sur_place";
        v.transportUnitId = null;
      }
      it.criseDone = true;
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      return true;
    }

    // Cas particulier : navette d'évacuation d'une victime vers l'hôpital choisi
    if (it.isCriseEvac && c && Array.isArray(c.victims)) {
      const v = c.victims.find(x => x.id === it.victimId);
      const h = v && v.hospitalId && typeof G !== "undefined" && Array.isArray(G.hosp) ? G.hosp.find(x => x.id === v.hospitalId) : null;
      if (v && h) {
        u.transportVictimId = v.id;
        u.hosp = h;
        u.status = 7;
        const hPos = (h.pos || (typeof COMMUNES !== "undefined" && COMMUNES[h.c]) || u.pos).slice();
        if (typeof setLeg === "function") setLeg(u, hPos, 7, "toHosp");
        h.load = (h.load || 0) + 1;
        addCriseMessage(c, u.name, `🚑 Prise en charge de ${v.name} (${v.triage}) au PMA, départ vers ${h.n} (Statut 7).`, { unitId: u.id });
        if (typeof say === "function") say(u, `Évacuation ${v.name} vers ${h.n} (Statut 7)`);
        if (typeof emit === "function") emit();
        return true;
      }
      if (v && v.status === "en_transport") {
        v.status = "sur_place";
        v.transportUnitId = null;
      }
      it.criseDone = true;
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      return true;
    }

    // Cas particulier : véhicule OPJ / PTS / GEND dépêché pour l'enquête d'origine post-catastrophe
    if (it.isCriseInv && c) {
      u.status = 4;
      u.phase = "scene";
      u.sceneAt = now;
      u.sceneDur = speedFactorSec(10) * 1000;
      u.reportAt = 0;
      const inv = ensureCriseInvestigation(c);
      if (inv) {
        inv.status = "analyzing";
        inv.unitId = u.id;
        inv.unitName = u.name;
        inv.startedAt = inv.startedAt || now;
        inv.endAt = now + u.sceneDur;
      }
      addCriseJournal(c, "🔬", `${u.name} sur les lieux — relevés PTS et constatations sur l'origine du sinistre en cours.`);
      addCriseMessage(c, u.name, `🔬 ${u.name} arrivé sur ${c.siteName}. Constatations techniques et audition de témoins en cours (Statut 4).`, { unitId: u.id });
      if (typeof say === "function") say(u, `Constatations origine ${c.id} (Statut 4)`);
      if (typeof emit === "function") emit();
      return true;
    }

    const ph = c && c.phases ? c.phases[it.phaseIdx] : null;
    const slot = ph && ph.slots ? ph.slots.find(s => s.id === it.slotId) : null;

    if (c && c.isEscort && ph && Array.isArray(ph.escortLeg) && Array.isArray(c.routePoints)) {
      const idxFrom = ph.escortLeg[0];
      const idxTo = ph.escortLeg[1];
      const destWp = c.routePoints[idxTo];
      if (destWp) {
        if (!c.convoyStarted) {
          c.convoyStarted = true;
          c.convoyLegIdx = c.phaseIdx;
          c.convoyPos = c.routePoints[idxFrom].pos.slice();
          c.convoyStart = now;
          const legDist = (typeof km === "function") ? km(c.routePoints[idxFrom].pos, destWp.pos) : 8;
          c.convoyDur = Math.max(12000, (typeof etaSec === "function" ? etaSec(legDist, u, true) : legDist * 45) * 1000);
          addCriseJournal(c, "🚔", `Cortège VIP en mouvement : ${c.routePoints[idxFrom].name} → ${destWp.name}.`);
          addCriseMessage(c, u.name, `🚔 Cortège VIP en mouvement : ${c.routePoints[idxFrom].name} ➔ ${destWp.name}.`, { unitId: u.id });
        }
        u.status = 7;
        u.phase = "toHosp";
        it.criseDone = false;
        if (slot) slot.state = "escort";
        if (typeof setLeg === "function") {
          setLeg(u, destWp.pos.slice(), 7, "toHosp");
          if (c.convoyStart && c.convoyDur) {
            u.legStart = now;
            u.legDur = Math.max(8000, (c.convoyStart + c.convoyDur) - now);
          }
        }
        if (typeof say === "function") say(u, `Escorte VIP en mouvement vers ${destWp.name} (Statut 7).`);
        if (typeof emit === "function") emit();
        return true;
      }
    }

    u.status = 4;
    u.phase = "scene";
    u.sceneAt = now;
    const isNonPmaTransport = isCriseTransportType(u.t) && !isCrisePmaType(u.t) && !(isMaritimeShuttleCrise(c) && isCriseSeaOrAirUnit(u));
    const isLandShoreWaitCrise = !!(c && isMaritimeShuttleCrise(c) && !isCriseSeaOrAirUnit(u) && (isCrisePmaType(u.t) || isCriseTransportType(u.t))
      && (!Array.isArray(c.victims) || !c.victims.some(v => v && isVictimSecured(v))));
    if (isLandShoreWaitCrise) {
      if (slot && slot.unitId === u.id && slot.state !== "done") slot.state = "onscene";
      u.waitingForShoreVictim = true;
      it.isCrisePmaStandby = true;
      it.isCriseDispositifHold = false;
      u.hold = true;
      u.talk = null;
      u.expertStage = "pma_standby";
      u.expertActionLabel = `En attente de victime au quai (${c.shoreName || "quai côtier"})`;
      u.sceneDur = 0;
      u.reportAt = 0;
      if (isCrisePmaType(u.t) && !c.pmaActive) {
        c.pmaActive = true;
        c.pmaUnitName = u.name;
      }
      addCriseJournal(c, "⚓", `${u.name} positionné au quai (${c.shoreName || "quai côtier"}) en attente du débarquement des premières victimes par les navires/hélicos.`);
      if (typeof say === "function") say(u, `En position au quai (${c.shoreName || "quai côtier"}), attente des victimes depuis la mer.`);
      if (typeof emit === "function") emit();
      return true;
    }
    const pmaAlreadyPresent = !!(c && isCriseMedicalOrPmaPresent(c, u.id));
    if (isNonPmaTransport && pmaAlreadyPresent) {
      u.smurRelay = true;
      u.medicalized = true;
      const inManualExpert = typeof expertControlOn === "function" && expertControlOn(u) && !(typeof expertAutoArrivalOn === "function" && expertAutoArrivalOn(u));
      if (!inManualExpert) {
        // Relais direct PMA / PC SMUR : pas de bilan secouriste redondant (22 min), mise en position transport immédiate
        if (slot && slot.unitId === u.id && slot.state !== "done") slot.state = "done";
        it.criseDone = true;
        it.isCrisePmaStandby = true;
        it.isCriseDispositifHold = false;
        u.hold = true;
        u.talk = null;
        u.expertStage = "pma_standby";
        u.expertActionLabel = "Relais PMA / SMUR · Prêt pour évacuation";
        u.sceneDur = 0;
        u.reportAt = 0;
        maybeAdvanceCrisePhase(c);
        tickCriseVictimExams(c, now, { noEmit: true });
        addCriseJournal(c, "🚑", `${u.name} arrivé en relais du ${c.pmaUnitName || "PMA / SMUR"} — aucun bilan à refaire, prêt directement pour le transport.`);
        addCriseMessage(c, u.name, `🚑 Arrivé auprès du ${c.pmaUnitName || "PMA / SMUR"} : bilan médical déjà réalisé, prêt directement pour l'évacuation d'une victime (Statut 4).`, { unitId: u.id });
        if (typeof say === "function") say(u, `Sur place en relais PMA / SMUR · prêt pour transport (${it.criseId})`);
        if (typeof logEv === "function") logEv(`🚑 ${u.name} en relais PMA/SMUR sur ${it.criseId} (prêt pour évacuation directe)`, "ok", "p2");
        if (typeof emit === "function") emit();
        return true;
      }
      // Mode Expert manuel : demander immédiatement le transport (sans proposer de bilan secouriste)
      u.sceneDur = speedFactorSec(10) * 1000;
      u.reportAt = 0;
      if (slot) slot.state = "onscene";
      tickCriseVictimExams(c, now, { noEmit: true });
      addCriseJournal(c, "🚑", `${u.name} arrivé auprès du ${c.pmaUnitName || "PMA / SMUR"} — demande directe d'orientation transport (sans nouveau bilan).`);
      addCriseMessage(c, u.name, `🚑 Arrivé au PMA (${c.commune}) : victimes prises en charge par ${c.pmaUnitName || "le SMUR"}, prêt pour ordre de transport direct.`, { unitId: u.id });
      if (typeof expertPromptUnit === "function") {
        expertPromptUnit(u, "arrival", now);
      }
      if (typeof emit === "function") emit();
      return true;
    }

    const baseSec = ph ? ph.sec : 42;
    u.sceneDur = speedFactorSec(baseSec) * 1000;
    u.reportAt = now + Math.min(u.sceneDur * 0.25, 9000);
    if (slot) slot.state = "onscene";
    if (c) {
      const disc = ensureCriseDiscovery(c);
      const isScoutCapable = CRISE_SEARCH_RESCUE_TYPES.includes(u.t) && (!isMaritimeShuttleCrise(c) || isCriseSeaOrAirUnit(u));
      const minGap = Math.round(discoveryWaveIntervalMs(c) * 0.85);
      if (disc && !disc.done && disc.pending.length > 0 && isScoutCapable && (now - (disc.lastWaveAt || 0)) >= minGap) {
        discoverNextCriseVictims(c, 1, {
          now,
          by: u.name,
          unitId: u.id,
          reporterUnit: u,
          reason: (u.t === "CYNO" || u.t === "CYNOFDO")
            ? "localisation cynotechnique à l'arrivée"
            : (isMaritimeShuttleCrise(c) ? "reconnaissance maritime / aérienne à l'arrivée sur zone" : "reconnaissance pompiers à l'arrivée sur zone"),
          noEmit: true
        });
      }
      if (isCrisePmaType(u.t) && !(isMaritimeShuttleCrise(c) && u.sea)) {
        if (!c.pmaActive) {
          c.pmaActive = true;
          c.pmaUnitName = u.name;
          const vs = c.victims || [];
          if (vs.length) {
            vs.forEach(v => ensureVictimExamState(v, false));
            const secCount = vs.filter(isVictimSecured).length;
            const notSecCount = vs.length - secCount;
            const pTag = (disc && !disc.done && disc.pending.length > 0) ? " (reconnaissance secteur en cours)" : "";
            const isMarPma = isMaritimeShuttleCrise(c);
            const secMsg = notSecCount > 0
              ? (isMarPma
                  ? `${secCount} victime(s) déjà débarquée(s) à terre, ${notSecCount} encore en mer / navette vers la côte avant examen médical`
                  : `${secCount} victime(s) déjà mise(s) en sécurité, ${notSecCount} encore à dégager par les secours/cyno avant examen médical`)
              : `${secCount} victime(s) mise(s) en sécurité prêtes pour examen clinique`;
            addCriseJournal(c, "🩺", `PMA activé par ${u.name}${pTag} — ${secMsg}.`);
            addCriseMessage(c, `${u.name} · PMA`, `🩺 PMA installé sur ${c.id}${pTag} : ${secMsg}. ${isMarPma ? "Les examens démarrent dès le débarquement côtier par les navires et hélicoptères." : "Les examens démarrent dès mise en sécurité par les pompiers/cyno."}`, { unitId: u.id });
          }
        }
        // Tout VSAV / AMB arrivé avant le PC SMUR / SMUR passe immédiatement en relais transport sans finir un long bilan secouriste
        if (typeof G !== "undefined" && Array.isArray(G.units)) {
          G.units.forEach(x => {
            if (!x || x.id === u.id || !x.mission || !x.mission.isCrise || x.mission.criseId !== c.id || x.mission.isCriseEvac) return;
            if (!isCriseTransportType(x.t) || isCrisePmaType(x.t)) return;
            if (isMaritimeShuttleCrise(c) && isCriseSeaOrAirUnit(x)) return;
            if (x.phase !== "scene" || x.mission.isCrisePmaStandby) return;
            x.smurRelay = true;
            x.medicalized = true;
            const hasBilanPrompt = !!(x.talk && x.talk.expertAction && Array.isArray(x.talk.expertAction.actions) && x.talk.expertAction.actions.some(a => a.id === "work:bilan"));
            const runningBilan = !x.hold && (x.sceneDur > 0 || /bilan/i.test(x.expertActionLabel || ""));
            if (hasBilanPrompt && typeof expertPromptUnit === "function") {
              expertPromptUnit(x, "arrival", now);
            } else if (runningBilan) {
              const manualExp = typeof expertControlOn === "function" && expertControlOn(x) && !(typeof expertAutoArrivalOn === "function" && expertAutoArrivalOn(x));
              if (manualExp && typeof expertPromptUnit === "function") expertPromptUnit(x, "arrival", now);
              else positionCriseUnitAtPma(x.id);
            }
          });
        }
      }
      tickCriseVictimRescues(c, now, { noEmit: true });
      tickCriseVictimExams(c, now, { noEmit: true });
      addCriseJournal(c, "📍", `${u.name} sur place · exécution « ${it.slotLabel || "ordre COD"} ».`);
      addCriseMessage(c, u.name, `📍 Sur les lieux (${c.commune}) — prise en compte secteur « ${it.slotLabel || "ordre COD"} » (Statut 4).`, { unitId: u.id });
    }
    if (typeof say === "function") say(u, `Sur place · Cellule de Crise ${it.criseId} (${it.slotLabel || "en cours"})`);
    if (typeof logEv === "function") logEv(`📍 ${u.name} sur les lieux de la crise ${it.criseId} (${it.slotLabel || ""})`, "ok");
    if (typeof emit === "function") emit();
    return true;
  }
  window.onCriseUnitArrive = onCriseUnitArrive;

  function criseRadioReport(u){
    if (!u || !u.mission || !u.mission.isCrise) return;
    const it = u.mission;
    const c = findCrise(it.criseId);
    if (!c) return;
    const disc = ensureCriseDiscovery(c);
    const provNote = (disc && !disc.done && disc.pending.length > 0) ? " (bilan provisoire · recherches en cours)" : "";
    let msg = "";
    const t = u.t;
    if (isCrisePmaType(t)) {
      if (!c.pmaActive) { c.pmaActive = true; c.pmaUnitName = u.name; }
      tickCriseVictimRescues(c, Date.now(), { noEmit: true });
      tickCriseVictimExams(c, Date.now(), { noEmit: true });
      const vs = c.victims || [];
      const secCount = vs.filter(isVictimSecured).length;
      const toResc = vs.length - secCount;
      const exList = vs.filter(isVictimExamined);
      const toExam = vs.length - exList.length;
      const ua = exList.filter(v => v.triage === "UA").length;
      const ur = exList.filter(v => v.triage === "UR").length;
      const eu = exList.filter(v => v.triage === "EU").length;
      if (toResc > 0 && toExam > 0) {
        msg = `${u.name} (DSM/Médecin) : PMA ouvert — ${secCount} victime(s) en sécurité (${exList.length} examinée(s)), ${toResc} encore à dégager par les pompiers/cyno avant bilan médical.`;
      } else if (toExam > 0) {
        msg = `${u.name} (DSM/Médecin) : PMA ouvert — ${vs.length} victimes en sécurité${provNote}, examens médicaux individuels en cours (${exList.length} bilantée(s), ${toExam} en attente/examen).`;
      } else {
        msg = `${u.name} (DSM/Médecin) : triage PMA terminé — ${ua} UA critiques, ${ur} UR, ${eu} impliqués${provNote}. Médicalisation et orientations prêtes.`;
      }
    } else if (["VPC", "VL"].includes(t)) {
      const vicHint = c.victims && c.victims.length
        ? (c.pmaActive ? `Bilan PMA : ${c.victims.filter(isVictimExamined).length}/${c.victims.length} victimes examinées${provNote}.` : `${c.victims.length} victimes signalées sur zone${provNote} — extraction pompiers/cyno en cours avant PMA en Phase 2.`)
        : "Dispositif coordonné en place.";
      msg = `PC ${u.name} pour COD (${c.id}) : commandement installé sur zone. ${vicHint}`;
    } else if (t === "BATEAU_POMPE") {
      msg = `${u.name} en mer (${c.id}) : canons eau/mousse très haut débit en attaque directe sur le navire et pompage d'épuisement en cours sur ${c.siteName}.`;
    } else if (t === "POLMAR") {
      msg = `${u.name} sur zone POLMAR (${c.id}) : déploiement des barrages flottants, écrémage de la nappe et mesures chimiques/hydrocarbures en cours.`;
    } else if (t === "SNSM" || t === "BLS") {
      msg = `${u.name} en opération nautique (${c.id}) : repêchage et transbordement des passagers/naufragés vers le quai d'accueil ${c.shoreName || c.commune}.`;
    } else if (t === "GMAR" || t === "BFL") {
      msg = `${u.name} en mer (${c.id}) : zone d'exclusion nautique verrouillée, déroutement du trafic maritime et constatations CROSS/BEA-Mer en cours.`;
    } else if (isCriseTransportType(t)) {
      msg = `${u.name} pour CTA : vecteur intégré au PMA sur ${c.shoreName || c.siteName}, prêt pour évacuation dès triage & orientation.`;
    } else if (["FPTSR_RR", "FPTSR", "VSR", "FPT", "FMOGP", "CCI", "CDHR", "CCF", "CCFS", "EPA", "VDEP", "VIRT"].includes(t)) {
      msg = `${u.name} : actions d'extraction, protection incendie et établissement lances en cours sur ${c.siteName}.`;
    } else if (["POLICE", "GEND", "PM", "PSIG", "MOTO", "MOTOPN", "VRI", "RAID", "GIGN", "DEMIN", "VBMO", "VMO", "OPJ"].includes(t)) {
      msg = `${u.name} : périmètre d'exclusion verrouillé, axes dégagés pour le passage des renforts sanitaires.`;
    } else {
      msg = `${u.name} : opération technique « ${it.slotLabel || "COD"} » en cours d'exécution sur site.`;
    }

    addCriseMessage(c, u.name, msg, { unitId: u.id });
    if (typeof say === "function") say(u, msg);

    // Si >= 40 victimes et Plan Blanc non encore activé/demandé : demande explicite de l'équipe sur place
    if (c.victims && c.victims.length >= CRISE_PLAN_BLANC_THRESHOLD && !c.planBlancActive && !c.planBlancRequested && ["PCM", "VLDSM", "SMUR", "UMH", "HELISMUR", "VSAV", "VPC"].includes(t)) {
      c.planBlancRequested = true;
      const pbTxt = `🚨 ${u.name} pour CTA / COD (${c.id}) : bilan supérieur ou égal à ${CRISE_PLAN_BLANC_THRESHOLD} victimes (${c.victims.length} victimes) ! Les urgences locales vont saturer : demandons l'ACTIVATION DU PLAN BLANC sur les hôpitaux à proximité !`;
      addCriseMessage(c, `${u.name} · ALERTE PLAN BLANC`, pbTxt, { unitId: u.id });
      u.talk = {
        text: pbTxt,
        isPlanBlancRequest: true,
        criseId: c.id,
        ask: null,
        at: Date.now()
      };
      if (typeof logEv === "function") logEv(`🏥 ${u.name} demande l'activation du Plan Blanc sur ${c.id} (${c.victims.length} victimes)`, "warn", "p1");
    }
    if (typeof emit === "function") emit();
  }
  window.criseRadioReport = criseRadioReport;

  function sendCriseRadioMessage(criseId, text, unitId){
    const c = findCrise(criseId);
    const clean = String(text || "").trim();
    if (!c || !clean) return false;
    const disc = ensureCriseDiscovery(c);
    const provTag = (disc && !disc.done && disc.pending.length > 0) ? " (bilan provisoire · reconnaissance en cours)" : "";
    const u = unitId ? G.units.find(x => String(x.id) === String(unitId)) : null;
    const label = u ? `CTA ➔ ${u.name}` : `CTA / COD ➔ Dispositif ${c.id}`;
    addCriseMessage(c, label, clean, { dir: "out", role: "cta", unitId: u ? u.id : null });

    let replyFrom = u ? u.name : ((c.engagedUnitIds || []).map(id => G.units.find(x => x.id === id)).find(Boolean)?.name || `COS · ${c.id}`);
    let replyTxt = "Bien reçu CTA, ordre transmis aux équipes engagées sur le terrain.";
    const low = clean.toLowerCase();
    if (/plan blanc|hopit|hôpit|capacit|lits/.test(low)) {
      if (c.victims && c.victims.length >= CRISE_PLAN_BLANC_THRESHOLD && !c.planBlancActive) {
        activatePlanBlancForCrise(c.id);
        return true;
      }
      replyTxt = c.planBlancActive
        ? `Plan Blanc déjà actif sur ${c.planBlancHospIds.length} hôpitaux de proximité. Orientations possibles depuis la Fiche.`
        : `Capacité hospitalière surveillée. ${(c.victims || []).length} victime(s) enregistrée(s)${provTag} sur ${c.id}.`;
    } else if (/bilan|victime|bless[ée]|combien|pma|triage/.test(low)) {
      const vs = c.victims || [];
      const exList = vs.filter(isVictimExamined);
      const toExam = vs.length - exList.length;
      const ua = exList.filter(v => v.triage === "UA").length;
      const ur = exList.filter(v => v.triage === "UR").length;
      const dcd = exList.filter(v => v.triage === "DCD").length;
      const rem = exList.filter(v => v.triage !== "DCD" && (v.status === "sur_place" || !v.status)).length;
      const examInfo = toExam > 0 ? `, ${toExam} en attente/cours d'examen clinique` : "";
      replyTxt = vs.length
        ? `Bilan PMA (${c.id}) : ${vs.length} victimes recensées${provTag} — ${exList.length} examinée(s) (${ua} UA, ${ur} UR, ${dcd} DCD${examInfo}). ${rem} prête(s) pour orientation/évacuation.`
        : `Aucune victime civile recensée à cet instant sur ${c.id}. Dispositif préventif actif.`;
    } else if (/phase|moyen|renfort|avance|statut|point/.test(low)) {
      const ph = currentPhase(c);
      const pend = ph ? ph.slots.filter(s => s.state === "pending").length : 0;
      replyTxt = ph ? `Phase ${c.phaseIdx + 1}/${c.phases.length} (« ${ph.title} ») en cours : ${pend} créneau(x) encore en attente d'engagement.` : `Dispositif clôturé.`;
    }
    addCriseMessage(c, replyFrom, replyTxt, { dir: "in", role: "unit" });
    if (u && typeof say === "function") {
      say(u, clean, "out");
      say(u, replyTxt, "in");
    }
    if (typeof emit === "function") emit();
    return true;
  }
  window.sendCriseRadioMessage = sendCriseRadioMessage;

  function completeSlotAndCheckPhase(c, ph, slot, u){
    if (slot) slot.state = "done";
    if (u && u.talk && u.talk.criseId === c?.id) {
      u.talk = null;
    }
    const nowDone = Date.now();
    if (c && c.stage === "active") {
      const disc = ensureCriseDiscovery(c);
      const canDiscover = !u || CRISE_SEARCH_RESCUE_TYPES.includes(u.t);
      if (disc && !disc.done && disc.pending.length > 0 && canDiscover && (nowDone - (disc.lastWaveAt || 0)) >= discoveryWaveIntervalMs(c)) {
        discoverNextCriseVictims(c, 1, {
          now: nowDone,
          by: u ? u.name : "Secours",
          unitId: u ? u.id : null,
          reporterUnit: u || null,
          reason: `progression secteur « ${slot ? slot.label : "intervention"} »`,
          noEmit: true
        });
      }
    }
    const keepPmaStandby = !!(u && c && c.stage === "active" && hasViableVictimsRemaining(c) && (isCriseTransportType(u.t) || isCrisePmaType(u.t)));
    if (keepPmaStandby) {
      u.mission.criseDone = true;
      u.mission.isCrisePmaStandby = true;
      u.mission.isCriseDispositifHold = false;
      u.status = 4;
      u.phase = "scene";
      u.hold = true;
      u.expertStage = "pma_standby";
      u.sceneAt = nowDone;
      u.sceneDur = 0;
      u.reportAt = 0;
      if (c && ph) {
        addCriseJournal(c, "✅", `Mission accomplie sur « ${slot ? slot.label : "secteur"} » (${u.name}) — maintenu sur zone PMA pour triage/évacuation.`);
        addCriseMessage(c, u.name, `✅ Secteur « ${slot ? slot.label : "secteur"} » validé — ${u.name} reste positionné au PMA sur place pour examen médical / évacuation.`);
        maybeAdvanceCrisePhase(c);
      }
      if (c && c.stage === "active") {
        tickCriseVictimRescues(c, nowDone, { noEmit: true });
        tickCriseVictimExams(c, nowDone, { noEmit: true });
      }
      return;
    }
    const keepDispositifHold = !!(
      u && c && !c.isEscort && c.stage === "active" &&
      CRISE_HOLD_DISPOSITIF_TYPES.includes(u.t)
    );
    if (keepDispositifHold) {
      u.mission.criseDone = true;
      u.mission.isCrisePmaStandby = false;
      u.mission.isCriseDispositifHold = true;
      u.status = 4;
      u.phase = "scene";
      u.hold = true;
      u.expertStage = "dispositif_hold";
      u.sceneAt = nowDone;
      u.sceneDur = 0;
      u.reportAt = 0;
      clearUnitCriseExam(u);
      if (c && ph) {
        addCriseJournal(c, "🛡️", `Secteur « ${slot ? slot.label : "ordre COD"} » validé (${u.name}) — maintenu en dispositif sur zone jusqu'à la levée de crise.`);
        addCriseMessage(c, u.name, `🛡️ Secteur « ${slot ? slot.label : "ordre COD"} » accompli — ${u.name} reste déployé sur zone jusqu'à la fin de la crise.`);
        maybeAdvanceCrisePhase(c);
      }
      if (c && c.stage === "active") tickCriseVictimRescues(c, nowDone, { noEmit: true });
      return;
    }
    if (u && u.mission && u.mission.isCrise) {
      u.mission.criseDone = true;
      u.mission.isCrisePmaStandby = false;
      u.mission.isCriseDispositifHold = false;
      u.hold = false;
      u.expertStage = null;
      u.sceneDur = 0;
      clearUnitCriseOps(u);
    }
    if (u && typeof returnToCaserne === "function") {
      returnToCaserne(u);
    }
    if (c && ph) {
      addCriseJournal(c, "✅", `Mission accomplie sur « ${slot ? slot.label : "secteur"} » (${u ? u.name : "équipage"}).`);
      addCriseMessage(c, u ? u.name : "Équipage", `✅ Mission terminée pour « ${slot ? slot.label : "secteur"} », disponibilité radio (Statut 1).`);
      maybeAdvanceCrisePhase(c);
    }
  }

  function onCriseEscortArrive(u, now){
    if (!u || !u.mission || !u.mission.isCrise) return false;
    const it = u.mission;
    const c = findCrise(it.criseId);
    const ph = c && c.phases ? c.phases[it.phaseIdx] : null;
    const slot = ph && ph.slots ? ph.slots.find(s => s.id === it.slotId) : null;
    if (c && ph && Array.isArray(ph.escortLeg) && Array.isArray(c.routePoints)) {
      const wpTo = c.routePoints[ph.escortLeg[1]];
      if (wpTo) {
        c.pos = wpTo.pos.slice();
        c.convoyPos = wpTo.pos.slice();
      }
    }
    completeSlotAndCheckPhase(c, ph, slot, u);
    if (typeof emit === "function") emit();
    return true;
  }
  window.onCriseEscortArrive = onCriseEscortArrive;

  function onCriseSceneDone(u, now){
    if (!u || !u.mission || !u.mission.isCrise) return false;
    const it = u.mission;
    const c = findCrise(it.criseId);
    if (it.isCriseInv && c) {
      it.criseDone = true;
      u.hold = false;
      u.expertStage = null;
      resolveCriseInvestigation(c);
      if (typeof returnToCaserne === "function") returnToCaserne(u);
      if (typeof emit === "function") emit();
      return true;
    }
    const ph = c && c.phases ? c.phases[it.phaseIdx] : null;
    const slot = ph && ph.slots ? ph.slots.find(s => s.id === it.slotId) : null;
    completeSlotAndCheckPhase(c, ph, slot, u);
    if (typeof emit === "function") emit();
    return true;
  }
  window.onCriseSceneDone = onCriseSceneDone;

  function onCriseUnitCanceled(u){
    if (!u || !u.mission || !u.mission.isCrise) return false;
    const it = u.mission;
    const c = findCrise(it.criseId);
    it.isCrisePmaStandby = false;
    it.isCriseDispositifHold = false;
    u.hold = false;
    u.sceneDur = (u.phase === "scene" && (u.sceneDur || 0) >= 43200000) ? 0 : u.sceneDur;
    clearUnitCriseOps(u);
    if (!c) return false;
    if (Array.isArray(c.victims)) {
      c.victims.forEach(v => {
        if (v && v.rescueUnitId === u.id && (v.rescueStatus === "en_debarquement" || v.rescueStatus === "en_securisation")) {
          v.rescueStatus = "en_zone";
          v.rescueStartedAt = 0;
          v.rescueEndAt = 0;
          v.rescueUnitId = null;
          v.rescueUnitName = "";
        }
      });
    }
    if (it.isCriseInv) {
      const inv = ensureCriseInvestigation(c);
      if (inv && inv.unitId === u.id && (inv.status === "enroute" || inv.status === "analyzing")) {
        inv.status = "none";
        inv.unitId = null;
        inv.unitName = "";
        inv.endAt = 0;
        addCriseJournal(c, "↩️", `${u.name} retiré de l'enquête d'origine — réengagement possible.`);
      }
      return true;
    }
    const queuedVid = (it.isCriseEvac || it.isCriseDcdEvac) ? it.victimId : (it.isCriseEvacQueued ? it.queuedVictimId : null);
    if (queuedVid != null && Array.isArray(c.victims)) {
      const v = c.victims.find(x => x.id === queuedVid);
      if (v && (v.status === "en_transport" || v.status === "en_transport_iml")) {
        v.status = "sur_place";
        v.transportUnitId = null;
      }
      if (it.isCriseEvac || it.isCriseDcdEvac) return true;
    }
    const ph = c.phases && c.phases[it.phaseIdx];
    const slot = ph && ph.slots ? ph.slots.find(s => s.id === it.slotId) : null;
    if (slot && slot.unitId === u.id && slot.state !== "done") {
      slot.unitId = null;
      slot.unitName = null;
      slot.state = "pending";
      addCriseJournal(c, "↩️", `${u.name} retiré de « ${slot.label} » — créneau libre pour réengagement.`);
    }
    return true;
  }
  window.onCriseUnitCanceled = onCriseUnitCanceled;

  function closeCriseWithHonors(c, forced){
    if (!c || c.stage === "cloturee") return;
    revealAllCriseVictims(c, { noEmit: true });
    if (Array.isArray(c.victims)) {
      c.victims.forEach(v => { ensureVictimExamState(v, true); v.rescueStatus = "en_securite"; v.examStatus = "examine"; });
    }
    c.stage = "cloturee";
    c.closedAt = Date.now();
    // Repartir sur un délai complet à partir de la fin de la crise (évite les catastrophes coup sur coup)
    G.lastCriseSpawnAt = c.closedAt;
    c.convoyStarted = false;
    const pts = forced ? Math.round((c.baseScore || 160) * 0.4) : (c.baseScore || 180);
    c.scoreAwarded = pts;
    deactivatePlanBlancForCrise(c.id);
    releaseCrisePmaStandbyUnits(c);
    releaseCriseDispositifHoldUnits(c);
    if (typeof G !== "undefined" && Array.isArray(G.units)) {
      G.units.forEach(u => {
        if (u.talk && u.talk.criseId === c.id) u.talk = null;
        if (u.mission && u.mission.isCrise && u.mission.criseId === c.id) {
          clearUnitCriseOps(u);
          if (!u.mission.isCriseInv && !((u.mission.isCriseEvac || u.mission.isCriseDcdEvac) && (u.phase === "toHosp" || u.phase === "atHosp")) && u.phase !== "back" && u.status !== 2) {
            if (u.mission.isCriseEvac || u.mission.isCriseEvacQueued || u.mission.isCriseDcdEvac) onCriseUnitCanceled(u);
            u.mission.criseDone = true;
            u.mission.isCrisePmaStandby = false;
            u.mission.isCriseDispositifHold = false;
            u.hold = false;
            u.expertStage = null;
            u.sceneDur = 0;
            if (typeof returnToCaserne === "function") returnToCaserne(u);
          }
        }
      });
    }
    addCriseJournal(c, "🏁", `ARRÊTÉ DE LEVÉE DE DISPOSITIF : ${c.planCode} clôturé avec succès (+${pts} pts).`);
    addCriseMessage(c, "PRÉFET · COD", `🏁 Fin de crise ${c.id} (${c.title}). Dispositif préféctoral levé avec succès (+${pts} pts).`, { role: "cod" });
    const inv = ensureCriseInvestigation(c);
    if (inv && inv.eligible && inv.status === "none") {
      addCriseJournal(c, "🔍", "Enquête d'origine activable dans la fiche catastrophe / Cellule de Crise pour déterminer la cause du sinistre.");
      addCriseMessage(c, "PARQUET · COD", `🔍 Dispositif clos sur ${c.id} : vous pouvez lancer l'enquête d'origine pour établir la cause (${c.title}).`, { role: "cod" });
    }
    if (typeof addScore === "function") addScore(pts, `Cellule de Crise Préfet ${c.id} (${c.title})`);
    if (typeof awardMoney === "function") {
      const vicBonus = Array.isArray(c.victims) ? Math.min(20000, c.victims.length * 350) : 0;
      const baseCriseEur = forced ? 8000 : (c.severity === "critique" ? 25000 : 18000);
      const totalCriseEur = baseCriseEur + vicBonus;
      c.moneyAwarded = totalCriseEur;
      awardMoney(totalCriseEur, `Cellule de Crise ${c.id} (${c.title}) clôturée`);
    }
    if (typeof G !== "undefined" && Array.isArray(G.units) && typeof markUnitMissionCompleted === "function") {
      const engSet = new Set(c.engagedUnitIds || []);
      G.units.forEach(u => { if (u && u.customBought && engSet.has(u.id)) markUnitMissionCompleted(u); });
    }
    if (!c.rewarded) {
      c.rewarded = true;
      if (typeof window !== "undefined" && window.NET_ROLE !== "guest" && window.R14Rewards && typeof window.R14Rewards.evaluateCriseReward === "function") {
        window.R14Rewards.evaluateCriseReward(c);
      }
    }
    if (typeof G !== "undefined" && Array.isArray(G.radio)) {
      G.radio.unshift({
        t: stamp(),
        id: c.id,
        unit: "PRÉFECTURE · COD",
        u: "PRÉFECTURE · COD",
        text: `🏁 Levée de la Cellule de Crise ${c.id} (${c.title}). Le Préfet adresse ses félicitations à la salle (+${pts} pts).`,
        msg: `🏁 Levée de la Cellule de Crise ${c.id} (${c.title}).`,
        dir: "in"
      });
    }
    if (typeof logEv === "function") logEv(`🏛️ PRÉFET · Crise ${c.id} (${c.title}) clôturée (+${pts} pts)`, "ok", "p1");
  }

  function maybeAdvanceCrisePhase(c){
    if (!c || c.stage !== "active") return false;
    const ph = currentPhase(c);
    if (!ph) return false;
    if (!ph.slots.every(s => s.state === "done")) return false;
    ph.status = "completed";
    c.convoyStarted = false;
    c.crisePropUnits = {};
    c.removedPropSlotIds = [];

    if (c.phaseIdx < c.phases.length - 1) {
      c.phaseIdx++;
      const nextPh = currentPhase(c);
      nextPh.status = "active";
      if (c.isEscort && Array.isArray(nextPh.escortLeg) && Array.isArray(c.routePoints)) {
        const wp = c.routePoints[nextPh.escortLeg[0]];
        if (wp) { c.pos = wp.pos.slice(); c.convoyPos = wp.pos.slice(); }
      }
      addCriseJournal(c, "📣", `Phase ${c.phaseIdx} validée → Phase ${c.phaseIdx + 1}/${c.phases.length} : ${nextPh.title}.`);
      addCriseJournal(c, "📢", nextPh.order);
      addCriseMessage(c, "PRÉFET · COD ORDRE " + (c.phaseIdx + 1), `Phase ${c.phaseIdx + 1}/${c.phases.length} (${nextPh.title}) : ${nextPh.order}`, { role: "cod" });
      const disc = ensureCriseDiscovery(c);
      if (disc && !disc.done && disc.pending.length > 0) {
        const phaseWave = disc.pending.length >= 12 ? 2 : 1;
        discoverNextCriseVictims(c, phaseWave, {
          by: "COS · Transition Phase",
          reason: `ouverture secteur phase ${c.phaseIdx + 1}/${c.phases.length}`,
          noEmit: true
        });
      }
      if (typeof logEv === "function") logEv(`🏛️ PRÉFET (${c.id}) · Passage Phase ${c.phaseIdx + 1}/${c.phases.length} : ${nextPh.title}`, "warn", "p1");
    } else {
      closeCriseWithHonors(c, false);
    }
    return true;
  }

  function advanceCrisePhase(criseId, force){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return false;
    const ph = currentPhase(c);
    if (!ph) return false;
    if (force) {
      const hasMorePhases = c.phaseIdx < (c.phases.length - 1);
      (ph.slots || []).forEach(slot => {
        if (slot.unitId && Array.isArray(G.units)) {
          const u = G.units.find(x => x.id === slot.unitId);
          if (u && u.mission && u.mission.isCrise && u.mission.criseId === c.id) {
            const isActiveShuttle = hasMorePhases && (u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea");
            if (isActiveShuttle) {
              const isPmaOrTrans = isCrisePmaType(u.t) || isCriseTransportType(u.t);
              u.mission.criseDone = true;
              u.mission.isCrisePmaStandby = isPmaOrTrans;
              u.mission.isCriseDispositifHold = !isPmaOrTrans;
            } else {
              const onSiteHold = hasMorePhases && !c.isEscort && CRISE_HOLD_DISPOSITIF_TYPES.includes(u.t) && (u.status === 4 || u.phase === "scene" || u.mission.isCriseDispositifHold);
              if (onSiteHold) {
                u.mission.criseDone = true;
                u.mission.isCrisePmaStandby = false;
                u.mission.isCriseDispositifHold = true;
                u.status = 4;
                u.phase = "scene";
                u.hold = true;
                u.expertStage = "dispositif_hold";
                u.sceneDur = 0;
                u.reportAt = 0;
              } else {
                if (u.mission.isCriseEvac || u.mission.isCriseEvacQueued) onCriseUnitCanceled(u);
                u.mission.criseDone = true;
                u.mission.isCrisePmaStandby = false;
                u.mission.isCriseDispositifHold = false;
                u.hold = false;
                u.expertStage = null;
                u.sceneDur = 0;
                clearUnitCriseOps(u);
                if (typeof returnToCaserne === "function") returnToCaserne(u);
              }
            }
          }
        }
        slot.state = "done";
      });
    }
    const ok = maybeAdvanceCrisePhase(c);
    if (ok && typeof emit === "function") emit();
    return ok;
  }
  window.advanceCrisePhase = advanceCrisePhase;

  function acknowledgeCrise(criseId){
    const c = findCrise(criseId);
    if (!c) return false;
    c.acknowledged = true;
    c.updatedAt = Date.now();
    if (typeof emit === "function") emit();
    return true;
  }
  window.acknowledgeCrise = acknowledgeCrise;

  function dismissCrise(criseId){
    const c = findCrise(criseId);
    if (!c || c.stage !== "active") return false;
    if (Array.isArray(G.units)) {
      G.units.forEach(u => {
        if (u.talk && u.talk.criseId === c.id) u.talk = null;
        if (u.mission && u.mission.isCrise && u.mission.criseId === c.id && !u.mission.isCriseInv) {
          onCriseUnitCanceled(u);
          u.hosp = null;
          u.mission.criseDone = true;
          u.mission.isCrisePmaStandby = false;
          u.mission.isCriseDispositifHold = false;
          u.hold = false;
          u.expertStage = null;
          u.sceneDur = 0;
          clearUnitCriseOps(u);
          if (typeof returnToCaserne === "function") returnToCaserne(u);
        }
      });
    }
    revealAllCriseVictims(c, { noEmit: true });
    if (Array.isArray(c.victims)) {
      c.victims.forEach(v => { ensureVictimExamState(v, true); v.rescueStatus = "en_securite"; v.examStatus = "examine"; });
    }
    c.stage = "cloturee";
    c.closedAt = Date.now();
    // Repartir sur un délai complet à partir de la fin de la crise (évite les catastrophes coup sur coup)
    G.lastCriseSpawnAt = c.closedAt;
    c.convoyStarted = false;
    deactivatePlanBlancForCrise(c.id);
    addCriseJournal(c, "📁", "Dispositif préfectoral levé par anticipation par le chef de salle.");
    const inv = ensureCriseInvestigation(c);
    if (inv && inv.eligible && inv.status === "none") {
      addCriseJournal(c, "🔍", "Enquête d'origine activable dans la fiche catastrophe / Cellule de Crise.");
    }
    if (typeof logEv === "function") logEv(`🏛️ Dispositif Cellule de Crise ${c.id} levé par la salle`, "mut");
    if (typeof emit === "function") emit();
    return true;
  }
  window.dismissCrise = dismissCrise;

  function tickCrises(now){
    ensureCriseStore();
    now = now || Date.now();
    (G.crises || []).forEach(c => {
      if (!c) return;
      const inv = ensureCriseInvestigation(c);
      if (inv && inv.status === "enroute" && inv.unitId && Array.isArray(G.units)) {
        const enrUnit = G.units.find(x => x.id === inv.unitId && x.mission && x.mission.isCriseInv && x.mission.criseId === c.id && !x.mission.criseDone);
        if (!enrUnit) {
          inv.status = "none";
          inv.unitId = null;
          inv.unitName = "";
          inv.endAt = 0;
        }
      }
      if (inv && inv.status === "analyzing" && inv.endAt && now >= inv.endAt) {
        const invUnit = inv.unitId && Array.isArray(G.units) ? G.units.find(x => x.id === inv.unitId && x.mission && x.mission.isCriseInv && x.mission.criseId === c.id && !x.mission.criseDone) : null;
        if (!invUnit) {
          resolveCriseInvestigation(c);
        }
      }
      if (c.stage !== "active") return;
      const ph = currentPhase(c);
      if (c.isEscort && c.convoyStarted && ph && Array.isArray(ph.escortLeg) && Array.isArray(c.routePoints)) {
        const p0 = c.routePoints[ph.escortLeg[0]].pos;
        const p1 = c.routePoints[ph.escortLeg[1]].pos;
        const f = Math.min(1, Math.max(0, (now - c.convoyStart) / Math.max(1000, c.convoyDur || 12000)));
        c.convoyPos = [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
      }
      const disc = ensureCriseDiscovery(c);
      if (disc && !disc.done && disc.pending.length > 0) {
        const isMarSh = isMaritimeShuttleCrise(c);
        const sceneUnits = criseUnitsFor(c).filter(u =>
          u.mission && !u.mission.isCriseEvac && !u.mission.isCriseInv &&
          u.phase !== "back" && u.phase !== "maritime_to_shore" && u.phase !== "maritime_return_sea" &&
          (u.status === 4 || u.phase === "scene" || u.mission.isCrisePmaStandby || u.mission.isCriseDispositifHold)
        );
        const searchUnits = sceneUnits.filter(u => CRISE_SEARCH_RESCUE_TYPES.includes(u.t) && (!isMarSh || isCriseSeaOrAirUnit(u)));
        if (searchUnits.length > 0) {
          const waveMs = discoveryWaveIntervalMs(c);
          if (!disc.nextAt) disc.nextAt = now + waveMs;
          if (now >= disc.nextAt) {
            const cynoUnits = searchUnits.filter(u => u.t === "CYNO" || u.t === "CYNOFDO");
            const scout = cynoUnits[0] || searchUnits[0];
            let batchSize = (cynoUnits.length >= 1 && searchUnits.length >= 3 && disc.pending.length >= 10) ? 2 : 1;
            if ((disc.totalCount || 0) > 25) {
              if (disc.pending.length >= 40) batchSize = cynoUnits.length >= 1 ? 4 : (searchUnits.length >= 3 ? 3 : 2);
              else if (disc.pending.length >= 16) batchSize = cynoUnits.length >= 1 ? 3 : 2;
            }
            discoverNextCriseVictims(c, batchSize, {
              now,
              by: scout ? scout.name : (isMarSh ? "Moyens nautiques / aériens" : "Pompiers / Cyno"),
              unitId: scout ? scout.id : null,
              reporterUnit: scout || null,
              reason: cynoUnits.length
                ? "recherche cynotechnique & ratissage pompiers"
                : (isMarSh ? "recherches maritimes & survol sur la zone de la catastrophe" : "progression des secours pompiers sur la zone")
            });
          }
        } else {
          disc.nextAt = now + Math.min(6000, discoveryWaveIntervalMs(c));
        }
      }
      if (Array.isArray(c.victims) && typeof G !== "undefined" && Array.isArray(G.units)) {
        c.victims.forEach(v => {
          if (!v || (v.status !== "en_transport" && v.status !== "en_transport_iml")) return;
          const tu = v.transportUnitId ? G.units.find(x => x && x.id === v.transportUnitId) : null;
          const ok = !!(tu && tu.mission && tu.mission.isCrise && tu.mission.criseId === c.id && (tu.phase === "go" || tu.phase === "alert" || tu.phase === "toHosp" || tu.phase === "atHosp" || tu.phase === "scene"));
          if (!ok) {
            v.transportUnitId = null;
            v.status = v.triage === "DCD" ? "decede" : "sur_place";
          }
        });
      }
      tickCriseVictimRescues(c, now, { noEmit: true });
      tickCriseVictimExams(c, now, { noEmit: true });
      if (ph && ph.slots.every(s => s.state === "done")) {
        maybeAdvanceCrisePhase(c);
      }
    });

    const autoOn = (typeof SET !== "undefined" && typeof SET.criseAutoEnabled !== "undefined") ? !!SET.criseAutoEnabled : true;
    if (!autoOn) return;
    if (typeof sessionActive !== "undefined" && !sessionActive) return;
    if (typeof callsPaused !== "undefined" && callsPaused) return;
    const activeCount = (G.crises || []).filter(c => c && c.stage === "active").length;
    if (activeCount >= 1) return;

    const intervalMin = (typeof SET !== "undefined" && typeof SET.criseIntervalMin === "number") ? Math.max(15, Math.min(480, SET.criseIntervalMin)) : 90;
    // Délai en temps RÉEL (indépendant de la vitesse x5/x10) pour éviter plusieurs catastrophes en 1 heure
    const delayMs = intervalMin * 60 * 1000;
    const minHandled = (typeof SET !== "undefined" && typeof SET._criseMinHandled === "number") ? SET._criseMinHandled : 3;
    if ((G.handled || 0) >= minHandled && (now - (G.lastCriseSpawnAt || now)) >= delayMs) {
      spawnCrise(null, { manual: false });
    }
  }
  window.tickCrises = tickCrises;

  function shiftCrisesTimers(pauseDur){
    ensureCriseStore();
    if (!pauseDur) return;
    G.lastCriseSpawnAt = (G.lastCriseSpawnAt || Date.now()) + pauseDur;
    (G.crises || []).forEach(c => {
      if (!c) return;
      if (c.born) c.born += pauseDur;
      if (c.updatedAt) c.updatedAt += pauseDur;
      if (c.convoyStart) c.convoyStart += pauseDur;
      if (c.investigation) {
        if (c.investigation.startedAt) c.investigation.startedAt += pauseDur;
        if (c.investigation.endAt) c.investigation.endAt += pauseDur;
      }
      if (c.victimDiscovery) {
        if (c.victimDiscovery.nextAt) c.victimDiscovery.nextAt += pauseDur;
        if (c.victimDiscovery.lastWaveAt) c.victimDiscovery.lastWaveAt += pauseDur;
      }
      if (Array.isArray(c.victims)) {
        c.victims.forEach(v => {
          if (v && v.rescueStartedAt) v.rescueStartedAt += pauseDur;
          if (v && v.rescueEndAt) v.rescueEndAt += pauseDur;
          if (v && v.examStartedAt) v.examStartedAt += pauseDur;
          if (v && v.examEndAt) v.examEndAt += pauseDur;
        });
      }
    });
  }
  window.shiftCrisesTimers = shiftCrisesTimers;

  function rescaleCrisesTimers(oldS, newS, now){
    if (!oldS || !newS || oldS === newS) return;
    ensureCriseStore();
    now = now || (typeof simNow === "function" ? simNow() : Date.now());
    const k = oldS / newS;
    (G.crises || []).forEach(c => {
      if (!c) return;
      if (c.investigation && c.investigation.status === "analyzing" && c.investigation.endAt && c.investigation.endAt > now) {
        const remI = (c.investigation.endAt - now) * k;
        const totI = Math.max(1000, ((c.investigation.endAt - (c.investigation.startedAt || now)) || 5000) * k);
        c.investigation.endAt = now + remI;
        c.investigation.startedAt = c.investigation.endAt - totI;
      }
      if (c.stage !== "active") return;
      if (c.isEscort && c.convoyStarted && c.convoyStart && c.convoyDur && now < c.convoyStart + c.convoyDur) {
        const cf = Math.max(0, Math.min(1, (now - c.convoyStart) / c.convoyDur));
        c.convoyDur = Math.max(2000, c.convoyDur * k);
        c.convoyStart = now - cf * c.convoyDur;
      }
      if (c.victimDiscovery && c.victimDiscovery.nextAt && c.victimDiscovery.nextAt > now) {
        c.victimDiscovery.nextAt = now + (c.victimDiscovery.nextAt - now) * k;
      }
      if (Array.isArray(c.victims)) {
        c.victims.forEach(v => {
          if (v && (v.rescueStatus === "en_securisation" || v.rescueStatus === "en_debarquement") && v.rescueEndAt && v.rescueEndAt > now) {
            const remR = (v.rescueEndAt - now) * k;
            const totR = Math.max(1000, ((v.rescueEndAt - (v.rescueStartedAt || now)) || 5000) * k);
            v.rescueEndAt = now + remR;
            v.rescueStartedAt = v.rescueEndAt - totR;
          }
          if (v && v.examStatus === "en_cours" && v.examEndAt && v.examEndAt > now) {
            const rem = (v.examEndAt - now) * k;
            const tot = Math.max(1000, ((v.examEndAt - (v.examStartedAt || now)) || 5000) * k);
            v.examEndAt = now + rem;
            v.examStartedAt = v.examEndAt - tot;
          }
        });
      }
    });
  }
  window.rescaleCrisesTimers = rescaleCrisesTimers;

  function buildCriseSnapshot(){
    ensureCriseStore();
    const active = G.crises.filter(c => c && c.stage === "active");
    const closed = G.crises.filter(c => c && c.stage !== "active").slice(0, 15);
    return active.concat(closed);
  }
  window.buildCriseSnapshot = buildCriseSnapshot;

  function restoreCriseSnapshot(incoming, keepIds){
    ensureCriseStore();
    const list = Array.isArray(incoming) ? incoming : [];
    const hasKeep = id => keepIds && typeof keepIds.has === "function" && keepIds.has(id);
    G.crises = list.map(c => {
      if (hasKeep(c.id)) return G.crises.find(x => x.id === c.id) || c;
      if (c && typeof c === "object") {
        ensureCriseInvestigation(c);
        const disc = ensureCriseDiscovery(c);
        if (Array.isArray(c.victims)) {
          c.victims.forEach(v => ensureVictimExamState(v, true));
        }
        if (disc && Array.isArray(disc.pending)) {
          disc.pending.forEach(v => ensureVictimExamState(v, false));
        }
      }
      return c;
    });
  }
  window.restoreCriseSnapshot = restoreCriseSnapshot;

  function criseTabBadgeCount(){
    ensureCriseStore();
    return (G.crises || []).filter(c => c && c.stage === "active").length;
  }
  window.criseTabBadgeCount = criseTabBadgeCount;

  // =========================================================================
  // BANNIÈRE HAUTE (NON-ÉCRASABLE DANS .calls)
  // =========================================================================
  function renderCriseBannerHtml(){
    ensureCriseStore();
    const actives = (G.crises || []).filter(c => c && c.stage === "active");
    if (!actives.length) return "";
    return actives.map(c => {
      const ph = currentPhase(c);
      const pendingSlots = ph ? ph.slots.filter(s => s.state === "pending").length : 0;
      const doneSlots = ph ? ph.slots.filter(s => s.state === "done").length : 0;
      const totSlots = ph ? ph.slots.length : 0;
      const disc = ensureCriseDiscovery(c);
      const isDiscovering = !!(disc && !disc.done && disc.pending.length > 0);
      const vLen = Array.isArray(c.victims) ? c.victims.length : 0;
      const pbBadge = vLen >= CRISE_PLAN_BLANC_THRESHOLD ? (c.planBlancActive ? '<span class="cta-pb ok">🏥 Plan Blanc OK</span>' : '<span class="cta-pb req">🏥 PLAN BLANC !</span>') : "";
      return `
        <div class="crise-top-alert" data-open-crise="${esc(c.id)}" title="Cliquer pour ouvrir la Fiche Catastrophe & Cellule de Crise (${esc(c.id)})">
          <div class="cta-left">
            <span class="cta-badge">🏛️ ORDRE DU PRÉFET · COD</span>
            <b>${c.icon} ${esc(c.title)}</b>
            <span class="cta-meta">${esc(c.commune)} · Ph.${c.phaseIdx + 1}/${c.phases.length} (${doneSlots}/${totSlots}${pendingSlots ? ` · ${pendingSlots} att.` : ""})${vLen ? ` · 👥 ${vLen} bl.${isDiscovering ? "+" : ""}` : ""}</span>
            ${pbBadge}
          </div>
          <div class="cta-actions">
            <button type="button" class="btn btn-sm" data-crise-video="${esc(c.id)}" title="Voir la vidéo / alerte visuelle directe">🎬</button>
            <button type="button" class="btn btn-sm acc-crise" data-open-crise="${esc(c.id)}">📂 Fiche ${esc(c.id)}</button>
          </div>
        </div>
      `;
    }).join("");
  }
  window.renderCriseBannerHtml = renderCriseBannerHtml;

  // =========================================================================
  // FICHE OPÉRATIONNELLE CATASTROPHE (#fiche)
  // =========================================================================
  function renderCrisePendingRadioHtml(c){
    if (!c || typeof G === "undefined" || !Array.isArray(G.units)) return "";
    const talks = G.units.filter(u =>
      u && u.talk && ((u.mission && u.mission.isCrise && u.mission.criseId === c.id) || u.talk.criseId === c.id)
    );
    if (!talks.length) return "";
    const expHtml = (typeof expertActionPanelHtml === "function")
      ? expertActionPanelHtml(c, { inFiche: true, compact: true, hideStandby: true })
      : "";
    const nonExpTalks = talks.filter(u => !(u.talk && u.talk.expertAction));
    const talkCards = (typeof renderRadioTalkCard === "function" && nonExpTalks.length)
      ? nonExpTalks.map(u => renderRadioTalkCard(u, { inFiche: true })).join("")
      : "";
    if (!expHtml && !talkCards) return "";
    return `<div class="crise-call-above-video">${expHtml}${talkCards}</div>`;
  }
  window.renderCrisePendingRadioHtml = renderCrisePendingRadioHtml;

  function renderCriseFicheHtml(c){
    if (!c) return "";
    const ph = currentPhase(c);
    const isClosed = c.stage !== "active";
    const disc = ensureCriseDiscovery(c);
    const isDiscovering = !!(disc && !disc.done && disc.pending.length > 0);
    const victims = Array.isArray(c.victims) ? c.victims : [];
    victims.forEach(v => ensureVictimExamState(v, isClosed));
    const medAcc = criseMedicalAccess(c);
    const nowUi = (typeof simPaused !== "undefined" && simPaused && typeof pauseStartedAt !== "undefined" && pauseStartedAt) ? pauseStartedAt : Date.now();
    const isMarShuttle = isMaritimeShuttleCrise(c);
    const examinedVictims = isClosed ? victims : victims.filter(isVictimExamined);
    const inZoneCount = isClosed ? 0 : victims.filter(v => v.rescueStatus === "en_zone").length;
    const securingCount = isClosed ? 0 : victims.filter(v => v.rescueStatus === "en_securisation").length;
    const shuttlingCount = isClosed ? 0 : victims.filter(v => v.rescueStatus === "en_debarquement").length;
    const unrescuedCount = inZoneCount + securingCount + shuttlingCount;
    const examingCount = isClosed ? 0 : victims.filter(v => isVictimSecured(v) && v.examStatus === "en_cours").length;
    const waitingExamCount = isClosed ? 0 : victims.filter(v => isVictimSecured(v) && v.examStatus === "attente").length;
    const unexaminedCount = examingCount + waitingExamCount;
    const ua = examinedVictims.filter(v => v.triage === "UA").length;
    const ur = examinedVictims.filter(v => v.triage === "UR").length;
    const eu = examinedVictims.filter(v => v.triage === "EU").length;
    const dcd = examinedVictims.filter(v => v.triage === "DCD").length;
    const readyDcd = examinedVictims.filter(v => v.triage === "DCD" && (v.status === "decede" || v.status === "sur_place" || !v.status) && !v.transportUnitId).length;
    const dcdInTrans = victims.filter(v => v.status === "en_transport_iml").length;
    const dcdAdmitted = victims.filter(v => v.status === "admis_iml").length;
    const unoriented = examinedVictims.filter(v => v.triage !== "DCD" && (v.status === "sur_place" || !v.status) && !v.hospitalId).length;
    const readyEvac = examinedVictims.filter(v => v.triage !== "DCD" && v.hospitalId && (v.status === "sur_place" || !v.status)).length;
    const inTrans = victims.filter(v => v.status === "en_transport" || v.status === "en_transport_iml").length;
    const admitted = victims.filter(v => v.status === "arrive_hopital" || v.status === "admis_iml").length;
    const imlDest = getCriseImlDest(c);

    const poolAll = criseHospPool(c, null);
    const filterKey = (typeof window !== "undefined" && window._criseVFilter && window._criseVFilter[c.id]) || "all";
    const shownVictims = victims.filter(v => {
      const sec = isClosed || isVictimSecured(v);
      const ex = isClosed || (sec && isVictimExamined(v));
      if (filterKey === "unrescued") return !sec;
      if (!medAcc.canSeeTriage) return true;
      if (filterKey === "unexamined") return sec && !ex;
      if (filterKey === "unoriented") return ex && v.triage !== "DCD" && (v.status === "sur_place" || !v.status) && !v.hospitalId;
      if (filterKey === "ua") return ex && v.triage === "UA";
      if (filterKey === "ur") return ex && v.triage === "UR";
      if (filterKey === "dcd") return ex && v.triage === "DCD";
      if (filterKey === "transit") return v.status === "en_transport" || v.status === "en_transport_iml";
      if (filterKey === "evac") return v.status === "arrive_hopital" || v.status === "admis_iml";
      return true;
    });

    const discoveryBar = (victims.length || isDiscovering) ? (
      isDiscovering ? `
        <div class="crise-discovery-bar">🔍 <span><b>Reconnaissance des victimes en cours</b> — ${victims.length} recensée(s) à ce stade (découverte progressive au fil des recherches sur zone)</span></div>
      ` : (disc && disc.totalCount > 0 && disc.wave > 1 ? `
        <div class="crise-discovery-bar done">✅ <span><b>Bilan humain consolidé</b> — ${victims.length} victime(s) recensée(s) sur l'ensemble du périmètre</span></div>
      ` : "")
    ) : "";

    const planBlancBanner = (victims.length >= CRISE_PLAN_BLANC_THRESHOLD || c.planBlancActive) ? (
      c.planBlancActive ? `
        <div class="crise-pb-banner active">
          <div>
            <b>🏥 PLAN BLANC ACTIF SUR LE SECTEUR</b>
            <small>${(c.planBlancHospIds || []).length} hôpitaux à proximité en capacité renforcée (déprogrammation &amp; lits d'urgence débloqués)</small>
          </div>
          <span class="crise-pb-tag ok">ACTIF</span>
        </div>
      ` : `
        <div class="crise-pb-banner req">
          <div>
            <b>⚠️ PLAN BLANC REQUIS (≥ ${CRISE_PLAN_BLANC_THRESHOLD} VICTIMES : ${victims.length})</b>
            <small>Cellule de Crise / ARS : activez le Plan Blanc dans les hôpitaux à proximité pour absorber le flux de blessés.</small>
          </div>
          <button type="button" class="btn btn-sm acc-green" data-crise-plan-blanc="${esc(c.id)}">🏥 Activer le Plan Blanc</button>
        </div>
      `
    ) : "";

    const gateNotices = [];
    const activeRescueUnits = criseUnitsFor(c).filter(u =>
      u.mission && !u.mission.isCriseEvac && !u.mission.isCriseInv &&
      u.phase !== "back" &&
      (u.status === 4 || u.phase === "scene" || u.phase === "maritime_to_shore" || u.phase === "maritime_return_sea" || u.mission.isCriseDispositifHold || u.mission.isCrisePmaStandby) &&
      criseUnitRescueCap(u.t, c) > 0
    );
    if (!isClosed && inZoneCount > 0 && !activeRescueUnits.length) {
      gateNotices.push(isMarShuttle ? `
        <div class="crise-gate-box warn">
          <div>
            <b>⛵ Moyens nautiques / héliportés requis en mer (${unrescuedCount} victime(s))</b>
            <small>Un navire ou hélicoptère (SNSM, BLS, Bateau-Pompe, VSM, POLMAR, GMAR, DRAGON, HéliSMUR) doit embarquer les victimes sur le site en mer et effectuer la navette vers la côte (${esc(c.shoreName || c.commune)}) avant tout examen SMUR au PMA.</small>
          </div>
          <span class="crise-gate-tag">Navette mer requise</span>
        </div>
      ` : `
        <div class="crise-gate-box warn">
          <div>
            <b>🚒 Secours pompiers / cynotechniques requis sur la zone (${unrescuedCount} victime(s))</b>
            <small>Les médecins SMUR ne peuvent pas examiner les victimes tant qu'elles n'ont pas été localisées, dégagées et mises en sécurité par les pompiers (FPT, FPTSR, VSR, GRIMP, SAV) ou chiens de recherche (CYNO).</small>
          </div>
          <span class="crise-gate-tag">Extraction requise</span>
        </div>
      `);
    }
    const allowPhaseMedProposals = !c.phases || c.phases.length <= 1 || c.phaseIdx >= 1 || phaseHasMedicalOrTransportSlot(ph) || medAcc.pmaEngaged || medAcc.transportEngaged;
    if (!isClosed && victims.length && !allowPhaseMedProposals) {
      gateNotices.push(`
        <div class="crise-gate-box info">
          <div>
            <b>🛡️ Phase 1 · Sécurisation, Commandement &amp; Extraction en cours</b>
            <small>Les moyens médicaux (PC SMUR / PMA) et les colonnes d'évacuation (VSAV / Ambulances) seront proposés à partir de la Phase 2, une fois le périmètre et les accès établis.</small>
          </div>
          <span class="crise-gate-tag">Phase 1/${(c.phases || []).length || 3}</span>
        </div>
      `);
    }
    if (!isClosed && victims.length && allowPhaseMedProposals && !medAcc.pmaOnScene) {
      gateNotices.push(`
        <div class="crise-gate-box warn">
          <div>
            <b>🩺 Triage &amp; statut des blessés verrouillés</b>
            <small>${medAcc.pmaEngaged ? "PC Médical / SMUR en route vers la zone — le bilan médical s'affichera à son arrivée sur place." : "Engagez un PC Médical ou SMUR (PCM, VLDSM, SMUR, UMH, HELISMUR) sur place pour établir le PMA et connaître l'état des victimes."}</small>
          </div>
          ${!medAcc.pmaEngaged ? `<button type="button" class="btn btn-sm acc" data-crise-dispatch-pma="${esc(c.id)}">🩺 Engager PC SMUR</button>` : `<span class="crise-gate-tag">En route…</span>`}
        </div>
      `);
    }
    if (!isClosed && victims.length && allowPhaseMedProposals && !medAcc.transportEngaged) {
      gateNotices.push(`
        <div class="crise-gate-box info">
          <div>
            <b>🚑 Orientation &amp; évacuation en attente de moyens de transport</b>
            <small>Engagez au moins un vecteur d'évacuation (VSAV, AMB, ASSU, UMH, HELISMUR) pour orienter les victimes vers les hôpitaux.</small>
          </div>
          <button type="button" class="btn btn-sm acc-green" data-crise-dispatch-trans="${esc(c.id)}">🚑 Engager transport</button>
        </div>
      `);
    }

    const victimsSection = (victims.length || isDiscovering) ? `
      <div class="sec">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">
          <h3 style="margin:0">Victimes &amp; Orientation (${victims.length}${isDiscovering ? " · provisoire" : ""})</h3>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            ${medAcc.canOrient && unoriented > 0 ? `<button type="button" class="btn btn-sm acc" data-crise-orient-all="${esc(c.id)}" title="Orienter automatiquement les ${unoriented} victime(s) restante(s)">🏥 Auto-orienter (${unoriented})</button>` : ""}
            ${medAcc.canEvacuate && readyEvac > 0 ? `<button type="button" class="btn btn-sm acc-green" data-crise-evac-batch="${esc(c.id)}" title="Favorise les véhicules déjà sur place et les hélicoptères pour les UA">🚑 Évacuer (${readyEvac})</button>` : ""}
            ${!isClosed && readyDcd > 0 ? `<button type="button" class="btn btn-sm" data-crise-dcd-batch="${esc(c.id)}" title="Réquisitionner les Pompes Funèbres vers l'IML / Chambre mortuaire du CHU">🕊 Levée de corps IML (${readyDcd})</button>` : ""}
          </div>
        </div>
        ${discoveryBar}
        ${gateNotices.join("")}
        ${medAcc.canSeeTriage ? `
          <div class="crise-triage-summary">
            <span class="cts-pill ua">🔴 UA: ${ua}</span>
            <span class="cts-pill ur">🟡 UR: ${ur}</span>
            <span class="cts-pill eu">🟢 Impliqués: ${eu}</span>
            ${dcd ? `<span class="cts-pill dcd">⚫ DCD: ${dcd}${dcdAdmitted ? ` (${dcdAdmitted} IML)` : ""}</span>` : ""}
            ${shuttlingCount ? `<span class="cts-pill shuttle">⛵ Débarquement côte: ${shuttlingCount}</span>` : ""}
            ${securingCount ? `<span class="cts-pill rescue">${isMarShuttle ? "⛵ Embarquement mer" : "🚒 En extraction"}: ${securingCount}</span>` : ""}
            ${inZoneCount ? `<span class="cts-pill wait">${isMarShuttle ? "🌊 En mer (à secourir)" : "🚨 À dégager"}: ${inZoneCount}</span>` : ""}
            ${examingCount ? `<span class="cts-pill exam">🩺 En examen: ${examingCount}</span>` : ""}
            ${waitingExamCount ? `<span class="cts-pill wait">⏳ À examiner: ${waitingExamCount}</span>` : ""}
            <span class="cts-pill info">🚑 En évacuation: ${inTrans} · 🏥 Admis: ${admitted}</span>
          </div>
          <div class="crise-v-filters">
            <button type="button" class="btn btn-xs ${filterKey === "all" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:all">Toutes (${victims.length})</button>
            ${unrescuedCount ? `<button type="button" class="btn btn-xs ${filterKey === "unrescued" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:unrescued">${isMarShuttle ? "En mer / navette" : "À extraire"} (${unrescuedCount})</button>` : ""}
            ${unexaminedCount ? `<button type="button" class="btn btn-xs ${filterKey === "unexamined" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:unexamined">À examiner (${unexaminedCount})</button>` : ""}
            <button type="button" class="btn btn-xs ${filterKey === "unoriented" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:unoriented">À orienter (${unoriented})</button>
            <button type="button" class="btn btn-xs ${filterKey === "ua" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:ua">UA (${ua})</button>
            <button type="button" class="btn btn-xs ${filterKey === "ur" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:ur">UR (${ur})</button>
            <button type="button" class="btn btn-xs ${filterKey === "transit" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:transit">🚑 En cours d'évacuation (${inTrans})</button>
            <button type="button" class="btn btn-xs ${filterKey === "evac" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:evac">🏥 Admises (${admitted})</button>
            ${dcd ? `<button type="button" class="btn btn-xs ${filterKey === "dcd" ? "acc" : ""}" data-crise-vfilter="${esc(c.id)}:dcd">🕊 DCD (${dcd})</button>` : ""}
          </div>
        ` : `
          <div class="crise-triage-summary locked">
            ${shuttlingCount ? `<span class="cts-pill shuttle">⛵ Navette mer ➔ côte: ${shuttlingCount}</span>` : ""}
            ${securingCount ? `<span class="cts-pill rescue">${isMarShuttle ? "⛵ Embarquement en mer" : "🚒 Extraction / mise en sécurité"}: ${securingCount}</span>` : ""}
            ${inZoneCount ? `<span class="cts-pill wait">${isMarShuttle ? "🌊 En mer (navires / hélicos requis)" : "🚨 À dégager (pompiers / cyno)"}: ${inZoneCount}</span>` : ""}
            <span class="cts-pill info">✅ En sécurité au PMA${isMarShuttle ? " côtier" : ""}: ${victims.length - unrescuedCount}/${victims.length} · Triage &amp; examens dès l'installation SMUR en Phase 2</span>
          </div>
        `}
        <div class="crise-victim-list">
          ${shownVictims.map(v => {
            if (!isClosed && !isVictimSecured(v)) {
              if (v.rescueStatus === "en_debarquement") {
                const ru = v.rescueUnitId && typeof G !== "undefined" && Array.isArray(G.units)
                  ? G.units.find(x => x && x.id === v.rescueUnitId)
                  : null;
                const isAirSh = !!(ru && (ru.air || ["DRAGON", "HELISMUR", "HELIGEND"].includes(ru.t)));
                const shIc = isAirSh ? "🚁" : "⛵";
                const shStart = (ru && ru.legStart) ? ru.legStart : (v.rescueStartedAt || nowUi);
                const shEnd = (ru && ru.legStart && ru.legDur) ? (ru.legStart + ru.legDur) : (v.rescueEndAt || nowUi);
                const totSh = Math.max(1000, shEnd - shStart);
                const remSh = Math.max(0, Math.ceil((shEnd - nowUi) / 1000));
                const pctSh = Math.max(5, Math.min(100, Math.round(((nowUi - shStart) / totSh) * 100)));
                const isFollowedSh = !!(ru && typeof focus !== "undefined" && focus && focus.t === "u" && focus.id === ru.id);
                const shoreLbl = c.shoreName || ("Port / Quai PMA (" + c.commune + ")");
                return `
                  <div class="crise-victim-card shuttle-progress">
                    <div class="cv-head">
                      <div>
                        <span class="cv-tri unk">${shIc}</span>
                        <b>#${esc(v.id)} ${esc(v.name)}</b> <small>(${esc(v.age)} ans)</small>
                      </div>
                      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                        <span class="cv-st shuttle">${shIc} Débarquement côte${v.rescueUnitName ? " · " + esc(v.rescueUnitName) : ""}${remSh > 0 ? " (" + remSh + " s)" : ""}</span>
                        ${ru ? `<button type="button" class="btn btn-xs ${isFollowedSh ? "follow acc" : "acc"}" data-follow="${esc(ru.id)}" title="Suivre la navette mer ➔ côte en direct sur la carte">${isFollowedSh ? "🎯 Suivi" : "🎯 Suivre"}</button>` : ""}
                      </div>
                    </div>
                    <div class="cv-inj">Navette mer ➔ côte vers <b>${esc(shoreLbl)}</b> par ${esc(v.rescueUnitName || "le navire de secours")} — dépôt au PMA côtier puis retour automatique sur le site pour continuer les recherches.</div>
                    <div class="cv-shuttle-bar"><i style="width:${pctSh}%"></i></div>
                  </div>
                `;
              }
              const inSec = v.rescueStatus === "en_securisation";
              const totR = Math.max(1000, (v.rescueEndAt || 0) - (v.rescueStartedAt || 0));
              const remR = inSec && v.rescueEndAt ? Math.max(0, Math.ceil((v.rescueEndAt - nowUi) / 1000)) : 0;
              const pctR = inSec ? Math.max(5, Math.min(100, Math.round(((nowUi - (v.rescueStartedAt || nowUi)) / totR) * 100))) : 0;
              const shoreLbl = c.shoreName || ("la côte (" + c.commune + ")");
              return `
                <div class="crise-victim-card ${inSec ? "rescue-progress" : "triage-locked"}">
                  <div class="cv-head">
                    <div>
                      <span class="cv-tri unk">${inSec ? (isMarShuttle ? "⛵" : "🚒") : (isMarShuttle ? "🌊" : "🚨")}</span>
                      <b>#${esc(v.id)} ${esc(v.name)}</b> <small>(${esc(v.age)} ans)</small>
                    </div>
                    <span class="cv-st ${inSec ? "rescue" : "wait"}">${inSec ? `${isMarShuttle ? "⛵ Embarquement mer" : "🚒 Mise en sécurité"}${v.rescueUnitName ? " · " + esc(v.rescueUnitName) : ""}${remR > 0 ? " (" + remR + " s)" : ""}` : (isMarShuttle ? "🌊 En mer · Navire / Hélico requis" : "🚨 En zone · Secours / Cyno requis")}</span>
                  </div>
                  <div class="cv-inj">${inSec
                    ? (isMarShuttle
                        ? `Repêchage / embarquement en mer par ${esc(v.rescueUnitName || "les secours maritimes")} — navette vers ${esc(shoreLbl)} dès embarquement terminé.`
                        : `Dégagement et extraction hors zone dangereuse par ${esc(v.rescueUnitName || "les pompiers / secours")} — transmission au SMUR dès mise en sécurité.`)
                    : (isMarShuttle
                        ? `Victime localisée en mer sur le site de la catastrophe — un navire ou hélicoptère (SNSM, BLS, Bateau-Pompe, VSM, DRAGON…) doit l'embarquer et la déposer sur la côte (${esc(shoreLbl)}) avant tout examen SMUR.`
                        : "Victime localisée en zone exposée — les pompiers ou équipes cynotechniques doivent d'abord l'extraire et la mettre en sécurité avant tout examen SMUR.")}</div>
                  ${inSec ? `<div class="cv-rescue-bar"><i style="width:${pctR}%"></i></div>` : ""}
                </div>
              `;
            }
            if (!medAcc.canSeeTriage) {
              return `
                <div class="crise-victim-card triage-locked">
                  <div class="cv-head">
                    <div>
                      <span class="cv-tri unk">?</span>
                      <b>#${esc(v.id)} ${esc(v.name)}</b> <small>(${esc(v.age)} ans)</small>
                    </div>
                    <span class="cv-st wait">✅ Mise en sécurité · Attente SMUR</span>
                  </div>
                  <div class="cv-inj">Victime mise en sécurité par les secours — en attente d'examen médical dès l'arrivée du PC Médical / SMUR (Phase 2).</div>
                </div>
              `;
            }
            if (!isClosed && !isVictimExamined(v)) {
              const inExam = v.examStatus === "en_cours";
              const totExam = Math.max(1000, (v.examEndAt || 0) - (v.examStartedAt || 0));
              const remSec = inExam && v.examEndAt ? Math.max(0, Math.ceil((v.examEndAt - nowUi) / 1000)) : 0;
              const pctExam = inExam ? Math.max(5, Math.min(100, Math.round(((nowUi - (v.examStartedAt || nowUi)) / totExam) * 100))) : 0;
              return `
                <div class="crise-victim-card ${inExam ? "exam-progress" : "triage-locked"}">
                  <div class="cv-head">
                    <div>
                      <span class="cv-tri unk">${inExam ? "🩺" : "⏳"}</span>
                      <b>#${v.id} ${esc(v.name)}</b> <small>(${v.age} ans)</small>
                    </div>
                    <span class="cv-st ${inExam ? "exam" : "wait"}">${inExam ? `🩺 Examen en cours${v.examUnitName ? " · " + esc(v.examUnitName) : ""}${remSec > 0 ? " (" + remSec + " s)" : ""}` : "⏳ En attente d'examen PMA"}</span>
                  </div>
                  <div class="cv-inj">${inExam ? `Bilan clinique et constantes en cours par ${esc(v.examUnitName || "l'équipe PMA")} — l'orientation hospitalière sera débloquée à l'issue de l'examen.` : "Victime recensée sur zone — examen médical individuel requis au PMA avant de pouvoir l'orienter vers un hôpital."}</div>
                  ${inExam ? `<div class="cv-exam-bar"><i style="width:${pctExam}%"></i></div>` : ""}
                </div>
              `;
            }
            const vPool = criseHospPool(c, v.pzc);
            const curH = v.hospitalId ? (poolAll.find(x => x.h.id === v.hospitalId)?.h || null) : null;
            const tu = v.transportUnitId && typeof G !== "undefined" && Array.isArray(G.units)
              ? G.units.find(x => x && x.id === v.transportUnitId)
              : null;
            const isTransit = v.status === "en_transport" || v.status === "en_transport_iml";
            const stBadge = v.status === "arrive_hopital"
              ? `<span class="cv-st ok">🏥 Admis${curH ? " · " + esc(curH.n) : ""}</span>`
              : v.status === "admis_iml"
              ? `<span class="cv-st dcd">🏛️ Admis IML${v.imlName ? " · " + esc(v.imlName.replace(/^IML \/ Chambre mortuaire · /i, "")) : ""}</span>`
              : v.status === "en_transport_iml"
              ? `<span class="cv-st dcd">🚐 Levée de corps ➔ IML</span>`
              : v.status === "en_transport"
              ? `<span class="cv-st route">${tu && (tu.t === "DRAGON" || tu.t === "HELISMUR") ? "🚁" : "🚑"} En évacuation${curH ? " ➔ " + esc(curH.n) : ""}</span>`
              : v.triage === "DCD"
              ? `<span class="cv-st dcd">🕊 Décédé · Attente IML</span>`
              : `<span class="cv-st wait">📍 PMA sur place</span>`;

            let transitBoxHtml = "";
            if (isTransit && tu) {
              const spd = (typeof SPEED !== "undefined" && SPEED > 0) ? SPEED : 5;
              const fmtEta = sec => (typeof fmtMinSec === "function") ? fmtMinSec(sec) : (Math.floor(sec / 60) + " min " + (sec % 60) + " s");
              let remSec = 0, totSec = 1, stageTxt = "", pct = 15;
              if (tu.phase === "alert") {
                remSec = Math.max(0, Math.round(((tu.alertUntil || nowUi) - nowUi) / 1000));
                totSec = Math.max(1, (tu.alertDur || 10000) / 1000);
                pct = Math.max(4, Math.min(98, Math.round((1 - remSec / totSec) * 100)));
                stageTxt = `Alerte départ · décollage/départ dans <b>${fmtEta(remSec)}</b>`;
              } else if (tu.phase === "go") {
                remSec = Math.max(0, Math.round((((tu.legStart || nowUi) + (tu.legDur || 0)) - nowUi) / 1000));
                totSec = Math.max(1, (tu.legDur || 10000) / 1000);
                pct = Math.max(4, Math.min(98, Math.round((1 - remSec / totSec) * 100)));
                const gMin = Math.max(1, Math.round(remSec * spd / 60));
                stageTxt = (v.status === "en_transport_iml")
                  ? `En route vers la zone (levée de corps) · arrivée dans <b>${fmtEta(remSec)}</b> <small>(≈ ${gMin} min de jeu)</small>`
                  : `En route vers le PMA pour prise en charge · arrivée dans <b>${fmtEta(remSec)}</b> <small>(≈ ${gMin} min de jeu)</small>`;
              } else if (tu.phase === "toHosp") {
                remSec = Math.max(0, Math.round((((tu.legStart || nowUi) + (tu.legDur || 0)) - nowUi) / 1000));
                totSec = Math.max(1, (tu.legDur || 10000) / 1000);
                pct = Math.max(4, Math.min(98, Math.round((1 - remSec / totSec) * 100)));
                const gMin = Math.max(1, Math.round(remSec * spd / 60));
                const dKm = (typeof km === "function" && Array.isArray(tu.pos) && Array.isArray(tu.to)) ? Math.max(1, Math.round(km(tu.pos, tu.to))) : 0;
                const destLbl = v.status === "en_transport_iml" ? (v.imlName || imlDest.n) : (curH ? curH.n : "l'hôpital");
                stageTxt = `Trajet vers <b>${esc(destLbl)}</b> · arrivée dans <b>${fmtEta(remSec)}</b> <small>(≈ ${gMin} min de jeu${dKm ? " · " + dKm + " km" : ""})</small>`;
              } else {
                stageTxt = "Prise en charge en cours…";
                pct = 50;
              }
              const isFollowed = !!(typeof focus !== "undefined" && focus && focus.t === "u" && focus.id === tu.id);
              const icoVeh = (tu.t === "DRAGON" || tu.t === "HELISMUR") ? "🚁" : (tu.t === "PF" ? "🚐" : "🚑");
              transitBoxHtml = `
                <div class="cv-transit-box ${v.status === "en_transport_iml" ? "iml" : ""}">
                  <div class="cv-transit-top">
                    <div class="cv-transit-info">
                      <span class="cv-transit-veh">${icoVeh} <b>${esc(tu.name)}</b> <small>[${esc(tu.t)}]</small></span>
                      <div class="cv-transit-eta">${stageTxt}</div>
                    </div>
                    <button type="button" class="btn btn-xs ${isFollowed ? "follow acc" : "acc"}" data-follow="${tu.id}" title="Centrer la carte et suivre ${esc(tu.name)} en direct">
                      ${isFollowed ? "🎯 Suivi actif" : "🎯 Suivre"}
                    </button>
                  </div>
                  <div class="cv-transit-bar"><i style="width:${pct}%"></i></div>
                </div>
              `;
            }

            let dcdBoxHtml = "";
            if (v.triage === "DCD" && v.status !== "en_transport_iml" && v.status !== "admis_iml") {
              dcdBoxHtml = `
                <div class="cv-dcd-box">
                  <div class="cv-dcd-txt">
                    <b>Constat de décès médical établi (PMA)</b> — Jamais transporté par VSAV/SAMU : levée de corps par <b>Pompes Funèbres sur réquisition judiciaire</b> vers <b>${esc(imlDest.n)}</b>.
                  </div>
                  ${!isClosed ? `<button type="button" class="btn btn-xs" data-crise-dcd-evac="${esc(c.id)}:${v.id}" title="Réquisitionner un fourgon mortuaire vers l'IML / Chambre mortuaire">🚐 Réquisitionner PF ➔ IML</button>` : ""}
                </div>
              `;
            }

            return `
              <div class="crise-victim-card triage-${esc(v.triage.toLowerCase())}">
                <div class="cv-head">
                  <div>
                    <span class="cv-tri ${esc(v.triage.toLowerCase())}">${esc(v.triage)}</span>
                    <b>#${esc(v.id)} ${esc(v.name)}</b> <small>(${esc(v.age)} ans)</small>
                  </div>
                  ${stBadge}
                </div>
                <div class="cv-inj">${esc(v.complaint)} · <small>PZC ${esc(v.pzc)} · Conscient: ${esc(v.conscious)} · Resp.: ${esc(v.breathing)}${v.examUnitName ? " · Examiné par " + esc(v.examUnitName) : ""}</small></div>
                ${transitBoxHtml}
                ${dcdBoxHtml}
                ${v.triage !== "DCD" && v.status !== "arrive_hopital" && v.status !== "en_transport" ? (
                  medAcc.canOrient ? `
                    <div class="cv-orient">
                      <select data-crise-id="${esc(c.id)}" data-crise-vid="${esc(v.id)}" data-crise-vk="dest">
                        <option value="">-- Orienter vers hôpital (${vPool.filter(x => x.ok && !x.full).length} dispos) --</option>
                        ${vPool.slice(0, 12).map(x => {
                          const pbMark = x.planBlanc ? " [PLAN BLANC]" : "";
                          return `<option value="${esc(x.h.id)}" ${v.hospitalId === x.h.id ? "selected" : ""}>${x.ok ? "✔" : "✖"} ${esc(x.h.n)} (${x.d} km · ${x.free} lits libre(s)${pbMark})</option>`;
                        }).join("")}
                      </select>
                      ${v.status === "sur_place" && v.hospitalId ? `<button type="button" class="btn btn-xs acc-green" data-crise-evac-v="${esc(c.id)}:${esc(v.id)}" title="Priorise un véhicule sur place (et hélicoptères pour les UA)">🚑 Évacuer</button>` : ""}
                    </div>
                    <div class="cv-quick">
                      ${vPool.slice(0, 3).map(x => `
                        <button type="button" class="btn-vhosp ${v.hospitalId === x.h.id ? "selected" : ""}" data-crise-vdest="${esc(c.id)}:${esc(v.id)}:${esc(x.h.id)}">
                          ${x.planBlanc ? "🏥PB" : "🏥"} ${esc(x.h.n)} (${x.d}km·${x.free}l.)
                        </button>
                      `).join("")}
                    </div>
                  ` : `
                    <div class="cv-orient-locked">🔒 Orientation verrouillée : engagez au moins un moyen de transport (VSAV, AMB, UMH, DRAGON…)</div>
                  `
                ) : ""}
              </div>
            `;
          }).join("")}
        </div>
      </div>
    ` : `<div class="sec"><div class="stat">Aucune victime civile sur cette opération préfectorale (${esc(c.title)}).</div></div>`;

    const pendSlots = ph ? ph.slots.filter(s => s.state === "pending").length : 0;
    const props = (!isClosed && ph) ? proposeCrise(c) : [];
    const pendingRadioHtml = !isClosed ? renderCrisePendingRadioHtml(c) : "";
    const invFicheHtml = renderCriseInvestigationBox(c, "fiche");
    return `
      <div class="sec crise-fiche-head">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;flex-wrap:wrap">
          <div>
            <div style="font-size:10px;font-weight:700;color:#d8b4fe;letter-spacing:.4px">🏛️ ${esc(c.planCode)} · ${esc(c.id)}</div>
            <h3 style="margin:2px 0;font-size:13.5px;color:#fff;text-transform:none;letter-spacing:0">${esc(c.icon || "🏛️")} ${esc(c.title)}</h3>
            <div style="font-size:11px;color:#cbd5e1">📍 <b>${esc(c.commune)}</b> · ${esc(c.siteName)}</div>
            ${c.shoreName ? `<div style="font-size:10.5px;color:#7dd3fc;margin-top:2px">⚓ <b>Quai / PMA Portuaire :</b> ${esc(c.shoreName)} <small style="color:#94a3b8">(bateaux &amp; hélicos en mer · véhicules terrestres au quai)</small></div>` : ""}
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm" data-crise-video="${esc(c.id)}" title="Afficher / Rejouer la vidéo d'alerte COD">🎬 Vidéo Direct</button>
            <button type="button" class="btn btn-sm" data-crise-focus="${esc(c.id)}" title="Centrer la carte sur la catastrophe">🎯 Carte</button>
          </div>
        </div>
        ${pendingRadioHtml}
        ${safeCriseAsset(c.mediaImg) ? `
          <div class="crise-fiche-thumb" data-crise-video="${esc(c.id)}" title="Cliquer pour ouvrir le flux vidéo direct COD">
            <img src="${esc(safeCriseAsset(c.mediaImg))}" alt="${esc(c.title)}" loading="lazy">
            <span class="cft-live">● DIRECT CAM · VOIR LA VIDÉO</span>
          </div>
        ` : ""}
        <p style="margin:6px 0 0;font-size:11px;color:#dbeafe;line-height:1.4">${esc(c.brief)}</p>
      </div>
      ${planBlancBanner ? `<div class="sec">${planBlancBanner}</div>` : ""}
      ${!isClosed && ph ? `
        <div class="sec">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
            <h3 style="margin:0">Phase ${c.phaseIdx + 1}/${c.phases.length} · ${esc(ph.title)}</h3>
            <button type="button" class="btn btn-xs" data-open-crise="${esc(c.id)}" data-open-crise-tab="1">🏛️ Vue complète COD</button>
          </div>
          <div style="font-size:11px;color:#e9d5ff;margin-bottom:6px">${esc(ph.order)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${props.length ? `<button type="button" class="btn btn-sm acc-green" data-crise-auto-prop="${esc(c.id)}">⚡ Engager les proposés (${props.length})</button>` : (pendSlots > 0 ? `<button type="button" class="btn btn-sm acc-green" data-crise-auto="${esc(c.id)}">⚡ Engager la phase (${pendSlots} moyens)</button>` : `<span class="stat" style="color:var(--ok)">✔ Tous les créneaux de la phase engagés (${ph.slots.length}/${ph.slots.length})</span>`)}
            <button type="button" class="btn btn-sm acc" data-open-crise-res="${esc(c.id)}" title="Voir et personnaliser les véhicules proposés et renforts dans Ressources">🚒 Proposer / Ressources${pendSlots ? ` (${pendSlots})` : ""}</button>
          </div>
          ${props.length ? `
            <div style="margin-top:6px;font-size:10.5px;color:#cbd5e1">
              <b>Proposés :</b> ${props.slice(0, 6).map(x => `${esc(x.unit.name)} [${esc(x.unit.t)}]`).join(", ")}${props.length > 6 ? ` +${props.length - 6} autres…` : ""}
            </div>
          ` : ""}
        </div>
      ` : ""}
      ${invFicheHtml ? `<div class="sec">${invFicheHtml}</div>` : ""}
      ${victimsSection}
    `;
  }
  window.renderCriseFicheHtml = renderCriseFicheHtml;

  // =========================================================================
  // MESSAGES DES UNITÉS DANS LA ZONE D'APPEL (#callhead / #callbody)
  // =========================================================================
  function renderCriseCallHeadHtml(c){
    if (!c) return '<span class="dot off"></span><b>Aucun appel en ligne</b>';
    const isActive = c.stage === "active";
    const talkCnt = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.filter(u => u.talk && u.mission && u.mission.isCrise && u.mission.criseId === c.id).length
      : 0;
    return `
      <span class="dot ${isActive ? "crise-dot" : "off"}"></span>
      <b>🏛️ COD ${esc(c.id)} · ${esc(c.commune)}</b>
      <span class="stat">${talkCnt ? `📻 ${talkCnt} alerte(s)` : `${(c.messages || []).length} msg`}</span>
      <span class="sp"></span>
      <button type="button" class="btn btn-sm" data-crise-video="${esc(c.id)}" title="Ouvrir le flux vidéo en direct">🎬 Direct</button>
      <button type="button" class="btn btn-sm" data-close-crise-view="1" title="Revenir aux appels 112">✕ Fermer fiche</button>
    `;
  }
  window.renderCriseCallHeadHtml = renderCriseCallHeadHtml;

  function renderCriseCallBodyHtml(c){
    if (!c) return "";
    const msgs = Array.isArray(c.messages) ? c.messages : [];
    const talks = (typeof G !== "undefined" && Array.isArray(G.units))
      ? G.units.filter(u => u.talk && u.mission && u.mission.isCrise && u.mission.criseId === c.id)
      : [];
    const talksHtml = talks.length ? `<div class="crise-call-talks">${talks.map(u => {
      if (u.talk && u.talk.expertAction && typeof renderExpertActionCard === "function") {
        return renderExpertActionCard(u, { compact: true, inFiche: true });
      }
      return (typeof renderRadioTalkCard === "function") ? renderRadioTalkCard(u, { inFiche: true }) : "";
    }).join("")}</div>` : "";

    const draft = (typeof window !== "undefined" && window._criseRadioDrafts && window._criseRadioDrafts[c.id]) || "";
    const hasVictims = Array.isArray(c.victims) && c.victims.length > 0;
    return `
      ${talksHtml}
      <div class="chat crise-chat">
        ${msgs.length ? msgs.map(m => `
          <div class="msg ${m.dir === "out" ? "op" : (m.role === "cod" ? "cod" : "ap")}">
            <small>${esc(m.time)} · ${esc(m.from)}</small>
            ${esc(m.text)}
          </div>
        `).join("") : `<div class="msg cod"><small>COD</small>En attente de messages des unités engagées sur ${esc(c.id)}.</div>`}
      </div>
      <div class="qs crise-qs">
        <button type="button" data-crise-quick-msg="${esc(c.id)}:Demande bilan PMA et état d'avancement">📢 Bilan PMA</button>
        <button type="button" data-crise-quick-msg="${esc(c.id)}:Donnez un point de situation complet">📡 Point situation</button>
        ${hasVictims && c.victims.length >= CRISE_PLAN_BLANC_THRESHOLD && !c.planBlancActive ? `<button type="button" class="acc" data-crise-plan-blanc="${esc(c.id)}">🏥 Activer Plan Blanc</button>` : ""}
        ${c.stage === "active" && currentPhase(c)?.slots.some(s => s.state === "pending") ? `<button type="button" data-crise-auto="${esc(c.id)}">⚡ Engager phase</button>` : ""}
      </div>
      <div class="crise-call-send">
        <input id="inpCriseRadioMsg" data-crise-target="${esc(c.id)}" value="${esc(draft)}" placeholder="Message radio vers les unités / DSM (${esc(c.id)})..." autocomplete="off">
        <button type="button" class="btn btn-sm acc" data-send-crise-radio="${esc(c.id)}">📻 Émettre</button>
      </div>
    `;
  }
  window.renderCriseCallBodyHtml = renderCriseCallBodyHtml;

  // =========================================================================
  // POPUP VIDÉO ANIMÉE RÉALISTE (CANVAS 60FPS + SCÈNE PHOTORÉALISTE)
  // =========================================================================
  let _criseAnimRaf = null;
  let _criseAudioCtx = null;

  function playCriseAlertAudio(){
    try {
      if (typeof SET !== "undefined" && SET.sound === false) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!_criseAudioCtx) _criseAudioCtx = new AC();
      const ctxA = _criseAudioCtx;
      if (ctxA.state === "suspended") ctxA.resume().catch(() => {});
      const now = ctxA.currentTime;
      // Double tonalité COD préfectorale sobre (18-112 / Préfecture)
      [[523.25, 0, 0.18], [659.25, 0.2, 0.22], [783.99, 0.45, 0.35]].forEach(([freq, off, dur]) => {
        const osc = ctxA.createOscillator();
        const gain = ctxA.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + off);
        gain.gain.setValueAtTime(0.001, now + off);
        gain.gain.exponentialRampToValueAtTime(0.07, now + off + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + off + dur);
        osc.connect(gain);
        gain.connect(ctxA.destination);
        osc.start(now + off);
        osc.stop(now + off + dur + 0.02);
      });
    } catch (e) {}
  }

  function closeCriseAlertModal(){
    if (_criseAnimRaf && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(_criseAnimRaf);
      _criseAnimRaf = null;
    }
    if (typeof document !== "undefined" && typeof document.getElementById === "function") {
      const ov = document.getElementById("criseAlertModal");
      if (ov) {
        try {
          const vid = ov.querySelector && ov.querySelector("#criseAlertVideo");
          if (vid) {
            vid.pause();
            vid.removeAttribute("src");
            if (typeof vid.load === "function") vid.load();
          }
        } catch (e) {}
        if (typeof ov.remove === "function") ov.remove();
      }
    }
  }
  window.closeCriseAlertModal = closeCriseAlertModal;

  function startCriseVideoLoop(canvas, c){
    if (!canvas || typeof canvas.getContext !== "function") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width || 1280;
    const H = canvas.height || 720;
    const fx = c.mediaFx || "smoke_fire";
    const img = (typeof Image !== "undefined") ? new Image() : null;
    let imgLoaded = false;
    if (img && c.mediaImg) {
      img.onload = () => { imgLoaded = true; };
      img.src = c.mediaImg;
    }

    const smokePuffs = Array.from({ length: 28 }, (_, i) => ({
      x: W * (0.28 + (i % 7) * 0.08 + Math.random() * 0.05),
      y: H * (0.25 + Math.random() * 0.45),
      vx: -0.25 + Math.random() * 0.55,
      vy: -0.45 - Math.random() * 0.75,
      r: 38 + Math.random() * 68,
      a: 0.14 + Math.random() * 0.22
    }));
    const sparks = Array.from({ length: 42 }, () => ({
      x: Math.random() * W,
      y: H * (0.45 + Math.random() * 0.5),
      vx: (Math.random() - 0.3) * 1.4,
      vy: -0.8 - Math.random() * 1.8,
      s: 1.5 + Math.random() * 2.5
    }));
    const drops = Array.from({ length: 90 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      len: 14 + Math.random() * 26,
      sp: 11 + Math.random() * 12
    }));

    const t0 = Date.now();
    const renderFrame = () => {
      if (!document.getElementById("criseAlertModal")) return;
      const elapsed = (Date.now() - t0) / 1000;

      // Mouvement caméra réaliste drone / caméra poing
      const zoom = 1.04 + Math.sin(elapsed * 0.35) * 0.035;
      const shakeX = Math.sin(elapsed * 13.7) * (fx === "storm_rain" ? 2.4 : 1.1) + Math.cos(elapsed * 4.3) * 1.5;
      const shakeY = Math.cos(elapsed * 11.2) * 1.1;

      ctx.save();
      ctx.fillStyle = "#060e1a";
      ctx.fillRect(0, 0, W, H);

      if (imgLoaded && img) {
        const dw = W * zoom, dh = H * zoom;
        const dx = (W - dw) / 2 + shakeX * 2.2 - Math.sin(elapsed * 0.22) * 16;
        const dy = (H - dh) / 2 + shakeY * 2.2;
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        const grd = ctx.createLinearGradient(0, 0, 0, H);
        grd.addColorStop(0, "#0b1a30");
        grd.addColorStop(1, "#1e1b2e");
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, W, H);
      }

      // Effets atmosphériques et lumineux en temps réel selon catastrophe
      if (fx === "smoke_fire" || fx === "flare_smoke" || fx === "maritime_fire" || fx === "maritime_chem") {
        // Panaches de fumée / nuage chimique animés
        smokePuffs.forEach(p => {
          p.x += p.vx; p.y += p.vy; p.r += 0.14;
          if (p.y < -80 || p.r > 170) {
            p.x = W * (0.25 + Math.random() * 0.45);
            p.y = H * (0.55 + Math.random() * 0.22);
            p.r = 34 + Math.random() * 44;
          }
          const rg = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
          const colBase = fx === "flare_smoke" ? "210,220,235" : (fx === "maritime_chem" ? "190,235,195" : "35,40,48");
          rg.addColorStop(0, `rgba(${colBase},${p.a})`);
          rg.addColorStop(1, `rgba(${colBase},0)`);
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        });
        if (fx !== "maritime_chem") {
          // Braises / étincelles / fusées
          sparks.forEach(s => {
            s.x += s.vx + Math.sin(elapsed * 3 + s.y * 0.02) * 0.4;
            s.y += s.vy;
            if (s.y < H * 0.15) { s.x = W * (0.2 + Math.random() * 0.6); s.y = H * 0.85; }
            ctx.fillStyle = Math.random() > 0.3 ? "rgba(255,155,45,0.85)" : "rgba(255,80,30,0.9)";
            ctx.fillRect(s.x, s.y, s.s, s.s);
          });
        }
      }

      if (fx === "storm_rain" || fx === "flood_rain" || fx === "maritime_storm") {
        ctx.strokeStyle = "rgba(186,230,253,0.34)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const windDx = (fx === "storm_rain" || fx === "maritime_storm") ? -6.5 : -2.5;
        drops.forEach(d => {
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + windDx, d.y + d.len);
          d.x += windDx;
          d.y += d.sp;
          if (d.y > H) { d.y = -20; d.x = Math.random() * (W + 120); }
          if (d.x < -30) d.x += W + 40;
        });
        ctx.stroke();
        // Éclairs de tempête périodiques
        if ((fx === "storm_rain" || fx === "maritime_storm") && Math.sin(elapsed * 2.1) > 0.96) {
          ctx.fillStyle = "rgba(224,242,254,0.26)";
          ctx.fillRect(0, 0, W, H);
        }
      }

      if (fx === "maritime_fire" || fx === "maritime_oil" || fx === "maritime_storm" || fx === "maritime_chem") {
        // Miroitement de la houle & embruns en mer
        ctx.strokeStyle = fx === "maritime_oil" ? "rgba(245,158,11,0.16)" : "rgba(186,230,253,0.18)";
        ctx.lineWidth = 2;
        for (let wi = 0; wi < 8; wi++) {
          const wy = H * (0.52 + wi * 0.055) + Math.sin(elapsed * 2.2 + wi) * 5;
          const wx = ((elapsed * (42 + wi * 6) + wi * 170) % (W + 220)) - 110;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 45, wy - 4, wx + 90, wy);
          ctx.stroke();
        }
      }

      if (fx === "bio_alert" || fx === "maritime_chem" || fx === "maritime_oil") {
        const pulse = (fx === "maritime_oil" ? 0.04 : 0.07) + 0.06 * Math.sin(elapsed * 4.2);
        ctx.fillStyle = fx === "maritime_oil" ? `rgba(245,158,11,${pulse.toFixed(3)})` : `rgba(16,185,129,${pulse.toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
        const scanY = ((elapsed * 140) % H);
        const sg = ctx.createLinearGradient(0, scanY - 22, 0, scanY + 22);
        const scRgb = fx === "maritime_oil" ? "251,191,36" : "52,211,153";
        sg.addColorStop(0, `rgba(${scRgb},0)`);
        sg.addColorStop(0.5, `rgba(${scRgb},0.20)`);
        sg.addColorStop(1, `rgba(${scRgb},0)`);
        ctx.fillStyle = sg;
        ctx.fillRect(0, scanY - 22, W, 44);
      }

      // Halos de gyrophares bleu / rouge / ambre en direct
      const bluePulse = Math.max(0, Math.sin(elapsed * 14));
      const redPulse = Math.max(0, Math.sin(elapsed * 14 + Math.PI));
      const bg = ctx.createRadialGradient(W * 0.22, H * 0.72, 10, W * 0.22, H * 0.72, 260);
      bg.addColorStop(0, `rgba(56,189,248,${0.32 * bluePulse})`);
      bg.addColorStop(1, "rgba(56,189,248,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const rg2 = ctx.createRadialGradient(W * 0.76, H * 0.68, 10, W * 0.76, H * 0.68, 250);
      rg2.addColorStop(0, `rgba(239,68,68,${0.28 * redPulse})`);
      rg2.addColorStop(1, "rgba(239,68,68,0)");
      ctx.fillStyle = rg2;
      ctx.fillRect(0, 0, W, H);

      // Balayage projecteur hélicoptère Dragon / Sécurité Civile
      const beamX = W * (0.5 + Math.sin(elapsed * 0.9) * 0.26);
      const beamGrd = ctx.createRadialGradient(beamX, H * 0.56, 20, beamX, H * 0.56, 220);
      beamGrd.addColorStop(0, "rgba(255,255,240,0.13)");
      beamGrd.addColorStop(1, "rgba(255,255,240,0)");
      ctx.fillStyle = beamGrd;
      ctx.fillRect(0, 0, W, H);

      // Vignette et surimpression caméscope COD / Préfecture
      const vig = ctx.createLinearGradient(0, 0, 0, H);
      vig.addColorStop(0, "rgba(4,10,20,0.65)");
      vig.addColorStop(0.22, "rgba(4,10,20,0)");
      vig.addColorStop(0.75, "rgba(4,10,20,0)");
      vig.addColorStop(1, "rgba(4,10,20,0.88)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // Bandeau inférieur direct
      ctx.fillStyle = "rgba(185,28,28,0.92)";
      ctx.fillRect(24, H - 62, 162, 34);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px 'IBM Plex Sans', sans-serif";
      ctx.fillText("ALERTE PRÉFET · COD", 34, H - 40);

      ctx.fillStyle = "rgba(6,16,32,0.88)";
      ctx.fillRect(190, H - 62, W - 214, 34);
      const disc = ensureCriseDiscovery(c);
      const provTag = (disc && !disc.done && disc.pending.length > 0) ? " (BILAN PROVISOIRE)" : "";
      const ticker = `${c.title.toUpperCase()} — ${c.siteName} (${c.commune}) — ${(c.victims && c.victims.length) ? c.victims.length + " VICTIMES SIGNALÉES" + provTag : c.planCode}   •   CELLULE DE CRISE ACTIVÉE   •   `;
      const tw = ctx.measureText(ticker).width || 700;
      const offset = (elapsed * 95) % tw;
      ctx.save();
      ctx.beginPath();
      ctx.rect(196, H - 62, W - 224, 34);
      ctx.clip();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "600 15px 'IBM Plex Sans', sans-serif";
      ctx.fillText(ticker + ticker, 198 - offset, H - 40);
      ctx.restore();

      ctx.restore();
      if (typeof requestAnimationFrame === "function") {
        _criseAnimRaf = requestAnimationFrame(renderFrame);
      }
    };
    renderFrame();
  }

  function openCriseAlertModal(c){
    if (!c) return;
    if (typeof document === "undefined" || typeof document.createElement !== "function" || !document.body) return;
    // Ignorer dans un DOM simulé headless sans support média
    if (typeof HTMLCanvasElement === "undefined" && typeof HTMLVideoElement === "undefined") return;

    closeCriseAlertModal();
    const victims = Array.isArray(c.victims) ? c.victims : [];
    const disc = ensureCriseDiscovery(c);
    const isDiscovering = !!(disc && !disc.done && disc.pending.length > 0);
    const videoSrc = getCriseVideoSrc(c);
    const webmSrc = videoSrc ? videoSrc.replace(/\.mp4$/i, ".webm") : "";
    const provTag = isDiscovering ? " (BILAN PROVISOIRE)" : "";
    const tickerText = `${c.title.toUpperCase()} — ${c.siteName} (${c.commune}) — ${victims.length ? victims.length + " VICTIMES SIGNALÉES" + provTag : c.planCode}   •   CELLULE DE CRISE ACTIVÉE   •   `;

    const ov = document.createElement("div");
    ov.id = "criseAlertModal";
    ov.className = "crise-video-overlay";
    ov.innerHTML = `
      <div class="crise-video-dialog" role="dialog" aria-modal="true" aria-label="Alerte Catastrophe Préfecture">
        <div class="cvd-top">
          <div class="cvd-live-left">
            <span class="cvd-rec-dot">● EN DIRECT · FLUX SURVOL / TERRAIN</span>
            <span class="cvd-plan">${esc(c.planCode)}</span>
            <span class="cvd-id">${esc(c.id)}</span>
            <span class="cvd-mode-pill" id="cvdModeBadge">${videoSrc ? "🎬 VIDÉO HD" : "🖼️ APERÇU ANIMÉ"}</span>
          </div>
          <button type="button" class="btn btn-sm" id="btnCloseCriseVideo" title="Fermer la fenêtre vidéo">✕ Fermer</button>
        </div>
        <div class="cvd-stage" id="cvdStage">
          ${videoSrc ? `
            <video id="criseAlertVideo" class="cvd-video" autoplay loop muted playsinline preload="auto"${safeCriseAsset(c.mediaImg) ? ` poster="${esc(safeCriseAsset(c.mediaImg))}"` : ""}>
              <source src="${esc(videoSrc)}" type="video/mp4">
              ${webmSrc && webmSrc !== videoSrc ? `<source src="${esc(webmSrc)}" type="video/webm">` : ""}
            </video>
          ` : ""}
          <canvas id="criseAlertCanvas" width="1280" height="720"${videoSrc ? ' style="display:none"' : ""}></canvas>
          <div class="cvd-hud-tl">
            <span>LAT ${Array.isArray(c.pos) ? c.pos[0].toFixed(4) : "?"}° · LON ${Array.isArray(c.pos) ? c.pos[1].toFixed(4) : "?"}°</span>
            <span>CAM-DRONE COD · ${esc(c.commune)}</span>
          </div>
          ${victims.length ? `
            <div class="cvd-hud-tr ${victims.length >= CRISE_PLAN_BLANC_THRESHOLD ? "crit" : ""}">
              <span>👥 ${victims.length} VICTIMES${isDiscovering ? " (PROVISOIRE)" : ""}</span>
              ${victims.length >= CRISE_PLAN_BLANC_THRESHOLD ? `<b>🏥 PLAN BLANC REQUIS (≥${CRISE_PLAN_BLANC_THRESHOLD})</b>` : ""}
            </div>
          ` : ""}
          ${videoSrc ? `
            <div class="cvd-vid-ctrls" id="cvdVidCtrls">
              <button type="button" class="cvd-ctrl-btn" id="btnVidPlayPause" title="Pause / Lecture">⏸</button>
              <button type="button" class="cvd-ctrl-btn" id="btnVidMute" title="Activer / couper le son">🔇</button>
              <button type="button" class="cvd-ctrl-btn" id="btnVidReplay" title="Rejouer depuis le début">↺</button>
              <button type="button" class="cvd-ctrl-btn" id="btnVidFs" title="Plein écran">⛶</button>
            </div>
            <div class="cvd-ticker" id="cvdVideoTicker">
              <span class="cvd-ticker-badge">ALERTE PRÉFET · COD</span>
              <div class="cvd-ticker-track"><span>${esc(tickerText + tickerText)}</span></div>
            </div>
          ` : ""}
        </div>
        <div class="cvd-foot">
          <div class="cvd-brief">
            <b>${c.icon || "🏛️"} ${esc(c.title)}</b> — ${esc(c.siteName)}
            <div style="font-size:11.5px;color:#cbd5e1;margin-top:3px">${esc(c.brief)}</div>
          </div>
          <div class="cvd-btns">
            ${victims.length >= CRISE_PLAN_BLANC_THRESHOLD && !c.planBlancActive ? `<button type="button" class="btn acc-green" id="btnVideoPlanBlanc">🏥 Activer Plan Blanc (≥${CRISE_PLAN_BLANC_THRESHOLD} bl.)</button>` : ""}
            <button type="button" class="btn acc-crise" id="btnVideoOpenFiche">📂 Ouvrir la Fiche Catastrophe &amp; Gérer</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    playCriseAlertAudio();

    const canvas = ov.querySelector("#criseAlertCanvas");
    const vid = ov.querySelector("#criseAlertVideo");
    const badge = ov.querySelector("#cvdModeBadge");
    const ctrls = ov.querySelector("#cvdVidCtrls");
    const ticker = ov.querySelector("#cvdVideoTicker");
    let fellBackToCanvas = false;

    const activateCanvasFallback = () => {
      if (fellBackToCanvas) return;
      fellBackToCanvas = true;
      if (vid) vid.style.display = "none";
      if (ctrls) ctrls.style.display = "none";
      if (ticker) ticker.style.display = "none";
      if (badge) badge.textContent = "🖼️ APERÇU ANIMÉ";
      if (canvas) {
        canvas.style.display = "block";
        startCriseVideoLoop(canvas, c);
      }
    };

    if (vid) {
      let failedSources = 0;
      const sources = vid.querySelectorAll("source");
      const totalSources = Math.max(1, sources.length);
      sources.forEach(srcEl => {
        srcEl.addEventListener("error", () => {
          failedSources++;
          if (failedSources >= totalSources) activateCanvasFallback();
        });
      });
      vid.addEventListener("error", () => activateCanvasFallback());
      vid.addEventListener("loadeddata", () => {
        if (_criseAnimRaf && typeof cancelAnimationFrame === "function") {
          cancelAnimationFrame(_criseAnimRaf);
          _criseAnimRaf = null;
        }
        if (canvas) canvas.style.display = "none";
        vid.style.display = "block";
        if (badge) badge.textContent = "🎬 VIDÉO HD";
      });
      try {
        const p = vid.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch (e) {}

      const bPP = ov.querySelector("#btnVidPlayPause");
      const bMute = ov.querySelector("#btnVidMute");
      const bRep = ov.querySelector("#btnVidReplay");
      const bFs = ov.querySelector("#btnVidFs");
      if (bPP) bPP.onclick = () => {
        if (vid.paused) { vid.play().catch(() => {}); bPP.textContent = "⏸"; }
        else { vid.pause(); bPP.textContent = "▶"; }
      };
      if (bMute) bMute.onclick = () => {
        vid.muted = !vid.muted;
        bMute.textContent = vid.muted ? "🔇" : "🔊";
      };
      if (bRep) bRep.onclick = () => {
        vid.currentTime = 0;
        vid.play().catch(() => {});
        if (bPP) bPP.textContent = "⏸";
      };
      if (bFs) bFs.onclick = () => {
        const stg = ov.querySelector("#cvdStage") || vid;
        if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) {} }
        else if (stg && typeof stg.requestFullscreen === "function") { try { stg.requestFullscreen(); } catch (e) {} }
      };
    } else if (canvas) {
      startCriseVideoLoop(canvas, c);
    }

    const bClose = ov.querySelector("#btnCloseCriseVideo");
    if (bClose) bClose.onclick = () => closeCriseAlertModal();
    ov.addEventListener("click", ev => { if (ev.target === ov) closeCriseAlertModal(); });

    const bOpen = ov.querySelector("#btnVideoOpenFiche");
    if (bOpen) bOpen.onclick = () => {
      closeCriseAlertModal();
      if (typeof openCriseFiche === "function") openCriseFiche(c.id);
      else if (typeof openCriseTab === "function") openCriseTab(c.id);
    };
    const bPb = ov.querySelector("#btnVideoPlanBlanc");
    if (bPb) bPb.onclick = () => {
      activatePlanBlancForCrise(c.id);
      bPb.disabled = true;
      bPb.textContent = "✅ Plan Blanc activé";
    };
  }
  window.openCriseAlertModal = openCriseAlertModal;

  function renderCriseInvestigationBox(c, ctxTag){
    if (!c) return "";
    const inv = ensureCriseInvestigation(c);
    if (!inv) return "";
    const ctx = ctxTag === "fiche" ? "fiche" : "card";
    const tpl = CRISE_SCENARIOS[c.scenId] || {};
    if (!inv.eligible) {
      if (tpl.noInvestigation) return "";
      return `
        <div class="crise-inv-box natural">
          <div class="cib-head">
            <b>🌦️ Origine naturelle · Pas d'enquête judiciaire</b>
            <span class="crise-inv-pill nat">Aléa naturel</span>
          </div>
          <small>${esc(inv.naturalSkipReason || "Catastrophe météorologique ou naturelle — aucune procédure judiciaire ouverte.")}</small>
        </div>
      `;
    }

    if (inv.status === "suspect_detected") {
      return `
        <div class="crise-inv-box suspect">
          <div class="cib-head">
            <b>🚨 Enquête d'origine : SUSPECT / CAUSE CRIMINELLE</b>
            <span class="crise-inv-pill susp">⚖️ Enquête ouverte</span>
          </div>
          <div class="cib-res">
            <b>${esc(inv.originTitle)}</b>
            <small>${esc(inv.conclusionText)}</small>
          </div>
          <div class="cib-foot">
            <small>${inv.enqId ? `Dossier <b>${esc(inv.enqId)}</b> transmis au Parquet &amp; section Enquêtes.` : "Dossier transféré dans la section ⚖️ Enquêtes."}</small>
            <button type="button" class="btn btn-sm acc" data-open-enq="${esc(inv.enqId || "1")}">⚖️ Ouvrir Enquêtes</button>
          </div>
        </div>
      `;
    }

    if (inv.status === "concluded_accidental" || inv.status === "concluded_natural") {
      const catLabel = inv.originCategory === "naturel" ? "Origine naturelle établie" : "Origine accidentelle établie";
      return `
        <div class="crise-inv-box accidental">
          <div class="cib-head">
            <b>✅ Enquête d'origine : ${esc(catLabel)}</b>
            <span class="crise-inv-pill ok">Classé sans suite</span>
          </div>
          <div class="cib-res">
            <b>${esc(inv.originTitle)}</b>
            <small>${esc(inv.conclusionText)}</small>
          </div>
          <small>Aucun suspect ni infraction pénale retenu (${esc(inv.unitName || "OPJ / PTS")}).</small>
        </div>
      `;
    }

    if (inv.status === "enroute" || inv.status === "analyzing") {
      const u = inv.unitId && typeof G !== "undefined" && Array.isArray(G.units) ? G.units.find(x => x.id === inv.unitId) : null;
      let etaTxt = "";
      if (u && typeof remain === "function") etaTxt = ` · ~${fmtMinSec(remain(u))}`;
      else if (inv.endAt) etaTxt = ` · ~${Math.max(1, Math.round((inv.endAt - Date.now()) / 1000))} s`;
      return `
        <div class="crise-inv-box analyzing">
          <div class="cib-head">
            <b>🔬 Enquête d'origine en cours</b>
            <span class="crise-inv-pill work">${inv.status === "enroute" ? "🚓 OPJ/PTS en route" : "🧪 Constatations"}</span>
          </div>
          <small>${esc(inv.unitName || "Cellule COD / Parquet")} · expertise sur ${esc(c.siteName)}${etaTxt}</small>
        </div>
      `;
    }

    const totalPh = Array.isArray(c.phases) ? c.phases.length : 1;
    const isLastOrClosed = c.stage !== "active" || (c.phaseIdx || 0) >= (totalPh - 1);
    if (!isLastOrClosed) {
      return `
        <div class="crise-inv-box none">
          <div class="cib-head">
            <b>🔍 Enquête d'origine post-catastrophe</b>
            <span class="crise-inv-pill wait">Phase finale requise</span>
          </div>
          <small>L'enquête judiciaire / PTS pour établir la cause (${esc(c.title)}) sera activable dès la dernière phase ou après clôture du dispositif.</small>
        </div>
      `;
    }

    const cands = findCriseInvCandidates(c, 10);
    const p = Array.isArray(c.pos) ? c.pos : currentTargetPos(c);
    return `
      <div class="crise-inv-box none">
        <div class="cib-head">
          <b>🔍 Enquête sur l'origine de la catastrophe</b>
          <span class="crise-inv-pill ready">Activable</span>
        </div>
        <small>Déterminez si l'événement est accidentel/naturel ou d'origine suspecte (transfert automatique en ⚖️ Enquêtes si un suspect est identifié).</small>
        <div class="cib-ctrl">
          ${cands.length ? `
            <select id="sel_crise_inv_${ctx}_${esc(c.id)}" class="crise-sel">
              ${cands.map(u => {
                const d = (typeof km === "function" && Array.isArray(u.pos)) ? Math.round(km(u.pos, p)) : "?";
                return `<option value="${esc(u.id)}">${esc(u.name)} [${esc(u.t)}] · ${d} km</option>`;
              }).join("")}
            </select>
            <button type="button" class="btn btn-sm acc" data-crise-inv="${ctx}:${esc(c.id)}">🔍 Lancer l'enquête d'origine</button>
          ` : `
            <button type="button" class="btn btn-sm acc" data-crise-inv="${ctx}:${esc(c.id)}">🔬 Expertise d'origine (COD / Parquet)</button>
          `}
        </div>
      </div>
    `;
  }
  window.renderCriseInvestigationBox = renderCriseInvestigationBox;

  // =========================================================================
  // VUE COMPLÈTE CELLULE DE CRISE (#pane tab === "crise")
  // =========================================================================
  function slotStateBadge(slot){
    const u = slot.unitId && Array.isArray(G.units) ? G.units.find(x => x.id === slot.unitId) : null;
    if (slot.state === "done") return `<span class="crise-st done">✅ Validé (${esc(slot.unitName || "OK")})</span>`;
    if (slot.state === "escort") {
      const rem = u && typeof remain === "function" ? fmtMinSec(remain(u)) : "";
      return `<span class="crise-st escort">🚔 Cortège en mouvement${rem ? " · " + rem : ""}</span>`;
    }
    if (slot.state === "onscene") {
      const rem = u && typeof remain === "function" ? fmtMinSec(remain(u)) : "";
      if (u && u.phase === "maritime_to_shore") return `<span class="crise-st escort">⛵ Navette débarquement côte${rem ? " · " + rem : ""}</span>`;
      if (u && u.phase === "maritime_return_sea") return `<span class="crise-st escort">⛵ Retour zone mer${rem ? " · " + rem : ""}</span>`;
      return `<span class="crise-st scene">⚙️ En opération${rem ? " · " + rem : ""}</span>`;
    }
    if (slot.state === "enroute") {
      const rem = u && typeof remain === "function" ? fmtMinSec(remain(u)) : "";
      const stTxt = u && u.phase === "alert" ? "⏳ Rassemblement" : "🚨 En route";
      return `<span class="crise-st route">${stTxt}${rem ? " · " + rem : ""}</span>`;
    }
    return `<span class="crise-st wait">⭕ Moyen attendu</span>`;
  }

  function renderCriseCard(c){
    const ph = currentPhase(c);
    const isClosed = c.stage !== "active";
    const pendingInPhase = ph ? ph.slots.filter(s => s.state === "pending").length : 0;
    const disc = ensureCriseDiscovery(c);
    const isDiscovering = !!(disc && !disc.done && disc.pending.length > 0);
    const vCount = Array.isArray(c.victims) ? c.victims.length : 0;

    let escortHtml = "";
    if (c.isEscort && Array.isArray(c.routePoints)) {
      escortHtml = `
        <div class="crise-escort-bar">
          <div style="font-size:11px;font-weight:700;color:#bae6fd;margin-bottom:5px">🚔 Itinéraire officiel sécurisé du cortège VIP</div>
          <div class="crise-escort-steps">
            ${c.routePoints.map((wp, idx) => {
              const reached = isClosed || c.phaseIdx > idx || (c.phaseIdx === idx && idx === 0);
              return `<div class="ces-wp ${reached ? "ok" : ""}"><b>${idx + 1}.</b> ${esc(wp.label || wp.name)}</div>`;
            }).join('<span class="ces-arrow">➜</span>')}
          </div>
        </div>
      `;
    }

    let phasesHtml = "";
    if (!isClosed && ph) {
      phasesHtml = `
        <div class="crise-stepper">
          ${c.phases.map((p, idx) => `
            <div class="cs-step ${idx < c.phaseIdx ? "done" : (idx === c.phaseIdx ? "active" : "")}">
              Phase ${idx + 1} · ${esc(p.title)}
            </div>
          `).join("")}
        </div>
        <div class="crise-order-box">
          <div><b>📢 Ordre du Préfet :</b> ${esc(ph.order)}</div>
          <div class="crise-order-actions">
            ${pendingInPhase > 0 ? `<button type="button" class="btn btn-sm acc-green" data-crise-auto="${esc(c.id)}" title="Mobiliser automatiquement les engins les plus proches pour cette phase">⚡ Engager la phase (${pendingInPhase})</button>` : ""}
            <button type="button" class="btn btn-sm" data-crise-next="${esc(c.id)}" title="Forcer la validation immédiate de cette phase (mode secours)">⏭ Valider l'étape</button>
          </div>
        </div>
        <div class="crise-slots">
          ${ph.slots.map(slot => {
            const cands = slot.state === "pending" ? findCandidatesForCriseSlot(c, slot, 12) : [];
            return `
              <div class="crise-slot-row ${esc(slot.state)}">
                <div class="csr-info">
                  <b>${esc(slot.label)}</b>
                  <small>Types conseillés : ${esc(slot.accept.join(" / "))}</small>
                </div>
                <div class="csr-ctrl">
                  ${slotStateBadge(slot)}
                  ${slot.state === "pending" ? (cands.length ? `
                    <select id="sel_crise_${esc(c.id)}_${esc(slot.id)}" class="crise-sel">
                      ${cands.map(u => {
                        const d = (typeof km === "function" && Array.isArray(u.pos)) ? Math.round(km(u.pos, currentTargetPos(c))) : "?";
                        const tag = u.renfort ? ` · Hors-dépt (${esc(u.renfortDept || "Renfort")})` : "";
                        return `<option value="${esc(u.id)}">${esc(u.name)} [${esc(u.t)}] · ${d} km${tag}</option>`;
                      }).join("")}
                    </select>
                    <button type="button" class="btn btn-sm acc" data-crise-eng="${esc(c.id)}:${esc(slot.id)}">⚡ Engager</button>
                  ` : `<span class="crise-nou">Aucun moyen libre — utilisez « ⏭ Valider l'étape » ou libérez un engin</span>`) : ""}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    return `
      <div class="crise-card sev-${esc(c.severity || "majeur")} ${isClosed ? "closed" : ""}">
        <div class="crise-card-head">
          <div class="cch-title">
            <span class="cch-ico">${esc(c.icon || "🏛️")}</span>
            <div>
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
                <b style="color:#fff;font-size:14px">${esc(c.id)} · ${esc(c.title)}</b>
                <span class="crise-plan-pill">${esc(c.planCode)}</span>
                <span class="crise-sev-pill sev-${esc(c.severity)}">${esc(c.severityLabel)}</span>
                ${vCount > 0 ? `<span class="crise-sev-pill" style="background:#172554;border:1px solid #60a5fa;color:#dbeafe">👥 ${vCount} victimes${isDiscovering ? " (provisoire)" : ""}</span>` : ""}
                ${c.planBlancActive ? `<span class="crise-sev-pill" style="background:#064e3b;border:1px solid #10b981;color:#d1fae5">🏥 PLAN BLANC ACTIF</span>` : (vCount >= CRISE_PLAN_BLANC_THRESHOLD ? `<span class="crise-sev-pill sev-critique">⚠️ PLAN BLANC REQUIS</span>` : "")}
              </div>
              <div class="cch-sub">
                <span>🏛️ ${esc(c.authority)}</span> ·
                <span>📍 <b>${esc(c.commune)}</b> — ${esc(c.siteName)}</span>
              </div>
            </div>
          </div>
          <div class="cch-btns">
            <button type="button" class="btn btn-sm acc" data-open-crise="${esc(c.id)}" title="Ouvrir la fiche catastrophe & orientation victimes">📂 Fiche</button>
            <button type="button" class="btn btn-sm" data-crise-video="${esc(c.id)}" title="Aperçu vidéo direct catastrophe">🎬 Direct</button>
            <button type="button" class="btn btn-sm" data-crise-focus="${esc(c.id)}" title="Centrer la carte sur le théâtre d'opération">🎯 Carte</button>
            ${!isClosed && vCount >= CRISE_PLAN_BLANC_THRESHOLD && !c.planBlancActive ? `<button type="button" class="btn btn-sm acc-green" data-crise-plan-blanc="${esc(c.id)}" title="Activer le Plan Blanc dans les hôpitaux à proximité">🏥 Plan Blanc</button>` : ""}
            ${!isClosed ? `<button type="button" class="btn btn-sm red" data-crise-dismiss="${esc(c.id)}" title="Lever le dispositif préfectoral par anticipation">✖ Clore</button>` : `<span class="crise-closed-pts">+${c.scoreAwarded || 0} pts</span>`}
          </div>
        </div>
        <p class="crise-brief">${esc(c.brief)}</p>
        ${escortHtml}
        ${phasesHtml}
        ${renderCriseInvestigationBox(c, "card")}
        <details class="crise-journal-details" ${!isClosed ? "open" : ""}>
          <summary>📜 Journal de Commandement COD (${(c.journal || []).length})</summary>
          <div class="crise-journal">
            ${(c.journal || []).slice().reverse().map(j => `
              <div class="cj-row"><span class="cj-t">${esc(j.time)}</span><span>${esc(j.ic || "🏛️")}</span><span>${esc(j.txt)}</span></div>
            `).join("")}
          </div>
        </details>
      </div>
    `;
  }

  function criseResPane(c){
    if (!c) return "";
    const ph = currentPhase(c);
    const props = c.stage === "active" ? proposeCrise(c) : [];
    const pendCount = ph ? (ph.slots || []).filter(s => s.state === "pending").length : 0;
    const bodyF = (typeof window !== "undefined" && window._criseResBody) || "all";
    const q = (typeof window !== "undefined" && window._criseResQ) || "";
    const p = currentTargetPos(c);
    const dist = u => (typeof km === "function" && Array.isArray(u.pos)) ? Math.round(km(u.pos, p)) : 0;
    const bodyOf = u => {
      if (["SNSM","GMAR","POLMAR","BATEAU_POMPE","BLS","VSM","BFL"].includes(u.t)) return "mer";
      if (["PCM","VLDSM","SMUR","UMH","HELISMUR","AMB","ASSU","AR","VSL","CUMP"].includes(u.t)) return "sante";
      if (["POLICE","GEND","PM","MOTO","MOTOPN","PSIG","VRI","VLTP","OPJ","GIGN","RAID","DEMIN","CYNOFDO","MOBILAB","VBMO","VMO","ELE","TPI","NEGO"].includes(u.t)) return "fdo";
      if (["DIRNO","DIR","DENEIG","SALEUSE","BALAY","HYDROC","VDEP","ENEDIS","NACELLE","GAZ","EAU","DEP"].includes(u.t)) return "net";
      return "sp";
    };
    const idleUnits = (typeof G !== "undefined" && Array.isArray(G.units) ? G.units : [])
      .filter(u => unitIsIdle(u))
      .filter(u => bodyF === "all" || bodyOf(u) === bodyF)
      .filter(u => !q || (`${u.name} ${u.t} ${u.st || ""}`).toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => (!!a.renfort - !!b.renfort) || (dist(a) - dist(b)));

    return `
      <div class="sec-top-bar crise-top-bar" style="margin-bottom:8px">
        <div>
          <h3 style="margin:0;color:#fff;font-size:15px">🚒 Moyens proposés &amp; Renforts · ${esc(c.id)} (${esc(c.title)})</h3>
          <small style="color:var(--mut)">${ph ? `Phase ${c.phaseIdx + 1}/${c.phases.length} · ${esc(ph.title)}` : "Dispositif clôturé"} · Personnalisez les véhicules avant ou pendant le déclenchement</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm" data-open-crise="${esc(c.id)}">📂 Fiche ${esc(c.id)}</button>
          <button type="button" class="btn btn-sm" data-open-crise="${esc(c.id)}" data-open-crise-tab="1">🏛️ Vue COD</button>
        </div>
      </div>

      ${c.stage === "active" && ph ? `
        <div class="prop-box" style="margin-bottom:10px">
          <div class="prop-head">
            <div>
              <b>⚡ Moyens proposés pour la Phase ${c.phaseIdx + 1} (${props.length}/${pendCount} créneaux)</b>
              <div style="font-size:11px;color:#cbd5e1;margin-top:2px">${esc(ph.order)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${(c.removedPropSlotIds && c.removedPropSlotIds.length) ? `<button type="button" class="btn btn-sm" data-crise-reset-prop="${esc(c.id)}">↺ Réinitialiser (${c.removedPropSlotIds.length} retiré)</button>` : `<button type="button" class="btn btn-sm" data-crise-reset-prop="${esc(c.id)}">↺ Recalculer</button>`}
              ${props.length ? `<button type="button" class="btn btn-sm acc-green" data-crise-auto-prop="${esc(c.id)}">🚨 DÉCLENCHER TOUT (${props.length})</button>` : ""}
            </div>
          </div>
          ${props.length ? `
            <div class="prop-grid">
              ${props.map(({ slot, unit, dist: d }) => `
                <div class="prop-auto-card">
                  <div class="pac-top">
                    <span class="pac-type">${esc(unit.t)}</span>
                    <b>${esc(unit.name)}</b>
                    <span class="pac-dist">${d} km</span>
                  </div>
                  <div class="pac-sub">Créneau : <b>${esc(slot.label)}</b> · ${esc(unit.st || "")}${unit.renfort ? " (Renfort)" : ""}</div>
                  <div class="pac-btns">
                    <button type="button" class="btn btn-xs acc-green" data-crise-eng-slot="${esc(c.id)}:${esc(slot.id)}:${esc(unit.id)}">⚡ Engager</button>
                    <button type="button" class="btn btn-xs" data-crise-swap-prop="${esc(c.id)}:${esc(slot.id)}">🔄 Remplacer</button>
                    <button type="button" class="btn btn-xs red" data-crise-remove-prop="${esc(c.id)}:${esc(slot.id)}">🗑 Retirer</button>
                  </div>
                </div>
              `).join("")}
            </div>
          ` : `<div class="stat" style="padding:8px">Tous les créneaux de cette phase sont déjà engagés ou retirés de la proposition. Vous pouvez réinitialiser ou engager des renforts libres ci-dessous.</div>`}
        </div>
      ` : ""}

      <div class="crise-res-free">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
          <b>🚒 Engager un véhicule ou renfort supplémentaire (${idleUnits.length} dispo(s))</b>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            ${[["all","Tous"],["mer","⚓ Mer/Nautique"],["sp","🔥 Pompiers"],["sante","🚑 Santé/SMUR"],["fdo","🚓 FDO"],["net","🚧 Réseaux/Voirie"]].map(([k,lbl]) =>
              `<button type="button" class="btn btn-xs ${bodyF === k ? "acc" : ""}" data-crise-res-filter="${k}">${lbl}</button>`
            ).join("")}
            <input type="search" id="inpCriseResQ" value="${esc(q)}" placeholder="Filtrer engin / caserne..." style="min-width:160px">
          </div>
        </div>
        <div class="crise-free-list">
          ${idleUnits.slice(0, 60).map(u => `
            <div class="crise-free-row">
              <div>
                <span class="pac-type">${esc(u.t)}</span>
                <b>${esc(u.name)}</b>
                <small style="color:var(--mut)">${esc(u.st || "")} · ${dist(u)} km${u.renfort ? " · Renfort hors-dépt" : ""}</small>
              </div>
              <button type="button" class="btn btn-xs acc" data-crise-eng-unit="${esc(c.id)}:${u.id}">🚨 Envoyer sur ${esc(c.id)}</button>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }
  window.criseResPane = criseResPane;

  function crisePane(){
    ensureCriseStore();
    const list = G.crises || [];
    const active = list.filter(c => c && c.stage === "active");
    const closed = list.filter(c => c && c.stage !== "active");
    const di = deptInfo();

    const scenOpts = Object.values(CRISE_SCENARIOS).map(s => {
      const vicInfo = Array.isArray(s.victimsRange) && s.victimsRange[1] > 0
        ? ` · ${s.victimsRange[0]}–${s.victimsRange[1]} bl.`
        : (s.victimsCount ? ` · ${s.victimsCount} bl.` : "");
      const seaTag = s.isMaritime ? " · 🌊 Mer" : "";
      return `<option value="${esc(s.id)}">${s.icon} ${esc(s.title)} (${esc(s.planCode)}${seaTag}${vicInfo})</option>`;
    }).join("");

    const autoOn = (typeof SET !== "undefined" && typeof SET.criseAutoEnabled !== "undefined") ? !!SET.criseAutoEnabled : true;
    const intervalMin = (typeof SET !== "undefined" && typeof SET.criseIntervalMin === "number") ? Math.max(15, SET.criseIntervalMin) : 90;
    const elapsedMin = Math.max(0, Math.floor((Date.now() - (G.lastCriseSpawnAt || Date.now())) / 60000));
    const remMin = Math.max(1, intervalMin - elapsedMin);

    let h = `
      <div class="sec-top-bar crise-top-bar">
        <div>
          <h3 style="margin:0;color:#fff;font-size:16px;font-weight:700">🏛️ Cellule de Crise Préfectorale · COD (${esc(di.nom)})</h3>
          <small style="color:var(--mut)">Plans ORSEC, NOVI, Vigipirate, PPI SEVESO &amp; Plan Blanc (dès 40 victimes) · Déclenchés exclusivement sur ordre du Préfet</small>
          <div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px">
            <span style="padding:2px 8px;border-radius:999px;background:${autoOn ? "rgba(56,189,248,0.14)" : "rgba(148,163,184,0.14)"};border:1px solid ${autoOn ? "rgba(56,189,248,0.4)" : "rgba(148,163,184,0.35)"};color:${autoOn ? "#bae6fd" : "#cbd5e1"}">
              ${autoOn
                ? `⏱ Auto : 1 crise max / <b>${intervalMin} min</b> réelles${active.length ? " · crise en cours" : ((G.handled || 0) < 3 ? " · active après 3 inter." : ` · prochaine dans ~${remMin} min`)}`
                : `🔕 Déclenchement auto désactivé (mode manuel uniquement)`}
            </span>
            <button type="button" class="btn btn-xs" data-crise-toggle-auto="1" title="Activer ou désactiver les catastrophes automatiques du Préfet">${autoOn ? "🔕 Passer en manuel" : "🔔 Réactiver auto"}</button>
            <button type="button" class="btn btn-xs" data-crise-open-settings="1" title="Régler la fréquence des catastrophes dans les paramètres">⚙ Régler fréquence</button>
          </div>
        </div>
        <div class="crise-launch-bar">
          <select id="sel_crise_scen" class="crise-scen-sel" title="Choisir le scénario de crise à activer par le Préfet">
            <option value="">🎲 Aléatoire (Préfet)</option>
            ${scenOpts}
          </select>
          <button type="button" class="btn acc-crise" data-crise-launch="1">🏛️ Déclencher (Ordre du Préfet)</button>
        </div>
      </div>
    `;

    if (!active.length) {
      h += `
        <div class="empty crise-empty">
          <b>Aucune crise préfectorale active pour le moment.</b><br>
          Les plans majeurs (<i>incendie sur paquebot de croisière, marée noire POLMAR, naufrage / collision de ferry, cargo chimique / conteneurs toxiques en mer, déraillement de train, attentat, alerte épidémie / NRBC-Bio, effondrement d'immeuble, méga-feu de forêt, carambolage autoroutier, tempête, inondation, manifestation, protection &amp; escorte VIP, crash d'avion, accident SEVESO</i>) sont activés <b>directement par le Préfet</b> et n'apparaissent jamais comme un appel téléphonique entrant.<br>
          Vous pouvez en déclencher un immédiatement avec le sélecteur ci-dessus ou attendre une réquisition automatique du Préfet.
        </div>
      `;
    } else {
      h += `<div class="sec-section-title">🚨 Crises préfectorales actives (${active.length})</div>`;
      h += `<div class="crise-list">${active.map(renderCriseCard).join("")}</div>`;
    }

    if (closed.length) {
      h += `<div class="sec-section-title" style="margin-top:14px">🗂️ Plans levés &amp; Historique COD (${closed.length})</div>`;
      h += `<div class="crise-list">${closed.map(renderCriseCard).join("")}</div>`;
    }
    return h;
  }
  window.crisePane = crisePane;

  window.CRISE_SCENARIOS = CRISE_SCENARIOS;
})();
