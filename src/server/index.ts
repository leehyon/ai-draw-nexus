import express from 'express'
import bodyParser from 'body-parser'
import path from 'path'
import { existsSync } from 'node:fs'
import { callResponses } from '../../functions/api/_shared/ai-providers.ts'
import { streamResponses } from '../../functions/api/_shared/stream-responses.ts'
import { callCopilot, streamCopilot } from '../../functions/api/_shared/copilot.ts'
import { callAnthropic, streamAnthropic } from '../../functions/api/_shared/anthropic.ts'
import { parseUrlContent } from '../../functions/api/_shared/parse-url.ts'
import { runDiagramValidation } from '../../functions/api/_shared/validate-diagram.ts'
import { testLLMConnection } from '../../functions/api/_shared/test-llm.ts'
import { validateImageParts } from '../../functions/api/_shared/attachments.ts'
import { validateAccessPassword as sharedValidateAccessPassword } from '../../functions/api/_shared/auth.ts'
import { blockedUrlReason, fetchPageOnce } from './ssrf.ts'
import { isPageRequest, cacheControlFor } from './staticFiles.ts'
import type { Env, Message } from '../../functions/api/_shared/types.ts'

// Load .env into process.env when running the local Express server.
// Node's own loader is used, so the format matches what Vite and Wrangler
// read. Variables already present in the environment win over the file.
try {
  process.loadEnvFile(path.resolve(process.cwd(), '.env'))
} catch (e) {
  const code = (e as NodeJS.ErrnoException)?.code
  if (code !== 'ENOENT') {
    console.warn('Failed to load .env:', e instanceof Error ? e.message : e)
  }
}

// Inline minimal CORS headers (matching Cloudflare functions)
const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Access-Password, X-Custom-LLM',
  'Access-Control-Expose-Headers': 'X-Quota-Exempt',
}

/**
 * The access password check, on an Express request.
 *
 * The check itself lives in functions/api/_shared/auth.ts, so the local
 * backend and the Cloudflare Function cannot disagree about what the
 * password buys: the same password means the same thing in both. The
 * adapter below is all that is Express-specific — the shared check reads
 * the header with headers.get().
 */
function validateAccessPassword(request: express.Request, env: Record<string, string> = {}) {
  const headers = {
    get: (name: string) => request.get(name) ?? undefined,
  }
  return sharedValidateAccessPassword(
    { headers } as unknown as Request,
    env as unknown as Env,
  )
}
const app = express()
// The default limit is 100kb, which every image attachment is over: the
// frontend sends an image as a base64 data URL inside the JSON body, so a
// 10MB picture arrives as 13MB of text. The limit leaves room for the
// images the app accepts (10MB each, base64 makes them a third larger)
// around the conversation they travel with; the client refuses what does
// not fit before it is sent.
app.use(bodyParser.json({ limit: '50mb' }))

/**
 * A body the parser refused comes back as an HTML error page, which the
 * frontend cannot read. The message says what was wrong instead.
 */
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
    return res.status(413).json({ error: '请求体过大' })
  }
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
    return res.status(400).json({ error: '请求体不是合法的 JSON' })
  }
  next(err)
})

/**
 * Serves the built frontend, so one process can host the whole app.
 *
 * The API routes are registered first, so they win; anything else that is not
 * an API call falls back to index.html, which is what a single-page app needs
 * for client-side routes such as /editor/<id>.
 *
 * The route is written as middleware rather than a path pattern because the
 * pattern syntax differs between Express 4 and 5.
 */
