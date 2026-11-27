import type { Env, ChatRequest, LLMConfig } from './_shared/types'
import { corsHeaders, handleCors } from './_shared/cors'
import { validateAccessPassword } from './_shared/auth'
import { callResponses } from './_shared/ai-providers'
import { streamResponses } from './_shared/stream-responses'
import { callCopilot, streamCopilot } from './_shared/copilot'
import { validateImageParts } from './_shared/attachments'
import { callAnthropic, streamAnthropic } from './_shared/anthropic'

interface PagesContext {
  request: Request
  env: Env
}

/**
 * 根据 LLM 配置创建有效的环境变量对象
 */
function createEffectiveEnv(env: Env, llmConfig?: LLMConfig): Env {
  // A local model needs no key, so a configuration that has only an address
  // is still a configuration: it says which model answers.
  if (!llmConfig || (!llmConfig.apiKey && !llmConfig.baseUrl)) {
    return env
  }
  return {
    AI_PROVIDER: llmConfig.provider || env.AI_PROVIDER,
    AI_BASE_URL: llmConfig.baseUrl || env.AI_BASE_URL,
    AI_API_KEY: llmConfig.apiKey || env.AI_API_KEY,
    AI_MODEL_ID: llmConfig.modelId || env.AI_MODEL_ID,
  }
}

/**
 * Copilot has its own adapter because its endpoint and credential are
 * discovered per account; Anthropic has its own because it speaks another
 * protocol. Everything else speaks the Responses API.
 */
function isCopilot(env: Env): boolean {
  return (env.AI_PROVIDER || '').toLowerCase() === 'copilot'
}

function isAnthropic(env: Env): boolean {
  return (env.AI_PROVIDER || '').toLowerCase() === 'anthropic'
}

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { headers: corsHeaders })
}

export const onRequestPost: PagesFunction<Env> = async (context: PagesContext) => {
  const { request, env } = context

  try {
    const { valid, exempt } = validateAccessPassword(request, env)
    if (!valid) {
      return new Response(JSON.stringify({ error: '访问密码错误' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body: ChatRequest = await request.json()
    const { messages, stream = false, llmConfig } = body

    if (!messages || !Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: 'Invalid request: messages required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // The pictures are checked here, so a picture that is not the format it
    // says it is is refused with a reason the user can act on.
    const images = validateImageParts(messages)
    if (!images.valid) {
      return new Response(JSON.stringify({ error: images.error }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // 使用自定义 LLM 配置时也免除配额
    const hasCustomLLM = !!(llmConfig && llmConfig.apiKey)
    const effectiveExempt = exempt || hasCustomLLM
    const effectiveEnv = createEffectiveEnv(env, llmConfig)
    const quotaHeaders = { ...corsHeaders, 'X-Quota-Exempt': effectiveExempt ? 'true' : 'false' }

    if (stream) {
      if (isAnthropic(effectiveEnv)) {
        return streamAnthropic(messages, effectiveEnv, effectiveExempt)
      }
      return isCopilot(effectiveEnv)
        ? streamCopilot(messages, effectiveEnv, effectiveExempt)
        : streamResponses(messages, effectiveEnv, effectiveExempt)
    }

    const response = isAnthropic(effectiveEnv)
      ? await callAnthropic(messages, effectiveEnv)
      : isCopilot(effectiveEnv)
        ? await callCopilot(messages, effectiveEnv)
        : await callResponses(messages, effectiveEnv)

    return new Response(JSON.stringify({ content: response }), {
      headers: { ...quotaHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Chat error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
}
