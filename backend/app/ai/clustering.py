from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import hashlib
import math
import re
import psycopg

from app.ai.llm_adapter import EMBEDDING_DIMENSIONS, LLMAdapter

_STOPWORDS = frozenset(
    {
        "the", "and", "for", "with", "that", "this", "from", "into", "over",
        "about", "after", "new", "how", "why", "its", "are", "was", "will",
    }
)
_WORD_RE = re.compile(r"[a-z0-9]{3,}")

TOPIC_KEYWORDS: dict[str, tuple[str, ...]] = {
    "AI": ("ai", "llm", "model", "neural", "agent", "gemini", "openai", "transformer", "inference"),
    "Startups": ("startup", "funding", "seed", "series", "venture", "founder"),
    "EV & Energy": ("battery", "ev", "electric", "grid", "solar", "energy", "charging"),
    "Space": ("space", "nasa", "orbit", "satellite", "launch", "rocket", "artemis"),
    "Gadgets": ("phone", "wearable", "headset", "xr", "device", "laptop"),
    "Cybersecurity": ("security", "vulnerability", "zero-day", "encryption", "tls", "breach", "cloudflare"),
}


@dataclass
class ClusteringReport:
    """Summary of an embedding and event-clustering pass."""

    items_embedded: int = 0
    items_clustered: int = 0
    clusters_created: int = 0
    clusters_updated: int = 0


def format_vector_literal(vec: list[float]) -> str:
    """Serialize a float vector into PostgreSQL pgvector literal syntax."""
    return "[" + ",".join(f"{v:.6f}" for v in vec) + "]"


def parse_vector_literal(raw: object) -> list[float]:
    """Parse a pgvector column returned as text or sequence into list[float]."""
    if isinstance(raw, (list, tuple)):
        return [float(x) for x in raw]
    text = str(raw).strip()
    if text.startswith("[") and text.endswith("]"):
        text = text[1:-1]
    if not text:
        return []
    return [float(part) for part in text.split(",")]


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """Compute cosine similarity between two equal-length vectors."""
    if not vec_a or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a <= 1e-12 or norm_b <= 1e-12:
        return 0.0
    return dot / (norm_a * norm_b)


def _l2_normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vec))
    if norm <= 1e-12:
        return vec
    return [v / norm for v in vec]


def infer_topic_tags(text: str) -> list[str]:
    """Deterministically infer high-level topic tags from headline and excerpt."""
    lowered = text.lower()
    tokens = set(_WORD_RE.findall(lowered))
    matched: list[str] = []
    for topic, keywords in TOPIC_KEYWORDS.items():
        if any((kw in tokens) if " " not in kw else (kw in lowered) for kw in keywords):
            matched.append(topic)
    return matched or ["AI"]


def _title_jaccard(title_a: str, title_b: str) -> float:
    words_a = {w for w in _WORD_RE.findall(title_a.lower()) if w not in _STOPWORDS}
    words_b = {w for w in _WORD_RE.findall(title_b.lower()) if w not in _STOPWORDS}
    if not words_a or not words_b:
        return 0.0
    return len(words_a & words_b) / len(words_a | words_b)


def _make_cluster_slug(title: str, item_id: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:48] or "event"
    suffix = hashlib.sha1(item_id.encode("utf-8")).hexdigest()[:8]
    return f"{base}-{suffix}"


def cluster_score(
    item_vec: list[float],
    item_title: str,
    cluster_vec: list[float],
    cluster_title: str,
) -> float:
    """Combine embedding cosine similarity with headline lexical overlap."""
    cos = cosine_similarity(item_vec, cluster_vec)
    jac = _title_jaccard(item_title, cluster_title)
    return min(1.0, 0.8 * cos + 0.2 * jac)


def embed_unembedded_raw_items(
    conn: psycopg.Connection,
    adapter: LLMAdapter,
    *,
    limit: int = 100,
) -> int:
    """Compute and store embeddings for raw_items where embedding IS NULL."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id::text, title, permitted_excerpt
            FROM public.raw_items
            WHERE embedding IS NULL
            ORDER BY published_at DESC
            LIMIT %s;
            """,
            (limit,),
        )
        rows = cur.fetchall()

    if not rows:
        return 0

    texts = [f"{title}\n{excerpt}".strip() for _, title, excerpt in rows]
    embeddings = adapter.embed_texts(texts, dimensions=EMBEDDING_DIMENSIONS)

    with conn.transaction():
        with conn.cursor() as cur:
            for (item_id, _, _), vec in zip(rows, embeddings):
                cur.execute(
                    "UPDATE public.raw_items SET embedding = %s::vector WHERE id = %s::uuid;",
                    (format_vector_literal(vec), item_id),
                )

    return len(rows)


