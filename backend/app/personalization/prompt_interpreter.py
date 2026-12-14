import re

from app.ai.llm_adapter import (
    DeterministicFallbackAdapter,
    LLMAdapter,
    LLMError,
    wrap_untrusted_content,
)
from app.schemas.contracts import PromptFilterSchema

_TOPIC_SYNONYMS: dict[str, tuple[str, ...]] = {
    "AI": ("ai", "artificial intelligence", "llm", "llms", "agent", "agents", "model", "models", "genai", "ml"),
    "Startups": ("startup", "startups", "funding", "seed", "series a", "series b", "venture", "vc", "founder", "founders", "deeptech"),
    "EV & Energy": ("ev", "evs", "electric vehicle", "battery", "batteries", "energy", "climate", "solar", "grid"),
    "Space": ("space", "spacex", "nasa", "isro", "satellite", "satellites", "rocket", "rockets", "launch", "launches", "orbit", "spacecraft"),
    "Gadgets": ("gadget", "gadgets", "phone", "phones", "smartphone", "wearable", "wearables", "xr", "headset", "hardware"),
    "Cybersecurity": ("cybersecurity", "cyber", "security", "privacy", "breach", "vulnerability", "encryption", "defense"),
}

_REGION_SYNONYMS: dict[str, tuple[str, ...]] = {
    "India": ("india", "indian", "bengaluru", "bangalore", "mumbai", "delhi", "hyderabad"),
    "US": ("us", "u.s.", "usa", "united states", "american", "silicon valley"),
    "Europe": ("europe", "european", "eu", "uk", "britain", "germany", "france"),
    "Asia": ("asia", "asian", "japan", "korea", "singapore", "taiwan", "china"),
    "Global": ("global", "worldwide", "international"),
}

_KNOWN_COMPANIES: tuple[str, ...] = (
    "NASA",
    "OpenAI",
    "Google",
    "Anthropic",
    "Meta",
    "Microsoft",
    "Apple",
    "NVIDIA",
    "AMD",
    "Tesla",
    "SpaceX",
    "ISRO",
    "Cloudflare",
    "AWS",
    "Amazon",
    "GitHub",
    "Hugging Face",
)

_NEGATION_CLAUSE_RE = re.compile(
    r"(?:\b(?:exclude|excluding|without|except|skip|mute|hide|no|not)\b)\s+([^.;,]+)",
    re.IGNORECASE,
)

INTERPRETER_SYSTEM_PROMPT = """You are the Prompt-to-Filter Interpreter for News of Tech.
Convert the user's natural-language feed request into a strict PromptFilterSchema JSON object.
Rules:
1. Canonical topics to prefer when matching: AI, Startups, EV & Energy, Space, Gadgets, Cybersecurity.
2. Put negated or excluded topics (e.g. "no gadgets", "exclude crypto") in excluded_topics, NEVER in topics.
3. Extract explicit regions (e.g. India, US, Europe, Asia, Global) and companies/agencies (e.g. NASA, OpenAI, Google, SpaceX, Tesla, NVIDIA, Cloudflare, ISRO) if mentioned.
4. Map time_window to one of: 24h, 7d, 30d, all.
5. Map preferred_depth to one of: quick, balanced, deep.

Examples:
- "Show me Indian AI startups and funding news, but exclude gadgets." -> {"topics": ["AI", "Startups"], "excluded_topics": ["Gadgets"], "companies": [], "regions": ["India"], "time_window": "7d", "preferred_depth": "balanced"}
- "Show me NASA space stories" -> {"topics": ["Space"], "excluded_topics": [], "companies": ["NASA"], "regions": [], "time_window": "7d", "preferred_depth": "balanced"}
"""


def _match_topics(text: str) -> list[str]:
    lowered = text.lower()
    matched: list[str] = []
    for canonical, keywords in _TOPIC_SYNONYMS.items():
        for kw in keywords:
            if re.search(rf"\b{re.escape(kw)}\b", lowered):
                matched.append(canonical)
                break
    return matched


def interpret_prompt_deterministic(prompt: str) -> PromptFilterSchema:
    """Parse natural-language prompt into validated PromptFilterSchema deterministically."""
    cleaned = prompt.strip()
    excluded_topics: list[str] = []
    positive_text = cleaned

    for match in _NEGATION_CLAUSE_RE.finditer(cleaned):
        neg_segment = match.group(1)
        for topic in _match_topics(neg_segment):
            if topic not in excluded_topics:
                excluded_topics.append(topic)
        positive_text = positive_text.replace(match.group(0), " ")

    topics = [t for t in _match_topics(positive_text) if t not in excluded_topics]

    lowered = cleaned.lower()
    regions: list[str] = []
    for region, keywords in _REGION_SYNONYMS.items():
        if any(re.search(rf"\b{re.escape(kw)}\b", lowered) for kw in keywords):
            regions.append(region)

    companies = [
        comp
        for comp in _KNOWN_COMPANIES
        if re.search(rf"\b{re.escape(comp.lower())}\b", lowered)
    ]

    time_window = "7d"
    if any(tok in lowered for tok in ("24h", "24 hours", "today", "past day", "breaking")):
        time_window = "24h"
    elif any(tok in lowered for tok in ("30d", "30 days", "this month", "past month")):
        time_window = "30d"
    elif any(tok in lowered for tok in ("all time", "anytime")):
        time_window = "all"

    preferred_depth = "balanced"
    if any(tok in lowered for tok in ("quick", "brief", "short", "summary")):
        preferred_depth = "quick"
    elif any(tok in lowered for tok in ("deep", "in-depth", "detailed", "analysis")):
        preferred_depth = "deep"

    return PromptFilterSchema(
        topics=topics,
        excluded_topics=excluded_topics,
        companies=companies,
        regions=regions,
        time_window=time_window,  # type: ignore[arg-type]
        preferred_depth=preferred_depth,  # type: ignore[arg-type]
    )


def _merge_unique(primary: list[str], secondary: list[str]) -> list[str]:
    seen = {item.lower() for item in primary}
    merged = list(primary)
    for item in secondary:
        if item.lower() not in seen:
            merged.append(item)
            seen.add(item.lower())
    return merged


def interpret_prompt(
    prompt: str,
    adapter: LLMAdapter | None = None,
) -> tuple[PromptFilterSchema, bool]:
    """Interpret natural-language feed prompt using LLM when configured, else deterministic parser."""
    det = interpret_prompt_deterministic(prompt)
    if adapter is not None and not isinstance(adapter, DeterministicFallbackAdapter):
        try:
            wrapped = wrap_untrusted_content("user_feed_prompt", prompt)
            parsed = adapter.generate_structured(
                system_prompt=INTERPRETER_SYSTEM_PROMPT,
                user_prompt=wrapped,
                response_model=PromptFilterSchema,
                temperature=0.1,
            )
            merged_excluded = _merge_unique(parsed.excluded_topics, det.excluded_topics)
            excluded_lower = {t.lower() for t in merged_excluded}
            merged_topics = [
                t
                for t in _merge_unique(parsed.topics, det.topics)
                if t.lower() not in excluded_lower
            ]
            merged_companies = _merge_unique(parsed.companies, det.companies)
            merged_regions = _merge_unique(parsed.regions, det.regions)
            return (
                parsed.model_copy(
                    update={
                        "topics": merged_topics,
                        "excluded_topics": merged_excluded,
                        "companies": merged_companies,
                        "regions": merged_regions,
                    }
                ),
                True,
            )
        except LLMError:
            pass

    return det, False
