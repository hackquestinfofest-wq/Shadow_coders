import type { GuardianAssistanceRequest, GuardianResponseChoice } from "../types/awareness";

interface GuardianAlertProps {
  request: GuardianAssistanceRequest;
}

const RESPONSE_LABELS: Record<
  GuardianResponseChoice,
  { text: string; badgeClass: string; icon: string }
> = {
  pending: {
    text: "Pending Guardian Review",
    badgeClass: "bg-warning-light text-on-warning border-warning",
    icon: "schedule",
  },
  recommend_stop: {
    text: "Guardian Advised: Recommend Not Proceeding",
    badgeClass: "bg-error-light text-error border-error",
    icon: "pan_tool",
  },
  recommend_verify: {
    text: "Guardian Advised: Recommend Independent Verification",
    badgeClass: "bg-warning-light text-on-warning border-warning",
    icon: "fact_check",
  },
  contact_me: {
    text: "Guardian Requested: Contact Me First",
    badgeClass: "bg-accent-light text-accent border-accent",
    icon: "call",
  },
  reviewed: {
    text: "Marked as Reviewed",
    badgeClass: "bg-success-light text-success border-success",
    icon: "check_circle",
  },
};

export function GuardianAlert({ request }: GuardianAlertProps) {
  const statusMeta = RESPONSE_LABELS[request.responseStatus];

  return (
    <article className="bg-background border border-border rounded-[12px] p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-[6px] bg-surface-subtle text-secondary-text border border-border">
          Simulated Demonstration Alert — Not Sent via Live SMS/Push
        </span>
        <span className="text-[12px] text-secondary-text tabular-nums">{request.requestedAt}</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[12px] text-secondary-text block">
            Linked User: <strong className="text-on-surface">{request.userDisplayName}</strong>
          </span>
          <h5 className="text-[15px] font-semibold text-on-surface">{request.category}</h5>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] border text-[12px] font-semibold ${statusMeta.badgeClass}`}
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            {statusMeta.icon}
          </span>
          <span>{statusMeta.text}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
        <div className="p-2.5 rounded-[8px] bg-surface border border-border">
          <span className="text-secondary-text block">Requested Amount</span>
          <strong className="font-mono text-on-surface tabular-nums">
            {request.requestedAmountInr !== null
              ? `₹${request.requestedAmountInr.toLocaleString("en-IN")}`
              : "Not specified"}
          </strong>
        </div>
        <div className="p-2.5 rounded-[8px] bg-surface border border-border">
          <span className="text-secondary-text block">Masked Recipient</span>
          <strong className="font-mono text-on-surface">{request.maskedIdentifier}</strong>
        </div>
        <div className="p-2.5 rounded-[8px] bg-surface border border-border">
          <span className="text-secondary-text block">Guardian</span>
          <strong className="text-on-surface">{request.guardianName}</strong>
        </div>
      </div>

      <p className="text-[13px] text-on-surface bg-surface border border-border rounded-[8px] p-3">
        <span className="font-semibold">Warning reason: </span>
        {request.warningReason}
      </p>
    </article>
  );
}
