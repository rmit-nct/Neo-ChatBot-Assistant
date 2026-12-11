import { createClient } from '@supabase/supabase-js'

export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? '',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
  useMock: import.meta.env.VITE_USE_MOCK,
}

/**
 * Mock mode is the default in development. It is switched off only when
 * `VITE_USE_MOCK=false` explicitly *and* a real API URL is configured.
 */
export const USE_MOCK =
  env.useMock === undefined ? import.meta.env.DEV : env.useMock !== 'false' || !env.apiUrl

/** Supabase client: sign-in only, using the public anon key. */
export const supabase = createClient(
  env.supabaseUrl || 'http://localhost:54321',
  env.supabaseAnonKey || 'public-anon-key',
)
