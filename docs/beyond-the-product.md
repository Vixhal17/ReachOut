# Beyond the Product — Reachout

## Founder Point of View
Volume-first cold-email tools fail because founders immediately spot templated mass outreach, hurting reply rates and sender reputation. Reachout's product thesis is to optimize for **reply rate per verified match reason** rather than emails sent per hour:

- **Outcome-Driven Weight Tuning:** Use outreach tracker outcomes (`Replied` vs. `Closed`) to empirically calibrate scoring weights (for example, measuring whether shared past company outperforms shared college for replies).
- **Source-Verified Community Data Moat:** Allow users to submit corrections or new Indian startups with mandatory primary `source_url` links and `last_verified_at` timestamps, building a clean, non-scraped founder graph.
- **Guardrails:** Enforce daily per-user send caps, mandatory opt-out footers, suppression lists, and no bulk sending if real sending is ever enabled.

## Four Product & Scaling Ideas
1. **Warm-Intro Hints:** Cross-reference mutual alumni and ex-colleague graphs (with user consent) to surface warm-intro paths before cold emailing.
2. **Follow-Up Reminders & Reply Tracking:** Lightweight user-authorized IMAP or Gmail read integration to auto-transition `Contacted` to `Replied` or `Follow-up due` after 5 business days.
3. **Compliance & Opt-Out:** One-click unsubscribe footer, domain/recipient suppression list, and per-sender daily send limits.
4. **Scaling Plan:** Move `data/startups.json` to Postgres/SQLite (e.g. Neon or Turso), add a background job queue for asynchronous MX/SMTP verification, cache MX results with a 7-day TTL, and enforce strict per-domain rate limits (1 probe/second max).
