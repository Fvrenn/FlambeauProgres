import type { RattachementEnAttente } from "@/types";

import { AlerteTableauDeBord } from "./AlerteTableauDeBord";

import { roleLabelMap } from "@/lib/roles";

type AlerteRattachementsEnAttenteProps = {
  personnes: RattachementEnAttente[];
  peutGererUtilisateurs: boolean;
};

const INTRODUCTION =
  "Par prudence, l'app ne rattache jamais automatiquement un compte de la plateforme à la ligne d'un encadrant déjà liée à un autre compte : le compte neuf n'a aucun droit, et les emails de l'app n'y parviennent pas. Si c'est bien la même personne, rattachez-la à la main (procédure docs/conflit-email-compte.md, « Rattacher à la main »).";

export function AlerteRattachementsEnAttente({
  personnes,
  peutGererUtilisateurs,
}: AlerteRattachementsEnAttenteProps) {
  if (personnes.length === 0) {
    return null;
  }

  return (
    <AlerteTableauDeBord
      icone="solar:link-linear"
      idTitre="rattachements-en-attente"
      introduction={INTRODUCTION}
      lien={
        peutGererUtilisateurs
          ? { href: "/admin/users", libelle: "Gérer les utilisateurs" }
          : null
      }
      titre={
        personnes.length > 1
          ? `${personnes.length} personnes portent l'adresse d'un encadrant déjà lié à un autre compte`
          : "Une personne porte l'adresse d'un encadrant déjà lié à un autre compte"
      }
    >
      {personnes.map((personne) => (
        <li key={personne.id}>
          <span className="font-bold">{personne.name}</span> :{" "}
          {peutGererUtilisateurs
            ? `la plateforme annonce ${personne.emailAnnonce}, adresse de `
            : "la plateforme annonce l'adresse de "}
          <span className="font-bold">{personne.porteur}</span> (
          {roleLabelMap[personne.rolePorteur]})
        </li>
      ))}
    </AlerteTableauDeBord>
  );
}
