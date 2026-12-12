from dataclasses import dataclass


@dataclass(frozen=True)
class PermittedSourceSpec:
    """Definition of an approved public RSS, official blog, or research feed."""

    name: str
    domain: str
    feed_url: str
    source_type: str
    license_terms: str
    quality_score: float


PERMITTED_SOURCES: tuple[PermittedSourceSpec, ...] = (
    PermittedSourceSpec(
        name="OpenAI News",
        domain="openai.com",
        feed_url="https://openai.com/news/rss.xml",
        source_type="official_blog",
        license_terms="Official company RSS feed; summarize facts and link back to source.",
        quality_score=0.90,
    ),
    PermittedSourceSpec(
        name="Google AI Blog",
        domain="blog.google",
        feed_url="https://blog.google/technology/ai/rss/",
        source_type="official_blog",
        license_terms="Official company RSS feed; summarize facts and link back to source.",
        quality_score=0.90,
    ),
    PermittedSourceSpec(
        name="Hugging Face Blog",
        domain="huggingface.co",
        feed_url="https://huggingface.co/blog/feed.xml",
        source_type="official_blog",
        license_terms="Official technical RSS feed; attribute and link to original post.",
        quality_score=0.88,
    ),
    PermittedSourceSpec(
        name="Engineering at Meta",
        domain="engineering.fb.com",
        feed_url="https://engineering.fb.com/feed/",
        source_type="official_blog",
        license_terms="Official engineering RSS feed; summarize facts and link to source.",
        quality_score=0.88,
    ),
    PermittedSourceSpec(
        name="The Cloudflare Blog",
        domain="blog.cloudflare.com",
        feed_url="https://blog.cloudflare.com/rss/",
        source_type="official_blog",
        license_terms="Official engineering RSS feed; summarize facts and link to source.",
        quality_score=0.90,
    ),
    PermittedSourceSpec(
        name="GitHub Engineering",
        domain="github.blog",
        feed_url="https://github.blog/engineering/feed/",
        source_type="official_blog",
        license_terms="Official engineering RSS feed; summarize facts and link to source.",
        quality_score=0.88,
    ),
    PermittedSourceSpec(
        name="AWS News Blog",
        domain="aws.amazon.com",
        feed_url="https://aws.amazon.com/blogs/aws/feed/",
        source_type="official_blog",
        license_terms="Official cloud announcement RSS feed; summarize and link to source.",
        quality_score=0.87,
    ),
    PermittedSourceSpec(
        name="NASA News Releases",
        domain="www.nasa.gov",
        feed_url="https://www.nasa.gov/news-release/feed/",
        source_type="research_announcement",
        license_terms="Public US government research release RSS; link and attribute NASA.",
        quality_score=0.92,
    ),
    PermittedSourceSpec(
        name="arXiv cs.AI",
        domain="arxiv.org",
        feed_url="https://rss.arxiv.org/rss/cs.AI",
        source_type="research_announcement",
        license_terms="Public arXiv RSS feed (title/abstract metadata); link back to arXiv abstract.",
        quality_score=0.90,
    ),
    PermittedSourceSpec(
        name="Ars Technica — Technology Lab",
        domain="arstechnica.com",
        feed_url="https://feeds.arstechnica.com/arstechnica/technology-lab",
        source_type="rss",
        license_terms="Public RSS headline/excerpt index only; never scrape full article bodies.",
        quality_score=0.85,
    ),
)
