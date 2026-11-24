/**
 * Provider test for the OpenAI Responses API adapter.
 *
 * The transport is stubbed — no network, no credentials. These assertions
 * fail when the adapter posts to the wrong path, sends the wrong body
 * shape, or reads the answer out of the response wrongly.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { callResponses } from '../functions/api/_shared/ai-providers.ts'
import {
  buildResponsesBody,
  extractResponsesText,
  extractResponsesDelta,
} from '../functions/api/_shared/responses.ts'
import type { Env, Message } from '../functions/api/_shared/types.ts'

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

function headerOf(call: StubCall, name: string): string | undefined {
  const headers = (call.init.headers ?? {}) as Record<string, string>
  const wanted = name.toLowerCase()
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return value
  }
  return undefined
}

function bodyOf(call: StubCall): Record<string, unknown> {
  return JSON.parse(String(call.init.body))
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

test('the request posts to /responses with a bearer token', async () => {
  const calls = stubFetch([
    {
      match: '/responses',
      handler: () => ({ output_text: 'ok' }),
    },
  ])

  const content = await callResponses([{ role: 'user', content: 'hi' }], envFor('https://example.com/v1'))

  assert.equal(content, 'ok')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://example.com/v1/responses')
  assert.equal(headerOf(calls[0], 'authorization'), 'Bearer test-key')
})

test('the system prompt is sent as instructions, not as a message', () => {
  const body = buildResponsesBody(
    [
      { role: 'system', content: 'be brief' },
      { role: 'user', content: 'hi' },
      { role: 'assistant', content: 'hello' },
    ],
    'test-model',
    false
  )

  assert.equal(body.instructions, 'be brief')
  assert.deepEqual(body.input, [
    { role: 'user', content: 'hi' },
    { role: 'assistant', content: 'hello' },
  ])
  assert.equal(body.model, 'test-model')
  assert.equal(body.stream, false)
})

test('a request without a system prompt carries no instructions', () => {
  const body = buildResponsesBody([{ role: 'user', content: 'hi' }], 'test-model', false)
  assert.equal(body.instructions, undefined)
})

test('image parts become input_image blocks', () => {
  const body = buildResponsesBody(
    [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'what is this' },
          { type: 'image_url', image_url: { url: 'https://example.com/a.png' } },
        ],
      },
    ],
    'test-model',
    false
  )

  assert.deepEqual(body.input, [
    {
      role: 'user',
      content: [
        { type: 'input_text', text: 'what is this' },
        { type: 'input_image', image_url: 'https://example.com/a.png' },
      ],
    },
  ])
})

test('the text is read from output_text when present', () => {
  assert.equal(extractResponsesText({ output_text: 'hello' }), 'hello')
})

test('the text is collected from the output items when output_text is absent', () => {
  const data = {
    output: [
      { content: [{ type: 'output_text', text: 'part one ' }] },
      { content: [{ type: 'output_text', text: 'part two' }] },
    ],
  }
  assert.equal(extractResponsesText(data), 'part one part two')
})

test('only the output_text delta event carries text', () => {
  assert.equal(
    extractResponsesDelta({ type: 'response.output_text.delta', delta: 'hi' }),
    'hi'
  )
  assert.equal(extractResponsesDelta({ type: 'response.created' }), '')
  assert.equal(extractResponsesDelta({ type: 'response.output_text.done', text: 'hi' }), '')
})
