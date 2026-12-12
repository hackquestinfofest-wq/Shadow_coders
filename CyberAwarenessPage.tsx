import { useEffect, useState, type KeyboardEvent } from "react";
import { AlertCard } from "../components/AlertCard";
import { AwarenessCard } from "../components/AwarenessCard";
import { AwarenessVideo } from "../components/AwarenessVideo";
import { CoolingOffDialog } from "../components/CoolingOffDialog";
import { DailySafetyTip } from "../components/DailySafetyTip";
import { EmergencyHelp } from "../components/EmergencyHelp";
import { GuardianAlert } from "../components/GuardianAlert";
import { GuardianSetup } from "../components/GuardianSetup";
import { GuardianView } from "../components/GuardianView";
import { MessageChecker } from "../components/MessageChecker";
import { ScamMessageDemo } from "../components/ScamMessageDemo";
import { ScamRegistrySearch } from "../components/ScamRegistrySearch";
import { ScamReportForm } from "../components/ScamReportForm";
import { ScamSimulator } from "../components/ScamSimulator";
import { UPISafetyScanner } from "../components/UPISafetyScanner";
import { WebsiteChecker } from "../components/WebsiteChecker";
import { GOA_ALERT_CATEGORIES, GOA_ALERT_LOCATIONS } from "../data/mockAlerts";
import { useAwarenessTranslation } from "../hooks/useAwarenessTranslation";
import { awarenessService } from "../services/awareness.service";
import { guardianService, type GuardianStateSnapshot } from "../services/guardian.service";
import { registryService } from "../services/registry.service";
import { maskIdentifierForGuardian } from "../utils/upiParser";
import type {
  AwarenessTab,
  CheckToolId,
  GoaCommunityAlert,
  GuardianAssistanceRequest,
  GuardianResponseChoice,
  IdentifierType,
  ShieldLanguage,
} from "../types/awareness";

interface CyberAwarenessPageProps {
  userName?: string | null;
  isAuthenticated?: boolean;
  onReportIncident: () => void;
  onBackToHome: () => void;
}

const TAB_ORDER: AwarenessTab[] = [
  "check",
  "alerts",
  "guardian",
  "learn",
  "emergency",
];

