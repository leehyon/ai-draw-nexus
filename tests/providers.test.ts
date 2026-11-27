/**
 * Test for the provider list of the custom LLM configuration.
 *
 * The form is where a user says where their model lives, so the list has to
 * name the providers that are there and hide the one that is set through
 * the environment instead.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  PROVIDERS,
  VISIBLE_PROVIDERS,
  getProviderMeta,
  isKnownBaseUrl,
  isKnownModelId,
} from '../src/constants/providers.ts'

test('the form offers the providers that are there', () => {
  const ids = VISIBLE_PROVIDERS.map((p) => p.id)

  for (const expected of [
    'openai',
    'deepseek',
    'moonshot',
    'minimax',
    'ollama',
    'anthropic',
    'custom',
  ]) {
    assert.ok(ids.includes(expected as never), `${expected} is missing`)
  }
})

test('the list is in the order of the names', () => {
  const labels = VISIBLE_PROVIDERS.map((p) => p.label)

  assert.deepEqual(labels, [...labels].sort((a, b) => (a < b ? -1 : 1)))
})

test('Moonshot is called Kimi', () => {
  assert.equal(getProviderMeta('moonshot').label, 'Kimi')
})

test('GitHub Copilot is not offered in the form', () => {
  // Its endpoint and credential are discovered per account by the backend,
  // so it is set through the environment instead.
  assert.ok(!VISIBLE_PROVIDERS.some((p) => p.id === 'copilot'))
})

test('a hidden provider is still known', () => {
  // A config that was saved with it keeps working.
  assert.equal(getProviderMeta('copilot').label, 'GitHub Copilot')
  assert.equal(getProviderMeta('copilot').hidden, true)
})

test('an unknown provider falls back to the first', () => {
  assert.equal(getProviderMeta('nonsense').id, 'openai')
})

test('every provider has an endpoint that can be changed', () => {
  // A gateway in front of a vendor is as common as the vendor itself.
  for (const provider of VISIBLE_PROVIDERS) {
    assert.equal(
      (provider as unknown as { editableBaseUrl?: boolean }).editableBaseUrl,
      undefined,
      `${provider.id} still marks its endpoint as fixed`,
    )
  }
})

test('a provider with an endpoint says which one', () => {
  assert.equal(
    getProviderMeta('moonshot').defaultBaseUrl,
    'https://api.moonshot.cn/v1',
  )
  assert.equal(
    getProviderMeta('minimax').defaultBaseUrl,
    'https://api.minimaxi.com/v1',
  )
  assert.equal(
    getProviderMeta('ollama').defaultBaseUrl,
    'http://127.0.0.1:11434/v1',
  )
  assert.equal(
    getProviderMeta('anthropic').defaultBaseUrl,
    'https://api.anthropic.com/v1',
  )
})

test('a local model needs no key', () => {
  assert.equal(getProviderMeta('ollama').optionalKey, true)
  assert.equal(getProviderMeta('openai').optionalKey, undefined)
})

test('the known endpoints and models are told apart from typed ones', () => {
  assert.ok(isKnownBaseUrl('https://api.openai.com/v1'))
  assert.ok(!isKnownBaseUrl('https://my-gateway.example.com/v1'))
  assert.ok(isKnownBaseUrl(''))

  assert.ok(isKnownModelId('gpt-4o-mini'))
  assert.ok(!isKnownModelId('my-own-model'))
  assert.ok(isKnownModelId(''))
})

test('every visible provider is in the list', () => {
  assert.equal(VISIBLE_PROVIDERS.length, PROVIDERS.length - 1)
})
