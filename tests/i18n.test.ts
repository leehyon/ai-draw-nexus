/**
 * Test for the two languages of the interface.
 *
 * The text the reader sees comes from here, so a language that is missing a
 * message shows a blank label and a language that has one the other does
 * not shows a key. These assertions fail when either happens.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { zhCN } from '../src/i18n/locales/zh-CN.ts'
import { en } from '../src/i18n/locales/en.ts'
import { translate } from '../src/i18n/translate.ts'

/** Every dotted path into a message tree. */
function paths(tree: unknown, prefix = ''): string[] {
  if (typeof tree !== 'object' || tree === null) return [prefix]

  return Object.entries(tree as Record<string, unknown>).flatMap(([key, value]) =>
    paths(value, prefix ? `${prefix}.${key}` : key)
  )
}

test('both languages have every message', () => {
  const zhPaths = paths(zhCN).sort()
  const enPaths = paths(en).sort()

  assert.deepEqual(enPaths, zhPaths, 'the languages do not have the same messages')
})

test('no message is empty', () => {
  for (const [locale, tree] of [['zh-CN', zhCN], ['en', en]] as const) {
    for (const path of paths(tree)) {
      const message = translate(locale as 'zh-CN' | 'en', path as never)
      assert.ok(message.trim().length > 0, `${path} is empty in ${locale}`)
    }
  }
})

test('a message is read in the language that is asked for', () => {
  assert.equal(translate('zh-CN', 'common.cancel'), '取消')
  assert.equal(translate('en', 'common.cancel'), 'Cancel')
})

test('the placeholders of a message are filled', () => {
  assert.equal(
    translate('en', 'file.maxAttachments', { count: 5 }),
    'At most 5 attachments',
  )
  assert.equal(
    translate('zh-CN', 'file.maxAttachments', { count: 5 }),
    '最多只能添加 5 个附件',
  )
})

test('a message that is not there shows its own path', () => {
  // The path is visible rather than a blank label, so the missing key can
  // be found.
  const missing = translate('en', 'common.noSuchMessage' as never)
  assert.equal(missing, 'common.noSuchMessage')
})
