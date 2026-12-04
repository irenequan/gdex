import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, initials, type Reward } from '../api'
import { useSession } from '../session'

/** Right-hand profile summary: who you are, your activity, and progress to the next reward. */
export default function ProfileCard() {
  const { me } = useSession()
  const [rewards, setRewards] = useState<Reward[]>([])
  useEffect(() => { api.rewards().then(setRewards).catch(() => {}) }, [])
  if (!me) return null

  const next = rewards.find((r) => r.cost > me.tokens) ?? null
  const accuracy = me.stats.scored ? Math.round((me.stats.matched / me.stats.scored) * 100) : null

  return (
    <div className="card" style={{ gap: 16 }}>
      <div className="profile-head">
        <span className="avatar lg" aria-hidden="true">{initials(me.name)}</span>
        <div className="stack" style={{ gap: 4, minWidth: 0 }}>
          <span className="name" style={{ fontSize: 20, fontWeight: 500 }}>{me.name}</span>
          <span className="muted" style={{ fontSize: 14 }}>{me.institution}</span>
        </div>
      </div>
      <div className="role-chips">{me.roles.map((r) => <span key={r} className="role-chip">{r}</span>)}</div>
      <div className="stats">
        <div className="stat"><b>{me.tokens}</b><span>tokens</span></div>
        <div className="stat"><b>{me.stats.reviews}</b><span>reviews</span></div>
        <div className="stat"><b>{accuracy === null ? '–' : `${accuracy}%`}</b><span>matched</span></div>
      </div>
      {next && (
        <div className="stack" style={{ gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
            <span>Next: <b style={{ fontWeight: 500 }}>{next.title}</b></span>
            <span className="muted">{me.tokens}/{next.cost}</span>
          </div>
          <div className="progress" role="progressbar" aria-label={`Progress to ${next.title}`} aria-valuemin={0} aria-valuemax={next.cost} aria-valuenow={me.tokens}>
            <div style={{ width: `${Math.min(100, (me.tokens / next.cost) * 100)}%` }} />
          </div>
        </div>
      )}
      <Link to="/profile" className="btn block">View profile &amp; rewards</Link>
    </div>
  )
}
