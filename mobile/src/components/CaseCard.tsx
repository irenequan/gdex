import { Image } from 'expo-image'
import { Link } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { assetUrl, TOKENS, type CaseSummary } from '@/lib/api'
import { C, R } from '@/lib/theme'
import { Badge, T, Tag } from './ui'

function Panel({ uri, color, label }: { uri: string | null; color: string; label: string }) {
  return (
    <View style={[st.panel, { backgroundColor: color }]}>
      {uri && <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />}
      <T style={st.tag}>{label}</T>
    </View>
  )
}

export default function CaseCard({ c }: { c: CaseSummary }) {
  const practice = c.status === 'verified' || c.status === 'teaching'
  const tokenText = c.status === 'open' ? `+${TOKENS.review} to review` : c.status === 'pending' ? 'Awaiting editor' : `Practice · +${TOKENS.practice}`
  return (
    <Link href={{ pathname: '/case/[id]', params: { id: c.id } }} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`${c.title}, ${c.site}`} style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]}>
        <View style={{ flexDirection: 'row', height: 120, gap: 6, padding: 6 }}>
          <Panel uri={assetUrl(c.thumb.clinical)} color={c.colors.clin} label="Clinical" />
          <Panel uri={assetUrl(c.thumb.histo)} color={c.colors.he} label="H&E" />
        </View>
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Badge status={c.status} />
            <Tag label={c.category} />
            {c.source && <Tag label={c.program || 'Gorgas Course'} dark />}
          </View>
          <T weight="medium" style={{ fontSize: 18, lineHeight: 23 }}>{c.title}</T>
          <T style={{ fontSize: 14, color: C.muted }}>{c.site} · {c.region}</T>
          <T style={{ fontSize: 14, color: C.muted }}>{c.ageRange} · {c.sex} · Fitzpatrick {c.fitzpatrick}</T>
          <View style={st.foot}>
            <T style={{ fontSize: 14, color: C.ink2 }}>{c.reviewCount} {c.reviewCount === 1 ? 'review' : 'reviews'}</T>
            <T weight="medium" style={{ fontSize: 14, color: practice || c.status === 'open' ? C.accent : C.muted }}>{tokenText}</T>
          </View>
        </View>
      </Pressable>
    </Link>
  )
}

const st = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: R.card, overflow: 'hidden', shadowColor: '#363060', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  panel: { flex: 1, justifyContent: 'flex-end', padding: 8, borderRadius: 18, overflow: 'hidden' },
  tag: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.9)', color: C.ink2, fontSize: 12, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  foot: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, marginTop: 2 },
})
