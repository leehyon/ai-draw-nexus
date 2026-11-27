/**
 * Test for where the draw.io editor is loaded from.
 *
 * The editor is an embedded third-party app. Two things have to be right:
 * the address the iframe is pointed at, and the advice the user is given
 * when it does not come up — a bundled copy that is missing and a CDN that
 * is unreachable need different answers.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  resolveDrawioBaseUrl,
  isBundledDrawio,
} from '../src/lib/drawio/baseUrl.ts'

const ORIGIN = 'http://localhost:8787'

test('without a setting the official CDN is used', () => {
  assert.equal(
    resolveDrawioBaseUrl(undefined, ORIGIN),
    'https://embed.diagrams.net',
  )
  assert.equal(resolveDrawioBaseUrl('', ORIGIN), 'https://embed.diagrams.net')
  assert.equal(resolveDrawioBaseUrl('   ', ORIGIN), 'https://embed.diagrams.net')
})

test('a path names the copy the app serves itself', () => {
  assert.equal(
    resolveDrawioBaseUrl('/drawio/index.html', ORIGIN),
    'http://localhost:8787/drawio/index.html',
  )
})

test('an address is used as it is', () => {
  assert.equal(
    resolveDrawioBaseUrl('http://localhost:8080', ORIGIN),
    'http://localhost:8080',
  )
  assert.equal(
    resolveDrawioBaseUrl('https://embed.diagrams.net', ORIGIN),
    'https://embed.diagrams.net',
  )
})

test('the bundled copy is told apart from a draw.io elsewhere', () => {
  assert.equal(
    isBundledDrawio('http://localhost:8787/drawio/index.html', ORIGIN),
    true,
  )
  assert.equal(
    isBundledDrawio('https://embed.diagrams.net', ORIGIN),
    false,
  )
  assert.equal(isBundledDrawio('http://localhost:8080', ORIGIN), false)
})
