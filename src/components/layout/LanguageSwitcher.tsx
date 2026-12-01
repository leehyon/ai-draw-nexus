import { Globe } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/Dropdown'
import { useTranslation, LOCALES, LOCALE_NAMES } from '@/i18n'
import type { Locale } from '@/i18n'

/**
 * The switch between the languages, in the top right.
 *
 * The name of the language is written in that language, so a visitor who
 * cannot read the current one still finds their own.
 */
export function LanguageSwitcher() {
  const { locale, setLocale, t } = useTranslation()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-primary"
          aria-label={t('language.label')}
          title={t('language.label')}
        >
          <Globe className="h-4 w-4" />
          <span>{LOCALE_NAMES[locale]}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[var(--radix-dropdown-menu-trigger-width)]">
        {LOCALES.map((option: Locale) => (
          <DropdownMenuItem
            key={option}
            onSelect={() => setLocale(option)}
            className="justify-between gap-2 whitespace-nowrap"
          >
            <span>{LOCALE_NAMES[option]}</span>
            {option === locale && (
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
