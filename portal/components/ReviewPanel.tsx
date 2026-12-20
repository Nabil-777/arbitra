"use client";

import { useActionState, useEffect, useState } from "react";
import { submitReview, type ReviewState } from "@/app/(portal)/claims/[id]/actions";
import { formatDateTime, formatMoney } from "@/lib/format";
import { getMessages, type Locale } from "@/lib/i18n";
import type { ReviewOut } from "@/lib/types";

interface Props {
  claimId: string;
  canReview: boolean;
  suggestedAmount: number;
  currency: string;
  reviews: ReviewOut[];
  locale: Locale;
}

const INITIAL: ReviewState = { ok: false, message: null };
const MAX_COMMENT = 4000;

export function ReviewPanel({ claimId, canReview, suggestedAmount, currency, reviews, locale }: Props) {
  const m = getMessages(locale).review;
  const [state, action, pending] = useActionState(submitReview.bind(null, claimId), INITIAL);
  const [decision, setDecision] = useState<"covered" | "not_covered" | null>(null);
  const [amount, setAmount] = useState(suggestedAmount > 0 ? String(suggestedAmount) : "");
  const [comment, setComment] = useState("");
  const [shownState, setShownState] = useState<ReviewState>(INITIAL);

  useEffect(() => {
    setShownState(state);
    if (state.ok) {
      setDecision(null);
      setAmount(suggestedAmount > 0 ? String(suggestedAmount) : "");
      setComment("");
    }
  }, [state, suggestedAmount]);

  // Clear stale server-rendered validation errors if the user switches UI language.
  useEffect(() => {
    setShownState(INITIAL);
  }, [locale]);

  const showResetChip =
    decision === "covered" && suggestedAmount > 0 && amount.trim() !== String(suggestedAmount);

  return (
    <aside className="review md-card md-card--elevated" aria-labelledby="review-title">
      <div className="review__head">
        <h2 id="review-title" className="md-title-medium review__head-title">
          <span className="md-icon" aria-hidden>
            gavel
          </span>
          {m.title}
        </h2>
        {reviews.length > 0 && (
          <span className="md-label-medium queue__count">{m.decisionCount(reviews.length)}</span>
        )}
      </div>

      {reviews.length > 0 && (
        <ol className="review__history md-list" aria-label={m.historyAria}>
          {reviews.map((r) => (
            <li key={r.created_at} className="review__entry">
              <div className="review__entry-top">
                <span className={`review__decision-pill review__decision-pill--${r.final_decision}`}>
                  {r.final_decision === "covered" ? m.covered : m.notCovered}
                </span>
                {r.final_decision === "covered" && (
                  <span className="md-title-small num">{formatMoney(r.final_amount, currency, locale)}</span>
                )}
              </div>
              <p className="md-body-medium">{r.comment}</p>
              <p className="md-body-small review__meta">
                {r.reviewer} · {formatDateTime(r.created_at, locale)}
              </p>
            </li>
          ))}
        </ol>
      )}

      {!canReview ? (
        <div className="md-banner md-banner--info md-body-medium" role="note">
          <span className="md-icon" aria-hidden>
            info
          </span>
          <span>{m.readOnly}</span>
        </div>
      ) : (
        <form action={action} className="review__form" noValidate>
          <div>
            <span className="md-label-medium review__section-label">{m.outcomeLabel}</span>
            <div className="md-segmented" role="radiogroup" aria-label={m.decisionAria}>
              {(["covered", "not_covered"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  data-tone={value}
                  aria-checked={decision === value}
                  className="md-segmented__option md-state"
                  onClick={() => setDecision(value)}
                >
                  {decision === value && (
                    <span className="md-icon" aria-hidden>
                      check
                    </span>
                  )}
                  {value === "covered" ? m.covered : m.notCovered}
                </button>
              ))}
            </div>
            <input type="hidden" name="final_decision" value={decision ?? ""} />
          </div>

          {decision === "covered" && (
            <div className="md-field">
              <div className="md-field__control">
                <input
                  id="review-amount"
                  className="md-field__input md-field__input--with-suffix"
                  name="final_amount"
                  inputMode="decimal"
                  placeholder=" "
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  aria-invalid={Boolean(shownState.fieldErrors?.final_amount)}
                  aria-describedby="amount-help"
                />
                <label htmlFor="review-amount" className="md-field__label">
                  {m.amountLabel}
                </label>
                <span className="md-field__suffix" aria-hidden>
                  {currency}
                </span>
              </div>
              <div className="md-field__footer">
                <span
                  id="amount-help"
                  className={`md-body-small md-field__support${shownState.fieldErrors?.final_amount ? " md-field__support--error" : ""}`}
                >
                  {shownState.fieldErrors?.final_amount && (
                    <span className="md-icon" aria-hidden>
                      error
                    </span>
                  )}
                  {shownState.fieldErrors?.final_amount ?? m.amountHelp}
                </span>
              </div>
              {showResetChip && (
                <div className="review__amount-tools">
                  <button
                    type="button"
                    className="md-chip md-chip--compact md-state"
                    onClick={() => setAmount(String(suggestedAmount))}
                  >
                    {m.resetAmountChip(formatMoney(suggestedAmount, currency, locale))}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="md-field">
            <div className="md-field__control">
              <textarea
                id="review-comment"
                className="md-field__input"
                name="comment"
                rows={4}
                maxLength={MAX_COMMENT}
                placeholder=" "
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                aria-invalid={Boolean(shownState.fieldErrors?.comment)}
                aria-describedby="comment-help"
              />
              <label htmlFor="review-comment" className="md-field__label">
                {m.reasonLabel}
              </label>
            </div>
            <div className="md-field__footer">
              <span
                id="comment-help"
                className={`md-body-small md-field__support${shownState.fieldErrors?.comment ? " md-field__support--error" : ""}`}
              >
                {shownState.fieldErrors?.comment && (
                  <span className="md-icon" aria-hidden>
                    error
                  </span>
                )}
                {shownState.fieldErrors?.comment ?? m.reasonHelp}
              </span>
              <span className="md-body-small md-field__counter">
                {comment.length}/{MAX_COMMENT}
              </span>
            </div>
          </div>

          <button
            className="md-button md-button--filled md-button--lg md-button--full md-state"
            type="submit"
            disabled={!decision || pending}
          >
            <span className="md-icon" aria-hidden>
              {pending ? "timeline" : "task_alt"}
            </span>
            {pending ? m.submitting : m.submit}
          </button>

          {shownState.message && (
            <div
              role="status"
              className={`md-banner md-body-medium ${shownState.ok ? "md-banner--ok" : "md-banner--error"}`}
            >
              <span className="md-icon" aria-hidden>
                {shownState.ok ? "task_alt" : "error"}
              </span>
              <span>{shownState.message}</span>
            </div>
          )}
        </form>
      )}
    </aside>
  );
}
