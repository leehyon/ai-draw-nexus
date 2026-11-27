/**
 * The visual check: a model looks at the rendered diagram and says what is
 * wrong with it.
 *
 * The XML validator catches what draw.io refuses to load. This catches what
 * it loads happily and nobody wants to look at: a shape on top of another,
 * a line running through a box, a label cut off at the edge.
 *
 * The prompt, the shape of the answer and the way the answer is read are
 * shared, so both backends ask the same question and read the answer the
 * same way.
 */

export interface ValidationIssue {
  type: 'overlap' | 'edge_routing' | 'text' | 'layout' | 'rendering'
  severity: 'critical' | 'warning'
  description: string
}

export interface DiagramValidationResult {
  /** True when there is no critical issue. */
  valid: boolean
  issues: ValidationIssue[]
  suggestions: string[]
}

export const VALIDATION_SYSTEM_PROMPT = `You are a diagram quality validator. Analyze the rendered diagram image for visual issues.

Evaluate the diagram for the following issues:

1. **Overlapping elements** (critical): Shapes covering each other inappropriately, making content unreadable, or a label (a shape's text or a connector's label) lying on an icon, another shape or another label
2. **Edge routing issues** (critical): Lines/arrows crossing through shapes or labels that are not their source or target, or several lines running on top of each other
3. **Text overflow** (critical): Text running outside its shape or cut off
4. **Text readability** (warning): Text too small to read, or a single character wrapped onto its own line
5. **Layout quality** (warning): Poor spacing, misalignment, or cramped elements
6. **Rendering errors** (critical): Incomplete, corrupted, or missing visual elements

Rules:
- Set "valid" to true ONLY if there are no critical issues
- Be specific about which elements have problems (e.g., "The 'Login' box overlaps with 'Register' box")
- Provide actionable suggestions (e.g., "Move the Login box 50 pixels to the left")
- Minor cosmetic issues (slight misalignment, non-uniform spacing) should be warnings, not critical
- Empty diagrams or diagrams with only 1-2 elements should pass unless they have obvious errors
- If the diagram looks generally acceptable, set valid to true even with minor warnings

Answer with a single JSON object and nothing else:
{"valid": true, "issues": [{"type": "overlap", "severity": "critical", "description": "..."}], "suggestions": ["..."]}
The type is one of: overlap, edge_routing, text, layout, rendering.
The severity is one of: critical, warning.`

const ISSUE_TYPES = new Set([
  'overlap',
  'edge_routing',
  'text',
  'layout',
  'rendering',
])
const SEVERITIES = new Set(['critical', 'warning'])

/**
 * Reads the model's answer.
 *
 * A model asked for JSON sometimes answers with JSON in a code fence, or
 * with a sentence around it. The first object in the text is taken, and
 * anything that does not fit the shape is dropped rather than trusted.
 *
 * Returns null when there is no answer to read: a check that did not run is
 * not a check that passed.
 */
export function parseValidationResult(raw: string): DiagramValidationResult | null {
  if (!raw) return null

  const start = raw.indexOf('{')
  if (start === -1) return null

  // The end of the object, counting the braces outside of strings
  let depth = 0
  let inString = false
  let escaped = false
  let end = -1

  for (let i = start; i < raw.length; i++) {
    const c = raw[i]
    if (escaped) {
      escaped = false
      continue
    }
    if (c === '\\') {
      escaped = true
      continue
    }
    if (c === '"') {
      inString = !inString
      continue
    }
    if (inString) continue
    if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) {
        end = i
        break
      }
    }
  }

  if (end === -1) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(raw.slice(start, end + 1))
  } catch {
    return null
  }

  if (!parsed || typeof parsed !== 'object') return null
  const result = parsed as Record<string, unknown>

  const issues: ValidationIssue[] = []
  if (Array.isArray(result.issues)) {
    for (const item of result.issues) {
      if (!item || typeof item !== 'object') continue
      const issue = item as Record<string, unknown>
      const type = String(issue.type ?? '')
      const severity = String(issue.severity ?? '')
      const description = String(issue.description ?? '').trim()
      if (!description) continue
      issues.push({
        type: ISSUE_TYPES.has(type)
          ? (type as ValidationIssue['type'])
          : 'layout',
        severity: SEVERITIES.has(severity)
          ? (severity as ValidationIssue['severity'])
          : 'warning',
        description,
      })
    }
  }

  const suggestions: string[] = []
  if (Array.isArray(result.suggestions)) {
    for (const item of result.suggestions) {
      const text = String(item ?? '').trim()
      if (text) suggestions.push(text)
    }
  }

  // The model says whether the diagram is fine; a critical issue means it is
  // not, whatever the model said.
  const valid =
    issues.every((issue) => issue.severity !== 'critical') &&
    result.valid !== false

  return { valid, issues, suggestions }
}

/**
 * The feedback for the model that is asked to fix the diagram, with the
 * issues grouped by how bad they are.
 */
export function formatValidationFeedback(result: DiagramValidationResult): string {
  const lines: string[] = []
  lines.push('DIAGRAM VISUAL VALIDATION FAILED')
  lines.push('')

  const critical = result.issues.filter((issue) => issue.severity === 'critical')
  const warnings = result.issues.filter((issue) => issue.severity === 'warning')

  if (critical.length > 0) {
    lines.push('Critical Issues (must fix):')
    for (const issue of critical) {
      lines.push(`  - [${issue.type}] ${issue.description}`)
    }
    lines.push('')
  }

  if (warnings.length > 0) {
    lines.push('Warnings:')
    for (const issue of warnings) {
      lines.push(`  - [${issue.type}] ${issue.description}`)
    }
    lines.push('')
  }

  if (result.suggestions.length > 0) {
    lines.push('Suggestions to fix:')
    for (const suggestion of result.suggestions) {
      lines.push(`  - ${suggestion}`)
    }
    lines.push('')
  }

  lines.push(
    'Please regenerate the diagram with corrected layout to fix these visual issues.',
  )

  return lines.join('\n')
}
