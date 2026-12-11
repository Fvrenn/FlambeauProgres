import ClientPage from "./ClientPage";

import { ouvrirSession } from "@/lib/auth-server";
import { redirectToLogin } from "@/lib/auth-redirect";
import { libelleEmail } from "@/lib/email-provisoire";

export const metadata = {
  title: "Remonter un bug",
};

export default async function SignalerBugPage() {
  const user = await ouvrirSession();

  if (!user) {
    await redirectToLogin();

    return null;
  }

  return <ClientPage compte={`${user.name} (${libelleEmail(user.email)})`} />;
}
