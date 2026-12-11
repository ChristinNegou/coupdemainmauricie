import type { BookingEmailProps } from "@/emails/booking-email";
import { formatCents, formatCentsExact, formatHours, formatTime } from "@/lib/format";

/** Données d'une réservation nécessaires aux courriels (déjà lues en base). */
export type EmailBooking = {
  id: string;
  number: string;
  serviceName: string;
  serviceSlug: string;
  /** « mardi 12 janvier 2027 » */
  dateLabel: string;
  startTime: string;
  estimatedHours: number;
  workers: number;
  address: string;
  priceCents: number;
  lateCancelFeeCents: number;
  cancellationHours: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  description: string | null;
  hasAccount: boolean;
  /** Lien signé « Gérer ma réservation ». */
  manageUrl: string;
};

export type EmailContext = {
  siteUrl: string;
  businessName: string;
  rbqNumber: string | null;
};

export type EmailContent = { subject: string; props: BookingEmailProps };

function footer(b: EmailBooking, ctx: EmailContext): BookingEmailProps["footer"] {
  return {
    businessName: ctx.businessName,
    rbqNumber: b.serviceSlug === "plomberie" ? ctx.rbqNumber : null,
    accountUrl: b.hasAccount ? `${ctx.siteUrl}/compte` : null,
    manageUrl: b.manageUrl,
  };
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function bookingDetails(b: EmailBooking): { label: string; value: string }[] {
  return [
    { label: "Réservation", value: b.number },
    { label: "Service", value: b.serviceName },
    { label: "Date", value: `${b.dateLabel}, ${formatTime(b.startTime)}` },
    {
      label: "Durée et équipe",
      value: `${formatHours(b.estimatedHours)}, ${b.workers > 1 ? `${b.workers} travailleurs` : "1 travailleur"}`,
    },
    { label: "Adresse", value: b.address },
  ];
}

function cancellationNote(b: EmailBooking): string {
  return (
    `Annulation : jusqu'à ${b.cancellationHours} h avant le rendez-vous, remboursement complet. ` +
    `Moins de ${b.cancellationHours} h avant, des frais de ${formatCents(b.lateCancelFeeCents)} sont retenus. ` +
    `Vous pouvez annuler en ligne avec le lien « Gérer ma réservation » ; pour changer la date, répondez à ce courriel ou appelez-nous.`
  );
}

export function bookingPaidClientEmail(b: EmailBooking, ctx: EmailContext): EmailContent {
  return {
    subject: `Paiement reçu : demande ${b.number}`,
    props: {
      preview: `Nous avons reçu votre paiement de ${formatCentsExact(b.priceCents)}.`,
      heading: "Merci, votre demande est reçue",
      paragraphs: [
        `Bonjour ${firstName(b.contactName)},`,
        `Nous avons bien reçu votre paiement de ${formatCentsExact(b.priceCents)}. Nous vérifions maintenant la disponibilité de l'équipe et vous écrirons dès que la réservation sera confirmée.`,
        "Votre facture est jointe à ce courriel. Le prix payé est final : aucun montant supplémentaire ne vous sera demandé.",
      ],
      details: [
        ...bookingDetails(b),
        { label: "Total payé", value: formatCentsExact(b.priceCents) },
      ],
      note: cancellationNote(b),
      footer: footer(b, ctx),
    },
  };
}

export function bookingPaidAdminEmail(b: EmailBooking, ctx: EmailContext): EmailContent {
  return {
    subject: `Nouvelle demande ${b.number} à confirmer (${b.serviceName}, ${b.dateLabel})`,
    props: {
      preview: `${b.contactName} a payé ${formatCentsExact(b.priceCents)}.`,
      heading: "Nouvelle demande payée",
      paragraphs: [`${b.contactName} a réservé et payé. La demande attend votre confirmation.`],
      details: [
        ...bookingDetails(b),
        { label: "Total payé", value: formatCentsExact(b.priceCents) },
        { label: "Client", value: `${b.contactName}, ${b.contactEmail}, ${b.contactPhone}` },
        ...(b.description ? [{ label: "Description", value: b.description }] : []),
      ],
      action: { label: "Ouvrir la réservation", href: `${ctx.siteUrl}/admin/reservations/${b.id}` },
      footer: { businessName: ctx.businessName },
    },
  };
}

export function bookingConfirmedEmail(b: EmailBooking, ctx: EmailContext): EmailContent {
  return {
    subject: `Réservation ${b.number} confirmée : ${b.dateLabel}, ${formatTime(b.startTime)}`,
    props: {
      preview: `L'équipe sera chez vous le ${b.dateLabel} à ${formatTime(b.startTime)}.`,
      heading: "Votre réservation est confirmée",
      paragraphs: [
        `Bonjour ${firstName(b.contactName)},`,
        `C'est confirmé : l'équipe se présentera le ${b.dateLabel} à ${formatTime(b.startTime)}. Ajoutez le rendez-vous à votre calendrier avec le fichier joint.`,
      ],
      details: bookingDetails(b),
      note: cancellationNote(b),
      footer: footer(b, ctx),
    },
  };
}

export function bookingRescheduledEmail(b: EmailBooking, ctx: EmailContext): EmailContent {
  return {
    subject: `Réservation ${b.number} déplacée : ${b.dateLabel}, ${formatTime(b.startTime)}`,
    props: {
      preview: `Nouvelle date : ${b.dateLabel} à ${formatTime(b.startTime)}.`,
      heading: "Votre réservation a été déplacée",
      paragraphs: [
        `Bonjour ${firstName(b.contactName)},`,
        `Comme convenu, votre rendez-vous est maintenant le ${b.dateLabel} à ${formatTime(b.startTime)}. Le fichier joint remplace l'ancien rendez-vous dans votre calendrier.`,
      ],
      details: bookingDetails(b),
      footer: footer(b, ctx),
    },
  };
}

export function bookingRejectedEmail(
  b: EmailBooking,
  ctx: EmailContext,
  refundCents: number,
): EmailContent {
  return {
    subject: `Demande ${b.number} : nous ne pouvons pas l'accepter`,
    props: {
      preview:
        refundCents > 0
          ? `Remboursement de ${formatCentsExact(refundCents)} en cours.`
          : "Nous ne pouvons pas accepter votre demande.",
      heading: "Nous ne pouvons pas accepter votre demande",
      paragraphs: [
        `Bonjour ${firstName(b.contactName)},`,
        `Nous sommes désolés : nous ne pouvons pas assurer le service demandé pour le ${b.dateLabel}.`,
        ...(refundCents > 0
          ? [
              `Nous vous remboursons ${formatCentsExact(refundCents)} sur la carte utilisée. Le montant apparaît sur votre relevé d'ici 5 à 10 jours ouvrables, selon votre banque.`,
            ]
          : []),
        "Une autre date vous conviendrait ? Réservez de nouveau en ligne ou appelez-nous.",
      ],
      details: bookingDetails(b),
      action: { label: "Choisir une autre date", href: `${ctx.siteUrl}/reserver` },
      footer: footer(b, ctx),
    },
  };
}

export function bookingCancelledClientEmail(
  b: EmailBooking,
  ctx: EmailContext,
  refund: { refundCents: number; feeCents: number },
): EmailContent {
  const paragraphs = [
    `Bonjour ${firstName(b.contactName)},`,
    `Votre réservation ${b.number} est annulée.`,
  ];
  if (refund.refundCents > 0) {
    paragraphs.push(
      `Nous vous remboursons ${formatCentsExact(refund.refundCents)} sur la carte utilisée` +
        (refund.feeCents > 0
          ? ` (frais d'annulation tardive retenus : ${formatCentsExact(refund.feeCents)}).`
          : ".") +
        " Le montant apparaît sur votre relevé d'ici 5 à 10 jours ouvrables, selon votre banque.",
    );
  } else if (refund.feeCents > 0) {
    paragraphs.push(
      `Selon nos conditions d'annulation, des frais de ${formatCentsExact(refund.feeCents)} sont retenus.`,
    );
  }
  return {
    subject: `Réservation ${b.number} annulée`,
    props: {
      preview:
        refund.refundCents > 0
          ? `Remboursement de ${formatCentsExact(refund.refundCents)} en cours.`
          : "Votre réservation est annulée.",
      heading: "Votre réservation est annulée",
      paragraphs,
      details: bookingDetails(b),
      footer: footer(b, ctx),
    },
  };
}

export function bookingCancelledAdminEmail(
  b: EmailBooking,
  ctx: EmailContext,
  refund: { refundCents: number; feeCents: number },
): EmailContent {
  return {
    subject: `Réservation ${b.number} annulée (${b.dateLabel})`,
    props: {
      preview: `Remboursé : ${formatCentsExact(refund.refundCents)}.`,
      heading: "Réservation annulée",
      paragraphs: [
        `La réservation de ${b.contactName} est annulée. Remboursé : ${formatCentsExact(refund.refundCents)}. Frais retenus : ${formatCentsExact(refund.feeCents)}.`,
      ],
      details: bookingDetails(b),
      action: { label: "Ouvrir la réservation", href: `${ctx.siteUrl}/admin/reservations/${b.id}` },
      footer: { businessName: ctx.businessName },
    },
  };
}

export function refundIssuedEmail(
  b: EmailBooking,
  ctx: EmailContext,
  amountCents: number,
): EmailContent {
  return {
    subject: `Remboursement de ${formatCentsExact(amountCents)} : réservation ${b.number}`,
    props: {
      preview: `Remboursement de ${formatCentsExact(amountCents)} en cours.`,
      heading: "Remboursement en cours",
      paragraphs: [
        `Bonjour ${firstName(b.contactName)},`,
        `Nous vous remboursons ${formatCentsExact(amountCents)} pour la réservation ${b.number}, sur la carte utilisée. Le montant apparaît sur votre relevé d'ici 5 à 10 jours ouvrables, selon votre banque.`,
      ],
      details: bookingDetails(b),
      footer: footer(b, ctx),
    },
  };
}

export function bookingReminderEmail(b: EmailBooking, ctx: EmailContext): EmailContent {
  return {
    subject: `Rappel : ${b.serviceName} demain à ${formatTime(b.startTime)}`,
    props: {
      preview: `L'équipe arrive demain à ${formatTime(b.startTime)}.`,
      heading: "C'est demain",
      paragraphs: [
        `Bonjour ${firstName(b.contactName)},`,
        `Petit rappel : l'équipe se présentera demain, le ${b.dateLabel}, à ${formatTime(b.startTime)}. Assurez-vous que l'accès (stationnement, clés, ascenseur) est prêt.`,
        "Un empêchement ? Répondez à ce courriel ou appelez-nous dès que possible.",
      ],
      details: bookingDetails(b),
      footer: footer(b, ctx),
    },
  };
}
