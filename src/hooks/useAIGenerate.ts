import { useChatStore } from '@/stores/chatStore'
import { useEditorStore } from '@/stores/editorStore'
import { usePayloadStore } from '@/stores/payloadStore'
import { VersionRepository } from '@/services/versionRepository'
import { ProjectRepository } from '@/services/projectRepository'
import {
  buildSystemPrompt,
  buildInitialPrompt,
  buildEditPrompt,
  buildAttachmentText,
  extractCode,
} from '@/lib/promptBuilder'
import { generateThumbnail } from '@/lib/thumbnail'
import { aiService } from '@/services/aiService'
import { validateContent } from '@/lib/validators'
import { runAutoFix } from '@/lib/autoFix'
import { formatValidationFeedback } from '../../functions/api/_shared/validation.ts'
import { useToast } from '@/hooks/useToast'
import type { PayloadMessage, EngineType, Attachment, ContentPart, ImageAttachment } from '@/types'
import { useTranslation } from '@/i18n'

// Enable streaming by default, can be configured
const USE_STREAMING = true

// Maximum retry attempts for the auto-fix loop.
const MAX_FIX_ATTEMPTS = 3

/**
 * Engines that get an auto-fix loop when the model returns code that does not
 * render.
 *
 * Mermaid and PlantUML qualify: both report a precise, actionable error —
 * Mermaid from a real parser, PlantUML from a real render — so the model has
 * something to work with. Draw.io qualifies too, because its validator names
 * the problem (a duplicate cell id, a nested cell, a syntax error with a
 * line and a column) and repairs the mechanical mistakes on the spot.
 *
 * Excalidraw still reports only "invalid JSON", which is not enough for the
 * model to locate the problem, so it fails fast instead of burning three
 * round trips.
 */
const AUTO_FIX_ENGINES: EngineType[] = ['mermaid', 'plantuml', 'drawio']

/** The name of each engine, as it should appear in a fix request. */
const ENGINE_LABELS: Record<EngineType, string> = {
  mermaid: 'Mermaid',
  plantuml: 'PlantUML',
  excalidraw: 'Excalidraw',
  drawio: 'Draw.io',
}

/**
 * Build multimodal content from text, attachments, and optional current thumbnail
 *
 * The text of a document and of a web page is added to the user's message,
 * marked as what it is. The pictures travel as parts of their own: the model
 * reads them as pictures, not as text.
 *
 * @param text - The text content
 * @param attachments - Optional user attachments (images, documents, URLs)
 * @param currentThumbnail - Optional current diagram thumbnail for context
 */
function buildMultimodalContent(
  text: string,
  attachments?: Attachment[],
  currentThumbnail?: string
): string | ContentPart[] {
  const hasAttachments = attachments && attachments.length > 0
  const hasThumbnail = currentThumbnail && currentThumbnail.trim() !== ''
  const images = (attachments ?? []).filter(
    (attachment): attachment is ImageAttachment => attachment.type === 'image'
  )

  // The request, and then the material it is about.
  const message = text + buildAttachmentText(attachments)

  if (!hasThumbnail && images.length === 0) {
    return message
  }

  const parts: ContentPart[] = []

  // The text comes first: it is what the model is asked to do.
  if (message) {
    parts.push({ type: 'text', text: message })
  }

  // The picture of the canvas the user is editing, for context.
  if (hasThumbnail) {
    parts.push({
      type: 'image_url',
      image_url: { url: currentThumbnail },
    })
  }

  // The pictures the user attached.
  for (const image of images) {
    parts.push({
      type: 'image_url',
      image_url: { url: image.dataUrl },
    })
  }

  return parts
}

