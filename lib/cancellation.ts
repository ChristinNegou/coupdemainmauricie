/**
 * Règle d'annulation (prix fixe — DECISIONS.md) : fonction pure, testée.
 *  - au moins `cancellationHours` avant le début → remboursement complet ;
 *  - après ce délai → frais d'annulation tardive retenus, le reste remboursé.
 */
export function computeCancellationRefund(input: {
  refundableCents: number;
  lateCancelFeeCents: number;
  startsAt: Date;
  now: Date;
  cancellationHours: number;
}): { refundCents: number; feeCents: number; late: boolean } {
  const { refundableCents, lateCancelFeeCents, startsAt, now, cancellationHours } = input;
  const late = startsAt.getTime() - now.getTime() < cancellationHours * 3_600_000;
  if (!late) return { refundCents: refundableCents, feeCents: 0, late };
  const feeCents = Math.min(lateCancelFeeCents, refundableCents);
  return { refundCents: refundableCents - feeCents, feeCents, late };
}
