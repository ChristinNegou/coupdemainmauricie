import "server-only";

import { Resend } from "resend";

import { env } from "@/lib/env";

export type OutgoingEmail = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
};

/** La clé Resend est-elle encore la valeur factice de .env.example ? */
function isPlaceholderKey(key: string): boolean {
  return key.startsWith("re_remplacer");
}

/**
 * Envoie un courriel via Resend. En développement, sans vraie clé, le courriel est
 * affiché dans la console au lieu d'être envoyé.
 */
export async function sendEmail(email: OutgoingEmail): Promise<{ ok: boolean }> {
  if (env.NODE_ENV !== "production" && isPlaceholderKey(env.RESEND_API_KEY)) {
    console.info(
      `[email:dev] (non envoyé — clé Resend factice)\nÀ : ${String(email.to)}\nObjet : ${email.subject}` +
        (email.attachments?.length
          ? `\nPièces jointes : ${email.attachments.map((a) => a.filename).join(", ")}`
          : "") +
        `\n\n${email.text}`,
    );
    return { ok: true };
  }

  const resend = new Resend(env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: email.to,
    subject: email.subject,
    text: email.text,
    html: email.html,
    replyTo: email.replyTo,
    attachments: email.attachments?.map((a) => ({
      filename: a.filename,
      content: a.content,
      contentType: a.contentType,
    })),
  });
  if (error) {
    console.error("[email] échec d'envoi :", error.message);
    return { ok: false };
  }
  return { ok: true };
}
