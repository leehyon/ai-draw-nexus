import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Paperclip, ChevronDown, Send, Link, X, MoveRight, History, FileUp, Pencil } from 'lucide-react'
import {
  Button,
  Loading,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui'
import { AppSidebar, AppHeader, CreateProjectDialog } from '@/components/layout'
import { ENGINES, DEFAULT_ENGINE, EXAMPLE_CASES, type ExampleCase } from '@/constants'
import { formatDate } from '@/lib/utils'
import type { EngineType, Project, UrlAttachment, Attachment } from '@/types'
import { ProjectRepository } from '@/services/projectRepository'
import { VersionRepository } from '@/services/versionRepository'
import { normalizeDrawioXml } from '@/lib/drawio/compactCells.ts'
import { appUrl } from '@/lib/basePath'
import { findExampleCase, canOpenDrawingAsItIs } from '@/lib/exampleCase'
import { useChatStore } from '@/stores/chatStore'
import { aiService } from '@/services/aiService'
import { useToast } from '@/hooks/useToast'
import { useTranslation } from '@/i18n'
import {
  fileToAttachment,
  validateImageFile,
  validateDocumentFile,
  MAX_ATTACHMENTS,
  SUPPORTED_IMAGE_TYPES,
  SUPPORTED_ATTACHMENT_ACCEPT,
} from '@/lib/fileUtils'

/**
 * The three ways to start that are not one of the examples: the diagrams
 * that were made before, a file from the machine, an empty canvas.
 *
 * The last two draw with the engine that is chosen in the input box, so the
 * choice made there carries over.
 */
const START_TILE_CLASS =
  'flex h-11 min-w-[152px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-surface px-3 transition-all hover:border-accent hover:shadow-md disabled:opacity-50'

export function HomePage() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [prompt, setPrompt] = useState('')
  const [selectedEngine, setSelectedEngine] = useState<EngineType>(DEFAULT_ENGINE)
  const [isLoading, setIsLoading] = useState(false)
  const [recentProjects, setRecentProjects] = useState<Project[]>([])
  const [showEngineDropdown, setShowEngineDropdown] = useState(false)
  const [attachments, setAttachments] = useState<File[]>([])
  const [urlAttachments, setUrlAttachments] = useState<UrlAttachment[]>([])
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [urlInputValue, setUrlInputValue] = useState('')
  const [isParsingUrl, setIsParsingUrl] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const openFileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const setInitialPrompt = useChatStore((state) => state.setInitialPrompt)
  const { error: showError } = useToast()

  // 新建项目弹窗状态（侧边栏的"新建项目"按钮）
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)

  useEffect(() => {
    loadRecentProjects()
  }, [])

  // 点击外部关闭引擎选择下拉框
  useEffect(() => {
    const handleClickOutside = () => setShowEngineDropdown(false)
    if (showEngineDropdown) {
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [showEngineDropdown])

  const loadRecentProjects = async () => {
    try {
      const projects = await ProjectRepository.getAll()
      setRecentProjects(projects.slice(0, 5))
    } catch (error) {
      console.error('Failed to load projects:', error)
    }
  }

  /**
   * The case the box holds, if it is one of the cases.
   *
   * The rules are in lib/exampleCase: the box has to say what the case
   * says. Whether the drawing that comes with it can be opened as it is
   * is a separate question — that depends on the engine.
   */
  const findCase = (): ExampleCase | undefined =>
    findExampleCase(
      EXAMPLE_CASES,
      {
        prompt,
        attachmentNames: attachments.map((file) => file.name),
      },
      t,
    )

  const handleQuickStart = async () => {
    if (!prompt.trim()) return

    setIsLoading(true)
    try {
      // A case comes with its drawing, so the drawing is opened as it is:
      // no model is asked and no request is made. The drawing is written in
      // the language of its engine, so it is opened only when that engine
      // is the one that is picked — a reader who switched the engine wants
      // the picture drawn again, and that is a request for the model.
      const example = findCase()

      const project = await ProjectRepository.create({
        title: example ? t(example.labelKey) : `Untitled-${Date.now()}`,
        engineType: selectedEngine,
      })

      if (example && canOpenDrawingAsItIs(example, selectedEngine)) {
        await VersionRepository.create({
          projectId: project.id,
          content:
            example.engine === 'drawio'
              ? normalizeDrawioXml(example.saved)
              : example.saved,
          changeSummary: t('version.summary.example'),
        })
        navigate(`/editor/${project.id}`)
        return
      }

      // 转换文件附件为 Attachment 类型
      const convertedAttachments: Attachment[] = []

      for (const file of attachments) {
        try {
          convertedAttachments.push(await fileToAttachment(file))
        } catch (error) {
          // 一个文件读不了不应该拖垮整次提交：跳过它，其余照常发送。
          showError(
            error instanceof Error ? error.message : t('file.cannotRead', { name: file.name })
          )
        }
      }

      // 添加 URL 附件
      convertedAttachments.push(...urlAttachments)

      // 传递 prompt 和附件
      const allAttachments = convertedAttachments.length > 0 ? convertedAttachments : null
      setInitialPrompt(prompt.trim(), allAttachments)
      navigate(`/editor/${project.id}`)
    } catch (error) {
      console.error('Failed to create project:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleQuickStart()
    }
  }

  // 处理剪贴板粘贴
  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items
    if (!items) return

    const filesToProcess: File[] = []

    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile()
        if (file) {
          filesToProcess.push(file)
        }
      }
    }

    if (filesToProcess.length === 0) return

    e.preventDefault()

    for (const file of filesToProcess) {
      // 处理图片
      if (SUPPORTED_IMAGE_TYPES.includes(file.type)) {
        const validation = validateImageFile(file)
        if (!validation.valid) {
          showError(validation.error!)
          continue
        }
        // 为粘贴的图片生成文件名
        const fileName = file.name || `pasted-image-${Date.now()}.png`
        const newFile = new File([file], fileName, { type: file.type })
        addFile(newFile)
      }
      // 处理文档
      else {
        const validation = validateDocumentFile(file)
        if (!validation.valid) {
          showError(validation.error!)
          continue
        }
        addFile(file)
      }
    }
  }

  /**
   * Adds a file to the list, as long as there is room for it.
   */
  const addFile = (file: File) => {
    if (attachments.length >= MAX_ATTACHMENTS) {
      showError(t('file.maxAttachments', { count: MAX_ATTACHMENTS }))
      return
    }
    setAttachments(prev => [...prev, file])
  }

  /**
   * Opens a file from the machine as a project, with the engine that is
   * chosen in the input box.
   */
  const handleOpenLocalFile = async (file: File) => {
    try {
      const content = await file.text()
      const title = file.name.replace(/\.[^/.]+$/, '') || t('common.untitled')
      const project = await ProjectRepository.create({
        title,
        engineType: selectedEngine,
      })
      await VersionRepository.create({
        projectId: project.id,
        content,
        changeSummary: t('version.summary.import'),
      })
      navigate(`/editor/${project.id}`)
    } catch (error) {
      console.error('Failed to open file:', error)
      showError(t('file.cannotOpen'))
    }
  }

  /**
   * A new project with an empty canvas.
   *
   * The canvas is empty, so it has to be an engine that can show one:
   * Mermaid and PlantUML draw code, and there is nothing to draw yet.
   */
  const handleBlankCanvas = async () => {
    try {
      const project = await ProjectRepository.create({
        title: `Untitled-${Date.now()}`,
        engineType: 'excalidraw',
      })
      navigate(`/editor/${project.id}`)
    } catch (error) {
      console.error('Failed to create project:', error)
    }
  }

  /**
   * Picks one of the start cases: the prompt goes into the box, the engine is
   * chosen, and the file of the case is attached.
   */
  const handleExample = async (example: ExampleCase) => {
    setSelectedEngine(example.engine)
    setPrompt(t(example.promptKey))

    if (!example.file) {
      setAttachments([])
      return
    }

    try {
      const response = await fetch(appUrl(example.file.path, import.meta.env.BASE_URL))
      if (!response.ok) {
        throw new Error(t('file.exampleLoadFailedNamed', { name: example.file.name }))
      }
      const blob = await response.blob()
      const file = new File([blob], example.file.name, {
        type: example.file.type,
      })

      // The file of the case replaces the files that were there: they belong
      // to another request.
      setAttachments([file])
    } catch (error) {
      showError(error instanceof Error ? error.message : t('file.exampleLoadFailed'))
      console.error(error)
    }

    textareaRef.current?.focus()
  }

  const handleAttachmentClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])

    // The same checks the editor's panel makes: what the parser can read,
    // and how big it may be. A file that is refused here is refused with a
    // reason, instead of turning into a request the server cannot take.
    const accepted: File[] = []
    for (const file of files) {
      const check = SUPPORTED_IMAGE_TYPES.includes(file.type)
        ? validateImageFile(file)
        : validateDocumentFile(file)
      if (!check.valid) {
        showError(check.error || t('file.unsupportedFile', { name: file.name }))
        continue
      }
      accepted.push(file)
    }

    const room = MAX_ATTACHMENTS - attachments.length
    if (accepted.length > room) {
      showError(t('file.maxAttachmentsOverflow', { count: MAX_ATTACHMENTS }))
    }

    if (room > 0 && accepted.length > 0) {
      setAttachments(prev => [...prev, ...accepted.slice(0, room)])
    }

    // 清空 input，以便再次选择同一文件时仍能触发 change
    e.target.value = ''
  }

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index))
  }

  const removeUrlAttachment = (index: number) => {
    setUrlAttachments(prev => prev.filter((_, i) => i !== index))
  }

  const handleUrlSubmit = async () => {
    const url = urlInputValue.trim()
    if (!url) return

    setIsParsingUrl(true)
    try {
      const result = await aiService.parseUrl(url)
      if (result.data) {
        const urlAttachment: UrlAttachment = {
          type: 'url',
          content: result.data.content,
          url: result.data.url,
          title: result.data.title,
        }
        setUrlAttachments(prev => [...prev, urlAttachment])
        setUrlInputValue('')
        setShowUrlInput(false)
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : t('chat.linkFailed'))
      console.error(err)
    } finally {
      setIsParsingUrl(false)
    }
  }

  /** What each engine is good at, in one line. */
  const engineDescriptions: Record<EngineType, string> = {
    mermaid: t('engine.mermaidDesc'),
    plantuml: t('engine.plantumlDesc'),
    excalidraw: t('engine.excalidrawDesc'),
    drawio: t('engine.drawioDesc'),
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Floating Sidebar Navigation */}
      <AppSidebar onCreateProject={() => setIsCreateDialogOpen(true)} />

      {/* Main Content */}
      <main className="flex flex-1 flex-col pl-20">
        {/* Header */}
        <AppHeader />

        {/* Hero Section */}
        <div className="flex flex-1 flex-col items-center px-8 pt-12">
          {/* Promotional Banner */}
          {/* <div className="mb-8 flex items-center gap-2 rounded-full bg-accent-light px-4 py-2">
            <span className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-surface">
              NEW
            </span>
            <span className="text-sm text-primary">
              立即升级，享受365天无限制使用！
            </span>
            <span className="cursor-pointer text-sm font-medium text-accent">
              立即升级 →
            </span>
          </div> */}

          {/* Logo & Slogan */}
          <div className="mb-8 flex flex-col items-center">
            <div className="mb-4 flex items-center gap-3">
              {/* <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent">
                <Sparkles className="h-6 w-6 text-surface" />
              </div> */}
              <h1 className="text-3xl font-medium tracking-tight text-primary">
                Sketchforge Next Generation
              </h1>
            </div>
            <p className="text-muted">{t('home.slogan')}</p>
          </div>

          {/* Chat Input Box */}
          <div className="mb-6 w-full max-w-2xl">
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm transition-shadow focus-within:shadow-md">
              {/* 附件预览区域 */}
              {(attachments.length > 0 || urlAttachments.length > 0) && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {attachments.map((file, index) => (
                    <div
                      key={`file-${index}`}
                      className="flex items-center gap-2 rounded-lg bg-background px-3 py-1.5 text-sm"
                    >
                      <Paperclip className="h-3 w-3 text-muted" />
                      <span className="max-w-[150px] truncate text-primary">
                        {file.name}
                      </span>
                      <button
                        onClick={() => removeAttachment(index)}
                        className="text-muted hover:text-primary"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {urlAttachments.map((urlAtt, index) => (
                    <div
                      key={`url-${index}`}
                      className="flex items-center gap-2 rounded-lg bg-background px-3 py-1.5 text-sm"
                    >
                      <Link className="h-3 w-3 text-muted" />
                      <span className="max-w-[150px] truncate text-primary">
                        {urlAtt.title}
                      </span>
                      <button
                        onClick={() => removeUrlAttachment(index)}
                        className="text-muted hover:text-primary"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                ref={textareaRef}
                placeholder={t('home.placeholder')}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                disabled={isLoading}
                className="min-h-[60px] w-full resize-none bg-transparent text-primary placeholder:text-muted focus:outline-none"
                rows={2}
              />

              {/* 隐藏的文件输入 */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFileChange}
                className="hidden"
                accept={SUPPORTED_ATTACHMENT_ACCEPT}
              />

              {/* 底部工具栏 */}
              <div className="flex items-center justify-between border-t border-border pt-3 mt-2">
                <div className="flex items-center gap-3">
                  {/* 上传附件 */}
                  <button
                    onClick={handleAttachmentClick}
                    className="group relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:bg-background hover:text-primary"
                    title={t('home.uploadAttachmentTip')}
                  >
                    <Paperclip className="h-4 w-4" />
                    <span>{t('home.uploadAttachment')}</span>
                    <div className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-accent px-3 py-2 text-xs text-surface opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                      {t('home.uploadAttachmentTip')}
                      <div className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-primary"></div>
                    </div>
                  </button>

                  {/* 添加链接 */}
                  <div className="relative">
                    <button
                      onClick={() => setShowUrlInput(!showUrlInput)}
                      disabled={isParsingUrl}
                      className="group relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:bg-background hover:text-primary disabled:opacity-50"
                      title={t('home.addLinkTip')}
                    >
                      <Link className="h-4 w-4" />
                      <span>{t('home.addLink')}</span>
                      <div className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-accent px-3 py-2 text-xs text-surface opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                        {t('home.addLinkTooltip')}
                        <div className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-primary"></div>
                      </div>
                    </button>

                    {/* 链接输入弹出框 */}
                    {showUrlInput && (
                      <div className="absolute bottom-full left-0 mb-2 flex items-center gap-2 rounded-lg border border-border bg-surface p-2 shadow-lg">
                        <input
                          type="url"
                          placeholder={t('home.urlPlaceholder')}
                          value={urlInputValue}
                          onChange={(e) => setUrlInputValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              handleUrlSubmit()
                            } else if (e.key === 'Escape') {
                              setShowUrlInput(false)
                              setUrlInputValue('')
                            }
                          }}
                          disabled={isParsingUrl}
                          className="w-64 rounded border border-border bg-background px-2 py-1 text-sm outline-none focus:border-accent disabled:opacity-50"
                          autoFocus
                        />
                        <Button
                          size="sm"
                          onClick={handleUrlSubmit}
                          disabled={!urlInputValue.trim() || isParsingUrl}
                          className="h-7 px-2"
                        >
                          {isParsingUrl ? <Loading size="sm" /> : <MoveRight className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setShowUrlInput(false)
                            setUrlInputValue('')
                          }}
                          disabled={isParsingUrl}
                          className="h-7 px-2"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* 选择绘图引擎 */}
                  <div className="relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setShowEngineDropdown(!showEngineDropdown)
                      }}
                      className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:bg-background hover:text-primary"
                    >
                      <span>{ENGINES.find(e => e.value === selectedEngine)?.label}</span>
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    {showEngineDropdown && (
                      <div
                        className="absolute bottom-full left-0 mb-2 w-64 rounded-xl border border-border bg-surface py-1 shadow-lg"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {ENGINES.map((engine) => {
                          return (
                            <button
                              key={engine.value}
                              onClick={() => {
                                setSelectedEngine(engine.value)
                                setShowEngineDropdown(false)
                              }}
                              className={`w-full px-4 py-2 text-left transition-colors hover:bg-background ${
                                selectedEngine === engine.value
                                  ? 'text-accent'
                                  : 'text-primary'
                              }`}
                            >
                              <div className={`text-sm ${selectedEngine === engine.value ? 'font-medium' : ''}`}>
                                {engine.label}
                              </div>
                              <div className="text-xs text-muted mt-0.5">
                                {engineDescriptions[engine.value]}
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* 发送按钮 */}
                <Button
                  onClick={handleQuickStart}
                  disabled={!prompt.trim() || isLoading}
                  className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm text-surface transition-colors hover:bg-accent-dark disabled:opacity-50"
                >
                  {isLoading ? (
                    <span>{t('home.creating')}</span>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>{t('home.send')}</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          {/* Start cases */}
          <div className="mb-12 w-full max-w-2xl">
            <p className="mb-4 overflow-x-auto text-center text-sm text-muted">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span>{t('home.featureDocument')}</span>
                <span className="text-border">·</span>
                <span>{t('home.featureImage')}</span>
                <span className="text-border">·</span>
                <span>{t('home.featureLink')}</span>
              </span>
            </p>
            <div className="flex gap-3">
              {EXAMPLE_CASES.map((example) => (
                <button
                  key={example.key}
                  onClick={() => handleExample(example)}
                  disabled={isLoading}
                  title={t(example.descriptionKey)}
                  className="group flex min-w-0 flex-1 flex-col gap-2 rounded-xl border border-border bg-surface p-1.5 pb-2.5 text-left transition-all hover:border-accent hover:shadow-md disabled:opacity-50"
                >
                  <span className="flex h-16 w-full items-center justify-center overflow-hidden rounded-lg bg-background">
                    <img
                      src={appUrl(example.image, import.meta.env.BASE_URL)}
                      alt=""
                      className="max-h-14 max-w-[88%] object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </span>
                  <span className="whitespace-nowrap px-1 text-sm leading-snug text-primary">
                    {t(example.labelKey)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Three ways to start that are not one of the examples */}
          <div className="mb-12 w-full max-w-5xl">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {/* The diagrams that were made before */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={START_TILE_CLASS}>
                    <History className="h-5 w-5 text-accent" />
                    <span className="text-sm text-primary">{t('home.recentDrawings')}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-[300px]">
                  {recentProjects.length === 0 ? (
                    <p className="px-3 py-6 text-center text-sm text-muted">
                      {t('home.noDrawings')}
                    </p>
                  ) : (
                    recentProjects.map((project) => (
                      <DropdownMenuItem
                        key={project.id}
                        onSelect={() => navigate(`/editor/${project.id}`)}
                        className="flex-col items-start gap-0.5 py-2"
                      >
                        <span className="w-full truncate text-sm text-primary">
                          {project.title.startsWith('Untitled-')
                            ? t('common.untitled')
                            : project.title}
                        </span>
                        <span className="text-xs text-muted">
                          {project.engineType.toUpperCase()} ·{' '}
                          {formatDate(project.updatedAt)}
                        </span>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* A file from the machine, drawn with the chosen engine */}
              <button
                onClick={() => openFileInputRef.current?.click()}
                className={START_TILE_CLASS}
              >
                <FileUp className="h-5 w-5 text-accent" />
                <span className="text-sm text-primary">{t('home.openLocalFile')}</span>
              </button>

              {/* An empty canvas: an engine that can show one */}
              <button onClick={handleBlankCanvas} className={START_TILE_CLASS}>
                <Pencil className="h-5 w-5 text-accent" />
                <span className="text-sm text-primary">{t('home.blankCanvas')}</span>
              </button>
            </div>

            <input
              ref={openFileInputRef}
              type="file"
              className="hidden"
              accept=".mmd,.mermaid,.puml,.plantuml,.pu,.excalidraw,.xml,.json,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleOpenLocalFile(file)
                e.target.value = ''
              }}
            />
          </div>
        </div>
      </main>

      {/* Create Project Dialog */}
      <CreateProjectDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
      />
    </div>
  )
}
