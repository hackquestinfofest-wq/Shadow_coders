import { useState } from "react";
import { SCAM_SCENARIOS } from "../data/scamScenarios";

interface ScamSimulatorProps {
  t: (key: string, fallback?: string) => string;
}

export function ScamSimulator({ t }: ScamSimulatorProps) {
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);

  const scenario = SCAM_SCENARIOS[scenarioIndex];
  const selectedOption = scenario.options.find((opt) => opt.id === selectedOptionId) || null;

  const handleSelectScenario = (index: number) => {
    setScenarioIndex(index);
    setSelectedOptionId(null);
  };

  const handleNext = () => {
    setScenarioIndex((prev) => (prev + 1) % SCAM_SCENARIOS.length);
    setSelectedOptionId(null);
  };

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-[12px] font-medium text-accent">
            Interactive Practice · No Timers or AI
          </span>
          <h3 className="text-[20px] font-semibold text-on-surface">
            {t("learn.simulatorTitle")}
          </h3>
        </div>
        <span className="text-[13px] font-medium text-secondary-text tabular-nums">
          Scenario {scenarioIndex + 1} of {SCAM_SCENARIOS.length} · {scenario.topic}
        </span>
      </div>

      {/* Scenario switcher pills */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose practice scenario">
        {SCAM_SCENARIOS.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelectScenario(idx)}
            className={`px-3 py-1 rounded-[8px] text-[12px] font-medium border cursor-pointer ${
              idx === scenarioIndex
                ? "bg-primary text-on-primary border-primary"
                : "bg-background text-secondary-text border-border hover:text-on-surface"
            }`}
          >
            {idx + 1}. {item.topic}
          </button>
        ))}
      </div>

      {/* Current Scenario Card */}
      <div className="bg-background border border-border rounded-[12px] p-5 flex flex-col gap-4">
        <p className="text-[16px] leading-[24px] font-semibold text-on-surface">
          &ldquo;{scenario.prompt}&rdquo;
        </p>

        <div className="flex flex-col gap-2.5">
          {scenario.options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedOptionId(opt.id)}
                className={`text-left p-4 rounded-[10px] border text-[14px] font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? opt.isSafe
                      ? "bg-success-light border-success text-on-surface"
                      : "bg-error-light border-error text-on-surface"
                    : "bg-surface border-border text-on-surface hover:border-accent"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {selectedOption && (
          <div
            className={`p-4 rounded-[12px] border flex flex-col gap-2.5 ${
              selectedOption.isSafe
                ? "bg-success-light border-success"
                : "bg-error-light border-error"
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`material-symbols-outlined text-[22px] ${
                  selectedOption.isSafe ? "text-success" : "text-error"
                }`}
                aria-hidden="true"
              >
                {selectedOption.isSafe ? "verified_user" : "gpp_bad"}
              </span>
              <span className="text-[15px] font-semibold text-on-surface">
                {selectedOption.isSafe ? "Safe Action" : "Unsafe Action"}
              </span>
            </div>

            <p className="text-[13px] font-medium text-on-surface">{selectedOption.feedback}</p>

            <div className="p-3 rounded-[8px] bg-surface border border-border flex flex-col gap-1.5 text-[13px]">
              <p className="text-on-surface">
                <strong>Correct response:</strong> {scenario.correctResponse}
              </p>
              <p className="text-secondary-text">
                <strong className="text-on-surface">Explanation:</strong> {scenario.explanation}
              </p>
              <p className="text-on-surface">
                <strong>Recommended safety precaution:</strong> {scenario.precaution}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
          <button
            type="button"
            onClick={() => setSelectedOptionId(null)}
            className="px-4 py-2 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle cursor-pointer"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="px-4 py-2 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium hover:opacity-90 cursor-pointer"
          >
            Next Scenario
          </button>
        </div>
      </div>
    </section>
  );
}
