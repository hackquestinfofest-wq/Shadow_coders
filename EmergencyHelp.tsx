interface EmergencyHelpProps {
  t: (key: string, fallback?: string) => string;
  tList: (key: string) => string[];
  hasGuardianAvailable: boolean;
  onReportIncident: () => void;
  onRequestGuardianHelp: () => void;
}

export function EmergencyHelp({
  t,
  tList,
  hasGuardianAvailable,
  onReportIncident,
  onRequestGuardianHelp,
}: EmergencyHelpProps) {
  const steps = tList("emergency.steps");

  return (
    <section className="bg-surface border border-error rounded-[16px] p-6 flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-error text-[28px]" aria-hidden="true">
            emergency
          </span>
          <h2 className="text-[22px] font-semibold text-on-surface">
            {t("emergency.title")}
          </h2>
        </div>
        <p className="text-[14px] text-on-surface font-medium">
          {t("emergency.urgentNotice")}
        </p>
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {steps.map((step, idx) => (
          <li
            key={step}
            className="p-4 rounded-[12px] bg-background border border-border flex items-start gap-3"
          >
            <span className="w-7 h-7 rounded-full bg-error text-on-error flex items-center justify-center text-[13px] font-semibold tabular-nums shrink-0">
              {idx + 1}
            </span>
            <span className="text-[14px] leading-[21px] font-medium text-on-surface">
              {step}
            </span>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border">
        <a
          href="tel:1930"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-[8px] bg-error text-on-error text-[14px] font-semibold hover:opacity-90 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            call
          </span>
          <span>{t("emergency.call1930")}</span>
        </a>

        <a
          href="https://cybercrime.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            open_in_new
          </span>
          <span>{t("emergency.visitOfficial")}</span>
        </a>

        <button
          type="button"
          onClick={onReportIncident}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-[8px] border border-border bg-surface text-on-surface text-[14px] font-medium hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            description
          </span>
          <span>{t("emergency.reportInternal")}</span>
        </button>

        {hasGuardianAvailable && (
          <button
            type="button"
            onClick={onRequestGuardianHelp}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-[8px] border border-border bg-accent-light text-accent text-[14px] font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              family_restroom
            </span>
            <span>{t("emergency.askGuardian")}</span>
          </button>
        )}
      </div>

      <div className="p-4 rounded-[12px] bg-warning-light border border-border text-[13px] text-on-warning font-medium">
        {t("emergency.distinctionNotice")}
      </div>
    </section>
  );
}
