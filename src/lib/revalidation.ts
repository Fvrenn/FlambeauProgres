import "server-only";

import { revalidatePath } from "next/cache";

export const BARRE_LATERALE = "barre-laterale";

type Ecran = `/${string}` | typeof BARRE_LATERALE;

const ECRANS_DU_CHEF: Ecran[] = ["/", "/progression"];

const ECRANS_DE_TRAITEMENT: Ecran[] = [
  "/referent/dashboard",
  "/referent/revision",
  "/commission/evaluations",
  "/commission/dossier",
  "/coordination/validations",
  "/coordination/dossier",
];

const ECRANS_DE_SUIVI: Ecran[] = [
  "/referent/suivi",
  "/commission/suivi",
  "/coordination/suivi",
];

const TABLEAU_DE_BORD_ADMIN: Ecran = "/admin/dashboard";
const FICHE_ETAPE_ADMIN: Ecran = "/admin/etapes/[id]";

const ECRANS_D_UNE_JUSTIFICATION: Ecran[] = [
  "/",
  ...ECRANS_DE_TRAITEMENT,
  ...ECRANS_DE_SUIVI,
  BARRE_LATERALE,
  TABLEAU_DE_BORD_ADMIN,
];

const ECRANS_PAR_ECRITURE = {
  "justification-soumise": ECRANS_D_UNE_JUSTIFICATION,
  "justification-annulee": ECRANS_D_UNE_JUSTIFICATION,
  "message-envoye": ECRANS_D_UNE_JUSTIFICATION,
  "objectif-valide": [...ECRANS_D_UNE_JUSTIFICATION, "/progression"],
  "etape-validee": [
    ...ECRANS_DU_CHEF,
    ...ECRANS_DE_TRAITEMENT,
    ...ECRANS_DE_SUIVI,
    BARRE_LATERALE,
  ],
  "jalon-franchi": ECRANS_DU_CHEF,
  "ecusson-remis": ECRANS_DE_SUIVI,
  "progression-declaree": ["/profil", ...ECRANS_DU_CHEF],
  "accueil-termine": ["/profil", ...ECRANS_DU_CHEF],
  "notification-lue": ["/"],
  "role-modifie": [
    "/admin/users",
    "/admin/assignations",
    TABLEAU_DE_BORD_ADMIN,
  ],
  "assignation-modifiee": ["/admin/assignations", TABLEAU_DE_BORD_ADMIN],
  "etape-modifiee": [
    "/admin/etapes",
    FICHE_ETAPE_ADMIN,
    TABLEAU_DE_BORD_ADMIN,
    ...ECRANS_DU_CHEF,
    BARRE_LATERALE,
  ],
  "objectif-modifie": [
    FICHE_ETAPE_ADMIN,
    TABLEAU_DE_BORD_ADMIN,
    ...ECRANS_DU_CHEF,
    ...ECRANS_DE_TRAITEMENT,
  ],
  "formation-modifiee": [
    "/admin/formations",
    "/formation",
    TABLEAU_DE_BORD_ADMIN,
  ],
} satisfies Record<string, readonly Ecran[]>;

export type Ecriture = keyof typeof ECRANS_PAR_ECRITURE;

export function ecransApres(ecriture: Ecriture): readonly Ecran[] {
  return ECRANS_PAR_ECRITURE[ecriture];
}

export function revaliderApres(ecriture: Ecriture): void {
  for (const ecran of ecransApres(ecriture)) {
    // L'écriture est déjà validée. Un écran en échec ne doit pas faire rejouer l'action.
    try {
      revaliderEcran(ecran);
    } catch (erreur) {
      console.error("Échec du rafraîchissement", ecriture, ecran, erreur);
    }
  }
}

function revaliderEcran(ecran: Ecran): void {
  if (ecran === BARRE_LATERALE) {
    revalidatePath("/", "layout");
  } else if (ecran.includes("[")) {
    revalidatePath(ecran, "page");
  } else {
    revalidatePath(ecran);
  }
}
