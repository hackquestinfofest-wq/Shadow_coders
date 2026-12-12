import { DAILY_SAFETY_TIPS_30 } from "../data/safetyTips";
import { getDailySafetyTip } from "../utils/dailyTip";

interface DailySafetyTipProps {
  t: (key: string, fallback?: string) => string;
}

export function DailySafetyTip({ t }: DailySafetyTipProps) {
  const { tip, dateKey, index } = getDailySafetyTip(DAILY_SAFETY_TIPS_30);

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-accent text-[20px]" aria-hidden="true">
            tips_and_updates
          </span>
          <h3 className="text-[17px] font-semibold text-on-surface">
            {t("learn.dailyTipTitle")}
          </h3>
        </div>
        <span className="text-[12px] font-medium text-secondary-text tabular-nums">
          Tip #{index + 1} of {DAILY_SAFETY_TIPS_30.length} · {dateKey} (IST)
        </span>
      </div>

      <p className="text-[16px] leading-[24px] font-medium text-on-surface">
        &ldquo;{tip.text}&rdquo;
      </p>

      <span className="text-[12px] font-medium text-accent">
        Topic: {tip.context} · Same tip displays all day (Asia/Kolkata)
      </span>
    </section>
  );
}
