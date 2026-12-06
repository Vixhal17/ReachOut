# Reachout — Submission Note

**Database & Email-Finding Summary:**
35 startups (73 founders), sourced from official company websites, team/about pages, YC/VC portfolio pages, Indian tech news (Inc42, Entrackr, Economic Times, Mint, Forbes India), and Wikipedia as a fallback on 6 rows, with 34 of 35 richly verified (at least one founder with verified college or prior companies; 23 of 35 with all founder colleges verified); founder emails are found via public-page scan (19 of 35 domains with generic public emails, 0 of 73 personal) and pattern generation and checked via MX lookup (34 of 35 domains with MX: 27 Google, 6 Microsoft, 1 Zoho; 1 no MX at `dozee.health`; 0 lookup failures), with an SMTP probe available where port 25 is open (blocked on my networks: home Wi-Fi and mobile hotspot).

**Product Flow:**
Reachout follows a four-step Mapped-style workflow: extract or edit your CV background chips in the browser, rank founders by explainable weighted overlap, compose fact-verified under-120-word emails with a live Facts Used provenance panel (test-sending only to yourself or via `mailto:`), and track outreach statuses locally.
