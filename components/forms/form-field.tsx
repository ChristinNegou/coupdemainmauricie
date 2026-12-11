import { Label } from "@/components/ui/label";

/** Libellé + champ + message d'erreur relié par aria-describedby (WCAG). */
export function FormField({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-ink text-sm font-semibold">
        {label}
      </Label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-sm">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Attributs ARIA d'un champ selon son état d'erreur. */
export function fieldA11y(id: string, error: unknown, hasHint = false) {
  return {
    id,
    "aria-invalid": !!error,
    "aria-describedby": error ? `${id}-error` : hasHint ? `${id}-hint` : undefined,
  } as const;
}

export function FormAlert({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: React.ReactNode;
}) {
  return tone === "error" ? (
    <p
      role="alert"
      className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm font-medium"
    >
      {children}
    </p>
  ) : (
    <p role="status" className="bg-surface text-ink rounded-lg p-3 text-sm font-medium">
      {children}
    </p>
  );
}
