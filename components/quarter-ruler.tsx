import { formatMinutes } from "@/lib/format";

type QuarterRulerProps = {
  /** Minimum facturé, en minutes. */
  minMinutes: number;
  /** Temps facturé total, en minutes (≥ minimum). */
  billedMinutes: number;
  /** Tranche de facturation, en minutes. */
  incrementMinutes?: number;
  /** Étendue de la règle, en minutes (arrondie à l'heure supérieure). */
  scaleMinutes?: number;
  className?: string;
};

const UNIT = 4; // unités SVG par minute

/**
 * Règle graduée au quart d'heure : montre le minimum facturé (plein) puis chaque
 * tranche supplémentaire (segments séparés par du « ruban » jaune).
 */
export function QuarterRuler({
  minMinutes,
  billedMinutes,
  incrementMinutes = 15,
  scaleMinutes,
  className,
}: QuarterRulerProps) {
  const scale = Math.max(60, Math.ceil((scaleMinutes ?? billedMinutes + 60) / 60) * 60);
  const width = scale * UNIT;
  const extra = Math.max(0, billedMinutes - minMinutes);
  const ticks = Array.from(
    { length: scale / incrementMinutes + 1 },
    (_, i) => i * incrementMinutes,
  );
  const extraSegments = Array.from(
    { length: extra / incrementMinutes },
    (_, i) => minMinutes + (i + 1) * incrementMinutes,
  );

  const label =
    extra > 0
      ? `Minimum de ${formatMinutes(minMinutes)}, puis ${extra / incrementMinutes} tranche(s) de ${incrementMinutes} minutes : ${formatMinutes(billedMinutes)} facturées.`
      : `Minimum facturé : ${formatMinutes(minMinutes)}.`;

  const hours = ticks.filter((m) => m % 60 === 0);

  return (
    <div role="img" aria-label={label} className={className}>
      <svg
        viewBox={`0 0 ${width} 44`}
        aria-hidden="true"
        preserveAspectRatio="none"
        className="block h-11 w-full overflow-visible"
      >
        <rect x={0} y={4} width={width} height={24} rx={3} className="fill-surface" />
        <rect x={0} y={4} width={minMinutes * UNIT} height={24} rx={3} className="fill-primary" />
        {extra > 0 ? (
          <rect
            x={minMinutes * UNIT}
            y={4}
            width={extra * UNIT}
            height={24}
            className="fill-primary"
            fillOpacity={0.7}
          />
        ) : null}
        {extraSegments.map((m) => (
          <rect key={m} x={m * UNIT - 2} y={4} width={4} height={24} className="fill-signal" />
        ))}
        <rect x={minMinutes * UNIT - 2} y={0} width={4} height={32} className="fill-signal" />
        {ticks.map((m) => {
          const hour = m % 60 === 0;
          const x = Math.min(Math.max(m * UNIT - (hour ? 1.5 : 1), 0), width - (hour ? 3 : 2));
          return (
            <rect
              key={m}
              x={x}
              y={32}
              width={hour ? 3 : 2}
              height={hour ? 10 : 6}
              className="fill-ink"
              fillOpacity={hour ? 0.9 : 0.4}
            />
          );
        })}
      </svg>
      <div
        aria-hidden="true"
        className="text-ink relative mt-0.5 h-4 text-xs font-semibold whitespace-nowrap tabular-nums"
      >
        {hours.map((m) => {
          const pct = (m / scale) * 100;
          const align =
            m === 0 ? "translate-x-0" : m === scale ? "-translate-x-full" : "-translate-x-1/2";
          return (
            <span key={m} className={`absolute top-0 ${align}`} style={{ left: `${pct}%` }}>
              {m / 60} h
            </span>
          );
        })}
      </div>
    </div>
  );
}
