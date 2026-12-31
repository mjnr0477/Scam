import test from "node:test";
import assert from "node:assert/strict";
import { analyzeScamInput, extractUrls } from "../public/scam-checker/analyzer.js";

test("empty input asks for a link or message", () => {
  const result = analyzeScamInput("  ");
  assert.equal(result.level, "empty");
  assert.equal(result.hasInput, false);
});

test("a plain sentence is never labelled safe", () => {
  const result = analyzeScamInput("Please call me when you arrive.");
  assert.equal(result.level, "limited");
  assert.match(result.headline, /warning indicators/i);
  assert.equal(result.liveThreatDatabaseChecked, false);
  assert.doesNotMatch(result.headline, /safe|verified/i);
});

test("numeric IP and HTTP links produce address warnings", () => {
  const result = analyzeScamInput("Verify your account at http://192.0.2.10/login");
  assert.ok(result.findings.some((item) => item.code === "ip-address"));
  assert.ok(result.findings.some((item) => item.code === "unencrypted-http"));
  assert.ok(result.score >= 40);
});

test("shortened links and punycode are identified", () => {
  const result = analyzeScamInput("Use https://bit.ly/claim-now or https://xn--pple-43d.com");
  assert.ok(result.findings.some((item) => item.code === "shortened-link"));
  assert.ok(result.findings.some((item) => item.code === "punycode"));
});

test("Kenyan payment and OTP pressure patterns are surfaced", () => {
  const result = analyzeScamInput("URGENT: Safaricom says share your M-PESA PIN and OTP immediately to claim a grant. Pay a registration fee.");
  assert.ok(result.findings.some((item) => item.code === "urgency"));
  assert.ok(result.findings.some((item) => item.code === "credentials"));
  assert.ok(result.findings.some((item) => item.code === "upfront-fee"));
  assert.ok(result.score >= 40);
});

test("URL extraction removes trailing sentence punctuation and duplicates", () => {
  assert.deepEqual(extractUrls("Visit https://example.com/help. Then visit https://example.com/help!"), ["https://example.com/help"]);
});
