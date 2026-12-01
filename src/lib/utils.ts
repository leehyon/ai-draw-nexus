import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { getLocale } from '../i18n/locale.ts'

/**
 * Merge Tailwind CSS classes with clsx
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * The date, in the date format of the language that is spoken.
 */
export function formatDate(date: Date, locale?: string) {
  return new Date(date).toLocaleDateString(locale ?? getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}
