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

export const NAV_ITEMS = [
  { icon: Home, label: '首页', path: '/' },
  { icon: FolderOpen, label: '项目管理', path: '/projects' },
  { icon: User, label: '用户信息', path: '/profile' },
]

/**
 * The start cases of the homepage.
 *
 * Each one is a way to start: a picture of what it draws, a prompt that is
 * put in the box, and — for the cases that need one — a file that is
 * attached with it. The pictures come with the project; see
 * THIRD_PARTY_NOTICES.md.
 */
export interface ExampleCase {
  /** A short name, used as the key of the tile. */
  key: string
  /** The name of the case. */
  label: string
  /** What the case does. Shown as the tooltip of the tile. */
  description: string
  /** The picture of what it draws. */
  image: string
  /** The prompt that is put in the box. */
  prompt: string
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
    label: '论文转图表',
    description: '上传 .pdf, .txt, .md, .json, .csv, .py, .js, .ts 等文件',
    image: '/examples/paper-cot.svg',
    prompt: '把这篇论文的内容整理成一张图',
    engine: 'mermaid',
    saved: PAPER_DIAGRAM,
    file: {
      path: '/examples/chain-of-thought.txt',
      name: 'chain-of-thought.txt',
      type: 'text/plain',
    },
  },
  {
    key: 'animated',
    label: '动画图表',
    description: '绘制带有动画连接器的 Transformer 架构',
    image: '/examples/transformer.svg',
    prompt: '画一张 Transformer 架构图，用动画连接器表示注意力权重',
    engine: 'drawio',
    saved: ANIMATED_DIAGRAM,
  },
  {
    key: 'flowchart',
    label: '复刻流程图',
    description: '上传并复制现有流程图',
    image: '/examples/example.png',
    prompt: '复刻这张流程图',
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
    label: '创意绘画',
    description: '绘制有趣且富有创意的内容',
    image: '/examples/cat.svg',
    prompt: '画一只猫',
    engine: 'excalidraw',
    saved: CAT_DIAGRAM,
  },
]
