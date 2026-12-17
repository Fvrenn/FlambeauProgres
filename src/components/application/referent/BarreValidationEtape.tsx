"use client";

import ValidationFinaleButton, {
  type ValiderEtapeAction,
} from "@/components/application/referent/ValidationFinaleButton";

type BarreValidationEtapeProps = {
  chefId: string;
  etapeId: string;
  peutValider: boolean;
  refusValidation: string;
  validerEtape: ValiderEtapeAction;
};

export function BarreValidationEtape({
  chefId,
  etapeId,
  peutValider,
  refusValidation,
  validerEtape,
}: BarreValidationEtapeProps) {
  return (
    <div className="flex-shrink-0 md:relative fixed bottom-0 left-0 right-0 p-4 bg-dashboard/80 backdrop-blur-md md:bg-transparent border-t md:border-t-0 border-dashboard-border z-50">
      <div className="flex items-center justify-between gap-4 md:bg-dashboard-panel md:p-4 md:rounded-2xl md:border md:border-dashboard-border">
        <div className="hidden md:flex flex-col">
          <span className="font-medium">Tout semble correct ?</span>
          <span className="text-xs text-default-500">
            {peutValider
              ? "Validez l'étape pour notifier le chef."
              : refusValidation}
          </span>
        </div>
        <div className="w-full md:w-auto">
          {peutValider ? (
            <ValidationFinaleButton
              chefId={chefId}
              etapeId={etapeId}
              validerEtape={validerEtape}
            />
          ) : (
            <span className="text-xs text-default-500 md:hidden">
              {refusValidation}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
