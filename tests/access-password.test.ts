/**
 * Test for what the access password buys.
 *
 * The password is not a door: a request without one is still served, it
 * only spends the day's quota. A request with the right password is
 * served and spends nothing. A request with the wrong password is refused.
 *
 * The check is shared by the local Express backend and the Cloudflare
 * Function, so this test holds both of them to the same contract.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { validateAccessPassword } from '../functions/api/_shared/auth.ts'
import type { Env } from '../functions/api/_shared/types.ts'

const PASSWORD = 'a-secret'

/** A request as the shared check reads it: the header and nothing else. */
function requestWith(password?: string): Request {
  return {
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'x-access-password' && password !== undefined
          ? password
          : null,
    },
  } as unknown as Request
}

const env = { ACCESS_PASSWORD: PASSWORD } as unknown as Env
const noPassword = {} as unknown as Env

test('without a configured password every request is valid and spends quota', () => {
  const result = validateAccessPassword(requestWith(PASSWORD), noPassword)
  assert.equal(result.valid, true)
  assert.equal(result.exempt, false)
})

test('the right password is valid and frees the quota', () => {
  const result = validateAccessPassword(requestWith(PASSWORD), env)
  assert.equal(result.valid, true)
  assert.equal(result.exempt, true)
})

test('the wrong password is refused', () => {
  const result = validateAccessPassword(requestWith('not-the-password'), env)
  assert.equal(result.valid, false)
  assert.equal(result.exempt, false)
})

test('a request without a password is served, but spends the quota', () => {
  const result = validateAccessPassword(requestWith(), env)
  assert.equal(result.valid, true)
  assert.equal(result.exempt, false)
})
