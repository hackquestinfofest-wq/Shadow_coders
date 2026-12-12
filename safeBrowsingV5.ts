import { createHash } from "node:crypto";

const ALLOWED_V5_THREAT_TYPES = new Set([
  "MALWARE",
  "SOCIAL_ENGINEERING",
  "UNWANTED_SOFTWARE",
  "POTENTIALLY_HARMFUL_APPLICATION",
  "TRICK_TO_BILL",
]);

const ALLOWED_V5_ATTRIBUTES = new Set(["CANARY", "FRAME_ONLY"]);

const PROTO_V5_THREAT_TYPE_MAP: Record<number, string> = {
  1: "MALWARE",
  2: "SOCIAL_ENGINEERING",
  3: "UNWANTED_SOFTWARE",
  4: "POTENTIALLY_HARMFUL_APPLICATION",
};

const PROTO_V5_ATTRIBUTE_MAP: Record<number, string> = {
  1: "CANARY",
  2: "FRAME_ONLY",
};

function readProtobufVarint(
  buf: Uint8Array,
  offset: number
): { value: bigint; nextOffset: number } {
  let result = 0n;
  let shift = 0n;
  let cursor = offset;

  for (let i = 0; i < 10; i++) {
    if (cursor >= buf.length) {
      throw new Error("Truncated protobuf varint.");
    }
    const byte = buf[cursor++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return { value: result, nextOffset: cursor };
    }
    shift += 7n;
  }

  throw new Error("Malformed protobuf varint.");
}

function readProtobufLengthDelimited(
  buf: Uint8Array,
  offset: number
): { slice: Uint8Array; nextOffset: number } {
  const lenVar = readProtobufVarint(buf, offset);
  const length = Number(lenVar.value);
  if (
    !Number.isSafeInteger(length) ||
    length < 0 ||
    lenVar.nextOffset + length > buf.length
  ) {
    throw new Error("Truncated or invalid protobuf length-delimited field.");
  }
  const start = lenVar.nextOffset;
  const end = start + length;
  return { slice: buf.subarray(start, end), nextOffset: end };
}

function skipProtobufField(buf: Uint8Array, offset: number, wireType: number): number {
  switch (wireType) {
    case 0:
      return readProtobufVarint(buf, offset).nextOffset;
    case 1:
      if (offset + 8 > buf.length) throw new Error("Truncated 64-bit protobuf field.");
      return offset + 8;
    case 2:
      return readProtobufLengthDelimited(buf, offset).nextOffset;
    case 5:
      if (offset + 4 > buf.length) throw new Error("Truncated 32-bit protobuf field.");
      return offset + 4;
    default:
      throw new Error(`Unsupported protobuf wire type: ${wireType}`);
  }
}

function readProtobufTag(
  buf: Uint8Array,
  offset: number
): { fieldNumber: number; wireType: number; nextOffset: number } {
  const tag = readProtobufVarint(buf, offset);
  const fieldNumber = Number(tag.value >> 3n);
  const wireType = Number(tag.value & 7n);
  if (!Number.isSafeInteger(fieldNumber) || fieldNumber <= 0) {
    throw new Error("Invalid protobuf field number.");
  }
  return { fieldNumber, wireType, nextOffset: tag.nextOffset };
}

function parseProtobufDurationMs(buf: Uint8Array): number {
  let offset = 0;
  let seconds = 0n;
  let nanos = 0;

  while (offset < buf.length) {
    const tag = readProtobufTag(buf, offset);
    offset = tag.nextOffset;

    if (tag.fieldNumber === 1 && tag.wireType === 0) {
      const secVar = readProtobufVarint(buf, offset);
      offset = secVar.nextOffset;
      seconds = BigInt.asIntN(64, secVar.value);
    } else if (tag.fieldNumber === 2 && tag.wireType === 0) {
      const nanoVar = readProtobufVarint(buf, offset);
      offset = nanoVar.nextOffset;
      nanos = Number(BigInt.asIntN(32, nanoVar.value));
    } else {
      offset = skipProtobufField(buf, offset, tag.wireType);
    }
  }

  const ms = Number(seconds) * 1000 + Math.floor(nanos / 1_000_000);
  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}

function readProtobufRepeatedEnums(
  buf: Uint8Array,
  offset: number,
  wireType: number,
  values: number[]
): number {
  if (wireType === 0) {
    const item = readProtobufVarint(buf, offset);
    values.push(Number(BigInt.asIntN(32, item.value)));
    return item.nextOffset;
  }
  if (wireType === 2) {
    const packed = readProtobufLengthDelimited(buf, offset);
    let inner = 0;
    while (inner < packed.slice.length) {
      const item = readProtobufVarint(packed.slice, inner);
      values.push(Number(BigInt.asIntN(32, item.value)));
      inner = item.nextOffset;
    }
    return packed.nextOffset;
  }
  return skipProtobufField(buf, offset, wireType);
}

