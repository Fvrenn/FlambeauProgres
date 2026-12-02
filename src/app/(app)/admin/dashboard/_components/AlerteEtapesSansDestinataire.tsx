import type { EtapeSansDestinataire } from "@/types";

import { AlerteTableauDeBord } from "./AlerteTableauDeBord";

import { estEtape3 } from "@/lib/roles";

type AlerteEtapesSansDestinataireProps = {
  etapes: EtapeSansDestinataire[];
  peutGererAssignations: boolean;
};

function causeDe(etape: EtapeSansDestinataire): string {
  return estEtape3(etape.type)
    ? "aucun membre de la Commission Formation"
    : "aucun référent assigné";
}

export function AlerteEtapesSansDestinataire({
  etapes,
  peutGererAssignations,
}: AlerteEtapesSansDestinataireProps) {
  if (etapes.length === 0) {
    return null;
  }

  return (
    <AlerteTableauDeBord
      icone="solar:user-cross-rounded-linear"
      idTitre="etapes-sans-destinataire"
      introduction="Quand un chef y dépose son travail, ni notification ni email ne part. Le travail reste visible dans « En attente » du suivi de la Commission et de la Coordination."
      lien={
        peutGererAssignations
          ? { href: "/admin/assignations", libelle: "Gérer les assignations" }
          : null
      }
      titre={`Personne ne sera prévenu pour ${etapes.length === 1 ? "cette étape" : "ces étapes"}`}
    >
      {etapes.map((etape) => (
        <li key={etape.id}>
          <span className="font-bold">{etape.name}</span> : {causeDe(etape)}
        </li>
      ))}
    </AlerteTableauDeBord>
  );
}
