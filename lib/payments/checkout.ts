import "server-only";

import type Stripe from "stripe";

import { TransitionError, transitionBooking } from "@/lib/booking-transitions";
import { env } from "@/lib/env";
import { issueInvoice } from "@/lib/invoices/issue";
import { notifyBookingPaid } from "@/lib/notifications";
import { idempotencyKey, stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Paiement COMPLET à la réservation (prix fixe, décision du propriétaire — DECISIONS.md).
 * Le paiement est encaissé directement dans le compte Stripe de l'entreprise.
 *
 * Toutes les fonctions sont IDEMPOTENTES : le webhook, la page de confirmation et
 * la tâche d'expiration peuvent les appeler plusieurs fois sans effet double.
 */

const PAYMENT_KIND = "full";

/** Client Stripe lié à un profil (clients avec compte seulement). */
export async function ensureStripeCustomer(profile: {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
}): Promise<string> {
  const db = createAdminClient();
  const { data } = await db
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", profile.id)
    .single();
  if (data?.stripe_customer_id) return data.stripe_customer_id;

  const customer = await stripe.customers.create(
    {
      email: profile.email ?? undefined,
      name: profile.full_name ?? undefined,
      phone: profile.phone ?? undefined,
      preferred_locales: ["fr-CA"],
      metadata: { profile_id: profile.id },
    },
    { idempotencyKey: `customer-${profile.id}` },
  );

  const { error } = await db
    .from("profiles")
    .update({ stripe_customer_id: customer.id })
    .eq("id", profile.id)
    .is("stripe_customer_id", null);
  if (error) throw new Error(`Enregistrement du client Stripe impossible : ${error.message}`);
  return customer.id;
}

/** Session Stripe Checkout pour le prix complet de la réservation. */
export async function createBookingCheckout(params: {
  bookingId: string;
  bookingNumber: string;
  serviceName: string;
  description: string;
  amountCents: number;
  /** Client Stripe (avec compte) ; sinon le courriel saisi est pré-rempli. */
  customerId: string | null;
  email: string;
}): Promise<string> {
  const { bookingId, bookingNumber, serviceName, description, amountCents, customerId, email } =
    params;
  const site = env.NEXT_PUBLIC_SITE_URL;

  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      ...(customerId ? { customer: customerId } : { customer_email: email }),
      locale: "fr-CA",
      submit_type: "book",
      client_reference_id: bookingId,
      metadata: { booking_id: bookingId, kind: PAYMENT_KIND },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "cad",
            unit_amount: amountCents,
            product_data: {
              name: `${serviceName} — réservation ${bookingNumber}`,
              description,
            },
          },
        },
      ],
      payment_intent_data: {
        metadata: { booking_id: bookingId, kind: PAYMENT_KIND },
        description: `Réservation ${bookingNumber}`,
      },
      // Expiration Stripe minimale : 30 min (= délai d'expiration de la réservation, MANUEL §6)
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60 + 60,
      success_url: `${site}/reservation/confirmee?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/reserver?paiement=annule`,
    },
    { idempotencyKey: idempotencyKey(bookingId, "checkout") },
  );
  if (!session.url) throw new Error("Stripe n'a pas renvoyé d'URL de paiement.");

  const db = createAdminClient();
  const { error } = await db.from("payments").insert({
    booking_id: bookingId,
    kind: PAYMENT_KIND,
    amount_cents: amountCents,
    status: "pending",
    stripe_checkout_session_id: session.id,
  });
  if (error) throw new Error(`Enregistrement du paiement impossible : ${error.message}`);

  return session.url;
}

