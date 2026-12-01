import type { MessageTree } from './locales/zh-CN.ts'

/**
 * The languages the interface speaks.
 */
export type Locale = 'zh-CN' | 'en'

/**
 * Every dotted path into the message tree.
 *
 * The paths are computed from the tree itself, so a key that does not exist
 * cannot be passed to `t` — it does not compile.
 */
export type MessagePath = Leaves<MessageTree>

type Leaves<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : Leaves<T[K], `${Prefix}${K}.`>
}[keyof T & string]

/**
 * The values that fill the `{placeholders}` of a message.
 */
export type MessageVars = Record<string, string | number>

/**
 * A message tree: the shape every locale has to have.
 */
export type Messages = MessageTree
