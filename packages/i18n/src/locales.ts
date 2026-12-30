export const supportedLocales = ['en', 'fa-AF', 'ps-AF', 'ar'] as const;
export type Locale = (typeof supportedLocales)[number];
export const isRtl = (locale: Locale) => locale !== 'en';