function parseFullHashDetailProtobuf(buf: Uint8Array): string | null {
  let offset = 0;
  let threatTypeId = 0;
  const attributeIds: number[] = [];

  while (offset < buf.length) {
    const tag = readProtobufTag(buf, offset);
    offset = tag.nextOffset;

    if (tag.fieldNumber === 1 && tag.wireType === 0) {
      const val = readProtobufVarint(buf, offset);
      offset = val.nextOffset;
      threatTypeId = Number(BigInt.asIntN(32, val.value));
    } else if (tag.fieldNumber === 2) {
      offset = readProtobufRepeatedEnums(buf, offset, tag.wireType, attributeIds);
    } else {
      offset = skipProtobufField(buf, offset, tag.wireType);
    }
  }

  const threatType = PROTO_V5_THREAT_TYPE_MAP[threatTypeId];
  if (!threatType) {
    // Disregard unspecified or unrecognized ThreatType blocks per v5 spec.
    return null;
  }
  if (attributeIds.some((attr) => !PROTO_V5_ATTRIBUTE_MAP[attr])) {
    return null;
  }
  return threatType;
}

function parseFullHashProtobuf(buf: Uint8Array): {
  fullHashBase64: string;
  threatTypes: string[];
} {
  let offset = 0;
  let fullHashBytes: Uint8Array | null = null;
  const threatTypes: string[] = [];

  while (offset < buf.length) {
    const tag = readProtobufTag(buf, offset);
    offset = tag.nextOffset;

    if (tag.fieldNumber === 1 && tag.wireType === 2) {
      const bytesField = readProtobufLengthDelimited(buf, offset);
      fullHashBytes = bytesField.slice;
      offset = bytesField.nextOffset;
    } else if (tag.fieldNumber === 2 && tag.wireType === 2) {
      const detailField = readProtobufLengthDelimited(buf, offset);
      offset = detailField.nextOffset;
      const threatType = parseFullHashDetailProtobuf(detailField.slice);
      if (threatType) threatTypes.push(threatType);
    } else {
      offset = skipProtobufField(buf, offset, tag.wireType);
    }
  }

  if (!fullHashBytes || fullHashBytes.length !== 32) {
    throw new Error("Invalid full_hash byte length in Safe Browsing v5 response.");
  }

  return {
    fullHashBase64: Buffer.from(fullHashBytes).toString("base64"),
    threatTypes,
  };
}

export function parseSafeBrowsingV5HashesProtobuf(
  buffer: Uint8Array,
  expectedFullHashesBase64: Set<string>
): { threatTypes: string[]; cacheMs: number } {
  let offset = 0;
  const collected = new Set<string>();
  let cacheMs = 0;

  while (offset < buffer.length) {
    const tag = readProtobufTag(buffer, offset);
    offset = tag.nextOffset;

    if (tag.fieldNumber === 1 && tag.wireType === 2) {
      const entry = readProtobufLengthDelimited(buffer, offset);
      offset = entry.nextOffset;
      const parsedEntry = parseFullHashProtobuf(entry.slice);
      if (expectedFullHashesBase64.has(parsedEntry.fullHashBase64)) {
        for (const t of parsedEntry.threatTypes) {
          collected.add(t);
        }
      }
    } else if (tag.fieldNumber === 2 && tag.wireType === 2) {
      const dur = readProtobufLengthDelimited(buffer, offset);
      offset = dur.nextOffset;
      cacheMs = parseProtobufDurationMs(dur.slice);
    } else {
      offset = skipProtobufField(buffer, offset, tag.wireType);
    }
  }

  return {
    threatTypes: Array.from(collected),
    cacheMs,
  };
}

