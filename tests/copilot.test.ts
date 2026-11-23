/**
 * Provider test for the GitHub Copilot adapter.
 *
 * The transport is stubbed — no network, no credentials. These assertions fail
 * when Copilot changes a required header, a parameter name, or the shape of
 * either endpoint family.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  callCopilot,
  streamCopilot,
  resetCopilotCache,
} from '../functions/api/_shared/copilot.ts'

const GITHUB_TOKEN = 'gho_test_token'
const COPILOT_TOKEN = 'copilot_session_token'

interface StubCall {
  url: string
  init: RequestInit
}

interface StubResponse {
  status: number
  body: unknown
  text?: string
}

const originalFetch = globalThis.fetch

/**
 * Installs a fetch stub. `routes` maps a URL substring to a handler.
 * Unmatched URLs fail loudly so a wrong endpoint cannot pass silently.
 */
function stubFetch(routes: Array<{ match: string; handler: (url: string, init: RequestInit) => StubResponse }>) {
  const calls: StubCall[] = []

  globalThis.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url, init })

    for (const route of routes) {
      if (url.includes(route.match)) {
        const result = route.handler(url, init)
        const text = result.text !== undefined ? result.text : JSON.stringify(result.body)
        return new Response(text, { status: result.status })
      }
    }
    throw new Error(`unstubbed request: ${url}`)
  }) as typeof globalThis.fetch

  return calls
}

function bodyOf(call: StubCall): Record<string, unknown> {
  return JSON.parse(String(call.init.body))
}

function headersOf(call: StubCall): Record<string, string> {
  return (call.init.headers || {}) as Record<string, string>
}

const baseEnv = {
  AI_PROVIDER: 'copilot',
  AI_BASE_URL: '',
  AI_API_KEY: GITHUB_TOKEN,
  AI_MODEL_ID: 'gpt-4.1',
}

test.afterEach(() => {
  globalThis.fetch = originalFetch
  resetCopilotCache()
})

test('exchanges a GitHub token and talks to the account-scoped endpoint', async () => {
  const calls = stubFetch([
    {
      match: '/copilot_internal/v2/token',
      handler: () => ({
        status: 200,
        body: { token: COPILOT_TOKEN, expires_at: Math.floor(Date.now() / 1000) + 1800 },
      }),
    },
    {
      match: '/copilot_internal/user',
      handler: () => ({
        status: 200,
        body: { endpoints: { api: 'https://api.business.githubcopilot.com' } },
      }),
    },
    {
      match: '/models',
      handler: () => ({
        status: 200,
        body: { data: [{ id: 'gpt-4.1', supported_endpoints: ['/chat/completions'] }] },
      }),
    },
    {
      match: '/chat/completions',
      handler: () => ({
        status: 200,
        body: { choices: [{ message: { content: 'hello from copilot' } }] },
      }),
    },
  ])

  const content = await callCopilot(
    [{ role: 'user', content: 'hi' }],
    baseEnv as never
  )

  assert.equal(content, 'hello from copilot')

  const chat = calls.find((c) => c.url.includes('/chat/completions'))
  assert.ok(chat, 'expected a chat/completions request')
  assert.equal(chat.url, 'https://api.business.githubcopilot.com/chat/completions')
  assert.equal(headersOf(chat).Authorization, `Bearer ${COPILOT_TOKEN}`)
  assert.equal(headersOf(chat)['Editor-Version'], 'vscode/1.95.0')
  assert.equal(headersOf(chat)['Copilot-Integration-Id'], 'vscode-chat')
  assert.ok(headersOf(chat)['User-Agent']?.startsWith('GitHubCopilotChat/'))
})

