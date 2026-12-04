/**
 * GDEx "reversed microscope G": the microscope's arm forms the G, with a globe at its center.
 * Drawn on a 43 × 76 grid. `tone` picks white-on-dark or ink-on-light.
 */
export const BRAND = { night: '#251c30', pink: '#d1628f', lilac: '#c0afeb', lilacDeep: '#8a76d1' }

export function Mark({ height = 40, tone = 'dark' }: { height?: number; tone?: 'dark' | 'light' }) {
  const ink = tone === 'dark' ? '#ffffff' : BRAND.night
  const hole = tone === 'dark' ? BRAND.night : '#ffffff'
  return (
    <svg width={(height * 43) / 76} height={height} viewBox="0 0 43 76" aria-hidden="true" style={{ flexShrink: 0 }}>
      <g fill="none" stroke={ink}>
        <path d="M26.34 39.08 A13.5 13.5 0 1 0 33.47 50.06" strokeWidth="6.5" />
        <line x1="25" y1="49.9" x2="36.6" y2="49.9" strokeWidth="5.5" />
        <line x1="5" y1="4" x2="8.6" y2="9.2" strokeWidth="4.5" />
        <line x1="10.3" y1="11.6" x2="24.4" y2="32" strokeWidth="6" />
      </g>
      <circle cx="26.6" cy="35.8" r="2.8" fill={ink} />
      <circle cx="26.6" cy="35.8" r="1.1" fill={hole} />
      <rect x="18" y="62" width="4" height="9" fill={ink} />
      <rect x="3" y="70" width="37" height="3.6" rx="1.8" fill={ink} />
      <circle cx="17.5" cy="50.6" r="6.2" fill={BRAND.pink} />
      <g fill="none" stroke="#fff" strokeWidth="1.1">
        <ellipse cx="17.5" cy="50.6" rx="2.5" ry="6.2" />
        <line x1="11.3" y1="50.6" x2="23.7" y2="50.6" />
        <line x1="17.5" y1="44.4" x2="17.5" y2="56.8" />
      </g>
    </svg>
  )
}

/** App-icon tile: the mark on night purple. */
export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: size * 0.23, background: BRAND.night, display: 'inline-grid', placeItems: 'center', flexShrink: 0 }}>
      <Mark height={size * 0.72} />
    </span>
  )
}

/** Wordmark: the microscope stands in for the G, then "DE" and a lilac "x". */
export function Wordmark({ size = 28, tone = 'dark', tagline = false }: { size?: number; tone?: 'dark' | 'light'; tagline?: boolean }) {
  return (
    <span className={`wordmark ${tone}`} style={{ fontSize: size }}>
      <span className="wordmark-row">
        <Mark height={size * 1.75} tone={tone} />
        <span className="wordmark-name">DE<span>x</span></span>
      </span>
      {tagline && <span className="wordmark-tag">Global Dermatology Exchange</span>}
    </span>
  )
}
