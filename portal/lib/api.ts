import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type {
  AnalyticsData,
  ApiKeyCreated,
  ApiKeyItem,
  AuditEventItem,
  ClaimDetail,
  ClaimSummary,
  EvidenceBundle,
  Me,
  Pack,
  PolicyItem,
  QueueStats,
  WebhookCreated,
  WebhookItem,
} from "./types";

const API = process.env.ARBITRA_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function accessToken(): Promise<string> {
  const session = await auth();
  if (!session?.accessToken || session.error) redirect("/signin");
  return session.accessToken;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await accessToken();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 401) redirect("/signin");
  return res;
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(path, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail ?? body);
    throw new ApiError(res.status, detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  me: () => json<Me>("/v1/me"),
  pack: () => json<Pack>("/v1/pack"),
  stats: () => json<QueueStats>("/v1/claims/stats"),
  claims: (params: Record<string, string | number>) =>
    json<{ items: ClaimSummary[]; total: number; limit: number; offset: number }>(
      `/v1/claims?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`,
    ),
  claim: (id: string) => json<ClaimDetail>(`/v1/claims/${encodeURIComponent(id)}`),
  evidence: (id: string) => json<EvidenceBundle>(`/v1/claims/${encodeURIComponent(id)}/evidence`),
  letter: async (id: string) => {
    const res = await apiFetch(`/v1/claims/${encodeURIComponent(id)}/letter`);
    return res.ok ? res.text() : null;
  },
  review: (id: string, body: { final_decision: string; final_amount: number | null; comment: string }) =>
    json<ClaimDetail>(`/v1/claims/${encodeURIComponent(id)}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  analytics: () => json<AnalyticsData>("/v1/analytics"),
  policies: () => json<PolicyItem[]>("/v1/policies"),
  audit: (limit = 40, offset = 0) =>
    json<{ items: AuditEventItem[]; total: number; limit: number; offset: number }>(
      `/v1/audit?limit=${limit}&offset=${offset}`,
    ),
  keys: () => json<ApiKeyItem[]>("/v1/keys"),
  createKey: (body: { name: string; scopes?: string[] }) =>
    json<ApiKeyCreated>("/v1/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  revokeKey: async (id: string) => {
    const res = await apiFetch(`/v1/keys/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) throw new ApiError(res.status, "Failed to revoke API key");
  },
  webhooks: () => json<WebhookItem[]>("/v1/webhooks"),
  createWebhook: (body: { url: string; events: string[] }) =>
    json<WebhookCreated>("/v1/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  deleteWebhook: async (id: string) => {
    const res = await apiFetch(`/v1/webhooks/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) throw new ApiError(res.status, "Failed to delete webhook");
  },
};
