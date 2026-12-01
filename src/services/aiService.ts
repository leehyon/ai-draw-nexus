import type { PayloadMessage, ChatRequest } from '@/types'
import { quotaService } from './quotaService'
import { t } from '@/i18n/locale'
import type { MessagePath } from '@/i18n/types.ts'
import { resolveAppUrl } from '@/lib/basePath'

/**
 * Where the API lives.
 *
 * An absolute address (the Cloudflare Worker) is used as it is. A path is
 * relative to the app's own prefix, so a deployment under a subpath reaches
 * its API under that prefix.
 */
const API_BASE_URL = resolveAppUrl(import.meta.env.VITE_API_BASE_URL, 'api', import.meta.env.BASE_URL)

/**
 * 获取请求头（包含访问密码和 LLM 配置）
 */
function getHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  // 优先使用访问密码
  const password = quotaService.getAccessPassword()
  if (password) {
    headers['X-Access-Password'] = password
  }
  // 如果没有访问密码，检查是否有自定义 LLM 配置
  const llmConfig = quotaService.getLLMConfig()
  if (llmConfig && llmConfig.apiKey) {
    headers['X-Custom-LLM'] = 'true'
  }
  return headers
}

/**
 * 检查配额并在需要时消耗
 */
function checkAndConsumeQuota(response: Response): void {
  const quotaExempt = response.headers.get('X-Quota-Exempt')
  // 只有当不免除配额时才消耗
  if (quotaExempt !== 'true') {
    quotaService.consumeQuota()
  }
}

/**
 * 检查是否有足够配额（有密码或自定义 LLM 配置时跳过检查）
 */
function ensureQuotaAvailable(): void {
  // 优先检查访问密码，其次检查 LLM 配置
  if (quotaService.hasAccessPassword() || quotaService.hasLLMConfig()) {
    return
  }
  if (!quotaService.hasQuotaRemaining()) {
    throw new Error(t('ai.quotaUsedUp'))
  }
}

/**
 * 构建请求体（包含 LLM 配置，如果有的话）
 *
 * 自定义配置总是随请求带上去：同时设置了访问密码和自定义配置时，自定义
 * 配置优先——它说的是用哪个模型，访问密码说的是能不能进门。
 */
function buildRequestBody(messages: PayloadMessage[], stream = false): object {
  const body: Record<string, unknown> = { messages, stream }

  const llmConfig = quotaService.getLLMConfig()
  if (llmConfig) {
    body.llmConfig = llmConfig
  }

  return body
}

interface ParseUrlResponse {
  success: boolean
  data?: {
    title: string
    content: string
    excerpt: string
    siteName: string
    url: string
    charCount?: number
  }
  error?: string
  /** Why the page could not be read. */
  code?: string
}

/**
 * The reason a page could not be read, in the reader's language.
 *
 * The server names the cause with a code and sends its text along; the code
 * is what the message is built from, so the user is told what to do about it
 * instead of being shown the server's wording.
 */
const URL_ERROR_MESSAGE_KEYS: Record<string, MessagePath> = {
  invalid_url: 'url.invalidUrl',
  scheme: 'url.scheme',
  private: 'url.private',
  not_found: 'url.notFound',
  http_error: 'url.httpError',
  timeout: 'url.timeout',
  pdf: 'url.pdf',
  too_large: 'url.tooLarge',
  too_long: 'url.tooLong',
  no_content: 'url.noContent',
}

/**
 * The message the user is shown when a page could not be read.
 *
 * The server's own text is the fallback: a code it does not know about
 * should still say something.
 */
export function urlErrorMessage(code?: string, fallback?: string): string {
  if (code && URL_ERROR_MESSAGE_KEYS[code]) return t(URL_ERROR_MESSAGE_KEYS[code])
  return fallback?.trim() || t('url.unreadable')
}

/** What the visual check found in the rendered diagram. */
export interface DiagramValidationResult {
  valid: boolean
  issues: Array<{
    type: 'overlap' | 'edge_routing' | 'text' | 'layout' | 'rendering'
    severity: 'critical' | 'warning'
    description: string
  }>
  suggestions: string[]
}

/**
 * Parse SSE data line and extract content
 */
