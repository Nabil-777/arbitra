"use server";

import { revalidatePath } from "next/cache";
import { ApiError, api } from "@/lib/api";

export interface KeyCreateState {
  ok: boolean;
  error: string | null;
  token: string | null;
}

export interface WebhookCreateState {
  ok: boolean;
  error: string | null;
  secret: string | null;
}

export async function createApiKeyAction(_prev: KeyCreateState, form: FormData): Promise<KeyCreateState> {
  const name = String(form.get("name") ?? "").trim();
  const scopes = form.getAll("scopes").map(String).filter(Boolean);
  if (!name) return { ok: false, error: "Name is required.", token: null };
  try {
    const created = await api.createKey({ name, scopes: scopes.length ? scopes : undefined });
    revalidatePath("/admin");
    return { ok: true, error: null, token: created.token };
  } catch (err) {
    return { ok: false, error: err instanceof ApiError ? err.message : "Failed to create key.", token: null };
  }
}

export async function revokeApiKeyAction(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!id) return;
  await api.revokeKey(id);
  revalidatePath("/admin");
}

export async function createWebhookAction(_prev: WebhookCreateState, form: FormData): Promise<WebhookCreateState> {
  const url = String(form.get("url") ?? "").trim();
  const events = form.getAll("events").map(String).filter(Boolean);
  if (!url || !events.length) return { ok: false, error: "URL and at least one event are required.", secret: null };
  try {
    const created = await api.createWebhook({ url, events });
    revalidatePath("/admin");
    return { ok: true, error: null, secret: created.secret };
  } catch (err) {
    return { ok: false, error: err instanceof ApiError ? err.message : "Failed to create webhook.", secret: null };
  }
}

export async function deleteWebhookAction(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "");
  if (!id) return;
  await api.deleteWebhook(id);
  revalidatePath("/admin");
}
