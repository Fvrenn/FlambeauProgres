import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-server", () => ({ ouvrirSession: vi.fn() }));
vi.mock("@/lib/auth-redirect", () => ({ redirectToLogin: vi.fn() }));
vi.mock("./ClientPage", () => ({ default: () => null }));

import SignalerBugPage from "./page";

import { ouvrirSession } from "@/lib/auth-server";

const sessions = vi.mocked(ouvrirSession);

beforeEach(() => {
  sessions.mockResolvedValue({
    id: "u1",
    name: "Camille Dupont",
    email: "camille@exemple.org",
  } as never);
});

describe("/signaler-un-bug", () => {
  it("donne à l'écran le nom et l'adresse du compte, rien d'autre de la session", async () => {
    const page = (await SignalerBugPage()) as {
      props: Record<string, unknown>;
    };

    expect(page.props).toEqual({
      compte: "Camille Dupont (camille@exemple.org)",
    });
  });
});
