import type { EtapeSuivie } from "@/lib/suivi";
import type { WpProfile } from "@/lib/wordpress-profile";
import type { FORMATION_SELECT } from "@/services/formation.service";
import type { JUSTIFICATION_SUIVIE_INCLUDE } from "@/services/referent.service";
import type {
  USER_ADMIN_SELECT,
  USER_RESUME_SELECT,
} from "@/services/user.service";

import {
  Prisma,
  UserRole,
  type Notification as NotificationEnregistree,
  type Objectif,
  type TypeEtape,
  type TypeNotification,
} from "@prisma/client";

export type EtapeSuivieAffichee = {
  id: string;
  name: string;
  image_src: string | null;
};

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: UserRole;
  etapesSuivies?: EtapeSuivieAffichee[];
  wp?: WpProfile | null;
};

export type Acteur = Pick<SessionUser, "id" | "role">;

export type AdminEtapeListItem = Prisma.EtapeGetPayload<{
  include: { _count: { select: { objectifs: true } } };
}>;

export type AdminEtapeWithObjectifs = Prisma.EtapeGetPayload<{
  include: { objectifs: true };
}>;

export type FormationAffichee = Prisma.FormationCardGetPayload<{
  select: typeof FORMATION_SELECT;
}>;

export type UserResume = Prisma.UserGetPayload<{
  select: typeof USER_RESUME_SELECT;
}>;

type UserAdmin = Prisma.UserGetPayload<{
  select: typeof USER_ADMIN_SELECT;
}>;

export type UserAdminAvecRoles = UserAdmin & { rolesDonnables: UserRole[] };

export type AdminEtapeWithReferents = Prisma.EtapeGetPayload<{
  include: {
    referents: { include: { referent: { select: typeof USER_RESUME_SELECT } } };
  };
}>;

export type JustificationSuivie = Prisma.JustificationGetPayload<{
  include: typeof JUSTIFICATION_SUIVIE_INCLUDE;
}>;

export type DroitsSurLeFil = {
  peutEcrire: boolean;
  peutValider: boolean;
  refusEvaluation: string;
};

export type JustificationSuivieAvecDroits = JustificationSuivie &
  DroitsSurLeFil;

export type ServiceResult<T = void> =
  | ([T] extends [void] ? { success: true } : { success: true; data: T })
  | { success: false; error: string };

export type ResultatAction = { success: boolean; error?: string };

export type EmailContent = {
  subject: string;
  html: string;
  text: string;
};

export type EmailAEnvoyer = {
  to: string;
  contenu: EmailContent;
  messageId?: string;
  headers?: Record<string, string>;
};

export type EnvoyerEmail = (email: EmailAEnvoyer) => void;

export type EtapeSansDestinataire = {
  id: string;
  name: string;
  type: TypeEtape;
};

export type EmailEnConflit = {
  id: string;
  name: string;
  emailGarde: string;
  emailAnnonce: string;
  porteur: string;
};

export type RattachementEnAttente = {
  id: string;
  name: string;
  emailAnnonce: string;
  porteur: string;
  rolePorteur: UserRole;
};

export type DestinationNotification =
  | { type: "page"; href: string }
  | { type: "etape"; etapeId: string; sousOnglet: "realisations" | null };

export type NotificationAffichee = Pick<
  NotificationEnregistree,
  "id" | "type" | "titre" | "message" | "lue" | "createdAt"
> & {
  destination: DestinationNotification;
  mentionTraitement: string;
};

export type DossierAValider = { chef: UserResume; etape: EtapeSuivie };

type ObjectifAnnonce = Pick<Objectif, "code" | "description" | "type">;

export type JustificationAnnoncee = {
  id: string;
  chefId: string;
  etapeId: string;
  objectif: ObjectifAnnonce;
  etape: { name: string; type: TypeEtape };
  chef: { name: string; email: string };
};

type NouveauMessage = { auteur: string; texte: string | null };

export type Evenement =
  | {
      nom: "JUSTIFICATION_SOUMISE";
      justificationId: string;
      chefName: string;
      objectif: ObjectifAnnonce;
      etape: { id: string; name: string; type: TypeEtape };
    }
  | {
      nom: "DOSSIER_A_VALIDER";
      chefId: string;
      chefName: string;
      etape: { id: string; name: string };
    }
  | {
      nom: "MESSAGE_DU_CHEF";
      justification: JustificationAnnoncee;
      message: NouveauMessage;
    }
  | {
      nom: "MESSAGE_D_EVALUATEUR";
      justification: JustificationAnnoncee;
      message: NouveauMessage;
    }
  | {
      nom: "OBJECTIF_VALIDE";
      justification: JustificationAnnoncee;
      valideurName: string;
    }
  | {
      nom: "ETAPE_VALIDEE";
      chef: { id: string; email: string };
      etape: { id: string; name: string };
    };

export type AvisRedige = {
  notification: {
    type: TypeNotification;
    titre: string;
    message: string;
    justificationId?: string;
    etapeId?: string;
    chefConcerneId?: string;
  };
  email: Omit<EmailAEnvoyer, "to">;
};
