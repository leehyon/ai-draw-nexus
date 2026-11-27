/**
 * XML validation and local repair for draw.io diagrams.
 *
 * The XML is checked locally, the mechanical mistakes are repaired locally,
 * and only the model is asked when something needs a decision.
 *
 * The difference is the reason this file exists at all. A validator that can
 * only say "Invalid XML" leaves the model nothing to act on, so the draw.io
 * path was excluded from the auto-fix loop. The checks below name the problem
 * and where it is ("duplicate cell id '3'", "syntax error at 1:43"), which
 * is what makes a repair possible.
 *
 * Nothing here touches the DOM: the same code runs in the browser and in the
 * Node test run, and a DOM would have to be emulated to be testable at all.
 */
import { getXmlSyntaxError } from './xmlSyntax.ts'

// ============================================================================
// Constants
// ============================================================================

/** Structural attributes that must not be duplicated in draw.io. */
const STRUCTURAL_ATTRS = [
  'edge',
  'parent',
  'source',
  'target',
  'vertex',
  'connectable',
]

/** Element names draw.io understands (case-sensitive). */
const VALID_DRAWIO_TAGS = new Set([
  'mxfile',
  'diagram',
  'mxGraphModel',
  'root',
  'mxCell',
  'mxGeometry',
  'mxPoint',
  'Array',
  'Object',
  'mxRectangle',
  // Wrappers draw.io writes for cells with links, tooltips or data
  'UserObject',
  'object',
])

// ============================================================================
// XML parsing helpers
// ============================================================================

export interface TagAttribute {
  name: string
  value: string
  /** The attribute's text in the tag, with the whitespace before it. */
  start: number
  end: number
}

/**
 * The attributes of one tag as written: name="value" or name='value' pairs.
 * A quoted value is read whole, so text inside it such as
 * value="Use parent='1'" is never taken for an attribute.
 */