function parseSSELine(line: string): string | null {
  let data = line

  // Handle SSE format (data: prefix)
  if (line.startsWith('data: ')) {
    data = line.slice(6)
  }

  if (data === '[DONE]') return null

  try {
    const parsed = JSON.parse(data)
    // Handle OpenAI format
    if (parsed.choices?.[0]?.delta?.content) {
      return parsed.choices[0].delta.content
    }
    // Handle simple format
    if (parsed.content) {
      return parsed.content
    }
    // Handle text field
    if (parsed.text) {
      return parsed.text
    }
  } catch {
    // Not JSON, return raw data if it has content
    if (data.trim()) {
      return data
    }
  }
  return null
}

/**
 * AI Service for communicating with the backend
 */
export const aiService = {
  /**
   * Send chat messages to AI and get response (non-streaming)
   */
  async chat(messages: PayloadMessage[]): Promise<string> {
    ensureQuotaAvailable()

    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(buildRequestBody(messages, false)),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`AI request failed: ${error}`)
    }

    checkAndConsumeQuota(response)

    const data = await response.json()
    return data.content || data.message || ''
  },

  /**
   * Stream chat response with SSE support
   * @param messages - The messages to send
   * @param onChunk - Callback for each content chunk
   * @param onComplete - Optional callback when streaming completes
   * @returns The full accumulated content
   */
  async streamChat(
    messages: PayloadMessage[],
    onChunk: (chunk: string, accumulated: string) => void,
    onComplete?: (content: string) => void
  ): Promise<string> {
    ensureQuotaAvailable()

    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(buildRequestBody(messages, true)),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`AI request failed: ${error}`)
    }

    // 流式请求成功后检查并消耗配额
    checkAndConsumeQuota(response)

    const reader = response.body?.getReader()
    if (!reader) {
      throw new Error('Failed to get response reader')
    }

    const decoder = new TextDecoder()
    let fullContent = ''
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })

        // Process complete lines
        const lines = buffer.split('\n')
        buffer = lines.pop() || '' // Keep incomplete line in buffer

        for (const line of lines) {
          const trimmedLine = line.trim()
          if (!trimmedLine) continue

          const content = parseSSELine(trimmedLine)
          if (content) {
            fullContent += content
            onChunk(content, fullContent)
          }
        }
      }

      // Process remaining buffer
      if (buffer.trim()) {
        const content = parseSSELine(buffer.trim())
        if (content) {
          fullContent += content
          onChunk(content, fullContent)
        }
      }
    } finally {
      reader.releaseLock()
    }

    onComplete?.(fullContent)
    return fullContent
  },

  /**
   * Tests whether a provider answers.
   *
   * The endpoint, the key and the model are checked before they are saved,
   * so the first thing that says whether they are right is not a drawing
   * that never comes.
   */
  async testLLM(config: {
    provider: string
    baseUrl: string
    apiKey: string
    modelId: string
  }): Promise<{ ok: boolean; message?: string; error?: string }> {
    const response = await fetch(`${API_BASE_URL}/test-llm`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(config),
    })

    return await response.json().catch(() => ({
      ok: false,
      error: t('ai.testFailed', { status: response.status }),
    }))
  },

  /**
   * Parse URL content and convert to markdown
   */
  async parseUrl(url: string): Promise<ParseUrlResponse> {
    const response = await fetch(`${API_BASE_URL}/parse-url`, {
      method: 'POST',
      // The endpoint asks for the same password the chat does.
      headers: getHeaders(),
      body: JSON.stringify({ url }),
    })

    // The server may answer with something that is not JSON (a gateway
    // error, a page that is not the app). The reason is read from what came
    // back, not assumed.
    const data: ParseUrlResponse = await response.json().catch(() => ({
      success: false,
      error: t('ai.parseFailed', { status: response.status }),
    }))

    if (!response.ok || !data.success) {
      throw new Error(urlErrorMessage(data.code, data.error))
    }

    return data
  },

  /**
   * Ask the model to look at the rendered diagram.
   *
   * The check is a question about the picture, not about the code, so it
   * goes to its own endpoint. A check that could not run is reported as
   * such: it never comes back as "the diagram is fine".
   */
  async validateDiagram(imageData: string): Promise<DiagramValidationResult> {
    const body: Record<string, unknown> = { imageData }

    // A custom model configuration goes with it, so the check runs on the
    // same model the diagram was drawn with. The custom configuration wins
    // over the server's own, so it goes along even when there is a password.
    const llmConfig = quotaService.getLLMConfig()
    if (llmConfig) body.llmConfig = llmConfig

    const response = await fetch(`${API_BASE_URL}/validate-diagram`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Diagram check failed: ${error}`)
    }

    return await response.json() as DiagramValidationResult
  },
}
