import { useEffect, useRef, useState } from "react";
import { checkWebsiteReputation } from "../services/urlCheck.service";
import type {
  UrlReputationCheckResponse,
  UrlReputationVerdict,
} from "../types/awareness";
import { normalizeUrlForParsing } from "../utils/urlValidation";
import { RiskBadge } from "./RiskBadge";

interface WebsiteCheckerProps {
  t: (key: string, fallback?: string) => string;
  initialUrl?: string | null;
}

const SAMPLE_URLS = [
  {
    label: "Lookalike Challan Link",
    url: "http://echallan-parivahan-pay.co/fine",
  },
  {
    label: "Official Cybercrime Portal",
    url: "https://cybercrime.gov.in",
  },
  {
    label: "IP + APK Link",
    url: "http://192.0.2.45/update-bill.apk",
  },
];

const VERDICT_BOX_STYLES: Record<UrlReputationVerdict, string> = {
  "No Known Threats Detected": "bg-success-light border-success",
  "Suspicious Link": "bg-warning-light border-warning",
  "Known Dangerous Link": "bg-error-light border-error",
  "Unable to Verify": "bg-surface-subtle border-border",
};

export function WebsiteChecker({ t, initialUrl }: WebsiteCheckerProps) {
  const [urlInput, setUrlInput] = useState(initialUrl || "");
  const [result, setResult] = useState<UrlReputationCheckResponse | null>(null);
  const [formatError, setFormatError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const requestSeqRef = useRef(0);

  const runCheck = async (target: string, sensitiveConsent = false) => {
    const trimmed = target.trim();
    if (!normalizeUrlForParsing(trimmed)) {
      setResult(null);
      setFormatError(t("websiteChecker.invalidFormat"));
      return;
    }

    const seq = ++requestSeqRef.current;
    setFormatError(null);
    setIsChecking(true);
    try {
      const response = await checkWebsiteReputation(trimmed, sensitiveConsent);
      if (requestSeqRef.current !== seq) return;
      setResult(response);
    } finally {
      if (requestSeqRef.current === seq) {
        setIsChecking(false);
      }
    }
  };

  useEffect(() => {
    if (initialUrl) {
      setUrlInput(initialUrl);
      void runCheck(initialUrl, false);
    }
  }, [initialUrl]);

  const handleCheck = () => {
    if (isChecking) return;
    void runCheck(urlInput, false);
  };

  const handleClear = () => {
    requestSeqRef.current += 1;
    setUrlInput("");
    setFormatError(null);
    setResult(null);
    setIsChecking(false);
  };

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-accent text-[22px]" aria-hidden="true">
            language
          </span>
          <h3 className="text-[20px] font-semibold text-on-surface">
            {t("websiteChecker.title")}
          </h3>
        </div>
        <p className="text-[14px] text-secondary-text">{t("websiteChecker.subtitle")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-medium text-secondary-text">Try safe examples:</span>
        {SAMPLE_URLS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            disabled={isChecking}
            onClick={() => {
              setUrlInput(sample.url);
              void runCheck(sample.url, false);
            }}
            className="px-3 py-1.5 rounded-[8px] border border-border bg-background text-[12px] font-medium text-on-surface hover:border-accent disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {sample.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          aria-label={t("websiteChecker.title")}
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleCheck();
            }
          }}
          placeholder="Paste suspicious link without opening (e.g. http://echallan-parivahan-pay.co/fine)"
          className="flex-1 px-3.5 py-2.5 rounded-[8px] border border-border bg-background font-mono text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
        />
        <button
          type="button"
          disabled={isChecking}
          onClick={handleCheck}
          className="px-5 py-2.5 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          {isChecking ? "Checking..." : t("websiteChecker.checkBtn")}
        </button>
        <button
          type="button"
          onClick={handleClear}
          className="px-4 py-2.5 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
        >
          {t("websiteChecker.clearBtn")}
        </button>
      </div>

      {formatError && (
        <div
          role="alert"
          className="p-4 rounded-[12px] border border-error bg-error-light flex items-start gap-2 text-[14px] font-medium text-error"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            error
          </span>
          <span>{formatError}</span>
        </div>
      )}

      {isChecking && (
        <div
          role="status"
          className="p-4 rounded-[12px] border border-border bg-background text-[13px] text-secondary-text"
        >
          Checking URL via Google Safe Browsing API, Community Scam Registry, and structural URL rules without opening the website...
        </div>
      )}

      {!isChecking && result && (
        <div className="p-5 rounded-[12px] border border-border bg-background flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-[8px] bg-surface border border-border">
              <span className="text-[12px] text-secondary-text block">
                {t("websiteChecker.enteredLabel")}
              </span>
              <code className="font-mono text-[12px] break-all text-on-surface">
                {result.enteredAddress}
              </code>
            </div>
            <div className="p-3 rounded-[8px] bg-surface border border-border">
              <span className="text-[12px] text-secondary-text block">
                {t("websiteChecker.domainLabel")}
              </span>
              <code className="font-mono text-[13px] font-semibold text-on-surface">
                {result.extractedDomain}
              </code>
            </div>
          </div>

          <div
            className={`p-4 rounded-[10px] border flex flex-col gap-2 ${
              VERDICT_BOX_STYLES[result.status]
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[15px] font-semibold text-on-surface">
                {result.status}
              </span>
              <span className="text-[11px] text-secondary-text">
                Source: {result.verificationSource}
              </span>
            </div>

            {result.provider.threatTypes.length > 0 && (
              <ul className="list-disc pl-5 text-[13px] font-medium text-error">
                {result.provider.threatTypes.map((code) => (
                  <li key={code}>Threat detected: {code}</li>
                ))}
              </ul>
            )}

            {result.error && <p className="text-[13px] text-on-surface">{result.error}</p>}

            {result.requiresSensitiveConsent && (
              <div>
                <button
                  type="button"
                  onClick={() => void runCheck(result.enteredAddress, true)}
                  className="px-3.5 py-2 rounded-[8px] border border-border bg-surface text-[12px] font-medium text-on-surface hover:bg-surface-subtle cursor-pointer"
                >
                  Confirm &amp; Check Full Link with Google Safe Browsing
                </button>
              </div>
            )}
          </div>

          {result.structural.indicators.length > 0 ? (
            <div className="p-4 rounded-[10px] bg-warning-light border border-warning flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-warning text-[20px]" aria-hidden="true">
                  warning
                </span>
                <span className="text-[15px] font-semibold text-on-surface">
                  {result.structural.indicators.length} Warning Indicator(s) Detected
                </span>
              </div>
              <ul className="space-y-2">
                {result.structural.indicators.map((ind) => (
                  <li key={ind.id} className="p-3 rounded-[8px] bg-surface border border-border">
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
          ) : (
            <div className="p-4 rounded-[10px] bg-surface border border-border flex items-center gap-2 text-[14px] text-on-surface">
              <span className="material-symbols-outlined text-accent text-[20px]" aria-hidden="true">
                info
              </span>
              <span>
                No predefined URL structure warning triggered, but always verify website ownership independently.
              </span>
            </div>
          )}

          {result.registry && result.registry.totalReports > 0 && (
            <div className="p-4 rounded-[10px] bg-error-light border border-error flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-on-surface">
                {t("registry.matchNotice")} ({result.registry.totalReports} report(s))
              </span>
              <RiskBadge
                status={result.registry.status}
                label={t(`registry.badges.${result.registry.status}`)}
              />
            </div>
          )}

          <div className="p-3.5 rounded-[8px] bg-surface border border-border flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface">
              Recommended safety actions:
            </span>
            <ul className="list-disc pl-5 space-y-1 text-[13px] text-secondary-text">
              {result.recommendations.map((rec) => (
                <li key={rec}>{rec}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <p className="text-[12px] text-secondary-text">{t("websiteChecker.neverOpenNote")}</p>
    </section>
  );
}
