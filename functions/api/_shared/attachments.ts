/**
 * The pictures of a request, checked before they are sent.
 *
 * The browser says what a file is; the file says what it is. A picture that
 * is sent as one format and is another (a photo the system calls a JPEG and
 * that is a HEIC) is refused by the provider, with an error that does not say
 * that the picture is the problem. Here it is named.
 *
 * The check is made on the bytes of the picture, not on the name of the file:
 * the name is what the sender chose, the bytes are what will be read.
 */
import type { Message, ContentPart } from './types.ts'

/**
 * How the image formats every provider reads begin, a character for each
 * byte.
 */
const IMAGE_STARTS: Record<string, RegExp> = {
  'image/png': /^\x89PNG/,
  'image/jpeg': /^\xff\xd8\xff/,
  'image/gif': /^GIF8/,
  'image/webp': /^RIFF[\s\S]{4}WEBP/,
}

/**
 * The image format a file's first 12 bytes (a character for each byte)
 * belong to; undefined when it is none of those the providers read.
 */
export function imageTypeOf(head: string): string | undefined {
  return Object.keys(IMAGE_STARTS).find((type) =>
    IMAGE_STARTS[type].test(head),
  )
}

/**
 * The first bytes of a picture sent as a data URL.
 *
 * The picture travels inline, so the bytes are in the request; only the
 * beginning of them is needed.
 */
export function dataUrlHead(dataUrl: string, length = 16): string {
  const comma = dataUrl.indexOf(',')
  if (comma === -1) return ''

  const header = dataUrl.slice(0, comma)
  if (!header.includes('base64')) return ''

  const payload = dataUrl.slice(comma + 1, comma + 1 + Math.ceil(length / 3) * 4)

  try {
    return atob(payload).slice(0, length)
  } catch {
    return ''
  }
}

/**
 * Checks the pictures of a request.
 *
 * Every message is checked, not only the newest one: the history is sent to
 * the model with it, and a picture that is wrong fails the whole request.
 */
export function validateImageParts(messages: Message[]): {
  valid: boolean
  error?: string
} {
  for (const message of messages) {
    if (typeof message.content === 'string') continue

    for (const part of message.content as ContentPart[]) {
      if (part.type !== 'image_url') continue

      const url = part.image_url?.url
      if (!url) continue

      // A picture that is not inline would be downloaded by the server, which
      // is a request the client did not mean to make.
      if (!url.startsWith('data:')) {
        return {
          valid: false,
          error: '图片必须以 data URL 的形式内联上传。',
        }
      }

      const header = url.slice(0, url.indexOf(',') === -1 ? 0 : url.indexOf(','))
      const type = header.slice('data:'.length).split(';')[0]

      // A picture has to be in the format it is sent as.
      if (IMAGE_STARTS[type] && imageTypeOf(dataUrlHead(url)) !== type) {
        return {
          valid: false,
          error:
            `附件中的图片与它声明的格式（${type}）不一致。` +
            `请以 PNG、JPEG、GIF 或 WebP 格式重新添加该图片。`,
        }
      }
    }
  }

  return { valid: true }
}
