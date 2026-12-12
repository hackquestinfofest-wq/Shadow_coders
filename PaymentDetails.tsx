import type {
  QrSafetyTier,
  RegistrySearchSummary,
  UpiPaymentDetails,
  UrlReputationCheckResponse,
} from "../types/awareness";
import type { UnifiedQrVerdict } from "../utils/qrVerdict";
import { RiskBadge } from "./RiskBadge";

interface PaymentDetailsProps {
  details: UpiPaymentDetails;
  verdict: UnifiedQrVerdict;
  registrySummary: RegistrySearchSummary | null;
  registryChecked: boolean;
  urlResult?: UrlReputationCheckResponse | null;
  isChecking?: boolean;
  t: (key: string, fallback?: string) => string;
  onCancelStaySafe: () => void;
  onCheckRecipientReports: () => void;
  onAskGuardian: () => void;
  onReportSuspicious: () => void;
  onScanAnother: () => void;
  onInspectNonUpiUrl?: (url: string) => void;
  onConsentSensitiveUrlCheck?: () => void;
  onOpenEmergencyHelp?: () => void;
}

const TIER_STYLES: Record<
  QrSafetyTier,
  {
    banner: string;
    badge: string;
    iconColor: string;
    icon: string;
    tierTag: string;
  }
> = {
  green: {
    banner: "bg-success-light border-success",
    badge: "bg-success text-on-success border-success",
    iconColor: "text-success",
    icon: "verified_user",
    tierTag: "GREEN — Safe Checks Passed",
  },
  yellow: {
    banner: "bg-warning-light border-warning",
    badge: "bg-warning text-on-primary border-warning",
    iconColor: "text-warning",
    icon: "warning",
    tierTag: "YELLOW — Caution Recommended",
  },
  red: {
    banner: "bg-error-light border-error",
    badge: "bg-error text-on-error border-error",
    iconColor: "text-error",
    icon: "gpp_bad",
    tierTag: "RED — Dangerous Payload Blocked",
  },
  grey: {
    banner: "bg-surface-subtle border-border",
    badge: "bg-surface text-secondary-text border-border",
    iconColor: "text-secondary-text",
    icon: "help",
    tierTag: "GREY — Incomplete Verification",
  },
};

function describeThreatHuman(code: string): string {
  switch (code.toUpperCase()) {
    case "SOCIAL_ENGINEERING":
      return "Phishing / Social Engineering (tricking users into sharing passwords, OTPs, or money)";
    case "MALWARE":
      return "Malware Threat (distributes harmful software)";
    case "UNWANTED_SOFTWARE":
      return "Unwanted Software (deceptive downloads or modifications)";
    case "POTENTIALLY_HARMFUL_APPLICATION":
      return "Potentially Harmful Application Source";
    default:
      return code;
  }
}

