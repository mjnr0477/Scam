# ScamCheck (experimental)

A separate, browser-only scam-warning aid alongside Tabwise. It is intentionally not wired into or substituted for the existing Tabwise IOU ledger.

## What it does

- Checks pasted messages and links for common warning patterns, including pressure, secrecy, requests for PINs/OTPs, upfront fees, look-alike encoded domains, shortened links and raw IP destinations.
- Explains why each warning was raised and what a person should verify.
- Uses no backend, does not upload or store pasted content, and never opens the submitted URL.
- Includes Kenyan safety guidance from the NC4 and Communications Authority.

## Important limitations

This first version is a **heuristic warning aid**, not a malware scanner, URL reputation service, identity verifier or guarantee. It does not query a live threat-intelligence database. A low score is not proof that a link or sender is safe. Legitimate messages can trigger warnings and sophisticated scams can evade them.

Threat-intelligence services have separate keys, rate limits and licensing conditions. For example, URLhaus community API access requires an Auth-Key and commercial use may require a paid service; the OpenPhish community feed is restricted to non-commercial use. Do not silently build a commercial service on data whose terms do not permit it.

## Run and test

The static page is under `public/scam-checker/`. With the existing Cloudflare Worker assets configured, the page is served at `/scam-checker/`.

Run the repository checks:

```sh
npm test
npm run check
```

Before public release, add properly licensed live reputation sources, freshness timestamps, abuse controls, false-positive review, accessibility testing and mobile-device acceptance tests.
