import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type {
  RegistrySearchSummary,
  UrlReputationCheckResponse,
  UrlReputationProviderInfo,
  UrlReputationVerdict,
} from "../src/features/awareness/types/awareness.ts";
import {
  analyzeWebsiteUrl,
  findRedirectParamUrl,
  isExecutableUrlPath,
  normalizeUrlForParsing,
} from "../src/features/awareness/utils/urlValidation.ts";
import { detectDangerousPayloadReasons } from "../src/features/awareness/utils/upiParser.ts";
import { lookupRegistryRecords } from "./registry.ts";
import {
  canonicalizeSafeBrowsingUrl,
  computeExpressionHashes,
  generateSafeBrowsingExpressions,
  parseSafeBrowsingV5HashesProtobuf,
  parseSafeBrowsingV5HashesResponse,
  parseSafeBrowsingV5UrlsProtobuf,
} from "./safeBrowsingV5.ts";

interface CachedThreatEntry {
  expiresAtMs: number;
  threatTypes: string[];
  checkedAt: string;
}

const reputationCache = new Map<string, CachedThreatEntry>();
const PLACEHOLDER_KEYS = new Set([
  "",
  "MY_GOOGLE_SAFE_BROWSING_API_KEY",
  "YOUR_API_KEY",
  "YOUR_GOOGLE_SAFE_BROWSING_API_KEY",
]);

export function clearReputationCacheForTests(): void {
  reputationCache.clear();
}

export function isSensitiveUrl(url: URL): boolean {
  return (
    Boolean(url.username || url.password || url.search || url.hash) ||
    /(?:token|secret|reset|invite|auth|session)|[A-Za-z0-9_-]{32,}/i.test(url.pathname)
  );
}

export function describeThreatType(threatType: string): {
  title: string;
  explanation: string;
} {
  switch (threatType.toUpperCase()) {
    case "SOCIAL_ENGINEERING":
      return {
        title: "Phishing / Social Engineering Detected",
        explanation:
          "Google Safe Browsing flagged this link as deceptive or designed to trick visitors into sharing passwords, OTPs, or payment details.",
      };
    case "MALWARE":
      return {
        title: "Malware Threat Detected",
        explanation:
          "Google Safe Browsing flagged this link for distributing harmful software or malicious downloads.",
      };
    case "UNWANTED_SOFTWARE":
      return {
        title: "Unwanted Software Detected",
        explanation:
          "Google Safe Browsing flagged this link for deceptive or unwanted software behavior.",
      };
    case "POTENTIALLY_HARMFUL_APPLICATION":
      return {
        title: "Potentially Harmful App Source Detected",
        explanation:
          "Google Safe Browsing flagged this link as distributing potentially harmful mobile or desktop applications.",
      };
    default:
      return {
        title: `Threat Reported (${threatType})`,
        explanation:
          "Google Safe Browsing returned a safety warning for this website address.",
      };
  }
}

function getConfiguredProvider(): "google_safe_browsing" | "google_web_risk" | null {
  const raw = (process.env.URL_REPUTATION_PROVIDER || "google_safe_browsing").trim().toLowerCase();
  if (raw === "google_safe_browsing" || raw === "google_web_risk") {
    return raw;
  }
  return null;
}

function getApiKeyForProvider(
  provider: "google_safe_browsing" | "google_web_risk"
): string | null {
  const raw =
    provider === "google_web_risk"
      ? process.env.GOOGLE_WEB_RISK_API_KEY
      : process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  const trimmed = raw?.trim() || "";
  if (!trimmed || PLACEHOLDER_KEYS.has(trimmed)) {
    return null;
  }
  return trimmed;
}