/** Paiement reçu : paiement « succeeded », réservation pending_payment → requested. */
export async function fulfillBookingCheckout(
  sessionOrId: string | Stripe.Checkout.Session,
): Promise<void> {
  const session =
    typeof sessionOrId === "string"
      ? await stripe.checkout.sessions.retrieve(sessionOrId)
      : sessionOrId;

  const bookingId = session.metadata?.booking_id;
  if (!bookingId || session.metadata?.kind !== PAYMENT_KIND) return;
  if (session.payment_status !== "paid") return;

  const db = createAdminClient();
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

  await db
    .from("payments")
    .update({ status: "succeeded", stripe_payment_intent_id: paymentIntentId ?? null })
    .eq("stripe_checkout_session_id", session.id)
    .neq("status", "succeeded");

  const { data: booking } = await db.from("bookings").select("status").eq("id", bookingId).single();

  if (booking?.status === "pending_payment") {
    let transitioned = false;
    try {
      await transitionBooking(bookingId, "requested", { kind: "system" });
      transitioned = true;
    } catch (error) {
      if (!(error instanceof TransitionError)) throw error; // déjà traité en parallèle
    }
    // Seul l'appel qui a fait la transition émet la facture et envoie les courriels :
    // le webhook et la page de confirmation peuvent arriver en même temps.
    if (transitioned) await afterPayment(bookingId);
  } else if (booking?.status === "expired") {
    // Cas limite : paiement arrivé après l'expiration. Signalé à l'admin pour remboursement.
    await db.from("audit_log").insert({
      action: "booking.paid_after_expiry",
      entity: "bookings",
      entity_id: bookingId,
      payload: { checkout_session_id: session.id, payment_intent_id: paymentIntentId ?? null },
    });
  }
}

/** Facture (PDF) puis courriels « paiement reçu » au client et à l'admin. Ne lève jamais. */
async function afterPayment(bookingId: string): Promise<void> {
  let invoice: { invoiceNumber: string; pdf: Buffer } | null = null;
  try {
    invoice = await issueInvoice(bookingId);
  } catch (error) {
    // Courriel envoyé sans facture ; l'admin peut la régénérer depuis la réservation.
    console.error("[facture]", error);
    await createAdminClient()
      .from("audit_log")
      .insert({
        action: "invoice.failed",
        entity: "bookings",
        entity_id: bookingId,
        payload: { error: String(error).slice(0, 500) },
      });
  }
  await notifyBookingPaid(bookingId, invoice);
}

/** Session expirée côté Stripe → réservation expirée (si toujours en attente). */
export async function expireBookingCheckout(session: Stripe.Checkout.Session): Promise<void> {
  const bookingId = session.metadata?.booking_id;
  if (!bookingId || session.metadata?.kind !== PAYMENT_KIND) return;
  const db = createAdminClient();
  await db
    .from("payments")
    .update({ status: "failed" })
    .eq("stripe_checkout_session_id", session.id)
    .eq("status", "pending");

  const { data: booking } = await db.from("bookings").select("status").eq("id", bookingId).single();
  if (booking?.status === "pending_payment") {
    try {
      await transitionBooking(bookingId, "expired", { kind: "system" });
    } catch (error) {
      if (!(error instanceof TransitionError)) throw error;
    }
  }
}

/**
 * Tâche planifiée (MANUEL §6) : réservations pending_payment depuis plus de 30 min.
 * On ferme d'abord la session Stripe (pour qu'aucun paiement n'arrive après coup) ;
 * si Stripe indique qu'elle a été payée, on l'encaisse au lieu d'expirer.
 */
export async function expireStaleBookings(): Promise<{ expired: number; fulfilled: number }> {
  const db = createAdminClient();
  const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data: stale, error } = await db
    .from("bookings")
    .select("id, payments(stripe_checkout_session_id, kind)")
    .eq("status", "pending_payment")
    .lt("created_at", cutoff)
    .limit(100);
  if (error) throw new Error(`Lecture des réservations en attente impossible : ${error.message}`);

  let expired = 0;
  let fulfilled = 0;
  for (const booking of stale) {
    const sessionId = booking.payments.find(
      (p) => p.kind === PAYMENT_KIND,
    )?.stripe_checkout_session_id;
    if (sessionId) {
      let session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.status === "open") {
        try {
          session = await stripe.checkout.sessions.expire(sessionId);
        } catch {
          session = await stripe.checkout.sessions.retrieve(sessionId); // payée entre-temps ?
        }
      }
      if (session.status === "complete" && session.payment_status === "paid") {
        await fulfillBookingCheckout(session);
        fulfilled++;
        continue;
      }
      await expireBookingCheckout(session);
      expired++;
      continue;
    }
    try {
      await transitionBooking(booking.id, "expired", { kind: "system" });
      expired++;
    } catch (e) {
      if (!(e instanceof TransitionError)) throw e;
    }
  }
  return { expired, fulfilled };
}
