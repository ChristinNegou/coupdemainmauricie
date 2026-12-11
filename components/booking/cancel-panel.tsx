"use client";

import { useState, useTransition } from "react";

import { FormAlert } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { formatCentsExact } from "@/lib/format";

export type CancelPreviewProps = {
  allowed: boolean;
  reason?: string;
  refundCents: number;
  feeCents: number;
  late: boolean;
  cancellationHours: number;
};

/**
 * Annulation par le client : le remboursement applicable est affiché AVANT la
 * confirmation (MANUEL §7.3). Le montant réel est recalculé côté serveur.
 */
export function CancelPanel({
  preview,
  cancellable,
  cancelAction,
}: {
  preview: CancelPreviewProps;
  /** Statut annulable par le client. Le panneau reste monté pour garder le message de succès. */
  cancellable: boolean;
  cancelAction: () => Promise<ActionResult>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  if (result?.ok) {
    return (
      <Section>
        <FormAlert tone="success">{result.message}</FormAlert>
      </Section>
    );
  }
  if (!cancellable) return null;
  return <Section>{body()}</Section>;

  function body() {
    if (!preview.allowed) {
      return (
        <p className="text-muted-foreground text-sm">
          {preview.reason} Pour toute question, répondez au courriel reçu ou appelez-nous.
        </p>
      );
    }

    return (
      <div className="space-y-4">
        <p className="text-ink">
          {preview.late
            ? `Le rendez-vous est dans moins de ${preview.cancellationHours} h : des frais d'annulation tardive de ${formatCentsExact(preview.feeCents)} sont retenus.`
            : `Vous annulez au moins ${preview.cancellationHours} h avant le rendez-vous : aucun frais.`}{" "}
          {preview.refundCents > 0
            ? `Remboursement sur votre carte : ${formatCentsExact(preview.refundCents)}.`
            : "Aucun montant ne sera remboursé."}
        </p>
        {result && !result.ok ? <FormAlert tone="error">{result.message}</FormAlert> : null}
        {confirming ? (
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="destructive"
              className="h-11 px-5"
              disabled={pending}
              onClick={() => startTransition(async () => setResult(await cancelAction()))}
            >
              {pending ? "Annulation…" : "Oui, annuler la réservation"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 px-5"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              Garder ma réservation
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="h-11 px-5"
            onClick={() => setConfirming(true)}
          >
            Annuler cette réservation
          </Button>
        )}
      </div>
    );
  }
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="annuler" className="rounded-xl border p-5">
      <h2 id="annuler" className="text-ink text-lg font-bold">
        Annuler
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
