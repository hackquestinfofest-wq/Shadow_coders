import { useEffect, useState } from "react";
import type { GuardianMember } from "../types/awareness";
import { maskIdentifierForGuardian } from "../utils/upiParser";

interface CoolingOffDialogProps {
  isOpen: boolean;
  t: (key: string, fallback?: string) => string;
  userDisplayName: string;
  members: GuardianMember[];
  pendingContext: {
    category: string;
    requestedAmountInr: number | null;
    identifier: string;
    warningReason: string;
  } | null;
  onDismiss: () => void;
  onConfirmSend: (guardianId: string) => void;
  onOpenEmergency: () => void;
}

export function CoolingOffDialog({
  isOpen,
  t,
  userDisplayName,
  members,
  pendingContext,
  onDismiss,
  onConfirmSend,
  onOpenEmergency,
}: CoolingOffDialogProps) {
  const [secondsLeft, setSecondsLeft] = useState(10);
  const [selectedGuardianId, setSelectedGuardianId] = useState(
    members.find((m) => m.status === "linked")?.id || members[0]?.id || ""
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedGuardianId(
      members.find((m) => m.status === "linked")?.id || members[0]?.id || ""
    );
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setSecondsLeft(10);

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen || !pendingContext) return null;

  const masked = maskIdentifierForGuardian(pendingContext.identifier);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cooling-off-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="bg-surface border border-border rounded-[16px] max-w-lg w-full p-6 flex flex-col gap-4 shadow-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-warning text-[24px]" aria-hidden="true">
              hourglass_top
            </span>
            <h3 id="cooling-off-title" className="text-[18px] font-semibold text-on-surface">
              {t("guardian.coolingTitle")}
            </h3>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss cooling-off dialog"
            className="text-secondary-text hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <p className="text-[13px] text-secondary-text">{t("guardian.coolingDesc")}</p>

        <div className="p-3.5 rounded-[10px] bg-warning-light border border-warning flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-on-surface">
            Optional safety pause timer
          </span>
          <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
            {secondsLeft > 0 ? `${secondsLeft}s` : "Pause complete"}
          </span>
        </div>

        {/* Review exact information shared */}
        <div className="p-4 rounded-[12px] bg-background border border-border flex flex-col gap-2 text-[13px]">
          <span className="text-[12px] font-semibold text-on-surface">
            Information shared in simulated guardian alert (no private complaints or evidence):
          </span>
          <div>
            <span className="text-secondary-text">User: </span>
            <strong className="text-on-surface">{userDisplayName}</strong>
          </div>
          <div>
            <span className="text-secondary-text">Category: </span>
            <strong className="text-on-surface">{pendingContext.category}</strong>
          </div>
          <div>
            <span className="text-secondary-text">Amount: </span>
            <strong className="font-mono text-on-surface">
              {pendingContext.requestedAmountInr !== null
                ? `₹${pendingContext.requestedAmountInr.toLocaleString("en-IN")}`
                : "Not specified"}
            </strong>
          </div>
          <div>
            <span className="text-secondary-text">Masked recipient: </span>
            <strong className="font-mono text-on-surface">{masked}</strong>
          </div>
          <div>
            <span className="text-secondary-text">Warning reason: </span>
            <span className="text-on-surface">{pendingContext.warningReason}</span>
          </div>
        </div>

        {members.length > 0 && (
          <div className="flex flex-col gap-1">
            <label htmlFor="cooling-guardian-select" className="text-[12px] font-medium text-on-surface">
              Select Mock Guardian
            </label>
            <select
              id="cooling-guardian-select"
              value={selectedGuardianId}
              onChange={(e) => setSelectedGuardianId(e.target.value)}
              className="px-3 py-2 rounded-[8px] border border-border bg-background text-[13px] text-on-surface"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} ({m.status === "linked" ? "Linked" : "Pending"})
                </option>
              ))}
            </select>
          </div>
        )}

        <p className="text-[11px] text-secondary-text">
          {t("guardian.cannotBlockDisclaimer")}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          <button
            type="button"
            onClick={onOpenEmergency}
            className="text-[12px] font-semibold text-error hover:underline cursor-pointer"
          >
            {t("brand.emergencyBannerBtn")}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDismiss}
              className="px-4 py-2 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle cursor-pointer"
            >
              {t("guardian.coolingDismiss")}
            </button>
            <button
              type="button"
              onClick={() => onConfirmSend(selectedGuardianId)}
              className="px-4 py-2 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium hover:opacity-90 cursor-pointer"
            >
              {t("guardian.coolingProceed")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
