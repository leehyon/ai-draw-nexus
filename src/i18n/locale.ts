import { DEFAULT_LOCALE, translate } from './translate.ts'
import type { Locale, MessagePath, MessageVars } from './types.ts'

const STORAGE_KEY = 'ai-draw-nexus.locale'

/**
 * The language the browser asked for, when it asked for one we speak.
 *
 * A visitor whose browser says "zh" gets Chinese; everybody else gets
 * English. A language that was chosen before is remembered and wins.
 */
function detectLocale(): Locale {
  // The browser is what answers this question, so a place without one
  // (the Node test run) keeps the default.
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return DEFAULT_LOCALE
  }

  const wanted = navigator.language?.toLowerCase() ?? ''
  if (wanted.startsWith('zh')) return 'zh-CN'
  if (wanted.startsWith('en')) return 'en'
  return DEFAULT_LOCALE
}

function readStoredLocale(): Locale | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === 'zh-CN' || stored === 'en' ? stored : null
  } catch {
    return null
  }
}

/**
 * The language that is spoken right now.
 */
let current: Locale = readStoredLocale() ?? detectLocale()

/**
 * Everyone who wants to know when the language changes.
 */
const listeners = new Set<() => void>()

/**
 * Tells the document which language it is in.
 *
 * The browser reads this to pick a hyphenation and a screen reader reads
 * it to pick a voice, so it has to follow the language that is spoken.
 */
function applyDocumentLanguage(locale: Locale) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = locale
}

applyDocumentLanguage(current)

/**
 * The language that is spoken right now.
 */
export function getLocale(): Locale {
  return current
}

/**
 * Speaks another language from now on.
 *
 * The choice is remembered, so it is still in force the next time the
 * app is opened.
 */
export function setLocale(locale: Locale) {
  if (locale === current) return

  current = locale
  applyDocumentLanguage(locale)

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, locale)
    } catch {
      // A browser that refuses to store the choice still speaks the
      // language that was picked, for as long as the tab is open.
    }
  }

  for (const listener of listeners) listener()
}

/**
 * Watches the language.
 *
 * The listener is called whenever the language changes, and the one it
 * returns stops the watching.
 */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * The text of a message, in the language that is spoken right now.
 *
 * Use it where there is no React around — a service, a validator, a
 * module that builds the request the model answers. In a component use
 * `useTranslation`, so the component redraws when the language changes.
 */
export function t(path: MessagePath, vars?: MessageVars): string {
  return translate(current, path, vars)
}