export async function checkUrlWithReputationProvider(
  rawUrl: string,
  fetcher: typeof fetch = fetch
): Promise<UrlReputationProviderInfo> {
  const nowIso = new Date().toISOString();
  const parsed = normalizeUrlForParsing(rawUrl);
  if (!parsed) {
    return {
      provider: "google_safe_browsing",
      configured: false,
      verified: false,
      threatTypes: [],
      cached: false,
      checkedAt: nowIso,
      statusCode: 422,
      error: "Only valid HTTP or HTTPS website links can be verified.",
    };
  }

  const provider = getConfiguredProvider();
  if (!provider) {
    return {
      provider: "google_safe_browsing",
      configured: false,
      verified: false,
      threatTypes: [],
      cached: false,
      checkedAt: nowIso,
      statusCode: 503,
      error:
        "Unsupported URL_REPUTATION_PROVIDER. Set URL_REPUTATION_PROVIDER=google_safe_browsing or google_web_risk.",
    };
  }

  const apiKey = getApiKeyForProvider(provider);
  if (!apiKey) {
    const envVarName =
      provider === "google_web_risk"
        ? "GOOGLE_WEB_RISK_API_KEY"
        : "GOOGLE_SAFE_BROWSING_API_KEY";
    return {
      provider,
      configured: false,
      verified: false,
      threatTypes: [],
      cached: false,
      checkedAt: nowIso,
      statusCode: 503,
      error: `${envVarName} is not configured in the backend environment (.env / .env.local). Live URL reputation check could not run.`,
    };
  }

  const sbMethod = (process.env.GOOGLE_SAFE_BROWSING_METHOD || "hashes").trim().toLowerCase();
  const useHashesSearch = provider === "google_safe_browsing" && sbMethod !== "urls";

  const canonicalUrl =
    provider === "google_safe_browsing"
      ? canonicalizeSafeBrowsingUrl(parsed.href)
      : parsed.href;
  const hashedExpressions = useHashesSearch
    ? computeExpressionHashes(generateSafeBrowsingExpressions(canonicalUrl))
    : [];

  const cacheKey = createHash("sha256")
    .update(`${provider}:${useHashesSearch ? "hashes" : "urls"}:${canonicalUrl}`)
    .digest("hex");
  const cached = reputationCache.get(cacheKey);
  if (cached && cached.expiresAtMs > Date.now()) {
    return {
      provider,
      configured: true,
      verified: true,
      threatTypes: cached.threatTypes,
      cached: true,
      checkedAt: cached.checkedAt,
      statusCode: 200,
      error: null,
    };
  }

  // Never fetch or visit the user's target URL — only query the fixed Google API host.
  const endpoint = new URL(
    provider === "google_web_risk"
      ? "https://webrisk.googleapis.com/v1/uris:search"
      : useHashesSearch
      ? "https://safebrowsing.googleapis.com/v5/hashes:search"
      : "https://safebrowsing.googleapis.com/v5/urls:search"
  );

  if (provider === "google_web_risk") {
    endpoint.searchParams.set("uri", parsed.href);
    for (const threatType of [
      "MALWARE",
      "SOCIAL_ENGINEERING",
      "UNWANTED_SOFTWARE",
    ]) {
      endpoint.searchParams.append("threatTypes", threatType);
    }
  } else if (useHashesSearch) {
    const uniquePrefixes = Array.from(
      new Set(hashedExpressions.map((h) => h.prefixBase64))
    );
    for (const prefix of uniquePrefixes) {
      endpoint.searchParams.append("hashPrefixes", prefix);
    }
  } else {
    endpoint.searchParams.set("urls", parsed.href);
  }

  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const candidate = await fetcher(endpoint, {
        method: "GET",
        headers: {
          "X-Goog-Api-Key": apiKey,
          Accept:
            provider === "google_safe_browsing"
              ? "application/x-protobuf, application/json"
              : "application/json",
        },
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      response = candidate;
      // Only retry transient 5xx responses once; never retry 400/401/403/429.
      if (candidate.ok || candidate.status < 500 || attempt === 1) {
        break;
      }
    } catch {
      if (attempt === 1) {
        response = null;
      }
    }
    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  if (!response) {
    return {
      provider,
      configured: true,
      verified: false,
      threatTypes: [],
      cached: false,
      checkedAt: nowIso,
      statusCode: 503,
      error:
        "Google URL reputation service is unreachable or timed out. The website link has not been verified.",
    };
  }

  if (!response.ok) {
    if (response.status === 429) {
      return {
        provider,
        configured: true,
        verified: false,
        threatTypes: [],
        cached: false,
        checkedAt: nowIso,
        statusCode: 429,
        error:
          "Google Safe Browsing rate limit reached (HTTP 429). Please wait a moment and try again.",
      };
    }
    if (response.status === 400) {
      return {
        provider,
        configured: true,
        verified: false,
        threatTypes: [],
        cached: false,
        checkedAt: nowIso,
        statusCode: 400,
        error:
          "Google Safe Browsing rejected the URL request parameters (HTTP 400). Check URL formatting and API version.",
      };
    }
    if (response.status === 401 || response.status === 403) {
      return {
        provider,
        configured: true,
        verified: false,
        threatTypes: [],
        cached: false,
        checkedAt: nowIso,
        statusCode: response.status,
        error: `Google URL reputation API rejected credentials or access permissions (HTTP ${response.status}). Ensure a standard Google Cloud API key (AIza...) with the Safe Browsing API enabled is configured and key restrictions permit Safe Browsing API.`,
      };
    }
    return {
      provider,
      configured: true,
      verified: false,
      threatTypes: [],
      cached: false,
      checkedAt: nowIso,
      statusCode: 503,
      error: `Google URL reputation service returned an error (HTTP ${response.status}).`,
    };
  }

  try {
    let threatTypes: string[] = [];
    let ttlMs = 0;

    if (provider === "google_safe_browsing") {
      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      if (contentType.includes("json")) {
        const payload = (await response.json()) as Record<string, unknown>;
        if (!payload || Array.isArray(payload) || typeof payload !== "object" || payload.error) {
          throw new Error("Invalid provider response");
        }
        if (
          typeof payload.cacheDuration !== "string" ||
          !/^\d+(?:\.\d+)?s$/.test(payload.cacheDuration)
        ) {
          throw new Error("Missing cache duration");
        }
        if (payload.threats !== undefined && !Array.isArray(payload.threats)) {
          throw new Error("Invalid threats");
        }

        if (useHashesSearch) {
          const expectedHashes = new Set(hashedExpressions.map((h) => h.fullHashBase64));
          const parsedHashes = parseSafeBrowsingV5HashesResponse(payload, expectedHashes);
          threatTypes = parsedHashes.threatTypes;
          ttlMs = parsedHashes.cacheMs;
        } else {
          const threats = Array.isArray(payload.threats)
            ? (payload.threats as Array<Record<string, unknown>>)
            : [];
          const collected = new Set<string>();
          for (const item of threats) {
            if (Array.isArray(item.threatTypes)) {
              for (const t of item.threatTypes) {
                if (typeof t === "string" && t.trim()) {
                  collected.add(t.trim());
                }
              }
            }
          }
          threatTypes = Array.from(collected);

          const durMatch = payload.cacheDuration.match(/^(\d+(?:\.\d+)?)s$/);
          if (durMatch) {
            ttlMs = Math.max(0, Number(durMatch[1]) * 1000);
          }
        }
      } else if (
        contentType.includes("protobuf") ||
        contentType.includes("octet-stream") ||
        contentType === ""
      ) {
        const rawBytes = new Uint8Array(await response.arrayBuffer());
        if (useHashesSearch) {
          const expectedHashes = new Set(hashedExpressions.map((h) => h.fullHashBase64));
          const parsedProto = parseSafeBrowsingV5HashesProtobuf(rawBytes, expectedHashes);
          threatTypes = parsedProto.threatTypes;
          ttlMs = parsedProto.cacheMs;
        } else {
          const parsedProto = parseSafeBrowsingV5UrlsProtobuf(rawBytes);
          threatTypes = parsedProto.threatTypes;
          ttlMs = parsedProto.cacheMs;
        }
      } else {
        throw new Error(`Unsupported Safe Browsing response content-type: ${contentType}`);
      }
    } else {
      const payload = (await response.json()) as Record<string, unknown>;
      if (!payload || Array.isArray(payload) || typeof payload !== "object" || payload.error) {
        throw new Error("Invalid provider response");
      }
      const threat =
        payload.threat && typeof payload.threat === "object"
          ? (payload.threat as Record<string, unknown>)
          : null;
      if (threat && Array.isArray(threat.threatTypes)) {
        threatTypes = threat.threatTypes.filter(
          (t): t is string => typeof t === "string" && t.trim().length > 0
        );
      }
      if (threat && typeof threat.expireTime === "string") {
        const parsedMs = Date.parse(threat.expireTime);
        if (Number.isFinite(parsedMs)) {
          ttlMs = Math.max(0, parsedMs - Date.now());
        }
      }
    }

    if (ttlMs > 0) {
      if (reputationCache.size >= 1000) {
        for (const [k, v] of reputationCache.entries()) {
          if (v.expiresAtMs <= Date.now()) reputationCache.delete(k);
        }
        if (reputationCache.size >= 1000) {
          const oldestKey = reputationCache.keys().next().value;
          if (oldestKey) reputationCache.delete(oldestKey);
        }
      }
      reputationCache.set(cacheKey, {
        expiresAtMs: Date.now() + Math.min(ttlMs, 24 * 60 * 60 * 1000),
        threatTypes,
        checkedAt: nowIso,
      });
    }

    return {
      provider,
      configured: true,
      verified: true,
      threatTypes,
      cached: false,
      checkedAt: nowIso,
      statusCode: 200,
      error: null,
    };
  } catch {
    return {
      provider,
      configured: true,
      verified: false,
      threatTypes: [],
      cached: false,
      checkedAt: nowIso,
      statusCode: 503,
      error: "Threat service returned an unreadable response. Link has not been verified.",
    };
  }
}

export async function performWebsiteSafetyCheck(
  db: DatabaseSync,
  input: { url: string; sensitiveConsent?: boolean },
  fetcher: typeof fetch = fetch
): Promise<UrlReputationCheckResponse> {
  const trimmed = typeof input.url === "string" ? input.url.trim() : "";

  // Never send UPI links or UPI IDs to Google Safe Browsing.
  if (
    /^(?:upi|phonepe|paytmmp|gpay|tez|bhim):/i.test(trimmed) ||
    /^[^\s/]+@[^\s/]+$/.test(trimmed)
  ) {
    throw Object.assign(
      new Error(
        "UPI links and UPI IDs are verified locally and against the scam registry — never sent to Google Safe Browsing."
      ),
      { statusCode: 422, code: "NON_HTTP_URL" }
    );
  }

  const parsed = normalizeUrlForParsing(trimmed);
  if (!parsed) {
    throw Object.assign(
      new Error("Enter a valid HTTP or HTTPS website link to check."),
      { statusCode: 422, code: "INVALID_URL" }
    );
  }

  const structural = analyzeWebsiteUrl(parsed.href);
  const sensitive = isSensitiveUrl(parsed);
  const executableExt = isExecutableUrlPath(parsed);
  const redirectMatch = findRedirectParamUrl(parsed);
  const dangerousPayloadHits = detectDangerousPayloadReasons(trimmed);
  const hasProhibitedPayload =
    Boolean(executableExt) ||
    Boolean(redirectMatch?.isDangerousTarget) ||
    dangerousPayloadHits.length > 0;

  let registrySummary: RegistrySearchSummary | null = null;
  let registryError: string | null = null;

  try {
    const regResult = await lookupRegistryRecords(
      db,
      "website",
      parsed.hostname.toLowerCase(),
      fetcher
    );
    registrySummary = regResult.summary;
    structural.registrySummary = regResult.summary;
    if (regResult.summary.totalReports > 0) {
      structural.indicators.push({
        id: "reported_domain",
        titleKey: "websiteChecker.indicators.reported.title",
        explanationKey: "websiteChecker.indicators.reported.explanation",
        fallbackTitle: `Domain has ${regResult.summary.totalReports} community report(s) in the scam registry`,
        fallbackExplanation:
          "Previously reported in community records. Independently verify before visiting or making payments.",
      });
    }
  } catch (err) {
    registryError =
      err instanceof Error
        ? err.message
        : "Community Scam Registry lookup failed.";
  }

  let providerInfo: UrlReputationProviderInfo;
  let requiresSensitiveConsent = false;

  if (sensitive && !input.sensitiveConsent) {
    requiresSensitiveConsent = true;
    const configuredProvider = getConfiguredProvider() || "google_safe_browsing";
    providerInfo = {
      provider: configuredProvider,
      configured: Boolean(getApiKeyForProvider(configuredProvider)),
      verified: false,
      threatTypes: [],
      cached: false,
      checkedAt: new Date().toISOString(),
      statusCode: 428,
      error:
        "This link contains query parameters, fragments, credentials, or token-like text that could be private. Confirm explicit consent below to send it to Google Safe Browsing.",
    };
  } else {
    providerInfo = await checkUrlWithReputationProvider(parsed.href, fetcher);
  }

  let status: UrlReputationVerdict;
  if (
    providerInfo.verified && providerInfo.threatTypes.length > 0
  ) {
    status = "Known Dangerous Link";
  } else if (!providerInfo.verified || registryError) {
    status = "Unable to Verify";
  } else if (
    hasProhibitedPayload || structural.indicators.length > 0 ||
    (registrySummary && registrySummary.totalReports > 0)
  ) {
    status = "Suspicious Link";
  } else {
    status = "No Known Threats Detected";
  }

  const recommendations: string[] = [
    "Keep suspicious links unopened. Type official bank, utility, or .gov.in web addresses manually.",
    "HTTPS (the lock icon) encrypts traffic only — scammers also use HTTPS. Never treat HTTPS as proof a site is safe.",
    "This check uses URL reputation lists and structural rules; it does not scan website code or guarantee complete safety.",
  ];
  if (status === "Known Dangerous Link" || status === "Suspicious Link") {
    recommendations.unshift(
      "Do not open this link, log in, share OTPs/PINs, or install downloaded files from it."
    );
  }

  const providerLabel =
    providerInfo.provider === "google_web_risk"
      ? "Google Cloud Web Risk"
      : "Google Safe Browsing API v5 (Threat check powered by Google Safe Browsing)";
  const regLabel = registrySummary?.verificationSource || "Community Scam Registry";

  return {
    status,
    enteredAddress: parsed.href,
    extractedDomain: parsed.hostname.toLowerCase(),
    usesHttps: parsed.protocol === "https:",
    sensitiveWarning: sensitive,
    requiresSensitiveConsent,
    structural,
    registry: registrySummary,
    provider: providerInfo,
    verificationSource: `${providerLabel} + ${regLabel} + Local URL Structure Rules`,
    recommendations,
    error: providerInfo.error || registryError,
  };
}
