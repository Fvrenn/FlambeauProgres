"use client";

import type { Branche } from "@/lib/wordpress-profile";

import React, {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";

import ApercuChemise from "./ApercuChemise";
import BoutonTestCelebration from "./BoutonTestCelebration";
import { useMedia } from "./useMedia";

import {
  niveauChemise,
  type EtapeAvancement,
  type NiveauChemise,
  type NiveauPassant,
} from "@/lib/chemise-parts";
import {
  lireNiveauVu,
  niveauAvantCelebration,
  passantACelebrer,
} from "@/lib/celebration-passant";

const ChemiseModel = dynamic(
  () => import("./chemiseModel").then((mod) => mod.ChemiseModel),
  { ssr: false },
);

interface ChemiseAnimeeProps {
  etapes: EtapeAvancement[];
  branche: Branche | null;
  chefId: string | null;
  ecussonSelectionne?: string;
  telephone: boolean;
}

export default function ChemiseAnimee({
  etapes,
  branche,
  chefId,
  ecussonSelectionne,
  telephone,
}: ChemiseAnimeeProps) {
  const [chargee, setChargee] = useState(false);
  const [simulation, setSimulation] = useState<NiveauPassant | null>(null);
  const [enErreur, setEnErreur] = useState(false);
  const onCharge = useCallback(() => setChargee(true), []);
  const reduite = useMedia("(prefers-reduced-motion: reduce)");
  const niveau = niveauChemise(etapes);
  const cle = chefId ? `flambeaux:passant-vu:${chefId}` : null;
  const vu = useSyncExternalStore(
    suivreNiveau,
    () => lireMemoire(cle),
    () => undefined,
  );
  const nouveau = passantACelebrer(niveau, vu ?? null, reduite || enErreur);
  const celebration = reduite || enErreur ? null : (nouveau ?? simulation);
  const niveauAffiche =
    celebration === null ? niveau : niveauAvantCelebration(celebration);

  useEffect(() => {
    if (vu !== undefined && vu !== niveau && nouveau === null) {
      memoriser(cle, niveau);
    }
  }, [cle, niveau, vu, nouveau]);

  function handleFin() {
    if (nouveau !== null) memoriser(cle, nouveau);
    setSimulation(null);
  }

  return (
    <>
      <ApercuChemise
        branche={branche}
        className={`transition-opacity duration-500 ${chargee && !enErreur ? "opacity-0" : "opacity-100"}`}
        niveau={niveauAffiche}
      />
      <ChemiseBoundary onErreur={() => setEnErreur(true)}>
        <ChemiseModel
          branche={branche}
          ecussonSelectionne={ecussonSelectionne}
          etapes={etapes}
          isMobile={telephone}
          niveau={niveauAffiche}
          niveauACelebrer={celebration}
          onCelebrationTerminee={handleFin}
          onCharge={onCharge}
        />
      </ChemiseBoundary>
      <BoutonTestCelebration
        enCours={!chargee || enErreur || reduite || celebration !== null}
        onRejouer={setSimulation}
      />
    </>
  );
}

function suivreNiveau(actualiser: () => void) {
  window.addEventListener("storage", actualiser);
  window.addEventListener("passant-vu", actualiser);

  return () => {
    window.removeEventListener("storage", actualiser);
    window.removeEventListener("passant-vu", actualiser);
  };
}

function lireMemoire(cle: string | null) {
  try {
    return cle ? lireNiveauVu(window.localStorage.getItem(cle)) : null;
  } catch {
    return null;
  }
}

function memoriser(cle: string | null, niveau: NiveauChemise) {
  if (!cle) return;
  try {
    window.localStorage.setItem(cle, String(niveau));
    window.dispatchEvent(new Event("passant-vu"));
  } catch {}
}

class ChemiseBoundary extends React.Component<
  { children: React.ReactNode; onErreur: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onErreur();
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}
