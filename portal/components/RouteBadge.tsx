import { ROUTE_LABEL, ROUTE_TONE } from "@/lib/format";
import type { Route } from "@/lib/types";

export function RouteBadge({ route }: { route: Route }) {
  return <span className={`route-badge route-badge--${ROUTE_TONE[route]} md-label-large`}>{ROUTE_LABEL[route]}</span>;
}

export function FraudMeter({ score, threshold }: { score: number; threshold?: number }) {
  const pct = Math.round(score * 100);
  const tone = threshold != null && score >= threshold ? "var(--md-ext-fraud)" : "var(--md-sys-color-primary)";
  return (
    <span className="fraud-meter">
      <span
        className="md-linear-progress"
        role="progressbar"
        aria-label="Score de fraude"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        style={{ ["--arb-progress-color" as string]: tone }}
      >
        <span className="md-linear-progress__bar" style={{ width: `${pct}%` }} />
      </span>
      <span className="md-body-medium fraud-meter__value">{pct} %</span>
    </span>
  );
}
