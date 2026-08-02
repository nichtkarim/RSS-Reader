from contextlib import asynccontextmanager
import asyncio

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db import Base, SessionLocal, engine
from app.errors import register_error_handlers
from app import models  # noqa: F401 – Modelle registrieren
from app.routers import auth, feeds, items, organize, providers, system
from app.services.scheduler import scheduler_loop


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    stop_event = asyncio.Event()
    scheduler_task = asyncio.create_task(scheduler_loop(SessionLocal, stop=stop_event))
    try:
        yield
    finally:
        stop_event.set()
        await scheduler_task


app = FastAPI(
    title="RSS Reader API",
    version="0.2.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_error_handlers(app)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(feeds.router, prefix="/api/v1")
app.include_router(items.router, prefix="/api/v1")
app.include_router(organize.router, prefix="/api/v1")
app.include_router(providers.router, prefix="/api/v1")
app.include_router(system.router, prefix="/api/v1")
