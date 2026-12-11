import type { Metadata } from "next";
import Link from "next/link";

import { LegalDraftNotice } from "@/components/legal-draft-notice";
import { Prose } from "@/components/prose";
import { getBookableServices, getPublicSettings } from "@/lib/data/public";
import { formatCents } from "@/lib/format";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Conditions de service",
  description: "Réservation, paiement, prix fixe, annulation, remboursement et responsabilité.",
  alternates: { canonical: "/conditions" },
};

export default async function ConditionsPage() {
  const [s, services] = await Promise.all([getPublicSettings(), getBookableServices()]);
  const name = s.businessName || siteConfig.name;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
      <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%] sm:text-6xl">
        Conditions de service
      </h1>
      <LegalDraftNotice />
      <Prose className="mt-8">
        <p>
          Les présentes conditions s&apos;appliquent à toute réservation faite auprès de {name} («
          l&apos;entreprise ») sur ce site ou par téléphone. En réservant, vous les acceptez.
        </p>

        <h2>1. Réservation et paiement</h2>
        <p>
          Vous pouvez réserver sans créer de compte. Lors de la réservation, vous choisissez le
          service, la durée, le nombre de travailleurs, la date et l&apos;heure. Le prix est calculé
          d&apos;avance et payé en entier en ligne, par carte, auprès de notre fournisseur de
          paiement (Stripe). Vos données de carte ne sont pas conservées par l&apos;entreprise.
        </p>
        <p>
          La réservation devient ferme lorsque l&apos;entreprise la confirme. Si l&apos;entreprise
          refuse la demande, le montant payé est remboursé en entier.
        </p>

        <h2>2. Prix</h2>
        <ul>
          <li>
            Le prix est fixe : il correspond à la durée et au nombre de travailleurs choisis à la
            réservation. Il est final, même si le travail prend plus ou moins de temps que prévu.
          </li>
          <li>Chaque service comporte une durée minimale.</li>
          <li>
            {s.travelFeeCents > 0
              ? `Des frais de déplacement fixes de ${formatCents(s.travelFeeCents)} sont inclus dans le prix de chaque réservation.`
              : "Aucuns frais de déplacement ne sont facturés."}
          </li>
          <li>
            {s.taxesEnabled
              ? "La TPS et la TVQ sont incluses dans le prix payé et indiquées séparément sur le reçu."
              : "L'entreprise n'est pas inscrite aux fichiers de la TPS et de la TVQ : aucune taxe n'est facturée."}
          </li>
        </ul>

        <h2>3. Annulation et report</h2>
        <ul>
          <li>
            Annulation plus de {s.cancellationHours} heures avant l&apos;heure prévue : le montant
            payé est remboursé en entier.
          </li>
          <li>
            Annulation moins de {s.cancellationHours} heures avant : des frais d&apos;annulation
            tardive sont retenus et le reste est remboursé. Ces frais dépendent du service :{" "}
            {services
              .map(
                (svc) => `${svc.name_fr.toLowerCase()} ${formatCents(svc.late_cancel_fee_cents)}`,
              )
              .join(", ")}
            .
          </li>
          <li>
            Pour reporter un rendez-vous, communiquez avec nous le plus tôt possible ; le report
            dépend des disponibilités.
          </li>
        </ul>

        <h2>4. Remboursements</h2>
        <p>
          Les remboursements sont faits sur la carte utilisée pour le paiement. Le délai
          d&apos;apparition sur votre relevé dépend de votre institution financière.
        </p>

        <h2>5. Préparation et accès</h2>
        <p>
          Vous vous engagez à fournir des renseignements exacts (adresse, étage, ascenseur,
          stationnement, volume ou nature du travail) et un accès sécuritaire aux lieux. Le temps
          perdu à cause d&apos;un accès impossible est compté dans la durée réservée.
        </p>

        <h2>6. Dommages et responsabilité</h2>
        <p>
          L&apos;entreprise exécute le travail avec soin. Tout dommage doit être signalé dès que
          possible, idéalement avant le départ de l&apos;équipe, avec photos à l&apos;appui.
          L&apos;entreprise n&apos;est pas responsable des objets dont l&apos;emballage a été fait
          par le client, des objets de grande valeur non déclarés à l&apos;avance, ni des dommages
          résultant d&apos;un vice préexistant.
        </p>
        <p>
          [À compléter avec le juriste : montant et limites de la responsabilité, assurance, objets
          exclus, délais de réclamation, conformité à la Loi sur la protection du consommateur.]
        </p>

        {s.plumbingAvailable && s.rbqLicenseNumber ? (
          <>
            <h2>7. Travaux de plomberie</h2>
            <p>
              Les travaux de plomberie sont exécutés sous la licence de la Régie du bâtiment du
              Québec numéro {s.rbqLicenseNumber}.
            </p>
          </>
        ) : null}

        <h2>Droit applicable</h2>
        <p>
          Ces conditions sont régies par les lois du Québec et les lois fédérales du Canada qui
          s&apos;y appliquent.
        </p>

        <h2>Questions</h2>
        <p>
          <Link href="/contact">Écrivez-nous</Link> ou appelez le{" "}
          <a href={siteConfig.phoneHref}>{siteConfig.phone}</a>.
        </p>
      </Prose>
    </div>
  );
}
