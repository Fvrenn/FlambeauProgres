import type { EmailAEnvoyer } from "@/types";

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: vi.fn() } }));

const ID_DU_FIL = "<justification-j1@flambeau-progres.app>";

const email: EmailAEnvoyer = {
  to: "ref@x.fr",
  contenu: {
    subject: "[G8] Nouveau message",
    html: "<p>Salut</p>",
    text: "Salut",
  },
  headers: { "In-Reply-To": ID_DU_FIL, References: ID_DU_FIL },
};

async function chargerAdapter() {
  vi.resetModules();

  const { after } = await import("next/server");
  const nodemailer = (await import("nodemailer")).default;
  const sendMail = vi.fn().mockResolvedValue({});
  const apres: (() => Promise<void>)[] = [];

  vi.mocked(nodemailer.createTransport).mockReset();
  vi.mocked(nodemailer.createTransport).mockReturnValue({ sendMail } as never);
  vi.mocked(after).mockImplementation(((rappel: () => Promise<void>) => {
    apres.push(rappel);
  }) as never);

  const { envoyerParSmtp } = await import("@/services/email.service");

  return {
    envoyerParSmtp,
    sendMail,
    apres,
    createTransport: nodemailer.createTransport,
  };
}

function configurerSmtp() {
  vi.stubEnv("SMTP_HOST", "smtp.invalid");
  vi.stubEnv("EMAIL_FROM", "Flambeaux <noreply@flambeaux.org>");
}

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("SMTP_HOST", "");
  vi.stubEnv("EMAIL_FROM", "");
  vi.stubEnv("EMAIL_REPLY_TO", "");
  vi.stubEnv("SMTP_PORT", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("envoyerParSmtp", () => {
  it("n'envoie rien sans SMTP_HOST ni EMAIL_FROM, et n'avertit qu'une fois quelles variables manquent", async () => {
    const { envoyerParSmtp, apres } = await chargerAdapter();

    envoyerParSmtp(email);
    envoyerParSmtp(email);

    expect(apres).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("SMTP_HOST, EMAIL_FROM"),
    );
    const avertissementsAlEnvoi = vi
      .mocked(console.warn)
      .mock.calls.filter(([message]) =>
        String(message).includes("Variable(s) manquante(s)"),
      );

    expect(avertissementsAlEnvoi).toHaveLength(1);
  });

  it("n'envoie rien quand le destinataire est vide", async () => {
    configurerSmtp();
    const { envoyerParSmtp, apres } = await chargerAdapter();

    envoyerParSmtp({ ...email, to: "" });

    expect(apres).toEqual([]);
  });

  it("envoie le contenu tel quel : destinataire, sujet, corps, messageId et en-têtes du fil", async () => {
    configurerSmtp();
    vi.stubEnv("EMAIL_REPLY_TO", "aide@flambeaux.org");
    const { envoyerParSmtp, sendMail, apres } = await chargerAdapter();

    envoyerParSmtp({ ...email, messageId: ID_DU_FIL });
    await apres[0]();

    expect(sendMail).toHaveBeenCalledWith({
      from: "Flambeaux <noreply@flambeaux.org>",
      to: "ref@x.fr",
      subject: "[G8] Nouveau message",
      html: "<p>Salut</p>",
      text: "Salut",
      replyTo: "aide@flambeaux.org",
      messageId: ID_DU_FIL,
      headers: { "In-Reply-To": ID_DU_FIL, References: ID_DU_FIL },
    });
  });

  it("construit le transport avec l'hôte, le port et les délais, une seule fois pour plusieurs envois", async () => {
    configurerSmtp();
    vi.stubEnv("SMTP_PORT", "587");
    const { envoyerParSmtp, apres, createTransport } = await chargerAdapter();

    envoyerParSmtp(email);
    envoyerParSmtp(email);
    await apres[0]();
    await apres[1]();

    expect(createTransport).toHaveBeenCalledTimes(1);
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.invalid",
        port: 587,
        connectionTimeout: 15_000,
      }),
    );
  });

  it("un échec d'envoi est journalisé avec le destinataire et ne lève pas", async () => {
    configurerSmtp();
    const { envoyerParSmtp, sendMail, apres } = await chargerAdapter();
    const panne = new Error("SMTP injoignable");

    sendMail.mockRejectedValue(panne);

    envoyerParSmtp(email);

    await expect(apres[0]()).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith(
      "Erreur lors de l'envoi de l'email à",
      "ref@x.fr",
      ":",
      panne,
    );
  });
});
