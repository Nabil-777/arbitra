"use client";

import { useActionState, useState } from "react";
import {
  createApiKeyAction,
  createWebhookAction,
  deleteWebhookAction,
  revokeApiKeyAction,
  type KeyCreateState,
  type WebhookCreateState,
} from "@/app/(portal)/admin/actions";
import { formatDateTime } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { getSaasMessages } from "@/lib/i18n-saas";
import type { ApiKeyItem, AuditEventItem, Pack, WebhookItem } from "@/lib/types";

interface Props {
  isAdmin: boolean;
  keys: ApiKeyItem[];
  webhooks: WebhookItem[];
  pack: Pack;
  audit: AuditEventItem[];
  locale: Locale;
}

type TabKey = "keys" | "webhooks" | "pack" | "audit";

const ALL_SCOPES = ["claims:read", "claims:write", "reviews:write", "policies:write"];
const ALL_EVENTS = ["claim.decided", "claim.reviewed", "claim.failed"];

const INIT_KEY: KeyCreateState = { ok: false, error: null, token: null };
const INIT_HOOK: WebhookCreateState = { ok: false, error: null, secret: null };

export function AdminConsole({ isAdmin, keys, webhooks, pack, audit, locale }: Props) {
  const am = getSaasMessages(locale).admin;
  const [tab, setTab] = useState<TabKey>(isAdmin ? "keys" : "pack");
  const [keyState, keyAction, keyPending] = useActionState(createApiKeyAction, INIT_KEY);
  const [hookState, hookAction, hookPending] = useActionState(createWebhookAction, INIT_HOOK);
  const [copied, setCopied] = useState<string | null>(null);

  async function copyText(val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(val);
      setTimeout(() => setCopied((cur) => (cur === val ? null : cur)), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  function exportAuditCsv() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = ["id", "created_at", "actor", "action", "claim_id", "detail"].join(",");
    const rows = audit.map((ev) =>
      [
        String(ev.id),
        ev.created_at,
        ev.actor,
        ev.action,
        ev.claim_id ?? "",
        JSON.stringify(ev.detail ?? {}),
      ]
        .map(esc)
        .join(","),
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `arbitra-audit-${pack.insurer_id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page-stack">
      {!isAdmin && (
        <div className="md-banner md-banner--info md-body-medium" role="note">
          <span className="md-icon" aria-hidden>info</span>
          <span>{am.noAdminAccess}</span>
        </div>
      )}

      <div className="admin-tabs" role="tablist">
        {(["keys", "webhooks", "pack", "audit"] as TabKey[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={`md-chip md-state${tab === t ? " md-chip--selected" : ""}`}
            onClick={() => setTab(t)}
          >
            <span className="md-icon" aria-hidden>
              {t === "keys" ? "key" : t === "webhooks" ? "webhook" : t === "pack" ? "shield" : "timeline"}
            </span>
            {am.tabs[t]}
          </button>
        ))}
      </div>

      {tab === "keys" && (
        <section className="md-card md-card--outlined dash-panel">
          <div>
            <h2 className="md-title-medium">{am.keys.title}</h2>
            <p className="md-body-small claim__sub">{am.keys.subtitle}</p>
          </div>

          {isAdmin && (
            <form action={keyAction} className="admin-form">
              <div className="md-field">
                <div className="md-field__control">
                  <input id="key-name" name="name" className="md-field__input" placeholder=" " required />
                  <label htmlFor="key-name" className="md-field__label">{am.keys.nameLabel}</label>
                </div>
              </div>
              <div>
                <span className="md-label-medium review__section-label">{am.keys.scopesLabel}</span>
                <div className="check-row">
                  {ALL_SCOPES.map((sc) => (
                    <label key={sc} className="md-chip md-state">
                      <input type="checkbox" name="scopes" value={sc} defaultChecked />
                      <span dir="ltr">{sc}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <button type="submit" className="md-button md-button--filled md-state" disabled={keyPending}>
                  <span className="md-icon" aria-hidden>key</span>
                  {keyPending ? am.keys.creatingBtn : am.keys.createBtn}
                </button>
              </div>
              {keyState.error && (
                <div role="alert" className="md-banner md-banner--error md-body-small">
                  <span className="md-icon" aria-hidden>error</span>
                  <span>{keyState.error}</span>
                </div>
              )}
              {keyState.token && (
                <div role="status" className="md-banner md-banner--ok secret-banner">
                  <div className="secret-banner__body">
                    <strong className="md-label-large">{am.keys.createdNotice}</strong>
                    <code dir="ltr" className="secret-code">{keyState.token}</code>
                  </div>
                  <button type="button" className="md-button md-button--tonal md-state" onClick={() => copyText(keyState.token!)}>
                    <span className="md-icon" aria-hidden>content_copy</span>
                    {copied === keyState.token ? am.keys.copiedBtn : am.keys.copyBtn}
                  </button>
                </div>
              )}
            </form>
          )}

          {keys.length === 0 ? (
            <p className="md-body-medium claim__sub">{am.keys.empty}</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="claims-table admin-table">
                <thead className="md-title-small">
                  <tr>
                    <th>{am.keys.colName}</th>
                    <th>{am.keys.colPrefix}</th>
                    <th>{am.keys.colScopes}</th>
                    <th>{am.keys.colStatus}</th>
                    <th className="num">{am.keys.colCreated}</th>
                    {isAdmin && <th />}
                  </tr>
                </thead>
                <tbody className="md-body-medium">
                  {keys.map((k) => (
                    <tr key={k.id}>
                      <td>{k.name}</td>
                      <td><code dir="ltr">ak_{k.prefix}_…</code></td>
                      <td dir="ltr" className="md-body-small">{k.scopes.join(", ")}</td>
                      <td>
                        <span className={`route-badge md-label-small ${k.revoked_at ? "route-badge--fraud" : "route-badge--auto"}`}>
                          {k.revoked_at ? am.keys.revokedBadge : am.keys.activeBadge}
                        </span>
                      </td>
                      <td className="num">{formatDateTime(k.created_at, locale)}</td>
                      {isAdmin && (
                        <td className="num">
                          {!k.revoked_at && (
                            <form
                              action={revokeApiKeyAction}
                              onSubmit={(e) => {
                                if (!window.confirm(am.keys.confirmRevoke)) e.preventDefault();
                              }}
                            >
                              <input type="hidden" name="id" value={k.id} />
                              <button type="submit" className="md-button md-button--text md-state">
                                {am.keys.revokeBtn}
                              </button>
                            </form>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "webhooks" && (
        <section className="md-card md-card--outlined dash-panel">
          <div>
            <h2 className="md-title-medium">{am.webhooks.title}</h2>
            <p className="md-body-small claim__sub">{am.webhooks.subtitle}</p>
          </div>

          {isAdmin && (
            <form action={hookAction} className="admin-form">
              <div className="md-field">
                <div className="md-field__control">
                  <input id="hook-url" name="url" type="url" className="md-field__input" placeholder=" " dir="ltr" required />
                  <label htmlFor="hook-url" className="md-field__label">{am.webhooks.urlLabel}</label>
                </div>
                <div className="md-field__footer">
                  <span className="md-body-small md-field__support">{am.webhooks.urlHelp}</span>
                </div>
              </div>
              <div>
                <span className="md-label-medium review__section-label">{am.webhooks.eventsLabel}</span>
                <div className="check-row">
                  {ALL_EVENTS.map((ev) => (
                    <label key={ev} className="md-chip md-state">
                      <input type="checkbox" name="events" value={ev} defaultChecked={ev !== "claim.failed"} />
                      <span dir="ltr">{ev}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <button type="submit" className="md-button md-button--filled md-state" disabled={hookPending}>
                  <span className="md-icon" aria-hidden>webhook</span>
                  {hookPending ? am.webhooks.creatingBtn : am.webhooks.createBtn}
                </button>
              </div>
              {hookState.error && (
                <div role="alert" className="md-banner md-banner--error md-body-small">
                  <span className="md-icon" aria-hidden>error</span>
                  <span>{hookState.error}</span>
                </div>
              )}
              {hookState.secret && (
                <div role="status" className="md-banner md-banner--ok secret-banner">
                  <div className="secret-banner__body">
                    <strong className="md-label-large">{am.webhooks.secretNotice}</strong>
                    <code dir="ltr" className="secret-code">{hookState.secret}</code>
                  </div>
                  <button type="button" className="md-button md-button--tonal md-state" onClick={() => copyText(hookState.secret!)}>
                    <span className="md-icon" aria-hidden>content_copy</span>
                    {copied === hookState.secret ? am.keys.copiedBtn : am.keys.copyBtn}
                  </button>
                </div>
              )}
            </form>
          )}

          {webhooks.length === 0 ? (
            <p className="md-body-medium claim__sub">{am.webhooks.empty}</p>
          ) : (
            <ul className="webhook-list">
              {webhooks.map((h) => (
                <li key={h.id} className="webhook-item">
                  <div>
                    <p className="md-title-small" dir="ltr">{h.url}</p>
                    <p className="md-body-small claim__sub" dir="ltr">
                      {h.events.join(" · ")}
                      {h.last_status != null ? ` · HTTP ${h.last_status}` : ""}
                    </p>
                  </div>
                  {isAdmin && (
                    <form
                      action={deleteWebhookAction}
                      onSubmit={(e) => {
                        if (!window.confirm(am.webhooks.confirmDelete)) e.preventDefault();
                      }}
                    >
                      <input type="hidden" name="id" value={h.id} />
                      <button type="submit" className="md-icon-button md-state" aria-label={am.webhooks.deleteBtn} title={am.webhooks.deleteBtn}>
                        <span className="md-icon" aria-hidden>delete</span>
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "pack" && (
        <section className="md-card md-card--outlined dash-panel">
          <div>
            <h2 className="md-title-medium">{am.pack.title} · {pack.name}</h2>
            <p className="md-body-small claim__sub" dir="ltr">{pack.insurer_id} · {pack.currency}</p>
          </div>
          <div className="dash-grid">
            <div className="reg-box">
              <h3 className="md-title-small">{am.pack.thresholdsTitle}</h3>
              <dl className="kv-list md-body-small">
                {Object.entries(pack.thresholds).map(([k, v]) => (
                  <div key={k} className="kv-row">
                    <dt dir="ltr">{k}</dt>
                    <dd dir="ltr"><strong>{v}</strong></dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="reg-box">
              <h3 className="md-title-small">{am.pack.clausesTitle}</h3>
              <dl className="kv-list md-body-small">
                {Object.entries(pack.clauses).map(([k, v]) => (
                  <div key={k} className="kv-row">
                    <dt dir="ltr">{k}</dt>
                    <dd dir="ltr"><strong>{v}</strong></dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          {pack.regulatory && (
            <div className="reg-grid">
              {pack.regulatory.texts.map((txt) => (
                <div key={txt.code} className="reg-box">
                  <div className="reg-box__head">
                    <span className="route-badge route-badge--auto md-label-medium">{txt.code}</span>
                    {txt.authority && <span className="md-label-medium claim__sub">{txt.authority}</span>}
                  </div>
                  <p className="md-title-small" dir="auto">{txt.title}</p>
                  <ul className="reg-rules">
                    {txt.rules.map((r) => (
                      <li key={r.article} dir="auto" className="md-body-small">
                        <strong>{r.article}</strong> — {r.summary}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "audit" && (
        <section className="md-card md-card--outlined dash-panel">
          <div className="proposal__top">
            <div>
              <h2 className="md-title-medium">{am.audit.title}</h2>
              <p className="md-body-small claim__sub">{am.audit.subtitle}</p>
            </div>
            {audit.length > 0 && (
              <button type="button" className="md-button md-button--outlined md-state" onClick={exportAuditCsv}>
                <span className="md-icon" aria-hidden>download</span>
                {am.audit.exportCsv}
              </button>
            )}
          </div>
          {audit.length === 0 ? (
            <p className="md-body-medium claim__sub">{am.audit.empty}</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="claims-table admin-table">
                <thead className="md-title-small">
                  <tr>
                    <th>{am.audit.colTime}</th>
                    <th>{am.audit.colActor}</th>
                    <th>{am.audit.colAction}</th>
                    <th>{am.audit.colDetail}</th>
                  </tr>
                </thead>
                <tbody className="md-body-small">
                  {audit.map((ev) => (
                    <tr key={ev.id}>
                      <td>{formatDateTime(ev.created_at, locale)}</td>
                      <td dir="ltr">{ev.actor}</td>
                      <td><code dir="ltr">{ev.action}</code></td>
                      <td dir="ltr" className="claim__sub">
                        {Object.keys(ev.detail).length ? JSON.stringify(ev.detail) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
