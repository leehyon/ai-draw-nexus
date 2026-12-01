import type { EngineType, Attachment } from '@/types'
// The extension, so the module can be loaded by the Node test run as well as
// by the bundler.
import { mermaidSystemPrompt, drawioSystemPrompt, excalidrawSystemPrompt, plantumlSystemPrompt } from './prompts/index.ts'
// A relative import with the extension, so the Node test run can load this
// module too.
import { t } from '../i18n/locale.ts'
// The extension, so the module can be loaded by the Node test run as well as
// by the bundler.
import { normalizeDrawioXml } from './drawio/compactCells.ts'

/**
 * System prompts for different engines
 */
export const SYSTEM_PROMPTS: Record<EngineType, string> = {
  mermaid: mermaidSystemPrompt,
  drawio: drawioSystemPrompt,
  excalidraw: excalidrawSystemPrompt,
  plantuml: plantumlSystemPrompt,
}

/**
 * The system prompt of an engine, with the language of the interface.
 *
 * The prompt says how a diagram is drawn; the language says which language
 * it is drawn in. Without the second part the model follows the language of
 * the prompt text, which is not the language the reader is looking at.
 */
export function buildSystemPrompt(engineType: EngineType): string {
  return `${SYSTEM_PROMPTS[engineType]}\n\n${t('prompt.languageDirective')}`
}

/**
 * The text of the attachments, as it is added to the user's message.
 *
 * A document and a web page travel with the message as text, not as a part
 * of their own: the model reads one message — what the user asked for, and
 * then the material the request is about.
 *
 * The markers name what follows them, so the model can tell a file from a
 * web page and can say where a picture came from:
 *
 * - `[PDF: name]` — the text of a PDF.
 * - `[File: name]` — the text of any other file.
 * - `[URL: url]` — the text of a web page, with its title.
 */
export function buildAttachmentText(attachments?: Attachment[]): string {
  if (!attachments || attachments.length === 0) return ''

  let text = ''

  for (const attachment of attachments) {
    if (attachment.type === 'document') {
      const marker = attachment.kind === 'pdf' ? 'PDF' : 'File'
      text += `\n\n[${marker}: ${attachment.fileName}]\n${attachment.content}`
    } else if (attachment.type === 'url') {
      text += `\n\n[URL: ${attachment.url}]\nTitle: ${attachment.title}\n\n${attachment.content}`
    }
  }

  return text
}

/**
 * Build user prompt for initial generation
 * @param userInput - User's description
 * @param useTwoPhase - Whether to use two-phase generation (for drawio/excalidraw) or single-phase (for mermaid)
 * @param phase - Phase of two-phase generation ('elements' or 'links'), ignored if useTwoPhase is false
 * @param elementsOutput - Output from elements phase, required for 'links' phase
 */
export function buildInitialPrompt(
  userInput: string,
  useTwoPhase: boolean,
  phase?: 'elements' | 'links',
  elementsOutput?: string
): string {
  // Single-phase generation (for mermaid)
  if (!useTwoPhase) {
    return `${t('prompt.userRequest')}
"""
${userInput}
"""

${t('prompt.generateFromRequest')}`
  }

  // Two-phase generation (for drawio/excalidraw)
  if (phase === 'elements') {
    return `${t('prompt.userRequest')}
"""
${userInput}
"""

${t('prompt.listElements')}`
  }

  return `${t('prompt.originalRequest')}
"""
${userInput}
"""

${t('prompt.generatedElements')}
"""
${elementsOutput}
"""

${t('prompt.buildConnections')}`
}

/**
 * Build user prompt for secondary editing
 */
export function buildEditPrompt(
  currentCode: string,
  userInput: string
): string {
  return `${t('prompt.currentContent')}
"""
${currentCode}
"""

${t('prompt.modifyRequest')}"""${userInput}"""

${t('prompt.applyModification')}`
}

/**
 * Extract code from AI response
 * Handles markdown code blocks and plain text
 *
 * The draw.io answer is put into the form draw.io reads: the model writes
 * the short form of a cell and the fixed parts (the parent, the vertex/edge
 * flag, the geometry element) are filled in here. What the model no longer
 * has to get right is the part it kept getting wrong.
 */
export function extractCode(response: string, engineType: EngineType): string {
  let code = response.trim()

  // Remove markdown code blocks if present
  const codeBlockPatterns = [
    /```mermaid\n?([\s\S]*?)```/i,
    /```json\n?([\s\S]*?)```/i,
    /```xml\n?([\s\S]*?)```/i,
    /```\n?([\s\S]*?)```/,
  ]

  for (const pattern of codeBlockPatterns) {
    const match = code.match(pattern)
    if (match) {
      code = match[1].trim()
      break
    }
  }

  if (engineType === 'drawio') {
    code = normalizeDrawioXml(code)
  }

  return code
}
