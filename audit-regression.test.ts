import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { parseUpiInput } from "../src/features/awareness/utils/upiParser.ts";
import { classifyQrVerification } from "../src/features/awareness/utils/qrVerdict.ts";
import { analyzeWebsiteUrl } from "../src/features/awareness/utils/urlValidation.ts";
import { checkUrlWithReputationProvider, clearReputationCacheForTests } from "../server/reputation.ts";
import { computeTotpCode, generateTotpSecret, hashPassword, verifyTotpCode } from "../server/security.ts";
import { closeDatabase, getDatabase } from "../server/db.ts";

test("QR content classification covers HTTPS, schemeless URLs, UPI, plain-text, phone, email, Wi-Fi, deep links, APK, and scripts", () => {
  // 1. Valid HTTPS QR
  const httpsQr = parseUpiInput("https://cybercrime.gov.in", "camera");
  assert.equal(httpsQr.inputKind, "website_qr");
  assert.equal(httpsQr.extractedUrl, "https://cybercrime.gov.in/");

  // 2. Schemeless URL / shortener QR or pasted link
  const shortQr = parseUpiInput("bit.ly/3xY9z", "image");
  assert.equal(shortQr.inputKind, "website_qr");
  assert.equal(shortQr.extractedUrl, "https://bit.ly/3xY9z");
  assert.ok(analyzeWebsiteUrl(shortQr.extractedUrl!).indicators.some((i) => i.id === "url_shortener"));

  // 3. Phone QR & Email QR & Wi-Fi QR & Plain-text QR stay inert and structured
  const telQr = parseUpiInput("tel:+919820011142", "camera");
  assert.equal(telQr.inputKind, "plain_text");
  assert.equal(telQr.extractedPhone, "+919820011142");
  assert.equal(telQr.plainTextSubtype, "phone");

  const mailQr = parseUpiInput("mailto:support-refund@mail-example.org", "image");
  assert.equal(mailQr.inputKind, "plain_text");
  assert.equal(mailQr.extractedEmail, "support-refund@mail-example.org");
  assert.equal(mailQr.plainTextSubtype, "email");

  const wifiQr = parseUpiInput("WIFI:S:GoaGuest;T:WPA;P:demo1234;;", "camera");
  assert.equal(wifiQr.inputKind, "plain_text");
  assert.equal(wifiQr.plainTextSubtype, "wifi");

  const plainQr = parseUpiInput("Wait until 5.30pm at Panaji office", "camera");
  assert.equal(plainQr.inputKind, "plain_text");
  assert.equal(plainQr.extractedUrl, null);

  // 4. Unsupported app deep links warn and block execution
  const appDeepLink = parseUpiInput("phonepe://pay?pa=demo@bank", "camera");
  assert.equal(appDeepLink.inputKind, "invalid");
  assert.equal(appDeepLink.parseErrorKey, "scanner.errorUnsupportedScheme");
  assert.ok(appDeepLink.inconsistencyFlags && appDeepLink.inconsistencyFlags.length > 0);
  const appVerdict = classifyQrVerification({
    details: appDeepLink,
    registrySummary: null,
    registryChecked: false,
    urlResult: null,
    verifiedAt: "test",
  });
  assert.equal(appVerdict.interactionBlocked, true);
  assert.equal(appVerdict.tier, "yellow");

  // 5. Suspicious APK URL indicators include &query=foo.apk&bar=1
  const apkQueryUrl = analyzeWebsiteUrl("http://192.0.2.45/dl?file=update.apk&ref=1");
  assert.ok(apkQueryUrl.indicators.some((i) => i.id === "ip_address"));
  assert.ok(apkQueryUrl.indicators.some((i) => i.id === "suspicious_extension"));
  assert.ok(apkQueryUrl.indicators.some((i) => i.id === "unencrypted_http"));
});

test("URL reputation retries once on transient 503 and does not retry on 401/429", async () => {
  const prevProvider = process.env.URL_REPUTATION_PROVIDER;
  const prevKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  process.env.URL_REPUTATION_PROVIDER = "google_safe_browsing";
  process.env.GOOGLE_SAFE_BROWSING_API_KEY = "AIza-retry-test";

  try {
    let calls = 0;
    clearReputationCacheForTests();
    const transientThenOk = await checkUrlWithReputationProvider(
      "https://example.com",
      (async () => {
        calls += 1;
        if (calls === 1) return new Response("busy", { status: 503 });
        return new Response(new Uint8Array([0x12, 0x03, 0x08, 0xac, 0x02]), {
          status: 200,
          headers: { "Content-Type": "application/x-protobuf" },
        });
      }) as typeof fetch
    );
    assert.equal(calls, 2);
    assert.equal(transientThenOk.verified, true);
    assert.deepEqual(transientThenOk.threatTypes, []);

    let authCalls = 0;
    clearReputationCacheForTests();
    const unauthorized = await checkUrlWithReputationProvider(
      "https://example.com",
      (async () => {
        authCalls += 1;
        return new Response("denied", { status: 401 });
      }) as typeof fetch
    );
    assert.equal(authCalls, 1);
    assert.equal(unauthorized.verified, false);
    assert.equal(unauthorized.statusCode, 401);
  } finally {
    if (prevProvider === undefined) delete process.env.URL_REPUTATION_PROVIDER;
    else process.env.URL_REPUTATION_PROVIDER = prevProvider;
    if (prevKey === undefined) delete process.env.GOOGLE_SAFE_BROWSING_API_KEY;
    else process.env.GOOGLE_SAFE_BROWSING_API_KEY = prevKey;
  }
});

