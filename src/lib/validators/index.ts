/**
 * Validators for different diagram engine outputs
 */

import type { EngineType } from '@/types'
// A relative import with the extension, so the validator can be loaded by
// the Node test run as well as by the bundler.
import { validateAndFixDrawioXml } from '../drawio/xmlValidation.ts'

export interface ValidationResult {
  valid: boolean
  error?: string
  /**
   * The repaired code, when a local repair made it valid.
   *
   * A repair that needs no taste (a missing quote, a duplicated attribute) is
   * made here rather than by asking the model to try again.
   */
  fixed?: string
}

/**
 * Mermaid code validator
 * Uses mermaid.parse() for syntax validation
 */
export async function validateMermaid(code: string): Promise<ValidationResult> {
  try {
    const mermaid = await import('mermaid')
    await mermaid.default.parse(code)
    return { valid: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid Mermaid syntax'
    return { valid: false, error: message }
  }
}

/**
 * PlantUML validator
 * Ensures code contains @startuml/@enduml and the PlantUML server can render it to SVG
 */
export async function validatePlantUML(code: string): Promise<ValidationResult> {
  try {
    const trimmed = code.trim()
    if (!trimmed.startsWith('@startuml') || !trimmed.includes('@enduml')) {
      return { valid: false, error: 'PlantUML must start with @startuml and end with @enduml' }
    }

    // Try to encode and request the PlantUML server to validate render
    try {
      const encoder = await import('plantuml-encoder')
      const encoded = encoder.default.encode(trimmed)
      const url = `https://www.plantuml.com/plantuml/svg/${encoded}`
      const res = await fetch(url, { method: 'GET' })
      if (!res.ok) {
        return { valid: false, error: `PlantUML server returned ${res.status}` }
      }
      const text = await res.text()
      if (!text || !text.includes('<svg')) {
        return { valid: false, error: 'Invalid PlantUML output from server' }
      }
      return { valid: true }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to validate PlantUML with server'
      return { valid: false, error: message }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid PlantUML format'
    return { valid: false, error: message }
  }
}

/**
 * Excalidraw JSON validator
 * Validates JSON format and required fields
 * Supports both array format (direct elements) and object format (with type/elements fields)
 */
export function validateExcalidraw(json: string): ValidationResult {
  try {
    const data = JSON.parse(json)

    // Determine elements array - support both formats:
    // 1. Direct array: [{ id, type, x, y, ... }, ...]
    // 2. Object format: { type: "excalidraw", elements: [...] }
    let elements: unknown[]

    if (Array.isArray(data)) {
      // Direct array format (AI-generated)
      elements = data
    } else if (data && typeof data === 'object') {
      // Object format with elements field
      if (!Array.isArray(data.elements)) {
        return { valid: false, error: 'Missing or invalid "elements" array' }
      }
      elements = data.elements
    } else {
      return { valid: false, error: 'Invalid format: expected array or object with elements' }
    }

    // Validate each element has required properties
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i] as Record<string, unknown>

      // id is optional - Excalidraw will auto-generate if missing
      if (!el.type) {
        return { valid: false, error: `Element at index ${i} missing "type" field` }
      }
      if (typeof el.x !== 'number' || typeof el.y !== 'number') {
        return { valid: false, error: `Element at index ${i} missing or invalid "x"/"y" coordinates` }
      }
    }

    return { valid: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON format'
    return { valid: false, error: message }
  }
}

/**
 * Drawio XML validator
 *
 * The XML is checked against draw.io's rules, and the mechanical mistakes are
 * repaired on the spot. What the repair cannot settle is reported as an
 * error the model can act on: a duplicate cell id, a nested cell, a syntax
 * error with a line and a column.
 */
export function validateDrawio(xml: string): ValidationResult {
  const result = validateAndFixDrawioXml(xml)

  if (result.valid) {
    return result.fixed
      ? { valid: true, fixed: result.fixed }
      : { valid: true }
  }

  return {
    valid: false,
    error: result.error || 'Invalid draw.io XML',
    // A partial repair is still worth passing on: the model then sees the
    // code with the easy mistakes already fixed.
    ...(result.fixed ? { fixed: result.fixed } : {}),
  }
}

/**
 * Validate content based on engine type
 */
export async function validateContent(
  content: string,
  engineType: EngineType
): Promise<ValidationResult> {
  switch (engineType) {
    case 'mermaid':
      return validateMermaid(content)
    case 'excalidraw':
      return validateExcalidraw(content)
    case 'drawio':
      return validateDrawio(content)
    case 'plantuml':
      return validatePlantUML(content)
    default:
      return { valid: false, error: `Unknown engine type: ${engineType}` }
  }
}
