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
import { useTranslation } from '@/i18n'
import type { MessagePath } from '@/i18n/types.ts'

/**
 * Tips shown under the engine picker. Keyed by engine type, but only the
 * engines listed in ENGINES are selectable, so entries may be missing.
 */
const ENGINE_TIPS: Partial<Record<EngineType, { title: string; features: MessagePath[] }>> = {
  mermaid: {
    title: 'Mermaid',
    features: ['createDialog.tips.mermaid1', 'createDialog.tips.mermaid2'],
  },
  excalidraw: {
    title: 'Excalidraw',
    features: ['createDialog.tips.excalidraw1', 'createDialog.tips.excalidraw2'],
  },
  plantuml: {
    title: 'PlantUML',
    features: ['createDialog.tips.plantuml1', 'createDialog.tips.plantuml2'],
  },
}

interface CreateProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateProjectDialog({ open, onOpenChange }: CreateProjectDialogProps) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [title, setTitle] = useState(t('common.untitled'))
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
      setTitle(t('common.untitled'))
      navigate(`/editor/${project.id}`)
    } catch (error) {
      console.error('Failed to create project:', error)
    } finally {
      setIsCreating(false)
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setTitle(t('common.untitled'))
      setEngine(DEFAULT_ENGINE)
    }
    onOpenChange(newOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>{t('createDialog.title')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <label className="mb-2 block text-sm font-medium">{t('project.nameLabel')}</label>
            <Input
              placeholder={t('project.namePlaceholder')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium">{t('project.engineLabel')}</label>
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
              <span>{t('createDialog.features', { engine: ENGINE_TIPS[engine]!.title })}</span>
            </div>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {ENGINE_TIPS[engine]!.features.map((feature, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="mt-0.5 text-primary">•</span>
                  <span>{t(feature)}</span>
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
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleCreate}
            disabled={isCreating}
            className="rounded-full bg-accent text-white hover:bg-accent-dark"
          >
            {isCreating ? t('common.creating') : t('common.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
