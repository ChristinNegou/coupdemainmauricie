import type { Metadata } from "next";

import { LegalDraftNotice } from "@/components/legal-draft-notice";
import { Prose } from "@/components/prose";
import { getPublicSettings } from "@/lib/data/public";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Comment nous recueillons, utilisons et protégeons vos renseignements personnels (Loi 25).",
  alternates: { canonical: "/confidentialite" },
};

export default async function ConfidentialitePage() {
  const s = await getPublicSettings();
  const name = s.businessName || siteConfig.name;
  const officerEmail = s.privacyOfficerEmail || siteConfig.email;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
      <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%] sm:text-6xl">
        Politique de confidentialité
      </h1>
      <LegalDraftNotice />
      <Prose className="mt-8">
        <p>
          {name} protège vos renseignements personnels conformément à la Loi sur la protection des
          renseignements personnels dans le secteur privé du Québec (modifiée par la Loi 25).
        </p>

        <h2>Responsable de la protection des renseignements personnels</h2>
        <p>
          {s.privacyOfficerName
            ? `${s.privacyOfficerName}, joignable à `
            : "La personne ayant la plus haute autorité au sein de l'entreprise, joignable à "}
          <a href={`mailto:${officerEmail}`}>{officerEmail}</a>.
        </p>

        <h2>Renseignements recueillis</h2>
        <ul>
          <li>Identité et coordonnées : nom, courriel, téléphone.</li>
          <li>
            Renseignements sur le service : adresses, accès aux lieux, description, photos que vous
            choisissez de joindre.
          </li>
          <li>
            Paiement : traité par Stripe. Nous ne voyons ni ne conservons le numéro complet de votre
            carte.
          </li>
          <li>
            Données techniques nécessaires au fonctionnement et à la sécurité du site (par exemple,
            une empreinte non réversible de votre adresse IP pour limiter les abus).
          </li>
        </ul>

        <h2>Utilisation</h2>
        <p>
          Vos renseignements servent uniquement à traiter vos réservations, à exécuter les travaux,
          à vous facturer, à communiquer avec vous et à respecter nos obligations légales et
          fiscales.
        </p>

        <h2>Communication à des tiers</h2>
        <p>
          Nous ne vendons aucun renseignement. Nous faisons appel aux fournisseurs suivants, qui
          traitent vos données pour notre compte ; certains peuvent les héberger à l&apos;extérieur
          du Québec :
        </p>
        <ul>
          <li>Stripe : paiements.</li>
          <li>Supabase : base de données, comptes et fichiers.</li>
          <li>Vercel : hébergement du site.</li>
          <li>Resend : envoi des courriels.</li>
        </ul>

        <h2>Témoins (cookies)</h2>
        <p>
          Le site utilise seulement les témoins nécessaires à son fonctionnement (connexion à votre
          compte, sécurité). Aucun témoin de mesure d&apos;audience ou publicitaire n&apos;est
          déposé sans votre consentement.
        </p>

        <h2>Conservation</h2>
        <p>
          Les renseignements sont conservés le temps nécessaire aux fins indiquées. Les factures
          sont conservées pendant la durée exigée par les lois fiscales, même après la suppression
          de votre compte ; elles sont alors dissociées de vos coordonnées.
        </p>

        <h2>Vos droits</h2>
        <p>
          Vous pouvez demander l&apos;accès à vos renseignements, leur rectification ou leur
          suppression, et retirer votre consentement. Depuis votre compte, la fonction « Supprimer
          mon compte et mes données » efface vos renseignements personnels, sous réserve des
          obligations fiscales ci-dessus. Pour toute demande, écrivez à{" "}
          <a href={`mailto:${officerEmail}`}>{officerEmail}</a>.
        </p>

        <h2>Incidents de confidentialité</h2>
        <p>
          En cas d&apos;incident présentant un risque de préjudice sérieux, nous vous en aviserons,
          ainsi que la Commission d&apos;accès à l&apos;information.
        </p>

        <h2>Plainte</h2>
        <p>
          Si vous n&apos;êtes pas satisfait de notre réponse, vous pouvez vous adresser à la
          Commission d&apos;accès à l&apos;information du Québec.
        </p>
      </Prose>
    </div>
  );
}
