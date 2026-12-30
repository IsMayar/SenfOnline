export type Account = { id: string; displayName: string; locale: 'en' | 'fa-AF' | 'ps-AF' | 'ar'; timeZone: string; status: string; eligibilityState: string; roles: string[] };
export type Profile = Pick<Account, 'id' | 'displayName' | 'locale' | 'timeZone'> & { theme: 'SYSTEM' | 'LIGHT' | 'DARK'; version: number };
export type Session = { id: string; createdAt: string; expiresAt: string; deviceLabel: string | null; currentSession: boolean };
