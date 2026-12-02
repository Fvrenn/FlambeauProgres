import ClientPage from "./ClientPage";

import { getUser } from "@/lib/auth-server";
import { redirectToLogin } from "@/lib/auth-redirect";
import { libelleEmail } from "@/lib/email-provisoire";
import { adresseSignalement } from "@/lib/signalement-bug";

export const metadata = {
  title: "Remonter un bug",
};

export default async function SignalerBugPage() {
  const user = await getUser();

  if (!user) {
    await redirectToLogin();

    return null;
  }

  return (
    <ClientPage
      adresse={adresseSignalement(process.env.BUG_REPORT_EMAIL)}
      compte={`${user.name} (${libelleEmail(user.email)})`}
    />
  );
}
