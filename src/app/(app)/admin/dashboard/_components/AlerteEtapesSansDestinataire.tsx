import type { EtapeSansDestinataire } from "@/types";

import Link from "next/link";

import { Icon } from "@/lib/icons";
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
    <section
      aria-labelledby="etapes-sans-destinataire"
      className="flex flex-col gap-3 rounded-large bg-warning/15 p-5 text-warning-700"
    >
      <div className="flex items-center gap-2">
        <Icon icon="solar:user-cross-rounded-linear" width={22} />
        <h2 className="text-lg font-bold" id="etapes-sans-destinataire">
          Personne ne sera prévenu pour{" "}
          {etapes.length === 1 ? "cette étape" : "ces étapes"}
        </h2>
      </div>
      <p className="text-small">
        Quand un chef y dépose son travail, ni notification ni email ne part. Le
        travail reste visible dans « En attente » du suivi de la Commission et
        de la Coordination.
      </p>
      <ul className="flex flex-col gap-1 text-small">
        {etapes.map((etape) => (
          <li key={etape.id}>
            <span className="font-bold">{etape.name}</span> : {causeDe(etape)}
          </li>
        ))}
      </ul>
      {peutGererAssignations && (
        <Link
          className="w-fit text-small font-bold underline"
          href="/admin/assignations"
        >
          Gérer les assignations
        </Link>
      )}
    </section>
  );
}
