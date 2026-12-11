"use client";

import { useState, useTransition } from "react";

import { generateInvoice } from "@/app/admin/reservations/[id]/actions";
import { Button } from "@/components/ui/button";

export function GenerateInvoiceButton({ bookingId }: { bookingId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground">Aucune facture pour cette réservation.</p>
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await generateInvoice(bookingId);
            setMessage(result.message ?? null);
          })
        }
      >
        {pending ? "Génération…" : "Générer la facture"}
      </Button>
      {message ? (
        <p role="status" className="text-sm">
          {message}
        </p>
      ) : null}
    </div>
  );
}
