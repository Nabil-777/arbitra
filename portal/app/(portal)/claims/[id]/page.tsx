import Link from "next/link";
import { notFound } from "next/navigation";
import { FraudMeter, RouteBadge } from "@/components/RouteBadge";
import { ReviewPanel } from "@/components/ReviewPanel";
import { ApiError, api } from "@/lib/api";
import {
  SOURCE_GROUPS,
  anchorId,
  evidenceLabel,
  fileForEvidence,
  formatDate,
  formatDateTime,
  formatMoney,
  readableSignal,
  resolveCitation,
} from "@/lib/format";
import { getMessages, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/locale.server";
import type { ClaimDetail, Evidence, EvidenceBundle } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, locale] = await Promise.all([params, getLocale()]);
  try {
    return { title: (await api.claim(id)).external_ref };
  } catch {
    return { title: getMessages(locale).claim.fallbackTitle };
  }
}

async function load(id: string): Promise<[ClaimDetail, EvidenceBundle | null, string | null]> {
  try {
    const claim = await api.claim(id);
    if (!claim.result) return [claim, null, null];
    const [bundle, letter] = await Promise.all([api.evidence(id), api.letter(id)]);
    return [claim, bundle, letter];
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

const fileUrl = (claimId: string, fileId: string) => `/api/files/${claimId}/${fileId}`;

export default async function ClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [[claim, bundle, letter], me, pack, locale] = await Promise.all([load(id), api.me(), api.pack(), getLocale()]);
  const m = getMessages(locale);
  const result = claim.result;
  const evidences = bundle?.evidence_store.evidences ?? [];
  const cited = new Set(
    (result?.citations ?? []).map((c) => resolveCitation(c, evidences)?.evidence_id).filter(Boolean) as string[],
  );
  const incident = evidences.find((e) => e.evidence_id === "ev-form-incident-date")?.attributes.incident_date;

  return (
    <article className="claim">
      <header className="claim__head">
        <Link
          href={claim.route ? `/queues/${claim.status === "reviewed" ? "reviewed" : claim.route}` : "/"}
          className="md-icon-button md-state"
          aria-label={m.claim.backToQueue}
        >
          <span className="md-icon arb-flip-rtl" aria-hidden>arrow_back</span>
        </Link>
        <div>
          <h1 className="md-headline-small"><bdi>{claim.external_ref}</bdi></h1>
          <p className="md-body-medium claim__sub">
            {m.claim.policyPrefix} <bdi>{claim.policy_id}</bdi>
            {typeof incident === "string" && m.claim.incidentOf(formatDate(incident, locale))}
            {m.claim.receivedOn(formatDateTime(claim.created_at, locale))}
          </p>
        </div>
      </header>

      {!result ? (
        <div className={`md-banner md-body-large ${claim.status === "failed" ? "md-banner--error" : "md-banner--info"}`}>
          <span className="md-icon" aria-hidden>{claim.status === "failed" ? "error" : "timeline"}</span>
          <span>
            {claim.status === "failed"
              ? m.claim.failedAnalysis(claim.error ?? m.claim.unknownError)
              : m.claim.pendingAnalysis}
          </span>
        </div>
      ) : (
        <div className="claim__grid">
          <div className="claim__main">
            <section className="md-card md-card--filled proposal" aria-labelledby="proposal-title">
              <div className="proposal__top">
                <h2 id="proposal-title" className="md-title-medium">{m.claim.proposalTitle}</h2>
                <RouteBadge route={result.route} locale={locale} />
              </div>
              <div className="proposal__figures">
                <div className="proposal__metric">
                  <p className="md-label-medium proposal__k">{m.claim.decisionMetric}</p>
                  <p className="md-title-large">{m.decisionLabel[result.decision]}</p>
                </div>
                <div className="proposal__metric">
                  <p className="md-label-medium proposal__k">{m.claim.amountMetric}</p>
                  <p className="md-title-large num">
                    {result.decision === "covered" ? formatMoney(result.eligible_amount, result.currency, locale) : "—"}
                  </p>
                </div>
                <div className="proposal__metric">
                  <p className="md-label-medium proposal__k">{m.claim.fraudMetric}</p>
                  <FraudMeter score={result.fraud_score} threshold={pack.thresholds.fraud_review} locale={locale} />
                </div>
              </div>
              <p className="md-body-large proposal__why" dir="auto">{result.explanation}</p>

              <h3 className="md-title-small proposal__basis-title">{m.claim.basisTitle}</h3>
              <ul className="proposal__basis" aria-label={m.claim.basisAria}>
                {result.citations.map((c) => {
                  const ev = resolveCitation(c, evidences);
                  if (!ev) return null;
                  const group = SOURCE_GROUPS.find((g) => g.type === ev.source_type);
                  return (
                    <li key={c}>
                      <a className="md-chip md-state" href={`#${anchorId(ev.evidence_id)}`}>
                        <span className="md-icon" aria-hidden>{group?.icon ?? "link"}</span>
                        {evidenceLabel(ev, locale)}
                      </a>
                    </li>
                  );
                })}
              </ul>

              {result.fraud_signals.length > 0 && (
                <>
                  <h3 className="md-title-small proposal__basis-title">{m.claim.signalsTitle}</h3>
                  <ul className="proposal__signals md-body-medium">
                    {result.fraud_signals.map((s) => <li key={s} dir="auto">{readableSignal(s, locale)}</li>)}
                  </ul>
                </>
              )}
            </section>

            <section aria-labelledby="evidence-title" className="evidence">
              <h2 id="evidence-title" className="md-title-large">{m.claim.evidencesTitle}</h2>
              {SOURCE_GROUPS.map((group) => {
                // Cited items first: they are what the proposal rests on.
                const items = evidences
                  .filter((e) => e.source_type === group.type)
                  .sort((a, b) => Number(cited.has(b.evidence_id)) - Number(cited.has(a.evidence_id)));
                if (!items.length) return null;
                return (
                  <div key={group.type} className="evidence__group">
                    <h3 className="md-title-small evidence__group-title">
                      <span className="md-icon" aria-hidden>{group.icon}</span>
                      {m.sourceGroups[group.type]}
                    </h3>
                    <ul className="md-card md-card--outlined evidence__list">
                      {items.map((ev) => (
                        <EvidenceItem
                          key={ev.evidence_id}
                          ev={ev}
                          claim={claim}
                          cited={cited.has(ev.evidence_id)}
                          locale={locale}
                        />
                      ))}
                    </ul>
                  </div>
                );
              })}
            </section>

            <details className="md-card md-card--outlined fold">
              <summary className="md-title-small fold__summary md-state">
                <span className="md-icon" aria-hidden>timeline</span>
                {m.claim.traceTitle}
                <span className="md-icon fold__chevron" aria-hidden>expand_more</span>
              </summary>
              <ol className="trace md-body-medium">
                {bundle?.trace.map((step) => (
                  <li key={step.step_name} className={`trace__step trace__step--${step.status}`}>
                    <span>{m.steps[step.step_name] ?? step.step_name}</span>
                    <span className="num" dir="ltr">{step.duration_ms < 1 ? "< 1" : Math.round(step.duration_ms)} ms</span>
                    {step.status !== "ok" && (
                      <span className="md-body-small trace__note">
                        {step.status === "error" ? m.claim.traceFailed : m.claim.tracePartial}
                        {step.error_states.length > 0 && ` : ${step.error_states.join(", ")}`}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </details>

            {letter && (
              <details className="md-card md-card--outlined fold">
                <summary className="md-title-small fold__summary md-state">
                  <span className="md-icon" aria-hidden>receipt_long</span>
                  {m.claim.letterTitle}
                  <span className="md-icon fold__chevron" aria-hidden>expand_more</span>
                </summary>
                <pre className="letter" dir="auto">{letter}</pre>
              </details>
            )}
          </div>

          <ReviewPanel
            claimId={claim.id}
            canReview={me.scopes.includes("reviews:write")}
            suggestedAmount={result.eligible_amount}
            currency={result.currency}
            reviews={claim.reviews}
            locale={locale}
          />
        </div>
      )}
    </article>
  );
}

function EvidenceItem({
  ev,
  claim,
  cited,
  locale,
}: {
  ev: Evidence;
  claim: ClaimDetail;
  cited: boolean;
  locale: Locale;
}) {
  const m = getMessages(locale);
  const file = fileForEvidence(ev, claim.files);
  const isClause = ev.source_type === "contract";
  const clauseBody = isClause ? ev.claim.replace(/^Clause [^:]+:\s*/, "") : null;
  return (
    <li id={anchorId(ev.evidence_id)} className={`evidence__item${cited ? " evidence__item--cited" : ""}`}>
      {ev.source_type === "image" && file && (
        <a href={fileUrl(claim.id, file.id)} target="_blank" rel="noreferrer" className="evidence__thumb" aria-label={m.claim.openFile(file.original_name)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fileUrl(claim.id, file.id)} alt={m.claim.photoAlt(file.original_name)} loading="lazy" />
          <span className="evidence__thumb-badge" aria-hidden>
            <span className="md-icon">open_in_new</span>
          </span>
        </a>
      )}
      <div className="evidence__body">
        <p className="md-title-small">
          {evidenceLabel(ev, locale)}
          {cited && <span className="md-label-medium evidence__cited">{m.claim.citedBadge}</span>}
        </p>
        {isClause ? (
          <blockquote className="clause" dir="auto">{clauseBody}</blockquote>
        ) : (
          <p className="md-body-medium evidence__claim" dir="auto">{ev.claim}</p>
        )}
        {!isClause && (
          <p className="md-body-small evidence__meta">
            {m.claim.reliability(Math.round(ev.confidence * 100))}
            {ev.source_type === "pdf" && file && (
              <>
                {", "}
                <a href={fileUrl(claim.id, file.id)} target="_blank" rel="noreferrer">
                  {m.claim.openFile(file.original_name)}
                </a>
              </>
            )}
          </p>
        )}
      </div>
    </li>
  );
}
