"use server";

import { revalidatePath } from "next/cache";
import { ApiError, api } from "@/lib/api";
import { getMessages } from "@/lib/i18n";
import { getLocale } from "@/lib/locale.server";

export interface ReviewState {
  ok: boolean;
  message: string | null;
  fieldErrors?: { final_amount?: string; comment?: string };
}

export async function submitReview(claimId: string, _prev: ReviewState, form: FormData): Promise<ReviewState> {
  const m = getMessages(await getLocale()).review;
  const decision = form.get("final_decision");
  const comment = String(form.get("comment") ?? "").trim();
  const rawAmount = String(form.get("final_amount") ?? "").replace(/\s/g, "").replace(",", ".");
  const fieldErrors: ReviewState["fieldErrors"] = {};

  if (decision !== "covered" && decision !== "not_covered") {
    return { ok: false, message: m.errChooseDecision };
  }
  let amount: number | null = null;
  if (decision === "covered") {
    amount = Number(rawAmount);
    if (!rawAmount || !Number.isFinite(amount) || amount < 0) fieldErrors.final_amount = m.errAmountRequired;
  }
  if (comment.length < 3) fieldErrors.comment = m.errReasonShort;
  if (Object.keys(fieldErrors).length) return { ok: false, message: null, fieldErrors };

  try {
    await api.review(claimId, { final_decision: decision, final_amount: amount, comment });
  } catch (err) {
    const msg = err instanceof ApiError ? err.message : m.errGeneric;
    return { ok: false, message: `${m.errNotSavedPrefix} ${msg}` };
  }
  revalidatePath(`/claims/${claimId}`);
  revalidatePath("/queues/[queue]", "page");
  return { ok: true, message: m.savedOk };
}
