# Reachout — Methodology Notes

## Approach
Reachout is a zero-cost, grounded cold-outreach tool for students and early-career engineers targeting Indian startups. Instead of generating generic, ungrounded AI text, every step — from CV parsing to founder ranking to email drafting — is anchored to verifiable facts present in either the user's profile or a curated startup database. The workflow follows a four-step pipeline: Profile, People, Emails, and Tracker.

Going from a minimal brief to a working product meant focusing on trust and provenance over volume. I signed up for Mapped, but after sign-in it asked me to buy a plan before I could go further, so I could not click through the screens myself. I built from the flow described in the brief (background, ranked people with reasons, profile view, review and send, tracking). I kept the step-by-step shape described in the brief, changed the matching to show an exact score breakdown and a Facts Used panel, and cut bulk sending so the tool only test-sends to my own inbox. I built the project in phases: data schema and validation first, then CV extraction and weighted matching, then the grounded email composer and fact-checking lints, followed by the outreach tracker and email-finding script.

## Data sourcing
The curated database contains 35 active Indian startups and 73 founders. Of those 35 startups, 34 are rich rows (having a college or previous company recorded from a cited source for at least one founder), and 23 have colleges recorded for all founders.

All facts were collected from public pages by an AI agent and verified by me on a sample of 10 founders, with zero LinkedIn scraping and respecting robots.txt and site terms. Primary sources were used first — official company websites, team/about pages, YC/VC portfolio pages, and reputable Indian tech news (such as Inc42, Entrackr, Economic Times, Mint, and Forbes India). 6 of 35 startups cite Wikipedia among their sources; for 4 of them the founder source_url is the Wikipedia page itself. Where a fact could not be confirmed from a non-LinkedIn public source, it was left null or empty on purpose: founder profile_url is null on 68 of 73 founders by design (no LinkedIn scraping), founder college is null on 16 of 73 founders, and previous_companies is empty on 19 of 73 founders. When profile_url is null, the profile drawer shows the founder's verified background (role, education, prior companies), company details (sector, stage, city, why it's interesting), on-demand email-finding results, and clickable source_url links instead.

Startup selection follows five criteria in the selection rubric: demonstrated traction or funding (Pre-Seed to Series D or public), strong founder track record, an interesting technical or product problem, real scope for an early engineer or intern to own meaningful work, and verified active operations as of 2026-12-06. The 35 startups span AI/ML (5), Fintech (5), Dev Tools/SaaS (6), Consumer (4), HealthTech (3), Climate (3), EdTech (3), and DeepTech/Hardware (6) — teams where an early-career builder can work directly with technical founders on high-leverage systems.

## Email-finding method
The email-finding module takes each startup's official domain and runs a five-step pipeline:
- Check robots.txt and scan the homepage, contact page, and about page for publicly posted addresses on the company domain.
- Generate four standard founder patterns (first@, first.last@, flast@, first_last@).
- Look up Mail Exchanger (MX) records via DNS to check whether the domain accepts mail.
- Optionally run a polite Simple Mail Transfer Protocol (SMTP) Recipient To (RCPT TO) probe with a 400ms delay, 5-second timeout, greylisting handling, and a synthetic non-existent address check to detect catch-all domains (which are marked catch-all/uncertain rather than valid), quitting immediately without sending mail.
- Classify every candidate as valid, risky, catch-all, invalid, or unverified.

On the 35-startup sample (73 founders tested in 194.42s without the SMTP probe):
- Domains with Mail Exchanger (MX) records: 34 of 35 (google=27, microsoft=6, zoho=1, other=0).
- Domains with no MX: 1 (dozee.health); domains with lookup failures: 0.
- Generic public emails found: 19 of 35 domains exposed a generic team address (such as hello@, support@, or sales@); 0 of 73 founders exposed a personal email publicly. Pattern guessing plus verification is therefore the main method for reaching individual founders.
- Candidates per status: 483 unverified (MX ok), 8 invalid (dozee.health). The 491 total candidates (483 unverified (MX ok) and 8 invalid) consist of 4 generated pattern addresses per founder (292 across 73 founders) plus 199 founder-candidate rows referencing 99 unique public-page addresses found across the 19 domains that listed generic contact emails.
- SMTP probing was not run because outbound port 25 is blocked (verified with Test-NetConnection on home Wi-Fi and a mobile hotspot); on the hosted site, the profile drawer displays MX results and notes that SMTP checking is unavailable on that host rather than treating it as a failure or as valid.

