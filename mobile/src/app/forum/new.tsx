import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Alert, Button, Card, Chip, Field, PickerField, T, useHeaderSpace } from '@/components/ui'
import { api, type CaseSummary } from '@/lib/api'
import { C } from '@/lib/theme'

const TOPICS = ['Case discussion', 'Question', 'Resources', 'Events', 'General']

export default function NewPostScreen() {
  const insets = useSafeAreaInsets()
  const headerSpace = useHeaderSpace()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [topic, setTopic] = useState(TOPICS[0])
  const [caseId, setCaseId] = useState('')
  const [cases, setCases] = useState<CaseSummary[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { api.cases({}).then((d) => setCases(d.cases)).catch(() => {}) }, [])

  async function submit() {
    setBusy(true); setError(null)
    try {
      const p = await api.createPost({ title, body, topic, caseId: caseId || undefined })
      router.replace({ pathname: '/forum/[id]', params: { id: p.id } })
    } catch (e) { setError((e as Error).message); setBusy(false) }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: headerSpace, paddingBottom: insets.bottom + 24, gap: 16 }}>
        <Card>
          <Field label="Title" value={title} onChangeText={setTitle} maxLength={140} placeholder="Ask a question or start a discussion" />
          <View style={{ gap: 8 }}>
            <T weight="medium" style={{ fontSize: 14, color: C.ink2 }}>Topic</T>
            <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {TOPICS.map((t) => <Chip key={t} radio label={t} on={topic === t} onPress={() => setTopic(t)} />)}
            </View>
          </View>
          <Field label="Post" value={body} onChangeText={setBody} multiline maxLength={5000} style={{ minHeight: 150 }}
            placeholder="Share context, what you’ve tried, and what you’d like input on." />
          <PickerField label="Link a case (optional)" value={caseId} onChange={setCaseId}
            options={[{ value: '', label: 'No case' }, ...cases.map((c) => ({ value: c.id, label: c.title }))]} />
          <Alert kind="info">Don’t include names, dates of birth, record numbers or identifiable photos. Discussing a practice case can reveal its answer to others.</Alert>
          {error && <Alert kind="error">{error}</Alert>}
          <Button title="Post" busy={busy} disabled={!title.trim() || !body.trim()} onPress={submit} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
