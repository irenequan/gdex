import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { Alert, Avatar, Button, Chip, H1, s, T, TAB_BAR_SPACE } from '@/components/ui'
import { api, timeAgo, type ForumList, type ForumPostSummary } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C, F, R } from '@/lib/theme'

function PostCard({ p }: { p: ForumPostSummary }) {
  const spoiler = p.case?.practice && !p.case.solved
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${p.title}, by ${p.author.name}, ${p.commentCount} comments`}
      onPress={() => router.push({ pathname: '/forum/[id]', params: { id: p.id } })}
      style={({ pressed }) => [s.card, { gap: 10 }, pressed && { opacity: 0.85 }]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <T weight="medium" style={[s.badge, st.topic]}>{p.topic}</T>
        {p.case && <T numberOfLines={1} style={[s.badge, { backgroundColor: C.field, color: C.ink2, flexShrink: 1 }]}>Case: {p.case.title}</T>}
      </View>
      <T weight="medium" style={{ fontSize: 17, lineHeight: 23 }}>{p.title}</T>
      <T numberOfLines={2} style={{ color: C.ink2, lineHeight: 21 }}>
        {spoiler ? 'Discusses a practice case you haven’t solved yet. Open to read.' : p.excerpt}
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar name={p.author.name} size={28} />
        <T numberOfLines={1} style={{ flex: 1, fontSize: 13, color: C.muted }}>{p.author.name} · {timeAgo(p.createdAt)}</T>
        <T style={{ fontSize: 13, color: C.ink2 }}>💬 {p.commentCount}</T>
      </View>
    </Pressable>
  )
}

export default function ForumScreen() {
  const { me } = useSession()
  const [data, setData] = useState<ForumList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [topic, setTopic] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const userId = me?.id
  const load = useCallback(() => {
    if (!userId) return Promise.resolve()
    return api.forum({ topic, q: search }).then((d) => { setData(d); setError(null) }).catch((e) => setError(e.message))
  }, [userId, topic, search])
  useFocusEffect(useCallback(() => { load() }, [load]))

  const header = (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <H1>Forum</H1>
          <T style={{ color: C.ink2 }}>{data ? `${data.total} ${data.total === 1 ? 'post' : 'posts'} from the community` : 'Loading…'}</T>
        </View>
        <Button title="New post" onPress={() => router.push('/forum/new')} style={{ minHeight: 44, paddingHorizontal: 18 }} />
      </View>
      <TextInput accessibilityLabel="Search the forum" placeholder="Search posts and comments…" placeholderTextColor="#8a8496"
        value={q} onChangeText={(v) => { setQ(v); if (!v) setSearch('') }} onSubmitEditing={() => setSearch(q.trim())}
        returnKeyType="search" clearButtonMode="while-editing" style={st.search} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16 }}>
        <View style={{ width: 8 }} />
        <Chip radio label="All" on={!topic} onPress={() => setTopic('')} onGlass />
        {data?.topics.map((t) => (
          <Chip key={t} radio label={t} count={data.counts[t] ?? 0} on={topic === t} onPress={() => setTopic(topic === t ? '' : t)} onGlass />
        ))}
        <View style={{ width: 8 }} />
      </ScrollView>
      {error && <Alert kind="error">{error}</Alert>}
    </View>
  )

  return (
    <FlatList
      data={data?.posts ?? []}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PostCard p={item} />}
      ListHeaderComponent={header}
      ListEmptyComponent={data ? <T style={{ color: C.ink2, textAlign: 'center', padding: 24 }}>{topic || search ? 'No posts match.' : 'No posts yet. Start the first discussion.'}</T> : undefined}
      contentContainerStyle={{ padding: 16, paddingBottom: TAB_BAR_SPACE, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false) }} />}
    />
  )
}

const st = StyleSheet.create({
  topic: { backgroundColor: '#efe9fb', color: '#5a4a96' },
  search: { backgroundColor: C.glassStrong, borderRadius: R.pill, paddingHorizontal: 18, minHeight: 48, fontFamily: F.regular, fontSize: 16, color: C.ink },
})
