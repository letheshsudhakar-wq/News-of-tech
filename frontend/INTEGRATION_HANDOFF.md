# News of Tech — Frontend Integration Handoff (Member 1 → Member 2)

## Phase 4 integration record

Checked against Member 2 revision `f771446` on develop and feature/member2-core. The route definitions and [contract snapshot](lib/integration/contracts.ts) confirm shapes only. No deployed service, local FastAPI process, Supabase project or working editorial videos were available. No row is live and verified. The historical proposals below are superseded wherever this table differs.

### Audit and checklist

- [x] Audit Phase 3 commit 01f45f1, existing routes, storage, manifest, service worker and backend contracts. Baseline build, lint, type checks and three unit tests passed.
- [x] Replace direct fixture imports in screens with the public edition boundary. Separate explicit demo data from service errors.
- [x] Replace the timed prompt preview, local-only search, duplicate homepage bookmark store, inactive profile control and placeholder subscription.
- [x] Add reader session handling, editorial disclosures, metadata, safety checks and offline reading.
- [ ] Validate deployed data, authentication, mail templates, cross-device synchronization, licensed media and mobile installation with the owner.

### Status matrix

All endpoint paths in this table are FastAPI paths unless explicitly identified otherwise. Anonymous requests omit credentials. Optional reader requests can attach a bearer token on the Next.js server. Required reader requests use the same server path. Contract tests used existing JSON fixtures from Member 2 on an isolated loopback HTTP server. Simulated HTTP errors and timeouts only test failure behavior.

| Feature | Status and frontend | Request → response | Auth | Failure and pending work | Test evidence |
|---|---|---|---|---|---|
| Homepage | Frontend ready, server edition and paged latest | GET /edition → EditionResponse, GET /search?limit=10&offset=0 → SearchResponse | Public | Refresh notice, empty state. Confirm published data and ordering | Chrome fixture |
| Article details | Frontend ready, server page and citations | GET /stories/{slug or ID} → StoryDetailResponse | Public | Missing articles use not-found, unavailable articles offer return link. Confirm media and content rights | Chrome fixture, invalid slug |
| Breaking | Frontend ready, date gate | GET /edition → published stories with is_breaking | Public | Hide fallback and timestamps older than 24 hours at render. Confirm newsroom expiry policy | Old fixture suppressed |
| Trending | Frontend ready, resolve IDs | GET /edition → trending[], GET /stories/{id} → story | Public | Omit unsafe IDs. Confirm ID resolution on populated database | Fixture rendering |
| Topics | Frontend ready, directory and follows | GET /edition → topics[], GET /search?topic=… → items | Public | Invalid topic or empty coverage. Align new topic aliases and pagination | Directory fixture, sample follows |
| Search | Frontend ready, debounced and cancellable | GET /search?q=…&topic=…&limit=10&offset=… → SearchResponse | Public | Retry or empty result. No date or relevance filters in backend contract | Keyboard and fixture navigation |
| AI News Desk | Partially integrated, prompt controls | POST /feed/interpret with prompt and limit → FeedInterpretResponse | Optional | Cancel, retry and empty state. Need successful interpretation and provider verification | Sample filter, HTTP cancellation and failure |
| Generated editions | Partially integrated, compose sections and share public links | Same interpret response with items, filters and used_llm. POST /saved with name and story_ids → SavedEditionResponse | Guest local, account required for cloud | No provider title, prose, generation timestamp, streaming or public share ID. Show receipt time and local headings | Sample workflow, cloud pending |
| Living Visuals | Partially integrated, poster and player | StorySummary.media → MediaAsset | Public | Failed loads retain poster. Need working licensed clips. alternative_urls and generation_status are optional frontend extensions | Missing clip in Chrome |
| Authentication | Blocked on credentials, forms and server adapter implemented | Supabase email/password, OTP recovery and refresh. GET /auth/me → id and email | Required after login | 401 prompts sign-in. Confirm hosted email flow and allowed origins | Unconfigured screen, transport 401 only |
| Saved articles | Partially integrated, local IDs and explicit transfers | GET /saved → SavedEditionResponse[], POST /saved → new edition, DELETE /saved/{saved_id} → deleted | Account for transfers | Keep local list on failure. No individual bookmark CRUD in backend. Verify account writes | Local saves and recovery |
| Preferences | Partially integrated, explicit merge and restore | GET or PUT /preferences with UserPreferenceUpdateRequest → UserPreference, DELETE /preferences/history → HistoryResetResponse | Required for cloud | Merge preserves conflicting account choices. No remote offsets, briefing settings or balanced depth support. Confirm RLS and history reset | Merge unit test only for account |
| Recommendations | Partially integrated, local ranking plus feed | GET /feed with topics, excluded_topics, preferred_depth, time_window and limit → FeedResponse | Optional | Expose errors without sample fallback. Verify authenticated weighting and topic names | Local ranking tests |
| Daily briefings | Frontend ready, derived by publication day | GET /edition → reports grouped in UTC for service data | Public | Missing dates show no reports. No historical archive API | Fixture and sample screen |
| Audio | Frontend ready, browser speech | StoryDetail explanation or summary → AudioTrack. Optional audio_url extension only | Public | Unsupported devices retain text. Recording delivery pending | Phase 3 browser speech, no recording |
| Timelines | Frontend ready, sourced story dates | GET /stories/{slug} → story.timeline[], claims[], corrections[] | Public | Hide absent events and unsupported forecasts. Need per-event citations for finer attribution | Chrome fixture chronology |
| Charts | Frontend ready, edition counts | GET /edition → dated summaries → Dataset | Public | No measurements state. Dedicated datasets pending | Unit tests and local chart |
| Comparisons | Frontend ready, compatible AI coverage | GET /edition → AI summaries → Entity[] | Public | Explain insufficient coverage. No benchmark service | Fixture and sample screen |

