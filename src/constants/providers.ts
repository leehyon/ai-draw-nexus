/**
 * Provider metadata for the custom LLM configuration.
 *
 * A custom endpoint is described by two things, but the user only has to
 * choose one of them:
 *
 * - **Provider** — which service you talk to. Every vendor speaks a
 *   specific protocol natively: OpenAI-compatible services speak
 *   `/chat/completions`, Anthropic speaks `/messages`. The vendor therefore
 *   carries its own format, and no format picker is shown for it.
 * - **Format** — only needed for a **custom** endpoint, where the protocol
 *   cannot be inferred from the vendor. This is the one case where the
 *   picker appears.
 *
 * GitHub Copilot differs: its endpoint is detected per account by the
 * backend and it speaks its own protocol, so it needs neither.
 */

export type LLMProvider = 'openai' | 'deepseek' | 'copilot'

export type LLMFormat = 'openai' | 'anthropic'

export interface ProviderMeta {
  /** Value stored in the saved config. */
  id: LLMProvider
  /** Label shown in the dropdown. */
  label: string
  /** The protocol this vendor speaks natively. */
  nativeFormat: LLMFormat
  /** Default endpoint; empty when there is none. */
  defaultBaseUrl: string
  /** Default model id, used as a placeholder. */
  defaultModelId: string
  /** Label of the credential field. */
  keyLabel: string
  /** Placeholder for the credential field. */
  keyPlaceholder: string
  /** Placeholder for the endpoint field. */
  baseUrlPlaceholder: string
  /** Whether the endpoint may be left empty. */
  autoBaseUrl: boolean
  /**
   * Whether the wire protocol can be chosen for this vendor. A vendor with a
   * fixed protocol does not need it; the picker appears for it only once the
   * endpoint has been pointed somewhere else.
   */
  supportsFormat: boolean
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
    nativeFormat: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModelId: 'gpt-4o-mini',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.openai.com/v1',
    autoBaseUrl: false,
    supportsFormat: true,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    nativeFormat: 'openai',
    defaultBaseUrl: 'https://api.deepseek.com',
    defaultModelId: 'deepseek-chat',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.deepseek.com',
    autoBaseUrl: false,
    supportsFormat: true,
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    nativeFormat: 'openai',
    defaultBaseUrl: '',
    defaultModelId: 'gpt-6-luna',
    keyLabel: 'GitHub Token',
    keyPlaceholder: 'gho_... / github_pat_...',
    baseUrlPlaceholder: '留空即可自动探测',
    autoBaseUrl: true,
    supportsFormat: false,
  },
]

/** Endpoint placeholder shown for a custom endpoint, per protocol. */
export const CUSTOM_BASE_URL_PLACEHOLDERS: Record<LLMFormat, string> = {
  openai: 'https://your-gateway.example.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
}

export const DEFAULT_PROVIDER: LLMProvider = 'openai'
export const DEFAULT_FORMAT: LLMFormat = 'openai'

export function getProviderMeta(id: string): ProviderMeta {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0]
}

export function getFormatMeta(id: string): FormatMeta {
  return FORMATS.find((f) => f.id === id) ?? FORMATS[0]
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
