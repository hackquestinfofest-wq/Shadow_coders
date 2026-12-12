import type {
  RegistrySearchSummary,
  WebsiteAnalysisResult,
  WebsiteWarningIndicator,
} from "../types/awareness";

const URL_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "rb.gy",
  "cutt.ly",
  "is.gd",
  "v.gd",
  "shorturl.at",
  "tiny.cc",
  "t.ly",
  "rebrand.ly",
  "short.io",
  "lnkd.in",
  "buff.ly",
  "clck.ru",
]);

export const EXECUTABLE_DOWNLOAD_EXTENSIONS = [
  ".apk",
  ".exe",
  ".bat",
  ".cmd",
  ".scr",
  ".msi",
  ".vbs",
  ".ps1",
  ".sh",
  ".hta",
  ".jar",
  ".dll",
];

const ARCHIVE_SUSPICIOUS_EXTENSIONS = [".zip", ".rar", ".7z"];
const SUSPICIOUS_EXTENSIONS = [
  ...EXECUTABLE_DOWNLOAD_EXTENSIONS,
  ...ARCHIVE_SUSPICIOUS_EXTENSIONS,
];
const REDIRECT_PARAM_KEYS = new Set([
  "redirect",
  "redirect_uri",
  "redirect_url",
  "url",
  "next",
  "target",
  "goto",
  "dest",
  "destination",
  "return",
  "return_to",
  "continue",
  "r",
  "u",
]);
const SUSPICIOUS_UNICODE_REGEX = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\uFEFF]/;

export function isExecutableUrlPath(parsed: URL): string | null {
  const lowerPath = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const hit = EXECUTABLE_DOWNLOAD_EXTENSIONS.find(
    (ext) => lowerPath.endsWith(ext) || lowerPath.includes(`${ext}?`) || lowerPath.includes(`${ext}&`)
  );
  return hit || null;
}

export function findRedirectParamUrl(parsed: URL): { key: string; target: string; isDangerousTarget: boolean } | null {
  for (const [key, val] of parsed.searchParams.entries()) {
    const cleanKey = key.toLowerCase();
    const cleanVal = val.trim();
    if (!cleanVal) continue;
    if (/^(?:javascript|data|vbscript|file):/i.test(cleanVal)) {
      return { key, target: cleanVal, isDangerousTarget: true };
    }
    if (
      REDIRECT_PARAM_KEYS.has(cleanKey) &&
      (/^(?:https?:)?\/\//i.test(cleanVal) || /^www\./i.test(cleanVal))
    ) {
      return { key, target: cleanVal, isDangerousTarget: false };
    }
  }
  return null;
}

const BRAND_KEYWORDS = [
  "sbi",
  "hdfc",
  "icici",
  "axis",
  "kotak",
  "rbi",
  "parivahan",
  "echallan",
  "uidai",
  "aadhaar",
  "paytm",
  "phonepe",
  "gpay",
  "googlepay",
  "npci",
  "irctc",
  "goa-tourism",
  "goa",
  "booking",
  "airbnb",
  "makemytrip",
  "goibibo",
];

const OFFICIAL_SAFE_EXACT = new Set([
  "cybercrime.gov.in",
  "echallan.parivahan.gov.in",
  "parivahan.gov.in",
  "uidai.gov.in",
  "rbi.org.in",
  "onlinesbi.sbi",
  "sbi.co.in",
  "npci.org.in",
]);

function isIpHostname(hostname: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    return true;
  }
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    return true;
  }
  return false;
}

function hasLookalikeCharactersOrPattern(hostname: string): boolean {
  // Homoglyphs / punycode or classic digit substitutions like amaz0n, paytm-kyc, sb1
  if (/xn--/i.test(hostname)) return false; // handled separately as IDN
  if (/(sb1|amaz0n|g00gle|micr0soft|paytm-?kyc|parivahan-?pay|sbi-?kyc|echallan-?pay)/i.test(hostname)) {
    return true;
  }
  // Multiple hyphens often used in spoofed domains like secure-bank-login-verify.com
  const hyphenCount = (hostname.match(/-/g) || []).length;
  return hyphenCount >= 2;
}

