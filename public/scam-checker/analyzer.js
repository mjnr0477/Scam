const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?(?:\/[^\s<>"']*)?/gi;
const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "cutt.ly", "rebrand.ly", "shorturl.at"]);
const URL_KEYWORDS = /\b(login|log-in|verify|verification|secure|wallet|payment|claim|bonus|refund|update|account)\b/i;
const TEXT_RULES = [
  { code: "urgency", title: "Pressure to act quickly", detail: "Urgent deadlines, threats or account-suspension language can push people into acting before checking.", points: 14, pattern: /\b(act now|immediately|urgent|within \d+ hours?|last chance|account (?:will be )?(?:suspended|blocked)|final warning|today only)\b/i },
  { code: "secrecy", title: "Request for secrecy", detail: "A request to keep a payment, conversation or verification secret is a warning sign.", points: 18, pattern: /\b(keep (?:this|it) secret|do not tell anyone|don't tell anyone|do not share this|keep this confidential)\b/i },
  { code: "credentials", title: "Request for private codes or credentials", detail: "Never share an M-PESA PIN, bank PIN, password, OTP or one-time verification code with someone who contacts you.", points: 22, pattern: /\b(mpesa pin|m-pesa pin|m\s*pesa pin|m\s*pin|otp|one[- ]time password|verification code|password|bank pin|passcode)\b/i },
  { code: "upfront-fee", title: "Payment requested before a benefit", detail: "Unexpected application, registration, training, release or processing fees for a job, grant, prize or loan deserve independent verification.", points: 20, pattern: /\b(application|registration|processing|training|activation|release|clearance) fee\b/i },
  { code: "too-good", title: "Unusually attractive money promise", detail: "Guaranteed returns, instant profit, or a prize you did not enter can be used to lure people into sending money or details.", points: 16, pattern: /\b(guaranteed returns?|risk[- ]free profit|double your money|instant profit|you have won|claim your prize|free money|investment opportunity)\b/i },
  { code: "impersonation", title: "Possible organisation impersonation", detail: "A message that invokes a bank, mobile-money service or government programme and asks you to verify, pay or share details should be checked through a contact method you already trust.", points: 16, pattern: /\b(safaricom|m[- ]?pesa|k\.?r\.?a|kra|helb|e[- ]?citizen|government grant|bursary|bank)\b/i }
];

function unique(items) {
  return [...new Set(items)];
}

export function extractUrls(value) {
  const text = String(value ?? "");
  const matches = text.match(URL_PATTERN) || [];
  return unique(matches.map((item) => item.replace(/[.,!?;:)}\]]+$/g, "")).filter(Boolean));
}

function urlFindings(raw) {
  const findings = [];
  let parsed;
  try {
    const candidate = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
    parsed = new URL(candidate);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { host: "", protocol: "", findings: [{ code: "unsupported-scheme", title: "Unusual link format", detail: "This link does not use the normal HTTP or HTTPS web protocols.", points: 18 }] };
    }
  } catch {
    return { host: "", protocol: "", findings: [{ code: "unreadable-url", title: "Link could not be interpreted", detail: "Do not open a link you cannot identify. Check the original message and address independently.", points: 18 }] };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (parsed.username || parsed.password) {
    findings.push({ code: "embedded-credentials", title: "Hidden login details in the address", detail: "The link contains text before the host that can disguise the actual destination.", points: 30 });
  }
  if (host.startsWith("xn--") || host.split(".").some((part) => part.startsWith("xn--"))) {
    findings.push({ code: "punycode", title: "Internationalised or look-alike domain encoding", detail: "The domain uses punycode. This can be legitimate, but it can also disguise characters that resemble another website's name.", points: 24 });
  }
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.startsWith("[") || host.includes(":")) {
    findings.push({ code: "ip-address", title: "The link points directly to an IP address", detail: "A consumer sign-in or payment message linking directly to a numeric network address is unusual. Verify the sender before proceeding.", points: 24 });
  }
  if (SHORTENERS.has(host)) {
    findings.push({ code: "shortened-link", title: "Shortened link hides its destination", detail: "The final website is concealed until the link is expanded. Do not open it just to find out where it goes.", points: 18 });
  }
  if (parsed.protocol === "http:") {
    findings.push({ code: "unencrypted-http", title: "The connection is not encrypted", detail: "The address uses HTTP rather than HTTPS. HTTPS alone does not prove a site is genuine, but HTTP exposes the connection to additional risk.", points: 10 });
  }
  if (host.split(".").length >= 5) {
    findings.push({ code: "deep-subdomain", title: "Unusually long subdomain", detail: "Several subdomain levels can make the real registered domain harder to notice. Read the address from right to left.", points: 8 });
  }
  if (URL_KEYWORDS.test(parsed.hostname + parsed.pathname)) {
    findings.push({ code: "sensitive-keyword", title: "Address uses account or payment language", detail: "Words such as login, verify, wallet or claim are not proof of fraud. Check the exact registered domain using the organisation's official app or a saved address.", points: 8 });
  }
  if (raw.length > 120) {
    findings.push({ code: "long-url", title: "Unusually long link", detail: "Long tracking and redirect strings can make the final destination harder to inspect.", points: 6 });
  }
  return { host, protocol: parsed.protocol.replace(":", ""), findings };
}

export function analyzeScamInput(value) {
  const text = String(value ?? "").trim();
  if (!text) {
    return { hasInput: false, score: 0, level: "empty", headline: "Paste a link or message to check", summary: "The check runs in this browser. It does not open the link or send your text to a server.", findings: [], urls: [] };
  }

  const findings = [];
  let score = 0;
  for (const rule of TEXT_RULES) {
    if (rule.pattern.test(text)) {
      findings.push({ code: rule.code, title: rule.title, detail: rule.detail, points: rule.points });
      score += rule.points;
    }
  }

  const urls = extractUrls(text).slice(0, 8).map((raw) => {
    const result = urlFindings(raw);
    result.findings.forEach((finding) => {
      findings.push({ ...finding, link: result.host || raw });
      score += finding.points;
    });
    return { raw, host: result.host || "Could not identify host", protocol: result.protocol, findings: result.findings.map(({ code, title }) => ({ code, title })) };
  });

  score = Math.min(score, 100);
  const level = score >= 40 ? "high" : score >= 15 ? "caution" : "limited";
  const headline = level === "high" ? "Several strong warning indicators" : level === "caution" ? "Some warning indicators found" : "Few obvious warning indicators found";
  const summary = level === "high"
    ? "Pause. Do not pay, open attachments, install anything or share codes. Verify the request through a separate, trusted channel."
    : level === "caution"
      ? "Do not rely on the message alone. Check the exact website address and confirm the request independently."
      : "This quick check did not find many common warning patterns. That does not mean the sender or website is genuine.";

  return {
    hasInput: true,
    score,
    level,
    headline,
    summary,
    findings,
    urls,
    checkedLocally: true,
    liveThreatDatabaseChecked: false
  };
}
