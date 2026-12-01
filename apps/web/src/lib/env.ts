export const webEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? 'Digital Equb & Edir',
  defaultLocale: (process.env.NEXT_PUBLIC_DEFAULT_LOCALE === 'am' ? 'am' : 'en') as 'en' | 'am',
} as const;
