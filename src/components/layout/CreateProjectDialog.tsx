import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui'
import { ENGINES, DEFAULT_ENGINE } from '@/constants'
import { ProjectRepository } from '@/services/projectRepository'
import type { EngineType } from '@/types'

/**
 * Tips shown under the engine picker. Keyed by engine type, but only the
 * engines listed in ENGINES are selectable, so entries may be missing.
 */
const ENGINE_TIPS: Partial<Record<EngineType, { title: string; features: string[] }>> = {
  mermaid: {
    title: 'Mermaid',
    features: [
      '基于文本的图表生成，使用简洁的语法，适合快速绘制结构化图表',
      '支持流程图、时序图、甘特图、ER 图等多种图表，可直接嵌入 Markdown',
    ],
  },
  excalidraw: {
    title: 'Excalidraw',
    features: [
      '风格精美的手绘风格的白板工具，界面简洁直观',
      '自由绘制，支持形状、箭头、文本等元素',
    ],
  },
  plantuml: {
    title: 'PlantUML',
    features: [
      '基于代码的专业图表语言，适合生成时序图、类图、组件图等',
      '便于版本控制、模板化和自动化生成，适合工程化场景',
    ],
  },
}

interface CreateProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateProjectDialog({ open, onOpenChange }: CreateProjectDialogProps) {
  const navigate = useNavigate()
  const [title, setTitle] = useState('未命名')
  const [engine, setEngine] = useState<EngineType>(DEFAULT_ENGINE)
  const [isCreating, setIsCreating] = useState(false)

  const handleCreate = async () => {
    if (!title.trim()) return

    setIsCreating(true)
    try {
      const project = await ProjectRepository.create({
        title: title.trim(),
        engineType: engine,
      })
      onOpenChange(false)
      setTitle('未命名')
      navigate(`/editor/${project.id}`)
    } catch (error) {
      console.error('Failed to create project:', error)
    } finally {
      setIsCreating(false)
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setTitle('未命名')
      setEngine(DEFAULT_ENGINE)
    }
    onOpenChange(newOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>新建项目</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <label className="mb-2 block text-sm font-medium">项目名称</label>
            <Input
              placeholder="请输入项目名称"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium">引擎</label>
            <div className="flex gap-2">
              {ENGINES.map((e) => (
                <button
                  key={e.value}
                  onClick={() => setEngine(e.value)}
                  className={`flex-1 rounded-xl border p-3 text-sm transition-colors ${
                    engine === e.value
                      ? 'border-accent bg-accent-light text-primary'
                      : 'border-border bg-surface text-primary hover:border-accent'
                  }`}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>
          {/* Tips 区域 */}
          {ENGINE_TIPS[engine] && (
          <div className="rounded-xl bg-muted/50 p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
              <span>💡</span>
              <span>{ENGINE_TIPS[engine]!.title} 特点</span>
            </div>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {ENGINE_TIPS[engine]!.features.map((feature, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="mt-0.5 text-primary">•</span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-full"
          >
            取消
          </Button>
          <Button
            onClick={handleCreate}
            disabled={isCreating}
            className="rounded-full bg-accent text-white hover:bg-accent-dark"
          >
            {isCreating ? '创建中...' : '创建'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
