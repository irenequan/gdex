import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, loadUserId, saveUserId, type Me } from './api'

interface Session {
  me: Me | null
  /** true once we know whether this device has a profile */
  ready: boolean
  error: string | null
  refresh: () => Promise<void>
  signIn: (id: string) => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setMe(await api.me())
      setError(null)
    } catch (e) {
      const status = (e as { status?: number }).status
      if (status === 401) { await saveUserId(null); setMe(null) }
      else setError((e as Error).message)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    loadUserId().then((id) => (id ? refresh() : setReady(true)))
  }, [refresh])

  const signIn = async (id: string) => { await saveUserId(id); await refresh() }
  const signOut = async () => { await saveUserId(null); setMe(null) }

  return <Ctx.Provider value={{ me, ready, error, refresh, signIn, signOut }}>{children}</Ctx.Provider>
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession outside SessionProvider')
  return s
}
