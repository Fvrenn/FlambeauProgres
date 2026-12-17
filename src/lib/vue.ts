import type { SidebarItem } from "@/components/application/sidebar/sidebar";

export type Vue = "chef" | "referent" | "commission" | "coordination" | "admin";

export const VUES: Vue[] = [
  "chef",
  "referent",
  "commission",
  "coordination",
  "admin",
];

export const COOKIE_DERNIERE_VUE = "derniere-vue";

const NOMBRE_ETAPES_SANS_REPLI = 5;

export const LIBELLES_VUES: Record<Vue, string> = {
  chef: "Mon Progrès (Chef)",
  referent: "Interface Référent",
  commission: "Commission Formation",
  coordination: "Coordination nationale",
  admin: "Interface Admin",
};

const RACINES_DES_VUES: [string, Vue][] = [
  ["/admin", "admin"],
  ["/commission", "commission"],
  ["/coordination", "coordination"],
  ["/referent", "referent"],
  ["/progression", "chef"],
  ["/formation", "chef"],
];

export function vueDepuisChemin(chemin: string): Vue | null {
  if (chemin === "/") {
    return "chef";
  }

  const racine = RACINES_DES_VUES.find(([prefixe]) =>
    estSousChemin(chemin, prefixe),
  );

  return racine ? racine[1] : null;
}

export function lireVue(valeur: string | undefined): Vue {
  return VUES.find((vue) => vue === valeur) ?? "chef";
}

export function libelleContexte(
  chemin: string,
  etapeCourante?: { name: string },
): string {
  const vue = vueDepuisChemin(chemin) ?? "chef";

  return vue === "referent" && etapeCourante
    ? `Référent : ${etapeCourante.name}`
    : LIBELLES_VUES[vue];
}

export function estEspaceCourant(vue: Vue, chemin: string): boolean {
  return vue === "chef" ? chemin === "/" : vueDepuisChemin(chemin) === vue;
}

export function sansEspaceCourant<T extends { vue: Vue }>(
  espaces: T[],
  chemin: string,
): T[] {
  return espaces.filter(({ vue }) => !estEspaceCourant(vue, chemin));
}

export function sansEtapeCourante<T extends { id: string }>(
  etapes: T[],
  etapeCouranteId: string | null,
): T[] {
  return etapes.filter(({ id }) => id !== etapeCouranteId);
}

export function peutReplierEtapes(nombreEtapes: number): boolean {
  return nombreEtapes > NOMBRE_ETAPES_SANS_REPLI;
}

export function cleDeLEntreeActive(
  entrees: SidebarItem[],
  chemin: string,
): string {
  const entree = entrees.find(({ href }) => estSousChemin(chemin, href));

  return entree?.key ?? chemin.split("/")[1];
}

function estSousChemin(chemin: string, racine: string): boolean {
  return chemin === racine || chemin.startsWith(`${racine}/`);
}
