/**
 * The auto-fix loop.
 *
 * When a renderer rejects the model's output, the engine's own error is sent
 * back to the model together with the code, and the answer is validated
 * again. The first result that renders wins.
 *
 * The loop lives outside the React hook so it can be exercised without a
 * renderer or a network.
 */

import { t } from '../i18n/locale.ts'

export interface ValidationOutcome {
  valid: boolean
  error?: string
  /**
   * The repaired code, when a local repair made it valid.
   *
   * The validator may be able to settle the problem on its own, in which
   * case the repaired code is what the engine should get, not the candidate
   * the model wrote.
   */
  fixed?: string
}

export interface AutoFixOptions {
  /** The engine's name, as it should appear in the request. */
  engineLabel: string
  /**
   * Asks the model for a corrected version and returns the corrected code.
   *
   * The caller extracts the code from the raw response, since only it knows
   * the format. `onChunk` is called with the accumulated text while the
   * answer streams in.
   */
  generate: (fixPrompt: string, onChunk?: (accumulated: string) => void) => Promise<string>
  /** Validates a candidate; resolves with the engine's error when it fails. */
  validate: (code: string) => Promise<ValidationOutcome>
  /** Called when an attempt starts, with the error that triggered it. */
  onAttempt?: (attempt: number, maxAttempts: number, error: string) => void
  /** Called as the model streams the corrected code. */
  onProgress?: (attempt: number, maxAttempts: number, accumulated: string) => void
  /** How many times to ask for a correction. */
  maxAttempts?: number
}

/**
 * The request sent to the model.
 *
 * The error is quoted verbatim so the model can match it against the code it
 * is being asked to correct.
 */
export function buildFixPrompt(
  engineLabel: string,
  code: string,
  error: string
): string {
  return `${t('fix.instruction', { engine: engineLabel })}
      ${t('fix.errorLabel')}"""${error}"""
      ${t('fix.currentCode')}"""${code}"""`
}

/**
 * Asks the model to fix the code until it renders, or the attempts run out.
 *
 * Returns the last candidate when nothing validated; the caller validates it
 * again and reports the failure.
 */
export async function runAutoFix(
  failedCode: string,
  errorMessage: string,
  options: AutoFixOptions
): Promise<string> {
  const maxAttempts = options.maxAttempts ?? 3
  let currentCode = failedCode
  let currentError = errorMessage

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    options.onAttempt?.(attempt, maxAttempts, currentError)

    const fixPrompt = buildFixPrompt(options.engineLabel, currentCode, currentError)
    const candidate = await options.generate(fixPrompt, (accumulated) => {
      options.onProgress?.(attempt, maxAttempts, accumulated)
    })

    if (candidate) {
      currentCode = candidate
    }

    const validation = await options.validate(currentCode)
    if (validation.valid) {
      // A validator that repaired the code itself has the better answer.
      return validation.fixed ?? currentCode
    }

    currentError = validation.error || 'Unknown error'
  }

  return currentCode
}