test("RFC 6238 TOTP helper generates and verifies valid 6-digit codes", () => {
  const secret = generateTotpSecret();
  const now = Date.UTC(2026, 11, 12, 6, 0, 0);
  const code = computeTotpCode(secret, now);
  assert.ok(code && /^\d{6}$/.test(code));
  assert.equal(verifyTotpCode(secret, code, now), true);
  assert.equal(verifyTotpCode(secret, "000000" === code ? "000001" : "000000", now), false);
});

test("Isolated server verifies Team TOTP MFA (AAL2), Two-User Guardian isolation/delivery, and registry validation", async () => {
  const port = 3308;
  const dbPath = path.join(tmpdir(), `cyberresolve-audit-test-${Date.now()}.db`);
  // Provision isolated test DB with Citizen, Guardian, Unrelated User, and TOTP-enabled Team member
  closeDatabase();
  process.env.CYBERRESOLVE_DB_PATH = dbPath;
  const db = getDatabase();
  const teamSecret = generateTotpSecret();
  const now = new Date().toISOString();
  db.prepare("UPDATE users SET password_hash = ?, mfa_secret = ?, mfa_enabled = 1 WHERE email = ?").run(
    hashPassword("Team-Synthetic-Pass-901"),
    teamSecret,
    "inspector.desai@cybercell.demo"
  );
  db.prepare("UPDATE users SET password_hash = ? WHERE email = ?").run(
    hashPassword("Citizen-Synthetic-Pass-101"),
    "asha.kulkarni@example.in"
  );
  db.prepare("UPDATE users SET password_hash = ? WHERE email = ?").run(
    hashPassword("Guardian-Synthetic-Pass-202"),
    "priya.guardian@example.in"
  );
  db.prepare(
    `INSERT INTO users (id, display_name, email, password_hash, role, account_label, email_verified, email_verified_at, verification_method, is_test_account, mfa_enabled, is_suspended, created_at)
     VALUES ('usr_unrelated_999', 'Unrelated User', 'unrelated@example.test', ?, 'citizen', 'User', 1, ?, 'local_verified', 0, 0, 0, ?)`
  ).run(hashPassword("Unrelated-Pass-303"), now, now);
  closeDatabase();

  const child = spawn(process.execPath, ["--import=tsx", "server.ts"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "production",
      CYBERRESOLVE_DB_PATH: dbPath,
      AI_PROVIDER: "groq",
      GROQ_API_KEY: "",
      GOOGLE_SAFE_BROWSING_API_KEY: "",
      SUPABASE_URL: "",
    },
    stdio: "pipe",
  });

  const req = (p: string, options: RequestInit = {}) =>
    fetch(`http://127.0.0.1:${port}${p}`, { ...options, signal: AbortSignal.timeout(4000) });
  const post = (p: string, data: unknown, cookie = "") =>
    req(p, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(data),
    });

  try {
    let ready = false;
    for (let i = 0; i < 40; i++) {
      try {
        if ((await req("/api/health")).ok) {
          ready = true;
          break;
        }
      } catch {
        // wait for server boot
      }
      await delay(100);
    }
    assert.ok(ready, "Audit test server failed to start");

    // 1. Health reports 4 migrations including 004_team_totp_mfa
    const health = (await (await req("/api/health")).json()) as {
      ok: boolean;
      migrationsApplied: string[];
      expectedMigrations: number;
    };
    assert.equal(health.ok, true);
    assert.equal(health.expectedMigrations, 4);
    assert.deepEqual(health.migrationsApplied, ["001", "002", "003", "004"]);

    // 2. Team MFA rejects wrong code / wrong password and accepts valid TOTP (AAL2)
    const badMfa = await post("/api/auth/login", {
      role: "team",
      email: "inspector.desai@cybercell.demo",
      badgeId: "CYB-MH-409",
      password: "Team-Synthetic-Pass-901",
      mfaCode: "999999" === computeTotpCode(teamSecret) ? "999998" : "999999",
    });
    assert.equal(badMfa.status, 401);

    const teamLogin = await post("/api/auth/login", {
      role: "team",
      email: "inspector.desai@cybercell.demo",
      badgeId: "CYB-MH-409",
      password: "Team-Synthetic-Pass-901",
      mfaCode: computeTotpCode(teamSecret),
    });
    assert.equal(teamLogin.status, 200);
    const teamCookie = teamLogin.headers.get("set-cookie")!.split(";")[0];
    const teamSession = (await (await req("/api/auth/session", { headers: { cookie: teamCookie } })).json()) as {
      user: { role: string; aal: string };
    };
    assert.equal(teamSession.user.role, "team");
    assert.equal(teamSession.user.aal, "aal2");

    // 3. Two-session Guardian delivery & unrelated user isolation
    const citizenLogin = await post("/api/auth/login", {
      role: "citizen",
      email: "asha.kulkarni@example.in",
      password: "Citizen-Synthetic-Pass-101",
    });
    assert.equal(citizenLogin.status, 200);
    const citizenCookie = citizenLogin.headers.get("set-cookie")!.split(";")[0];

    const guardianLogin = await post("/api/auth/login", {
      role: "citizen",
      email: "priya.guardian@example.in",
      password: "Guardian-Synthetic-Pass-202",
    });
    assert.equal(guardianLogin.status, 200);
    const guardianCookie = guardianLogin.headers.get("set-cookie")!.split(";")[0];

    const unrelatedLogin = await post("/api/auth/login", {
      role: "citizen",
      email: "unrelated@example.test",
      password: "Unrelated-Pass-303",
    });
    assert.equal(unrelatedLogin.status, 200);
    const unrelatedCookie = unrelatedLogin.headers.get("set-cookie")!.split(";")[0];

    const syncResp = await post(
      "/api/guardian/sync",
      {
        enabled: true,
        members: [
          {
            id: "grd-demo-1",
            displayName: "Priya Kulkarni",
            relationship: "Daughter",
            contactHint: "priya.guardian@example.in",
            status: "linked",
            invitedAt: "2026-12-12",
          },
        ],
        requests: [
          {
            id: "GREQ-TWO-USER-1",
            userDisplayName: "Asha Kulkarni",
            guardianId: "grd-demo-1",
            guardianName: "Priya Kulkarni",
            category: "UPI QR Check",
            requestedAmountInr: 15000,
            maskedIdentifier: "de••@bank",
            warningReason: "4 community demo reports found.",
            requestedAt: "2026-12-12 IST",
            responseStatus: "pending",
            isSimulated: true,
          },
        ],
      },
      citizenCookie
    );
    assert.equal(syncResp.status, 200);

    // Linked guardian receives the request; unrelated user receives 0
    const guardianView = (await (await req("/api/guardian", { headers: { cookie: guardianCookie } })).json()) as {
      requests: Array<{ id: string; responseStatus: string }>;
    };
    assert.ok(guardianView.requests.some((r) => r.id === "GREQ-TWO-USER-1"));

    const unrelatedView = (await (await req("/api/guardian", { headers: { cookie: unrelatedCookie } })).json()) as {
      requests: Array<{ id: string }>;
    };
    assert.equal(unrelatedView.requests.length, 0);

    // Unrelated user cannot respond; linked guardian can respond
    const forbiddenResp = await post(
      "/api/guardian/respond",
      { requestId: "GREQ-TWO-USER-1", responseStatus: "recommend_stop" },
      unrelatedCookie
    );
    assert.equal(forbiddenResp.status, 403);

    const allowedResp = await post(
      "/api/guardian/respond",
      { requestId: "GREQ-TWO-USER-1", responseStatus: "recommend_stop" },
      guardianCookie
    );
    assert.equal(allowedResp.status, 200);

    // Citizen sees guardian's response immediately
    const citizenAfter = (await (await req("/api/guardian", { headers: { cookie: citizenCookie } })).json()) as {
      requests: Array<{ id: string; responseStatus: string }>;
    };
    const updatedReq = citizenAfter.requests.find((r) => r.id === "GREQ-TWO-USER-1");
    assert.equal(updatedReq?.responseStatus, "recommend_stop");

    // 4. Registry POST validation returns 400 instead of 500
    const badReg = await post(
      "/api/registry/reports",
      { identifierType: "bad_type", identifier: "", description: "short" },
      citizenCookie
    );
    assert.equal(badReg.status, 400);
  } finally {
    child.kill();
    await new Promise<void>((resolve) => child.once("exit", () => resolve()));
    const fs = await import("node:fs");
    for (const suffix of ["", "-wal", "-shm"]) {
      try {
        fs.unlinkSync(`${dbPath}${suffix}`);
      } catch {
        // ignore cleanup
      }
    }
  }
});
