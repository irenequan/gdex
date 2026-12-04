import { LinearGradient } from 'expo-linear-gradient'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api, TOKENS, type Daily } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C, R } from '@/lib/theme'
import { T } from './ui'

const weekday = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'narrow', timeZone: 'UTC' })
const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
function untilNext(iso: string) {
  const ms = Math.max(0, Date.parse(iso) - Date.now())
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000)
  return h ? `${h} h ${m} min` : `${m} min`
}
const dim = 'rgba(255,255,255,0.72)'

/** Case of the day: one practice case for everyone, a streak, and the longest streaks. */
export default function DailyCard({ leaders = true }: { leaders?: boolean }) {
  const { me } = useSession()
  const [d, setD] = useState<Daily | null>(null)
  const userId = me?.id
  const tokens = me?.tokens
  useFocusEffect(useCallback(() => {
    if (userId && tokens !== undefined) api.daily().then(setD).catch(() => setD(null)) // refetch when the balance changes after solving
  }, [userId, tokens]))
  if (!d) return null

  const done = d.status !== 'todo'
  const outcome = d.status === 'reviewed-before' ? 'You solved this case before.' : d.status === 'revealed' ? 'You viewed the answer today.'
    : d.matched ? '✓ You matched the verified diagnosis.' : 'Solved. See how others answered.'
  const open = () => router.push({ pathname: '/case/[id]', params: { id: d.case.id } })

  return (
    <LinearGradient colors={['#3b2b52', C.night, '#2f2747']} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.card}>
      <View style={{ gap: 6 }}>
        <T weight="medium" style={st.eyebrow}>CASE OF THE DAY · {longDate(d.date).toUpperCase()}</T>
        <T weight="medium" style={{ color: '#fff', fontSize: 21, lineHeight: 26 }}>{d.case.title}</T>
        <T style={{ color: dim, fontSize: 14 }}>{d.case.category} · {d.case.region}</T>
      </View>
      {done && <T weight="medium" style={{ color: d.matched ? '#bff0db' : '#fff' }}>{outcome}</T>}
      <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [st.btn, pressed && { opacity: 0.85 }]}>
        <T weight="medium" style={{ fontSize: 16 }}>{done ? 'See answer and discussion' : `Solve today’s case · +${TOKENS.daily} bonus`}</T>
      </Pressable>

      <View style={st.side}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T weight="light" style={{ color: '#fff', fontSize: 44, lineHeight: 48 }}>{d.streak}</T>
          <View>
            <T weight="medium" style={{ color: '#fff' }}>day streak</T>
            <T style={{ color: dim, fontSize: 13 }}>best {Math.max(d.best, d.streak)} · +{TOKENS.streakWeek} every 7 days</T>
          </View>
        </View>
        <View accessibilityLabel={`Last 7 days: ${d.week.filter((w) => w.answered).length} solved`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {d.week.map((w, i) => (
            <View key={w.date} style={{ alignItems: 'center', gap: 5 }}>
              <View style={[st.dot, w.answered && st.dotOn, i === 6 && st.dotToday]} />
              <T weight={i === 6 ? 'semi' : 'regular'} style={{ color: i === 6 ? '#fff' : dim, fontSize: 12 }}>{weekday(w.date)}</T>
            </View>
          ))}
        </View>
        {leaders && d.leaderboard.length > 0 && (
          <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)', paddingTop: 12 }}>
            <T weight="medium" style={st.eyebrow}>LONGEST STREAKS</T>
            {d.leaderboard.map((l) => (
              <View key={l.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <View style={{ flexShrink: 1 }}>
                  <T style={{ color: l.id === me?.id ? '#ffd3e6' : '#fff', fontSize: 14 }} numberOfLines={1}>{l.name}</T>
                  <T style={{ color: dim, fontSize: 12 }} numberOfLines={1}>{l.institution}</T>
                </View>
                <T weight="semi" style={{ color: '#fff' }}>{l.streak}</T>
              </View>
            ))}
          </View>
        )}
      </View>
      <T style={{ color: dim, fontSize: 13 }}>
        {d.players} solved today{d.matchedPct !== null ? ` · ${d.matchedPct}% matched` : ''} · next case in {untilNext(d.nextAt)}
      </T>
    </LinearGradient>
  )
}

const st = StyleSheet.create({
  card: { borderRadius: R.card, padding: 20, gap: 14, overflow: 'hidden' },
  eyebrow: { color: 'rgba(255,255,255,0.75)', fontSize: 11, letterSpacing: 1.4 },
  btn: { backgroundColor: C.white, borderRadius: R.pill, minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  side: { backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', borderRadius: 20, padding: 16, gap: 14 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)' },
  dotOn: { backgroundColor: C.pink, borderColor: C.pink },
  dotToday: { shadowColor: '#fff', shadowOpacity: 0.5, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
})