test('falls back to the raw GitHub token when the exchange is forbidden', async () => {
  const calls = stubFetch([
    {
      match: '/copilot_internal/v2/token',
      handler: () => ({ status: 403, body: { message: 'Forbidden' } }),
    },
    {
      match: '/copilot_internal/user',
      handler: () => ({
        status: 200,
        body: { endpoints: { api: 'https://api.business.githubcopilot.com' } },
      }),
    },
    {
      match: '/models',
      handler: () => ({
        status: 200,
        body: { data: [{ id: 'gpt-4.1', supported_endpoints: ['/chat/completions'] }] },
      }),
    },
    {
      match: '/chat/completions',
      handler: () => ({ status: 200, body: { choices: [{ message: { content: 'ok' } }] } }),
    },
  ])

  const content = await callCopilot([{ role: 'user', content: 'hi' }], baseEnv as never)
  assert.equal(content, 'ok')

  const chat = calls.find((c) => c.url.includes('/chat/completions'))
  assert.equal(headersOf(chat).Authorization, `Bearer ${GITHUB_TOKEN}`)
})

test('routes a responses-only model to /responses with the responses body shape', async () => {
  const calls = stubFetch([
    {
      match: '/copilot_internal/v2/token',
      handler: () => ({ status: 403, body: {} }),
    },
    {
      match: '/copilot_internal/user',
      handler: () => ({
        status: 200,
        body: { endpoints: { api: 'https://api.business.githubcopilot.com' } },
      }),
    },
    {
      match: '/models',
      handler: () => ({
        status: 200,
        body: { data: [{ id: 'gpt-6-luna', supported_endpoints: ['/responses'] }] },
      }),
    },
    {
      match: '/responses',
      handler: () => ({
        status: 200,
        body: { output: [{ content: [{ type: 'output_text', text: 'luna says hi' }] }] },
      }),
    },
  ])

  const content = await callCopilot(
    [
      { role: 'system', content: 'be terse' },
      { role: 'user', content: 'hi' },
    ],
    { ...baseEnv, AI_MODEL_ID: 'gpt-6-luna' } as never
  )

  assert.equal(content, 'luna says hi')

  const responses = calls.find((c) => c.url.includes('/responses'))
  assert.ok(responses, 'expected a /responses request')
  assert.equal(responses.url, 'https://api.business.githubcopilot.com/responses')
  assert.equal(headersOf(responses)['OpenAI-Intent'], 'responses')

  const body = bodyOf(responses)
  assert.equal(body.model, 'gpt-6-luna')
  assert.equal(body.instructions, 'be terse')
  assert.ok(Array.isArray(body.input), 'input must be an array')
  assert.equal((body.input as Array<Record<string, unknown>>)[0].content, 'hi')
  assert.equal('messages' in body, false, 'responses must not carry a messages field')
})

test('sends no output cap, so reasoning models are not rejected', async () => {
  const calls = stubFetch([
    {
      match: '/copilot_internal/v2/token',
      handler: () => ({ status: 403, body: {} }),
    },
    {
      match: '/copilot_internal/user',
      handler: () => ({
        status: 200,
        body: { endpoints: { api: 'https://api.business.githubcopilot.com' } },
      }),
    },
    {
      match: '/models',
      handler: () => ({
        status: 200,
        body: { data: [{ id: 'gpt-4.1', supported_endpoints: ['/chat/completions'] }] },
      }),
    },
    {
      match: '/chat/completions',
      handler: () => ({ status: 200, body: { choices: [{ message: { content: 'ok' } }] } }),
    },
  ])

  await callCopilot([{ role: 'user', content: 'hi' }], baseEnv as never)

  const chat = calls.find((c) => c.url.includes('/chat/completions'))
  const body = bodyOf(chat)
  assert.equal('max_tokens' in body, false, 'max_tokens is rejected by reasoning models')
  assert.equal('temperature' in body, false, 'only the default temperature is supported')
})

