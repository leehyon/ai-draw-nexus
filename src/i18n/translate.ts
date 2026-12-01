import { zhCN } from './locales/zh-CN.ts'
import { en } from './locales/en.ts'
import type { Locale, MessagePath, MessageVars } from './types.ts'

/**
 * The message tree of every language.
 */
const MESSAGES: Record<Locale, Record<string, unknown>> = {
  'zh-CN': zhCN,
  en,
}

/**
 * The language the interface speaks when nothing says otherwise.
 *
 * Chinese is the default because the app was Chinese first; a visitor
 * chooses otherwise with the switch in the header.
 */
export const DEFAULT_LOCALE: Locale = 'zh-CN'

/**
 * The languages offered, in the order they are listed.
 */
export const LOCALES: Locale[] = ['zh-CN', 'en']

/**
 * The name of a language, in that language.
 */
export const LOCALE_NAMES: Record<Locale, string> = {
  'zh-CN': '中文',
  en: 'English',
}

/**
 * Reads a message out of a tree.
 *
 * The path is the key itself, so a message that is not there shows its
 * own path rather than an empty label: the missing key is visible, not
 * silent.
 */
function lookup(tree: Record<string, unknown>, path: string): string | undefined {
  let node: unknown = tree

  for (const part of path.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined
    node = (node as Record<string, unknown>)[part]
  }

  return typeof node === 'string' ? node : undefined
}

/**
 * Fills the `{placeholders}` of a message.
 */
function fill(template: string, vars?: MessageVars): string {
  if (!vars) return template

  let filled = template
  for (const [key, value] of Object.entries(vars)) {
    filled = filled.replaceAll(`{${key}}`, String(value))
  }
  return filled
}

/**
 * The text of a message, in a given language.
 *
 * This is the pure part: it takes the language as an argument, so it can
 * be used outside React — in a service, in a test, in the module that
 * builds the request the model answers.
 */
export function translate(locale: Locale, path: MessagePath, vars?: MessageVars): string {
  const tree = MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE]
  const message = lookup(tree, path) ?? lookup(MESSAGES[DEFAULT_LOCALE], path) ?? path
  return fill(message, vars)
}
