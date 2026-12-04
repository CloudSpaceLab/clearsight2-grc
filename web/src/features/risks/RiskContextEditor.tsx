import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { updateRiskContext } from './riskApi'
import type { RiskContextFields, RiskRecord } from './riskApi'

const categories = ['Information security', 'Service continuity', 'Execution', 'Third party', 'Technology', 'Process', 'Fraud', 'Third-party', 'People', 'External']
const descriptions = [['cause', 'Cause'], ['event', 'Risk event'], ['impact', 'Business consequence']] as const

export function RiskContextEditor({ record, scopePath, owner, backHref }: {
  record: RiskRecord; scopePath: string; owner: string; backHref: string
}) {
  const risk = record.risk
  const [fields, setFields] = useState<RiskContextFields>(() => ({
    name: risk.name, category: risk.category, cause: risk.cause, event: risk.event, impact: risk.impact,
  }))
  const [rationale, setRationale] = useState('')
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const phaseChanged = useRef(false)
  useEffect(() => {
    if (phaseChanged.current) (review ? reviewHeading.current : titleInput.current)?.focus()
  }, [review])
  const changes = ([['name', 'Risk title'], ['category', 'Category'], ...descriptions] as const)
    .filter(([key]) => fields[key].trim() !== risk[key])

  function update(key: keyof RiskContextFields, value: string) {
    setFields(current => ({ ...current, [key]: value }))
  }
  function goToReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!changes.length) { setError('Change at least one risk field before reviewing.'); return }
    if (fields.name.trim().length < 3 || descriptions.some(([key]) => fields[key].trim().length < 10) || rationale.trim().length < 12) {
      setError('Enter a clear risk title, cause, event, consequence and change rationale.')
      return
    }
    setError('')
    phaseChanged.current = true
    setReview(true)
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const saved = await updateRiskContext(risk, fields, rationale.trim())
      if (saved.id !== risk.id || saved.organization_scope_id !== risk.organization_scope_id) throw Error('The saved record did not match this risk.')
      window.location.assign(backHref)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The risk context could not be saved.')
      setBusy(false)
    }
  }
  return <>
    <header className="risk-heading control-test-heading">
      <div><span className="risk-eyebrow">Risk accountability</span><h1>Edit risk context</h1>
        <p>{risk.name} · {scopePath}</p></div>
      <a className="button" href={backHref}>Back to risk</a>
    </header>
    <p className="risk-panel risk-editor-note">The accountable location and accepted ratings are pinned. Use an independent RCSA assessment to change the effective residual rating.</p>
    {review ? <form className="risk-panel control-test-form" onSubmit={save}>
      <h2 ref={reviewHeading} tabIndex={-1}>Review changes</h2>
      <dl className="control-test-facts">
        {changes.map(([key, label]) => <div key={key}><dt>{label}</dt>
          <dd className="risk-context-comparison"><span><small>Current</small>{risk[key] || 'Unrecorded'}</span>
            <span><small>Proposed</small>{fields[key].trim() || 'Unrecorded'}</span></dd></div>)}
        <div><dt>Change rationale</dt><dd>{rationale.trim()}</dd></div>
      </dl>
      {error && <p role="alert">{error}</p>}
      <div className="control-test-actions">
        <a className="button" href={busy ? undefined : backHref}>Cancel</a>
        <button type="button" className="button" disabled={busy} onClick={() => { setReview(false); setError('') }}>Back to edit</button>
        <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save risk context'}</button>
      </div>
    </form> : <form className="risk-panel control-test-form" onSubmit={goToReview}>
      <fieldset className="control-test-grid" aria-label="Risk context">
        <label className="risk-field">Risk title<input ref={titleInput} value={fields.name} onChange={event => update('name', event.target.value)} required minLength={3}/></label>
        <label className="risk-field">Accountable owner<input value={owner} readOnly/></label>
        <label className="risk-field">Category<select aria-label="Category" value={fields.category} onChange={event => update('category', event.target.value)} required>
          <option value="" disabled>Choose a category</option>
          {[...new Set([fields.category, risk.category, ...categories].filter(Boolean))].map(category => <option key={category}>{category}</option>)}
        </select></label>
        <label className="risk-field">Primary control<input value="No primary designation recorded" readOnly/>
          {record.control_details.length > 0 && <small>Linked: {record.control_details.map(item => item.implementation_name).join(', ')}</small>}</label>
        {descriptions.map(([key, label]) => <label className="risk-field full" key={key}>{label}
          <textarea aria-label={label} rows={4} value={fields[key]} onChange={event => update(key, event.target.value)} required minLength={10}/></label>)}
        <label className="risk-field full">Change rationale<textarea aria-label="Change rationale" rows={3} value={rationale} onChange={event => setRationale(event.target.value)} required minLength={12} maxLength={4000}/></label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="control-test-actions">
        <a className="button" href={backHref}>Discard draft</a>
        <button className="button primary">Review changes</button>
      </div>
    </form>}
  </>
}
