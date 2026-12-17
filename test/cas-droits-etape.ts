import type { TypeEtape, UserRole } from "@prisma/client";

type CasDroits = {
  libelle: string;
  role: UserRole;
  type: TypeEtape;
  estAssigne: boolean;
  peutOuvrir: boolean;
  peutEvaluer: boolean;
  peutValider: boolean;
};

const ROLES: UserRole[] = [
  "CHEF",
  "REFERENT",
  "COMMISSION_FORMATION",
  "COORDINATEUR_NATIONAL",
  "ADMIN",
];

const DROIT_PARTOUT = {
  peutOuvrir: true,
  peutEvaluer: true,
  peutValider: true,
};

const AUCUN_DROIT_ATTENDU = {
  peutOuvrir: false,
  peutEvaluer: false,
  peutValider: false,
};

const OUVRIR_SEULEMENT = {
  peutOuvrir: true,
  peutEvaluer: false,
  peutValider: false,
};

const casJalon = ROLES.flatMap((role) =>
  [true, false].map(
    (estAssigne): CasDroits => ({
      libelle: `ADR-0001 ligne 17 : ${role} sur un Jalon (assigné : ${estAssigne})`,
      role,
      type: "JALON",
      estAssigne,
      ...AUCUN_DROIT_ATTENDU,
    }),
  ),
);

const LIGNES_ADR_0001: CasDroits[] = [
  {
    libelle: "ADR-0001 ligne 1 : un chef sur une Étape 2",
    role: "CHEF",
    type: "ETAPE2",
    estAssigne: false,
    ...AUCUN_DROIT_ATTENDU,
  },
  {
    libelle: "ADR-0001 ligne 1 : un chef assigné par erreur à une Étape 2",
    role: "CHEF",
    type: "ETAPE2",
    estAssigne: true,
    ...AUCUN_DROIT_ATTENDU,
  },
  {
    libelle: "ADR-0001 ligne 2 : un référent assigné à une Étape 2",
    role: "REFERENT",
    type: "ETAPE2",
    estAssigne: true,
    ...DROIT_PARTOUT,
  },
  {
    libelle: "ADR-0001 ligne 3 : un référent non assigné à une Étape 2",
    role: "REFERENT",
    type: "ETAPE2",
    estAssigne: false,
    ...AUCUN_DROIT_ATTENDU,
  },
  {
    libelle: "ADR-0001 ligne 4 : la Commission assignée à une Étape 2",
    role: "COMMISSION_FORMATION",
    type: "ETAPE2",
    estAssigne: true,
    ...DROIT_PARTOUT,
  },
  {
    libelle:
      "ADR-0001 ligne 38 : la Commission non assignée à une Étape 2, en lecture seule (remplace la ligne 5)",
    role: "COMMISSION_FORMATION",
    type: "ETAPE2",
    estAssigne: false,
    ...OUVRIR_SEULEMENT,
  },
  {
    libelle: "ADR-0001 ligne 6 : le Coordinateur assigné à une Étape 2",
    role: "COORDINATEUR_NATIONAL",
    type: "ETAPE2",
    estAssigne: true,
    ...DROIT_PARTOUT,
  },
  {
    libelle:
      "ADR-0001 ligne 39 : le Coordinateur non assigné à une Étape 2, en lecture seule (remplace la ligne 7)",
    role: "COORDINATEUR_NATIONAL",
    type: "ETAPE2",
    estAssigne: false,
    ...OUVRIR_SEULEMENT,
  },
  {
    libelle: "ADR-0001 ligne 8 : un admin sans assignation sur une Étape 2",
    role: "ADMIN",
    type: "ETAPE2",
    estAssigne: false,
    ...DROIT_PARTOUT,
  },
  {
    libelle: "ADR-0001 ligne 9 : un chef sur une Étape 3",
    role: "CHEF",
    type: "ETAPE3",
    estAssigne: false,
    ...AUCUN_DROIT_ATTENDU,
  },
  {
    libelle:
      "ADR-0001 ligne 10 : un référent assigné (ligne en base) à une Étape 3",
    role: "REFERENT",
    type: "ETAPE3",
    estAssigne: true,
    ...AUCUN_DROIT_ATTENDU,
  },
  {
    libelle: "ADR-0001 ligne 11 : un référent non assigné à une Étape 3",
    role: "REFERENT",
    type: "ETAPE3",
    estAssigne: false,
    ...AUCUN_DROIT_ATTENDU,
  },
  {
    libelle: "ADR-0001 ligne 12 : la Commission sur une Étape 3",
    role: "COMMISSION_FORMATION",
    type: "ETAPE3",
    estAssigne: false,
    peutOuvrir: true,
    peutEvaluer: true,
    peutValider: false,
  },
  {
    libelle: "ADR-0001 ligne 13 : le Coordinateur sur une Étape 3",
    role: "COORDINATEUR_NATIONAL",
    type: "ETAPE3",
    estAssigne: false,
    peutOuvrir: true,
    peutEvaluer: false,
    peutValider: true,
  },
  {
    libelle: "ADR-0001 ligne 14 : un admin sur une Étape 3",
    role: "ADMIN",
    type: "ETAPE3",
    estAssigne: false,
    ...DROIT_PARTOUT,
  },
  ...casJalon,
];

export const CAS_DROITS_ADR_0001 = LIGNES_ADR_0001.map(
  (cas) => [cas.libelle, cas] as const,
);
