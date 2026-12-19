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

export interface Pack {
  insurer_id: string;
  name: string;
  currency: string;
  clauses: Record<string, string>;
  exclusions: Record<string, string>;
  thresholds: { fraud_review: number; ambiguity: number; severity_moderate: number; severity_severe: number };
}
