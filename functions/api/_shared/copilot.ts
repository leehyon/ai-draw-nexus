import type { Env, Message, ContentPart } from './types.ts'
import {
  buildResponsesBody,
  extractResponsesText,
} from './responses.ts'

/**
 * GitHub Copilot provider adapter.
 *
 * Copilot's API is OpenAI-shaped but not OpenAI-compatible: the endpoint
 * and the credential are both discovered per account, and the editor
 * identity headers are expected.
 *
 * 1. **Only the Responses API is served.** The app speaks the OpenAI
 *    Responses protocol, so every request goes to `/responses`. The models
 *    that still live on `/chat/completions` (gpt-4o, gpt-4.1, the gemini-*)
 *    answer with HTTP 400 `unsupported_api_for_model`, which is turned into
 *    a message naming a gpt-5 or newer model.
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
/** Model catalog cache, keyed by base url + token. */
const catalogCache = new Map<string, { at: number; endpoints: Record<string, string[] | undefined> }>()

/**
 * Clears every cached credential, endpoint and model decision.
 * Exported for tests — the caches are module scoped on purpose.
 */
export function resetCopilotCache(): void {
  sessionCache.clear()
  exchangeUnavailable.clear()
  catalogCache.clear()
}

function isGitHubToken(token: string): boolean {
  return GITHUB_TOKEN_PREFIXES.some((prefix) => token.startsWith(prefix))
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '')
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

function copilotHeaders(session: CopilotSession): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.token}`,
    'User-Agent': USER_AGENT,
    'Editor-Version': EDITOR_VERSION,
    'Copilot-Integration-Id': INTEGRATION_ID,
    'OpenAI-Intent': 'responses',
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
 * Reports whether a model is served by the Responses API.
 *
 * Only used to turn an opaque upstream error into a clear one: the models
 * that still live on `/chat/completions` (gpt-4o, gpt-4.1, the gemini-*)
 * answer `/responses` with `unsupported_api_for_model`.
 */
async function supportsResponses(model: string, session: CopilotSession): Promise<boolean> {
  const catalog = await fetchCatalog(session)
  const endpoints = catalog?.[model]
  if (!endpoints) return true
  return endpoints.includes('/responses')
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

async function postToCopilot(
  session: CopilotSession,
  messages: Message[],
  model: string,
  stream: boolean
): Promise<Response> {
  return fetch(`${session.baseUrl}/responses`, {
    method: 'POST',
    headers: copilotHeaders(session),
    body: JSON.stringify(buildResponsesBody(messages, model, stream)),
  })
}

/**
 * Runs one request against Copilot, re-resolving the credential once when
 * the token was rejected.
 */
async function requestWithFallback(
  messages: Message[],
  env: Env,
  stream: boolean
): Promise<{ response: Response }> {
  let attempts = 0

  while (true) {
    const session = await resolveSession(env)
    const model = (env.AI_MODEL_ID || DEFAULT_MODEL).trim() || DEFAULT_MODEL

    const response = await postToCopilot(session, messages, model, stream)
    if (response.ok) {
      return { response }
    }

    const error = await readError(response)

    if (error.code === 'unsupported_api_for_model' && attempts === 0) {
      // The model is served by /chat/completions, which the app no longer
      // speaks. Say so plainly rather than surfacing the raw upstream code.
      const supports = await supportsResponses(model, session).catch(() => true)
      if (!supports) {
        throw new Error(
          `GitHub Copilot: model "${model}" is only available on /chat/completions. ` +
            `This app speaks the Responses API — pick a gpt-5 or newer model.`
        )
      }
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
 * Sends a request to Copilot and returns the assistant text.
 * Mirrors `callResponses` so the rest of the app stays provider agnostic.
 */
export async function callCopilot(messages: Message[], env: Env): Promise<string> {
  const { response } = await requestWithFallback(messages, env, false)
  const data = await response.json()
  return extractResponsesText(data)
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
  const { response } = await requestWithFallback(messages, env, true)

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

          const content = extractStreamDelta(parsed)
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
 * Pulls the text delta out of one streamed event.
 * Only `response.output_text.delta` carries text.
 */
function extractStreamDelta(parsed: Record<string, unknown>): string {
  if (parsed?.type === 'response.output_text.delta' && typeof parsed?.delta === 'string') {
    return parsed.delta
  }
  return ''
}
