# Startup Selection Rubric

Every startup in `data/startups.json` (currently **35 startups**, **73 founders**) is selected and evaluated against five criteria:

1. **Traction or Funding:** Demonstrated product-market pull, institutional backing (Pre-Seed to Series D / Public), or sustainable revenue.
2. **Founder Track Record:** Prior operating experience (e.g. ex-Ather, ex-Freshworks, ex-Flipkart, ex-Zomato, ex-Netmagic, ex-Facebook), deep academic research (e.g. AI4Bharat, IISc, IIT Bombay SINE, IIT Madras NCCRD), or strong technical execution.
3. **Interesting Problem:** Building non-trivial infrastructure, deep-tech, AI tooling, developer platforms, fintech rails, climate/EV tech, or healthcare AI in India.
4. **Early-Engineer / Intern Impact:** Teams where an early engineer or intern can own meaningful product/infrastructure surfaces.
5. **Currently Active:** Verified active operations, live website, and recent public activity as of `last_verified_at` (`2026-12-06`).

## Selection Mix (35 Startups)
- **AI / ML (5):** Sarvam AI, Neysa, Gnani.ai, Soket AI Labs, Krutrim
- **Fintech (5):** Juspay, Setu, Decentro, Karbon Card, Jar
- **Dev Tools / SaaS (6):** Composio, Sprinto, Atomicwork, Hasura, Appsmith, Rocketlane
- **Consumer (4):** Zepto, Ultrahuman, Mokobara, Foxtale
- **HealthTech (3):** Qure.ai, Niramai, Dozee
- **Climate / EV (3):** Battery Smart, Log9 Materials, Varaha
- **EdTech (3):** Toddle, Scaler, Seekho
- **DeepTech / Hardware / Space (6):** Exponent Energy, Pixxel, Agnikul Cosmos, ideaForge, Unbox Robotics, Bellatrix Aerospace

## Data Integrity Rules
- Every startup must carry at least one public `sources[]` URL, and every founder must carry a `source_url`.
- No LinkedIn scraping. Only public company pages, Wikipedia, engineering blogs, and reputable tech news.
- Unknown fields (such as a founder's college if not publicly confirmed) are left as `null` rather than guessed.
- **Rich rows:** 34 / 35 startups have a verified college or previous companies for at least one founder (23 / 35 have all founder colleges verified); 6 / 35 rows use Wikipedia as a fallback source.
