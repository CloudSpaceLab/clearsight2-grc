import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ResponseInput } from '../assessments/AssignedAssessment'
import type { AssessmentDraft, CorrectionReference } from '../programs/assessmentResponseModel'
import { command, scoped, v1 } from '../programs/v1Client'
import type { Answer, Artifact, Field, RequestRecord, Submission, Template, V1Context } from '../programs/v1Client'
import type { ControlRecord } from './riskApi'
import { Icon } from '../../shared/Icons'

type Setup = { form: Template; reviewer_name: string }
type Correction = { proof: CorrectionReference; original: Submission }
type Loaded = { form: Template; reviewer: string; request?: RequestRecord; draft?: AssessmentDraft; correction?: Correction }

function localDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

function validation(answers: Record<string, Answer>) {
  const text = (id: string) => answers[id]?.text?.trim() || ''
  if (text('period_from') > text('period_to') || text('period_to') > text('tested_on'))
    return 'The reporting period must end on or before the test date.'
  if (Number(text('sample')) > Number(text('population'))) return 'The sample cannot exceed the population.'
  if (Number(text('exceptions')) > Number(text('sample'))) return 'Exceptions cannot exceed the sample.'
  if (Number(text('exceptions')) && text('handling').length < 15) return 'Explain how the exceptions were handled.'
  return ''
}

export function ControlTestEditor({ context, programId, control, scopeName, controlHref, test, responseHref, correction }: {
  context: V1Context; programId: string; control: ControlRecord; scopeName: string; controlHref: string; test: string
  responseHref: (request: string) => string
  correction?: Correction
}) {
  const path = `/api/v1/programs/${encodeURIComponent(programId)}/control-implementations/${encodeURIComponent(control.id)}/tests`
  const [loaded, setLoaded] = useState<Loaded>()
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    async function load() {
      const setup = await v1<Setup>(scoped(path + '/setup', context), options)
      if (test === 'new') return { form: setup.form, reviewer: setup.reviewer_name }
      const requestPath = '/api/v1/evidence/requests/' + encodeURIComponent(test)
      const request = await v1<RequestRecord>(scoped(requestPath, context), options)
      if (request.subject_id !== programId || request.known_facts?.control_implementation_id !== control.id ||
        request.recipient?.principal_id !== context.actor.id || !request.form_template_id || !request.form_template_version ||
        (request.status === 'SUBMITTED') !== !!correction) throw Error('This control test draft is unavailable.')
      const query = correction ? '?' + new URLSearchParams(correction.proof) : ''
      const draft = await v1<AssessmentDraft>(scoped(requestPath + '/draft' + query, context), options)
      return { form: { ...setup.form, id: request.form_template_id, version: request.form_template_version, fields: request.fields },
        reviewer: setup.reviewer_name, request, draft, correction }
    }
    void load().then(value => { if (!controller.signal.aborted) setLoaded(value) }).catch(failure => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'The control test could not be opened.')
    })
    return () => controller.abort()
  }, [context, control.id, programId, path, test, correction])
  return <>
    <header className="risk-heading control-test-heading">
      <div><span className="risk-eyebrow">Control assurance</span><h1>{correction ? 'Correct a control test' : 'Record a control test'}</h1><p>{control.name} · {scopeName}</p></div>
      <a href={controlHref} className="button">Back to control</a>
    </header>
    {error ? <p role="alert">{error}</p> : loaded ?
      <Editor initial={loaded} context={context} path={path} control={control} controlHref={controlHref} responseHref={responseHref}/> :
      <p role="status">Loading the published control test form…</p>}
  </>
}

