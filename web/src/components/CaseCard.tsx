import { Link } from 'react-router-dom'
import { STATUS, TOKENS, type CaseSummary } from '../api'

export default function CaseCard({ c }: { c: CaseSummary }) {
  const s = STATUS[c.status]
  const tokenText =
    c.status === 'open' ? `+${TOKENS.review} to review`
      : c.status === 'pending' ? 'Awaiting editor'
        : `Practice · +${TOKENS.practice}`
  const bg = (img: string | null, color: string) =>
    img ? { backgroundImage: `url(${img})`, backgroundColor: color } : { backgroundColor: color }
  return (
    <Link to={`/cases/${c.id}`} className="case-card">
      <div className="case-imgs">
        <div style={bg(c.thumb.clinical, c.colors.clin)}><span className="img-tag">Clinical</span></div>
        <div style={bg(c.thumb.histo, c.colors.he)}><span className="img-tag">H&amp;E</span></div>
      </div>
      <div className="case-body">
        <div className="badges">
          <span className="badge" style={{ background: s.bg, color: s.fg }}>{s.label}</span>
          <span className="badge plain">{c.category}</span>
          {c.source && <span className="badge src">Gorgas Course</span>}
        </div>
        <h2>{c.title}</h2>
        <p>{c.site}{c.fitzpatrick !== 'Not stated' ? ` · Fitzpatrick ${c.fitzpatrick}` : ''}</p>
        <div className="case-foot">
          <span>{c.reviewCount} {c.reviewCount === 1 ? 'review' : 'reviews'}</span>
          <span className="tok">{tokenText}</span>
        </div>
      </div>
    </Link>
  )
}
