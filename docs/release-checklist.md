# Tabwise release checklist

This checklist is intentionally not marked complete until the items have been verified against the final production configuration.

## Automated checks
- [x] JavaScript syntax checks.
- [x] Domain tests for pending, confirmed and disputed records.
- [x] Local Worker/D1 integration: create a tab, confirm an IOU, record a partial repayment, verify opposite participant balances, request deletion, reject self-approval, and confirm deletion from the other participant.
- [x] Invalid capability key rejected.
- [x] Homepage security headers checked.

## Before first public deployment
- [ ] Run the latest main-branch CI and confirm success.
- [ ] Test the full flow on two separate real devices and browsers.
- [ ] Test Chrome on Android and Safari on iOS, including share-sheet behavior.
- [ ] Check keyboard-only navigation, visible focus, screen-reader labels and contrast.
- [ ] Test slow connections, refresh, browser restart and expired/invalid links.
- [ ] Review D1 migrations, backups, retention and recovery procedure.
- [ ] Confirm private keys never appear in API query strings, application logs or analytics.
- [ ] Add operational abuse controls and monitor D1/Worker limits.
- [ ] Publish final privacy, contact and service-operator details.
- [ ] Confirm the chosen Cloudflare account, D1 database, domain and production environment.
- [ ] Run production smoke tests after deployment before announcing availability.

## Launch rule
Do not deploy or publish until all pre-deployment items are checked. Deployment itself is a separate, explicit step after product acceptance.
