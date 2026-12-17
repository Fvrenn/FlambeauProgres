import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import {
  BARRE_LATERALE,
  type Ecriture,
  ecransApres,
  revaliderApres,
} from "./revalidation";

const CHEF = ["/", "/progression"];
const TRAITEMENT = [
  "/referent/dashboard",
  "/referent/revision",
  "/commission/evaluations",
  "/commission/dossier",
  "/coordination/validations",
  "/coordination/dossier",
];
const SUIVI = ["/referent/suivi", "/commission/suivi", "/coordination/suivi"];
const JUSTIFICATION = [
  "/",
  ...TRAITEMENT,
  ...SUIVI,
  BARRE_LATERALE,
  "/admin/dashboard",
];

const LIGNES_DE_L_ADR: [string, Ecriture, string[]][] = [
  ["1 : justification soumise", "justification-soumise", JUSTIFICATION],
  ["2 : justification annulée", "justification-annulee", JUSTIFICATION],
  ["3 : message du chef", "message-envoye", JUSTIFICATION],
  ["4 : message d'un évaluateur", "message-envoye", JUSTIFICATION],
  [
    "5 : objectif validé ou validation annulée",
    "objectif-valide",
    [...JUSTIFICATION, "/progression"],
  ],
  [
    "6 : étape validée",
    "etape-validee",
    [...CHEF, ...TRAITEMENT, ...SUIVI, BARRE_LATERALE],
  ],
  ["7 : jalon franchi", "jalon-franchi", CHEF],
  ["8 : écusson remis ou retiré", "ecusson-remis", SUIVI],
  [
    "9 : progression déclarée",
    "progression-declaree",
    ["/profil", "/", "/progression"],
  ],
  [
    "10 : accueil terminé ou passé",
    "accueil-termine",
    ["/profil", "/", "/progression"],
  ],
  ["11 : notification lue", "notification-lue", ["/"]],
  [
    "12 : rôle changé",
    "role-modifie",
    ["/admin/users", "/admin/assignations", "/admin/dashboard"],
  ],
  [
    "13 : assignation créée ou supprimée",
    "assignation-modifiee",
    ["/admin/assignations", "/admin/dashboard"],
  ],
  [
    "14 : étape modifiée par l'admin",
    "etape-modifiee",
    [
      "/admin/etapes",
      "/admin/etapes/[id]",
      "/admin/dashboard",
      ...CHEF,
      BARRE_LATERALE,
    ],
  ],
  [
    "15 : objectif modifié par l'admin",
    "objectif-modifie",
    ["/admin/etapes/[id]", "/admin/dashboard", ...CHEF, ...TRAITEMENT],
  ],
  [
    "16 : formation modifiée",
    "formation-modifiee",
    ["/admin/formations", "/formation", "/admin/dashboard"],
  ],
];

function sansOrdre(liste: readonly string[]) {
  return [...liste].sort();
}

describe("ecransApres : une écriture, la liste de l'ADR-0007", () => {
  it.each(LIGNES_DE_L_ADR)("ADR-0007 ligne %s", (_ligne, ecriture, attendu) => {
    expect(sansOrdre(ecransApres(ecriture))).toEqual(sansOrdre(attendu));
  });

  it("ADR-0007 ligne 17 : une notification lue ne revalide aucun écran d'espace encadrant", () => {
    expect(ecransApres("notification-lue")).toEqual(["/"]);
  });

  it("ADR-0007 ligne 18 : /progression est absente d'une justification soumise, présente d'un objectif validé", () => {
    expect(ecransApres("justification-soumise")).not.toContain("/progression");
    expect(ecransApres("objectif-valide")).toContain("/progression");
  });

  it.each(LIGNES_DE_L_ADR)(
    "la liste de la ligne %s n'a aucun doublon",
    (_ligne, ecriture) => {
      const ecrans = ecransApres(ecriture);

      expect(new Set(ecrans).size).toBe(ecrans.length);
    },
  );
});

describe("revaliderApres : la traduction d'un écran en revalidatePath", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("journalise la page en panne et poursuit le rafraîchissement après une écriture réussie", () => {
    const panne = new Error("panne");
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.mocked(revalidatePath).mockImplementationOnce(() => {
      throw panne;
    });
    try {
      revaliderApres("formation-modifiee");
      expect(journal).toHaveBeenCalledWith(
        expect.any(String),
        "formation-modifiee",
        "/admin/formations",
        panne,
      );
      expect(revalidatePath).toHaveBeenCalledWith("/admin/dashboard");
    } finally {
      journal.mockRestore();
    }
  });
  it("revalide la barre latérale par le layout de la racine", () => {
    revaliderApres("etape-validee");

    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("revalide une route à paramètre comme motif de page", () => {
    revaliderApres("objectif-modifie");

    expect(revalidatePath).toHaveBeenCalledWith("/admin/etapes/[id]", "page");
  });

  it("revalide une route simple sans type", () => {
    revaliderApres("notification-lue");

    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("ne revalide que les écrans de la liste, un appel par écran", () => {
    revaliderApres("formation-modifiee");

    expect(revalidatePath).toHaveBeenCalledTimes(
      ecransApres("formation-modifiee").length,
    );
  });
});

describe("chaque écriture est appelée par une action", () => {
  it("aucune écriture n'est restée sans appelant", () => {
    const sources = DOSSIERS_D_ACTIONS.flatMap(lireSources).join("\n");

    for (const [, ecriture] of LIGNES_DE_L_ADR) {
      const appelDirect = sources.includes(`revaliderApres("${ecriture}")`);
      const actionAdmin = sources.includes(`ecriture: "${ecriture}"`);

      expect(appelDirect || actionAdmin, ecriture).toBe(true);
    }
  });
});

describe("chaque écran nommé est une page de l'app", () => {
  it("aucune route renommée ne désactive la revalidation en silence", () => {
    const routes = routesDesPages();
    const nommes = LIGNES_DE_L_ADR.flatMap(([, , ecrans]) => ecrans).filter(
      (ecran) => ecran !== BARRE_LATERALE,
    );

    for (const ecran of new Set(nommes)) {
      expect(routes, ecran).toContain(ecran);
    }
  });
});

const DOSSIERS_D_ACTIONS = [
  join(process.cwd(), "src", "actions"),
  join(process.cwd(), "src", "app", "(app)", "admin", "_actions"),
];

function routesDesPages(): string[] {
  const racine = join(process.cwd(), "src", "app");

  return readdirSync(racine, { recursive: true, encoding: "utf8" })
    .filter((fichier) => /(^|[\\/])page\.tsx$/.test(fichier))
    .map((fichier) => {
      const segments = fichier
        .split(/[\\/]/)
        .slice(0, -1)
        .filter((segment) => !/^\(.*\)$/.test(segment));

      return `/${segments.join("/")}`;
    });
}

function lireSources(dossier: string): string[] {
  return readdirSync(dossier, { recursive: true, encoding: "utf8" })
    .filter(
      (fichier) => fichier.endsWith(".ts") && !fichier.endsWith(".test.ts"),
    )
    .map((fichier) => readFileSync(join(dossier, fichier), "utf8"));
}
