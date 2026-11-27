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

> **Note:** The Draw.io engine draws from the same XML draw.io itself uses. Its
> validator names the problem and repairs the mechanical mistakes locally, so a
> diagram that draw.io would refuse to load is fixed before it reaches the
> editor.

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
  - `pdf` and `docx`, plus text files such as `txt`, `md`, `json`, `csv`, `py`, `js`, `ts`
  - Up to 5 attachments per message; 5MB per document, 10MB per image, 150k characters per document
- **Image Recreation** - Upload images, AI recognizes and recreates diagrams
- **Link Parsing** - Enter URLs to auto-parse content and generate diagrams
  - Article pages are reduced to their text and turned into markdown; plain text and markdown files (raw READMEs, RFCs) are read as they are
  - The page's encoding is detected, so CJK sites served as GBK / Big5 / Shift-JIS are not garbled
  - A failure names its reason: not found, timed out, page too long, or "download the PDF and upload the file"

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

## The Draw.io Editor

The Draw.io engine draws in an embedded draw.io editor. By default it is
loaded from the official CDN (`https://embed.diagrams.net`); on a network
that cannot reach it, the canvas stays on "Loading Draw.io...".

**The better setup is a copy the app serves itself**: the official release is
downloaded into `public/drawio` and handed out by the app's own origin, so
no third party is involved.

```bash
npm run setup:drawio       # downloads into public/drawio (~110MB)
```

Then point the app at it:

```env
VITE_DRAWIO_BASE_URL=/drawio/index.html
```

`pnpm run dev` and `pnpm run build` run this step first; a copy that is
already there is kept. A self-hosted instance works too:

```bash
docker run -d -p 8080:8080 jgraph/drawio
# VITE_DRAWIO_BASE_URL=http://localhost:8080
```

Do not substitute `https://app.diagrams.net`: it answers, but its
Content-Security-Policy carries `frame-ancestors`, so the browser refuses
the iframe.

### The Cloudflare Pages deployment

The Pages deployment does not carry the copy: it is 125MB of upstream
release, and it would be the bulk of the upload. `pnpm run pages:deploy`
builds without it —

```bash
pnpm run pages:deploy      # a build of 13MB, without the draw.io copy
```

— and the editor comes from an address instead. Without the copy a path
would point at nothing, so the build asks the environment for an address
and falls back to the official CDN:

```bash
VITE_DRAWIO_BASE_URL=https://your-drawio.example.com pnpm run pages:deploy
```

On a network that cannot reach the CDN, point it at your own instance.

On a network where GitHub's release assets are unreachable, put a proxy in
front of the download:

```bash
DRAWIO_DOWNLOAD_BASE=https://ghproxy.net/https://github.com npm run setup:drawio
```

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
- **Only the Responses API is served.** The app speaks that one protocol, so every request
  goes to `/responses`. The models that only live on `/chat/completions` (`gpt-4.1` /
  `gpt-4o` / `gemini-*`) cannot be used — pick a `gpt-5` or newer model.
- **Run `node scripts/setup-copilot.mjs --print`** to get the `wrangler pages secret put`
  commands for production instead of writing a local file.

### 3. Start Development Server

```bash
# Start frontend + backend together (local Express, no wrangler needed)
pnpm run dev
# Visit http://localhost:8787

# Use Wrangler to emulate Cloudflare Pages Functions (when editing functions/api/**)
pnpm run dev:cloudflare
# Visit http://localhost:8787

# Or run separately:
pnpm run dev:frontend       # Vite only (http://localhost:8787)
pnpm run dev:local-backend  # Local Express API only (http://localhost:8790)
pnpm run dev:backend        # Wrangler Pages API only (http://localhost:8790)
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

The app speaks one protocol — the OpenAI Responses API — so a provider only has
to say where its endpoint is. A named vendor has a fixed endpoint, so the
profile page shows the address without letting it be changed:

| Provider | AI_PROVIDER | AI_BASE_URL | Recommended Models |
|----------|-------------|-------------|-------------------|
| OpenAI | openai | https://api.openai.com/v1 | gpt-5 |
| DeepSeek | deepseek | https://api.deepseek.com | deepseek-chat |
| GitHub Copilot | copilot | auto-detected | gpt-5 / gpt-6-luna |
| Custom | custom | your endpoint | - |

Every request goes to `POST {baseUrl}/responses` with `Authorization: Bearer`.
Pick **Custom** to point the app at a different endpoint.

GitHub Copilot speaks the same protocol but discovers its endpoint and
credential per account, so it has its own adapter. The models that only live
on `/chat/completions` (gpt-4o, gpt-4.1, the gemini-*) are not reachable —
use a gpt-5 or newer model.

## Tech Stack

- Frontend: React 19 + Vite + TypeScript + Tailwind CSS
- State: Zustand
- Storage: Dexie.js (IndexedDB)
- Backend: Cloudflare Pages Functions

## License

MIT
