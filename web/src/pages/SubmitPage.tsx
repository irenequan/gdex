import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AGES, api, CATEGORIES, DISTRIBUTION, FITZ, fileToDataUrl, SEXES, TOKENS, type CaseDetail } from '../api'
import ProfileCard from '../components/ProfileCard'
import { useSession } from '../session'

interface Draft {
  title: string
  ageRange: string
  sex: string
  fitzpatrick: string
  category: string
  history: string
  distribution: string[]
  clinicalImages: string[]
  dermoscopy: boolean
  histoImages: string[]
  wsiLink: string
  stains: string
  differential: string
  question: string
  deidentified: { noFaces: boolean; noIdentifiers: boolean; consent: boolean }
}

const EMPTY: Draft = {
  title: '', ageRange: '18–39', sex: 'Not stated', fitzpatrick: 'Not stated', category: 'Infectious', history: '',
  distribution: [], clinicalImages: [], dermoscopy: false, histoImages: [], wsiLink: '', stains: '',
  differential: '', question: '', deidentified: { noFaces: false, noIdentifiers: false, consent: false },
}

const draftKey = (userId: string) => `dpx.draft.${userId}`

function Dropzone({ title, hint, onFiles, busy }: { title: string; hint: string; onFiles: (f: File[]) => void; busy: boolean }) {
  const [drag, setDrag] = useState(false)
  return (
    <label
      className={`dropzone${drag ? ' drag' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        onFiles([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')))
      }}
    >
      <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="sr-only"
        onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
      <strong>{busy ? 'Uploading…' : title}</strong>
      <span>{hint}</span>
    </label>
  )
}

function Thumbs({ urls, onRemove }: { urls: string[]; onRemove: (u: string) => void }) {
  if (!urls.length) return null
  return (
    <div className="thumbs">
      {urls.map((u, i) => (
        <div className="thumb" key={u}>
          <img src={u} alt={`Uploaded image ${i + 1}`} />
          <button type="button" aria-label={`Remove image ${i + 1}`} onClick={() => onRemove(u)}>×</button>
        </div>
      ))}
    </div>
  )
}

export default function SubmitPage() {
  const { me, refresh } = useSession()
  const [d, setD] = useState<Draft>(() => {
    try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(draftKey(me!.id)) ?? '{}') } } catch { return EMPTY }
  })
  const [uploading, setUploading] = useState<'clin' | 'histo' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<CaseDetail | null>(null)
  const errRef = useRef<HTMLDivElement>(null)

  useEffect(() => { if (error) errRef.current?.focus() }, [error])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  async function upload(files: File[], key: 'clinicalImages' | 'histoImages') {
    if (!files.length) return
    setUploading(key === 'clinicalImages' ? 'clin' : 'histo')
    setError(null)
    try {
      const urls: string[] = []
      for (const f of files) urls.push((await api.upload(await fileToDataUrl(f))).url)
      setD((p) => ({ ...p, [key]: [...p[key], ...urls] }))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploading(null)
    }
  }

  function saveDraft() {
    localStorage.setItem(draftKey(me!.id), JSON.stringify(d))
    setNotice('Draft saved on this device.')
    setTimeout(() => setNotice(null), 2500)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const c = await api.submitCase(d)
      localStorage.removeItem(draftKey(me!.id))
      setDone(c)
      setD(EMPTY)
      refresh()
      window.scrollTo({ top: 0 })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <main className="page">
        <div className="card" style={{ maxWidth: 720 }}>
          <span className="eyebrow">Submitted</span>
          <h1 className="h1 sm">{done.title}</h1>
          <p className="body2">Your case is waiting for an editor to check de-identification and image quality. You’ll get <b>+{TOKENS.caseAccepted} tokens</b> when it is accepted.</p>
          <div className="actions" style={{ justifyContent: 'flex-start' }}>
            <Link className="btn primary" to={`/cases/${done.id}`} style={{ textDecoration: 'none' }}>View case</Link>
            <button className="btn" type="button" onClick={() => setDone(null)}>Submit another case</button>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="page split">
      <form className="main" onSubmit={submit} noValidate>
        <div className="stack">
          <span className="eyebrow">New case</span>
          <h1 className="h1">Submit a case</h1>
          <p className="lede">Share a de-identified case for dermatopathology review. Trainees practice on it, and an attending verifies the answer.</p>
        </div>

        {error && <div className="alert error" role="alert" tabIndex={-1} ref={errRef}>{error}</div>}

        <section className="card" aria-labelledby="s1">
          <h2 id="s1">1. Patient and history</h2>
          <label className="field">Case title
            <input type="text" value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Hypopigmented patches with reduced sensation, 28M" required />
          </label>
          <div className="grid-3">
            <label className="field">Age range
              <select value={d.ageRange} onChange={(e) => set('ageRange', e.target.value)}>
                {AGES.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
            <label className="field">Sex
              <select value={d.sex} onChange={(e) => set('sex', e.target.value)}>
                {SEXES.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
            <label className="field">Fitzpatrick type
              <select value={d.fitzpatrick} onChange={(e) => set('fitzpatrick', e.target.value)}>
                {FITZ.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          </div>
          <label className="field">Clinical history
            <textarea rows={4} value={d.history} onChange={(e) => set('history', e.target.value)}
              placeholder="Duration, symptoms, prior treatment, relevant history…" required />
          </label>
          <fieldset className="bare">
            <legend className="group-label">Distribution</legend>
            <div className="chips">
              {DISTRIBUTION.map((o) => (
                <label key={o} className={`chip${d.distribution.includes(o) ? ' on' : ''}`}>
                  <input type="checkbox" checked={d.distribution.includes(o)} onChange={() => set('distribution', toggle(d.distribution, o))} />{o}
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className="card" aria-labelledby="s2">
          <h2 id="s2">2. Images</h2>
          <div className="grid-2">
            <div className="stack" style={{ gap: 10 }}>
              <span className="group-label">Clinical images (Kodachromes)</span>
              <Dropzone title="Upload or drag photos" hint="JPG or PNG · crop out faces and tattoos" busy={uploading === 'clin'}
                onFiles={(f) => upload(f, 'clinicalImages')} />
              <Thumbs urls={d.clinicalImages} onRemove={(u) => set('clinicalImages', d.clinicalImages.filter((x) => x !== u))} />
              <label className="check" style={{ fontSize: 14 }}>
                <input type="checkbox" checked={d.dermoscopy} onChange={(e) => set('dermoscopy', e.target.checked)} />Dermoscopy image included
              </label>
            </div>
            <div className="stack" style={{ gap: 10 }}>
              <span className="group-label">Histopathology</span>
              <Dropzone title="Upload H&E images" hint="or paste a whole-slide image link" busy={uploading === 'histo'}
                onFiles={(f) => upload(f, 'histoImages')} />
              <Thumbs urls={d.histoImages} onRemove={(u) => set('histoImages', d.histoImages.filter((x) => x !== u))} />
              <label className="field"><span className="sr-only">Whole-slide image link</span>
                <input type="url" value={d.wsiLink} onChange={(e) => set('wsiLink', e.target.value)} placeholder="https://… (whole-slide viewer link)" />
              </label>
              <label className="field">Stains available
                <input type="text" value={d.stains} onChange={(e) => set('stains', e.target.value)} placeholder="H&E, Fite-Faraco" />
              </label>
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="s3">
          <h2 id="s3">3. Your question</h2>
          <label className="field">Category
            <select value={d.category} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label className="field">Working differential
            <input type="text" value={d.differential} onChange={(e) => set('differential', e.target.value)} placeholder="e.g. Leprosy (borderline tuberculoid), vitiligo, pityriasis versicolor" />
          </label>
          <label className="field">What do you want reviewers to answer?
            <input type="text" value={d.question} onChange={(e) => set('question', e.target.value)} placeholder="e.g. Do the histologic findings support leprosy, and which further stains would help?" />
          </label>
        </section>

        <section className="card" aria-labelledby="s4" style={{ gap: 12 }}>
          <h2 id="s4">4. De-identification check</h2>
          {([
            ['noFaces', 'No faces, tattoos or identifying marks in images'],
            ['noIdentifiers', 'Names, record numbers and dates removed from images and slide labels'],
            ['consent', 'Consent obtained under my site’s policy'],
          ] as const).map(([k, label]) => (
            <label key={k} className="check">
              <input type="checkbox" checked={d.deidentified[k]} onChange={(e) => set('deidentified', { ...d.deidentified, [k]: e.target.checked })} />{label}
            </label>
          ))}
        </section>

        <div className="actions">
          {notice && <span className="muted" role="status" style={{ marginRight: 'auto' }}>{notice}</span>}
          <button type="button" className="btn" onClick={saveDraft}>Save draft</button>
          <button type="submit" className="btn primary" disabled={busy || !!uploading}>{busy ? 'Submitting…' : 'Submit for review'}</button>
        </div>
      </form>

      <aside className="side">
        <div className="card" style={{ gap: 14 }}>
          <h2>What happens next</h2>
          <ol className="steps">
            <li>An editor checks de-identification and image quality.</li>
            <li>The case opens in the review queue for fellows and trainees.</li>
            <li>An attending verifies the diagnosis and teaching point.</li>
            <li>The case joins the library and may be picked for grand rounds.</li>
          </ol>
        </div>
        <ProfileCard />
        <p className="body2 muted" style={{ fontSize: 14, padding: '0 8px' }}>
          You earn +{TOKENS.caseAccepted} tokens when your case is accepted, and +{TOKENS.grandRounds} more if it is used at grand rounds.
        </p>
      </aside>
    </main>
  )
}
