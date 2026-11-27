/**
 * Test for the draw.io XML validator and its local repair.
 *
 * The point of these assertions is not that the XML is valid, but that the
 * error message names the problem. "Invalid XML" leaves the model nothing to
 * work with, and the draw.io path was excluded from the auto-fix loop for
 * exactly that reason. A message that says which id is duplicated, or where
 * the syntax breaks, is what makes a repair possible.
 *
 * No network, no credentials: everything here runs on strings.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  validateDrawioXml,
  autoFixDrawioXml,
  validateAndFixDrawioXml,
} from '../src/lib/drawio/xmlValidation.ts'
import { validateDrawio } from '../src/lib/validators/index.ts'

const VALID = `<mxGraphModel dx="800" dy="600" grid="0" page="1" pageWidth="850" pageHeight="1100">
  <root>
    <mxCell id="0" />
    <mxCell id="1" parent="0" />
    <mxCell id="2" value="Start" style="rounded=1" vertex="1" parent="1">
      <mxGeometry x="80" y="40" width="120" height="60" as="geometry" />
    </mxCell>
    <mxCell id="3" value="End" style="rounded=1" vertex="1" parent="1">
      <mxGeometry x="320" y="40" width="120" height="60" as="geometry" />
    </mxCell>
    <mxCell id="4" style="edgeStyle=orthogonalEdgeStyle" edge="1" parent="1" source="2" target="3">
      <mxGeometry relative="1" as="geometry" />
    </mxCell>
  </root>
</mxGraphModel>`

// ============================================================================
// Validation
// ============================================================================

test('a well-formed diagram passes', () => {
  assert.equal(validateDrawioXml(VALID), null)
})

test('a duplicated cell id names the id', () => {
  const xml = VALID.replace('id="3"', 'id="2"')
  const error = validateDrawioXml(xml)

  assert.ok(error, 'a duplicated id must be reported')
  assert.match(error, /duplicate/i)
  assert.match(error, /'2'/, 'the message names the id that is duplicated')
})

test('a nested cell is reported with its id', () => {
  const xml = `<mxGraphModel><root>
    <mxCell id="2" vertex="1" parent="1">
      <mxCell id="3" vertex="1" parent="1" />
    </mxCell>
  </root></mxGraphModel>`
  const error = validateDrawioXml(xml)

  assert.ok(error)
  assert.match(error, /nested/i)
})

test('text between the tags is reported with the text', () => {
  const xml = `<mxGraphModel><root>Start here<mxCell id="2" /></root></mxGraphModel>`
  const error = validateDrawioXml(xml)

  assert.ok(error)
  assert.match(error, /between tags/i)
  assert.match(error, /Start here/)
})

test('a syntax error is reported with a line and a column', () => {
  const xml = '<mxGraphModel><root><mxCell id="2" h="60/></root></mxGraphModel>'
  const error = validateDrawioXml(xml)

  assert.ok(error)
  assert.match(error, /syntax error at \d+:\d+/, 'the message points at the spot')
})

test('an unknown element is reported in the strict check', () => {
  const xml = `<mxGraphModel><root><mxcell id="2" /></root></mxGraphModel>`

  assert.match(validateDrawioXml(xml, { strict: true }) ?? '', /Unknown element <mxcell>/)
  assert.equal(
    validateDrawioXml(xml, { strict: false }),
    null,
    'the lenient check leaves an unknown element alone',
  )
})

test('a waypoint outside an Array is reported', () => {
  const xml = `<mxGraphModel><root>
    <mxCell id="2" edge="1" parent="1">
      <mxGeometry relative="1" as="geometry">
        <mxPoint x="10" y="20" />
      </mxGeometry>
    </mxCell>
  </root></mxGraphModel>`
  const error = validateDrawioXml(xml, { strict: true })

  assert.ok(error)
  assert.match(error, /mxPoint/)
})

test('the same ids on different pages are allowed', () => {
  const xml = `<mxfile>
    <diagram id="page-1" name="One">
      <mxGraphModel><root>
        <mxCell id="0" /><mxCell id="1" parent="0" /><mxCell id="2" vertex="1" parent="1" />
      </root></mxGraphModel>
    </diagram>
    <diagram id="page-2" name="Two">
      <mxGraphModel><root>
        <mxCell id="0" /><mxCell id="1" parent="0" /><mxCell id="2" vertex="1" parent="1" />
      </root></mxGraphModel>
    </diagram>
  </mxfile>`

  assert.equal(
    validateDrawioXml(xml),
    null,
    'draw.io reuses the root cell ids on every page',
  )
})

test('a duplicated id inside one page is reported with the page', () => {
  const xml = `<mxfile>
    <diagram id="page-1">
      <mxGraphModel><root>
        <mxCell id="2" vertex="1" parent="1" />
        <mxCell id="2" vertex="1" parent="1" />
      </root></mxGraphModel>
    </diagram>
  </mxfile>`
  const error = validateDrawioXml(xml)

  assert.ok(error)
  assert.match(error, /page-1/)
  assert.match(error, /'2'/)
})

test('a duplicated diagram id is reported', () => {
  const xml = `<mxfile>
    <diagram id="same"><mxGraphModel><root><mxCell id="0" /></root></mxGraphModel></diagram>
    <diagram id="same"><mxGraphModel><root><mxCell id="0" /></root></mxGraphModel></diagram>
  </mxfile>`
  const error = validateDrawioXml(xml)

  assert.ok(error)
  assert.match(error, /diagram/i)
})

// ============================================================================
// Local repair
// ============================================================================

test('the missing closing quote of a number attribute is added', () => {
  const xml = '<mxGraphModel><root><mxCell id="2" h="60/></root></mxGraphModel>'
  const result = validateAndFixDrawioXml(xml)

  assert.equal(result.valid, true, `still invalid: ${result.error}`)
  assert.match(result.fixed ?? '', /h="60"\/>/)
})

test('a duplicate structural attribute is dropped', () => {
  const xml = '<mxGraphModel><root><mxCell id="2" parent="1" parent="1" vertex="1" /></root></mxGraphModel>'
  const result = validateAndFixDrawioXml(xml)

  assert.equal(result.valid, true, `still invalid: ${result.error}`)
  assert.equal((result.fixed ?? '').match(/parent=/g)?.length, 1)
})

test('a missing space between attributes is added', () => {
  const xml = '<mxGraphModel><root><mxCell id="2"vertex="1" parent="1" /></root></mxGraphModel>'
  const result = validateAndFixDrawioXml(xml)

  assert.equal(result.valid, true, `still invalid: ${result.error}`)
  assert.match(result.fixed ?? '', /id="2" vertex="1"/)
})

test('an unescaped ampersand is escaped', () => {
  const xml = '<mxGraphModel><root><mxCell id="2" value="A & B" /></root></mxGraphModel>'
  const fixed = autoFixDrawioXml(xml).fixed

  assert.match(fixed, /value="A &amp; B"/)
  assert.doesNotMatch(fixed, /value="A & B"/)
})

test('an already escaped ampersand is left alone', () => {
  const xml = '<mxGraphModel><root><mxCell id="2" value="A &amp; B" /></root></mxGraphModel>'
  const fixed = autoFixDrawioXml(xml).fixed

  assert.equal(fixed.match(/&amp;/g)?.length, 1)
})

test('a Cell tag is renamed to mxCell', () => {
  const xml = '<mxGraphModel><root><Cell id="2" /></root></mxGraphModel>'
  const result = validateAndFixDrawioXml(xml)

  assert.equal(result.valid, true, `still invalid: ${result.error}`)
  assert.match(result.fixed ?? '', /<mxCell/)
})

test('a markdown code fence around the XML is stripped', () => {
  const xml = '```xml\n' + VALID + '\n```'
  const result = validateAndFixDrawioXml(xml)

  assert.equal(result.valid, true, `still invalid: ${result.error}`)
  assert.doesNotMatch(result.fixed ?? '', /```/)
})

test('a cell the model forgot to close is closed before the tag that does match', () => {
  const xml = '<mxGraphModel><root><mxCell id="2" vertex="1" parent="1"></root></mxGraphModel>'
  const result = validateAndFixDrawioXml(xml)

  assert.equal(result.valid, true, `still invalid: ${result.error}`)
  assert.match(result.fixed ?? '', /<\/mxCell><\/root>/)
})

test('a repair that cannot settle the problem still reports it', () => {
  // Text between the tags is not a mechanical mistake: which label it was
  // meant to be is a decision, so the repair leaves it alone.
  const xml = '<mxGraphModel><root>Start here<mxCell id="2" /></root></mxGraphModel>'
  const result = validateAndFixDrawioXml(xml)

  assert.equal(result.valid, false)
  assert.match(result.error ?? '', /between tags/i)
})

test('a duplicated id is renamed, and the first one keeps it', () => {
  const xml = VALID.replace('id="3"', 'id="2"')
  const result = validateAndFixDrawioXml(xml)

  assert.equal(result.valid, true, `still invalid: ${result.error}`)
  assert.match(result.fixed ?? '', /id="2_dup1"/)
  assert.match(result.fixed ?? '', /source="2"/, 'the edge still names the first cell')
})

test('the repair reports what it changed', () => {
  const { fixes } = autoFixDrawioXml('<mxGraphModel><root><mxCell id="2" h="60/></root></mxGraphModel>')

  assert.ok(fixes.length > 0, 'the repair says what it did')
})

// ============================================================================
// The validator the app uses
// ============================================================================

test('the validator hands the repaired code back to the caller', () => {
  const result = validateDrawio('<mxGraphModel><root><mxCell id="2" h="60/></root></mxGraphModel>')

  assert.equal(result.valid, true)
  assert.ok(result.fixed, 'the repaired code is returned')
  assert.match(result.fixed ?? '', /h="60"\/>/)
})

test('the validator reports an unfixable problem with its reason', () => {
  const result = validateDrawio('<mxGraphModel><root>text<mxCell id="2" /></root></mxGraphModel>')

  assert.equal(result.valid, false)
  assert.match(result.error ?? '', /between tags/i)
})

test('valid code is passed through untouched', () => {
  const result = validateDrawio(VALID)

  assert.equal(result.valid, true)
  assert.equal(result.fixed, undefined, 'nothing to repair, nothing to return')
})
