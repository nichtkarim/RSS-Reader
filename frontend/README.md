# RSS Reader – Frontend

Modernes, responsives Next.js-Frontend für den RSS Reader Content-Hub (RSS 2.0, RSS 1.0/RDF, Atom, JSON Feed, YouTube, Podcasts, erweiterbare Provider).

> **Hinweis:** Dieses Repository enthält aktuell **nur das Frontend**. Das Backend (FastAPI) folgt. Über `NEXT_PUBLIC_MOCK_API=true` ist die gesamte Oberfläche ohne Backend mit realistischen Demo-Daten nutzbar.

## Tech-Stack

- Next.js 14 (App Router) + TypeScript (strict)
- Tailwind CSS, shadcn/ui-Style-Komponenten, Lucide Icons
- TanStack Query (Server-State), Zustand (UI-State)
- React Hook Form + Zod (Formulare/Validierung)
- next-themes (Dark/Light Mode)
- Vitest + Testing Library

## Schnellstart

```bash
cp .env.example .env.local
npm install
npm run dev        # http://localhost:3000
```

Mock-Modus ist in `.env.example` bereits aktiviert – alle Seiten (Artikel, Reader, Feed-Discovery, YouTube-Dialog, Import/Export, Integrationen, Webhooks, API-Keys, Einstellungen, Status) sind sofort nutzbar.

## Docker

```bash
docker compose up --build frontend   # http://localhost:3000
```

## Skripte

| Befehl | Zweck |
|---|---|
| `npm run dev` | Dev-Server |
| `npm run build` | Produktionsbuild |
| `npm run test` | Vitest-Unit-Tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript-Prüfung |

## Struktur

```
src/
  app/                 App-Router-Seiten (articles, feeds, import, export, settings, …)
  components/
    ui/                Basis-Komponenten (Button, Dialog, Select, …)
    layout/            Sidebar, MobileNav, Keyboard-Shortcuts, ThemeToggle
    features/articles/ Artikelliste, Reader, YouTube-Embed, Audioplayer
    states/            Empty/Error/Offline/Skeleton/NewItemsBanner
  lib/
    api/client.ts      Typisierter API-Client (Mock-Modus inklusive)
    hooks/queries.ts   TanStack-Query-Hooks
    stores/ui.ts       Zustand-UI-Store
    types/             API-Typen (User, Feed, FeedItem, Webhook, …)
    validators/        Zod-Schemata
    mocks/data.ts      Demo-Daten (inkl. YouTube-Video- und Podcast-Audio-Item)
tests/                 Vitest-Unit-Tests
```

## Tastenkürzel

`J` nächster · `K` vorheriger · `M` gelesen/ungelesen · `S` speichern · `A` archivieren · `O` Original öffnen · `/` Suche · `?` Hilfe

## Backend-Anbindung

Der API-Client erwartet die versionierte REST-API unter `NEXT_PUBLIC_API_URL` (Standard: `http://localhost:8000/api/v1`) mit Fehlerantworten im Format:

```json
{ "error": { "code": "FEED_FETCH_FAILED", "message": "…", "details": {}, "request_id": "uuid" } }
```

Für den Live-Betrieb `NEXT_PUBLIC_MOCK_API=false` setzen.

## Sicherheit (Frontend)

- CSP mit Frame-Allowlist nur für `youtube-nocookie.com`/`youtube.com` (Privacy-Enhanced Embeds, Lazy Loading)
- Sichere HTTP-Header via `next.config.mjs`
- Keine Secrets im Frontend; Instagram-OAuth nur hinter Feature-Flag
- `dangerouslySetInnerHTML` nur für serverseitig sanitisierte Feed-Inhalte

## Barrierefreiheit

WCAG 2.1 AA orientiert: vollständige Tastatursteuerung, sichtbare Fokuszustände, ARIA-Labels, semantisches HTML, `prefers-reduced-motion` wird respektiert, Screenreader-Statusmeldungen (`aria-live`) für neue Beiträge und Import-/Export-Ergebnisse.
