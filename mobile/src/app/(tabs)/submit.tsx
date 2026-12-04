import AsyncStorage from '@react-native-async-storage/async-storage'
import { Image } from 'expo-image'
import * as ImagePicker from 'expo-image-picker'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Alert, Button, Card, Check, Chip, Eyebrow, Field, Glass, H1, H2, PickerField, Screen, T } from '@/components/ui'
import { AGES, api, assetUrl, CATEGORIES, DISTRIBUTION, FITZ, SEXES, TOKENS, type CaseDetail } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C, F } from '@/lib/theme'

interface Draft {
  title: string; ageRange: string; sex: string; fitzpatrick: string; category: string; history: string
  distribution: string[]; clinicalImages: string[]; dermoscopy: boolean; histoImages: string[]
  wsiLink: string; stains: string; differential: string; question: string
  deidentified: { noFaces: boolean; noIdentifiers: boolean; consent: boolean }
}
const EMPTY: Draft = {
  title: '', ageRange: '18–39', sex: 'Not stated', fitzpatrick: 'Not stated', category: 'Infectious', history: '',
  distribution: [], clinicalImages: [], dermoscopy: false, histoImages: [], wsiLink: '', stains: '',
  differential: '', question: '', deidentified: { noFaces: false, noIdentifiers: false, consent: false },
}
const draftKey = (id: string) => `gdex.draft.${id}`

