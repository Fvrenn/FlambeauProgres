import type { EmailEnConflit } from "@/types";

import { AlerteTableauDeBord } from "./AlerteTableauDeBord";

type AlerteEmailsEnConflitProps = {
  personnes: EmailEnConflit[];
  peutGererUtilisateurs: boolean;
};

const PROCEDURE = "docs/conflit-email-compte.md";

export function AlerteEmailsEnConflit({
  personnes,
  peutGererUtilisateurs,
}: AlerteEmailsEnConflitProps) {
  if (personnes.length === 0) {
    return null;
  }

  const plusieurs = personnes.length > 1;

  return (
    <AlerteTableauDeBord
      icone="solar:letter-linear"
      idTitre="emails-en-conflit"
      introduction={`La plateforme annonce une adresse déjà portée par un autre compte de l'app. ${consigneDe(plusieurs)} ; si l'ancien compte est obsolète, voir la procédure ${PROCEDURE}.`}
      lien={
        peutGererUtilisateurs
          ? { href: "/admin/users", libelle: "Gérer les utilisateurs" }
          : null
      }
      titre={
        plusieurs
          ? `L'email de ${personnes.length} personnes n'a pas pu être mis à jour`
          : "L'email d'une personne n'a pas pu être mis à jour"
      }
    >
      {personnes.map((personne) => (
        <li key={personne.id}>
          <span className="font-bold">{personne.name}</span> :{" "}
          {peutGererUtilisateurs
            ? `l'app garde ${personne.emailGarde}, la plateforme dit ${personne.emailAnnonce}, déjà portée par `
            : "l'adresse annoncée par la plateforme est déjà portée par "}
          <span className="font-bold">{personne.porteur}</span>
        </li>
      ))}
    </AlerteTableauDeBord>
  );
}

function consigneDe(plusieurs: boolean): string {
  return plusieurs
    ? "Ces personnes se connectent normalement, mais l'app garde l'ancienne adresse, et c'est là que partent leurs emails. Demandez-leur de reprendre une autre adresse sur la plateforme"
    : "Cette personne se connecte normalement, mais l'app garde l'ancienne adresse, et c'est là que partent ses emails. Demandez-lui de reprendre une autre adresse sur la plateforme";
}
