import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { safeCallback } from "@/lib/callback";

export const metadata = { title: "Connexion" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams;
  const target = safeCallback(callbackUrl);
  const session = await auth();
  if (session?.accessToken && !session.error) redirect(target);

  return (
    <main className="signin">
      <div className="signin__panel md-card md-card--elevated">
        <p className="signin__brand md-headline-medium">Arbitra</p>
        <h1 className="md-title-large">Revue des sinistres</h1>
        <p className="md-body-medium signin__text">
          Connectez-vous avec le compte de votre compagnie pour accéder aux dossiers à examiner.
        </p>
        <form method="post" action="/signin/start">
          <input type="hidden" name="callbackUrl" value={target} />
          <button className="md-button md-button--filled md-state" type="submit">
            Se connecter
          </button>
        </form>
        {process.env.ARBITRA_DEMO === "1" && (
          <div className="signin__demo md-body-small">
            <p>Démo publique : assureurs et dossiers fictifs, remis à zéro à chaque redémarrage.</p>
            <dl>
              <dt>Nord Assurances</dt>
              <dd><code>reviewer.nord</code> / <code>nord-dev-2026</code></dd>
              <dt>Sud Mutuelle</dt>
              <dd><code>reviewer.sud</code> / <code>sud-dev-2026</code></dd>
            </dl>
          </div>
        )}
      </div>
    </main>
  );
}
