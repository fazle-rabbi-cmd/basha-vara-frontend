import type { Locale } from '@/components/shared/language-provider';

export const formatBdt = (n: number, lang: Locale) =>
  `৳${n.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-IN')}`;

export const formatNum = (n: number, lang: Locale) =>
  n.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US');
