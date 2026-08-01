"""Authentifizierung: kontenlose, kryptographische Zugangsschlüssel.

Privacy-Prinzip: Keine E-Mail, kein Passwort, kein Klartext-Profil.
- Zugangsschlüssel: 256 Bit Zufallsentropie, Format rrk_<base64url> (43 Zeichen).
- Server speichert nur einen HMAC-Hash (Pepper = SECRET_KEY) und kann Klartext-Keys
  weder einsehen noch wiederherstellen.
- Verschlüsseltes Profil-Backup: XChaCha20-Poly1305 mit Schlüsselableitung via
  Argon2id aus dem Zugangsschlüssel. Ohne Key ist das Backup nicht lesbar.
- API-Authentifizierung: kurzlebige JWTs, ausgestellt gegen Vorlage des Schlüssels.
"""
import base64
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from argon2.low_level import Type, hash_secret_raw
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from nacl.public import PrivateKey
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.models import User

bearer = HTTPBearer(auto_error=False)
ph = PasswordHasher()

ALGORITHM = "HS256"
KEY_PREFIX = "rrk_"


# ---------- Zugangsschlüssel ----------

def generate_access_key() -> str:
    """Erzeugt einen neuen Zugangsschlüssel (32 Bytes Entropie, base64url)."""
    return KEY_PREFIX + base64.urlsafe_b64encode(secrets.token_bytes(32)).decode().rstrip("=")


def fingerprint_key(access_key: str) -> str:
    """Serverseitiger Fingerabdruck (HMAC mit Server-Pepper). Kein Klartext speicherbar."""
    return hmac.new(settings.secret_key.encode(), access_key.encode(), hashlib.sha256).hexdigest()


def public_key_from_access_key(access_key: str) -> str:
    """Leitet deterministisch ein X25519-Public-Key-Paar aus dem Zugangsschlüssel ab."""
    raw = base64.urlsafe_b64decode(access_key[len(KEY_PREFIX):] + "==")
    seed = hashlib.blake2b(raw, digest_size=32, person=b"rssreader-id").digest()
    return base64.urlsafe_b64encode(bytes(PrivateKey(seed).public_key)).decode().rstrip("=")


# ---------- Verschlüsseltes Profil-Backup ----------

BACKUP_SALT = b"rssreader-bk-v1!"  # 16 Bytes, statisch (Schlüssel selbst ist das Geheimnis)


def _derive_backup_key(access_key: str) -> bytes:
    return hash_secret_raw(
        access_key.encode(), BACKUP_SALT,
        time_cost=3, memory_cost=65536, parallelism=2, hash_len=32, type=Type.ID,
    )


def encrypt_profile(access_key: str, payload: bytes) -> str:
    """XChaCha20-Poly1305, Schlüsselableitung via Argon2id aus dem Zugangsschlüssel."""
    from nacl.secret import SecretBox
    from nacl.utils import random as nacl_random

    nonce = nacl_random(SecretBox.NONCE_SIZE)
    box = SecretBox(_derive_backup_key(access_key))
    return base64.urlsafe_b64encode(nonce + box.encrypt(payload, nonce).ciphertext).decode()


def decrypt_profile(access_key: str, blob_b64: str) -> bytes:
    from nacl.secret import SecretBox

    raw = base64.urlsafe_b64decode(blob_b64.encode())
    nonce, ciphertext = raw[: SecretBox.NONCE_SIZE], raw[SecretBox.NONCE_SIZE :]
    return SecretBox(_derive_backup_key(access_key)).decrypt(ciphertext, nonce)


# ---------- JWT ----------

def create_access_token(user_id: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode({"sub": user_id, "exp": exp}, settings.secret_key, algorithm=ALGORITHM)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Nicht authentifiziert.")
    try:
        payload = jwt.decode(credentials.credentials, settings.secret_key, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
    except JWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Token ungültig oder abgelaufen.")
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Benutzer nicht gefunden.")
    return user
