/**
 * Provider metadata for the custom LLM configuration.
 *
 * The app speaks one protocol — the OpenAI Responses API — so a provider
 * only has to say where its endpoint is. A named vendor has a fixed
 * endpoint, so the form shows its address without letting it be changed.
 * The **custom** entry is the one that takes a different endpoint.
 *
 * GitHub Copilot differs: its endpoint is detected per account by the
 * backend, so it has no address to show at all.
 */

export type LLMProvider = 'openai' | 'deepseek' | 'copilot' | 'custom'

export interface ProviderMeta {
  /** Value stored in the saved config. */
  id: LLMProvider
  /** Label shown in the dropdown. */
  label: string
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
    editableBaseUrl: false,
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
    editableBaseUrl: false,
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    defaultBaseUrl: '',
    defaultModelId: 'gpt-6-luna',
    keyLabel: 'GitHub Token',
    keyPlaceholder: 'gho_... / github_pat_...',
    baseUrlPlaceholder: '留空即可自动探测',
    autoBaseUrl: true,
    editableBaseUrl: false,
  },
  {
    id: 'custom',
    label: '自定义',
    defaultBaseUrl: '',
    defaultModelId: '',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://your-gateway.example.com/v1',
    autoBaseUrl: false,
    editableBaseUrl: true,
  },
]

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
