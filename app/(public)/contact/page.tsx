import type { Metadata } from "next";

import { siteConfig } from "@/lib/site-config";

import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: `Une question sur un déménagement, de la manutention ou du nettoyage à ${siteConfig.city} ? Écrivez-nous ou appelez-nous.`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-[1fr_1.4fr] md:py-16">
      <div>
        <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%] sm:text-6xl">
          Contact
        </h1>
        <p className="text-muted-foreground mt-4 max-w-prose text-lg">
          Pour réserver, le plus rapide est la réservation en ligne. Pour une question, écrivez-nous
          ou appelez-nous.
        </p>
        <dl className="mt-8 space-y-4">
          <div>
            <dt className="text-muted-foreground text-sm">Téléphone</dt>
            <dd>
              <a
                href={siteConfig.phoneHref}
                className="text-ink text-2xl font-extrabold [font-stretch:75%] underline-offset-4 hover:underline"
              >
                {siteConfig.phone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Courriel</dt>
            <dd>
              <a
                href={`mailto:${siteConfig.email}`}
                className="text-primary font-medium underline-offset-4 hover:underline"
              >
                {siteConfig.email}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Zone desservie</dt>
            <dd className="text-ink">{siteConfig.serviceArea}</dd>
          </div>
        </dl>
      </div>
      <ContactForm />
    </div>
  );
}
