/**
 * Article extraction for the `parse-url` endpoint.
 *
 * The endpoint is served by two backends — the Cloudflare Pages Function and
 * the self-hosted Express server — and both call this module, so they cannot
 * disagree about what a URL resolves to.
 *
 * The work is the same on both sides: fetch the page, pull the article out of
 * it, and turn the article into markdown. The raw HTML is never returned: it
 * carries the page's navigation, styles and scripts, which drown the actual
 * article and waste the model's context.
 *
 * What the page is depends on what the server sent:
 *
 * - **An article page** (HTML) is read with Readability and turned into
 *   markdown with Turndown.
 * - **A plain text or markdown file** (a raw README, an RFC, a log) is its
 *   own content. Readability cannot read it, so the file would be reported as
 *   a page without an article — which is a wrong answer, not a failure.
 * - **A PDF** is not read here. The client is told to download it and upload
 *   the file instead, which is the only way that works.
 *
 * Every failure is named. A page that cannot be read has a reason the user
 * can act on ("not found", "timed out", "too long"), and the reason travels
 * with the answer as a code, so the two backends and the client agree on what
 * went wrong.
 */
import { parseHTML } from 'linkedom'
import { Readability } from '@mozilla/readability'
import TurndownService from 'turndown'
import { blockedUrlReasonWithoutDns } from './urlGuard.ts'

export interface ParsedArticle {
  title: string
  content: string
  excerpt: string
  siteName: string
  url: string
  /** How many characters the content has. */
  charCount: number
}

/**
 * Why a URL could not be read.
 *
 * The client turns the code into its own text; `error` is the fallback for
 * other callers and for the logs.
 */
export type ParseErrorCode =
  | 'invalid_url'
  | 'scheme'
  | 'private'
  | 'not_found'
  | 'http_error'
  | 'timeout'
  | 'pdf'
  | 'too_large'
  | 'too_long'
  | 'no_content'

/**
 * The outcome of a parse. Expected failures are returned rather than thrown,
 * so both backends can map them onto their own status codes.
 */
export type ParseUrlResult =
  | { ok: true; article: ParsedArticle }
  | { ok: false; status: number; error: string; code: ParseErrorCode }

/** The largest page that is downloaded, in bytes. */
export const MAX_RESPONSE_BYTES = 5 * 1024 * 1024

/** The most text a page may contribute to a prompt, in characters. */
export const MAX_CONTENT_LENGTH = 150000

/** How long the page has to answer, in milliseconds. */
export const EXTRACT_TIMEOUT_MS = 15000

/** How many redirects are followed before the URL is given up on. */
export const MAX_REDIRECTS = 5

/** One request's answer. */
export interface FetchedPage {
  ok: boolean
  status: number
  /**
   * The body as bytes. The page's charset is read from them, because
   * `TextDecoder` has to be told which encoding the page is in.
   */
  bytes: Uint8Array
  /** The Content-Type header, when the server sent one. */
  contentType: string
  /** Where a redirect points, when the answer is one. */
  location?: string
}

/**
 * How a page is fetched: one request, without following redirects.
 *
 * The redirects are followed here, one hop at a time, so that every hop can
 * be checked before it is made: a public page may point at an address of the
 * server's own network.
 */
export type PageFetcher = (
  url: string,
  headers: Record<string, string>,
) => Promise<FetchedPage>

/** The platform's own fetch. */
const defaultFetcher: PageFetcher = async (url, headers) => {
  const response = await fetch(url, {
    headers,
    redirect: 'manual',
  })
  const bytes = new Uint8Array(await response.arrayBuffer())
  return {
    ok: response.ok,
    status: response.status,
    bytes,
    contentType: response.headers.get('content-type') ?? '',
    location: response.headers.get('location') ?? undefined,
  }
}

function isWechatArticle(url: string): boolean {
  return url.includes('mp.weixin.qq.com')
}

/**
 * Detects the page's charset, so non-UTF-8 pages (Shift_JIS, GBK, EUC, Big5,
 * common on CJK sites) are decoded correctly. A plain `TextDecoder('utf-8')`
 * would replace every second byte with a replacement character.
 *
 * The HTTP header is the most authoritative; a `<meta charset>` in the first
 * bytes is the fallback. In a plain text or markdown file such a tag is part
 * of the text (an HTML example), not the file's encoding, so it is only read
 * from an HTML page.
 */