### Runtime and deployment

1. Use Node 24 and install the locked dependencies under frontend. Copy .env.example to .env.local locally. Set NEXT_PUBLIC_USE_MOCK_API=true only for intentional demonstrations. Production without an API URL reports unavailability. Development without a mode defaults to samples. Set false for service integration. Do not deploy the fixture server.
2. Member 2 documents Vercel with frontend as root, and FastAPI on Render. Set NEXT_PUBLIC_SITE_URL to the exact HTTPS site origin without a trailing slash and NEXT_PUBLIC_API_BASE_URL to the HTTPS FastAPI base. Rebuild after public variable changes. The build needs network access for existing Google Fonts. Enable only the deployed site and intended development origins in FastAPI CORS. Allow GET, JSON POST and OPTIONS. No wildcard credentialed CORS.
3. For Supabase configure NEXT_PUBLIC_SUPABASE_URL and server-only SUPABASE_ANON_KEY with a publishable key. The server also accepts Member 2’s NEXT_PUBLIC_SUPABASE_ANON_KEY convention. Never configure service-role, database or model secrets here. Configure both auth settings together. Use verified email, a recovery email template containing the OTP code and an approved confirmation return URL to /account. Protect the public sign-in and recovery paths with provider rate limits and abuse controls.
4. POST /api/reader is a same-origin frontend adapter. It uses HTTP-only SameSite=Lax cookies scoped to that route, Secure on HTTPS, and private no-store responses. Bearer tokens never enter the React tree or local storage. Verify session expiry, refresh rotation, logout, user isolation, RLS and account deletion policies in staging. Device bookmarks and history remain local unless a reader explicitly transfers supported data. No automatic behavior upload to /events.
5. Serve publisher-approved HTTPS poster, clip and audio URLs. Root-relative media resolves against the API origin. Supply correct MIME, poster dimensions, range requests and media licensing disclosures. The browser loads external media directly without a Next image proxy. Review host allowlists, referrer policy and CDN caching with the owner. Keep server logs free of tokens, prompts and recovery codes.
6. The production-only worker separates sample and public caches. Live offline copies contain selected public article text and timestamps, capped at 30. It never stores personalized server responses. Remove old copies after retractions through a future invalidation signal. Test new workers in a fresh profile and after closing existing tabs. Verify headers, canonical URLs, /robots.txt, /sitemap.xml, article JSON-LD, install prompts and offline recovery after deployment.
7. Run node --test tests/*.test.mjs, npm run lint, npx tsc --noEmit and npm run build. Rehearse unauthenticated outages, failed clips, slow search, repeated prompts and guest transfer in staging. Inspect hosting logs and field performance after owner approval. No public deployment was made.

### Local verification

Node 24 ran nine passing tests, ESLint, TypeScript and Next.js production builds. A temporary HTTP server served the unmodified edition, search and story detail JSON from Member 2. It supplied no generated stories, authentication or playable footage. With that server stopped, the homepage and article page reported unavailability without showing sample content. Chrome checked invalid stories, links, keyboard search, cancellation, retry, guest editions, preference changes, saves, offline recovery, old cache removal and install eligibility. The reader adapter rejected a different Origin with HTTP 403. The browser check covered manifest display mode only, without an installed OS window.

Lighthouse 13.8.0 used mobile simulation on local Chrome with 4× CPU slowdown and 150 ms RTT. The optimized homepage scored 94 performance and 100 accessibility with 1.0 s LCP, 0.049 CLS and 270 ms total blocking time. The final article scored 96 and 100 with 2.6 s LCP, zero CLS and 140 ms blocking time. The latter missed the LCP target by 0.1 s. Earlier homepage performance scores ranged from 84 to 96. These single lab runs include fixture media errors. They cannot establish field INP or predict hosted performance with real media.

## Historical Phase 2 and Phase 3 proposals

This document outlines the backend API contracts, event hooks, and data shapes expected by the Phase 2 frontend in `frontend/`.

## 1. Proposed Endpoints & Screen Mapping

| Screen / Component | Proposed Endpoint | Method | Purpose |
| :--- | :--- | :--- | :--- |
| Homepage (`/`) | `GET /edition?region={editionRegion}&category={categoryId}` | `GET` | Fetch featured, supporting, editor's picks, living visuals, in-depth, and trending stories. |
| Article Page (`/article/[slug]`) | `GET /stories/{slug}` | `GET` | Fetch full story with `quickRead`, `quickReadFacts`, `whyItMatters`, `deepRead`, `sources`, and related stories. |
| Search Modal | `GET /search?q={query}` | `GET` | Semantic/keyword search across headlines, summaries, categories, and tags. |
| AI News Desk | `POST /feed/interpret` | `POST` | Interpret natural-language prompt (`{ prompt: string }`) and return curated story list. |
| My Feed (`/my-feed`) | `GET /feed` | `GET` | Fetch personalized edition based on followed/excluded topics, `readingDepth`, and `timeRange`. |
| Saved Articles (`/saved`) | `POST /saved` / `DELETE /saved/{id}` | `POST` / `DELETE` | Sync saved story IDs for authenticated users (currently backed by `localStorage`). |
| Interaction Events | `POST /events` | `POST` | Receive `InteractionEvent` (`article_opened`, `article_saved`, `article_unsaved`, `topic_followed`, `topic_unfollowed`, `feedback_positive`, `feedback_negative`, `reading_completed`). |
| Prompt History | `DELETE /preferences/history` | `DELETE` | Clear user prompt history on the backend. |

## 2. Frontend Readiness
- All UI components are decoupled from transport logic and consume typed interfaces from `frontend/lib/types.ts`.
- Local state and `localStorage` hooks live in `frontend/lib/storage.ts` (`useSavedStories`, `useUserPreferences`, `useLocalHistory`, `trackInteraction`).
- No private API keys are exposed in frontend code.

## 3. Phase 3 contract proposals

All requests below are **proposals pending Member 2 confirmation**. No new network calls to these endpoints are enabled. Section 1 names are unchanged. Use the exported TypeScript definitions in [lib/editorial.ts](lib/editorial.ts) and [lib/types.ts](lib/types.ts) as the field reference. Every field shown is required unless marked optional below. Examples use abbreviated sample data, with no external reporting or benchmarks.

Adapt responses in the editorial service before rendering. Validate ISO timestamps with offsets, stable story IDs, finite numeric values and safe relative or HTTPS source URLs. Render plain text. Always preserve provenance and distinguish sample reporting from sourced reporting and editorial analysis. Keep the sample archive separate from any production response. Never silently replace missing live measurements with sample values.

### Story detail

One example request for all four extensions is `GET /stories/next-gen-multimodal-reasoning-architecture`. Merge the following optional fields into the existing story response. Resolve the article shell first, then render only validated sections.

```json
{
  "timeline": [{
    "date": "2026-12-12T08:30:00+05:30",
    "headline": "Multimodal coverage published",
    "description": "Sample coverage of model architecture.",
    "source": "News of Tech sample archive",
    "href": "/article/next-gen-multimodal-reasoning-architecture"
  }],
  "intelligence": {
    "report": "The sample article covers multimodal systems.",
    "reportHref": "/article/next-gen-multimodal-reasoning-architecture",
    "importance": "Teams may have fewer tools to connect.",
    "affected": "Engineering teams",
    "implications": "Integration costs could change.",
    "technologies": ["Inference"],
    "watch": "Which steps require review?",
    "glossary": {"Inference": "Using a trained model to produce output."},
    "references": [{"label":"Sample article","href":"/article/next-gen-multimodal-reasoning-architecture"}]
  },
  "chart": {
    "title":"Sample archive",
    "unit":"articles",
    "summary":"Publication counts by date",
    "updated":"2026-12-12T08:30:00+05:30",
    "source":"News of Tech sample archive",
    "href":"/briefing",
    "points":[{"label":"2026-12-11","value":3},{"label":"2026-12-12","value":4}]
  },
  "audioUrl": "/media/sample-narration.mp3"
}
```

- **TimelineEvent[]** requires a source and its link for each development. Optional `upcoming` is true only for confirmed future events. Hide empty or failed timelines. Local coverage uses publication dates of related stories, with no forecast.
- **Intelligence** requires a report link matching an entry in references. Attribute the report separately from commentary. Hide incomplete responses or unsourced claims. The local adapter supplies sample analysis for three AI stories. There is no AI attribution or confidence field.
- **Dataset** requires chronological, uniquely labelled points in a common unit. Pass loading or error to EditorialChart during requests or failures. An empty series displays an unavailable message. The fallback counts articles by edition date. Percentage change is omitted for a zero baseline.
- **AudioTrack** maps the headline and article body to title and text. Map optional Story.audioUrl to optional url, omitting the URL for missing recordings. Only deliver licensed, story-associated recordings with the article credit, matching text, correct MIME type and byte-range support. Native controls handle buffering and seeking. Report playback errors. Missing URLs use browser speech on request. Unsupported devices retain the text. No background autoplay.

### Collections and reader state

Each request and response below is illustrative. Use a loading placeholder during initial collection requests. On error keep navigation and local settings available, identify stale content, and offer retry through reload.

**Entity[]** · `GET /comparisons?group=ai-coverage`

```json
[{"id":"story-gemini-multimodal","title":"Multimodal AI","href":"/article/next-gen-multimodal-reasoning-architecture","attributes":{"AI layer":"Reasoning","Reading time":"6 min read"}}]
```

Require a compatible group, identical attribute keys and a source article link per entity. IDs must not contain commas. Fewer than two matches show selection guidance. Failed lookups must not mix groups. Local entities use three related sample reports.

**Briefing[]** · `GET /briefings?date=2026-12-12`

```json
[{"date":"2026-12-12","updated":"2026-12-12T08:30:00+05:30","ids":["story-gemini-multimodal"]}]
```

Resolve ordered IDs against the edition story index for summaries, section categories and full source attribution. Date is the edition calendar date in IST. Empty selection shows no stories. Missing daily data must not appear current. Local editions group sample publication times, with the latest publication as freshness. Reading time uses 200 words per minute.

**Recommendation[]** · `GET /feed` with optional response extension

```json
{"recommendations":[{"id":"story-gemini-multimodal","reason":"Because you follow Artificial Intelligence"}]}
```

Resolve each ID to a credited story. Keep reasons human-readable. Exclude muted, current and duplicate stories. A valid empty list shows topic guidance or hides related stories. While unavailable, rank locally with category, tag and AI coverage overlap, follows, saves, opted-in recency and a repeated-category penalty. Equal scores preserve archive order. Do not send local history by default.

**HistoryPreferences** · `GET /preferences` and proposed `PUT /preferences` using the same body

```json
{"followedTopics":["ai"],"excludedTopics":[],"readingDepth":"balanced","timeRange":"7d","remember":false,"recent":[],"positions":{}}
```

The first four fields follow UserPreferences. Optional remember defaults to false. Optional recent holds newest-first story IDs and positions maps IDs to device-local scroll offsets in pixels. Use story IDs for attribution. Keep offsets device-local. Auth, explicit synchronization consent, retention and deletion semantics must be agreed before remote storage. Use defaults during hydration or for empty settings, retain device state on errors, and keep reset independent of bookmarks. Clearing reading history does not call the Phase 2 prompt-history endpoint.

### Deployment and validation

Serve the production build over HTTPS or localhost. Register /sw.js only in production. Bump its not-public cache version on incompatible deploys. Only public article documents and static shell assets qualify. Exclude API, authenticated and private responses. Keep public article HTML free of personalized server content. Offline navigation falls back to /offline.html with links to stored stories. Browser storage can be evicted. Development should use a separate origin from an installed production build.

Run `node --test tests/editorial.test.mjs` with Node 24, then lint, type-check and build. Verify installation, speech, client navigation and offline reloads against production on each target platform.
