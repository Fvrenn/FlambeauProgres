import "server-only";

import { cache } from "react";

import { getCurrentUser as getWordpressUser } from "./wordpress-auth";

import { etapesSuivies } from "@/services/acces.service";

export const getUser = cache(async () => {
  const user = await getWordpressUser();

  if (!user) {
    return undefined;
  }

  return { ...user, etapesReferent: await etapesSuivies(user) };
});
