import { describe, it, expect, vi, beforeEach } from "vitest";
import { redirect } from "next/navigation";

vi.mock("@/lib/auth-server", () => ({
  ouvrirSession: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

import { ouvrirSession } from "@/lib/auth-server";
import { authorizeRole, exigerRole } from "@/lib/auth-guards";

const mockedOuvrirSession = vi.mocked(ouvrirSession);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("authorizeRole", () => {
  it("returns null when not authenticated", async () => {
    mockedOuvrirSession.mockResolvedValue(undefined as never);

    expect(await authorizeRole("ADMIN")).toBeNull();
  });

  it("returns null when the role is not in the allowed list", async () => {
    mockedOuvrirSession.mockResolvedValue({ id: "u1", role: "CHEF" } as never);

    expect(await authorizeRole("ADMIN")).toBeNull();
  });

  it("returns the user when the role matches", async () => {
    const user = { id: "u1", role: "ADMIN" };

    mockedOuvrirSession.mockResolvedValue(user as never);

    expect(await authorizeRole("ADMIN")).toBe(user);
  });

  it("accepts any of several allowed roles", async () => {
    mockedOuvrirSession.mockResolvedValue({
      id: "u1",
      role: "REFERENT",
    } as never);

    expect(await authorizeRole("ADMIN", "REFERENT")).not.toBeNull();
  });
});

describe("exigerRole", () => {
  it("redirige vers l'accueil quand le rôle manque", async () => {
    mockedOuvrirSession.mockResolvedValue({ id: "u1", role: "CHEF" } as never);

    await expect(exigerRole("ADMIN")).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("redirige vers l'accueil quand personne n'est connecté", async () => {
    mockedOuvrirSession.mockResolvedValue(undefined as never);

    await expect(exigerRole("ADMIN")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("renvoie l'utilisateur quand le rôle est autorisé", async () => {
    const user = { id: "u1", role: "ADMIN" };

    mockedOuvrirSession.mockResolvedValue(user as never);

    expect(await exigerRole("ADMIN")).toBe(user);
  });
});
