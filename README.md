# RSS Reader

Zentraler Content-Hub für RSS 2.0, RSS 1.0/RDF, Atom, JSON Feed, YouTube-Kanäle/-Playlists und Podcasts.

## Struktur

- `frontend/` – Next.js 14 (App Router, TypeScript, Tailwind, shadcn/ui-Stil, TanStack Query, Zustand)
- `backend/` – FastAPI (Python 3.12, SQLAlchemy 2, httpx, feedparser, Argon2id, JWT)

## Schnellstart (lokal)

**Ein-Kommando-Start (empfohlen):**
```bash
chmod +x dev
./dev
# optional: ./dev --force   # beendet Prozesse auf 8000/3000
# optional: ./dev --detach  # startet im Hintergrund
# optional: ./dev --stop    # stoppt Hintergrund-Prozesse
```

**macOS Doppelklick-Start:**
- Starte [Start-RSS-Reader.command](Start-RSS-Reader.command) per Doppelklick.
- Stoppen per Doppelklick auf [Stop-RSS-Reader.command](Stop-RSS-Reader.command).

**Backend:**
```bash
cd backend
cp .env.example .env
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --port 8000
# API-Docs: http://localhost:8000/docs
```

**Frontend:**
```bash
cd frontend
cp .env.example .env.local   # NEXT_PUBLIC_MOCK_API auf false setzen/entfernen
npm install && npm run dev   # http://localhost:3000
```

**Docker (alles zusammen):**
```bash
docker compose up --build
```

## Funktionsumfang (aktiv, ohne Mocks)

- Registrierung/Login (Argon2id + JWT), geschützte App-Routen
- RSS-/Atom-/JSON-Feeds hinzufügen – Artikel werden sofort echt abgerufen
- Feed-Discovery für Website-URLs
- YouTube: @Handle, Kanal-ID, Playlist-URL/-ID, RSS-URL → öffentliche YouTube-RSS-Feeds; Videos mit Thumbnail und Privacy-Enhanced-Embed
- Podcasts/Audiodateien mit Enclosure-Erkennung und Player
- Gelesen/Gespeichert/Archiviert, Suche, Filter, Sortierung, Bulk-Aktionen
- Ordner und Tags verwalten
- SSRF-Schutz (private/reservierte Netze geblockt, DNS-Auflösung geprüft), Conditional Requests (ETag/Last-Modified), HTML-Sanitizing, Tracking-Parameter-Entfernung, Deduplizierung

## Tests

```bash
cd backend && .venv/bin/python -m pytest        # 16 Tests
cd frontend && npm test                          # 23 Tests
```

## Hinweise

- Standard-DB: SQLite (Datei). Für PostgreSQL `DATABASE_URL` entsprechend `.env.example` setzen.
- `YOUTUBE_API_KEY` (optional) verbessert die @Handle-Auflösung über die Data API; ohne Key wird die öffentliche Kanalseite genutzt.
- Instagram bleibt hinter `INSTAGRAM_ENABLED` deaktiviert (offizielle Meta-API/OAuth erforderlich).
