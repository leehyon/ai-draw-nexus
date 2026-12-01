import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { getLocale, setLocale, subscribe } from './locale.ts'
import { translate } from './translate.ts'
import type { MessagePath, MessageVars } from './types.ts'

export type { Locale, MessagePath, MessageVars } from './types.ts'
export { LOCALES, LOCALE_NAMES, DEFAULT_LOCALE } from './translate.ts'
export { t, getLocale, setLocale } from './locale.ts'

/**
 * The language of the interface, and the way to speak it.
 *
 * `t` reads the language that is spoken right now, so a component that
 * uses it redraws when the language changes.
 */
export function useTranslation() {
  const locale = useSyncExternalStore(subscribe, getLocale, getLocale)

  const translateInLocale = useCallback(
    (path: MessagePath, vars?: MessageVars) => translate(locale, path, vars),
    [locale]
  )

  return useMemo(
    () => ({ locale, setLocale, t: translateInLocale }),
    [locale, translateInLocale]
  )
}
