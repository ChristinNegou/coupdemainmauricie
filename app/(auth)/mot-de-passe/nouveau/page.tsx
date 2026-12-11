import type { Metadata } from "next";

import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = {
  title: "Nouveau mot de passe",
  robots: { index: false },
};

export default function NouveauMotDePassePage() {
  return (
    <>
      <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%]">
        Nouveau mot de passe
      </h1>
      <p className="text-muted-foreground mt-3 mb-8">Choisissez votre nouveau mot de passe.</p>
      <NewPasswordForm />
    </>
  );
}
