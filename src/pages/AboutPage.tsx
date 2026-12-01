import { AppSidebar, AppHeader } from '@/components/layout'
import { Github } from 'lucide-react'
import { useTranslation } from '@/i18n'

/** The repository the code lives in. */
const REPO_NAME = 'liujuntao123/ai-draw-nexus'
const REPO_URL = `https://github.com/${REPO_NAME}`

export function AboutPage() {
  const { t } = useTranslation()

  // The sentence names the repository, and the repository is a link: the
  // name is what the sentence is split around.
  const openSourceSentence = t('about.openSourceBody', { repo: REPO_NAME })
  const [beforeRepo, afterRepo] = openSourceSentence.split(REPO_NAME)

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar />
      <main className="flex flex-1 flex-col pl-20">
        <AppHeader />
        <div className="flex flex-1 items-start justify-center px-8 pt-12">
          <div className="w-full max-w-3xl space-y-8">
            {/* 开源信息 */}
            <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-medium text-primary">
                <Github className="h-5 w-5" />
                {t('about.openSource')}
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                {beforeRepo}
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline hover:text-primary/80"
                >
                  {REPO_NAME}
                </a>
                {afterRepo}
              </p>
            </section>

            {/* 赞助支持 */}
            <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-medium text-primary">{t('about.sponsor')}</h2>
              <p className="mb-4 text-sm leading-relaxed text-muted">
                {t('about.sponsorBody')}
              </p>
              <div className="flex justify-center">
                <img
                  src="/donate.png"
                  alt={t('about.sponsorAlt')}
                  className="max-w-xs rounded-lg border border-border"
                />
              </div>
            </section>

            {/* 联系作者 */}
            <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-medium text-primary">{t('about.contact')}</h2>
              <p className="mb-4 text-sm leading-relaxed text-muted">
                {t('about.contactBody')}
              </p>
              <div className="flex justify-center">
                <img
                  src="/contact.png"
                  alt={t('about.contactAlt')}
                  className="max-w-xs rounded-lg border border-border"
                />
              </div>
            </section>

          </div>
        </div>
      </main>
    </div>
  )
}
