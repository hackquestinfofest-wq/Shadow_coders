import { useEffect, useState } from "react";
import { Navbar } from "./components/Navbar";
import { LandingPage } from "./components/LandingPage";
import { AuthPortal } from "./components/AuthPortal";
import { AwarenessPortal } from "./components/AwarenessPortal";
import { CitizenPortal } from "./components/CitizenPortal";
import { InvestigatorPortal } from "./components/InvestigatorPortal";
import { INITIAL_ALERTS, INITIAL_CASES } from "./data/seedData";
import type { AppView, AwarenessAlert, CaseStatus, CyberCase } from "./types/cyberresolve";

const CASES_STORAGE_KEY = "cyberresolve_cases_v1";
const ALERTS_STORAGE_KEY = "cyberresolve_alerts_v1";
const ACTIVE_VIEW_STORAGE_KEY = "cyberresolve_active_view_v1";

export default function App() {
  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== "undefined" && window.location.pathname === "/user/awareness") {
      return "awareness";
    }
    return "landing";
  });
  const [authDefaultRole, setAuthDefaultRole] = useState<"citizen" | "team">("citizen");
  const [citizenInitialTab, setCitizenInitialTab] = useState<"intake" | "transaction" | "cases">("intake");

  const [userRole, setUserRole] = useState<"guest" | "citizen" | "team">("guest");
  const [userName, setUserName] = useState<string | null>(null);

  const [cases, setCases] = useState<CyberCase[]>(() => {
    try {
      const saved = localStorage.getItem(CASES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_CASES;
  });

  const [alerts, setAlerts] = useState<AwarenessAlert[]>(() => {
    try {
      const saved = localStorage.getItem(ALERTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_ALERTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(cases));
    } catch {
      // ignore storage quota errors
    }
  }, [cases]);

  useEffect(() => {
    try {
      localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
    } catch {
      // ignore storage quota errors
    }
  }, [alerts]);

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname === "/user/awareness") {
        setView("awareness");
      } else if (view === "awareness") {
        setView("landing");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [view]);

  const navigateTo = (targetView: AppView, sectionId?: string) => {
    setView(targetView);
    try {
      sessionStorage.setItem(ACTIVE_VIEW_STORAGE_KEY, targetView);
    } catch {
      // ignore
    }
    if (typeof window !== "undefined") {
      if (targetView === "awareness" && window.location.pathname !== "/user/awareness") {
        window.history.pushState({}, "", "/user/awareness");
      } else if (targetView !== "awareness" && window.location.pathname === "/user/awareness") {
        window.history.pushState({}, "", "/");
      }
    }
    if (targetView === "landing" && sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleOpenAuth = (defaultRole: "citizen" | "team" = "citizen") => {
    setAuthDefaultRole(defaultRole);
    navigateTo("auth");
  };

  const handleStartCitizenReport = (initialTab: "intake" | "transaction" | "cases" = "intake") => {
    setCitizenInitialTab(initialTab);
    if (userRole === "citizen") {
      navigateTo("citizen");
    } else {
      setAuthDefaultRole("citizen");
      navigateTo("auth");
    }
  };

  const loadServerCases = () => {
    void fetch("/api/cases")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { cases?: CyberCase[] } | null) => {
        if (data && Array.isArray(data.cases)) {
          setCases(data.cases);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            user?: {
              displayName: string;
              role: "citizen" | "team";
              badgeId?: string | null;
            };
          } | null
        ) => {
          if (!active || !data?.user) return;
          const restoredRole = data.user.role;
          setUserRole(restoredRole);
          setUserName(
            restoredRole === "team"
              ? `Inspector (${data.user.badgeId || "CYB-MH-409"})`
              : data.user.displayName
          );
          try {
            const savedView = sessionStorage.getItem(ACTIVE_VIEW_STORAGE_KEY) as AppView | null;
            if (window.location.pathname !== "/user/awareness") {
              if (restoredRole === "team" && savedView === "investigator") {
                setView("investigator");
              } else if (restoredRole === "citizen" && savedView === "citizen") {
                setView("citizen");
              }
            }
          } catch {
            // ignore
          }
          loadServerCases();
        }
      )
      .catch(() => {});

    void fetch("/api/alerts")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { alerts?: AwarenessAlert[] } | null) => {
        if (active && data && Array.isArray(data.alerts) && data.alerts.length > 0) {
          setAlerts(data.alerts);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleSubmitCase = async (newCase: CyberCase) => {
    const response = await fetch("/api/cases", {
      method: "POST", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newCase),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || "Complaint could not be saved. Please retry.");
    }
    setCases((prev) => [newCase, ...prev]);
  };

  const handleUpdateCaseStatus = async (caseId: string, status: CaseStatus) => {
    try {
      const response = await fetch(`/api/cases/${encodeURIComponent(caseId)}/status`, {
        method: "PATCH", signal: AbortSignal.timeout(15000),
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error("Case status could not be saved.");
      setCases((prev) => prev.map((c) => c.id === caseId ? { ...c, status } : c));
    } catch { window.alert("Case status could not be saved. Please retry."); }
  };

  const handlePublishAlert = async (alert: AwarenessAlert) => {
    try {
      const response = await fetch("/api/alerts", {
        method: "POST", signal: AbortSignal.timeout(15000),
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(alert),
      });
      if (!response.ok) throw new Error("Alert could not be published.");
      setAlerts((prev) => [alert, ...prev]);
    } catch { window.alert("Alert could not be published. Please retry."); }
  };

  const handleSignOut = () => {
    void fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    try {
      sessionStorage.removeItem(ACTIVE_VIEW_STORAGE_KEY);
    } catch {
      // ignore
    }
    setUserRole("guest");
    setUserName(null);
    setCases(INITIAL_CASES);
    navigateTo("landing", "home");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background bg-dotted-grid text-on-surface">
      <Navbar
        currentView={view}
        userRole={userRole}
        userName={userName}
        onNavigate={navigateTo}
        onOpenAuth={handleOpenAuth}
        onSignOut={handleSignOut}
      />

      {view === "landing" && (
        <LandingPage
          onStartCitizenReport={handleStartCitizenReport}
          onOpenTeamLogin={() => handleOpenAuth("team")}
          onOpenAwareness={() => navigateTo("awareness")}
        />
      )}

      {view === "auth" && (
        <AuthPortal
          initialRole={authDefaultRole}
          onSuccessCitizen={(name) => {
            setUserRole("citizen");
            setUserName(name);
            loadServerCases();
            navigateTo("citizen");
          }}
          onSuccessTeam={(officerName) => {
            setUserRole("team");
            setUserName(officerName);
            loadServerCases();
            navigateTo("investigator");
          }}
          onBackToHome={() => navigateTo("landing", "home")}
        />
      )}

      {view === "awareness" && (
        <AwarenessPortal
          alerts={alerts}
          userName={userName}
          isAuthenticated={userRole !== "guest"}
          onReportIncident={() => handleStartCitizenReport("intake")}
          onBackToHome={() => navigateTo("landing", "home")}
        />
      )}

      {view === "citizen" && (
        <CitizenPortal
          userName={userName || "Citizen User"}
          initialTab={citizenInitialTab}
          cases={cases}
          onSubmitCase={handleSubmitCase}
          onOpenAwareness={() => navigateTo("awareness")}
        />
      )}

      {view === "investigator" && (
        <InvestigatorPortal
          officerName={userName || "Inspector (CYB-MH-409)"}
          cases={cases}
          alerts={alerts}
          onUpdateCaseStatus={handleUpdateCaseStatus}
          onPublishAlert={handlePublishAlert}
          onViewAwareness={() => navigateTo("awareness")}
        />
      )}
    </div>
  );
}
