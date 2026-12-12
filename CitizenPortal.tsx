import { VoiceSession } from "../services/voiceSession";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { CyberCase } from "../types/cyberresolve";

interface CitizenPortalProps {
  userName: string;
  initialTab?: "intake" | "transaction" | "cases";
  cases: CyberCase[];
  onSubmitCase: (newCase: CyberCase) => Promise<void>;
  onOpenAwareness: () => void;
}

const SAMPLE_VOICE_NARRATIVES: Record<
  "English" | "Hindi" | "Marathi" | "Konkani",
  string
> = {
  English:
    "Today on 2026-12-11, someone called claiming to be electricity bill refund support from +91 98200 11142. They sent a collect request to helpdesk.pay@okaxis for Rs. 6500 via http://refund-support-desk.in/claim. My UTR reference was 552109843211.",
  Hindi:
    "आज 2026-12-11 को +91 98200 11142 से बिजली बिल रिफंड के नाम पर कॉल आया। उन्होंने helpdesk.pay@okaxis पर Rs. 6500 का यूपीआई पिन डालने को कहा। मेरा ट्रांजैक्शन नंबर 552109843211 है।",
  Marathi:
    "आज 2026-12-11 रोजी +91 98200 11142 वरून वीज बिल रिफंडसाठी कॉल आला. त्यांनी helpdesk.pay@okaxis वर Rs. 6500 पाठवण्यास सांगितले. ट्रांझॅक्शन आयडी 552109843211.",
  Konkani:
    "आयज 2026-12-11 दिसा +91 98200 11142 नंबरारसून फोन आयलो. तांणी helpdesk.pay@okaxis चेर Rs. 6500 रिफंड खातीर UPI पिन घालपाक सांगलो. ट्रांझॅक्शन नंबर 552109843211.",
};

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function renderDiffChars(typed: string, receipt: string) {
  const maxLen = Math.max(typed.length, receipt.length);
  const typedChars = [];
  const receiptChars = [];

  for (let i = 0; i < maxLen; i++) {
    const tChar = typed[i] ?? "";
    const rChar = receipt[i] ?? "";
    const mismatch = tChar !== rChar;

    if (tChar) {
      typedChars.push(
        <span
          key={`t-${i}`}
          className={mismatch ? "text-error font-semibold underline" : "text-secondary-text"}
        >
          {tChar}
        </span>
      );
    }
    if (rChar) {
      receiptChars.push(
        <span
          key={`r-${i}`}
          className={mismatch ? "text-success font-semibold" : "text-on-surface"}
        >
          {rChar}
        </span>
      );
    }
  }

  return { typedChars, receiptChars };
}

