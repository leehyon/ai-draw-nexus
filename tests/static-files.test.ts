/**
 * Test for how the built frontend is served.
 *
 * Two things go wrong when they are not right. A file that is not there
 * is answered with the page, and the browser tries to read HTML as the
 * module it asked for — the error it reports names no file and no
 * reason. And a page the browser keeps is a page that names the files of
 * a build that is no longer on disk, so the diagram never appears.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isPageRequest,
  cacheControlFor,
} from '../src/server/staticFiles.ts'

test('a route is a page and a file is a file', () => {
  assert.equal(isPageRequest('/'), true)
  assert.equal(isPageRequest('/projects'), true)
  assert.equal(isPageRequest('/profile'), true)
  assert.equal(isPageRequest('/editor/9f3c1a2b-77de-4c1e-9d0a-2b5c6d7e8f90'), true)

  assert.equal(isPageRequest('/assets/index-DLzeWeb7.js'), false)
  assert.equal(isPageRequest('/assets/index-DLzeWeb7.css'), false)
  assert.equal(isPageRequest('/drawio/index.html'), false)
  assert.equal(isPageRequest('/examples/paper-cot.svg'), false)
  assert.equal(isPageRequest('/fonts/sora-latin.woff2'), false)
})

test('the files of a build are kept, everything else is checked', () => {
  assert.equal(
    cacheControlFor('/srv/app/dist/assets/index-DLzeWeb7.js'),
    'public, max-age=31536000, immutable',
  )
  assert.equal(
    cacheControlFor('/srv/app/dist/assets/chunk-B4BG7PRW-CVSmGqNK.js'),
    'public, max-age=31536000, immutable',
  )

  // The page names the files of the build, so it must not be kept.
  assert.equal(cacheControlFor('/srv/app/dist/index.html'), 'no-cache')
  // The draw.io copy is a release of its own, under a name that does not
  // change when it does.
  assert.equal(cacheControlFor('/srv/app/dist/drawio/index.html'), 'no-cache')
})
