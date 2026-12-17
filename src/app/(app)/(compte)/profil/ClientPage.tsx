"use client";

import type { EtatAccueil } from "@/services/accueil.service";
import type { EtatProgressionPlateforme } from "@/services/progression-plateforme.service";

import { Spacer } from "@heroui/react";

import { ProfilForm, type ProfilUser } from "./_components/ProfilForm";
import { ProgressionPlateforme } from "./_components/ProgressionPlateforme";

import { PageEntete, PageEnveloppe } from "@/components/ui";

export default function ClientPage({
  user,
  accueil,
  progression,
  wordpressProfileUrl,
}: {
  user: ProfilUser;
  accueil: EtatAccueil | null;
  progression: EtatProgressionPlateforme;
  wordpressProfileUrl: string;
}) {
  return (
    <PageEnveloppe gabarit="compte">
      <PageEntete
        description="Consultez et gérez vos informations personnelles."
        titre="Profil Utilisateur"
      />

      <Spacer y={2} />

      <ProfilForm
        accueil={accueil}
        user={user}
        wordpressProfileUrl={wordpressProfileUrl}
      />

      <ProgressionPlateforme
        ecritureActive={progression.ecritureActive}
        etapes={progression.etapes}
      />
    </PageEnveloppe>
  );
}
