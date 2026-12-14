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
