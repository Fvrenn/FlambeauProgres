import type { IdentiteWp } from "@/lib/wordpress-profile";

import { describe, expect, it } from "vitest";

import {
  champsAEnregistrer,
  champsAEnregistrerSansEmail,
  DOMAINE_EMAIL_PROVISOIRE,
  estEmailProvisoire,
  peutNoterLaConnexion,
  emailProvisoire,
  peutRattacherParEmail,
} from "./compte";

const identite: IdentiteWp = {
  wpUserId: 7,
  email: "marie@neuf.fr",
  name: "Marie Martin",
  image: "https://plateforme.test/marie.png",
  groupe: "Groupe Saint-Michel",
};

const compteAJour = {
  email: "marie@neuf.fr",
  name: "Marie Martin",
  image: "https://plateforme.test/marie.png",
  groupe: "Groupe Saint-Michel",
  emailPlateformeEnConflit: null,
};

describe("champsAEnregistrer", () => {
  it("ne propose aucune écriture quand rien ne diffère", () => {
    expect(champsAEnregistrer(compteAJour, identite)).toBeNull();
  });

  it.each([
    ["l'email", { email: "marie@ancien.fr" }],
    ["le nom", { name: "Marie M." }],
    ["l'avatar", { image: null }],
    ["le groupe", { groupe: null }],
  ])("propose les quatre champs quand %s diffère", (_champ, difference) => {
    expect(
      champsAEnregistrer({ ...compteAJour, ...difference }, identite),
    ).toEqual({
      email: "marie@neuf.fr",
      name: "Marie Martin",
      image: "https://plateforme.test/marie.png",
      groupe: "Groupe Saint-Michel",
    });
  });

  it("efface l'adresse en conflit quand l'email est enregistré", () => {
    const champs = champsAEnregistrer(
      {
        ...compteAJour,
        email: "marie@ancien.fr",
        emailPlateformeEnConflit: "marie@neuf.fr",
      },
      identite,
    );

    expect(champs).toEqual(
      expect.objectContaining({
        email: "marie@neuf.fr",
        emailPlateformeEnConflit: null,
      }),
    );
  });

  it("efface l'adresse en conflit même quand rien d'autre ne diffère (WordPress est revenu à l'adresse de l'app)", () => {
    expect(
      champsAEnregistrer(
        { ...compteAJour, emailPlateformeEnConflit: "marie@autre.fr" },
        identite,
      ),
    ).toEqual(expect.objectContaining({ emailPlateformeEnConflit: null }));
  });

  it("ne mentionne pas la colonne de conflit quand elle est déjà vide", () => {
    expect(
      champsAEnregistrer({ ...compteAJour, name: "Marie M." }, identite),
    ).not.toHaveProperty("emailPlateformeEnConflit");
  });
});

describe("champsAEnregistrerSansEmail", () => {
  const compteEnConflit = { ...compteAJour, email: "marie@ancien.fr" };

  it("pose l'adresse refusée et enregistre le nom, l'avatar et le groupe, sans jamais écrire l'email", () => {
    const champs = champsAEnregistrerSansEmail(compteEnConflit, identite);

    expect(champs).toEqual({
      name: "Marie Martin",
      image: "https://plateforme.test/marie.png",
      groupe: "Groupe Saint-Michel",
      emailPlateformeEnConflit: "marie@neuf.fr",
    });
    expect(champs).not.toHaveProperty("email");
  });

  it("ne propose aucune écriture quand le conflit est déjà noté et que rien d'autre ne diffère", () => {
    expect(
      champsAEnregistrerSansEmail(
        { ...compteEnConflit, emailPlateformeEnConflit: "marie@neuf.fr" },
        identite,
      ),
    ).toBeNull();
  });

  it("écrit de nouveau quand le conflit est déjà noté mais que le nom a changé", () => {
    expect(
      champsAEnregistrerSansEmail(
        {
          ...compteEnConflit,
          emailPlateformeEnConflit: "marie@neuf.fr",
          name: "Marie M.",
        },
        identite,
      ),
    ).toEqual(expect.objectContaining({ name: "Marie Martin" }));
  });

  it("remplace l'adresse en conflit quand WordPress en annonce une autre, elle aussi refusée", () => {
    expect(
      champsAEnregistrerSansEmail(
        { ...compteEnConflit, emailPlateformeEnConflit: "marie@premiere.fr" },
        identite,
      ),
    ).toEqual(
      expect.objectContaining({ emailPlateformeEnConflit: "marie@neuf.fr" }),
    );
  });
});

