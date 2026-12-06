# Founder-Email Discovery & Verification Method

## 1. Pipeline Overview
Implemented in `src/lib/emailFinder.ts` and `scripts/find-emails.ts`:

1. **Domain Extraction:** Uses the official `domain` from `data/startups.json`.
2. **Public Page Lookup (Respecting `robots.txt`):** Fetches `/robots.txt` first; if allowed, scans `/`, `/contact`, and `/about` for publicly posted `@<domain>` email addresses.
3. **Pattern Generation:** Generates standard founder patterns (`first@domain`, `first.last@domain`, `flast@domain`, `first_last@domain`).
4. **DNS MX Lookup:** Queries `dns.resolveMx(domain)` to verify that the domain accepts email.
5. **Polite SMTP `RCPT TO` Probe (Optional `--smtp`):**
   - First probes a synthetic non-existent address (`zz-catchall-probe-98123@domain`). If accepted (`2xx`), marks the domain **`catch-all`** (uncertain) rather than `valid`.
   - Probes candidate addresses with a 400ms per-domain delay and 5s timeout, handling `4xx` greylisting (`risky`), `5xx` rejections (`invalid`), and port-25 blocks/timeouts (`unverified`).
   - Sends `QUIT` immediately after `RCPT TO` — never sends mail.

## 2. Observed Results (All 35 Startups / 73 Founders)
End-of-run summary from `npx tsx scripts/find-emails.ts`:
- **Runtime:** 194.42s
- **Startups checked:** 35
- **Founders processed:** 73
- **Domains with MX:** 34 / 35
- **Domains per provider:** `google=27`, `microsoft=6`, `zoho=1`, `other=0`
- **Domains with no MX:** 1 (`dozee.health`)
- **Domains with lookup failures:** 0
- **Domains with a generic public email:** 19 / 35 (0 personal founder emails exposed on `/`, `/contact`, or `/about`)
- **Candidates per status:**
  - `unverified (MX ok)`: 483
  - `invalid`: 8 (`dozee.health`)
- **SMTP status:** SMTP probing (`--smtp`) was **not run** because outbound port 25 is blocked (verified with `Test-NetConnection` on home Wi-Fi and a mobile hotspot).

## Limitations & DNS Bug Fix
- **System Resolver `ECONNREFUSED` Bug & Fix:** Previously, the system resolver returned `ECONNREFUSED`, which made every domain look like `"no MX"` and mislabelled pattern candidates as `invalid`. Fixed by setting explicit public resolvers (`dns.setServers(['8.8.8.8', '1.1.1.1'])`, overridable via `DNS_SERVERS`, plus `ipv4first`) and adding Google/Cloudflare DNS-over-HTTPS (`application/dns-json`) fallbacks. Lookup errors are now labelled `unverified (DNS error)` and are never labelled `invalid`.
- **Port 25 & Catch-All:** Outbound port 25 is blocked on home Wi-Fi, mobile hotspots, and free serverless hosts, leaving live SMTP `RCPT TO` probing unavailable unless run from an unrestricted VPS with `npx tsx scripts/find-emails.ts --smtp`. On unrestricted networks, Google Workspace / Microsoft 365 catch-all configurations still leave a significant share as `catch-all` (uncertain).

## 3. Cost per 1,000 Founders Breakdown

All paid figures below are USD list prices read from third-party pricing pages dated 2 Oct to 16 Nov 2026 and cross-checked against Hunter's help center (to be confirmed on the vendors' own pages).

| Path | Item | Cost / 1,000 Founders | Notes & Assumptions |
| :--- | :--- | :--- | :--- |
| Free DIY path | Compute (DNS MX + public page scan) | $0 cash; ~44.4 min compute | Extrapolated linearly from measured run (73 founders in 194.42 s, MX only) |
| Free DIY path | SMTP probe time | Not measured | SMTP was not run because outbound port 25 is blocked |
| Paid finding (Hunter) | Starter ($49/mo, 2,000 credits) | $49 flat ($24.50/1,000 if fully used) | 1 credit = 1 found email; misses are free |
| Paid finding (Hunter) | Growth ($149/mo, 10,000) / Scale ($299/mo, 25,000) | $14.90 / $11.96 per 1,000 (if fully used) | Lower per-credit rate at higher monthly volume |
| Paid verification (MillionVerifier) | $39 per 10,000 credits ($3.90/1,000) | ~$16 at pack rate ($39 actual pack outlay) | Assumes 4 pattern candidates per founder (4,000 verifications) |
| Paid verification (ZeroBounce) | $129 per 10,000 credits ($12.90/1,000) | ~$52 at pack rate ($129 actual pack outlay) | Min purchase 2,000 credits for $39; assumes 4,000 verifications |

### Cost per Valid Email & Monthly Estimates
- **Formula:** `cost per valid email = total cost / (1,000 x valid-email hit rate)`.
- **Measured Hit Rate:** Cannot be measured from our data because SMTP was not run (outbound port 25 was blocked on home Wi-Fi and a mobile hotspot, confirmed with a TCP connection test).
- **Monthly Running Cost:** $0 today (free-tier hosting, static JSON, offline rules, optional Groq free tier). At scale (estimates): $0/month on free tiers for low-to-moderate traffic; beyond free tiers, hosting, database, queue, and verification costs scale with usage.
