import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, initials, timeAgo, type CaseSummary, type ForumList, type ForumPostSummary } from '../api'

function NewPostForm({ topics, onCancel }: { topics: string[]; onCancel: () => void }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [topic, setTopic] = useState(topics[0] ?? 'General')
  const [caseId, setCaseId] = useState('')
  const [cases, setCases] = useState<CaseSummary[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { api.cases({}).then((d) => setCases(d.cases)).catch(() => {}) }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const p = await api.createPost({ title, body, topic, caseId: caseId || undefined })
      navigate(`/forum/${p.id}`)
    } catch (err) { setError((err as Error).message); setBusy(false) }
  }

  return (
    <form className="card" onSubmit={submit} aria-labelledby="new-post">
      <h2 id="new-post">New post</h2>
      <label className="field">Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required placeholder="Ask a question or start a discussion" />
      </label>
      <div className="chips" role="radiogroup" aria-label="Topic">
        {topics.map((t) => (
          <label key={t} className={`chip${topic === t ? ' on' : ''}`}>
            <input type="radio" name="topic" value={t} checked={topic === t} onChange={() => setTopic(t)} />{t}
          </label>
        ))}
      </div>
      <label className="field">Post
        <textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} required
          placeholder="Share context, what you’ve tried, and what you’d like input on." />
      </label>
      <label className="field"><span>Link a case <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></span>
        <select value={caseId} onChange={(e) => setCaseId(e.target.value)}>
          <option value="">No case</option>
          {cases.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <p className="alert info" style={{ margin: 0 }}>Don’t include names, dates of birth, record numbers or identifiable photos. Discussing a practice case can reveal its answer to others.</p>
      {error && <div className="alert error" role="alert">{error}</div>}
      <div className="actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Posting…' : 'Post'}</button>
      </div>
    </form>
  )
}

function PostRow({ p }: { p: ForumPostSummary }) {
  return (
    <Link to={`/forum/${p.id}`} className="post-row">
      <span className="avatar" aria-hidden="true">{initials(p.author.name)}</span>
      <span className="post-main">
        <span className="post-meta">
          <span className="badge topic">{p.topic}</span>
          {p.case && <span className="badge case-link">Case: {p.case.title}</span>}
        </span>
        <span className="post-title">{p.title}</span>
        <span className="post-excerpt">{p.case?.practice && !p.case.solved ? 'Discusses a practice case you haven’t solved yet. Open to read.' : p.excerpt}</span>
        <span className="post-by">{p.author.name} · {p.author.institution} · {timeAgo(p.createdAt)}</span>
      </span>
      <span className="post-count" aria-label={`${p.commentCount} comments`}>
        <strong>{p.commentCount}</strong>
        <span>{p.commentCount === 1 ? 'comment' : 'comments'}</span>
      </span>
    </Link>
  )
}

export default function ForumPage() {
  const [params, setParams] = useSearchParams()
  const topic = params.get('topic') ?? ''
  const [q, setQ] = useState(params.get('q') ?? '')
  const [data, setData] = useState<ForumList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [composing, setComposing] = useState(params.get('new') === '1')

  const search = params.get('q') ?? ''
  useEffect(() => {
    api.forum({ topic, q: search }).then(setData).catch((e) => setError(e.message))
  }, [topic, search])

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    next.delete('new')
    setParams(next, { replace: true })
  }

  return (
    <main className="page" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="library-head">
        <div className="stack">
          <span className="eyebrow">Community</span>
          <h1 className="h1">Forum</h1>
          <p className="lede">{data ? `${data.total} ${data.total === 1 ? 'post' : 'posts'} · ask questions, share resources and discuss cases with partner sites` : 'Loading…'}</p>
        </div>
        {!composing && <button className="btn primary" onClick={() => setComposing(true)}>New post</button>}
      </div>

      {composing && data && <NewPostForm topics={data.topics} onCancel={() => setComposing(false)} />}

      <div className="forum-tools">
        <div className="chips" role="group" aria-label="Filter by topic">
          <button className={`chip${!topic ? ' on' : ''}`} aria-pressed={!topic} onClick={() => set('topic', '')}>All</button>
          {data?.topics.map((t) => (
            <button key={t} className={`chip${topic === t ? ' on' : ''}`} aria-pressed={topic === t} onClick={() => set('topic', topic === t ? '' : t)}>
              {t} <span className="count">{data.counts[t] ?? 0}</span>
            </button>
          ))}
        </div>
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); set('q', q.trim()) }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <label className="sr-only" htmlFor="forum-q">Search the forum</label>
          <input id="forum-q" type="search" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) set('q', '') }} placeholder="Search posts and comments…" />
        </form>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {data && (data.posts.length ? (
        <div className="post-list">{data.posts.map((p) => <PostRow key={p.id} p={p} />)}</div>
      ) : (
        <div className="empty">{topic || search ? 'No posts match.' : 'No posts yet. Start the first discussion.'}</div>
      ))}
    </main>
  )
}
