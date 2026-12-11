import type { Metadata } from "next";

import { PageTitle } from "@/components/admin/page-title";

export const metadata: Metadata = { title: "Exports", robots: { index: false } };

const fieldClass = "border-input h-10 rounded-lg border bg-white px-3 text-sm";

/** Les fichiers sont produits par des routes qui revérifient le rôle admin. */
export default function ExportsPage() {
  return (
    <>
      <PageTitle>Exports</PageTitle>
      <div className="grid gap-6 md:grid-cols-2">
        <ExportForm
          action="/admin/exports/paiements"
          title="Paiements et remboursements"
          help="Tous les mouvements d'argent de la période (date du paiement). Les remboursements sont en négatif."
        />
        <ExportForm
          action="/admin/exports/reservations"
          title="Réservations"
          help="Réservations dont le rendez-vous tombe dans la période (sauf expirées)."
        />
      </div>
      <p className="text-muted-foreground mt-6 max-w-prose text-sm">
        Format CSV pour Excel : séparateur « ; », montants avec virgule. Sans dates, la période est
        le mois en cours.
      </p>
    </>
  );
}

function ExportForm({ action, title, help }: { action: string; title: string; help: string }) {
  const id = action.split("/").pop();
  return (
    <form method="get" action={action} className="space-y-3 rounded-xl border bg-white p-5">
      <h2 className="text-ink text-xl font-bold">{title}</h2>
      <p className="text-muted-foreground text-sm">{help}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm" htmlFor={`${id}-du`}>
          <span className="font-medium">Du</span>
          <input id={`${id}-du`} type="date" name="du" className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm" htmlFor={`${id}-au`}>
          <span className="font-medium">Au</span>
          <input id={`${id}-au`} type="date" name="au" className={fieldClass} />
        </label>
        <button
          type="submit"
          className="bg-primary text-primary-foreground h-10 rounded-lg px-4 text-sm font-semibold"
        >
          Télécharger le CSV
        </button>
      </div>
    </form>
  );
}
