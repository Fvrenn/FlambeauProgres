import type { EmailAEnvoyer, EnvoyerEmail } from "@/types";

export function creerBoiteEnvoi(): {
  envoyer: EnvoyerEmail;
  envoyes: EmailAEnvoyer[];
} {
  const envoyes: EmailAEnvoyer[] = [];

  return {
    envoyer: (email) => {
      envoyes.push(email);
    },
    envoyes,
  };
}
