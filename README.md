# LDN Crypto Shield — Webacy developer preview

An independent LuxeDigitalNest developer prototype for read-only wallet risk intelligence and phishing URL checks. **No fabricated scores or simulated positive results.** A scan is explicitly unavailable until a genuine API key is configured.

## Key capabilities

- Responsive, accessible wallet/address and URL risk interface.
- EVM address validation and network allowlist.
- Server-side API integration (`GET /addresses/{address}` and `POST /url/check`), following [Webacy documentation](https://docs.webacy.com/guides/dapp-browser-security).
- API key remains server-side; URL scanning sends links only to Webacy without opening them.
- Input validation, request-size cap, upstream timeouts, disabled caching and error states.
- Node.js tests use deterministic *mock* responses and never misrepresent these as live Webacy scores.

## Run and test

```sh
npm test
npm start
```

Open http://localhost:3000. No dependencies are required. The demo server implements the same API route as Vercel.

## Deployment

Connect this repository to Vercel and use the standard root configuration; `index.html` is static and `api/check.js` is a serverless Node.js function. Set `WEBACY_API_KEY` **only** via encrypted server-side environment variables after the key is issued, account limits and commercial rights are verified. Do not commit credentials.

Without a key, `GET /api/check` reports `configured:false`, and scan requests return `503` explaining that no risk determination was made. Verified on 2026-12-02: the private preview with an encrypted API key successfully screened a Webacy documentation example Ethereum address (HTTP 200, 5 CU). The Webacy DEMO tier had 500 CU per billing cycle and showed 495 remaining after that success. URL screening POST returned 403 (not authorized on current plan); do not claim URL scanning works until approved. The public production alias intentionally does not have a Webacy key to prevent unrestricted use of the free quota.

**Security limitations:** the per-instance in-memory limit is only best-effort. Before enabling a paid or high-volume key on a public deployment, add persistent per-user usage quotas, bot mitigation, monitoring and a cost cap. This preview is not a payment system. If deployed under a Vercel Hobby plan, treat it as non-commercial until upgraded to a plan permitted for commercial use.

## Grant record

- Program: [Superteam / DD.xyz by Webacy Startup Accelerator Grant](https://superteam.fun/earn/grants/startup-accelerator-grant).
- Original application: acknowledged by Webacy email on **2 Dec 2026**; submitted answers and exact date are unverified.
- Award: **not confirmed**. Grant advertises up to $10,000 in **API credits**, not confirmed withdrawable cash.
- Developer portal: https://developers.webacy.com/
- Independent LuxeDigitalNest prototype, not an official Webacy product.
