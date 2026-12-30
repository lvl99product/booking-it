export type AppEnv = 'development' | 'preview' | 'production';

const rawEnv = (import.meta.env.VITE_APP_ENV as string | undefined)?.toLowerCase();

export const APP_ENV: AppEnv =
  rawEnv === 'production' ? 'production' : rawEnv === 'preview' ? 'preview' : 'development';

export const IS_PRODUCTION = APP_ENV === 'production';

export const ENABLE_DEV_TOOLS =
  import.meta.env.VITE_ENABLE_DEV_TOOLS === 'true' || (!IS_PRODUCTION && import.meta.env.DEV);

export const ENV_BADGE_LABEL: string | undefined =
  APP_ENV === 'production' ? undefined : APP_ENV === 'preview' ? 'PREVIEW' : 'DEV';

export const CLERK_PUBLISHABLE_KEY = (
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined
)?.trim();

export const IS_CLERK_CONFIGURED = Boolean(CLERK_PUBLISHABLE_KEY);
