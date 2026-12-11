import type { Metadata } from "next";
import Link from "next/link";

import { CallToAction } from "@/components/call-to-action";
import { Prose } from "@/components/prose";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "À propos",
  description: `${siteConfig.name} : services à l'heure à ${siteConfig.city} et dans les environs.`,
  alternates: { canonical: "/a-propos" },
};

// ⚠️ Texte volontairement sobre : à personnaliser par le propriétaire (aucune
// année d'expérience, certification ou chiffre inventé — MANUEL §13).
export default function AProposPage() {
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%] sm:text-6xl">
          À propos
        </h1>
        <Prose className="mt-8 text-lg">
          <p>
            {siteConfig.name} offre des services à l&apos;heure à {siteConfig.city} et dans les
            environs : déménagement, manutention et nettoyage.
          </p>
          <h2>Notre façon de travailler</h2>
          <ul>
            <li>
              Des tarifs affichés en ligne, pour savoir à quoi vous attendre avant de réserver.
            </li>
            <li>Un prix fixe, connu et payé à la réservation : aucune surprise à la fin.</li>
            <li>Réservation en ligne sans compte à créer.</li>
            <li>Remboursement complet si vous annulez à temps.</li>
          </ul>
          <p>
            Une question ? <Link href="/contact">Écrivez-nous</Link> ou appelez le{" "}
            <a href={siteConfig.phoneHref}>{siteConfig.phone}</a>.
          </p>
        </Prose>
      </div>
      <CallToAction />
    </>
  );
}
