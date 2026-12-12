import { INITIAL_DEMO_REGISTRY_REPORTS } from "../data/mockReports";
import type {
  IdentifierType,
  NewScamReportInput,
  RegistryRiskStatus,
  RegistrySearchSummary,
  ScamRegistryRecord,
} from "../types/awareness";
import { isValidUpiIdFormat } from "../utils/upiParser";
import { normalizeUrlForParsing } from "../utils/urlValidation";

const REGISTRY_STORAGE_KEY = "cyberresolve_shield_demo_registry_v1";
const USER_LOCAL_DEMO_STORAGE_KEY = "cyberresolve_shield_user_demo_reports_v1";
let registryServerSyncEnabled = false;

function loadUserSubmittedDemoReports(): ScamRegistryRecord[] {
  try {
    const raw = localStorage.getItem(USER_LOCAL_DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as ScamRegistryRecord[];
    }
  } catch {
    // ignore storage read errors
  }
  return [];
}

function saveUserSubmittedDemoReports(records: ScamRegistryRecord[]): void {
  try {
    localStorage.setItem(USER_LOCAL_DEMO_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage write errors
  }
}

export interface RegistryService {
  setServerSyncEnabled(enabled: boolean): void;
  searchIdentifier(
    identifierType: IdentifierType,
    query: string
  ): Promise<RegistrySearchSummary>;
  searchSync(identifierType: IdentifierType, query: string): RegistrySearchSummary;
  submitDemoReport(input: NewScamReportInput): Promise<ScamRegistryRecord>;
  getAllDemoReports(): ScamRegistryRecord[];
}

export function normalizeIdentifier(type: IdentifierType, raw: string): string {
  const trimmed = raw.trim();
  if (type === "upi" || type === "email") {
    return trimmed.toLowerCase();
  }
  if (type === "phone") {
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
    return digits;
  }
  if (type === "website") {
    const parsed = normalizeUrlForParsing(trimmed);
    if (parsed) return parsed.hostname.toLowerCase();
    return trimmed.toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
  }
  return trimmed.toLowerCase();
}

export function validateIdentifierInput(
  type: IdentifierType,
  raw: string
): { valid: boolean; errorKey: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, errorKey: "registry.validation.empty" };
  }
  if (type === "upi") {
    return isValidUpiIdFormat(trimmed)
      ? { valid: true, errorKey: null }
      : { valid: false, errorKey: "registry.validation.invalidUpi" };
  }
  if (type === "phone") {
    const digits = trimmed.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 13
      ? { valid: true, errorKey: null }
      : { valid: false, errorKey: "registry.validation.invalidPhone" };
  }
  if (type === "website") {
    const parsed = normalizeUrlForParsing(trimmed);
    return parsed
      ? { valid: true, errorKey: null }
      : { valid: false, errorKey: "registry.validation.invalidWebsite" };
  }
  if (type === "email") {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
      ? { valid: true, errorKey: null }
      : { valid: false, errorKey: "registry.validation.invalidEmail" };
  }
  return { valid: true, errorKey: null };
}

export function deduplicateRegistryIncidents(
  records: ScamRegistryRecord[]
): ScamRegistryRecord[] {
  const seen = new Set<string>();
  const unique: ScamRegistryRecord[] = [];
  for (const rec of records) {
    const fingerprint = [
      rec.identifierType,
      rec.normalizedIdentifier,
      rec.incidentDate.trim(),
      rec.scamCategory.trim().toLowerCase(),
      rec.location.trim().toLowerCase(),
      String(Math.max(0, Number(rec.reportedLossInr) || 0)),
    ].join("|");
    if (!seen.has(fingerprint)) {
      seen.add(fingerprint);
      unique.push(rec);
    }
  }
  return unique;
}

