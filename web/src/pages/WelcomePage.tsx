import { useEffect, useState } from 'react'
import { api, type User } from '../api'
import { Wordmark } from '../components/Logo'
import ProfileForm from '../components/ProfileForm'
import { useSession } from '../session'

export default function WelcomePage() {
  const { signIn } = useSession()
  const [mode, setMode] = useState<'create' | 'existing'>('create')
  const [users, setUsers] = useState<User[]>([])
  const [pick, setPick] = useState('')

  useEffect(() => { api.users().then(setUsers).catch(() => {}) }, [])

  return (
    <main className="welcome">
      <div className="card" style={{ gap: 22 }}>
        <Wordmark size={40} tone="light" tagline />
        <div className="stack">
          <h1 className="h1 sm">Welcome, create your profile</h1>
          <p className="lede sm">Share de-identified cases, review cases from partner sites, and earn tokens toward mentorship and equipment.</p>
        </div>

        {mode === 'create' ? (
          <>
            <ProfileForm submitLabel="Create profile" onSubmit={async (p) => { const u = await api.register(p); await signIn(u.id) }} />
            {users.length > 0 && (
              <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setMode('existing')}>
                Already have a profile? Sign in
              </button>
            )}
          </>
        ) : (
          <form className="stack" style={{ gap: 16 }} onSubmit={(e) => { e.preventDefault(); if (pick) signIn(pick) }}>
            <label className="field">Your profile
              <select value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Select…</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.institution}</option>)}
              </select>
            </label>
            <div className="actions">
              <button type="button" className="btn" onClick={() => setMode('create')}>Create a new profile</button>
              <button type="submit" className="btn primary" disabled={!pick}>Continue</button>
            </div>
          </form>
        )}
      </div>
    </main>
  )
}
