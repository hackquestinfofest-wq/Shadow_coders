import { useState, type FormEvent } from "react";

interface AuthPortalProps {
  initialRole?: "citizen" | "team";
  onSuccessCitizen: (name: string) => void;
  onSuccessTeam: (officerName: string) => void;
  onBackToHome: () => void;
}

export function AuthPortal({
  initialRole = "citizen",
  onSuccessCitizen,
  onSuccessTeam,
  onBackToHome,
}: AuthPortalProps) {
  const [role, setRole] = useState<"citizen" | "team">(initialRole);
  const [citizenMode, setCitizenMode] = useState<"signin" | "register">("signin");
  const [name, setName] = useState("Asha Kulkarni");
  const [email, setEmail] = useState("asha.kulkarni@example.in");
  const [password, setPassword] = useState("");

  const [teamEmail, setTeamEmail] = useState("inspector.desai@cybercell.demo");
  const [teamBadge, setTeamBadge] = useState("CYB-MH-409");
  const [teamPassword, setTeamPassword] = useState("");
  const [mfaStep, setMfaStep] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const formatAuthError = async (resp: Response, fallbackMsg: string): Promise<string> => {
    const contentType = resp.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return `Authentication API returned HTTP ${resp.status} (non-JSON response). Ensure the updated backend server is running.`;
    }
    const data = (await resp.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    };
    if (data.code && data.error) {
      return `[${data.code}] ${data.error}`;
    }
    return data.error || `${fallbackMsg} (HTTP ${resp.status}).`;
  };

  const handleCitizenSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    const displayName =
      citizenMode === "register"
        ? name.trim() || "Citizen User"
        : name.trim() || email.split("@")[0];
    try {
      const endpoint =
        citizenMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "citizen",
          displayName,
          email: email.trim(),
          password,
        }),
      });
      if (!resp.ok) {
        setErrorMsg(await formatAuthError(resp, "Sign-in request failed"));
        return;
      }
      const data = (await resp.json()) as {
        user?: { displayName?: string };
      };
      onSuccessCitizen(data.user?.displayName || displayName);
    } catch {
      setErrorMsg("Unable to reach the local authentication server. Check that 'npm run dev' is running.");
    }
  };

  const handleTeamSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!mfaStep) {
      if (!teamEmail.includes("@") || !teamBadge.trim() || !teamPassword) {
        setErrorMsg("Enter your authorized personnel email, badge ID, and password.");
        return;
      }
      setMfaStep(true);
      return;
    }

    if (!/^\d{6}$/.test(mfaCode.trim())) {
      setErrorMsg("Enter a valid 6-digit MFA verification code.");
      return;
    }

    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "team",
          email: teamEmail.trim(),
          badgeId: teamBadge.trim(),
          password: teamPassword,
          mfaCode: mfaCode.trim(),
        }),
      });
      if (!resp.ok) {
        setErrorMsg(await formatAuthError(resp, "Team authentication failed"));
        return;
      }
      onSuccessTeam(`Inspector (${teamBadge.trim()})`);
    } catch {
      setErrorMsg("Unable to reach the local authentication server. Check that 'npm run dev' is running.");
    }
  };

  return (
    <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-secondary-text hover:text-on-surface cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Overview</span>
        </button>
        <span className="text-[12px] font-medium text-secondary-text">
          Least-Privilege Access Portal (Prototype)
        </span>
      </div>

      <div className="bg-surface border border-border rounded-[16px] shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Role Info Panel */}
        <div className="md:col-span-5 bg-background border-b md:border-b-0 md:border-r border-border p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-3">
            <span className="text-[12px] font-medium text-accent">Role-Based Workspace</span>
            <h1 className="text-[24px] leading-[30px] font-semibold text-on-surface">
              {role === "citizen" ? "Citizen Reporting & Awareness" : "Cybersecurity Team Command"}
            </h1>
            <p className="text-[14px] leading-[20px] text-secondary-text">
              {role === "citizen"
                ? "Public registration and sign-in for filing cybercrime reports, verifying transaction receipts, and reading deterministic scam prevention guides."
                : "Restricted access for invited cybersecurity investigators with mandatory 6-digit MFA verification to review Fraud DNA clusters."}
            </p>
          </div>

          <div className="p-4 rounded-[12px] bg-warning-light border border-border">
            <p className="text-[12px] leading-[18px] text-on-warning font-medium">
              Hackathon Prototype Notice: Demo credentials are pre-filled for immediate evaluation. Never submit sensitive real bank passwords here.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col gap-6">
          {/* Segmented Role Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-surface-subtle rounded-[10px]">
            <button
              type="button"
              onClick={() => {
                setRole("citizen");
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-[8px] text-[13px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                role === "citizen"
                  ? "bg-surface text-on-surface shadow-sm"
                  : "text-secondary-text hover:text-on-surface"
              }`}
            >
              Citizen / User
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("team");
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-[8px] text-[13px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                role === "team"
                  ? "bg-surface text-on-surface shadow-sm"
                  : "text-secondary-text hover:text-on-surface"
              }`}
            >
              Cybersecurity Team
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-[8px] bg-error-light border border-border text-[13px] text-error font-medium">
              {errorMsg}
            </div>
          )}

          {role === "citizen" ? (
            <form onSubmit={handleCitizenSubmit} className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-semibold text-on-surface">
                  {citizenMode === "signin" ? "Citizen Sign In" : "Create Citizen Account"}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setCitizenMode((m) => (m === "signin" ? "register" : "signin"))
                  }
                  className="text-[13px] font-medium text-accent hover:underline cursor-pointer"
                >
                  {citizenMode === "signin" ? "Register new account" : "Have an account? Sign in"}
                </button>
              </div>

              {citizenMode === "register" && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="citizen-name" className="text-[13px] font-medium text-on-surface">
                    Full Name
                  </label>
                  <input
                    id="citizen-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="citizen-email" className="text-[13px] font-medium text-on-surface">
                  Email Address
                </label>
                <input
                  id="citizen-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="citizen-password" className="text-[13px] font-medium text-on-surface">
                  Password
                </label>
                <input
                  id="citizen-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (min 8 chars)"
                  required
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <button
                type="submit"
                className="mt-2 w-full py-2.5 px-4 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 transition-opacity duration-150 cursor-pointer"
              >
                {citizenMode === "signin" ? "Enter Citizen Portal" : "Register & Continue"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleTeamSubmit} className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-semibold text-on-surface">
                  {mfaStep ? "Mandatory MFA Verification" : "Authorized Personnel Sign In"}
                </h2>
                <span className="text-[12px] font-medium text-secondary-text">
                  Invite-Only Role
                </span>
              </div>

              {!mfaStep ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="team-email" className="text-[13px] font-medium text-on-surface">
                      Agency Email
                    </label>
                    <input
                      id="team-email"
                      type="email"
                      value={teamEmail}
                      onChange={(e) => setTeamEmail(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="team-badge" className="text-[13px] font-medium text-on-surface">
                      Investigator Badge ID
                    </label>
                    <input
                      id="team-badge"
                      type="text"
                      value={teamBadge}
                      onChange={(e) => setTeamBadge(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-surface font-mono text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="team-password" className="text-[13px] font-medium text-on-surface">
                      Password
                    </label>
                    <input
                      id="team-password"
                      type="password"
                      value={teamPassword}
                      onChange={(e) => setTeamPassword(e.target.value)}
                      placeholder="Enter authorized account password"
                      required
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-3">
                  <p className="text-[13px] text-secondary-text">
                    Enter the current 6-digit authenticator TOTP code for <span className="font-mono text-on-surface">{teamBadge}</span>.
                  </p>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="mfa-code" className="text-[13px] font-medium text-on-surface">
                      6-Digit MFA Code
                    </label>
                    <input
                      id="mfa-code"
                      type="text"
                      value={mfaCode}
                      maxLength={6}
                      placeholder="6-digit authenticator code"
                      onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                      required
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-surface font-mono text-[16px] tracking-widest text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 mt-2">
                {mfaStep && (
                  <button
                    type="button"
                    onClick={() => setMfaStep(false)}
                    className="py-2.5 px-4 rounded-[8px] border border-border bg-surface text-[14px] font-medium text-on-surface hover:bg-surface-subtle cursor-pointer"
                  >
                    Back
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-[8px] bg-accent text-on-accent text-[14px] font-medium hover:opacity-90 transition-opacity duration-150 cursor-pointer"
                >
                  {mfaStep ? "Verify MFA & Open Command Center" : "Continue to MFA"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
