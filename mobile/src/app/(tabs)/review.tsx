import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, View } from 'react-native'
import CaseCard from '@/components/CaseCard'
import CaseDetailView from '@/components/CaseDetailView'
import DailyCard from '@/components/DailyCard'
import { Alert, Card, Eyebrow, H1, H2, Screen, T } from '@/components/ui'
import { api, TOKENS, type CaseSummary } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C } from '@/lib/theme'

type Queue = { cases: CaseSummary[]; practice: CaseSummary[]; pendingAcceptance: CaseSummary[] }

export default function ReviewQueueScreen() {
  const { me } = useSession()
  const [q, setQ] = useState<Queue | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [skip, setSkip] = useState(0)

  const userId = me?.id
  useFocusEffect(useCallback(() => {
    if (!userId) return
    api.reviewQueue().then((d) => { setQ(d); setError(null) }).catch((e) => setError(e.message))
  }, [userId]))

  if (error) return <View style={{ padding: 16 }}><Alert kind="error">{error}</Alert></View>
  if (!q) return <T style={{ padding: 16, color: C.ink2 }}>Loading queue…</T>

  const pending = q.pendingAcceptance.length > 0 && (
    <Card style={{ gap: 8 }}>
      <T weight="medium">Waiting for editor check ({q.pendingAcceptance.length})</T>
      {q.pendingAcceptance.map((c) => (
        <Pressable key={c.id} accessibilityRole="link" onPress={() => router.push({ pathname: '/case/[id]', params: { id: c.id } })} style={{ minHeight: 40, justifyContent: 'center' }}>
          <T style={{ color: C.accent }}>{c.title} ›</T>
        </Pressable>
      ))}
    </Card>
  )

  if (!q.cases.length) {
    return (
      <Screen>
        {pending}
        <View style={{ gap: 6 }}>
          <H1>Review</H1>
          <T style={{ color: C.ink2, lineHeight: 22 }}>No open cases are waiting for you. Practice on verified cases instead: submit your answer, then compare it with the verified diagnosis.</T>
        </View>
        <DailyCard />
        <Card style={{ gap: 4 }}>
          <Eyebrow>Practice</Eyebrow>
          <H2>+{TOKENS.practice} per case, +{TOKENS.match} more if you match</H2>
        </Card>
        {q.practice.length === 0
          ? <T style={{ color: C.ink2, textAlign: 'center', padding: 24 }}>You’ve practiced every case. Check back soon.</T>
          : q.practice.map((c) => <CaseCard key={c.id} c={c} />)}
      </Screen>
    )
  }

  const idx = skip % q.cases.length
  const next = q.cases[idx]
  return (
    <CaseDetailView
      key={`${next.id}-${me?.id}`}
      id={next.id}
      top={
        <>
          {pending}
          <DailyCard leaders={false} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T style={{ color: C.ink2, fontSize: 14 }}>Case {idx + 1} of {q.cases.length} in your queue</T>
            {q.cases.length > 1 && (
              <Pressable accessibilityRole="button" onPress={() => setSkip((n) => n + 1)} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 4 }}>
                <T weight="medium" style={{ color: C.accent, fontSize: 14 }}>Skip ›</T>
              </Pressable>
            )}
          </View>
        </>
      }
    />
  )
}
