import Link from "next/link";
import { notFound } from "next/navigation";
import { FraudMeter, RouteBadge } from "@/components/RouteBadge";
import { api } from "@/lib/api";
import { QUEUES, formatDateTime, formatMoney, type QueueKey } from "@/lib/format";
import { getMessages } from "@/lib/i18n";
import { getLocale } from "@/lib/locale.server";

const PAGE = 25;

export async function generateMetadata({ params }: { params: Promise<{ queue: string }> }) {
  const [{ queue }, locale] = await Promise.all([params, getLocale()]);
  const m = getMessages(locale);
  return { title: m.queues[queue as QueueKey]?.label ?? m.claim.fallbackTitle };
}

export default async function QueuePage({
  params,
  searchParams,
}: {
  params: Promise<{ queue: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { queue } = await params;
  if (!(queue in QUEUES)) notFound();
  const key = queue as QueueKey;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [data, pack, locale] = await Promise.all([
    api.claims({ ...QUEUES[key].params, limit: PAGE, offset: (page - 1) * PAGE }),
    api.pack(),
    getLocale(),
  ]);
  const m = getMessages(locale);
  const qText = m.queues[key];
  const pages = Math.max(1, Math.ceil(data.total / PAGE));

  return (
    <section className="queue">
      <header className="queue__head">
        <span className="queue__icon" aria-hidden>
          <span className="md-icon" data-filled="">{QUEUES[key].icon}</span>
        </span>
        <h1 className="md-headline-small">{qText.label}</h1>
        <span className="md-label-medium queue__count">{m.dossierCount(data.total)}</span>
      </header>

      {data.items.length === 0 ? (
        <div className="queue__empty-card">
          <span className="queue__empty-icon" aria-hidden>
            <span className="md-icon">inbox</span>
          </span>
          <p className="md-body-large queue__empty">{qText.empty}</p>
        </div>
      ) : (
        <div className="md-card md-card--outlined queue__table-wrap">
          <table className="claims-table">
            <thead className="md-title-small">
              <tr>
                <th scope="col">{m.table.claim}</th>
                <th scope="col">{m.table.proposal}</th>
                <th scope="col">{m.table.fraudScore}</th>
                <th scope="col" className="num">{m.table.suggestedAmount}</th>
                <th scope="col" className="num">{m.table.received}</th>
                <th scope="col" aria-label={m.table.openAria} />
              </tr>
            </thead>
            <tbody className="md-body-medium">
              {data.items.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/claims/${c.id}`} className="claims-table__link md-title-small">
                      <bdi>{c.external_ref}</bdi>
                    </Link>
                  </td>
                  <td>
                    {c.route ? <RouteBadge route={c.route} locale={locale} /> : null}
                    {c.decision && c.decision !== "undetermined" && (
                      <span className="claims-table__decision"> {m.decisionLabel[c.decision]}</span>
                    )}
                  </td>
                  <td>
                    {c.fraud_score != null ? (
                      <FraudMeter score={c.fraud_score} threshold={pack.thresholds.fraud_review} locale={locale} />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="num">
                    {c.decision === "covered" ? formatMoney(c.eligible_amount, c.currency, locale) : "—"}
                  </td>
                  <td className="num">{formatDateTime(c.created_at, locale)}</td>
                  <td className="claims-table__chevron" aria-hidden>
                    <span className="md-icon">chevron_right</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav className="queue__pager" aria-label={m.pager.aria}>
          {page > 1 && (
            <Link className="md-button md-button--outlined md-state" href={`?page=${page - 1}`}>
              {m.pager.previous}
            </Link>
          )}
          <span className="md-body-medium">{m.pager.pageOf(page, pages)}</span>
          {page < pages && (
            <Link className="md-button md-button--outlined md-state" href={`?page=${page + 1}`}>
              {m.pager.next}
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
