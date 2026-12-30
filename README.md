# Tabwise

A phone-first, link-first shared IOU ledger. Two people keep one clear running record without installing an app or creating accounts.

## Product promise
- Create a private two-person tab and share the other person's invite link.
- Both people can add an IOU; the other person must confirm or dispute it.
- Only confirmed entries affect the balance.
- Record full or partial repayments with mutual confirmation.
- Keep each currency separate; never silently convert money.
- Export history and use a print-friendly view.
- No bank connections, payment processing, AI API, or passwords.

## Runtime
Cloudflare Workers + D1. This repository is source only and is not deployed.

## Local development
1. Install Node.js 20+ and Wrangler.
2. Copy wrangler.toml.example to wrangler.toml and set a D1 database ID.
3. Create the D1 database and update the binding.
4. Apply schema.sql to the local D1 database.
5. Run npm install and npm run dev.

## Included user flows
- Create a tab and generate two independent private participant links.
- Set or change a display name without creating an account.
- Add IOUs and repayments as pending records.
- Confirm or dispute the other participant's pending records.
- Show balances from each participant's point of view, with currencies kept separate.
- Export activity as CSV and share the invite using the device share sheet.
- Refresh the shared view automatically while the tab is open.
- Request permanent deletion; the other participant must approve it.

## Checks
- npm run check — JavaScript syntax checks.
- npm test — domain tests plus a local Cloudflare Worker/D1 two-person integration flow. The integration test starts a local Wrangler runtime and never deploys.

## Security
Each participant receives a separate high-entropy capability URL. Only SHA-256 hashes are stored. A capability URL is effectively a key; anyone who receives it can act as that participant. Do not post links publicly. This is a record-keeping tool, not a payment processor or legal proof of debt.

## Release gate
Do not deploy until automated tests, security review, accessibility review, mobile browser checks, export, and two-person acceptance flow pass.
