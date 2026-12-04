import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

/**
 * Where the session is kept: the browser's sessionStorage (this tab only, gone when the tab closes),
 * so a reload keeps the person signed in. Outside a browser (tests), it is kept in memory.
 */
function sessionStore(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) return window.sessionStorage
  } catch {
    // Storage blocked by the browser: keep the session in memory instead.
  }
  const memory = new Map<string, string>()
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value)
    },
    removeItem: (key) => {
      memory.delete(key)
    },
  }
}

/**
 * The Supabase client, created on first use (so the mock mode does not need these settings).
 * The access token is refreshed only when a request needs it (autoRefreshToken is off), so an idle
 * screen does not keep the session alive; the 30-minute idle logout is in the app (useIdleLogout).
 */
export function db(): SupabaseClient {
  if (client) return client
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY must be set')
  }
  client = createClient(url, key, {
    auth: {
      persistSession: true,
      storage: sessionStore(),
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
  return client
}
