/**
 * Provider metadata for the custom LLM configuration.
 *
 * The app speaks one protocol — the OpenAI Responses API — so a provider
 * only has to say where its endpoint is. Every endpoint may be changed: a
 * gateway in front of a vendor is as common as the vendor itself, and a
 * local model has an address that only the machine knows.
 *
 * GitHub Copilot is not offered here: its endpoint and credential are
 * discovered per account by the backend, so it is set through the
 * environment instead of this form.
 */

import type { MessagePath } from '../i18n/types.ts'

export type LLMProvider =
  | 'openai'
  | 'deepseek'
  | 'moonshot'
  | 'minimax'
  | 'ollama'
  | 'anthropic'
  | 'copilot'
  | 'custom'

export interface ProviderMeta {
  /** Value stored in the saved config. */
  id: LLMProvider
  /** Label shown in the dropdown. */
  label: string
  /** Default endpoint. */
  defaultBaseUrl: string
  /** Default model id, used as a placeholder. */
  defaultModelId: string
  /** Label of the credential field. */
  keyLabel: string
  /** Placeholder for the credential field. */
  keyPlaceholder: string
  /** Placeholder for the endpoint field. */
  baseUrlPlaceholder: string
  /**
   * The key of the translated label of the credential field.
   *
   * A provider whose label reads the same in every language has none; a
   * provider whose label is a sentence has one.
   */
  keyLabelKey?: MessagePath
  /** The key of the translated placeholder of the credential field. */
  keyPlaceholderKey?: MessagePath
  /** The key of the translated placeholder of the endpoint field. */
  baseUrlPlaceholderKey?: MessagePath
  /** Whether the endpoint may be left empty (the backend finds it). */
  autoBaseUrl: boolean
  /** Whether the key may be left empty. */
  optionalKey?: boolean
  /**
   * Whether the entry is offered in the dropdown.
   *
   * A hidden entry is still known: a config that was saved with it keeps
   * working.
   */
  hidden?: boolean
}

export const PROVIDERS: ProviderMeta[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModelId: 'gpt-4o-mini',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.openai.com/v1',
    autoBaseUrl: false,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    defaultBaseUrl: 'https://api.deepseek.com',
    defaultModelId: 'deepseek-chat',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.deepseek.com',
    autoBaseUrl: false,
  },
  {
    id: 'moonshot',
    label: 'Kimi',
    defaultBaseUrl: 'https://api.moonshot.cn/v1',
    defaultModelId: 'moonshot-v1-32k',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.moonshot.cn/v1',
    autoBaseUrl: false,
  },
  {
    id: 'minimax',
    label: 'MiniMax',
    defaultBaseUrl: 'https://api.minimaxi.com/v1',
    defaultModelId: 'MiniMax-M1',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.minimaxi.com/v1',
    autoBaseUrl: false,
  },
  {
    id: 'ollama',
    label: 'Ollama',
    defaultBaseUrl: 'http://127.0.0.1:11434/v1',
    defaultModelId: 'qwen3',
    keyLabel: 'API Key',
    keyPlaceholder: '',
    keyLabelKey: 'provider.keyLabelOptional',
    keyPlaceholderKey: 'provider.keyPlaceholderLocal',
    baseUrlPlaceholder: 'http://127.0.0.1:11434/v1',
    autoBaseUrl: false,
    optionalKey: true,
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultModelId: 'claude-sonnet-4-5',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-ant-...',
    baseUrlPlaceholder: 'https://api.anthropic.com/v1',
    autoBaseUrl: false,
  },
  {
    id: 'custom',
    label: 'OpenAI-Compatible',
    defaultBaseUrl: '',
    defaultModelId: '',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://your-gateway.example.com/v1',
    autoBaseUrl: false,
    optionalKey: true,
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    defaultBaseUrl: '',
    defaultModelId: 'gpt-6-luna',
    keyLabel: 'GitHub Token',
    keyPlaceholder: 'gho_... / github_pat_...',
    baseUrlPlaceholder: '',
    baseUrlPlaceholderKey: 'provider.baseUrlAuto',
    autoBaseUrl: true,
    hidden: true,
  },
]

/**
 * The providers the form offers, in the order they are listed.
 *
 * The order is the name's own: the list is read, so it reads in order. The
 * openai-compatible entry is the last of the names, and it belongs last: it
 * is the one that is not a vendor.
 */
export const VISIBLE_PROVIDERS: ProviderMeta[] = PROVIDERS.filter(
  (p) => !p.hidden,
).sort((a, b) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0))

export const DEFAULT_PROVIDER: LLMProvider = 'openai'

export function getProviderMeta(id: string): ProviderMeta {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0]
}

/**
 * True when the given endpoint is one of the known defaults, i.e. the user
 * has not typed a custom one. Used to decide whether switching provider
 * should overwrite the field.
 */
export function isKnownBaseUrl(url: string): boolean {
  if (!url) return true
  return PROVIDERS.some((p) => p.defaultBaseUrl && p.defaultBaseUrl === url)
}

/**
 * True when the given model is one of the known defaults, i.e. the user has
 * not typed a custom one.
 */
export function isKnownModelId(modelId: string): boolean {
  if (!modelId) return true
  return PROVIDERS.some((p) => p.defaultModelId && p.defaultModelId === modelId)
}