import type { Env, Message, ContentPart } from './types.ts'

/**
 * GitHub Copilot provider adapter.
 *
 * Copilot's API is OpenAI-shaped but not OpenAI-compatible:
 *
 * 1. **Endpoint family is per model.** A model is served by exactly one family:
 *    `/chat/completions` (gpt-4o / gpt-4.1 / gemini-*) or `/responses`
 *    (gpt-5.x / gpt-6-* / grok-* / mai-code-*). Asking the wrong family returns
 *    HTTP 400 `unsupported_api_for_model`, so the family is resolved from the
 *    account's own model catalog and remembered afterwards.
 *
 * 2. **The base URL is account-scoped.** `GET /copilot_internal/user` reports
 *    `endpoints.api` (e.g. `https://api.business.githubcopilot.com`). Prefer it
 *    over the public default `https://api.githubcopilot.com`.
 *
 * 3. **The credential may need an exchange.** A GitHub token (`gho_`/`ghp_`/
 *    `ghu_`/`github_pat_`) can be exchanged for a short-lived Copilot session
 *    token via `GET /copilot_internal/v2/token`. Business seats answer 403 on
 *    that endpoint, but the raw GitHub token works as a bearer token directly —
 *    so a failed exchange falls back to the raw token instead of failing.
 *
 * 4. **Editor headers are expected.** The edge nodes look for the editor
 *    identity headers, so they are always sent.
 *
 * 5. **No output cap is sent.** Reasoning-era models reject the legacy
 *    `max_tokens` field outright (and only accept the default temperature),
 *    so the upstream default is used instead of guessing a parameter name.
 */

const GITHUB_TOKEN_PREFIXES = ['ghp_', 'gho_', 'ghu_', 'ghs_', 'ghr_', 'github_pat_']

const COPILOT_TOKEN_URL = 'https://api.github.com/copilot_internal/v2/token'
const COPILOT_USER_URL = 'https://api.github.com/copilot_internal/user'
const DEFAULT_BASE_URL = 'https://api.githubcopilot.com'
const DEFAULT_MODEL = 'gpt-4.1'

const USER_AGENT = 'GitHubCopilotChat/0.26.7'
const EDITOR_VERSION = 'vscode/1.95.0'
const INTEGRATION_ID = 'vscode-chat'

/** Refresh a session token this many milliseconds before it actually expires. */
const REFRESH_MARGIN_MS = 60 * 1000
/** Lifetime assumed for a raw GitHub token used directly as a bearer token. */
const ASSUMED_TOKEN_LIFETIME_MS = 25 * 60 * 1000
/** How long the model catalog stays usable before it is fetched again. */
const CATALOG_TTL_MS = 10 * 60 * 1000

export type CopilotFamily = 'chat' | 'responses'

interface CopilotSession {
  token: string
  baseUrl: string
  expiresAt: number
}

interface ProviderError {
  status: number
  code: string
  message: string
}

/** Session cache, keyed by the credential that produced it. */
const sessionCache = new Map<string, CopilotSession>()
/** Credentials for which the token exchange is known to be unavailable. */
const exchangeUnavailable = new Set<string>()
/** Model id -> endpoint family, learned from the catalog or from an error. */
const familyCache = new Map<string, CopilotFamily>()
/** Model catalog cache, keyed by base url + token. */
const catalogCache = new Map<string, { at: number; endpoints: Record<string, string[] | undefined> }>()

/**
 * Clears every cached credential, endpoint and model-family decision.
 * Exported for tests — the caches are module scoped on purpose.
 */
export function resetCopilotCache(): void {
  sessionCache.clear()
  exchangeUnavailable.clear()
  familyCache.clear()
  catalogCache.clear()
}

function isGitHubToken(token: string): boolean {
  return GITHUB_TOKEN_PREFIXES.some((prefix) => token.startsWith(prefix))
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '')
}

