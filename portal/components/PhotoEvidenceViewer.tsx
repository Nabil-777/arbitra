"use client";

import { useState } from "react";
import type { VisionDetection } from "@/lib/types";

interface Props {
  src: string;
  overlaySrc: string;
  alt: string;
  originalName: string;
  attributes: Record<string, unknown>;
  labels: {
    inspect: string;
    overlayOn: string;
    overlayOff: string;
    close: string;
    openOriginal: string;
    duplicateOf: string;
    zoneLabel: string;
    severityLabel: string;
    modelLabel: string;
    qualityLabel: string;
  };
}

const BOX_COLORS: Record<string, string> = {
  broken_glass: "#e84a2f",
  broken_part: "#dc2626",
  missing_part: "#be185d",
  broken_lamp: "#2d628c",
  dent: "#d97706",
  crack: "#b45309",
  scratch: "#0d9488",
};

function parseDetections(raw: unknown): VisionDetection[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (d): d is VisionDetection =>
      typeof d === "object" &&
      d !== null &&
      typeof (d as VisionDetection).label === "string" &&
      typeof (d as VisionDetection).confidence === "number" &&
      Array.isArray((d as VisionDetection).bbox) &&
      (d as VisionDetection).bbox.length === 4,
  );
}

function parseResolution(raw: unknown): [number, number] | null {
  if (Array.isArray(raw) && raw.length === 2 && typeof raw[0] === "number" && typeof raw[1] === "number") {
    return [raw[0], raw[1]];
  }
  return null;
}

