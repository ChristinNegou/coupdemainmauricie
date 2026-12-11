import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";

import { COOKIE_NOTICE_SCRIPT, CookieNotice } from "@/components/layout/cookie-notice";
import { publicEnv } from "@/lib/env.public";
import { siteConfig } from "@/lib/site-config";

import "./globals.css";

// Une seule famille : Archivo à largeur variable (condensée pour titres et prix).
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"], // couvre le français (é, à, ç, œ…) ; latin-ext alourdissait le chargement
  axes: ["wdth"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
  title: {
    default: `${siteConfig.name} — Déménagement, manutention et nettoyage à l'heure à Trois-Rivières`,
    template: `%s — ${siteConfig.name}`,
  },
  description: `Services à l'heure à ${siteConfig.city} et environs : déménagement, manutention et nettoyage. Tarifs affichés, prix fixe connu d'avance, réservation en ligne.`,
  applicationName: siteConfig.name,
  openGraph: {
    type: "website",
    locale: "fr_CA",
    siteName: siteConfig.name,
  },
  formatDetection: { telephone: true },
};

export const viewport: Viewport = {
  themeColor: siteConfig.brandColor,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr-CA"
      className={`${archivo.variable} h-full antialiased`}
      // data-temoins est posé par le script ci-dessous avant l'hydratation
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: COOKIE_NOTICE_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}
