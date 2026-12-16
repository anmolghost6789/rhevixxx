import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const RESUMES_BUCKET = 'resumes'

let cachedClient: SupabaseClient | null = null
let cachedKey = ''

export function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())
}

/**
 * Server-only Supabase client using the service role key (bypasses RLS).
 * Returns null when Supabase env vars are not configured so local demo mode
 * continues to work on the file store.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) return null

  const cacheId = `${url}:${key.slice(0, 12)}`
  if (cachedClient && cachedKey === cacheId) return cachedClient

  cachedClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  cachedKey = cacheId
  return cachedClient
}
