import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api, PATTERNS, REVIEW_STAINS, ROLES, STATUS, TOKENS, type CaseDetail } from '../api'
import { useSession } from '../session'
import ProfileCard from './ProfileCard'

const MAGS = [{ label: '4×', scale: 1 }, { label: '10×', scale: 1.8 }, { label: '20×', scale: 2.8 }, { label: '40×', scale: 4 }]
const CONFIDENCE = ['', 'Guessing', 'Unsure', 'Moderate', 'Fairly sure', 'Certain']

function Viewer({ c }: { c: CaseDetail }) {
  const slides = [
    ...c.histoImages.map((url) => ({ url, kind: 'H&E', color: c.colors.he })),
    ...c.clinicalImages.map((url) => ({ url, kind: 'Clinical', color: c.colors.clin })),
  ]
  const placeholders = [{ url: '', kind: 'H&E', color: c.colors.he }, { url: '', kind: 'Clinical', color: c.colors.clin }]
  const list = slides.length ? slides : placeholders
  const [i, setI] = useState(0)
  const [mag, setMag] = useState(0)
  const [origin, setOrigin] = useState('50% 50%')
  const cur = list[Math.min(i, list.length - 1)]
  const sameKind = list.filter((s) => s.kind === cur.kind)
  const empty = c.source && !slides.length ? `Images are on the ${c.source.label} page` : `No ${cur.kind === 'H&E' ? 'H&E' : 'clinical'} images uploaded yet`

  return (
    <div className="card pad-sm">
      <div className="viewer-head">
        <span>{c.captions?.[cur.url] ?? `${cur.kind} · ${cur.kind === 'H&E' ? 'slide' : 'image'} ${sameKind.indexOf(cur) + 1} of ${sameKind.length}`}</span>
        <div role="group" aria-label="Magnification" className="seg">
          {MAGS.map((m, k) => (
            <button key={m.label} type="button" aria-pressed={mag === k} onClick={() => setMag(k)} disabled={!cur.url}>{m.label}</button>
          ))}
        </div>
      </div>
      <div className="viewer" style={{ background: cur.color }}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`)
        }}>
        {cur.url ? (
          <img src={cur.url} alt={c.captions?.[cur.url] ?? `${cur.kind} image ${i + 1}`} style={{ transform: `scale(${MAGS[mag].scale})`, transformOrigin: origin }}
            onClick={() => setMag((m) => (m + 1) % MAGS.length)} />
        ) : (
          <span className="placeholder">{empty}</span>
        )}
      </div>
      <div className="slides">
        {list.map((s, k) => (
          <button key={k} type="button" aria-current={k === i} aria-label={c.captions?.[s.url] ?? `${s.kind} image ${k + 1}`} title={c.captions?.[s.url]}
            style={{ backgroundColor: s.color, backgroundImage: s.url ? `url(${s.url})` : undefined }}
            onClick={() => { setI(k); setMag(0) }} />
        ))}
      </div>
      {c.imageCredit && <p className="credit">{c.imageCredit}</p>}
      {(c.wsiLink || c.source) && (
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', padding: '0 6px 6px', fontSize: 14 }}>
          {c.wsiLink && <a href={c.wsiLink} target="_blank" rel="noreferrer">Open whole-slide viewer ↗</a>}
          {c.source && <a href={c.source.url} target="_blank" rel="noreferrer">View images on {c.source.label} ↗</a>}
        </div>
      )}
    </div>
  )
}

function ReviewForm({ c, onDone }: { c: CaseDetail; onDone: (c: CaseDetail) => void }) {
  const { me } = useSession()
  const [f, setF] = useState({ reviewingAs: me!.roles[0] ?? ROLES[0], pattern: PATTERNS[0], findings: '', stains: [] as string[], diagnosis: '', differential: '', teachingPoint: '', confidence: 3 })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const earn = c.practice ? `+${TOKENS.practice}${c.daily ? ` +${TOKENS.daily} daily bonus` : ''}, +${TOKENS.match} more if you match` : `earn ${TOKENS.review} tokens`

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try { onDone(await api.submitReview(c.id, f)) } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <div className="stack">
        <span className="eyebrow">{c.daily ? 'Case of the day' : c.practice ? 'Practice case' : 'Open for review'}</span>
        <h2 style={{ fontSize: 24, fontWeight: 400 }}>Your findings</h2>
      </div>
      <label className="field">Reviewing as
        <select value={f.reviewingAs} onChange={(e) => set('reviewingAs', e.target.value)}>
          {(me!.roles.length ? me!.roles : ROLES).map((r) => <option key={r}>{r}</option>)}
        </select>
      </label>
      <fieldset className="bare">
        <legend className="group-label">Main pattern</legend>
        <div className="chips">
          {PATTERNS.map((p) => (
            <label key={p} className={`chip${f.pattern === p ? ' on' : ''}`}>
              <input type="radio" name="pattern" checked={f.pattern === p} onChange={() => set('pattern', p)} />{p}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">Key histologic findings
        <textarea rows={3} value={f.findings} onChange={(e) => set('findings', e.target.value)} placeholder="e.g. Perineural and periadnexal granulomas in the dermis…" />
      </label>
      <fieldset className="bare">
        <legend className="group-label">Stains you would order</legend>
        <div className="chips">
          {REVIEW_STAINS.map((s) => {
            const on = f.stains.includes(s)
            return (
              <label key={s} className={`chip${on ? ' on' : ''}`}>
                <input type="checkbox" checked={on} onChange={() => set('stains', on ? f.stains.filter((x) => x !== s) : [...f.stains, s])} />{s}
              </label>
            )
          })}
        </div>
      </fieldset>
      <label className="field">Favored diagnosis
        <input type="text" value={f.diagnosis} onChange={(e) => set('diagnosis', e.target.value)} placeholder="Your diagnosis" required />
      </label>
      <label className="field">Differential
        <input type="text" value={f.differential} onChange={(e) => set('differential', e.target.value)} placeholder="Two or three alternatives" />
      </label>
      <label className="field">Teaching point (one sentence)
        <input type="text" value={f.teachingPoint} onChange={(e) => set('teachingPoint', e.target.value)} placeholder="What should a trainee remember?" />
      </label>
      <div className="stack" style={{ gap: 8 }}>
        <div className="conf">
          <label htmlFor="conf" className="group-label">How confident are you?</label>
          <strong aria-hidden="true">{f.confidence}</strong>
        </div>
        <input id="conf" type="range" min={1} max={5} value={f.confidence} aria-valuetext={`${f.confidence}, ${CONFIDENCE[f.confidence]}`}
          onChange={(e) => set('confidence', Number(e.target.value))} style={{ accentColor: 'var(--accent)', width: '100%' }} />
        <div className="scale" aria-hidden="true"><span>Unsure</span><span>Moderate</span><span>Certain</span></div>
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Submitting…' : `Submit review · ${earn}`}</button>
    </form>
  )
}

function VerifyForm({ c, onDone }: { c: CaseDetail; onDone: (c: CaseDetail) => void }) {
  const [diagnosis, setDiagnosis] = useState('')
  const [teachingPoint, setTeachingPoint] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <form className="card" onSubmit={async (e) => {
      e.preventDefault()
      try { onDone(await api.verifyCase(c.id, { diagnosis, teachingPoint })) } catch (err) { setError((err as Error).message) }
    }}>
      <h2>Verify this case</h2>
      <p className="body2" style={{ fontSize: 14 }}>Set the answer. Reviewers whose diagnosis matches earn +{TOKENS.match}; you earn +{TOKENS.verify}.</p>
      <label className="field">Verified diagnosis<input type="text" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} required /></label>
      <label className="field">Teaching point<input type="text" value={teachingPoint} onChange={(e) => setTeachingPoint(e.target.value)} /></label>
      {error && <div className="alert error" role="alert">{error}</div>}
      <button className="btn primary" type="submit">Verify diagnosis</button>
    </form>
  )
}

export default function CaseView({ id, header }: { id: string; header?: ReactNode }) {
  const { me, refresh } = useSession()
  const [c, setC] = useState<CaseDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)

  useEffect(() => {
    api.getCase(id).then(setC).catch((e) => setError(e.message))
  }, [id])

  const update = (msg: string) => (next: CaseDetail) => { setC(next); setFlash(msg); refresh(); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const act = (msg: string, fn: () => Promise<CaseDetail>) => async () => {
    try { update(msg)(await fn()) } catch (e) { setError((e as Error).message) }
  }

  if (error && !c) return <main className="page"><div className="alert error" role="alert">{error}</div></main>
  if (!c || !me) return <main className="page"><p className="muted">Loading case…</p></main>

  const s = STATUS[c.status]
  const isMine = c.submitter?.id === me.id
  const canReview = (c.status === 'open' || c.practice) && !isMine && !c.myReviewId && !c.revealed
  const hiddenCount = c.reviews.filter((r) => r.hidden).length
  const myReview = c.reviews.find((r) => r.id === c.myReviewId)

  return (
    <main className="page tight" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="stack" style={{ gap: 10 }}>
        {header ?? <Link to="/library" style={{ fontSize: 14, textDecoration: 'none' }}>← Back to library</Link>}
        <div className="badges">
          <span className="badge" style={{ background: s.bg, color: s.fg }}>{s.label}</span>
          <span className="badge plain">{c.category}</span>
          {c.source && <span className="badge src">Gorgas Course</span>}
          {c.daily && <span className="badge daily-badge">Case of the day</span>}
        </div>
        <h1 className="h1 sm">{c.title}</h1>
        <p className="lede sm">
          {c.site}{c.fitzpatrick !== 'Not stated' ? ` · Fitzpatrick ${c.fitzpatrick}` : ''}
          {c.program ? ` · ${c.program}` : ''} · {c.reviews.length} {c.reviews.length === 1 ? 'review' : 'reviews'} so far
        </p>
      </div>
      {flash && <div className="alert ok" role="status">{flash}</div>}
      {error && <div className="alert error" role="alert">{error}</div>}

      <div className="split review">
        <section aria-label="Case" className="main" style={{ gap: 16 }}>
          <Viewer c={c} />

          {c.verified && (
            <div className="answer">
              <span className="label">Verified answer</span>
              <span className="dx">{c.verified.diagnosis}</span>
              {myReview?.matched !== undefined && <p>{myReview.matched ? 'Your diagnosis matched.' : `You answered “${myReview.diagnosis}”.`}</p>}
              {c.verified.teachingPoint && <p><b>Teaching point:</b> {c.verified.teachingPoint}</p>}
            </div>
          )}
          {c.answerHidden && (
            <div className="answer hidden">
              <span className="label">Verified answer</span>
              <p>Hidden until you submit your findings.</p>
              {canReview && (
                <button type="button" className="btn white sm" style={{ alignSelf: 'flex-start' }}
                  onClick={() => { if (confirm('Show the answer now? You won’t be able to submit a review for this case.')) act('Answer shown.', () => api.reveal(c.id))() }}>
                  Skip and show answer
                </button>
              )}
            </div>
          )}

          <div className="card pad-md">
            <h2 className="sm">Clinical history</h2>
            <p className="body2">{c.history}{c.stains ? ` Stains available: ${c.stains}.` : ''}</p>
            <div className="badges">
              <span className="badge plain">{c.ageRange}</span>
              <span className="badge plain">{c.sex}</span>
              {c.distribution.map((d) => <span key={d} className="badge plain">{d}</span>)}
              {c.dermoscopy && <span className="badge plain">Dermoscopy</span>}
            </div>
            {c.differential && <p className="body2"><b>Working differential:</b> {c.differential}</p>}
            {c.question && <p className="body2"><b>Question:</b> {c.question}</p>}
            {c.submitter && !c.source && <p className="body2 muted" style={{ fontSize: 14 }}>Shared by {c.submitter.name}, {c.submitter.role}</p>}
            {c.source && (
              <p className="body2 muted" style={{ fontSize: 14 }}>
                Summary adapted from <a href={c.source.url} target="_blank" rel="noreferrer">{c.source.label}</a>, Gorgas Course in Clinical Tropical Medicine (UAB / Universidad Peruana Cayetano Heredia).
              </p>
            )}
          </div>

          <div className="card pad-md" style={{ gap: 12 }}>
            <h2 className="sm">Other reviews {!c.reviewsVisible && hiddenCount > 0 && <span style={{ fontWeight: 400 }} className="muted">(visible after you submit)</span>}</h2>
            {c.reviews.length === 0 && <p className="body2 muted">No reviews yet. Be the first.</p>}
            {c.reviews.map((r) => (
              <div key={r.id} className="review-item">
                <span className="who">
                  <span>{r.reviewer}</span>
                  {r.matched !== undefined && <span className={`match ${r.matched ? 'yes' : 'no'}`}>{r.matched ? 'Matched answer' : 'Did not match'}</span>}
                </span>
                {r.hidden ? (
                  <span className="muted">Hidden until you submit your findings</span>
                ) : (
                  <>
                    <span><b style={{ fontWeight: 500 }}>{r.diagnosis}</b>{r.pattern ? ` · ${r.pattern}` : ''}{r.confidence ? ` · confidence ${r.confidence}/5` : ''}</span>
                    {r.findings && <span style={{ color: 'var(--ink-2)' }}>{r.findings}</span>}
                    {!!r.stains?.length && <span className="muted">Stains: {r.stains.join(', ')}</span>}
                    {r.teachingPoint && <span className="muted">Teaching point: {r.teachingPoint}</span>}
                  </>
                )}
              </div>
            ))}
          </div>
        </section>

        <aside className="side">
          {c.status === 'pending' && me.canAccept && (
            <div className="card">
              <h2>Editor check</h2>
              <p className="body2" style={{ fontSize: 14 }}>Confirm the images are de-identified and usable. The submitter earns +{TOKENS.caseAccepted}.</p>
              <button className="btn primary" type="button" onClick={act('Case accepted and opened for review.', () => api.acceptCase(c.id))}>Accept case</button>
            </div>
          )}
          {c.status === 'pending' && !me.canAccept && <div className="alert info">Waiting for an editor to check de-identification and image quality.</div>}
          {canReview && <ReviewForm c={c} onDone={update(c.daily ? `Today’s case solved · +${TOKENS.daily} daily bonus. Compare your answer below.` : c.practice ? 'Review submitted. Compare your answer below.' : `Review submitted · +${TOKENS.review} tokens. Other reviews are now visible.`)} />}
          {c.myReviewId && c.status === 'open' && <div className="alert ok">You’ve reviewed this case. You’ll earn +{TOKENS.match} more if your diagnosis matches the verified answer.</div>}
          {isMine && c.status === 'open' && <div className="alert info">This is your case. Reviews from other sites will appear here.</div>}
          {c.status === 'open' && me.canVerify && !isMine && <VerifyForm c={c} onDone={update('Case verified. Matching reviewers have been awarded.')} />}
          {c.status === 'verified' && me.canVerify && (
            <div className="card">
              <h2>Grand rounds</h2>
              <p className="body2" style={{ fontSize: 14 }}>Add this case to the teaching file. The submitter earns +{TOKENS.grandRounds}.</p>
              <button className="btn primary" type="button" onClick={act('Added to the teaching file.', () => api.grandRounds(c.id))}>Use at grand rounds</button>
            </div>
          )}
          <ProfileCard />
        </aside>
      </div>
    </main>
  )
}