function textOf(content: string | ContentPart[]): string {
  if (typeof content === 'string') return content
  return content.map((part) => part.text || '').join('\n')
}

/**
 * Exchanges a GitHub token for a short-lived Copilot session token.
 * Returns null when the exchange is not available for this seat.
 */
async function exchangeForCopilotToken(githubToken: string): Promise<{ token: string; expiresAt: number } | null> {
  try {
    const res = await fetch(COPILOT_TOKEN_URL, {
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': USER_AGENT,
      },
    })
    if (!res.ok) return null

    const data = (await res.json()) as { token?: string; expires_at?: number }
    if (!data?.token) return null

    const expiresAt =
      typeof data.expires_at === 'number'
        ? data.expires_at * 1000
        : Date.now() + ASSUMED_TOKEN_LIFETIME_MS

    return { token: data.token, expiresAt }
  } catch {
    return null
  }
}

/**
 * Asks GitHub which Copilot host this account actually talks to.
 * Returns null when the account cannot be queried.
 */
async function discoverBaseUrl(githubToken: string): Promise<string | null> {
  try {
    const res = await fetch(COPILOT_USER_URL, {
      headers: {
        Authorization: `token ${githubToken}`,
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
    })
    if (!res.ok) return null

    const data = (await res.json()) as { endpoints?: { api?: string } }
    const api = data?.endpoints?.api
    return typeof api === 'string' && api ? stripTrailingSlash(api) : null
  } catch {
    return null
  }
}

/**
 * Picks the host to talk to, in order of authority:
 *
 * 1. `COPILOT_BASE_URL` — an explicit override (enterprise proxies, gateways).
 * 2. The endpoint GitHub reports for this account.
 * 3. `AI_BASE_URL`, when it actually points at a Copilot host.
 * 4. The public default.
 */
async function resolveBaseUrl(source: string, env: Env): Promise<string> {
  const override = (env.COPILOT_BASE_URL || '').trim()
  if (override) return stripTrailingSlash(override)

  if (isGitHubToken(source)) {
    const discovered = await discoverBaseUrl(source)
    if (discovered) return discovered
  }

  const configured = (env.AI_BASE_URL || '').trim()
  if (configured && configured.includes('githubcopilot.com')) {
    return stripTrailingSlash(configured)
  }

  return DEFAULT_BASE_URL
}

/**
 * Resolves the credential, the account-scoped base URL and the editor headers
 * used for every request. Cached per credential so a config change takes
 * effect on the next request without a restart.
 */
async function resolveSession(env: Env): Promise<CopilotSession> {
  const source = (env.AI_API_KEY || '').trim()
  if (!source) {
    throw new Error('AI_API_KEY not configured (GitHub Copilot token required)')
  }

  const cached = sessionCache.get(source)
  if (cached && Date.now() < cached.expiresAt - REFRESH_MARGIN_MS) {
    return cached
  }

  const baseUrl = await resolveBaseUrl(source, env)
  let token = source
  let expiresAt = Date.now() + ASSUMED_TOKEN_LIFETIME_MS

  if (isGitHubToken(source) && !exchangeUnavailable.has(source)) {
    const exchanged = await exchangeForCopilotToken(source)
    if (exchanged) {
      token = exchanged.token
      expiresAt = exchanged.expiresAt
    } else {
      // Business seats answer 403 here; the raw GitHub token works as a
      // bearer token directly, so remember this and stop retrying.
      exchangeUnavailable.add(source)
    }
  }

  const session: CopilotSession = { token, baseUrl, expiresAt }
  sessionCache.set(source, session)
  return session
}

function copilotHeaders(session: CopilotSession, family: CopilotFamily): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.token}`,
    'User-Agent': USER_AGENT,
    'Editor-Version': EDITOR_VERSION,
    'Copilot-Integration-Id': INTEGRATION_ID,
    'OpenAI-Intent': family === 'responses' ? 'responses' : 'conversation-panel',
  }
}

/**
 * Fetches the account's model catalog. `supported_endpoints` on each entry is
 * the only reliable roster of what the seat can reach.
 */
async function fetchCatalog(
  session: CopilotSession
): Promise<Record<string, string[] | undefined> | null> {
  const key = `${session.baseUrl}|${session.token}`
  const cached = catalogCache.get(key)
  if (cached && Date.now() - cached.at < CATALOG_TTL_MS) {
    return cached.endpoints
  }

  try {
    const res = await fetch(`${session.baseUrl}/models`, {
      headers: {
        Authorization: `Bearer ${session.token}`,
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
        'Editor-Version': EDITOR_VERSION,
        'Copilot-Integration-Id': INTEGRATION_ID,
      },
    })
    if (!res.ok) return null

    const data = (await res.json()) as { data?: Array<{ id?: string; supported_endpoints?: string[] }> }
    const endpoints: Record<string, string[] | undefined> = {}
    for (const model of data?.data || []) {
      if (model?.id) endpoints[model.id] = model.supported_endpoints
    }
    catalogCache.set(key, { at: Date.now(), endpoints })
    return endpoints
  } catch {
    return null
  }
}

/**
 * Decides which endpoint family serves a model. Falls back to
 * `/chat/completions` when the catalog cannot answer — the request then
 * fails with `unsupported_api_for_model` and the caller retries the other
 * family.
 */
async function resolveFamily(model: string, session: CopilotSession): Promise<CopilotFamily> {
  const remembered = familyCache.get(model)
  if (remembered) return remembered

  const catalog = await fetchCatalog(session)
  const endpoints = catalog?.[model]
  if (endpoints?.includes('/responses')) {
    familyCache.set(model, 'responses')
    return 'responses'
  }
  if (endpoints?.includes('/chat/completions')) {
    familyCache.set(model, 'chat')
    return 'chat'
  }
  return 'chat'
}

function toResponsesInput(messages: Message[]): { input: unknown[]; instructions: string } {
  const input: unknown[] = []
  const systemParts: string[] = []

  for (const message of messages) {
    if (message.role === 'system') {
      systemParts.push(textOf(message.content))
      continue
    }

    if (typeof message.content === 'string') {
      input.push({ role: message.role, content: message.content })
      continue
    }

    const parts = message.content.map((part) => {
      if (part.type === 'image_url' && part.image_url?.url) {
        return { type: 'input_image', image_url: part.image_url.url }
      }
      return { type: 'input_text', text: part.text || '' }
    })
    input.push({ role: message.role, content: parts })
  }

  return { input, instructions: systemParts.join('\n\n') }
}

function buildChatBody(messages: Message[], model: string, stream: boolean) {
  return { model, messages, stream }
}

function buildResponsesBody(messages: Message[], model: string, stream: boolean) {
  const { input, instructions } = toResponsesInput(messages)
  const body: Record<string, unknown> = { model, input, stream }
  if (instructions) body.instructions = instructions
  return body
}

async function readError(res: Response): Promise<ProviderError> {
  const raw = await res.text()
  let code = ''
  let message = raw
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: string; message?: string } }
    code = parsed?.error?.code || ''
    message = parsed?.error?.message || raw
  } catch {
    // Not JSON — keep the raw body as the message.
  }
  return { status: res.status, code, message }
}

function extractChatText(data: unknown): string {
  const parsed = data as { choices?: Array<{ message?: { content?: string } }> }
  return parsed?.choices?.[0]?.message?.content || ''
}

function extractResponsesText(data: unknown): string {
  const parsed = data as { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> }
  if (typeof parsed?.output_text === 'string' && parsed.output_text) {
    return parsed.output_text
  }
  const parts: string[] = []
  for (const item of parsed?.output || []) {
    for (const content of item?.content || []) {
      if (typeof content?.text === 'string') parts.push(content.text)
    }
  }
  return parts.join('')
}

async function postToCopilot(
  session: CopilotSession,
  family: CopilotFamily,
  messages: Message[],
  model: string,
  stream: boolean
): Promise<Response> {
  const url = `${session.baseUrl}${family === 'responses' ? '/responses' : '/chat/completions'}`
  const body =
    family === 'responses'
      ? buildResponsesBody(messages, model, stream)
      : buildChatBody(messages, model, stream)

  return fetch(url, {
    method: 'POST',
    headers: copilotHeaders(session, family),
    body: JSON.stringify(body),
  })
}

/**
 * Runs one request against Copilot, transparently retrying on the other
 * endpoint family when the model turns out to live there, and re-resolving the
 * credential once when the token was rejected.
 */
async function requestWithFallback(
  messages: Message[],
  env: Env,
  stream: boolean
): Promise<{ response: Response; family: CopilotFamily }> {
  let attempts = 0
  let family: CopilotFamily | null = null

  while (true) {
    const session = await resolveSession(env)
    const model = (env.AI_MODEL_ID || DEFAULT_MODEL).trim() || DEFAULT_MODEL
    family = await resolveFamily(model, session)

    const response = await postToCopilot(session, family, messages, model, stream)
    if (response.ok) {
      return { response, family }
    }

    const error = await readError(response)

    if (error.code === 'unsupported_api_for_model' && attempts === 0) {
      family = family === 'responses' ? 'chat' : 'responses'
      familyCache.set(model, family)
      attempts += 1
      continue
    }

    if (error.status === 401 && attempts === 0) {
      const source = (env.AI_API_KEY || '').trim()
      sessionCache.delete(source)
      exchangeUnavailable.delete(source)
      attempts += 1
      continue
    }

    throw new Error(
      `GitHub Copilot API error (${error.status}${error.code ? ` ${error.code}` : ''}): ${error.message}`
    )
  }
}

/**
 * Sends a chat request to Copilot and returns the assistant text.
 * Mirrors `callOpenAI` / `callAnthropic` so the rest of the app stays provider agnostic.
 */
export async function callCopilot(messages: Message[], env: Env): Promise<string> {
  const { response, family } = await requestWithFallback(messages, env, false)
  const data = await response.json()
  return family === 'responses' ? extractResponsesText(data) : extractChatText(data)
}

/**
 * Streams a chat request from Copilot and re-emits it in the app's own SSE
 * shape (`data: {"content": "..."}`), so the frontend needs no provider-specific
 * parsing.
 */
export async function streamCopilot(
  messages: Message[],
  env: Env,
  exempt: boolean = false
): Promise<Response> {
  const { response, family } = await requestWithFallback(messages, env, true)

  const { readable, writable } = new TransformStream()
  const writer = writable.getWriter()
  const encoder = new TextEncoder()

  ;(async () => {
    const reader = response.body?.getReader()
    if (!reader) {
      await writer.close()
      return
    }

    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data: ')) continue

          const data = trimmed.slice(6)
          if (data === '[DONE]') {
            await writer.write(encoder.encode('data: [DONE]\n\n'))
            continue
          }

          let parsed: Record<string, unknown>
          try {
            parsed = JSON.parse(data)
          } catch {
            continue
          }

          const content = extractStreamDelta(parsed, family)
          if (content) {
            await writer.write(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`))
          }
        }
      }
    } finally {
      reader.releaseLock()
      await writer.close()
    }
  })()

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Quota-Exempt': exempt ? 'true' : 'false',
    },
  })
}

/**
 * Pulls the text delta out of one streamed event, for either endpoint family.
 */
function extractStreamDelta(parsed: Record<string, unknown>, family: CopilotFamily): string {
  if (family === 'responses') {
    if (parsed?.type === 'response.output_text.delta' && typeof parsed?.delta === 'string') {
      return parsed.delta
    }
    return ''
  }

  const choices = parsed?.choices as Array<{ delta?: { content?: string } }> | undefined
  return choices?.[0]?.delta?.content || ''
}
