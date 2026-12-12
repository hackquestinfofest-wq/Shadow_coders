import type { GuardianStateSnapshot } from "../services/guardian.service";
import type { GuardianResponseChoice } from "../types/awareness";
import { GuardianAlert } from "./GuardianAlert";

interface GuardianViewProps {
  state: GuardianStateSnapshot;
  onRespond: (
    requestId: string,
    response: Exclude<GuardianResponseChoice, "pending">
  ) => void;
}

export function GuardianView({ state, onRespond }: GuardianViewProps) {
  const pendingRequests = state.requests.filter((r) => r.responseStatus === "pending");
  const reviewedRequests = state.requests.filter((r) => r.responseStatus !== "pending");
  const linkedMembers = state.members.filter((m) => m.status === "linked");

  return (
    <div className="flex flex-col gap-6">
      <div className="p-4 rounded-[12px] bg-accent-light border border-border flex flex-col gap-1">
        <span className="text-[13px] font-semibold text-accent">
          Guardian Assistance Panel (Mock Interactive View)
        </span>
        <p className="text-[13px] text-on-surface">
          This view demonstrates how a linked family member sees pending safety requests and sends guidance back inside the User section — without needing a separate login role.
        </p>
      </div>

      {/* Linked family members summary */}
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="font-semibold text-on-surface">Linked Family Members:</span>
        {linkedMembers.length === 0 ? (
          <span className="text-secondary-text">None linked yet</span>
        ) : (
          linkedMembers.map((m) => (
            <span
              key={m.id}
              className="px-3 py-1 rounded-[8px] bg-background border border-border text-[12px] font-medium text-on-surface"
            >
              {m.displayName} ({m.relationship})
            </span>
          ))
        )}
      </div>

      {/* Pending Requests */}
      <div className="flex flex-col gap-3">
        <h4 className="text-[16px] font-semibold text-on-surface">
          Pending Assistance Requests ({pendingRequests.length})
        </h4>

        {pendingRequests.length === 0 ? (
          <div className="p-4 rounded-[12px] bg-background border border-border text-[13px] text-secondary-text">
            No pending requests right now. Use &ldquo;Ask My Guardian&rdquo; from the QR Scanner or Registry to create a simulated request.
          </div>
        ) : (
          pendingRequests.map((req) => (
            <div key={req.id} className="flex flex-col gap-3">
              <GuardianAlert request={req} />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRespond(req.id, "recommend_stop")}
                  className="px-3.5 py-2 rounded-[8px] bg-error text-on-error text-[12px] font-medium hover:opacity-90 cursor-pointer"
                >
                  Recommend Not Proceeding
                </button>
                <button
                  type="button"
                  onClick={() => onRespond(req.id, "recommend_verify")}
                  className="px-3.5 py-2 rounded-[8px] bg-primary text-on-primary text-[12px] font-medium hover:opacity-90 cursor-pointer"
                >
                  Recommend Independent Verification
                </button>
                <button
                  type="button"
                  onClick={() => onRespond(req.id, "contact_me")}
                  className="px-3.5 py-2 rounded-[8px] bg-accent text-on-accent text-[12px] font-medium hover:opacity-90 cursor-pointer"
                >
                  Contact Me
                </button>
                <button
                  type="button"
                  onClick={() => onRespond(req.id, "reviewed")}
                  className="px-3.5 py-2 rounded-[8px] border border-border bg-surface text-on-surface text-[12px] font-medium hover:bg-surface-subtle cursor-pointer"
                >
                  Mark as Reviewed
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Reviewed Requests */}
      <div className="flex flex-col gap-3 pt-2 border-t border-border">
        <h4 className="text-[16px] font-semibold text-on-surface">
          Reviewed Requests &amp; Previous Responses ({reviewedRequests.length})
        </h4>
        {reviewedRequests.length === 0 ? (
          <p className="text-[13px] text-secondary-text">No reviewed requests yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {reviewedRequests.map((req) => (
              <GuardianAlert key={req.id} request={req} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
