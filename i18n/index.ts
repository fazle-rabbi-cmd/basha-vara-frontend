import { en } from './en';
import { bn } from './bn';
import { useLocale, type Locale } from '@/components/shared/language-provider';

export type { Translations } from './en';
export type { Locale };

export const translations = {
  en,
  bn,
} as const;

export function useTranslations() {
  const { locale } = useLocale();
  return translations[locale];
}
