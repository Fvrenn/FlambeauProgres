import { redirect } from "next/navigation";

import EtapeDetailClientPage from "./ClientPage";

import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { exigerRole } from "@/lib/auth-guards";
import { ROLES_GESTION_ADMIN } from "@/lib/roles";
import { EtapeAdminService } from "@/services/etape-admin.service";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminEtapeDetailPage({ params }: PageProps) {
  await exigerRole(...ROLES_GESTION_ADMIN);

  const { id } = await params;
  const etape = await EtapeAdminService.getWithObjectifs(id);

  if (!etape) {
    redirect("/admin/etapes");
  }

  return (
    <>
      <RafraichissementArrierePlan />
      <EtapeDetailClientPage etape={etape} />
    </>
  );
}
