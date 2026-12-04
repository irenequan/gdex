import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getUserId, setUserId, type Me } from './api'

interface Session {
  me: Me | null
  /** true once we know whether this browser has a profile */
  ready: boolean
  error: string | null
  refresh: () => Promise<void>
  signIn: (id: string) => Promise<void>
  signOut: () => void
}

const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!getUserId()) { setMe(null); setReady(true); return }
    try {
      setMe(await api.me())
      setError(null)
    } catch (e) {
      if ((e as { status?: number }).status === 401) { setUserId(null); setMe(null) }
      else setError('Can’t reach the Global Dermatology Exchange server.')
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const signIn = async (id: string) => { setUserId(id); await refresh() }
  const signOut = () => { setUserId(null); setMe(null) }

  return <Ctx.Provider value={{ me, ready, error, refresh, signIn, signOut }}>{children}</Ctx.Provider>
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession outside provider')
  return s
}
