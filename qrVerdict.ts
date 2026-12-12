import type {
  QrSafetyLabel,
  QrSafetyTier,
  RegistrySearchSummary,
  UpiPaymentDetails,
  UrlReputationCheckResponse,
} from "../types/awareness";

export interface UnifiedQrVerdict {
  tier: QrSafetyTier;
  label: QrSafetyLabel;
  headlineMessage: string;
  interactionBlocked: boolean;
  threatsAndWarnings: string[];
  verificationSource: string;
  verifiedAt: string;
}

export function classifyQrVerification(input: {
  details: UpiPaymentDetails;
  registrySummary: RegistrySearchSummary | null;
  registryChecked: boolean;
  urlResult: UrlReputationCheckResponse | null;
  verifiedAt: string;
}): UnifiedQrVerdict {
  const { details, registrySummary, registryChecked, urlResult, verifiedAt } = input;
  const threats: string[] = [];

  if (details.securityReasons?.length) {
    threats.push(...details.securityReasons);
  }
  if (details.inconsistencyFlags?.length) {
    threats.push(...details.inconsistencyFlags);
  }

  // 1. RED — Dangerous or Flagged QR Code (executable/prohibited, API threats, Official Warning)
  const hasProhibitedPayload = Boolean(
    details.isProhibitedPayload || details.inputKind === "dangerous_payload"
  );
  const urlIsDangerous = urlResult?.status === "Known Dangerous Link";
  const registryOfficialWarning = registrySummary?.status === "Official Warning";

  if (urlIsDangerous && urlResult?.provider.verified && urlResult.provider.threatTypes.length) {
    if (urlResult?.provider.threatTypes.length) {
      threats.push(
        ...urlResult.provider.threatTypes.map((code) => `Security API Threat: ${code}`)
      );
    }
    if (urlResult?.structural.indicators.length) {
      threats.push(...urlResult.structural.indicators.map((i) => i.fallbackTitle));
    }
    if (registryOfficialWarning) {
      threats.push("Verified Official Warning recorded for this identifier.");
    }

    return {
      tier: "red",
      label: "Dangerous QR Code",
      headlineMessage:
        "Warning! Potentially dangerous QR code detected. Do not open the link or authorize the payment.",
      interactionBlocked: true,
      threatsAndWarnings: Array.from(new Set(threats)),
      verificationSource:
        urlResult?.verificationSource ||
        registrySummary?.verificationSource ||
        "Local Static Payload Security Filter",
      verifiedAt,
    };
  }

  if (hasProhibitedPayload) return {
    tier: "yellow", label: "Suspicious QR Code", interactionBlocked: true,
    headlineMessage: "Unsupported or potentially unsafe content was blocked. Local indicators do not confirm a malicious destination.",
    threatsAndWarnings: threats, verificationSource: "Local Static Payload Security Filter", verifiedAt,
  };

  // 2. Website QR or HTTP/HTTPS link classification (fail-closed)
  if (details.inputKind === "website_qr" || details.inputKind === "http_url") {
    if (!urlResult || !urlResult.provider.verified || urlResult.status === "Unable to Verify") {
      if (urlResult?.structural.indicators.length) {
        threats.push(...urlResult.structural.indicators.map((i) => i.fallbackTitle));
      }
      if (urlResult?.error) {
        threats.push(urlResult.error);
      }
      return {
        tier: "grey",
        label: "Unable to Verify",
        headlineMessage:
          "Unable to verify this QR code. Do not proceed until you independently confirm its authenticity.",
        interactionBlocked: false,
        threatsAndWarnings: Array.from(new Set(threats)),
        verificationSource:
          urlResult?.verificationSource || "URL Reputation & Registry Verification Incomplete",
        verifiedAt: urlResult?.provider.checkedAt || verifiedAt,
      };
    }

    if (urlResult.status === "Suspicious Link") {
      threats.push(...urlResult.structural.indicators.map((i) => i.fallbackTitle));
      if (urlResult.registry && urlResult.registry.totalReports > 0) {
        threats.push(
          `${urlResult.registry.totalReports} community scam report(s) found for domain.`
        );
      }
      return {
        tier: "yellow",
        label: "Suspicious QR Code",
        headlineMessage:
          "This QR code contains potential warning signs. Verify the details before proceeding.",
        interactionBlocked: false,
        threatsAndWarnings: Array.from(new Set(threats)),
        verificationSource: urlResult.verificationSource,
        verifiedAt: urlResult.provider.checkedAt || verifiedAt,
      };
    }

    // Only GREEN if Google Safe Browsing + Registry + Structural rules all completed with zero threats
    return {
      tier: "green",
      label: "No Known Threats Detected",
      headlineMessage:
        "No known threats detected. This does not guarantee that the QR code or its destination is safe.",
      interactionBlocked: false,
      threatsAndWarnings: [],
      verificationSource: urlResult.verificationSource,
      verifiedAt: urlResult.provider.checkedAt || verifiedAt,
    };
  }

  // 3. Payment parameter inconsistencies (duplicate params, negative/invalid amount, malformed UPI) -> YELLOW
  if (details.inconsistencyFlags && details.inconsistencyFlags.length > 0) {
    return {
      tier: "yellow",
      label: "Suspicious QR Code",
      headlineMessage:
        "This QR code contains potential warning signs. Verify the details before proceeding.",
      interactionBlocked: true,
      threatsAndWarnings: Array.from(new Set(threats)),
      verificationSource: "Local UPI Parameter & Format Validator",
      verifiedAt,
    };
  }

  // 4. Plain-text, email, telephone, or Wi-Fi QR (with optional registry check for phone/email)
  if (details.inputKind === "plain_text") {
    if (
      registryChecked &&
      registrySummary &&
      registrySummary.status !== "Unable to Verify" &&
      (registrySummary.totalReports > 0 ||
        registrySummary.status === "Caution" ||
        registrySummary.status === "Elevated Concern")
    ) {
      threats.push(
        `${registrySummary.totalReports} community report(s) totalling ₹${registrySummary.combinedLossInr.toLocaleString("en-IN")}.`
      );
      return {
        tier: "yellow",
        label: "Suspicious QR Code",
        headlineMessage:
          "This QR code contains potential warning signs. Verify the details before proceeding.",
        interactionBlocked: true,
        threatsAndWarnings: Array.from(new Set(threats)),
        verificationSource:
          registrySummary.verificationSource || "Community Scam Registry + Local QR Validator",
        verifiedAt,
      };
    }

    return {
      tier: "grey",
      label: "Unable to Verify",
      headlineMessage:
        details.securityReasons?.[0] ||
        "Plain-text QR decoded safely without execution. Independently confirm its source before acting.",
      interactionBlocked: true,
      threatsAndWarnings: threats.length
        ? Array.from(new Set(threats))
        : ["Non-payment plain text content — kept inert and non-executable."],
      verificationSource: registryChecked && registrySummary?.verificationSource
        ? registrySummary.verificationSource
        : "Local Static QR Content Classifier",
      verifiedAt,
    };
  }

  // 5. Unsupported or invalid format -> GREY (Unable to Verify)
  if (!details.isValidPaymentRequest) {
    return {
      tier: "grey",
      label: "Unable to Verify",
      headlineMessage:
        "Unable to verify this QR code. Do not proceed until you independently confirm its authenticity.",
      interactionBlocked: true,
      threatsAndWarnings: threats.length
        ? Array.from(new Set(threats))
        : ["Unsupported QR payload format (not a standard UPI pay request or HTTP/HTTPS URL)."],
      verificationSource: "Local QR Format Validator",
      verifiedAt,
    };
  }

  // 5. Valid UPI Payment QR / Link / Manual ID: requires registry check completion (fail-closed!)
  if (!registryChecked || !registrySummary || registrySummary.status === "Unable to Verify") {
    if (registrySummary?.errorMessage) {
      threats.push(registrySummary.errorMessage);
    }
    return {
      tier: "grey",
      label: "Unable to Verify",
      headlineMessage:
        "Unable to verify this QR code. Do not proceed until you independently confirm its authenticity.",
      interactionBlocked: false,
      threatsAndWarnings: Array.from(new Set(threats)),
      verificationSource:
        registrySummary?.verificationSource || "Community Scam Registry Unavailable",
      verifiedAt,
    };
  }

  if (
    registrySummary.totalReports > 0 ||
    registrySummary.status === "Caution" ||
    registrySummary.status === "Elevated Concern"
  ) {
    threats.push(
      `${registrySummary.totalReports} community report(s) totalling ₹${registrySummary.combinedLossInr.toLocaleString("en-IN")}.`
    );
    return {
      tier: "yellow",
      label: "Suspicious QR Code",
      headlineMessage:
        "This QR code contains potential warning signs. Verify the details before proceeding.",
      interactionBlocked: false,
      threatsAndWarnings: Array.from(new Set(threats)),
      verificationSource:
        registrySummary.verificationSource || "Community Scam Registry + Local UPI Validation",
      verifiedAt,
    };
  }

  return {
    tier: "green",
    label: "No Known Threats Detected",
    headlineMessage:
      "No known threats detected. This does not guarantee that the QR code or its destination is safe.",
    interactionBlocked: false,
    threatsAndWarnings: [],
    verificationSource:
      registrySummary.verificationSource || "Community Scam Registry + Local UPI Validation",
    verifiedAt,
  };
}
