/**
 * Test for when a case is still a case.
 *
 * A case is a picture that is already drawn: the reader asks for it, and
 * the drawing is opened as it is — no model is asked and no request is
 * made. That only holds while the box still says what the case says.
 *
 * The engine is a separate question. The drawing is written in the
 * language of its engine, and handing it to another engine asks that
 * engine to read a language it does not speak: the reader gets a syntax
 * error instead of a picture. Switching the engine means the picture is
 * wanted again, in that engine — which is a request for the model.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  findExampleCase,
  canOpenDrawingAsItIs,
} from '../src/lib/exampleCase.ts'
import { EXAMPLE_CASES } from '../src/constants/index.ts'

/** The prompts of the cases, in the language the cases were written in. */
const PROMPTS: Record<string, string> = {
  'example.paper.prompt': 'Recreate this paper',
  'example.animated.prompt': 'Recreate this animation',
  'example.flowchart.prompt': 'Recreate this flowchart',
  'example.cat.prompt': 'Recreate this cat',
}

const translate = (key: string): string => PROMPTS[key] ?? key

/** The box of the flowchart case: its prompt and its file. */
const FLOWCHART_BOX = {
  prompt: 'Recreate this flowchart',
  attachmentNames: ['example.png'],
}

test('a box that says what the case says is a case', () => {
  const found = findExampleCase(EXAMPLE_CASES, FLOWCHART_BOX, translate)
  assert.equal(found?.key, 'flowchart')
})

test('the drawing is opened as it is in the engine it was drawn with', () => {
  const found = findExampleCase(EXAMPLE_CASES, FLOWCHART_BOX, translate)
  assert.equal(canOpenDrawingAsItIs(found, 'mermaid'), true)
})

test('another engine draws it again: the model is asked', () => {
  const found = findExampleCase(EXAMPLE_CASES, FLOWCHART_BOX, translate)
  for (const engine of ['drawio', 'excalidraw', 'plantuml'] as const) {
    assert.equal(canOpenDrawingAsItIs(found, engine), false, `${engine} 不该用本地图`)
  }
})

test('the request is still the request of the case, so the name stays', () => {
  const found = findExampleCase(EXAMPLE_CASES, FLOWCHART_BOX, translate)
  // The engine does not change what the box says: it is the same request,
  // drawn in another engine.
  assert.equal(found?.key, 'flowchart')
})

test('a prompt of the reader is not the case', () => {
  const found = findExampleCase(
    EXAMPLE_CASES,
    {
      prompt: 'Recreate this flowchart, but with three more steps',
      attachmentNames: ['example.png'],
    },
    translate,
  )
  assert.equal(found, undefined)
})

test('another file is not the case', () => {
  const found = findExampleCase(
    EXAMPLE_CASES,
    { prompt: 'Recreate this flowchart', attachmentNames: ['other.png'] },
    translate,
  )
  assert.equal(found, undefined)
})

test('a case without a file wants no attachment', () => {
  const cat = EXAMPLE_CASES.find((example) => example.key === 'cat')!
  const found = findExampleCase(
    EXAMPLE_CASES,
    { prompt: 'Recreate this cat', attachmentNames: [] },
    translate,
  )
  assert.equal(found?.key, cat.key)
  assert.equal(canOpenDrawingAsItIs(found, 'excalidraw'), true)
})
