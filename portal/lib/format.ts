import type { ClaimFile, Decision, Evidence, Route } from "./types";

export const QUEUES = {
  fraud_review: { label: "Fraude à examiner", short: "Fraude", icon: "gpp_maybe", params: { status: "decided", route: "fraud_review" } },
  human_review: { label: "Revue humaine", short: "Revue", icon: "person_search", params: { status: "decided", route: "human_review" } },
  automatic: { label: "Décidés automatiquement", short: "Auto", icon: "bolt", params: { status: "decided", route: "automatic" } },
  reviewed: { label: "Traités", short: "Traités", icon: "task_alt", params: { status: "reviewed" } },
} as const;
export type QueueKey = keyof typeof QUEUES;

export const ROUTE_LABEL: Record<Route, string> = {
  fraud_review: "Revue fraude",
  human_review: "Revue humaine",
  automatic: "Automatique",
};

/** M3 custom-color family carrying each route's meaning. */
export const ROUTE_TONE: Record<Route, "fraud" | "review" | "auto"> = {
  fraud_review: "fraud",
  human_review: "review",
  automatic: "auto",
};

export const DECISION_LABEL: Record<Decision, string> = {
  covered: "Couvert",
  not_covered: "Non couvert",
  undetermined: "À décider",
};

const money = new Map<string, Intl.NumberFormat>();
export function formatMoney(amount: number | null | undefined, currency: string | null | undefined): string {
  if (amount == null) return "—";
  const cur = currency ?? "MAD";
  if (!money.has(cur)) {
    money.set(cur, new Intl.NumberFormat("fr-MA", { style: "currency", currency: cur, maximumFractionDigits: 2 }));
  }
  return money.get(cur)!.format(amount);
}

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const dateOnlyFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** Date-only values ("2026-11-17") are calendar days: format them in UTC so no timezone shifts the day. */
export const formatDate = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso) ? dateOnlyFmt.format(new Date(`${iso}T00:00:00Z`)) : dateFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));

const FIXED_LABELS: Record<string, string> = {
  "ev-form-incident-date": "Date du sinistre déclarée",
  "ev-form-incident-type": "Nature du sinistre",
  "ev-form-estimated-amount": "Montant déclaré",
  "ev-form-missing-attachments": "Pièces manquantes",
  "ev-policy-coverage": "Garanties de la police",
  "ev-policy-not-found": "Police introuvable",
};
const PDF_LABELS: [string, string][] = [
  ["ev-pdf-estimate-amount", "Montant du devis"],
  ["ev-pdf-estimate-date", "Date du devis"],
  ["ev-pdf-repair-zone", "Zone réparée selon le devis"],
  ["ev-pdf-error", "Devis inexploitable"],
];

/** Human label for an evidence item: what it is, not how it is stored. */
export function evidenceLabel(ev: Evidence): string {
  if (FIXED_LABELS[ev.evidence_id]) return FIXED_LABELS[ev.evidence_id];
  if (ev.source_type === "contract") {
    const title = typeof ev.attributes.title === "string" ? ` · ${ev.attributes.title}` : "";
    return `${ev.attributes.clause_id ?? "Clause"}${title}`;
  }
  for (const [prefix, label] of PDF_LABELS) if (ev.evidence_id.startsWith(prefix)) return label;
  if (ev.source_type === "image") return ev.evidence_id.includes("error") ? "Photo inexploitable" : "Photo du dommage";
  if (ev.source_type === "audio") return "Enregistrement de la déclaration";
  return ev.evidence_id;
}

export const SOURCE_GROUPS: { type: Evidence["source_type"]; label: string; icon: string }[] = [
  { type: "form", label: "Déclaration", icon: "edit_document" },
  { type: "image", label: "Photos", icon: "photo_camera" },
  { type: "pdf", label: "Devis", icon: "request_quote" },
  { type: "audio", label: "Audio", icon: "mic" },
  { type: "contract", label: "Contrat", icon: "gavel" },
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

export const STEP_LABEL: Record<string, string> = {
  intake: "Réception du dossier",
  form_agent: "Lecture de la déclaration",
  policy_loader: "Chargement de la police",
  image_agent: "Analyse des photos",
  document_agent: "Lecture du devis",
  audio_agent: "Analyse audio",
  contract_rag: "Recherche des clauses",
  consistency: "Contrôle de cohérence",
  fraud: "Score de fraude",
  arbiter: "Décision",
};

const ZONE_LABEL: Record<string, string> = {
  front_bumper: "pare-chocs avant",
  front_left: "avant gauche",
  front_right: "avant droit",
  rear: "arrière",
  windshield: "pare-brise",
  engine: "moteur",
  multi_zone: "plusieurs zones",
  unknown: "zone inconnue",
};

/** Engine signals cite evidence ids for auditors; handlers get the same sentence without them. */
export function readableSignal(text: string): string {
  return text
    .replace(/\bImage ev-image-[a-z0-9-]+/g, "Cette photo est")
    .replace(/\(ev-[a-z0-9-]+:\s*/g, "(")
    .replace(/\s*\(ev-[a-z0-9-]+\)/g, "")
    .replace(/\s+dans\s+ev-[a-z0-9-]+/g, "")
    .replace(/\[((?:'[a-z_]+'(?:,\s*)?)+)\]/g, (_m, list: string) =>
      list
        .split(",")
        .map((z) => ZONE_LABEL[z.trim().replace(/'/g, "")] ?? z.trim().replace(/'/g, ""))
        .join(", "),
    );
}
