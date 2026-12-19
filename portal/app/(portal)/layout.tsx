import Link from "next/link";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { NavRail } from "@/components/NavRail";
import { ThemeToggle } from "@/components/ThemeToggle";
import { api } from "@/lib/api";
import { getMessages } from "@/lib/i18n";
import { getSaasMessages } from "@/lib/i18n-saas";
import { getLocale } from "@/lib/locale.server";

function initials(name: string): string {
  return (
    name
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "A"
  );
}

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const [me, stats, locale] = await Promise.all([api.me(), api.stats(), getLocale()]);
  const m = getMessages(locale);
  const sm = getSaasMessages(locale);
  const canReview = me.scopes.includes("reviews:write");
  const canSubmit = me.scopes.includes("claims:write");
  const isAdmin = me.scopes.includes("policies:write");
  const roleLabel = isAdmin ? sm.admin.roleAdmin : canReview ? m.roleReviewer : m.roleViewer;
  const fullName = me.display_name ?? me.name;

  return (
    <div className="shell">
      <header className="md-top-app-bar shell__bar">
        <Link href="/queues/fraud_review" className="shell__brand-link">
          <span className="shell__logo" aria-hidden>
            <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
              <path d="M16 5 6 27h4.4l1.8-4h7.6l1.8 4H26L16 5Zm-2.1 13.8L16 14l2.1 4.8h-4.2Z" fill="currentColor" />
            </svg>
          </span>
          <span className="md-title-large shell__brand">Arbitra</span>
        </Link>
        <span className="md-label-medium shell__tenant">{me.tenant_name}</span>
        <span className="shell__spacer" />
        <LocaleSwitcher locale={locale} label={m.languageLabel} />
        <div className="shell__account">
          <span className="md-label-large shell__user">
            {fullName}
            <span className="md-body-small shell__role">{roleLabel}</span>
          </span>
          <span className="md-avatar shell__avatar" aria-hidden>
            {initials(fullName)}
          </span>
        </div>
        <ThemeToggle toLightLabel={m.themeToLight} toDarkLabel={m.themeToDark} />
        <form method="post" action="/signout">
          <button className="md-icon-button md-state" type="submit" aria-label={m.signOut} title={m.signOut}>
            <span className="md-icon arb-flip-rtl" aria-hidden>logout</span>
          </button>
        </form>
      </header>
      <NavRail stats={stats} locale={locale} canSubmit={canSubmit} />
      <main className="shell__main">{children}</main>
    </div>
  );
}
