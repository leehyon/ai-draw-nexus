export interface Env {
  AI_PROVIDER: string
  AI_BASE_URL: string
  AI_API_KEY: string
  AI_MODEL_ID: string
  /**
   * Wire protocol of the endpoint: 'openai' (chat/completions) or
   * 'anthropic' (messages). Overrides the provider default when a custom
   * endpoint speaks the other protocol.
   */
  AI_API_FORMAT?: string
  ACCESS_PASSWORD?: string
  /** Optional explicit Copilot host override (enterprise proxies, gateways). */
  COPILOT_BASE_URL?: string
}

export interface LLMConfig {
  provider: string
  /** 'openai' | 'anthropic' — which wire protocol the endpoint speaks. */
  format?: string
  baseUrl: string
  apiKey: string
  modelId: string
}

export interface Message {
  role: 'system' | 'user' | 'assistant'
  content: string | ContentPart[]
}

export interface ContentPart {
  type: 'text' | 'image_url'
  text?: string
  image_url?: { url: string }
}

export interface AnthropicContentPart {
  type: 'text' | 'image'
  text?: string
  source?: {
    type: 'base64'
    media_type: string
    data: string
  }
}

export interface ChatRequest {
  messages: Message[]
  stream?: boolean
  llmConfig?: LLMConfig
}

export interface OpenAIResponse {
  choices: Array<{
    message: {
      content: string
    }
  }>
}

export interface AnthropicResponse {
  content: Array<{
    type: string
    text: string
  }>
}
