# Beta Launch Readiness Checklist — News of Tech (MVP)

## Editorial & Content Quality
- [ ] Permitted source registry reviewed (no paywall bypassing, no full copyrighted article scraping, no Instagram scraping).
- [ ] Curated English-language daily edition targets 10–20 approved stories/day.
- [ ] `python -m app.evals.run_evals` passes (`100%` source link coverage, `>= 90%` factual claim support, `0` disputed/unconfirmed claims published).
- [ ] Generated editorial illustrations are explicitly labeled (`is_generated=true`, `license_status="ai_generated_labeled"`).
- [ ] Public correction and retraction endpoint (`POST /editorial/stories/{id}/corrections`) verified.

## Security & Privacy
- [ ] Development database passwords, Supabase secret keys, and LLM API keys rotated prior to production.
- [ ] `.env` files are excluded from Git; secrets live only in Render, Vercel, and GitHub Secrets.
- [ ] Private routes (`/events`, `/saved`, `/preferences*`, `/editorial/*`, `/metrics`) enforce JWT / RBAC checks.
- [ ] Rate limiting (`RATE_LIMIT_ENABLED=true`) active on `/feed/interpret`, `/search`, `/events`, `/ingestion/run`, and `/editorial/*`.
- [ ] History reset (`DELETE /preferences/history`) and personalization opt-out (`PUT /preferences`) verified; Indian DPDP compliance reviewed before public rollout.

## Performance, Accessibility & Fallback
- [ ] `GET /health/ready` returns `200` against production PostgreSQL.
- [ ] Cached prompt interpretation latency `< 5s` verified.
- [ ] Living visuals default to optimized posters, respect `prefers-reduced-motion`, and fall back to static posters if video fails.
- [ ] Last verified edition is preserved if an AI provider or DB outage occurs (`is_fallback=true`).
- [ ] Frontend passes `npx tsc --noEmit`, `npm run lint`, and `npm run build` cleanly.
