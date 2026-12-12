import { useState } from "react";
import { FAKE_MESSAGE_DEMOS } from "../data/fakeMessageDemos";

interface ScamMessageDemoProps {
  t: (key: string, fallback?: string) => string;
}

export function ScamMessageDemo({ t }: ScamMessageDemoProps) {
  const [selectedDemoId, setSelectedDemoId] = useState(FAKE_MESSAGE_DEMOS[0].id);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string>(
    FAKE_MESSAGE_DEMOS[0].hotspots[0].id
  );

  const activeDemo =
    FAKE_MESSAGE_DEMOS.find((d) => d.id === selectedDemoId) || FAKE_MESSAGE_DEMOS[0];
  const activeHotspot =
    activeDemo.hotspots.find((h) => h.id === selectedHotspotId) || activeDemo.hotspots[0];

  const handleSelectDemo = (demoId: string) => {
    setSelectedDemoId(demoId);
    const nextDemo = FAKE_MESSAGE_DEMOS.find((d) => d.id === demoId);
    if (nextDemo && nextDemo.hotspots.length > 0) {
      setSelectedHotspotId(nextDemo.hotspots[0].id);
    }
  };

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-[20px] font-semibold text-on-surface">
            Interactive Fake Message Demonstrations
          </h3>
          <p className="text-[14px] text-secondary-text">
            Click any highlighted suspicious element inside these safe simulations to learn what scammers hide.
          </p>
        </div>
        <span className="self-start px-3 py-1 rounded-[8px] bg-warning-light border border-border text-[12px] font-semibold text-on-warning whitespace-nowrap">
          {t("learn.fakeDemoBadge")}
        </span>
      </div>

      {/* Channel selector */}
      <div className="flex flex-wrap gap-2">
        {FAKE_MESSAGE_DEMOS.map((demo) => (
          <button
            key={demo.id}
            type="button"
            onClick={() => handleSelectDemo(demo.id)}
            className={`px-3.5 py-2 rounded-[8px] border text-[13px] font-medium cursor-pointer whitespace-nowrap ${
              demo.id === activeDemo.id
                ? "bg-primary text-on-primary border-primary"
                : "bg-background text-on-surface border-border hover:border-accent"
            }`}
          >
            {demo.channel}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Simulated Message Box (100% non-functional links/attachments) */}
        <div className="lg:col-span-6 bg-background border border-border rounded-[12px] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-border text-[12px]">
            <span className="font-semibold text-on-surface">{activeDemo.senderLabel}</span>
            <span className="text-secondary-text">{activeDemo.timestampLabel}</span>
          </div>

          <div className="p-4 rounded-[10px] bg-surface border border-border text-[14px] leading-[22px] text-on-surface">
            {activeDemo.bodyText}
          </div>

          {activeDemo.nonFunctionalLinkLabel && (
            <div className="p-3 rounded-[8px] bg-surface-subtle border border-border text-[12px] font-mono text-secondary-text flex items-center justify-between gap-2">
              <span className="break-all">{activeDemo.nonFunctionalLinkLabel}</span>
              <span className="text-[11px] font-sans font-semibold text-on-warning shrink-0">
                Disabled Demo Link
              </span>
            </div>
          )}

          {activeDemo.attachmentLabel && (
            <div className="p-3 rounded-[8px] bg-surface-subtle border border-border text-[12px] font-mono text-on-surface flex items-center justify-between gap-2">
              <span>{activeDemo.attachmentLabel}</span>
              <span className="text-[11px] font-sans font-semibold text-error shrink-0">
                Non-Functional
              </span>
            </div>
          )}

          <div className="pt-2 flex flex-col gap-2">
            <span className="text-[12px] font-semibold text-on-surface">
              Select a suspicious element to inspect:
            </span>
            <div className="flex flex-wrap gap-2">
              {activeDemo.hotspots.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setSelectedHotspotId(spot.id)}
                  className={`px-3 py-1.5 rounded-[8px] border text-[12px] font-medium cursor-pointer ${
                    spot.id === activeHotspot.id
                      ? "bg-error-light border-error text-error"
                      : "bg-surface border-border text-on-surface hover:border-accent"
                  }`}
                >
                  {spot.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Hotspot Explanation */}
        <div className="lg:col-span-6 bg-background border border-border rounded-[12px] p-5 flex flex-col gap-3">
          <span className="text-[12px] font-semibold text-error">
            Suspicious Element: {activeHotspot.category}
          </span>
          <h4 className="text-[17px] font-semibold text-on-surface">
            &ldquo;{activeHotspot.snippet}&rdquo;
          </h4>
          <p className="text-[14px] leading-[22px] text-on-surface">
            {activeHotspot.explanation}
          </p>
          <p className="text-[12px] text-secondary-text pt-2 border-t border-border">
            {t("learn.fakeDemoBadge")}. All addresses, numbers, QR references, and attachments are non-functional and use reserved example domains.
          </p>
        </div>
      </div>
    </section>
  );
}
