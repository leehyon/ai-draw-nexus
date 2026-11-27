/**
 * The short way the model writes draw.io cells, and the code that fills in
 * what draw.io needs.
 *
 * The model writes a shape as one self-closing cell with its position and
 * size, and an edge as one cell with its ends, and the fixed parts of
 * draw.io's XML are filled in here.
 *
 *   <mxCell id="2" value="Start" style="box" x="40" y="40" w="120" h="60"/>
 *   <mxCell id="5" style="edge" source="2" target="3"/>
 *
 * becomes
 *
 *   <mxCell id="2" value="Start" style="rounded=1;..." vertex="1" parent="1">
 *     <mxGeometry x="40" y="40" width="120" height="60" as="geometry"/>
 *   </mxCell>
 *   <mxCell id="5" style="edgeStyle=orthogonalEdgeStyle;..." edge="1" parent="1" source="2" target="3">
 *     <mxGeometry relative="1" as="geometry"/>
 *   </mxCell>
 *
 * The long form stays accepted, so a model that writes it in full is not
 * second-guessed: everything here only fills in what is missing. What the
 * model no longer has to get right is the part it kept getting wrong — the
 * parent, the vertex/edge flag, the geometry element and the ids.
 *
 * Named styles work the same way: the model defines a style once and refers
 * to it by name, and the names are expanded here, because draw.io resolves a
 * style token without "=" through a stylesheet that is not saved in the file.
 */
import { readAttributes } from './xmlValidation.ts'

// ============================================================================
// Named styles
// ============================================================================

export type StyleClasses = Map<string, string>

/**
 * The definitions of draw.io's own stylesheet (styles/default.xml). A
 * definition under one of these names stays with its drawing: expanded, it
 * would restyle the cells of a file loaded later, which use the name in
 * draw.io's own sense.
 */
const DRAWIO_STYLE_NAME =
  /^(defaultVertex|defaultEdge|text|edgeLabel|label|icon|swimlane|group|ellipse|rhombus|triangle|line|image|roundImage|rhombusImage|arrow|fancy|(plain-)?(gray|blue|green|turquoise|yellow|orange|red|pink|purple))$/

