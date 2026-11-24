/**
 * Test for the auto-fix loop.
 *
 * The model and the renderer are both stubbed — no network, no credentials.
 * These assertions fail when the loop stops asking for a correction, stops
 * validating the answer, or stops feeding the error back to the model.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { runAutoFix, buildFixPrompt } from '../src/lib/autoFix.ts'

test('the fix prompt names the engine and quotes the error', () => {
  const prompt = buildFixPrompt('PlantUML', '@startuml\nfoo', 'Syntax error at line 2')
  assert.match(prompt, /PlantUML/)
  assert.match(prompt, /Syntax error at line 2/)
  assert.match(prompt, /@startuml/)
})

test('a corrected answer that validates ends the loop', async () => {
  const prompts: string[] = []
  const result = await runAutoFix('broken', 'parse error', {
    engineLabel: 'Mermaid',
    generate: async (prompt) => {
      prompts.push(prompt)
      return 'fixed code'
    },
    validate: async (code) => ({ valid: code === 'fixed code' }),
  })

  assert.equal(result, 'fixed code')
  assert.equal(prompts.length, 1, 'should ask only once when the first answer is good')
})

test('the loop keeps asking until the code renders', async () => {
  const prompts: string[] = []
  const attempts: number[] = []
  const result = await runAutoFix('broken', 'parse error', {
    engineLabel: 'Mermaid',
    generate: async (prompt) => {
      prompts.push(prompt)
      return `attempt ${prompts.length}`
    },
    validate: async (code) => ({ valid: code === 'attempt 3' }),
    onAttempt: (attempt) => attempts.push(attempt),
  })

  assert.equal(result, 'attempt 3')
  assert.equal(prompts.length, 3)
  assert.deepEqual(attempts, [1, 2, 3])
})

test('each attempt is told about the error that caused it', async () => {
  const prompts: string[] = []
  await runAutoFix('broken', 'first error', {
    engineLabel: 'Mermaid',
    generate: async (prompt) => {
      prompts.push(prompt)
      return 'still broken'
    },
    validate: async () => ({ valid: false, error: 'second error' }),
  })

  assert.match(prompts[0], /first error/)
  assert.match(prompts[1], /second error/, 'the next attempt carries the new error')
  assert.match(prompts[1], /still broken/, 'the next attempt carries the new code')
})

test('the loop gives up after the attempt limit and returns the last candidate', async () => {
  let calls = 0
  const result = await runAutoFix('broken', 'parse error', {
    engineLabel: 'PlantUML',
    maxAttempts: 3,
    generate: async () => {
      calls++
      return `candidate ${calls}`
    },
    validate: async () => ({ valid: false, error: 'still broken' }),
  })

  assert.equal(calls, 3)
  assert.equal(result, 'candidate 3', 'the last candidate is returned for the caller to re-check')
})

test('the streamed progress is reported with the attempt number', async () => {
  const progress: Array<[number, string]> = []
  await runAutoFix('broken', 'parse error', {
    engineLabel: 'Mermaid',
    generate: async (_prompt, onChunk) => {
      // The caller passes the accumulated text, as the streaming hook does.
      let accumulated = ''
      for (const piece of ['par', 'tial']) {
        accumulated += piece
        onChunk?.(accumulated)
      }
      return 'fixed'
    },
    validate: async () => ({ valid: true }),
    onProgress: (attempt, _max, accumulated) => progress.push([attempt, accumulated]),
  })

  assert.deepEqual(progress, [[1, 'par'], [1, 'partial']])
})

test('an empty answer keeps the previous code', async () => {
  let calls = 0
  const result = await runAutoFix('original', 'parse error', {
    engineLabel: 'Mermaid',
    generate: async () => {
      calls++
      return ''
    },
    validate: async (code) => ({ valid: code === 'original' }),
  })

  assert.equal(result, 'original')
  assert.equal(calls, 1)
})
