import type { Metadata } from "next";
import { Suspense } from "react";

import { SignInForms } from "./sign-in-forms";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false },
};

export default function ConnexionPage() {
  return (
    <>
      <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%]">
        Connexion
      </h1>
      <p className="text-muted-foreground mt-3 mb-8">
        Suivez vos réservations et téléchargez vos factures.
      </p>
      <Suspense fallback={<div className="min-h-[38rem]" aria-busy="true" />}>
        <SignInForms />
      </Suspense>
    </>
  );
}
