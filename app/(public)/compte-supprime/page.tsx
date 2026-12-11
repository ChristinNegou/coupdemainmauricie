import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Compte supprimé",
  robots: { index: false },
};

export default function AccountDeletedPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <h1 className="text-ink text-4xl font-extrabold">Votre compte est supprimé</h1>
      <p className="text-muted-foreground mt-4 text-lg">
        Vos renseignements personnels ont été effacés. Les factures sont conservées le temps exigé
        par les lois fiscales, sans lien avec votre identité de connexion.
      </p>
      <Link href="/" className="text-primary mt-6 inline-block font-semibold underline">
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}
