"""Public release aggregates and a fixed, read-only article sample."""
import asyncio
from collections.abc import Sequence
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response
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
from app.services.publications.findings import IncompleteNetwork, published_findings

router = APIRouter()
PREVIEW_PERCENT = 10


@router.get("/results")
async def collection_results(
    request: Request, response: Response, db: AsyncSession = Depends(get_db_session),
) -> dict[str, Any]:
    """Only the active release, with no private article IDs, titles or passages."""
    response.headers["Cache-Control"] = "no-store"
    head = await db.get(PublicationHead, 1)
    if not head or head.run_id is None:
        return {"release": None, "published_at": None, "summary": None}
    # Immutable release rows allow a bounded, one-entry cache per worker. Check
    # the head every time, including after a rollback. Never cache a failure.
    state = request.app.state
    if not hasattr(state, "findings_lock"):
        state.findings_lock = asyncio.Lock()
    async with state.findings_lock:
        key = (head.run_id, head.revision)
        if getattr(state, "findings_key", None) != key:
            try:
                state.findings_summary = await published_findings(db, head.run_id)
            except IncompleteNetwork as exc:
                raise HTTPException(503, "The published network is incomplete.") from exc
            state.findings_key = key
        return {"release": str(head.run_id), "published_at": head.published_at,
                "summary": state.findings_summary}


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
