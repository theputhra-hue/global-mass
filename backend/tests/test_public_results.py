from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.deps import get_db_session
from app.cloud import create_cloud_app
from app.models.publication import (
    PublicationHead,
    PublicationUpload,
    PublishedArticleRow,
    PublishedCityNetworkRow,
    PublishedCityRoadRow,
)
from app.services.publications.findings import IncompleteNetwork, summarize


def network(ids: list[str], total: int) -> dict[str, object]:
    return {"article_ids": ids, "total_roads": total, "neighbor_k": 10,
            "min_similarity": 0.55, "method": "mutual-cosine-city-v1",
            "completed_at": "2026-10-12T00:00:00Z"}


def test_count_each_article_once_even_when_it_matches_multiple_sites():
    t = datetime(2026, 1, 1, tzinfo=UTC)
    articles = [
        ("a", "A.org", t, "stored_text"),
        ("b", "a.org.", t, "title_only"),
        ("c", "b.org", t + timedelta(days=1), "title_only"),
        ("d", "c.org", t - timedelta(days=1, seconds=1), "title_only"),
        ("e", "b.org", None, "stored_text"),
        ("f", "a.org", t, "title_only"),
        ("g", "excluded.org", None, "unsupported_language"),
        ("h", "excluded.org", t, "unavailable"),
    ]
    pairs = [[0, 1, .91], [0, 2, .76], [0, 3, .82], [0, 4, .55]]
    result = summarize(network(list("abcdefgh"), 4), reversed(articles), pairs)
    assert result == {
        "total": 8, "analyzed": 6, "domains": 3, "title_only": 4, "stored_text": 2,
        "cross_site": 4, "same_site_only": 1, "unmatched": 1,
        "pairs": 4, "cross_pairs": 3, "timed_pairs": 2, "within_day": 1,
        "peak_month": "2026-01", "peak_articles": 4,
        "neighbor_k": 10, "min_similarity": .55,
        "completed_at": "2026-10-12T00:00:00Z",
    }


@pytest.mark.parametrize("roads", [
    [], [[0, 2, .65]], [[1, 1, .7]], [[0, 1, .3]], [[0, 1, .6], [0, 1, .6]],
])
def test_fail_closed_on_missing_invalid_or_duplicate_pairs(roads):
    with pytest.raises(IncompleteNetwork):
        summarize(network(["a", "b"], max(1, len(roads))),
                  [("a", "a.org", None, "title_only"), ("b", "b.org", None, "stored_text")],
                  roads)


async def test_no_results_without_active_release(async_client):
    result = await async_client.get("/api/v1/preview/results")
    assert result.json() == {"release": None, "published_at": None, "summary": None}


async def test_anonymous_results_do_not_expose_records_or_stale_releases(db_session):
    current, old = uuid4(), uuid4()
    ids = [uuid4(), uuid4()]
    db_session.add_all([PublicationUpload(
        run_id=run, digest="b" * 64, uploaded_by=uuid4(), payload={},
    ) for run in (current, old)])
    await db_session.flush()
    head = PublicationHead(id=1, run_id=current, revision=1)
    db_session.add(head)
    db_session.add_all([PublishedArticleRow(
        run_id=current, id=key, title="Private article", domain=f"{i}.private.org",
        payload={"article_map": {"basis": "title_only"}},
    ) for i, key in enumerate(ids)])
    db_session.add(PublishedCityNetworkRow(
        run_id=current, payload=network(list(map(str, ids)), 1),
    ))
    await db_session.commit()
    app = create_cloud_app()
    app.dependency_overrides[get_db_session] = lambda: db_session
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = "/api/v1/preview/results"
        assert (await client.get(path)).status_code == 503
        db_session.add(PublishedCityRoadRow(run_id=current, ordinal=0, payload=[0, 1, .9]))
        await db_session.commit()
        res = await client.get(f"{path}?release={old}")
        assert res.status_code == 200 and res.headers["cache-control"] == "no-store"
        assert res.json()["release"] == str(current)
        assert res.json()["summary"]["cross_site"] == 2
        assert "private" not in res.text.lower() and str(ids[0]) not in res.text
        assert (await client.get(path)).json() == res.json()
        head.revision, head.run_id = 2, old
        await db_session.commit()
        assert (await client.get(path)).json() == {
            "release": str(old), "published_at": None, "summary": None,
        }
