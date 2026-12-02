"use client";

import type { UserAdminAvecRoles } from "@/types";

import { Select, SelectItem } from "@heroui/react";
import { UserRole } from "@prisma/client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { updateUserRole } from "@/app/(app)/admin/_actions/user.actions";
import { FormModal } from "@/components/admin/FormModal";
import { useSoumissionModal } from "@/components/admin/useSoumissionModal";
import { roleLabelMap } from "@/lib/roles";
import { Avatar } from "@/components/ui";
import { libelleEmail } from "@/lib/email-provisoire";

const userSchema = z.object({
  role: z.nativeEnum(UserRole, { error: "Choisissez un rôle" }),
});

type UserFormData = z.infer<typeof userSchema>;

type UserModalProps = {
  isOpen: boolean;
  onClose: () => void;
  user: UserAdminAvecRoles;
};

export default function UserModal({ isOpen, onClose, user }: UserModalProps) {
  const { isPending, erreur, soumettre } = useSoumissionModal(onClose);

  const {
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
  });

  const onSubmit = (data: UserFormData) => {
    soumettre(() => updateUserRole(user.id, data.role));
  };

  return (
    <FormModal
      erreur={erreur}
      isOpen={isOpen}
      isPending={isPending}
      submitLabel="Enregistrer"
      title="Modifier l'utilisateur"
      onClose={onClose}
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="flex items-center gap-4 mb-4">
        <Avatar name={user?.name} size="lg" src={user?.image || undefined} />
        <div>
          <p className="font-bold">{user?.name}</p>
          <p className="text-small text-default-500">
            {user && libelleEmail(user.email)}
          </p>
        </div>
      </div>

      <p className="mb-3 text-small text-default-500">
        Rôle actuel : {roleLabelMap[user.role]}
      </p>

      <Select
        errorMessage={errors.role?.message}
        isInvalid={!!errors.role}
        label="Nouveau rôle"
        placeholder="Sélectionner un rôle"
        onChange={(e) =>
          setValue("role", e.target.value as UserRole, {
            shouldValidate: true,
          })
        }
      >
        {user.rolesDonnables.map((role) => (
          <SelectItem key={role}>{roleLabelMap[role]}</SelectItem>
        ))}
      </Select>
    </FormModal>
  );
}
