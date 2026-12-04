import { Redirect } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import ProfileForm from '@/components/ProfileForm'
import { Alert, Button, Card, Eyebrow, Field, H1, T, Wordmark } from '@/components/ui'
import { useSession } from '@/lib/session'
import { getSupabase } from '@/lib/supabase'
import { C } from '@/lib/theme'

type Mode = 'signin' | 'signup' | 'reset'

const friendly = (msg: string) =>
  /rate limit|too many/i.test(msg) ? 'Too many emails sent. Wait a few minutes and try again.'
    : /error sending/i.test(msg) ? 'The sign-in email couldn’t be sent. Check the email (SMTP) settings in Supabase, or try again later.'
    : /invalid login/i.test(msg) ? 'That email and password don’t match.'
      : /email not confirmed/i.test(msg) ? 'This account’s email isn’t confirmed yet. Open the confirmation email, or ask the GDEx team to confirm it.'
        : /already registered|already been registered/i.test(msg) ? 'An account with this email already exists. Sign in instead.'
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
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (status === 'ready') return <Redirect href="/" />

  const addr = email.trim()
  const switchTo = (m: Mode) => { setMode(m); setError(null); setInfo(null) }

  const submit = async () => {
    setBusy(true); setError(null); setInfo(null)
    try {
      const sb = await getSupabase()
      if (mode === 'signin') {
        const { error: err } = await sb.auth.signInWithPassword({ email: addr, password })
        if (err) throw err
      } else if (mode === 'signup') {
        const r = await sb.auth.signUp({ email: addr, password })
        if (r.error) throw r.error
        // With "Confirm email" off in Supabase you're signed in straight away; otherwise a confirmation email is sent.
        if (!r.data.session) { setInfo(`Account created. Open the confirmation email sent to ${addr}, then sign in here.`); setMode('signin') }
      } else {
        const { error: err } = await sb.auth.resetPasswordForEmail(addr)
        if (err) throw err
        setInfo(`If ${addr} has an account, a reset link is on its way. Open it on the GDEx website to choose a new password, then sign in here.`)
      }
    } catch (e) {
      setError(friendly((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  let title: string
  let body: ReactNode
  if (status === 'needsProfile') {
    title = 'Create your profile'
    body = (
      <>
        <T style={{ color: C.ink2, lineHeight: 22 }}>Signed in as {signedInEmail}. This is shown on your cases, reviews and forum posts.</T>
        <Card><ProfileForm submitLabel="Create profile" onSubmit={createProfile} /></Card>
        <Link title="Use a different account" onPress={signOut} />
      </>
    )
  } else {
    title = mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Sign in'
    body = (
      <>
        <T style={{ color: C.ink2, fontSize: 16, lineHeight: 23 }}>Share de-identified cases, review cases from partner sites, and earn tokens toward mentorship and equipment.</T>
        <Card>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
            autoComplete="email" textContentType="emailAddress" placeholder="you@institution.edu" />
          {mode !== 'reset' && (
            <Field label={mode === 'signup' ? 'Password (at least 8 characters)' : 'Password'} value={password} onChangeText={setPassword} secureTextEntry
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} textContentType={mode === 'signup' ? 'newPassword' : 'password'} />
          )}
          {(error || sessionError) && <Alert kind="error">{error || sessionError}</Alert>}
          {info && <Alert kind="ok">{info}</Alert>}
          <Button busy={busy} disabled={!addr.includes('@') || (mode !== 'reset' && password.length < (mode === 'signup' ? 8 : 1))} onPress={submit}
            title={mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Email me a reset link'} />
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {mode === 'signin' ? <Link title="New here? Create an account" onPress={() => switchTo('signup')} /> : <Link title="Back to sign in" onPress={() => switchTo('signin')} />}
          {mode === 'signin' && <Link title="Forgot password?" onPress={() => switchTo('reset')} />}
        </View>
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
