import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { safeCallback } from "@/lib/callback";
import { getMessages } from "@/lib/i18n";
import { getLocale } from "@/lib/locale.server";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: getMessages(locale).signin.pageTitle };
}

export default async function SignIn({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams;
  const target = safeCallback(callbackUrl);
  const session = await auth();
  if (session?.accessToken && !session.error) redirect(target);

  const locale = await getLocale();
  const m = getMessages(locale);

  return (
    <main className="signin">
      <div className="signin__controls">
        <LocaleSwitcher locale={locale} label={m.languageLabel} />
        <ThemeToggle toLightLabel={m.themeToLight} toDarkLabel={m.themeToDark} />
      </div>
      <div className="signin__panel md-card md-card--elevated">
        <header className="signin__header">
          <div className="signin__brand-row">
            <span className="signin__emblem" aria-hidden>
              <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
                <path d="M16 5 6 27h4.4l1.8-4h7.6l1.8 4H26L16 5Zm-2.1 13.8L16 14l2.1 4.8h-4.2Z" fill="currentColor" />
              </svg>
            </span>
            <span className="signin__brand md-headline-medium">Arbitra</span>
          </div>
          <h1 className="md-title-large">{m.signin.heading}</h1>
          <p className="md-body-medium signin__text">{m.signin.subtitle}</p>
        </header>

        <div className="signin__trust md-body-small">
          <span className="md-icon" aria-hidden>verified_user</span>
          <span>{m.signin.trustBadge}</span>
        </div>

        <form method="post" action="/signin/start">
          <input type="hidden" name="callbackUrl" value={target} />
          <button className="md-button md-button--filled md-button--lg md-button--full md-state" type="submit">
            <span className="md-icon arb-flip-rtl" aria-hidden>login</span>
            {m.signin.cta}
          </button>
        </form>

        {process.env.ARBITRA_DEMO === "1" && (
          <div className="signin__demo md-body-small">
            <p className="signin__demo-title md-label-large">{m.signin.demoTitle}</p>
            <p>{m.signin.demoSubtitle}</p>
            <dl>
              <dt>Nord · Gestionnaire</dt>
              <dd><code dir="ltr">reviewer.nord</code> / <code dir="ltr">nord-dev-2026</code></dd>
              <dt>Nord · Admin</dt>
              <dd><code dir="ltr">admin.nord</code> / <code dir="ltr">nord-dev-2026</code></dd>
              <dt>Sud · Gestionnaire</dt>
              <dd><code dir="ltr">reviewer.sud</code> / <code dir="ltr">sud-dev-2026</code></dd>
            </dl>
          </div>
        )}
      </div>
    </main>
  );
}
