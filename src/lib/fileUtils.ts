/**
 * File upload utilities for image and document handling
 */
import type { Attachment } from '@/types'
import { t } from '../i18n/locale.ts'

// Maximum file sizes (in bytes)
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10MB
export const MAX_DOCUMENT_SIZE = 5 * 1024 * 1024 // 5MB

/**
 * How many files may travel with one message.
 *
 * Every document adds its whole text to the prompt, so a message with many
 * documents is a prompt with many documents. Five is enough for a diagram.
 */
export const MAX_ATTACHMENTS = 5

/**
 * The most text a file may contribute, in characters.
 *
 * A file beyond this is refused rather than truncated: half a document is
 * worse than none, because the model cannot tell what was left out.
 */
export const MAX_EXTRACTED_CHARS = 150000

// Supported file types
export const SUPPORTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
export const SUPPORTED_DOCUMENT_TYPES = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'application/pdf', // .pdf
  'text/plain', // .txt
  'text/markdown', // .md
]

/**
 * The text files that are read as they are.
 *
 * A source file, a data file, a log: everything the browser can read as text
 * is readable here too, so the user does not have to rename it first.
 */
export const SUPPORTED_TEXT_EXTENSIONS = [
  '.txt',
  '.md',
  '.markdown',
  '.json',
  '.csv',
  '.xml',
  '.svg',
  '.html',
  '.css',
  '.js',
  '.ts',
  '.jsx',
  '.tsx',
  '.py',
  '.java',
  '.c',
  '.cpp',
  '.h',
  '.go',
  '.rs',
  '.yaml',
  '.yml',
  '.toml',
  '.ini',
  '.log',
  '.sh',
  '.bash',
  '.zsh',
]

/** The documents that are read with a parser of their own. */
export const SUPPORTED_DOCUMENT_EXTENSIONS = ['.docx', '.pdf']

export function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.')
  return lastDot >= 0 ? fileName.slice(lastDot).toLowerCase() : ''
}

/**
 * The file picker filter for every attachment entry point.
 *
 * It lists exactly what the parser can read, so the picker cannot offer a
 * format that would end up as raw bytes in the prompt.
 */
export const SUPPORTED_ATTACHMENT_ACCEPT = [
  ...SUPPORTED_IMAGE_TYPES,
  ...SUPPORTED_DOCUMENT_EXTENSIONS,
  ...SUPPORTED_TEXT_EXTENSIONS,
].join(',')

export interface FileValidationResult {
  valid: boolean
  error?: string
}

/**
 * 验证图片文件
 */
export function validateImageFile(file: File): FileValidationResult {
  if (!SUPPORTED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: t('file.imageType', { type: file.type }),
    }
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return {
      valid: false,
      error: t('file.imageTooLarge', { size: (file.size / 1024 / 1024).toFixed(2) }),
    }
  }

  return { valid: true }
}

/**
 * 验证文档文件
 */
export function validateDocumentFile(file: File): FileValidationResult {
  const extension = getFileExtension(file.name)
  const isValidType =
    SUPPORTED_DOCUMENT_TYPES.includes(file.type) ||
    SUPPORTED_DOCUMENT_EXTENSIONS.includes(extension) ||
    SUPPORTED_TEXT_EXTENSIONS.includes(extension) ||
    file.type.startsWith('text/') ||
    file.type === 'application/json'

  if (!isValidType) {
    return {
      valid: false,
      error: t('file.documentType'),
    }
  }

  if (file.size > MAX_DOCUMENT_SIZE) {
    return {
      valid: false,
      error: t('file.documentTooLarge', { size: (file.size / 1024 / 1024).toFixed(2) }),
    }
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: t('file.emptyFile', { name: file.name }),
    }
  }

  return { valid: true }
}

/**
 * Convert file to Base64 data URL
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      resolve(result)
    }
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

/**
 * Extract Base64 data from data URL
 * @param dataUrl - Full data URL (e.g., "data:image/png;base64,...")
 * @returns Just the base64 portion
 */
export function extractBase64FromDataUrl(dataUrl: string): string {
  const parts = dataUrl.split(',')
  return parts.length > 1 ? parts[1] : dataUrl
}

/**
 * Get MIME type from data URL
 */
export function getMimeTypeFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;]+);/)
  return match ? match[1] : 'application/octet-stream'
}

/**
 * 解析 Word 文档
 */
export async function parseWordDocument(file: File): Promise<string> {
  const mammoth = await import('mammoth')
  const arrayBuffer = await file.arrayBuffer()
  const result = await mammoth.extractRawText({ arrayBuffer })
  return result.value
}

