import type { Env, Message } from './types.ts'
import { buildResponsesBody, extractResponsesText } from './responses.ts'

/**
 * The non-streaming call, over the OpenAI Responses API.
 *
 * Every provider the app supports exposes this protocol, so there is a
 * single adapter and no protocol branching. Copilot has its own adapter
 * because its endpoint and credential are discovered per account.
 */
export async function callResponses(messages: Message[], env: Env): Promise<string> {
  const baseUrl = env.AI_BASE_URL
  const apiKey = env.AI_API_KEY

  if (!apiKey) {
    throw new Error('AI_API_KEY not configured')
  }

  const response = await fetch(`${baseUrl}/responses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(buildResponsesBody(messages, env.AI_MODEL_ID, false)),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Responses API error: ${error}`)
  }

  const data = await response.json()
  return extractResponsesText(data)
}