export function readAttributes(tag: string): TagAttribute[] {
  const attributes: TagAttribute[] = []
  for (const m of tag.matchAll(
    /\s*([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
  )) {
    attributes.push({
      name: m[1],
      value: m[2] ?? m[3],
      start: m.index,
      end: m.index + m[0].length,
    })
  }
  return attributes
}

interface ParsedTag {
  tag: string
  tagName: string
  isClosing: boolean
  isSelfClosing: boolean
  startIndex: number
  endIndex: number
}

/**
 * Parses XML tags while properly handling quoted strings.
 */
function parseXmlTags(xml: string): ParsedTag[] {
  const tags: ParsedTag[] = []
  let i = 0

  while (i < xml.length) {
    const tagStart = xml.indexOf('<', i)
    if (tagStart === -1) break

    // A comment is no tag, and an apostrophe in it opens no quoted value:
    // read as one, it would hide every tag up to the next quote.
    if (xml.startsWith('<!--', tagStart)) {
      const commentEnd = xml.indexOf('-->', tagStart)
      if (commentEnd === -1) break
      i = commentEnd + 3
      continue
    }

    // Find the matching '>' by tracking quotes.
    let tagEnd = tagStart + 1
    let inQuote = false
    let quoteChar = ''

    while (tagEnd < xml.length) {
      const c = xml[tagEnd]
      if (inQuote) {
        if (c === quoteChar) inQuote = false
      } else {
        if (c === '"' || c === "'") {
          inQuote = true
          quoteChar = c
        } else if (c === '>') {
          break
        }
      }
      tagEnd++
    }

    if (tagEnd >= xml.length) break

    const tag = xml.substring(tagStart, tagEnd + 1)
    i = tagEnd + 1

    const tagMatch = /^<(\/?)([a-zA-Z][a-zA-Z0-9:_-]*)/.exec(tag)
    if (!tagMatch) continue

    tags.push({
      tag,
      tagName: tagMatch[2],
      isClosing: tagMatch[1] === '/',
      isSelfClosing: tag.endsWith('/>'),
      startIndex: tagStart,
      endIndex: tagEnd,
    })
  }

  return tags
}

/**
 * Returns a function telling whether a position lies inside a quoted
 * attribute value. Positions must be queried in increasing order.
 */
function createQuoteTracker(str: string): (pos: number) => boolean {
  let i = 0
  let inQuote = false
  let quoteChar = ''
  return (pos: number) => {
    for (; i < pos && i < str.length; i++) {
      const c = str[i]
      if (inQuote) {
        if (c === quoteChar) inQuote = false
      } else if (c === '"' || c === "'") {
        // Only quotes that follow '=' open an attribute value.
        let j = i - 1
        while (j >= 0 && /\s/.test(str[j])) j--
        if (j >= 0 && str[j] === '=') {
          inQuote = true
          quoteChar = c
        }
      }
    }
    return inQuote
  }
}

/** Rewrites every opening tag with fn, leaving text and closing tags as is. */
function replaceInOpeningTags(
  xml: string,
  fn: (tag: string) => string,
): string {
  let out = ''
  let last = 0
  for (const { tag, isClosing, startIndex, endIndex } of parseXmlTags(xml)) {
    if (isClosing) continue
    out += xml.slice(last, startIndex) + fn(tag)
    last = endIndex + 1
  }
  return out + xml.slice(last)
}

/**
 * The id attribute of every opening tag, with where it ends in the XML. The
 * attributes are read whole, so an id='1' written inside a label is not
 * taken for an id.
 */
function findIds(
  xml: string,
): Array<{ tagName: string; id: string; end: number }> {
  const found: Array<{ tagName: string; id: string; end: number }> = []
  for (const { tag, tagName, isClosing, startIndex } of parseXmlTags(xml)) {
    if (isClosing) continue
    const attr = readAttributes(tag).find((a) => a.name === 'id')
    if (attr) {
      found.push({ tagName, id: attr.value, end: startIndex + attr.end })
    }
  }
  return found
}

/**
 * Rewrites id values; fn returns the new id, or undefined to keep the id.
 * Only the value changes: the attribute's text ends with it and its quote.
 */
function rewriteIds(
  xml: string,
  fn: (tagName: string, id: string) => string | undefined,
): string {
  let out = ''
  let last = 0
  for (const { tagName, id, end } of findIds(xml)) {
    const next = fn(tagName, id)
    if (next === undefined) continue
    out += xml.slice(last, end - 1 - id.length) + next
    last = end - 1
  }
  return out + xml.slice(last)
}

// ============================================================================
// Checks
// ============================================================================

/** Checks for duplicate structural attributes in a tag. */
function checkDuplicateAttributes(xml: string): string | null {
  const structuralSet = new Set(STRUCTURAL_ATTRS)
  for (const [tag] of xml.matchAll(/<[^>]+>/g)) {
    const attributes = new Map<string, number>()
    for (const { name } of readAttributes(tag)) {
      attributes.set(name, (attributes.get(name) || 0) + 1)
    }
    const duplicates = Array.from(attributes.entries())
      .filter(([name, count]) => count > 1 && structuralSet.has(name))
      .map(([name]) => name)
    if (duplicates.length > 0) {
      return `Invalid XML: Duplicate structural attribute(s): ${duplicates.join(', ')}. Remove duplicate attributes.`
    }
  }
  return null
}

/** The cell ids of each page, and the ids of the pages themselves. */
interface PageIds {
  hasDiagram: boolean
  diagramIds: string[]
  /** The cell ids of each page, in the order the pages appear. */
  pages: Array<{ id: string; cellIds: string[] }>
}

/**
 * Collects the ids of the pages and of their cells.
 *
 * For a multi-page document (<mxfile> with several <diagram> children),
 * cell ids are unique **within a page**, not across the document: draw.io
 * reuses "0" and "1" for the root cells of every page. Other inputs (a bare
 * <mxGraphModel>) are one page, and every id in the text counts.
 */
function collectPageIds(xml: string): PageIds {
  const result: PageIds = { hasDiagram: false, diagramIds: [], pages: [] }
  const stack: string[] = []
  let currentPage: { id: string; cellIds: string[] } | null = null

  const source = xml.replace(/<!--[\s\S]*?-->/g, '')

  for (const tag of parseXmlTags(source)) {
    if (tag.isClosing) {
      stack.pop()
      if (tag.tagName === 'diagram') currentPage = null
      continue
    }

    const attrs = readAttributes(tag.tag)
    const attrMap = new Map(attrs.map((a) => [a.name, a.value]))
    const parentName = stack[stack.length - 1]

    if (tag.tagName === 'diagram') {
      result.hasDiagram = true
      const id = attrMap.get('id') ?? ''
      result.diagramIds.push(id)
      currentPage = { id, cellIds: [] }
      result.pages.push(currentPage)
      if (tag.isSelfClosing) currentPage = null
    } else if (
      tag.tagName === 'mxCell' ||
      tag.tagName === 'UserObject' ||
      tag.tagName === 'object'
    ) {
      // A cell with a link or custom data is a UserObject/object holding the
      // id, around an mxCell whose own id does not count.
      const wrapped =
        tag.tagName === 'mxCell' &&
        (parentName === 'UserObject' || parentName === 'object')
      if (!wrapped) {
        const id = attrMap.get('id')
        if (id) currentPage?.cellIds.push(id)
      }
    }

    if (!tag.isSelfClosing) stack.push(tag.tagName)
  }

  return result
}

/** Checks for duplicate ids. */
function checkDuplicateIds(xml: string): string | null {
  const { hasDiagram, diagramIds, pages } = collectPageIds(xml)

  if (hasDiagram) {
    const counts = new Map<string, number>()
    for (const id of diagramIds) {
      if (id) counts.set(id, (counts.get(id) || 0) + 1)
    }
    const duplicates = Array.from(counts.entries())
      .filter(([, c]) => c > 1)
      .map(([id]) => `'${id}'`)
    if (duplicates.length > 0) {
      return `Invalid XML: Found duplicate <diagram> id(s): ${duplicates.slice(0, 3).join(', ')}. Each page must have a unique id.`
    }

    for (const page of pages) {
      const pageCounts = new Map<string, number>()
      for (const id of page.cellIds) {
        pageCounts.set(id, (pageCounts.get(id) || 0) + 1)
      }
      const dups = Array.from(pageCounts.entries())
        .filter(([, c]) => c > 1)
        .map(([id, count]) => `'${id}' (${count}x)`)
      if (dups.length > 0) {
        return `Invalid XML: Found duplicate cell ID(s) in page "${page.id}": ${dups.slice(0, 3).join(', ')}. All mxCell ids must be unique within a page.`
      }
    }
    return null
  }

  // A bare <mxGraphModel>: every id attribute in the text.
  const counts = new Map<string, number>()
  for (const { id } of findIds(xml)) {
    if (id) counts.set(id, (counts.get(id) || 0) + 1)
  }
  const duplicateIds = Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([id, count]) => `'${id}' (${count}x)`)
  if (duplicateIds.length > 0) {
    return `Invalid XML: Found duplicate ID(s): ${duplicateIds.slice(0, 3).join(', ')}. All id attributes must be unique.`
  }
  return null
}

/** Checks for nested mxCell tags. */
function checkNestedMxCells(xml: string): string | null {
  // Quoted values may hold '>', so the tag ends at the first '>' outside them.
  const cellTagPattern = /<\/?mxCell\b(?:[^<>"']|"[^"]*"|'[^']*')*>/g
  const cellStack: number[] = []
  const nested =
    'Invalid XML: Found nested mxCell tags. Cells should be siblings, not nested inside other mxCell elements.'

  let cellMatch
  while ((cellMatch = cellTagPattern.exec(xml)) !== null) {
    const tag = cellMatch[0]
    const isLabelOrGeometry =
      /\sas\s*=\s*["'](valueLabel|geometry)["']/.test(tag)
    if (tag.startsWith('</mxCell>')) {
      if (cellStack.length > 0) cellStack.pop()
    } else if (tag.endsWith('/>')) {
      // A self-closing cell inside an open one is nested too (or the open one
      // lacks its </mxCell>; the repair sorts that out).
      if (cellStack.length > 0 && !isLabelOrGeometry) return nested
    } else if (!isLabelOrGeometry) {
      cellStack.push(cellMatch.index)
      if (cellStack.length > 1) return nested
    }
  }
  return null
}

/** Checks for element names draw.io does not know (e.g. a lowercase <mxcell>). */
function checkUnknownElements(xml: string): string | null {
  const tags = parseXmlTags(xml.replace(/<!--[\s\S]*?-->/g, ''))
  for (const { tagName } of tags) {
    if (!VALID_DRAWIO_TAGS.has(tagName)) {
      return `Invalid XML: Unknown element <${tagName}>. draw.io only understands ${Array.from(VALID_DRAWIO_TAGS).join(', ')} (names are case-sensitive).`
    }
  }
  return null
}

/**
 * Finds <mxPoint> elements without an "as" attribute outside
 * <Array as="points">. draw.io rejects them with "Could not add object
 * mxPoint".
 */
function findOrphanMxPoints(
  xml: string,
): Array<{ start: number; end: number }> {
  const arrays: Array<[number, number]> = []
  // (?<!\/) skips an empty <Array/>, which has no points inside.
  for (const m of xml.matchAll(/<Array\b[^>]*(?<!\/)>[\s\S]*?<\/Array>/g)) {
    arrays.push([m.index, m.index + m[0].length])
  }
  const orphans: Array<{ start: number; end: number }> = []
  for (const m of xml.matchAll(/<mxPoint\b[^>]*?(?:\/>|>\s*<\/mxPoint>)/g)) {
    if (/\sas\s*=/.test(m[0])) continue
    if (arrays.some(([s, e]) => m.index > s && m.index < e)) continue
    orphans.push({ start: m.index, end: m.index + m[0].length })
  }
  return orphans
}

/**
 * Finds text between tags.
 *
 * draw.io reads any text inside a page as compressed page data and then
 * fails to open the page, and a label belongs in the value attribute.
 */
function findTextBetweenTags(xml: string): string | null {
  // Comments are not text. They are removed so their content does not fill
  // the gap between the tags around them.
  const source = xml.replace(/<!--[\s\S]*?-->/g, '')
  const tags = parseXmlTags(source)
  if (tags.length === 0) return null

  const stack: string[] = []
  let cursor = 0

  const gapText = (from: number, to: number): string | null => {
    const gap = source.slice(from, to)
    if (!gap.trim()) return null
    // A page's own content is the compressed page data, not a label.
    if (stack[stack.length - 1] === 'diagram') return null
    return gap.trim().slice(0, 40)
  }

  for (const tag of tags) {
    const text = gapText(cursor, tag.startIndex)
    if (text) return text
    cursor = tag.endIndex + 1

    if (tag.isClosing) {
      stack.pop()
    } else if (!tag.isSelfClosing) {
      stack.push(tag.tagName)
    }
  }

  return gapText(cursor, source.length)
}

// ============================================================================
// Validation
// ============================================================================

export interface DrawioXmlOptions {
  /**
   * Also reject unknown element names and orphan <mxPoint>s. Used for XML the
   * model wrote, not for a file the user brought in.
   */
  strict?: boolean
}

/**
 * Validates draw.io XML and returns the first problem found, or null when
 * the XML is valid.
 *
 * The syntax check comes first: when the XML is malformed, every other
 * complaint is a consequence of it, and "syntax error at 1:43" is a better
 * answer than whatever the structural checks make of the wreckage.
 */
export function validateDrawioXml(
  xml: string,
  opts: DrawioXmlOptions = {},
): string | null {
  const strict = opts.strict ?? true

  // 1. Strict XML syntax (saxes), which reports every well-formedness error:
  // unbalanced tags, bad character or entity references, an unescaped < or &,
  // duplicate or unquoted attributes. Any of them makes draw.io refuse to
  // load the diagram.
  const syntaxError = getXmlSyntaxError(xml)
  if (syntaxError) {
    return `Invalid XML: syntax error at ${syntaxError}. Escape special characters in attribute values (&lt; for <, &amp; for &, &quot; for "), quote every attribute value, and do not repeat an attribute.`
  }

  // 2. Text between tags.
  const text = findTextBetweenTags(xml)
  if (text) {
    return `Invalid XML: Found text "${text}" between tags. Labels belong in the value attribute, with a " or < inside them written as &quot; or &lt;; remove any other text between tags.`
  }

  // 3. Duplicate structural attributes.
  const dupAttrError = checkDuplicateAttributes(xml)
  if (dupAttrError) return dupAttrError

  // 4. Duplicate ids.
  const dupIdError = checkDuplicateIds(xml)
  if (dupIdError) return dupIdError

  // 5. Empty id attributes on mxCell.
  if (findIds(xml).some((a) => a.tagName === 'mxCell' && !a.id.trim())) {
    return 'Invalid XML: Found mxCell element(s) with empty id attribute'
  }

  // 6. Nested mxCell.
  const nestedCellError = checkNestedMxCells(xml)
  if (nestedCellError) return nestedCellError

  if (strict) {
    const unknownError = checkUnknownElements(xml)
    if (unknownError) return unknownError

    if (findOrphanMxPoints(xml).length > 0) {
      return 'Invalid XML: Found <mxPoint> without an "as" attribute outside <Array as="points">. Put waypoints inside <Array as="points"> or remove the point.'
    }
  }

  return null
}

// ============================================================================
// Local repair
// ============================================================================

/**
 * The model sometimes drops the closing quote of a number attribute:
 * h="112/> at the end of a compact cell, w="78 h="38" between two
 * attributes, <mxPoint x="150" y="244/> on a waypoint. The value then runs on
 * into the tags that follow and the whole drawing is rejected. The quote is
 * added only where the tag's attributes up to that number are properly
 * quoted, so a label that happens to contain such text is left alone.
 */
export function repairNumberQuotes(xml: string): string {
  const openNumber =
    /(<(?:mxCell|mxGeometry|mxPoint)\b(?:\s+[\w:.-]+="[^"]*")*?\s+(?:x|y|w|h|width|height)="-?\d+(?:\.\d+)?)(?=\s+[\w:.-]+="|\s*\/>)/g
  // Each pass closes the first open number of every tag, and a tag may have
  // two: w="24 h="25/>
  let before: string
  let after = xml
  do {
    before = after
    after = before.replace(openNumber, '$1"')
  } while (after !== before)
  return after
}

/**
 * A compact cell written without the slash: <mxCell ... h="60"> followed by
 * the next cell, a definition, the end of the page or the end of the XML.
 * Only cells that carry a size or a connection, so an open container stays
 * open, and not an edge="1" cell at the very end of the XML: an edge in the
 * long form ends its opening tag with ">" before its mxGeometry, where
 * output that was cut off may stop.
 */
export function closeSlashlessCells(xml: string): string {
  return xml.replace(
    /<mxCell\b((?:\s+[\w:.-]+="[^"]*")*)\s*>(?=\s*(?:<mxCell\b|<mxStyle\b|<\/root>|$))/g,
    (tag, attrText: string, offset: number) =>
      /\s(?:x|y|w|h|width|height|source|target)="/.test(attrText) &&
      !(
        /\sedge="1"/.test(attrText) &&
        xml.slice(offset + tag.length).trim() === ''
      )
        ? `<mxCell${attrText}/>`
        : tag,
  )
}

/**
 * What a model sometimes puts around its XML: a Markdown code fence, a
 * CDATA section, a sentence after the last tag. Left in place, they make
 * complete XML look like output cut off inside a cell.
 */
export function stripWrapping(xml: string): string {
  return xml
    .trim()
    .replace(/^```[\w-]*\s*/, '')
    .replace(/^<!\[CDATA\[\s*/, '')
    .replace(/>(?:\s*\]\]>)?[^<>]*$/, '>')
}

export interface DrawioFixResult {
  fixed: string
  fixes: string[]
}

/**
 * Repairs the mechanical mistakes a model makes in draw.io XML.
 *
 * Everything here is a decision that needs no taste: a missing quote, a
 * duplicated attribute, a tag that was left open. The result is checked by
 * the validator afterwards, so a repair that does not help is caught.
 */
export function autoFixDrawioXml(xml: string): DrawioFixResult {
  let fixed = xml
  const fixes: string[] = []

  // The control characters XML 1.0 does not allow, all below the space except
  // tab, line feed and carriage return. A model now and then ends a style
  // value with one, and the parser then rejects the cell.
  // eslint-disable-next-line no-control-regex -- removing these characters is the point
  const allowed = fixed.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
  if (allowed !== fixed) {
    fixed = allowed
    fixes.push('Removed control characters that XML does not allow')
  }

  // JSON-escaped XML.
  if (/=\\"/.test(fixed)) {
    fixed = fixed.replace(/\\"/g, '"')
    fixed = fixed.replace(/\\n/g, '\n')
    fixes.push('Fixed JSON-escaped XML')
  }

  // Literal \n, \t or \r between tags, from escaping the XML twice.
  const unescaped = fixed.replace(/>(?:\s|\\[nrt])+</g, (gap) =>
    gap.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\r/g, ''),
  )
  if (unescaped !== fixed) {
    fixed = unescaped
    fixes.push('Replaced literal \\n between tags with line breaks')
  }

  // CDATA wrapper.
  if (/^\s*<!\[CDATA\[/.test(fixed)) {
    fixed = fixed.replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '')
    fixes.push('Removed CDATA wrapper')
  }

  // Text before the XML declaration or the root element.
  const xmlStart = fixed.search(/<(\?xml|mxGraphModel|mxfile)/i)
  if (xmlStart > 0 && !/^<[a-zA-Z]/.test(fixed.trim())) {
    fixed = fixed.substring(xmlStart)
    fixes.push('Removed text before XML root')
  }

  // The missing closing quote of a number attribute, before the steps below,
  // which read attributes by their quotes: one missing quote makes them pair
  // every later quote wrongly.
  const quoted = repairNumberQuotes(fixed)
  if (quoted !== fixed) {
    fixed = quoted
    fixes.push('Added the missing closing quote of number attributes')
  }

  // Duplicate attributes: keep the first of each, drop the later ones.
  let dupAttrFixed = false
  const structural = new Set(STRUCTURAL_ATTRS)
  fixed = fixed.replace(/<[^>]+>/g, (tag) => {
    const seen = new Set<string>()
    let newTag = ''
    let last = 0
    for (const attr of readAttributes(tag)) {
      if (!structural.has(attr.name)) continue
      if (!seen.has(attr.name)) {
        seen.add(attr.name)
        continue
      }
      newTag += tag.slice(last, attr.start)
      last = attr.end
      dupAttrFixed = true
    }
    return newTag + tag.slice(last)
  })
  if (dupAttrFixed) {
    fixes.push('Removed duplicate structural attributes')
  }

  // Unescaped & characters.
  const ampersandPattern =
    /&(?!(?:lt|gt|amp|quot|apos|#[0-9]+|#x[0-9a-fA-F]+);)/g
  if (ampersandPattern.test(fixed)) {
    fixed = fixed.replace(ampersandPattern, '&amp;')
    fixes.push('Escaped unescaped & characters')
  }

  // Malformed attribute quotes (name=&quot;value&quot;). Quoted values are
  // matched first and kept, so &quot; inside a rich-text label is left alone.
  let quotesFixed = false
  fixed = replaceInOpeningTags(fixed, (tag) =>
    tag.replace(
      /("[^"]*"|'[^']*')|(\s[a-zA-Z][a-zA-Z0-9_:-]*)=&quot;([^&]*?)&quot;/g,
      (match, quoted, name, value) => {
        if (quoted) return match
        quotesFixed = true
        return `${name}="${value}"`
      },
    ),
  )
  if (quotesFixed) {
    fixes.push('Fixed malformed attribute quotes')
  }

  // A compact cell written without the slash.
  const closed = closeSlashlessCells(fixed)
  if (closed !== fixed) {
    fixed = closed
    fixes.push('Closed compact cells written without the slash')
  }

  // Malformed closing tags.
  const malformedClosingTag = /<\/([a-zA-Z][a-zA-Z0-9]*)\s*\/>/g
  if (malformedClosingTag.test(fixed)) {
    fixed = fixed.replace(malformedClosingTag, '</$1>')
    fixes.push('Fixed malformed closing tags')
  }

  // Missing space between attributes (id="2"vertex="1"). Every quoted value
  // is consumed whole, so quotes always pair up within one attribute.
  let spaceAdded = false
  fixed = replaceInOpeningTags(fixed, (tag) =>
    tag.replace(
      /("[^"]*"|'[^']*')([a-zA-Z_:])?/g,
      (match, quoted, next) => {
        if (!next) return match
        spaceAdded = true
        return `${quoted} ${next}`
      },
    ),
  )
  if (spaceAdded) {
    fixes.push('Added missing space between attributes')
  }

  // Quotes around color values in a style.
  const quotedColorPattern = /;([a-zA-Z]*[Cc]olor)="#/
  if (quotedColorPattern.test(fixed)) {
    fixed = fixed.replace(/;([a-zA-Z]*[Cc]olor)="#/g, ';$1=#')
    fixes.push('Removed quotes around color values in style')
  }

  // Unescaped < and > in attribute values.
  const hasUnescapedLt = /=\s*"[^"]*<[^"]*"/.test(fixed)
  if (hasUnescapedLt) {
    fixed = fixed.replace(/=\s*"([^"]*)"/g, (_match, value) => {
      const escaped = value.replace(/</g, '&lt;').replace(/>/g, '&gt;')
      return `="${escaped}"`
    })
    fixes.push('Escaped <> characters in attribute values')
  }

  // Invalid comment syntax.
  fixed = fixed.replace(/<!--([\s\S]*?)-->/g, (match, content) => {
    if (/--/.test(content)) {
      let fixedContent = content
      while (/--/.test(fixedContent)) {
        fixedContent = fixedContent.replace(/--/g, '-')
      }
      fixes.push('Fixed invalid comment syntax')
      return `<!--${fixedContent}-->`
    }
    return match
  })

  // <Cell> tags written as <mxCell>.
  const hasCellTags = /<\/?Cell[\s>]/i.test(fixed)
  if (hasCellTags) {
    fixed = fixed.replace(/<Cell(\s)/gi, '<mxCell$1')
    fixed = fixed.replace(/<Cell>/gi, '<mxCell>')
    fixed = fixed.replace(/<\/Cell>/gi, '</mxCell>')
    fixes.push('Fixed <Cell> tags to <mxCell>')
  }

  // Closing tag typos and wrong tag case, e.g. <mxcell>. This runs before
  // the foreign tag removal, which would otherwise delete them.
  const beforeTypo = fixed
  fixed = fixed.replace(/<\/mxElement>/gi, '</mxCell>')
  if (fixed !== beforeTypo) {
    fixes.push('Fixed typo </mxElement> to </mxCell>')
  }
  for (const name of ['mxCell', 'mxGeometry', 'mxPoint', 'mxGraphModel']) {
    let changed = false
    fixed = fixed.replace(
      new RegExp(`<(/?)${name}(?=[\\s/>])`, 'gi'),
      (match, slash) => {
        const right = `<${slash}${name}`
        if (match !== right) changed = true
        return right
      },
    )
    if (changed) {
      fixes.push(`Fixed tag case of <${name}>`)
    }
  }

  // Tags draw.io does not know. Only the exact tag occurrences are removed
  // and quoted attribute values are skipped, so a stray <mxGraph/> never
  // takes <mxGraphModel> with it and <b> inside value="..." stays.
  const isInsideQuotes = createQuoteTracker(fixed)
  const foreignTagPattern = /<\/?([a-zA-Z][a-zA-Z0-9_]*)[^>]*>/g
  const foreignTags = new Set<string>()
  const foreignTagPositions: Array<{ start: number; end: number }> = []
  let foreignMatch
  while ((foreignMatch = foreignTagPattern.exec(fixed)) !== null) {
    const tagName = foreignMatch[1]
    if (VALID_DRAWIO_TAGS.has(tagName)) continue
    if (isInsideQuotes(foreignMatch.index)) continue
    foreignTags.add(tagName)
    foreignTagPositions.push({
      start: foreignMatch.index,
      end: foreignMatch.index + foreignMatch[0].length,
    })
  }
  if (foreignTagPositions.length > 0) {
    // From the end, so the earlier positions stay valid.
    for (const { start, end } of foreignTagPositions.reverse()) {
      fixed = fixed.slice(0, start) + fixed.slice(end)
    }
    fixes.push(`Removed foreign tags: ${Array.from(foreignTags).join(', ')}`)
  }

  // Unclosed tags. What a cell left open (its <mxGeometry>, the <Array> of
  // its waypoints) is closed right before the </mxGeometry> or </mxCell> that
  // follows: closed at the end of the document instead, that one cell would
  // fail the whole drawing.
  const tagStack: string[] = []
  const parsedTags = parseXmlTags(fixed)
  const closedInCell: { at: number; names: string[] }[] = []

  for (const { tagName, isClosing, isSelfClosing, startIndex } of parsedTags) {
    if (isClosing) {
      const lastIdx = tagStack.lastIndexOf(tagName)
      if (lastIdx === -1) continue
      if (lastIdx < tagStack.length - 1) {
        // Elements are still open that this closing tag does not match — a
        // cell the model forgot to close. They are closed here, before the
        // tag that does match: closed at the end of the document instead,
        // that one cell would fail the whole drawing.
        const stillOpen = tagStack.splice(lastIdx + 1).reverse()
        closedInCell.push({ at: startIndex, names: stillOpen })
      }
      tagStack.splice(lastIdx, 1)
    } else if (!isSelfClosing) {
      tagStack.push(tagName)
    }
  }
  // From the end, so the earlier positions stay valid.
  for (const { at, names } of closedInCell.reverse()) {
    const closingTags = names.map((name) => `</${name}>`).join('')
    fixed = fixed.slice(0, at) + closingTags + fixed.slice(at)
  }
  if (closedInCell.length > 0) {
    fixes.push(
      `Closed unclosed tag(s) inside their cell: ${closedInCell.flatMap(({ names }) => names).join(', ')}`,
    )
  }

  // Orphan <mxPoint>s (no "as" attribute, not inside <Array as="points">),
  // which draw.io refuses to load. This runs after the cells' open tags are
  // closed: the waypoints of an <Array> that lacked its closing tag are no
  // orphans by then.
  const orphanPoints = findOrphanMxPoints(fixed)
  if (orphanPoints.length > 0) {
    for (const { start, end } of orphanPoints.reverse()) {
      fixed = fixed.slice(0, start) + fixed.slice(end)
    }
    fixes.push(`Removed ${orphanPoints.length} orphan <mxPoint>(s)`)
  }

  if (tagStack.length > 0) {
    const tagsToClose: string[] = []
    for (const tagName of tagStack.reverse()) {
      const openCount =
        (fixed.match(new RegExp(`<${tagName}[\\s>]`, 'gi')) || []).length
      const closeCount =
        (fixed.match(new RegExp(`</${tagName}>`, 'gi')) || []).length
      if (openCount > closeCount) {
        tagsToClose.push(tagName)
      }
    }
    if (tagsToClose.length > 0) {
      const closingTags = tagsToClose.map((t) => `</${t}>`).join('\n')
      fixed = fixed.trimEnd() + '\n' + closingTags
      fixes.push(
        `Closed ${tagsToClose.length} unclosed tag(s): ${tagsToClose.join(', ')}`,
      )
    }
  }

  // Extra closing tags. Only draw.io tags outside quoted attribute values are
  // counted (value="<b>Title</b>" holds HTML, not elements).
  const tagCounts = new Map<
    string,
    { opens: number; closes: number; selfClosing: number }
  >()
  const fullTagPattern = /<(\/?[a-zA-Z][a-zA-Z0-9]*)[^>]*>/g
  const isInsideQuotesForCounts = createQuoteTracker(fixed)
  let tagCountMatch
  while ((tagCountMatch = fullTagPattern.exec(fixed)) !== null) {
    if (isInsideQuotesForCounts(tagCountMatch.index)) continue
    const fullMatch = tagCountMatch[0]
    const tagPart = tagCountMatch[1]
    const isClosing = tagPart.startsWith('/')
    const isSelfClosing = fullMatch.endsWith('/>')
    const tagName = isClosing ? tagPart.slice(1) : tagPart
    if (!VALID_DRAWIO_TAGS.has(tagName)) continue

    let counts = tagCounts.get(tagName)
    if (!counts) {
      counts = { opens: 0, closes: 0, selfClosing: 0 }
      tagCounts.set(tagName, counts)
    }
    if (isClosing) {
      counts.closes++
    } else if (isSelfClosing) {
      counts.selfClosing++
    } else {
      counts.opens++
    }
  }

  for (const [tagName, counts] of tagCounts) {
    const extraCloses = counts.closes - counts.opens
    if (extraCloses > 0) {
      let removed = 0
      const closeTagPattern = new RegExp(`</${tagName}>`, 'g')
      const matches = [...fixed.matchAll(closeTagPattern)]
      for (
        let i = matches.length - 1;
        i >= 0 && removed < extraCloses;
        i--
      ) {
        const match = matches[i]
        const idx = match.index ?? 0
        fixed = fixed.slice(0, idx) + fixed.slice(idx + match[0].length)
        removed++
      }
      if (removed > 0) {
        fixes.push(
          `Removed ${removed} extra </${tagName}> closing tag(s)`,
        )
      }
    }
  }

  // Trailing garbage after the last XML tag.
  const closingTagPattern = /<\/[a-zA-Z][a-zA-Z0-9]*>|\/>/g
  let lastValidTagEnd = -1
  let closingMatch
  while ((closingMatch = closingTagPattern.exec(fixed)) !== null) {
    lastValidTagEnd = closingMatch.index + closingMatch[0].length
  }
  if (lastValidTagEnd > 0 && lastValidTagEnd < fixed.length) {
    const trailing = fixed.slice(lastValidTagEnd).trim()
    if (trailing) {
      fixed = fixed.slice(0, lastValidTagEnd)
      fixes.push('Removed trailing garbage after last XML tag')
    }
  }

  // Nested mxCell by flattening.
  const lines = fixed.split('\n')
  let newLines: string[] = []
  let nestedFixed = 0
  let extraClosingToRemove = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const nextLine = lines[i + 1]

    if (
      nextLine &&
      /<mxCell\s/.test(line) &&
      /<mxCell\s/.test(nextLine) &&
      !line.includes('/>') &&
      !nextLine.includes('/>')
    ) {
      const id1 = line.match(/\bid\s*=\s*["']([^"']+)["']/)?.[1]
      const id2 = nextLine.match(/\bid\s*=\s*["']([^"']+)["']/)?.[1]

      if (id1 && id1 === id2) {
        nestedFixed++
        extraClosingToRemove++
        continue
      }
    }

    if (extraClosingToRemove > 0 && /^\s*<\/mxCell>\s*$/.test(line)) {
      extraClosingToRemove--
      continue
    }

    newLines.push(line)
  }

  if (nestedFixed > 0) {
    fixed = newLines.join('\n')
    fixes.push(`Flattened ${nestedFixed} duplicate-ID nested mxCell(s)`)
  }

  // True nested mxCell (different ids). This runs only when the nesting check
  // finds real nesting, because this line-based rewrite can break valid cells
  // written over several lines.
  const lines2 = checkNestedMxCells(fixed) ? fixed.split('\n') : []
  newLines = []
  let trueNestedFixed = 0
  let cellDepth = 0
  let pendingCloseRemoval = 0

  for (let i = 0; i < lines2.length; i++) {
    const line = lines2[i]
    const trimmed = line.trim()

    // A line holding a whole cell (<mxCell ...>...</mxCell>) opens nothing.
    const isOpenCell =
      /<mxCell\s/.test(trimmed) &&
      !trimmed.endsWith('/>') &&
      !trimmed.endsWith('</mxCell>')
    // A self-closing (compact) cell is the next sibling too.
    const isSelfClosingCell = /<mxCell\s/.test(trimmed) && trimmed.endsWith('/>')
    const isCloseCell = trimmed === '</mxCell>'
    // The last cell's closing tag may share its line with the wrapper's.
    const startsWithClose = !isCloseCell && trimmed.startsWith('</mxCell>')

    if (isOpenCell || isSelfClosingCell) {
      if (cellDepth > 0) {
        const indent = line.slice(0, line.length - line.trimStart().length)
        newLines.push(indent + '</mxCell>')
        trueNestedFixed++
        // The open cell's own </mxCell> is removed later, when there is one
        // before the next open cell; a cell that simply lacks its closing tag
        // has none to remove.
        const nextOpen = lines2.findIndex(
          (l, j) => j > i && /<mxCell\s/.test(l.trim()) && !l.trim().endsWith('/>'),
        )
        const nextClose = lines2.findIndex(
          (l, j) => j > i && l.trim().startsWith('</mxCell>'),
        )
        if (
          isOpenCell ||
          (nextClose !== -1 && (nextOpen === -1 || nextClose < nextOpen))
        ) {
          pendingCloseRemoval++
        }
      }
      cellDepth = isOpenCell ? 1 : 0
      newLines.push(line)
    } else if (isCloseCell) {
      if (pendingCloseRemoval > 0) {
        pendingCloseRemoval--
      } else {
        cellDepth = Math.max(0, cellDepth - 1)
        newLines.push(line)
      }
    } else if (startsWithClose && pendingCloseRemoval > 0) {
      pendingCloseRemoval--
      newLines.push(line.replace('</mxCell>', ''))
    } else {
      newLines.push(line)
    }
  }

  if (trueNestedFixed > 0) {
    fixed = newLines.join('\n')
    fixes.push(`Fixed ${trueNestedFixed} true nested mxCell(s)`)
  }

  // Duplicate ids get a suffix. Skipped for multi-page <mxfile> documents:
  // cell ids "0" and "1" repeat across pages legitimately (every page has
  // its own <root> with id="0"/"1" sentinel cells), and renaming them would
  // break draw.io's parent references.
  if (!/<mxfile[\s>]/i.test(fixed)) {
    // The first cell keeps the id; each later one gets a suffix.
    const seenIds = new Map<string, number>()
    const renamed: string[] = []
    fixed = rewriteIds(fixed, (_tagName, id) => {
      if (!id) return undefined
      const count = seenIds.get(id) || 0
      seenIds.set(id, count + 1)
      if (count === 0) return undefined
      renamed.push(`${id} to ${id}_dup${count}`)
      return `${id}_dup${count}`
    })
    if (renamed.length > 0) {
      fixes.push(
        `Renamed duplicate ids (the first cell keeps its id; edges still name it): ${renamed.join(', ')}`,
      )
    }
  }

  // Empty id attributes.
  let emptyIdCount = 0
  fixed = rewriteIds(fixed, (tagName, id) => {
    if (tagName !== 'mxCell' || id.trim()) return undefined
    emptyIdCount++
    return `cell_${emptyIdCount}`
  })
  if (emptyIdCount > 0) {
    fixes.push(`Generated ${emptyIdCount} missing ID(s)`)
  }

  return { fixed, fixes }
}

// ============================================================================
// Combined validation and repair
// ============================================================================

export interface DrawioValidationResult {
  valid: boolean
  error: string | null
  /** The repaired XML, when a repair was made. */
  fixed: string | null
  /** What the repair changed, for the log. */
  fixes: string[]
}

/**
 * Validates the XML and repairs it when that is enough.
 *
 * The repair runs before the model is asked to do anything: most of what
 * goes wrong in draw.io XML is mechanical, and fixing it locally costs
 * nothing. Only what the repair cannot settle is left to the model.
 */
export function validateAndFixDrawioXml(
  xml: string,
  opts: DrawioXmlOptions = {},
): DrawioValidationResult {
  let error = validateDrawioXml(xml, opts)

  if (!error) {
    return { valid: true, error: null, fixed: null, fixes: [] }
  }

  const { fixed, fixes } = autoFixDrawioXml(xml)

  error = validateDrawioXml(fixed, opts)

  if (!error) {
    return { valid: true, error: null, fixed, fixes }
  }

  return {
    valid: false,
    error,
    fixed: fixes.length > 0 ? fixed : null,
    fixes,
  }
}
