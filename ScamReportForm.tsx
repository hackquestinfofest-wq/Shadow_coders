import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { registryService, validateIdentifierInput } from "../services/registry.service";
import type { IdentifierType, ScamRegistryRecord } from "../types/awareness";

interface ScamReportFormProps {
  t: (key: string, fallback?: string) => string;
  prefilledIdentifierType?: IdentifierType;
  prefilledIdentifier?: string;
  onReportSubmitted: (record: ScamRegistryRecord) => void;
}

const SCAM_CATEGORIES = [
  "UPI Refund & QR Trap",
  "Fake Hotel Booking",
  "Fake Electricity Bill",
  "Fake Traffic Challan",
  "Bank & OTP Fraud",
  "Digital Arrest Impersonation",
  "WhatsApp Impersonation",
  "Investment Scam",
  "Online Shopping Fraud",
  "Other Cyber Scam",
];

export function ScamReportForm({
  t,
  prefilledIdentifierType = "upi",
  prefilledIdentifier = "",
  onReportSubmitted,
}: ScamReportFormProps) {
  const [identifierType, setIdentifierType] = useState<IdentifierType>(prefilledIdentifierType);
  const [identifier, setIdentifier] = useState(prefilledIdentifier);
  const [scamCategory, setScamCategory] = useState(SCAM_CATEGORIES[0]);
  const [amountLost, setAmountLost] = useState("0");
  const [location, setLocation] = useState("Panaji");
  const [incidentDate, setIncidentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [description, setDescription] = useState("");
  const [screenshotName, setScreenshotName] = useState<string | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<ScamRegistryRecord | null>(null);

  useEffect(() => {
    if (prefilledIdentifier) {
      setIdentifierType(prefilledIdentifierType);
      setIdentifier(prefilledIdentifier);
    }
  }, [prefilledIdentifierType, prefilledIdentifier]);

  useEffect(() => {
    return () => {
      if (screenshotPreview) {
        URL.revokeObjectURL(screenshotPreview);
      }
    };
  }, [screenshotPreview]);

  const handleScreenshotChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (screenshotPreview) {
      URL.revokeObjectURL(screenshotPreview);
    }
    setScreenshotName(file.name);
    setScreenshotPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConfirmation(null);

    const check = validateIdentifierInput(identifierType, identifier);
    if (!check.valid) {
      setErrorMsg(t(check.errorKey || "registry.validation.empty"));
      return;
    }

    const parsedAmount = amountLost.trim() === "" ? 0 : Number(amountLost);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setErrorMsg("Enter a valid non-negative amount (enter 0 for attempted scams with no financial loss).");
      return;
    }

    if (!location.trim()) {
      setErrorMsg("Please enter the affected location.");
      return;
    }

    if (!incidentDate) {
      setErrorMsg("Please select the incident date.");
      return;
    }

    if (description.trim().length < 10) {
      setErrorMsg("Please write a short description (at least 10 characters) without sharing personal passwords or OTPs.");
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await registryService.submitDemoReport({
        identifierType,
        identifier,
        scamCategory,
        amountLostInr: parsedAmount,
        location,
        incidentDate,
        description,
        screenshotName: screenshotName || undefined,
      });
      setConfirmation(created);
      onReportSubmitted(created);
      setIdentifier("");
      setAmountLost("0");
      setDescription("");
      setScreenshotName(null);
      if (screenshotPreview) {
        URL.revokeObjectURL(screenshotPreview);
        setScreenshotPreview(null);
      }
    } catch {
      setErrorMsg("Unable to save local demonstration report. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-accent text-[22px]" aria-hidden="true">
            report
          </span>
          <h3 className="text-[20px] font-semibold text-on-surface">
            Report Suspicious Identifier (Community Demo Form)
          </h3>
        </div>
        <p className="text-[14px] text-secondary-text">
          Report attempted or small-value scams (including ₹0 attempted scams) to update the local demonstration registry. Private details are never shown in public search results.
        </p>
      </div>

      {confirmation && (
        <div className="p-4 rounded-[12px] bg-success-light border border-success flex flex-col gap-1 text-[13px] text-on-surface">
          <div className="flex items-center gap-2 font-semibold text-success">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              check_circle
            </span>
            <span>Demonstration Report Saved Locally ({confirmation.id})</span>
          </div>
          <p>
            Added <strong>{confirmation.identifier}</strong> ({confirmation.scamCategory}, ₹
            {confirmation.reportedLossInr.toLocaleString("en-IN")}) to the local demonstration list.
          </p>
          <p className="text-[12px] text-secondary-text">
            Important: This is a local frontend demonstration only and has NOT been submitted to police or 1930. For real incidents, call 1930 or visit cybercrime.gov.in.
          </p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-[10px] bg-error-light border border-error text-[13px] font-medium text-error"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="report-id-type" className="text-[12px] font-medium text-on-surface">
            Identifier Type
          </label>
          <select
            id="report-id-type"
            value={identifierType}
            onChange={(e) => setIdentifierType(e.target.value as IdentifierType)}
            className="px-3 py-2.5 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
          >
            <option value="upi">UPI ID</option>
            <option value="phone">Phone Number</option>
            <option value="website">Website Address</option>
            <option value="email">Email Address</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="report-identifier" className="text-[12px] font-medium text-on-surface">
            Suspicious Identifier
          </label>
          <input
            id="report-identifier"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="e.g. demo@bank or +91 98200 11142"
            required
            className="px-3 py-2.5 rounded-[8px] border border-border bg-background font-mono text-[13px] text-on-surface"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="report-category" className="text-[12px] font-medium text-on-surface">
            Scam Category
          </label>
          <select
            id="report-category"
            value={scamCategory}
            onChange={(e) => setScamCategory(e.target.value)}
            className="px-3 py-2.5 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
          >
            {SCAM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="report-amount" className="text-[12px] font-medium text-on-surface">
            Approximate Amount Lost (INR — 0 if attempted)
          </label>
          <input
            id="report-amount"
            type="number"
            min={0}
            step="1"
            value={amountLost}
            onChange={(e) => setAmountLost(e.target.value)}
            className="px-3 py-2.5 rounded-[8px] border border-border bg-background font-mono text-[14px] text-on-surface tabular-nums"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="report-location" className="text-[12px] font-medium text-on-surface">
            Affected Location
          </label>
          <input
            id="report-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Panaji, Margao, Vasco, Mapusa"
            required
            className="px-3 py-2.5 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="report-date" className="text-[12px] font-medium text-on-surface">
            Incident Date
          </label>
          <input
            id="report-date"
            type="date"
            value={incidentDate}
            onChange={(e) => setIncidentDate(e.target.value)}
            required
            className="px-3 py-2.5 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
          />
        </div>

        <div className="sm:col-span-2 flex flex-col gap-1">
          <label htmlFor="report-description" className="text-[12px] font-medium text-on-surface">
            Short Description (Do not include your OTP, PIN, or passwords)
          </label>
          <textarea
            id="report-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Briefly describe what the caller or message asked you to do..."
            required
            className="px-3 py-2.5 rounded-[8px] border border-border bg-background text-[14px] text-on-surface"
          />
        </div>

        <div className="sm:col-span-2 flex flex-col gap-2">
          <label className="text-[12px] font-medium text-on-surface">
            Optional Screenshot Preview (kept local in browser only)
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <label className="px-4 py-2 rounded-[8px] border border-border bg-background text-[13px] font-medium text-on-surface hover:border-accent cursor-pointer">
              <span>{screenshotName ? `Selected: ${screenshotName}` : "Choose Screenshot"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleScreenshotChange}
                className="sr-only"
              />
            </label>
            {screenshotPreview && (
              <img
                src={screenshotPreview}
                alt="Optional screenshot preview"
                className="h-16 rounded-[8px] border border-border object-contain bg-background p-1"
              />
            )}
          </div>
        </div>

        <div className="sm:col-span-2 flex items-center justify-between gap-4 pt-2 border-t border-border">
          <span className="text-[12px] text-secondary-text">
            No minimum amount required — attempted scams (₹0) and small losses are supported.
          </span>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            Submit Report
          </button>
        </div>
      </form>
    </section>
  );
}
