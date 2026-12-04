import { useState, type FormEvent } from 'react'
import { ROLES, STAFF_ROLES, type ProfileInput } from '../api'

export default function ProfileForm({ initial, submitLabel, onSubmit, onCancel }: {
  initial?: Partial<ProfileInput>
  submitLabel: string
  onSubmit: (p: ProfileInput) => Promise<void>
  onCancel?: () => void
}) {
  const [p, setP] = useState<ProfileInput>({ name: '', roles: [], institution: '', region: '', ...initial })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try { await onSubmit(p) } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  const toggle = (r: string) => setP((x) => ({ ...x, roles: x.roles.includes(r) ? x.roles.filter((y) => y !== r) : [...x.roles, r] }))

  return (
    <form onSubmit={submit} noValidate className="stack" style={{ gap: 18 }}>
      <label className="field">Full name
        <input type="text" autoComplete="name" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="e.g. Jordan Lee" />
      </label>
      <fieldset className="bare">
        <legend className="group-label">Roles <span className="muted" style={{ fontWeight: 400 }}>(choose all that apply)</span></legend>
        <div className="chips">
          {ROLES.map((r) => (
            <label key={r} className={`chip${p.roles.includes(r) ? ' on' : ''}`}>
              <input type="checkbox" checked={p.roles.includes(r)} onChange={() => toggle(r)} />{r}
            </label>
          ))}
        </div>
        {p.roles.some((r) => STAFF_ROLES.includes(r)) && (
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 13 }}>Editor and attending permissions (accepting and verifying cases) are switched on by the GDEx team after they confirm your role.</p>
        )}
      </fieldset>
      <div className="grid-2">
        <label className="field">Institution
          <input type="text" autoComplete="organization" value={p.institution} onChange={(e) => setP({ ...p, institution: e.target.value })} placeholder="e.g. Northwestern University" />
        </label>
        <label className="field">Country
          <input type="text" autoComplete="country-name" value={p.region} onChange={(e) => setP({ ...p, region: e.target.value })} placeholder="e.g. United States" />
        </label>
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <div className="actions">
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  )
}
