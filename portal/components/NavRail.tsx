"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QUEUES, type QueueKey } from "@/lib/format";
import { getMessages, type Locale } from "@/lib/i18n";
import { getSaasMessages } from "@/lib/i18n-saas";
import type { QueueStats } from "@/lib/types";

const BADGED: QueueKey[] = ["fraud_review", "human_review"];

export function NavRail({
  stats,
  locale,
  canSubmit,
}: {
  stats: QueueStats;
  locale: Locale;
  canSubmit: boolean;
}) {
  const path = usePathname();
  const m = getMessages(locale);
  const sm = getSaasMessages(locale);
  return (
    <nav className="md-nav-rail" aria-label={m.queueNavAria}>
      {canSubmit && (
        <Link
          href="/claims/new"
          className="md-fab md-state"
          aria-label={sm.nav.newClaim}
          title={sm.nav.newClaim}
          aria-current={path === "/claims/new" ? "page" : undefined}
        >
          <span className="md-icon" aria-hidden>add</span>
        </Link>
      )}
      {(Object.keys(QUEUES) as QueueKey[]).map((key) => {
        const q = QUEUES[key];
        const qText = m.queues[key];
        const href = `/queues/${key}`;
        const active = path === href;
        const count = stats[key];
        return (
          <Link key={key} href={href} className="md-nav-rail__item" aria-current={active ? "page" : undefined}>
            <span className="md-nav-rail__indicator md-state">
              <span className="md-icon" aria-hidden data-filled={active ? "" : undefined}>
                {q.icon}
              </span>
              {BADGED.includes(key) && count > 0 && (
                <span className="md-badge" aria-label={m.dossierCount(count)}>
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </span>
            <span className="md-label-medium">{qText.short}</span>
          </Link>
        );
      })}
      <span className="md-nav-rail__sep" aria-hidden />
      <Link href="/dashboard" className="md-nav-rail__item" aria-current={path === "/dashboard" ? "page" : undefined}>
        <span className="md-nav-rail__indicator md-state">
          <span className="md-icon" aria-hidden data-filled={path === "/dashboard" ? "" : undefined}>
            analytics
          </span>
        </span>
        <span className="md-label-medium">{sm.nav.dashboardShort}</span>
      </Link>
      <Link href="/admin" className="md-nav-rail__item" aria-current={path === "/admin" ? "page" : undefined}>
        <span className="md-nav-rail__indicator md-state">
          <span className="md-icon" aria-hidden data-filled={path === "/admin" ? "" : undefined}>
            admin_panel_settings
          </span>
        </span>
        <span className="md-label-medium">{sm.nav.adminShort}</span>
      </Link>
    </nav>
  );
}
