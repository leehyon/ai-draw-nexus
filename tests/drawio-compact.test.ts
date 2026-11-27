/**
 * Test for the short way the model writes draw.io cells, and the code that
 * fills in the rest.
 *
 * The point of the short form is that the model no longer has to get the
 * parent, the vertex/edge flag and the geometry element right — those were
 * the parts it kept getting wrong. These assertions fail when the code stops
 * filling them in, or when it changes XML the model wrote in full.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  normalizeDrawioXml,
  expandCompactCells,
  readStyleClasses,
  applyStyleClasses,
} from '../src/lib/drawio/compactCells.ts'
import { extractCode } from '../src/lib/promptBuilder.ts'
import { validateDrawioXml } from '../src/lib/drawio/xmlValidation.ts'

// ============================================================================
// Compact cells
// ============================================================================

test('a compact shape becomes a full draw.io cell', () => {
  const out = expandCompactCells(
    '<mxCell id="2" value="Start" style="rounded=1;" x="80" y="40" w="120" h="60"/>',
  )

  assert.match(out, /vertex="1"/)
  assert.match(out, /parent="1"/)
  assert.match(
    out,
    /<mxGeometry x="80" y="40" width="120" height="60" as="geometry"\/>/,
  )
})

test('a compact edge becomes a full draw.io cell', () => {
  const out = expandCompactCells(
    '<mxCell id="3" style="edgeStyle=orthogonalEdgeStyle;" source="2" target="4"/>',
  )

  assert.match(out, /edge="1"/)
  assert.match(out, /parent="1"/)
  assert.match(out, /source="2"/)
  assert.match(out, /target="4"/)
  assert.match(out, /<mxGeometry relative="1" as="geometry"\/>/)
})

test('the name the editor does not know is translated', () => {
  // The bundled draw.io reads "flowAnimation"; "animated" would leave the
  // line standing still.
  const out = normalizeDrawioXml(
    '<mxCell id="3" style="edgeStyle=orthogonalEdgeStyle;animated=1;" source="2" target="4"/>',
  )

  assert.match(out, /flowAnimation=1/)
  assert.doesNotMatch(out, /[^w]animated=1/)
})

test('an animated connector keeps its style', () => {
  // The homepage has a start case that asks for animated connectors; the
  // style key has to survive the expansion.
  const out = expandCompactCells(
    '<mxCell id="3" style="edgeStyle=orthogonalEdgeStyle;flowAnimation=1;" source="2" target="4"/>',
  )

  assert.match(out, /flowAnimation=1/)
})

test('a cell written in full is left alone', () => {
  const full =
    '<mxCell id="2" value="Start" style="rounded=1;" vertex="1" parent="1"><mxGeometry x="80" y="40" width="120" height="60" as="geometry"/></mxCell>'
  assert.equal(expandCompactCells(full), full)
})

test('a root cell is left alone', () => {
  const root = '<mxCell id="0" />'
  assert.equal(expandCompactCells(root), root)
})

test('a cell with its own parent keeps it', () => {
  const out = expandCompactCells(
    '<mxCell id="2" value="A" style="swimlane;" parent="7" x="0" y="0" w="100" h="40"/>',
  )

  assert.match(out, /parent="7"/, 'the parent the model wrote is kept')
})

test('a shape without a size gets the default one', () => {
  const out = expandCompactCells('<mxCell id="2" value="A" style="rounded=1;"/>')

  assert.match(out, /width="120"/)
  assert.match(out, /height="60"/)
})

// ============================================================================
// Named styles
// ============================================================================

test('a named style is expanded where it is used', () => {
  const { classes, xml } = readStyleClasses(
    '<mxStyle name="box" value="rounded=1;fillColor=#dae8fc;"/>' +
      '<mxCell id="2" value="A" style="box;" />',
  )

  assert.equal(classes.get('box'), 'rounded=1;fillColor=#dae8fc')
  assert.doesNotMatch(xml, /mxStyle/, 'the definitions are not part of the drawing')

  const expanded = applyStyleClasses(xml, classes)
  assert.match(expanded, /rounded=1;fillColor=#dae8fc;/)
  assert.doesNotMatch(expanded, /style="box/)
})

test('a name without a definition is left as it is', () => {
  const { classes, xml } = readStyleClasses(
    '<mxCell id="2" value="A" style="swimlane;" />',
  )
  const expanded = applyStyleClasses(xml, classes)

  assert.match(expanded, /style="swimlane;/, 'draw.io knows this name itself')
})

test('a style that is not a name is not touched', () => {
  const { classes, xml } = readStyleClasses(
    '<mxCell id="2" value="A" style="rounded=1;html=1;" />',
  )
  const expanded = applyStyleClasses(xml, classes)

  assert.match(expanded, /style="rounded=1;html=1;/)
})

// ============================================================================
// The whole pipeline
// ============================================================================

test('the wrapper and the root cells are added', () => {
  const out = normalizeDrawioXml(
    '<mxCell id="2" value="Start" style="rounded=1;" x="80" y="40" w="120" h="60"/>',
  )

  assert.match(out, /<mxGraphModel>/)
  assert.match(out, /<root>/)
  assert.match(out, /<mxCell id="0" \/>/)
  assert.match(out, /<mxCell id="1" parent="0" \/>/)
})

test('the root cells go inside the root, not before the model', () => {
  const out = normalizeDrawioXml(
    '<mxGraphModel><root><mxCell id="2" value="A" style="rounded=1;" x="0" y="0" w="10" h="10"/></root></mxGraphModel>',
  )

  const rootAt = out.indexOf('<root>')
  const cellAt = out.indexOf('<mxCell id="0"')
  assert.ok(rootAt !== -1 && cellAt > rootAt, 'the root cells sit inside <root>')
})

test('root cells the model wrote are not doubled', () => {
  const out = normalizeDrawioXml(
    '<mxGraphModel><root><mxCell id="0" /><mxCell id="1" parent="0" /><mxCell id="2" value="A" style="rounded=1;" x="0" y="0" w="10" h="10"/></root></mxGraphModel>',
  )

  assert.equal(out.match(/id="0"/g)?.length, 1)
  assert.equal(out.match(/id="1"/g)?.length, 1)
})

test('a code fence around the answer is stripped', () => {
  const out = normalizeDrawioXml(
    '```xml\n<mxCell id="2" value="A" style="rounded=1;" x="0" y="0" w="10" h="10"/>\n```',
  )

  assert.doesNotMatch(out, /```/)
  assert.match(out, /<mxGraphModel>/)
})

test('draw.io defaults are added to a shape', () => {
  const out = normalizeDrawioXml(
    '<mxCell id="2" value="A" style="rounded=1;" x="0" y="0" w="10" h="10"/>',
  )

  assert.match(out, /html=1/)
  assert.match(out, /whiteSpace=wrap/)
})

test('a style that sets html=0 is left as it is', () => {
  const out = normalizeDrawioXml(
    '<mxCell id="2" value="A" style="rounded=1;html=0;" x="0" y="0" w="10" h="10"/>',
  )

  assert.match(out, /html=0/)
  assert.doesNotMatch(out, /html=1/)
})

test('the result passes the validator', () => {
  const out = normalizeDrawioXml(
    '<mxCell id="2" value="Start" style="rounded=1;" x="80" y="40" w="120" h="60"/>' +
      '<mxCell id="3" style="edgeStyle=orthogonalEdgeStyle;" source="2" target="2"/>',
  )

  assert.equal(validateDrawioXml(out), null)
})

// ============================================================================
// The extraction the app uses
// ============================================================================

test('the draw.io answer is put into the form draw.io reads', () => {
  const code = extractCode(
    '<mxCell id="2" value="Start" style="rounded=1;" x="80" y="40" w="120" h="60"/>',
    'drawio',
  )

  assert.match(code, /<mxGraphModel>/)
  assert.match(code, /vertex="1"/)
  assert.match(code, /<mxGeometry x="80"/)
})

test('the other engines are left alone', () => {
  const mermaid = 'graph TD\n  A-->B'
  assert.equal(extractCode(mermaid, 'mermaid'), mermaid)
})
