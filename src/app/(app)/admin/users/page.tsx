import UsersClientPage from "./ClientPage";

import { exigerRole } from "@/lib/auth-guards";
import { ROLES_GESTION_ADMIN } from "@/lib/roles";
import { UserService } from "@/services/user.service";

export default async function AdminUsersPage() {
  const user = await exigerRole(...ROLES_GESTION_ADMIN);

  const users = await UserService.listForAdmin(user);

  return <UsersClientPage users={users} />;
}