export function PaymentDetails({
  details,
  verdict,
  registrySummary,
  registryChecked,
  urlResult = null,
  isChecking = false,
  t,
  onCancelStaySafe,
  onCheckRecipientReports,
  onAskGuardian,
  onReportSuspicious,
  onScanAnother,
  onInspectNonUpiUrl,
  onConsentSensitiveUrlCheck,
  onOpenEmergencyHelp,
}: PaymentDetailsProps) {
  const inputTypeLabel = t(details.detectedInputLabelKey);
  const tierStyle = TIER_STYLES[verdict.tier];
  const isUrlInput =
    details.inputKind === "website_qr" || details.inputKind === "http_url";
  const effectiveRegistry = isUrlInput ? urlResult?.registry ?? null : registrySummary;
  const effectiveReportCount = effectiveRegistry
    ? effectiveRegistry.totalReports
    : null;

  const recommendedActions: string[] = urlResult?.recommendations?.length
    ? urlResult.recommendations
    : verdict.tier === "red"
    ? [
        "Do NOT open this destination, authorize any payment, or install files from it.",
        "Call 1930 or use Emergency Help immediately if anyone is pressuring you to scan or pay.",
        "Keep the decoded text unexecuted and report the suspicious identifier below.",
      ]
    : verdict.tier === "yellow"
    ? [
        "Pause and verify the recipient or website independently via an official website or phone number.",
        "Ask a trusted family member using Ask My Guardian before making any payment.",
        "Never share OTPs, banking passwords, or your UPI PIN to receive money.",
      ]
    : verdict.tier === "grey"
    ? [
        "Verification could not finish cleanly — do NOT treat this QR code as safe.",
        "Confirm who sent this QR code and verify the exact payee or website independently.",
      ]
    : [
        "No known threats were found in automated checks, which still does NOT guarantee safety or official bank ownership.",
        "Double-check the UPI ID or website spelling before taking any action.",
      ];

  return (
    <div className="bg-background border border-border rounded-[16px] p-6 flex flex-col gap-5">
      {/* 1. Prominent 4-Tier Classification Banner (Color + Icon + Text) */}
      {isChecking ? (
        <div
          role="status"
          className="p-4 rounded-[12px] border border-border bg-surface-subtle flex items-center gap-3"
        >
          <span className="material-symbols-outlined text-accent text-[22px]" aria-hidden="true">
            hourglass_top
          </span>
          <div className="flex flex-col">
            <span className="text-[14px] font-semibold text-on-surface">
              Running Fail-Closed Security Verification...
            </span>
            <span className="text-[12px] text-secondary-text">
              Checking decoded QR content against local payload rules, Community Scam Registry, and Google Safe Browsing (where applicable).
            </span>
          </div>
        </div>
      ) : (
        <div
          role="region"
          aria-label="QR Safety Verdict"
          className={`p-4 rounded-[12px] border flex flex-col gap-2 ${tierStyle.banner}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`material-symbols-outlined text-[24px] shrink-0 ${tierStyle.iconColor}`}
                aria-hidden="true"
              >
                {tierStyle.icon}
              </span>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-secondary-text block">
                  {tierStyle.tierTag} · QR Type: {inputTypeLabel}
                </span>
                <h3 className="text-[18px] font-semibold text-on-surface">
                  {verdict.label}
                </h3>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] border text-[12px] font-semibold ${tierStyle.badge}`}
            >
              <span>{verdict.label}</span>
            </span>
          </div>

          <p className="text-[14px] font-semibold text-on-surface pl-8">
            {verdict.headlineMessage}
          </p>
        </div>
      )}

      {/* 2. Section 6 Metadata Summary Grid (Always populated where applicable) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[12px]">
        <div className="p-3 rounded-[10px] bg-surface border border-border">
          <span className="text-secondary-text block">QR Code Type</span>
          <strong className="text-[13px] text-on-surface block mt-0.5">
            {inputTypeLabel}
          </strong>
        </div>

        <div className="p-3 rounded-[10px] bg-surface border border-border">
          <span className="text-secondary-text block">Community Scam Reports</span>
          <strong className="text-[13px] text-on-surface tabular-nums block mt-0.5">
            {isChecking
              ? "Checking..."
              : effectiveReportCount !== null
              ? `${effectiveReportCount} matching report(s)`
              : "Not applicable / N/A"}
          </strong>
        </div>

        <div className="p-3 rounded-[10px] bg-surface border border-border">
          <span className="text-secondary-text block">Security Verification Source</span>
          <strong className="text-[12px] text-on-surface block mt-0.5">
            {verdict.verificationSource}
          </strong>
        </div>

        <div className="p-3 rounded-[10px] bg-surface border border-border">
          <span className="text-secondary-text block">Verification Timestamp</span>
          <strong className="text-[12px] text-on-surface tabular-nums block mt-0.5">
            {verdict.verifiedAt}
          </strong>
        </div>
      </div>

      {/* 3. Website / URL Inspection Details */}
      {isUrlInput && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-[10px] bg-surface border border-border">
              <span className="text-[12px] text-secondary-text block">
                {t("websiteChecker.enteredLabel")}
              </span>
              <code className="font-mono text-[12px] break-all text-on-surface block mt-0.5">
                {details.extractedUrl || details.rawInput}
              </code>
            </div>

            <div className="p-3.5 rounded-[10px] bg-surface border border-border">
              <span className="text-[12px] text-secondary-text block">
                {t("websiteChecker.domainLabel")}
              </span>
              <code className="font-mono text-[14px] font-semibold text-on-surface break-all block mt-0.5">
                {urlResult?.extractedDomain || "Checking domain..."}
              </code>
              <span className="text-[11px] text-secondary-text block mt-0.5">
                {urlResult
                  ? urlResult.usesHttps
                    ? "Protocol: HTTPS (HTTPS alone never guarantees safety)"
                    : "Protocol: Unencrypted HTTP"
                  : "Never automatically opened"}
              </span>
            </div>
          </div>

          {!isChecking && urlResult && (
            <>
              {(urlResult.provider.threatTypes.length > 0 ||
                urlResult.error ||
                urlResult.requiresSensitiveConsent) && (
                <div className="p-4 rounded-[12px] bg-surface border border-border flex flex-col gap-2">
                  <span className="text-[13px] font-semibold text-on-surface">
                    Security API &amp; Threat Details
                  </span>

                  {urlResult.provider.threatTypes.length > 0 && (
                    <ul className="list-disc pl-5 text-[13px] text-error font-medium space-y-1">
                      {urlResult.provider.threatTypes.map((code) => (
                        <li key={code}>{describeThreatHuman(code)}</li>
                      ))}
                    </ul>
                  )}

                  {urlResult.error && (
                    <p className="text-[13px] text-on-surface">{urlResult.error}</p>
                  )}

                  {urlResult.requiresSensitiveConsent && onConsentSensitiveUrlCheck && (
                    <div>
                      <button
                        type="button"
                        onClick={onConsentSensitiveUrlCheck}
                        className="px-3.5 py-2 rounded-[8px] border border-border bg-background text-[12px] font-medium text-on-surface hover:bg-surface-subtle cursor-pointer"
                      >
                        Confirm &amp; Check Full Link with Google Safe Browsing
                      </button>
                    </div>
                  )}
                </div>
              )}

              {urlResult.structural.indicators.length > 0 && (
                <div className="p-4 rounded-[12px] bg-warning-light border border-warning flex flex-col gap-2">
                  <span className="text-[14px] font-semibold text-on-surface">
                    Detected Security Threats &amp; Warning Signs ({urlResult.structural.indicators.length})
                  </span>
                  <ul className="space-y-2">
                    {urlResult.structural.indicators.map((ind) => (
                      <li
                        key={ind.id}
                        className="p-3 rounded-[8px] bg-surface border border-border"
                      >
                        <p className="text-[13px] font-semibold text-on-surface">
                          {ind.fallbackTitle}
                        </p>
                        <p className="text-[12px] text-secondary-text">
                          {ind.fallbackExplanation}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {urlResult.registry && urlResult.registry.totalReports > 0 && (
                <div className="p-4 rounded-[12px] bg-error-light border border-error flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-on-surface">
                      Community Scam Registry Match: {urlResult.registry.totalReports} report(s)
                    </span>
                    <RiskBadge
                      status={urlResult.registry.status}
                      label={t(`registry.badges.${urlResult.registry.status}`)}
                    />
                  </div>
                  <p className="text-[13px] text-on-surface">
                    Combined reported loss: ₹
                    {urlResult.registry.combinedLossInr.toLocaleString("en-IN")} · Locations:{" "}
                    {urlResult.registry.locations.join(", ")}
                  </p>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* 4. Non-URL Dangerous / Malformed / Unsupported Payloads */}
      {!isUrlInput && !details.isValidPaymentRequest && (
        <div className="flex flex-col gap-3">
          {verdict.threatsAndWarnings.length > 0 && (
            <div
              className={`p-4 rounded-[12px] border flex flex-col gap-2 ${
                verdict.tier === "red"
                  ? "bg-error-light border-error"
                  : "bg-warning-light border-warning"
              }`}
            >
              <span className="text-[14px] font-semibold text-on-surface">
                Detected Issues &amp; Security Reasons
              </span>
              <p className="text-[13px] text-on-surface">
                {details.parseErrorKey ? t(details.parseErrorKey) : t("scanner.errorNotUpi")}
              </p>
              <ul className="list-disc pl-5 text-[13px] text-on-surface space-y-1">
                {verdict.threatsAndWarnings.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              {details.scheme && (
                <p className="text-[12px] font-medium text-on-surface">
                  Detected scheme: <code className="font-mono">{details.scheme}:</code>
                </p>
              )}
            </div>
          )}

          <div className="p-3 rounded-[8px] bg-surface border border-border">
            <span className="text-[11px] font-medium text-secondary-text block mb-1">
              Decoded payload (non-clickable plain text — never executed or opened):
            </span>
            <code className="font-mono text-[12px] break-all text-on-surface">
              {details.rawInput}
            </code>
          </div>

          {!isChecking && registryChecked && registrySummary && (
            <div
              className={`p-4 rounded-[12px] border flex flex-col gap-2 ${
                registrySummary.totalReports > 0
                  ? "bg-error-light border-error"
                  : "bg-surface border-border"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-on-surface">
                  Community Scam Registry Result for {registrySummary.query}
                </span>
                <RiskBadge
                  status={registrySummary.status}
                  label={t(`registry.badges.${registrySummary.status}`)}
                />
              </div>
              <p className="text-[13px] text-on-surface">
                {registrySummary.totalReports > 0
                  ? `${registrySummary.totalReports} matching report(s), combined reported loss: ₹${registrySummary.combinedLossInr.toLocaleString("en-IN")} (${registrySummary.locations.join(", ")}).`
                  : t("registry.noMatchNotice")}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 5. Valid UPI Payment Request Fields + Warnings + Registry */}
      {details.isValidPaymentRequest && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-3.5 rounded-[10px] bg-surface border border-border">
              <span className="text-[12px] text-secondary-text block">
                {t("scanner.recipientLabel")}
              </span>
              <span className="text-[15px] font-semibold text-on-surface block mt-0.5">
                {details.recipientName || "Not provided in QR"}
              </span>
              {details.recipientName && (
                <span className="text-[11px] text-secondary-text block mt-0.5">
                  {t("scanner.unverifiedNameNote")}
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-[10px] bg-surface border border-border">
              <span className="text-[12px] text-secondary-text block">
                {t("scanner.upiIdLabel")}
              </span>
              <span className="font-mono text-[14px] font-semibold text-on-surface break-all block mt-0.5">
                {details.recipientUpiId}
              </span>
            </div>

            <div className="p-3.5 rounded-[10px] bg-surface border border-border">
              <span className="text-[12px] text-secondary-text block">
                {t("scanner.amountLabel")}
              </span>
              <span className="font-mono text-[16px] font-semibold text-on-surface tabular-nums block mt-0.5">
                {details.amountFormatted}
              </span>
            </div>

            {details.currency && (
              <div className="p-3.5 rounded-[10px] bg-surface border border-border">
                <span className="text-[12px] text-secondary-text block">
                  {t("scanner.currencyLabel")}
                </span>
                <span className="text-[13px] font-medium text-on-surface">
                  {details.currency}
                </span>
              </div>
            )}

            {details.transactionNote && (
              <div className="p-3.5 rounded-[10px] bg-surface border border-border">
                <span className="text-[12px] text-secondary-text block">
                  {t("scanner.noteLabel")}
                </span>
                <span className="text-[13px] font-medium text-on-surface">
                  {details.transactionNote}
                </span>
              </div>
            )}

            {details.transactionRef && (
              <div className="p-3.5 rounded-[10px] bg-surface border border-border">
                <span className="text-[12px] text-secondary-text block">
                  {t("scanner.refLabel")}
                </span>
                <span className="font-mono text-[13px] text-on-surface">
                  {details.transactionRef}
                </span>
              </div>
            )}
          </div>

          {/* Mandatory UPI Safety Warnings (Section 9) */}
          <div className="p-4 rounded-[12px] bg-warning-light border border-warning flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <span
                className="material-symbols-outlined text-warning text-[20px] shrink-0"
                aria-hidden="true"
              >
                warning
              </span>
              <p className="text-[14px] font-semibold text-on-surface">
                {t("scanner.warningDeduct")}
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span
                className="material-symbols-outlined text-error text-[20px] shrink-0"
                aria-hidden="true"
              >
                lock
              </span>
              <p className="text-[14px] font-semibold text-on-surface">
                {t("scanner.warningPin")}
              </p>
            </div>
            <p className="text-[12px] text-secondary-text pl-7">
              {t("scanner.warningSafeScan")}
            </p>
          </div>

          {/* Registry Verification Results */}
          {!isChecking && registryChecked && registrySummary && (
            <div
              className={`p-4 rounded-[12px] border flex flex-col gap-2 ${
                registrySummary.totalReports > 0
                  ? "bg-error-light border-error"
                  : "bg-surface border-border"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[14px] font-semibold text-on-surface block">
                    Community Scam Registry Result for {registrySummary.query}
                  </span>
                  {registrySummary.verificationSource && (
                    <span className="text-[11px] text-secondary-text">
                      Source: {registrySummary.verificationSource}
                    </span>
                  )}
                </div>
                <RiskBadge
                  status={registrySummary.status}
                  label={t(`registry.badges.${registrySummary.status}`)}
                />
              </div>

              {registrySummary.status === "Unable to Verify" ? (
                <p className="text-[13px] text-error font-medium">
                  {registrySummary.errorMessage || t("registry.unableNotice")}
                </p>
              ) : registrySummary.totalReports > 0 ? (
                <>
                  <p className="text-[13px] font-medium text-on-surface">
                    {t("registry.matchNotice")}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-[12px]">
                    <div>
                      <span className="text-secondary-text block">
                        {t("registry.reportCount")}
                      </span>
                      <strong className="text-on-surface tabular-nums">
                        {registrySummary.totalReports}
                      </strong>
                    </div>
                    <div>
                      <span className="text-secondary-text block">
                        {t("registry.combinedLoss")}
                      </span>
                      <strong className="font-mono text-on-surface tabular-nums">
                        ₹{registrySummary.combinedLossInr.toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div>
                      <span className="text-secondary-text block">
                        {t("registry.locations")}
                      </span>
                      <strong className="text-on-surface">
                        {registrySummary.locations.join(", ")}
                      </strong>
                    </div>
                    <div>
                      <span className="text-secondary-text block">
                        {t("registry.lastReported")}
                      </span>
                      <strong className="text-on-surface tabular-nums">
                        {registrySummary.lastReportedDate}
                      </strong>
                    </div>
                  </div>
                  {registrySummary.categories.length > 0 && (
                    <p className="text-[12px] text-on-surface">
                      <span className="font-semibold">{t("registry.categories")}: </span>
                      {registrySummary.categories.join(" · ")}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-[13px] text-secondary-text">
                  {t("registry.noMatchNotice")}
                </p>
              )}

              <p className="text-[11px] text-secondary-text pt-1 border-t border-border">
                Note: Community registry matching is NOT official bank verification. Never share OTPs or PINs even if no reports exist.
              </p>
            </div>
          )}
        </>
      )}

      {/* 6. Recommended Safety Actions */}
      <div className="p-3.5 rounded-[10px] bg-surface border border-border flex flex-col gap-1">
        <span className="text-[12px] font-semibold text-on-surface">
          Recommended safety actions:
        </span>
        <ul className="list-disc pl-5 space-y-1 text-[13px] text-secondary-text">
          {recommendedActions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      {/* 7. Action Buttons (Disable dangerous destination actions on RED) */}
      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border">
        <button
          type="button"
          onClick={onCancelStaySafe}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            shield
          </span>
          <span>{t("scanner.actionCancelSafe")}</span>
        </button>

        {details.isValidPaymentRequest && (
          <button
            type="button"
            disabled={isChecking || verdict.tier === "red"}
            onClick={onCheckRecipientReports}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              search_check
            </span>
            <span>{t("scanner.actionCheckReports")}</span>
          </button>
        )}

        {(verdict.tier === "yellow" ||
          verdict.tier === "red" ||
          details.isValidPaymentRequest) && (
          <button
            type="button"
            onClick={onAskGuardian}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              family_restroom
            </span>
            <span>{t("scanner.actionAskGuardian")}</span>
          </button>
        )}

        {isUrlInput && details.extractedUrl && onInspectNonUpiUrl && (
          <button
            type="button"
            disabled={verdict.tier === "red"}
            onClick={() => onInspectNonUpiUrl(details.extractedUrl!)}
            title={
              verdict.tier === "red"
                ? "Disabled for safety: dangerous destinations cannot be inspected further."
                : undefined
            }
            className="px-4 py-2.5 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {verdict.tier === "red"
              ? "Blocked Destination Action"
              : "Open in Full Website Checker"}
          </button>
        )}

        {verdict.tier === "red" && onOpenEmergencyHelp && (
          <button
            type="button"
            onClick={onOpenEmergencyHelp}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-error text-on-error text-[13px] font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              emergency
            </span>
            <span>{t("brand.emergencyBannerBtn")}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onReportSuspicious}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] border border-border bg-surface text-error text-[13px] font-medium hover:bg-error-light cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            flag
          </span>
          <span>{t("scanner.actionReportSuspicious")}</span>
        </button>

        <button
          type="button"
          onClick={onScanAnother}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] border border-border bg-background text-secondary-text text-[13px] font-medium hover:text-on-surface cursor-pointer whitespace-nowrap"
        >
          <span>{t("scanner.actionScanAnother")}</span>
        </button>
      </div>
    </div>
  );
}
