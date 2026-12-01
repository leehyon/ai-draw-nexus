# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI Diagram Hub - An AI-powered diagram creation platform supporting Mermaid, Excalidraw, PlantUML and Draw.io engines. Users describe diagrams in natural language and AI generates them.

The Draw.io engine is selectable again. It was hidden on 2026-11-24 because
the model produced XML that draw.io refused to load, and the validator could
only say "Invalid XML" — nothing the model could act on. It now names the
problem and repairs the mechanical mistakes locally
(`src/lib/drawio/xmlValidation.ts`), and the draw.io engine takes part in the
auto-fix loop like the other engines.

## Development Commands

```bash
# Install dependencies
pnpm install

# Start dev server (frontend + backend together, http://localhost:8787)
pnpm run dev

# Or run separately:
pnpm run dev:frontend   # Vite only (http://localhost:8787)
pnpm run dev:backend    # Wrangler Pages API only (http://localhost:8790)

# Build and deploy to Cloudflare Pages
pnpm run pages:deploy

# Other commands
pnpm run build        # TypeScript check + Vite build
pnpm run lint         # ESLint
pnpm run preview      # Preview production build
pnpm run setup:drawio # Download the draw.io web app into public/drawio
```

**Note**: 开发时访问 `http://localhost:8787`。Vite 在 8787 提供前端，并把 `/api` 代理到
8790 的后端。端口被占用时用 `VITE_PORT=8788 VITE_API_PORT=8791 pnpm run dev` 覆盖。
`5173` 刻意不使用（常被其他项目占用）。

## Architecture

