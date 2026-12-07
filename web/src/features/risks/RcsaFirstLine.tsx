import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ResponseInput } from '../assessments/AssignedAssessment'
import type { AssignedRequest } from '../assessments/AssignedAssessment'
import { command, v1 } from '../programs/v1Client'
import type { Answer, Artifact } from '../programs/v1Client'

export function RcsaFirstLine({ cycleId, cycleVersion, requestId, actorId }: {
  cycleId: string; cycleVersion: number; requestId: string; actorId: string
}) {
  const path = `/api/v1/evidence/requests/${encodeURIComponent(requestId)}`
  const [request, setRequest] = useState<AssignedRequest>()
  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [draftVersion, setDraftVersion] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    async function load() {
      const item = await v1<AssignedRequest>(path, options)
      if (item.id !== requestId || item.subject_type !== 'RCSA_CYCLE' || item.subject_id !== cycleId ||
          item.recipient?.principal_id !== actorId || !item.form_template_version) throw Error('The assignment is unavailable to this account.')
      if (controller.signal.aborted) return
      setRequest(item)
      if (!['READY', 'IN_PROGRESS'].includes(item.status)) return
      const draft = await v1<{ answers: Record<string, Answer>; version: number }>(path + '/draft', options)
      if (controller.signal.aborted) return
      setAnswers(draft.answers ?? {})
      setDraftVersion(draft.version)
    }
    void load().catch(failure => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'The assignment could not be opened.') })
    return () => controller.abort()
  }, [actorId, cycleId, path, requestId])

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try { await action() }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'The assessment could not be saved.') }
    finally { setBusy(false) }
  }

  async function complete() {
    await command(`/api/v1/rcsa/cycles/${encodeURIComponent(cycleId)}/first-line-complete`, { expected_version: cycleVersion })
    window.location.reload()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!request || draftVersion === undefined || submitted || unsupported) return
    void run(async () => {
      await command(path + '/submissions', { expected_version: request.version, answers, channel: 'INTERNAL' })
      setSubmitted(true)
      await complete()
    })
  }

  const locked = request && !['READY', 'IN_PROGRESS'].includes(request.status)
  const unsupported = request?.fields.some(field => field.condition || !['single_select', 'integer', 'long_text', 'file'].includes(field.type))
  return <>
    {request && <p>Published form revision {request.form_template_version}</p>}
    {error && <p role="alert">{error}</p>}
    {submitted || request?.status === 'SUBMITTED' ? <button type="button" className="button primary" disabled={busy} onClick={() => void run(complete)}>Send saved response for independent review</button>
      : locked ? <p role="status">Response status: {request.status.toLowerCase().replaceAll('_', ' ')}</p>
      : request && unsupported ? <p role="status">This published form contains fields unavailable in the RCSA workspace.</p>
      : request && draftVersion !== undefined ? <form onSubmit={submit}>
        <div className="rcsa-card-grid">{request.fields.map(field => <div key={field.id} className="risk-field">
          {field.type === 'file' ? <label>{field.label}<input type="file" disabled={busy}
            required={field.required && !answers[field.id]?.artifact_ids?.length} onChange={event => {
              const file = event.target.files?.[0]
              if (!file) return
              void run(async () => {
                const body = new FormData()
                body.set('request_id', request.id)
                body.set('field_id', field.id)
                body.set('file', file)
                const artifact = await v1<Artifact>('/api/v1/evidence/artifacts', { method: 'POST', body })
                setAnswers(previous => ({ ...previous, [field.id]: { artifact_ids: [artifact.id] } }))
              })
            }}/>{!!answers[field.id]?.artifact_ids?.length && <small>Supporting document attached</small>}</label>
            : <ResponseInput field={field} label={field.label} answer={answers[field.id] ?? {}} disabled={busy}
              onChange={value => setAnswers(previous => ({ ...previous, [field.id]: value }))}/>}
        </div>)}</div>
        <div className="risk-dialog-actions"><button type="button" className="button" disabled={busy} onClick={() => void run(async () => {
          const saved = await command<{ version: number }>(path + '/draft', { expected_version: draftVersion, answers, presentation_mode: 'AUTOMATIC' })
          setDraftVersion(saved.version)
        })}>Save draft</button><button type="submit" className="button primary" disabled={busy}>Submit for independent review</button></div>
      </form> : !error && <p role="status">Loading first-line assessment…</p>}
  </>
}
