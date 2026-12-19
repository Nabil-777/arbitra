"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { formatMoney } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { getSaasMessages } from "@/lib/i18n-saas";
import type { PolicyItem } from "@/lib/types";

interface Props {
  policies: PolicyItem[];
  currency: string;
  insurerPrefix: string;
  locale: Locale;
}

const INCIDENT_TYPES = [
  "Collision",
  "Bris de glace",
  "Vol",
  "Incendie",
  "Catastrophe naturelle",
  "Panne mécanique",
];

function defaultRef(prefix: string): string {
  const num = Math.floor(1000 + Math.random() * 8999);
  return `${prefix.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "CLM"}-26-${num}`;
}

export function NewClaimForm({ policies, currency, insurerPrefix, locale }: Props) {
  const router = useRouter();
  const sm = getSaasMessages(locale).submit;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [externalRef, setExternalRef] = useState(() => defaultRef(insurerPrefix));
  const [policyId, setPolicyId] = useState(policies[0]?.policy_id ?? "");
  const [incidentDate, setIncidentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [incidentType, setIncidentType] = useState("Collision");
  const [estimatedAmount, setEstimatedAmount] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "uploading" | "analyzing">("idle");
  const [stageIndex, setStageIndex] = useState(0);

  const selectedPolicy = policies.find((p) => p.policy_id === policyId);

  function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    setFiles((prev) => {
      const merged = [...prev];
      for (const f of Array.from(incoming)) {
        if (merged.length < 10 && !merged.some((x) => x.name === f.name && x.size === f.size)) {
          merged.push(f);
        }
      }
      return merged;
    });
  }

  function fillSample() {
    setExternalRef(defaultRef(insurerPrefix));
    if (policies[0]) setPolicyId(policies[0].policy_id);
    setIncidentDate("2026-11-18");
    setIncidentType("Collision");
    setEstimatedAmount("12500");
    setDescription("Collision pare-chocs avant gauche sur parking, choc modéré constaté.");
    setError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!externalRef.trim() || !policyId.trim() || !incidentDate) {
      setError(sm.errRequired);
      return;
    }

    const payload: Record<string, unknown> = {
      external_ref: externalRef.trim(),
      policy_id: policyId.trim(),
      incident: {
        date: incidentDate,
        type: incidentType,
        description: description.trim(),
      },
    };
    const parsedAmt = Number(estimatedAmount.replace(/\s/g, "").replace(",", "."));
    if (estimatedAmount.trim() && Number.isFinite(parsedAmt) && parsedAmt > 0) {
      payload.estimated_amount = parsedAmt;
    }

    const fd = new FormData();
    fd.append("claim", JSON.stringify(payload));
    for (const f of files) fd.append("files", f, f.name);

    setPhase("uploading");
    setStageIndex(0);
    try {
      const res = await fetch("/api/claims", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail ?? data);
        setError(`${sm.errFailed} ${detail}`);
        setPhase("idle");
        return;
      }

      const claimId: string = data.id;
      setPhase("analyzing");
      setStageIndex(1);

      for (let attempt = 0; attempt < 40; attempt++) {
        await new Promise((r) => setTimeout(r, 450));
        setStageIndex(Math.min(3, 1 + Math.floor(attempt / 2)));
        const poll = await fetch(`/api/claims/${claimId}/status`, { cache: "no-store" });
        if (poll.ok) {
          const current = await poll.json();
          if (current.status === "decided" || current.status === "reviewed" || current.status === "failed") {
            router.push(`/claims/${claimId}`);
            router.refresh();
            return;
          }
        }
      }
      router.push(`/claims/${claimId}`);
    } catch {
      setError(`${sm.errFailed} network error`);
      setPhase("idle");
    }
  }

  if (phase === "analyzing") {
    return (
      <section className="md-card md-card--elevated submit-progress" aria-live="polite">
        <div className="submit-progress__head">
          <span className="submit-progress__icon" aria-hidden>
            <span className="md-icon">auto_awesome</span>
          </span>
          <div>
            <h2 className="md-title-large">{sm.analyzingTitle}</h2>
            <p className="md-body-medium claim__sub">{sm.analyzingSubtitle}</p>
          </div>
        </div>
        <div className="md-linear-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={(stageIndex + 1) * 25}>
          <span className="md-linear-progress__track">
            <span className="md-linear-progress__bar" style={{ width: `${(stageIndex + 1) * 25}%` }} />
          </span>
        </div>
        <ol className="submit-steps">
          {sm.steps.map((label, idx) => (
            <li key={label} className={`submit-steps__item${idx <= stageIndex ? " submit-steps__item--active" : ""}`}>
              <span className="md-icon" aria-hidden>{idx < stageIndex ? "check_circle" : "timeline"}</span>
              <span className="md-body-medium">{label}</span>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <form onSubmit={onSubmit} className="md-card md-card--elevated submit-card" noValidate>
      <div className="submit-card__toolbar">
        <button type="button" className="md-chip md-state" onClick={fillSample}>
          <span className="md-icon" aria-hidden>auto_awesome</span>
          {sm.samplePreset}
        </button>
      </div>

      <div className="submit-grid">
        <div className="md-field">
          <div className="md-field__control">
            <input
              id="claim-ref"
              className="md-field__input"
              value={externalRef}
              onChange={(e) => setExternalRef(e.target.value)}
              placeholder=" "
              dir="ltr"
              required
            />
            <label htmlFor="claim-ref" className="md-field__label">{sm.refLabel}</label>
          </div>
          <div className="md-field__footer">
            <span className="md-body-small md-field__support">{sm.refHelp}</span>
          </div>
        </div>

        <div className="md-field">
          <div className="md-field__control">
            {policies.length > 0 ? (
              <select
                id="claim-policy"
                className="md-field__input"
                value={policyId}
                onChange={(e) => setPolicyId(e.target.value)}
              >
                {policies.map((p) => (
                  <option key={p.policy_id} value={p.policy_id}>
                    {p.policy_id} ({p.coverage.join(", ")})
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="claim-policy"
                className="md-field__input"
                value={policyId}
                onChange={(e) => setPolicyId(e.target.value)}
                placeholder=" "
                dir="ltr"
                required
              />
            )}
            <label htmlFor="claim-policy" className="md-field__label md-field__label--pinned">{sm.policyLabel}</label>
          </div>
          <div className="md-field__footer">
            <span className="md-body-small md-field__support">
              {selectedPolicy
                ? `${selectedPolicy.effective_from} → ${selectedPolicy.effective_to} · ${formatMoney(selectedPolicy.deductible, currency, locale)}`
                : sm.policyHelp}
            </span>
          </div>
        </div>

        <div className="md-field">
          <div className="md-field__control">
            <input
              id="claim-date"
              type="date"
              className="md-field__input"
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              required
            />
            <label htmlFor="claim-date" className="md-field__label md-field__label--pinned">{sm.dateLabel}</label>
          </div>
        </div>

        <div className="md-field">
          <div className="md-field__control">
            <select
              id="claim-type"
              className="md-field__input"
              value={incidentType}
              onChange={(e) => setIncidentType(e.target.value)}
            >
              {INCIDENT_TYPES.map((t) => (
                <option key={t} value={t}>{sm.types[t] ?? t}</option>
              ))}
            </select>
            <label htmlFor="claim-type" className="md-field__label md-field__label--pinned">{sm.typeLabel}</label>
          </div>
        </div>

        <div className="md-field">
          <div className="md-field__control">
            <input
              id="claim-amount"
              className="md-field__input md-field__input--with-suffix"
              inputMode="decimal"
              value={estimatedAmount}
              onChange={(e) => setEstimatedAmount(e.target.value)}
              placeholder=" "
            />
            <label htmlFor="claim-amount" className="md-field__label">{sm.amountLabel}</label>
            <span className="md-field__suffix" aria-hidden>{currency}</span>
          </div>
          <div className="md-field__footer">
            <span className="md-body-small md-field__support">{sm.amountHelp}</span>
          </div>
        </div>
      </div>

      <div className="md-field">
        <div className="md-field__control">
          <textarea
            id="claim-desc"
            className="md-field__input"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder=" "
          />
          <label htmlFor="claim-desc" className="md-field__label">{sm.descLabel}</label>
        </div>
        <div className="md-field__footer">
          <span className="md-body-small md-field__support">{sm.descHelp}</span>
        </div>
      </div>

      <div className="dropzone-wrap">
        <span className="md-label-medium review__section-label">{sm.filesLabel}</span>
        <div
          className={`dropzone${dragging ? " dropzone--active" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          <span className="md-icon dropzone__icon" aria-hidden>upload_file</span>
          <p className="md-body-medium">{sm.filesHint}</p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.pdf,.wav,.mp3,.m4a,.ogg"
            style={{ display: "none" }}
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>
        {files.length > 0 && (
          <div className="dropzone__files">
            <span className="md-label-medium queue__count">{sm.filesSelected(files.length)}</span>
            <ul className="dropzone__list">
              {files.map((f, idx) => (
                <li key={`${f.name}-${idx}`} className="md-chip">
                  <span className="md-icon" aria-hidden>{f.name.toLowerCase().endsWith(".pdf") ? "request_quote" : "photo_camera"}</span>
                  <span dir="ltr">{f.name}</span>
                  <button
                    type="button"
                    className="dropzone__rm"
                    aria-label={`${sm.removeFile} ${f.name}`}
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <span className="md-icon" aria-hidden>close</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="md-banner md-banner--error md-body-medium">
          <span className="md-icon" aria-hidden>error</span>
          <span>{error}</span>
        </div>
      )}

      <div className="submit-card__actions">
        <button
          type="submit"
          className="md-button md-button--filled md-button--lg md-state"
          disabled={phase !== "idle"}
        >
          <span className="md-icon" aria-hidden>auto_awesome</span>
          {phase === "uploading" ? sm.submittingBtn : sm.submitBtn}
        </button>
      </div>
    </form>
  );
}
