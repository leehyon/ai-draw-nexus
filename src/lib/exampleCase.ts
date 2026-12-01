import type { ExampleCase } from '@/constants'
import type { EngineType } from '@/types'
import type { MessagePath } from '../i18n/types.ts'

/**
 * The case the box holds, if it is one of the cases.
 *
 * A case is a picture that is already drawn: the reader asks for it, and
 * the drawing is opened as it is — no model is asked and no request is
 * made. That only holds while the box still says what the case says.
 *
 * The prompt has to be the one the case puts in the box, and the file has
 * to be the file the case attaches: a prompt of the reader's own goes to
 * the model, even when it reads the same.
 */

/**
 * What the box holds.
 */
export interface ExampleBox {
  /** The prompt in the box, as it is written. */
  prompt: string
  /** The names of the files that are attached. */
  attachmentNames: string[]
}

/**
 * Finds the case the box holds.
 *
 * @param cases - The cases to look in.
 * @param box - What the box holds now.
 * @param translate - Reads the prompt a case puts in the box, in the
 *   language that is spoken.
 */
export function findExampleCase(
  cases: ExampleCase[],
  box: ExampleBox,
  translate: (key: MessagePath) => string,
): ExampleCase | undefined {
  const trimmed = box.prompt.trim()

  return cases.find((example) => {
    if (!example.saved) return false
    if (translate(example.promptKey).trim() !== trimmed) return false
    if (!example.file) return box.attachmentNames.length === 0
    return (
      box.attachmentNames.length === 1 &&
      box.attachmentNames[0] === example.file.name
    )
  })
}

/**
 * Whether the drawing that comes with the case can be opened as it is.
 *
 * The drawing is written in the language of its engine, and handing it to
 * another engine asks that engine to read a language it does not speak —
 * the diagram never appears, and the reader is told the picture has a
 * syntax error.
 *
 * So a reader who switches the engine does not get the case drawn for
 * them: they want the same picture drawn again in that engine, which is a
 * request for the model. The request is still the case's request, so the
 * project keeps the case's name.
 *
 * @param example - The case the box holds, if it holds one.
 * @param engine - The engine that is picked.
 */
export function canOpenDrawingAsItIs(
  example: ExampleCase | undefined,
  engine: EngineType,
): example is ExampleCase & { saved: string } {
  return !!example?.saved && example.engine === engine
}
