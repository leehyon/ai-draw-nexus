/**
 * Provider metadata for the custom LLM configuration.
 *
 * Two independent choices make up a custom endpoint:
 *
 * - **Provider** — which service you talk to. It supplies the default
 *   endpoint, the default model and the credential label, so picking one
 *   fills the form in.
 * - **Format** — which wire protocol the endpoint speaks. Most providers
 *   speak the OpenAI protocol (`/chat/completions`), but several also
 *   expose an Anthropic-compatible endpoint (`/messages`) for tools that
 *   only speak the Anthropic protocol. The backend picks its adapter from
 *   this, so the two must be able to disagree.
 *
 * GitHub Copilot differs: its endpoint is detected per account by the
 * backend, so it has no default base URL and expects a GitHub token rather
 * than an API key. It also speaks its own protocol, so the format choice
 * does not apply to it.
 */

export type LLMProvider = 'openai' | 'deepseek' | 'kimi' | 'copilot'

export type LLMFormat = 'openai' | 'anthropic'

export interface ProviderMeta {
  /** Value stored in the saved config. */
  id: LLMProvider
  /** Label shown in the dropdown. */
  label: string
  /** Default endpoint per wire format; empty means "detected by the backend". */
  defaultBaseUrls: Record<LLMFormat, string>
  /** Default model id per wire format, used as a placeholder. */
  defaultModelIds: Record<LLMFormat, string>
  /** Label of the credential field. */
  keyLabel: string
  /** Placeholder for the credential field. */
  keyPlaceholder: string
  /** Placeholder for the endpoint field. */
  baseUrlPlaceholder: string
  /** Whether the endpoint may be left empty. */
  autoBaseUrl: boolean
  /** Whether the wire format can be chosen for this provider. */
  selectableFormat: boolean
}

export interface FormatMeta {
  id: LLMFormat
  label: string
  /** Short description of the protocol this format speaks. */
  hint: string
}

export const FORMATS: FormatMeta[] = [
  {
    id: 'openai',
    label: 'OpenAI 兼容',
    hint: 'POST {baseUrl}/chat/completions，使用 Authorization: Bearer 认证',
  },
  {
    id: 'anthropic',
    label: 'Anthropic 兼容',
    hint: 'POST {baseUrl}/messages，使用 x-api-key 认证',
  },
]

export const PROVIDERS: ProviderMeta[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    defaultBaseUrls: {
      openai: 'https://api.openai.com/v1',
      anthropic: 'https://api.anthropic.com/v1',
    },
    defaultModelIds: {
      openai: 'gpt-4o-mini',
      anthropic: 'claude-sonnet-4-5',
    },
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.openai.com/v1',
    autoBaseUrl: false,
    selectableFormat: true,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    defaultBaseUrls: {
      openai: 'https://api.deepseek.com/v1',
      anthropic: 'https://api.deepseek.com/anthropic/v1',
    },
    defaultModelIds: {
      openai: 'deepseek-chat',
      anthropic: 'deepseek-chat',
    },
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.deepseek.com/v1',
    autoBaseUrl: false,
    selectableFormat: true,
  },
  {
    id: 'kimi',
    label: 'Kimi (Moonshot)',
    defaultBaseUrls: {
      openai: 'https://api.moonshot.cn/v1',
      anthropic: 'https://api.moonshot.cn/anthropic/v1',
    },
    defaultModelIds: {
      openai: 'kimi-k2-0905-preview',
      anthropic: 'kimi-k2-0905-preview',
    },
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.moonshot.cn/v1',
    autoBaseUrl: false,
    selectableFormat: true,
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    defaultBaseUrls: {
      openai: '',
      anthropic: '',
    },
    defaultModelIds: {
      openai: 'gpt-6-luna',
      anthropic: 'gpt-6-luna',
    },
    keyLabel: 'GitHub Token',
    keyPlaceholder: 'gho_... / github_pat_...',
    baseUrlPlaceholder: '留空即可自动探测',
    autoBaseUrl: true,
    selectableFormat: false,
  },
]

export const DEFAULT_PROVIDER: LLMProvider = 'openai'
export const DEFAULT_FORMAT: LLMFormat = 'openai'

export function getProviderMeta(id: string): ProviderMeta {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0]
}

export function getFormatMeta(id: string): FormatMeta {
  return FORMATS.find((f) => f.id === id) ?? FORMATS[0]
}

/**
 * The default endpoint for a provider in a given format. Empty when the
 * backend detects it (Copilot).
 */
export function getDefaultBaseUrl(provider: string, format: LLMFormat): string {
  return getProviderMeta(provider).defaultBaseUrls[format] ?? ''
}

/**
 * The default model for a provider in a given format.
 */
export function getDefaultModelId(provider: string, format: LLMFormat): string {
  return getProviderMeta(provider).defaultModelIds[format] ?? ''
}

/**
 * True when the given endpoint is one of the known defaults, i.e. the user
 * has not typed a custom one. Used to decide whether switching provider or
 * format should overwrite the field.
 */
export function isKnownBaseUrl(url: string): boolean {
  if (!url) return true
  return PROVIDERS.some((p) => Object.values(p.defaultBaseUrls).includes(url))
}

/**
 * True when the given model is one of the known defaults, i.e. the user has
 * not typed a custom one.
 */
export function isKnownModelId(provider: string, format: LLMFormat, modelId: string): boolean {
  if (!modelId) return true
  const known = new Set<string>()
  for (const p of PROVIDERS) {
    known.add(p.defaultModelIds.openai)
    known.add(p.defaultModelIds.anthropic)
  }
  known.add(getDefaultModelId(provider, format))
  return known.has(modelId)
}