function ImageSlot({ title, hint, urls, busy, onAdd, onRemove }: {
  title: string; hint: string; urls: string[]; busy: boolean; onAdd: () => void; onRemove: (u: string) => void
}) {
  return (
    <View style={{ gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onAdd} disabled={busy}
        style={({ pressed }) => [st.drop, pressed && { borderColor: C.accent, backgroundColor: C.accentSoft }]}>
        <T weight="semi" style={{ color: C.accent }}>{busy ? 'Uploading…' : title}</T>
        <T style={{ color: C.muted, fontSize: 14, textAlign: 'center' }}>{hint}</T>
      </Pressable>
      {urls.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {urls.map((u, i) => (
            <View key={u} style={st.thumb}>
              <Image source={{ uri: assetUrl(u)! }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove image ${i + 1}`} hitSlop={10} onPress={() => onRemove(u)} style={st.remove}>
                <T style={{ color: '#fff', fontSize: 14, lineHeight: 16 }}>×</T>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

export default function SubmitScreen() {
  const { me, refresh } = useSession()
  const [d, setD] = useState<Draft>(EMPTY)
  const [uploading, setUploading] = useState<'clin' | 'histo' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<CaseDetail | null>(null)

  useEffect(() => {
    if (!me) return
    AsyncStorage.getItem(draftKey(me.id)).then((raw) => setD(raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY))
  }, [me?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  async function pick(key: 'clinicalImages' | 'histoImages') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) { setError('Allow photo access to attach images.'); return }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8, base64: true })
    if (res.canceled) return
    setUploading(key === 'clinicalImages' ? 'clin' : 'histo')
    setError(null)
    try {
      const urls: string[] = []
      for (const a of res.assets) {
        const dataUrl = a.uri.startsWith('data:') ? a.uri : `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`
        urls.push((await api.upload(dataUrl)).url)
      }
      setD((p) => ({ ...p, [key]: [...p[key], ...urls] }))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploading(null)
    }
  }

  async function saveDraft() {
    await AsyncStorage.setItem(draftKey(me!.id), JSON.stringify(d))
    setNotice('Draft saved on this device.')
    setTimeout(() => setNotice(null), 2500)
  }

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      const c = await api.submitCase(d)
      await AsyncStorage.removeItem(draftKey(me!.id))
      setDone(c)
      setD(EMPTY)
      refresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <Screen>
        <Card>
          <Eyebrow>Submitted</Eyebrow>
          <H1 style={{ fontSize: 24, lineHeight: 30 }}>{done.title}</H1>
          <T style={{ color: C.ink2, lineHeight: 22 }}>
            Your case is waiting for an editor to check de-identification and image quality. You’ll get +{TOKENS.caseAccepted} tokens when it is accepted.
          </T>
          <Button title="View case" onPress={() => router.push({ pathname: '/case/[id]', params: { id: done.id } })} />
          <Button title="Submit another case" variant="secondary" onPress={() => setDone(null)} />
        </Card>
      </Screen>
    )
  }

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <H1>Submit a case</H1>
        <T style={{ color: C.ink2, lineHeight: 22 }}>Share a de-identified case for dermatopathology review. Trainees practice on it, and an attending verifies the answer.</T>
      </View>

      <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
        <T style={{ fontFamily: F.light, fontSize: 34, color: C.ink }}>+{TOKENS.caseAccepted}</T>
        <T style={{ flex: 1, fontSize: 14, color: C.ink2 }}>tokens when your case is accepted, +{TOKENS.grandRounds} more if it’s used at grand rounds.</T>
      </Glass>

      {error && <Alert kind="error">{error}</Alert>}

      <Card>
        <H2>1. Patient and history</H2>
        <Field label="Case title" value={d.title} onChangeText={(v) => set('title', v)} placeholder="e.g. Hypopigmented patches, 28M" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PickerField inRow label="Age range" value={d.ageRange} onChange={(v) => set('ageRange', v)} options={AGES} />
          <PickerField inRow label="Sex" value={d.sex} onChange={(v) => set('sex', v)} options={SEXES} />
        </View>
        <PickerField label="Fitzpatrick type" value={d.fitzpatrick} onChange={(v) => set('fitzpatrick', v)} options={FITZ} />
        <Field label="Clinical history" multiline value={d.history} onChangeText={(v) => set('history', v)} placeholder="Duration, symptoms, prior treatment…" />
        <View style={{ gap: 8 }}>
          <T weight="medium" style={{ fontSize: 14 }}>Distribution</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {DISTRIBUTION.map((o) => <Chip key={o} label={o} on={d.distribution.includes(o)} onPress={() => set('distribution', toggle(d.distribution, o))} />)}
          </View>
        </View>
      </Card>

      <Card>
        <H2>2. Images</H2>
        <T weight="medium" style={{ fontSize: 14 }}>Clinical images (Kodachromes)</T>
        <ImageSlot title="Add photos" hint="JPG or PNG · crop out faces and tattoos" urls={d.clinicalImages} busy={uploading === 'clin'}
          onAdd={() => pick('clinicalImages')} onRemove={(u) => set('clinicalImages', d.clinicalImages.filter((x) => x !== u))} />
        <Check label="Dermoscopy image included" on={d.dermoscopy} onPress={() => set('dermoscopy', !d.dermoscopy)} />
        <T weight="medium" style={{ fontSize: 14, marginTop: 4 }}>Histopathology</T>
        <ImageSlot title="Add H&E images" hint="or paste a whole-slide image link below" urls={d.histoImages} busy={uploading === 'histo'}
          onAdd={() => pick('histoImages')} onRemove={(u) => set('histoImages', d.histoImages.filter((x) => x !== u))} />
        <Field label="Whole-slide image link" value={d.wsiLink} onChangeText={(v) => set('wsiLink', v)} placeholder="https://…" keyboardType="url" autoCapitalize="none" />
        <Field label="Stains available" value={d.stains} onChangeText={(v) => set('stains', v)} placeholder="H&E, Fite-Faraco" />
      </Card>

      <Card>
        <H2>3. Your question</H2>
        <PickerField label="Category" value={d.category} onChange={(v) => set('category', v)} options={CATEGORIES} />
        <Field label="Working differential" value={d.differential} onChangeText={(v) => set('differential', v)} placeholder="e.g. Leprosy, vitiligo, pityriasis versicolor" />
        <Field label="What do you want reviewers to answer?" multiline value={d.question} onChangeText={(v) => set('question', v)} placeholder="e.g. Do the findings support leprosy?" />
      </Card>

      <Card style={{ gap: 4 }}>
        <H2 style={{ marginBottom: 6 }}>4. De-identification check</H2>
        <Check label="No faces, tattoos or identifying marks in images" on={d.deidentified.noFaces} onPress={() => set('deidentified', { ...d.deidentified, noFaces: !d.deidentified.noFaces })} />
        <Check label="Names, record numbers and dates removed from images and slide labels" on={d.deidentified.noIdentifiers} onPress={() => set('deidentified', { ...d.deidentified, noIdentifiers: !d.deidentified.noIdentifiers })} />
        <Check label="Consent obtained under my site’s policy" on={d.deidentified.consent} onPress={() => set('deidentified', { ...d.deidentified, consent: !d.deidentified.consent })} />
      </Card>

      {notice && <Alert kind="ok">{notice}</Alert>}
      <Button title="Submit for review" onPress={submit} busy={busy} disabled={!!uploading} />
      <Button title="Save draft" variant="white" onPress={saveDraft} />

      <Card>
        <H2>What happens next</H2>
        {['An editor checks de-identification and image quality.', 'The case opens in the review queue for fellows and trainees.', 'An attending verifies the diagnosis and teaching point.', 'The case joins the library and may be picked for grand rounds.'].map((t, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <T weight="semi" style={{ color: C.accent, width: 18 }}>{i + 1}.</T>
            <T style={{ flex: 1, color: C.ink2, lineHeight: 21 }}>{t}</T>
          </View>
        ))}
      </Card>
    </Screen>
  )
}

const st = StyleSheet.create({
  drop: { height: 110, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.mauve, borderRadius: 18, backgroundColor: C.field, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 12 },
  thumb: { width: 72, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: '#eee' },
  remove: { position: 'absolute', top: 3, right: 3, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(30,27,32,0.8)', alignItems: 'center', justifyContent: 'center' },
})
