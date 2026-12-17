"use client";

import type { UserAdminAvecRoles } from "@/types";

import { Icon } from "@/lib/icons";
import { libelleEmail } from "@/lib/email-provisoire";
import { roleColorMap, roleLabelMap } from "@/lib/roles";
import { Avatar, Badge, Card, CardBody } from "@/components/ui";

type CarteUtilisateurProps = {
  user: UserAdminAvecRoles;
  modifiable: boolean;
  onModifier: () => void;
};

export function CarteUtilisateur({
  user,
  modifiable,
  onModifier,
}: CarteUtilisateurProps) {
  return (
    <Card className="w-full" isPressable={modifiable} onClick={onModifier}>
      <CardBody className="flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3 overflow-hidden">
          <Avatar name={user.name} size="md" src={user.image || undefined} />
          <div className="flex flex-col overflow-hidden">
            <span className="text-medium font-semibold truncate">
              {user.name}
            </span>
            <span className="text-tiny text-default-400 truncate">
              {libelleEmail(user.email)}
            </span>
            <span className="text-tiny text-default-500 truncate">
              {user.groupe ?? "Sans groupe"}
            </span>
            <div className="flex items-center gap-2 mt-1">
              <Badge color={roleColorMap[user.role]}>
                {roleLabelMap[user.role]}
              </Badge>
            </div>
          </div>
        </div>
        {modifiable && (
          <div className="text-default-400">
            <Icon icon="solar:pen-linear" width={20} />
          </div>
        )}
      </CardBody>
    </Card>
  );
}