### Monorepo Structure
- **Root**: React frontend (Vite + React 19 + TypeScript)
- **functions/**: Cloudflare Pages Functions (API endpoints)

### Frontend Architecture

**State Management**: Zustand stores in `src/stores/`
- `editorStore.ts` - Current project, canvas content, unsaved changes tracking
- `chatStore.ts` - Chat messages for AI interaction
- `payloadStore.ts` - OpenAI-compatible message payloads

**Data Layer**: Dexie.js (IndexedDB) in `src/lib/db.ts`
- `projects` table - Project metadata with thumbnails
- `versionHistory` table - Content snapshots per project

**Feature Modules** (`src/features/`):
- `engines/` - Drawing engine integrations (mermaid, excalidraw, drawio)
- `chat/` - AI chat panel components
- `editor/` - Canvas and version history UI
- `project/` - Project management

**Services** (`src/services/`):
- `aiService.ts` - Frontend AI client with SSE streaming support
- `projectRepository.ts` / `versionRepository.ts` - IndexedDB CRUD

### Backend Architecture

Cloudflare Pages Functions (`functions/api/`):
- `chat.ts` - AI chat endpoint (OpenAI/Anthropic proxy with streaming)
- `parse-url.ts` - URL content parsing and markdown conversion
- `health.ts` - Health check endpoint
- `_shared/` - Shared utilities (types, CORS, auth, AI providers)

### Link and attachment handling

The homepage and the editor's chat panel both take a link or a file and turn
it into material for the model. What the user reads when it fails is part of
the job, so every failure names its reason.

**A link** goes through `functions/api/_shared/parse-url.ts`, which both
backends call — the Cloudflare Pages Function and the self-hosted Express
server — so they cannot disagree about what a URL resolves to. The extractor
follows the redirects itself, one hop at a time, and checks every hop
before making it: a public page may point at an address of the server's own
network. The page's bytes are kept as they are, so the charset can be read
from them; a plain text or markdown file is its own content, because
Readability cannot read it and would report a page without an article — a
wrong answer, not a failure. Every failure carries a `code`
(`not_found`, `timeout`, `too_long`, `pdf`, `private`, …) that the client
turns into its own text.

**A file** is read in the browser: `unpdf` for PDF, `mammoth` for Word, the
file itself for text. A file that cannot be read leaves the list and the
reason is shown; shown as attached, it would go out with the message as
nothing at all. The text of a document and of a web page travels with the
user's message, marked as what it is (`[PDF: name]`, `[File: name]`,
`[URL: url]`); a picture travels as a picture. The server checks the bytes
of every picture against the format it is sent as
(`functions/api/_shared/attachments.ts`), so a picture that is not what it
claims is refused with a reason the user can act on.

**The start cases** of the homepage are in `src/constants/index.ts`
(`EXAMPLE_CASES`). Their pictures and files are in `public/examples`.

### The draw.io editor

The Draw.io canvas is an embedded draw.io editor. It is loaded from the
app's own origin: `scripts/fetch-drawio.mjs` downloads the pinned release
into `public/drawio` (checked against its SHA-256), and
`VITE_DRAWIO_BASE_URL=/drawio/index.html` points the editor at it. The
address stays configurable — a path names the bundled copy, an address
names a draw.io somewhere else — and the failure message says which of the
two is missing, because the two need different answers.

The copy is not source: it is ignored by the linter, by the file watcher
and by git. `npm run setup:drawio` downloads it; `predev` and `prebuild`
run that step, and a copy that is already there is kept.

**A Cloudflare Pages deployment does not carry the copy.** It is 125MB of
upstream release and would be the bulk of the upload, so `pnpm run
build:pages` (which `pnpm run pages:deploy` uses) leaves it out and the
editor comes from an address instead: `SKIP_DRAWIO_COPY=1` makes the build
drop the directory, and the base URL then comes from the environment, with
the official CDN as the fallback — a path would point at nothing. A
self-hosted deployment keeps the copy and serves it from its own origin.

### The language of the interface

The interface speaks Chinese and English, and the reader picks which with
the switch in the header. The text lives in `src/i18n/`:

- `locales/zh-CN.ts` — the Chinese text, and the shape every other
  language has to have. A language that is missing a message does not
  compile, because the English tree is typed as the Chinese one.
- `locales/en.ts` — the English text.
- `translate.ts` — the pure part: `translate(locale, path, vars)` reads a
  message in a given language.
- `locale.ts` — the language that is spoken right now. It is remembered in
  `localStorage`, follows the browser on a first visit, and keeps
  `<html lang>` in step with it.
- `index.ts` — `useTranslation()`, for a component that has to redraw when
  the language changes.

In a component, read the text with `useTranslation()`:

```tsx
const { t } = useTranslation()
return <button>{t('common.save')}</button>
```

Outside React — a service, a validator, the module that builds the request
the model answers — read it with `t()` from `@/i18n/locale`. That module
imports nothing but the message trees, so the Node test run can load it.

**The model answers in the language of the interface.** The system prompt
of an engine says how a diagram is drawn; `prompt.languageDirective` says
which language it is drawn in. Without it the model follows the language of
the prompt text, which is not the language the reader is looking at.

A path in the message tree is typed: `t('common.cancel')` compiles only
when the key exists, and `t('common.cancelx')` does not.

### Key Patterns

**Path Alias**: Use `@/` for imports from `src/` (configured in vite.config.ts and tsconfig)

**Engine Types**: `'mermaid' | 'excalidraw' | 'drawio' | 'plantuml'` - defined in `src/types/index.ts`. The selectable subset lives in `ENGINES` (`src/constants/index.ts`).

**AI Message Format**: OpenAI-compatible with multimodal support (text + images)

## Environment Setup

Copy `.env.example` to `.env` in the root directory for local development:
```bash
cp .env.example .env
```
```env
AI_API_KEY=your-api-key
AI_BASE_URL=https://api.openai.com/v1
AI_PROVIDER=openai
AI_MODEL_ID=gpt-4o-mini
```

A single `.env` is read by Vite, by Wrangler Pages (local development) and by the local
Express backend. It is git-ignored. Only `VITE_`-prefixed variables reach the browser
bundle, so backend secrets must never carry that prefix.

Note: reading `.env` in `wrangler pages dev` requires **wrangler 4** — wrangler 3 only
reads `.dev.vars`. The repo pins `wrangler@^4` for this reason. Production secrets are
unaffected and still go through `wrangler pages secret put`.

### GitHub Copilot as the model backend

`AI_PROVIDER=copilot` makes the app use a GitHub Copilot seat instead of a separate LLM
API key. Run the helper to find a token on this machine, verify it against the live API,
and merge the settings into `.env`:

```bash
node scripts/setup-copilot.mjs
```

The adapter (`functions/api/_shared/copilot.ts`) handles what differs from plain
OpenAI:
- **Two endpoint families.** `/chat/completions` (gpt-4o, gpt-4.1, gemini-*) and
  `/responses` (gpt-6-*, gpt-5.6-*, grok-*). The family comes from the account's model
  list, and a wrong-family error triggers a retry on the other one.
- **Account-scoped host.** `GET /copilot_internal/user` reports the real host
  (e.g. `api.business.githubcopilot.com`). `COPILOT_BASE_URL` overrides it.
- **Token exchange.** A GitHub token is exchanged for a short-lived session token; when
  the seat refuses the exchange (business seats answer 403), the raw token is used as a
  bearer token instead.
- **Editor headers.** `Editor-Version`, `Copilot-Integration-Id` and `User-Agent` are
  always sent.
- **No output cap.** Reasoning models reject `max_tokens`, so none is sent.

Both backends share this adapter: `functions/api/chat.ts` (Pages Function) and
`src/server/index.ts` (local Express server) call the same code, so local dev and
production cannot disagree about which provider answers.

For production, configure environment variables in Cloudflare Pages dashboard or use:
```bash
wrangler pages secret put AI_API_KEY
wrangler pages secret put AI_BASE_URL
wrangler pages secret put AI_PROVIDER
wrangler pages secret put AI_MODEL_ID
```

## Testing

```bash
node --test tests/            # provider tests, no network and no credentials
pnpm run build                # typecheck (app + functions) + vite build
```

The test run includes `tests/i18n.test.ts`, which fails when the two
languages fall out of step: a message one has and the other does not, or
a message that is empty.
