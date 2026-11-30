import FormationsClientPage from "./ClientPage";

import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { exigerRole } from "@/lib/auth-guards";
import { ROLES_GESTION_ADMIN } from "@/lib/roles";
import { FormationService } from "@/services/formation.service";

export default async function AdminFormationsPage() {
  await exigerRole(...ROLES_GESTION_ADMIN);

  const formations = await FormationService.list();

  return (
    <>
      <RafraichissementArrierePlan />
      <FormationsClientPage formations={formations} />
    </>
  );
}