def cluster_raw_items(
    conn: psycopg.Connection,
    *,
    similarity_threshold: float = 0.45,
    time_window_hours: int = 72,
    limit: int = 200,
) -> ClusteringReport:
    """Group unclustered embedded raw_items into semantic event_clusters."""
    report = ClusteringReport()
    cutoff = datetime.now(timezone.utc) - timedelta(hours=time_window_hours)

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT r.id::text, r.title, r.permitted_excerpt, r.published_at, r.embedding::text
            FROM public.raw_items r
            LEFT JOIN public.event_cluster_items eci ON eci.raw_item_id = r.id
            WHERE eci.raw_item_id IS NULL
              AND r.embedding IS NOT NULL
            ORDER BY r.published_at ASC
            LIMIT %s;
            """,
            (limit,),
        )
        pending_items = cur.fetchall()

        if not pending_items:
            return report

        cur.execute(
            """
            SELECT id::text, canonical_title, topic_tags, centroid_embedding::text,
                   first_seen_at, last_updated_at, item_count
            FROM public.event_clusters
            WHERE last_updated_at >= %s
              AND centroid_embedding IS NOT NULL
            ORDER BY last_updated_at DESC;
            """,
            (cutoff,),
        )
        active_clusters = [
            {
                "id": str(r[0]),
                "canonical_title": str(r[1]),
                "topic_tags": list(r[2] or []),
                "centroid": parse_vector_literal(r[3]),
                "first_seen_at": r[4],
                "last_updated_at": r[5],
                "item_count": int(r[6]),
            }
            for r in cur.fetchall()
        ]

    with conn.transaction():
        with conn.cursor() as cur:
            for item_id, title, excerpt, published_at, raw_emb in pending_items:
                item_vec = parse_vector_literal(raw_emb)
                item_tags = infer_topic_tags(f"{title} {excerpt}")

                best_cluster: dict[str, object] | None = None
                best_score = -1.0

                for cluster in active_clusters:
                    score = cluster_score(
                        item_vec,
                        title,
                        cluster["centroid"],  # type: ignore[arg-type]
                        cluster["canonical_title"],  # type: ignore[arg-type]
                    )
                    if score >= similarity_threshold and score > best_score:
                        best_score = score
                        best_cluster = cluster

                if best_cluster is not None:
                    cluster_id = str(best_cluster["id"])
                    old_count = int(best_cluster["item_count"])  # type: ignore[arg-type]
                    old_centroid: list[float] = best_cluster["centroid"]  # type: ignore[assignment]
                    new_count = old_count + 1
                    new_centroid = _l2_normalize(
                        [
                            (old_val * old_count + new_val) / new_count
                            for old_val, new_val in zip(old_centroid, item_vec)
                        ]
                    )
                    merged_tags = sorted(set(best_cluster["topic_tags"]) | set(item_tags))  # type: ignore[arg-type]
                    last_updated = max(best_cluster["last_updated_at"], published_at)  # type: ignore[type-var]

                    cur.execute(
                        """
                        INSERT INTO public.event_cluster_items (cluster_id, raw_item_id, similarity_score)
                        VALUES (%s::uuid, %s::uuid, %s)
                        ON CONFLICT (cluster_id, raw_item_id) DO NOTHING;
                        """,
                        (cluster_id, item_id, round(best_score, 3)),
                    )
                    cur.execute(
                        """
                        UPDATE public.event_clusters
                        SET centroid_embedding = %s::vector,
                            topic_tags = %s,
                            last_updated_at = %s,
                            item_count = %s
                        WHERE id = %s::uuid;
                        """,
                        (format_vector_literal(new_centroid), merged_tags, last_updated, new_count, cluster_id),
                    )
                    best_cluster["centroid"] = new_centroid
                    best_cluster["topic_tags"] = merged_tags
                    best_cluster["last_updated_at"] = last_updated
                    best_cluster["item_count"] = new_count
                    report.clusters_updated += 1
                    report.items_clustered += 1
                else:
                    slug = _make_cluster_slug(title, str(item_id))
                    cur.execute(
                        """
                        INSERT INTO public.event_clusters (
                          slug, canonical_title, topic_tags, centroid_embedding,
                          first_seen_at, last_updated_at, item_count
                        )
                        VALUES (%s, %s, %s, %s::vector, %s, %s, 1)
                        RETURNING id::text;
                        """,
                        (
                            slug,
                            title,
                            item_tags,
                            format_vector_literal(item_vec),
                            published_at,
                            published_at,
                        ),
                    )
                    new_cluster_id = str(cur.fetchone()[0])  # type: ignore[index]
                    cur.execute(
                        """
                        INSERT INTO public.event_cluster_items (cluster_id, raw_item_id, similarity_score)
                        VALUES (%s::uuid, %s::uuid, 1.000)
                        ON CONFLICT (cluster_id, raw_item_id) DO NOTHING;
                        """,
                        (new_cluster_id, item_id),
                    )
                    active_clusters.append(
                        {
                            "id": new_cluster_id,
                            "canonical_title": title,
                            "topic_tags": item_tags,
                            "centroid": item_vec,
                            "first_seen_at": published_at,
                            "last_updated_at": published_at,
                            "item_count": 1,
                        }
                    )
                    report.clusters_created += 1
                    report.items_clustered += 1

    return report


def run_embedding_and_clustering(
    conn: psycopg.Connection,
    adapter: LLMAdapter,
    *,
    embed_limit: int = 200,
    cluster_limit: int = 200,
    similarity_threshold: float = 0.45,
) -> ClusteringReport:
    """Embed any unembedded raw_items and cluster them into event_clusters."""
    embedded = embed_unembedded_raw_items(conn, adapter, limit=embed_limit)
    report = cluster_raw_items(
        conn,
        similarity_threshold=similarity_threshold,
        limit=cluster_limit,
    )
    report.items_embedded = embedded
    return report