export function PhotoEvidenceViewer({ src, overlaySrc, alt, originalName, attributes, labels }: Props) {
  const [open, setOpen] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [serverOverlayFailed, setServerOverlayFailed] = useState(false);

  const detections = parseDetections(attributes.detections);
  const resolution = parseResolution(attributes.resolution);
  const isYolo = attributes.extraction_mode === "yolo_seg_vehide";
  const zone = typeof attributes.zone === "string" ? attributes.zone : null;
  const severity = typeof attributes.severity === "string" ? attributes.severity : null;
  const duplicate = typeof attributes.duplicate_of_claim_id === "string" ? attributes.duplicate_of_claim_id : null;
  const blurVar = typeof attributes.blur_laplacian_var === "number" ? attributes.blur_laplacian_var : null;
  const useServerOverlay = showOverlay && isYolo && detections.length === 0 && !serverOverlayFailed;

  return (
    <>
      <button
        type="button"
        className="evidence__thumb evidence__thumb-btn"
        onClick={() => setOpen(true)}
        aria-label={`${labels.inspect} ${originalName}`}
      >
        <div className="photo-box">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={useServerOverlay ? overlaySrc : src}
            alt={alt}
            loading="lazy"
            onError={() => {
              if (useServerOverlay) setServerOverlayFailed(true);
            }}
          />
          {showOverlay && detections.length > 0 && resolution && (
            <svg
              className="photo-box__svg"
              viewBox={`0 0 ${resolution[0]} ${resolution[1]}`}
              preserveAspectRatio="xMidYMid slice"
              aria-hidden
            >
              {detections.map((d, i) => {
                const [x1, y1, x2, y2] = d.bbox;
                const color = BOX_COLORS[d.label] ?? "#e84a2f";
                return (
                  <rect
                    key={`${d.label}-${i}`}
                    x={x1}
                    y={y1}
                    width={Math.max(4, x2 - x1)}
                    height={Math.max(4, y2 - y1)}
                    fill={`${color}2e`}
                    stroke={color}
                    strokeWidth={Math.max(3, resolution[0] * 0.008)}
                    rx={6}
                  />
                );
              })}
            </svg>
          )}
        </div>
        {detections.length > 0 && (
          <span className="evidence__yolo-pill md-label-small">
            YOLO · {detections.length}
          </span>
        )}
        <span className="evidence__thumb-badge" aria-hidden>
          <span className="md-icon">zoom_in</span>
        </span>
      </button>

      {open && (
        <div className="md-dialog-scrim" role="dialog" aria-modal="true" aria-label={originalName} onClick={() => setOpen(false)}>
          <div className="md-dialog photo-modal" onClick={(e) => e.stopPropagation()}>
            <header className="photo-modal__head">
              <div>
                <h3 className="md-title-medium" dir="ltr">{originalName}</h3>
                <p className="md-body-small photo-modal__sub">
                  {labels.modelLabel}: {String(attributes.extraction_mode ?? "vision")}
                  {blurVar != null ? ` · ${labels.qualityLabel}: ${Math.round(blurVar)}` : ""}
                </p>
              </div>
              <div className="photo-modal__actions">
                {(detections.length > 0 || (isYolo && !serverOverlayFailed)) && (
                  <button
                    type="button"
                    className={`md-chip md-state${showOverlay ? " md-chip--selected" : ""}`}
                    onClick={() => setShowOverlay((v) => !v)}
                  >
                    <span className="md-icon" aria-hidden>{showOverlay ? "visibility" : "visibility_off"}</span>
                    {showOverlay ? labels.overlayOn : labels.overlayOff}
                  </button>
                )}
                <a className="md-icon-button md-state" href={src} target="_blank" rel="noreferrer" aria-label={labels.openOriginal} title={labels.openOriginal}>
                  <span className="md-icon" aria-hidden>open_in_new</span>
                </a>
                <button type="button" className="md-icon-button md-state" onClick={() => setOpen(false)} aria-label={labels.close}>
                  <span className="md-icon" aria-hidden>close</span>
                </button>
              </div>
            </header>

            <div className="photo-modal__canvas">
              <div className="photo-modal__frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={useServerOverlay ? overlaySrc : src}
                  alt={alt}
                  onError={() => {
                    if (useServerOverlay) setServerOverlayFailed(true);
                  }}
                />
                {showOverlay && detections.length > 0 && resolution && (
                  <svg
                    className="photo-box__svg"
                    viewBox={`0 0 ${resolution[0]} ${resolution[1]}`}
                    preserveAspectRatio="xMidYMid meet"
                  >
                    {detections.map((d, i) => {
                      const [x1, y1, x2, y2] = d.bbox;
                      const color = BOX_COLORS[d.label] ?? "#e84a2f";
                      const tag = `${d.label} ${Math.round(d.confidence * 100)}%`;
                      const fontSize = Math.max(12, Math.round(resolution[1] * 0.028));
                      return (
                        <g key={`${d.label}-${i}`}>
                          <rect
                            x={x1}
                            y={y1}
                            width={Math.max(4, x2 - x1)}
                            height={Math.max(4, y2 - y1)}
                            fill={`${color}33`}
                            stroke={color}
                            strokeWidth={Math.max(2, resolution[0] * 0.004)}
                            rx={4}
                          />
                          <rect
                            x={x1}
                            y={Math.max(0, y1 - fontSize - 8)}
                            width={tag.length * fontSize * 0.62 + 12}
                            height={fontSize + 8}
                            fill="#0e1726e0"
                            stroke={color}
                            strokeWidth={1}
                            rx={4}
                          />
                          <text
                            x={x1 + 6}
                            y={Math.max(fontSize, y1 - 5)}
                            fill="#ffffff"
                            fontSize={fontSize}
                            fontWeight="600"
                            fontFamily="system-ui, sans-serif"
                          >
                            {tag}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>
            </div>

            <footer className="photo-modal__meta">
              {zone && (
                <span className="md-chip md-chip--compact">
                  {labels.zoneLabel}: <strong>{zone}</strong>
                </span>
              )}
              {severity && (
                <span className="md-chip md-chip--compact">
                  {labels.severityLabel}: <strong>{severity}</strong>
                </span>
              )}
              {detections.map((d, i) => (
                <span
                  key={`${d.label}-${i}`}
                  className="md-chip md-chip--compact"
                  style={{ borderColor: BOX_COLORS[d.label] ?? "var(--md-sys-color-primary)" }}
                >
                  {d.label} · {Math.round(d.confidence * 100)}%
                </span>
              ))}
              {duplicate && (
                <span className="route-badge route-badge--fraud md-label-medium">
                  {labels.duplicateOf}: <bdi>{duplicate}</bdi>
                </span>
              )}
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
