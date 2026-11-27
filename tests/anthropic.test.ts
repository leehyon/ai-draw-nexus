/**
 * Test for the Anthropic adapter.
 *
 * Anthropic speaks its own protocol, so the adapter is where a message
 * becomes something Anthropic accepts: the system prompt stands outside the
 * messages, the conversation starts with the user, the roles alternate, and
 * a picture travels as a picture.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildAnthropicBody,
  extractAnthropicText,
  extractAnthropicDelta,
} from '../functions/api/_shared/anthropic.ts'
import type { Message } from '../functions/api/_shared/types.ts'

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

test('the system prompt stands outside the messages', () => {
  const body = buildAnthropicBody(
    [
      { role: 'system', content: 'You draw diagrams.' },
      { role: 'user', content: 'A flowchart' },
    ],
    'claude-sonnet-4-5',
    false,
  )

  assert.equal(body.system, 'You draw diagrams.')
  assert.equal((body.messages as unknown[]).length, 1)
})

test('several system messages become one', () => {
  const body = buildAnthropicBody(
    [
      { role: 'system', content: 'First.' },
      { role: 'system', content: 'Second.' },
      { role: 'user', content: 'A flowchart' },
    ],
    'claude-sonnet-4-5',
    false,
  )

  assert.equal(body.system, 'First.\n\nSecond.')
})

test('the conversation starts with the user', () => {
  const body = buildAnthropicBody(
    [
      { role: 'assistant', content: 'A greeting' },
      { role: 'user', content: 'A flowchart' },
    ],
    'claude-sonnet-4-5',
    false,
  )

  const messages = body.messages as Array<{ role: string }>
  assert.equal(messages[0].role, 'user')
})

test('two turns of the same kind become one', () => {
  const body = buildAnthropicBody(
    [
      { role: 'user', content: 'A flowchart' },
      { role: 'user', content: 'With an error path' },
      { role: 'assistant', content: 'Here it is' },
    ],
    'claude-sonnet-4-5',
    false,
  )

  const messages = body.messages as Array<{ role: string; content: unknown[] }>
  assert.equal(messages.length, 2)
  assert.equal(messages[0].content.length, 2)
})

test('a picture travels as a picture', () => {
  const body = buildAnthropicBody(
    [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Replicate this' },
          { type: 'image_url', image_url: { url: PNG } },
        ],
      },
    ],
    'claude-sonnet-4-5',
    false,
  )

  const messages = body.messages as Array<{
    content: Array<{ type: string; source?: { media_type: string; data: string } }>
  }>
  const parts = messages[0].content

  assert.equal(parts[0].type, 'text')
  assert.equal(parts[1].type, 'image')
  assert.equal(parts[1].source?.media_type, 'image/png')
  assert.ok(parts[1].source?.data.length > 0)
})

test('a picture that is not inline is left out', () => {
  const body = buildAnthropicBody(
    [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Replicate this' },
          { type: 'image_url', image_url: { url: 'https://example.com/a.png' } },
        ],
      },
    ],
    'claude-sonnet-4-5',
    false,
  )

  const messages = body.messages as Array<{ content: Array<{ type: string }> }>
  assert.equal(messages[0].content.length, 1)
})

test('the answer is the text of the content blocks', () => {
  const text = extractAnthropicText({
    content: [
      { type: 'thinking', thinking: 'hmm' },
      { type: 'text', text: 'Hello' },
      { type: 'text', text: ' world' },
    ],
  })

  assert.equal(text, 'Hello world')
})

test('only a text delta is a delta', () => {
  assert.equal(
    extractAnthropicDelta({
      type: 'content_block_delta',
      delta: { type: 'text_delta', text: 'Hello' },
    }),
    'Hello',
  )
  assert.equal(
    extractAnthropicDelta({
      type: 'content_block_delta',
      delta: { type: 'thinking_delta', thinking: 'hmm' },
    }),
    '',
  )
  assert.equal(extractAnthropicDelta({ type: 'message_start' }), '')
})

test('the model and the token limit travel with the body', () => {
  const body = buildAnthropicBody(
    [{ role: 'user', content: 'A flowchart' }],
    'claude-sonnet-4-5',
    true,
  )

  assert.equal(body.model, 'claude-sonnet-4-5')
  assert.equal(body.stream, true)
  assert.ok((body.max_tokens as number) > 1000)
})
