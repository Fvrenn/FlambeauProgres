import type { TypeEtape, UserRole } from "@prisma/client";

const NIVEAU_ETAPE_3 = 3;

export const ROLES_ADMIN: UserRole[] = [
  "ADMIN",
  "COMMISSION_FORMATION",
  "COORDINATEUR_NATIONAL",
];

export const ROLES_ENCADRANT: UserRole[] = ["REFERENT", ...ROLES_ADMIN];

export const ROLES_ESPACE_COMMISSION: UserRole[] = [
  "COMMISSION_FORMATION",
  "ADMIN",
];

export const ROLES_ESPACE_COORDINATION: UserRole[] = [
  "COORDINATEUR_NATIONAL",
  "ADMIN",
];

export const ROLES_GESTION_REMISES: UserRole[] = [
  "COORDINATEUR_NATIONAL",
  "ADMIN",
];

export const ROLES_GESTION_ADMIN: UserRole[] = [
  "ADMIN",
  "COMMISSION_FORMATION",
];

export const MESSAGE_REFUS_ASSIGNATION =
  "Seuls un administrateur et la commission Formation assignent des référents";

export const MESSAGE_PAS_REFERENT_ETAPE_2 =
  "Vous n'êtes pas référent de cette étape : seul son référent l'évalue et la valide.";

export const roleColorMap: Record<
  UserRole,
  "default" | "primary" | "secondary" | "success" | "warning" | "danger"
> = {
  CHEF: "default",
  REFERENT: "secondary",
  ADMIN: "danger",
  COMMISSION_FORMATION: "warning",
  COORDINATEUR_NATIONAL: "primary",
};

export const roleLabelMap: Record<UserRole, string> = {
  CHEF: "Chef",
  REFERENT: "Référent",
  ADMIN: "Administrateur",
  COMMISSION_FORMATION: "Commission Formation",
  COORDINATEUR_NATIONAL: "Coordinateur National",
};

export type TypeEtapeAObtenir = Exclude<TypeEtape, "JALON">;

export type DroitsSurEtape = {
  peutOuvrir: boolean;
  peutEvaluer: boolean;
  peutValider: boolean;
};

export const AUCUN_DROIT: DroitsSurEtape = {
  peutOuvrir: false,
  peutEvaluer: false,
  peutValider: false,
};

export function estAdmin(role: UserRole | null | undefined): boolean {
  return Boolean(role && ROLES_ADMIN.includes(role));
}

export function estEncadrant(role: UserRole | null | undefined): boolean {
  return Boolean(role && ROLES_ENCADRANT.includes(role));
}

export function accedeEspaceCommission(
  role: UserRole | null | undefined,
): boolean {
  return Boolean(role && ROLES_ESPACE_COMMISSION.includes(role));
}

export function accedeEspaceCoordination(
  role: UserRole | null | undefined,
): boolean {
  return Boolean(role && ROLES_ESPACE_COORDINATION.includes(role));
}

export function estNiveauEtape3(niveau: number): boolean {
  return niveau >= NIVEAU_ETAPE_3;
}

export function estReferentDOffice(role: UserRole | null | undefined): boolean {
  return role === "ADMIN";
}

export function peutGererAdministration(
  role: UserRole | null | undefined,
): boolean {
  return Boolean(role && ROLES_GESTION_ADMIN.includes(role));
}

export function peutGererRemises(role: UserRole | null | undefined): boolean {
  return Boolean(role && ROLES_GESTION_REMISES.includes(role));
}

export function droitsSelonRole(input: {
  role: UserRole | null | undefined;
  type: TypeEtape;
  estAssigne: boolean;
}): DroitsSurEtape {
  const { role, type, estAssigne } = input;

  switch (type) {
    case "ETAPE2": {
      const estReferentDeLEtape =
        estEncadrant(role) && (estReferentDOffice(role) || estAssigne);

      return {
        peutOuvrir: estReferentDeLEtape || peutConsulterTousLesDossiers(role),
        peutEvaluer: estReferentDeLEtape,
        peutValider: estReferentDeLEtape,
      };
    }
    case "ETAPE3":
      return {
        peutOuvrir: peutConsulterTousLesDossiers(role),
        peutEvaluer: accedeEspaceCommission(role),
        peutValider: accedeEspaceCoordination(role),
      };
    case "JALON":
      return AUCUN_DROIT;
  }
}

function peutConsulterTousLesDossiers(
  role: UserRole | null | undefined,
): boolean {
  return accedeEspaceCommission(role) || accedeEspaceCoordination(role);
}

export function peutEvaluerEtape3(role: UserRole | null | undefined): boolean {
  return droitsSelonRole({ role, type: "ETAPE3", estAssigne: false })
    .peutEvaluer;
}

export function peutValiderEtape3(role: UserRole | null | undefined): boolean {
  return droitsSelonRole({ role, type: "ETAPE3", estAssigne: false })
    .peutValider;
}

function peutTraiterSonPropreDossier(
  role: UserRole | null | undefined,
): boolean {
  return role === "ADMIN";
}

export function peutTraiterDossierDe(
  role: UserRole | null | undefined,
  valideurId: string,
  chefId: string,
): boolean {
  return valideurId !== chefId || peutTraiterSonPropreDossier(role);
}

export function estEtape3(type: TypeEtape): boolean {
  return type === "ETAPE3";
}

export function etapeSeGereParAssignation(etape: { type: TypeEtape }): boolean {
  return etape.type === "ETAPE2";
}

export function competenceSoumiseAEvaluation(niveau: number): boolean {
  return estNiveauEtape3(niveau);
}

export function messageRefusEvaluation(type: TypeEtape): string {
  return estEtape3(type)
    ? "Seuls la commission Formation et un administrateur évaluent les compétences et réalisations de l'étape 3"
    : MESSAGE_PAS_REFERENT_ETAPE_2;
}

export function messageRefusValidation(type: TypeEtape): string {
  return estEtape3(type)
    ? "Seuls le Coordinateur National et un administrateur valident l'étape 3"
    : MESSAGE_PAS_REFERENT_ETAPE_2;
}
