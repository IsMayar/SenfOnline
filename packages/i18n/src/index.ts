export const supportedLocales = ['en', 'fa-AF', 'ps-AF', 'ar'] as const;
export type Locale = (typeof supportedLocales)[number];
export const isRtl = (locale: Locale) => locale !== 'en';
// Only English is wired into the foundation screen. Reviewed translations follow in M0/M6.
export const messages = { en: { foundationTitle: 'Learning starts here.', foundationDescription: 'SenfOnline development foundation. Live learning features are coming in the next milestones.' } } as const;

export { copy, type Copy } from './auth-copy';
