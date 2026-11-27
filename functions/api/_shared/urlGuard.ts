/**
 * The URL guard: which addresses must not be fetched.
 *
 * The plain checks work everywhere, so they are shared with the Cloudflare
 * Function. The DNS check and the dispatcher need Node, so they live in the
 * self-hosted server only.
 *
 * Why it matters: `parse-url` fetches whatever URL the client sends. Without
 * a guard, that is a request from the server to whatever the client names —
 * including the addresses the server can reach but the client cannot:
 * localhost, the machines on its own network, and the cloud metadata service
 * at 169.254.169.254, which hands out credentials.
 */

/**
 * Check if an IP address (IPv4 or IPv6) belongs to a private/internal range.
 * Works for both user-supplied literal IPs and DNS-resolved addresses.
 */
export function isPrivateIp(ip: string): boolean {
  const addr = ip.toLowerCase().replace(/^\[|\]$/g, '')

  // IPv6
  if (addr.includes(':')) {
    if (addr === '::1' || addr === '::') return true
    // unique-local (fc00::/7) and IPv4-mapped (::ffff:0:0/96)
    if (
      addr.startsWith('fc') ||
      addr.startsWith('fd') ||
      addr.startsWith('::ffff:')
    ) {
      return true
    }
    // link-local (fe80::/10)
    const linkLocal = addr.match(/^fe([0-9a-f]{2}):/)
    if (linkLocal) {
      const high = parseInt(linkLocal[1], 16)
      if (high >= 0x80 && high <= 0xbf) return true
    }
    return false
  }

  // IPv4
  const ipv4Match = addr.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number)
    if (a === 10) return true // 10.0.0.0/8
    if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12
    if (a === 192 && b === 168) return true // 192.168.0.0/16
    if (a === 169 && b === 254) return true // 169.254.0.0/16 (link-local)
    if (a === 127) return true // 127.0.0.0/8 (loopback)
    if (a === 0) return true // 0.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true // 100.64.0.0/10 (CGNAT)
  }

  return false
}

/**
 * String-only check against well-known private hostnames and literal IPs.
 * Fast path that avoids a DNS lookup for obvious cases.
 */
export function isPrivateHostname(hostname: string): boolean {
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '')

  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '::'
  ) {
    return true
  }

  // The cloud metadata services
  if (
    host === '169.254.169.254' ||
    host === 'metadata.google.internal' ||
    host === 'metadata.goog'
  ) {
    return true
  }

  if (
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true
  }

  // A literal IP supplied directly in the URL
  return isPrivateIp(host)
}

/**
 * The scheme a URL may have. `file:` and `gopher:` would read the server's
 * own disk, and the others reach services that answer anything.
 */
const ALLOWED_SCHEMES = new Set(['http:', 'https:'])

/**
 * Why a URL must not be fetched, checked without a DNS lookup.
 *
 * "scheme": it is not http or https. "private": it points to a private or
 * internal network. null: nothing found; the caller may still resolve the
 * name and check the addresses it resolves to.
 */
export function blockedUrlReasonWithoutDns(
  urlString: string,
): 'scheme' | 'private' | null {
  let url: URL
  try {
    url = new URL(urlString)
  } catch {
    return 'scheme'
  }

  if (!ALLOWED_SCHEMES.has(url.protocol)) return 'scheme'
  if (isPrivateHostname(url.hostname)) return 'private'

  return null
}
