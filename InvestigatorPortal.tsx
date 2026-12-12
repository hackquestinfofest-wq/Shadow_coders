import { useState, type FormEvent } from "react";
import type { AwarenessAlert, CaseStatus, CyberCase } from "../types/cyberresolve";

interface InvestigatorPortalProps {
  officerName: string;
  cases: CyberCase[];
  alerts: AwarenessAlert[];
  initialSelectedCaseId?: string;
  onUpdateCaseStatus: (caseId: string, status: CaseStatus) => void;
  onPublishAlert: (alert: AwarenessAlert) => void;
  onViewAwareness: () => void;
}

const STATUS_OPTIONS: CaseStatus[] = [
  "Submitted",
  "Receipt Checked",
  "Linked in Fraud DNA",
  "Public Alert Issued",
  "Resolved",
];

export function InvestigatorPortal({
  officerName,
  cases,
  alerts,
  initialSelectedCaseId,
  onUpdateCaseStatus,
  onPublishAlert,
  onViewAwareness,
}: InvestigatorPortalProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    initialSelectedCaseId || cases[0]?.id || "CR-1042"
  );
  const [filterIdentifier, setFilterIdentifier] = useState<string>("all");
  const [showAlertForm, setShowAlertForm] = useState(false);

  // Alert Publisher State
  const [alertTitle, setAlertTitle] = useState("Verified UPI Refund Helpdesk Cluster");
  const [alertCategory, setAlertCategory] = useState("UPI & SMS Phishing");
  const [alertSeverity, setAlertSeverity] = useState<"High" | "Advisory">("High");
  const [alertSummary, setAlertSummary] = useState(
    "Coordinated fraud cluster using helpdesk.pay@okaxis across fake refund calls and bogus e-challan SMS links."
  );
  const [alertAction, setAlertAction] = useState(
    "Never enter your UPI PIN to receive funds. Report connected incidents to 1930."
  );
  const [alertPublishedNotice, setAlertPublishedNotice] = useState<string | null>(null);

  // Compute shared identifiers dynamically
  const upiGroups = new Map<string, CyberCase[]>();
  const phoneGroups = new Map<string, CyberCase[]>();

  cases.forEach((c) => {
    if (c.suspectUpi) {
      const list = upiGroups.get(c.suspectUpi) || [];
      list.push(c);
      upiGroups.set(c.suspectUpi, list);
    }
    if (c.suspectPhone) {
      const list = phoneGroups.get(c.suspectPhone) || [];
      list.push(c);
      phoneGroups.set(c.suspectPhone, list);
    }
  });

  const sharedIdentifiers = [
    ...Array.from(upiGroups.entries())
      .filter(([, list]) => list.length > 1)
      .map(([id, list]) => ({ type: "UPI", value: id, count: list.length })),
    ...Array.from(phoneGroups.entries())
      .filter(([, list]) => list.length > 1)
      .map(([id, list]) => ({ type: "Phone", value: id, count: list.length })),
  ];

  const visibleCases =
    filterIdentifier === "all"
      ? cases
      : cases.filter(
          (c) => c.suspectUpi === filterIdentifier || c.suspectPhone === filterIdentifier
        );

  const selectedCase =
    cases.find((c) => c.id === selectedCaseId) || visibleCases[0] || cases[0];

  const linkedSiblings = selectedCase
    ? cases.filter(
        (c) =>
          c.id !== selectedCase.id &&
          ((selectedCase.suspectUpi && c.suspectUpi === selectedCase.suspectUpi) ||
            (selectedCase.suspectPhone && c.suspectPhone === selectedCase.suspectPhone))
      )
    : [];

  const totalLoss = visibleCases.reduce((sum, c) => sum + c.amountInr, 0);
  const mismatchCount = visibleCases.filter((c) => c.hasTransactionMismatch).length;

  const handlePublish = (e: FormEvent) => {
    e.preventDefault();
    const newAlert: AwarenessAlert = {
      id: `ALT-${203 + alerts.length}`,
      title: alertTitle.trim(),
      category: alertCategory.trim(),
      severity: alertSeverity,
      summary: alertSummary.trim(),
      redFlags: [
        `Linked UPI: ${selectedCase?.suspectUpi || "helpdesk.pay@okaxis"}`,
        `Linked Phone: ${selectedCase?.suspectPhone || "+91 98200 11142"}`,
      ],
      whatToDo: alertAction.trim(),
      publishedAt: new Date().toISOString().slice(0, 10),
      linkedCaseCount: linkedSiblings.length + 1,
    };
    onPublishAlert(newAlert);
    setShowAlertForm(false);
    setAlertPublishedNotice(`Published "${newAlert.title}" to Citizen Cyber Awareness.`);
  };

  // Layout coordinates for up to 6 visible cases around central identifier node
  const hubLabel =
    filterIdentifier !== "all"
      ? filterIdentifier
      : sharedIdentifiers[0]?.value || "helpdesk.pay@okaxis";

  const nodePositions = [
    { x: 95, y: 55 },
    { x: 95, y: 155 },
    { x: 95, y: 255 },
    { x: 545, y: 55 },
    { x: 545, y: 155 },
    { x: 545, y: 255 },
  ];

  return (
    <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10 flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-border">
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-accent">
            Cybersecurity Team Command Center · MFA Verified: {officerName}
          </span>
          <h1 className="text-[28px] leading-[34px] tracking-[-0.5px] font-semibold text-on-surface">
            Fraud DNA Network &amp; Case Triage
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onViewAwareness}
            className="px-4 py-2 rounded-[8px] border border-border bg-surface text-[13px] font-medium text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
          >
            View Public Alerts ({alerts.length})
          </button>
          <button
            type="button"
            onClick={() => setShowAlertForm((prev) => !prev)}
            className="px-4 py-2 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            {showAlertForm ? "Close Alert Publisher" : "Publish Public Alert"}
          </button>
        </div>
      </div>

      {alertPublishedNotice && (
        <div className="p-4 rounded-[12px] bg-success-light border border-border flex items-center justify-between gap-4">
          <span className="text-[14px] font-medium text-success">{alertPublishedNotice}</span>
          <button
            type="button"
            onClick={() => setAlertPublishedNotice(null)}
            className="text-[12px] font-medium text-on-surface hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Optional Publish Alert Form */}
      {showAlertForm && (
        <form
          onSubmit={handlePublish}
          className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-4"
        >
          <h2 className="text-[18px] font-semibold text-on-surface">
            Publish Verified Public Awareness Alert
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="alert-title" className="text-[12px] font-medium text-secondary-text">
                Alert Title
              </label>
              <input
                id="alert-title"
                type="text"
                value={alertTitle}
                onChange={(e) => setAlertTitle(e.target.value)}
                required
                className="px-3 py-2 rounded-[8px] border border-border bg-background text-[14px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="alert-cat" className="text-[12px] font-medium text-secondary-text">
                Category
              </label>
              <input
                id="alert-cat"
                type="text"
                value={alertCategory}
                onChange={(e) => setAlertCategory(e.target.value)}
                required
                className="px-3 py-2 rounded-[8px] border border-border bg-background text-[14px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="alert-sev" className="text-[12px] font-medium text-secondary-text">
                Severity
              </label>
              <select
                id="alert-sev"
                value={alertSeverity}
                onChange={(e) => setAlertSeverity(e.target.value as "High" | "Advisory")}
                className="px-3 py-2 rounded-[8px] border border-border bg-background text-[14px]"
              >
                <option value="High">High</option>
                <option value="Advisory">Advisory</option>
              </select>
            </div>
            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="alert-summary" className="text-[12px] font-medium text-secondary-text">
                Summary for Citizens
              </label>
              <input
                id="alert-summary"
                type="text"
                value={alertSummary}
                onChange={(e) => setAlertSummary(e.target.value)}
                required
                className="px-3 py-2 rounded-[8px] border border-border bg-background text-[14px]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="alert-action" className="text-[12px] font-medium text-secondary-text">
                Recommended Action
              </label>
              <input
                id="alert-action"
                type="text"
                value={alertAction}
                onChange={(e) => setAlertAction(e.target.value)}
                required
                className="px-3 py-2 rounded-[8px] border border-border bg-background text-[14px]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="submit"
              className="px-5 py-2 rounded-[8px] bg-accent text-on-accent text-[14px] font-medium hover:opacity-90 cursor-pointer"
            >
              Publish Alert to Portal
            </button>
          </div>
        </form>
      )}

      {/* 4-Column Summary Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-border rounded-[12px] p-4 flex flex-col gap-1">
          <span className="text-[12px] text-secondary-text">Total Complaints</span>
          <span className="text-[24px] font-semibold text-on-surface tabular-nums">
            {visibleCases.length}
          </span>
        </div>
        <div className="bg-surface border border-border rounded-[12px] p-4 flex flex-col gap-1">
          <span className="text-[12px] text-secondary-text">Shared Identifier Clusters</span>
          <span className="text-[24px] font-semibold text-accent tabular-nums">
            {sharedIdentifiers.length}
          </span>
        </div>
        <div className="bg-surface border border-border rounded-[12px] p-4 flex flex-col gap-1">
          <span className="text-[12px] text-secondary-text">Reported Loss Total</span>
          <span className="font-mono text-[22px] font-semibold text-on-surface tabular-nums">
            ₹{totalLoss.toLocaleString("en-IN")}
          </span>
        </div>
        <div className="bg-surface border border-border rounded-[12px] p-4 flex flex-col gap-1">
          <span className="text-[12px] text-secondary-text">Receipt Typos Flagged</span>
          <span className="text-[24px] font-semibold text-error tabular-nums">
            {mismatchCount}
          </span>
        </div>
      </div>

      {/* Main Split: Fraud DNA Graph + Case Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Fraud DNA Canvas */}
        <div className="lg:col-span-7 bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-semibold text-on-surface">
                Fraud DNA Correlation Graph
              </h2>
              <p className="text-[13px] text-secondary-text">
                Select any node to inspect evidence hashes, receipt checks, and linked identifiers.
              </p>
            </div>
            <select
              aria-label="Filter by shared identifier"
              value={filterIdentifier}
              onChange={(e) => setFilterIdentifier(e.target.value)}
              className="px-3 py-1.5 rounded-[8px] border border-border bg-background font-mono text-[12px] text-on-surface"
            >
              <option value="all">All Clusters ({cases.length})</option>
              {sharedIdentifiers.map((id) => (
                <option key={id.value} value={id.value}>
                  {id.type}: {id.value} ({id.count})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-background border border-border rounded-[12px] p-4 overflow-x-auto">
            <svg
              viewBox="0 0 640 310"
              className="w-full min-w-[480px] h-72 select-none"
              role="img"
              aria-label="Investigator Fraud DNA network connecting complaint cases to shared identifiers"
            >
              {/* Connecting lines */}
              {visibleCases.slice(0, 6).map((c, idx) => {
                const pos = nodePositions[idx];
                const isSelected = selectedCase?.id === c.id;
                const sharesHub = c.suspectUpi === hubLabel || c.suspectPhone === hubLabel;
                return (
                  <line
                    key={`edge-${c.id}`}
                    x1={pos.x}
                    y1={pos.y}
                    x2={320}
                    y2={155}
                    stroke={isSelected ? "#3045FF" : sharesHub ? "#3045FF" : "#CBD5E1"}
                    strokeWidth={isSelected ? "2.5" : sharesHub ? "1.8" : "1.2"}
                    strokeDasharray={sharesHub ? undefined : "5 4"}
                  />
                );
              })}

              {/* Central Hub Identifier */}
              <g>
                <rect
                  x="235"
                  y="128"
                  width="170"
                  height="54"
                  rx="10"
                  fill="#EEF1FF"
                  stroke="#3045FF"
                  strokeWidth="1.8"
                />
                <text
                  x="320"
                  y="150"
                  textAnchor="middle"
                  fill="#141414"
                  fontSize="11"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="600"
                >
                  Shared Identifier Hub
                </text>
                <text
                  x="320"
                  y="168"
                  textAnchor="middle"
                  fill="#3045FF"
                  fontSize="11"
                  fontFamily="Source Code Pro, monospace"
                >
                  {hubLabel.slice(0, 22)}
                </text>
              </g>

              {/* Case Nodes */}
              {visibleCases.slice(0, 6).map((c, idx) => {
                const pos = nodePositions[idx];
                const isSelected = selectedCase?.id === c.id;
                return (
                  <g
                    key={c.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedCaseId(c.id)}
                  >
                    <rect
                      x={pos.x - 75}
                      y={pos.y - 24}
                      width="150"
                      height="48"
                      rx="8"
                      fill={isSelected ? "#EEF1FF" : "#FFFFFF"}
                      stroke={isSelected ? "#3045FF" : "#141414"}
                      strokeWidth={isSelected ? "2" : "1.2"}
                    />
                    <text
                      x={pos.x}
                      y={pos.y - 4}
                      textAnchor="middle"
                      fill="#171717"
                      fontSize="11"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                      fontWeight="600"
                    >
                      #{c.id} · ₹{c.amountInr.toLocaleString("en-IN")}
                    </text>
                    <text
                      x={pos.x}
                      y={pos.y + 13}
                      textAnchor="middle"
                      fill="#6B7280"
                      fontSize="10"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {c.category.slice(0, 20)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Selected Case Dossier */}
        {selectedCase && (
          <div className="lg:col-span-5 bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-border">
              <div>
                <span className="font-mono text-[12px] font-semibold text-accent">
                  Case #{selectedCase.id}
                </span>
                <h3 className="text-[18px] font-semibold text-on-surface mt-0.5">
                  {selectedCase.title}
                </h3>
                <p className="text-[12px] text-secondary-text">
                  {selectedCase.reportedBy} · {selectedCase.language} · {selectedCase.incidentDate}
                </p>
              </div>
              <span className="font-mono text-[16px] font-semibold text-on-surface tabular-nums shrink-0">
                ₹{selectedCase.amountInr.toLocaleString("en-IN")}
              </span>
            </div>

            <p className="text-[13px] leading-[20px] text-secondary-text">
              {selectedCase.narrative}
            </p>

            <div className="grid grid-cols-1 gap-2 p-3.5 rounded-[12px] bg-background border border-border text-[12px]">
              <div className="flex justify-between gap-2">
                <span className="text-secondary-text">Suspect UPI:</span>
                <span className="font-mono text-on-surface">{selectedCase.suspectUpi || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-secondary-text">Suspect Phone:</span>
                <span className="font-mono text-on-surface">{selectedCase.suspectPhone || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-secondary-text">Receipt UTR:</span>
                <span className="font-mono text-on-surface tabular-nums">
                  {selectedCase.transactionIdReceipt || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-secondary-text">Transaction Check:</span>
                <span
                  className={`font-medium ${
                    selectedCase.hasTransactionMismatch ? "text-error" : "text-success"
                  }`}
                >
                  {selectedCase.hasTransactionMismatch ? "Typed ID Mismatch Corrected" : "Verified Match"}
                </span>
              </div>
              <div className="pt-1 border-t border-border">
                <span className="text-secondary-text block mb-0.5">
                  Evidence SHA-256 ({selectedCase.evidenceFileName}):
                </span>
                <code className="font-mono text-[11px] break-all text-on-surface">
                  {selectedCase.evidenceHash}
                </code>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="case-status-select" className="text-[12px] font-medium text-on-surface">
                Investigation Status
              </label>
              <select
                id="case-status-select"
                value={selectedCase.status}
                onChange={(e) =>
                  onUpdateCaseStatus(selectedCase.id, e.target.value as CaseStatus)
                }
                className="px-3 py-2 rounded-[8px] border border-border bg-background text-[13px] font-medium text-on-surface"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {linkedSiblings.length > 0 && (
              <div className="pt-2 border-t border-border flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-accent">
                  Connected Cases ({linkedSiblings.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {linkedSiblings.map((sib) => (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => setSelectedCaseId(sib.id)}
                      className="px-2.5 py-1 rounded-[6px] border border-border bg-background text-[12px] font-mono text-on-surface hover:border-accent cursor-pointer"
                    >
                      #{sib.id}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
