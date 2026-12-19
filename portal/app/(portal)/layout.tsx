import { auth, keycloakLogoutUrl, signOut } from "@/auth";
import { NavRail } from "@/components/NavRail";
import { api } from "@/lib/api";
import { redirect } from "next/navigation";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const [me, stats] = await Promise.all([api.me(), api.stats()]);
  const canReview = me.scopes.includes("reviews:write");

  async function logout() {
    "use server";
    const session = await auth();
    // id_token lives in the encrypted JWT; read it before the cookie is cleared.
    const { getToken } = await import("next-auth/jwt");
    const { headers } = await import("next/headers");
    const jwt = await getToken({ req: { headers: await headers() }, secret: process.env.AUTH_SECRET! });
    await signOut({ redirect: false });
    redirect(session ? keycloakLogoutUrl(jwt?.idToken as string | undefined, `${process.env.AUTH_URL}/signin`) : "/signin");
  }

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
        <form action={logout}>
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