// <mxStyle name="..." value="..."/> with the whitespace after it, also when
// written as <mxStyle ...> or <mxStyle ...></mxStyle>
const STYLE_DEFINITION =
  /<mxStyle\b((?:[^<>"']|"[^"]*"|'[^']*')*?)\s*\/?>(?:\s*<\/mxStyle>)?\s*/gi

// An mxCell opening tag; the attributes stop before a closing "/" so a
// self-closing cell keeps its "/>"
const CELL_TAG = /<mxCell\b((?:[^<>"']|"[^"]*"|'[^']*')*?)\s*(\/?)>/g

/** Whether the style sets the key (as `key=` at the start or after a ";") */
const hasKey = (style: string, key: string) =>
  new RegExp(`(^|;)${key}=`).test(style)

/** Whether the style holds this exact token */
const hasToken = (style: string, token: string) =>
  style.split(';').includes(token)

/**
 * Keep only the last setting of a key, where it is set last: a name
 * expanded before an override would otherwise leave the key twice.
 */
function dropOverridden(style: string): string {
  const tokens = style.split(';')
  const keyOf = (token: string) =>
    token.includes('=') ? token.slice(0, token.indexOf('=')) : null
  return tokens
    .filter((token, i) => {
      const key = keyOf(token)
      return (
        key === null ||
        !tokens.slice(i + 1).some((later) => keyOf(later) === key)
      )
    })
    .join(';')
}

/**
 * Replace the names among the tokens with their definitions.
 *
 * The tokens are kept exactly as written, empty ones included: a leading
 * ";" is draw.io's "no default style" marker. A name whose definition is
 * empty is dropped, so it does not leave such a marker behind.
 */
function applyToStyle(style: string, classes: StyleClasses): string {
  const out: string[] = []
  let expanded = false
  for (const token of style.split(';')) {
    const definition = token.includes('=')
      ? undefined
      : classes.get(token.trim())
    if (definition === undefined) out.push(token)
    else {
      expanded = true
      if (definition !== '') out.push(definition)
    }
  }
  const result = out.join(';')
  // An entity's own ";" would split it into tokens
  return expanded && !result.includes('&') ? dropOverridden(result) : result
}

/**
 * A definition's value goes into a style attribute unchecked by the XML
 * validator (the definitions are taken out before it runs), so the two
 * characters that would break the attribute are escaped here.
 */
function escapeForAttribute(value: string): string {
  return value
    .replace(/&(?!(?:lt|gt|amp|quot|apos|#[0-9]+|#x[0-9a-fA-F]+);)/g, '&amp;')
    .replace(/</g, '&lt;')
}

/**
 * The definitions, resolved against each other, and the XML without them.
 * A definition may use names defined before or after it; a name using
 * itself stays a bare token.
 */
export function readStyleClasses(xml: string): {
  classes: StyleClasses
  xml: string
} {
  const classes: StyleClasses = new Map()
  const rest = xml.replace(STYLE_DEFINITION, (_match, attrText: string) => {
    const attrs = new Map(
      readAttributes(attrText).map((a) => [a.name, a.value]),
    )
    // "name" may end in the ";" the model is used to; "style" is the
    // attribute the model may reach for instead of "value"
    const name = attrs.get('name')?.trim().replace(/;+$/, '')
    const value = attrs.get('value') ?? attrs.get('style')
    if (name && value !== undefined) {
      // Without the trailing ";", so a name followed by ";" in a cell
      // expands to "..." and not to "...;"
      classes.set(name, escapeForAttribute(value).replace(/;+$/, ''))
    }
    return ''
  })

  // Two passes resolve names used by other definitions, in either order
  for (let pass = 0; pass < 2; pass++) {
    for (const [name, value] of classes) {
      const others = new Map(classes)
      others.delete(name)
      classes.set(name, applyToStyle(value, others))
    }
  }

  return { classes, xml: rest }
}

/**
 * Rewrite the style of every mxCell. The callback returns the new style, or
 * undefined to leave the cell alone.
 */
function rewriteCellStyles(
  xml: string,
  rewrite: (
    style: string | undefined,
    attrs: Map<string, string>,
  ) => string | undefined,
): string {
  return xml.replace(CELL_TAG, (tag, attrText: string, selfClose: string) => {
    const attributes = readAttributes(attrText)
    const attrs = new Map(attributes.map((a) => [a.name, a.value]))
    const style = attributes.find((a) => a.name === 'style')
    const next = rewrite(style?.value, attrs)
    if (next === undefined || next === style?.value) return tag
    // The value is copied from attributes as written, so only a quote from a
    // single-quoted source needs escaping
    const written = `style="${next.replace(/"/g, '&quot;')}"`
    if (!style) {
      return `<mxCell${attrText} ${written}${selfClose}>`
    }
    // Keep the attribute where it was, with the whitespace before it
    const text = attrText.slice(style.start, style.end)
    const space = text.slice(0, text.length - text.trimStart().length)
    return `<mxCell${attrText.slice(0, style.start)}${space}${written}${attrText.slice(style.end)}${selfClose}>`
  })
}

/**
 * Expand the names in every cell's style; the overrides after a name still
 * win.
 */
export function applyStyleClasses(
  xml: string,
  classes: StyleClasses,
): string {
  if (classes.size === 0) return xml
  return rewriteCellStyles(xml, (style) =>
    style === undefined ? undefined : applyToStyle(style, classes),
  )
}

// ============================================================================
// Compact cells
// ============================================================================

// A whole mxCell: self-closing, or with its children (cells never nest)
const CELL_BLOCK =
  /<mxCell\b((?:[^<>"']|"[^"]*"|'[^']*')*?)\s*(?:\/>|>([\s\S]*?)<\/mxCell>)/g

// The cell's own geometry, as opposed to one inside its custom data
const OWN_GEOMETRY =
  /<mxGeometry\b(?:[^<>"']|"[^"]*"|'[^']*')*?\bas=(?:"geometry"|'geometry')/

// What only a line's geometry holds: waypoints, or an end that is a point
const LINE_POINTS =
  /<Array\b[^<>]*\bas=(?:"points"|'points')|<mxPoint\b[^<>]*\bas=(?:"(?:source|target)Point"|'(?:source|target)Point')/

// The compact attributes and the names draw.io uses for them
const SIZE_ATTRS = new Set(['x', 'y', 'w', 'h', 'width', 'height'])
const isSize = (name: string) => SIZE_ATTRS.has(name)

// Attributes a cell is written with, in draw.io's usual order
const FIRST = ['id', 'value', 'style']
const LAST = ['vertex', 'edge', 'parent', 'source', 'target']

// A value read from a single-quoted attribute may hold a double quote
const attr = (name: string, value: string) =>
  ` ${name}="${value.replace(/"/g, '&quot;')}"`
const attributeText = (attrs: Array<{ name: string; value: string }>) =>
  attrs.map((a) => attr(a.name, a.value)).join('')

/**
 * "edge" or "vertex" by the rule above; null for a root cell or a layer, and
 * for anything else that is neither.
 */
function kindOf(
  byName: Map<string, string>,
  body: string,
): 'edge' | 'vertex' | null {
  if (
    byName.get('edge') === '1' ||
    (byName.get('vertex') !== '1' &&
      (byName.has('source') ||
        byName.has('target') ||
        // (a line written with its waypoints and no ends)
        LINE_POINTS.test(body)))
  ) {
    return 'edge'
  }
  return byName.get('vertex') === '1' ||
    [...byName.keys()].some(isSize) ||
    OWN_GEOMETRY.test(body) ||
    // A cell with a label and nothing else is a shape the model left
    // without a place: it gets the default one, rather than landing on the
    // page's corner with no size.
    (byName.has('value') && !byName.has('parent'))
    ? 'vertex'
    : null
}

/**
 * Turn compact shapes and edges into standard draw.io cells. A cell with no
 * parent goes on `layer`.
 */
export function expandCompactCells(xml: string, layer = '1'): string {
  return xml.replace(
    CELL_BLOCK,
    (block, attrText: string, body?: string) => {
      const attrs = readAttributes(attrText)
      const byName = new Map(attrs.map((a) => [a.name, a.value]))
      const size = attrs.filter((a) => isSize(a.name))
      const inner = body ?? ''
      const hasGeometry = OWN_GEOMETRY.test(inner)

      // A label on an edge is a cell of its own, but not a shape: it is
      // left as it is.
      if (
        hasToken(byName.get('style') ?? '', 'edgeLabel') ||
        byName.get('connectable') === '0'
      ) {
        return block
      }

      const kind = kindOf(byName, inner)

      // Root cells and anything else the model wrote in full are left alone
      if (!kind) return block

      const isEdge = kind === 'edge'
      const isVertex = kind === 'vertex'

      // Already complete: nothing to fill in
      const complete =
        size.length === 0 &&
        byName.has(isEdge ? 'edge' : 'vertex') &&
        byName.has('parent') &&
        hasGeometry
      if (complete) return block

      // The compact attributes become the geometry; when the cell has its own
      // geometry already they stay as written.
      const consumed = !hasGeometry && isVertex
      const rest = attrs.filter(
        (a) =>
          !FIRST.includes(a.name) &&
          !LAST.includes(a.name) &&
          !(consumed && isSize(a.name)) &&
          !(isEdge && isSize(a.name)),
      )

      // Rebuilt in the usual order: id, value, style, the rest, then the
      // flags and the connections
      const ordered: Array<[string, string]> = [
        ...FIRST.flatMap((n): Array<[string, string]> =>
          byName.has(n) ? [[n, byName.get(n) ?? '']] : [],
        ),
        ...rest.map((a): [string, string] => [a.name, a.value]),
        [isEdge ? 'edge' : 'vertex', '1'],
        ['parent', byName.get('parent') ?? layer],
        ...['source', 'target'].flatMap((n): Array<[string, string]> =>
          byName.has(n) ? [[n, byName.get(n) ?? '']] : [],
        ),
      ]

      const written = ordered.map(([n, v]) => attr(n, v)).join('')

      let geometry = ''
      if (!hasGeometry) {
        if (isEdge) {
          geometry = '<mxGeometry relative="1" as="geometry"/>'
        } else {
          // A model may end a number as it ends a style entry (h="19;").
          // draw.io reads 19 and writes 19 back, so the semicolon is
          // dropped here.
          const get = (short: string, long: string, fallback: string) =>
            (byName.get(short) ?? byName.get(long) ?? fallback).replace(
              /^(-?\d+(?:\.\d+)?);$/,
              '$1',
            )
          geometry = `<mxGeometry${attr('x', get('x', 'x', '0'))}${attr('y', get('y', 'y', '0'))}${attr('width', get('w', 'width', '120'))}${attr('height', get('h', 'height', '60'))} as="geometry"/>`
        }
      }

      return `<mxCell${written}>${geometry}${inner}</mxCell>`
    },
  )
}

// ============================================================================
// draw.io's defaults
// ============================================================================

/**
 * Whether the label sits outside the shape, as with library icons and
 * images, so wrapping it to the shape's width would be wrong.
 */
function hasLabelOutside(style: string): boolean {
  return (
    hasKey(style, 'verticalLabelPosition') ||
    hasKey(style, 'labelPosition') ||
    hasKey(style, 'image') ||
    hasToken(style, 'shape=image')
  )
}

/**
 * draw.io's own defaults for a new shape: html=1 (so labels may hold <br>
 * and <b>) and whiteSpace=wrap. The model never has to write them.
 *
 * A cell that already sets a key is left alone, as are the root cells.
 */
export function addDefaultStyles(xml: string): string {
  return rewriteCellStyles(xml, (style, attrs) => {
    const isEdge = attrs.get('edge') === '1'
    const isVertex = attrs.get('vertex') === '1' && !isEdge
    if (!isVertex && !isEdge) return undefined

    // The editor reads "flowAnimation"; "animated" is a name it does not
    // know, so a line that asks for it would sit still.
    const current = (style ?? '').replace(
      /(^|;)\s*animated=1(?=;|$)/,
      '$1flowAnimation=1',
    )
    const isEdgeLabel =
      hasToken(current, 'edgeLabel') || attrs.get('connectable') === '0'

    const added: string[] = []
    if (
      isVertex &&
      !hasKey(current, 'whiteSpace') &&
      !hasLabelOutside(current) &&
      !isEdgeLabel &&
      !hasToken(current, 'autosize=1') &&
      !hasToken(current, 'html=0')
    ) {
      added.push('whiteSpace=wrap')
    }
    if (!hasKey(current, 'html')) added.push('html=1')
    if (added.length === 0) return current

    const separator = current === '' || current.endsWith(';') ? '' : ';'
    return `${current}${separator}${added.join(';')};`
  })
}

// ============================================================================
// The whole pipeline
// ============================================================================

/**
 * Whether the XML already has the root cells draw.io expects: the root
 * cell (id "0") and the layer the cells sit on (id "1", parent "0").
 */
function hasRootCells(xml: string): boolean {
  return (
    /<mxCell\b[^>]*\bid\s*=\s*["']0["']/.test(xml) &&
    /<mxCell\b[^>]*\bid\s*=\s*["']1["'][^>]*\bparent\s*=\s*["']0["']/.test(xml)
  )
}

/**
 * Turns what the model wrote into XML draw.io accepts.
 *
 * The steps are in this order on purpose: the styles are read out first
 * (their definitions are not part of the drawing), the cells are expanded
 * next (so a repaired cell gets the defaults too), and the wrapper is added
 * last.
 *
 * Everything here only fills in what is missing. XML that is already in
 * draw.io's long form comes out unchanged apart from the style defaults.
 */
export function normalizeDrawioXml(xml: string): string {
  let out = xml.trim()

  // The model sometimes wraps its answer in a code fence
  out = out.replace(/^```[\w-]*\s*/, '').replace(/\s*```$/, '')

  const { classes, xml: withoutStyles } = readStyleClasses(out)
  out = withoutStyles

  out = expandCompactCells(out)
  out = applyStyleClasses(out, classes)
  out = addDefaultStyles(out)

  // The root cells draw.io expects, and the wrapper the cells sit in
  const rootCells = '<mxCell id="0" /><mxCell id="1" parent="0" />'

  const modelMatch = /<mxGraphModel\b([^>]*)>([\s\S]*)<\/mxGraphModel>/i.exec(out)

  if (modelMatch) {
    const inner = modelMatch[2]
    const rootMatch = /<root\b([^>]*)>([\s\S]*)<\/root>/i.exec(inner)
    const rootAttrs = rootMatch ? rootMatch[1] : ''
    const cells = rootMatch ? rootMatch[2] : inner
    out = `<mxGraphModel${modelMatch[1]}><root${rootAttrs}>${
      hasRootCells(cells) ? cells : `${rootCells}${cells}`
    }</root></mxGraphModel>`
  } else {
    const cells = out.trim()
    out = `<mxGraphModel><root>${
      hasRootCells(cells) ? cells : `${rootCells}${cells}`
    }</root></mxGraphModel>`
  }

  return out
}

/**
 * The definitions of draw.io's own stylesheet, for the caller to keep with
 * a drawing. Exported so the names are not expanded when they mean
 * draw.io's own style.
 */
export function isDrawioStyleName(name: string): boolean {
  return DRAWIO_STYLE_NAME.test(name)
}
