import type { ReferentAbsent } from "@/types";

import { AlerteTableauDeBord } from "./AlerteTableauDeBord";

import { DELAI_ABSENCE_REFERENT_MOIS } from "@/lib/absence-referent";

type AlerteReferentsAbsentsProps = {
  referents: ReferentAbsent[];
  peutGererUtilisateurs: boolean;
};

export function AlerteReferentsAbsents({
  referents,
  peutGererUtilisateurs,
}: AlerteReferentsAbsentsProps) {
  if (referents.length === 0) {
    return null;
  }

  const plusieurs = referents.length > 1;

  return (
    <AlerteTableauDeBord
      icone="solar:clock-circle-linear"
      idTitre="referents-absents"
      introduction={
        plusieurs
          ? "Ils reçoivent encore les emails de leurs étapes. S'ils ont quitté le mouvement, repassez-les chefs : leurs assignations sont alors retirées."
          : "Il reçoit encore les emails de ses étapes. S'il a quitté le mouvement, repassez-le chef : ses assignations sont alors retirées."
      }
      lien={
        peutGererUtilisateurs
          ? { href: "/admin/users", libelle: "Gérer les utilisateurs" }
          : null
      }
      titre={
        plusieurs
          ? `Des référents assignés n'ont pas été vus depuis ${DELAI_ABSENCE_REFERENT_MOIS} mois`
          : `Un référent assigné n'a pas été vu depuis ${DELAI_ABSENCE_REFERENT_MOIS} mois`
      }
    >
      {referents.map((referent) => (
        <li key={referent.id}>
          <span className="font-bold">{referent.name}</span> :{" "}
          {referent.etapes.join(", ")} ; {absenceDe(referent)}
        </li>
      ))}
    </AlerteTableauDeBord>
  );
}

function absenceDe({ moisSansConnexion }: ReferentAbsent): string {
  return moisSansConnexion === null
    ? "aucune connexion enregistrée"
    : `pas vu depuis ${moisSansConnexion} mois`;
}