export function detectCharset(
  contentType: string,
  bytes: Uint8Array,
  html: boolean,
): string {
  // 1. The HTTP header. HTTP allows the value in quotes, which TextDecoder
  //    would not know as a label.
  const headerCharset = contentType
    ?.match(/charset=["']?([^;"']+)/i)?.[1]
    ?.trim()

  // 2. <meta charset> / <meta http-equiv> in the first bytes of the page.
  const head = html
    ? new TextDecoder('utf-8').decode(bytes.slice(0, 4096))
    : ''
  const metaCharset =
    head.match(/<meta[^>]+charset=["']?\s*([\w-]+)/i)?.[1] ||
    head.match(/<meta[^>]+content=["'][^"']*charset=([\w-]+)/i)?.[1]

  const charset = (headerCharset || metaCharset || 'utf-8').toLowerCase()

  // TextDecoder throws on an unknown encoding label; fall back to UTF-8.
  try {
    new TextDecoder(charset)
    return charset
  } catch {
    return 'utf-8'
  }
}

/**
 * Fetches a URL and returns its article as markdown.
 *
 * @param url - The page to read
 * @param fetchPage - How the page is fetched. One request, no redirects: they
 *   are followed here, so every hop can be checked.
 */
export async function parseUrlContent(
  url: string,
  fetchPage: PageFetcher = defaultFetcher,
): Promise<ParseUrlResult> {
  if (!url || typeof url !== 'string') {
    return {
      ok: false,
      status: 400,
      error: '请提供有效的URL',
      code: 'invalid_url',
    }
  }

  // Validate before fetching: a malformed URL must not reach the network.
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return {
      ok: false,
      status: 400,
      error: 'URL格式无效',
      code: 'invalid_url',
    }
  }

  // Only http and https, and not an address of the server's own network.
  const blocked = blockedUrlReasonWithoutDns(url)
  if (blocked === 'scheme') {
    return {
      ok: false,
      status: 400,
      error: '只支持 http 或 https 链接',
      code: 'scheme',
    }
  }
  if (blocked === 'private') {
    return {
      ok: false,
      status: 403,
      error: '不允许访问内网地址',
      code: 'private',
    }
  }

  const isWechat = isWechatArticle(url)

  const headers: Record<string, string> = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  }

  if (isWechat) {
    headers['Referer'] = 'https://mp.weixin.qq.com/'
  }

  // The page's address after its redirects.
  let pageUrl = url
  let response: FetchedPage

  for (let hop = 0; ; hop++) {
    // Every hop is checked before it is made: a public page may redirect to
    // an address of the server's own network.
    const hopBlocked = blockedUrlReasonWithoutDns(pageUrl)
    if (hopBlocked === 'private') {
      return {
        ok: false,
        status: 403,
        error: '不允许访问内网地址',
        code: 'private',
      }
    }
    if (hopBlocked === 'scheme') {
      return {
        ok: false,
        status: 400,
        error: '只支持 http 或 https 链接',
        code: 'scheme',
      }
    }

    try {
      response = await withTimeout(
        fetchPage(pageUrl, headers),
        EXTRACT_TIMEOUT_MS,
      )
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.message === '页面读取超时')

      // The fetcher names the reason when it has one: a redirect into the
      // server's own network arrives as a "private" address.
      const fetcherCode = (error as { code?: ParseErrorCode })?.code
      if (fetcherCode === 'private') {
        return {
          ok: false,
          status: 403,
          error: '不允许访问内网地址',
          code: 'private',
        }
      }

      return {
        ok: false,
        status: timedOut ? 504 : 502,
        error: timedOut
          ? '页面读取超时'
          : (error instanceof Error && error.message
            ? error.message
            : `无法获取页面内容: ${pageUrl}`),
        code: timedOut ? 'timeout' : 'http_error',
      }
    }

    const location = response.location
    if (response.status >= 300 && response.status < 400 && location) {
      if (hop >= MAX_REDIRECTS) {
        return {
          ok: false,
          status: 400,
          error: '重定向次数过多',
          code: 'http_error',
        }
      }
      try {
        pageUrl = new URL(location, pageUrl).toString()
      } catch {
        return {
          ok: false,
          status: 502,
          error: '重定向地址无效',
          code: 'http_error',
        }
      }
      continue
    }

    break
  }

  // A PDF is not read here: the only way that works is to download the file
  // and upload it, so the client is told to do that.
  if (/application\/pdf/i.test(response.contentType)) {
    return {
      ok: false,
      status: 422,
      error: '不支持 PDF 链接，请下载 PDF 后上传文件',
      code: 'pdf',
    }
  }

  if (!response.ok) {
    // The page is the one that failed, not the request: the answer is a bad
    // gateway. The code says which failure it was.
    return {
      ok: false,
      status: 502,
      error: `网站返回了错误（${response.status}）`,
      code: response.status === 404 ? 'not_found' : 'http_error',
    }
  }

  if (response.bytes.byteLength > MAX_RESPONSE_BYTES) {
    return {
      ok: false,
      status: 413,
      error: `页面超过了 ${MAX_RESPONSE_BYTES / 1024 / 1024} MB 的下载上限`,
      code: 'too_large',
    }
  }

  // A plain text or markdown file is its own content. Readability reads HTML
  // only, so such a file would be reported as a page without an article.
  const plainText = /^text\/(plain|markdown)\b/i.test(response.contentType)

  const charset = detectCharset(response.contentType, response.bytes, !plainText)
  let body: string
  try {
    body = new TextDecoder(charset).decode(response.bytes)
  } catch {
    body = new TextDecoder('utf-8').decode(response.bytes)
  }

  if (plainText) {
    return plainTextResult(body, pageUrl, response)
  }

  try {
    return extractArticle(body, pageUrl, isWechat)
  } catch {
    // An empty or unparsable document is a page without an article, not a
    // server failure.
    return {
      ok: false,
      status: 422,
      error: '没有在这个页面上找到可读的正文',
      code: 'no_content',
    }
  }
}

/**
 * Reads a plain text or markdown file as the content itself.
 */
function plainTextResult(
  body: string,
  url: string,
  response: FetchedPage,
): ParseUrlResult {
  const text = body.trim()

  if (!text) {
    return {
      ok: false,
      status: 422,
      error: '没有在这个页面上找到可读的正文',
      code: 'no_content',
    }
  }

  if (text.length > MAX_CONTENT_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `页面文字超过了 ${MAX_CONTENT_LENGTH / 1000}k 字符的上限（${(text.length / 1000).toFixed(1)}k 字符）`,
      code: 'too_long',
    }
  }

  // The file's name is its title.
  const path = new URL(url).pathname
  const name = path.split('/').filter(Boolean).pop() || url
  const title = decodeURIComponent(name)

  return {
    ok: true,
    article: {
      title,
      content: text,
      excerpt: text.slice(0, 200),
      siteName: new URL(url).hostname,
      url,
      charCount: text.length,
    },
  }
}

/**
 * Pulls the article out of an HTML document and turns it into markdown.
 */
function extractArticle(
  html: string,
  url: string,
  isWechat: boolean,
): ParseUrlResult {
  const { document } = parseHTML(html)

  if (isWechat) {
    preprocessWechatArticle(document)
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reader = new Readability(document.cloneNode(true) as any)
  let article = reader.parse()

  if (!article && isWechat) {
    const wechatContent = extractWechatContent(document)
    if (wechatContent) {
      article = {
        title: wechatContent.title,
        content: wechatContent.content,
        textContent: '',
        length: wechatContent.content.length,
        excerpt: '',
        byline: '',
        dir: '',
        siteName: '微信公众号',
        lang: 'zh-CN',
        publishedTime: null,
      }
    }
  }

  if (!article || !article.content) {
    return {
      ok: false,
      status: 422,
      error: '没有在这个页面上找到可读的正文',
      code: 'no_content',
    }
  }

  const turndownService = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
  })

  turndownService.addRule('removeEmptyLinks', {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    filter: (node: any) => node.nodeName === 'A' && !node.textContent?.trim(),
    replacement: () => '',
  })

  turndownService.addRule('wechatImages', {
    filter: (node: any) => node.nodeName === 'IMG',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    replacement: (_content: string, node: any) => {
      const src = node.getAttribute('src') || node.getAttribute('data-src') || ''
      const alt = node.getAttribute('alt') || ''
      return src ? `![${alt}](${src})` : ''
    },
  })

  const wrappedHtml = `<!DOCTYPE html><html><body>${article.content || ''}</body></html>`
  const { document: contentDoc } = parseHTML(wrappedHtml)
  const markdown = turndownService.turndown(contentDoc.body)

  const siteName = isWechat ? '微信公众号' : new URL(url).hostname
  const fullMarkdown = `# ${article.title}\n\n> 来源: [${siteName}](${url})\n\n${markdown}`

  if (fullMarkdown.length > MAX_CONTENT_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `页面文字超过了 ${MAX_CONTENT_LENGTH / 1000}k 字符的上限（${(fullMarkdown.length / 1000).toFixed(1)}k 字符）`,
      code: 'too_long',
    }
  }

  return {
    ok: true,
    article: {
      title: article.title || url,
      content: fullMarkdown,
      excerpt: article.excerpt || '',
      siteName: article.siteName || siteName,
      url,
      charCount: fullMarkdown.length,
    },
  }
}

