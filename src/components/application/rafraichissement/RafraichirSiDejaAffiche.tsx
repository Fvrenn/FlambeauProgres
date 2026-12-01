"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  type AdressesVisitees,
  adresseDeLEcran,
  visiter,
} from "@/lib/rafraichissement";

export function RafraichirSiDejaAffiche() {
  const router = useRouter();
  const adresse = adresseDeLEcran(usePathname(), useSearchParams().toString());
  const visites = useRef<AdressesVisitees>(new Set());
  const derniereAdresse = useRef<string | null>(null);

  useEffect(() => {
    if (derniereAdresse.current === adresse) {
      return;
    }

    derniereAdresse.current = adresse;

    const suite = visiter(visites.current, adresse);

    visites.current = suite.visites;

    if (suite.rafraichir) {
      router.refresh();
    }
  }, [adresse, router]);

  return null;
}
