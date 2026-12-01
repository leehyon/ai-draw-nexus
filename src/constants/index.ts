import {
  Home,
  User,
  GitBranch,
  Network,
  Workflow,
  Database,
  FolderOpen,
  BookOpen,
  CassetteTape
} from 'lucide-react'
import type { EngineType } from '@/types'
import type { MessagePath } from '../i18n/types.ts'

export * from './providers.ts'

import {
  ANIMATED_DIAGRAM,
  CAT_DIAGRAM,
  FLOWCHART_DIAGRAM,
  PAPER_DIAGRAM,
} from './exampleDiagrams.ts'

/**
 * The engines, in the order they are listed.
 *
 * The order is the name's own: the list is read, so it reads in order.
 */
export const ENGINES: { value: EngineType; label: string }[] = [
  { value: 'drawio', label: 'Draw.io' },
  { value: 'excalidraw', label: 'Excalidraw' },
  { value: 'mermaid', label: 'Mermaid' },
  { value: 'plantuml', label: 'PlantUML' },
]

/**
 * The engine a new diagram is drawn with when nothing says otherwise.
 */
export const DEFAULT_ENGINE: EngineType = 'drawio'

export const NAV_ITEMS: { icon: typeof Home; labelKey: MessagePath; path: string }[] = [
  { icon: Home, labelKey: 'nav.home', path: '/' },
  { icon: FolderOpen, labelKey: 'nav.projects', path: '/projects' },
  { icon: User, labelKey: 'nav.profile', path: '/profile' },
]

/**
 * The start cases of the homepage.
 *
 * Each one is a way to start: a picture of what it draws, a prompt that is
 * put in the box, and — for the cases that need one — a file that is
 * attached with it. The pictures come with the project; see
 * THIRD_PARTY_NOTICES.md.
 *
 * The words are keys, not text: a case is read in the language that is
 * spoken. The drawing behind it is the same in every language.
 */
export interface ExampleCase {
  /** A short name, used as the key of the tile. */
  key: string
  /** The name of the case. */
  labelKey: MessagePath
  /** What the case does. Shown as the tooltip of the tile. */
  descriptionKey: MessagePath
  /** The picture of what it draws. */
  image: string
  /** The prompt that is put in the box. */
  promptKey: MessagePath
  /** The engine it draws with. */
  engine: EngineType
  /** The file that is attached with the prompt. */
  file?: { path: string; name: string; type: string }
  /**
   * The drawing the case comes with.
   *
   * It is opened as it is: no model is asked and no request is made. The
   * picture on the tile and the drawing behind it are the same thing.
   */
  saved?: string
}

export const EXAMPLE_CASES: ExampleCase[] = [
  {
    key: 'paper',
    labelKey: 'example.paper.label',
    descriptionKey: 'example.paper.description',
    image: '/examples/paper-cot.svg',
    promptKey: 'example.paper.prompt',
    engine: 'drawio',
    saved: PAPER_DIAGRAM,
    file: {
      path: '/examples/chain-of-thought.txt',
      name: 'chain-of-thought.txt',
      type: 'text/plain',
    },
  },
  {
    key: 'animated',
    labelKey: 'example.animated.label',
    descriptionKey: 'example.animated.description',
    image: '/examples/transformer.svg',
    promptKey: 'example.animated.prompt',
    engine: 'drawio',
    saved: ANIMATED_DIAGRAM,
  },
  {
    key: 'flowchart',
    labelKey: 'example.flowchart.label',
    descriptionKey: 'example.flowchart.description',
    image: '/examples/example.png',
    promptKey: 'example.flowchart.prompt',
    engine: 'mermaid',
    saved: FLOWCHART_DIAGRAM,
    file: {
      path: '/examples/example.png',
      name: 'example.png',
      type: 'image/png',
    },
  },
  {
    key: 'cat',
    labelKey: 'example.cat.label',
    descriptionKey: 'example.cat.description',
    image: '/examples/cat.svg',
    promptKey: 'example.cat.prompt',
    engine: 'excalidraw',
    saved: CAT_DIAGRAM,
  },
]
