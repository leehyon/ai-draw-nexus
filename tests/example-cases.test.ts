/**
 * Test for the drawings the start cases come with.
 *
 * A case shows a picture of what it draws, so the drawing behind it has to
 * be a drawing the engine can read — otherwise the reader clicks the case
 * and gets an error instead of a result.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  validateDrawio,
  validateExcalidraw,
} from '../src/lib/validators/index.ts'
import { EXAMPLE_CASES } from '../src/constants/index.ts'
import { normalizeDrawioXml } from '../src/lib/drawio/compactCells.ts'

/** The drawing of a case, in the form the editor reads. */
function contentOf(key: string): string {
  const example = EXAMPLE_CASES.find((c) => c.key === key)
  assert.ok(example, `${key} is missing`)
  assert.ok(example.saved, `${key} has no drawing`)
  return example.engine === 'drawio' ? normalizeDrawioXml(example.saved) : example.saved
}

test('every case comes with a drawing', () => {
  for (const example of EXAMPLE_CASES) {
    assert.ok(example.saved, `${example.key} has no drawing`)
    assert.ok(example.saved.length > 50, `${example.key} has a stub`)
  }
})

test('the flowchart case draws the troubleshooting chart', () => {
  const code = contentOf('flowchart')

  // The chart it copies: the lamp, the plug, the bulb, the repair.
  for (const text of [
    "Lamp doesn't work",
    'plugged in?',
    'Plug in lamp',
    'burned out?',
    'Replace bulb',
    'Repair lamp',
  ]) {
    assert.ok(code.includes(text), `${text} is missing`)
  }
})

test('the animated case draws a diagram draw.io can read', () => {
  const result = validateDrawio(contentOf('animated'))
  assert.equal(result.valid, true, result.error)
})

test('the animated case has the flowing lines it promises', () => {
  const xml = contentOf('animated')

  // "flowAnimation" is the style key the editor reads; a line that asks
  // for it is drawn as a flow.
  const flowing = xml.match(/flowAnimation=1/g) || []
  assert.ok(flowing.length > 20, `only ${flowing.length} lines flow`)

  // The weights of the attention are what the case is about.
  assert.match(xml, /Attention/)
  assert.match(xml, /Transformer/i)
})

test('the creative case draws a cat', () => {
  const result = validateExcalidraw(contentOf('cat'))
  assert.equal(result.valid, true, result.error)
  assert.match(contentOf('cat'), /Meow/)
})

test('every drawing is in the engine its case names', () => {
  for (const example of EXAMPLE_CASES) {
    assert.ok(example.saved, `${example.key} has no drawing`)

    if (example.engine === 'drawio') {
      assert.match(example.saved, /<mxCell/)
    } else if (example.engine === 'mermaid') {
      assert.match(example.saved, /^(flowchart|graph)\s/)
    } else if (example.engine === 'excalidraw') {
      assert.match(example.saved.trim(), /^\[/)
    }
  }
})

test('the paper case draws with draw.io', () => {
  const result = validateDrawio(contentOf('paper'))
  assert.equal(result.valid, true, result.error)
})