Cost per 1,000 founders is in the Costs section: about 44 minutes of compute and $0 cash on the free path (MX and public-page scan only), and the paid-path figures in the table.

## Matching and personalisation
Founders are ranked using a transparent weighted sum across six signals (100 points max):
- Shared college (30 points): strongest warm-intro signal in India's alumni networks.
- Shared previous company (30 points): strong shared-context signal for engineering culture and execution.
- Skill and sector overlap (15 points): ensures technical fit with what the startup actually builds.
- Interest overlap (10 points): captures domain alignment when exact stack keywords differ.
- City match (10 points): practical signal for in-person internships in Bengaluru, Mumbai, Gurugram, Chennai, or Pune.
- Role fit (5 points): kept low so it acts as a light tiebreaker rather than dominating background overlap.

When a candidate has zero shared college, company, or skill overlap with a founder, both the People list and Email editor display a "Weak match: no shared background" warning.

For personalisation, the user selects their target role (with a grouped dropdown and custom role input; if none is set, the Email step prompts the user to pick a role). Three tone variants (Direct, Warm, Builder) generate emails under 120 words using a single clean sentence built from the startup's one-line description, optional proof of work (summary and link), and a low-commitment ask rather than a call request. Every email shows a Facts Used provenance panel and runs three checks: an entity check flagging proper nouns absent from the profile or database, a flagged-phrases check warning on unsupported flattery ("I've been following", "I love", "big fan"), and a formatting lint catching double periods, empty brackets, and stray punctuation. During optional AI rephrasing, the selected role is passed as a locked fact and validated afterward so any altered or invented job title is rejected. The fact check cannot catch semantic subtleties or lowercase misstatements that do not use proper nouns.

## Tools and AI used
Reachout's default path requires no API key and runs completely offline: PDF, DOCX, and TXT files are parsed in the browser, extracted with deterministic keyword rules, and drafted with templates.

Groq's free tier is optional and enabled only when GROQ_API_KEY is set (free-tier APIs were confirmed as allowed by the Proofr team). When enabled, the configured model in .env.example is openai/gpt-oss-120b (falling back to llama-3.1-8b-instant if GROQ_MODEL is unset). Only the extracted CV text (for optional extraction) or the draft subject and body (for optional rephrasing) leaves the browser to Groq, and any rephrase that introduces unverified entities or alters the locked target role is automatically rejected in favor of the template.

I used Antigravity to scaffold the Next.js app, write the TypeScript modules, and research public startup sources, and I personally reviewed, tested, and verified the matching weights, email-finding DNS/SMTP behavior (including diagnosing the system resolver ECONNREFUSED bug and checking port 25 with Test-NetConnection on home Wi-Fi and mobile hotspot), dataset spot-checks, UI persistence flows, and unit test outputs. All core logic is covered by 15 passing unit tests across CV extraction, weighted matching, email discovery, role-locking, and the no-invented-facts checks, plus schema validation and production build checks.