/**
 * Stops waiting for a page that does not answer in time.
 *
 * The request itself is not cancelled — the fetcher owns the socket — but the
 * caller stops waiting for it.
 */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const error = new Error('页面读取超时')
      error.name = 'TimeoutError'
      reject(error)
    }, ms)

    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function preprocessWechatArticle(document: any): void {
  const jsContent = document.getElementById('js_content')
  if (jsContent) {
    jsContent.style.visibility = 'visible'
    jsContent.style.display = 'block'
  }

  const images = document.querySelectorAll('img[data-src]')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  images.forEach((img: any) => {
    const dataSrc = img.getAttribute('data-src')
    if (dataSrc) {
      img.setAttribute('src', dataSrc)
    }
  })

  const removeSelectors = [
    '#js_pc_qr_code',
    '#js_profile_qrcode',
    '.qr_code_pc_outer',
    '.rich_media_area_extra',
    '.reward_area',
    '#js_tags',
    '.original_area_primary',
    '.original_area_extra',
  ]
  removeSelectors.forEach((selector) => {
    const elements = document.querySelectorAll(selector)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    elements.forEach((el: any) => el.remove())
  })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractWechatContent(document: any): { title: string; content: string } | null {
  const titleEl = document.getElementById('activity-name') ||
                  document.querySelector('.rich_media_title') ||
                  document.querySelector('h1')
  const title = titleEl?.textContent?.trim() || '微信公众号文章'

  const contentEl = document.getElementById('js_content') ||
                    document.querySelector('.rich_media_content')

  if (!contentEl) {
    return null
  }

  return { title, content: contentEl.innerHTML }
}
