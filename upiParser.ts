import type {
  DetectedScannerInputKind,
  ScannerInputSource,
  UpiPaymentDetails,
} from "../types/awareness";
import { normalizeUrlForParsing } from "./urlValidation";

export const MAX_QR_PAYLOAD_LENGTH = 2048;

const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/;
const CURRENCY_CODE_REGEX = /^[A-Za-z]{3}$/;
const PROHIBITED_SCHEME_REGEX =
  /^(?:javascript|vbscript|data|file|blob|about|ms-msdt|search-ms):/i;
const HTML_OR_SCRIPT_INJECTION_REGEX =
  /<\s*\/?\s*(?:script|iframe|object|embed|svg|img|body|html|meta|link|form|base)\b|on(?:error|load|click|mouseover|focus)\s*=/i;
const URL_LIKE_REGEX = /^(?:https?:\/\/|www\.)/i;
const SCHEMELESS_URL_REGEX =
  /^(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,24}(?::\d{1,5})?(?:[/?#][^\s]*)?$/;
const EMAIL_OR_MAILTO_REGEX = /^(?:mailto:)?([^\s@?#]+@[^\s@?#]+\.[a-zA-Z]{2,24})(?:[?#].*)?$/i;
const TEL_OR_SMS_URI_REGEX = /^(?:tel|sms):/i;
const PHONE_NUMBER_ONLY_REGEX = /^\+?\d[\d\s()-]{8,16}\d$/;
const UNSUPPORTED_APP_DEEP_LINK_REGEX =
  /^(?:upi:(?!\/\/pay\/?(?:[?#]|$))|(?:phonepe|paytmmp|gpay|tez|bhim|cred|amazonpay|intent|ftp):)/i;
const CONTROL_OR_REPLACEMENT_CHAR_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\uFFFD]/;
const BIDI_OR_INVISIBLE_UNICODE_REGEX = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\uFEFF]/;

export function isValidUpiIdFormat(value: string): boolean {
  return UPI_ID_REGEX.test(value.trim());
}

export function formatInrAmount(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount) || amount <= 0) {
    return "Amount not specified.";
  }
  return `₹${amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

export function maskIdentifierForGuardian(identifier: string): string {
  const clean = identifier.trim();
  if (!clean) return "Not provided";
  if (clean.includes("@")) {
    const [local, domain] = clean.split("@");
    const visibleLocal = local.slice(0, Math.min(2, local.length));
    return `${visibleLocal}${"•".repeat(Math.max(2, local.length - visibleLocal.length))}@${domain}`;
  }
  const digits = clean.replace(/\s+/g, "");
  if (digits.length >= 6) {
    return `${digits.slice(0, 4)}•••${digits.slice(-3)}`;
  }
  return `${clean.slice(0, 2)}•••`;
}

function getInputLabelKey(kind: DetectedScannerInputKind): string {
  return `scanner.inputKinds.${kind}`;
}

function makeNonPaymentResult(
  rawInput: string,
  inputKind: DetectedScannerInputKind,
  parseErrorKey: string | null,
  overrides: Partial<UpiPaymentDetails> = {}
): UpiPaymentDetails {
  return {
    rawInput,
    inputKind,
    detectedInputLabelKey: getInputLabelKey(inputKind),
    isValidPaymentRequest: false,
    recipientUpiId: null,
    recipientName: null,
    requestedAmount: null,
    amountFormatted: "Amount not specified.",
    currency: null,
    transactionNote: null,
    transactionRef: null,
    extractedUrl: null,
    parseErrorKey,
    ...overrides,
  };
}

function decodeStrictQueryComponent(raw: string): string {
  const normalizedPlus = raw.replace(/\+/g, " ");
  const decoded = decodeURIComponent(normalizedPlus).trim();
  if (CONTROL_OR_REPLACEMENT_CHAR_REGEX.test(decoded)) {
    throw new Error("CONTROL_CHAR");
  }
  return decoded;
}

function extractScheme(raw: string): string | null {
  const match = raw.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  return match ? match[1].toLowerCase() : null;
}

export function detectDangerousPayloadReasons(raw: string): string[] {
  const reasons: string[] = [];
  if (raw.length > MAX_QR_PAYLOAD_LENGTH) {
    reasons.push(
      `Payload exceeds the safe ${MAX_QR_PAYLOAD_LENGTH}-character limit (${raw.length} characters).`
    );
  }
  if (PROHIBITED_SCHEME_REGEX.test(raw)) {
    const scheme = extractScheme(raw) || "prohibited";
    reasons.push(
      `Contains prohibited executable or script scheme ("${scheme}:").`
    );
  }
  if (HTML_OR_SCRIPT_INJECTION_REGEX.test(raw)) {
    reasons.push("Contains embedded HTML tags or script event handlers.");
  }
  if (BIDI_OR_INVISIBLE_UNICODE_REGEX.test(raw)) {
    reasons.push(
      "Contains invisible directional Unicode characters commonly used to disguise destinations."
    );
  }
  if (!URL_LIKE_REGEX.test(raw) && EXECUTABLE_PATH_REGEX.test(raw)) {
    reasons.push("Points directly to an executable or installer file path.");
  }
  return reasons;
}

const EXECUTABLE_PATH_REGEX = /\.(?:apk|exe|bat|cmd|msi|scr|ps1|vbs|sh|hta|jar)(?:[?#]|$)/i;

export function parseUpiInput(
  raw: string,
  source: ScannerInputSource = "link"
): UpiPaymentDetails {
  const trimmed = raw.trim();
  const fromQr = source === "camera" || source === "image";

  if (!trimmed) {
    return makeNonPaymentResult(raw, "invalid", "scanner.errorEmpty");
  }

  // 0. Prohibited, executable, oversized, HTML/script, or Bidi-spoofed payloads
  const dangerousReasons = detectDangerousPayloadReasons(trimmed);
  if (dangerousReasons.length > 0) {
    return makeNonPaymentResult(
      trimmed.slice(0, 500),
      "dangerous_payload",
      "scanner.errorProhibitedPayload",
      {
        scheme: extractScheme(trimmed),
        isProhibitedPayload: true,
        securityReasons: dangerousReasons,
      }
    );
  }

  if (CONTROL_OR_REPLACEMENT_CHAR_REGEX.test(trimmed)) {
    return makeNonPaymentResult(trimmed, "invalid", "scanner.errorInvalidQrContent", {
      inconsistencyFlags: ["Contains binary or control characters."],
    });
  }

  if (/^WIFI:/i.test(trimmed)) {
    return makeNonPaymentResult(trimmed, "plain_text", "scanner.infoPlainText", {
      plainTextSubtype: "wifi",
      securityReasons: [
        "Wi-Fi configuration detected. No network connection was attempted. Verify the network owner before connecting.",
      ],
    });
  }

  if (TEL_OR_SMS_URI_REGEX.test(trimmed) || (fromQr && PHONE_NUMBER_ONLY_REGEX.test(trimmed))) {
    const rawNum = trimmed.replace(/^(?:tel|sms):/i, "").split(/[?;]/)[0].trim();
    const digits = rawNum.replace(/\D/g, "");
    return makeNonPaymentResult(trimmed, "plain_text", "scanner.infoPlainText", {
      scheme: extractScheme(trimmed),
      extractedPhone: digits.length >= 10 && digits.length <= 13 ? rawNum : null,
      plainTextSubtype: "phone",
      securityReasons: [
        "Telephone contact detected. No call or message was started. Checking number against community scam reports below.",
      ],
    });
  }

  if (/^mailto:/i.test(trimmed) || (fromQr && EMAIL_OR_MAILTO_REGEX.test(trimmed))) {
    const emailMatch = trimmed.match(EMAIL_OR_MAILTO_REGEX);
    const cleanEmail = emailMatch ? emailMatch[1].toLowerCase() : null;
    return makeNonPaymentResult(trimmed, "plain_text", "scanner.infoPlainText", {
      scheme: extractScheme(trimmed),
      extractedEmail: cleanEmail,
      plainTextSubtype: "email",
      securityReasons: [
        "Email contact detected. No email was opened or sent. Checking email address against community scam reports below.",
      ],
    });
  }

  // 1. Direct UPI ID (e.g. demo@bank)
  if (isValidUpiIdFormat(trimmed)) {
    const kind: DetectedScannerInputKind = fromQr ? "upi_qr" : "manual_upi";
    return {
      rawInput: trimmed,
      inputKind: kind,
      detectedInputLabelKey: getInputLabelKey(kind),
      isValidPaymentRequest: true,
      recipientUpiId: trimmed.toLowerCase(),
      recipientName: null,
      requestedAmount: null,
      amountFormatted: "Amount not specified.",
      currency: "INR",
      transactionNote: null,
      transactionRef: null,
      extractedUrl: null,
      parseErrorKey: null,
    };
  }

  // 2. HTTP or HTTPS website links / Website QR (including schemeless domain paths like bit.ly/xyz)
  if (
    URL_LIKE_REGEX.test(trimmed) ||
    (!trimmed.includes("@") && SCHEMELESS_URL_REGEX.test(trimmed))
  ) {
    const parsedUrl = normalizeUrlForParsing(trimmed);
    const kind: DetectedScannerInputKind = fromQr ? "website_qr" : "http_url";
    if (!parsedUrl) {
      return makeNonPaymentResult(trimmed, "invalid", "scanner.errorInvalidUrl", {
        inconsistencyFlags: ["Malformed HTTP/HTTPS web address."],
      });
    }
    return makeNonPaymentResult(trimmed, kind, "scanner.errorNonUpiUrl", {
      extractedUrl: parsedUrl.href,
      scheme: parsedUrl.protocol.replace(/:$/, ""),
    });
  }

  // 3. Unsupported app deep links (upi://collect, phonepe://, paytmmp://, intent://, etc.)
  if (UNSUPPORTED_APP_DEEP_LINK_REGEX.test(trimmed)) {
    const scheme = extractScheme(trimmed) || "app";
    return makeNonPaymentResult(trimmed, "invalid", "scanner.errorUnsupportedScheme", {
      scheme,
      inconsistencyFlags: [
        `Unverified application or non-standard deep link ("${scheme}://") detected. CyberResolve Shield will never launch external apps automatically — verify the sender independently.`,
      ],
    });
  }

  // 4. UPI deep link (upi://pay?...)
  if (/^upi:\/\/pay\/?(?:[?#]|$)/i.test(trimmed)) {
    const linkKind: DetectedScannerInputKind = fromQr ? "upi_qr" : "upi_link";
    const hashIndex = trimmed.indexOf("#");
    if (hashIndex >= 0) {
      return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidUpiLink", {
        scheme: "upi",
        inconsistencyFlags: ["Payment URI contains an unexpected '#' fragment."],
      });
    }

    const queryIndex = trimmed.indexOf("?");
    if (queryIndex < 0) {
      return makeNonPaymentResult(trimmed, linkKind, "scanner.errorMissingPa", {
        scheme: "upi",
        inconsistencyFlags: ["Payment link is missing query parameters and recipient UPI ID (pa)."],
      });
    }

    const prefix = trimmed.slice(0, queryIndex);
    if (!/^upi:\/\/pay\/?$/i.test(prefix)) {
      return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidUpiLink", {
        scheme: "upi",
        inconsistencyFlags: ["Malformed upi://pay path prefix."],
      });
    }

    const queryString = trimmed.slice(queryIndex + 1);
    if (!queryString.trim()) {
      return makeNonPaymentResult(trimmed, linkKind, "scanner.errorMissingPa", {
        scheme: "upi",
        inconsistencyFlags: ["Missing recipient UPI ID (pa parameter)."],
      });
    }

    try {
      const segments = queryString.split("&");
      const values = new Map<string, string>();
      const rawValuesByKey = new Map<string, string[]>();
      const duplicateKeys = new Set<string>();

      for (const seg of segments) {
        if (!seg) continue;
        const eqIdx = seg.indexOf("=");
        if (eqIdx <= 0) {
          return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidUpiLink", {
            scheme: "upi",
            inconsistencyFlags: ["Malformed parameter syntax in payment query string."],
          });
        }
        const key = decodeStrictQueryComponent(seg.slice(0, eqIdx)).toLowerCase();
        const val = decodeStrictQueryComponent(seg.slice(eqIdx + 1));

        // Catch encoded HTML/script/Bidi hidden inside percent-encoded UPI fields
        const decodedDanger = detectDangerousPayloadReasons(val);
        if (decodedDanger.length > 0) {
          return makeNonPaymentResult(
            trimmed.slice(0, 500),
            "dangerous_payload",
            "scanner.errorProhibitedPayload",
            {
              scheme: "upi",
              isProhibitedPayload: true,
              securityReasons: decodedDanger,
            }
          );
        }

        if (!key) {
          return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidUpiLink", {
            scheme: "upi",
            inconsistencyFlags: ["Empty query key in payment link."],
          });
        }
        const list = rawValuesByKey.get(key) || [];
        list.push(val);
        rawValuesByKey.set(key, list);

        if (values.has(key)) {
          duplicateKeys.add(key);
        } else {
          values.set(key, val);
        }
      }

      const rawPa = values.get("pa") ?? null;
      const pn = values.get("pn") || null;
      const amRaw = values.get("am") ?? "";
      const cuRaw = values.get("cu") ?? "";
      const tn = values.get("tn") || null;
      const tr = values.get("tr") || null;

      if (duplicateKeys.size > 0) {
        const dupList = Array.from(duplicateKeys);
        return makeNonPaymentResult(trimmed, linkKind, "scanner.errorDuplicateParams", {
          scheme: "upi",
          recipientUpiId: rawPa && isValidUpiIdFormat(rawPa) ? rawPa.toLowerCase() : rawPa,
          recipientName: pn,
          transactionNote: tn,
          transactionRef: tr,
          duplicateParams: dupList,
          inconsistencyFlags: [
            `Conflicting or duplicate payment parameters found: ${dupList.join(", ")}.`,
          ],
        });
      }

      if (!rawPa) {
        return makeNonPaymentResult(trimmed, linkKind, "scanner.errorMissingPa", {
          scheme: "upi",
          recipientName: pn,
          transactionNote: tn,
          transactionRef: tr,
          inconsistencyFlags: ["Missing required recipient UPI ID (pa)."],
        });
      }

      if (!isValidUpiIdFormat(rawPa)) {
        return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidPa", {
          scheme: "upi",
          recipientUpiId: rawPa,
          recipientName: pn,
          transactionNote: tn,
          transactionRef: tr,
          inconsistencyFlags: [`Invalid UPI ID format: "${rawPa}".`],
        });
      }

      if (cuRaw && (!CURRENCY_CODE_REGEX.test(cuRaw) || cuRaw.toUpperCase() !== "INR")) {
        return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidCurrency", {
          scheme: "upi",
          recipientUpiId: rawPa.toLowerCase(),
          recipientName: pn,
          currency: cuRaw,
          transactionNote: tn,
          transactionRef: tr,
          inconsistencyFlags: [`Invalid currency code "${cuRaw}".`],
        });
      }

      let requestedAmount: number | null = null;
      if (amRaw !== "") {
        if (!/^\d+(\.\d{1,2})?$/.test(amRaw)) {
          return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidAmount", {
            scheme: "upi",
            recipientUpiId: rawPa.toLowerCase(),
            recipientName: pn,
            currency: cuRaw ? cuRaw.toUpperCase() : "INR",
            transactionNote: tn,
            transactionRef: tr,
            inconsistencyFlags: [`Invalid payment amount "${amRaw}".`],
          });
        }
        const numericAmount = Number(amRaw);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
          return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidAmount", {
            scheme: "upi",
            recipientUpiId: rawPa.toLowerCase(),
            recipientName: pn,
            currency: cuRaw ? cuRaw.toUpperCase() : "INR",
            transactionNote: tn,
            transactionRef: tr,
            inconsistencyFlags: [`Amount must be greater than zero (got "${amRaw}").`],
          });
        }
        requestedAmount = numericAmount;
      }

      return {
        rawInput: trimmed,
        inputKind: linkKind,
        detectedInputLabelKey: getInputLabelKey(linkKind),
        isValidPaymentRequest: true,
        recipientUpiId: rawPa.toLowerCase(),
        recipientName: pn,
        requestedAmount,
        amountFormatted: formatInrAmount(requestedAmount),
        currency: cuRaw ? cuRaw.toUpperCase() : "INR",
        transactionNote: tn,
        transactionRef: tr,
        extractedUrl: null,
        scheme: "upi",
        parseErrorKey: null,
      };
    } catch {
      return makeNonPaymentResult(trimmed, linkKind, "scanner.errorInvalidUpiLink", {
        scheme: "upi",
        inconsistencyFlags: ["Malformed percent-encoding or parameter formatting."],
      });
    }
  }

  // 5. Fallback by source: plain text QR vs invalid typed/pasted input
  if (fromQr) {
    return makeNonPaymentResult(trimmed, "plain_text", "scanner.infoPlainText");
  }

  if (source === "manual") {
    return makeNonPaymentResult(trimmed, "invalid", "scanner.errorInvalidManualUpi", {
      inconsistencyFlags: ["Input is not a valid UPI ID format (expected name@bank)."],
    });
  }

  return makeNonPaymentResult(trimmed, "invalid", "scanner.errorInvalidUpiLink");
}
