import { TriangleAlert } from "lucide-react";

/** Bandeau obligatoire sur les brouillons légaux (MANUEL §2.3). */
export function LegalDraftNotice() {
  return (
    <div
      role="note"
      className="border-signal bg-signal/15 text-ink mt-6 flex gap-3 rounded-lg border-l-4 p-4"
    >
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <p className="text-sm">
        <strong>Brouillon — à faire valider par un juriste.</strong> Ce texte n&apos;a pas encore
        été révisé par un professionnel du droit.
      </p>
    </div>
  );
}
