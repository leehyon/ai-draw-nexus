import { corsHeaders } from './_shared/cors'
import { testLLMConnection, type TestLLMRequest } from './_shared/test-llm'
import { validateAccessPassword } from './_shared/auth'
import type { Env } from './_shared/types'

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { headers: corsHeaders })
}

interface PagesContext {
  request: Request
  env: Env
}

/**
 * Tests a provider the user is about to save.
 *
 * The endpoint carries the user's own key, so it asks for the same password
 * the chat does.
 */
export const onRequestPost: PagesFunction<Env> = async (context: PagesContext) => {
  const { request, env } = context

  try {
    const { valid } = validateAccessPassword(request, env)
    if (!valid) {
      return new Response(JSON.stringify({ ok: false, error: '访问密码错误' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body = (await request.json()) as TestLLMRequest
    const result = await testLLMConnection(body)

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Test LLM error:', error)
    return new Response(JSON.stringify({ ok: false, error: '测试失败，请稍后重试' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
}
