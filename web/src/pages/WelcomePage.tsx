import { useState, type FormEvent, type ReactNode } from 'react'
import { Wordmark } from '../components/Logo'
import ProfileForm from '../components/ProfileForm'
import { useSession } from '../session'
import { getSupabase } from '../supabase'

type Mode = 'signin' | 'signup' | 'reset'

const friendly = (msg: string) =>
  /rate limit|too many/i.test(msg) ? 'Too many emails sent. Wait a few minutes and try again.'
    : /error sending/i.test(msg) ? 'The sign-in email couldn’t be sent. Check the email (SMTP) settings in Supabase, or try again later.'
    : /invalid login/i.test(msg) ? 'That email and password don’t match.'
      : /email not confirmed/i.test(msg) ? 'This account’s email isn’t confirmed yet. Open the confirmation email, or ask the GDEx team to confirm it.'
        : /already registered|already been registered/i.test(msg) ? 'An account with this email already exists. Sign in instead.'
          : msg

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="welcome">
      <div className="card" style={{ gap: 22 }}>
        <Wordmark size={40} tone="light" tagline />
        {children}
      </div>
    </main>
  )
}

/** Opened a password-reset link: choose a new password. */
export function NewPasswordPage() {
  const { finishRecovery } = useSession()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    const { error: err } = await (await getSupabase()).auth.updateUser({ password })
    setBusy(false)
    if (err) setError(friendly(err.message)); else finishRecovery()
  }
  return (
    <Shell>
      <div className="stack"><h1 className="h1 sm">Choose a new password</h1></div>
      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <label className="field">New password
          <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <div className="alert error" role="alert">{error}</div>}
        <button className="btn primary" disabled={busy || password.length < 8}>{busy ? 'Saving…' : 'Save password'}</button>
      </form>
    </Shell>
  )
}

/** Signed in with Supabase, but no GDEx profile yet. */
export function CreateProfilePage() {
  const { email, createProfile, signOut } = useSession()
  return (
    <Shell>
      <div className="stack">
        <h1 className="h1 sm">Create your profile</h1>
        <p className="lede sm">Signed in as {email}. Tell colleagues who you are; this is shown on your cases, reviews and forum posts.</p>
      </div>
      <ProfileForm submitLabel="Create profile" onSubmit={createProfile} />
      <button type="button" className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={signOut}>Use a different account</button>
    </Shell>
  )
}

export default function WelcomePage() {
  const { error: sessionError } = useSession()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const switchTo = (m: Mode) => { setMode(m); setError(null); setInfo(null) }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null); setInfo(null)
    try {
      const sb = await getSupabase()
      const addr = email.trim()
      if (mode === 'signin') {
        const { error: err } = await sb.auth.signInWithPassword({ email: addr, password })
        if (err) throw err
      } else if (mode === 'signup') {
        const r = await sb.auth.signUp({ email: addr, password, options: { emailRedirectTo: window.location.origin } })
        if (r.error) throw r.error
        // With "Confirm email" off in Supabase you're signed in straight away; otherwise a confirmation email is sent.
        if (!r.data.session) { setInfo(`Account created. Open the confirmation email sent to ${addr}, then sign in here.`); setMode('signin') }
      } else {
        const { error: err } = await sb.auth.resetPasswordForEmail(addr, { redirectTo: window.location.origin })
        if (err) throw err
        setInfo(`If ${addr} has an account, a reset link is on its way. Open it in this browser to choose a new password.`)
      }
    } catch (err) {
      setError(friendly((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell>
      <div className="stack">
        <h1 className="h1 sm">{mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Sign in'}</h1>
        <p className="lede sm">Share de-identified cases, review cases from partner sites, and earn tokens toward mentorship and equipment.</p>
      </div>
      <form className="stack" style={{ gap: 16 }} onSubmit={submit}>
        <label className="field">Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@institution.edu" />
        </label>
        {mode !== 'reset' && (
          <label className="field">Password{mode === 'signup' && <span className="muted" style={{ fontWeight: 400 }}> (at least 8 characters)</span>}
            <input type="password" required minLength={mode === 'signup' ? 8 : 1} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {(error || sessionError) && <div className="alert error" role="alert">{error || sessionError}</div>}
        {info && <div className="alert ok" role="status">{info}</div>}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Email me a reset link'}
        </button>
      </form>
      <div className="actions" style={{ justifyContent: 'space-between' }}>
        {mode === 'signin'
          ? <button type="button" className="btn ghost" onClick={() => switchTo('signup')}>New here? Create an account</button>
          : <button type="button" className="btn ghost" onClick={() => switchTo('signin')}>Back to sign in</button>}
        {mode === 'signin' && <button type="button" className="btn ghost" onClick={() => switchTo('reset')}>Forgot password?</button>}
      </div>
    </Shell>
  )
}
