"use client";

import { useActionState, useEffect, useState } from "react";
import { submitReview, type ReviewState } from "@/app/(portal)/claims/[id]/actions";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { ReviewOut } from "@/lib/types";

interface Props {
  claimId: string;
  canReview: boolean;
  suggestedAmount: number;
  currency: string;
  reviews: ReviewOut[];
}

const INITIAL: ReviewState = { ok: false, message: null };

export function ReviewPanel({ claimId, canReview, suggestedAmount, currency, reviews }: Props) {
  const [state, action, pending] = useActionState(submitReview.bind(null, claimId), INITIAL);
  const [decision, setDecision] = useState<"covered" | "not_covered" | null>(null);
  // React resets the form fields after a successful action; reset the segmented choice with them.
  useEffect(() => {
    if (state.ok) setDecision(null);
  }, [state]);

  return (
    <aside className="review md-card md-card--elevated" aria-labelledby="review-title">
      <h2 id="review-title" className="md-title-medium">
        Votre décision
      </h2>

      {reviews.length > 0 && (
        <ol className="review__history md-list">
          {reviews.map((r) => (
            <li key={r.created_at} className="review__entry">
              <p className="md-label-large">
                {r.final_decision === "covered" ? "Couvert" : "Non couvert"}
                {r.final_decision === "covered" && ` : ${formatMoney(r.final_amount, currency)}`}
              </p>
              <p className="md-body-medium">{r.comment}</p>
              <p className="md-body-small review__meta">
                {r.reviewer}, {formatDateTime(r.created_at)}
              </p>
            </li>
          ))}
        </ol>
      )}

      {!canReview ? (
        <p className="md-body-medium review__note">Votre compte permet de consulter les dossiers, pas de les décider.</p>
      ) : (
        <form action={action} className="review__form" noValidate>
          <div className="md-segmented" role="radiogroup" aria-label="Décision">
            {(["covered", "not_covered"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={decision === value}
                className="md-segmented__option md-state"
                onClick={() => setDecision(value)}
              >
                {decision === value && (
                  <span className="md-icon" aria-hidden>
                    check
                  </span>
                )}
                {value === "covered" ? "Couvert" : "Non couvert"}
              </button>
            ))}
          </div>
          <input type="hidden" name="final_decision" value={decision ?? ""} />

          {decision === "covered" && (
            <label className="md-field">
              <span className="md-body-small md-field__label">Montant à indemniser ({currency})</span>
              <input
                className="md-field__input"
                name="final_amount"
                inputMode="decimal"
                defaultValue={suggestedAmount > 0 ? String(suggestedAmount) : ""}
                aria-invalid={Boolean(state.fieldErrors?.final_amount)}
                aria-describedby="amount-help"
              />
              <span
                id="amount-help"
                className={`md-body-small md-field__support${state.fieldErrors?.final_amount ? " md-field__support--error" : ""}`}
              >
                {state.fieldErrors?.final_amount ?? "Pré-rempli avec le montant proposé, franchise déduite."}
              </span>
            </label>
          )}

          <label className="md-field">
            <span className="md-body-small md-field__label">Motif</span>
            <textarea
              className="md-field__input"
              name="comment"
              rows={4}
              aria-invalid={Boolean(state.fieldErrors?.comment)}
              aria-describedby="comment-help"
            />
            <span
              id="comment-help"
              className={`md-body-small md-field__support${state.fieldErrors?.comment ? " md-field__support--error" : ""}`}
            >
              {state.fieldErrors?.comment ?? "Visible dans l'historique du dossier."}
            </span>
          </label>

          <button className="md-button md-button--filled md-state" type="submit" disabled={!decision || pending}>
            {pending ? "Enregistrement…" : "Enregistrer la décision"}
          </button>
          {state.message && (
            <p role="status" className={`md-body-medium ${state.ok ? "review__ok" : "review__error"}`}>
              {state.message}
            </p>
          )}
        </form>
      )}
    </aside>
  );
}
