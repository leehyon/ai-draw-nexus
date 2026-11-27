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
  validateExcalidraw,
  validateDrawio,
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

/**
 * A flowchart is sound when every line names nodes that are there and the
 * brackets are closed.
 *
 * The mermaid renderer itself needs a browser, so it is not asked here; the
 * shape of the text is checked instead, which is where a mistake in a
 * saved drawing shows up.
 */
function assertSoundFlowchart(code: string): void {
  assert.match(code, /^(flowchart|graph)\s+(TD|TB|LR|RL|BT)/)

  const defined = new Set<string>()
  // A node may be drawn on its own line or at the end of an edge line.
  for (const match of code.matchAll(/([A-Za-z0-9_]+)\s*(?:\[|\{|\()/g)) {
    defined.add(match[1])
  }

  for (const match of code.matchAll(/([A-Za-z0-9_]+)\s*-->\s*([A-Za-z0-9_]+)/g)) {
    assert.ok(defined.has(match[1]), `${match[1]} is used but not drawn`)
    assert.ok(defined.has(match[2]), `${match[2]} is used but not drawn`)
  }

  for (const [open, close] of [
    ['[', ']'],
    ['{', '}'],
    ['(', ')'],
  ]) {
    const opened = code.split(open).length - 1
    const closed = code.split(close).length - 1
    assert.equal(opened, closed, `the brackets do not match: ${open}${close}`)
  }
}

test('the paper case draws a flowchart', () => {
  assertSoundFlowchart(contentOf('paper'))
})

test('the flowchart case draws the troubleshooting chart', () => {
  const code = contentOf('flowchart')
  assertSoundFlowchart(code)

  // The chart it copies: the lamp, the plug, the bulb, the repair.
  for (const text of [
    "Lamp doesn't work",
    'Lamp plugged in?',
    'Plug in lamp',
    'Bulb burned out?',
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
  // draw.io reads the style key "animated"; the bundled editor draws the
  // line as a flow.
  assert.match(xml, /animated=1/)
  assert.match(xml, /edgeStyle=orthogonalEdgeStyle/)
})

test('the creative case draws a cat', () => {
  const result = validateExcalidraw(contentOf('cat'))
  assert.equal(result.valid, true, result.error)
})

test('the drawing is the engine the case names', () => {
  for (const example of EXAMPLE_CASES) {
    assert.ok(example.saved, `${example.key} has no drawing`)

    if (example.engine === 'mermaid') {
      assert.match(example.saved, /flowchart|graph /)
    } else if (example.engine === 'excalidraw') {
      assert.match(example.saved, /^\[/)
    } else if (example.engine === 'drawio') {
      assert.match(example.saved, /<mxCell/)
    }
  }
})
