import type { UrlReputationCheckResponse } from "../types/awareness";
import { analyzeWebsiteUrl } from "../utils/urlValidation";

export async function checkWebsiteReputation(
  rawUrl: string,
  sensitiveConsent = false
): Promise<UrlReputationCheckResponse> {
  const trimmed = rawUrl.trim();
  const localStructural = analyzeWebsiteUrl(trimmed);

  try {
    const response = await fetch("/api/awareness/url/check", {
      method: "POST",
      signal: AbortSignal.timeout(25000),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ url: trimmed, sensitiveConsent }),
    });

    const data = (await response.json().catch(() => null)) as
      | (UrlReputationCheckResponse & { error?: string; code?: string })
      | null;

    if (!response.ok) {
      const errorMsg =
        data?.error ||
        (response.status === 429
          ? "Rate limit reached for URL checks. Please wait a minute and try again."
          : `URL safety verification failed (HTTP ${response.status}).`);
      return {
        status: "Unable to Verify",
        enteredAddress: localStructural.enteredAddress,
        extractedDomain: localStructural.extractedDomain,
        usesHttps: localStructural.usesHttps,
        structural: localStructural,
        registry: null,
        provider: {
          provider: "google_safe_browsing",
          configured: false,
          verified: false,
          threatTypes: [],
          cached: false,
          checkedAt: new Date().toISOString(),
          statusCode: response.status,
          error: errorMsg,
        },
        verificationSource: "Local Structural URL Rules (Server Unavailable)",
        recommendations: [
          "Keep this link unopened until it can be independently verified.",
          "Type official bank, utility, or .gov.in web addresses manually.",
        ],
        error: errorMsg,
      };
    }

    if (!data || !data.status) {
      throw new Error("Malformed response from URL safety API.");
    }

    return data;
  } catch {
    return {
      status: "Unable to Verify",
      enteredAddress: localStructural.enteredAddress,
      extractedDomain: localStructural.extractedDomain,
      usesHttps: localStructural.usesHttps,
      structural: localStructural,
      registry: null,
      provider: {
        provider: "google_safe_browsing",
        configured: false,
        verified: false,
        threatTypes: [],
        cached: false,
        checkedAt: new Date().toISOString(),
        statusCode: 503,
        error: "Could not connect to the backend URL verification service.",
      },
      verificationSource: "Local Structural URL Rules (Network Error)",
      recommendations: [
        "Keep this link unopened until it can be independently verified.",
        "Type official bank, utility, or .gov.in web addresses manually.",
      ],
      error: "Could not connect to the backend URL verification service.",
    };
  }
}
