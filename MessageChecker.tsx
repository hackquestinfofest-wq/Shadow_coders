import { useState } from "react";
import type { MessageAnalysisResult } from "../types/awareness";
import { analyzeSuspiciousMessage } from "../utils/messageRules";

interface MessageCheckerProps {
  t: (key: string, fallback?: string) => string;
}

const EXAMPLE_MESSAGES = [
  {
    id: "electricity-apk",
    labelKey: "messageChecker.exampleBtn",
    fallbackLabel: "Load Electricity APK Example",
    text: "Your electricity connection will be disconnected tonight. Install the attached APK immediately.",
  },
  {
    id: "upi-refund",
    labelKey: "messageChecker.exampleRefund",
    fallbackLabel: "Load UPI Refund Example",
    text: "Duplicate bill refund Rs. 4,500 approved. Accept collect request on demo@bank and enter your UPI PIN to receive money.",
  },
  {
    id: "benign-notice",
    labelKey: "messageChecker.exampleBenign",
    fallbackLabel: "Load Safe Reminder Example",
    text: "Bank Reminder: Never share your OTP or UPI PIN with anyone. Your monthly statement is ready.",
  },
];

export function MessageChecker({ t }: MessageCheckerProps) {
  const [messageText, setMessageText] = useState(EXAMPLE_MESSAGES[0].text);
  const [result, setResult] = useState<MessageAnalysisResult | null>(() =>
    analyzeSuspiciousMessage(EXAMPLE_MESSAGES[0].text)
  );

  const handleCheck = () => {
    setResult(analyzeSuspiciousMessage(messageText));
  };

  const handleClear = () => {
    setMessageText("");
    setResult(null);
  };

  const statusMeta = result
    ? result.status === "multiple"
      ? { box: "bg-error-light border-error", icon: "gpp_bad", iconColor: "text-error" }
      : result.status === "some"
      ? { box: "bg-warning-light border-warning", icon: "warning", iconColor: "text-warning" }
      : result.status === "unable"
      ? { box: "bg-surface-subtle border-border", icon: "help", iconColor: "text-secondary-text" }
      : { box: "bg-success-light border-success", icon: "verified_user", iconColor: "text-success" }
    : null;

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-accent text-[22px]" aria-hidden="true">
            sms_failed
          </span>
          <h3 className="text-[20px] font-semibold text-on-surface">
            {t("messageChecker.title")}
          </h3>
        </div>
        <p className="text-[14px] text-secondary-text">{t("messageChecker.subtitle")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {EXAMPLE_MESSAGES.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => {
              setMessageText(ex.text);
              setResult(analyzeSuspiciousMessage(ex.text));
            }}
            className="px-3 py-1.5 rounded-[8px] border border-border bg-background text-[12px] font-medium text-on-surface hover:border-accent cursor-pointer whitespace-nowrap"
          >
            {t(ex.labelKey, ex.fallbackLabel)}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="shield-message-input" className="text-[13px] font-medium text-on-surface">
          Paste WhatsApp message, SMS, email, or payment instruction
        </label>
        <textarea
          id="shield-message-input"
          rows={4}
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          placeholder="Paste suspicious text here..."
          className="w-full p-3.5 rounded-[12px] border border-border bg-background text-[14px] leading-[22px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleCheck}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            fact_check
          </span>
          <span>{t("messageChecker.checkBtn")}</span>
        </button>

        <button
          type="button"
          onClick={handleClear}
          className="px-4 py-2.5 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
        >
          {t("messageChecker.clearBtn")}
        </button>
      </div>

      {result && statusMeta && (
        <div className={`p-5 rounded-[12px] border flex flex-col gap-3 ${statusMeta.box}`}>
          <div className="flex items-center gap-2">
            <span
              className={`material-symbols-outlined text-[22px] ${statusMeta.iconColor}`}
              aria-hidden="true"
            >
              {statusMeta.icon}
            </span>
            <h4 className="text-[16px] font-semibold text-on-surface">
              {t(result.statusKey)}
            </h4>
          </div>

          {result.matches.length > 0 && (
            <ul className="space-y-2">
              {result.matches.map((match) => (
                <li
                  key={match.id}
                  className="p-3 rounded-[8px] bg-surface border border-border flex flex-col gap-0.5"
                >
                  <span className="text-[14px] font-semibold text-on-surface">
                    {t(match.titleKey, match.fallbackTitle)}
                  </span>
                  <span className="text-[13px] text-secondary-text">
                    {t(match.explanationKey, match.fallbackExplanation)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="p-3.5 rounded-[8px] bg-surface border border-border">
            <span className="text-[12px] font-semibold text-on-surface block mb-0.5">
              Recommended action:
            </span>
            <p className="text-[13px] font-medium text-on-surface">
              {t(result.recommendedActionKey, result.fallbackAction)}
            </p>
          </div>
        </div>
      )}

      <p className="text-[12px] text-secondary-text">{t("messageChecker.localNote")}</p>
    </section>
  );
}
