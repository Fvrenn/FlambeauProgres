"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { adresseDeLEcran, doitRafraichir } from "@/lib/rafraichissement";

export function RafraichirALaNavigation() {
  const router = useRouter();
  const adresse = adresseDeLEcran(usePathname(), useSearchParams().toString());
  const adressePrecedente = useRef<string | null>(null);

  useEffect(() => {
    if (adressePrecedente.current === adresse) {
      return;
    }

    const precedente = adressePrecedente.current;

    adressePrecedente.current = adresse;

    if (doitRafraichir(precedente, adresse)) {
      router.refresh();
    }
  }, [adresse, router]);

  return null;
}
