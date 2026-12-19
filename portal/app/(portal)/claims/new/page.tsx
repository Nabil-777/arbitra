import { NewClaimForm } from "@/components/NewClaimForm";
import { api } from "@/lib/api";
import { getSaasMessages } from "@/lib/i18n-saas";
import { getLocale } from "@/lib/locale.server";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: getSaasMessages(locale).submit.pageTitle };
}

export default async function NewClaimPage() {
  const [me, pack, policies, locale] = await Promise.all([api.me(), api.pack(), api.policies(), getLocale()]);
  const sm = getSaasMessages(locale).submit;
  const canSubmit = me.scopes.includes("claims:write");

  return (
    <section className="page-stack">
      <header className="queue__head">
        <span className="queue__icon" aria-hidden>
          <span className="md-icon" data-filled="">add</span>
        </span>
        <div>
          <h1 className="md-headline-small">{sm.heading}</h1>
          <p className="md-body-medium claim__sub">{sm.subtitle}</p>
        </div>
      </header>

      {!canSubmit ? (
        <div className="md-banner md-banner--info md-body-large" role="note">
          <span className="md-icon" aria-hidden>info</span>
          <span>{sm.readOnly}</span>
        </div>
      ) : (
        <NewClaimForm
          policies={policies}
          currency={pack.currency}
          insurerPrefix={pack.insurer_id.replace(/^demo-/, "")}
          locale={locale}
        />
      )}
    </section>
  );
}
