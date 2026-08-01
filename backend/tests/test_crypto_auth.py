import base64

import pytest

from app.services.auth import (
    decrypt_profile, encrypt_profile, fingerprint_key, generate_access_key,
    public_key_from_access_key, KEY_PREFIX,
)


def test_key_format():
    key = generate_access_key()
    assert key.startswith(KEY_PREFIX)
    raw = base64.urlsafe_b64decode(key[len(KEY_PREFIX):] + "==")
    assert len(raw) == 32  # 256 Bit Entropie


def test_keys_are_unique():
    assert generate_access_key() != generate_access_key()


def test_fingerprint_stable_and_irreversible():
    key = generate_access_key()
    fp1 = fingerprint_key(key)
    fp2 = fingerprint_key(key)
    assert fp1 == fp2
    assert key not in fp1
    other = fingerprint_key(generate_access_key())
    assert fp1 != other


def test_public_key_deterministic():
    key = generate_access_key()
    assert public_key_from_access_key(key) == public_key_from_access_key(key)
    assert public_key_from_access_key(key) != public_key_from_access_key(generate_access_key())


def test_profile_encryption_roundtrip():
    key = generate_access_key()
    payload = b'{"feeds": ["https://example.com/feed"], "settings": {"theme": "dark"}}'
    blob = encrypt_profile(key, payload)
    assert payload.decode() not in blob
    assert decrypt_profile(key, blob) == payload


def test_profile_decryption_fails_with_wrong_key():
    blob = encrypt_profile(generate_access_key(), b"geheim")
    with pytest.raises(Exception):
        decrypt_profile(generate_access_key(), blob)
