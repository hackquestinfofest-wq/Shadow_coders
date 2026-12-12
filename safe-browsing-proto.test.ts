import assert from "node:assert/strict";
import test from "node:test";
import { checkUrlWithReputationProvider, clearReputationCacheForTests } from "../server/reputation.ts";
import {
  canonicalizeSafeBrowsingUrl,
  computeExpressionHashes,
  generateSafeBrowsingExpressions,
  parseSafeBrowsingV5HashesProtobuf,
  parseSafeBrowsingV5UrlsProtobuf,
} from "../server/safeBrowsingV5.ts";

const PHISHING_HASHES_HEX =
  "0a260a20efbd4c3ab44f327eb13ca942ad7c7f0ab47ec260a4d0b8051684a01b2ef3522012020802120308ac02";
const PHISHING_URLS_HEX =
  "0a310a2c746573747361666562726f7773696e672e61707073706f742e636f6d2f732f7068697368696e672e68746d6c120102120308ac02";

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const buf = Buffer.from(hex, "hex");
  const out = new Uint8Array(new ArrayBuffer(buf.length));
  out.set(buf);
  return out;
}

test("decodes live Google Safe Browsing v5 hashes:search protobuf response and ignores hash prefix false positives", () => {
  const canonical = canonicalizeSafeBrowsingUrl("https://testsafebrowsing.appspot.com/s/phishing.html");
  assert.ok(canonical);
  const hashed = computeExpressionHashes(generateSafeBrowsingExpressions(canonical));
  const expectedSet = new Set(hashed.map((h) => h.fullHashBase64));

  const matched = parseSafeBrowsingV5HashesProtobuf(hexToBytes(PHISHING_HASHES_HEX), expectedSet);
  assert.deepEqual(matched.threatTypes, ["SOCIAL_ENGINEERING"]);
  assert.equal(matched.cacheMs, 300_000);

  const unrelatedSet = new Set([Buffer.alloc(32, 0xaa).toString("base64")]);
  const collision = parseSafeBrowsingV5HashesProtobuf(hexToBytes(PHISHING_HASHES_HEX), unrelatedSet);
  assert.deepEqual(collision.threatTypes, []);
  assert.equal(collision.cacheMs, 300_000);
});

test("decodes live Google Safe Browsing v5 urls:search protobuf response", () => {
  const decoded = parseSafeBrowsingV5UrlsProtobuf(hexToBytes(PHISHING_URLS_HEX));
  assert.deepEqual(decoded.threatTypes, ["SOCIAL_ENGINEERING"]);
  assert.equal(decoded.cacheMs, 300_000);

  const emptyClean = parseSafeBrowsingV5UrlsProtobuf(hexToBytes("120308ac02"));
  assert.deepEqual(emptyClean.threatTypes, []);
  assert.equal(emptyClean.cacheMs, 300_000);
});

test("checkUrlWithReputationProvider handles binary application/x-protobuf safely for hashes & urls modes and fails closed on corrupted payloads", async () => {
  const prevProvider = process.env.URL_REPUTATION_PROVIDER;
  const prevKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  const prevMethod = process.env.GOOGLE_SAFE_BROWSING_METHOD;
  process.env.URL_REPUTATION_PROVIDER = "google_safe_browsing";
  process.env.GOOGLE_SAFE_BROWSING_API_KEY = "AIza-unit-test-placeholder";

  try {
    process.env.GOOGLE_SAFE_BROWSING_METHOD = "hashes";
    clearReputationCacheForTests();
    const phishingHashRes = await checkUrlWithReputationProvider(
      "https://testsafebrowsing.appspot.com/s/phishing.html",
      (async () =>
        new Response(hexToBytes(PHISHING_HASHES_HEX), {
          status: 200,
          headers: { "Content-Type": "application/x-protobuf" },
        })) as typeof fetch
    );
    assert.equal(phishingHashRes.verified, true);
    assert.deepEqual(phishingHashRes.threatTypes, ["SOCIAL_ENGINEERING"]);

    process.env.GOOGLE_SAFE_BROWSING_METHOD = "urls";
    clearReputationCacheForTests();
    const phishingUrlRes = await checkUrlWithReputationProvider(
      "https://testsafebrowsing.appspot.com/s/phishing.html",
      (async () =>
        new Response(hexToBytes(PHISHING_URLS_HEX), {
          status: 200,
          headers: { "Content-Type": "application/x-protobuf" },
        })) as typeof fetch
    );
    assert.equal(phishingUrlRes.verified, true);
    assert.deepEqual(phishingUrlRes.threatTypes, ["SOCIAL_ENGINEERING"]);

    // Reject captive-portal HTML or truncated protobuf fail-closed (never GREEN)
    for (const badResponse of [
      new Response("<html>error</html>", { status: 200, headers: { "Content-Type": "text/html" } }),
      new Response(hexToBytes("0a260a20efbd"), {
        status: 200,
        headers: { "Content-Type": "application/x-protobuf" },
      }),
    ]) {
      clearReputationCacheForTests();
      const res = await checkUrlWithReputationProvider(
        "https://example.com",
        (async () => badResponse) as typeof fetch
      );
      assert.equal(res.verified, false);
      assert.equal(res.statusCode, 503);
    }
  } finally {
    if (prevProvider === undefined) delete process.env.URL_REPUTATION_PROVIDER;
    else process.env.URL_REPUTATION_PROVIDER = prevProvider;
    if (prevKey === undefined) delete process.env.GOOGLE_SAFE_BROWSING_API_KEY;
    else process.env.GOOGLE_SAFE_BROWSING_API_KEY = prevKey;
    if (prevMethod === undefined) delete process.env.GOOGLE_SAFE_BROWSING_METHOD;
    else process.env.GOOGLE_SAFE_BROWSING_METHOD = prevMethod;
  }
});
