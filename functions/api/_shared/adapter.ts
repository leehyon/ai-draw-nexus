/**
 * Which adapter talks to the configured endpoint.
 *
 * The **format** names the wire protocol and is what actually decides the
 * adapter: `openai` posts to `{baseUrl}/chat/completions`, `anthropic` posts
 * to `{baseUrl}/messages`. Every vendor carries its native format, so for a
 * named vendor the format is implicit; a custom endpoint states it
 * explicitly because it cannot be inferred.
 *
 * GitHub Copilot is the exception — it speaks its own protocol and its
 * endpoint is detected per account, so it wins over the format.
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
