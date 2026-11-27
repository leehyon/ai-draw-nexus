/**
 * Test for the attachments that travel with a message.
 *
 * Two things are checked: the text the documents and web pages add to the
 * user's message, and the pictures the server refuses when they are not the
 * format they say they are.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { buildAttachmentText } from '../src/lib/promptBuilder.ts'
import { validateImageParts, imageTypeOf, dataUrlHead } from '../functions/api/_shared/attachments.ts'
import type { Attachment } from '../src/types/index.ts'

/** A one pixel PNG, as a data URL. */
const PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

/** A one pixel GIF, as a data URL. */
const GIF_DATA_URL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

/**
 * The same picture, sent as a PNG: the bytes are a GIF, the name says PNG.
 */
const GIF_AS_PNG_DATA_URL = GIF_DATA_URL.replace('image/gif', 'image/png')

test('a PDF is marked as a PDF in the message', () => {
  const attachments: Attachment[] = [
    {
      type: 'document',
      content: 'The text of the paper.',
      fileName: 'paper.pdf',
      kind: 'pdf',
    },
  ]

  const text = buildAttachmentText(attachments)

  assert.match(text, /\[PDF: paper\.pdf\]/)
  assert.match(text, /The text of the paper\./)
})

test('any other document is marked as a file', () => {
  const attachments: Attachment[] = [
    {
      type: 'document',
      content: 'login, logout',
      fileName: 'notes.md',
      kind: 'text',
    },
  ]

  const text = buildAttachmentText(attachments)

  assert.match(text, /\[File: notes\.md\]/)
  assert.doesNotMatch(text, /\[PDF:/)
})

test('a web page is marked with its address and its title', () => {
  const attachments: Attachment[] = [
    {
      type: 'url',
      content: '# The article',
      url: 'https://example.com/post',
      title: 'The article',
    },
  ]

  const text = buildAttachmentText(attachments)

  assert.match(text, /\[URL: https:\/\/example\.com\/post\]/)
  assert.match(text, /Title: The article/)
  assert.match(text, /# The article/)
})

test('a picture adds no text of its own', () => {
  const attachments: Attachment[] = [
    {
      type: 'image',
      dataUrl: PNG_DATA_URL,
      fileName: 'shot.png',
    },
  ]

  assert.equal(buildAttachmentText(attachments), '')
})

test('no attachments mean no text', () => {
  assert.equal(buildAttachmentText([]), '')
  assert.equal(buildAttachmentText(undefined), '')
})

test('the attachments follow each other in the order they were added', () => {
  const attachments: Attachment[] = [
    { type: 'document', content: 'first', fileName: 'a.txt', kind: 'text' },
    { type: 'document', content: 'second', fileName: 'b.txt', kind: 'text' },
  ]

  const text = buildAttachmentText(attachments)

  assert.ok(text.indexOf('first') < text.indexOf('second'))
})

test('a picture that is what it says it is is accepted', () => {
  const result = validateImageParts([
    {
      role: 'user',
      content: [
        { type: 'text', text: 'draw this' },
        { type: 'image_url', image_url: { url: PNG_DATA_URL } },
      ],
    },
  ])

  assert.equal(result.valid, true)
})

test('a picture that is not the format it says it is is refused', () => {
  // A GIF sent as a PNG: the provider would refuse it, with an error that
  // does not say the picture is the problem.
  const result = validateImageParts([
    {
      role: 'user',
      content: [{ type: 'image_url', image_url: { url: GIF_AS_PNG_DATA_URL } }],
    },
  ])

  assert.equal(result.valid, false)
  assert.match(result.error ?? '', /PNG/)
})

test('a picture that is not inline is refused', () => {
  const result = validateImageParts([
    {
      role: 'user',
      content: [
        { type: 'image_url', image_url: { url: 'https://example.com/pic.png' } },
      ],
    },
  ])

  assert.equal(result.valid, false)
})

test('every message is checked, not only the newest one', () => {
  const result = validateImageParts([
    {
      role: 'user',
      content: [{ type: 'image_url', image_url: { url: GIF_AS_PNG_DATA_URL } }],
    },
    { role: 'assistant', content: 'a picture of a diagram' },
  ])

  assert.equal(result.valid, false)
})

test('a message without pictures is fine', () => {
  const result = validateImageParts([
    { role: 'user', content: 'draw a flowchart' },
  ])

  assert.equal(result.valid, true)
})

test('the format of a picture is read from its bytes', () => {
  assert.equal(imageTypeOf('\x89PNG\r\n'), 'image/png')
  assert.equal(imageTypeOf('\xff\xd8\xff\xe0'), 'image/jpeg')
  assert.equal(imageTypeOf('GIF89a'), 'image/gif')
  assert.equal(imageTypeOf('RIFF....WEBP'), 'image/webp')
  assert.equal(imageTypeOf('not an image'), undefined)
})

test('the first bytes of a data URL are read', () => {
  assert.equal(dataUrlHead(PNG_DATA_URL).slice(0, 4), '\x89PNG')
})
