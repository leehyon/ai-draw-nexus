import { useState, useEffect } from 'react'
import { AppSidebar, AppHeader } from '@/components/layout'
import { Button, Input } from '@/components/ui'
import { quotaService, type LLMConfig } from '@/services/quotaService'
import { useToast } from '@/hooks/useToast'
import { Settings, Eye, EyeOff, Cpu } from 'lucide-react'
import {
  VISIBLE_PROVIDERS,
  getProviderMeta,
  isKnownModelId,
  DEFAULT_PROVIDER,
} from '@/constants/providers'
import { aiService } from '@/services/aiService'
import { useTranslation } from '@/i18n'

export function ProfilePage() {
  const { t } = useTranslation()
  const [activeTab] = useState('settings')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [quotaUsed, setQuotaUsed] = useState(0)
  const [quotaTotal, setQuotaTotal] = useState(10)
  const { success, error: showError } = useToast()

  // LLM 配置状态
  const [llmConfig, setLlmConfig] = useState<LLMConfig>({
    provider: DEFAULT_PROVIDER,
    baseUrl: '',
    apiKey: '',
    modelId: '',
  })
  const [showApiKey, setShowApiKey] = useState(false)

  useEffect(() => {
    // 加载配额信息
    setQuotaUsed(quotaService.getUsedCount())
    setQuotaTotal(quotaService.getDailyQuota())
    // 加载已保存的密码
    setPassword(quotaService.getAccessPassword())
    // 加载已保存的 LLM 配置
    const savedConfig = quotaService.getLLMConfig()
    if (savedConfig) {
      setLlmConfig(savedConfig)
    }
  }, [])

  const handleSavePassword = () => {
    if (!password.trim()) {
      showError(t('profile.needPassword'))
      return
    }
    quotaService.setAccessPassword(password.trim())
    success(t('profile.passwordSaved'))
  }

  const handleResetPassword = () => {
    quotaService.clearAccessPassword()
    setPassword('')
    success(t('profile.passwordCleared'))
  }

  const handleSaveLLMConfig = () => {
    if (!llmConfig.apiKey.trim()) {
      showError(t('profile.needApiKey'))
      return
    }
    // Copilot 的 endpoint 由后端按账号自动探测，不需要手填地址。
    if (!getProviderMeta(llmConfig.provider).autoBaseUrl && !llmConfig.baseUrl.trim()) {
      showError(t('profile.needBaseUrl'))
      return
    }
    quotaService.setLLMConfig(llmConfig)
    success(t('profile.llmSaved'))
  }

  const handleResetLLMConfig = () => {
    quotaService.clearLLMConfig()
    setLlmConfig({
      provider: DEFAULT_PROVIDER,
      baseUrl: '',
      apiKey: '',
      modelId: '',
    })
    success(t('profile.llmCleared'))
  }

  const quotaPercentage = Math.min(100, (quotaUsed / quotaTotal) * 100)
  const hasPassword = quotaService.hasAccessPassword()
  const hasLLMConfig = quotaService.hasLLMConfig()

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar />
      <main className="flex flex-1 flex-col pl-20">
        <AppHeader />
        <div className="flex flex-1 items-start justify-center px-8 pt-12">
          <div className="w-full max-w-3xl rounded-xl border border-border bg-surface shadow-sm">
            <div className="flex min-h-[500px]">
              {/* 左侧 Tab */}
              <div className="w-48 border-r border-border p-4">
                <nav className="space-y-1">
                  <button
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                      activeTab === 'settings'
                        ? 'bg-accent-light text-primary'
                        : 'text-muted hover:bg-background hover:text-primary'
                    }`}
                  >
                    <Settings className="h-4 w-4" />
                    <span>{t('profile.settings')}</span>
                  </button>
                </nav>
              </div>

              {/* 右侧内容区 */}
              <div className="flex-1 p-6">
                <h2 className="mb-6 text-lg font-medium text-primary">{t('profile.settings')}</h2>

                {/* 每日配额 */}
                <QuotaSection
                  quotaUsed={quotaUsed}
                  quotaTotal={quotaTotal}
                  quotaPercentage={quotaPercentage}
                  hasPassword={hasPassword}
                  hasLLMConfig={hasLLMConfig}
                />

                {/* 分隔线 */}
                <div className="my-6 border-t border-border" />

                {/* 访问密码 */}
                <PasswordSection
                  password={password}
                  setPassword={setPassword}
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                  onSave={handleSavePassword}
                  onReset={handleResetPassword}
                />

                {/* 分隔线 */}
                <div className="my-6 border-t border-border" />

                {/* LLM 配置 */}
                <LLMConfigSection
                  config={llmConfig}
                  setConfig={setLlmConfig}
                  showApiKey={showApiKey}
                  setShowApiKey={setShowApiKey}
                  onSave={handleSaveLLMConfig}
                  onReset={handleResetLLMConfig}
                />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

interface QuotaSectionProps {
  quotaUsed: number
  quotaTotal: number
  quotaPercentage: number
  hasPassword: boolean
  hasLLMConfig: boolean
}

function QuotaSection({ quotaUsed, quotaTotal, quotaPercentage, hasPassword, hasLLMConfig }: QuotaSectionProps) {
  const { t } = useTranslation()
  const isUnlimited = hasPassword || hasLLMConfig
  return (
    <div>
      <h3 className="mb-3 text-sm font-medium text-primary">{t('profile.quotaTitle')}</h3>
      <div className="space-y-3">
        {/* 进度条 */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-background">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${quotaPercentage}%` }}
          />
        </div>
        {/* 配额信息 */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">
            {t('profile.quotaUsed', { used: quotaUsed, total: quotaTotal })}
          </span>
          {isUnlimited && (
            <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700 dark:bg-green-900 dark:text-green-300">
              {t('profile.unlimited')}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

interface PasswordSectionProps {
  password: string
  setPassword: (value: string) => void
  showPassword: boolean
  setShowPassword: (value: boolean) => void
  onSave: () => void
  onReset: () => void
}

function PasswordSection({
  password,
  setPassword,
  showPassword,
  setShowPassword,
  onSave,
  onReset,
}: PasswordSectionProps) {
  const { t } = useTranslation()

  return (
    <div>
      <h3 className="mb-3 text-sm font-medium text-primary">{t('profile.passwordTitle')}</h3>
      <div className="space-y-3">
        <div className="relative">
          <Input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('profile.passwordPlaceholder')}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <p className="text-xs text-muted">
          {t('profile.passwordHint')}
        </p>
        <div className="flex gap-2">
          <Button size="sm" onClick={onSave}>
            {t('common.save')}
          </Button>
          <Button size="sm" variant="outline" onClick={onReset}>
            {t('common.reset')}
          </Button>
        </div>
      </div>
    </div>
  )
}

interface LLMConfigSectionProps {
  config: LLMConfig
  setConfig: (config: LLMConfig) => void
  showApiKey: boolean
  setShowApiKey: (value: boolean) => void
  onSave: () => void
  onReset: () => void
}

function LLMConfigSection({
  config,
  setConfig,
  showApiKey,
  setShowApiKey,
  onSave,
  onReset,
}: LLMConfigSectionProps) {
  const { t } = useTranslation()
  const meta = getProviderMeta(config.provider)
  const [isTesting, setIsTesting] = useState(false)
  const { success, error: showError } = useToast()

  // Switching provider swaps in that provider's endpoint and model. The
  // custom entry starts blank so the user can type the endpoint.
  const handleProviderChange = (provider: string) => {
    const next = getProviderMeta(provider)
    const keepCustomModel = !!config.modelId && !isKnownModelId(config.modelId)
    setConfig({
      ...config,
      provider,
      baseUrl: next.defaultBaseUrl,
      modelId: keepCustomModel ? config.modelId : '',
    })
  }

  const handleTest = async () => {
    setIsTesting(true)
    try {
      const result = await aiService.testLLM({
        provider: config.provider,
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        modelId: config.modelId,
      })
      if (result.ok) {
        success(result.message ? t('profile.connectOkWith', { message: result.message }) : t('profile.connectOk'))
      } else {
        showError(result.error || t('profile.connectFailed'))
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : t('profile.testFailed'))
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Cpu className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-medium text-primary">{t('profile.llmTitle')}</h3>
        <span className="text-xs text-muted">
          {t('profile.llmHint')}
        </span>
      </div>
      <div className="space-y-3">
        {/* Provider 选择 */}
        <div>
          <label className="mb-1 block text-xs text-muted">{t('profile.provider')}</label>
          <select
            value={config.provider}
            onChange={(e) => handleProviderChange(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-primary focus:border-accent focus:outline-none"
          >
            {VISIBLE_PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {/* Base URL */}
        <div>
          <label className="mb-1 block text-xs text-muted">
            {meta.autoBaseUrl ? t('profile.baseUrlAuto') : t('profile.baseUrl')}
          </label>
          <Input
            type="text"
            value={config.baseUrl}
            onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
            placeholder={meta.baseUrlPlaceholderKey ? t(meta.baseUrlPlaceholderKey) : meta.baseUrlPlaceholder}
          />
        </div>

        {/* API Key */}
        <div>
          <label className="mb-1 block text-xs text-muted">
              {meta.keyLabelKey ? t(meta.keyLabelKey) : meta.keyLabel}
            </label>
          <div className="relative">
            <Input
              type={showApiKey ? 'text' : 'password'}
              value={config.apiKey}
              onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
              placeholder={meta.keyPlaceholderKey ? t(meta.keyPlaceholderKey) : meta.keyPlaceholder}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowApiKey(!showApiKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
            >
              {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Model ID */}
        <div>
          <label className="mb-1 block text-xs text-muted">{t('profile.model')}</label>
          <Input
            type="text"
            value={config.modelId}
            onChange={(e) => setConfig({ ...config, modelId: e.target.value })}
            placeholder={meta.defaultModelId}
          />
        </div>

        <p className="text-xs text-muted">
          <span className="text-yellow-600 dark:text-yellow-400">
            {t('profile.llmNote')}
          </span>
        </p>

        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={handleTest} disabled={isTesting}>
            {isTesting ? t('profile.testing') : t('profile.test')}
          </Button>
          <Button size="sm" onClick={onSave}>
            {t('common.save')}
          </Button>
          <Button size="sm" variant="outline" onClick={onReset}>
            {t('common.reset')}
          </Button>
        </div>
      </div>
    </div>
  )
}
