# Reachout

A zero-cost, grounded cold-emailing tool inspired by [Mapped](https://mpped.com), built for students and early-career engineers targeting Indian startups. Dark UI, browser-first privacy, and zero paid APIs.

## Features
1. **Profile & CV Extraction:** Upload PDF (`pdfjs-dist`), DOCX (`mammoth`), or TXT, or click **Load CV** to load the fake sample ([samples/sample-cv.txt](./samples/sample-cv.txt)). Normalizes names to title case, replaces all fields cleanly on new uploads, and lets you edit education, past companies, skills, interests, city, optional **Proof of Work** (summary + link), and **Target Roles** (grouped dropdown + custom input). Session profile and drafts stay in `sessionStorage` with a **Start over** reset button; optional Groq free-tier enhancement (`GROQ_API_KEY`) falls back to offline rule-based extraction.
2. **Explainable Founder Matching:** Weighted scoring (`src/config/matchingWeights.ts`) across shared college, shared company, skills/sector, interests, city, and role fit, with a grounded one-line reason and a **Weak match: no shared background** indicator when there is no overlap.
3. **Profile Drawer & Email-Finding Module:** Inspect founder background, company details, verified `source_url` links, and run on-demand email discovery + DNS MX lookup (with `8.8.8.8`/`1.1.1.1` + Google/Cloudflare DoH fallback and provider detection) plus optional SMTP `RCPT TO` probing where port 25 is open.
4. **Grounded Email Composer & Test-Send:** 3 tone variants (`direct`, `warm`, `builder`), <120 words, low-commitment ask, live **Facts Used** provenance panel, entity + flagged-phrase + formatting lints, locked target-role validation on Groq rephrasing (disabled cleanly when `GROQ_API_KEY` is unset), and **Test send to myself** (using your test email input via SMTP or `mailto:` fallback — never sends to real founders).
5. **Outreach Tracker:** Track statuses (`Draft`, `Test-sent`, `Contacted`, `Replied`, `Follow-up due`, `Closed`), follow-up dates, and notes in `localStorage`, with a separate **Clear tracker** button (with confirmation dialog).

## Setup (4 Commands)
```bash
npm install
cp .env.example .env
npm run validate:data
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

## Environment Variables (`.env.example` — all keys optional)
The app builds and runs the full workflow with **no `.env` file at all**:
- `GROQ_API_KEY` *(optional)*: Free-tier Groq API key for optional CV extraction / email rephrasing. Omit to run 100% offline. **Data-flow note:** Only when `GROQ_API_KEY` is set does extracted CV text or the draft subject/body leave your browser to Groq; otherwise everything stays local.
- `GROQ_MODEL` *(optional)*: Preferred Groq model (defaults to `llama-3.1-8b-instant` if unset).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `TEST_RECIPIENT_EMAIL` *(optional)*: For "Test send to myself". If omitted, falls back to a `mailto:` link.
- `DNS_SERVERS` *(optional)*: Comma-separated DNS servers for MX lookup (defaults to `8.8.8.8,1.1.1.1`).

## Startup Database (`data/startups.json`)
- **35 verified Indian startups (73 founders)** across AI/ML (5), Fintech (5), Dev Tools/SaaS (6), Consumer (4), HealthTech (3), Climate (3), EdTech (3), and DeepTech/Hardware (6).
- **34 / 35 rich rows** (verified college or previous companies for at least one founder); **23 / 35** have all founder colleges verified; **6 / 35** use Wikipedia as a fallback source.
- **Email-finding sample:** **34 / 35** domains have MX records (`google=27`, `microsoft=6`, `zoho=1`, `other=0`), **1** (`dozee.health`) has no MX, **0** lookup failures, and **19 / 35** expose a generic public email (`0 / 73` personal founder emails).

## Running Scripts & Tests
- **Validate startup dataset:** `npm run validate:data`
- **Run unit tests (15 tests across 4 suites — CV parser, matcher, email finder, no-invented-facts & role-guard checks):** `npm test`
- **Production build:** `npm run build`
- **Run founder email-finding script:**
  ```bash
  npx tsx scripts/find-emails.ts
  # Add --smtp to enable live SMTP RCPT TO probing (requires outbound port 25)
  npx tsx scripts/find-emails.ts --smtp
  ```

## Deploy (Free Tier)
1. Push the repository to GitHub (`.env` and `.env*.local` are gitignored).
2. Import the repo into **Vercel** or **Netlify** (free Hobby tier) — zero extra build configuration needed (`npm run build`).
3. Leave all environment variables blank for zero-key offline mode, or optionally add `GROQ_API_KEY` / `GROQ_MODEL` in the host's environment settings.
4. Note: Free serverless hosts block outbound port 25, so the hosted demo shows MX-only results (`"MX check passed. SMTP check unavailable on this host."`).

## Documentation & Deliverables
- [docs/methodology-notes.md](./docs/methodology-notes.md) — Full methodology notes (Google Doc ready)
- [docs/email-finding.md](./docs/email-finding.md) — Email-finding pipeline, 35-startup results, and per-1,000 cost table
- [docs/selection-rubric.md](./docs/selection-rubric.md) — Startup selection criteria and mix
- [docs/submission-note.md](./docs/submission-note.md) — Concise submission summary
- [docs/beyond-the-product.md](./docs/beyond-the-product.md) — Product & scaling roadmap
- [LIMITATIONS.md](./LIMITATIONS.md) — Known limitations and DNS/SMTP notes
- [HOURS.md](./HOURS.md) — Time log template