function serveFrontend() {
  const distDir = path.resolve(process.cwd(), 'dist')
  const indexFile = path.join(distDir, 'index.html')

  if (!existsSync(indexFile)) {
    console.log(`No frontend build at ${distDir} — serving the API only. Run "pnpm run build" to add it.`)
    return
  }

  app.use(
    express.static(distDir, {
      // The page is sent by the fallback below, which knows it must not
      // be kept.
      index: false,
      setHeaders: (res, filePath) => {
        res.setHeader('Cache-Control', cacheControlFor(filePath))
      },
    }),
  )
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    if (req.path.startsWith('/api/')) return next()

    // A file that is not there is a 404, not the page. Answering with
    // index.html hands the browser HTML where it asked for a module, and
    // the error it reports ("Failed to fetch dynamically imported module")
    // says nothing about what is actually wrong.
    if (!isPageRequest(req.path)) {
      return res.status(404).type('text/plain').send('Not found')
    }

    // The page names the files of the build, so it must not be kept: a
    // browser that holds an older copy asks that build for files the new
    // one does not have, and the diagram it draws never appears.
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(indexFile)
  })

  console.log(`Serving the frontend build from ${distDir}`)
}

function setCors(res: express.Response) {
  Object.entries(corsHeaders).forEach(([k, v]) => res.setHeader(k, v as string))
}

/**
 * Pipes a Web `Response` (as produced by the shared provider adapters) into an
 * Express response, so the local backend serves the same SSE contract as the
 * Cloudflare Pages Function.
 */
async function pipeWebResponse(upstream: Response, res: express.Response): Promise<void> {
  res.status(upstream.status)
  upstream.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'content-length') res.setHeader(key, value)
  })
  if (!upstream.body) {
    res.end()
    return
  }
  const reader = upstream.body.getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      res.write(Buffer.from(value))
    }
  } finally {
    res.end()
  }
}

app.options('/api/*', (_req, res) => {
  setCors(res)
  res.sendStatus(204)
})

app.post('/api/chat', async (req, res) => {
  setCors(res)
  try {
    const env = process.env as unknown as Record<string, string>
    const { valid, exempt } = validateAccessPassword(req, env)
    if (!valid) return res.status(401).json({ error: '访问密码错误' })

    const body = req.body
    const llmConfig = body.llmConfig

    // A custom model configuration frees the quota as well, the same way the
    // Cloudflare Function treats it. Without this the frontend counts every
    // request, and a holder of the access password would still be told the
    // day's quota is gone.
    const hasCustomLLM = !!(llmConfig && llmConfig.apiKey)
    const effectiveExempt = exempt || hasCustomLLM

    const effectiveEnv: Record<string, string> = { ...(process.env as Record<string, string>) }
    // A local model needs no key, so a configuration that has only an
    // address is still a configuration: it says which model answers.
    if (llmConfig && (llmConfig.apiKey || llmConfig.baseUrl)) {
      effectiveEnv.AI_PROVIDER = llmConfig.provider || effectiveEnv.AI_PROVIDER
      effectiveEnv.AI_BASE_URL = llmConfig.baseUrl || effectiveEnv.AI_BASE_URL
      effectiveEnv.AI_API_KEY = llmConfig.apiKey || effectiveEnv.AI_API_KEY
      effectiveEnv.AI_MODEL_ID = llmConfig.modelId || effectiveEnv.AI_MODEL_ID
    }

    const provider = (effectiveEnv.AI_PROVIDER || 'openai').toLowerCase()
    const isCopilot = provider === 'copilot'
    const isAnthropic = provider === 'anthropic'

    // Provide sensible defaults for provider base URLs when not set
    if (!effectiveEnv.AI_BASE_URL && !isCopilot) {
      effectiveEnv.AI_BASE_URL = 'https://api.openai.com/v1'
    }

    // Every provider goes through the same adapters the Cloudflare Pages
    // Function uses, so local dev and production cannot disagree about which
    // provider answers or how the stream is shaped.
    const sharedEnv = effectiveEnv as unknown as Env
    const messages = (body.messages || []) as Message[]

    // The pictures are checked here, so a picture that is not the format it
    // says it is is refused with a reason the user can act on.
    const images = validateImageParts(messages)
    if (!images.valid) {
      return res.status(400).json({ error: images.error })
    }

    if (body.stream) {
      const upstream = isAnthropic
        ? await streamAnthropic(messages, sharedEnv, effectiveExempt)
        : isCopilot
          ? await streamCopilot(messages, sharedEnv, effectiveExempt)
          : await streamResponses(messages, sharedEnv, effectiveExempt)
      return pipeWebResponse(upstream, res)
    }

    const content = isAnthropic
      ? await callAnthropic(messages, sharedEnv)
      : isCopilot
        ? await callCopilot(messages, sharedEnv)
        : await callResponses(messages, sharedEnv)
    // The header tells the frontend whether this request was paid for. It
    // reads it to decide whether the day's quota was spent.
    res.setHeader('X-Quota-Exempt', effectiveExempt ? 'true' : 'false')
    return res.json({ content })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err instanceof Error ? err.message : 'Internal error' })
  }
})

