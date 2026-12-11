import "server-only";

import type Stripe from "stripe";

import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Remboursements (MANUEL §4 étape B, §9 ; modèle prix fixe — DECISIONS.md).
 * Le montant remboursable = paiement reçu − remboursements déjà faits (en cours ou réussis).
 */

export type PaymentSummary = {
  paidCents: number;
  refundedCents: number;
  refundableCents: number;
  paymentIntentId: string | null;
};

export class RefundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RefundError";
  }
}

export async function getPaymentSummary(bookingId: string): Promise<PaymentSummary> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("payments")
    .select("kind, status, amount_cents, stripe_payment_intent_id")
    .eq("booking_id", bookingId);
  if (error) throw new Error(`Lecture des paiements impossible : ${error.message}`);

  let paidCents = 0;
  let refundedCents = 0;
  let paymentIntentId: string | null = null;
  for (const p of data) {
    if (p.kind === "refund") {
      if (p.status === "pending" || p.status === "succeeded") refundedCents += p.amount_cents;
    } else if (p.status === "succeeded" || p.status === "refunded") {
      paidCents += p.amount_cents;
      paymentIntentId ??= p.stripe_payment_intent_id;
    }
  }
  return {
    paidCents,
    refundedCents,
    refundableCents: Math.max(paidCents - refundedCents, 0),
    paymentIntentId,
  };
}

function toPaymentStatus(status: string | null): "pending" | "succeeded" | "failed" {
  if (status === "succeeded") return "succeeded";
  if (status === "failed" || status === "canceled") return "failed";
  return "pending";
}

/**
 * Rembourse `amountCents` (ou tout le solde remboursable si null).
 * Clé d'idempotence `{booking}-refund-{n}` : un double clic ne rembourse pas deux fois.
 */
export async function refundBooking(params: {
  bookingId: string;
  amountCents: number | null;
  reason: string;
  actorId: string | null;
}): Promise<{ refundedCents: number }> {
  const { bookingId, reason, actorId } = params;
  const summary = await getPaymentSummary(bookingId);
  const amount = params.amountCents ?? summary.refundableCents;

  if (amount === 0) return { refundedCents: 0 };
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RefundError("Montant invalide.");
  if (amount > summary.refundableCents) {
    throw new RefundError("Le montant dépasse ce qui reste à rembourser.");
  }
  if (!summary.paymentIntentId) throw new RefundError("Aucun paiement Stripe à rembourser.");

  const db = createAdminClient();
  const { count } = await db
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("kind", "refund");

  const refund = await stripe.refunds.create(
    {
      payment_intent: summary.paymentIntentId,
      amount,
      reason: "requested_by_customer",
      metadata: { booking_id: bookingId, motif: reason.slice(0, 450) },
    },
    { idempotencyKey: `${bookingId}-refund-${(count ?? 0) + 1}-${amount}` },
  );

  const { error } = await db.from("payments").upsert(
    {
      booking_id: bookingId,
      kind: "refund",
      amount_cents: refund.amount,
      status: toPaymentStatus(refund.status),
      stripe_payment_intent_id: summary.paymentIntentId,
      stripe_refund_id: refund.id,
    },
    { onConflict: "stripe_refund_id", ignoreDuplicates: true },
  );
  if (error) throw new Error(`Enregistrement du remboursement impossible : ${error.message}`);

  await db.from("audit_log").insert({
    actor_id: actorId,
    action: "payment.refund",
    entity: "bookings",
    entity_id: bookingId,
    payload: { amount_cents: refund.amount, refund_id: refund.id, reason },
  });

  return { refundedCents: refund.amount };
}

/**
 * Webhook `charge.refunded` : met à jour les remboursements connus et enregistre ceux
 * faits directement dans le tableau de bord Stripe.
 */
export async function syncRefundsFromCharge(charge: Stripe.Charge): Promise<void> {
  const paymentIntentId =
    typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!paymentIntentId) return;

  const db = createAdminClient();
  const { data: payment } = await db
    .from("payments")
    .select("booking_id")
    .eq("stripe_payment_intent_id", paymentIntentId)
    .neq("kind", "refund")
    .limit(1)
    .maybeSingle();
  if (!payment) return;

  const refunds = await stripe.refunds.list({ payment_intent: paymentIntentId, limit: 100 });
  for (const refund of refunds.data) {
    const status = toPaymentStatus(refund.status);
    const { data: existing } = await db
      .from("payments")
      .select("id, status")
      .eq("stripe_refund_id", refund.id)
      .maybeSingle();
    if (existing) {
      if (existing.status !== status) {
        await db.from("payments").update({ status }).eq("id", existing.id);
      }
    } else {
      await db.from("payments").upsert(
        {
          booking_id: payment.booking_id,
          kind: "refund",
          amount_cents: refund.amount,
          status,
          stripe_payment_intent_id: paymentIntentId,
          stripe_refund_id: refund.id,
        },
        { onConflict: "stripe_refund_id", ignoreDuplicates: true },
      );
    }
  }

  if (charge.refunded) {
    await db
      .from("payments")
      .update({ status: "refunded" })
      .eq("stripe_payment_intent_id", paymentIntentId)
      .neq("kind", "refund")
      .eq("status", "succeeded");
  }
}

/** Webhook `refund.updated` / `refund.failed` : statut d'un remboursement connu. */
export async function updateRefundStatus(refund: Stripe.Refund): Promise<void> {
  const db = createAdminClient();
  await db
    .from("payments")
    .update({ status: toPaymentStatus(refund.status) })
    .eq("stripe_refund_id", refund.id);
}
