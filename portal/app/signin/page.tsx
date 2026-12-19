import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

export const metadata = { title: "Connexion" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams;
  // Only same-site paths: never bounce a user to another origin after login.
  const target = callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : "/";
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
        <form
          action={async () => {
            "use server";
            await signIn("keycloak", { redirectTo: target });
          }}
        >
          <button className="md-button md-button--filled md-state" type="submit">
            Se connecter
          </button>
        </form>
      </div>
    </main>
  );
}