## Tech stack and architecture
Reachout is built as a single Next.js (App Router) + TypeScript + Tailwind CSS application in the project repository.
- Data layer: curated startups live in a static, schema-validated JSON file (zero database hosting cost and compatible with read-only serverless deployments).
- Privacy and browser storage: uploaded CVs are processed in the browser (via pdfjs-dist and mammoth) and stay on the device. Current session data (profile fields, background chips, target roles, and email drafts) is stored in sessionStorage, while only the outreach tracker is persisted in localStorage. Separate "Start over" (clears session profile and drafts) and "Clear tracker" (with confirmation dialog) controls are provided.
- API routes: CV extraction (Groq optional + rule-based fallback), email rephrasing (Groq optional + entity and role guards), on-demand MX/SMTP verification, and test-send (Nodemailer to the user's own test email only, with automatic mailto: fallback).

## Costs
Current monthly running cost is $0 (local or free-tier hosting, static JSON dataset, offline rule-based parsing, and optional Groq free tier).

Cost per 1,000 founders (all paid figures in USD list prices from third-party pricing pages dated 2 Oct to 16 Nov 2026 and cross-checked against Hunter's help center; to be confirmed on the vendors' own pages):

| Path | Item | Cost / 1,000 Founders | Notes & Assumptions |
| :--- | :--- | :--- | :--- |
| Free DIY path | Compute (DNS MX + public page scan) | $0 cash; ~44.4 min compute | Extrapolated linearly from measured run (73 founders in 194.42 s, MX only) |
| Free DIY path | SMTP probe time | Not measured | SMTP was not run because outbound port 25 is blocked |
| Paid finding (Hunter) | Starter ($49/mo, 2,000 credits) | $49 flat ($24.50/1,000 if fully used) | 1 credit = 1 found email; misses are free |
| Paid finding (Hunter) | Growth ($149/mo, 10,000) / Scale ($299/mo, 25,000) | $14.90 / $11.96 per 1,000 (if fully used) | Lower per-credit rate at higher monthly volume |
| Paid verification (MillionVerifier) | $39 per 10,000 credits ($3.90/1,000) | ~$16 at pack rate ($39 actual pack outlay) | Assumes 4 pattern candidates per founder (4,000 verifications) |
| Paid verification (ZeroBounce) | $129 per 10,000 credits ($12.90/1,000) | ~$52 at pack rate ($129 actual pack outlay) | Min purchase 2,000 credits for $39; assumes 4,000 verifications |

Cost per valid email formula: cost per valid email = total cost / (1,000 x valid-email hit rate). The valid-email hit rate cannot be measured from our data because SMTP was not run (outbound port 25 was blocked on both home Wi-Fi and a mobile hotspot, confirmed with a TCP connection test).

Estimated monthly running cost:
- Today: $0/month (free-tier hosting, static JSON file, offline rule-based extraction, optional Groq free tier).
- At scale (estimates): $0/month on free tiers (Vercel/Netlify Hobby, free-tier Postgres/SQLite, and free-tier Redis queue/cache) for low-to-moderate traffic; beyond free-tier limits, hosting, database, queue, and verification costs scale with usage (see paid-path vendor rates above and check current vendor pricing).

## Limitations and trade-offs
- Small dataset: 35 startups (73 founders) rather than 150–300; I chose source-verified curation over bulk scraping, which is slower to scale.
- Untuned scoring weights: the matching weights are judgment-based and untuned until real reply data exists in the tracker.
- CV parser quality: without Groq, the rule-based parser relies on curated dictionaries for Indian colleges, companies, and skills, so unusual CV formats or niche firms require manual chip edits.
- SMTP unreliability and catch-all domains: free serverless hosts and residential networks block outbound port 25, email accuracy depends on how each receiving mail server behaves (such as catch-all acceptance or greylisting), and verifier accuracy on known addresses was not tested because port 25 is blocked.
- DNS resolver fallback: my first email run reported no MX records for every domain because Node's default resolver was refused on my network. I traced it by comparing with nslookup, switched to explicit public resolvers with a DNS-over-HTTPS fallback, and stopped labelling lookup errors as invalid.
- Website vs. mail domain mismatch: a company's website domain is not always its mail domain (for example dozee.health has no mail records), so candidates derived from the site domain can be wrong.
- No real sending by design: "Test send to myself" only routes to the user's own inbox or opens a mailto: draft; this avoids spam risk but means users send final emails from their own client.
- No deliverability or warm-up handling: because Reachout does not send cold campaigns directly, domain warm-up, SPF/DKIM/DMARC monitoring, and bounce handling are out of scope.
- Source staleness: startup stages and founder roles change over time; rows carry a last_verified_at date (2026-12-06) and require periodic re-verification.
- Fact-check limits: the entity and phrase linters catch invented proper nouns, unsupported flattery phrases, and malformed punctuation, but cannot verify nuanced claims written in lowercase.

## Beyond the product
Volume-first cold-email tools fail because founders immediately spot templated mass outreach, hurting reply rates and domain reputation. Reachout's product thesis is to optimize for reply rate per verified match reason rather than emails sent per hour:
- Outcome-driven weight tuning: use tracker outcomes (Replied vs. Closed) to empirically calibrate scoring weights (for example, measuring whether shared past company outperforms shared college for replies).
- Source-verified community data moat: allow users to submit corrections or new Indian startups with mandatory primary source URLs and last_verified_at timestamps, building a clean, non-scraped founder graph.
- Warm-intro hints and follow-up reminders: surface mutual alumni/ex-colleague paths before cold emailing, and add lightweight follow-up reminders and reply detection via user-authorized IMAP/Gmail read access.
- Guardrails and scaling: enforce daily per-user send caps, mandatory opt-out footers, and suppression lists if real sending is ever added, backed by a Postgres/SQLite database, 7-day MX/SMTP caching, and per-domain rate-limited queues.
