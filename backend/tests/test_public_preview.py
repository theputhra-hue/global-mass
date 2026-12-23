from uuid import UUID, uuid4

from httpx import ASGITransport, AsyncClient

from app.api.deps import get_db_session
from app.cloud import create_cloud_app
from app.models.publication import (
    PublicationHead,
    PublicationUpload,
    PublishedArticleMapRow,
    PublishedArticleRow,
    PublishedCityNetworkRow,
    PublishedCityRoadRow,
)


async def test_signed_out_preview_is_limited_to_active_release_and_induced_links(db_session):
    current, old = uuid4(), uuid4()
    article_ids = [UUID(f"abcdef00-0000-4000-8000-{i:012x}") for i in range(1, 26)]
    db_session.add_all([
        PublicationUpload(run_id=run, digest="a" * 64, uploaded_by=uuid4(), payload={})
        for run in (current, old)
    ])
    await db_session.flush()
    db_session.add(PublicationHead(id=1, run_id=current, revision=2))
    db_session.add_all([
        PublishedArticleRow(
            run_id=run, id=article_id, title=str(article_id), domain="example.org",
            payload={
                "source_name": "Example News",
                "url": f"https://example.org/{article_id}",
                "article_map": {
                    "topic_id": "topic-1" if index < 2 else "topic-2",
                    "x": index, "y": index, "duplicate_of": str(article_ids[-1]),
                },
                "private_field": "never expose",
            },
        )
        for run in (current, old)
        for index, article_id in enumerate(article_ids)
    ])
    db_session.add_all([
        PublishedArticleMapRow(run_id=current, payload={"topics": [
            {"id": "topic-1", "label": "Preview topic", "article_count": 2},
            {"id": "topic-2", "label": "Outside preview", "article_count": 23},
        ]}),
        PublishedCityNetworkRow(run_id=current, payload={
            "article_ids": [str(article_id) for article_id in article_ids],
        }),
        PublishedCityRoadRow(run_id=current, ordinal=0, payload=[0, 1, 0.9]),
        PublishedCityRoadRow(run_id=current, ordinal=1, payload=[1, 2, 0.8]),
        PublishedCityRoadRow(run_id=current, ordinal=2, payload=[2, 3, 0.7]),
    ])
    await db_session.commit()
    app = create_cloud_app()
    app.dependency_overrides[get_db_session] = lambda: db_session
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get(f"/api/v1/preview/collection?release={old}&limit=25&offset=2")
        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-store"
        data = response.json()
        assert data["release"] == str(current)
        assert data["total"] == 25
        assert [item["id"] for item in data["items"]] == [str(id_) for id_ in article_ids[:2]]
        assert set(data["items"][0]) == {
            "id", "title", "domain", "published_at", "publisher", "url", "topic_id", "x", "y",
        }
        assert data["topics"] == [{"id": "topic-1", "label": "Preview topic"}]
        assert data["links"] == [{"a": str(article_ids[0]), "b": str(article_ids[1]), "score": 0.9}]
        for path in ("/corpus/articles", "/graph/atlas", "/publications/status"):
            assert (await client.get("/api/v1" + path)).status_code == 401
        assert (await client.post("/api/v1/preview/collection")).status_code == 405


async def test_empty_preview(async_client):
    result = await async_client.get("/api/v1/preview/collection")
    assert result.status_code == 200
    assert result.json() == {
        "release": None, "total": 0, "items": [], "topics": [], "links": [],
    }
