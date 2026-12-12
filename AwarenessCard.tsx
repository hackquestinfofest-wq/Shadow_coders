import { useState } from "react";
import { AWARENESS_CARDS } from "../data/scamCategories";

export function AwarenessCard() {
  const [selectedId, setSelectedId] = useState(AWARENESS_CARDS[0].id);
  const active =
    AWARENESS_CARDS.find((card) => card.id === selectedId) || AWARENESS_CARDS[0];

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <span className="text-[12px] font-medium text-accent">
          10 Plain-Spoken Scam Guides
        </span>
        <h3 className="text-[20px] font-semibold text-on-surface">
          Cybercrime Awareness Cards
        </h3>
        <p className="text-[14px] text-secondary-text">
          Select any scam topic below to read how it works, warning signs, and practical steps to stay safe.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
          {AWARENESS_CARDS.map((card, index) => {
            const isActive = card.id === active.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setSelectedId(card.id)}
                className={`text-left p-3.5 rounded-[10px] border transition-colors cursor-pointer ${
                  isActive
                    ? "bg-accent-light border-accent text-on-surface"
                    : "bg-background border-border text-on-surface hover:border-accent"
                }`}
              >
                <div className="text-[14px] font-semibold">
                  {index + 1}. {card.title}
                </div>
                <div className="text-[12px] text-secondary-text mt-0.5">
                  {card.shortSummary}
                </div>
              </button>
            );
          })}
        </div>

        <article className="lg:col-span-7 bg-background border border-border rounded-[12px] p-6 flex flex-col gap-4">
          <h4 className="text-[20px] font-semibold text-on-surface">{active.title}</h4>

          <div>
            <h5 className="text-[13px] font-semibold text-on-surface mb-1">
              What is the scam?
            </h5>
            <p className="text-[14px] leading-[21px] text-secondary-text">{active.whatIsIt}</p>
          </div>

          <div>
            <h5 className="text-[13px] font-semibold text-on-surface mb-1">
              How does it happen?
            </h5>
            <p className="text-[14px] leading-[21px] text-secondary-text">
              {active.howItHappens}
            </p>
          </div>

          <div>
            <h5 className="text-[13px] font-semibold text-on-surface mb-1.5">
              How can you recognize it?
            </h5>
            <ul className="list-disc pl-5 space-y-1 text-[14px] text-secondary-text">
              {active.howToRecognize.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h5 className="text-[13px] font-semibold text-on-surface mb-1.5">
              How can you protect yourself?
            </h5>
            <ul className="list-disc pl-5 space-y-1 text-[14px] text-on-surface">
              {active.howToProtect.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="p-3.5 rounded-[10px] bg-warning-light border border-border">
            <h5 className="text-[13px] font-semibold text-on-surface mb-1">
              What should you do if you become a victim?
            </h5>
            <p className="text-[13px] text-on-surface">{active.ifVictim}</p>
          </div>

          <div className="p-3.5 rounded-[10px] bg-surface border border-border">
            <p className="text-[13px] text-secondary-text">{active.fictionalExample}</p>
          </div>
        </article>
      </div>
    </section>
  );
}
