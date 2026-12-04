import { useState } from 'react'
import { View } from 'react-native'
import { ROLES, STAFF_ROLES, type ProfileInput } from '@/lib/api'
import { C } from '@/lib/theme'
import { Alert, Button, Chip, Field, T } from './ui'

export default function ProfileForm({ initial, submitLabel, onSubmit, onCancel }: {
  initial?: Partial<ProfileInput>
  submitLabel: string
  onSubmit: (p: ProfileInput) => Promise<void>
  onCancel?: () => void
}) {
  const [p, setP] = useState<ProfileInput>({ name: '', roles: [], institution: '', region: '', ...initial })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const toggle = (r: string) => setP((x) => ({ ...x, roles: x.roles.includes(r) ? x.roles.filter((y) => y !== r) : [...x.roles, r] }))

  return (
    <View style={{ gap: 16 }}>
      <Field label="Full name" value={p.name} onChangeText={(name) => setP({ ...p, name })} placeholder="e.g. Jordan Lee" autoComplete="name" textContentType="name" />
      <View style={{ gap: 8 }}>
        <T weight="medium" style={{ fontSize: 14, color: C.ink2 }}>Roles <T style={{ fontSize: 14, color: C.muted }}>(choose all that apply)</T></T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ROLES.map((r) => <Chip key={r} label={r} on={p.roles.includes(r)} onPress={() => toggle(r)} />)}
        </View>
        {p.roles.some((r) => STAFF_ROLES.includes(r)) && (
          <T style={{ fontSize: 13, color: C.muted, lineHeight: 18 }}>Editor and attending permissions (accepting and verifying cases) are switched on by the GDEx team after they confirm your role.</T>
        )}
      </View>
      <Field label="Institution" value={p.institution} onChangeText={(institution) => setP({ ...p, institution })} placeholder="e.g. Northwestern University" textContentType="organizationName" />
      <Field label="Country" value={p.region} onChangeText={(region) => setP({ ...p, region })} placeholder="e.g. United States" textContentType="countryName" />
      {error && <Alert kind="error">{error}</Alert>}
      <Button title={submitLabel} busy={busy} onPress={async () => {
        setBusy(true); setError(null)
        try { await onSubmit(p) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
      }} />
      {onCancel && <Button title="Cancel" variant="secondary" onPress={onCancel} />}
    </View>
  )
}
