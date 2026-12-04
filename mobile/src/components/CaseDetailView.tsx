import { Image } from 'expo-image'
import * as WebBrowser from 'expo-web-browser'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Alert as Confirm, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { api, assetUrl, PATTERNS, REVIEW_STAINS, ROLES, TOKENS, type CaseDetail } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C, F, R } from '@/lib/theme'
import { Alert, Badge, Button, Card, Chip, Eyebrow, Field, H1, H2, PickerField, T, Tag, TAB_BAR_SPACE, useHeaderSpace } from './ui'

const MAGS = [{ label: '4×', scale: 1 }, { label: '10×', scale: 1.8 }, { label: '20×', scale: 2.8 }, { label: '40×', scale: 4 }]

function Viewer({ c }: { c: CaseDetail }) {
  const slides = [
    ...c.histoImages.map((u) => ({ url: assetUrl(u), kind: 'H&E', color: c.colors.he, caption: c.captions?.[u] })),
    ...c.clinicalImages.map((u) => ({ url: assetUrl(u), kind: 'Clinical', color: c.colors.clin, caption: c.captions?.[u] })),
  ]
  const list: { url: string | null; kind: string; color: string; caption?: string }[] = slides.length ? slides : [{ url: null, kind: 'H&E', color: c.colors.he }, { url: null, kind: 'Clinical', color: c.colors.clin }]
  const [i, setI] = useState(0)
  const [mag, setMag] = useState(0)
  const cur = list[Math.min(i, list.length - 1)]
  const same = list.filter((x) => x.kind === cur.kind)

  return (
    <Card style={{ padding: 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <T weight="semi" style={{ flexShrink: 1 }}>{cur.caption ?? `${cur.kind} · ${same.indexOf(cur) + 1} of ${same.length}`}</T>
        <View accessibilityRole="radiogroup" accessibilityLabel="Magnification" style={{ flexDirection: 'row', gap: 4 }}>
          {MAGS.map((m, k) => (
            <Pressable key={m.label} accessibilityRole="radio" accessibilityState={{ selected: mag === k, disabled: !cur.url }} disabled={!cur.url}
              onPress={() => setMag(k)} style={[st.mag, mag === k && { backgroundColor: C.accent, borderColor: C.accent }, !cur.url && { opacity: 0.5 }]}>
              <T style={{ fontSize: 13, color: mag === k ? '#fff' : C.ink }}>{m.label}</T>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={[st.viewer, { backgroundColor: cur.color }]}>
        {cur.url ? (
          <ScrollView maximumZoomScale={6} minimumZoomScale={1} centerContent contentContainerStyle={{ flexGrow: 1 }} style={{ alignSelf: 'stretch' }}>
            <Image source={{ uri: cur.url }} style={{ width: '100%', height: 260, transform: [{ scale: MAGS[mag].scale }] }} contentFit="contain"
              accessibilityLabel={cur.caption ?? `${cur.kind} image`} />
          </ScrollView>
        ) : (
          <T style={st.placeholder}>{c.source && !slides.length ? `Images are on the ${c.source.label} page` : `No ${cur.kind === 'H&E' ? 'H&E' : 'clinical'} images uploaded yet`}</T>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {list.map((x, k) => (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={x.caption ?? `${x.kind} image ${k + 1}`} accessibilityState={{ selected: k === i }}
            onPress={() => { setI(k); setMag(0) }} style={[st.slide, { backgroundColor: x.color }, k === i && { borderColor: C.accent }]}>
            {x.url && <Image source={{ uri: x.url }} style={StyleSheet.absoluteFill} contentFit="cover" />}
          </Pressable>
        ))}
      </ScrollView>
      {!!c.imageCredit && <T style={{ fontSize: 12, color: C.muted }}>{c.imageCredit}</T>}
      {!!c.wsiLink && (
        <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(c.wsiLink)} style={{ minHeight: 36, justifyContent: 'center' }}>
          <T weight="medium" style={{ color: C.accent }}>Open whole-slide viewer ↗</T>
        </Pressable>
      )}
      {c.source && (
        <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(c.source!.url)} style={{ minHeight: 36, justifyContent: 'center' }}>
          <T weight="medium" style={{ color: C.accent }}>View images on {c.source.label} ↗</T>
        </Pressable>
      )}
    </Card>
  )
}

function ReviewForm({ c, onDone }: { c: CaseDetail; onDone: (c: CaseDetail) => void }) {
  const { me } = useSession()
  const [f, setF] = useState({
    reviewingAs: me!.roles[0] ?? ROLES[0],
    pattern: PATTERNS[0], findings: '', stains: [] as string[], diagnosis: '', differential: '', teachingPoint: '', confidence: 3,
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))

  return (
    <Card>
      <View style={{ gap: 4 }}>
        <Eyebrow>{c.daily ? 'Case of the day' : c.practice ? 'Practice case' : 'Open for review'}</Eyebrow>
        <H2 style={{ fontSize: 20 }}>Your findings</H2>
      </View>
      <PickerField label="Reviewing as" value={f.reviewingAs} onChange={(v) => set('reviewingAs', v)} options={ROLES} />
      <PickerField label="Main pattern" value={f.pattern} onChange={(v) => set('pattern', v)} options={PATTERNS} />
      <Field label="Key histologic findings" multiline value={f.findings} onChangeText={(v) => set('findings', v)} placeholder="e.g. Perineural and periadnexal granulomas…" />
      <View style={{ gap: 8 }}>
        <T weight="medium" style={{ fontSize: 14 }}>Stains you would order</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {REVIEW_STAINS.map((x) => {
            const on = f.stains.includes(x)
            return <Chip key={x} label={x} on={on} onPress={() => set('stains', on ? f.stains.filter((y) => y !== x) : [...f.stains, x])} />
          })}
        </View>
      </View>
      <Field label="Favored diagnosis" value={f.diagnosis} onChangeText={(v) => set('diagnosis', v)} placeholder="Your diagnosis" />
      <Field label="Differential" value={f.differential} onChangeText={(v) => set('differential', v)} placeholder="Two or three alternatives" />
      <Field label="Teaching point (one sentence)" value={f.teachingPoint} onChangeText={(v) => set('teachingPoint', v)} placeholder="What should a trainee remember?" />
      <View style={{ gap: 8 }}>
        <T weight="medium" style={{ fontSize: 14 }}>Confidence</T>
        <View accessibilityRole="radiogroup" accessibilityLabel="Confidence" style={{ flexDirection: 'row', gap: 6 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} accessibilityRole="radio" accessibilityLabel={`${n} of 5`} accessibilityState={{ selected: f.confidence === n }}
              onPress={() => set('confidence', n)} style={[st.conf, f.confidence === n && { backgroundColor: C.accent, borderColor: C.accent }]}>
              <T weight="semi" style={{ color: f.confidence === n ? '#fff' : C.ink }}>{n}</T>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T style={{ fontSize: 12, color: C.muted }}>Unsure</T><T style={{ fontSize: 12, color: C.muted }}>Certain</T>
        </View>
      </View>
      {error && <Alert kind="error">{error}</Alert>}
      <Button title={c.practice ? `Submit · +${TOKENS.practice + (c.daily ? TOKENS.daily : 0)}, +${TOKENS.match} if you match` : `Submit review · earn ${TOKENS.review} tokens`} busy={busy} onPress={async () => {
        setBusy(true); setError(null)
        try { onDone(await api.submitReview(c.id, f)) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
      }} />
    </Card>
  )
}

function VerifyForm({ c, onDone }: { c: CaseDetail; onDone: (c: CaseDetail) => void }) {
  const [diagnosis, setDiagnosis] = useState('')
  const [teachingPoint, setTeachingPoint] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <Card>
      <H2>Verify this case</H2>
      <T style={{ color: C.ink2, fontSize: 14, lineHeight: 20 }}>Set the answer. Matching reviewers earn +{TOKENS.match}; you earn +{TOKENS.verify}.</T>
      <Field label="Verified diagnosis" value={diagnosis} onChangeText={setDiagnosis} />
      <Field label="Teaching point" value={teachingPoint} onChangeText={setTeachingPoint} />
      {error && <Alert kind="error">{error}</Alert>}
      <Button title="Verify diagnosis" onPress={async () => {
        try { onDone(await api.verifyCase(c.id, { diagnosis, teachingPoint })) } catch (e) { setError((e as Error).message) }
      }} />
    </Card>
  )
}

export default function CaseDetailView({ id, top, underHeader }: { id: string; top?: ReactNode; underHeader?: boolean }) {
  const headerSpace = useHeaderSpace()
  const { me, refresh } = useSession()
  const [c, setC] = useState<CaseDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const scroll = useRef<{ scrollTo: (o: { y: number; animated: boolean }) => void } | null>(null)

  const load = useCallback(() => { api.getCase(id).then(setC).catch((e) => setError(e.message)) }, [id])
  useEffect(() => { load() }, [load]) // parent keys this view by case + user, so it remounts on change

  const update = (msg: string) => (next: CaseDetail) => {
    setC(next); setFlash(msg); refresh()
  }
  useEffect(() => { if (flash) scroll.current?.scrollTo({ y: 0, animated: true }) }, [flash])
  const act = (msg: string, fn: () => Promise<CaseDetail>) => async () => {
    try { update(msg)(await fn()) } catch (e) { setError((e as Error).message) }
  }

  if (error && !c) return <View style={{ padding: 16 }}><Alert kind="error">{error}</Alert></View>
  if (!c || !me) return <T style={{ padding: 16, color: C.muted }}>Loading case…</T>

  const isMine = c.submitter?.id === me.id
  const canReview = (c.status === 'open' || c.practice) && !isMine && !c.myReviewId && !c.revealed
  const hidden = !c.reviewsVisible && c.reviews.some((r) => r.hidden)
  const myReview = c.reviews.find((r) => r.id === c.myReviewId)
  const reveal = act('Answer shown.', () => api.reveal(c.id))
  const askReveal = () => {
    const msg = 'Show the answer now? You won’t be able to submit a review for this case.'
    if (Platform.OS === 'web') { if (window.confirm(msg)) reveal() }
    else Confirm.alert('Show the answer?', msg, [{ text: 'Cancel', style: 'cancel' }, { text: 'Show answer', onPress: reveal }])
  }

  return (
    <ScrollView ref={scroll as never} style={{ flex: 1, backgroundColor: 'transparent' }} contentContainerStyle={{ padding: 16, paddingTop: underHeader ? headerSpace : 16, gap: 16, paddingBottom: TAB_BAR_SPACE }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {top}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}><Badge status={c.status} /><Tag label={c.category} />{c.source && <Tag label="Gorgas Course" dark />}{c.daily && <T weight="medium" style={st.dailyTag}>Case of the day</T>}</View>
        <H1 style={{ fontSize: 24, lineHeight: 30 }}>{c.title}</H1>
        <T style={{ color: C.ink2, fontSize: 14, lineHeight: 20 }}>
          {c.site} · {c.region} · Fitzpatrick {c.fitzpatrick} · {c.reviews.length} {c.reviews.length === 1 ? 'review' : 'reviews'} so far
        </T>
      </View>
      {flash && <Alert kind="ok">{flash}</Alert>}
      {error && <Alert kind="error">{error}</Alert>}

      <Viewer c={c} />

      {c.verified && (
        <View style={st.answer}>
          <T weight="semi" style={{ fontSize: 12, letterSpacing: 1, color: C.ok }}>VERIFIED ANSWER</T>
          <T style={{ fontFamily: F.medium, fontSize: 22 }}>{c.verified.diagnosis}</T>
          {myReview?.matched !== undefined && <T style={{ color: C.ink2 }}>{myReview.matched ? 'Your diagnosis matched.' : `You answered “${myReview.diagnosis}”.`}</T>}
          {!!c.verified.teachingPoint && <T style={{ color: C.ink2, lineHeight: 21 }}><T weight="semi">Teaching point: </T>{c.verified.teachingPoint}</T>}
        </View>
      )}

      {c.answerHidden && (
        <View style={[st.answer, { backgroundColor: C.glassStrong, borderColor: C.white }]}>
          <T weight="semi" style={{ fontSize: 12, letterSpacing: 1, color: C.accent }}>VERIFIED ANSWER</T>
          <T style={{ color: C.ink2 }}>Hidden until you submit your findings.</T>
          {canReview && <Button variant="white" title="Skip and show answer" onPress={askReveal} style={{ alignSelf: 'flex-start', minHeight: 44 }} />}
        </View>
      )}

      <Card style={{ gap: 8 }}>
        <H2 style={{ fontSize: 16 }}>Clinical history</H2>
        <T style={{ color: C.ink2, lineHeight: 22 }}>{c.history}{c.stains ? ` Stains available: ${c.stains}.` : ''}</T>
        <T style={{ color: C.muted, fontSize: 14 }}>{c.ageRange} · {c.sex}{c.distribution.length ? ` · ${c.distribution.join(', ')}` : ''}{c.dermoscopy ? ' · Dermoscopy' : ''}</T>
        {!!c.differential && <T style={{ color: C.ink2, lineHeight: 22 }}><T weight="semi">Working differential: </T>{c.differential}</T>}
        {!!c.question && <T style={{ color: C.ink2, lineHeight: 22 }}><T weight="semi">Question: </T>{c.question}</T>}
        {c.submitter && !c.source && <T style={{ color: C.muted, fontSize: 14 }}>Shared by {c.submitter.name}, {c.submitter.role}</T>}
        {c.source && (
          <T style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>
            Summary adapted from <T style={{ color: C.accent, fontSize: 14 }} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(c.source!.url)}>{c.source.label}</T>, Gorgas Course in Clinical Tropical Medicine (UAB / Universidad Peruana Cayetano Heredia).
          </T>
        )}
      </Card>

      {c.status === 'pending' && me.canAccept && (
        <Card>
          <H2>Editor check</H2>
          <T style={{ color: C.ink2, fontSize: 14, lineHeight: 20 }}>Confirm images are de-identified and usable. The submitter earns +{TOKENS.caseAccepted}.</T>
          <Button title="Accept case" onPress={act('Case accepted and opened for review.', () => api.acceptCase(c.id))} />
        </Card>
      )}
      {c.status === 'pending' && !me.canAccept && <Alert kind="info">This case is waiting for an editor to check de-identification and image quality.</Alert>}
      {canReview && <ReviewForm c={c} onDone={update(c.daily ? `Today’s case solved · +${TOKENS.daily} daily bonus. Compare your answer above.` : c.practice ? 'Review submitted. Compare your answer above.' : `Review submitted · +${TOKENS.review} tokens. Other reviews are now visible.`)} />}
      {c.myReviewId && c.status === 'open' && <Alert kind="ok">You’ve reviewed this case. You’ll earn +{TOKENS.match} more if your diagnosis matches the verified answer.</Alert>}
      {isMine && c.status === 'open' && <Alert kind="info">This is your case. Reviews from other sites will appear below.</Alert>}
      {c.status === 'open' && me.canVerify && !isMine && <VerifyForm c={c} onDone={update('Case verified. Matching reviewers have been awarded.')} />}
      {c.status === 'verified' && me.canVerify && (
        <Card>
          <H2>Grand rounds</H2>
          <T style={{ color: C.ink2, fontSize: 14, lineHeight: 20 }}>Add to the teaching file. The submitter earns +{TOKENS.grandRounds}.</T>
          <Button title="Use at grand rounds" onPress={act('Added to the teaching file.', () => api.grandRounds(c.id))} />
        </Card>
      )}

      <Card style={{ gap: 12 }}>
        <H2 style={{ fontSize: 16 }}>Other reviews{hidden ? <T style={{ color: C.muted, fontSize: 14 }}>  (visible after you submit)</T> : null}</H2>
        {c.reviews.length === 0 && <T style={{ color: C.muted }}>No reviews yet. Be the first.</T>}
        {c.reviews.map((r) => (
          <View key={r.id} style={st.review}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <T weight="semi" style={{ fontSize: 14 }}>{r.reviewer}</T>
              {r.matched !== undefined && (
                <T weight="semi" style={[st.match, r.matched ? { backgroundColor: C.okBg, color: C.ok } : { backgroundColor: '#f1eef6', color: C.muted }]}>
                  {r.matched ? 'Matched answer' : 'Did not match'}
                </T>
              )}
            </View>
            {r.hidden ? <T style={{ fontSize: 14, color: C.muted }}>Hidden until you submit your findings</T> : (
              <>
                <T style={{ fontSize: 14 }}><T weight="semi" style={{ fontSize: 14 }}>{r.diagnosis}</T>{r.pattern ? ` · ${r.pattern}` : ''}{r.confidence ? ` · confidence ${r.confidence}/5` : ''}</T>
                {!!r.findings && <T style={{ fontSize: 14, color: C.ink2 }}>{r.findings}</T>}
                {!!r.stains?.length && <T style={{ fontSize: 14, color: C.muted }}>Stains: {r.stains.join(', ')}</T>}
                {!!r.teachingPoint && <T style={{ fontSize: 14, color: C.muted }}>Teaching point: {r.teachingPoint}</T>}
              </>
            )}
          </View>
        ))}
      </Card>
    </ScrollView>
  )
}

const st = StyleSheet.create({
  viewer: { height: 260, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  placeholder: { backgroundColor: '#fff', color: C.ink2, fontSize: 14, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  mag: { minWidth: 44, minHeight: 36, paddingHorizontal: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  slide: { width: 84, height: 56, borderRadius: 12, borderWidth: 2, borderColor: 'transparent', overflow: 'hidden' },
  conf: { flex: 1, minHeight: 44, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  review: { backgroundColor: C.field, borderRadius: 16, padding: 12, gap: 4 },
  match: { fontSize: 12, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  dailyTag: { fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: C.pink, color: '#fff' },
  answer: { backgroundColor: C.okBg, borderWidth: 1, borderColor: '#bfe0d9', borderRadius: R.card, padding: 16, gap: 6 },
})
