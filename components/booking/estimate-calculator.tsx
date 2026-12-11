"use client";

import { Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { QuarterRuler } from "@/components/quarter-ruler";
import { buttonVariants } from "@/components/ui/button";
import { formatCentsExact, formatMinutes, formatRate } from "@/lib/format";
import {
  computeEstimate,
  hoursToMinutes,
  type RateSnapshot,
  type TaxSettings,
} from "@/lib/pricing";
import { cn } from "@/lib/utils";

type Props = {
  slug: string;
  rates: RateSnapshot;
  maxWorkers: number;
  tax: TaxSettings;
  travelFeeCents: number;
};

const HOUR_STEP = 0.5;
const MAX_HOURS = 12;

/**
 * Calculateur interactif (MANUEL §7.1). AFFICHAGE SEULEMENT : le montant réellement
 * facturé est toujours recalculé côté serveur à partir de la base (MANUEL §2.4).
 */
export function EstimateCalculator({ slug, rates, maxWorkers, tax, travelFeeCents }: Props) {
  const [workers, setWorkers] = useState(rates.includedWorkers);
  const [hours, setHours] = useState(Math.max(rates.minHours, 2));
  const resultId = useId();

  const estimate = computeEstimate({ estimatedHours: hours, workers, rates, travelFeeCents, tax });
  const minMinutes = hoursToMinutes(rates.minHours);
  const canChangeWorkers = maxWorkers > 1;

  const reserveHref = `/reserver?service=${encodeURIComponent(slug)}&travailleurs=${workers}&heures=${hours}`;

  return (
    <section aria-labelledby={`${resultId}-titre`} className="rounded-xl border p-5 sm:p-6">
      <h2 id={`${resultId}-titre`} className="text-2xl font-extrabold">
        Estimez le coût
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Choisissez la durée et le nombre de travailleurs : c&apos;est le prix que vous payez.
      </p>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {canChangeWorkers ? (
          <Stepper
            label="Travailleurs"
            value={workers}
            display={String(workers)}
            min={1}
            max={maxWorkers}
            step={1}
            onChange={setWorkers}
            describedBy={resultId}
          />
        ) : null}
        <Stepper
          label="Heures estimées"
          value={hours}
          display={formatMinutes(hoursToMinutes(hours))}
          min={rates.minHours}
          max={MAX_HOURS}
          step={HOUR_STEP}
          onChange={setHours}
          describedBy={resultId}
        />
      </div>

      <div className="mt-6">
        <QuarterRuler
          minMinutes={minMinutes}
          billedMinutes={estimate.billableMinutes}
          incrementMinutes={rates.incrementMinutes}
          scaleMinutes={Math.max(estimate.billableMinutes + 60, 240)}
          className="w-full"
        />
        <p className="text-muted-foreground mt-1 text-xs">
          Minimum de {formatMinutes(minMinutes)}, puis facturation par tranches de{" "}
          {rates.incrementMinutes} minutes.
        </p>
      </div>

      <div id={resultId} aria-live="polite" className="mt-6">
        <dl className="space-y-2 text-sm tabular-nums">
          <Row label={`Taux horaire (${workers} travailleur${workers > 1 ? "s" : ""})`}>
            {formatCentsExact(estimate.hourlyRateCents)}
          </Row>
          <Row label={`Main-d'œuvre (${formatMinutes(estimate.billableMinutes)})`}>
            {formatCentsExact(estimate.laborCents)}
          </Row>
          {estimate.travelFeeCents > 0 ? (
            <Row label="Frais de déplacement">{formatCentsExact(estimate.travelFeeCents)}</Row>
          ) : null}
          {tax.taxesEnabled ? (
            <>
              <Row label="Sous-total">{formatCentsExact(estimate.subtotalCents)}</Row>
              <Row label={`TPS (${formatRate(tax.gstRate)})`}>
                {formatCentsExact(estimate.gstCents)}
              </Row>
              <Row label={`TVQ (${formatRate(tax.qstRate)})`}>
                {formatCentsExact(estimate.qstCents)}
              </Row>
            </>
          ) : null}
          <div className="flex items-baseline justify-between border-t pt-3">
            <dt className="text-base font-bold">Total estimé</dt>
            <dd className="text-3xl font-extrabold [font-stretch:75%]">
              {formatCentsExact(estimate.totalCents)}
            </dd>
          </div>
        </dl>
        {!tax.taxesEnabled ? (
          <p className="text-muted-foreground mt-2 text-xs">
            Aucune taxe : fournisseur non inscrit aux taxes.
          </p>
        ) : null}
      </div>

      <p className="bg-muted mt-4 rounded-lg p-3 text-sm">
        <strong>Prix fixe</strong>, payé en entier à la réservation. Aucun supplément à la fin du
        travail.
      </p>

      <Link
        href={reserveHref}
        className={cn(buttonVariants(), "mt-5 h-12 w-full text-base font-semibold")}
      >
        Réserver avec ces paramètres
      </Link>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function Stepper({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
  describedBy,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  describedBy: string;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="mb-2 text-sm font-semibold">
        {label}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - step))}
          disabled={value <= min}
          aria-label={`Diminuer : ${label.toLowerCase()}`}
          aria-describedby={describedBy}
          className={cn(buttonVariants({ variant: "outline" }), "size-11")}
        >
          <Minus aria-hidden="true" />
        </button>
        <output className="min-w-20 text-center text-2xl font-extrabold [font-stretch:75%] tabular-nums">
          {display}
        </output>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + step))}
          disabled={value >= max}
          aria-label={`Augmenter : ${label.toLowerCase()}`}
          aria-describedby={describedBy}
          className={cn(buttonVariants({ variant: "outline" }), "size-11")}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
