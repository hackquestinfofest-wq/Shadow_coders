import type {
  GuardianAssistanceRequest,
  GuardianMember,
  GuardianNotificationPrefs,
  GuardianResponseChoice,
} from "../types/awareness";

const GUARDIAN_STORAGE_KEY = "cyberresolve_shield_guardian_demo_v1";
let serverSyncEnabled = false;

export interface GuardianStateSnapshot {
  enabled: boolean;
  members: GuardianMember[];
  prefs: GuardianNotificationPrefs;
  requests: GuardianAssistanceRequest[];
}

export interface GuardianService {
  setServerSyncEnabled(enabled: boolean): void;
  getState(): GuardianStateSnapshot;
  hydrateFromServer(): Promise<GuardianStateSnapshot>;
  subscribeRealtime(onState: (state: GuardianStateSnapshot) => void): () => void;
  setEnabled(enabled: boolean): GuardianStateSnapshot;
  updatePrefs(prefs: GuardianNotificationPrefs): GuardianStateSnapshot;
  inviteMember(
    displayName: string,
    relationship: string,
    contactHint: string
  ): GuardianStateSnapshot;
  acceptInvitationDemo(memberId: string): GuardianStateSnapshot;
  removeMember(memberId: string): GuardianStateSnapshot;
  revokeAccess(): GuardianStateSnapshot;
  createAssistanceRequest(payload: {
    userDisplayName: string;
    guardianId: string;
    category: string;
    requestedAmountInr: number | null;
    maskedIdentifier: string;
    warningReason: string;
  }): { state: GuardianStateSnapshot; created: GuardianAssistanceRequest };
  respondToRequest(
    requestId: string,
    response: Exclude<GuardianResponseChoice, "pending">
  ): GuardianStateSnapshot;
}

const DEFAULT_GUARDIAN_STATE: GuardianStateSnapshot = {
  enabled: true,
  members: [
    {
      id: "grd-demo-1",
      displayName: "Priya Kulkarni (Mock Guardian)",
      relationship: "Daughter",
      contactHint: "+91 98••• ••210",
      status: "linked",
      invitedAt: "2026-12-01",
      isMockAccount: true,
    },
    {
      id: "grd-demo-2",
      displayName: "Vikram Naik (Mock Guardian)",
      relationship: "Son",
      contactHint: "+91 97••• ••408",
      status: "pending",
      invitedAt: "2026-12-10",
      isMockAccount: true,
    },
  ],
  prefs: {
    highRiskQr: true,
    registryMatches: true,
    urgentChecks: true,
  },
  requests: [
    {
      id: "GREQ-101",
      userDisplayName: "Citizen User (Demo)",
      guardianId: "grd-demo-1",
      guardianName: "Priya Kulkarni (Mock Guardian)",
      category: "UPI Refund QR Check",
      requestedAmountInr: 15000,
      maskedIdentifier: "de••@bank",
      warningReason:
        "QR code asked for ₹15,000 payment while caller claimed it was a refund; 4 community demo reports found.",
      requestedAt: "2026-12-11 10:24 IST",
      responseStatus: "recommend_stop",
      isSimulated: true,
    },
  ],
};

function loadGuardianState(): GuardianStateSnapshot {
  try {
    const raw = localStorage.getItem(GUARDIAN_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.members)) {
        return parsed as GuardianStateSnapshot;
      }
    }
  } catch {
    // ignore storage read error
  }
  return DEFAULT_GUARDIAN_STATE;
}

