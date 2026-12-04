import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// The server hands out the public Supabase settings from .env, so they live in one place.
let client: Promise<SupabaseClient> | null = null

export function getSupabase(): Promise<SupabaseClient> {
  client ??= fetch('/api/config/public')
    .then((r) => {
      if (!r.ok) throw new Error('Can’t reach the Global Dermatology Exchange server.')
      return r.json() as Promise<{ supabaseUrl: string; supabasePublishableKey: string }>
    })
    .then((c) => {
      if (!c.supabaseUrl || !c.supabasePublishableKey) throw new Error('Sign-in isn’t set up yet: add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to .env and restart the server.')
      return createClient(c.supabaseUrl, c.supabasePublishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
    })
    .catch((e) => { client = null; throw e })
  return client
}

export async function accessToken(): Promise<string | null> {
  const sb = await getSupabase()
  return (await sb.auth.getSession()).data.session?.access_token ?? null
}
