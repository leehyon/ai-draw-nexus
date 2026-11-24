/**
 * Provider test for the GitHub Copilot adapter.
 *
 * The transport is stubbed — no network, no credentials. These assertions fail
 * when Copilot changes a required header, a parameter name, or the shape of
 * the Responses API.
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

/** The stubs every test needs before the request itself. */
function copilotPreamble(catalog?: Array<{ id: string; supported_endpoints?: string[] }>) {
  return [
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
        body: { data: catalog ?? [{ id: 'gpt-6-luna', supported_endpoints: ['/responses'] }] },
      }),
    },
  ]
}

const baseEnv = {
  AI_PROVIDER: 'copilot',
  AI_BASE_URL: '',
  AI_API_KEY: GITHUB_TOKEN,
  AI_MODEL_ID: 'gpt-6-luna',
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
        body: { data: [{ id: 'gpt-6-luna', supported_endpoints: ['/responses'] }] },
      }),
    },
    {
      match: '/responses',
      handler: () => ({
        status: 200,
        body: { output: [{ content: [{ type: 'output_text', text: 'hello from copilot' }] }] },
      }),
    },
  ])

  const content = await callCopilot([{ role: 'user', content: 'hi' }], baseEnv as never)

  assert.equal(content, 'hello from copilot')

  const responses = calls.find((c) => c.url.includes('/responses'))
  assert.ok(responses, 'expected a /responses request')
  assert.equal(responses.url, 'https://api.business.githubcopilot.com/responses')
  assert.equal(headersOf(responses).Authorization, `Bearer ${COPILOT_TOKEN}`)
  assert.equal(headersOf(responses)['Editor-Version'], 'vscode/1.95.0')
  assert.equal(headersOf(responses)['Copilot-Integration-Id'], 'vscode-chat')
  assert.equal(headersOf(responses)['OpenAI-Intent'], 'responses')
  assert.ok(headersOf(responses)['User-Agent']?.startsWith('GitHubCopilotChat/'))
})

test('falls back to the raw GitHub token when the exchange is forbidden', async () => {
  const calls = stubFetch([
    ...copilotPreamble(),
    {
      match: '/responses',
      handler: () => ({ status: 200, body: { output_text: 'ok' } }),
    },
  ])

  const content = await callCopilot([{ role: 'user', content: 'hi' }], baseEnv as never)
  assert.equal(content, 'ok')

  const responses = calls.find((c) => c.url.includes('/responses'))
  assert.equal(headersOf(responses).Authorization, `Bearer ${GITHUB_TOKEN}`)
})

test('every request goes to /responses with the responses body shape', async () => {
  const calls = stubFetch([
    ...copilotPreamble(),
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
    baseEnv as never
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

test('never posts to /chat/completions', async () => {
  const calls = stubFetch([
    ...copilotPreamble(),
    {
      match: '/responses',
      handler: () => ({ status: 200, body: { output_text: 'ok' } }),
    },
  ])

  await callCopilot([{ role: 'user', content: 'hi' }], baseEnv as never)

  assert.equal(
    calls.find((c) => c.url.includes('/chat/completions')),
    undefined,
    'the chat/completions endpoint must not be used'
  )
})

test('sends no output cap, so reasoning models are not rejected', async () => {
  const calls = stubFetch([
    ...copilotPreamble(),
    {
      match: '/responses',
      handler: () => ({ status: 200, body: { output_text: 'ok' } }),
    },
  ])

  await callCopilot([{ role: 'user', content: 'hi' }], baseEnv as never)

  const responses = calls.find((c) => c.url.includes('/responses'))
  const body = bodyOf(responses)
  assert.equal('max_tokens' in body, false, 'max_tokens is rejected by reasoning models')
  assert.equal('temperature' in body, false, 'only the default temperature is supported')
})

test('explains that a chat-only model is not reachable', async () => {
  stubFetch([
    ...copilotPreamble([{ id: 'gpt-4.1', supported_endpoints: ['/chat/completions'] }]),
    {
      match: '/responses',
      handler: () => ({
        status: 400,
        body: {
          error: {
            message: 'model "gpt-4.1" is not accessible via the /responses endpoint',
            code: 'unsupported_api_for_model',
          },
        },
      }),
    },
  ])

  await assert.rejects(
    () => callCopilot([{ role: 'user', content: 'hi' }], { ...baseEnv, AI_MODEL_ID: 'gpt-4.1' } as never),
    /only available on \/chat\/completions/
  )
})

test('re-emits a responses stream in the app SSE shape', async () => {
  const sse =
    'event: response.created\ndata: {"type":"response.created"}\n\n' +
    'event: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"Hel"}\n\n' +
    'event: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"lo"}\n\n' +
    'event: response.completed\ndata: {"type":"response.completed"}\n\n'

  stubFetch([
    ...copilotPreamble(),
    {
      match: '/responses',
      handler: () => ({ status: 200, text: sse }),
    },
  ])

  const response = await streamCopilot([{ role: 'user', content: 'hi' }], baseEnv as never)
  const text = await response.text()

  assert.equal(text, 'data: {"content":"Hel"}\n\ndata: {"content":"lo"}\n\n')
})

test('surfaces the provider error message instead of a generic failure', async () => {
  stubFetch([
    ...copilotPreamble(),
    {
      match: '/responses',
      handler: () => ({ status: 404, body: { error: { message: 'model not found' } } }),
    },
  ])

  await assert.rejects(
    () => callCopilot([{ role: 'user', content: 'hi' }], baseEnv as never),
    /model not found/
  )
})
