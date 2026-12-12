import { useRef, useState } from "react";
import { registryService } from "../services/registry.service";
import { checkWebsiteReputation } from "../services/urlCheck.service";
import type {
  RegistrySearchSummary,
  ScannerInputSource,
  UpiPaymentDetails,
  UrlReputationCheckResponse,
} from "../types/awareness";
import { classifyQrVerification } from "../utils/qrVerdict";
import { parseUpiInput } from "../utils/upiParser";
import { PaymentDetails } from "./PaymentDetails";
import { QRScanner } from "./QRScanner";

interface UPISafetyScannerProps {
  t: (key: string, fallback?: string) => string;
  onAskGuardian: (context: {
    category: string;
    requestedAmountInr: number | null;
    identifier: string;
    warningReason: string;
  }) => void;
  onReportSuspiciousQr: (identifier: string, identifierType?: "upi" | "website") => void;
  onInspectNonUpiUrl: (url: string) => void;
  onOpenEmergencyHelp?: () => void;
}

function formatVerificationTimestamp(): string {
  try {
    const label = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "medium",
    }).format(new Date());
    return `${label} IST`;
  } catch {
    return new Date().toISOString();
  }
}

export function UPISafetyScanner({
  t,
  onAskGuardian,
  onReportSuspiciousQr,
  onInspectNonUpiUrl,
  onOpenEmergencyHelp,
}: UPISafetyScannerProps) {
  const [parsedDetails, setParsedDetails] = useState<UpiPaymentDetails | null>(null);
  const [registrySummary, setRegistrySummary] = useState<RegistrySearchSummary | null>(null);
  const [registryChecked, setRegistryChecked] = useState(false);
  const [urlResult, setUrlResult] = useState<UrlReputationCheckResponse | null>(null);
  const [verifiedAt, setVerifiedAt] = useState<string>(formatVerificationTimestamp());
  const [isChecking, setIsChecking] = useState(false);
  const [cancelledNotice, setCancelledNotice] = useState<string | null>(null);
  const [scannerResetKey, setScannerResetKey] = useState(0);

  const requestSeqRef = useRef(0);
  const lastDecodedRef = useRef<{ raw: string; at: number } | null>(null);
  const inFlightRef = useRef(false);

  const runWebsiteReputationLookup = async (
    targetUrl: string,
    sensitiveConsent: boolean,
    seq: number
  ) => {
    inFlightRef.current = true;
    setIsChecking(true);
    try {
      const result = await checkWebsiteReputation(targetUrl, sensitiveConsent);
      if (requestSeqRef.current !== seq) return;
      setUrlResult(result);
      setVerifiedAt(formatVerificationTimestamp());
    } finally {
      inFlightRef.current = false;
      if (requestSeqRef.current === seq) {
        setIsChecking(false);
      }
    }
  };

  const handleDecoded = async (rawText: string, source: ScannerInputSource) => {
    const cleanRaw = rawText.trim();
    const now = Date.now();
    if (
      inFlightRef.current ||
      (source === "camera" &&
        lastDecodedRef.current &&
        lastDecodedRef.current.raw === cleanRaw &&
        now - lastDecodedRef.current.at < 1500)
    ) {
      return;
    }
    lastDecodedRef.current = { raw: cleanRaw, at: now };

    const seq = ++requestSeqRef.current;
    setIsChecking(false);
    setCancelledNotice(null);
    setUrlResult(null);
    setRegistrySummary(null);
    setRegistryChecked(false);
    setVerifiedAt(formatVerificationTimestamp());

    const parsed = parseUpiInput(rawText, source);
    setParsedDetails(parsed);

    if (parsed.isValidPaymentRequest && parsed.recipientUpiId) {
      inFlightRef.current = true;
      setIsChecking(true);
      try {
        const summary = await registryService.searchIdentifier(
          "upi",
          parsed.recipientUpiId
        );
        if (requestSeqRef.current !== seq) return;
        setRegistrySummary(summary);
        setRegistryChecked(true);
        setVerifiedAt(formatVerificationTimestamp());
      } finally {
        inFlightRef.current = false;
        if (requestSeqRef.current === seq) {
          setIsChecking(false);
        }
      }
      return;
    }

    if (parsed.inputKind === "plain_text" && (parsed.extractedPhone || parsed.extractedEmail)) {
      inFlightRef.current = true;
      setIsChecking(true);
      try {
        const lookupType = parsed.extractedPhone ? "phone" : "email";
        const lookupValue = (parsed.extractedPhone || parsed.extractedEmail)!;
        const summary = await registryService.searchIdentifier(lookupType, lookupValue);
        if (requestSeqRef.current !== seq) return;
        setRegistrySummary(summary);
        setRegistryChecked(true);
        setVerifiedAt(formatVerificationTimestamp());
      } finally {
        inFlightRef.current = false;
        if (requestSeqRef.current === seq) {
          setIsChecking(false);
        }
      }
      return;
    }

    if (
      (parsed.inputKind === "website_qr" || parsed.inputKind === "http_url") &&
      parsed.extractedUrl
    ) {
      await runWebsiteReputationLookup(parsed.extractedUrl, false, seq);
    }
  };

  const handleResetAll = () => {
    requestSeqRef.current += 1;
    inFlightRef.current = false;
    lastDecodedRef.current = null;
    setIsChecking(false);
    setParsedDetails(null);
    setRegistrySummary(null);
    setRegistryChecked(false);
    setUrlResult(null);
    setCancelledNotice(null);
  };

  const handleCancelSafe = () => {
    requestSeqRef.current += 1;
    inFlightRef.current = false;
    lastDecodedRef.current = null;
    setIsChecking(false);
    setParsedDetails(null);
    setRegistrySummary(null);
    setRegistryChecked(false);
    setUrlResult(null);
    setCancelledNotice(t("scanner.cancelledNotice"));
    setScannerResetKey((k) => k + 1);
  };

  const handleCheckReports = async () => {
    if (!parsedDetails?.recipientUpiId || isChecking) return;
    const seq = ++requestSeqRef.current;
    setIsChecking(true);
    try {
      const summary = await registryService.searchIdentifier(
        "upi",
        parsedDetails.recipientUpiId
      );
      if (requestSeqRef.current !== seq) return;
      setRegistrySummary(summary);
      setRegistryChecked(true);
      setVerifiedAt(formatVerificationTimestamp());
    } finally {
      if (requestSeqRef.current === seq) {
        setIsChecking(false);
      }
    }
  };

  const handleConsentWebsiteCheck = async () => {
    if (!parsedDetails?.extractedUrl || isChecking) return;
    const seq = ++requestSeqRef.current;
    await runWebsiteReputationLookup(parsedDetails.extractedUrl, true, seq);
  };

  const handleAskGuardian = () => {
    if (!parsedDetails) return;

    if (parsedDetails.isProhibitedPayload) {
      onAskGuardian({
        category: "Dangerous QR Payload Blocked",
        requestedAmountInr: null,
        identifier: parsedDetails.scheme ? `${parsedDetails.scheme}://` : "prohibited-qr",
        warningReason:
          parsedDetails.securityReasons?.join(" ") ||
          "Dangerous executable, script, or prohibited QR payload was blocked.",
      });
      return;
    }

    if (parsedDetails.extractedUrl && urlResult) {
      const domain = urlResult.extractedDomain || "website-link";
      const threatSummary = urlResult.provider.threatTypes.length
        ? `Threats: ${urlResult.provider.threatTypes.join(", ")}.`
        : `${urlResult.structural.indicators.length} URL warning indicator(s).`;
      onAskGuardian({
        category: "Website / QR Link Check",
        requestedAmountInr: null,
        identifier: domain,
        warningReason: `Scanned link status "${urlResult.status}" for domain ${domain}. ${threatSummary}`,
      });
      return;
    }

    const identifier = parsedDetails.recipientUpiId || "upi-qr";
    const matchCount = registrySummary?.totalReports || 0;
    const warningReason = parsedDetails.inconsistencyFlags?.length
      ? `Suspicious payment parameters detected: ${parsedDetails.inconsistencyFlags.join(" ")}`
      : registrySummary?.status === "Unable to Verify"
      ? `Payment request for ${parsedDetails.amountFormatted} to ${identifier}. Verification could not complete; please double-check.`
      : matchCount > 0
      ? `Payment request for ${parsedDetails.amountFormatted} to ${identifier} has ${matchCount} community report(s).`
      : `Payment request detected for ${parsedDetails.amountFormatted} to ${identifier}. Sending money requires verification.`;

    onAskGuardian({
      category: "UPI QR Safety Check",
      requestedAmountInr: parsedDetails.requestedAmount,
      identifier,
      warningReason,
    });
  };

  const verdict = parsedDetails
    ? classifyQrVerification({
        details: parsedDetails,
        registrySummary,
        registryChecked,
        urlResult,
        verifiedAt,
      })
    : null;

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-accent text-[22px]" aria-hidden="true">
            qr_code_scanner
          </span>
          <h3 className="text-[20px] font-semibold text-on-surface">
            {t("scanner.title")}
          </h3>
        </div>
        <p className="text-[14px] text-secondary-text">{t("scanner.subtitle")}</p>
      </div>

      {cancelledNotice && (
        <div className="p-4 rounded-[12px] bg-success-light border border-success flex items-center gap-2.5 text-[14px] font-medium text-success">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            verified_user
          </span>
          <span>{cancelledNotice}</span>
        </div>
      )}

      <QRScanner
        key={scannerResetKey}
        t={t}
        isChecking={isChecking}
        onDecoded={(raw, src) => void handleDecoded(raw, src)}
        onResetAll={handleResetAll}
      />

      {parsedDetails && verdict && (
        <PaymentDetails
          details={parsedDetails}
          verdict={verdict}
          registrySummary={registrySummary}
          registryChecked={registryChecked}
          urlResult={urlResult}
          isChecking={isChecking}
          t={t}
          onCancelStaySafe={handleCancelSafe}
          onCheckRecipientReports={() => void handleCheckReports()}
          onAskGuardian={handleAskGuardian}
          onReportSuspicious={() => {
            if (parsedDetails.extractedUrl) {
              onReportSuspiciousQr(
                urlResult?.extractedDomain || parsedDetails.extractedUrl,
                "website"
              );
            } else {
              onReportSuspiciousQr(
                parsedDetails.recipientUpiId || parsedDetails.rawInput,
                "upi"
              );
            }
          }}
          onScanAnother={() => {
            handleResetAll();
            setScannerResetKey((k) => k + 1);
          }}
          onInspectNonUpiUrl={onInspectNonUpiUrl}
          onConsentSensitiveUrlCheck={() => void handleConsentWebsiteCheck()}
          onOpenEmergencyHelp={onOpenEmergencyHelp}
        />
      )}
    </section>
  );
}
