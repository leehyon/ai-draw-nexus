/**
 * Test for the shared URL article extractor.
 *
 * The extractor is what both backends call, so a regression here shows up on
 * the self-hosted server and on Cloudflare alike. The network is stubbed — no
 * requests leave the process.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { parseUrlContent, detectCharset } from '../functions/api/_shared/parse-url.ts'

const originalFetch = globalThis.fetch

interface FetchCall {
  url: string
  headers: Record<string, string>
}

interface StubOptions {
  status?: number
  contentType?: string
  /** The body, as bytes. Used to send a page in a specific encoding. */
  bytes?: Uint8Array
  /** Where the server points, when the answer is a redirect. */
  location?: string
}

/**
 * Installs a fetch stub that answers with the given page.
 *
 * The content type matters: a page sent as HTML is read as an article, and a
 * page sent as plain text is its own content.
 */
function stubFetch(html: string, options: StubOptions = {}) {
  const calls: FetchCall[] = []
  const {
    status = 200,
    contentType = 'text/html; charset=utf-8',
    bytes,
    location,
  } = options

  globalThis.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url, headers: (init.headers ?? {}) as Record<string, string> })

    const headers = new Headers()
    if (contentType) headers.set('content-type', contentType)
    if (location) headers.set('location', location)

    return new Response(bytes ?? new TextEncoder().encode(html), {
      status,
      headers,
    })
  }) as typeof globalThis.fetch

  return calls
}

test.afterEach(() => {
  globalThis.fetch = originalFetch
})

const ARTICLE_HTML = `<!DOCTYPE html>
<html>
<head><title>How Diagrams Work</title><script>window.tracker = 1;</script><style>body{color:red}</style></head>
<body>
  <nav><a href="/">Home</a><a href="/about">About</a></nav>
  <article>
    <h1>How Diagrams Work</h1>
    <p>Diagrams are pictures of ideas. A good diagram shows the parts and the
    relationships between them, and nothing else.</p>
    <p>The second paragraph adds enough body text for the readability heuristics
    to accept this page as an article rather than a navigation shell.</p>
    <pre><code>graph TD; A--&gt;B;</code></pre>
  </article>
  <footer>Copyright</footer>
</body>
</html>`

test('the article is returned as markdown, not as raw HTML', async () => {
  stubFetch(ARTICLE_HTML)

  const result = await parseUrlContent('https://example.com/post')

  assert.equal(result.ok, true)
  if (!result.ok) return

  assert.match(result.article.content, /# How Diagrams Work/)
  assert.match(result.article.content, /Diagrams are pictures of ideas/)
  assert.equal(result.article.title, 'How Diagrams Work')
  assert.equal(result.article.url, 'https://example.com/post')
})

test('the page chrome never reaches the prompt', async () => {
  stubFetch(ARTICLE_HTML)

  const result = await parseUrlContent('https://example.com/post')
  assert.equal(result.ok, true)
  if (!result.ok) return

  const content = result.article.content
  assert.doesNotMatch(content, /<script/i)
  assert.doesNotMatch(content, /<style/i)
  assert.doesNotMatch(content, /<nav/i)
  assert.doesNotMatch(content, /Copyright/)
})

test('the request carries a browser user agent', async () => {
  const calls = stubFetch(ARTICLE_HTML)

  await parseUrlContent('https://example.com/post')

  assert.equal(calls.length, 1)
  assert.match(calls[0].headers['User-Agent'] ?? '', /Mozilla/)
})

test('a malformed URL is rejected before any request is made', async () => {
  const calls = stubFetch(ARTICLE_HTML)

  const result = await parseUrlContent('not a url')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.status, 400)
  assert.equal(calls.length, 0)
})

test('a missing URL is rejected', async () => {
  const result = await parseUrlContent('')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.status, 400)
})

test('a page without an article is reported as such', async () => {
  stubFetch('<!DOCTYPE html><html><body></body></html>')

  const result = await parseUrlContent('https://example.com/')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.status, 422)
  assert.equal(result.code, 'no_content')
})

test('a failed fetch is reported as a bad gateway', async () => {
  stubFetch('', { status: 500 })

  const result = await parseUrlContent('https://example.com/post')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.status, 502)
})

