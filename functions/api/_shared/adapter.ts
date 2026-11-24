/**
 * Which adapter talks to the configured endpoint.
 *
 * Two independent choices decide this:
 *
 * - The **provider** names the service. GitHub Copilot has its own adapter
 *   and ignores the format, because it speaks neither the OpenAI nor the
 *   Anthropic protocol directly.
 * - The **format** names the wire protocol. Everything else speaks either
 *   the OpenAI protocol (`POST {baseUrl}/chat/completions`) or the Anthropic
 *   protocol (`POST {baseUrl}/messages`), and several providers expose both.
 *
 * Resolving this in one place keeps the Cloudflare Pages Function and the
 * local Express server from disagreeing about who answers a request.
 */

export type AdapterKind = 'openai' | 'anthropic' | 'copilot'

/**
 * Pick the adapter for a provider/format pair.
 *
 * Copilot wins outright — its endpoint is detected per account and speaks
 * its own protocol, so a format choice does not apply to it.
 */
export function resolveAdapter(provider?: string, format?: string): AdapterKind {
  const p = (provider || '').toLowerCase()
  if (p === 'copilot') return 'copilot'

  const f = (format || '').toLowerCase()
  if (f === 'anthropic') return 'anthropic'

  // The provider may itself name the protocol (legacy env config).
  if (p === 'anthropic') return 'anthropic'

  return 'openai'
}
