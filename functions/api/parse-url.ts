import { corsHeaders } from './_shared/cors'
import { parseUrlContent, type ParseErrorCode } from './_shared/parse-url'
import { validateAccessPassword } from './_shared/auth'
import type { Env } from './_shared/types'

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
    // The endpoint fetches a URL the client names, so it asks for the same
    // password the chat does.
    const { valid } = validateAccessPassword(request, env)
    if (!valid) {
      return new Response(JSON.stringify({ error: '访问密码错误' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { url } = await request.json() as { url: string }

    // The extractor fetches the page itself, one hop at a time, so that
    // every redirect can be checked before it is made. The platform's own
    // fetch does not follow redirects here: a public page may point at an
    // address of the function's own network.
    const result = await parseUrlContent(url)

    if (!result.ok) {
      return new Response(JSON.stringify({ error: result.error, code: result.code }), {
        status: result.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({
      success: true,
      data: result.article,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Parse URL error:', error)
    // The reason is named, not the raw exception: the message the user reads
    // has to say what went wrong, in their language.
    const code: ParseErrorCode = 'http_error'
    return new Response(
      JSON.stringify({ error: '解析失败，请稍后重试', code }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
}
