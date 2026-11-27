/**
 * Anthropic speaks its own protocol.
 *
 * The app speaks the OpenAI Responses API, and Anthropic does not offer
 * that: its endpoint is POST {baseUrl}/messages, the system prompt stands
 * outside the messages, and the answer comes back in a list of content
 * blocks. This adapter is the translation between the two, so the rest of
 * the app does not have to know which provider answered.
 */
import type { Env, Message, ContentPart } from './types.ts'
import { corsHeaders } from './cors.ts'

/** The Anthropic version the protocol is asked for. */
const API_VERSION = '2023-06-01'

/**
 * How many tokens the answer may take.
 *
 * A diagram is written as code and a big draw.io file is long, so the
 * limit is generous: a cut-off answer is a broken diagram.
 */
const MAX_TOKENS = 16384

interface AnthropicImageSource {
  type: 'base64'
  media_type: string
  data: string
}

interface AnthropicContent {
  type: 'text' | 'image'
  text?: string
  source?: AnthropicImageSource
}

interface AnthropicMessage {
  role: 'user' | 'assistant'
  content: AnthropicContent[]
}

/**
 * The body Anthropic expects.
 *
 * The system prompt is lifted out of the messages, because Anthropic keeps
 * it in a field of its own. The conversation starts with a user turn, and
 * two turns of the same kind are put into one: Anthropic wants the roles to
 * alternate.
 */
export function buildAnthropicBody(
  messages: Message[],
  model: string,
  stream: boolean,
): Record<string, unknown> {
  const systemParts: string[] = []
  const conversation: AnthropicMessage[] = []

  for (const message of messages) {
    if (message.role === 'system') {
      systemParts.push(textOf(message.content))
      continue
    }

    const content = toAnthropicContent(message.content)
    if (content.length === 0) continue

    conversation.push({
      role: message.role === 'assistant' ? 'assistant' : 'user',
      content,
    })
  }

  // The conversation starts with the user.
  while (conversation.length > 0 && conversation[0].role !== 'user') {
    conversation.shift()
  }

  // The roles alternate.
  const alternating: AnthropicMessage[] = []
  for (const message of conversation) {
    const last = alternating[alternating.length - 1]
    if (last && last.role === message.role) {
      last.content = [...last.content, ...message.content]
    } else {
      alternating.push(message)
    }
  }

  const body: Record<string, unknown> = {
    model,
    messages: alternating,
    max_tokens: MAX_TOKENS,
    stream,
  }

  const system = systemParts.join('\n\n')
  if (system) body.system = system

  return body
}

/** The text of a message, ignoring any picture. */
function textOf(content: string | ContentPart[]): string {
  if (typeof content === 'string') return content
  return content
    .map((part) => (part.type === 'text' ? part.text || '' : ''))
    .join('')
}

/**
 * The content of a message in Anthropic's shape.
 *
 * A picture travels as a picture: Anthropic reads an inline picture, and a
 * picture that is not inline cannot be read at all.
 */
function toAnthropicContent(content: string | ContentPart[]): AnthropicContent[] {
  if (typeof content === 'string') {
    return content ? [{ type: 'text', text: content }] : []
  }

  const parts: AnthropicContent[] = []

  for (const part of content) {
    if (part.type === 'text') {
      if (part.text) parts.push({ type: 'text', text: part.text })
      continue
    }

    const url = part.image_url?.url ?? ''
    const match = url.match(/^data:([^;]+);base64,(.*)$/s)
    if (!match) continue
    parts.push({
      type: 'image',
      source: { type: 'base64', media_type: match[1], data: match[2] },
    })
  }

  return parts
}

/** The text of a finished answer. */
export function extractAnthropicText(data: unknown): string {
  const parsed = data as { content?: Array<{ type?: string; text?: string }> }
  if (!Array.isArray(parsed?.content)) return ''
  return parsed.content
    .filter((block) => block?.type === 'text')
    .map((block) => block.text || '')
    .join('')
}

/** The text of one streamed event, or an empty string. */
export function extractAnthropicDelta(parsed: Record<string, unknown>): string {
  if (parsed?.type !== 'content_block_delta') return ''
  const delta = parsed.delta as { type?: string; text?: string } | undefined
  if (delta?.type !== 'text_delta') return ''
  return delta.text || ''
}

function headers(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': API_VERSION,
  }
}

/** The non-streaming call. */
export async function callAnthropic(messages: Message[], env: Env): Promise<string> {
  const apiKey = env.AI_API_KEY
  if (!apiKey) {
    throw new Error('AI_API_KEY not configured')
  }

  const response = await fetch(`${env.AI_BASE_URL}/messages`, {
    method: 'POST',
    headers: headers(apiKey),
    body: JSON.stringify(buildAnthropicBody(messages, env.AI_MODEL_ID, false)),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Anthropic API error: ${error}`)
  }

  return extractAnthropicText(await response.json())
}

/**
 * The streaming call.
 *
 * Anthropic names its events; the app's own stream is a plain `data:
 * {content}` per delta, so the events are translated here.
 */
export async function streamAnthropic(
  messages: Message[],
  env: Env,
  exempt: boolean = false,
): Promise<Response> {
  const apiKey = env.AI_API_KEY
  if (!apiKey) {
    throw new Error('AI_API_KEY not configured')
  }

  const response = await fetch(`${env.AI_BASE_URL}/messages`, {
    method: 'POST',
    headers: headers(apiKey),
    body: JSON.stringify(buildAnthropicBody(messages, env.AI_MODEL_ID, true)),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Anthropic API error: ${error}`)
  }

  const { readable, writable } = new TransformStream()
  const writer = writable.getWriter()
  const encoder = new TextEncoder()

  ;(async () => {
    const reader = response.body?.getReader()
    if (!reader) return

    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          // Only the data lines carry the text; the event names do not.
          if (!trimmed.startsWith('data: ')) continue

          const data = trimmed.slice(6)
          if (data === '[DONE]') continue

          try {
            const parsed = JSON.parse(data) as Record<string, unknown>
            const content = extractAnthropicDelta(parsed)
            if (content) {
              await writer.write(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`))
            }
          } catch {
            // Not JSON: nothing to read.
          }
        }
      }
    } finally {
      reader.releaseLock()
      await writer.close()
    }
  })()

  return new Response(readable, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Quota-Exempt': exempt ? 'true' : 'false',
    },
  })
}