/**
 * 解析 PDF 文档
 *
 * The pages of a PDF are pictures as much as they are text; what comes out
 * here is the text layer. A PDF without one (a scan) has nothing to give.
 */
export async function parsePdfDocument(file: File): Promise<string> {
  const { extractText } = await import('unpdf')
  const arrayBuffer = await file.arrayBuffer()
  // The raw bytes are passed on, so the PDF is released when it is done.
  const { text } = await extractText(new Uint8Array(arrayBuffer), {
    mergePages: true,
  })
  return Array.isArray(text) ? text.join('\n\n') : String(text ?? '')
}

/**
 * 解析文本文件（txt、md 及其它文本格式）
 */
export async function parseTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      resolve(reader.result as string)
    }
    reader.onerror = () => reject(new Error(t('file.readFailed')))
    reader.readAsText(file, 'utf-8')
  })
}

/** True when the file is read as it is, without a parser of its own. */
export function isTextFile(file: File): boolean {
  const extension = getFileExtension(file.name)
  return (
    file.type.startsWith('text/') ||
    file.type === 'application/json' ||
    SUPPORTED_TEXT_EXTENSIONS.includes(extension)
  )
}

/** True when the file is a PDF. */
export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || getFileExtension(file.name) === '.pdf'
}

/**
 * 根据文件类型解析文档内容
 */
export async function parseDocument(file: File): Promise<string> {
  const extension = getFileExtension(file.name)

  if (extension === '.docx') {
    return parseWordDocument(file)
  }
  if (extension === '.pdf') {
    return parsePdfDocument(file)
  }
  if (extension === '.txt' || extension === '.md') {
    return parseTextFile(file)
  }

  // 根据 MIME 类型判断
  if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return parseWordDocument(file)
  }
  if (file.type === 'application/pdf') {
    return parsePdfDocument(file)
  }
  if (file.type.startsWith('text/') || file.type === 'application/json') {
    return parseTextFile(file)
  }

  // 其它格式没有解析器（PDF、旧版 .doc 等）。宁可报错，也不要把二进制
  // 当成文本塞进 prompt —— 那只会浪费 token 并误导模型。
  throw new Error(t('file.unsupportedFormat', { format: extension || file.type }))
}

/**
 * Reads a document and refuses the ones that cannot go into a prompt.
 *
 * The reason is named: a file that is too long, a scanned PDF without a text
 * layer and an unreadable file all need a different answer from the user.
 */
export async function extractDocumentText(file: File): Promise<string> {
  const content = await parseDocument(file)

  if (content.length > MAX_EXTRACTED_CHARS) {
    throw new Error(
      t('file.tooLong', {
        name: file.name,
        limit: MAX_EXTRACTED_CHARS / 1000,
        size: (content.length / 1000).toFixed(1),
      }),
    )
  }

  // A scanned PDF has pictures of its pages and no text: the reader gives
  // "" or the line breaks between its pages.
  if (!content.trim()) {
    throw new Error(t('file.noText', { name: file.name }))
  }

  return content
}

/**
 * Which parser read the file. A PDF is marked as such in the prompt, so the
 * model knows the text came from a document and not from a web page.
 */
export function documentKind(file: File): 'pdf' | 'docx' | 'text' {
  const extension = getFileExtension(file.name)
  if (extension === '.pdf' || file.type === 'application/pdf') return 'pdf'
  if (
    extension === '.docx' ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx'
  }
  return 'text'
}

/**
 * Turns a file into the attachment that travels with the message.
 *
 * A picture travels as a picture; a document travels as its text. A file
 * that cannot be read is refused here, with the reason, so it never reaches
 * the prompt as nothing at all.
 */
export async function fileToAttachment(file: File): Promise<Attachment> {
  if (SUPPORTED_IMAGE_TYPES.includes(file.type)) {
    return {
      type: 'image',
      dataUrl: await fileToBase64(file),
      fileName: file.name,
    }
  }

  return {
    type: 'document',
    content: await extractDocumentText(file),
    fileName: file.name,
    kind: documentKind(file),
  }
}

/**
 * Create an input element for file selection
 */
export function createFileInput(
  accept: string,
  multiple: boolean = false
): HTMLInputElement {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.multiple = multiple
  return input
}

/**
 * Open file picker and return selected files
 */
export function selectFiles(
  accept: string,
  multiple: boolean = false
): Promise<FileList | null> {
  return new Promise((resolve) => {
    const input = createFileInput(accept, multiple)
    input.onchange = () => {
      resolve(input.files)
    }
    input.click()
  })
}
