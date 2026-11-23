/**
 * Provider metadata for the custom LLM configuration.
 *
 * DeepSeek and Kimi both expose an OpenAI-compatible API, so the backend needs
 * no special handling for them — only a sensible default endpoint and model.
 * GitHub Copilot differs: its endpoint is detected per account by the backend,
 * so it has no default base URL and expects a GitHub token rather than an API key.
 */

export type LLMProvider = 'openai' | 'deepseek' | 'kimi' | 'copilot'

export interface ProviderMeta {
  /** Value stored in the saved config. */
  id: LLMProvider
  /** Label shown in the dropdown. */
  label: string
  /** Default API endpoint; empty means "detected by the backend". */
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
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModelId: 'deepseek-chat',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.deepseek.com/v1',
    autoBaseUrl: false,
  },
  {
    id: 'kimi',
    label: 'Kimi (Moonshot)',
    defaultBaseUrl: 'https://api.moonshot.cn/v1',
    defaultModelId: 'kimi-k2-0905-preview',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-...',
    baseUrlPlaceholder: 'https://api.moonshot.cn/v1',
    autoBaseUrl: false,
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
  },
]

export const DEFAULT_PROVIDER: LLMProvider = 'openai'

export function getProviderMeta(id: string): ProviderMeta {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0]
}
