import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, type ApiError, type Me, type ProfileInput } from './api'
import { getSupabase } from './supabase'

/** signedOut: show sign-in. needsProfile: signed in with Supabase but no GDEx profile yet. */
export type Status = 'loading' | 'signedOut' | 'needsProfile' | 'ready'

interface Session {
  status: Status
  me: Me | null
  /** the signed-in email, also known before the profile exists */
  email: string | null
  /** true once we know whether someone is signed in */
  ready: boolean
  error: string | null
  /** true after opening a password-reset link: ask for a new password */
  recovering: boolean
  finishRecovery: () => void
  refresh: () => Promise<void>
  createProfile: (p: ProfileInput) => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [me, setMe] = useState<Me | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [recovering, setRecovering] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const sb = await getSupabase()
      const session = (await sb.auth.getSession()).data.session
      if (!session) { setMe(null); setEmail(null); setStatus('signedOut'); setError(null); return }
      setEmail(session.user.email ?? null)
      const profile = await api.me()
      setMe(profile); setStatus('ready'); setError(null)
    } catch (e) {
      const err = e as ApiError
      if (err.needsProfile) { setMe(null); setStatus('needsProfile'); setError(null) }
      else if (err.status === 401) { setMe(null); setStatus('signedOut') }
      else { setError(err.status === undefined || err.status >= 500 ? err.message || 'Can’t reach the Global Dermatology Exchange server.' : err.message); setStatus((s) => (s === 'loading' ? 'signedOut' : s)) }
    }
  }, [])

  useEffect(() => {
    let unsubscribe = () => {}
    getSupabase()
      .then((sb) => {
        const { data } = sb.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') setRecovering(true)
          // Token refreshes don't change who is signed in.
          if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION') setTimeout(refresh, 0)
        })
        unsubscribe = () => data.subscription.unsubscribe()
      })
      .catch((e) => { setError((e as Error).message); setStatus('signedOut') })
    return () => unsubscribe()
  }, [refresh])

  const createProfile = async (p: ProfileInput) => { await api.register(p); await refresh() }
  const signOut = async () => { await (await getSupabase()).auth.signOut(); setMe(null); setStatus('signedOut') }

  return (
    <Ctx.Provider value={{ status, me, email, ready: status !== 'loading', error, recovering, finishRecovery: () => setRecovering(false), refresh, createProfile, signOut }}>
      {children}
    </Ctx.Provider>
  )
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession outside provider')
  return s
}
