import { useEffect, useState } from 'react'
import { api, initials, TOKENS, type Reward, STAFF_ROLES } from '../api'
import ProfileForm from '../components/ProfileForm'
import { useSession } from '../session'

export default function ProfilePage() {
  const { me, refresh, signOut } = useSession()
  const [editing, setEditing] = useState(false)
  const [rewards, setRewards] = useState<Reward[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => { api.rewards().then(setRewards).catch(() => {}) }, [])
  if (!me) return null

  async function redeem(r: Reward) {
    if (!confirm(`Spend ${r.cost} tokens on “${r.title}”?`)) return
    try {
      await api.redeem(r.id)
      setMsg({ ok: true, text: `Redeemed: ${r.title}. The program team will contact you to arrange it.` })
      refresh()
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    }
  }

  const earn: [string, number][] = [
    ['Submit a case that is accepted', TOKENS.caseAccepted],
    ['Review an open case', TOKENS.review],
    ['Practice on a teaching case', TOKENS.practice],
    ['Diagnosis matches the verified answer', TOKENS.match],
    ['Verify a case (attendings)', TOKENS.verify],
    ['Your case is used at grand rounds', TOKENS.grandRounds],
  ]

  return (
    <main className="page split">
      <div className="main">
        <div className="stack">
          <span className="eyebrow">Profile</span>
          <h1 className="h1">{me.name}</h1>
        </div>

        <section className="card" aria-labelledby="about">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <h2 id="about">About you</h2>
            {!editing && <button type="button" className="btn sm" onClick={() => setEditing(true)}>Edit</button>}
          </div>
          {editing ? (
            <ProfileForm initial={me} submitLabel="Save changes" onCancel={() => setEditing(false)}
              onSubmit={async (p) => { await api.updateMe(p); await refresh(); setEditing(false) }} />
          ) : (
            <div className="profile-head">
              <span className="avatar lg" aria-hidden="true">{initials(me.name)}</span>
              <div className="stack" style={{ gap: 8 }}>
                <span style={{ fontSize: 16 }}>{me.institution}{me.region ? ` · ${me.region}` : ''}</span>
                <div className="role-chips">{me.roles.map((r) => <span key={r} className="role-chip">{r}</span>)}</div>
                <span className="muted" style={{ fontSize: 14 }}>Signed in as {me.email}</span>
                {me.roles.some((r) => STAFF_ROLES.includes(r)) && !me.staff && (
                  <span className="muted" style={{ fontSize: 13 }}>Editor and attending permissions are pending approval by the GDEx team.</span>
                )}
              </div>
            </div>
          )}
          <div className="stats" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            <div className="stat"><b>{me.tokens}</b><span>tokens</span></div>
            <div className="stat"><b>{me.stats.submitted}</b><span>cases shared</span></div>
            <div className="stat"><b>{me.stats.reviews}</b><span>reviews</span></div>
            <div className="stat"><b>{me.stats.matched}</b><span>matched answers</span></div>
          </div>
        </section>

        <section className="card" aria-labelledby="rewards">
          <div className="stack">
            <h2 id="rewards">Rewards</h2>
            <p className="body2 muted">Larger rewards need more tokens to qualify.</p>
          </div>
          {rewards.map((r) => {
            const short = Math.max(0, r.cost - me.tokens)
            return (
              <div key={r.id} className="reward">
                <div className="reward-top">
                  <div className="stack" style={{ gap: 4 }}>
                    <b>{r.title}</b>
                    <span className="muted" style={{ fontSize: 14 }}>{r.description}</span>
                  </div>
                  <span className="reward-cost">{r.cost} tokens</span>
                </div>
                <div className="progress" role="progressbar" aria-label={`Progress to ${r.title}`} aria-valuemin={0} aria-valuemax={r.cost} aria-valuenow={Math.min(me.tokens, r.cost)}>
                  <div style={{ width: `${Math.min(100, (me.tokens / r.cost) * 100)}%` }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span className="muted" style={{ fontSize: 14 }}>{short ? `${short} more tokens to qualify` : 'You qualify'}</span>
                  <button type="button" className={`btn sm ${short ? '' : 'primary'}`} disabled={!!short} onClick={() => redeem(r)}>Redeem</button>
                </div>
              </div>
            )
          })}
          {msg && <div className={`alert ${msg.ok ? 'ok' : 'error'}`} role="status">{msg.text}</div>}
        </section>
      </div>

      <aside className="side">
        <div className="card" style={{ gap: 10 }}>
          <h2>How to earn</h2>
          <table className="earn-table"><tbody>
            {earn.map(([l, n]) => <tr key={l}><td>{l}</td><td>+{n}</td></tr>)}
          </tbody></table>
        </div>
        <div className="card" style={{ gap: 10 }}>
          <h2>Token history</h2>
          <ul className="ledger">
            {me.ledger.map((l) => (
              <li key={l.id}><span>{l.reason}</span><span className={l.amount < 0 ? 'neg' : ''}>{l.amount > 0 ? '+' : ''}{l.amount}</span></li>
            ))}
          </ul>
        </div>
        <button type="button" className="btn white" onClick={signOut}>Sign out</button>
      </aside>
    </main>
  )
}
