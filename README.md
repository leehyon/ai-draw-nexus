# Sketchforge NG

[中文版](README.zh-CN.md)

An AI-powered diagram creation platform. Describe your diagram in natural language, and AI generates it for you.

Built on Cloudflare Pages with React frontend and Pages Functions backend.

## Key Highlights

### Four Drawing Engines

Three distinctive drawing engines to meet different needs:

- **Mermaid** - Flowcharts, sequence diagrams, class diagrams - code-driven, precise control
- **Excalidraw** - Hand-drawn style diagrams, clean and beautiful, great for brainstorming
- **PlantUML** - Code-generated diagrams, an indispensable UML tool for programmers

> **Note:** The Draw.io engine is temporarily disabled in the frontend. Projects
> that already use it still open and render normally.

### Intuitive Project Management

- Easily manage all your diagram projects
- Complete version history, restore to any previous version
- **All data stored locally** - no privacy concerns

### Superior Drawing Experience

- **Instant Response** - Almost all diagrams render in seconds, no more waiting
- **Beautiful Styling** - Specially optimized Mermaid rendering for significantly improved aesthetics
- **Smart Editing** - Continue editing based on existing diagrams, AI understands context
- **Spatial Awareness** - Better layout capabilities, fewer arrows crossing through elements

### Multimodal Input

Beyond text descriptions, also supports:

- **Document Visualization** - Upload documents to auto-generate visual diagrams
- **Image Recreation** - Upload images, AI recognizes and recreates diagrams
- **Link Parsing** - Enter URLs to auto-parse content and generate diagrams

## Quick Start

### Option 1: Quick Generate from Homepage

1. Open the homepage
2. Select a drawing engine (Mermaid / Excalidraw / PlantUML)
3. Enter your diagram description, e.g., "Draw a user login flowchart"
4. Click Generate - AI creates the project and diagram automatically

### Option 2: Project Management

1. Go to the Projects page
2. Click "New Project"
3. Choose an engine and name your project
4. Use the chat panel in the editor to describe your needs

## Usage Tips

### AI Chat Generation

In the chat panel on the right side of the editor, you can:

- Describe new diagrams: "Draw an e-commerce checkout flow"
- Modify existing diagrams: "Change the payment node to red"
- Add elements: "Add an inventory check step"

### Manual Editing

- **Excalidraw** - Drag and draw directly on the canvas
- **Mermaid** - Edit the code directly
- **PlantUML** - Edit the code directly

### Version Management

- Click the "History" button in the toolbar
- View all historical versions
- Click any version to preview
- Click "Restore" to revert to that version

## Local Development

### 1. Clone and Install Dependencies

```bash
git clone https://github.com/leehyon/sketchforge-ng.git
cd sketchforge-ng
pnpm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the root directory and edit it:

```bash
cp .env.example .env
```

```env
AI_API_KEY=your-api-key
AI_BASE_URL=https://api.openai.com/v1
AI_PROVIDER=openai
AI_MODEL_ID=gpt-4o-mini
```

> Supports OpenAI, Anthropic, GitHub Copilot, and other OpenAI-compatible services

The single `.env` file is read by Vite, by Wrangler Pages (local development) and by the
local Express backend. `.env` is git-ignored. Variables prefixed with `VITE_` are exposed to
the browser bundle — never put a secret behind that prefix.

#### Using a GitHub Copilot seat

No separate LLM API key is needed — a Copilot seat (Pro / Pro+ / Business) can serve as the
model backend. The helper finds a token on this machine, verifies it against the live API,
and merges the settings into `.env`:

```bash
node scripts/setup-copilot.mjs
```

It reads the token from `GITHUB_COPILOT_TOKEN`, `GITHUB_TOKEN`, `~/.copilot/config.json`,
or `gh auth token` — the token is never printed and never pasted into a chat window. The
relevant part of the generated `.env` looks like:

```env
AI_PROVIDER=copilot
AI_BASE_URL=https://api.business.githubcopilot.com
AI_API_KEY=gho_xxx
AI_MODEL_ID=gpt-6-luna
```

Existing `VITE_*` settings in `.env` are preserved.

Notes:

- **The endpoint is account-scoped.** The backend re-detects the host for the account, so
  `AI_BASE_URL` is only a cached value. Set `COPILOT_BASE_URL` to override it (enterprise
  proxies, gateways).
- **Models are split across two endpoint families.** `gpt-4.1` / `gpt-4o` / `gemini-*` are
  served by `/chat/completions`; `gpt-6-*` / `gpt-5.6-*` / `grok-*` by `/responses`. The
  backend resolves the family from the account's model list, so any enabled model id works.
- **Run `node scripts/setup-copilot.mjs --print`** to get the `wrangler pages secret put`
  commands for production instead of writing a local file.

### 3. Start Development Server

```bash
# Start frontend + backend together (Wrangler Pages)
pnpm run dev
# Visit http://localhost:8787

# Start frontend + backend together locally
pnpm run dev:local
# Visit http://localhost:8787

# Or run separately:
pnpm run dev:frontend   # Vite only (http://localhost:8787)
pnpm run dev:backend    # Wrangler Pages API only (http://localhost:8790)
```

**Note**: Access `http://localhost:8787` during development. Vite serves the frontend on
8787 and proxies `/api` to the backend on 8790. Override the ports if they are taken:
`VITE_PORT=8788 VITE_API_PORT=8791 pnpm run dev`.

**Port layout**: frontend `8787` (Vite) · API `8790` (Wrangler Pages Function, or the
local Express server with `pnpm run dev:local`) · `5173` is deliberately not used.

## Cloudflare Pages Deployment

### 1. Build

```bash
pnpm run build        # TypeScript check + Vite build
```

### 2. Configure Production Secrets

```bash
wrangler pages secret put AI_API_KEY
wrangler pages secret put AI_BASE_URL
wrangler pages secret put AI_PROVIDER
wrangler pages secret put AI_MODEL_ID
```

Or configure environment variables in Cloudflare Pages dashboard.

### 3. Deploy

```bash
pnpm run pages:deploy
```

### Supported AI Services

Each provider has a fixed endpoint and a fixed protocol, so the profile page
shows the address without letting it be changed and does not ask about the
protocol at all:

| Provider | AI_PROVIDER | AI_BASE_URL | AI_API_FORMAT | Recommended Models |
|----------|-------------|-------------|---------------|-------------------|
| OpenAI | openai | https://api.openai.com/v1 | openai | gpt-5 |
| DeepSeek | deepseek | https://api.deepseek.com | openai | deepseek-chat |
| GitHub Copilot | copilot | auto-detected | — | gpt-4.1 / gpt-6-luna |
| Custom | custom | your endpoint | openai or anthropic | - |

Pick **Custom** to point the app at a different endpoint. Only then does the
protocol have to be stated, since it cannot be inferred. `AI_API_FORMAT`
decides which one:

| Format | AI_API_FORMAT | Request | Auth header |
|--------|---------------|---------|-------------|
| OpenAI compatible | openai (default) | `POST {baseUrl}/chat/completions` | `Authorization: Bearer` |
| Anthropic compatible | anthropic | `POST {baseUrl}/messages` | `x-api-key` |

GitHub Copilot speaks its own protocol, so `AI_API_FORMAT` does not apply to it.

## Tech Stack

- Frontend: React 19 + Vite + TypeScript + Tailwind CSS
- State: Zustand
- Storage: Dexie.js (IndexedDB)
- Backend: Cloudflare Pages Functions

## License

MIT
