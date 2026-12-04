import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, initials, timeAgo, type ForumAuthor, type ForumPost } from '../api'

function Byline({ a, at }: { a: ForumAuthor; at: string }) {
  return (
    <div className="byline">
      <span className="avatar" aria-hidden="true">{initials(a.name)}</span>
      <span className="stack" style={{ gap: 1 }}>
        <span style={{ fontWeight: 500 }}>{a.name}</span>
        <span className="muted" style={{ fontSize: 13 }}>{[a.role, a.institution].filter(Boolean).join(' · ')} · <time dateTime={at}>{timeAgo(at)}</time></span>
      </span>
    </div>
  )
}

export default function ForumPostPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [p, setP] = useState<ForumPost | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [showSpoiler, setShowSpoiler] = useState(false)

  useEffect(() => { api.forumPost(id).then(setP).catch((e) => setError(e.message)) }, [id])

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(null)
    try { await fn() } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  const comment = (e: FormEvent) => {
    e.preventDefault()
    run(async () => { setP(await api.addComment(id, reply)); setReply('') })
  }

  if (!p) {
    return (
      <main className="page tight">
        {error ? <div className="alert error" role="alert">{error} · <Link to="/forum">Back to the forum</Link></div> : <p className="muted">Loading post…</p>}
      </main>
    )
  }

  const hidden = !!p.case?.practice && !p.case.solved && !showSpoiler

  return (
    <main className="page tight forum-thread">
      <Link to="/forum" className="back">← Back to forum</Link>

      <article className="card">
        <div className="post-meta">
          <span className="badge topic">{p.topic}</span>
          {p.case && <Link to={`/cases/${p.case.id}`} className="badge case-link">Case: {p.case.title}</Link>}
        </div>
        <h1 className="h1 sm">{p.title}</h1>
        <Byline a={p.author} at={p.createdAt} />
        {hidden ? (
          <div className="alert info">
            This post discusses a practice case you haven’t solved yet, and may reveal the answer.{' '}
            <Link to={`/cases/${p.case!.id}`}>Solve it first</Link> or{' '}
            <button className="btn ghost sm" style={{ padding: 0 }} onClick={() => setShowSpoiler(true)}>show the post anyway</button>.
          </div>
        ) : (
          <p className="post-body">{p.body}</p>
        )}
        {p.canDelete && (
          <div className="actions">
            <button className="btn sm" disabled={busy} onClick={() => {
              if (window.confirm('Delete this post and all its comments? This can’t be undone.')) run(async () => { await api.deletePost(p.id); navigate('/forum') })
            }}>Delete post</button>
          </div>
        )}
      </article>

      {!hidden && (
        <section className="card" aria-labelledby="comments">
          <h2 id="comments">{p.comments.length ? `${p.comments.length} ${p.comments.length === 1 ? 'comment' : 'comments'}` : 'No comments yet'}</h2>
          {p.comments.map((c) => (
            <div key={c.id} className="comment">
              <Byline a={c.author} at={c.createdAt} />
              <p className="post-body">{c.body}</p>
              {c.canDelete && (
                <button className="btn ghost sm" disabled={busy} onClick={() => {
                  if (window.confirm('Delete this comment?')) run(async () => setP(await api.deleteComment(p.id, c.id)))
                }}>Delete</button>
              )}
            </div>
          ))}
          <form onSubmit={comment} className="stack" style={{ gap: 12 }}>
            <label className="field">Add a comment
              <textarea rows={3} value={reply} onChange={(e) => setReply(e.target.value)} maxLength={3000} required placeholder="Share your experience or a reference…" />
            </label>
            {error && <div className="alert error" role="alert">{error}</div>}
            <div className="actions">
              <button type="submit" className="btn primary" disabled={busy || !reply.trim()}>{busy ? 'Posting…' : 'Comment'}</button>
            </div>
          </form>
        </section>
      )}
    </main>
  )
}
