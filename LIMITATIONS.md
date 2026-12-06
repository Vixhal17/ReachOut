# Known Limitations (Running Log)

## Dataset & Sourcing
- **Dataset Size & Gaps:** Currently contains **35 verified Indian startups (73 founders)**: **34 / 35** are rich (at least one founder has verified college or prior companies), and **23 / 35** have all founder colleges verified. Most common `null` / empty fields: `profile_url` (omitted rather than scraping LinkedIn), `founder.college` (16 founders left `null` where unconfirmed from non-LinkedIn public pages), and `founder.previous_companies` (`[]` for first-time/academic founders).
- **Unknown Fields:** Where a founder's college or prior company could not be confirmed from a public non-LinkedIn source, the field is left as `null` or `[]` rather than fabricated.
- **No LinkedIn Scraping:** `profile_url` points to official company pages, personal sites, or `null`.

## CV Extraction & Matching
- **Rule-Based Dictionary:** Without `GROQ_API_KEY`, CV extraction uses curated keyword lists in `src/lib/cvParser.ts`. Unlisted colleges or companies can be added manually via the editable chips UI.

## Email Finding & Sending
- **System Resolver `ECONNREFUSED` Bug & Fix:** Node's `dns.resolveMx` previously failed with `ECONNREFUSED` on the system resolver, making every domain look like `"no MX"`. Fixed with explicit public resolvers (`8.8.8.8`, `1.1.1.1`) plus Google/Cloudflare DNS-over-HTTPS fallback, and lookup errors are labelled `unverified (DNS error)` — never `invalid`.
- SMTP probing needs outbound port 25, which free hosts, home Wi-Fi, and mobile hotspots block (verified with `Test-NetConnection`). The hosted demo shows MX-only results. Full verification runs via `scripts/find-emails.ts --smtp` from a network that allows it.
- **Port 25 & DNS Restrictions:** In sandboxed environments, residential ISPs, or free serverless hosts (Vercel/Netlify), outbound port 25 (and sometimes external MX queries) may be blocked, resulting in `unverified` status.
- **Catch-All Domains:** Domains that accept all `RCPT TO` probes are honestly marked `catch-all` (uncertain) rather than `valid`.
- **Test-Send Only:** The app intentionally blocks sending to real founders; only `TEST_RECIPIENT_EMAIL` (or `mailto:` fallback) is supported.

## Persistence
- **LocalStorage:** Outreach tracking and profile edits persist in browser `localStorage` so the app runs at zero cost without an external database.