export function CyberAwarenessPage({
  userName,
  isAuthenticated = false,
  onReportIncident,
  onBackToHome,
}: CyberAwarenessPageProps) {
  const [language, setLanguage] = useState<ShieldLanguage>("en");
  const { t, tList, hasEnglishFallbackContent } = useAwarenessTranslation(language);

  const [activeTab, setActiveTab] = useState<AwarenessTab>("check");
  const [activeCheckTool, setActiveCheckTool] = useState<CheckToolId>("qr");
  const [prefilledWebsiteUrl, setPrefilledWebsiteUrl] = useState<string | null>(null);

  // Community Alerts & Registry integration state
  const [alertsCategory, setAlertsCategory] = useState("All Categories");
  const [alertsLocation, setAlertsLocation] = useState("All Locations");
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertsError, setAlertsError] = useState<string | null>(null);
  const [goaAlerts, setGoaAlerts] = useState<GoaCommunityAlert[]>([]);

  const [registryPrefill, setRegistryPrefill] = useState<{
    type: IdentifierType;
    query: string;
  }>({ type: "upi", query: "" });
  const [registryRefreshSignal, setRegistryRefreshSignal] = useState(0);
  const [reportPrefill, setReportPrefill] = useState<{
    type: IdentifierType;
    identifier: string;
  }>({ type: "upi", identifier: "" });
  const [showReportForm, setShowReportForm] = useState(false);

  // Guardian Mode state
  const [guardianState, setGuardianState] = useState<GuardianStateSnapshot>(() =>
    guardianService.getState()
  );
  const [guardianSubTab, setGuardianSubTab] = useState<"setup" | "view">("setup");
  const [coolingContext, setCoolingContext] = useState<{
    category: string;
    requestedAmountInr: number | null;
    identifier: string;
    warningReason: string;
  } | null>(null);
  const [lastGuardianRequest, setLastGuardianRequest] =
    useState<GuardianAssistanceRequest | null>(null);

  // Learn & Practice sub-section switcher
  const [learnSection, setLearnSection] = useState<
    "cards" | "simulator" | "messages" | "videos"
  >("cards");

  const displayUserName = userName || "Citizen User (Demo)";

  const loadGoaAlerts = async (category: string, location: string) => {
    setAlertsLoading(true);
    setAlertsError(null);
    try {
      const items = await awarenessService.fetchGoaAlerts({ category, location });
      setGoaAlerts(items);
    } catch {
      setAlertsError(t("alerts.error"));
    } finally {
      setAlertsLoading(false);
    }
  };

  useEffect(() => {
    void loadGoaAlerts(alertsCategory, alertsLocation);
  }, [alertsCategory, alertsLocation]);

  useEffect(() => {
    guardianService.setServerSyncEnabled(isAuthenticated);
    registryService.setServerSyncEnabled(isAuthenticated);
    if (!isAuthenticated) {
      setGuardianState(guardianService.getState());
      return;
    }
    let active = true;
    void guardianService.hydrateFromServer().then((serverState) => {
      if (active) setGuardianState(serverState);
    });
    const unsubscribe = guardianService.subscribeRealtime((serverState) => {
      if (active) setGuardianState(serverState);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [isAuthenticated]);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveTab(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    }
  };

  const handleOpenCoolingOffForGuardian = (ctx: {
    category: string;
    requestedAmountInr: number | null;
    identifier: string;
    warningReason: string;
  }) => {
    setCoolingContext(ctx);
  };

  const handleConfirmGuardianRequest = (guardianId: string) => {
    if (!coolingContext) return;
    const { state, created } = guardianService.createAssistanceRequest({
      userDisplayName: displayUserName,
      guardianId,
      category: coolingContext.category,
      requestedAmountInr: coolingContext.requestedAmountInr,
      maskedIdentifier: maskIdentifierForGuardian(coolingContext.identifier),
      warningReason: coolingContext.warningReason,
    });
    setGuardianState(state);
    setLastGuardianRequest(created);
    setCoolingContext(null);
  };

  const handleGuardianRespond = (
    requestId: string,
    response: Exclude<GuardianResponseChoice, "pending">
  ) => {
    setGuardianState(guardianService.respondToRequest(requestId, response));
  };

  const handleReportSuspiciousQr = (
    identifier: string,
    identifierType: "upi" | "website" = "upi"
  ) => {
    setReportPrefill({ type: identifierType, identifier });
    setShowReportForm(true);
    setActiveTab("alerts");
  };

  const handleInspectNonUpiUrl = (url: string) => {
    setPrefilledWebsiteUrl(url);
    setActiveTab("check");
    setActiveCheckTool("website");
  };

  const hasGuardianAvailable =
    guardianState.enabled && guardianState.members.length > 0;

  return (
    <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10 flex flex-col gap-8">
      {/* Header & Always-Visible Emergency Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-border">
        <div className="flex flex-col gap-2 max-w-2xl">
          <button
            type="button"
            onClick={onBackToHome}
            className="self-start inline-flex items-center gap-1.5 text-[13px] font-medium text-secondary-text hover:text-on-surface cursor-pointer mb-1"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>{t("brand.backToHome")}</span>
          </button>

          <span className="text-[12px] font-medium text-accent">
            {t("brand.badge")}
          </span>

          <h1 className="text-[28px] lg:text-[36px] leading-[34px] lg:leading-[42px] tracking-[-0.75px] font-semibold text-on-surface">
            {t("brand.title")}
          </h1>

          <p className="text-[16px] font-semibold text-on-surface">
            {t("brand.tagline")}
          </p>

          <p className="text-[15px] leading-[22px] text-secondary-text">
            {t("brand.subtitle")}
          </p>
        </div>

        {/* Language Selector + Prominent Emergency Button */}
        <div className="flex flex-col sm:items-end gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="shield-language-select"
              className="text-[12px] font-medium text-secondary-text"
            >
              {t("brand.languageLabel")}:
            </label>
            <select
              id="shield-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as ShieldLanguage)}
              className="px-3 py-1.5 rounded-[8px] border border-border bg-surface text-[13px] font-medium text-on-surface"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="mr">मराठी (Marathi)</option>
              <option value="kok">कोंकणी (Konkani)</option>
            </select>
          </div>

          {hasEnglishFallbackContent && (
            <span className="text-[11px] text-secondary-text">
              {t("brand.fallbackNotice")}
            </span>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab("emergency")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-error text-on-error text-[14px] font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                emergency
              </span>
              <span>{t("brand.emergencyBannerBtn")}</span>
            </button>

            <a
              href="tel:1930"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] border border-border bg-surface text-on-surface text-[14px] font-medium hover:bg-surface-subtle whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                call
              </span>
              <span>{t("brand.call1930")}</span>
            </a>
          </div>
        </div>
      </div>

      {/* 5 Main Segmented Tabs */}
      <div
        role="tablist"
        aria-label="CyberResolve Shield sections"
        className="flex flex-wrap items-center gap-1 p-1 bg-surface-subtle rounded-[10px] self-start"
      >
        {TAB_ORDER.map((tabId, idx) => {
          const isActive = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`px-4 py-2.5 rounded-[8px] text-[13px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                isActive
                  ? "bg-surface text-on-surface shadow-sm"
                  : "text-secondary-text hover:text-on-surface"
              }`}
            >
              {t(`tabs.${tabId}`)}
            </button>
          );
        })}
      </div>

      {/* Simulated Guardian Alert Status Confirmation Banner */}
      {lastGuardianRequest && (
        <div className="bg-surface border border-accent rounded-[16px] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-semibold text-accent">
              Simulated Guardian Assistance Request Created
            </span>
            <button
              type="button"
              onClick={() => setLastGuardianRequest(null)}
              className="text-[12px] text-secondary-text hover:text-on-surface cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <GuardianAlert
            request={
              guardianState.requests.find((r) => r.id === lastGuardianRequest.id) ||
              lastGuardianRequest
            }
          />
          <div>
            <button
              type="button"
              onClick={() => {
                setActiveTab("guardian");
                setGuardianSubTab("view");
              }}
              className="text-[13px] font-medium text-accent hover:underline cursor-pointer"
            >
              Open Guardian View (Demo) to simulate family response
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: CHECK BEFORE YOU PAY */}
      {activeTab === "check" && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] font-semibold text-on-surface">
              {t("workspace.heading")}
            </h2>
            <p className="text-[14px] text-secondary-text">
              {t("workspace.subheading")}
            </p>
          </div>

          {/* 4 Practical Tool Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                id: "qr" as CheckToolId,
                icon: "qr_code_scanner",
                titleKey: "workspace.tools.qrTitle",
                descKey: "workspace.tools.qrDesc",
                btnKey: "workspace.tools.qrBtn",
              },
              {
                id: "upi" as CheckToolId,
                icon: "manage_search",
                titleKey: "workspace.tools.upiTitle",
                descKey: "workspace.tools.upiDesc",
                btnKey: "workspace.tools.upiBtn",
              },
              {
                id: "message" as CheckToolId,
                icon: "sms_failed",
                titleKey: "workspace.tools.messageTitle",
                descKey: "workspace.tools.messageDesc",
                btnKey: "workspace.tools.messageBtn",
              },
              {
                id: "website" as CheckToolId,
                icon: "language",
                titleKey: "workspace.tools.websiteTitle",
                descKey: "workspace.tools.websiteDesc",
                btnKey: "workspace.tools.websiteBtn",
              },
            ].map((tool) => {
              const isSelected = activeCheckTool === tool.id;
              return (
                <article
                  key={tool.id}
                  className={`bg-surface border rounded-[16px] p-5 flex flex-col justify-between gap-4 ${
                    isSelected ? "border-accent ring-1 ring-accent" : "border-border"
                  }`}
                >
                  <div className="flex flex-col gap-2">
                    <span
                      className="material-symbols-outlined text-accent text-[26px]"
                      aria-hidden="true"
                    >
                      {tool.icon}
                    </span>
                    <h3 className="text-[16px] font-semibold text-on-surface">
                      {t(tool.titleKey)}
                    </h3>
                    <p className="text-[13px] leading-[19px] text-secondary-text">
                      {t(tool.descKey)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveCheckTool(tool.id)}
                    className={`self-start px-3.5 py-2 rounded-[8px] text-[13px] font-medium cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? "bg-primary text-on-primary"
                        : "border border-border bg-background text-on-surface hover:border-accent"
                    }`}
                  >
                    {t(tool.btnKey)}
                  </button>
                </article>
              );
            })}
          </div>

          {/* Active Practical Tool Workspace */}
          {activeCheckTool === "qr" && (
            <UPISafetyScanner
              t={t}
              onAskGuardian={handleOpenCoolingOffForGuardian}
              onReportSuspiciousQr={handleReportSuspiciousQr}
              onInspectNonUpiUrl={handleInspectNonUpiUrl}
              onOpenEmergencyHelp={() => setActiveTab("emergency")}
            />
          )}

          {activeCheckTool === "upi" && (
            <ScamRegistrySearch
              t={t}
              initialType={registryPrefill.type}
              initialQuery={registryPrefill.query}
              refreshSignal={registryRefreshSignal}
              onAskGuardian={handleOpenCoolingOffForGuardian}
            />
          )}

          {activeCheckTool === "message" && <MessageChecker t={t} />}

          {activeCheckTool === "website" && (
            <WebsiteChecker t={t} initialUrl={prefilledWebsiteUrl} />
          )}
        </div>
      )}

      {/* TAB 2: COMMUNITY ALERTS (REGISTRY + REPORT FORM + GOA ALERTS) */}
      {activeTab === "alerts" && (
        <div className="flex flex-col gap-8">
          <ScamRegistrySearch
            t={t}
            initialType={registryPrefill.type}
            initialQuery={registryPrefill.query}
            refreshSignal={registryRefreshSignal}
            onAskGuardian={handleOpenCoolingOffForGuardian}
          />

          {/* Toggle & Community Scam Report Form */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[20px] font-semibold text-on-surface">
                  Report a Suspicious UPI ID, Phone, Link, or Email
                </h2>
                <p className="text-[13px] text-secondary-text">
                  Help demonstrate community scam reporting (supports ₹0 attempted scams and small amounts).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReportForm((s) => !s)}
                className="px-4 py-2.5 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                {showReportForm ? "Hide Report Form" : "Submit Community Demo Report"}
              </button>
            </div>

            {showReportForm && (
              <ScamReportForm
                t={t}
                prefilledIdentifierType={reportPrefill.type}
                prefilledIdentifier={reportPrefill.identifier}
                onReportSubmitted={(created) => {
                  setRegistryPrefill({
                    type: created.identifierType,
                    query: created.identifier,
                  });
                  setRegistryRefreshSignal((s) => s + 1);
                }}
              />
            )}
          </div>

          {/* Goa Community Cybercrime Alerts */}
          <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[20px] font-semibold text-on-surface">
                  {t("alerts.goaTitle")}
                </h2>
                <p className="text-[13px] text-secondary-text">
                  Sorted latest-first · Fictional demonstration alerts relevant to Goa residents and visitors.
                </p>
              </div>
              <span className="self-start px-3 py-1 rounded-[8px] bg-warning-light border border-border text-[12px] font-semibold text-on-warning">
                {t("alerts.demoBanner")}
              </span>
            </div>

            {/* Category & Location Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label htmlFor="goa-alert-category" className="text-[12px] font-medium text-secondary-text">
                  Filter by Category
                </label>
                <select
                  id="goa-alert-category"
                  value={alertsCategory}
                  onChange={(e) => setAlertsCategory(e.target.value)}
                  className="px-3 py-2 rounded-[8px] border border-border bg-background text-[13px] text-on-surface"
                >
                  {GOA_ALERT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="goa-alert-location" className="text-[12px] font-medium text-secondary-text">
                  Filter by Goa Location
                </label>
                <select
                  id="goa-alert-location"
                  value={alertsLocation}
                  onChange={(e) => setAlertsLocation(e.target.value)}
                  className="px-3 py-2 rounded-[8px] border border-border bg-background text-[13px] text-on-surface"
                >
                  {GOA_ALERT_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {alertsLoading && (
              <div className="p-4 rounded-[12px] bg-background border border-border text-[13px] text-secondary-text">
                {t("alerts.loading")}
              </div>
            )}

            {alertsError && (
              <div className="p-4 rounded-[12px] bg-error-light border border-error text-[13px] text-error font-medium">
                {alertsError}
              </div>
            )}

            {!alertsLoading && !alertsError && goaAlerts.length === 0 && (
              <div className="p-5 rounded-[12px] bg-background border border-border flex items-center justify-between gap-4 text-[13px] text-secondary-text">
                <span>{t("alerts.empty")}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAlertsCategory("All Categories");
                    setAlertsLocation("All Locations");
                  }}
                  className="text-accent font-medium hover:underline cursor-pointer whitespace-nowrap"
                >
                  Reset Filters
                </button>
              </div>
            )}

            {!alertsLoading && !alertsError && goaAlerts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {goaAlerts.map((alert) => (
                  <AlertCard key={alert.id} alert={alert} t={t} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: GUARDIAN MODE */}
      {activeTab === "guardian" && (
        <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] font-semibold text-on-surface">
              {t("guardian.title")}
            </h2>
            <p className="text-[14px] text-secondary-text">{t("guardian.subtitle")}</p>
          </div>

          <div className="p-4 rounded-[12px] bg-warning-light border border-warning text-[13px] font-medium text-on-surface">
            {t("guardian.cannotBlockDisclaimer")}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-surface-subtle rounded-[10px]">
              <button
                type="button"
                onClick={() => setGuardianSubTab("setup")}
                className={`px-4 py-2 rounded-[8px] text-[13px] font-medium cursor-pointer ${
                  guardianSubTab === "setup"
                    ? "bg-surface text-on-surface shadow-sm"
                    : "text-secondary-text hover:text-on-surface"
                }`}
              >
                {t("guardian.setupTab")}
              </button>
              <button
                type="button"
                onClick={() => setGuardianSubTab("view")}
                className={`px-4 py-2 rounded-[8px] text-[13px] font-medium cursor-pointer ${
                  guardianSubTab === "view"
                    ? "bg-surface text-on-surface shadow-sm"
                    : "text-secondary-text hover:text-on-surface"
                }`}
              >
                {t("guardian.viewTab")}
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                handleOpenCoolingOffForGuardian({
                  category: "Manual Guardian Safety Check",
                  requestedAmountInr: 15000,
                  identifier: "demo@bank",
                  warningReason:
                    "User paused to verify an unfamiliar payment request with a trusted family member.",
                })
              }
              className="px-4 py-2 rounded-[8px] bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 cursor-pointer"
            >
              Simulate &ldquo;{t("guardian.askBtn")}&rdquo; Flow
            </button>
          </div>

          {guardianSubTab === "setup" ? (
            <GuardianSetup
              t={t}
              state={guardianState}
              onToggleEnabled={(enabled) =>
                setGuardianState(guardianService.setEnabled(enabled))
              }
              onInviteMember={(name, rel, hint) =>
                setGuardianState(guardianService.inviteMember(name, rel, hint))
              }
              onAcceptDemoInvite={(id) =>
                setGuardianState(guardianService.acceptInvitationDemo(id))
              }
              onRemoveMember={(id) =>
                setGuardianState(guardianService.removeMember(id))
              }
              onRevokeAccess={() =>
                setGuardianState(guardianService.revokeAccess())
              }
              onUpdatePrefs={(prefs) =>
                setGuardianState(guardianService.updatePrefs(prefs))
              }
            />
          ) : (
            <GuardianView
              state={guardianState}
              onRespond={handleGuardianRespond}
            />
          )}
        </section>
      )}

      {/* TAB 4: LEARN & PRACTICE */}
      {activeTab === "learn" && (
        <div className="flex flex-col gap-6">
          <DailySafetyTip t={t} />

          <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-subtle rounded-[10px] self-start">
            {[
              { id: "cards" as const, label: "Cybercrime Awareness Cards (10)" },
              { id: "simulator" as const, label: "Can You Spot the Scam? (10)" },
              { id: "messages" as const, label: "Fake Message Demos (5)" },
              { id: "videos" as const, label: "Awareness Videos (8)" },
            ].map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setLearnSection(sub.id)}
                className={`px-4 py-2 rounded-[8px] text-[13px] font-medium cursor-pointer whitespace-nowrap ${
                  learnSection === sub.id
                    ? "bg-surface text-on-surface shadow-sm"
                    : "text-secondary-text hover:text-on-surface"
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {learnSection === "cards" && <AwarenessCard />}
          {learnSection === "simulator" && <ScamSimulator t={t} />}
          {learnSection === "messages" && <ScamMessageDemo t={t} />}
          {learnSection === "videos" && <AwarenessVideo t={t} />}
        </div>
      )}

      {/* TAB 5: EMERGENCY HELP */}
      {activeTab === "emergency" && (
        <EmergencyHelp
          t={t}
          tList={tList}
          hasGuardianAvailable={hasGuardianAvailable}
          onReportIncident={onReportIncident}
          onRequestGuardianHelp={() => {
            setActiveTab("guardian");
            setGuardianSubTab("setup");
            handleOpenCoolingOffForGuardian({
              category: "Emergency Assistance Request",
              requestedAmountInr: null,
              identifier: "Unverified contact",
              warningReason:
                "User requested immediate family assistance from Emergency Help.",
            });
          }}
        />
      )}

      {/* Optional 10-Second Dismissible Cooling-Off Dialog */}
      <CoolingOffDialog
        isOpen={Boolean(coolingContext)}
        t={t}
        userDisplayName={displayUserName}
        members={guardianState.members}
        pendingContext={coolingContext}
        onDismiss={() => setCoolingContext(null)}
        onConfirmSend={handleConfirmGuardianRequest}
        onOpenEmergency={() => {
          setCoolingContext(null);
          setActiveTab("emergency");
        }}
      />
    </main>
  );
}
