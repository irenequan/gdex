import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type CaseSummary } from '../api'
import CaseCard from '../components/CaseCard'
import CaseView from '../components/CaseView'
import DailyCard from '../components/DailyCard'

type Queue = { cases: CaseSummary[]; practice: CaseSummary[]; pendingAcceptance: CaseSummary[] }

export default function ReviewQueuePage() {
  const [q, setQ] = useState<Queue | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { api.reviewQueue().then(setQ).catch((e) => setError(e.message)) }, [])

  if (error) return <main className="page"><div className="alert error" role="alert">{error}</div></main>
  if (!q) return <main className="page"><p className="muted">Loading queue…</p></main>

  const pending = q.pendingAcceptance.length > 0 && (
    <section className="page" style={{ paddingBottom: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h2 style={{ margin: 0, fontSize: 20, fontWeight: 500 }}>Waiting for editor check ({q.pendingAcceptance.length})</h2>
      <div className="case-grid">{q.pendingAcceptance.map((c) => <CaseCard key={c.id} c={c} />)}</div>
    </section>
  )

  if (!q.cases.length) {
    return (
      <>
        {pending}
        <main className="page" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="stack">
            <span className="eyebrow">Review</span>
            <h1 className="h1">You’re all caught up</h1>
            <p className="lede">No open cases are waiting for you. Keep sharp with a practice case: the answer stays hidden until you commit.</p>
          </div>
          <DailyCard />
          {q.practice.length > 0 ? (
            <div className="case-grid">{q.practice.map((c) => <CaseCard key={c.id} c={c} />)}</div>
          ) : (
            <div className="empty">You’ve worked through every case. <Link to="/library">Browse the library</Link>.</div>
          )}
        </main>
      </>
    )
  }

  const [next, ...rest] = q.cases
  return (
    <>
      {pending}
      <section className="page" style={{ paddingBottom: 0 }}><DailyCard /></section>
      <CaseView
        id={next.id}
        header={
          <span style={{ fontSize: 14, color: 'var(--muted)' }}>
            Next in your queue{rest.length ? ` · ${rest.length} more after this` : ''}
            {q.practice.length ? ` · ${q.practice.length} practice cases` : ''} · <Link to="/library">Back to library</Link>
          </span>
        }
      />
    </>
  )
}
