/**
 * 配额管理服务
 * 管理每日使用配额和访问密码
 */
import {
  getProviderMeta,
  PROVIDERS,
  DEFAULT_PROVIDER,
  DEFAULT_FORMAT,
  type LLMFormat,
} from '@/constants/providers'

const QUOTA_STORAGE_KEY = 'ai-draw-quota'
const PASSWORD_STORAGE_KEY = 'ai-draw-access-password'
const LLM_CONFIG_STORAGE_KEY = 'ai-draw-llm-config'

export interface LLMConfig {
  provider: string // 'openai' | 'deepseek' | 'copilot'
  /** Wire protocol of the endpoint: 'openai' (chat/completions) or 'anthropic' (messages). */
  format: LLMFormat
  baseUrl: string
  apiKey: string
  modelId: string
}

interface QuotaData {
  date: string // 格式: "2025-12-25"
  used: number // 已使用次数
}

/**
 * 获取今天的日期字符串
 */
function getTodayString(): string {
  return new Date().toISOString().split('T')[0]
}

/**
 * 获取配额数据
 */
function getQuotaData(): QuotaData {
  const stored = localStorage.getItem(QUOTA_STORAGE_KEY)
  if (!stored) {
    return { date: getTodayString(), used: 0 }
  }

  try {
    const data: QuotaData = JSON.parse(stored)
    // 如果不是今天的数据，重置
    if (data.date !== getTodayString()) {
      return { date: getTodayString(), used: 0 }
    }
    return data
  } catch {
    return { date: getTodayString(), used: 0 }
  }
}

/**
 * 保存配额数据
 */
function saveQuotaData(data: QuotaData): void {
  localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(data))
}

export const quotaService = {
  /**
   * 获取每日配额上限
   */
  getDailyQuota(): number {
    const quota = import.meta.env.VITE_DAILY_QUOTA
    return quota ? parseInt(quota, 10) : 10 // 默认 10 次
  },

  /**
   * 获取今日已使用次数
   */
  getUsedCount(): number {
    return getQuotaData().used
  },

  /**
   * 获取剩余次数
   */
  getRemainingCount(): number {
    const quota = this.getDailyQuota()
    const used = this.getUsedCount()
    return Math.max(0, quota - used)
  },

  /**
   * 是否还有配额
   */
  hasQuotaRemaining(): boolean {
    return this.getRemainingCount() > 0
  },

  /**
   * 消耗一次配额
   */
  consumeQuota(): void {
    const data = getQuotaData()
    data.used += 1
    saveQuotaData(data)
  },

  /**
   * 获取存储的访问密码
   */
  getAccessPassword(): string {
    return localStorage.getItem(PASSWORD_STORAGE_KEY) || ''
  },

  /**
   * 保存访问密码
   */
  setAccessPassword(password: string): void {
    localStorage.setItem(PASSWORD_STORAGE_KEY, password)
  },

  /**
   * 清除访问密码
   */
  clearAccessPassword(): void {
    localStorage.removeItem(PASSWORD_STORAGE_KEY)
  },

  /**
   * 是否已设置访问密码
   */
  hasAccessPassword(): boolean {
    return !!this.getAccessPassword()
  },

  /**
   * 获取存储的 LLM 配置
   *
   * Configs saved before the format field existed have no `format` key, so it
   * is filled in here rather than reaching the backend as undefined.
   */
  getLLMConfig(): LLMConfig | null {
    const stored = localStorage.getItem(LLM_CONFIG_STORAGE_KEY)
    if (!stored) return null
    try {
      const parsed = JSON.parse(stored) as Partial<LLMConfig>
      let provider = PROVIDERS.some((p) => p.id === parsed.provider) ? parsed.provider! : DEFAULT_PROVIDER
      let baseUrl = parsed.baseUrl || ''

      // A named vendor's endpoint is fixed, so a config that points one
      // somewhere else becomes a custom endpoint and keeps its address.
      const meta = getProviderMeta(provider)
      if (meta.editableBaseUrl === false && meta.autoBaseUrl === false && baseUrl && baseUrl !== meta.defaultBaseUrl) {
        provider = 'custom'
      }

      return {
        provider,
        format: parsed.format || DEFAULT_FORMAT,
        baseUrl,
        apiKey: parsed.apiKey || '',
        modelId: parsed.modelId || '',
      }
    } catch {
      return null
    }
  },

  /**
   * 保存 LLM 配置
   */
  setLLMConfig(config: LLMConfig): void {
    localStorage.setItem(LLM_CONFIG_STORAGE_KEY, JSON.stringify(config))
  },

  /**
   * 清除 LLM 配置
   */
  clearLLMConfig(): void {
    localStorage.removeItem(LLM_CONFIG_STORAGE_KEY)
  },

  /**
   * 是否已设置有效的 LLM 配置
   * Copilot 的 endpoint 由后端按账号自动探测，所以只要有 token 即可。
   */
  hasLLMConfig(): boolean {
    const config = this.getLLMConfig()
    if (!config || !config.apiKey) return false
    if (getProviderMeta(config.provider).autoBaseUrl) return true
    return !!config.baseUrl
  },
}
