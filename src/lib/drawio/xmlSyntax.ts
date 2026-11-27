/**
 * Strict XML syntax check for draw.io diagrams.
 *
 * The browser's DOMParser reports syntax errors too, but only in the
 * browser. The validator has to answer the same way in Node, where the
 * tests run, so it uses a streaming XML parser with no DOM dependency.
 *
 * A well-formedness error is what makes draw.io refuse to load a diagram
 * outright, and it is the one error a model can be told about precisely:
 * "1:43: duplicate attribute: id." points at the spot, where "Invalid XML"
 * does not.
 */
import { SaxesParser } from 'saxes'

/**
 * Returns the first XML syntax error as "line:column: message", or null when
 * the XML is well-formed.
 */
export function getXmlSyntaxError(xml: string): string | null {
  let error: string | null = null

  const parser = new SaxesParser({ xmlns: true })
  parser.on('error', (err) => {
    error ??= err.message
  })

  try {
    parser.write(xml.trim()).close()
  } catch {
    // saxes reports most errors through the handler above and keeps going;
    // when it throws instead, the message it threw is the useful one.
    if (!error) {
      error = 'malformed XML'
    }
  }

  return error
}
