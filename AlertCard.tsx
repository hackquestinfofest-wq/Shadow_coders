import { useState } from "react";
import type { GoaCommunityAlert } from "../types/awareness";

interface AlertCardProps {
  alert: GoaCommunityAlert;
  t: (key: string, fallback?: string) => string;
}

export function AlertCard({ alert, t }: AlertCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="bg-background border border-border rounded-[12px] p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className="px-2.5 py-1 rounded-[6px] bg-warning-light border border-border font-semibold text-on-warning">
          {t("alerts.demoBanner")}
        </span>
        <span className="text-secondary-text tabular-nums">{alert.publishedAt}</span>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-accent">
          <span>{alert.category}</span>
          <span aria-hidden="true">·</span>
          <span>Location: {alert.affectedLocation}</span>
        </div>
        <h4 className="text-[17px] font-semibold text-on-surface">{alert.scamName}</h4>
        <p className="text-[13px] leading-[20px] text-secondary-text">{alert.shortDescription}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
        <span className="text-[12px] text-secondary-text">Source: {alert.source}</span>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="text-[13px] font-medium text-accent hover:underline cursor-pointer"
        >
          {expanded ? "Hide Alert Details" : "View Alert Details"}
        </button>
      </div>

      {expanded && (
        <div className="p-4 rounded-[10px] bg-surface border border-border flex flex-col gap-3">
          <div>
            <h5 className="text-[13px] font-semibold text-on-surface mb-1">Warning Signs</h5>
            <ul className="list-disc pl-5 space-y-1 text-[13px] text-secondary-text">
              {alert.warningSigns.map((sign) => (
                <li key={sign}>{sign}</li>
              ))}
            </ul>
          </div>
          <div>
            <h5 className="text-[13px] font-semibold text-on-surface mb-1">Safety Precautions</h5>
            <ul className="list-disc pl-5 space-y-1 text-[13px] text-on-surface">
              {alert.safetyPrecautions.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </article>
  );
}
