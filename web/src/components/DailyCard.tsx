import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, TOKENS, type Daily } from '../api'
import { useSession } from '../session'

const weekday = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'narrow', timeZone: 'UTC' })
const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })
function untilNext(iso: string) {
  const ms = Math.max(0, Date.parse(iso) - Date.now())
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000)
  return h ? `${h} h ${m} min` : `${m} min`
}

/** Case of the day: one practice case for everyone, a streak, and a small leaderboard. */
export default function DailyCard() {
  const { me } = useSession()
  const [d, setD] = useState<Daily | null>(null)
  useEffect(() => { api.daily().then(setD).catch(() => setD(null)) }, [me?.id, me?.tokens])
  if (!d) return null
  const done = d.status !== 'todo'
  const outcome = d.status === 'revealed' ? 'You viewed the answer today.'
    : d.matched ? 'You matched the verified diagnosis.' : 'Solved. See how others answered.'

  return (
    <section className="daily" aria-labelledby="daily-title">
      <div className="daily-main">
        <span className="daily-eyebrow">Case of the day · {longDate(d.date)}</span>
        <h2 id="daily-title">{d.case.title}</h2>
        <p className="daily-meta">{d.case.category} · {d.case.site}, {d.case.region}</p>
        <div className="daily-actions">
          {done ? (
            <>
              <span className={`daily-result${d.matched ? ' ok' : ''}`}>{d.status === 'reviewed-before' ? 'You solved this case before.' : outcome}</span>
              <Link className="btn white" to={`/cases/${d.case.id}`}>See answer and discussion</Link>
            </>
          ) : (
            <Link className="btn white" to={`/cases/${d.case.id}`}>Solve today’s case · +{TOKENS.daily} bonus</Link>
          )}
        </div>
        <p className="daily-foot">
          {d.players} {d.players === 1 ? 'person has' : 'people have'} solved it today{d.matchedPct !== null ? ` · ${d.matchedPct}% matched` : ''} · next case in {untilNext(d.nextAt)}
        </p>
      </div>

      <div className="daily-side">
        <div className="streak">
          <span className="streak-num">{d.streak}</span>
          <span className="streak-label">day streak<br /><span>best {Math.max(d.best, d.streak)}</span></span>
        </div>
        <ol className="week" aria-label="Last 7 days">
          {d.week.map((w, i) => (
            <li key={w.date} className={`${w.answered ? 'on' : ''}${i === 6 ? ' today' : ''}`} title={w.date}>
              <span className="dot" aria-hidden="true" />
              <span className="sr-only">{w.date}: {w.answered ? 'solved' : 'not solved'}</span>
              <span aria-hidden="true">{weekday(w.date)}</span>
            </li>
          ))}
        </ol>
        <p className="streak-note">+{TOKENS.streakWeek} bonus every 7 days in a row</p>
        {d.leaderboard.length > 0 && (
          <div className="leaders">
            <span className="daily-eyebrow">Longest streaks</span>
            <ol>
              {d.leaderboard.map((l) => (
                <li key={l.id} className={l.id === me?.id ? 'me' : ''}>
                  <span>{l.name}<small>{l.institution}</small></span>
                  <b>{l.streak}</b>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  )
}
