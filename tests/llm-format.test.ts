/**
 * Provider test for the custom LLM endpoint formats.
 *
 * The transports are stubbed — no network, no credentials. These assertions
 * fail when the format selection stops choosing the right adapter, or when
 * an adapter starts posting to the wrong path or sending the wrong auth
 * header.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { resolveAdapter } from '../functions/api/_shared/adapter.ts'
import { callOpenAI, callAnthropic } from '../functions/api/_shared/ai-providers.ts'
import type { Env } from '../functions/api/_shared/types.ts'

interface StubCall {
  url: string
  init: RequestInit
}

const originalFetch = globalThis.fetch

/**
 * Installs a fetch stub. `routes` maps a URL substring to a handler.
 * Unmatched URLs fail loudly so a wrong endpoint cannot pass silently.
 */
function stubFetch(routes: Array<{ match: string; handler: (url: string, init: RequestInit) => unknown }>) {
  const calls: StubCall[] = []

  globalThis.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url, init })

    for (const route of routes) {
      if (url.includes(route.match)) {
        const result = route.handler(url, init)
        const text = typeof result === 'string' ? result : JSON.stringify(result)
        return new Response(text, { status: 200 })
      }
    }
    throw new Error(`unstubbed request: ${url}`)
  }) as typeof globalThis.fetch

  return calls
}

function headersOf(call: StubCall): Record<string, string> {
  return (call.init.headers ?? {}) as Record<string, string>
}

/**
 * Header lookup is case-insensitive, as HTTP header names are. The adapters
 * spell them differently from each other (`Authorization` vs `x-api-key`).
 */
function headerOf(call: StubCall, name: string): string | undefined {
  const headers = headersOf(call)
  const wanted = name.toLowerCase()
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return value
  }
  return undefined
}

function envFor(baseUrl: string): Env {
  return {
    AI_PROVIDER: 'openai',
    AI_BASE_URL: baseUrl,
    AI_API_KEY: 'test-key',
    AI_MODEL_ID: 'test-model',
  }
}

test.afterEach(() => {
  globalThis.fetch = originalFetch
})

test('resolveAdapter picks the openai adapter by default', () => {
  assert.equal(resolveAdapter('openai'), 'openai')
  assert.equal(resolveAdapter('deepseek'), 'openai')
  assert.equal(resolveAdapter(undefined), 'openai')
  assert.equal(resolveAdapter(''), 'openai')
})

test('resolveAdapter picks the anthropic adapter for the anthropic format', () => {
  assert.equal(resolveAdapter('deepseek', 'anthropic'), 'anthropic')
  assert.equal(resolveAdapter('openai', 'anthropic'), 'anthropic')
})

test('resolveAdapter keeps copilot on its own adapter regardless of format', () => {
  assert.equal(resolveAdapter('copilot'), 'copilot')
  assert.equal(resolveAdapter('copilot', 'anthropic'), 'copilot')
  assert.equal(resolveAdapter('copilot', 'openai'), 'copilot')
})

test('resolveAdapter honours a legacy provider named anthropic', () => {
  assert.equal(resolveAdapter('anthropic'), 'anthropic')
  assert.equal(resolveAdapter('anthropic', 'openai'), 'anthropic')
})

test('a stale custom provider still takes its adapter from the format', () => {
  // The UI no longer offers a "custom" provider, but a config saved while it
  // existed can still reach the backend.
  assert.equal(resolveAdapter('custom', 'openai'), 'openai')
  assert.equal(resolveAdapter('custom', 'anthropic'), 'anthropic')
  // A custom endpoint without a stated format falls back to OpenAI.
  assert.equal(resolveAdapter('custom'), 'openai')
})

test('the openai format posts to /chat/completions with a bearer token', async () => {
  const calls = stubFetch([
    {
      match: '/chat/completions',
      handler: () => ({ choices: [{ message: { content: 'ok' } }] }),
    },
  ])

  const content = await callOpenAI([{ role: 'user', content: 'hi' }], envFor('https://example.com/v1'))

  assert.equal(content, 'ok')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://example.com/v1/chat/completions')
  assert.equal(headerOf(calls[0], 'authorization'), 'Bearer test-key')
})

test('the anthropic format posts to /messages with an x-api-key header', async () => {
  const calls = stubFetch([
    {
      match: '/messages',
      handler: () => ({ content: [{ type: 'text', text: 'ok' }] }),
    },
  ])

  const content = await callAnthropic(
    [{ role: 'user', content: 'hi' }],
    envFor('https://example.com/anthropic/v1')
  )

  assert.equal(content, 'ok')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://example.com/anthropic/v1/messages')
  assert.equal(headerOf(calls[0], 'x-api-key'), 'test-key')
  assert.equal(headerOf(calls[0], 'anthropic-version'), '2023-06-01')
  assert.equal(headerOf(calls[0], 'authorization'), undefined)
})

test('the anthropic adapter sends the system prompt as a top-level field', async () => {
  const calls = stubFetch([
    {
      match: '/messages',
      handler: () => ({ content: [{ type: 'text', text: 'ok' }] }),
    },
  ])

  await callAnthropic(
    [
      { role: 'system', content: 'be brief' },
      { role: 'user', content: 'hi' },
    ],
    envFor('https://example.com/v1')
  )

  const body = JSON.parse(String(calls[0].init.body)) as Record<string, unknown>
  assert.equal(body.system, 'be brief')
  assert.equal(body.max_tokens, 64000)
  assert.deepEqual(body.messages, [{ role: 'user', content: 'hi' }])
})
