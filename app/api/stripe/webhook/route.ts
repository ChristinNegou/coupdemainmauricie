import type Stripe from "stripe";

import { env } from "@/lib/env";
import { expireBookingCheckout, fulfillBookingCheckout } from "@/lib/payments/checkout";
import { syncRefundsFromCharge, updateRefundStatus } from "@/lib/payments/refunds";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Webhook Stripe (MANUEL §2.4, §9).
 *  - Signature vérifiée sur le corps BRUT avec STRIPE_WEBHOOK_SECRET.
 *  - Idempotent : chaque événement est inscrit dans stripe_events ; un événement déjà
 *    traité est ignoré. Les traitements eux-mêmes sont aussi idempotents.
 *  - Erreur de traitement → 500 : Stripe réessaiera plus tard.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Signature manquante", { status: 400 });

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    console.error("[stripe/webhook] signature invalide :", (error as Error).message);
    return new Response("Signature invalide", { status: 400 });
  }

  const db = createAdminClient();
  const { data: existing } = await db
    .from("stripe_events")
    .select("processed_at")
    .eq("stripe_event_id", event.id)
    .maybeSingle();
  if (existing?.processed_at) return Response.json({ received: true, duplicate: true });
  if (!existing) {
    await db
      .from("stripe_events")
      .upsert(
        { stripe_event_id: event.id, type: event.type },
        { onConflict: "stripe_event_id", ignoreDuplicates: true },
      );
  }

  try {
    await handleEvent(event);
  } catch (error) {
    console.error(`[stripe/webhook] échec du traitement de ${event.type} (${event.id}) :`, error);
    await db.from("audit_log").insert({
      action: "stripe.webhook_error",
      entity: "stripe_events",
      payload: { event_id: event.id, type: event.type, message: String(error) },
    });
    return new Response("Erreur de traitement", { status: 500 });
  }

  await db
    .from("stripe_events")
    .update({ processed_at: new Date().toISOString() })
    .eq("stripe_event_id", event.id);
  return Response.json({ received: true });
}

async function handleEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await fulfillBookingCheckout(event.data.object);
      return;
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed":
      await expireBookingCheckout(event.data.object);
      return;
    case "charge.refunded":
      await syncRefundsFromCharge(event.data.object);
      return;
    case "refund.updated":
    case "refund.failed":
      await updateRefundStatus(event.data.object);
      return;
    case "payment_intent.succeeded":
    case "payment_intent.payment_failed":
      // Paiements faits par Checkout : déjà traités par checkout.session.* ci-dessus.
      return;
    default:
      return;
  }
}
