import { revalidatePath } from "next/cache";
import { expect, vi } from "vitest";

import { type Ecriture, revaliderApres } from "@/lib/revalidation";

function ecransRevalides(): string[] {
  return vi
    .mocked(revalidatePath)
    .mock.calls.map(([chemin, type]) => (type ? `${chemin} (${type})` : chemin))
    .sort();
}

function ecransDe(ecriture: Ecriture): string[] {
  vi.mocked(revalidatePath).mockClear();
  revaliderApres(ecriture);

  const ecrans = ecransRevalides();

  vi.mocked(revalidatePath).mockClear();

  return ecrans;
}

export function verifierRevalidation(ecriture: Ecriture): void {
  const revalides = ecransRevalides();

  expect(revalides.length).toBeGreaterThan(0);
  expect(revalides).toEqual(ecransDe(ecriture));
}
