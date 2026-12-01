/**
 * Test for where the app lives.
 *
 * A deployment under a subpath — https://host/sketchforge/ — has its static
 * files, its API and the draw.io copy it ships with all under that prefix.
 * The prefix is a build-time value, so the addresses the app builds from it
 * have to follow it: a build that points at the origin's root while the
 * page lives under a prefix asks for files that are not there.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  normalizeBase,
  appUrl,
  resolveAppUrl,
} from '../src/lib/basePath.ts'
import { resolveDrawioBaseUrl } from '../src/lib/drawio/baseUrl.ts'

const ORIGIN = 'https://ecmdevops.magna.global'

test('the prefix is normalized to a slash on both ends', () => {
  assert.equal(normalizeBase(undefined), '/')
  assert.equal(normalizeBase(''), '/')
  assert.equal(normalizeBase('./'), '/')
  assert.equal(normalizeBase('/'), '/')
  assert.equal(normalizeBase('/sketchforge'), '/sketchforge/')
  assert.equal(normalizeBase('/sketchforge/'), '/sketchforge/')
  assert.equal(normalizeBase('sketchforge/'), '/sketchforge/')
})

test('an address inside the app carries the prefix', () => {
  assert.equal(appUrl('/api', '/'), '/api')
  assert.equal(appUrl('/api', '/sketchforge/'), '/sketchforge/api')
  assert.equal(appUrl('api', '/sketchforge/'), '/sketchforge/api')
  assert.equal(
    appUrl('/examples/paper-cot.svg', '/sketchforge/'),
    '/sketchforge/examples/paper-cot.svg',
  )
})

test('an absolute address is used as it is', () => {
  assert.equal(
    resolveAppUrl('https://worker.example.workers.dev', 'api', '/sketchforge/'),
    'https://worker.example.workers.dev',
  )
})

test('a path is relative to the app, not to the origin', () => {
  assert.equal(resolveAppUrl('/api', 'api', '/'), '/api')
  assert.equal(resolveAppUrl('/api', 'api', '/sketchforge/'), '/sketchforge/api')
  assert.equal(resolveAppUrl(undefined, 'api', '/sketchforge/'), '/sketchforge/api')
  assert.equal(resolveAppUrl('   ', 'api', '/sketchforge/'), '/sketchforge/api')
})

test('the bundled draw.io copy is found under the prefix', () => {
  assert.equal(
    resolveDrawioBaseUrl('/drawio/index.html', ORIGIN, '/sketchforge/'),
    'https://ecmdevops.magna.global/sketchforge/drawio/index.html',
  )
  assert.equal(
    resolveDrawioBaseUrl('/drawio/index.html', ORIGIN, '/'),
    'https://ecmdevops.magna.global/drawio/index.html',
  )
})
