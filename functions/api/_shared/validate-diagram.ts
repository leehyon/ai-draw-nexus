/**
 * The visual check, the model call behind it.
 *
 * The check is asked of the server's own model. A check that did not run is
 * never reported as a check that passed: the caller gets the reason, and the
 * diagram stays as it is.
 */
import type { Env, LLMConfig, Message } from './types.ts'
import { callResponses } from './ai-providers.ts'
import { callCopilot } from './copilot.ts'
import {
  VALIDATION_SYSTEM_PROMPT,
  parseValidationResult,
  type DiagramValidationResult,
} from './validation.ts'

/**
 * The largest image the check takes, in characters of the data URL. Well
 * above a diagram capture, and well below what the model would refuse.
 */
export const MAX_IMAGE_DATA_LENGTH = 5 * 1024 * 1024

export type ValidationOutcome =
  | { checked: true; result: DiagramValidationResult }
  | { checked: false; error: string }

/**
 * The environment the call goes to: the server's own, unless the client
 * brought its own model configuration.
 */
function effectiveEnv(env: Env, llmConfig?: LLMConfig): Env {
  if (!llmConfig || !llmConfig.apiKey) return env
  return {
    AI_PROVIDER: llmConfig.provider || env.AI_PROVIDER,
    AI_BASE_URL: llmConfig.baseUrl || env.AI_BASE_URL,
    AI_API_KEY: llmConfig.apiKey,
    AI_MODEL_ID: llmConfig.modelId || env.AI_MODEL_ID,
  }
}

/**
 * Asks the model to look at the rendered diagram.
 *
 * @param imageData - The rendered diagram, as a PNG data URL
 */
export async function runDiagramValidation(
  imageData: string,
  env: Env,
  llmConfig?: LLMConfig,
): Promise<ValidationOutcome> {
  if (!imageData) {
    return { checked: false, error: '没有可检查的图像' }
  }
  if (!imageData.startsWith('data:image/')) {
    return { checked: false, error: '图像格式无效' }
  }
  if (imageData.length > MAX_IMAGE_DATA_LENGTH) {
    return { checked: false, error: '图像过大' }
  }

  const target = effectiveEnv(env, llmConfig)
  const provider = (target.AI_PROVIDER || 'openai').toLowerCase()
  const isCopilot = provider === 'copilot'

  if (!isCopilot && !target.AI_BASE_URL) {
    target.AI_BASE_URL = 'https://api.openai.com/v1'
  }
  if (!target.AI_API_KEY) {
    return { checked: false, error: '服务器未配置模型，无法检查图像' }
  }

  const messages: Message[] = [
    { role: 'system', content: VALIDATION_SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: 'Please analyze this diagram for visual quality issues.',
        },
        { type: 'image_url', image_url: { url: imageData } },
      ],
    },
  ]

  try {
    const raw = isCopilot
      ? await callCopilot(messages, target)
      : await callResponses(messages, target)

    const result = parseValidationResult(raw)
    if (!result) {
      return { checked: false, error: '模型没有返回可读的结果' }
    }
    return { checked: true, result }
  } catch (error) {
    return {
      checked: false,
      error: error instanceof Error ? error.message : '检查失败',
    }
  }
}
