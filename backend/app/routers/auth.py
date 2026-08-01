"""Kontenlose Authentifizierung über kryptographische Zugangsschlüssel."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import User
from app.schemas import KeyLoginIn, ProfileBackupIn, TokenOut, UserOut
from app.services.auth import (
    create_access_token, fingerprint_key, generate_access_key,
    get_current_user, public_key_from_access_key,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=201)
async def register(db: AsyncSession = Depends(get_db)):
    """Erzeugt ein neues Profil und gibt den Zugangsschlüssel genau einmal zurück."""
    access_key = generate_access_key()
    user = User(
        key_fingerprint=fingerprint_key(access_key),
        public_key=public_key_from_access_key(access_key),
    )
    db.add(user)
    await db.commit()
    return {
        "access_key": access_key,
        "public_key": user.public_key,
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "notice": "Schlüssel sicher aufbewahren – nur einmal sichtbar, serverseitig nicht wiederherstellbar.",
    }


@router.post("/login", response_model=TokenOut)
async def login(body: KeyLoginIn, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(User).where(User.key_fingerprint == fingerprint_key(body.access_key.strip()))
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(401, "Zugangsschlüssel unbekannt.")
    return TokenOut(access_token=create_access_token(user.id))


@router.post("/logout", status_code=204)
async def logout():
    return None


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)):
    return user


@router.get("/backup")
async def get_backup(user: User = Depends(get_current_user)):
    return {"encrypted_profile": user.encrypted_profile}


@router.put("/backup", status_code=204)
async def put_backup(body: ProfileBackupIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Speichert ein clientseitig erzeugtes, verschlüsseltes Profil-Backup.
    Der Server kann den Inhalt nicht lesen (Zero-Knowledge)."""
    user.encrypted_profile = body.encrypted_profile
    await db.commit()
