import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-server", () => ({ getUser: vi.fn() }));
vi.mock("@/lib/auth-redirect", () => ({ redirectToLogin: vi.fn() }));
vi.mock("./ClientPage", () => ({ default: () => null }));

import SignalerBugPage from "./page";

import { getUser } from "@/lib/auth-server";

const sessions = vi.mocked(getUser);

type PropsDeLaPage = { adresse: string; compte: string };

async function ouvrir() {
  const page = await SignalerBugPage();

  return (page as { props: PropsDeLaPage }).props;
}

beforeEach(() => {
  sessions.mockResolvedValue({
    id: "u1",
    name: "Camille Dupont",
    email: "camille@exemple.org",
  } as never);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("/signaler-un-bug", () => {
  it("donne à l'écran le nom et l'adresse du compte, rien d'autre de la session", async () => {
    expect((await ouvrir()).compte).toBe(
      "Camille Dupont (camille@exemple.org)",
    );
  });

  it("donne à l'écran l'adresse de la variable BUG_REPORT_EMAIL, sans les espaces autour", async () => {
    vi.stubEnv("BUG_REPORT_EMAIL", " aide@flambeaux.org ");

    expect((await ouvrir()).adresse).toBe("aide@flambeaux.org");
  });

  it("sans la variable, la page ne plante pas et passe une adresse vide à l'écran", async () => {
    vi.stubEnv("BUG_REPORT_EMAIL", "");

    expect((await ouvrir()).adresse).toBe("");
  });
});
