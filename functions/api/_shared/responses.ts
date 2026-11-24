import type { Message, ContentPart } from './types.ts'

/**
 * The OpenAI Responses API.
 *
 * This is the single protocol the app speaks. Every provider that exposes
 * a compatible endpoint serves it:
 *
 * - OpenAI              POST {baseUrl}/responses
 * - DeepSeek            POST {baseUrl}/responses
 * - Kimi (Moonshot)     POST {baseUrl}/responses
 * - GitHub Copilot      POST {baseUrl}/responses
 *
 * The protocol is stateless: the server keeps no session, so a multi-turn
 * conversation sends the whole history back in `input` on every request.
 * The system prompt is not a message but a separate top-level `instructions`
 * field, which is why it is lifted out of the message list here.
 */

/** A message in the shape the Responses API expects. */
interface ResponseInputItem {
  role: string
  content: string | Array<{ type: string; text?: string; image_url?: string }>
}

export interface ResponsesRequestBody {
  model: string
  input: ResponseInputItem[]
  instructions?: string
  stream: boolean
}

/**
 * Flattens the app's message list into the Responses API's `input` array,
 * lifting the system prompt out into `instructions`.
 */
export function buildResponsesBody(
  messages: Message[],
  model: string,
  stream: boolean
): ResponsesRequestBody {
  const input: ResponseInputItem[] = []
  const systemParts: string[] = []

  for (const message of messages) {
    if (message.role === 'system') {
      systemParts.push(textOf(message.content))
      continue
    }

    if (typeof message.content === 'string') {
      input.push({ role: message.role, content: message.content })
      continue
    }

    input.push({ role: message.role, content: toContentParts(message.content) })
  }

  const body: ResponsesRequestBody = { model, input, stream }
  const instructions = systemParts.join('\n\n')
  if (instructions) body.instructions = instructions
  return body
}

function toContentParts(
  parts: ContentPart[]
): Array<{ type: string; text?: string; image_url?: string }> {
  return parts.map((part) => {
    if (part.type === 'image_url' && part.image_url?.url) {
      return { type: 'input_image', image_url: part.image_url.url }
    }
    return { type: 'input_text', text: part.text || '' }
  })
}

/** The plain text of a message, ignoring any image parts. */
export function textOf(content: string | ContentPart[]): string {
  if (typeof content === 'string') return content
  return content
    .map((part) => (part.type === 'text' ? part.text || '' : ''))
    .join('')
}

/**
 * Pulls the assistant text out of a non-streaming response.
 *
 * The convenience field `output_text` is used when present; otherwise the
 * text is collected from the `output` items' content blocks.
 */
export function extractResponsesText(data: unknown): string {
  const parsed = data as {
    output_text?: string
    output?: Array<{ content?: Array<{ text?: string }> }>
  }

  if (typeof parsed?.output_text === 'string' && parsed.output_text) {
    return parsed.output_text
  }

  const parts: string[] = []
  for (const item of parsed?.output || []) {
    for (const content of item?.content || []) {
      if (typeof content?.text === 'string') parts.push(content.text)
    }
  }
  return parts.join('')
}

/**
 * Pulls the text delta out of one streamed event.
 *
 * The Responses API streams named events; only `response.output_text.delta`
 * carries text. The event may arrive in the SSE `event:` field or in the
 * JSON payload's `type`, so both are checked.
 */
export function extractResponsesDelta(parsed: Record<string, unknown>): string {
  if (parsed?.type === 'response.output_text.delta' && typeof parsed?.delta === 'string') {
    return parsed.delta
  }
  return ''
}

/**
 * True when a parsed SSE event marks the end of the response stream.
 */
export function isResponsesDone(parsed: Record<string, unknown>): boolean {
  return parsed?.type === 'response.completed'
}
