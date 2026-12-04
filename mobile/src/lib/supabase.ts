import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient, processLock, type SupabaseClient } from '@supabase/supabase-js'
import { AppState, Platform } from 'react-native'
import { API_BASE } from './base'

// The GDEx server hands out the public Supabase settings from .env, so they live in one place.
let client: Promise<SupabaseClient> | null = null

export function getSupabase(): Promise<SupabaseClient> {
  client ??= fetch(`${API_BASE}/api/config/public`)
    .then((r) => {
      if (!r.ok) throw new Error('Can’t reach Global Dermatology Exchange.')
      return r.json() as Promise<{ supabaseUrl: string; supabasePublishableKey: string }>
    })
    .then((c) => {
      if (!c.supabaseUrl || !c.supabasePublishableKey) throw new Error('Sign-in isn’t set up on the server yet.')
      const sb = createClient(c.supabaseUrl, c.supabasePublishableKey, {
        auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, lock: processLock },
      })
      // Keep the session fresh only while the app is in the foreground (Supabase's React Native guidance).
      if (Platform.OS !== 'web') {
        sb.auth.startAutoRefresh()
        AppState.addEventListener('change', (state) => {
          if (state === 'active') sb.auth.startAutoRefresh()
          else sb.auth.stopAutoRefresh()
        })
      }
      return sb
    })
    .catch((e) => {
      client = null
      throw Object.assign(e instanceof Error ? e : new Error(String(e)), { status: 0 })
    })
  return client
}

export async function accessToken(): Promise<string | null> {
  const sb = await getSupabase()
  return (await sb.auth.getSession()).data.session?.access_token ?? null
}