test('retries on the other endpoint family when the model is not reachable there', async () => {
  let chatAttempts = 0
  const calls = stubFetch([
    {
      match: '/copilot_internal/v2/token',
      handler: () => ({ status: 403, body: {} }),
    },
    {
      match: '/copilot_internal/user',
      handler: () => ({
        status: 200,
        body: { endpoints: { api: 'https://api.business.githubcopilot.com' } },
      }),
    },
    {
      // The catalog is unreachable, so the family must be learned from the error.
      match: '/models',
      handler: () => ({ status: 500, body: {} }),
    },
    {
      match: '/chat/completions',
      handler: () => {
        chatAttempts += 1
        return {
          status: 400,
          body: {
            error: {
              message: 'model "gpt-6-luna" is not accessible via the /chat/completions endpoint',
              code: 'unsupported_api_for_model',
            },
          },
        }
      },
    },
    {
      match: '/responses',
      handler: () => ({
        status: 200,
        body: { output: [{ content: [{ type: 'output_text', text: 'recovered' }] }] },
      }),
    },
  ])

  const content = await callCopilot(
    [{ role: 'user', content: 'hi' }],
    { ...baseEnv, AI_MODEL_ID: 'gpt-6-luna' } as never
  )

  assert.equal(content, 'recovered')
  assert.equal(chatAttempts, 1)
  assert.ok(calls.find((c) => c.url.includes('/responses')), 'expected a retry on /responses')
})

test('re-emits a chat/completions stream in the app SSE shape', async () => {
  const sse =
    'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n' +
    'data: {"choices":[{"delta":{"content":"lo"}}]}\n\n' +
    'data: [DONE]\n\n'

  stubFetch([
    {
      match: '/copilot_internal/v2/token',
      handler: () => ({ status: 403, body: {} }),
    },
    {
      match: '/copilot_internal/user',
      handler: () => ({
        status: 200,
        body: { endpoints: { api: 'https://api.business.githubcopilot.com' } },
      }),
    },
    {
      match: '/models',
      handler: () => ({
        status: 200,
        body: { data: [{ id: 'gpt-4.1', supported_endpoints: ['/chat/completions'] }] },
      }),
    },
    {
      match: '/chat/completions',
      handler: () => ({ status: 200, text: sse }),
    },
  ])

  const response = await streamCopilot([{ role: 'user', content: 'hi' }], baseEnv as never)
  const text = await response.text()

  assert.equal(text, 'data: {"content":"Hel"}\n\ndata: {"content":"lo"}\n\ndata: [DONE]\n\n')
})

test('re-emits a responses stream in the app SSE shape', async () => {
  const sse =
    'event: response.created\ndata: {"type":"response.created"}\n\n' +
    'event: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"Hel"}\n\n' +
    'event: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"lo"}\n\n' +
    'event: response.completed\ndata: {"type":"response.completed"}\n\n'

  stubFetch([
    {
      match: '/copilot_internal/v2/token',
      handler: () => ({ status: 403, body: {} }),
    },
    {
      match: '/copilot_internal/user',
      handler: () => ({
        status: 200,
        body: { endpoints: { api: 'https://api.business.githubcopilot.com' } },
      }),
    },
    {
      match: '/models',
      handler: () => ({
        status: 200,
        body: { data: [{ id: 'gpt-6-luna', supported_endpoints: ['/responses'] }] },
      }),
    },
    {
      match: '/responses',
      handler: () => ({ status: 200, text: sse }),
    },
  ])

  const response = await streamCopilot(
    [{ role: 'user', content: 'hi' }],
    { ...baseEnv, AI_MODEL_ID: 'gpt-6-luna' } as never
  )
  const text = await response.text()

  assert.equal(text, 'data: {"content":"Hel"}\n\ndata: {"content":"lo"}\n\n')
})

test('surfaces the provider error message instead of a generic failure', async () => {
  stubFetch([
    {
      match: '/copilot_internal/v2/token',
      handler: () => ({ status: 403, body: {} }),
    },
    {
      match: '/copilot_internal/user',
      handler: () => ({
        status: 200,
        body: { endpoints: { api: 'https://api.business.githubcopilot.com' } },
      }),
    },
    {
      match: '/models',
      handler: () => ({
        status: 200,
        body: { data: [{ id: 'gpt-4.1', supported_endpoints: ['/chat/completions'] }] },
      }),
    },
    {
      match: '/chat/completions',
      handler: () => ({ status: 404, body: { error: { message: 'model not found' } } }),
    },
  ])

  await assert.rejects(
    () => callCopilot([{ role: 'user', content: 'hi' }], baseEnv as never),
    /model not found/
  )
})
