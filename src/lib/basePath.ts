/**
 * Where the app lives.
 *
 * A deployment under a subpath — https://host/sketchforge/ — has its static
 * files, its API and the draw.io copy it ships with all under that prefix.
 * Vite knows the prefix (it is the `base` of the build), so everything the
 * app asks for is written relative to it.
 *
 * The helpers here take the prefix as an argument instead of reading it from
 * the build, so they stay plain functions: the test run loads them without a
 * bundler, and one deployment's prefix cannot leak into another's.
 */

/**
 * The prefix in the shape a path is built from: a leading slash and a
 * trailing slash ('/', '/sketchforge/').
 *
 * @param base - The base of the build, as Vite has it.
 */
export function normalizeBase(base?: string): string {
  if (!base || base === './') return '/'
  const withSlash = base.startsWith('/') ? base : `/${base}`
  return withSlash.endsWith('/') ? withSlash : `${withSlash}/`
}

/**
 * The address of something inside the app.
 *
 * @param path - The path inside the app, with or without a leading slash
 *   ('api', '/api', 'examples/paper-cot.svg').
 * @param base - The base of the build.
 */
export function appUrl(path: string, base?: string): string {
  return `${normalizeBase(base)}${path.replace(/^\/+/, '')}`
}

/**
 * The address of something inside the app, when the deployment may say
 * where it is.
 *
 * An absolute address (the Cloudflare Worker, a draw.io somewhere else) is
 * used as it is. A path is relative to the app's own prefix, so a
 * deployment under a subpath finds its API and its bundled draw.io under
 * that prefix.
 *
 * @param configured - What the environment says, if it says anything.
 * @param fallback - The address to use when it says nothing.
 * @param base - The base of the build.
 */
export function resolveAppUrl(configured: string | undefined, fallback: string, base?: string): string {
  const value = configured?.trim() || fallback.trim()
  if (/^https?:\/\//i.test(value)) return value
  return appUrl(value, base)
}
