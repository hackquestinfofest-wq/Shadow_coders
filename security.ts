import crypto from "node:crypto";

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  if (!password || password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, "hex");
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf("@");
  if (atIdx <= 0) return "•••";
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const keep = Math.min(2, local.length);
  return `${local.slice(0, keep)}${"•".repeat(Math.max(3, local.length - keep))}@${domain}`;
}

export function maskAccountId(id: string): string {
  const clean = id.trim();
  if (clean.length <= 8) return `${clean.slice(0, 3)}•••`;
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}

export function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (!clean) return "—";
  const digits = clean.replace(/\s+/g, "");
  if (digits.length < 6) return "••••";
  return `${digits.slice(0, 5)}••••${digits.slice(-2)}`;
}

export function maskIdentifierValue(type: string, value: string): string {
  const clean = value.trim();
  if (!clean) return "—";
  if (type === "email" || (type === "upi" && clean.includes("@"))) {
    return maskEmail(clean);
  }
  if (type === "phone") {
    return maskPhone(clean);
  }
  if (clean.length <= 12) return clean;
  return `${clean.slice(0, 10)}...${clean.slice(-6)}`;
}

export function truncatePreview(text: string, maxLen = 58): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxLen) return singleLine;
  return `${singleLine.slice(0, maxLen - 3)}...`;
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(numBytes = 20): string {
  const bytes = crypto.randomBytes(numBytes);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(secret: string): Buffer | null {
  const clean = secret.toUpperCase().replace(/[\s=-]+/g, "");
  if (!clean) return null;
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx < 0) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return out.length > 0 ? Buffer.from(out) : null;
}

export function computeTotpCode(secret: string, timeMs = Date.now(), stepSeconds = 30): string | null {
  const key = decodeBase32(secret);
  if (!key) return null;
  const counter = Math.floor(timeMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    1_000_000;
  return String(code).padStart(6, "0");
}

export function verifyTotpCode(
  secret: string | null | undefined,
  candidateCode: string,
  timeMs = Date.now()
): boolean {
  if (!secret || !/^\d{6}$/.test(candidateCode.trim())) return false;
  const target = Buffer.from(candidateCode.trim(), "utf8");
  for (const offsetSteps of [-1, 0, 1]) {
    const expected = computeTotpCode(secret, timeMs + offsetSteps * 30_000);
    if (!expected) return false;
    const expectedBuf = Buffer.from(expected, "utf8");
    if (expectedBuf.length === target.length && crypto.timingSafeEqual(expectedBuf, target)) {
      return true;
    }
  }
  return false;
}
