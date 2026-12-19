import Link from "next/link";
import { notFound } from "next/navigation";
import { FraudMeter, RouteBadge } from "@/components/RouteBadge";
import { api } from "@/lib/api";
import { DECISION_LABEL, QUEUES, formatDateTime, formatMoney, type QueueKey } from "@/lib/format";

const PAGE = 25;

export async function generateMetadata({ params }: { params: Promise<{ queue: string }> }) {
  const { queue } = await params;
  return { title: QUEUES[queue as QueueKey]?.label ?? "Dossiers" };
}

const EMPTY: Record<QueueKey, string> = {
  fraud_review: "Aucun dossier suspect à examiner. Les nouveaux signalements apparaîtront ici.",
  human_review: "Aucun dossier en attente de revue. Les dossiers incomplets ou ambigus apparaîtront ici.",
  automatic: "Aucun dossier décidé automatiquement pour l'instant.",
  reviewed: "Aucun dossier traité. Les décisions que vous enregistrez apparaîtront ici.",
};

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
  const [data, pack] = await Promise.all([
    api.claims({ ...QUEUES[key].params, limit: PAGE, offset: (page - 1) * PAGE }),
    api.pack(),
  ]);
  const pages = Math.max(1, Math.ceil(data.total / PAGE));

  return (
    <section className="queue">
      <header className="queue__head">
        <h1 className="md-headline-small">{QUEUES[key].label}</h1>
        <p className="md-body-medium queue__count">
          {data.total} dossier{data.total > 1 ? "s" : ""}
        </p>
      </header>

      {data.items.length === 0 ? (
        <p className="md-body-large queue__empty">{EMPTY[key]}</p>
      ) : (
        <div className="md-card md-card--outlined queue__table-wrap">
          <table className="claims-table">
            <thead className="md-title-small">
              <tr>
                <th scope="col">Dossier</th>
                <th scope="col">Proposition</th>
                <th scope="col">Score de fraude</th>
                <th scope="col" className="num">Montant proposé</th>
                <th scope="col" className="num">Reçu</th>
              </tr>
            </thead>
            <tbody className="md-body-medium">
              {data.items.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/claims/${c.id}`} className="claims-table__link md-title-small">
                      {c.external_ref}
                    </Link>
                  </td>
                  <td>
                    {c.route ? <RouteBadge route={c.route} /> : null}
                    {c.decision && c.decision !== "undetermined" && (
                      <span className="claims-table__decision"> {DECISION_LABEL[c.decision]}</span>
                    )}
                  </td>
                  <td>{c.fraud_score != null ? <FraudMeter score={c.fraud_score} threshold={pack.thresholds.fraud_review} /> : "—"}</td>
                  <td className="num">{c.decision === "covered" ? formatMoney(c.eligible_amount, c.currency) : "—"}</td>
                  <td className="num">{formatDateTime(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav className="queue__pager" aria-label="Pagination">
          {page > 1 && (
            <Link className="md-button md-button--outlined md-state" href={`?page=${page - 1}`}>
              Précédent
            </Link>
          )}
          <span className="md-body-medium">
            Page {page} sur {pages}
          </span>
          {page < pages && (
            <Link className="md-button md-button--outlined md-state" href={`?page=${page + 1}`}>
              Suivant
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
