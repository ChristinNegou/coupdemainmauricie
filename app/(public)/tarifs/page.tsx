import type { Metadata } from "next";
import Link from "next/link";

import { CallToAction } from "@/components/call-to-action";
import { QuarterRuler } from "@/components/quarter-ruler";
import { computeEstimate, rateSnapshotFromService } from "@/lib/pricing";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getBookableServices, getPublicSettings } from "@/lib/data/public";
import { formatCents, formatHours, formatRate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Tarifs à Trois-Rivières",
  description:
    "Tous nos tarifs horaires : déménagement, manutention et nettoyage. Prix fixe payé à la réservation, minimum d'heures, annulation et frais de déplacement.",
  alternates: { canonical: "/tarifs" },
};

export default async function TarifsPage() {
  const [services, settings] = await Promise.all([getBookableServices(), getPublicSettings()]);

  // Exemple chiffré à partir des vrais tarifs (jamais de montant écrit à la main).
  const sample = services.find((s) => s.slug === "manutention") ?? services[0];
  const sampleRates = rateSnapshotFromService(sample);
  const sampleHours = sampleRates.minHours + 1;
  const example = {
    name: sample.name_fr,
    minHours: sampleRates.minHours,
    hours: sampleHours,
    totalCents: computeEstimate({
      estimatedHours: sampleHours,
      workers: sampleRates.includedWorkers,
      rates: sampleRates,
      travelFeeCents: settings.travelFeeCents,
      tax: settings,
    }).totalCents,
  };

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <h1 className="text-ink text-5xl leading-none font-extrabold [font-stretch:70%] sm:text-6xl">
          Tarifs
        </h1>
        <p className="text-muted-foreground mt-4 max-w-prose text-lg">
          Tous les tarifs sont à l&apos;heure.{" "}
          {settings.taxesEnabled
            ? `TPS (${formatRate(settings.gstRate)}) et TVQ (${formatRate(settings.qstRate)}) en sus.`
            : "Aucune taxe ajoutée : fournisseur non inscrit aux taxes."}
        </p>

        <div className="mt-8 overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="bg-surface hover:bg-surface">
                <TableHead scope="col" className="text-ink py-3 font-bold">
                  Service
                </TableHead>
                <TableHead scope="col" className="text-ink text-right font-bold">
                  Taux horaire
                </TableHead>
                <TableHead scope="col" className="text-ink text-right font-bold">
                  Travailleur additionnel
                </TableHead>
                <TableHead scope="col" className="text-ink text-right font-bold">
                  Minimum
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {services.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="py-4">
                    <Link
                      href={`/services/${s.slug}`}
                      className="text-primary text-base font-semibold underline-offset-4 hover:underline"
                    >
                      {s.name_fr}
                    </Link>
                    <span className="text-muted-foreground block text-sm">
                      {s.included_workers > 1
                        ? `${s.included_workers} travailleurs inclus`
                        : "1 travailleur inclus"}
                    </span>
                  </TableCell>
                  <TableCell className="text-ink text-right text-lg font-bold">
                    {formatCents(s.base_rate_cents)}
                  </TableCell>
                  <TableCell className="text-right">
                    {s.max_workers > s.included_workers
                      ? `+${formatCents(s.extra_worker_rate_cents)}/h`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">{formatHours(Number(s.min_hours))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <section aria-labelledby="regles" className="mt-14 grid gap-10 md:grid-cols-2">
          <div>
            <h2 id="regles" className="text-ink text-3xl font-extrabold">
              Prix et paiement
            </h2>
            <ul className="text-muted-foreground mt-4 list-disc space-y-3 pl-5">
              <li>
                <strong className="text-ink">Prix fixe</strong> : vous choisissez la durée (par
                tranches de 30 minutes) et le nombre de travailleurs ; le prix est calculé
                d&apos;avance et payé en entier à la réservation. Aucun supplément ensuite.
              </li>
              <li>
                <strong className="text-ink">Minimum</strong> : chaque service a une durée minimale,
                indiquée dans le tableau.
              </li>
              <li>
                <strong className="text-ink">Annulation</strong> : remboursement complet si vous
                annulez plus de {settings.cancellationHours} heures avant le rendez-vous ou si nous
                ne pouvons pas accepter votre demande. Après ce délai, des frais d&apos;annulation
                tardive sont retenus (voir les{" "}
                <Link href="/conditions" className="text-primary underline underline-offset-4">
                  conditions
                </Link>
                ).
              </li>
              <li>
                <strong className="text-ink">Frais de déplacement</strong> :{" "}
                {settings.travelFeeCents > 0
                  ? `${formatCents(settings.travelFeeCents)} par réservation.`
                  : "aucuns."}
              </li>
            </ul>
          </div>
          <figure className="bg-surface self-start rounded-xl p-5">
            <QuarterRuler
              minMinutes={example.minHours * 60}
              billedMinutes={example.hours * 60}
              scaleMinutes={(example.hours + 1) * 60}
              className="w-full"
            />
            <figcaption className="text-muted-foreground mt-2 text-sm">
              Exemple : {example.name.toLowerCase()} de {formatHours(example.hours)} (minimum{" "}
              {formatHours(example.minHours)}). Vous payez {formatCents(example.totalCents)} en
              réservant, et c&apos;est tout.
            </figcaption>
          </figure>
        </section>
      </div>
      <CallToAction />
    </>
  );
}
