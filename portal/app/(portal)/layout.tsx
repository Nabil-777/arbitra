import { NavRail } from "@/components/NavRail";
import { api } from "@/lib/api";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const [me, stats] = await Promise.all([api.me(), api.stats()]);
  const canReview = me.scopes.includes("reviews:write");

  return (
    <div className="shell">
      <header className="md-top-app-bar shell__bar">
        <span className="md-title-large shell__brand">Arbitra</span>
        <span className="md-body-medium shell__tenant">{me.tenant_name}</span>
        <span className="shell__spacer" />
        <span className="md-label-large shell__user">
          {me.display_name ?? me.name}
          <span className="md-body-small shell__role">{canReview ? "Gestionnaire" : "Lecture seule"}</span>
        </span>
        <form method="post" action="/signout">
          <button className="md-icon-button md-state" type="submit" aria-label="Se déconnecter" title="Se déconnecter">
            <span className="md-icon" aria-hidden>logout</span>
          </button>
        </form>
      </header>
      <NavRail stats={stats} />
      <main className="shell__main">{children}</main>
    </div>
  );
}
