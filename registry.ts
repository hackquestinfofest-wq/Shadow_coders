import type { DatabaseSync } from "node:sqlite";
import type {
  IdentifierType,
  RegistryRiskStatus,
  RegistrySearchSummary,
  ScamRegistryRecord,
} from "../src/features/awareness/types/awareness.ts";
import { normalizeUrlForParsing } from "../src/features/awareness/utils/urlValidation.ts";

export class RegistryQueryError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function normalizeRegistryIdentifier(
  type: IdentifierType | string,
  raw: string
): string {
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

export function buildServerRegistrySummary(
  identifierType: IdentifierType,
  query: string,
  records: ScamRegistryRecord[],
  verificationSource: string
): RegistrySearchSummary {
  const normalized = normalizeRegistryIdentifier(identifierType, query);
  const matching = records.filter(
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

  // Never assign Official Warning to unverified community records.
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

export function isSupabaseRegistryConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY
  )?.trim();
  return Boolean(url && key);
}

export async function lookupRegistryRecords(
  db: DatabaseSync,
  identifierType: IdentifierType,
  rawQuery: string,
  fetcher: typeof fetch = fetch
): Promise<{
  records: ScamRegistryRecord[];
  summary: RegistrySearchSummary;
  source: "supabase" | "local_sqlite";
}> {
  const normalized = normalizeRegistryIdentifier(identifierType, rawQuery);
  if (!normalized) {
    throw new RegistryQueryError(400, "MISSING_QUERY", "Missing identifier to search.");
  }

  if (isSupabaseRegistryConfigured()) {
    const baseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, "");
    const apiKey = (
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY
    )!.trim();

    const endpoint = new URL(`${baseUrl}/rest/v1/cr_registry_reports`);
    endpoint.searchParams.set(
      "select",
      "id,identifier_type,identifier,normalized_identifier,scam_category,reported_loss_inr,location,incident_date,description,risk_status,moderation"
    );
    endpoint.searchParams.set("identifier_type", `eq.${identifierType}`);
    endpoint.searchParams.set("normalized_identifier", `eq.${normalized}`);
    endpoint.searchParams.set("moderation", "eq.reviewed");
    endpoint.searchParams.set("order", "incident_date.desc");

    let response: Response;
    try {
      response = await fetcher(endpoint, {
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new RegistryQueryError(
        503,
        "SUPABASE_UNREACHABLE",
        "Unable to connect to the Supabase Community Scam Registry."
      );
    }

    if (!response.ok) {
      const code =
        response.status === 401 || response.status === 403
          ? "SUPABASE_AUTH_ERROR"
          : response.status === 429
          ? "SUPABASE_RATE_LIMIT"
          : "SUPABASE_QUERY_ERROR";
      throw new RegistryQueryError(
        response.status === 429 || response.status === 401 || response.status === 403
          ? response.status
          : 503,
        code,
        `Supabase registry query failed (HTTP ${response.status}).`
      );
    }

    const rows = (await response.json()) as Array<Record<string, unknown>>;
    const records: ScamRegistryRecord[] = rows.map((r) => ({
      id: String(r.id),
      identifierType: (String(r.identifier_type) as IdentifierType) || identifierType,
      identifier: String(r.identifier),
      normalizedIdentifier: String(r.normalized_identifier || normalized),
      scamCategory: String(r.scam_category || "Reported Pattern"),
      reportedLossInr: Math.max(0, Number(r.reported_loss_inr) || 0),
      location: String(r.location || "India"),
      incidentDate: String(r.incident_date || ""),
      description: String(r.description || ""),
      riskStatus:
        r.risk_status === "Elevated Concern" ? "Elevated Concern" : "Caution",
    }));

    const summary = buildServerRegistrySummary(
      identifierType,
      rawQuery,
      records,
      "Supabase Community Scam Registry (Demonstration / Reviewed Reports — Not Bank Verification)"
    );
    return { records: summary.records, summary, source: "supabase" };
  }

  try {
    const rows = db
      .prepare(
        `SELECT id, identifier_type, identifier, normalized_identifier, scam_category,
                reported_loss_inr, location, incident_date, description, risk_status, is_demo
         FROM registry_reports
         WHERE identifier_type = ? AND normalized_identifier = ? AND moderation = 'reviewed'
         ORDER BY incident_date DESC`
      )
      .all(identifierType, normalized) as Array<Record<string, unknown>>;

    const records: ScamRegistryRecord[] = rows.map((r) => ({
      id: String(r.id),
      identifierType: (String(r.identifier_type) as IdentifierType) || identifierType,
      identifier: String(r.identifier),
      normalizedIdentifier: String(r.normalized_identifier || normalized),
      scamCategory: String(r.scam_category),
      reportedLossInr: Math.max(0, Number(r.reported_loss_inr) || 0),
      location: String(r.location),
      incidentDate: String(r.incident_date),
      description: String(r.description),
      riskStatus:
        r.risk_status === "Elevated Concern" ? "Elevated Concern" : "Caution",
      isUserSubmittedDemo: !r.is_demo,
    }));

    const summary = buildServerRegistrySummary(
      identifierType,
      rawQuery,
      records,
      "Local SQLite Community Scam Registry (Demonstration / Reviewed Reports — Not Bank Verification)"
    );
    return { records: summary.records, summary, source: "local_sqlite" };
  } catch {
    throw new RegistryQueryError(
      503,
      "REGISTRY_DB_ERROR",
      "Local scam registry database query failed."
    );
  }
}