export function useAIGenerate() {
  const { t } = useTranslation()

  const {
    addMessage,
    updateMessage,
    setStreaming,
  } = useChatStore()

  const {
    currentProject,
    currentContent,
    setContentFromVersion,
    setLoading,
    thumbnailGetter,
    setProject,
  } = useEditorStore()

  const { setMessages } = usePayloadStore()
  const { success, error: showError } = useToast()

  /**
   * Generate diagram using AI with streaming support
   * @param userInput - User's description or modification request
   * @param isInitial - Whether this is initial generation (empty canvas)
   * @param attachments - Optional attachments (images or documents)
   */
  const generate = async (
    userInput: string,
    isInitial: boolean,
    attachments?: Attachment[]
  ) => {
    if (!currentProject) return

    const engineType = currentProject.engineType
    const systemPrompt = buildSystemPrompt(engineType)

    // Add user message to UI (with attachments)
    addMessage({
      role: 'user',
      content: userInput,
      status: 'complete',
      attachments,
    })

    // Add assistant message placeholder
    const assistantMsgId = addMessage({
      role: 'assistant',
      content: '',
      status: 'streaming',
    })

    setStreaming(true)
    setLoading(true)

    try {
      let finalCode: string

      if (isInitial) {
        // 暂时全都使用一步生成
        const useTwoPhase = false

        if (useTwoPhase) {
          finalCode = await twoPhaseGeneration(
            userInput,
            engineType,
            systemPrompt,
            assistantMsgId,
            attachments
          )
        } else {
          finalCode = await singlePhaseInitialGeneration(
            userInput,
            engineType,
            systemPrompt,
            assistantMsgId,
            attachments
          )
        }
      } else {
        // Single-phase for edits - pass current thumbnail for context
        finalCode = await singlePhaseGeneration(
          userInput,
          currentContent,
          engineType,
          systemPrompt,
          assistantMsgId,
          attachments,
          currentProject.thumbnail
        )
      }

      // Validate the generated content, and let the model fix it when the
      // engine reports a precise error.
      let validatedCode = finalCode
      let validation = await validateContent(validatedCode, engineType)

      // A validator that repaired the code itself has the better answer:
      // take its version before asking the model for anything.
      if (validation.fixed) {
        validatedCode = validation.fixed
      }

      if (!validation.valid && AUTO_FIX_ENGINES.includes(engineType)) {
        validatedCode = await attemptAutoFix(
          validatedCode,
          validation.error || 'Unknown error',
          systemPrompt,
          assistantMsgId,
          engineType
        )
        // Re-validate after fix attempts
        validation = await validateContent(validatedCode, engineType)
        if (validation.fixed) {
          validatedCode = validation.fixed
        }
      }

      if (!validation.valid) {
        throw new Error(`Invalid ${engineType} output: ${validation.error}`)
      }

      // Use the validated (possibly fixed) code
      finalCode = validatedCode

      // Update content (AI generation auto-saves, so mark as saved)
      setContentFromVersion(finalCode)

      // Update assistant message
      updateMessage(assistantMsgId, {
        content: finalCode,
        status: 'complete',
      })

      // The picture of the drawn diagram. For draw.io the editor draws it,
      // so it comes from the registered getter, with a few tries while the
      // editor catches up with the new content.
      const getThumbnailWithRetry = async (
        maxRetries = 3,
        delay = 500
      ): Promise<string> => {
        for (let i = 0; i < maxRetries; i++) {
          await new Promise(resolve => setTimeout(resolve, delay))
          const getter = useEditorStore.getState().thumbnailGetter
          if (getter) {
            const result = await getter()
            if (result) return result
          }
        }
        return ''
      }

      let thumbnail = ''
      try {
        thumbnail =
          engineType === 'drawio'
            ? await getThumbnailWithRetry()
            : await generateThumbnail(finalCode, engineType)
      } catch (err) {
        console.error('Failed to generate thumbnail:', err)
      }

      // The visual check: a model looks at the picture and says what is
      // wrong with it — a shape on top of another, a line through a box.
      // The XML validator cannot see those. Only draw.io is checked, and
      // only when the editor could give us a picture of it.
      if (engineType === 'drawio' && thumbnail) {
        const improved = await checkLayoutAndFix(
          finalCode,
          thumbnail,
          systemPrompt,
          assistantMsgId,
          engineType,
        )
        if (improved) {
          finalCode = improved
          setContentFromVersion(finalCode)
          updateMessage(assistantMsgId, {
            content: finalCode,
            status: 'complete',
          })
          try {
            thumbnail = await getThumbnailWithRetry()
          } catch {
            // The old picture stays; it is only the preview.
          }
        }
      }

      // Save version
      await VersionRepository.create({
        projectId: currentProject.id,
        content: finalCode,
        changeSummary: isInitial ? t('version.summary.initial') : t('version.summary.aiEdit'),
      })

      if (thumbnail) {
        await ProjectRepository.update(currentProject.id, { thumbnail })
        // Update currentProject in store so thumbnail is visible immediately
        setProject({ ...currentProject, thumbnail })
      }

      // Update project timestamp
      await ProjectRepository.update(currentProject.id, {})

      success(t('ai.generated'))

    } catch (error) {
      console.error('AI generation failed:', error)
      updateMessage(assistantMsgId, {
        content: `Error: ${error instanceof Error ? error.message : t('ai.generationFailed')}`,
        status: 'error',
      })
      showError(error instanceof Error ? error.message : t('ai.generationFailed'))
    } finally {
      setStreaming(false)
      setLoading(false)
    }
  }

  /**
   * Retry the last AI request using the current payload context
   * @param assistantMessageId - Optional existing assistant message to update in-place
   */
  const retryLast = async (assistantMessageId?: string) => {
    if (!currentProject) return

    const payloadMessages = usePayloadStore.getState().messages
    if (!payloadMessages || payloadMessages.length === 0) {
      showError(t('ai.noContext'))
      return
    }

    const engineType = currentProject.engineType
    const systemPrompt = buildSystemPrompt(engineType)

    const assistantMsgId =
      assistantMessageId ??
      addMessage({
        role: 'assistant',
        content: '',
        status: 'streaming',
      })

    updateMessage(assistantMsgId, {
      content: t('ai.retrying'),
      status: 'streaming',
    })

    setStreaming(true)
    setLoading(true)

    try {
      // Ensure payload panel stays in-sync with what we resend
      setMessages(payloadMessages)

      let response: string
      if (USE_STREAMING) {
        response = await aiService.streamChat(
          payloadMessages,
          (_chunk, accumulated) => {
            updateMessage(assistantMsgId, {
              content: `${t('ai.retrying')}\n\n${accumulated}`,
            })
          }
        )
      } else {
        response = await aiService.chat(payloadMessages)
      }

      let finalCode = extractCode(response, engineType)

      // Validate the generated content, and let the model fix it when the
      // engine reports a precise error.
      let validatedCode = finalCode
      let validation = await validateContent(validatedCode, engineType)
      if (validation.fixed) {
        validatedCode = validation.fixed
      }
      if (!validation.valid && AUTO_FIX_ENGINES.includes(engineType)) {
        validatedCode = await attemptAutoFix(
          validatedCode,
          validation.error || 'Unknown error',
          systemPrompt,
          assistantMsgId,
          engineType
        )
        validation = await validateContent(validatedCode, engineType)
        if (validation.fixed) {
          validatedCode = validation.fixed
        }
      }

      if (!validation.valid) {
        throw new Error(`Invalid ${engineType} output: ${validation.error}`)
      }

      finalCode = validatedCode

      setContentFromVersion(finalCode)

      updateMessage(assistantMsgId, {
        content: finalCode,
        status: 'complete',
      })

      await VersionRepository.create({
        projectId: currentProject.id,
        content: finalCode,
        changeSummary: t('version.summary.aiRetry'),
      })

      try {
        let thumbnail: string = ''
        if (engineType === 'drawio') {
          const getThumbnailWithRetry = async (maxRetries = 3, delay = 500): Promise<string> => {
            for (let i = 0; i < maxRetries; i++) {
              await new Promise(resolve => setTimeout(resolve, delay))
              const getter = useEditorStore.getState().thumbnailGetter
              if (getter) {
                const result = await getter()
                if (result) return result
              }
            }
            return ''
          }
          thumbnail = await getThumbnailWithRetry()
        } else {
          thumbnail = await generateThumbnail(finalCode, engineType)
        }

        if (thumbnail) {
          await ProjectRepository.update(currentProject.id, { thumbnail })
          setProject({ ...currentProject, thumbnail })
        }
      } catch (err) {
        console.error('Failed to generate thumbnail:', err)
      }

      await ProjectRepository.update(currentProject.id, {})
      success(t('ai.generated'))

    } catch (error) {
      console.error('AI retry failed:', error)
      updateMessage(assistantMsgId, {
        content: `Error: ${error instanceof Error ? error.message : t('ai.retryFailed')}`,
        status: 'error',
      })
      showError(error instanceof Error ? error.message : t('ai.retryFailed'))
    } finally {
      setStreaming(false)
      setLoading(false)
    }
  }

  /**
   * Two-phase generation for initial creation (drawio/excalidraw)
   */
  const twoPhaseGeneration = async (
    userInput: string,
    engineType: EngineType,
    systemPrompt: string,
    assistantMsgId: string,
    attachments?: Attachment[]
  ): Promise<string> => {
    // Phase 1: Generate elements
    updateMessage(assistantMsgId, {
      content: t('ai.phase1'),
      status: 'streaming',
    })

    const phase1Prompt = buildInitialPrompt(userInput, true, 'elements')
    const phase1Content = buildMultimodalContent(phase1Prompt, attachments)

    const phase1Messages: PayloadMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: phase1Content },
    ]

    setMessages(phase1Messages)

    let elements: string
    if (USE_STREAMING) {
      const response = await aiService.streamChat(
        phase1Messages,
        (_chunk, accumulated) => {
          updateMessage(assistantMsgId, {
            content: `${t('ai.phase1')}\n\n${accumulated}`,
          })
        }
      )
      elements = extractCode(response, engineType)
    } else {
      const response = await aiService.chat(phase1Messages)
      elements = extractCode(response, engineType)
    }

    // Phase 2: Generate links/connections
    updateMessage(assistantMsgId, {
      content: t('ai.phase2'),
      status: 'streaming',
    })

    // Generate thumbnail from phase 1 elements for context
    let phase1Thumbnail: string | undefined
    try {
      phase1Thumbnail = await generateThumbnail(elements, engineType)
    } catch (err) {
      console.error('Failed to generate phase 1 thumbnail:', err)
    }

    const phase2Prompt = buildInitialPrompt(userInput, true, 'links', elements)
    const phase2Content = buildMultimodalContent(phase2Prompt, attachments, phase1Thumbnail)
    const phase2Messages: PayloadMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: phase1Content },
      { role: 'assistant', content: elements },
      { role: 'user', content: phase2Content },
    ]

    setMessages(phase2Messages)

    if (USE_STREAMING) {
      const response = await aiService.streamChat(
        phase2Messages,
        (_chunk, accumulated) => {
          updateMessage(assistantMsgId, {
            content: `${t('ai.phase2')}\n\n${accumulated}`,
          })
        }
      )
      return extractCode(response, engineType)
    } else {
      const response = await aiService.chat(phase2Messages)
      return extractCode(response, engineType)
    }
  }

  /**
   * Single-phase generation for initial creation (mermaid)
   */
  const singlePhaseInitialGeneration = async (
    userInput: string,
    engineType: EngineType,
    systemPrompt: string,
    assistantMsgId: string,
    attachments?: Attachment[]
  ): Promise<string> => {
    updateMessage(assistantMsgId, {
      content: t('ai.generating'),
      status: 'streaming',
    })

    const prompt = buildInitialPrompt(userInput, false)
    const content = buildMultimodalContent(prompt, attachments)

    const messages: PayloadMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: content },
    ]

    setMessages(messages)

    if (USE_STREAMING) {
      const response = await aiService.streamChat(
        messages,
        (_chunk, accumulated) => {
          updateMessage(assistantMsgId, {
            content: `${t('ai.generating')}\n\n${accumulated}`,
          })
        }
      )
      return extractCode(response, engineType)
    } else {
      const response = await aiService.chat(messages)
      return extractCode(response, engineType)
    }
  }

  /**
   * Single-phase generation for edits
   * @param currentThumbnail - Current diagram thumbnail for AI context
   */
  const singlePhaseGeneration = async (
    userInput: string,
    currentCode: string,
    engineType: EngineType,
    systemPrompt: string,
    assistantMsgId: string,
    attachments?: Attachment[],
    currentThumbnail?: string
  ): Promise<string> => {
    const editPrompt = buildEditPrompt(currentCode, userInput)
    const editContent = buildMultimodalContent(editPrompt, attachments, currentThumbnail)

    const messages: PayloadMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: editContent },
    ]

    setMessages(messages)

    if (USE_STREAMING) {
      const response = await aiService.streamChat(
        messages,
        (_chunk, accumulated) => {
          updateMessage(assistantMsgId, {
            content: `Modifying diagram...\n\n${accumulated}`,
          })
        }
      )
      return extractCode(response, engineType)
    } else {
      const response = await aiService.chat(messages)
      return extractCode(response, engineType)
    }
  }

  /**
   * Attempt to auto-fix an engine's code errors by asking AI to fix them.
   *
   * The engine's own error is fed back with the code, so the model can see
   * what the renderer complained about. Each attempt is validated again; the
   * first valid result wins.
   */
  const attemptAutoFix = async (
    failedCode: string,
    errorMessage: string,
    systemPrompt: string,
    assistantMsgId: string,
    engineType: EngineType
  ): Promise<string> => {
    const label = ENGINE_LABELS[engineType]

    return runAutoFix(failedCode, errorMessage, {
      engineLabel: label,
      maxAttempts: MAX_FIX_ATTEMPTS,

      generate: async (fixPrompt, onChunk) => {
        const messages: PayloadMessage[] = [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: fixPrompt },
        ]
        setMessages(messages)

        if (USE_STREAMING) {
          const response = await aiService.streamChat(messages, (_chunk, accumulated) => {
            onChunk?.(accumulated)
          })
          return extractCode(response, engineType)
        }
        const response = await aiService.chat(messages)
        return extractCode(response, engineType)
      },

      validate: (code) => validateContent(code, engineType),

      onAttempt: (attempt, maxAttempts, error) => {
        updateMessage(assistantMsgId, {
          content: `${t('ai.fixing', { attempt, max: maxAttempts })}\n${t('ai.fixingError', { error })}`,
          status: 'streaming',
        })
      },

      onProgress: (attempt, maxAttempts, accumulated) => {
        updateMessage(assistantMsgId, {
          content: `${t('ai.fixing', { attempt, max: maxAttempts })}\n\n${accumulated}`,
        })
      },
    })
  }

  /**
   * The visual check: a model looks at the picture of the drawn diagram and
   * says what is wrong with it. A critical issue goes back to the model to
   * fix.
   *
   * The check is an extra, not a requirement: when it cannot run, the
   * diagram stays as it is.
   */
  const checkLayoutAndFix = async (
    code: string,
    imageData: string,
    systemPrompt: string,
    assistantMsgId: string,
    engineType: EngineType
  ): Promise<string | null> => {
    try {
      const check = await aiService.validateDiagram(imageData)

      const critical = check.issues.filter(
        (issue) => issue.severity === 'critical'
      )
      if (check.valid || critical.length === 0) return null

      updateMessage(assistantMsgId, {
        content: t('ai.checkingLayout'),
        status: 'streaming',
      })

      const feedback = formatValidationFeedback(check)
      const fixed = await attemptAutoFix(
        code,
        feedback,
        systemPrompt,
        assistantMsgId,
        engineType
      )

      const validation = await validateContent(fixed, engineType)
      if (!validation.valid) return null
      return validation.fixed ?? fixed
    } catch (error) {
      // The check could not run: the diagram is not worse for that.
      console.warn('Diagram check skipped:', error)
      return null
    }
  }

  return { generate, retryLast }
}
