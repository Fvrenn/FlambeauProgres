"use client";

import { NIVEAUX_PASSANTS, type NiveauPassant } from "@/lib/chemise-parts";

type BoutonTestCelebrationProps = {
  enCours: boolean;
  onRejouer: (niveau: NiveauPassant) => void;
};

export default function BoutonTestCelebration({
  enCours,
  onRejouer,
}: BoutonTestCelebrationProps) {
  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return (
    <div className="absolute left-2 top-2 z-20 flex flex-col gap-1 rounded-xl border border-dashed border-nav-active/60 bg-dashboard-panel/90 p-2 shadow-sm">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-default-500">
        Tester l’animation
      </span>
      <div className="flex gap-1">
        {NIVEAUX_PASSANTS.map((niveau) => (
          <button
            key={niveau}
            className="rounded-lg bg-nav-active px-2 py-1 text-xs font-medium text-white transition-opacity hover:bg-nav-hover disabled:opacity-40"
            disabled={enCours}
            type="button"
            onClick={() => onRejouer(niveau)}
          >
            Étape {niveau}
          </button>
        ))}
      </div>
    </div>
  );
}
