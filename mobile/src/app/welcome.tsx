import { Redirect } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import ProfileForm from '@/components/ProfileForm'
import { Alert, Button, Card, Eyebrow, Field, H1, s, T, Wordmark } from '@/components/ui'
import { useSession } from '@/lib/session'
import { getSupabase } from '@/lib/supabase'
import { C, F, R } from '@/lib/theme'

type Method = 'code' | 'password'
type PwMode = 'signin' | 'signup' | 'reset'
type Pending = { email: string; type: 'email' | 'signup' | 'recovery' } | null

const friendly = (msg: string) =>
  /rate limit|too many/i.test(msg) ? 'Too many emails sent. Wait a few minutes and try again.'
    : /error sending/i.test(msg) ? 'The sign-in email couldn’t be sent. Check the email (SMTP) settings in Supabase, or try again later.'
    : /invalid login/i.test(msg) ? 'That email and password don’t match.'
      : /expired|invalid.*(otp|token)/i.test(msg) ? 'That code is wrong or has expired. Request a new one.'
        : msg

function Link({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
      <T weight="medium" style={{ color: C.accent, opacity: disabled ? 0.5 : 1 }}>{title}</T>
    </Pressable>
  )
}

export default function WelcomeScreen() {
  const { status, email: signedInEmail, error: sessionError, createProfile, signOut } = useSession()
  const insets = useSafeAreaInsets()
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

  if (status === 'ready' && newPassword === null) return <Redirect href="/" />

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(null); setInfo(null)
    try { await fn() } catch (e) { setError(friendly((e as Error).message)) } finally { setBusy(false) }
  }
  const check = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message) }
  const addr = email.trim()

  const sendCode = (type: 'email' | 'recovery', to = addr) => run(async () => {
    const sb = await getSupabase()
    check(type === 'email' ? await sb.auth.signInWithOtp({ email: to, options: { shouldCreateUser: true } }) : await sb.auth.resetPasswordForEmail(to))
    setPending({ email: to, type }); setCode('')
  })

  const submit = () => {
    if (method === 'code') return sendCode('email')
    if (pwMode === 'reset') return sendCode('recovery')
    return run(async () => {
      const sb = await getSupabase()
      if (pwMode === 'signin') return check(await sb.auth.signInWithPassword({ email: addr, password }))
      const r = await sb.auth.signUp({ email: addr, password })
      check(r)
      if (!r.data.session) { setPending({ email: addr, type: 'signup' }); setInfo(null) }
    })
  }

  const verify = () => pending && run(async () => {
    const sb = await getSupabase()
    check(await sb.auth.verifyOtp({ email: pending.email, token: code.trim(), type: pending.type }))
    if (pending.type === 'recovery') setNewPassword('')
  })

  const savePassword = () => run(async () => {
    const sb = await getSupabase()
    check(await sb.auth.updateUser({ password: newPassword ?? '' }))
    setNewPassword(null); setPending(null)
  })

  const alerts = (
    <>
      {(error || sessionError) && <Alert kind="error">{error || sessionError}</Alert>}
      {info && <Alert kind="ok">{info}</Alert>}
    </>
  )

  let title: string
  let body: ReactNode
  if (status === 'needsProfile' && newPassword === null) {
    title = 'Create your profile'
    body = (
      <>
        <T style={{ color: C.ink2, lineHeight: 22 }}>Signed in as {signedInEmail}. This is shown on your cases, reviews and forum posts.</T>
        <Card><ProfileForm submitLabel="Create profile" onSubmit={createProfile} /></Card>
        <Link title="Use a different account" onPress={signOut} />
      </>
    )
  } else if (newPassword !== null) {
    title = 'Choose a new password'
    body = (
      <Card>
        <Field label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
        {alerts}
        <Button title="Save password" busy={busy} disabled={newPassword.length < 8} onPress={savePassword} />
      </Card>
    )
  } else if (pending) {
    title = 'Check your email'
    body = (
      <>
        <T style={{ color: C.ink2, lineHeight: 22 }}>
          {pending.type === 'signup'
            ? `We emailed ${pending.email}. Open the confirmation link (on any device) to activate your account, then come back and sign in with your password.`
            : `We emailed ${pending.email}. If the email has a 6-digit code, enter it below. Sign-in links can’t open this app; if you only got a link, use Password instead.`}
        </T>
        <Card>
          <TextInput accessibilityLabel="Code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad"
            autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10} autoFocus placeholder="123456" placeholderTextColor="#8a8496"
            style={[s.input, st.code]} />
          {alerts}
          <Button title="Continue" busy={busy} disabled={code.length < 6} onPress={verify} />
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Link title="Different email" onPress={() => { setPending(null); setInfo(null); setError(null) }} />
          {pending.type !== 'signup' && <Link title="Send a new code" disabled={busy} onPress={() => sendCode(pending.type === 'recovery' ? 'recovery' : 'email', pending.email)} />}
        </View>
      </>
    )
  } else {
    title = method === 'password' && pwMode === 'signup' ? 'Create your account' : method === 'password' && pwMode === 'reset' ? 'Reset your password' : 'Sign in'
    body = (
      <>
        <T style={{ color: C.ink2, fontSize: 16, lineHeight: 23 }}>Share de-identified cases, review cases from partner sites, and earn tokens toward mentorship and equipment.</T>
        <View accessibilityRole="tablist" style={st.seg}>
          {(['code', 'password'] as const).map((m) => (
            <Pressable key={m} accessibilityRole="tab" accessibilityState={{ selected: method === m }} onPress={() => { setMethod(m); setError(null) }}
              style={[st.segItem, method === m && { backgroundColor: C.accent }]}>
              <T weight="medium" style={{ color: method === m ? '#fff' : C.ink }}>{m === 'code' ? 'Email code' : 'Password'}</T>
            </Pressable>
          ))}
        </View>
        <Card>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
            autoComplete="email" textContentType="emailAddress" placeholder="you@institution.edu" />
          {method === 'password' && pwMode !== 'reset' && (
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry
              autoComplete={pwMode === 'signup' ? 'new-password' : 'current-password'} textContentType={pwMode === 'signup' ? 'newPassword' : 'password'} />
          )}
          {method === 'code' && <T style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>Works when your email contains a 6-digit code. If you only get links, use Password: create an account, confirm it from the email, then sign in here.</T>}
          {alerts}
          <Button busy={busy} disabled={!addr.includes('@') || (method === 'password' && pwMode !== 'reset' && password.length < (pwMode === 'signup' ? 8 : 1))} onPress={submit}
            title={method === 'code' ? 'Email me a code' : pwMode === 'signin' ? 'Sign in' : pwMode === 'signup' ? 'Create account' : 'Email me a reset code'} />
        </Card>
        {method === 'password' && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {pwMode !== 'signin' ? <Link title="Back to sign in" onPress={() => setPwMode('signin')} /> : <Link title="Create an account" onPress={() => setPwMode('signup')} />}
            {pwMode === 'signin' && <Link title="Forgot password?" onPress={() => setPwMode('reset')} />}
          </View>
        )}
      </>
    )
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32, gap: 18 }} keyboardShouldPersistTaps="handled">
        <Wordmark size={34} tagline />
        <View style={{ gap: 8 }}>
          <Eyebrow>Welcome</Eyebrow>
          <H1>{title}</H1>
        </View>
        {body}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const st = StyleSheet.create({
  seg: { flexDirection: 'row', alignSelf: 'flex-start', gap: 4, padding: 4, borderRadius: R.pill, backgroundColor: C.glassStrong },
  segItem: { paddingHorizontal: 16, minHeight: 40, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  code: { fontFamily: F.medium, fontSize: 22, letterSpacing: 6, textAlign: 'center' },
})
