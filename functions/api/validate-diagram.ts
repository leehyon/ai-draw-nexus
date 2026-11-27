import { corsHeaders } from './_shared/cors'
import { validateAccessPassword } from './_shared/auth'
import { runDiagramValidation } from './_shared/validate-diagram'
import type { Env, LLMConfig } from './_shared/types'

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { headers: corsHeaders })
}

interface PagesContext {
  request: Request
  env: Env
}

export const onRequestPost: PagesFunction<Env> = async (context: PagesContext) => {
  const { request, env } = context

  try {
    const { valid } = validateAccessPassword(request, env)
    if (!valid) {
      return new Response(JSON.stringify({ error: '访问密码错误' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body = await request.json() as {
      imageData?: string
      llmConfig?: LLMConfig
    }

    const outcome = await runDiagramValidation(
      body.imageData ?? '',
      env,
      body.llmConfig,
    )

    if (!outcome.checked) {
      // A check that did not run is not a check that passed.
      return new Response(JSON.stringify({ error: outcome.error }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify(outcome.result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Validate diagram error:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : '检查失败' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
}