app.post('/api/parse-url', async (req, res) => {
  setCors(res)
  try {
    const env = process.env as unknown as Record<string, string>
    const { valid } = validateAccessPassword(req, env)
    if (!valid) return res.status(401).json({ error: '访问密码错误' })

    const { url } = req.body

    // The host name is resolved here as well, so a name that points at the
    // server's own network is caught before the request is made. The
    // redirects that follow are checked by the shared extractor, and the
    // socket itself refuses to connect to a private address.
    const blocked = await blockedUrlReason(url)
    if (blocked === 'private') {
      return res.status(403).json({ error: '不允许访问内网地址', code: 'private' })
    }
    if (blocked === 'scheme') {
      return res.status(400).json({ error: '只支持 http 或 https 链接', code: 'scheme' })
    }
    if (blocked === 'unresolved') {
      return res.status(404).json({ error: `找不到这个网站：${url}`, code: 'not_found' })
    }

    // The same extractor the Cloudflare Pages Function uses, so the two
    // backends cannot disagree about what a URL resolves to. The page is
    // fetched by the server's own request, which does not follow redirects
    // itself: the extractor follows them one hop at a time, and only
    // connects to public addresses.
    const result = await parseUrlContent(url, (target, headers) =>
      fetchPageOnce(target, headers),
    )

    if (!result.ok) {
      return res.status(result.status).json({ error: result.error, code: result.code })
    }

    return res.json({ success: true, data: result.article })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err instanceof Error ? err.message : '解析失败' })
  }
})

/**
 * Tests a provider the user is about to save, so the first thing that says
 * whether the endpoint, the key and the model are right is not a drawing
 * that never comes.
 */
app.post('/api/test-llm', async (req, res) => {
  setCors(res)
  try {
    const env = process.env as unknown as Record<string, string>
    const { valid } = validateAccessPassword(req, env)
    if (!valid) return res.status(401).json({ ok: false, error: '访问密码错误' })

    const result = await testLLMConnection(req.body || {})
    res.json(result)
  } catch (err) {
    console.error(err)
    res.status(500).json({ ok: false, error: '测试失败，请稍后重试' })
  }
})

app.get('/api/health', (_req, res) => {
  setCors(res)
  res.json({ status: 'ok' })
})

app.post('/api/validate-diagram', async (req, res) => {
  setCors(res)
  try {
    const env = process.env as unknown as Record<string, string>
    const { valid } = validateAccessPassword(req, env)
    if (!valid) return res.status(401).json({ error: '访问密码错误' })

    const body = req.body || {}

    const outcome = await runDiagramValidation(
      body.imageData ?? '',
      process.env as unknown as Env,
      body.llmConfig,
    )

    if (!outcome.checked) {
      // A check that did not run is not a check that passed.
      return res.status(503).json({ error: outcome.error })
    }

    res.json(outcome.result)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err instanceof Error ? err.message : '检查失败' })
  }
})

const port = process.env.LOCAL_API_PORT ? Number(process.env.LOCAL_API_PORT) : 8790
const host = process.env.LOCAL_API_HOST || '0.0.0.0'

serveFrontend()
app.listen(port, host, () => console.log(`Local API server listening on http://${host}:${port}`))
