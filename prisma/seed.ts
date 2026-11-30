import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const OBJECTIFS_EXPERT = [
  {
    code: "E1",
    description: "Connaissance technique fine et documentée du domaine.",
    type: "COMPETENCE",
  },
  {
    code: "E2",
    description:
      "Analyse pointue et reconnue des réalisations dans le domaine.",
    type: "COMPETENCE",
  },
  {
    code: "E3",
    description:
      "Savoir transmettre son expertise ou participer à l’enrichissement du domaine en s’adaptant au public concerné.",
    type: "COMPETENCE",
  },
  {
    code: "E4",
    description:
      "Réalisation de qualité de grande ampleur ou sur une durée importante pour le Mouvement en mettant en évidence les compétences ci-dessus. Cette réalisation est à valider avec la commission Formation, si possible en amont de sa mise en œuvre.",
    type: "REALISATION",
    fichiersRequis: true,
  },
  {
    code: "E5",
    description:
      "Analyser un projet, un groupe ou une activité en lien avec le domaine.",
    type: "REALISATION",
    fichiersRequis: true,
  },
] as const;

const SPECIALITES_EXPERT = [
  "2b",
  "2c",
  "2e",
  "2f",
  "2g",
  "2h",
  "2i",
  "2j",
  "2k",
  "2l",
  "2m",
  "2n",
];