function saveGuardianState(next: GuardianStateSnapshot): GuardianStateSnapshot {
  try {
    localStorage.setItem(GUARDIAN_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage write error
  }
  if (typeof window !== "undefined" && serverSyncEnabled) {
    void fetch("/api/guardian/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    }).catch(() => {});
  }
  return next;
}

class LocalDemoGuardianService implements GuardianService {
  setServerSyncEnabled(enabled: boolean): void {
    serverSyncEnabled = enabled;
  }

  getState(): GuardianStateSnapshot {
    return loadGuardianState();
  }

  setEnabled(enabled: boolean): GuardianStateSnapshot {
    const current = loadGuardianState();
    return saveGuardianState({ ...current, enabled });
  }

  updatePrefs(prefs: GuardianNotificationPrefs): GuardianStateSnapshot {
    const current = loadGuardianState();
    return saveGuardianState({ ...current, prefs });
  }

  inviteMember(
    displayName: string,
    relationship: string,
    contactHint: string
  ): GuardianStateSnapshot {
    const current = loadGuardianState();
    const newMember: GuardianMember = {
      id: `grd-demo-${Date.now().toString().slice(-4)}`,
      displayName: `${displayName.trim()} (Mock Guardian)`,
      relationship: relationship.trim() || "Trusted Family Member",
      contactHint: contactHint.trim() || "Demo Invite",
      status: "pending",
      invitedAt: new Date().toISOString().slice(0, 10),
      isMockAccount: true,
    };
    return saveGuardianState({
      ...current,
      enabled: true,
      members: [newMember, ...current.members],
    });
  }

  acceptInvitationDemo(memberId: string): GuardianStateSnapshot {
    const current = loadGuardianState();
    return saveGuardianState({
      ...current,
      members: current.members.map((m) =>
        m.id === memberId ? { ...m, status: "linked" } : m
      ),
    });
  }

  removeMember(memberId: string): GuardianStateSnapshot {
    const current = loadGuardianState();
    return saveGuardianState({
      ...current,
      members: current.members.filter((m) => m.id !== memberId),
    });
  }

  revokeAccess(): GuardianStateSnapshot {
    const current = loadGuardianState();
    return saveGuardianState({
      ...current,
      enabled: false,
      members: [],
    });
  }

  createAssistanceRequest(payload: {
    userDisplayName: string;
    guardianId: string;
    category: string;
    requestedAmountInr: number | null;
    maskedIdentifier: string;
    warningReason: string;
  }): { state: GuardianStateSnapshot; created: GuardianAssistanceRequest } {
    const current = loadGuardianState();
    const target =
      current.members.find((m) => m.id === payload.guardianId) ||
      current.members.find((m) => m.status === "linked") ||
      current.members[0];

    const timeLabel = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date());

    const created: GuardianAssistanceRequest = {
      id: `GREQ-${Date.now().toString().slice(-4)}`,
      userDisplayName: payload.userDisplayName,
      guardianId: target?.id || "grd-demo-1",
      guardianName: target?.displayName || "Trusted Family Member (Demo)",
      category: payload.category,
      requestedAmountInr: payload.requestedAmountInr,
      maskedIdentifier: payload.maskedIdentifier,
      warningReason: payload.warningReason,
      requestedAt: `${timeLabel} IST`,
      responseStatus: "pending",
      isSimulated: true,
    };

    const state = saveGuardianState({
      ...current,
      requests: [created, ...current.requests],
    });
    return { state, created };
  }

  respondToRequest(
    requestId: string,
    response: Exclude<GuardianResponseChoice, "pending">
  ): GuardianStateSnapshot {
    const current = loadGuardianState();
    const updated: GuardianStateSnapshot = {
      ...current,
      requests: current.requests.map((req) =>
        req.id === requestId ? { ...req, responseStatus: response } : req
      ),
    };
    try {
      localStorage.setItem(GUARDIAN_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage write error
    }
    if (typeof window !== "undefined" && serverSyncEnabled) {
      void fetch("/api/guardian/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, responseStatus: response }),
      }).catch(() => {});
    }
    return updated;
  }

  async hydrateFromServer(): Promise<GuardianStateSnapshot> {
    if (!serverSyncEnabled) {
      return loadGuardianState();
    }
    try {
      const resp = await fetch("/api/guardian");
      if (resp.ok) {
        const data = (await resp.json()) as Partial<GuardianStateSnapshot>;
        if (data && Array.isArray(data.members) && Array.isArray(data.requests)) {
          const merged: GuardianStateSnapshot = {
            enabled: typeof data.enabled === "boolean" ? data.enabled : true,
            prefs: data.prefs || DEFAULT_GUARDIAN_STATE.prefs,
            members: data.members,
            requests: data.requests,
          };
          try {
            localStorage.setItem(GUARDIAN_STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
          return merged;
        }
      }
    } catch {
      // fallback to local storage
    }
    return loadGuardianState();
  }

  subscribeRealtime(onState: (state: GuardianStateSnapshot) => void): () => void {
    if (
      !serverSyncEnabled ||
      typeof window === "undefined" ||
      typeof EventSource === "undefined"
    ) {
      return () => {};
    }
    const stream = new EventSource("/api/guardian/stream");
    const refresh = () => {
      void this.hydrateFromServer().then(onState);
    };
    stream.addEventListener("guardian_update", refresh);
    return () => {
      stream.removeEventListener("guardian_update", refresh);
      stream.close();
    };
  }
}

export const guardianService: GuardianService = new LocalDemoGuardianService();
