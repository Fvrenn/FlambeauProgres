import FormationClientPage from "./ClientPage";

import { RafraichissementArrierePlan } from "@/components/application/rafraichissement/RafraichissementArrierePlan";
import { getUser } from "@/lib/auth-server";
import { redirectToLogin } from "@/lib/auth-redirect";
import { FormationService } from "@/services/formation.service";
import { PageEntete, PageEnveloppe } from "@/components/ui";

export default async function FormationPage() {
  const user = await getUser();

  if (!user) {
    await redirectToLogin();

    return null;
  }

  const formations = await FormationService.list();

  return (
    <>
      <RafraichissementArrierePlan />
      <PageEnveloppe>
        <PageEntete titre="Formation" />
        <FormationClientPage formations={formations} />
      </PageEnveloppe>
    </>
  );
}
