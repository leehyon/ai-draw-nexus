/**
 * Tests whether a provider answers.
 *
 * The form asks the user to type an endpoint, a key and a model before
 * saving them; without a test the first thing that says whether they are
 * right is a drawing that never comes. The test is one small request on the
 * OpenAI Responses API — the protocol the app speaks — so what it proves is
 * what the app will do.
 */
import { extractResponsesText } from './responses.ts'
import { buildAnthropicBody, extractAnthropicText } from './anthropic.ts'

export interface TestLLMRequest {
  /** The chosen provider; it decides which protocol is spoken. */
  provider?: string
  baseUrl?: string
  apiKey?: string
  modelId?: string
}

export interface TestLLMResult {
  /** Whether the provider answered. */
  ok: boolean
  /** What the model answered, when it answered. */
  message?: string
  /** Why the connection failed. */
  error?: string
}

/**
 * How long the provider has to answer.
 *
 * A local model may have to be loaded into memory first, which takes a
 * minute on a machine without a graphics card; a timeout that is too
 * short would tell the user the connection is broken when it is only slow.
 */
const TEST_TIMEOUT_MS = 60000

export async function testLLMConnection(
  request: TestLLMRequest,
): Promise<TestLLMResult> {
  const baseUrl = (request.baseUrl ?? '').trim().replace(/\/+$/, '')
  const modelId = (request.modelId ?? '').trim()
  const apiKey = (request.apiKey ?? '').trim()

  if (!baseUrl) return { ok: false, error: '请填写 Base URL' }
  if (!modelId) return { ok: false, error: '请填写模型 ID' }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TEST_TIMEOUT_MS)

  // Anthropic has its own protocol; the rest speak the OpenAI Responses API.
  const isAnthropic = (request.provider || '').toLowerCase() === 'anthropic'
  const url = isAnthropic ? `${baseUrl}/messages` : `${baseUrl}/responses`

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: isAnthropic
        ? {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          }
        : {
            'Content-Type': 'application/json',
            // A local model needs no key, so the header is only sent when
            // there is one.
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
      body: isAnthropic
        ? JSON.stringify(
            buildAnthropicBody(
              [{ role: 'user', content: 'Reply with the word OK.' }],
              modelId,
              false,
            ),
          )
        : JSON.stringify({
            model: modelId,
            input: 'Reply with the word OK.',
            max_output_tokens: 16,
            stream: false,
          }),
      signal: controller.signal,
    })

    if (!response.ok) {
      return { ok: false, error: await describeFailure(response) }
    }

    const data = await response.json()
    const answer = (
      isAnthropic ? extractAnthropicText(data) : extractResponsesText(data)
    ).trim()

    return {
      ok: true,
      message: answer ? answer.slice(0, 200) : '连接成功，模型没有回答内容',
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { ok: false, error: `连接超时（${TEST_TIMEOUT_MS / 1000} 秒）` }
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : '连接失败',
    }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The reason an answer was not a success, in the reader's language.
 *
 * The provider's own message is kept — it says what is wrong with the key
 * or the model — and the status is named next to it.
 */
async function describeFailure(response: Response): Promise<string> {
  let detail = ''

  try {
    const text = await response.text()
    try {
      const parsed = JSON.parse(text) as {
        error?: { message?: string; type?: string }
        message?: string
      }
      detail = parsed?.error?.message || parsed?.message || parsed?.error?.type || ''
    } catch {
      // Not JSON: the text itself is the reason.
      detail = text
    }
  } catch {
    // No body to read.
  }

  const hint =
    response.status === 401 || response.status === 403
      ? '（密钥无效或没有权限）'
      : response.status === 404
        ? '（地址或模型不存在）'
        : response.status === 429
          ? '（请求太频繁）'
          : ''

  const reason = detail.slice(0, 300)
  return `HTTP ${response.status}${hint}${reason ? '：' + reason : ''}`
}
