/**
 * Provider metadata for the custom LLM configuration.
 *
 * A named vendor has a fixed endpoint and a fixed protocol, so the form
 * shows its address without letting it be changed and does not ask about
 * the protocol at all. The **custom** entry is the one that takes a
 * different endpoint, and only there does the protocol have to be stated,
 * because it cannot be inferred.
 *
 * GitHub Copilot differs: its endpoint is detected per account by the
 * backend and it speaks its own protocol, so it needs neither.
 */

export type LLMProvider = 'openai' | 'deepseek' | 'copilot' | 'custom'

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
   * Whether the endpoint can be typed in. A named vendor has a fixed
   * endpoint, so its field is shown but not editable; only the custom entry
   * lets the user point the app somewhere else.
   */
  editableBaseUrl: boolean
  /**
   * Whether the wire protocol has to be stated. A named vendor speaks a
   * known protocol, so only the custom entry needs the choice.
   */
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
    nativeFormat: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModelId: 'gpt-4o-mini',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.openai.com/v1',
    autoBaseUrl: false,
    editableBaseUrl: false,
    selectableFormat: false,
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
    editableBaseUrl: false,
    selectableFormat: false,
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
    editableBaseUrl: false,
    selectableFormat: false,
  },
  {
    id: 'custom',
    label: '自定义',
    nativeFormat: 'openai',
    defaultBaseUrl: '',
    defaultModelId: '',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://your-gateway.example.com/v1',
    autoBaseUrl: false,
    editableBaseUrl: true,
    selectableFormat: true,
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
