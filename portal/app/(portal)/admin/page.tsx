import { AdminConsole } from "@/components/AdminConsole";
import { api } from "@/lib/api";
import { getSaasMessages } from "@/lib/i18n-saas";
import { getLocale } from "@/lib/locale.server";

export async function generateMetadata() {
  const locale = await getLocale();
  return { title: getSaasMessages(locale).admin.pageTitle };
}

export default async function AdminPage() {
  const [me, pack, auditPage, locale] = await Promise.all([api.me(), api.pack(), api.audit(40), getLocale()]);
  const isAdmin = me.scopes.includes("policies:write");
  const [keys, webhooks] = isAdmin ? await Promise.all([api.keys(), api.webhooks()]) : [[], []];
  const am = getSaasMessages(locale).admin;

  return (
    <section className="page-stack">
      <header className="queue__head">
        <span className="queue__icon" aria-hidden>
          <span className="md-icon" data-filled="">admin_panel_settings</span>
        </span>
        <div>
          <h1 className="md-headline-small">{am.heading}</h1>
          <p className="md-body-medium claim__sub">{am.subtitle}</p>
        </div>
      </header>

      <AdminConsole
        isAdmin={isAdmin}
        keys={keys}
        webhooks={webhooks}
        pack={pack}
        audit={auditPage.items}
        locale={locale}
      />
    </section>
  );
}
