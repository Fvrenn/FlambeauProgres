import "server-only";

import type { EmailAEnvoyer } from "@/types";

import nodemailer, { type Transporter } from "nodemailer";
import { after } from "next/server";

const MESSAGE_CONFIG_INCOMPLETE =
  "Configuration SMTP incomplète (SMTP_HOST et EMAIL_FROM requis) : les emails ne seront pas envoyés.";

const DELAI_SMTP_MS = 15_000;

let aAvertiALEnvoi = false;
let transporter: Transporter | null = null;

if (variablesManquantes().length > 0) {
  console.warn(MESSAGE_CONFIG_INCOMPLETE);
}

export function envoyerParSmtp(email: EmailAEnvoyer): void {
  const manquantes = variablesManquantes();

  if (manquantes.length > 0) {
    avertirUneFois(manquantes);

    return;
  }

  if (!email.to) {
    return;
  }

  after(() => transmettre(email));
}

async function transmettre(email: EmailAEnvoyer): Promise<void> {
  const { to, contenu, messageId, headers } = email;

  try {
    await getTransporter().sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject: contenu.subject,
      html: contenu.html,
      text: contenu.text,
      replyTo: process.env.EMAIL_REPLY_TO || undefined,
      messageId,
      headers,
    });
  } catch (error) {
    console.error("Erreur lors de l'envoi de l'email à", to, ":", error);
  }
}

function variablesManquantes(): string[] {
  const manquantes: string[] = [];

  if (!process.env.SMTP_HOST) {
    manquantes.push("SMTP_HOST");
  }

  if (!process.env.EMAIL_FROM) {
    manquantes.push("EMAIL_FROM");
  }

  return manquantes;
}

function avertirUneFois(manquantes: string[]): void {
  if (aAvertiALEnvoi) {
    return;
  }

  aAvertiALEnvoi = true;
  console.warn(
    `${MESSAGE_CONFIG_INCOMPLETE} Variable(s) manquante(s) : ${manquantes.join(", ")}.`,
  );
}

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 25),
      secure: false,
      tls: { rejectUnauthorized: false },
      connectionTimeout: DELAI_SMTP_MS,
      greetingTimeout: DELAI_SMTP_MS,
      socketTimeout: DELAI_SMTP_MS,
    });
  }

  return transporter;
}
