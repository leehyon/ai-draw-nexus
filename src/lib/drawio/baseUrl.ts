import { appUrl } from '../basePath.ts'

/**
 * Where the draw.io editor is loaded from.
 *
 * The default is the official CDN. A path — one that starts with "/" — is
 * resolved against the app's own origin: that is the copy bundled in
 * public/drawio, which the app serves itself. The editor then comes from
 * the same origin as the page, so no third party has to be reachable.
 */

/**
 * The address the editor is loaded from.
 *
 * @param configured - What VITE_DRAWIO_BASE_URL says. Empty means the
 *   official CDN.
 * @param origin - The app's own origin. A path is resolved against it.
 * @param base - The prefix the app is served under. The bundled copy lives
 *   inside the app, so it is found under that prefix.
 */
export function resolveDrawioBaseUrl(configured?: string, origin?: string, base?: string): string {
  const value = configured?.trim() || 'https://embed.diagrams.net'

  // A path names the copy the app serves itself. The copy is part of the
  // app, so it sits under the prefix the app is served under.
  if (value.startsWith('/')) {
    const ownOrigin = origin ?? (typeof window !== 'undefined' ? window.location.origin : '')
    return `${ownOrigin}${appUrl(value, base)}`
  }

  return value
}

/**
 * Whether the editor comes from the app's own origin (the bundled copy in
 * public/drawio) or from a draw.io somewhere else.
 *
 * The two need different advice when it fails to load: one is missing, the
 * other is unreachable.
 */
export function isBundledDrawio(baseUrl: string, origin?: string): boolean {
  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin : '')
  return baseUrl.startsWith(base)
}
