/**
 * How the built frontend is served.
 *
 * The app is a single-page app: a route the browser does not know is
 * answered with index.html, so the router can take it from there. That
 * answer is right for a page and wrong for a file — a browser that asked
 * for a module would be handed HTML, and the error it reports then says
 * nothing about what went wrong.
 */
import { extname } from 'node:path'

/**
 * Whether a request is for a page rather than for a file.
 *
 * A path that carries an extension names a file: /assets/index-abc.js is
 * a file, /projects is a route. The app's own routes carry no extension
 * (a project is addressed by its id, not by its name), so the two cannot
 * be confused.
 *
 * @param path - The path of the request, without the query string.
 */
export function isPageRequest(requestPath: string): boolean {
  return !extname(requestPath)
}

/**
 * How long a file may be kept.
 *
 * The files under assets/ carry a hash of their content in their name: the
 * copy the browser has is the copy it wants, until the next build gives
 * the file a new name. Everything else can change under the same name —
 * index.html changes with every build — so it is checked every time.
 *
 * Without this, a browser keeps the page of the build it saw first and
 * asks that build for files the new one does not have.
 *
 * @param filePath - The path of the file on disk.
 */
export function cacheControlFor(filePath: string): string {
  return filePath.includes('/assets/')
    ? 'public, max-age=31536000, immutable'
    : 'no-cache'
}
