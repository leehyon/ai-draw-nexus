import express from 'express'
import fetch from 'node-fetch'
import bodyParser from 'body-parser'
import path from 'path'
import { existsSync } from 'node:fs'
import { callResponses } from '../../functions/api/_shared/ai-providers.ts'
import { streamResponses } from '../../functions/api/_shared/stream-responses.ts'
import { callCopilot, streamCopilot } from '../../functions/api/_shared/copilot.ts'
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

// Inline access password validator compatible with worker version
function validateAccessPassword(request: Request | Express.Request, env: Record<string, string> = {}) {
  // Express request header access
  // @ts-ignore
  const headers = (request as any).headers || (request as any).rawHeaders
  // try to get header
  // @ts-ignore
  const password = (request as any).headers?.['x-access-password'] || (request as any).get?.('X-Access-Password')
  const configuredPassword = env.ACCESS_PASSWORD

  if (!configuredPassword) {
    return { valid: true, exempt: false }
  }

  if (password) {
    if (password === configuredPassword) {
      return { valid: true, exempt: true }
    }
    return { valid: false, exempt: false }
  }

  return { valid: true, exempt: false }
}

const app = express()
app.use(bodyParser.json())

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

  app.use(express.static(distDir))
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    if (req.path.startsWith('/api/')) return next()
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
    const { valid } = validateAccessPassword(req as unknown as Request, env as unknown as Record<string, string>)
    if (!valid) return res.status(401).json({ error: '访问密码错误' })

    const body = req.body
    const llmConfig = body.llmConfig

    const effectiveEnv: Record<string, string> = { ...(process.env as Record<string, string>) }
    if (llmConfig && llmConfig.apiKey) {
      effectiveEnv.AI_PROVIDER = llmConfig.provider || effectiveEnv.AI_PROVIDER
      effectiveEnv.AI_BASE_URL = llmConfig.baseUrl || effectiveEnv.AI_BASE_URL
      effectiveEnv.AI_API_KEY = llmConfig.apiKey
      effectiveEnv.AI_MODEL_ID = llmConfig.modelId || effectiveEnv.AI_MODEL_ID
    }

    const provider = (effectiveEnv.AI_PROVIDER || 'openai').toLowerCase()
    const isCopilot = provider === 'copilot'

    // Provide sensible defaults for provider base URLs when not set
    if (!effectiveEnv.AI_BASE_URL && !isCopilot) {
      effectiveEnv.AI_BASE_URL = 'https://api.openai.com/v1'
    }

    // Every provider goes through the same adapters the Cloudflare Pages
    // Function uses, so local dev and production cannot disagree about which
    // provider answers or how the stream is shaped.
    const sharedEnv = effectiveEnv as unknown as Env
    const messages = (body.messages || []) as Message[]

    if (body.stream) {
      const upstream = isCopilot
        ? await streamCopilot(messages, sharedEnv, false)
        : await streamResponses(messages, sharedEnv, false)
      return pipeWebResponse(upstream, res)
    }

    const content = isCopilot
      ? await callCopilot(messages, sharedEnv)
      : await callResponses(messages, sharedEnv)
    return res.json({ content })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err instanceof Error ? err.message : 'Internal error' })
  }
})

app.post('/api/parse-url', async (req, res) => {
  setCors(res)
  try {
    const { url } = req.body
    if (!url) return res.status(400).json({ error: '请提供有效的 URL' })

    const response = await fetch(url, { redirect: 'follow' })
    if (!response.ok) return res.status(502).json({ error: `无法获取页面内容: ${response.status}` })
    const html = await response.text()
    return res.json({ success: true, data: { title: url, content: html, excerpt: '', siteName: new URL(url).hostname, url } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err instanceof Error ? err.message : '解析失败' })
  }
})

app.get('/api/health', (_req, res) => {
  setCors(res)
  res.json({ status: 'ok' })
})

const port = process.env.LOCAL_API_PORT ? Number(process.env.LOCAL_API_PORT) : 8790
const host = process.env.LOCAL_API_HOST || '0.0.0.0'

serveFrontend()
app.listen(port, host, () => console.log(`Local API server listening on http://${host}:${port}`))
