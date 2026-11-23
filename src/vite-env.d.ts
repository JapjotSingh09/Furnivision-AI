/// <reference types="vite/client" />

/**
 * Environment variables exposed to the Vite client.
 * Only VITE_* variables are bundled into the frontend. Never add a
 * service_role / secret key here — anon (publishable) keys only.
 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
