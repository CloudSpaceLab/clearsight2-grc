import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { command } from '../programs/v1Client'
import { listRisks } from './riskApi'
import type { Risk } from './riskApi'

export function RcsaCycleEditor({ scope, owner, href, onClose }: {
  scope: string; owner: string; href: string; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [risks, setRisks] = useState<Risk[]>()
  const [selected, setSelected] = useState<string[]>([])
  const [name, setName] = useState('')
  const [step, setStep] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = useRef<HTMLHeadingElement>(null)

  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => { title.current?.focus() }, [step])
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const population: Risk[] = []
      let cursor = ''
      do {
        const page = await listRisks(scope, '', cursor, controller.signal)
        population.push(...page.items.map(item => item.risk).filter(risk => risk.status === 'ACTIVE'))
        cursor = page.next_cursor ?? ''
      } while (cursor)
      if (!controller.signal.aborted) setRisks(population)
    }
    void load().catch(() => { if (!controller.signal.aborted) setError('The scoped risk population could not be loaded.') })
    return () => controller.abort()
  }, [scope])

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !name.trim() || !selected.length) return
    if (step === 1) { setStep(2); return }
    setBusy(true)
    setError('')
    try {
      const result = await command<{ cycle: { id: string } }>('/api/v1/rcsa/cycles', {
        name: name.trim(), code: `RCSA-${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`, trigger_kind: 'MANUAL', risk_ids: selected,
      })
      window.location.assign(href + '&cycle=' + encodeURIComponent(result.cycle.id))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The cycle could not be created.')
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="risk-panel risk-editor" aria-labelledby="rcsa-create-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <form onSubmit={event => void advance(event)}>
      <span className="risk-eyebrow">Create cycle · Step {step} of 2</span>
      <h2 id="rcsa-create-title" ref={title} tabIndex={-1}>{step === 1 ? 'Choose the assessment population' : 'Launch the cycle'}</h2>
      {step === 1 ? <>
        <p>Choose the risks to pin in this cycle.</p>
        <label className="risk-field">Cycle name<input required maxLength={240} value={name} onChange={event => setName(event.target.value)}/></label>
        <fieldset><legend>Scoped active risks</legend>
          {risks?.map(risk => <label className="rcsa-risk-choice" key={risk.id}>
            <input type="checkbox" checked={selected.includes(risk.id)} onChange={event => {
              const checked = event.target.checked
              setSelected(previous => checked ? [...previous, risk.id] : previous.filter(id => id !== risk.id))
            }}/><span>{risk.name} <small>{risk.code}</small></span></label>)}
          {!risks && !error && <p role="status">Loading active risks…</p>}
          {risks?.length === 0 && <p>No active risks are available in this scope.</p>}
        </fieldset>
      </> : <>
        <h3>{name.trim()}</h3><p>First-line owner · {owner}</p>
        <ul>{risks?.filter(risk => selected.includes(risk.id)).map(risk => <li key={risk.id}>{risk.name}</li>)}</ul>
        <p>Creating a draft pins the selected risks and their linked controls. Reviewer authority and the assessment deadline are managed separately.</p>
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="risk-dialog-actions">
        <button type="button" className="button" disabled={busy} onClick={step === 1 ? onClose : () => setStep(1)}>{step === 1 ? 'Cancel' : 'Back'}</button>
        <button className="button primary" disabled={busy || !name.trim() || !selected.length}>{step === 1 ? 'Continue' : busy ? 'Creating…' : 'Create cycle'}</button>
      </div>
    </form>
  </dialog>
}