export function normalizeUrlForParsing(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      // Allow IPv4 hostnames without dots check? IPv4 has dots; localhost doesn't.
      if (!isIpHostname(parsed.hostname)) return null;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function analyzeWebsiteUrl(
  rawUrl: string,
  lookupRegistry?: (domain: string) => RegistrySearchSummary | null
): WebsiteAnalysisResult {
  const entered = rawUrl.trim();
  const parsed = normalizeUrlForParsing(entered);

  if (!parsed) {
    return {
      isValidFormat: false,
      enteredAddress: entered,
      extractedDomain: null,
      usesHttps: false,
      indicators: [],
      registrySummary: null,
      recommendationsKeys: [
        "websiteChecker.recommendations.verifyFormat",
        "websiteChecker.recommendations.neverClickUnknown",
      ],
      errorKey: "websiteChecker.invalidFormat",
    };
  }

  const domain = parsed.hostname.toLowerCase();
  const usesHttps = parsed.protocol === "https:";
  const indicators: WebsiteWarningIndicator[] = [];

  if (parsed.username || parsed.password || entered.includes("@")) {
    indicators.push({
      id: "embedded_username",
      titleKey: "websiteChecker.indicators.embeddedUsername.title",
      explanationKey: "websiteChecker.indicators.embeddedUsername.explanation",
      fallbackTitle: "Embedded username in web address",
      fallbackExplanation:
        "The address uses '@' to disguise the real destination. Everything before '@' can be a fake brand name while the real server comes after '@'.",
    });
  }

  if (isIpHostname(domain)) {
    indicators.push({
      id: "ip_address",
      titleKey: "websiteChecker.indicators.ipAddress.title",
      explanationKey: "websiteChecker.indicators.ipAddress.explanation",
      fallbackTitle: "Uses a numeric IP address instead of a domain name",
      fallbackExplanation:
        "Legitimate banks, government offices, and established hotels rarely ask customers to log in or pay through a raw IP address.",
    });
  }

  const labels = domain.split(".").filter(Boolean);
  if (labels.length >= 4 && !OFFICIAL_SAFE_EXACT.has(domain)) {
    indicators.push({
      id: "excessive_subdomains",
      titleKey: "websiteChecker.indicators.excessiveSubdomains.title",
      explanationKey: "websiteChecker.indicators.excessiveSubdomains.explanation",
      fallbackTitle: "Excessive subdomains in domain structure",
      fallbackExplanation:
        "Scammers add extra subdomains (like bank.verify.example.com) so the trusted name appears first even though someone else owns the main domain.",
    });
  }

  if (domain.includes("xn--") || /[^\x00-\x7F]/.test(domain) || SUSPICIOUS_UNICODE_REGEX.test(entered)) {
    indicators.push({
      id: "idn_homograph",
      titleKey: "websiteChecker.indicators.idn.title",
      explanationKey: "websiteChecker.indicators.idn.explanation",
      fallbackTitle: "Internationalized / lookalike or invisible Unicode characters",
      fallbackExplanation:
        "This address contains non-ASCII, Punycode (xn--), or invisible Unicode characters that can visually disguise the real link.",
    });
  }

  const redirectMatch = findRedirectParamUrl(parsed);
  if (redirectMatch) {
    indicators.push({
      id: "malicious_redirect",
      titleKey: "websiteChecker.indicators.redirect.title",
      explanationKey: "websiteChecker.indicators.redirect.explanation",
      fallbackTitle: redirectMatch.isDangerousTarget
        ? `Prohibited script/data redirect in "${redirectMatch.key}" parameter`
        : `Open redirect parameter ("${redirectMatch.key}") forwards to another destination`,
      fallbackExplanation:
        "Links that embed another destination inside a redirect parameter are often used to mask phishing sites behind a familiar domain.",
    });
  }

  const cleanShortenerHost = domain.replace(/^www\./, "");
  if (URL_SHORTENERS.has(cleanShortenerHost)) {
    indicators.push({
      id: "url_shortener",
      titleKey: "websiteChecker.indicators.shortener.title",
      explanationKey: "websiteChecker.indicators.shortener.explanation",
      fallbackTitle: "Shortened link hides the true destination",
      fallbackExplanation:
        "URL shorteners hide which website you will actually land on. Avoid using shortened links for payments or KYC updates.",
    });
  }

  if (hasLookalikeCharactersOrPattern(domain) && !OFFICIAL_SAFE_EXACT.has(domain)) {
    indicators.push({
      id: "lookalike_domain",
      titleKey: "websiteChecker.indicators.lookalike.title",
      explanationKey: "websiteChecker.indicators.lookalike.explanation",
      fallbackTitle: "Lookalike or heavily hyphenated domain pattern",
      fallbackExplanation:
        "The domain uses character substitutions or multiple hyphens commonly seen in phishing pages.",
    });
  }

  const lowerPath = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const matchedExt = SUSPICIOUS_EXTENSIONS.find(
    (ext) => lowerPath.endsWith(ext) || lowerPath.includes(`${ext}?`) || lowerPath.includes(`${ext}&`)
  );
  if (matchedExt) {
    indicators.push({
      id: "suspicious_extension",
      titleKey: "websiteChecker.indicators.extension.title",
      explanationKey: "websiteChecker.indicators.extension.explanation",
      fallbackTitle: `Link points to a downloadable file (${matchedExt})`,
      fallbackExplanation:
        "Links ending in installer or archive extensions like .apk or .exe can install harmful software on your device.",
    });
  }

  // Misleading brand name in unrelated domain
  const mainDomain = labels.slice(-2).join(".");
  const matchedBrand = BRAND_KEYWORDS.find((brand) => domain.includes(brand));
  if (matchedBrand && !OFFICIAL_SAFE_EXACT.has(domain) && !domain.endsWith(".gov.in") && !domain.endsWith(".nic.in")) {
    indicators.push({
      id: "misleading_brand",
      titleKey: "websiteChecker.indicators.brand.title",
      explanationKey: "websiteChecker.indicators.brand.explanation",
      fallbackTitle: `Contains familiar name ("${matchedBrand}") on an unverified domain (${mainDomain})`,
      fallbackExplanation:
        "Phishing websites frequently place bank, government, or travel brand names inside unrelated domains.",
    });
  }

  if (!usesHttps) {
    indicators.push({
      id: "unencrypted_http",
      titleKey: "websiteChecker.indicators.http.title",
      explanationKey: "websiteChecker.indicators.http.explanation",
      fallbackTitle: "Uses unencrypted HTTP instead of HTTPS",
      fallbackExplanation:
        "Information entered on HTTP sites is not encrypted. Note that HTTPS alone also never guarantees a website is genuine.",
    });
  }

  const registrySummary = lookupRegistry ? lookupRegistry(domain) : null;
  if (registrySummary && registrySummary.totalReports > 0) {
    indicators.push({
      id: "reported_domain",
      titleKey: "websiteChecker.indicators.reported.title",
      explanationKey: "websiteChecker.indicators.reported.explanation",
      fallbackTitle: `Domain has ${registrySummary.totalReports} community report(s) in demonstration registry`,
      fallbackExplanation:
        "Previously reported in demonstration records. Independently verify before visiting or making payments.",
    });
  }

  return {
    isValidFormat: true,
    enteredAddress: entered,
    extractedDomain: domain,
    usesHttps,
    indicators,
    registrySummary,
    recommendationsKeys: [
      "websiteChecker.recommendations.neverOpenUncertain",
      "websiteChecker.recommendations.httpsNotSafe",
      "websiteChecker.recommendations.typeOfficialAddress",
    ],
    errorKey: null,
  };
}
