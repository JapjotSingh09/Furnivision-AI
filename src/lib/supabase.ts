import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

/**
 * Reads a client-side environment variable, tolerating missing values.
 */
const readEnv = (value: string | undefined): string => (value || '').trim();

/**
 * Supabase's JavaScript client appends `/rest/v1` to the project URL itself.
 * Some Supabase dashboards copy the REST endpoint (`.../rest/v1/`) instead of
 * the project URL, which would otherwise produce `.../rest/v1/rest/v1/...`.
 * Normalising here keeps the existing .env value untouched and working.
 */
const normalizeSupabaseUrl = (value: string): string =>
  value.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');

const supabaseUrl = normalizeSupabaseUrl(readEnv(import.meta.env.VITE_SUPABASE_URL));
const supabaseAnonKey = readEnv(import.meta.env.VITE_SUPABASE_ANON_KEY);

/**
 * Checks whether valid Supabase configuration is present in environment variables.
 */
export const isSupabaseConfigured = (): boolean => {
  return (
    Boolean(supabaseUrl) &&
    Boolean(supabaseAnonKey) &&
    /^https?:\/\//.test(supabaseUrl) &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-anon-publishable-key') &&
    !supabaseAnonKey.includes('placeholder')
  );
};

// Guard against accidentally shipping a privileged key to the browser.
if (supabaseAnonKey.toLowerCase().includes('service_role')) {
  console.error(
    'FurniVision AI: a service_role key must never be used in frontend code. ' +
      'Use only the anon / publishable key in VITE_SUPABASE_ANON_KEY.'
  );
}

// Fallback dummy values allow the app to boot (in demo mode) when .env is unconfigured.
const effectiveUrl = isSupabaseConfigured() ? supabaseUrl : 'https://placeholder.supabase.co';
const effectiveKey = isSupabaseConfigured() ? supabaseAnonKey : 'placeholder-anon-key';

export const supabase = createClient<Database>(effectiveUrl, effectiveKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

if (!isSupabaseConfigured()) {
  console.info(
    'ℹ️ FurniVision AI: Supabase credentials are not configured yet in .env.\n' +
      'The app will operate in demonstration mode with initial curated seed data.\n' +
      'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env to connect your live database.'
  );
}
