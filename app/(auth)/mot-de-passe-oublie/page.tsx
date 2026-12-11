import type { Metadata } from "next";

import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = {
  title: "Mot de passe oublié",
  robots: { index: false },
};

export default function MotDePasseOubliePage() {
  return (
    <>
      <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%]">
        Mot de passe oublié
      </h1>
      <p className="text-muted-foreground mt-3 mb-8">
        Indiquez votre courriel : nous vous enverrons un lien pour choisir un nouveau mot de passe.
      </p>
      <ForgotPasswordForm />
    </>
  );
}
