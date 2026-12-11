import type { Metadata } from "next";
import { Suspense } from "react";

import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = {
  title: "Créer un compte",
  robots: { index: false },
};

export default function InscriptionPage() {
  return (
    <>
      <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%]">
        Créer un compte
      </h1>
      <p className="text-muted-foreground mt-3 mb-8">
        Un compte vous permet de réserver, de suivre vos réservations et de télécharger vos
        factures.
      </p>
      <Suspense>
        <SignUpForm />
      </Suspense>
    </>
  );
}
