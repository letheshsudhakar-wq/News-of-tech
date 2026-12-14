from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

PublicationStatus = Literal["draft", "pending_review", "approved", "published", "retracted"]
ClaimVerificationStatus = Literal["verified", "unconfirmed", "disputed", "pending_review"]
ReadingDepth = Literal["quick", "deep"]
EditionSection = Literal["lead", "editors_pick", "visual_brief", "in_depth", "trending", "general"]
MediaKind = Literal["poster", "motion_loop", "editorial_illustration"]
LicenseStatus = Literal[
    "licensed",
    "public_domain",
    "publisher_permitted",
    "ai_generated_labeled",
]


class Citation(BaseModel):
    """Source citation backing one or more factual claims."""

    id: str
    source_id: str
    publisher: str
    title: str
    url: str
    published_at: datetime
    excerpt: str | None = None


class Claim(BaseModel):
    """Individual factual or analytical claim linked to citations."""

    id: str
    statement: str
    verification_status: ClaimVerificationStatus
    citation_ids: list[str]
    is_analysis: bool = False


class MediaAsset(BaseModel):
    """Living newspaper poster or short muted loop with provenance metadata."""

    id: str
    kind: MediaKind
    poster_url: str
    video_url: str | None = None
    duration_seconds: int | None = Field(default=None, ge=1, le=15)
    alt_text: str
    caption: str | None = None
    is_generated: bool
    provenance: str
    license_status: LicenseStatus


class Correction(BaseModel):
    """Public editorial correction or retraction log entry."""

    id: str
    story_id: str
    summary: str
    correction_type: Literal["correction", "clarification", "retraction"]
    corrected_at: datetime
    version: int = Field(ge=1)


class TimelineEvent(BaseModel):
    """Chronological event item for Deep Read story timelines."""

    date: str
    label: str
    detail: str


class PrimarySourceRef(BaseModel):
    """Lightweight attribution link for story cards."""

    publisher: str
    url: str


class StorySummary(BaseModel):
    """Summary card representation used in editions and search results."""

    id: str
    slug: str
    cluster_id: str
    headline: str
    summary: str
    section: EditionSection
    topic_tags: list[str]
    primary_topic: str
    region: str
    companies: list[str]
    read_time_minutes: int = Field(ge=1)
    is_breaking: bool = False
    status: PublicationStatus
    published_at: datetime
    updated_at: datetime
    media: MediaAsset
    source_count: int = Field(ge=1)
    primary_source: PrimarySourceRef


class StoryDetail(StorySummary):
    """Full Quick Read + Deep Read story payload."""

    key_facts: list[str]
    why_it_matters: str
    explanation: str
    timeline: list[TimelineEvent] = Field(default_factory=list)
    claims: list[Claim]
    citations: list[Citation]
    corrections: list[Correction] = Field(default_factory=list)


class TrendingItem(BaseModel):
    """Ranked trending entry in the daily edition."""

    rank: int = Field(ge=1)
    story_id: str
    headline: str
    primary_topic: str
    read_time_minutes: int = Field(ge=1)


class TopicCategory(BaseModel):
    """Editorial topic discovery category."""

    slug: str
    name: str
    subtitle: str
    story_count: int = Field(ge=0)


class HealthResponse(BaseModel):
    """Health check payload."""

    status: Literal["ok", "degraded"]
    service: str
    version: str
    environment: str
    timestamp: datetime


class EditionResponse(BaseModel):
    """Daily edition response payload."""

    edition_date: str
    edition_title: str
    location_label: str
    is_fallback: bool = False
    generated_at: datetime
    lead_story: StorySummary | None = None
    editors_picks: list[StorySummary] = Field(default_factory=list)
    visual_briefs: list[StorySummary] = Field(default_factory=list)
    in_depth: list[StorySummary] = Field(default_factory=list)
    trending: list[TrendingItem] = Field(default_factory=list)
    topics: list[TopicCategory] = Field(default_factory=list)


class StoryDetailResponse(BaseModel):
    """Single story detail response with related coverage."""

    story: StoryDetail
    related_stories: list[StorySummary] = Field(default_factory=list)


class SearchResponse(BaseModel):
    """Search endpoint response payload."""

    query: str
    topic: str | None = None
    total: int = Field(ge=0)
    limit: int = Field(ge=1, le=50)
    offset: int = Field(ge=0)
    items: list[StorySummary] = Field(default_factory=list)


# ---------- Phase 2 Personalization & Prompt Feed Schemas ----------

TimeWindow = Literal["24h", "7d", "30d", "all"]
PreferredFeedDepth = Literal["quick", "balanced", "deep"]


class PromptFilterSchema(BaseModel):
    """Validated structured filters parsed from natural-language prompts."""

    topics: list[str] = Field(default_factory=list)
    excluded_topics: list[str] = Field(default_factory=list)
    companies: list[str] = Field(default_factory=list)
    regions: list[str] = Field(default_factory=list)
    time_window: TimeWindow = "7d"
    preferred_depth: PreferredFeedDepth = "balanced"


class FeedInterpretRequest(BaseModel):
    """Natural-language AI News Desk feed request."""

    prompt: str = Field(min_length=2, max_length=500)
    limit: int = Field(default=20, ge=1, le=50)


class FeedInterpretResponse(BaseModel):
    """Interpreted filters and ranked matching stories."""

    prompt: str
    filters: PromptFilterSchema
    used_llm: bool
    total: int = Field(ge=0)
    items: list[StorySummary] = Field(default_factory=list)


class FeedResponse(BaseModel):
    """Personalized or cold-start My Feed response."""

    is_personalized: bool
    personalization_enabled: bool
    applied_filters: PromptFilterSchema
    applied_weights: dict[str, float]
    total: int = Field(ge=0)
    items: list[StorySummary] = Field(default_factory=list)


class InteractionEventRequest(BaseModel):
    """Explicit reader interaction signal payload."""

    story_id: str | None = Field(default=None, max_length=120)
    target_id: str | None = Field(default=None, max_length=120)
    event_type: str = Field(min_length=2, max_length=60)
    reading_depth: ReadingDepth | None = None


class InteractionEventResponse(BaseModel):
    """Result of recording a reader interaction signal."""

    recorded: bool
    normalized_event: str
    interaction_id: str | None = None


class SavedEditionCreateRequest(BaseModel):
    """Request to save a named custom edition or story collection."""

    name: str = Field(min_length=1, max_length=120)
    prompt_text: str | None = Field(default=None, max_length=500)
    parsed_filters: PromptFilterSchema | None = None
    story_ids: list[str] = Field(default_factory=list, max_length=100)


class SavedEditionResponse(BaseModel):
    """Saved edition record."""

    id: str
    name: str
    prompt_text: str | None = None
    parsed_filters: PromptFilterSchema | None = None
    story_ids: list[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class UserPreferenceResponse(BaseModel):
    """User personalization preference settings."""

    user_id: str
    preferred_topics: list[str] = Field(default_factory=list)
    muted_topics: list[str] = Field(default_factory=list)
    preferred_depth: ReadingDepth = "quick"
    personalization_enabled: bool = True
    updated_at: datetime


class UserPreferenceUpdateRequest(BaseModel):
    """Update user topic preferences, depth, or personalization opt-out."""

    preferred_topics: list[str] | None = None
    muted_topics: list[str] | None = None
    preferred_depth: ReadingDepth | None = None
    personalization_enabled: bool | None = None


class HistoryResetResponse(BaseModel):
    """Result of clearing user interaction history and personalization profile."""

    interactions_deleted: int = Field(ge=0)
    preferences_reset: bool
