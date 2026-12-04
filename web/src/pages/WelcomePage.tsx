import { useState, type FormEvent, type ReactNode } from 'react'
import { Wordmark } from '../components/Logo'
import ProfileForm from '../components/ProfileForm'
import { useSession } from '../session'
import { getSupabase } from '../supabase'

type Method = 'code' | 'password'
type PwMode = 'signin' | 'signup' | 'reset'
/** What the 6-digit code we're waiting for will do. */
type Pending = { email: string; type: 'email' | 'signup' | 'recovery' } | null

const friendly = (msg: string) =>
  /rate limit|too many/i.test(msg) ? 'Too many emails sent. Wait a few minutes and try again.'
    : /error sending/i.test(msg) ? 'The sign-in email couldn’t be sent. Check the email (SMTP) settings in Supabase, or try again later.'
    : /invalid login/i.test(msg) ? 'That email and password don’t match.'
      : /expired|invalid.*(otp|token)/i.test(msg) ? 'That code is wrong or has expired. Request a new one.'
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
  const [method, setMethod] = useState<Method>('code')
  const [pwMode, setPwMode] = useState<PwMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState<Pending>(null)
  const [newPassword, setNewPassword] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(null); setInfo(null)
    try { await fn() } catch (e) { setError(friendly((e as Error).message)) } finally { setBusy(false) }
  }
  const check = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message) }

  const sendCode = (type: 'email' | 'recovery', addr = email) => run(async () => {
    const sb = await getSupabase()
    check(type === 'email'
      ? await sb.auth.signInWithOtp({ email: addr.trim(), options: { shouldCreateUser: true, emailRedirectTo: window.location.origin } })
      : await sb.auth.resetPasswordForEmail(addr.trim(), { redirectTo: window.location.origin }))
    setPending({ email: addr.trim(), type }); setCode('')
    setInfo(null)
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (method === 'code') return sendCode('email')
    if (pwMode === 'reset') return sendCode('recovery')
    return run(async () => {
      const sb = await getSupabase()
      if (pwMode === 'signin') return check(await sb.auth.signInWithPassword({ email: email.trim(), password }))
      const r = await sb.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } })
      check(r)
      if (!r.data.session) { setPending({ email: email.trim(), type: 'signup' }); setInfo(null) }
    })
  }

  const verify = (e: FormEvent) => {
    e.preventDefault()
    if (!pending) return
    run(async () => {
      const sb = await getSupabase()
      check(await sb.auth.verifyOtp({ email: pending.email, token: code.trim(), type: pending.type }))
      if (pending.type === 'recovery') setNewPassword('')
    })
  }

  const savePassword = (e: FormEvent) => {
    e.preventDefault()
    run(async () => {
      const sb = await getSupabase()
      check(await sb.auth.updateUser({ password: newPassword ?? '' }))
      setNewPassword(null); setPending(null)
    })
  }

  const alerts = (
    <>
      {(error || sessionError) && <div className="alert error" role="alert">{error || sessionError}</div>}
      {info && <div className="alert ok" role="status">{info}</div>}
    </>
  )

  if (newPassword !== null) {
    return (
      <Shell>
        <div className="stack"><h1 className="h1 sm">Choose a new password</h1></div>
        <form className="stack" style={{ gap: 16 }} onSubmit={savePassword}>
          <label className="field">New password
            <input type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </label>
          {alerts}
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
        </form>
      </Shell>
    )
  }

  if (pending) {
    return (
      <Shell>
        <div className="stack">
          <h1 className="h1 sm">Check your email</h1>
          <p className="lede sm">
            We emailed <strong>{pending.email}</strong>. {pending.type === 'signup'
              ? 'Click the confirmation link in the email to activate your account, then sign in with your password.'
              : 'Click the link in the email (open it in this browser) and you’ll be signed in here.'}{' '}
            If the email shows a 6-digit code instead, enter it below. It can take a minute to arrive; check spam too.
          </p>
        </div>
        <form className="stack" style={{ gap: 16 }} onSubmit={verify}>
          <label className="field">Code (if your email has one)
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required autoFocus
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" style={{ letterSpacing: '0.3em', fontSize: 20 }} />
          </label>
          {alerts}
          <button className="btn primary" disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Continue'}</button>
        </form>
        <div className="actions" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn ghost" onClick={() => { setPending(null); setInfo(null); setError(null) }}>Use a different email</button>
          {pending.type !== 'signup' && <button type="button" className="btn ghost" disabled={busy} onClick={() => sendCode(pending.type === 'recovery' ? 'recovery' : 'email', pending.email)}>Send a new code</button>}
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="stack">
        <h1 className="h1 sm">{method === 'password' && pwMode === 'signup' ? 'Create your account' : method === 'password' && pwMode === 'reset' ? 'Reset your password' : 'Sign in'}</h1>
        <p className="lede sm">Share de-identified cases, review cases from partner sites, and earn tokens toward mentorship and equipment.</p>
      </div>
      <div className="seg" role="group" aria-label="Sign-in method" style={{ alignSelf: 'flex-start' }}>
        <button type="button" aria-pressed={method === 'code'} onClick={() => { setMethod('code'); setError(null) }}>Email link</button>
        <button type="button" aria-pressed={method === 'password'} onClick={() => { setMethod('password'); setError(null) }}>Password</button>
      </div>
      <form className="stack" style={{ gap: 16 }} onSubmit={submit}>
        <label className="field">Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@institution.edu" />
        </label>
        {method === 'password' && pwMode !== 'reset' && (
          <label className="field">Password
            <input type="password" required minLength={pwMode === 'signup' ? 8 : 1} autoComplete={pwMode === 'signup' ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {method === 'code' && <p className="muted" style={{ margin: 0, fontSize: 14 }}>We’ll email you a sign-in link (or code). New here? The same email creates your account.</p>}
        {alerts}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait…' : method === 'code' ? 'Email me a sign-in link' : pwMode === 'signin' ? 'Sign in' : pwMode === 'signup' ? 'Create account' : 'Email me a reset link'}
        </button>
      </form>
      {method === 'password' && (
        <div className="actions" style={{ justifyContent: 'space-between' }}>
          {pwMode !== 'signin'
            ? <button type="button" className="btn ghost" onClick={() => setPwMode('signin')}>Back to sign in</button>
            : <button type="button" className="btn ghost" onClick={() => setPwMode('signup')}>Create an account</button>}
          {pwMode === 'signin' && <button type="button" className="btn ghost" onClick={() => setPwMode('reset')}>Forgot password?</button>}
        </div>
      )}
    </Shell>
  )
}
