"use client";

import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_COOKIE, LOCALE_META, type Locale } from "@/lib/i18n";

export function LocaleSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const router = useRouter();

  function select(next: Locale) {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = next;
    document.documentElement.dir = LOCALE_META[next].dir;
    router.refresh();
  }

  return (
    <div className="md-locale-switcher" role="group" aria-label={label}>
      {LOCALES.map((code) => {
        const meta = LOCALE_META[code];
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            className="md-locale-switcher__btn md-state"
            aria-pressed={active}
            title={meta.label}
            onClick={() => select(code)}
          >
            {meta.short}
          </button>
        );
      })}
    </div>
  );
}
