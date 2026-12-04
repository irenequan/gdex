import { Redirect } from 'expo-router'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import ProfileForm from '@/components/ProfileForm'
import { Alert, Button, Card, Eyebrow, H1, PickerField, T, Wordmark } from '@/components/ui'
import { api, type User } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C } from '@/lib/theme'

export default function WelcomeScreen() {
  const { me, signIn, error } = useSession()
  const insets = useSafeAreaInsets()
  const [mode, setMode] = useState<'create' | 'existing'>('create')
  const [users, setUsers] = useState<User[]>([])
  const [pick, setPick] = useState('')

  useEffect(() => { api.users().then(setUsers).catch(() => {}) }, [])
  if (me) return <Redirect href="/" />

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Wordmark size={34} tagline />
        </View>
        <View style={{ gap: 8 }}>
          <Eyebrow>Welcome</Eyebrow>
          <H1>Create your profile</H1>
          <T style={{ color: C.ink2, fontSize: 16, lineHeight: 23 }}>Share de-identified cases, review cases from partner sites, and earn tokens toward mentorship and equipment.</T>
        </View>
        {error && <Alert kind="error">{error}</Alert>}
        <Card>
          {mode === 'create' ? (
            <ProfileForm submitLabel="Create profile" onSubmit={async (p) => { const u = await api.register(p); await signIn(u.id) }} />
          ) : (
            <View style={{ gap: 16 }}>
              <PickerField label="Your profile" value={pick} onChange={setPick}
                options={[{ value: '', label: 'Select…' }, ...users.map((u) => ({ value: u.id, label: `${u.name} · ${u.institution}` }))]} />
              <Button title="Continue" disabled={!pick} onPress={() => signIn(pick)} />
            </View>
          )}
        </Card>
        {users.length > 0 && (
          <Button variant="white" title={mode === 'create' ? 'Already have a profile? Sign in' : 'Create a new profile'}
            onPress={() => setMode(mode === 'create' ? 'existing' : 'create')} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
