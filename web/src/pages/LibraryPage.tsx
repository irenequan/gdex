import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, STATUS, type CaseSummary, type Facet, type Facets, type Status } from '../api'
import CaseCard from '../components/CaseCard'
import DailyCard from '../components/DailyCard'

const LABELS: Record<string, string> = {
  region: 'Country', institution: 'Institution', category: 'Category', status: 'Status', fitz: 'Fitzpatrick',
  age: 'Age', sex: 'Sex', site: 'Body site', stain: 'Stain', media: 'Includes', source: 'Source',
}
const PRIMARY = ['region', 'category', 'fitz', 'status'] as const
const MORE_SELECT = ['institution', 'age', 'sex'] as const
const MORE_CHIPS = ['site', 'stain', 'source'] as const

const display = (key: string, v: string) => (key === 'status' ? STATUS[v as Status]?.label ?? v : key === 'fitz' && v !== 'Not stated' ? `Type ${v}` : v)

function SelectFilter({ k, facets, value, onChange }: { k: string; facets: Facet[]; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field small">{LABELS[k]}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {facets.map((f) => <option key={f.value} value={f.value}>{display(k, f.value)} ({f.count})</option>)}
      </select>
    </label>
  )
}

export default function LibraryPage() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [data, setData] = useState<{ total: number; sites: number; facets: Facets; cases: CaseSummary[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [more, setMore] = useState(false)

  const get = (k: string) => params.get(k) ?? ''
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const media = get('media') ? get('media').split(',') : []

  useEffect(() => {
    const t = setTimeout(() => { if (q !== get('q')) set('q', q) }, 250)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  useEffect(() => {
    let live = true
    api.cases(Object.fromEntries(params))
      .then((d) => { if (live) { setData(d); setError(null) } })
      .catch((e) => live && setError(e.message))
    return () => { live = false }
  }, [params])

  const active = [...params.entries()].filter(([k]) => k !== 'sort' && k !== 'q')
  const moreCount = active.filter(([k]) => !(PRIMARY as readonly string[]).includes(k)).length
  const f = data?.facets ?? {}

  return (
    <main className="page" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="library-head">
        <div className="stack">
          <span className="eyebrow">Shared by partner sites</span>
          <h1 className="h1">Case library</h1>
          <p className="lede">
            {data ? `${data.total} case${data.total === 1 ? '' : 's'} from ${data.sites} site${data.sites === 1 ? '' : 's'}` : 'Loading…'}
            {data && (active.length || get('q')) ? ` · showing ${data.cases.length}` : ''}
          </p>
        </div>
        <div className="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <label className="sr-only" htmlFor="q">Search cases</label>
          <input id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search diagnosis, stain, region…" />
        </div>
      </div>

      <DailyCard />

      <div className="glass on-glass" style={{ gap: 16 }}>
        <div className="filters">
          {PRIMARY.map((k) => <SelectFilter key={k} k={k} facets={f[k] ?? []} value={get(k)} onChange={(v) => set(k, v)} />)}
          <label className="field small">Sort
            <select value={get('sort')} onChange={(e) => set('sort', e.target.value)}>
              <option value="">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="reviews">Most reviewed</option>
            </select>
          </label>
          <button type="button" className="btn white" aria-expanded={more} aria-controls="more-filters" onClick={() => setMore((m) => !m)}>
            {more ? 'Fewer filters' : 'More filters'}{moreCount ? ` (${moreCount})` : ''}
          </button>
        </div>

        {more && (
          <div id="more-filters" className="more-filters">
            {MORE_SELECT.map((k) => <SelectFilter key={k} k={k} facets={f[k] ?? []} value={get(k)} onChange={(v) => set(k, v)} />)}
            {MORE_CHIPS.map((k) => (
              <fieldset key={k} className="bare">
                <legend className="group-label">{LABELS[k]}</legend>
                <div className="chips">
                  {(f[k] ?? []).map((o) => {
                    const on = get(k) === o.value
                    return (
                      <label key={o.value} className={`chip${on ? ' on' : ''}`}>
                        <input type="radio" name={k} checked={on} onChange={() => set(k, on ? '' : o.value)} onClick={() => on && set(k, '')} />
                        {o.value} <span className="count">{o.count}</span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            ))}
            <fieldset className="bare">
              <legend className="group-label">{LABELS.media}</legend>
              <div className="chips">
                {(f.media ?? []).concat(['Dermoscopy', 'Clinical images', 'Histology images', 'Whole-slide link']
                  .filter((m) => !(f.media ?? []).some((x) => x.value === m)).map((value) => ({ value, count: 0 })))
                  .map((o) => {
                    const on = media.includes(o.value)
                    return (
                      <label key={o.value} className={`chip${on ? ' on' : ''}`}>
                        <input type="checkbox" checked={on} onChange={() => set('media', (on ? media.filter((x) => x !== o.value) : [...media, o.value]).join(','))} />
                        {o.value} <span className="count">{o.count}</span>
                      </label>
                    )
                  })}
              </div>
            </fieldset>
          </div>
        )}

        {active.length > 0 && (
          <div className="active-filters">
            {active.flatMap(([k, v]) => (k === 'media' ? v.split(',') : [v]).map((val) => (
              <button key={`${k}-${val}`} type="button" className="pill-x"
                onClick={() => set(k, k === 'media' ? media.filter((x) => x !== val).join(',') : '')}>
                {LABELS[k]}: {display(k, val)} <span aria-hidden="true">×</span><span className="sr-only">Remove filter</span>
              </button>
            )))}
            <button type="button" className="btn ghost sm" onClick={() => { setQ(''); setParams({}, { replace: true }) }}>Clear all</button>
          </div>
        )}
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {data && data.cases.length === 0 && <div className="empty">No cases match these filters.</div>}
      <div className="case-grid">
        {data?.cases.map((c) => <CaseCard key={c.id} c={c} />)}
      </div>
    </main>
  )
}
