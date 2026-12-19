import { ROUTE_TONE } from "@/lib/format";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n";
import type { Route } from "@/lib/types";

export function RouteBadge({ route, locale = DEFAULT_LOCALE }: { route: Route; locale?: Locale }) {
  const m = getMessages(locale);
  return <span className={`route-badge route-badge--${ROUTE_TONE[route]} md-label-large`}>{m.routeLabel[route]}</span>;
}

export function FraudMeter({
  score,
  threshold,
  locale = DEFAULT_LOCALE,
}: {
  score: number;
  threshold?: number;
  locale?: Locale;
}) {
  const m = getMessages(locale);
  const pct = Math.min(100, Math.max(0, Math.round(score * 100)));
  const thresholdPct = threshold != null ? Math.min(100, Math.max(0, Math.round(threshold * 100))) : null;
  const tone = threshold != null && score >= threshold ? "var(--md-ext-fraud)" : "var(--md-sys-color-primary)";
  return (
    <span className="fraud-meter">
      <span
        className="md-linear-progress"
        role="progressbar"
        aria-label={m.table.fraudScore}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        style={{ ["--arb-progress-color" as string]: tone }}
      >
        <span className="md-linear-progress__track">
          <span className="md-linear-progress__bar" style={{ width: `${pct}%` }} />
        </span>
        {thresholdPct != null && (
          <span
            className="md-linear-progress__tick"
            style={{ insetInlineStart: `${thresholdPct}%` }}
            title={m.fraudThresholdTitle(thresholdPct)}
            aria-hidden
          />
        )}
      </span>
      <span className="md-body-medium fraud-meter__value">{pct} %</span>
    </span>
  );
}
