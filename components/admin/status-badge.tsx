import { BOOKING_STATUS_LABELS, type BookingStatus } from "@/lib/booking-status";
import { cn } from "@/lib/utils";

const TONES: Record<BookingStatus, string> = {
  pending_payment: "bg-muted text-muted-foreground",
  requested: "bg-amber-100 text-amber-900",
  confirmed: "bg-primary/10 text-primary",
  in_progress: "bg-sky-100 text-sky-900",
  completed: "bg-emerald-100 text-emerald-900",
  payment_due: "bg-red-100 text-red-900",
  paid: "bg-emerald-100 text-emerald-900",
  rejected: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  expired: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONES[status],
      )}
    >
      {BOOKING_STATUS_LABELS[status]}
    </span>
  );
}

/** Couleur par service (calendrier). */
export const SERVICE_COLORS: Record<string, string> = {
  demenagement: "border-l-primary bg-primary/10",
  manutention: "border-l-amber-500 bg-amber-50",
  nettoyage: "border-l-emerald-600 bg-emerald-50",
  plomberie: "border-l-sky-600 bg-sky-50",
};
