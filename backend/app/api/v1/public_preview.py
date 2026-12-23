"""Read-only projection of a fixed slice of the active published archive."""
from collections.abc import Sequence
from typing import Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db_session
from app.models.publication import (
    PublicationHead,
    PublishedArticleMapRow,
    PublishedArticleRow,
    PublishedCityNetworkRow,
    PublishedCityRoadRow,
)

router = APIRouter()
PREVIEW_PERCENT = 10


@router.get("/collection")
async def collection_preview(
    response: Response, db: AsyncSession = Depends(get_db_session)
) -> dict[str, object]:
    # Always use the active release. Search and browsing operate on this same slice.
    response.headers["Cache-Control"] = "no-store"
    release = await db.scalar(select(PublicationHead.run_id).where(PublicationHead.id == 1))
    if release is None:
        return {"release": None, "total": 0, "items": [], "topics": [], "links": []}

    article = PublishedArticleRow
    scope = article.run_id == release
    total = await db.scalar(select(func.count()).select_from(article).where(scope)) or 0
    rows = (await db.execute(
        select(article.id, article.title, article.domain, article.published_at,
               article.payload["source_name"].as_string().label("publisher"),
               article.payload["url"].as_string().label("url"),
               article.payload["article_map"].label("assignment"))
        .where(scope).order_by(article.id).limit(total * PREVIEW_PERCENT // 100)
    )).all()

    items = []
    topic_ids = set()
    projected = set()
    for row in rows:
        assignment = row.assignment or {}
        article_id = str(row.id)
        topic = assignment.get("topic_id")
        x, y = assignment.get("x"), assignment.get("y")
        if x is not None and y is not None:
            projected.add(article_id)
            if topic is not None:
                topic_ids.add(topic)
        items.append({
            "id": article_id, "title": row.title, "domain": row.domain,
            "published_at": row.published_at, "publisher": row.publisher,
            "url": row.url, "topic_id": topic, "x": x, "y": y,
        })

    topics = []
    links = []
    if projected:
        summary = await db.scalar(select(PublishedArticleMapRow.payload["topics"])
                                  .where(PublishedArticleMapRow.run_id == release))
        topics = [{"id": topic["id"], "label": topic["label"]}
                  for topic in (summary or []) if topic["id"] in topic_ids]
        ids = await db.scalar(select(PublishedCityNetworkRow.payload["article_ids"])
                              .where(PublishedCityNetworkRow.run_id == release))
        indices = {index: article_id for index, article_id in enumerate(ids or [])
                   if article_id in projected}
        if indices:
            road = PublishedCityRoadRow
            roads: Sequence[list[Any]] = (await db.scalars(select(road.payload).where(
                road.run_id == release,
                road.payload[0].as_integer().in_(indices),
                road.payload[1].as_integer().in_(indices),
            ).order_by(road.ordinal))).all()
            links = [{"a": indices[a], "b": indices[b], "score": score}
                     for a, b, score in roads]

    return {"release": str(release), "total": total,
            "items": items, "topics": topics, "links": links}