function loadDemoReports(): ScamRegistryRecord[] {
  try {
    const raw = localStorage.getItem(REGISTRY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage read errors in Node test runner
  }
  return INITIAL_DEMO_REGISTRY_REPORTS;
}

function saveDemoReports(records: ScamRegistryRecord[]): void {
  try {
    localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage write errors
  }
}

export function buildSearchSummary(
  identifierType: IdentifierType,
  query: string,
  allRecords: ScamRegistryRecord[],
  verificationSource = "Local Demonstration Dataset"
): RegistrySearchSummary {
  const normalized = normalizeIdentifier(identifierType, query);
  const matching = allRecords.filter(
    (rec) =>
      rec.identifierType === identifierType &&
      rec.normalizedIdentifier === normalized
  );
  const deduped = deduplicateRegistryIncidents(matching);

  if (deduped.length === 0) {
    return {
      query: query.trim(),
      identifierType,
      records: [],
      totalReports: 0,
      deduplicatedIncidentCount: 0,
      combinedLossInr: 0,
      locations: [],
      categories: [],
      lastReportedDate: null,
      status: "No Known Reports",
      guidanceKey: "registry.noMatchNotice",
      verificationSource,
    };
  }

  const combinedLossInr = deduped.reduce(
    (sum, r) => sum + Math.max(0, Number(r.reportedLossInr) || 0),
    0
  );
  const locations = Array.from(new Set(deduped.map((r) => r.location)));
  const categories = Array.from(new Set(deduped.map((r) => r.scamCategory)));
  const sortedDates = deduped
    .map((r) => r.incidentDate)
    .sort((a, b) => (a > b ? -1 : 1));
  const hasElevated = deduped.some((r) => r.riskStatus === "Elevated Concern");

  // Never assign Official Warning to fictional or unverified records.
  const status: RegistryRiskStatus = hasElevated ? "Elevated Concern" : "Caution";

  return {
    query: query.trim(),
    identifierType,
    records: deduped,
    totalReports: deduped.length,
    deduplicatedIncidentCount: deduped.length,
    combinedLossInr,
    locations,
    categories,
    lastReportedDate: sortedDates[0] || null,
    status,
    guidanceKey: "registry.matchNotice",
    verificationSource,
  };
}

export function makeUnableToVerifySummary(
  identifierType: IdentifierType,
  query: string,
  errorMessage: string
): RegistrySearchSummary {
  return {
    query: query.trim(),
    identifierType,
    records: [],
    totalReports: 0,
    deduplicatedIncidentCount: 0,
    combinedLossInr: 0,
    locations: [],
    categories: [],
    lastReportedDate: null,
    status: "Unable to Verify",
    guidanceKey: "registry.unableNotice",
    verificationSource: "Registry Service Unavailable",
    errorMessage,
  };
}

class LocalDemoRegistryService implements RegistryService {
  setServerSyncEnabled(enabled: boolean): void {
    registryServerSyncEnabled = enabled;
  }

  getAllDemoReports(): ScamRegistryRecord[] {
    return loadDemoReports();
  }

  searchSync(identifierType: IdentifierType, query: string): RegistrySearchSummary {
    return buildSearchSummary(identifierType, query, loadDemoReports());
  }

  async searchIdentifier(
    identifierType: IdentifierType,
    query: string
  ): Promise<RegistrySearchSummary> {
    try {
      const resp = await fetch(
        `/api/registry/search?type=${encodeURIComponent(identifierType)}&q=${encodeURIComponent(query)}`,
        {
          signal: AbortSignal.timeout(25000),
      headers: { Accept: "application/json" },
        }
      );

      let payload: {
        records?: ScamRegistryRecord[];
        summary?: RegistrySearchSummary;
        error?: string;
      } | null = null;
      try {
        payload = (await resp.json()) as {
          records?: ScamRegistryRecord[];
          summary?: RegistrySearchSummary;
          error?: string;
        };
      } catch {
        payload = null;
      }

      if (!resp.ok) {
        return makeUnableToVerifySummary(
          identifierType,
          query,
          payload?.error || `Registry verification failed (HTTP ${resp.status}).`
        );
      }

      const mergeWithLocalDemo = (summary: RegistrySearchSummary): RegistrySearchSummary => {
        const localOnly = loadUserSubmittedDemoReports();
        if (localOnly.length === 0) return summary;
        const normalized = normalizeIdentifier(identifierType, query);
        const matchingLocal = localOnly.filter(
          (r) => r.identifierType === identifierType && r.normalizedIdentifier === normalized
        );
        if (matchingLocal.length === 0) return summary;
        const merged = deduplicateRegistryIncidents([...matchingLocal, ...summary.records]);
        return buildSearchSummary(
          identifierType,
          query,
          merged,
          summary.verificationSource || "Community Scam Registry + Local Browser Demo"
        );
      };

      if (payload?.summary) {
        return mergeWithLocalDemo(payload.summary);
      }

      if (Array.isArray(payload?.records)) {
        return mergeWithLocalDemo(
          buildSearchSummary(identifierType, query, payload.records)
        );
      }

      return makeUnableToVerifySummary(
        identifierType,
        query,
        "Registry service returned an unexpected response."
      );
    } catch {
      return makeUnableToVerifySummary(
        identifierType,
        query,
        "Could not reach the backend scam registry service."
      );
    }
  }

  async submitDemoReport(input: NewScamReportInput): Promise<ScamRegistryRecord> {
    const current = loadDemoReports();
    const record: ScamRegistryRecord = {
      id: `REG-LOCAL-${Date.now().toString().slice(-5)}`,
      identifierType: input.identifierType,
      identifier: input.identifier.trim(),
      normalizedIdentifier: normalizeIdentifier(input.identifierType, input.identifier),
      scamCategory: input.scamCategory.trim(),
      reportedLossInr: Math.max(0, Number(input.amountLostInr) || 0),
      location: input.location.trim(),
      incidentDate: input.incidentDate,
      description: input.description.trim(),
      riskStatus: "Caution",
      isUserSubmittedDemo: true,
    };

    if (!registryServerSyncEnabled) {
      const userLocal = loadUserSubmittedDemoReports();
      saveUserSubmittedDemoReports([record, ...userLocal]);
      saveDemoReports([record, ...current]);
      return record;
    }

    const resp = await fetch("/api/registry/reports", {
      method: "POST",
      signal: AbortSignal.timeout(25000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, id: record.id }),
    });

    if (resp.status === 401) {
      // Guest evaluation fallback: keep clearly-labelled demo submission local to this browser.
      const userLocal = loadUserSubmittedDemoReports();
      saveUserSubmittedDemoReports([record, ...userLocal]);
      saveDemoReports([record, ...current]);
      return record;
    }

    if (!resp.ok) {
      const errData = (await resp.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errData?.error || `Failed to save report (HTTP ${resp.status}).`);
    }

    saveDemoReports([record, ...current]);
    return record;
  }
}

export const registryService: RegistryService = new LocalDemoRegistryService();
