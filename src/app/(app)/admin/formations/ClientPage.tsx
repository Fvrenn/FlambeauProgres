"use client";

import type { FormationAffichee } from "@/types";

import { Image } from "@heroui/react";

import FormationModal from "./_components/FormationModal";

import { deleteFormation } from "@/app/(app)/admin/_actions/formation.actions";
import { useOuvertureModal } from "@/components/ui/useOuvertureModal";
import { Icon } from "@/lib/icons";
import {
  Button,
  Card,
  CardBody,
  ConfirmPopover,
  EtatVide,
  PageEntete,
  PageEnveloppe,
} from "@/components/ui";

type FormationsClientPageProps = {
  formations: FormationAffichee[];
};

export default function FormationsClientPage({
  formations,
}: FormationsClientPageProps) {
  const modale = useOuvertureModal<FormationAffichee>();

  return (
    <PageEnveloppe>
      <PageEntete
        action={
          <Button
            className="!bg-nav-active hover:!bg-nav-hover !text-white cursor-pointer"
            color="success"
            endIcon="solar:add-circle-linear"
            onClick={modale.creer}
          >
            Nouvelle formation
          </Button>
        }
        titre="Gestion de la Formation"
      />

      {formations.length === 0 ? (
        <EtatVide
          icone="solar:gallery-add-linear"
          message="Aucune carte de formation pour le moment."
          variante="cadre"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {formations.map((formation) => (
            <Card
              key={formation.id}
              className="p-0 overflow-hidden h-[270px] bg-dashboard-panel"
              size="sm"
            >
              <div
                className="w-full shrink-0 bg-dashboard-card border-b border-dashed border-dashboard-border overflow-hidden"
                style={{ height: 160, borderRadius: "22px 22px 0 0" }}
              >
                {formation.imageUrl ? (
                  <Image
                    removeWrapper
                    alt={formation.titre}
                    className="w-full h-full object-cover rounded-none"
                    src={formation.imageUrl}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-1 text-default-400">
                    <Icon className="text-2xl" icon="solar:gallery-linear" />
                    <span className="text-xs">training visual</span>
                    <span className="text-xs">
                      or{" "}
                      <span className="text-primary underline cursor-pointer">
                        browse files
                      </span>
                    </span>
                  </div>
                )}
              </div>

              <CardBody
                className="gap-3 flex-col justify-between bg-dashboard-panel"
                style={{
                  height: 110,
                  padding: "18px 20px 20px",
                  flexShrink: 0,
                }}
              >
                <p
                  className="line-clamp-2"
                  style={{ fontSize: 17, fontWeight: 700 }}
                >
                  {formation.titre}
                </p>

                <div className="flex items-center gap-2">
                  <Button
                    fullWidth
                    className="!bg-[#eee7d3] hover:!bg-[#f0ead8] !rounded-[12px] !text-[13px] !font-semibold cursor-pointer"
                    color="default"
                    size="sm"
                    variant="solid"
                    onClick={() => modale.modifier(formation)}
                  >
                    Modifier
                  </Button>
                  <ConfirmPopover
                    confirmLabel="Supprimer"
                    message="La carte disparaîtra de la page Formation des Chefs."
                    titre="Supprimer cette carte ?"
                    onConfirm={() => deleteFormation(formation.id)}
                  >
                    <Button
                      className="!bg-[#fbe4b8] hover:!bg-[#fbe7c2] !rounded-[12px] !text-[13px] !font-semibold !text-[#8a5a1f] cursor-pointer"
                      color="primary"
                      size="sm"
                      variant="solid"
                    >
                      Suppr.
                    </Button>
                  </ConfirmPopover>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <FormationModal
        key={modale.cle}
        formation={modale.cible}
        isOpen={modale.estOuverte}
        onClose={modale.fermer}
      />
    </PageEnveloppe>
  );
}
