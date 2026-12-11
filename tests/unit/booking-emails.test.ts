import { createElement } from "react";
import { render } from "react-email";
import { describe, expect, it } from "vitest";

import { BookingEmail } from "@/emails/booking-email";
import {
  bookingCancelledAdminEmail,
  bookingCancelledClientEmail,
  bookingConfirmedEmail,
  bookingPaidAdminEmail,
  bookingPaidClientEmail,
  bookingRejectedEmail,
  bookingReminderEmail,
  bookingRescheduledEmail,
  refundIssuedEmail,
  type EmailBooking,
  type EmailContext,
} from "@/lib/email/booking-emails";

const booking: EmailBooking = {
  id: "11111111-1111-4111-8111-111111111111",
  number: "2026-0042",
  serviceName: "Déménagement",
  serviceSlug: "demenagement",
  dateLabel: "mardi 12 janvier 2027",
  startTime: "08:00:00",
  estimatedHours: 3,
  workers: 2,
  address: "1 rue des Forges, Trois-Rivières G9A 2G4",
  priceCents: 27000,
  lateCancelFeeCents: 10000,
  cancellationHours: 48,
  contactName: "Élodie Côté",
  contactEmail: "elodie@example.com",
  contactPhone: "819-555-0100",
  description: "Un 4 1/2 au 2e étage",
  hasAccount: false,
  manageUrl: "https://coupdemainmauricie.ca/suivi/11111111-1111-4111-8111-111111111111?t=abc",
};
const ctx: EmailContext = {
  siteUrl: "https://coupdemainmauricie.ca",
  businessName: "Coup de Main Mauricie",
  rbqNumber: "5678-1234-01",
};

const all = [
  bookingPaidClientEmail(booking, ctx),
  bookingPaidAdminEmail(booking, ctx),
  bookingConfirmedEmail(booking, ctx),
  bookingRescheduledEmail(booking, ctx),
  bookingRejectedEmail(booking, ctx, 27000),
  bookingCancelledClientEmail(booking, ctx, { refundCents: 17000, feeCents: 10000 }),
  bookingCancelledAdminEmail(booking, ctx, { refundCents: 17000, feeCents: 10000 }),
  refundIssuedEmail(booking, ctx, 5000),
  bookingReminderEmail(booking, ctx),
];

async function html(content: (typeof all)[number]) {
  return render(createElement(BookingEmail, content.props));
}

describe("courriels transactionnels", () => {
  it("chaque courriel a un objet et le numéro de réservation", async () => {
    for (const content of all) {
      expect(content.subject.length).toBeGreaterThan(10);
      const out = await html(content);
      expect(out).toContain("2026-0042");
      expect(out).not.toMatch(/undefined|NaN|\[object/);
      expect(out).toContain('lang="fr-CA"');
    }
  });

  it("produit aussi une version texte", async () => {
    const text = await render(createElement(BookingEmail, all[0].props), { plainText: true });
    expect(text.toLowerCase()).toContain("merci, votre demande est reçue");
    expect(text).toContain("270,00");
    expect(text).not.toContain("<");
  });

  it("le courriel de paiement rappelle la politique d'annulation", () => {
    const { props } = bookingPaidClientEmail(booking, ctx);
    expect(props.note).toContain("48 h");
    expect(props.note).toMatch(/100\s\$/);
  });

  it("n'affiche la licence RBQ que pour la plomberie", async () => {
    expect(await html(bookingConfirmedEmail(booking, ctx))).not.toContain("RBQ");
    const plumbing = { ...booking, serviceSlug: "plomberie", serviceName: "Plomberie" };
    expect(await html(bookingConfirmedEmail(plumbing, ctx))).toContain("5678-1234-01");
  });

  it("met le lien du compte seulement si le client en a un", async () => {
    expect(await html(bookingConfirmedEmail(booking, ctx))).not.toContain("/compte");
    const withAccount = { ...booking, hasAccount: true };
    expect(await html(bookingConfirmedEmail(withAccount, ctx))).toContain(
      "https://coupdemainmauricie.ca/compte",
    );
  });

  it("contient le lien « Gérer ma réservation » pour le client, pas pour l'admin", async () => {
    expect(await html(bookingConfirmedEmail(booking, ctx))).toContain("/suivi/");
    expect(await html(bookingPaidAdminEmail(booking, ctx))).not.toContain("/suivi/");
  });

  it("le courriel admin pointe vers la réservation dans l'administration", async () => {
    expect(await html(bookingPaidAdminEmail(booking, ctx))).toContain(
      `/admin/reservations/${booking.id}`,
    );
  });

  it("échappe le texte saisi par le client", async () => {
    const evil = { ...booking, description: '<script>alert("x")</script>' };
    const out = await html(bookingPaidAdminEmail(evil, ctx));
    expect(out).not.toContain("<script>");
  });

  it("annulation sans remboursement : mentionne seulement les frais", () => {
    const { props } = bookingCancelledClientEmail(booking, ctx, {
      refundCents: 0,
      feeCents: 10000,
    });
    expect(props.paragraphs.join(" ")).toContain("frais");
    expect(props.paragraphs.join(" ")).not.toContain("remboursons");
  });

  it("refus sans paiement : ne promet aucun remboursement", () => {
    const { props } = bookingRejectedEmail(booking, ctx, 0);
    expect(props.paragraphs.join(" ")).not.toContain("remboursons");
  });
});