export function parseSafeBrowsingV5UrlsProtobuf(
  buffer: Uint8Array
): { threatTypes: string[]; cacheMs: number } {
  let offset = 0;
  const collected = new Set<string>();
  let cacheMs = 0;

  while (offset < buffer.length) {
    const tag = readProtobufTag(buffer, offset);
    offset = tag.nextOffset;

    if (tag.fieldNumber === 1 && tag.wireType === 2) {
      const threatUrlMsg = readProtobufLengthDelimited(buffer, offset);
      offset = threatUrlMsg.nextOffset;
      let inner = 0;
      const threatIds: number[] = [];
      while (inner < threatUrlMsg.slice.length) {
        const subTag = readProtobufTag(threatUrlMsg.slice, inner);
        inner = subTag.nextOffset;
        if (subTag.fieldNumber === 2) {
          inner = readProtobufRepeatedEnums(
            threatUrlMsg.slice,
            inner,
            subTag.wireType,
            threatIds
          );
        } else {
          inner = skipProtobufField(threatUrlMsg.slice, inner, subTag.wireType);
        }
      }
      for (const id of threatIds) {
        const mapped = PROTO_V5_THREAT_TYPE_MAP[id];
        if (mapped) collected.add(mapped);
      }
    } else if (tag.fieldNumber === 2 && tag.wireType === 2) {
      const dur = readProtobufLengthDelimited(buffer, offset);
      offset = dur.nextOffset;
      cacheMs = parseProtobufDurationMs(dur.slice);
    } else {
      offset = skipProtobufField(buffer, offset, tag.wireType);
    }
  }

  return {
    threatTypes: Array.from(collected),
    cacheMs,
  };
}

export interface HashedExpression {
  expression: string;
  fullHash: Buffer;
  fullHashBase64: string;
  prefixBase64: string;
}

function normalizeIpv4Host(host: string): string | null {
  // Handle single 32-bit decimal or 2..4 dotted decimal/octal/hex IPv4 forms
  const parts = host.split(".");
  if (parts.length < 1 || parts.length > 4) return null;
  if (parts.some((p) => p === "")) return null;

  const parsePart = (p: string): number | null => {
    if (/^0x[0-9a-f]+$/i.test(p)) return Number.parseInt(p.slice(2), 16);
    if (/^0[0-7]+$/.test(p)) return Number.parseInt(p, 8);
    if (/^\d+$/.test(p)) return Number(p);
    return null;
  };

  const nums = parts.map(parsePart);
  if (nums.some((n) => n === null || !Number.isInteger(n) || n < 0)) return null;
  const vals = nums as number[];

  for (let i = 0; i < vals.length - 1; i++) {
    if (vals[i] > 255) return null;
  }
  const last = vals[vals.length - 1];
  const maxLast = 256 ** (5 - vals.length) - 1;
  if (last > maxLast) return null;

  let ip32 = last >>> 0;
  for (let i = 0; i < vals.length - 1; i++) {
    ip32 += vals[i] * 256 ** (3 - i);
  }
  return [
    (ip32 >>> 24) & 255,
    (ip32 >>> 16) & 255,
    (ip32 >>> 8) & 255,
    ip32 & 255,
  ].join(".");
}

function unescapeRepeatedly(value: string): string {
  let prev = value;
  for (let i = 0; i < 8; i++) {
    const next = prev.replace(/%([0-9a-fA-F]{2})/g, (_m, hex) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    );
    if (next === prev) break;
    prev = next;
  }
  return prev;
}

function escapeSafeBrowsingBytes(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x20 || code >= 0x7f || code === 0x23 /* # */ || code === 0x25 /* % */) {
      out += `%${code.toString(16).toUpperCase().padStart(2, "0")}`;
    } else {
      out += value[i];
    }
  }
  return out;
}

function normalizePathDots(pathname: string): string {
  const hadTrailingSlash = pathname.endsWith("/");
  const collapsed = pathname.replace(/\/{2,}/g, "/");
  const segments = collapsed.split("/");
  const stack: string[] = [];
  for (const seg of segments) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(seg);
    }
  }
  let normalized = `/${stack.join("/")}`;
  if (hadTrailingSlash && normalized !== "/") {
    normalized += "/";
  }
  return normalized;
}

export function canonicalizeSafeBrowsingUrl(rawUrl: string): string {
  // 1. Strip ASCII tab, CR, LF before parsing
  const stripped = rawUrl.trim().replace(/[\t\r\n]/g, "");
  const noFragment = stripped.split("#")[0];
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(noFragment)
    ? noFragment
    : `http://${noFragment}`;

  // Use WHATWG URL to convert IDN domains to Punycode ASCII and parse components
  const url = new URL(withScheme);
  const scheme = url.protocol.toLowerCase();

  let host = unescapeRepeatedly(url.hostname)
    .replace(/^\.+|\.+$/g, "")
    .replace(/\.{2,}/g, ".")
    .toLowerCase();

  const ipv4 = normalizeIpv4Host(host);
  if (ipv4) {
    host = ipv4;
  }
  host = escapeSafeBrowsingBytes(host);

  const rawPath = url.pathname || "/";
  const unescapedPath = normalizePathDots(unescapeRepeatedly(rawPath));
  const escapedPath = escapeSafeBrowsingBytes(unescapedPath);

  const rawQuery = url.search ? url.search.slice(1) : "";
  const queryPart = rawQuery
    ? `?${escapeSafeBrowsingBytes(unescapeRepeatedly(rawQuery))}`
    : "";

  return `${scheme}//${host}${escapedPath}${queryPart}`;
}