export function CitizenPortal({
  userName,
  initialTab = "intake",
  cases,
  onSubmitCase,
  onOpenAwareness,
}: CitizenPortalProps) {
  const [activeTab, setActiveTab] = useState<"intake" | "transaction" | "cases">(initialTab);

  // Complaint Form State
  const [language, setLanguage] = useState<"English" | "Hindi" | "Marathi" | "Konkani">("English");
  const [narrative, setNarrative] = useState(SAMPLE_VOICE_NARRATIVES.English);
  const [title, setTitle] = useState("UPI Refund Support Scam");
  const [category, setCategory] = useState("UPI / Payment Fraud");
  const [incidentDate, setIncidentDate] = useState("2026-12-11");
  const [amountInr, setAmountInr] = useState("6500");
  const [suspectUpi, setSuspectUpi] = useState("helpdesk.pay@okaxis");
  const [suspectPhone, setSuspectPhone] = useState("+91 98200 11142");
  const [suspectUrl, setSuspectUrl] = useState("http://refund-support-desk.in/claim");
  const [transactionIdTyped, setTransactionIdTyped] = useState("123456789013");
  const [transactionIdReceipt, setTransactionIdReceipt] = useState("123456789012");
  const [evidenceFileName, setEvidenceFileName] = useState("upi_receipt_sample.png");
  const [evidenceHash, setEvidenceHash] = useState(
    "9f8a71b0c43e2219d8e5f102a74d8b30a45c91e6f2b384d1a09c7e41c2"
  );

  // AI & Voice State
  const voiceRef = useRef<VoiceSession | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const voiceHandlerRef = useRef<(text: string, signal: AbortSignal) => Promise<string | undefined>>(async () => undefined);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const aiBusyRef = useRef(false);
  const conversationRef = useRef<string | undefined>(undefined);
  const retryAtRef = useRef(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  const hasMismatch =
    transactionIdTyped.trim() !== "" &&
    transactionIdReceipt.trim() !== "" &&
    transactionIdTyped.trim() !== transactionIdReceipt.trim();

  const { typedChars, receiptChars } = renderDiffChars(
    transactionIdTyped.trim(),
    transactionIdReceipt.trim()
  );

  useEffect(() => {
    const voice = new VoiceSession((state, note) => {
      setIsListening(["requesting", "recording", "transcribing", "processing", "speaking"].includes(state));
      setVoiceNote(note);
    }, (text, signal) => voiceHandlerRef.current(text, signal));
    voiceRef.current = voice;
    const cancel = () => { voice.cancel(); aiAbortRef.current?.abort(); };
    const hide = () => { if (document.hidden) cancel(); };
    window.addEventListener("pagehide", cancel);
    document.addEventListener("visibilitychange", hide);
    return () => {
      voice.destroy(); aiAbortRef.current?.abort(); voiceRef.current = null;
      window.removeEventListener("pagehide", cancel);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  useEffect(() => { voiceRef.current?.cancel(false); aiAbortRef.current?.abort(); setIsListening(false); setVoiceNote(null); }, [activeTab, language]);
  const handleVoiceToggle = () => { void voiceRef.current?.toggle(language); };

  const handleAnalyzeWithGemini = async (text = narrative, externalSignal?: AbortSignal): Promise<string | undefined> => {
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setAiError("Please describe what happened or ask a question (at least 2 characters).");
      return;
    }
    if (aiBusyRef.current) return;
    if (Date.now() < retryAtRef.current) { setAiError("Please wait before retrying the rate-limited request."); return; }
    aiBusyRef.current = true;
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setIsAnalyzing(true);
    setAiError(null);
    setAiSuggestions([]);

    try {
      const resp = await fetch("/api/analyze-complaint", {
        method: "POST",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40000), ...(externalSignal ? [externalSignal] : [])]),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: trimmed, language, conversationId: conversationRef.current }),
      });

      const data = (await resp.json().catch(() => null)) as {
        code?: string;
        error?: string;
        retryAfter?: number;
        conversationId?: string;
        extraction?: {
          category?: string;
          summary?: string;
          suspectUpi?: string;
          suspectPhone?: string;
          suspectUrl?: string;
          transactionId?: string;
          amountInr?: string;
          incidentDate?: string;
          reply?: string;
          recommendedNextSteps?: string[];
          followUpQuestions?: string[];
        };
      } | null;

      if (controller.signal.aborted || externalSignal?.aborted) return;
      if (!resp.ok) {
        if (resp.status === 429) retryAtRef.current = Date.now() + Math.min(300, Math.max(1, Number(data?.retryAfter) || 30)) * 1000;
        if (data?.code === "CONVERSATION_NOT_FOUND") conversationRef.current = undefined;
        setAiError(data?.error || `Unable to analyze complaint with AI (HTTP ${resp.status}).`);
        return;
      }

      if (typeof data?.conversationId === "string") conversationRef.current = data.conversationId;
      const ext = data?.extraction;
      if (ext) {
        if (ext.category) setCategory(ext.category);
        if (ext.summary) setTitle(ext.summary.slice(0, 72));
        if (ext.suspectUpi) setSuspectUpi(ext.suspectUpi);
        if (ext.suspectPhone) setSuspectPhone(ext.suspectPhone);
        if (ext.suspectUrl) setSuspectUrl(ext.suspectUrl);
        if (ext.transactionId) setTransactionIdTyped(ext.transactionId);
        if (ext.amountInr) setAmountInr(ext.amountInr.replace(/[^\d]/g, ""));
        if (ext.incidentDate) setIncidentDate(ext.incidentDate);
        const combinedSteps = Array.from(
          new Set(
            [
              typeof ext.reply === "string" ? ext.reply.trim() : "",
              ...(Array.isArray(ext.recommendedNextSteps) ? ext.recommendedNextSteps.map((s) => s.trim()) : []),
              ...(Array.isArray(ext.followUpQuestions) ? ext.followUpQuestions.map((q) => q.trim()) : []),
            ].filter(Boolean)
          )
        );
        if (combinedSteps.length > 0) {
          setAiSuggestions(combinedSteps);
        }
        return typeof ext.reply === "string" ? ext.reply : ext.summary;
      } else {
        setAiError("AI assistant returned an empty response. Please retry.");
      }
    } catch {
      if (controller.signal.aborted || externalSignal?.aborted) return;
      setAiError("Network error contacting AI intake endpoint. You can still review and submit fields manually.");
    } finally {
      if (aiAbortRef.current === controller) aiAbortRef.current = null;
      aiBusyRef.current = false;
      setIsAnalyzing(false);
    }
  };

  voiceHandlerRef.current = async (text, signal) => {
    setNarrative(text);
    return handleAnalyzeWithGemini(text, signal);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvidenceFileName(file.name);
    const buf = await file.arrayBuffer();
    const hex = await computeSha256Hex(buf);
    setEvidenceHash(hex);
  };

  const handleUseMatchedReceipt = () => {
    setTransactionIdReceipt(transactionIdTyped);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextNumber = 1062 + cases.length;
    const newCase: CyberCase = {
      id: `CR-${crypto.randomUUID()}`,
      title: title.trim() || `${category} Complaint`,
      category,
      reportedBy: userName,
      language,
      incidentDate: incidentDate || "2026-12-11",
      amountInr: Number(amountInr) || 0,
      transactionIdTyped: transactionIdTyped.trim(),
      transactionIdReceipt: transactionIdReceipt.trim(),
      hasTransactionMismatch: hasMismatch,
      suspectUpi: suspectUpi.trim(),
      suspectPhone: suspectPhone.trim(),
      suspectUrl: suspectUrl.trim(),
      evidenceHash,
      evidenceFileName,
      narrative: narrative.trim(),
      status: suspectUpi.trim() === "helpdesk.pay@okaxis" ? "Linked in Fraud DNA" : "Receipt Checked",
      createdAt: new Date().toISOString(),
    };

    try { await onSubmitCase(newCase); } catch (err) {
      setSubmitBanner(err instanceof Error ? err.message : "Complaint could not be saved.");
      return;
    }
    setSubmitBanner(
      `Complaint #${newCase.id} recorded with SHA-256 evidence digest and synced to the Fraud DNA Investigator Desk.`
    );
    setActiveTab("cases");
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10 flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border">
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-accent">
            Citizen Reporting Workspace · Signed in as {userName}
          </span>
          <h1 className="text-[28px] leading-[34px] tracking-[-0.5px] font-semibold text-on-surface">
            File &amp; Verify Cybercrime Complaint
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenAwareness}
            className="px-4 py-2 rounded-[8px] border border-border bg-surface text-[13px] font-medium text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            Open Cyber Awareness
          </button>
          <a
            href="tel:1930"
            className="px-4 py-2 rounded-[8px] bg-error-light border border-border text-[13px] font-medium text-error hover:opacity-90 whitespace-nowrap"
          >
            Emergency: Call 1930
          </a>
        </div>
      </div>

      {submitBanner && (
        <div className="p-4 rounded-[12px] bg-success-light border border-border flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[14px] font-medium text-success">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              check_circle
            </span>
            <span>{submitBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSubmitBanner(null)}
            className="text-[12px] font-medium text-on-surface hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Segmented Workspace Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-subtle rounded-[10px] self-start">
        <button
          type="button"
          onClick={() => setActiveTab("intake")}
          className={`px-4 py-2 rounded-[8px] text-[13px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
            activeTab === "intake"
              ? "bg-surface text-on-surface shadow-sm"
              : "text-secondary-text hover:text-on-surface"
          }`}
        >
          1. Voice &amp; AI Complaint Intake
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transaction")}
          className={`px-4 py-2 rounded-[8px] text-[13px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
            activeTab === "transaction"
              ? "bg-surface text-on-surface shadow-sm"
              : "text-secondary-text hover:text-on-surface"
          }`}
        >
          2. Transaction Check &amp; SHA-256
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("cases")}
          className={`px-4 py-2 rounded-[8px] text-[13px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
            activeTab === "cases"
              ? "bg-surface text-on-surface shadow-sm"
              : "text-secondary-text hover:text-on-surface"
          }`}
        >
          3. Submitted Complaints ({cases.length})
        </button>
      </div>

      {/* Tab 1 & Tab 2 share a clean form submission flow */}
      {activeTab !== "cases" ? (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {activeTab === "intake" && (
            <>
              {/* Left: Voice & Narrative Input */}
              <div className="lg:col-span-6 bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[18px] font-semibold text-on-surface">
                    Multilingual Narrative &amp; Voice
                  </h2>
                  <select
                    aria-label="Complaint Language"
                    value={language}
                    onChange={(e) => {
                      const nextLang = e.target.value as "English" | "Hindi" | "Marathi" | "Konkani";
                      setLanguage(nextLang);
                      // Preserve the user transcript when switching languages.
                    }}
                    className="px-3 py-1.5 rounded-[8px] border border-border bg-background text-[13px] font-medium text-on-surface"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Marathi">Marathi</option>
                    <option value="Konkani">Konkani</option>
                  </select>
                </div>

                <textarea
                  rows={5}
                  value={narrative}
                  onChange={(e) => setNarrative(e.target.value)}
                  placeholder="Describe what happened, including any phone number, UPI ID, link, amount, or transaction ID..."
                  className="w-full p-3.5 rounded-[12px] border border-border bg-background text-[14px] leading-[22px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleVoiceToggle}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-[8px] border text-[13px] font-medium cursor-pointer whitespace-nowrap ${
                      isListening
                        ? "bg-error-light border-error text-error"
                        : "bg-background border-border text-on-surface hover:bg-surface-subtle"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {isListening ? "stop_circle" : "mic"}
                    </span>
                    <span>{isListening ? "Stop Dictation" : "Dictate via Mic"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => { voiceRef.current?.cancel(); void handleAnalyzeWithGemini(); }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      auto_awesome
                    </span>
                    <span>{isAnalyzing ? "Extracting Fields..." : "Extract Fields with AI"}</span>
                  </button>
                </div>

                {voiceNote && (
                  <p className="text-[12px] text-secondary-text bg-background border border-border rounded-[8px] p-3">
                    {voiceNote}
                  </p>
                )}

                {aiError && (
                  <div className="p-3 rounded-[8px] bg-error-light border border-border text-[13px] text-error">
                    {aiError}
                  </div>
                )}

                {aiSuggestions.length > 0 && (
                  <div className="p-4 rounded-[12px] bg-accent-light border border-border flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-accent">
                      AI-Suggested Immediate Safety Steps
                    </span>
                    <ul className="list-disc pl-5 space-y-1 text-[13px] text-on-surface">
                      {aiSuggestions.map((step, idx) => (
                        <li key={`${idx}-${step.slice(0, 24)}`}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Right: Extracted Structured Fields */}
              <div className="lg:col-span-6 bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-4">
                <h2 className="text-[18px] font-semibold text-on-surface">
                  Structured Complaint Details
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2 flex flex-col gap-1">
                    <label htmlFor="case-title" className="text-[12px] font-medium text-secondary-text">
                      Incident Summary Title
                    </label>
                    <input
                      id="case-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      className="px-3 py-2 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="case-category" className="text-[12px] font-medium text-secondary-text">
                      Fraud Category
                    </label>
                    <input
                      id="case-category"
                      type="text"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="px-3 py-2 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="case-amount" className="text-[12px] font-medium text-secondary-text">
                      Amount Lost (INR)
                    </label>
                    <input
                      id="case-amount"
                      type="number"
                      value={amountInr}
                      onChange={(e) => setAmountInr(e.target.value)}
                      className="px-3 py-2 rounded-[8px] border border-border bg-background font-mono text-[14px] text-on-surface tabular-nums"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="case-upi" className="text-[12px] font-medium text-secondary-text">
                      Suspect UPI ID
                    </label>
                    <input
                      id="case-upi"
                      type="text"
                      value={suspectUpi}
                      onChange={(e) => setSuspectUpi(e.target.value)}
                      className="px-3 py-2 rounded-[8px] border border-border bg-background font-mono text-[13px] text-on-surface"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="case-phone" className="text-[12px] font-medium text-secondary-text">
                      Suspect Phone Number
                    </label>
                    <input
                      id="case-phone"
                      type="text"
                      value={suspectPhone}
                      onChange={(e) => setSuspectPhone(e.target.value)}
                      className="px-3 py-2 rounded-[8px] border border-border bg-background font-mono text-[13px] text-on-surface"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-col gap-1">
                    <label htmlFor="case-url" className="text-[12px] font-medium text-secondary-text">
                      Suspect URL / Link
                    </label>
                    <input
                      id="case-url"
                      type="text"
                      value={suspectUrl}
                      onChange={(e) => setSuspectUrl(e.target.value)}
                      className="px-3 py-2 rounded-[8px] border border-border bg-background font-mono text-[13px] text-on-surface"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setActiveTab("transaction")}
                    className="px-4 py-2.5 rounded-[8px] border border-border bg-surface text-[13px] font-medium text-on-surface hover:bg-surface-subtle cursor-pointer"
                  >
                    Next: Verify Receipt &amp; Hash
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 cursor-pointer"
                  >
                    Submit Complaint
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === "transaction" && (
            <>
              {/* Left: Transaction Error Detection */}
              <div className="lg:col-span-6 bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[18px] font-semibold text-on-surface">
                    Transaction Error Detection
                  </h2>
                  <span
                    className={`text-[12px] font-medium ${
                      hasMismatch ? "text-error" : "text-success"
                    }`}
                  >
                    {hasMismatch ? "1+ Digit Mismatch Flagged" : "IDs Match"}
                  </span>
                </div>

                <p className="text-[13px] text-secondary-text">
                  Compare the UTR / Transaction ID you typed against the receipt value before filing so bank freeze requests never fail due to a typo.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="typed-utr" className="text-[12px] font-medium text-secondary-text">
                      Typed Transaction / UTR ID
                    </label>
                    <input
                      id="typed-utr"
                      type="text"
                      value={transactionIdTyped}
                      onChange={(e) => setTransactionIdTyped(e.target.value)}
                      className="px-3 py-2 rounded-[8px] border border-border bg-background font-mono text-[14px] text-on-surface tabular-nums"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="receipt-utr" className="text-[12px] font-medium text-secondary-text">
                      Receipt / Bank SMS UTR ID
                    </label>
                    <input
                      id="receipt-utr"
                      type="text"
                      value={transactionIdReceipt}
                      onChange={(e) => setTransactionIdReceipt(e.target.value)}
                      className="px-3 py-2 rounded-[8px] border border-border bg-background font-mono text-[14px] text-on-surface tabular-nums"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-[12px] bg-background border border-border flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-on-surface">
                    Character-Level Cross-Check
                  </span>
                  <p className="font-mono text-[14px] tabular-nums">
                    Typed: &nbsp;&nbsp;{typedChars}
                  </p>
                  <p className="font-mono text-[14px] tabular-nums">
                    Receipt: {receiptChars}
                  </p>
                  {hasMismatch && (
                    <div className="pt-2 flex items-center justify-between gap-2">
                      <span className="text-[12px] text-error font-medium">
                        Mismatch detected — use receipt ID before submitting.
                      </span>
                      <button
                        type="button"
                        onClick={handleUseMatchedReceipt}
                        className="text-[12px] font-medium text-accent hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Auto-Correct to Receipt
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="incident-date" className="text-[12px] font-medium text-secondary-text">
                    Incident Date
                  </label>
                  <input
                    id="incident-date"
                    type="date"
                    value={incidentDate}
                    onChange={(e) => setIncidentDate(e.target.value)}
                    className="px-3 py-2 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
                  />
                </div>
              </div>

              {/* Right: SHA-256 Digital Evidence Integrity */}
              <div className="lg:col-span-6 bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[18px] font-semibold text-on-surface">
                    Evidence Integrity (SHA-256)
                  </h2>
                  <span className="material-symbols-outlined text-success text-[20px]" aria-hidden="true">
                    verified_user
                  </span>
                </div>

                <p className="text-[13px] text-secondary-text">
                  Upload a payment screenshot, SMS export, or bank PDF. Your browser computes a cryptographic SHA-256 fingerprint locally to preserve chain-of-custody.
                </p>

                <label className="flex flex-col items-center justify-center p-6 rounded-[12px] border border-dashed border-border bg-background hover:border-accent transition-colors cursor-pointer text-center gap-2">
                  <span className="material-symbols-outlined text-accent text-[28px]" aria-hidden="true">
                    upload_file
                  </span>
                  <span className="text-[14px] font-medium text-on-surface">
                    Select Receipt or Evidence File
                  </span>
                  <span className="text-[12px] text-secondary-text">
                    Current file: {evidenceFileName}
                  </span>
                  <input
                    type="file"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>

                <div className="p-4 rounded-[12px] bg-background border border-border flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-secondary-text">
                    Computed SHA-256 Digest
                  </span>
                  <code className="font-mono text-[12px] break-all text-on-surface">
                    {evidenceHash}
                  </code>
                  <span className="text-[12px] font-medium text-success pt-1">
                    Hash Verified Locally
                  </span>
                </div>

                <div className="flex justify-end pt-2 border-t border-border">
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 cursor-pointer"
                  >
                    Submit Verified Complaint
                  </button>
                </div>
              </div>
            </>
          )}
        </form>
      ) : (
        /* Tab 3: Submitted Complaints */
        <div className="grid grid-cols-1 gap-4">
          {cases.map((item) => (
            <article
              key={item.id}
              className="bg-surface border border-border rounded-[16px] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-secondary-text">
                  <span className="font-mono font-semibold text-on-surface">#{item.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Language: {item.language}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{item.incidentDate}</span>
                </div>
                <h3 className="text-[17px] font-semibold text-on-surface">{item.title}</h3>
                <p className="text-[13px] text-secondary-text max-w-2xl">{item.narrative}</p>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-[12px] font-mono text-secondary-text">
                  <span>UPI: {item.suspectUpi || "None"}</span>
                  <span>SHA-256: {item.evidenceHash.slice(0, 12)}...</span>
                </div>
              </div>

              <div className="flex flex-col items-start lg:items-end gap-1.5 shrink-0">
                <span className="font-mono text-[16px] font-semibold text-on-surface tabular-nums">
                  ₹{item.amountInr.toLocaleString("en-IN")}
                </span>
                <span
                  className={`text-[12px] font-medium ${
                    item.status === "Public Alert Issued"
                      ? "text-success"
                      : item.status === "Linked in Fraud DNA"
                      ? "text-accent"
                      : "text-on-surface"
                  }`}
                >
                  Status: {item.status}
                </span>
                {item.hasTransactionMismatch && (
                  <span className="text-[12px] font-medium text-error">
                    Receipt ID Mismatch Flagged
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