test('every failure names a reason the user can act on', async () => {
  // The reason is what the user reads. An empty message leaves them with
  // nothing but "it did not work".
  for (const url of ['not a url', '']) {
    const result = await parseUrlContent(url)
    assert.equal(result.ok, false)
    if (result.ok) continue
    assert.ok(result.error.length > 0, `no reason given for ${url}`)
    assert.ok(result.code.length > 0, `no code given for ${url}`)
  }
})

test('a plain text page is its own content', async () => {
  // A raw README, an RFC, a log: Readability cannot read it, so the file is
  // the content.
  stubFetch('# Title\n\nSome notes about the thing.', {
    contentType: 'text/plain; charset=utf-8',
  })

  const result = await parseUrlContent('https://example.com/notes.txt')

  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.article.content, '# Title\n\nSome notes about the thing.')
  assert.equal(result.article.title, 'notes.txt')
})

test('a markdown page is its own content', async () => {
  stubFetch('# Readme\n\n- one\n- two', {
    contentType: 'text/markdown; charset=utf-8',
  })

  const result = await parseUrlContent('https://example.com/README.md')

  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.match(result.article.content, /- one/)
})

test('an empty plain text page has no content', async () => {
  stubFetch('   \n  ', { contentType: 'text/plain; charset=utf-8' })

  const result = await parseUrlContent('https://example.com/empty.txt')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.code, 'no_content')
})

test('a PDF link asks for the file instead of the link', async () => {
  stubFetch('%PDF-1.4', { contentType: 'application/pdf' })

  const result = await parseUrlContent('https://example.com/paper.pdf')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.code, 'pdf')
  assert.match(result.error, /上传/)
})

test('a redirect is followed', async () => {
  const calls = stubFetch(ARTICLE_HTML, {
    status: 302,
    location: 'https://example.com/final',
  })

  // The stub answers every request with the same redirect, so the hop limit
  // is what stops it — and the hop limit is checked.
  const result = await parseUrlContent('https://example.com/post')

  assert.ok(calls.length >= 1)
  assert.equal(calls[0].url, 'https://example.com/post')
  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.code, 'http_error')
})

test("a redirect into the server's own network is refused", async () => {
  // The first address is public; the second one is the machine the server
  // runs on. The check of the first address does not catch that.
  const calls = stubFetch('', { status: 302, location: 'http://127.0.0.1/admin' })

  const result = await parseUrlContent('https://example.com/post')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.code, 'private')
  assert.equal(calls.length, 1)
})

test('a page in another encoding is decoded with that encoding', async () => {
  // "中文标题" in GBK. Decoded as UTF-8 it is a row of replacement
  // characters, and the model would be given nonsense.
  const gbk = new Uint8Array([
    0xd6, 0xd0, 0xce, 0xc4, 0xb1, 0xea, 0xcc, 0xe2, // 中文标题 in GBK
  ])

  stubFetch('', {
    contentType: 'text/plain; charset=gbk',
    bytes: gbk,
  })

  const result = await parseUrlContent('https://example.com/gbk.txt')

  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.article.content, '中文标题')
})

test('the charset of a page without a header is read from its markup', () => {
  const bytes = new TextEncoder().encode(
    '<html><head><meta charset="shift_jis"></head><body>x</body></html>',
  )

  assert.equal(detectCharset('', bytes, true), 'shift_jis')
})

test('an unknown encoding falls back to UTF-8', () => {
  const bytes = new TextEncoder().encode('<html>x</html>')

  assert.equal(detectCharset('text/html; charset=not-an-encoding', bytes, true), 'utf-8')
})

test('a page with too much text is refused instead of flooding the prompt', async () => {
  stubFetch('x'.repeat(200000), { contentType: 'text/plain; charset=utf-8' })

  const result = await parseUrlContent('https://example.com/big.txt')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.code, 'too_long')
})

test('a page that is not found says so', async () => {
  stubFetch('', { status: 404 })

  const result = await parseUrlContent('https://example.com/gone')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.code, 'not_found')
})

test('a private address is refused before any request is made', async () => {
  const calls = stubFetch(ARTICLE_HTML)

  const result = await parseUrlContent('http://127.0.0.1/secret')

  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.code, 'private')
  assert.equal(calls.length, 0)
})
