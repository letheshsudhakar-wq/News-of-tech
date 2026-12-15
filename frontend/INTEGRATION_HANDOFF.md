# News of Tech — Frontend Integration Handoff (Member 1 → Member 2)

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
