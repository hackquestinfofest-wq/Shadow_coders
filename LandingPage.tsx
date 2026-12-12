import { useState } from "react";
import { DAILY_SAFETY_TIPS } from "../data/seedData";

interface LandingPageProps {
  onStartCitizenReport: (initialTab?: "intake" | "transaction" | "cases") => void;
  onOpenTeamLogin: () => void;
  onOpenAwareness: () => void;
}

const FAQ_ITEMS = [
  {
    q: "Is CyberResolve AI an official government portal?",
    a: "No. CyberResolve AI is a hackathon prototype demonstrating intelligent cybercrime intake, transaction error checks, and investigator network analysis. Always use 1930 or cybercrime.gov.in for real incidents.",
  },
  {
    q: "Does the Cyber Awareness module use AI?",
    a: "No. All scam guides, quizzes, fake message demonstrations, and daily safety tips use deterministic, human-verified educational content without AI or LLMs.",
  },
  {
    q: "Who can register for an account?",
    a: "Public registration is only available for Citizens/Users. Cybersecurity Team access is restricted to invited, authorized personnel with mandatory MFA verification.",
  },
];

export function LandingPage({
  onStartCitizenReport,
  onOpenTeamLogin,
  onOpenAwareness,
}: LandingPageProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [tipIndex, setTipIndex] = useState(0);

  const activeTip = DAILY_SAFETY_TIPS[tipIndex % DAILY_SAFETY_TIPS.length];

  return (
    <main id="home" className="flex-1">
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-6 pt-14 pb-16">
        <div className="max-w-3xl flex flex-col gap-6">
          <span className="text-[12px] font-medium tracking-[0.1px] text-accent">
            Intelligent Cybercrime Investigation and Prevention
          </span>

          <h1 className="text-[32px] leading-[38px] tracking-[-0.75px] lg:text-[56px] lg:leading-[62px] lg:tracking-[-1.5px] font-semibold text-on-surface text-balance">
            Connecting Crimes. Accelerating Justice.
          </h1>

          <p className="text-[16px] leading-[24px] text-secondary-text max-w-prose text-pretty">
            Report cybercrime through intelligent voice assistance, identify complaint errors, recognize emerging cyber threats and help cybersecurity teams investigate connected fraud cases.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => onStartCitizenReport("intake")}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 transition-opacity duration-150 whitespace-nowrap cursor-pointer"
            >
              Report Cybercrime
            </button>

            <button
              type="button"
              onClick={onOpenAwareness}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[8px] bg-surface text-on-surface border border-border text-[14px] font-medium hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              Explore Cyber Awareness
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={onOpenTeamLogin}
              className="inline-flex items-center gap-1 text-[14px] font-medium text-accent hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>Cybersecurity Team Login</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
            <span className="text-[12px] font-medium text-secondary-text">
              Report. Protect. Connect. Investigate. Resolve.
            </span>
          </div>
        </div>
      </section>

      {/* Core Platform Features */}
      <section id="platform" className="bg-surface border-y border-border py-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="max-w-2xl mb-10 flex flex-col gap-2">
            <span className="text-[12px] font-medium text-accent">Core Platform Capabilities</span>
            <h2 className="text-[22px] lg:text-[28px] leading-[28px] lg:leading-[34px] tracking-[-0.5px] font-semibold text-on-surface">
              Built for Citizens and Cybersecurity Teams
            </h2>
            <p className="text-[16px] leading-[24px] text-secondary-text">
              Two dedicated workspaces — an accessible reporting and awareness portal for citizens, and an analytical investigation command center for cybersecurity personnel.
            </p>
          </div>

          <div id="features" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            <article className="bg-background border border-border rounded-[16px] p-6 flex flex-col justify-between gap-4 h-full">
              <div className="flex flex-col gap-2">
                <span className="material-symbols-outlined text-accent text-[28px]" aria-hidden="true">
                  record_voice_over
                </span>
                <h3 className="text-[16px] font-semibold text-on-surface">Voice-Enabled AI Intake</h3>
                <p className="text-[14px] leading-[20px] text-secondary-text">
                  Guided conversational and voice-assisted complaint intake with live transcript review in English, Hindi, Marathi, and Konkani.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartCitizenReport("intake")}
                className="self-start text-[13px] font-medium text-accent hover:underline cursor-pointer"
              >
                Launch AI Intake
              </button>
            </article>

            <article className="bg-background border border-border rounded-[16px] p-6 flex flex-col justify-between gap-4 h-full">
              <div className="flex flex-col gap-2">
                <span className="material-symbols-outlined text-accent text-[28px]" aria-hidden="true">
                  fact_check
                </span>
                <h3 className="text-[16px] font-semibold text-on-surface">Transaction Error Detection</h3>
                <p className="text-[14px] leading-[20px] text-secondary-text">
                  Compares user-entered transaction IDs, dates, and amounts against uploaded receipts before submission.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartCitizenReport("transaction")}
                className="self-start text-[13px] font-medium text-accent hover:underline cursor-pointer"
              >
                Run Receipt Check
              </button>
            </article>

            <article className="bg-background border border-border rounded-[16px] p-6 flex flex-col justify-between gap-4 h-full">
              <div className="flex flex-col gap-2">
                <span className="material-symbols-outlined text-accent text-[28px]" aria-hidden="true">
                  hub
                </span>
                <h3 className="text-[16px] font-semibold text-on-surface">Fraud DNA Network Engine</h3>
                <p className="text-[14px] leading-[20px] text-secondary-text">
                  Connects related complaints across shared phone numbers, UPI IDs, URLs, and transaction references for investigator review.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenTeamLogin}
                className="self-start text-[13px] font-medium text-accent hover:underline cursor-pointer"
              >
                Open Investigator Desk
              </button>
            </article>
          </div>
        </div>
      </section>

      {/* Cyber Awareness Preview & Investigation Workflow */}
      <section id="awareness" className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
          {/* Cyber Awareness Preview */}
          <div className="bg-surface border border-border rounded-[16px] p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-medium text-accent">
                Non-AI Preventive Education
              </span>
              <h2 className="text-[22px] lg:text-[28px] leading-[28px] lg:leading-[34px] tracking-[-0.5px] font-semibold text-on-surface">
                Stay Informed. Stay Cyber Safe.
              </h2>
              <p className="text-[14px] leading-[20px] text-secondary-text">
                Designed for adults aged 40–60 with plain-spoken scam guides, interactive fake message checks, daily safety tips, and one-tap 1930 emergency assistance.
              </p>
            </div>

            <div className="bg-background border border-border rounded-[12px] p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-on-surface">
                  Today&apos;s Cyber Safety Tip · {activeTip.context}
                </span>
                <button
                  type="button"
                  onClick={() => setTipIndex((i) => i + 1)}
                  className="text-[12px] font-medium text-accent hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Next Tip
                </button>
              </div>
              <p className="text-[14px] leading-[20px] text-secondary-text">
                &ldquo;{activeTip.quote}&rdquo;
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={onOpenAwareness}
                className="inline-flex items-center gap-1.5 text-[14px] font-medium text-accent hover:underline cursor-pointer"
              >
                <span>Open Cyber Awareness in User Portal</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>

          {/* Investigation Workflow */}
          <div id="workflow" className="bg-surface border border-border rounded-[16px] p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-medium text-secondary-text">
                Investigation Workflow
              </span>
              <h2 className="text-[22px] lg:text-[28px] leading-[28px] lg:leading-[34px] tracking-[-0.5px] font-semibold text-on-surface">
                From Citizen Report to Public Alert
              </h2>
              <p className="text-[14px] leading-[20px] text-secondary-text">
                A transparent lifecycle keeps citizens informed while empowering cybersecurity teams to spot emerging patterns.
              </p>
            </div>

            <ol className="grid grid-cols-1 gap-2.5">
              <li className="flex items-center gap-3 p-2.5 rounded-[8px] bg-background border border-border">
                <span className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center text-[12px] font-medium tabular-nums shrink-0">
                  1
                </span>
                <span className="text-[14px] font-medium text-on-surface">
                  Guided AI or Manual Complaint Submission
                </span>
              </li>
              <li className="flex items-center gap-3 p-2.5 rounded-[8px] bg-background border border-border">
                <span className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center text-[12px] font-medium tabular-nums shrink-0">
                  2
                </span>
                <span className="text-[14px] font-medium text-on-surface">
                  Evidence Hashing &amp; Receipt Cross-Check
                </span>
              </li>
              <li className="flex items-center gap-3 p-2.5 rounded-[8px] bg-background border border-border">
                <span className="w-6 h-6 rounded-full bg-accent text-on-accent flex items-center justify-center text-[12px] font-medium tabular-nums shrink-0">
                  3
                </span>
                <span className="text-[14px] font-medium text-on-surface">
                  Fraud DNA Linking &amp; Investigator Review
                </span>
              </li>
              <li className="flex items-center gap-3 p-2.5 rounded-[8px] bg-background border border-border">
                <span className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center text-[12px] font-medium tabular-nums shrink-0">
                  4
                </span>
                <span className="text-[14px] font-medium text-on-surface">
                  Verified Public Awareness Alert Publication
                </span>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Security & Privacy + FAQ */}
      <section id="security" className="bg-surface border-t border-border py-16">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <span className="text-[12px] font-medium text-accent">
              Security &amp; Privacy Architecture
            </span>
            <h2 className="text-[22px] lg:text-[28px] leading-[28px] lg:leading-[34px] tracking-[-0.5px] font-semibold text-on-surface">
              Designed for Least-Privilege Access
            </h2>
            <p className="text-[14px] leading-[20px] text-secondary-text">
              Built for Role-Based Access Control, Row-Level Security, private evidence storage, and mandatory MFA for cybersecurity personnel.
            </p>
            <div className="p-4 rounded-[12px] bg-warning-light border border-border">
              <p className="text-[12px] leading-[18px] font-medium text-on-warning">
                Hackathon Prototype Notice: CyberResolve AI is a demonstration frontend prototype, not an official government reporting portal or police FIR system. For real cybercrime in India, call 1930 or visit cybercrime.gov.in.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-2.5" id="faq-list">
            <h3 className="text-[20px] font-semibold text-on-surface mb-1">
              Frequently Asked Questions
            </h3>

            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="border border-border rounded-[12px] bg-background">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 text-[14px] font-medium text-on-surface cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <span className="material-symbols-outlined text-secondary-text shrink-0" aria-hidden="true">
                      {isOpen ? "expand_less" : "expand_more"}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-[14px] leading-[20px] text-secondary-text">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="about" className="bg-surface border-t border-border py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[16px] font-semibold text-on-surface">CyberResolve AI</span>
            <span className="text-[14px] text-secondary-text">
              Report. Protect. Connect. Investigate. Resolve. — Hackathon Prototype
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="tel:1930"
              className="text-[12px] font-medium text-on-surface hover:text-accent whitespace-nowrap"
            >
              Helpline: 1930
            </a>
            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[12px] font-medium text-on-surface hover:text-accent whitespace-nowrap"
            >
              Official Portal: cybercrime.gov.in
            </a>
            <button
              type="button"
              onClick={() => onOpenTeamLogin()}
              className="text-[12px] font-medium text-accent hover:underline cursor-pointer whitespace-nowrap"
            >
              Investigator Sign In
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}
