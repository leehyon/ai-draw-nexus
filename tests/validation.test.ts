/**
 * Test for the visual check's answer.
 *
 * A model asked for JSON answers with JSON most of the time. When it does
 * not — a code fence, a sentence around it, a field it made up — the answer
 * must not be read as "the diagram is fine".
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  parseValidationResult,
  formatValidationFeedback,
} from '../functions/api/_shared/validation.ts'

// ============================================================================
// Reading the answer
// ============================================================================

test('a clean answer is read', () => {
  const result = parseValidationResult(
    '{"valid": true, "issues": [], "suggestions": []}',
  )

  assert.ok(result)
  assert.equal(result.valid, true)
  assert.deepEqual(result.issues, [])
})

test('a critical issue makes the diagram invalid', () => {
  const result = parseValidationResult(
    JSON.stringify({
      valid: true,
      issues: [
        {
          type: 'overlap',
          severity: 'critical',
          description: "The 'Login' box overlaps with 'Register' box",
        },
      ],
      suggestions: ['Move the Login box 50 pixels to the left'],
    }),
  )

  assert.ok(result)
  assert.equal(result.valid, false, 'a critical issue wins over what the model said')
  assert.equal(result.issues.length, 1)
  assert.equal(result.issues[0].type, 'overlap')
  assert.equal(result.issues[0].severity, 'critical')
})

test('a warning alone does not make the diagram invalid', () => {
  const result = parseValidationResult(
    JSON.stringify({
      valid: true,
      issues: [
        { type: 'layout', severity: 'warning', description: 'The spacing is uneven' },
      ],
      suggestions: [],
    }),
  )

  assert.ok(result)
  assert.equal(result.valid, true)
  assert.equal(result.issues[0].severity, 'warning')
})

test('an answer in a code fence is read', () => {
  const result = parseValidationResult(
    '```json\n{"valid": false, "issues": [{"type": "text", "severity": "critical", "description": "The label is cut off"}], "suggestions": []}\n```',
  )

  assert.ok(result)
  assert.equal(result.valid, false)
  assert.equal(result.issues[0].description, 'The label is cut off')
})

test('an answer with a sentence around it is read', () => {
  const result = parseValidationResult(
    'Here is my analysis:\n{"valid": true, "issues": [], "suggestions": []}\nHope this helps!',
  )

  assert.ok(result)
  assert.equal(result.valid, true)
})

test('a brace inside a string does not end the answer early', () => {
  const result = parseValidationResult(
    '{"valid": false, "issues": [{"type": "text", "severity": "critical", "description": "The label says {done} but is cut off"}], "suggestions": []}',
  )

  assert.ok(result)
  assert.equal(result.issues[0].description, 'The label says {done} but is cut off')
})

test('an answer that is not JSON is not read', () => {
  assert.equal(parseValidationResult('The diagram looks fine to me.'), null)
  assert.equal(parseValidationResult(''), null)
  assert.equal(parseValidationResult('not json at all'), null)
})

test('a made-up field is dropped rather than trusted', () => {
  const result = parseValidationResult(
    JSON.stringify({
      valid: true,
      issues: [
        { type: 'made-up', severity: 'fatal', description: 'Something' },
        { type: 'text', severity: 'critical', description: '' },
      ],
      suggestions: ['', 'A real suggestion'],
    }),
  )

  assert.ok(result)
  assert.equal(result.issues.length, 1, 'the issue without a description is dropped')
  assert.equal(result.issues[0].type, 'layout', 'an unknown type falls back')
  assert.equal(result.issues[0].severity, 'warning', 'an unknown severity falls back')
  assert.deepEqual(result.suggestions, ['A real suggestion'])
})

test('the model saying invalid is enough', () => {
  const result = parseValidationResult('{"valid": false, "issues": [], "suggestions": []}')

  assert.ok(result)
  assert.equal(result.valid, false)
})

// ============================================================================
// The feedback
// ============================================================================

test('the feedback names the critical issues first', () => {
  const result = parseValidationResult(
    JSON.stringify({
      valid: false,
      issues: [
        { type: 'overlap', severity: 'critical', description: 'The boxes overlap' },
        { type: 'layout', severity: 'warning', description: 'The spacing is uneven' },
      ],
      suggestions: ['Move the boxes apart'],
    }),
  )

  assert.ok(result)
  const feedback = formatValidationFeedback(result)

  assert.match(feedback, /Critical Issues/)
  assert.match(feedback, /The boxes overlap/)
  assert.match(feedback, /Warnings/)
  assert.match(feedback, /Move the boxes apart/)
  assert.ok(
    feedback.indexOf('The boxes overlap') < feedback.indexOf('The spacing is uneven'),
    'the critical issue comes first',
  )
})
