import { DEFAULT_LOCALE, LOCALE_META, getMessages, type Locale } from "./i18n";
import type { ClaimFile, Evidence, Route } from "./types";

export const QUEUES = {
  fraud_review: { icon: "gpp_maybe", params: { status: "decided", route: "fraud_review" } },
  human_review: { icon: "person_search", params: { status: "decided", route: "human_review" } },
  automatic: { icon: "bolt", params: { status: "decided", route: "automatic" } },
  reviewed: { icon: "task_alt", params: { status: "reviewed" } },
} as const;
export type QueueKey = keyof typeof QUEUES;

/** M3 custom-color family carrying each route's meaning. */
export const ROUTE_TONE: Record<Route, "fraud" | "review" | "auto"> = {
  fraud_review: "fraud",
  human_review: "review",
  automatic: "auto",
};

const moneyFmt = new Map<string, Intl.NumberFormat>();
export function formatMoney(
  amount: number | null | undefined,
  currency: string | null | undefined,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (amount == null) return "—";
  const cur = currency ?? "MAD";
  const intlLocale = locale === "en" ? "en-GB" : locale === "fr" ? "fr-MA" : "ar-MA";
  const key = `${intlLocale}:${cur}`;
  if (!moneyFmt.has(key)) {
    moneyFmt.set(
      key,
      new Intl.NumberFormat(intlLocale, {
        style: "currency",
        currency: cur,
        maximumFractionDigits: 2,
        numberingSystem: "latn",
      }),
    );
  }
  return moneyFmt.get(key)!.format(amount);
}

function getDateFmt(locale: Locale, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(LOCALE_META[locale].intl, { ...opts, numberingSystem: "latn" });
}

/** Date-only values ("2026-11-17") are calendar days: format them in UTC so no timezone shifts the day. */
export function formatDate(iso: string, locale: Locale = DEFAULT_LOCALE): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return getDateFmt(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
      new Date(`${iso}T00:00:00Z`),
    );
  }
  return getDateFmt(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

export function formatDateTime(iso: string, locale: Locale = DEFAULT_LOCALE): string {
  return getDateFmt(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
}

/** Human label for an evidence item: what it is, not how it is stored. */
export function evidenceLabel(ev: Evidence, locale: Locale = DEFAULT_LOCALE): string {
  const m = getMessages(locale);
  if (m.fixedEvidenceLabels[ev.evidence_id]) return m.fixedEvidenceLabels[ev.evidence_id];
  if (ev.source_type === "contract") {
    const title = typeof ev.attributes.title === "string" ? ` · ${ev.attributes.title}` : "";
    return `${ev.attributes.clause_id ?? m.clauseFallback}${title}`;
  }
  for (const [prefix, label] of Object.entries(m.pdfEvidenceLabels)) {
    if (ev.evidence_id.startsWith(prefix)) return label;
  }
  if (ev.source_type === "image") return ev.evidence_id.includes("error") ? m.imageErrorLabel : m.imageDamageLabel;
  if (ev.source_type === "audio") return m.audioLabel;
  return ev.evidence_id;
}

export const SOURCE_GROUPS: { type: Evidence["source_type"]; icon: string }[] = [
  { type: "form", icon: "edit_document" },
  { type: "image", icon: "photo_camera" },
  { type: "pdf", icon: "request_quote" },
  { type: "audio", icon: "mic" },
  { type: "contract", icon: "gavel" },
];

/** The uploaded file an image/pdf evidence item was extracted from. */
export function fileForEvidence(ev: Evidence, files: ClaimFile[]): ClaimFile | undefined {
  const ref = ev.source_ref?.split("#")[0];
  return ref ? files.find((f) => f.stored_name === ref) : undefined;
}

/** Map a citation (evidence id or clause id) to the evidence item it points to. */
export function resolveCitation(citation: string, evidences: Evidence[]): Evidence | undefined {
  return (
    evidences.find((e) => e.evidence_id === citation) ??
    evidences.find((e) => e.source_type === "contract" && e.attributes.clause_id === citation)
  );
}

export const anchorId = (evidenceId: string) => `preuve-${evidenceId}`;

/** Engine signals cite evidence ids for auditors; handlers get the same sentence without them. */
export function readableSignal(text: string, locale: Locale = DEFAULT_LOCALE): string {
  const zones = getMessages(locale).zones;
  const photoPrefix =
    locale === "en" ? "This photo is" : locale === "ar" ? "هذه الصورة" : locale === "ary" ? "هاد التصويرة" : "Cette photo est";
  return text
    .replace(/\bImage ev-image-[a-z0-9-]+/g, photoPrefix)
    .replace(/\(ev-[a-z0-9-]+:\s*/g, "(")
    .replace(/\s*\(ev-[a-z0-9-]+\)/g, "")
    .replace(/\s+dans\s+ev-[a-z0-9-]+/g, "")
    .replace(/\[((?:'[a-z_]+'(?:,\s*)?)+)\]/g, (_m, list: string) =>
      list
        .split(",")
        .map((z) => zones[z.trim().replace(/'/g, "")] ?? z.trim().replace(/'/g, ""))
        .join(", "),
    );
}
