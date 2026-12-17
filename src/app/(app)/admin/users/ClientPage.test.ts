import type { UserAdminAvecRoles } from "@/types";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./_components/UserModal", () => ({ default: () => null }));
vi.mock("@/components/admin/AdminDataTable", () => ({ default: () => null }));

import UsersClientPage from "./ClientPage";

const MESSAGE_LISTE_VIDE = "Aucun utilisateur pour le moment.";

const camille = {
  id: "u1",
  name: "Camille",
  email: "camille@exemple.fr",
  image: null,
  groupe: "Groupe A",
  role: "CHEF",
  rolesDonnables: [],
} as unknown as UserAdminAvecRoles;

function afficher(users: UserAdminAvecRoles[]) {
  return renderToStaticMarkup(createElement(UsersClientPage, { users }));
}

describe("/admin/users — la liste en cartes du téléphone", () => {
  it("sans utilisateur : affiche un état vide au lieu d'une zone blanche", () => {
    expect(afficher([])).toContain(MESSAGE_LISTE_VIDE);
  });

  it("avec un utilisateur : affiche sa carte et aucun état vide", () => {
    const html = afficher([camille]);

    expect(html).toContain("Camille");
    expect(html).not.toContain(MESSAGE_LISTE_VIDE);
  });
});
