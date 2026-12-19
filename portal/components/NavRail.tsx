"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QUEUES, type QueueKey } from "@/lib/format";
import { getMessages, type Locale } from "@/lib/i18n";
import type { QueueStats } from "@/lib/types";

const BADGED: QueueKey[] = ["fraud_review", "human_review"];

export function NavRail({ stats, locale }: { stats: QueueStats; locale: Locale }) {
  const path = usePathname();
  const m = getMessages(locale);
  return (
    <nav className="md-nav-rail" aria-label={m.queueNavAria}>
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
    </nav>
  );
}
