/**
 * The server-side half of the URL guard.
 *
 * The plain checks in `_shared/urlGuard.ts` run in both backends. This part
 * needs Node, so it belongs to the self-hosted server, which is the one that
 * can reach the private addresses the checks are about.
 *
 * The page is fetched with node:https rather than fetch(), for one reason:
 * the request needs a `lookup` of its own, so the address the socket
 * connects to is the address that was checked. With fetch() the name is
 * resolved twice — once for the check, once for the connection — and a DNS
 * server could answer the check with a public address and the connection
 * with a private one (DNS rebinding).
 */
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { lookup } from 'node:dns/promises'
import type { LookupFunction } from 'node:net'
import { createGunzip, createInflate, createBrotliDecompress } from 'node:zlib'

import {
  isPrivateHostname,
  isPrivateIp,
  blockedUrlReasonWithoutDns,
} from '../../functions/api/_shared/urlGuard.ts'

/**
 * Why a URL must not be fetched, or null for a public address.
 *
 * "private": it points to a private/internal network (localhost, private
 * IPs, link-local, the cloud metadata service). "unresolved": its host name
 * has no DNS answer, which is blocked as well; told apart so that a mistyped
 * address is not reported to the user as a private one.
 *
 * The host name is resolved and every returned address is checked, so
 * public-looking names that map to internal IPs (e.g. "127-0-0-1.sslip.io")
 * are caught even though they pass the string-only check.
 */
export async function blockedUrlReason(
  urlString: string,
): Promise<'private' | 'unresolved' | 'scheme' | null> {
  const withoutDns = blockedUrlReasonWithoutDns(urlString)
  if (withoutDns) return withoutDns

  let hostname: string
  try {
    hostname = new URL(urlString).hostname
  } catch {
    return 'scheme'
  }

  // The fast path above already caught the obvious cases
  if (isPrivateHostname(hostname)) return 'private'

  const stripped = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '')
  try {
    const addresses = await lookup(stripped, { all: true })
    return addresses.some(({ address }) => isPrivateIp(address))
      ? 'private'
      : null
  } catch {
    return 'unresolved'
  }
}

/**
 * The DNS lookup of a socket that may only connect to public addresses.
 *
 * This is what node:http and node:https call to turn a host name into an
 * address. The check happens here, on the address the socket is about to use.
 */
export const publicOnlyLookup: LookupFunction = (
  hostname,
  options,
  callback,
) => {
  lookup(hostname, { ...options, all: true }).then(
    (addresses) => {
      if (addresses.some(({ address }) => isPrivateIp(address))) {
        const error = new Error(`${hostname} resolves to a private address`)
        // The caller turns the code into the reason the user is given.
        ;(error as Error & { code?: string }).code = 'private'
        callback(error, [])
      } else if (options.all) {
        callback(null, addresses)
      } else {
        callback(null, addresses[0].address, addresses[0].family)
      }
    },
    (error) => callback(error, []),
  )
}

/** What a page request answers with. */
export interface PageResponse {
  ok: boolean
  status: number
  /**
   * The body as bytes, with the content encoding undone. The bytes are kept
   * as they are: the page's charset is read from them, so decoding them here
   * would throw the encoding away.
   */
  bytes: Uint8Array
  /** The Content-Type header, when the server sent one. */
  contentType: string
  /** Where a redirect points, when the answer is one. */
  location?: string
}

const REQUEST_TIMEOUT_MS = 20000

/** One request, without following a redirect. */
function requestOnce(
  url: string,
  headers: Record<string, string>,
): Promise<PageResponse> {
  return new Promise((resolve, reject) => {
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      reject(new Error(`URL格式无效: ${url}`))
      return
    }

    const send = parsed.protocol === 'http:' ? httpRequest : httpsRequest

    const req = send(
      parsed,
      {
        method: 'GET',
        headers,
        // The address the socket connects to is the one that was checked
        lookup: publicOnlyLookup,
        timeout: REQUEST_TIMEOUT_MS,
      },
      (res) => {
        const chunks: Buffer[] = []
        const encoding = String(res.headers['content-encoding'] ?? '').toLowerCase()
        const stream =
          encoding === 'gzip'
            ? res.pipe(createGunzip())
            : encoding === 'deflate'
              ? res.pipe(createInflate())
              : encoding === 'br'
                ? res.pipe(createBrotliDecompress())
                : res

        stream.on('data', (chunk: Buffer) => chunks.push(chunk))
        stream.on('end', () => {
          const body = Buffer.concat(chunks)
          resolve({
            ok: (res.statusCode ?? 0) >= 200 && (res.statusCode ?? 0) < 300,
            status: res.statusCode ?? 0,
            bytes: new Uint8Array(body),
            contentType: String(res.headers['content-type'] ?? ''),
            location: res.headers.location,
          })
        })
        stream.on('error', reject)
      },
    )

    req.on('timeout', () => {
      req.destroy(new Error('请求超时'))
    })
    req.on('error', reject)
    req.end()
  })
}

/**
 * Fetches a page, without following redirects.
 *
 * The redirects are followed by the caller, one hop at a time, so that every
 * hop can be checked before it is made: a public page may redirect to an
 * address of the server's own network, and the check of the first URL would
 * not have caught that.
 */
export async function fetchPageOnce(
  url: string,
  headers: Record<string, string>,
): Promise<PageResponse> {
  return requestOnce(url, headers)
}
