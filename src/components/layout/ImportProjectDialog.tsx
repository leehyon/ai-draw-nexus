import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, FileText } from 'lucide-react'
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui'
import { ENGINES, DEFAULT_ENGINE } from '@/constants'
import { ProjectRepository } from '@/services/projectRepository'
import { VersionRepository } from '@/services/versionRepository'
import type { EngineType } from '@/types'
import { useTranslation } from '@/i18n'

interface ImportProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type ImportMode = 'file' | 'text'

export function ImportProjectDialog({ open, onOpenChange }: ImportProjectDialogProps) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState(t('common.untitled'))
  const [engine, setEngine] = useState<EngineType>(DEFAULT_ENGINE)
  const [importMode, setImportMode] = useState<ImportMode>('file')
  const [textContent, setTextContent] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isImporting, setIsImporting] = useState(false)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      // 使用文件名作为项目名称（去掉扩展名）
      const fileName = file.name.replace(/\.[^/.]+$/, '')
      if (fileName) {
        setTitle(fileName)
      }
    }
  }

  const handleImport = async () => {
    if (!title.trim()) return

    let content = ''

    if (importMode === 'file') {
      if (!selectedFile) return
      content = await selectedFile.text()
    } else {
      if (!textContent.trim()) return
      content = textContent.trim()
    }

    setIsImporting(true)
    try {
      // 创建项目
      const project = await ProjectRepository.create({
        title: title.trim(),
        engineType: engine,
      })

      // 创建初始版本
      await VersionRepository.create({
        projectId: project.id,
        content,
        changeSummary: t('version.summary.import'),
      })

      onOpenChange(false)
      resetForm()
      navigate(`/editor/${project.id}`)
    } catch (error) {
      console.error('Failed to import project:', error)
    } finally {
      setIsImporting(false)
    }
  }

  const resetForm = () => {
    setTitle(t('common.untitled'))
    setEngine(DEFAULT_ENGINE)
    setImportMode('file')
    setTextContent('')
    setSelectedFile(null)
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      resetForm()
    }
    onOpenChange(newOpen)
  }

  const isSubmitDisabled = () => {
    if (!title.trim()) return true
    if (importMode === 'file' && !selectedFile) return true
    if (importMode === 'text' && !textContent.trim()) return true
    return isImporting
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>{t('importDialog.title')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* 项目名称 */}
          <div>
            <label className="mb-2 block text-sm font-medium">{t('project.nameLabel')}</label>
            <Input
              placeholder={t('project.namePlaceholder')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl"
            />
          </div>

          {/* 引擎选择 */}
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
            <p className="mt-2 text-xs text-muted">
              {t('importDialog.engineHint')}
            </p>
          </div>

          {/* 导入方式 Tab */}
          <div>
            <label className="mb-2 block text-sm font-medium">{t('importDialog.contentLabel')}</label>
            <div className="flex border-b border-border">
              <button
                onClick={() => setImportMode('file')}
                className={`flex items-center gap-2 px-4 py-2 text-sm transition-colors ${
                  importMode === 'file'
                    ? 'border-b-2 border-accent text-primary'
                    : 'text-muted hover:text-primary'
                }`}
              >
                <Upload className="h-4 w-4" />
                {t('importDialog.fileTab')}
              </button>
              <button
                onClick={() => setImportMode('text')}
                className={`flex items-center gap-2 px-4 py-2 text-sm transition-colors ${
                  importMode === 'text'
                    ? 'border-b-2 border-accent text-primary'
                    : 'text-muted hover:text-primary'
                }`}
              >
                <FileText className="h-4 w-4" />
                {t('importDialog.textTab')}
              </button>
            </div>

            {/* 文件上传区域 */}
            {importMode === 'file' && (
              <div className="mt-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileChange}
                  className="hidden"
                  accept=".mmd,.mermaid,.excalidraw,.xml,.json,.txt"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-surface p-6 transition-colors hover:border-accent"
                >
                  <Upload className="mb-2 h-8 w-8 text-muted" />
                  {selectedFile ? (
                    <span className="text-sm text-primary">{selectedFile.name}</span>
                  ) : (
                    <>
                      <span className="text-sm text-muted">{t('importDialog.chooseFile')}</span>
                      <span className="mt-1 text-xs text-muted">
                        {t('importDialog.formats')}
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* 文本输入区域 */}
            {importMode === 'text' && (
              <div className="mt-3">
                <textarea
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  placeholder={t('importDialog.textPlaceholder')}
                  className="h-32 w-full resize-none rounded-xl border border-border bg-surface p-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
            )}
          </div>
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
            onClick={handleImport}
            disabled={isSubmitDisabled()}
            className="rounded-full bg-accent text-white hover:bg-accent-dark"
          >
            {isImporting ? t('common.importing') : t('common.import')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
