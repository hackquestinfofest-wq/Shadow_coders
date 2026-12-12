import { useEffect, useState, type FormEvent } from "react";
import { registryService, validateIdentifierInput } from "../services/registry.service";
import type { IdentifierType, RegistrySearchSummary } from "../types/awareness";
import { RiskBadge } from "./RiskBadge";

interface ScamRegistrySearchProps {
  t: (key: string, fallback?: string) => string;
  initialType?: IdentifierType;
  initialQuery?: string;
  refreshSignal?: number;
  onAskGuardian?: (context: {
    category: string;
    requestedAmountInr: number | null;
    identifier: string;
    warningReason: string;
  }) => void;
}

const SAMPLE_LOOKUPS: Array<{ label: string; type: IdentifierType; query: string }> = [
  { label: "demo@bank (UPI)", type: "upi", query: "demo@bank" },
  { label: "+91 98200 11142 (Phone)", type: "phone", query: "+91 98200 11142" },
  { label: "echallan-parivahan-pay.co (Website)", type: "website", query: "echallan-parivahan-pay.co" },
  { label: "support-refund@mail-example.org (Email)", type: "email", query: "support-refund@mail-example.org" },
];

export function ScamRegistrySearch({
  t,
  initialType = "upi",
  initialQuery = "",
  refreshSignal = 0,
  onAskGuardian,
}: ScamRegistrySearchProps) {
  const [identifierType, setIdentifierType] = useState<IdentifierType>(initialType);
  const [query, setQuery] = useState(initialQuery);
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [summary, setSummary] = useState<RegistrySearchSummary | null>(null);

  const runSearch = async (targetType: IdentifierType, targetQuery: string) => {
    setValidationError(null);
    setServiceError(null);

    const check = validateIdentifierInput(targetType, targetQuery);
    if (!check.valid) {
      setSummary(null);
      setValidationError(t(check.errorKey || "registry.validation.empty"));
      return;
    }

    setIsLoading(true);
    try {
      const result = await registryService.searchIdentifier(targetType, targetQuery);
      setSummary(result);
    } catch {
      setServiceError("Could not query the demonstration registry. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setIdentifierType(initialType);
      setQuery(initialQuery);
      void runSearch(initialType, initialQuery);
    }
  }, [initialType, initialQuery]);

  useEffect(() => {
    if (refreshSignal > 0 && summary) {
      void runSearch(summary.identifierType, summary.query);
    }
  }, [refreshSignal]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(identifierType, query);
  };

  const handleClear = () => {
    setQuery("");
    setValidationError(null);
    setServiceError(null);
    setSummary(null);
  };

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-accent text-[22px]" aria-hidden="true">
              manage_search
            </span>
            <h3 className="text-[20px] font-semibold text-on-surface">
              {t("registry.title")}
            </h3>
          </div>
          <p className="text-[14px] text-secondary-text">{t("registry.subtitle")}</p>
        </div>
        <span className="self-start px-3 py-1 rounded-[8px] bg-warning-light border border-border text-[11px] font-semibold text-on-warning whitespace-nowrap">
          {t("registry.demoBadge")}
        </span>
      </div>

      {/* Quick sample pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-medium text-secondary-text">Try demo entries:</span>
        {SAMPLE_LOOKUPS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => {
              setIdentifierType(sample.type);
              setQuery(sample.query);
              void runSearch(sample.type, sample.query);
            }}
            className="px-3 py-1.5 rounded-[8px] border border-border bg-background text-[12px] font-medium text-on-surface hover:border-accent cursor-pointer whitespace-nowrap"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {/* Search Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-3 flex flex-col gap-1">
          <label htmlFor="registry-id-type" className="text-[12px] font-medium text-secondary-text">
            Identifier Type
          </label>
          <select
            id="registry-id-type"
            value={identifierType}
            onChange={(e) => {
              setIdentifierType(e.target.value as IdentifierType);
              setValidationError(null);
            }}
            className="px-3 py-2.5 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
          >
            <option value="upi">{t("registry.typeUpi")}</option>
            <option value="phone">{t("registry.typePhone")}</option>
            <option value="website">{t("registry.typeWebsite")}</option>
            <option value="email">{t("registry.typeEmail")}</option>
          </select>
        </div>

        <div className="md:col-span-5 flex flex-col gap-1">
          <label htmlFor="registry-query" className="text-[12px] font-medium text-secondary-text">
            Identifier to Check
          </label>
          <input
            id="registry-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("registry.searchPlaceholder")}
            className="px-3.5 py-2.5 rounded-[8px] border border-border bg-background font-mono text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div className="md:col-span-4 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {t("registry.searchBtn")}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="px-3.5 py-2.5 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            {t("registry.clearBtn")}
          </button>
        </div>
      </form>

      {/* Validation / Loading / Error States */}
      {validationError && (
        <div
          role="alert"
          className="p-3.5 rounded-[10px] bg-warning-light border border-warning flex items-center gap-2 text-[13px] font-medium text-on-surface"
        >
          <span className="material-symbols-outlined text-warning text-[18px]" aria-hidden="true">
            warning
          </span>
          <span>{validationError}</span>
        </div>
      )}

      {serviceError && (
        <div
          role="alert"
          className="p-3.5 rounded-[10px] bg-error-light border border-error flex items-center justify-between gap-2 text-[13px] text-error font-medium"
        >
          <span>{serviceError}</span>
          <button
            type="button"
            onClick={() => void runSearch(identifierType, query)}
            className="underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {isLoading && (
        <div className="p-4 rounded-[12px] bg-background border border-border text-[13px] text-secondary-text">
          {t("registry.loading")}
        </div>
      )}

      {/* Results */}
      {!isLoading && summary && (
        <div
          className={`p-5 rounded-[12px] border flex flex-col gap-4 ${
            summary.totalReports > 0
              ? "bg-warning-light border-warning"
              : "bg-background border-border"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[12px] text-secondary-text block">
                Checked identifier ({summary.identifierType.toUpperCase()})
              </span>
              <code className="font-mono text-[15px] font-semibold text-on-surface">
                {summary.query}
              </code>
            </div>
            <RiskBadge
              status={summary.status}
              label={t(`registry.badges.${summary.status}`)}
            />
          </div>

          <p className="text-[14px] font-medium text-on-surface">
            {summary.status === "Unable to Verify" && summary.errorMessage
              ? summary.errorMessage
              : t(summary.guidanceKey)}
          </p>

          {summary.verificationSource && (
            <span className="text-[11px] text-secondary-text">
              Source: {summary.verificationSource} · Not official bank verification.
            </span>
          )}

          {summary.totalReports > 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3 rounded-[8px] bg-surface border border-border">
                  <span className="text-[12px] text-secondary-text block">
                    {t("registry.reportCount")}
                  </span>
                  <strong className="text-[16px] text-on-surface tabular-nums">
                    {summary.totalReports}
                  </strong>
                </div>
                <div className="p-3 rounded-[8px] bg-surface border border-border">
                  <span className="text-[12px] text-secondary-text block">
                    {t("registry.combinedLoss")}
                  </span>
                  <strong className="font-mono text-[16px] text-on-surface tabular-nums">
                    ₹{summary.combinedLossInr.toLocaleString("en-IN")}
                  </strong>
                </div>
                <div className="p-3 rounded-[8px] bg-surface border border-border">
                  <span className="text-[12px] text-secondary-text block">
                    {t("registry.locations")}
                  </span>
                  <strong className="text-[13px] text-on-surface">
                    {summary.locations.join(", ")}
                  </strong>
                </div>
                <div className="p-3 rounded-[8px] bg-surface border border-border">
                  <span className="text-[12px] text-secondary-text block">
                    {t("registry.lastReported")}
                  </span>
                  <strong className="text-[13px] text-on-surface tabular-nums">
                    {summary.lastReportedDate}
                  </strong>
                </div>
              </div>

              <div className="text-[12px] text-on-surface">
                <span className="font-semibold">{t("registry.categories")}: </span>
                <span>{summary.categories.join(" · ")}</span>
              </div>

              {/* Matching fictional records (anonymized — no private reporter info) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {summary.records.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-[10px] bg-surface border border-border flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="font-semibold text-on-surface">
                        {rec.scamCategory}
                      </span>
                      <span className="font-mono font-semibold text-on-surface tabular-nums">
                        ₹{rec.reportedLossInr.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <p className="text-[12px] text-secondary-text">{rec.description}</p>
                    <span className="text-[11px] text-secondary-text">
                      Location: {rec.location} · Date: {rec.incidentDate}
                      {rec.isUserSubmittedDemo ? " · Added locally (Demo)" : " · Fictional Demo"}
                    </span>
                  </div>
                ))}
              </div>

              {onAskGuardian && (
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onAskGuardian({
                        category: `Registry Match (${summary.categories[0] || "Community Report"})`,
                        requestedAmountInr: null,
                        identifier: summary.query,
                        warningReason: `${summary.totalReports} fictional demonstration report(s) found for ${summary.query} totalling ₹${summary.combinedLossInr.toLocaleString("en-IN")}.`,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-surface border border-border text-[13px] font-medium text-on-surface hover:bg-surface-subtle cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      family_restroom
                    </span>
                    <span>{t("guardian.askBtn")}</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Risk Indicator Legend */}
      <div className="p-4 rounded-[12px] bg-background border border-border flex flex-col gap-2">
        <span className="text-[12px] font-semibold text-on-surface">
          Risk Indicator Guide (No arbitrary fraud scores or criminal labels)
        </span>
        <div className="flex flex-wrap gap-2">
          <RiskBadge status="No Known Reports" label={t("registry.badges.No Known Reports")} />
          <RiskBadge status="Caution" label={t("registry.badges.Caution")} />
          <RiskBadge status="Elevated Concern" label={t("registry.badges.Elevated Concern")} />
          <RiskBadge status="Official Warning" label={t("registry.badges.Official Warning")} />
        </div>
        <p className="text-[11px] text-secondary-text">
          Note: Fictional or unverified demonstration records are never assigned &ldquo;Official Warning&rdquo;.
        </p>
      </div>
    </section>
  );
}