async function main() {
  console.log("Start seeding...");

  console.log("Cleaning database...");
  await prisma.etapeReferent.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.fichier.deleteMany();
  await prisma.justification.deleteMany();
  await prisma.objectif.deleteMany();
  await prisma.etape.deleteMany();
  await prisma.user.deleteMany();
  console.log("Database cleaned.");

  const admin = await prisma.user.create({
    data: {
      email: "admin@flambeau.dev",
      name: "Admin",
      role: "ADMIN",
    },
  });

  const chef1 = await prisma.user.create({
    data: {
      email: "chef@flambeau.dev",
      name: "Timothé Chef",
      role: "CHEF",
    },
  });

  const referent = await prisma.user.create({
    data: {
      email: "referent@flambeau.dev",
      name: "Martin Référent",
      role: "REFERENT",
    },
  });

  await prisma.user.create({
    data: {
      email: "commission@flambeau.dev",
      name: "Commission Formation",
      role: "COMMISSION_FORMATION",
    },
  });

  await prisma.user.create({
    data: {
      email: "coordinateur@flambeau.dev",
      name: "Coordinateur National",
      role: "COORDINATEUR_NATIONAL",
    },
  });

  console.log("Users created.");

  const allumeFeu = await prisma.etape.create({
    data: {
      number: "0",
      name: "Allume-feu",
      description:
        "Découvre l'univers Flambeaux et l'engagement de Chef à travers le livret en 8 thèmes, puis valide pour débloquer l'Étape 1.",
      couleur: "#f5b301",
      ordre: 0,
      niveau: 0,
      type: "JALON",
    },
  });

  console.log(`Created jalon: ${allumeFeu.name}`);

  const etapeDecouvrir = await prisma.etape.create({
    data: {
      number: "1",
      wpValue: "101",
      name: "Découvrir",
      description:
        "Étape 1 du Parcours du Chef. Une fois validée par ton Chef de Groupe, certifie-la pour débloquer les écussons de l'Étape 2.",
      couleur: "#c0703c",
      ordre: 0,
      niveau: 1,
      type: "JALON",
    },
  });

  console.log(`Created jalon: ${etapeDecouvrir.name}`);

  const etape2B = await prisma.etape.create({
    data: {
      number: "2b",
      wpValue: "202",
      name: "Branche Petits Flambeaux",
      description:
        "Cette spécialité s'adresse bien entendu aux Chefs de la branche Petits Flambeaux. C'est une étape indispensable pour être Chef de Troupe de cette branche...",
      image_src: "/etapes/2b-spe_PF.svg",
      ordre: 1,
      objectifs: {
        create: [
          {
            code: "B1",
            description:
              'Acquérir et savoir utiliser le "Guide du Bois" (p. 9 à 11)',
            type: "COMPETENCE",
          },
          {
            code: "B2",
            description:
              "Se repérer dans le carnet et savoir expliquer l'ordre et le principe des différentes parties de chaque volume.",
            type: "COMPETENCE",
          },
          {
            code: "B3",
            description:
              "Lire le chapitre \"L'enfant à l'âge PF\" p.19 du Guide du Bois et animer une discussion...",
            type: "COMPETENCE",
          },
          {
            code: "B4",
            description:
              "Observer les jeunes de ta sizaine, noter pour chacun d'eux les domaines dans lesquels il peut progresser...",
            type: "COMPETENCE",
          },
          {
            code: "B5",
            description:
              "Connaître les grandes lignes de l'histoire des ABQS, le rôle des 5 personnages principaux...",
            type: "COMPETENCE",
          },
          {
            code: "B6",
            description:
              "Expliquer aux jeunes le sens des différents rituels (rassemblement, Grand Arbre...) et connaître la place des différents marqueurs sur l'uniforme.",
            type: "COMPETENCE",
          },
          {
            code: "B7",
            description:
              "Accompagner un ami du Bois dans toute la démarche de la Parole de PF.",
            type: "COMPETENCE",
          },
          {
            code: "B8",
            description:
              "Concevoir un jeu, un Cercle du Feu et un Grand Arbre en lien avec l'imaginaire des ABQS...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "B9",
            description:
              'Proposer une ressource pédagogique (autre qu\'une fiche d\'animation) pour compléter la partie "Bois Tahouti" du "Guide du Bois"',
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2B.name}`);

  const etape2C = await prisma.etape.create({
    data: {
      number: "2c",
      wpValue: "203",
      name: "Branche Flambeaux",
      description:
        "Cette spécialité s'adresse bien entendu aux Chefs de la branche Flambeaux. C'est une étape indispensable pour être Chef de Troupe de cette branche...",
      image_src: "/etapes/2c-spe_F.svg",
      ordre: 2,
      objectifs: {
        create: [
          {
            code: "C1",
            description:
              'Acquérir, savoir utiliser les ressources pour les jeunes et les Chefs... et savoir accompagner les jeunes dans l\'utilisation du carnet "Empreintes"',
            type: "COMPETENCE",
          },
          {
            code: "C2",
            description:
              "Etre capable d'expliquer la notion d'engagement et la Loi Flambeaux et accompagner un jeune tout au long de cette démarche...",
            type: "COMPETENCE",
          },
          {
            code: "C3",
            description:
              "Maîtriser le sens et les objectifs des étapes Flambeaux et être capable d'intégrer la progression...",
            type: "COMPETENCE",
          },
          {
            code: "C4",
            description:
              "Connaître le fonctionnement et les objectifs du système de patrouille. Mettre en place le cadre permettant une vie de patrouille...",
            type: "COMPETENCE",
          },
          {
            code: "C5",
            description:
              "Accompagner individuellement les membres de la HP dans leur responsabilités. Organiser 3 CDC au cours de l'année...",
            type: "COMPETENCE",
          },
          {
            code: "C6",
            description:
              "Suivre individuellement 4 à 6 jeunes de ton groupe, apprendre à les connaître, être capable de les écouter et les conseiller...",
            type: "COMPETENCE",
          },
          {
            code: "C7",
            description:
              "Connaître et rappeler le sens et l'objectif des différentes traditions (folklore national et de groupe).Encourager et accompagner le développement...",
            type: "COMPETENCE",
          },
          {
            code: "C8",
            description:
              "Accompagner les projets de patrouille pendant l'année ou le camp (initier les projets, veiller à la démarche...)",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "C9",
            description:
              "Réalise une fiche ressource pour les Chefs spécifique à la branche Flambeaux (fiche activité : jeu, CDF ... ou fiche technique : PA, formation HP ...)",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2C.name}`);

  const etape2E = await prisma.etape.create({
    data: {
      number: "2e",
      wpValue: "205",
      name: "Animation",
      description:
        "Qui parmi les Chefs n’est pas animateur? A tous de lancer un jeu impromptu et de savoir gérer une courbe de veillée...",
      image_src: "/etapes/2e-spe_animation.svg",
      ordre: 3,
      objectifs: {
        create: [
          {
            code: "E1",
            description:
              "Maîtriser les paramètres pour un temps d'animation réussi et organiser un temps d'échange libre en maîtrise...",
            type: "COMPETENCE",
          },
          {
            code: "E2",
            description:
              "Connaître les spécificités des différents styles de jeux (nuit/approche, plateau, capture, stratégie, ...)",
            type: "COMPETENCE",
          },
          {
            code: "E3",
            description:
              "Transmission aux jeunes: préparer une activité avec des jeunes volontaires ou les PA animation jeunes.",
            type: "COMPETENCE",
          },
          {
            code: "E4",
            description:
              "Maîtriser le folklore national et proposer un cadre propre au groupe pour les temps de rassemblement...",
            type: "COMPETENCE",
          },
          {
            code: "E5",
            description:
              "Prendre la responsabilité d’un temps de chant régulier à chaque rencontre.",
            type: "COMPETENCE",
          },
          {
            code: "E6",
            description:
              "Gérer le matériel pédagogique de la troupe en lien avec le PA matériel (matériel de jeu, bricolage ...)",
            type: "COMPETENCE",
          },
          {
            code: "E7",
            description: "Avoir validé le BAFA",
            type: "COMPETENCE",
          },
          {
            code: "E8",
            description:
              "Être chargé de l’imaginaire de groupe ou de camp, le faire vivre et le décliner dans les différents temps...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "E9",
            description:
              "Inventer un jeu, et l'utiliser à plusieurs reprises en tenant compte des retours des jeunes et des Chefs pour l'améliorer...",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2E.name}`);

  const etape2F = await prisma.etape.create({
    data: {
      number: "2f",
      wpValue: "206",
      name: "Communication",
      description:
        "La communication est le système nerveux du groupe, qu’elle soit interne ou en lien avec les différents partenaires...",
      image_src: "/etapes/2f-spe_communication.svg",
      ordre: 4,
      objectifs: {
        create: [
          {
            code: "F1",
            description:
              "Savoir communiquer de manière pertinente avec les jeunes en fonction de leur âge...",
            type: "COMPETENCE",
          },
          {
            code: "F2",
            description:
              "Mettre en place et coordonner un temps d'échange et de prière régulier avec la maîtrise...",
            type: "COMPETENCE",
          },
          {
            code: "F3",
            description:
              "Veiller à l'information des partenaires (Eglise(s), partenaires locaux, Mouvement ..) en adaptant les moyens...",
            type: "COMPETENCE",
          },
          {
            code: "F4",
            description:
              "Garder un lien avec les parents par différents moyens (réunion de rentrée...)",
            type: "COMPETENCE",
          },
          {
            code: "F5",
            description:
              "Encourager la prise de photos régulières et l'utilisation des nouvelles technologies... en veillant au respect du droit à l'image...",
            type: "COMPETENCE",
          },
          {
            code: "F6",
            description:
              "Connaître le bon usage (net étiquette, réactivité ...) et les limites de la communication par courriel.",
            type: "COMPETENCE",
          },
          {
            code: "F7",
            description:
              "Savoir diriger une réunion d'équipe (...) et savoir rédiger un compte-rendu fidèle et synthétique.",
            type: "COMPETENCE",
          },
          {
            code: "F8",
            description:
              "Intervenir dans la préparation et l’animation d’un évènement lié à la promotion du groupe ou du Mouvement...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "F9",
            description:
              "Développer un outil de communication (clip vidéo, blog ou site-web, prospectus ...) au profit des Flambeaux...",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2F.name}`);

  const etapeConstruction = await prisma.etape.create({
    data: {
      number: "2g",
      wpValue: "207",
      name: "Construction",
      description:
        "Vivre dans la nature d'accord, mais pas à n'importe quelle condition ! La maîtrise des nœuds, des outils et des techniques...",
      image_src: "/etapes/2g-spe_construction.svg",
      ordre: 5,
      objectifs: {
        create: [
          {
            code: "G1",
            description:
              "Maîtriser l'utilisation des outils de ta troupe, connaître leur utilité et leur entretien...",
            type: "COMPETENCE",
          },
          {
            code: "G2",
            description:
              "Organiser une activité autour de l'apprentissage des nœuds avec les jeunes...",
            type: "COMPETENCE",
          },
          {
            code: "G3",
            description:
              "Maîtriser les techniques d'assemblage (brêlage, froissartage ...) et les notions assurant la solidité...",
            type: "COMPETENCE",
          },
          {
            code: "G4",
            description:
              "Utiliser de manière responsable les ressources naturelles pour les constructions...",
            type: "COMPETENCE",
          },
          {
            code: "G5",
            description:
              "Savoir tendre rapidement une bâche et prévoir le matériel nécessaire pour se protéger...",
            type: "COMPETENCE",
          },
          {
            code: "G6",
            description:
              "Accompagner les jeunes dans les différentes étapes (...) de la réalisation de leur construction d'équipe...",
            type: "COMPETENCE",
          },
          {
            code: "G7",
            description:
              "Lors de l'installation d'un camp, connaître tous les paramètres et la façon de les prendre en compte.",
            type: "COMPETENCE",
          },
          {
            code: "G8",
            description:
              "Participer activement à l'installation d'un camp en procédant un repérage du lieu en amont...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "G9",
            description:
              "Concevoir le plan et réaliser une installation collective originale de camp en utilisant les différents techniques apprises...",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etapeConstruction.name}`);

  const etapeCuisine = await prisma.etape.create({
    data: {
      number: "2h",
      wpValue: "208",
      name: "Cuisine",
      description:
        "Savoir cuisiner est un art, un devoir lorsqu'on veut défendre la gastronomie française...",
      image_src: "/etapes/2h-spe_cuisine.svg",
      ordre: 6,
      objectifs: {
        create: [
          {
            code: "H1",
            description:
              "Réaliser un carnet de 30 recettes avec : 10 plats adaptés au plein air...",
            type: "COMPETENCE",
          },
          {
            code: "H2",
            description:
              "Veiller au respect des règles de base de l'hygiène en cuisine et mettre en place deux actions de sensibilisation...",
            type: "COMPETENCE",
          },
          {
            code: "H3",
            description:
              "Accompagner les jeunes dans la transmission d’une nouvelle technique de cuisine.",
            type: "COMPETENCE",
          },
          {
            code: "H4",
            description:
              "Être responsable de la disponibilité et de l’état du matériel de cuisine...",
            type: "COMPETENCE",
          },
          {
            code: "H5",
            description:
              "Connaître les portions théoriques individuelles et savoir les adapter en fonction du public...",
            type: "COMPETENCE",
          },
          {
            code: "H6",
            description:
              "Établir des menus équilibrés et adaptés au différents temps et contraintes... et savoir gérer les régimes alimentaires...",
            type: "COMPETENCE",
          },
          {
            code: "H7",
            description:
              "Savoir inclure une réflexion éthique dans l'élaboration des menus : utiliser des légumes de saison...",
            type: "COMPETENCE",
          },
          {
            code: "H8",
            description:
              "Lors d’un WE ou d’un camp, gérer l'installation de la cuisine et optimiser son agencement...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "H9a",
            description:
              "Réaliser un menu complet pour un évènement particulier (...) et préparer le repas avec l’aide des jeunes.",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "H9b",
            description:
              "Organiser un concours cuisine de A à Z (constitution des équipes, critères d’évaluation...)",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etapeCuisine.name}`);

  const etape2I = await prisma.etape.create({
    data: {
      number: "2i",
      wpValue: "209",
      name: "Exploration",
      description:
        "Vous vous passionnez pour les cartes, boussoles et signes de piste car chaque voyage est une aventure...",
      image_src: "/etapes/2i-spe_explo.svg",
      ordre: 7,
      objectifs: {
        create: [
          {
            code: "I1",
            description:
              "Savoir créer un itinéraire de randonnée et adapter la difficulté en fonction du niveau des jeunes...",
            type: "COMPETENCE",
          },
          {
            code: "I2",
            description:
              "Maîtriser la lecture de cartes de randonnée (légendes, codes couleurs, dénivelés remarquables...)",
            type: "COMPETENCE",
          },
          {
            code: "I3",
            description:
              "Savoir s'orienter avec une boussole à visée, savoir utiliser les azimuts et connaître d’autres techniques...",
            type: "COMPETENCE",
          },
          {
            code: "I4",
            description:
              "Connaître et faire appliquer la réglementation et les consignes de sécurité : code la route...",
            type: "COMPETENCE",
          },
          {
            code: "I5",
            description:
              "Etre capable d'organiser rapidement un bivouac à un endroit autorisé et de monter un abri en bâche...",
            type: "COMPETENCE",
          },
          {
            code: "I6",
            description:
              "Présenter une exploration et organiser la répartition des groupes de façon attractive et ludique...",
            type: "COMPETENCE",
          },
          {
            code: "I7",
            description:
              "Développer une spécialité autour de la randonnée : rando sportive, course d'orientation...",
            type: "COMPETENCE",
          },
          {
            code: "I8",
            description:
              "Préparer et réaliser une activité d’orientation impliquant la manipulation de carte et boussole.",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "I9",
            description:
              "Concevoir avec les jeunes un projet de randonnée (sur 2 jours avec hébergement et repas)...",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2I.name}`);

  const etape2J = await prisma.etape.create({
    data: {
      number: "2j",
      wpValue: "210",
      name: "Intendance",
      description:
        "Le trésorier a une fonction stratégique. Même si la gestion des finances demande un peu de discipline...",
      image_src: "/etapes/2j-spe_intendance.svg",
      ordre: 8,
      objectifs: {
        create: [
          {
            code: "J1",
            description:
              "Etablir le budget d'un WE en anticipant un maximum les recettes et les dépenses...",
            type: "COMPETENCE",
          },
          {
            code: "J2",
            description:
              "Etre responsable de la caisse du groupe ou du camp et tenir le tableau (opérations) et le cahier (justificatifs)...",
            type: "COMPETENCE",
          },
          {
            code: "J3",
            description:
              "Collecter les inscriptions et les cotisations des jeunes, établir des reçus le cas échéant...",
            type: "COMPETENCE",
          },
          {
            code: "J5",
            description:
              "Accompagner les jeunes dans l'établissement d'une liste de courses à partir d'un menu...",
            type: "COMPETENCE",
          },
          {
            code: "J4",
            description:
              "Gérer le stock alimentaire du groupe (dates de péremption, relevé des t° du réfrigérateur ...)",
            type: "COMPETENCE",
          },
          {
            code: "J6",
            description:
              "Définir un plan de financement pour un investissement du groupe et suivre sa réalisation jusqu'à l'achat.",
            type: "COMPETENCE",
          },
          {
            code: "J7",
            description:
              "Mettre en place un fonctionnement permettant de prendre en compte les familles qui ont peu de ressources...",
            type: "COMPETENCE",
          },
          {
            code: "J8",
            description:
              "Assurer la fonction de trésorier pendant l'année ou un camp, depuis le budget jusqu'au bilan...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "J9",
            description:
              "Coordonner une opération de collecte de fonds (choix du projet, communication, organisation...) au profit d’un projet...",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2J.name}`);

  const etape2K = await prisma.etape.create({
    data: {
      number: "2k",
      wpValue: "211",
      name: "Matériel",
      description:
        "En tant que responsable matériel, tu es le fournisseur de moyens de ton équipe...",
      image_src: "/etapes/2k-spe_materiel.svg",
      ordre: 9,
      objectifs: {
        create: [
          {
            code: "K1",
            description:
              "Réaliser un inventaire complet du matériel à disposition et de son état. Faire le tri, marquer le matériel...",
            type: "COMPETENCE",
          },
          {
            code: "K2",
            description:
              "Avec l'ensemble de l'équipe, faire la liste du matériel à acheter et définir les priorités...",
            type: "COMPETENCE",
          },
          {
            code: "K3",
            description:
              "Organiser un stockage fonctionnel du matériel (rangement par catégorie, identification...)",
            type: "COMPETENCE",
          },
          {
            code: "K4",
            description:
              "Connaître les bases de l'entretien du matériel et des outils (huilage outils, séchage tentes ...)",
            type: "COMPETENCE",
          },
          {
            code: "K5",
            description:
              "Réfléchir et mettre en œuvre des alternatives à l'achat de matériel neuf... : achat d'occasion, marchés aux puces...",
            type: "COMPETENCE",
          },
          {
            code: "K6",
            description:
              "Savoir évaluer le volume et la masse du matériel et maîtriser les contraintes du chargement...",
            type: "COMPETENCE",
          },
          {
            code: "K7",
            description:
              "Réaliser une liste de fournitures et de consommables (ficelle, bâche, recharge gaz ...) en indiquant leur prix...",
            type: "COMPETENCE",
          },
          {
            code: "K8",
            description:
              "Réalise une installation permettant d'optimiser le rangement et/ou la mise à disposition du matériel...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "K9",
            description:
              "En lien avec les jeunes, identifier un besoin (malle de patrouille, malle d'activité...), définir le contenu type...",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2K.name}`);

  const etape2L = await prisma.etape.create({
    data: {
      number: "2l",
      wpValue: "212",
      name: "Nature",
      description:
        "Apprendre à connaître la nature c'est apprendre à l'aimer et donc à la protéger...",
      image_src: "/etapes/2l-spe_nature.svg",
      ordre: 10,
      objectifs: {
        create: [
          {
            code: "L1",
            description:
              "Réaliser un jeu à postes permettant de développer les connaissances des jeunes sur la nature environnante...",
            type: "COMPETENCE",
          },
          {
            code: "L2",
            description:
              "Reconnaître 5 formations nuageuses et savoir interpréter différents signes naturels...",
            type: "COMPETENCE",
          },
          {
            code: "L3",
            description:
              "Savoir aménager son campement, les installations et le coin du feu en respectant les lieux...",
            type: "COMPETENCE",
          },
          {
            code: "L4",
            description:
              "Connaître différents indicateurs d'impact (bilan carbone, quantité d'eau...) et sensibiliser le groupe...",
            type: "COMPETENCE",
          },
          {
            code: "L5",
            description:
              "Organiser une sortie avec un naturaliste ou un forestier pour découvrir la richesse d'un écosystème...",
            type: "COMPETENCE",
          },
          {
            code: "L6",
            description:
              "Organiser avec les jeunes la réalisation d'un objet utile ou décoratif à partir d'éléments naturels...",
            type: "COMPETENCE",
          },
          {
            code: "L7",
            description:
              "Développer une connaissance approfondie dans un domaine particulier (insectes, arbres...) ou une compétence...",
            type: "COMPETENCE",
          },
          {
            code: "L8",
            description:
              "Réaliser un carnet qui permet d'identifier les éléments naturels disponibles ayant une utilisation pratique...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "L9",
            description:
              "Accompagner les jeunes dans la réalisation d'une action en faveur de la nature (nettoyage d'un terrain...)",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2L.name}`);

  const etape2M = await prisma.etape.create({
    data: {
      number: "2m",
      wpValue: "213",
      name: "Santé",
      description:
        "En camp ou au cours de l'année, l'assistant sanitaire joue un rôle indispensable...",
      image_src: "/etapes/2m-sante.svg",
      ordre: 11,
      objectifs: {
        create: [
          {
            code: "M0",
            description: "Passer le diplôme du PSC1",
            type: "COMPETENCE",
          },
          {
            code: "M1",
            description:
              "Connaître le contenu type d'une trousse de secours, savoir expliquer l'utilité...",
            type: "COMPETENCE",
          },
          {
            code: "M2",
            description:
              "Savoir prodiguer les soins de base (coupure/plaie, brûlure, tique, coup de chaud...)",
            type: "COMPETENCE",
          },
          {
            code: "M3",
            description:
              "Savoir évaluer la gravité d'une situation et agir en conséquence tout en connaissant ses limites...",
            type: "COMPETENCE",
          },
          {
            code: "M4",
            description:
              "Connaître et mettre à jour les affichages obligatoires en accueil de mineurs...",
            type: "COMPETENCE",
          },
          {
            code: "M5",
            description:
              "Veiller aux moyens et à la mise en œuvre des actions de prévention (casquette et boisson régulière...)",
            type: "COMPETENCE",
          },
          {
            code: "M6",
            description:
              "Avec un(e)Chef/taine de l'autre sexe, organiser et veiller au bon déroulement du temps de douche...",
            type: "COMPETENCE",
          },
          {
            code: "M7",
            description:
              "Encourager le rangement des affaires personnelles en organisant une inspection des tentes...",
            type: "COMPETENCE",
          },
          {
            code: "M8",
            description:
              "Assurer la fonction d'assistant sanitaire pendant l'année ou le camp, en veillant au contenu...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "M9",
            description:
              "Mettre en place une action de sensibilisation à l'hygiène corporelle et une action de prévention aux accidents...",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2M.name}`);

  const etape2N = await prisma.etape.create({
    data: {
      number: "2n",
      wpValue: "214",
      name: "Vie Spirituelle",
      description:
        "Cercle du Feu, engagement spirituel, échanges personnels ... chaque Chef est concerné par la vie spirituelle du groupe...",
      image_src: "/etapes/2n-spe_vie_spi.svg",
      ordre: 12,
      objectifs: {
        create: [
          {
            code: "N1",
            description:
              "Etre capable de faire des canevas de Cercles du Feu et de méditations personnelles.",
            type: "COMPETENCE",
          },
          {
            code: "N2",
            description:
              "Lister les outils et les ressources permettant aux Chefs de renouveler les Cercle du Feu...",
            type: "COMPETENCE",
          },
          {
            code: "N3",
            description:
              "Encourager la prise d’initiative des jeunes dans l’expression de leur foi en les accompagnant...",
            type: "COMPETENCE",
          },
          {
            code: "N4",
            description:
              "Être capable de conduire d’autres formes de temps spi: culte Flambeaux, Veillée spi...",
            type: "COMPETENCE",
          },
          {
            code: "N5",
            description:
              "Veiller à laisser à chaque jeune un espace pour grandir spirituellement tout en forgeant ses propres convictions...",
            type: "COMPETENCE",
          },
          {
            code: "N6",
            description:
              "Mettre en place une action régulière pour sensibiliser l’Eglise et/ou les Amis Flambeaux aux défis spi du groupe.",
            type: "COMPETENCE",
          },
          {
            code: "N7",
            description:
              "Mettre en œuvre deux actions pour encourager les Chefs à mettre en place un suivi personnalisé de chaque jeune.",
            type: "COMPETENCE",
          },
          {
            code: "N8a",
            description:
              "Organiser un cycle cohérent de Cercle du Feu sur un camp ou un trimestre à partir d'un thème...",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "N8b",
            description:
              "Mettre en place un parrainage spi des Chefs par l'Eglise.",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "N8c",
            description:
              "Monter une journée d'action dans la ville (témoignage par les actes).",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etape2N.name}`);

  await prisma.etapeReferent.create({
    data: {
      referentId: referent.id,
      etapeId: etapeConstruction.id,
      assignePar: admin.id,
    },
  });
  await prisma.etapeReferent.create({
    data: {
      referentId: referent.id,
      etapeId: etape2F.id,
      assignePar: admin.id,
    },
  });
  console.log("Assigned referent to etape.");

  console.log("Creating test justifications for chef1...");

  const objectifCompetenceG1 = await prisma.objectif.findFirst({
    where: { etapeId: etapeConstruction.id, code: "G1" },
  });
  const objectifRealisationG8 = await prisma.objectif.findFirst({
    where: { etapeId: etapeConstruction.id, code: "G8" },
  });

  if (objectifCompetenceG1) {
    await prisma.justification.create({
      data: {
        contenu:
          "J'ai lu la documentation et organisé l'atelier sur les outils.",
        statut: "AUTO_VALIDEE",
        objectifId: objectifCompetenceG1.id,
        chefId: chef1.id,
        etapeId: etapeConstruction.id,
      },
    });
    console.log(
      `Created AUTO_VALIDEE justification for objectif ${objectifCompetenceG1.code}`,
    );
  }

  if (objectifRealisationG8) {
    const justifG8 = await prisma.justification.create({
      data: {
        contenu: "Voici mon plan d'installation du camp de Pâques.",
        statut: "SOUMISE",
        objectifId: objectifRealisationG8.id,
        chefId: chef1.id,
        etapeId: etapeConstruction.id,
      },
    });

    await prisma.message.create({
      data: {
        justificationId: justifG8.id,
        auteurId: chef1.id,
        contenu: "Voici mon plan d'installation du camp de Pâques.",
        type: "USER",
      },
    });

    console.log(
      `Created SOUMISE justification + message for objectif ${objectifRealisationG8.code}`,
    );
  }

  const jalonServir = await prisma.etape.create({
    data: {
      number: "3",
      name: "Servir",
      description:
        "Étape 3 du Parcours du Chef. Lis le livret « Servir » pour débloquer les profils Formateur et Leader.",
      couleur: "#71b747",
      ordre: 0,
      niveau: 3,
      type: "JALON",
    },
  });

  console.log(`Created jalon: ${jalonServir.name}`);

  const etapeFormateur = await prisma.etape.create({
    data: {
      number: "3b",
      wpValue: "302",
      name: "Formateur",
      description:
        "L’étape 3 « Formateur » apprend à former, c’est-à-dire à transmettre, accompagner et évaluer. On peut former dans un domaine quand on a validé la ou les spécialités correspondantes.",
      image_src: "/etapes/3b-profil_formateur.png",
      ordre: 2,
      niveau: 3,
      type: "ETAPE3",
      objectifs: {
        create: [
          {
            code: "F0",
            description:
              "Passer une spé au choix. Précise laquelle dans ta justification.",
            type: "COMPETENCE",
          },
          {
            code: "F1",
            description:
              "Définir les objectifs à atteindre et les moyens adaptés en concevant un plan de formation détaillé.",
            type: "COMPETENCE",
          },
          {
            code: "F2",
            description:
              "Définir et utiliser une ou plusieurs méthodes pédagogiques dans le cadre de formations.",
            type: "COMPETENCE",
          },
          {
            code: "F3",
            description: "Savoir animer un temps de formation.",
            type: "COMPETENCE",
          },
          {
            code: "F4",
            description: "Gérer le groupe et savoir s’adapter au public.",
            type: "COMPETENCE",
          },
          {
            code: "F5",
            description: "Savoir animer et rédiger un bilan.",
            type: "COMPETENCE",
          },
          {
            code: "F7",
            description:
              "Créer un support de formation pour le Mouvement et le présenter.",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "F8",
            description:
              "Concevoir et animer des formations de groupe d’une durée minimale totale de 10h sur au moins 2 formations. Faire le bilan de ces formations en mettant en évidence les compétences ci-dessus. Les formations peuvent être effectuées hors du cadre des Flambeaux.",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etapeFormateur.name}`);

  const etapeLeader = await prisma.etape.create({
    data: {
      number: "3c",
      wpValue: "303",
      name: "Leader",
      description:
        "L’étape 3 « Leader » est liée à un engagement dans une équipe (maîtrise, équipe régionale, commission) et accompagne l’acquisition de compétences d’organisation, de gestion d’équipe et de projets.",
      image_src: "/etapes/3c-profil_leader.png",
      ordre: 3,
      niveau: 3,
      type: "ETAPE3",
      objectifs: {
        create: [
          {
            code: "L0",
            description:
              "Passer une spé au choix. Précise laquelle dans ta justification.",
            type: "COMPETENCE",
          },
          {
            code: "L1",
            description:
              "Savoir faire émerger une vision et être fédérateur, avec dynamisme et ouverture.",
            type: "COMPETENCE",
          },
          {
            code: "L2",
            description:
              "Déléguer aux équipiers les missions en discernant leurs compétences.",
            type: "COMPETENCE",
          },
          {
            code: "L3",
            description:
              "Savoir travailler en équipe : écoute et remise en question, prendre en compte les idées et avis de tous les équipiers.",
            type: "COMPETENCE",
          },
          {
            code: "L4",
            description:
              "Connaître des techniques de médiation et savoir les mettre en œuvre entre les équipiers.",
            type: "COMPETENCE",
          },
          {
            code: "L5",
            description:
              "Gérer un projet en listant les objectifs et les moyens nécessaires. Élaborer un planning. Animer au travers de réunions l’avancement du projet. Rédiger un bilan.",
            type: "COMPETENCE",
          },
          {
            code: "L6",
            description:
              "Être capable de s’adapter et trouver des solutions aux difficultés rencontrées.",
            type: "COMPETENCE",
          },
          {
            code: "L7",
            description:
              "Veiller à l’information des partenaires (Églises, Mouvement, Parents, ...) en adaptant les moyens et messages tout en ayant conscience des enjeux.",
            type: "COMPETENCE",
          },
          {
            code: "L8",
            description:
              "Gérer une équipe de travail sur 2 années ou 2 camps. Cette réalisation peut être effectuée en dehors du cadre Flambeaux.",
            type: "REALISATION",
            fichiersRequis: true,
          },
          {
            code: "L9",
            description:
              "Présenter un rapport de projet Flambeaux mettant en évidence les compétences ci-dessus, à l’écrit ou sous forme de vidéo/audio.",
            type: "REALISATION",
            fichiersRequis: true,
          },
        ],
      },
    },
  });

  console.log(`Created etape: ${etapeLeader.name}`);

  const ETAPE_COULEURS: Record<string, string> = {
    "2b": "#ece835",
    "2c": "#2357a7",
    "2e": "#eabf2c",
    "2f": "#f37b61",
    "2g": "#cc7b4d",
    "2h": "#e07f31",
    "2i": "#3a7155",
    "2j": "#733d8a",
    "2k": "#333333",
    "2l": "#4bbe97",
    "2m": "#9a1622",
    "2n": "#9d57a2",
    "3b": "#26bebc",
    "3c": "#71b747",
  };

  for (const [number, couleur] of Object.entries(ETAPE_COULEURS)) {
    await prisma.etape.updateMany({ where: { number }, data: { couleur } });
  }

  console.log(
    `Updated couleur for ${Object.keys(ETAPE_COULEURS).length} etapes`,
  );

  for (const [index, numeroSpecialite] of SPECIALITES_EXPERT.entries()) {
    const specialite = await prisma.etape.findUniqueOrThrow({
      where: { number: numeroSpecialite },
    });

    await prisma.etape.create({
      data: {
        number: `3a-${numeroSpecialite}`,
        name: `Expert ${specialite.name}`,
        description:
          "Étape 3 « Expert » : progresser et servir davantage dans la spécialité pour être reconnu expert du domaine. Chaque Expert est marqué par sa réalisation finale, qui apporte un nouvel outil ou savoir-faire utile au Mouvement.",
        image_src: specialite.image_src,
        couleur: specialite.couleur,
        ordre: 4 + index,
        niveau: 3,
        type: "ETAPE3",
        specialiteId: specialite.id,
        objectifs: { create: [...OBJECTIFS_EXPERT] },
      },
    });
  }

  console.log(`Created ${SPECIALITES_EXPERT.length} etapes Expert`);

  console.log("\nSeeding finished.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
