from fastapi import APIRouter

from app.db import engine

router = APIRouter(tags=["system"])

VERSION = "0.2.0"


@router.get("/health")
async def health():
    return {"status": "ok"}


@router.get("/ready")
async def ready():
    try:
        async with engine.connect():
            db_ok = True
    except Exception:
        db_ok = False
    return {"status": "ready" if db_ok else "degraded", "database": db_ok}


@router.get("/version")
async def version():
    return {"version": VERSION}