describe("peutRattacherParEmail", () => {
  const ligne = (partiel: {
    wpUserId?: number | null;
    role?:
      | "CHEF"
      | "REFERENT"
      | "COMMISSION_FORMATION"
      | "COORDINATEUR_NATIONAL"
      | "ADMIN";
    email?: string;
  }) => ({
    wpUserId: 9,
    role: "CHEF" as const,
    email: "marie@neuf.fr",
    ...partiel,
  });

  it("rattache une ligne sans wpUserId, quel que soit son rôle (créée avant l'authentification)", () => {
    expect(
      peutRattacherParEmail(ligne({ wpUserId: null, role: "ADMIN" }), 20),
    ).toBe(true);
  });

  it("rattache la ligne d'un chef liée à un autre wpUserId (compte recréé)", () => {
    expect(peutRattacherParEmail(ligne({}), 20)).toBe(true);
  });

  it.each([
    "REFERENT",
    "COMMISSION_FORMATION",
    "COORDINATEUR_NATIONAL",
    "ADMIN",
  ] as const)(
    "ne rattache jamais la ligne du rôle %s liée à un autre wpUserId",
    (role) => {
      expect(peutRattacherParEmail(ligne({ role }), 20)).toBe(false);
    },
  );

  it("garde la ligne d'un encadrant déjà liée au même wpUserId", () => {
    expect(
      peutRattacherParEmail(ligne({ wpUserId: 20, role: "ADMIN" }), 20),
    ).toBe(true);
  });

  it("ne rattache jamais la ligne provisoire d'une autre personne, même `CHEF`, pour qui saisirait son adresse inventée", () => {
    expect(
      peutRattacherParEmail(
        ligne({ wpUserId: 20, email: emailProvisoire(20) }),
        21,
      ),
    ).toBe(false);
  });
});

describe("estEmailProvisoire", () => {
  it("reconnaît l'adresse provisoire, sans tenir compte de la casse", () => {
    expect(estEmailProvisoire(emailProvisoire(20))).toBe(true);
    expect(estEmailProvisoire(emailProvisoire(20).toUpperCase())).toBe(true);
  });

  it("ne prend jamais une vraie adresse pour une adresse provisoire", () => {
    expect(estEmailProvisoire("marie@neuf.fr")).toBe(false);
    expect(estEmailProvisoire("marie@email-provisoire.invalid.fr")).toBe(false);
  });
});

describe("emailProvisoire", () => {
  it("est propre à chaque compte de la plateforme et sur un domaine réservé, jamais joignable", () => {
    expect(emailProvisoire(20)).toBe("attente-20@email-provisoire.invalid");
    expect(emailProvisoire(20)).not.toBe(emailProvisoire(21));
    expect(emailProvisoire(20).endsWith(`@${DOMAINE_EMAIL_PROVISOIRE}`)).toBe(
      true,
    );
    expect(DOMAINE_EMAIL_PROVISOIRE.endsWith(".invalid")).toBe(true);
  });
});

describe("peutNoterLaConnexion", () => {
  const maintenant = new Date("2026-12-02T12:00:00.000Z");
  const ilYA = (heures: number) =>
    new Date(maintenant.getTime() - heures * 60 * 60 * 1000);

  it("ADR-0008 ligne 26 : note la première connexion, quand aucune n'est enregistrée", () => {
    expect(peutNoterLaConnexion(null, maintenant)).toBe(true);
  });

  it("ADR-0008 ligne 26 : ne note pas une seconde connexion dans la même journée", () => {
    expect(peutNoterLaConnexion(ilYA(1), maintenant)).toBe(false);
    expect(peutNoterLaConnexion(ilYA(23.9), maintenant)).toBe(false);
  });

  it("ADR-0008 ligne 26 : note de nouveau dès que vingt-quatre heures se sont écoulées", () => {
    expect(peutNoterLaConnexion(ilYA(24), maintenant)).toBe(true);
    expect(peutNoterLaConnexion(ilYA(24 * 30), maintenant)).toBe(true);
  });

  it("ADR-0008 ligne 26 : ne réécrit pas une date postérieure à l'horloge du serveur (décalage d'horloge)", () => {
    expect(peutNoterLaConnexion(ilYA(-2), maintenant)).toBe(false);
  });
});
