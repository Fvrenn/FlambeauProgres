import { SuiviValidations } from "@/components/suivi/SuiviValidations";
import { exigerRole } from "@/lib/auth-guards";
import { peutGererRemises, ROLES_ENCADRANT } from "@/lib/roles";

export default async function SuiviReferentPage() {
  const user = await exigerRole(...ROLES_ENCADRANT);

  return (
    <SuiviValidations
      description="Ce qui reste à traiter, les écussons à remettre et l'historique des remises, pour les étapes que vous suivez (toutes les étapes 2 pour un administrateur)."
      espace="referent"
      perimetre={{
        etapeIds: (user.etapesReferent ?? []).map((etape) => etape.id),
      }}
      peutGerer={peutGererRemises(user.role)}
    />
  );
}
