import { useState, type FormEvent } from "react";
import type { GuardianStateSnapshot } from "../services/guardian.service";

interface GuardianSetupProps {
  t: (key: string, fallback?: string) => string;
  state: GuardianStateSnapshot;
  onToggleEnabled: (enabled: boolean) => void;
  onInviteMember: (displayName: string, relationship: string, contactHint: string) => void;
  onAcceptDemoInvite: (memberId: string) => void;
  onRemoveMember: (memberId: string) => void;
  onRevokeAccess: () => void;
  onUpdatePrefs: (prefs: GuardianStateSnapshot["prefs"]) => void;
}

export function GuardianSetup({
  t,
  state,
  onToggleEnabled,
  onInviteMember,
  onAcceptDemoInvite,
  onRemoveMember,
  onRevokeAccess,
  onUpdatePrefs,
}: GuardianSetupProps) {
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("Family Member");
  const [contactHint, setContactHint] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const handleInvite = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError("Please enter a guardian display name.");
      return;
    }
    onInviteMember(name, relationship, contactHint);
    setName("");
    setContactHint("");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Enable Toggle & Revoke */}
      <div className="bg-background border border-border rounded-[12px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-[16px] font-semibold text-on-surface">
              {t("guardian.toggleLabel")}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-[6px] text-[11px] font-semibold ${
                state.enabled
                  ? "bg-success-light text-success"
                  : "bg-surface-subtle text-secondary-text"
              }`}
            >
              {state.enabled ? "Enabled (Demo)" : "Disabled"}
            </span>
          </div>
          <p className="text-[13px] text-secondary-text">
            Uses clearly labelled mock guardian accounts inside the User Portal until backend notifications are connected.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={state.enabled}
            onClick={() => onToggleEnabled(!state.enabled)}
            className={`px-4 py-2 rounded-[8px] text-[13px] font-medium cursor-pointer whitespace-nowrap ${
              state.enabled
                ? "bg-primary text-on-primary"
                : "border border-border bg-surface text-on-surface"
            }`}
          >
            {state.enabled ? "Turn Off Guardian Mode" : "Turn On Guardian Mode"}
          </button>

          {state.members.length > 0 && (
            <button
              type="button"
              onClick={onRevokeAccess}
              className="px-4 py-2 rounded-[8px] border border-error bg-surface text-error text-[13px] font-medium hover:bg-error-light cursor-pointer whitespace-nowrap"
            >
              Revoke Access
            </button>
          )}
        </div>
      </div>

      {/* Add Trusted Family Member */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleInvite}
          className="lg:col-span-5 bg-background border border-border rounded-[12px] p-5 flex flex-col gap-4"
        >
          <h4 className="text-[16px] font-semibold text-on-surface">
            {t("guardian.addTitle")}
          </h4>

          {formError && (
            <div className="p-3 rounded-[8px] bg-error-light border border-error text-[12px] text-error font-medium">
              {formError}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label htmlFor="guardian-name" className="text-[12px] font-medium text-on-surface">
              Guardian Display Name
            </label>
            <input
              id="guardian-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rohan Sharma"
              className="px-3 py-2 rounded-[8px] border border-border bg-surface text-[14px] text-on-surface"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="guardian-rel" className="text-[12px] font-medium text-on-surface">
              Relationship
            </label>
            <input
              id="guardian-rel"
              type="text"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="Son / Daughter / Spouse"
              className="px-3 py-2 rounded-[8px] border border-border bg-surface text-[14px] text-on-surface"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="guardian-contact" className="text-[12px] font-medium text-on-surface">
              Masked Phone or Label (Demo only)
            </label>
            <input
              id="guardian-contact"
              type="text"
              value={contactHint}
              onChange={(e) => setContactHint(e.target.value)}
              placeholder="e.g. +91 98••• ••123"
              className="px-3 py-2 rounded-[8px] border border-border bg-surface text-[14px] text-on-surface"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2.5 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium hover:opacity-90 cursor-pointer"
          >
            Send Mock Guardian Invite
          </button>

          {/* Notification Preferences */}
          <div className="pt-3 border-t border-border flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-on-surface">
              Notification Preferences (Demo)
            </span>
            <label className="flex items-center gap-2 text-[13px] text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={state.prefs.highRiskQr}
                onChange={(e) =>
                  onUpdatePrefs({ ...state.prefs, highRiskQr: e.target.checked })
                }
                className="w-4 h-4 accent-accent"
              />
              <span>Notify when scanning suspicious payment QR codes</span>
            </label>
            <label className="flex items-center gap-2 text-[13px] text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={state.prefs.registryMatches}
                onChange={(e) =>
                  onUpdatePrefs({ ...state.prefs, registryMatches: e.target.checked })
                }
                className="w-4 h-4 accent-accent"
              />
              <span>Notify when registry matches are found</span>
            </label>
            <label className="flex items-center gap-2 text-[13px] text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={state.prefs.urgentChecks}
                onChange={(e) =>
                  onUpdatePrefs({ ...state.prefs, urgentChecks: e.target.checked })
                }
                className="w-4 h-4 accent-accent"
              />
              <span>Notify on urgent scam checks</span>
            </label>
          </div>
        </form>

        {/* Linked & Pending Guardians */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <h4 className="text-[16px] font-semibold text-on-surface">
            Trusted Family Members ({state.members.length})
          </h4>

          {state.members.length === 0 ? (
            <div className="p-5 rounded-[12px] bg-background border border-border text-[13px] text-secondary-text">
              No mock guardians currently linked. Add a trusted family member on the left.
            </div>
          ) : (
            state.members.map((member) => (
              <div
                key={member.id}
                className="p-4 rounded-[12px] bg-background border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold text-on-surface">
                      {member.displayName}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-[6px] text-[11px] font-semibold border ${
                        member.status === "linked"
                          ? "bg-success-light text-success border-success"
                          : "bg-warning-light text-on-warning border-warning"
                      }`}
                    >
                      {member.status === "linked" ? "Linked Guardian" : "Pending Invitation"}
                    </span>
                  </div>
                  <span className="text-[12px] text-secondary-text">
                    {member.relationship} · {member.contactHint} · Invited {member.invitedAt}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {member.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => onAcceptDemoInvite(member.id)}
                      className="px-3 py-1.5 rounded-[8px] bg-accent text-on-accent text-[12px] font-medium hover:opacity-90 cursor-pointer"
                    >
                      Simulate Accept Invite
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveMember(member.id)}
                    className="px-3 py-1.5 rounded-[8px] border border-border bg-surface text-error text-[12px] font-medium hover:bg-error-light cursor-pointer"
                  >
                    Remove Guardian
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
