import EtapesClientPage from "./ClientPage";

import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { exigerRole } from "@/lib/auth-guards";
import { ROLES_GESTION_ADMIN } from "@/lib/roles";
import { EtapeAdminService } from "@/services/etape-admin.service";

export default async function AdminEtapesPage() {
  await exigerRole(...ROLES_GESTION_ADMIN);

  const etapes = await EtapeAdminService.list();

  return (
    <>
      <RafraichissementArrierePlan />
      <EtapesClientPage etapes={etapes} />
    </>
  );
}
