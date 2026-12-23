from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.deps import require_data_access
from app.api.v1 import (
    account_access,
    alerts,
    article_insights,
    auth,
    casebook,
    collection,
    corpus,
    dashboard,
    developer,
    eval,
    evolution,
    graph,
    health,
    lineage,
    nlp,
    operations,
    preprocessing,
    project,
    public_preview,
    publication_export,
    publications,
    verdicts,
)
from app.core.config import get_settings
from app.core.observability import install_request_context
from app.core.ops_security import install_rate_limiter, install_security_headers
from app.db.postgres import engine
from app.runtime import scheduler
from app.services.collection.seeding import seed_sources
from app.services.pipeline.jobs import JobLeaseLost


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Models are lazy-loaded when needed (to avoid OOM on limited memory)
    # Startup
    settings = get_settings()

    # Auto-enable pgvector extension (idempotent)
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))

    await seed_sources()
    if settings.ENABLE_SCHEDULER:
        scheduler.start_scheduler()
    yield
    # Shutdown
    if settings.ENABLE_SCHEDULER:
        scheduler.stop_scheduler()

def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="GMEE API", version="0.1.0", lifespan=lifespan)

    install_rate_limiter(app)
    # Starlette wraps later-installed middleware around earlier middleware.
    # Security and CORS headers must also cover rate-limit 429/503 responses.
    install_security_headers(app)
    install_request_context(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(JobLeaseLost)
    async def job_lease_lost(request: Request, exc: JobLeaseLost) -> JSONResponse:
        return JSONResponse(status_code=503, content={"detail": str(exc)})

    api_router = APIRouter(dependencies=[Depends(require_data_access)])
    public_router = APIRouter()

    @public_router.get("/capabilities", tags=["Runtime"])
    async def capabilities() -> dict[str, object]:
        return {"mode": "local", "live_ai": True, "pipeline": settings.DEVELOPER_PIPELINE_ENABLED,
                "publication_enabled": settings.PUBLICATION_ACTIVATION_ENABLED}

    public_router.include_router(health.router, prefix="/health", tags=["health"])
    api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
    public_router.include_router(auth.router, prefix="/auth", tags=["auth"])
    api_router.include_router(collection.router, prefix="/collection", tags=["Collection"])
    api_router.include_router(preprocessing.router, prefix="/preprocessing", tags=["Preprocessing"])
    api_router.include_router(nlp.router, prefix="/nlp", tags=["NLP"])
    api_router.include_router(operations.router, prefix="/operations", tags=["Operations"])
    api_router.include_router(evolution.router, prefix="/evolution", tags=["Evolution"])
    api_router.include_router(corpus.router, prefix="/corpus", tags=["Corpus"])
    api_router.include_router(article_insights.router, prefix="/corpus", tags=["Article investigations"])
    api_router.include_router(verdicts.router, prefix="/verdicts", tags=["Verdicts"])
    from app.api.v1 import article_map
    api_router.include_router(article_map.router, prefix="/graph", tags=["Article map"])
    api_router.include_router(graph.router, prefix="/graph", tags=["Graph"])
    api_router.include_router(lineage.router, prefix="/graph", tags=["Graph"])
    api_router.include_router(alerts.router, prefix="/alerts", tags=["Alerts"])
    api_router.include_router(casebook.router, prefix="/casebook", tags=["Casebook"])
    public_router.include_router(project.router, prefix="/project", tags=["Project"])
    public_router.include_router(public_preview.router, prefix="/preview", tags=["Public preview"])
    api_router.include_router(eval.router, prefix="/eval", tags=["Evaluation"])
    api_router.include_router(publications.router, prefix="/publications", tags=["Developer uploads"])
    api_router.include_router(publication_export.router, prefix="/developer", tags=["Local publication export"])
    api_router.include_router(developer.router, prefix="/developer", tags=["Developer console"])
    api_router.include_router(account_access.router, prefix="/developer", tags=["Visitor requests"])

    app.include_router(public_router, prefix="/api/v1")
    app.include_router(api_router, prefix="/api/v1")

    return app

app = create_app()
