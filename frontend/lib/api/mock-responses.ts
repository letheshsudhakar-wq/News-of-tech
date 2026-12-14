import type {
  EditionResponse,
  HealthResponse,
  SearchResponse,
  StoryDetailResponse,
} from "./types";

export const HEALTH_MOCK: HealthResponse = {
  status: "ok",
  service: "news-of-tech-api",
  version: "0.1.0",
  environment: "development",
  timestamp: "2026-12-12T12:00:00Z",
};

export const EDITION_MOCK: EditionResponse = {
  edition_date: "2026-12-12",
  edition_title: "The Global Technology Daily",
  location_label: "Global Edition",
  is_fallback: false,
  generated_at: "2026-12-12T06:00:00Z",
  lead_story: {
    id: "story-fixture-001",
    slug: "open-standards-multimodal-edge-inference",
    cluster_id: "cluster-fixture-001",
    headline: "[Fixture] Open Standards Push Low-Latency Multimodal AI to Edge Devices",
    summary:
      "Fixture story for UI prototyping: hardware vendors and open-source maintainers published joint runtime specifications aimed at predictable on-device inference.",
    section: "lead",
    topic_tags: ["AI", "Hardware", "Open Source"],
    primary_topic: "AI",
    region: "Global",
    companies: ["Example Silicon", "Open Runtime Consortium"],
    read_time_minutes: 6,
    is_breaking: true,
    status: "published",
    published_at: "2026-12-12T05:30:00Z",
    updated_at: "2026-12-12T05:45:00Z",
    media: {
      id: "media-fixture-001",
      kind: "motion_loop",
      poster_url: "/images/hero-ai.svg",
      video_url: null,
      duration_seconds: 6,
      alt_text: "Illustrative editorial diagram of neural runtime layers running on edge hardware",
      caption: "Illustrative fixture editorial graphic.",
      is_generated: true,
      provenance: "News of Tech Fixture Studio (Illustrative placeholder)",
      license_status: "ai_generated_labeled",
    },
    source_count: 3,
    primary_source: {
      publisher: "Official Engineering Blog (Fixture)",
      url: "https://example.org/engineering/edge-runtime-spec",
    },
  },
  editors_picks: [],
  visual_briefs: [],
  in_depth: [],
  trending: [],
  topics: [
    { slug: "ai", name: "AI", subtitle: "Models • Agents • Safety", story_count: 1 },
    { slug: "startups", name: "Startups", subtitle: "Funding • Products • People", story_count: 0 },
    { slug: "ev-energy", name: "EV & Energy", subtitle: "Electric • Batteries • Climate", story_count: 0 },
    { slug: "space", name: "Space", subtitle: "Launches • Satellites • Exploration", story_count: 0 },
    { slug: "gadgets", name: "Gadgets", subtitle: "Phones • Wearables • XR", story_count: 0 },
    { slug: "cybersecurity", name: "Cybersecurity", subtitle: "Threats • Privacy • Defense", story_count: 0 },
  ],
};

export const STORY_DETAIL_MOCK: StoryDetailResponse = {
  story: {
    ...(EDITION_MOCK.lead_story as NonNullable<EditionResponse["lead_story"]>),
    key_facts: [
      "The draft specification defines a shared memory layout for vision and audio tensors across NPUs.",
      "Initial reference implementations target laptops, mobile phones, and industrial gateways.",
    ],
    why_it_matters:
      "Standardizing edge inference runtimes reduces fragmentation for developers shipping privacy-preserving AI features.",
    explanation:
      "The proposed runtime layer separates model graph optimization from hardware-specific scheduling, allowing app teams to maintain one deployment artifact.",
    timeline: [
      {
        date: "2026-12-12",
        label: "Draft specification released",
        detail: "Public conformance repository opened for hardware and compiler vendors.",
      },
    ],
    claims: [
      {
        id: "claim-fixture-001",
        statement: "The draft specification standardizes shared tensor memory buffers for multimodal edge workloads.",
        verification_status: "verified",
        citation_ids: ["cit-fixture-001"],
        is_analysis: false,
      },
    ],
    citations: [
      {
        id: "cit-fixture-001",
        source_id: "src-fixture-001",
        publisher: "Official Engineering Blog (Fixture)",
        title: "Announcing the Open Edge Multimodal Runtime Draft",
        url: "https://example.org/engineering/edge-runtime-spec",
        published_at: "2026-12-12T04:00:00Z",
        excerpt: "The draft defines common tensor buffer descriptors and scheduling hooks across heterogeneous NPUs.",
      },
    ],
    corrections: [],
  },
  related_stories: [],
};

export const SEARCH_MOCK: SearchResponse = {
  query: "AI",
  topic: "AI",
  total: 1,
  limit: 20,
  offset: 0,
  items: EDITION_MOCK.lead_story ? [EDITION_MOCK.lead_story] : [],
};
