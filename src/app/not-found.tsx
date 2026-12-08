import Link from "next/link";
import { connection } from "next/server";

import { EcranMessage } from "@/components/ui";

export default async function NotFound() {
  await connection();

  return (
    <EcranMessage
      action={
        <Link
          className="mt-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
          href="/"
        >
          Retour au tableau de bord
        </Link>
      }
      code="404"
      description="La page que vous cherchez n'existe pas ou a été déplacée."
      gabarit="ecran"
      titre="Page introuvable"
    />
  );
}