function Editor({ initial, context, path, control, controlHref, responseHref }: {
  initial: Loaded; context: V1Context; path: string; control: ControlRecord; controlHref: string
  responseHref: (request: string) => string
}) {
  const [request, setRequest] = useState(initial.request)
  const [answers, setAnswers] = useState<Record<string, Answer>>(() => {
    const today = localDate(new Date())
    return initial.draft?.version ? initial.draft.answers : initial.correction?.original.answers ?? {
      period_from: { text: today.slice(0, 7) + '-01' }, period_to: { text: today },
      tested_on: { text: today }, recommendation: { text: 'Partially effective' },
    }
  })
  const [version, setVersion] = useState(initial.draft?.version || 0)
  const [existing, setExisting] = useState(() => initial.draft?.attachments?.find(item => item.id === answers.evidence_file?.artifact_ids?.[0])?.file_name
    || (answers.evidence_file?.artifact_ids?.length ? 'Evidence attached to the previous response' : undefined))
  const [file, setFile] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const update = (field: string, answer: Answer) => setAnswers(previous => ({ ...previous, [field]: answer }))

  async function save(mode: 'submit' | 'save' | 'discard') {
    if (busy) return
    setError('')
    if (mode === 'discard' && !request) { window.location.assign(controlHref); return }
    if (mode === 'submit') {
      const invalid = validation(answers)
      if (invalid || (!file && !answers.evidence_file?.artifact_ids?.length)) {
        setError(invalid || 'Upload the supporting evidence before submitting.')
        return
      }
    }
    setBusy(true)
    try {
      const current = request ?? await command<RequestRecord>(scoped(path, context), {
        form_template_id: initial.form.id, form_template_version: initial.form.version, control_version: control.version,
      })
      setRequest(current)
      const resource = '/api/v1/evidence/requests/' + encodeURIComponent(current.id)
      const proof = initial.correction?.proof
      let next = mode === 'discard' ? initial.correction?.original.answers ?? {} : answers
      if (file && mode !== 'discard') {
        const body = new FormData()
        body.set('request_id', current.id)
        body.set('field_id', 'evidence_file')
        body.set('file', file)
        if (proof) {
          body.set('correction_submission_id', proof.submission_id)
          body.set('correction_review_id', proof.review_id)
        }
        const artifact = await v1<Artifact>('/api/v1/evidence/artifacts', { method: 'POST', body })
        next = { ...next, evidence_file: { artifact_ids: [artifact.id] } }
        setAnswers(next)
        setExisting(artifact.file_name)
        setFile(undefined)
      }
      if (mode === 'submit') {
        await command(scoped(resource + '/submissions', context), { expected_version: current.version, answers: next, channel: 'INTERNAL', correction: proof })
        window.location.assign(responseHref(current.id))
      } else {
        const draft = await command<AssessmentDraft>(scoped(resource + '/draft', context), { expected_version: version, answers: next, correction: proof })
        setVersion(draft.version)
        window.location.assign(controlHref)
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The control test could not be saved.')
      setBusy(false)
    }
  }

  function fieldControl(field: Field) {
    return <div key={field.id} className={`control-test-field${field.type === 'long_text' ? ' full' : ''}`}>
      {field.id === 'evidence_file' ? <label className="risk-field">{field.label}
        <input type="file" accept={field.accepted_formats?.join(',')} required={!existing}
          onChange={event => setFile(event.currentTarget.files?.[0])}/>
        {existing && <small>{existing}</small>}</label> :
        <ResponseInput field={field} label={field.label} answer={answers[field.id] || {}} disabled={busy} onChange={answer => update(field.id, answer)}/>}
    </div>
  }
  const dateFields = initial.form.fields.filter(field => ['period_from', 'period_to', 'tested_on'].includes(field.id))
  const otherFields = initial.form.fields.filter(field => !dateFields.includes(field))
  return <>
    <section className="risk-panel control-test-effectiveness" aria-label="Control effectiveness">
      <div><p>Effective now</p><strong>Unavailable</strong><p>Current control effectiveness is unavailable.</p></div>
      <Icon name="next"/>
      <div><p>Proposed in this draft</p><strong>{answers.recommendation?.text || 'Choose a conclusion'}</strong><p>The independent reviewer decides whether to accept this test conclusion.</p></div>
    </section>
    <form className="risk-panel control-test-form" onSubmit={(event: FormEvent) => { event.preventDefault(); void save('submit') }}>
    <p>{initial.form.name} · Revision {initial.form.version}</p>
    <fieldset aria-label="Control test details" className="control-test-grid" disabled={busy}>
      {dateFields.map(fieldControl)}
      <label className="risk-field">Test performed by<input readOnly value={context.actor.name}/></label>
      <label className="risk-field">Independent reviewer<input readOnly value={initial.reviewer || 'Assigned Program reviewer'}/></label>
      {otherFields.map(fieldControl)}
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <div className="control-test-actions">
      <button type="button" className="risk-insights-button" disabled={busy} onClick={() => void save('discard')}>Discard draft</button>
      <button type="button" className="button" disabled={busy} onClick={() => void save('save')}>Save &amp; return</button>
      <button type="submit" className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Submit for review'}</button>
    </div>
    </form>
  </>
}
