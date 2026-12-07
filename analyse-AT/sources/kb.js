// Base de connaissances pour les suggestions d'analyse (méthode des 5 Pourquoi)
// Catégories : I=Individu, T=Tâche, Me=Méthode, Ma=Matériel, Mi=Milieu, O=Organisation
// Cause : [id, catégorie, profondeur (1=cause directe, 2=contributive, 3=organisationnelle), texte, [causes suivantes]]
// Mesure : [niveau (1=supprimer le risque, 2=protection collective/technique, 3=organisation, 4=formation/information, 5=EPI), texte, [causes traitées]]
const KB = {
  cats: { I: "Individu", T: "Tâche", Me: "Méthode", Ma: "Matériel", Mi: "Milieu", O: "Organisation" },
  levels: { 1: "Supprimer le risque", 2: "Protection collective", 3: "Organisation", 4: "Formation / info", 5: "Protection individuelle" },
  questions: {
    I: ["La personne connaissait-elle le risque ?", "Était-elle formée à cette tâche ? Depuis quand ?", "Était-elle nouvelle, remplaçante, intérimaire ?", "Fatigue, état de santé, restriction médicale ?", "Pourquoi ce comportement paraissait-il logique sur le moment ?"],
    T: ["La tâche était-elle habituelle ou occasionnelle ?", "Était-elle réalisée dans l’urgence ?", "A-t-elle été interrompue ou faite en même temps qu’une autre ?", "Le temps prévu était-il suffisant ?"],
    Me: ["Existe-t-il un mode opératoire ? Est-il connu ?", "Était-il appliqué ? Sinon, pourquoi ?", "La façon de faire réelle diffère-t-elle de la façon prévue ?"],
    Ma: ["Le matériel était-il adapté à la tâche ?", "Était-il disponible, à proximité, en bon état ?", "Est-il vérifié / entretenu régulièrement ?", "Un défaut avait-il déjà été signalé ?"],
    Mi: ["État du sol, éclairage, encombrement ?", "Espace suffisant pour travailler ?", "Température, bruit, météo ?", "Présence d’autres personnes (usagers, collègues) ?"],
    O: ["L’effectif était-il celui prévu ?", "Les consignes étaient-elles transmises (écrit / oral) ?", "Le risque figure-t-il dans le DUERP ? Une action était-elle prévue ?", "Des incidents similaires ont-ils déjà eu lieu ?", "Qui valide l’organisation de cette tâche ?"]
  },
  fieldHelp: {
    indiv: ["Fonction, ancienneté au poste, formations suivies (PRAP, SST, gestes et postures…)", "Connaissance du risque et des consignes", "Aptitude / restrictions médicales éventuelles", "État au moment des faits : fatigue, fin de poste, stress", "Autres personnes présentes (collègues, personnes accompagnées) et leur rôle"],
    tache: ["Tâche habituelle ou exceptionnelle ?", "Prévue au planning ou imprévue ?", "Réalisée seul(e) ou à plusieurs ?", "Contraintes de temps, interruptions"],
    meth: ["Comment la tâche est-elle censée être faite ?", "Comment a-t-elle été faite réellement ce jour-là ?", "Existe-t-il un mode opératoire écrit ?", "Écarts entre le prescrit et le réel et leurs raisons"],
    mat: ["Matériel / outil / produit / équipement utilisé", "Était-il adapté, disponible, en bon état ?", "Aide technique prévue (lève-personne, chariot…) : utilisée ou non ?", "EPI prévus et portés ?"],
    milieu: ["Lieu exact (pièce, extérieur, véhicule…)", "Sol, éclairage, encombrement, espace disponible", "Bruit, température, météo", "Ambiance : présence de public, agitation, horaires"]
  },
  lesions: {
    siege: ["Dos / lombaires", "Épaule", "Bras", "Poignet", "Main", "Doigt(s)", "Tête", "Visage", "Œil", "Cou / nuque", "Genou", "Cheville", "Pied", "Jambe", "Multiples"],
    nature: ["Contusion", "Entorse", "Plaie", "Coupure", "Brûlure", "Fracture", "Lumbago", "Douleur musculaire", "Morsure", "Griffure", "Piqûre", "Projection oculaire", "Choc psychologique", "Hématome"]
  },
  themes: [
    {
      id: "chute", label: "Chute de plain-pied",
      re: /(chut|glisse|glissad|trebuch|tombe|perdu l.equilibre|desequilibr|sol mouille|sol humide|flaque|verglas|sol gras|pied pris|tordu la cheville|tordu le pied)/g,
      causes: [
        ["ch_sol", "Mi", 1, "Sol mouillé ou glissant à l’endroit de la chute", ["ch_nett", "ch_fuite", "ch_balise"]],
        ["ch_obst", "Mi", 1, "Obstacle ou encombrement au sol (câble, carton, chariot, objet laissé)", ["ch_rang", "g_stock"]],
        ["ch_chauss", "I", 1, "Chaussures inadaptées (non antidérapantes, ouvertes)", ["ch_epi", "ch_regle"]],
        ["ch_ecl", "Mi", 1, "Éclairage insuffisant ou en panne", ["g_maint"]],
        ["ch_degr", "Mi", 1, "Revêtement de sol dégradé, dénivelé ou seuil non signalé", ["g_maint"]],
        ["ch_prec", "T", 1, "Déplacement rapide ou précipité (urgence, appel, sonnette)", ["g_effectif", "g_interr"]],
        ["ch_vue", "T", 1, "Charge portée masquant la vue du sol", ["mn_aide"]],
        ["ch_meteo", "Mi", 1, "Conditions extérieures (pluie, feuilles, verglas, neige)", ["ch_sel"]],
        ["ch_nett", "O", 2, "Nettoyage des sols programmé pendant les heures de passage", ["ch_plan"]],
        ["ch_fuite", "Ma", 2, "Fuite (eau, machine, toiture) non réparée", ["g_maint"]],
        ["ch_balise", "Me", 2, "Panneau « sol glissant » absent ou non utilisé", ["g_encadr"]],
        ["ch_rang", "O", 2, "Pas de zone de rangement définie : matériel laissé dans les circulations", ["g_stock"]],
        ["ch_epi", "O", 2, "Chaussures antidérapantes non fournies par l’établissement", ["g_budget"]],
        ["ch_regle", "O", 3, "Port de chaussures adaptées non défini dans les règles du service", []],
        ["ch_sel", "O", 2, "Pas de procédure de salage / déneigement ou de ramassage des feuilles", []],
        ["ch_plan", "O", 3, "Planning d’entretien non concerté avec les équipes", []]
      ],
      measures: [
        [2, "Poser un revêtement de sol antidérapant dans la zone", ["ch_sol"]],
        [2, "Améliorer l’éclairage (détecteurs de présence, remplacement des luminaires)", ["ch_ecl"]],
        [2, "Réparer le sol, supprimer ou signaler le seuil / dénivelé", ["ch_degr"]],
        [3, "Décaler les horaires de nettoyage des sols hors des heures de passage", ["ch_nett", "ch_plan"]],
        [3, "Utiliser systématiquement le panneau « sol glissant » lors du lavage", ["ch_balise", "ch_sol"]],
        [3, "Définir des zones de rangement et garder les circulations dégagées", ["ch_obst", "ch_rang"]],
        [3, "Mettre en place une procédure hivernale (salage, déneigement, feuilles)", ["ch_meteo", "ch_sel"]],
        [2, "Faire réparer la fuite et contrôler l’équipement en cause", ["ch_fuite"]],
        [5, "Fournir des chaussures antidérapantes et rendre leur port obligatoire", ["ch_chauss", "ch_epi", "ch_regle"]]
      ],
      exist: ["Panneaux « sol glissant » disponibles", "Chaussures de travail fournies", "Plan de nettoyage existant", "Éclairage des circulations"]
    },
    {
      id: "hauteur", label: "Chute de hauteur / escalier",
      re: /(echelle|escabeau|marchepied|tabouret|monte sur|monter sur|en hauteur|escalier|marche d|quai|toit|mezzanine|rayonnage haut|etagere haute)/g,
      causes: [
        ["ha_impro", "Ma", 1, "Moyen improvisé (chaise, tabouret, carton) utilisé pour accéder en hauteur", ["ha_dispo", "ha_stock"]],
        ["ha_defect", "Ma", 1, "Escabeau / échelle en mauvais état ou instable", ["ha_verif"]],
        ["ha_esc", "Mi", 1, "Escalier sans main courante, nez de marche usés ou mal éclairés", ["g_maint"]],
        ["ha_mains", "T", 1, "Mains occupées (objet porté) en montant ou en descendant", ["mn_aide"]],
        ["ha_dispo", "O", 2, "Escabeau ou plateforme adaptée non disponible à proximité", ["g_budget"]],
        ["ha_stock", "O", 2, "Objets d’usage courant stockés en hauteur", ["g_stock"]],
        ["ha_verif", "O", 2, "Pas de vérification périodique des échelles et escabeaux", []]
      ],
      measures: [
        [1, "Réorganiser le stockage : objets courants entre hanches et épaules", ["ha_stock", "ha_impro"]],
        [2, "Acheter une plateforme individuelle roulante (PIRL) ou un escabeau à garde-corps", ["ha_impro", "ha_dispo", "ha_defect"]],
        [2, "Installer main courante et bandes antidérapantes sur les marches", ["ha_esc"]],
        [3, "Vérifier périodiquement les moyens d’accès en hauteur (registre)", ["ha_verif", "ha_defect"]],
        [4, "Rappeler l’interdiction des moyens improvisés (chaises, tabourets)", ["ha_impro"]]
      ],
      exist: ["Escabeau disponible dans le service", "Main courante dans l’escalier"]
    },
    {
      id: "manut", label: "Manutention de charges",
      re: /(port(e|er|ait|ant)? (de |d.une |une |des )?(charge|carton|caisse|sac)|soulev|carton|caisse|lourd|manutention|chariot|pousse|tire |tirer|lumbago|dos|lomb|hernie|livraison|poubelle|conteneur|container)/g,
      causes: [
        ["mn_poids", "T", 1, "Charge trop lourde ou encombrante pour une personne", ["mn_aide", "mn_cond"]],
        ["mn_post", "Me", 1, "Posture contraignante (dos penché, torsion, bras tendus)", ["mn_haut", "mn_form"]],
        ["mn_aide", "Ma", 1, "Aide à la manutention absente ou non utilisée (chariot, diable, transpalette)", ["mn_loin", "g_budget"]],
        ["mn_rep", "T", 1, "Manutentions répétées sans pause ni rotation", ["g_effectif", "tm_rot"]],
        ["mn_char", "Ma", 1, "Chariot / conteneur en mauvais état ou surchargé", ["g_maint"]],
        ["mn_loin", "O", 2, "Aide à la manutention disponible mais éloignée ou partagée entre services", ["g_budget"]],
        ["mn_cond", "O", 2, "Conditionnement des livraisons non adapté (colis trop lourds)", []],
        ["mn_haut", "Mi", 2, "Plan de travail ou zone de stockage à une hauteur inadaptée", ["g_budget"]],
        ["mn_form", "O", 2, "Formation gestes et postures / PRAP absente ou ancienne", ["g_planform"]]
      ],
      measures: [
        [2, "Mettre à disposition des aides à la manutention au plus près du poste", ["mn_aide", "mn_loin", "mn_poids"]],
        [1, "Demander aux fournisseurs des conditionnements plus légers (< 15 kg)", ["mn_cond", "mn_poids"]],
        [2, "Adapter la hauteur des plans de travail et des zones de stockage", ["mn_haut", "mn_post"]],
        [3, "Organiser les manutentions lourdes à deux", ["mn_poids"]],
        [3, "Programmer l’entretien des chariots et conteneurs", ["mn_char"]],
        [4, "Former le personnel à la prévention des risques liés à l’activité physique (PRAP)", ["mn_form", "mn_post"]]
      ],
      exist: ["Chariots / diables à disposition", "Formation gestes et postures déjà suivie"]
    },
    {
      id: "transfert", label: "Aide / transfert de personne",
      re: /(transfert|leve[- ]?personne|verticalisateur|drap de glisse|faire la toilette|la toilette d|aide a la toilette|au lit|du lit|fauteuil|douche|habillage|retournement|rehaussement|mobilisation|mobiliser|relever (un|une|le|la)|releve)/g,
      causes: [
        ["tr_sans", "Me", 1, "Transfert réalisé sans aide technique (lève-personne, verticalisateur, drap de glisse)", ["tr_indispo", "tr_temps", "tr_eval"]],
        ["tr_seul", "O", 1, "Transfert réalisé seul(e) alors qu’il nécessite deux personnes", ["g_effectif", "tr_eval"]],
        ["tr_mvt", "I", 1, "Mouvement imprévu de la personne accompagnée (résistance, chute, agitation)", ["tr_eval", "tr_trans"]],
        ["tr_lit", "Ma", 1, "Lit non réglable en hauteur ou non mis à la bonne hauteur", ["g_budget"]],
        ["tr_esp", "Mi", 1, "Espace exigu (chambre, salle de bain) empêchant une bonne posture", ["g_budget"]],
        ["tr_indispo", "Ma", 2, "Lève-personne indisponible (en panne, batterie déchargée, utilisé ailleurs)", ["g_maint", "g_budget"]],
        ["tr_temps", "O", 2, "Utilisation de l’aide technique jugée trop longue au regard du temps disponible", ["g_effectif", "g_planning"]],
        ["tr_eval", "O", 2, "Mode de transfert de la personne non évalué ou non à jour", ["tr_trans"]],
        ["tr_trans", "O", 3, "Information non transmise entre équipes (projet personnalisé, cahier de liaison)", []],
        ["tr_form", "O", 2, "Formation à la mobilisation des personnes (PRAP 2S, ALM) absente ou non renouvelée", ["g_planform"]]
      ],
      measures: [
        [2, "Équiper les chambres de lits à hauteur variable ou de rails plafonniers", ["tr_lit", "tr_sans", "tr_esp"]],
        [2, "Ajouter un lève-personne et des batteries de rechange", ["tr_indispo", "tr_sans"]],
        [3, "Évaluer et afficher pour chaque personne son mode de transfert (fiche transfert)", ["tr_eval", "tr_mvt"]],
        [3, "Organiser les transferts à deux pour les personnes identifiées", ["tr_seul"]],
        [3, "Intégrer les consignes de mobilisation dans les transmissions écrites", ["tr_trans"]],
        [4, "Former les professionnels (PRAP 2S / ALM) et prévoir les recyclages", ["tr_form", "tr_sans"]]
      ],
      exist: ["Lève-personne dans le service", "Formation PRAP 2S / ALM", "Fiches de transfert individualisées"]
    },
    {
      id: "agression", label: "Agression / comportement-problème",
      re: /(agress|frapp|coup de (poing|pied|tete|coude)|mord|morsure|griff|crach|violen|en crise|crise clastique|tape |gifl|pince|cheveux|insult|menac|enerve|agite|heteroagress|objet lance|lance (un|une)|projete)/g,
      causes: [
        ["ag_crise", "I", 1, "Moment de crise / troubles du comportement de la personne accompagnée", ["ag_signes", "ag_decl"]],
        ["ag_decl", "Mi", 2, "Facteur déclenchant (bruit, attente, changement d’habitude, frustration, douleur)", ["ag_projet", "ag_env"]],
        ["ag_signes", "I", 2, "Signes précurseurs non repérés ou non connus du professionnel", ["ag_cat", "ag_rempl"]],
        ["ag_seul", "O", 1, "Professionnel seul face à la personne, sans moyen d’alerte rapide", ["ag_dati", "g_effectif"]],
        ["ag_rempl", "O", 2, "Professionnel remplaçant / nouveau ne connaissant pas la personne", ["g_accueil"]],
        ["ag_cat", "O", 3, "Conduite à tenir en cas de crise non formalisée ni transmise", []],
        ["ag_projet", "O", 3, "Projet personnalisé non réévalué malgré des épisodes antérieurs", ["ag_signal"]],
        ["ag_signal", "O", 3, "Épisodes de violence antérieurs non déclarés ou non analysés", []],
        ["ag_dati", "Ma", 2, "Absence de dispositif d’alerte (DATI, téléphone, bip)", ["g_budget"]],
        ["ag_env", "Mi", 2, "Espace inadapté (pas d’espace d’apaisement, pièce exiguë, sortie bloquée)", []],
        ["ag_form", "O", 2, "Formation à la gestion des comportements-problèmes / désescalade absente", ["g_planform"]]
      ],
      measures: [
        [3, "Formaliser la conduite à tenir en cas de crise dans le projet personnalisé et la transmettre", ["ag_cat", "ag_signes", "ag_crise"]],
        [4, "Former l’équipe à la prévention et à la gestion des comportements-problèmes (désescalade)", ["ag_form", "ag_signes"]],
        [2, "Équiper les professionnels isolés d’un dispositif d’alerte (DATI)", ["ag_seul", "ag_dati"]],
        [2, "Aménager un espace d’apaisement et sécuriser les locaux", ["ag_env", "ag_decl"]],
        [3, "Analyser systématiquement les épisodes de violence (fiche de signalement)", ["ag_signal", "ag_projet"]],
        [3, "Réévaluer le projet personnalisé avec l’équipe pluridisciplinaire", ["ag_projet", "ag_decl"]],
        [3, "Proposer un soutien psychologique / analyse de pratiques à l’équipe", ["ag_crise"]],
        [3, "Présenter les personnes accompagnées et leurs particularités aux remplaçants", ["ag_rempl"]]
      ],
      exist: ["Projet personnalisé avec conduite à tenir", "Formation gestion de crise déjà suivie", "Fiche de signalement des événements indésirables"]
    },
    {
      id: "coupure", label: "Coupure",
      re: /(coupure|coupe|couteau|lame|cutter|trancheuse|verre (brise|casse)|tesson|mandoline|ciseau|secateur|tole|arete vive)/g,
      causes: [
        ["co_outil", "Ma", 1, "Outil coupant inadapté ou mal affûté", ["co_affut"]],
        ["co_prot", "Ma", 1, "Protecteur de la machine absent ou retiré", ["mc_verif"]],
        ["co_gants", "I", 1, "Gants anti-coupure non portés", ["co_gdispo"]],
        ["co_verre", "Me", 1, "Débris de verre ramassés à la main ou jetés dans un sac", ["co_cont"]],
        ["co_geste", "Me", 1, "Geste de coupe vers soi / main dans l’axe de la lame", ["g_form"]],
        ["co_gdispo", "O", 2, "Gants anti-coupure non disponibles ou taille inadaptée", ["g_budget"]],
        ["co_cont", "O", 2, "Pas de contenant dédié au verre et aux objets coupants", []],
        ["co_affut", "O", 2, "Affûtage / remplacement des outils non organisé", []]
      ],
      measures: [
        [1, "Remplacer les cutters par des modèles à lame rétractable automatique", ["co_outil", "co_geste"]],
        [2, "Installer des contenants rigides pour le verre et les objets coupants", ["co_verre", "co_cont"]],
        [3, "Organiser l’affûtage / le remplacement régulier des couteaux", ["co_outil", "co_affut"]],
        [4, "Afficher une fiche réflexe « bons gestes de coupe » au poste", ["co_geste"]],
        [5, "Fournir des gants anti-coupure adaptés (toutes tailles)", ["co_gants", "co_gdispo"]]
      ],
      exist: ["Gants anti-coupure disponibles", "Couteaux adaptés en cuisine"]
    },
    {
      id: "brulure", label: "Brûlure",
      re: /(brul|four|friteuse|plaque|vapeur|eau chaude|bouillant|liquide chaud|cafe|the chaud|soupe|bouilloire|marmite|sauteuse|fer a repasser)/g,
      causes: [
        ["br_cont", "Ma", 1, "Récipient chaud sans poignée isolée ou trop rempli", ["g_budget"]],
        ["br_gants", "Ma", 1, "Gants / maniques anti-chaleur absents ou usés", ["g_budget"]],
        ["br_esp", "Mi", 1, "Espace encombré autour des sources de chaleur", ["g_stock"]],
        ["br_prec", "T", 1, "Service dans l’urgence (horaires des repas contraints)", ["g_effectif", "g_planning"]],
        ["br_temp", "Ma", 2, "Température de l’eau non limitée (mitigeur, thermostat)", ["g_budget"]]
      ],
      measures: [
        [2, "Installer des mitigeurs thermostatiques / limiter la température de l’eau", ["br_temp"]],
        [2, "Utiliser des récipients à poignées isolées et des chariots de transport", ["br_cont"]],
        [3, "Réorganiser l’espace autour des sources de chaleur", ["br_esp"]],
        [5, "Mettre à disposition des gants et maniques anti-chaleur en bon état", ["br_gants"]]
      ],
      exist: ["Maniques disponibles en cuisine"]
    },
    {
      id: "chimique", label: "Produit chimique",
      re: /(produit|chimique|javel|chlore|detergent|desinfect|decapant|projection|dans l.oeil|aux yeux|oeil|inhal|vapeurs|irritation|dilution|bidon|allerg|eczema)/g,
      causes: [
        ["pc_dil", "Me", 1, "Dilution / transvasement manuel du produit", ["pc_doseur"]],
        ["pc_epi", "I", 1, "Lunettes / gants non portés lors de la manipulation", ["pc_epidispo"]],
        ["pc_etiq", "Ma", 1, "Produit transvasé dans un contenant non étiqueté", ["pc_fds"]],
        ["pc_mel", "Me", 1, "Mélange de produits incompatibles (ex. javel + acide)", ["pc_fds"]],
        ["pc_vent", "Mi", 1, "Local mal ventilé", ["g_budget"]],
        ["pc_doseur", "Ma", 2, "Absence de centrale de dilution ou de doseur", ["g_budget"]],
        ["pc_epidispo", "O", 2, "EPI non disponibles à proximité du poste", []],
        ["pc_fds", "O", 2, "Fiches de données de sécurité non disponibles ou non connues", ["pc_subst"]],
        ["pc_subst", "O", 3, "Produit dangereux utilisé alors qu’une alternative moins dangereuse existe", []]
      ],
      measures: [
        [1, "Remplacer le produit par un produit moins dangereux (ou vapeur / microfibre)", ["pc_subst", "pc_mel"]],
        [2, "Installer une centrale de dilution / des doseurs automatiques", ["pc_dil", "pc_doseur"]],
        [2, "Installer un rince-œil à proximité du poste", ["pc_epi"]],
        [3, "Afficher les fiches de sécurité simplifiées au poste et étiqueter tous les contenants", ["pc_fds", "pc_etiq"]],
        [4, "Former au risque chimique (pictogrammes, mélanges interdits)", ["pc_mel", "pc_fds"]],
        [5, "Fournir lunettes et gants adaptés au poste de dilution", ["pc_epi", "pc_epidispo"]]
      ],
      exist: ["Fiches de données de sécurité disponibles", "Gants et lunettes fournis", "Centrale de dilution"]
    },
    {
      id: "routier", label: "Accident routier / véhicule",
      re: /(voiture|vehicule|minibus|camion|camionnette|route|trajet|conduite|conduis|circulation|collision|accroch|stationn|parking|marche arriere|rond[- ]point|freina|percute (un|une|le|la) (vehicule|voiture))/g,
      causes: [
        ["ro_veh", "Ma", 1, "Véhicule en mauvais état (pneus, freins, essuie-glaces)", ["ro_entr"]],
        ["ro_temps", "O", 1, "Horaires serrés / pression temporelle pendant le trajet", ["g_planning"]],
        ["ro_tel", "I", 1, "Usage du téléphone ou distraction au volant", ["ro_regle"]],
        ["ro_meteo", "Mi", 1, "Conditions météo ou de circulation dégradées", []],
        ["ro_fat", "I", 1, "Fatigue du conducteur (amplitude horaire, fin de poste)", ["g_fatigue"]],
        ["ro_pass", "I", 1, "Comportement d’une personne transportée perturbant la conduite", ["ro_acc"]],
        ["ro_entr", "O", 2, "Pas de suivi d’entretien / carnet de bord des véhicules", []],
        ["ro_regle", "O", 2, "Aucune règle sur l’usage du téléphone en conduite", []],
        ["ro_acc", "O", 2, "Transport réalisé sans accompagnant alors que nécessaire", ["g_effectif"]]
      ],
      measures: [
        [3, "Mettre en place un carnet de suivi et un contrôle mensuel des véhicules", ["ro_veh", "ro_entr"]],
        [3, "Revoir la planification des trajets pour supprimer la pression temporelle", ["ro_temps"]],
        [3, "Définir une règle : pas d’appel téléphonique en conduisant", ["ro_tel", "ro_regle"]],
        [3, "Prévoir un accompagnant pour les transports de personnes identifiées", ["ro_pass", "ro_acc"]],
        [2, "Équiper les véhicules d’aides à la conduite (radar / caméra de recul)", ["ro_veh"]],
        [4, "Former à la conduite préventive", ["ro_meteo", "ro_fat"]]
      ],
      exist: ["Entretien des véhicules par un garage", "Formation conduite préventive"]
    },
    {
      id: "machine", label: "Machine / outil",
      re: /(machine|presse|scie|perceuse|meuleuse|tondeuse|debroussailleuse|taille[- ]haie|tronconneuse|outil electrique|engrenage|convoyeur|blanchisserie|lave[- ]linge|seche[- ]linge|calandre|repasseuse|conditionnement|filmeuse|plieuse|mixeur|hachoir|trancheuse|robot)/g,
      causes: [
        ["mc_carter", "Ma", 1, "Protecteur / carter absent, démonté ou neutralisé", ["mc_verif", "mc_prod"]],
        ["mc_arret", "Me", 1, "Intervention sur la machine en marche (bourrage, nettoyage)", ["mc_proc"]],
        ["mc_form", "I", 1, "Utilisateur non formé ou non autorisé à utiliser la machine", ["g_accueil", "mc_autor"]],
        ["mc_def", "Ma", 1, "Dysfonctionnement (arrêt d’urgence ou sécurité inopérante)", ["mc_verif", "g_maint"]],
        ["mc_epi", "I", 1, "EPI non portés (lunettes, gants, protections auditives, jambières)", ["pc_epidispo"]],
        ["mc_verif", "O", 2, "Vérifications périodiques / maintenance préventive non réalisées", []],
        ["mc_proc", "O", 2, "Pas de mode opératoire pour le déblocage ou le nettoyage", []],
        ["mc_prod", "O", 3, "Pression de production incitant à contourner les sécurités", ["g_planning"]],
        ["mc_autor", "O", 2, "Pas de liste des personnes autorisées à utiliser la machine", []]
      ],
      measures: [
        [2, "Remettre en place les protecteurs et tester les dispositifs de sécurité", ["mc_carter", "mc_def"]],
        [3, "Rédiger et afficher un mode opératoire de déblocage machine à l’arrêt", ["mc_arret", "mc_proc"]],
        [3, "Planifier la maintenance préventive et les vérifications périodiques", ["mc_verif", "mc_def"]],
        [3, "Établir la liste des utilisateurs formés et autorisés", ["mc_form", "mc_autor"]],
        [4, "Former les utilisateurs au poste (fiche de poste adaptée, FALC si besoin)", ["mc_form"]],
        [5, "Fournir les EPI adaptés et vérifier leur port", ["mc_epi"]]
      ],
      exist: ["Notice / consignes affichées sur la machine", "Vérifications périodiques réalisées"]
    },
    {
      id: "heurt", label: "Heurt / coincement",
      re: /(heurt|cogn|percut|porte|placard|tiroir|coin d|angle|choc|ecras|coinc|doigt pris|chute d.objet|tombe sur|objet tombe)/g,
      causes: [
        ["he_porte", "Ma", 1, "Porte lourde, ferme-porte trop rapide ou absent", ["g_maint"]],
        ["he_plac", "Mi", 1, "Porte de placard ou tiroir laissé ouvert dans un passage", ["g_encadr"]],
        ["he_esp", "Mi", 1, "Espace de travail exigu, mobilier mal disposé", ["g_stock"]],
        ["he_obj", "Mi", 1, "Objet mal stocké tombé d’une étagère", ["g_stock"]],
        ["he_vis", "Mi", 1, "Mauvaise visibilité (porte sans oculus, angle mort)", ["g_budget"]]
      ],
      measures: [
        [2, "Installer des ferme-portes ralentis / protections anti-pince-doigts", ["he_porte"]],
        [2, "Poser des oculus sur les portes ou des miroirs aux angles morts", ["he_vis"]],
        [3, "Réorganiser le mobilier pour dégager les circulations", ["he_esp", "he_plac"]],
        [2, "Fixer les étagères et stocker les objets lourds en bas", ["he_obj"]]
      ],
      exist: []
    },
    {
      id: "aes", label: "Piqûre / exposition au sang",
      re: /(piqu|aiguille|seringue|\baes\b|exposition au sang|lancette|insuline|glycemie)/g,
      causes: [
        ["ae_recap", "Me", 1, "Recapuchonnage de l’aiguille", ["ae_form"]],
        ["ae_coll", "Ma", 1, "Collecteur à aiguilles absent, éloigné ou trop plein", ["ae_collorg"]],
        ["ae_mat", "Ma", 1, "Matériel non sécurisé (sans protection d’aiguille)", ["g_budget"]],
        ["ae_mvt", "I", 1, "Mouvement brusque de la personne pendant le soin", ["tr_eval"]],
        ["ae_collorg", "O", 2, "Remplacement des collecteurs non organisé", []],
        ["ae_form", "O", 2, "Règles de prévention des AES non connues", ["g_planform"]]
      ],
      measures: [
        [2, "Utiliser du matériel sécurisé (aiguilles et stylos à dispositif de sécurité)", ["ae_mat", "ae_recap"]],
        [2, "Placer un collecteur au plus près du soin et organiser son remplacement", ["ae_coll", "ae_collorg"]],
        [3, "Afficher la conduite à tenir en cas d’AES", ["ae_form"]],
        [4, "Rappeler l’interdiction du recapuchonnage (sensibilisation AES)", ["ae_recap", "ae_form"]]
      ],
      exist: ["Collecteurs à aiguilles disponibles", "Conduite à tenir AES affichée"]
    },
    {
      id: "tms", label: "TMS / douleur",
      re: /(douleur|tendin|repetitif|cadence|posture|canal carpien|\btms\b|cervicalgie)/g,
      causes: [
        ["tm_rep", "T", 1, "Gestes répétitifs sur une longue durée", ["tm_rot"]],
        ["tm_poste", "Mi", 1, "Poste de travail non réglable ou mal agencé", ["g_budget"]],
        ["tm_outil", "Ma", 1, "Outil inadapté (poids, vibrations, prise en main)", ["g_budget"]],
        ["tm_rot", "O", 2, "Pas de rotation des tâches ni de pauses", []],
        ["tm_cad", "O", 2, "Cadence imposée par la production ou les horaires", ["g_planning"]]
      ],
      measures: [
        [2, "Aménager le poste (réglages en hauteur, outils ergonomiques)", ["tm_poste", "tm_outil"]],
        [3, "Organiser la rotation des tâches et des micro-pauses", ["tm_rep", "tm_rot", "tm_cad"]],
        [3, "Demander une étude de poste au service de prévention et de santé au travail", ["tm_poste", "tm_rep"]],
        [4, "Sensibiliser aux TMS (échauffement avant prise de poste)", ["tm_rep"]]
      ],
      exist: []
    },
    {
      id: "psy", label: "Choc psychologique / RPS",
      re: /(stress|choc psycho|psychologique|epuisement|burn|harcel|conflit|pleur|angoiss|traumat|deces)/g,
      causes: [
        ["ps_charge", "O", 1, "Charge de travail excessive / sous-effectif durable", ["g_effectif"]],
        ["ps_conf", "O", 1, "Tensions relationnelles dans l’équipe ou avec les familles", ["ps_soutien"]],
        ["ps_soutien", "O", 2, "Pas de temps d’échange ni de soutien après un événement difficile", []],
        ["ps_role", "O", 2, "Missions et rôles mal définis", []]
      ],
      measures: [
        [3, "Mettre en place un débriefing systématique après un événement grave", ["ps_soutien"]],
        [3, "Proposer un soutien psychologique (psychologue, cellule d’écoute)", ["ps_soutien", "ps_conf"]],
        [3, "Évaluer les risques psychosociaux dans le DUERP et ajuster la charge", ["ps_charge"]],
        [3, "Organiser des temps d’analyse de la pratique", ["ps_conf", "ps_role"]]
      ],
      exist: ["Analyse de la pratique en place", "Psychologue disponible"]
    },
    {
      id: "elec", label: "Électricité",
      re: /(electri|prise de courant|cable|rallonge|multiprise|disjonct|court[- ]circuit)/g,
      causes: [
        ["el_mat", "Ma", 1, "Câble, prise ou appareil électrique détérioré", ["g_maint"]],
        ["el_rall", "Ma", 1, "Rallonges / multiprises branchées en cascade", ["g_budget"]],
        ["el_hab", "I", 1, "Intervention électrique par une personne non habilitée", ["el_regle"]],
        ["el_regle", "O", 2, "Pas de règle claire sur qui peut intervenir sur les installations", []]
      ],
      measures: [
        [2, "Réparer ou remplacer le matériel électrique défectueux", ["el_mat"]],
        [2, "Ajouter des prises fixes pour supprimer rallonges et multiprises", ["el_rall"]],
        [3, "Réaliser la vérification périodique des installations électriques", ["el_mat"]],
        [3, "Réserver les interventions électriques aux personnes habilitées", ["el_hab", "el_regle"]]
      ],
      exist: ["Vérification annuelle des installations électriques"]
    }
  ],
  gen: {
    causes: [
      ["g_effectif", "O", 2, "Effectif insuffisant ou remplacement non assuré au moment des faits", ["g_recrut", "g_charge"]],
      ["g_interr", "T", 2, "Tâche interrompue ou menée en même temps qu’une autre (sollicitations multiples)", ["g_planning"]],
      ["g_planning", "O", 2, "Organisation ne laissant pas le temps nécessaire pour travailler en sécurité", ["g_charge"]],
      ["g_proc", "Me", 2, "Absence de procédure ou de mode opératoire pour cette tâche", ["g_duerp"]],
      ["g_procinad", "Me", 2, "Procédure existante mais inadaptée au terrain, donc contournée", ["g_retex"]],
      ["g_form", "O", 2, "Formation absente, ancienne ou non adaptée à la situation", ["g_planform"]],
      ["g_accueil", "O", 2, "Nouveau salarié / remplaçant / intérimaire sans accueil sécurité ni tutorat", []],
      ["g_habitude", "I", 2, "Habitude de travail prise dans l’équipe (« on a toujours fait comme ça »)", ["g_procinad", "g_encadr"]],
      ["g_fatigue", "O", 2, "Fatigue liée à l’organisation du temps de travail (horaires coupés, enchaînement de postes)", []],
      ["g_maint", "O", 2, "Défaut connu mais non traité (pas de circuit de signalement / maintenance)", ["g_maintprio"]],
      ["g_consignes", "O", 2, "Consignes transmises seulement à l’oral, information perdue entre équipes", []],
      ["g_isole", "O", 2, "Travail isolé sans moyen d’alerte", ["g_budget"]],
      ["g_stock", "O", 3, "Locaux de stockage insuffisants ou mal organisés", []],
      ["g_budget", "O", 3, "Achat du matériel adapté non prévu ou en attente de budget", []],
      ["g_duerp", "O", 3, "Risque non identifié dans le DUERP", []],
      ["g_duerpact", "O", 3, "Risque identifié dans le DUERP mais action de prévention non réalisée", []],
      ["g_retex", "O", 3, "Presque-accidents ou incidents antérieurs non remontés / non analysés", []],
      ["g_encadr", "O", 3, "Pas de rappel des règles ni de point sécurité régulier en équipe", []],
      ["g_recrut", "O", 3, "Difficultés de recrutement / absentéisme non compensés", []],
      ["g_planform", "O", 3, "Formation sécurité non inscrite au plan de développement des compétences", []],
      ["g_charge", "O", 3, "Charge de travail réelle non évaluée lors de l’organisation du service", []],
      ["g_maintprio", "O", 3, "Demandes de travaux liées à la sécurité non priorisées", []]
    ],
    measures: [
      [3, "Rédiger avec les professionnels un mode opératoire sécurité pour cette tâche", ["g_proc", "g_procinad", "g_habitude"]],
      [3, "Mettre à jour le DUERP (risque, cotation, mesures) et le plan d’action", ["g_duerp", "g_duerpact"]],
      [3, "Créer un parcours d’accueil sécurité pour les nouveaux et les remplaçants", ["g_accueil"]],
      [4, "Inscrire la formation au plan de développement des compétences", ["g_form", "g_planform"]],
      [3, "Créer un circuit de signalement des anomalies avec suivi et délai de traitement", ["g_maint", "g_maintprio", "g_retex"]],
      [3, "Encourager la déclaration des presque-accidents et les analyser en équipe", ["g_retex"]],
      [3, "Revoir l’organisation / le planning pour garantir temps et effectif nécessaires", ["g_effectif", "g_planning", "g_charge", "g_interr"]],
      [3, "Instaurer un « ¼ d’heure sécurité » régulier en réunion d’équipe", ["g_encadr", "g_habitude"]],
      [3, "Formaliser les transmissions écrites entre équipes", ["g_consignes"]],
      [2, "Équiper les travailleurs isolés d’un dispositif d’alerte (DATI)", ["g_isole"]],
      [3, "Inscrire l’achat au budget d’investissement / plan d’action DUERP", ["g_budget"]],
      [3, "Revoir l’organisation des horaires pour limiter la fatigue", ["g_fatigue"]],
      [3, "Réorganiser les zones de stockage", ["g_stock"]],
      [3, "Mettre en place un plan de remplacement des absences", ["g_recrut", "g_effectif"]]
    ]
  },
  coach: [
    { re: /(inattention|pas fait attention|n.a pas fait attention|distrait|imprudenc|negligen|sa faute|maladroit|n.a pas respecte|n.a pas suivi|pas regarde|n.a pas regarde|etourd|precipit|erreur humaine)/, tip: "Réponse centrée sur le comportement de la personne. Ne vous arrêtez pas là : demandez-vous pourquoi ce comportement était possible, voire logique, dans cette situation (temps, matériel, consignes, habitudes…)." },
    { re: /(fatalite|pas de chance|malchance|hasard|ca arrive|imprevisible|accident bete)/, tip: "« Pas de chance » n’est pas une cause exploitable. Cherchez un fait concret qui a rendu l’accident possible." },
    { re: /(je pense|peut[- ]etre|sans doute|probablement|il semble)/, tip: "Hypothèse détectée : vérifiez ce fait auprès des témoins ou sur place, ou notez-le comme hypothèse à confirmer." }
  ]
};
