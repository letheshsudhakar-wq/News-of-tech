from pydantic import BaseModel

from app.ai.agents.writing_agent import StoryDraft


class PreparedVisualAsset(BaseModel):
    """Media asset specification prepared by the Visual Agent with strict provenance."""

    kind: str = "editorial_illustration"
    poster_url: str
    video_url: str | None = None
    duration_seconds: int | None = None
    alt_text: str
    caption: str
    is_generated: bool = True
    provenance: str
    license_status: str = "ai_generated_labeled"


_TOPIC_POSTER_MAP: dict[str, str] = {
    "AI": "/images/hero-ai-v2.jpg",
    "Startups": "/images/topic-startups.jpg",
    "EV & Energy": "/images/topic-ev-v2.jpg",
    "Space": "/images/topic-space.jpg",
    "Gadgets": "/images/topic-gadgets-v2.jpg",
    "Cybersecurity": "/images/topic-cyber.jpg",
}


def run_visual_agent(draft: StoryDraft) -> PreparedVisualAsset:
    """Select an approved poster-first visual asset and attach explicit provenance metadata."""
    poster_url = _TOPIC_POSTER_MAP.get(draft.primary_topic, "/images/visual-chip-v2.jpg")
    if draft.section == "visual_brief":
        poster_url = "/images/visual-chip-v2.jpg"
    elif "robot" in draft.headline.lower() or "robotics" in " ".join(draft.topic_tags).lower():
        poster_url = "/images/visual-robotics.svg"

    return PreparedVisualAsset(
        kind="editorial_illustration",
        poster_url=poster_url,
        video_url=None,
        duration_seconds=None,
        alt_text=f"Editorial illustration for {draft.headline}",
        caption="Labeled editorial graphic (poster-first MVP visual; not documentary footage).",
        is_generated=True,
        provenance="News of Tech Editorial Visual Registry (Labeled Graphic)",
        license_status="ai_generated_labeled",
    )