export function generateSafeBrowsingExpressions(canonicalUrl: string): string[] {
  const url = new URL(canonicalUrl);
  const host = url.hostname.toLowerCase();
  const path = url.pathname || "/";
  const query = url.search || "";

  // Host suffix variations: exact host + up to 5 suffixes down to eTLD+1
  const hostCandidates: string[] = [host];
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && !host.startsWith("[")) {
    const labels = host.split(".").filter(Boolean);
    const maxStart = Math.max(0, labels.length - 2);
    const startIdx = Math.max(1, labels.length - 5);
    for (let i = startIdx; i <= maxStart; i++) {
      hostCandidates.push(labels.slice(i).join("."));
    }
  }
  const uniqueHosts = Array.from(new Set(hostCandidates)).slice(0, 6);

  // Path prefix variations: exact path+query, exact path, and up to 4 slash-delimited prefixes
  const pathCandidates: string[] = [];
  if (query) {
    pathCandidates.push(`${path}${query}`);
  }
  pathCandidates.push(path);

  const cleanNoRoot = path.replace(/^\/+/, "");
  if (cleanNoRoot) {
    const segs = cleanNoRoot.split("/");
    const prefixLimit = Math.min(4, segs.length - 1);
    for (let i = 1; i <= prefixLimit; i++) {
      pathCandidates.push(`/${segs.slice(0, i).join("/")}/`);
    }
  }
  if (!pathCandidates.includes("/")) {
    pathCandidates.push("/");
  }
  const uniquePaths = Array.from(new Set(pathCandidates)).slice(0, 6);

  const expressions: string[] = [];
  for (const h of uniqueHosts) {
    for (const p of uniquePaths) {
      expressions.push(`${h}${p}`);
    }
  }
  return Array.from(new Set(expressions)).slice(0, 36);
}

export function computeExpressionHashes(expressions: string[]): HashedExpression[] {
  const byPrefix = new Map<string, HashedExpression>();
  return expressions.map((expression) => {
    const fullHash = createHash("sha256").update(expression, "utf8").digest();
    const prefix = fullHash.subarray(0, 4);
    const entry: HashedExpression = {
      expression,
      fullHash,
      fullHashBase64: fullHash.toString("base64"),
      prefixBase64: prefix.toString("base64"),
    };
    byPrefix.set(entry.prefixBase64, entry);
    return entry;
  });
}

export function parseSafeBrowsingV5HashesResponse(
  payload: unknown,
  expectedFullHashesBase64: Set<string>
): { threatTypes: string[]; cacheMs: number } {
  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid Safe Browsing v5 response payload.");
  }
  const obj = payload as Record<string, unknown>;
  const collected = new Set<string>();

  if (obj.fullHashes !== undefined && !Array.isArray(obj.fullHashes)) {
    throw new Error("Invalid fullHashes array in Safe Browsing v5 response.");
  }

  const fullHashes = Array.isArray(obj.fullHashes)
    ? (obj.fullHashes as Array<Record<string, unknown>>)
    : [];

  for (const entry of fullHashes) {
    if (!entry || typeof entry.fullHash !== "string") continue;
    // Normalize base64 to standard padding for exact local SHA-256 comparison
    const normalizedHash = Buffer.from(entry.fullHash, "base64").toString("base64");
    if (!expectedFullHashesBase64.has(normalizedHash)) {
      // Discard 4-byte prefix false positive
      continue;
    }

    const details = Array.isArray(entry.fullHashDetails)
      ? (entry.fullHashDetails as Array<Record<string, unknown>>)
      : [];

    for (const detail of details) {
      if (!detail || typeof detail.threatType !== "string") continue;
      if (!ALLOWED_V5_THREAT_TYPES.has(detail.threatType)) {
        // Per v5 forward-compatibility spec, ignore unrecognized ThreatType blocks
        continue;
      }
      if (Array.isArray(detail.attributes)) {
        const hasUnknownAttr = detail.attributes.some(
          (a) => typeof a !== "string" || !ALLOWED_V5_ATTRIBUTES.has(a)
        );
        if (hasUnknownAttr) continue;
      }
      collected.add(detail.threatType);
    }
  }

  let cacheMs = 0;
  if (typeof obj.cacheDuration === "string") {
    const durMatch = obj.cacheDuration.match(/^(\d+(?:\.\d+)?)s$/);
    if (durMatch) {
      cacheMs = Math.max(0, Number(durMatch[1]) * 1000);
    }
  }

  return {
    threatTypes: Array.from(collected),
    cacheMs,
  };
}
