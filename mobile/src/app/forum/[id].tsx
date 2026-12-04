import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Alert as Confirm, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Alert, Avatar, Button, Card, s, T, useHeaderSpace } from '@/components/ui'
import { api, timeAgo, type ForumAuthor, type ForumPost } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C } from '@/lib/theme'

function confirm(title: string, msg: string, action: string, onYes: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(msg)) onYes() }
  else Confirm.alert(title, msg, [{ text: 'Cancel', style: 'cancel' }, { text: action, style: 'destructive', onPress: onYes }])
}

function Byline({ a, at }: { a: ForumAuthor; at: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Avatar name={a.name} size={34} />
      <View style={{ flex: 1 }}>
        <T weight="medium">{a.name}</T>
        <T numberOfLines={1} style={{ fontSize: 13, color: C.muted }}>{[a.role, a.institution].filter(Boolean).join(' · ')} · {timeAgo(at)}</T>
      </View>
    </View>
  )
}

export default function ForumPostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { me } = useSession()
  const insets = useSafeAreaInsets()
  const headerSpace = useHeaderSpace()
  const [p, setP] = useState<ForumPost | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [showSpoiler, setShowSpoiler] = useState(false)

  const userId = me?.id
  useEffect(() => { if (userId) api.forumPost(id).then(setP).catch((e) => setError(e.message)) }, [id, userId])

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(null)
    try { await fn() } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  if (!p) return <View style={{ padding: 16, paddingTop: headerSpace }}>{error ? <Alert kind="error">{error}</Alert> : <T style={{ color: C.muted }}>Loading post…</T>}</View>

  const linked = p.case
  const hidden = !!linked?.practice && !linked.solved && !showSpoiler

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
        contentContainerStyle={{ padding: 16, paddingTop: headerSpace, paddingBottom: insets.bottom + 24, gap: 16 }}>
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <T weight="medium" style={[s.badge, { backgroundColor: '#efe9fb', color: '#5a4a96' }]}>{p.topic}</T>
            {linked && (
              <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/case/[id]', params: { id: linked.id } })} style={{ flexShrink: 1 }}>
                <T numberOfLines={1} style={[s.badge, { backgroundColor: C.field, color: C.accent }]}>Case: {linked.title} ›</T>
              </Pressable>
            )}
          </View>
          <T accessibilityRole="header" style={{ fontSize: 24, lineHeight: 30, letterSpacing: -0.3 }}>{p.title}</T>
          <Byline a={p.author} at={p.createdAt} />
          {hidden ? (
            <View style={{ gap: 10 }}>
              <Alert kind="info">This post discusses a practice case you haven’t solved yet, and may reveal the answer.</Alert>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button title="Solve it first" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/case/[id]', params: { id: linked!.id } })} />
                <Button title="Show anyway" variant="secondary" style={{ flex: 1 }} onPress={() => setShowSpoiler(true)} />
              </View>
            </View>
          ) : (
            <T selectable style={{ fontSize: 16, lineHeight: 24 }}>{p.body}</T>
          )}
          {p.canDelete && (
            <Pressable accessibilityRole="button" disabled={busy} hitSlop={8} style={{ alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center' }}
              onPress={() => confirm('Delete post?', 'Delete this post and all its comments? This can’t be undone.', 'Delete', () => run(async () => { await api.deletePost(p.id); router.back() }))}>
              <T weight="medium" style={{ color: C.err }}>Delete post</T>
            </Pressable>
          )}
        </Card>

        {!hidden && (
          <Card>
            <T accessibilityRole="header" weight="medium" style={{ fontSize: 17 }}>
              {p.comments.length ? `${p.comments.length} ${p.comments.length === 1 ? 'comment' : 'comments'}` : 'No comments yet'}
            </T>
            {p.comments.map((c) => (
              <View key={c.id} style={{ gap: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.line }}>
                <Byline a={c.author} at={c.createdAt} />
                <T selectable style={{ lineHeight: 22 }}>{c.body}</T>
                {c.canDelete && (
                  <Pressable accessibilityRole="button" disabled={busy} hitSlop={8} style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}
                    onPress={() => confirm('Delete comment?', 'Delete this comment?', 'Delete', () => run(async () => setP(await api.deleteComment(p.id, c.id))))}>
                    <T style={{ color: C.err, fontSize: 14 }}>Delete</T>
                  </Pressable>
                )}
              </View>
            ))}
            <View style={{ gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.line }}>
              <TextInput accessibilityLabel="Add a comment" placeholder="Add a comment…" placeholderTextColor="#8a8496" multiline maxLength={3000}
                value={reply} onChangeText={setReply} style={[s.input, { minHeight: 84, textAlignVertical: 'top' }]} />
              {error && <Alert kind="error">{error}</Alert>}
              <Button title="Comment" busy={busy} disabled={!reply.trim()}
                onPress={() => run(async () => { setP(await api.addComment(p.id, reply)); setReply('') })} />
            </View>
          </Card>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
