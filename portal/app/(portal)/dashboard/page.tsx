import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { getMessages } from "@/lib/i18n";
import { getSaasMessages } from "@/lib/i18n-saas";
import { getLocale } from "@/lib/locale.server";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: getSaasMessages(locale).dashboard.pageTitle };
}

function pct(v: number | null | undefined): string {
  if (v == null) return "—";
  return `${Math.round(v * 100)} %`;
}

export default async function DashboardPage() {
  const [data, locale] = await Promise.all([api.analytics(), getLocale()]);
  const m = getMessages(locale);
  const dm = getSaasMessages(locale).dashboard;
  const totalRouted = Math.max(1, data.routes.automatic + data.routes.human_review + data.routes.fraud_review);
  const totalDecided = Math.max(1, data.decisions.covered + data.decisions.not_covered + data.decisions.undetermined);
  const latencyEntries = Object.entries(data.step_latencies).sort((a, b) => b[1] - a[1]);
  const maxLatency = Math.max(1, ...latencyEntries.map(([, ms]) => ms));

  return (
    <section className="page-stack">
      <header className="queue__head">
        <span className="queue__icon" aria-hidden>
          <span className="md-icon" data-filled="">analytics</span>
        </span>
        <div>
          <h1 className="md-headline-small">{dm.heading}</h1>
          <p className="md-body-medium claim__sub">{dm.subtitle}</p>
        </div>
      </header>

      <div className="kpi-grid">
        <div className="md-card md-card--elevated kpi-card">
          <span className="md-label-medium kpi-card__k">{dm.kpiTotal}</span>
          <span className="md-headline-medium num">{data.total_claims}</span>
        </div>
        <div className="md-card md-card--elevated kpi-card">
          <span className="md-label-medium kpi-card__k">{dm.kpiAutomation}</span>
          <span className="md-headline-medium num">{pct(data.automation_rate)}</span>
        </div>
        <div className="md-card md-card--elevated kpi-card">
          <span className="md-label-medium kpi-card__k">{dm.kpiFraudRate}</span>
          <span className="md-headline-medium num">{pct(data.fraud_flag_rate)}</span>
        </div>
        <div className="md-card md-card--elevated kpi-card">
          <span className="md-label-medium kpi-card__k">{dm.kpiAgreement}</span>
          <span className="md-headline-medium num">{pct(data.human_agreement_rate)}</span>
        </div>
        <div className="md-card md-card--elevated kpi-card">
          <span className="md-label-medium kpi-card__k">{dm.kpiLatency}</span>
          <span className="md-headline-medium num" dir="ltr">
            {data.avg_duration_ms != null ? `${Math.round(data.avg_duration_ms)} ms` : "—"}
          </span>
        </div>
        <div className="md-card md-card--elevated kpi-card">
          <span className="md-label-medium kpi-card__k">{dm.kpiEligible}</span>
          <span className="md-title-large num">{formatMoney(data.total_eligible_amount, data.currency, locale)}</span>
        </div>
        <div className="md-card md-card--elevated kpi-card">
          <span className="md-label-medium kpi-card__k">{dm.kpiApproved}</span>
          <span className="md-title-large num">{formatMoney(data.total_approved_amount, data.currency, locale)}</span>
        </div>
      </div>

      <div className="dash-grid">
        <section className="md-card md-card--outlined dash-panel">
          <h2 className="md-title-medium">{dm.routesTitle}</h2>
          <div className="bar-list">
            {(["fraud_review", "human_review", "automatic"] as const).map((route) => {
              const count = data.routes[route];
              const share = Math.round((count / totalRouted) * 100);
              const color =
                route === "fraud_review"
                  ? "var(--md-ext-fraud)"
                  : route === "human_review"
                    ? "var(--md-ext-review)"
                    : "var(--md-ext-auto)";
              return (
                <div key={route} className="bar-row">
                  <div className="bar-row__top">
                    <span className="md-body-medium">{m.routeLabel[route]}</span>
                    <span className="md-label-large num">{count} ({share} %)</span>
                  </div>
                  <div className="md-linear-progress" style={{ ["--arb-progress-color" as string]: color }}>
                    <span className="md-linear-progress__track">
                      <span className="md-linear-progress__bar" style={{ width: `${share}%` }} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="md-card md-card--outlined dash-panel">
          <h2 className="md-title-medium">{dm.decisionsTitle}</h2>
          <div className="bar-list">
            {(["covered", "not_covered", "undetermined"] as const).map((dec) => {
              const count = data.decisions[dec];
              const share = Math.round((count / totalDecided) * 100);
              const color =
                dec === "covered"
                  ? "var(--md-ext-auto)"
                  : dec === "not_covered"
                    ? "var(--md-ext-fraud)"
                    : "var(--md-sys-color-primary)";
              return (
                <div key={dec} className="bar-row">
                  <div className="bar-row__top">
                    <span className="md-body-medium">{m.decisionLabel[dec]}</span>
                    <span className="md-label-large num">{count} ({share} %)</span>
                  </div>
                  <div className="md-linear-progress" style={{ ["--arb-progress-color" as string]: color }}>
                    <span className="md-linear-progress__track">
                      <span className="md-linear-progress__bar" style={{ width: `${share}%` }} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="md-card md-card--outlined dash-panel">
          <h2 className="md-title-medium">{dm.latenciesTitle}</h2>
          {latencyEntries.length === 0 ? (
            <p className="md-body-medium claim__sub">{dm.noData}</p>
          ) : (
            <div className="bar-list">
              {latencyEntries.map(([step, ms]) => (
                <div key={step} className="bar-row">
                  <div className="bar-row__top">
                    <span className="md-body-medium">{m.steps[step] ?? step}</span>
                    <span className="md-label-medium num" dir="ltr">{ms < 1 ? "< 1" : ms.toFixed(1)} ms</span>
                  </div>
                  <div className="md-linear-progress">
                    <span className="md-linear-progress__track">
                      <span className="md-linear-progress__bar" style={{ width: `${Math.max(4, Math.round((ms / maxLatency) * 100))}%` }} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {data.model_metrics && (
          <section className="md-card md-card--outlined dash-panel">
            <div>
              <h2 className="md-title-medium">{dm.modelTitle}</h2>
              <p className="md-body-small claim__sub">{dm.modelSubtitle}</p>
            </div>
            <div className="mini-kpi-row">
              <div className="proposal__metric">
                <span className="md-label-small proposal__k">Box mAP50</span>
                <span className="md-title-large num">{pct(data.model_metrics.box_mAP50)}</span>
              </div>
              <div className="proposal__metric">
                <span className="md-label-small proposal__k">Mask mAP50</span>
                <span className="md-title-large num">{pct(data.model_metrics.mask_mAP50)}</span>
              </div>
              <div className="proposal__metric">
                <span className="md-label-small proposal__k">Precision</span>
                <span className="md-title-large num">{pct(data.model_metrics.precision)}</span>
              </div>
              <div className="proposal__metric">
                <span className="md-label-small proposal__k">CPU p95</span>
                <span className="md-title-large num" dir="ltr">{Math.round(data.model_metrics.measured_cpu_latency_p95_ms)} ms</span>
              </div>
            </div>
            <h3 className="md-title-small proposal__basis-title">{dm.perClassTitle}</h3>
            <div className="bar-list">
              {Object.entries(data.model_metrics.per_class_box_ap50)
                .sort((a, b) => b[1] - a[1])
                .map(([cls, ap]) => {
                  const p = Math.round(ap * 100);
                  return (
                    <div key={cls} className="bar-row">
                      <div className="bar-row__top">
                        <span className="md-body-small" dir="ltr">{cls}</span>
                        <span className="md-label-small num">{p} %</span>
                      </div>
                      <div className="md-linear-progress">
                        <span className="md-linear-progress__track">
                          <span className="md-linear-progress__bar" style={{ width: `${p}%` }} />
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>
        )}
      </div>

      {data.regulatory && (
        <section className="md-card md-card--outlined dash-panel">
          <div>
            <h2 className="md-title-medium">{dm.regulatoryTitle} · {data.regulatory.name}</h2>
            <p className="md-body-small claim__sub">{dm.regulatorySubtitle}</p>
          </div>
          <div className="reg-grid">
            {data.regulatory.texts.map((txt) => (
              <div key={txt.code} className="reg-box">
                <div className="reg-box__head">
                  <span className="route-badge route-badge--auto md-label-medium">{txt.code}</span>
                  {txt.authority && <span className="md-label-medium claim__sub">{txt.authority}</span>}
                </div>
                <p className="md-title-small" dir="auto">{txt.title}</p>
                <ul className="reg-rules">
                  {txt.rules.map((rule) => (
                    <li key={rule.article} dir="auto" className="md-body-small">
                      <strong>{rule.article}</strong> — {rule.summary}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
