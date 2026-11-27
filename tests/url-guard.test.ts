/**
 * Test for the URL guard.
 *
 * The `parse-url` endpoint fetches whatever URL the client sends. These
 * assertions fail when the guard lets an address of the server's own
 * network through, or when it starts blocking ordinary public pages.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isPrivateIp,
  isPrivateHostname,
  blockedUrlReasonWithoutDns,
} from '../functions/api/_shared/urlGuard.ts'
import { parseUrlContent } from '../functions/api/_shared/parse-url.ts'

const originalFetch = globalThis.fetch

test.afterEach(() => {
  globalThis.fetch = originalFetch
})

// ============================================================================
// The addresses
// ============================================================================

test('the private IPv4 ranges are private', () => {
  for (const ip of [
    '10.0.0.1',
    '10.255.255.254',
    '172.16.0.1',
    '172.31.255.254',
    '192.168.1.1',
    '169.254.169.254',
    '127.0.0.1',
    '0.0.0.0',
    '100.64.0.1',
  ]) {
    assert.equal(isPrivateIp(ip), true, `${ip} is private`)
  }
})

test('the public IPv4 addresses are not private', () => {
  for (const ip of [
    '8.8.8.8',
    '1.1.1.1',
    '172.15.0.1',
    '172.32.0.1',
    '192.167.1.1',
    '192.169.1.1',
    '11.0.0.1',
  ]) {
    assert.equal(isPrivateIp(ip), false, `${ip} is public`)
  }
})

test('the private IPv6 addresses are private', () => {
  for (const ip of ['::1', '::', 'fc00::1', 'fd12:3456::1', 'fe80::1']) {
    assert.equal(isPrivateIp(ip), true, `${ip} is private`)
  }
})

test('the well-known private host names are private', () => {
  for (const host of [
    'localhost',
    '127.0.0.1',
    '::1',
    '169.254.169.254',
    'metadata.google.internal',
    'printer.local',
    'db.internal',
    'x.localhost',
  ]) {
    assert.equal(isPrivateHostname(host), true, `${host} is private`)
  }
})

test('an ordinary host name is not private', () => {
  for (const host of [
    'example.com',
    'www.iana.org',
    'mp.weixin.qq.com',
    'notlocalhost.com',
  ]) {
    assert.equal(isPrivateHostname(host), false, `${host} is public`)
  }
})

// ============================================================================
// The reason
// ============================================================================

test('only http and https are allowed', () => {
  assert.equal(blockedUrlReasonWithoutDns('file:///etc/passwd'), 'scheme')
  assert.equal(blockedUrlReasonWithoutDns('gopher://example.com/'), 'scheme')
  assert.equal(blockedUrlReasonWithoutDns('data:text/html,<h1>x'), 'scheme')
  assert.equal(blockedUrlReasonWithoutDns('ftp://example.com/x'), 'scheme')
})

test('a private address is refused', () => {
  assert.equal(
    blockedUrlReasonWithoutDns('http://127.0.0.1:8790/api/health'),
    'private',
  )
  assert.equal(
    blockedUrlReasonWithoutDns('http://169.254.169.254/latest/meta-data/'),
    'private',
  )
  assert.equal(blockedUrlReasonWithoutDns('http://192.168.1.1/'), 'private')
})

test('an ordinary URL is not refused', () => {
  assert.equal(blockedUrlReasonWithoutDns('https://example.com/post'), null)
  assert.equal(blockedUrlReasonWithoutDns('http://www.iana.org/'), null)
})

// ============================================================================
// The endpoint
// ============================================================================

test('the endpoint refuses a private address before it fetches it', async () => {
  let fetched = false
  globalThis.fetch = (async () => {
    fetched = true
    return new Response('<html></html>', { status: 200 })
  }) as typeof globalThis.fetch

  const result = await parseUrlContent('http://169.254.169.254/latest/meta-data/')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.status, 403)
  assert.equal(fetched, false, 'nothing was fetched')
})

test('the endpoint refuses a scheme that is not http', async () => {
  let fetched = false
  globalThis.fetch = (async () => {
    fetched = true
    return new Response('<html></html>', { status: 200 })
  }) as typeof globalThis.fetch

  const result = await parseUrlContent('file:///etc/passwd')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.status, 400)
  assert.equal(fetched, false, 'nothing was fetched')
})

test('an ordinary page is still fetched', async () => {
  let fetchedUrl = ''
  globalThis.fetch = (async (input: string | URL | Request) => {
    fetchedUrl = typeof input === 'string' ? input : input.toString()
    return new Response(
      '<html><head><title>Hello</title></head><body><article><p>' +
        'Some article text that is long enough for the readability heuristics ' +
        'to accept this page as an article rather than a navigation shell. ' +
        'A second sentence adds to the length of the text on the page.</p>' +
        '</article></body></html>',
      { status: 200 },
    )
  }) as typeof globalThis.fetch

  const result = await parseUrlContent('https://example.com/post')

  assert.equal(fetchedUrl, 'https://example.com/post')
  assert.equal(result.ok, true)
})
