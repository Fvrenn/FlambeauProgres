// @vitest-environment jsdom
import { act, createElement, createRef, useImperativeHandle } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";

import { useDiscussionThread } from "./useDiscussionThread";

const {
  getThread,
  postMessage,
  validerRealisation,
  annulerValidationRealisation,
} = vi.hoisted(() => ({
  getThread: vi.fn(),
  postMessage: vi.fn(),
  validerRealisation: vi.fn(),
  annulerValidationRealisation: vi.fn(),
}));

vi.mock("@/actions/discussion/discussion.actions", () => ({
  getThread,
  postMessage,
  validerRealisation,
  annulerValidationRealisation,
}));

let root: ReturnType<typeof createRoot>;
const resultat = createRef<ReturnType<typeof useDiscussionThread>>();

function fil() {
  if (!resultat.current) throw new Error("Fil non monté");

  return resultat.current;
}
const author = { id: "c", name: "Chef", image: null };
const charge = {
  success: true,
  data: { messages: [], statut: "SOUMISE", etapeValidee: false },
};

function Fil() {
  const discussion = useDiscussionThread("j", author);

  useImperativeHandle(resultat, () => discussion);

  return null;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

it("termine le chargement même si la première lecture est rejetée", async () => {
  getThread.mockRejectedValueOnce(new Error("hors ligne"));
  await act(async () => root.render(createElement(Fil)));
  expect(fil().isLoading).toBe(false);
  expect(fil().error).toContain("connexion");
});

it("reflète la validation confirmée même si la relecture échoue", async () => {
  getThread
    .mockResolvedValueOnce(charge)
    .mockRejectedValueOnce(new Error("hors ligne"));
  validerRealisation.mockResolvedValue({ success: true });
  await act(async () => root.render(createElement(Fil)));
  await act(async () => {
    await fil().validate();
  });
  expect(fil().readOnly).toBe(true);
});

it("ne ferme pas le fil si le serveur refuse la validation", async () => {
  getThread.mockResolvedValueOnce(charge);
  validerRealisation.mockResolvedValue({ success: false, error: "Refus" });
  await act(async () => root.render(createElement(Fil)));
  await act(async () => {
    expect(await fil().validate()).toEqual({ success: false, error: "Refus" });
  });
  expect(fil().readOnly).toBe(false);
  expect(getThread).toHaveBeenCalledTimes(1);
});

afterEach(async () => {
  await act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("un message enregistré reste envoyé quand la relecture du fil échoue", async () => {
  getThread
    .mockResolvedValueOnce(charge)
    .mockRejectedValueOnce(new Error("hors ligne"));
  postMessage.mockResolvedValue({
    success: true,
    data: {
      id: "m",
      auteur: author,
      auteurId: "c",
      contenu: "Bonjour",
      createdAt: new Date(),
      type: "USER",
      fichier: null,
    },
  });
  await act(async () => root.render(createElement(Fil)));
  await act(async () => {
    expect(await fil().sendMessage({ text: "Bonjour", file: null })).toBe(true);
  });
  expect(fil().messages.map((message) => message.id)).toEqual(["m"]);
  expect(postMessage).toHaveBeenCalledTimes(1);
});
