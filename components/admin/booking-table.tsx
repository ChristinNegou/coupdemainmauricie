import Link from "next/link";

import { StatusBadge } from "@/components/admin/status-badge";
import type { AdminBookingRow } from "@/lib/data/admin";
import { formatCentsExact, formatHours, formatLongDate, formatTime } from "@/lib/format";

export function BookingTable({
  rows,
  empty = "Aucune réservation.",
}: {
  rows: AdminBookingRow[];
  empty?: string;
}) {
  if (!rows.length) return <p className="text-muted-foreground text-sm">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-ink">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              N°
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Date
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Client
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Service
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Statut
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              Prix
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id} className="hover:bg-muted/50 border-t">
              <td className="px-3 py-2 font-semibold tabular-nums">
                <Link
                  href={`/admin/reservations/${b.id}`}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {b.booking_number}
                </Link>
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                {formatLongDate(b.scheduled_date)}
                <span className="text-muted-foreground"> · {formatTime(b.start_time)}</span>
              </td>
              <td className="px-3 py-2">
                <span className="text-ink block font-medium">{b.contact_name}</span>
                <span className="text-muted-foreground">{b.city}</span>
              </td>
              <td className="px-3 py-2">
                {b.services?.name_fr}
                <span className="text-muted-foreground block">
                  {b.workers} trav. · {formatHours(Number(b.estimated_hours))}
                </span>
              </td>
              <td className="px-3 py-2">
                <StatusBadge status={b.status} />
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {formatCentsExact(b.price_cents)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
