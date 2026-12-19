export type Route = "automatic" | "human_review" | "fraud_review";
export type Decision = "covered" | "not_covered" | "undetermined";
export type Status = "queued" | "processing" | "decided" | "failed" | "reviewed";

export interface ClaimSummary {
  id: string;
  external_ref: string;
  status: Status;
  decision: Decision | null;
  route: Route | null;
  fraud_score: number | null;
  eligible_amount: number | null;
  currency: string | null;
  created_at: string;
  decided_at: string | null;
}

export interface ClaimFile {
  id: string;
  original_name: string;
  stored_name: string;
  content_type: string | null;
  size_bytes: number;
  sha256: string;
}

export interface DecisionOut {
  decision: Decision;
  route: Route;
  fraud_risk: string;
  fraud_score: number;
  fraud_signals: string[];
  eligible_amount: number;
  currency: string;
  clause_citations: string[];
  citations: string[];
  confidence: number;
  needs_human_review: boolean;
  explanation: string;
}

export interface ReviewOut {
  reviewer: string;
  final_decision: "covered" | "not_covered";
  final_amount: number | null;
  comment: string;
  created_at: string;
}

export interface ClaimDetail extends ClaimSummary {
  policy_id: string;
  files: ClaimFile[];
  result: DecisionOut | null;
  reviews: ReviewOut[];
  error: string | null;
}

export interface Evidence {
  evidence_id: string;
  source_type: "form" | "image" | "pdf" | "audio" | "contract";
  source_ref: string | null;
  claim: string;
  confidence: number;
  attributes: Record<string, unknown>;
}

export interface TraceStep {
  step_name: string;
  duration_ms: number;
  status: "ok" | "degraded" | "error";
  error_states: string[];
  notes: string[];
}

export interface EvidenceBundle {
  evidence_store: {
    claim_id: string;
    insurer_id: string;
    currency: string;
    evidences: Evidence[];
    fraud: { score: number; signals: string[] };
    consistency: { status: "consistent" | "ambiguous" | "inconsistent"; issues: string[] };
  };
  trace: TraceStep[];
}

export interface QueueStats {
  fraud_review: number;
  human_review: number;
  automatic: number;
  reviewed: number;
  in_progress: number;
  failed: number;
}

export interface Me {
  tenant_id: string;
  tenant_name: string;
  kind: "api_key" | "user";
  name: string;
  display_name: string | null;
  scopes: string[];
}

export interface RegulatoryRule {
  article: string;
  topic: string;
  summary: string;
  enforcement?: string;
}

export interface RegulatoryText {
  code: string;
  title: string;
  authority?: string;
  rules: RegulatoryRule[];
}

export interface RegulatoryFramework {
  id: string;
  country: string;
  name: string;
  texts: RegulatoryText[];
}

export interface Pack {
  insurer_id: string;
  name: string;
  country?: string;
  currency: string;
  coverage_labels?: Record<string, string>;
  clauses: Record<string, string>;
  exclusions: Record<string, string>;
  required_documents?: Record<string, string[]>;
  thresholds: { fraud_review: number; ambiguity: number; severity_moderate: number; severity_severe: number };
  regulatory?: RegulatoryFramework | null;
}

export interface PolicyItem {
  policy_id: string;
  product: string;
  effective_from: string;
  effective_to: string;
  coverage: string[];
  deductible: number;
}

export interface VisionDetection {
  label: string;
  confidence: number;
  bbox: [number, number, number, number];
}

export interface ModelMetrics {
  model: string;
  dataset: string;
  train_images: number;
  val_images: number;
  box_mAP50: number;
  mask_mAP50: number;
  precision: number;
  recall: number;
  measured_cpu_latency_mean_ms: number;
  measured_cpu_latency_p95_ms: number;
  weights_size_mb: number;
  per_class_box_ap50: Record<string, number>;
}

export interface AnalyticsData {
  total_claims: number;
  decided_claims: number;
  reviewed_claims: number;
  in_progress_claims: number;
  failed_claims: number;
  routes: { automatic: number; human_review: number; fraud_review: number };
  decisions: { covered: number; not_covered: number; undetermined: number };
  automation_rate: number;
  fraud_flag_rate: number;
  avg_fraud_score: number | null;
  avg_duration_ms: number | null;
  total_eligible_amount: number;
  total_approved_amount: number;
  currency: string;
  human_agreement_rate: number | null;
  overrides_count: number;
  step_latencies: Record<string, number>;
  model_metrics: ModelMetrics | null;
  regulatory: RegulatoryFramework | null;
}

export interface AuditEventItem {
  id: number;
  actor: string;
  action: string;
  claim_id: string | null;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

export interface ApiKeyCreated extends ApiKeyItem {
  token: string;
}

export interface WebhookItem {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  last_status: number | null;
  last_triggered_at: string | null;
  created_at: string;
}

export interface WebhookCreated extends WebhookItem {
  secret: string;
}
