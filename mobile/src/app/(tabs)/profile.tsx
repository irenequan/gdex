import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Alert as RNAlert, Platform, View } from 'react-native'
import ProfileForm from '@/components/ProfileForm'
import { Alert, Avatar, Button, Card, Eyebrow, H1, H2, Progress, Screen, T, Tag } from '@/components/ui'
import { api, STAFF_ROLES, TOKENS, type Reward } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C } from '@/lib/theme'

function confirm(title: string, message: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`))
  return new Promise((resolve) => RNAlert.alert(title, message, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: 'Redeem', onPress: () => resolve(true) },
  ]))
}

export default function ProfileScreen() {
  const { me, refresh, signOut } = useSession()
  const [rewards, setRewards] = useState<Reward[]>([])
  const [editing, setEditing] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => { api.rewards().then(setRewards).catch(() => {}) }, [])
  useFocusEffect(useCallback(() => { refresh() }, [refresh]))
  if (!me) return null

  async function redeem(r: Reward) {
    if (!(await confirm('Redeem reward', `Spend ${r.cost} tokens on “${r.title}”?`))) return
    try { await api.redeem(r.id); setMsg({ ok: true, text: `Redeemed: ${r.title}. The program team will contact you.` }); refresh() }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
  }

  const stat = (n: number | string, label: string) => (
    <View style={{ flex: 1, backgroundColor: C.field, borderRadius: 16, padding: 12, alignItems: 'center' }}>
      <T weight="medium" style={{ fontSize: 22 }}>{n}</T><T style={{ fontSize: 12, color: C.muted }}>{label}</T>
    </View>
  )

  return (
    <Screen>
      <View style={{ gap: 4 }}><Eyebrow>Profile</Eyebrow><H1>{me.name}</H1></View>
      <Card>
        {editing ? (
          <ProfileForm initial={me} submitLabel="Save changes" onCancel={() => setEditing(false)}
            onSubmit={async (p) => { await api.updateMe(p); await refresh(); setEditing(false) }} />
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar name={me.name} size={60} />
              <View style={{ flex: 1, gap: 6 }}>
                <T style={{ color: C.ink2 }}>{me.institution}{me.region ? ` · ${me.region}` : ''}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{me.roles.map((r) => <Tag key={r} label={r} />)}</View>
              </View>
            </View>
            <T style={{ color: C.muted, fontSize: 13 }}>Signed in as {me.email}</T>
            {me.roles.some((r) => STAFF_ROLES.includes(r)) && !me.staff && (
              <T style={{ color: C.muted, fontSize: 13 }}>Editor and attending permissions are pending approval by the GDEx team.</T>
            )}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {stat(me.tokens, 'tokens')}{stat(me.stats.reviews, 'reviews')}{stat(me.stats.matched, 'matched')}
            </View>
            <Button title="Edit profile" variant="secondary" onPress={() => setEditing(true)} />
          </>
        )}
      </Card>
      <Card>
        <H2>Rewards</H2>
        <T style={{ color: C.muted, fontSize: 14 }}>Larger rewards need more tokens to qualify.</T>
        {rewards.map((r) => {
          const short = Math.max(0, r.cost - me.tokens)
          return (
            <View key={r.id} style={{ backgroundColor: C.field, borderRadius: 20, padding: 16, gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                <T weight="medium" style={{ flex: 1, fontSize: 16 }}>{r.title}</T>
                <T style={{ fontSize: 13 }}>{r.cost} tokens</T>
              </View>
              <T style={{ color: C.muted, fontSize: 14 }}>{r.description}</T>
              <Progress value={me.tokens} max={r.cost} label={`Progress to ${r.title}`} />
              <T style={{ color: C.muted, fontSize: 13 }}>{short ? `${short} more tokens to qualify` : 'You qualify'}</T>
              <Button title="Redeem" variant={short ? 'white' : 'primary'} disabled={!!short} onPress={() => redeem(r)} />
            </View>
          )
        })}
        {msg && <Alert kind={msg.ok ? 'ok' : 'error'}>{msg.text}</Alert>}
      </Card>
      <Card style={{ gap: 0 }}>
        <H2 style={{ marginBottom: 8 }}>How to earn</H2>
        {([['Accepted case', TOKENS.caseAccepted], ['Review an open case', TOKENS.review], ['Practice a teaching case', TOKENS.practice], ['Diagnosis matches', TOKENS.match]] as const).map(([l, n]) => (
          <View key={l} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.line }}>
            <T style={{ color: C.ink2 }}>{l}</T><T weight="medium" style={{ color: C.accent }}>+{n}</T>
          </View>
        ))}
      </Card>
      <Button title="Sign out" variant="white" onPress={signOut} />
    </Screen>
  )
}
