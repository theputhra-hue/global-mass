"""Count articles and unordered pairs separately in an immutable published map."""
from collections import Counter
from collections.abc import Iterable
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.publication import (
    PublishedArticleRow,
    PublishedCityNetworkRow,
    PublishedCityRoadRow,
)


class IncompleteNetwork(Exception):
    """Do not represent a partial or inconsistent release as a finding."""


def _utc(value: datetime) -> datetime:
    # SQLite rehearsals return naive UTC, PostgreSQL returns aware timestamps.
    return value.astimezone(UTC) if value.tzinfo else value.replace(tzinfo=UTC)


def summarize(
    network: dict[str, Any],
    articles: Iterable[tuple[str, str, datetime | None, str | None]],
    roads: Iterable[list[Any]],
) -> dict[str, Any]:
    ids = network["article_ids"]
    if network["method"] != "mutual-cosine-city-v1" or len(set(ids)) != len(ids):
        raise IncompleteNetwork
    rows = {key: (domain.strip().lower().rstrip("."), date, basis)
            for key, domain, date, basis in articles}
    if set(rows) != set(ids):
        raise IncompleteNetwork

    inputs: Counter[str] = Counter()
    domains: set[str] = set()
    months: Counter[str] = Counter()
    usable = set()
    for i, key in enumerate(ids):
        domain, date, basis = rows[key]
        if basis in ("unsupported_language", "unavailable"):
            continue
        if basis not in ("stored_text", "title_only") or not domain:
            raise IncompleteNetwork
        usable.add(i)
        inputs[basis] += 1
        domains.add(domain)
        if date:
            months[_utc(date).strftime("%Y-%m")] += 1

    matched: set[int] = set()
    cross_site: set[int] = set()
    pairs = cross_pairs = timed_pairs = within_day = 0
    # The publication schema requires strictly sorted, unique undirected pairs.
    previous = (-1, -1)
    for a, b, score in roads:
        if (a >= b or (a, b) <= previous or a not in usable or b not in usable
                or not network["min_similarity"] <= score <= 1):
            raise IncompleteNetwork
        previous = (a, b)
        pairs += 1
        matched.update((a, b))
        site_a, time_a, _ = rows[ids[a]]
        site_b, time_b, _ = rows[ids[b]]
        if site_a == site_b:
            continue
        cross_pairs += 1
        cross_site.update((a, b))
        if time_a and time_b:
            timed_pairs += 1
            if abs(_utc(time_a) - _utc(time_b)) <= timedelta(days=1):
                within_day += 1

    if pairs != network["total_roads"]:
        raise IncompleteNetwork
    peak = max(months, key=lambda month: months[month], default=None)
    return {
        "total": len(ids), "analyzed": len(usable), "domains": len(domains),
        "title_only": inputs["title_only"], "stored_text": inputs["stored_text"],
        "cross_site": len(cross_site), "same_site_only": len(matched - cross_site),
        "unmatched": len(usable - matched),
        "pairs": pairs, "cross_pairs": cross_pairs, "timed_pairs": timed_pairs,
        "within_day": within_day, "peak_month": peak,
        "peak_articles": months[peak] if peak else 0,
        "neighbor_k": network["neighbor_k"], "min_similarity": network["min_similarity"],
        "completed_at": network["completed_at"],
    }


async def published_findings(db: AsyncSession, release: UUID) -> dict[str, Any] | None:
    network = await db.get(PublishedCityNetworkRow, release)
    if network is None:
        return None  # Older releases had no article similarity analysis.
    article = PublishedArticleRow
    rows = await db.execute(select(
        article.id, article.domain, article.published_at,
        article.payload["article_map"]["basis"].as_string(),
    ).where(article.run_id == release))
    road = PublishedCityRoadRow
    roads: Iterable[list[Any]] = await db.scalars(select(road.payload).where(
        road.run_id == release,
    ).order_by(road.ordinal))
    return summarize(
        network.payload,
        ((str(key), domain, date, basis) for key, domain, date, basis in rows),
        roads,
    )
