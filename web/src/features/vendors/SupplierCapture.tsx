import { useRef, useState } from 'react'
import { V1Error, v1 } from '../programs/v1Client'
import type { Answer, Field, RequestRecord } from '../programs/v1Client'
import { updateAssessmentAnswer, visibleAssessmentFields } from '../programs/assessmentResponseModel'
import './supplierCapture.css'

type SupplierAnswer = Answer & { document?: NonNullable<Answer['document']> & { reference?: string; issued_by?: string } }
type Answers = Record<string, SupplierAnswer>
type Workspace = { workspace: { id: string; version: number; status: string }; answers: Answers; field_sequences: Record<string, number>; presentation_mode: string; current_revision?: { current?: boolean } }
type Capture = { request: RequestRecord & { why_you?: string }; session: { audience_hint?: string }; workspace: Workspace }
type Access = { policy: string; recipients?: { selector_id: string; hint: string }[] }
type Session = { session_token: string }
const api = '/api/v1/evidence'
const scalar: Record<string, string> = { short_text: 'text', text: 'text', date: 'date', email: 'email', telephone: 'tel', url: 'url', integer: 'number', decimal: 'number', percentage: 'number', currency: 'number' }
const supported = new Set([...Object.keys(scalar), 'long_text', 'yes_no', 'single_select', 'multi_select', 'checkbox', 'attestation', 'file', 'photo', 'vendor_document', 'grid_radio'])

export function takeSupplierInvitation() {
  const params = new URLSearchParams(window.location.hash.slice(1))
  const invitation = params.get('form_access') ?? ''
  if (invitation) window.history.replaceState(null, '', window.location.pathname + window.location.search)
  return invitation
}

function send<T>(path: string, body: unknown, token?: string, method = 'POST') {
  return v1<T>(api + path, { method, credentials: 'omit', headers: token ? { Authorization: 'Bearer ' + token } : undefined, body: JSON.stringify(body) })
}
function blank(value: SupplierAnswer | undefined) {
  return !value?.text?.trim() && !value?.values?.length && !value?.artifact_ids?.length && !value?.document?.artifact_id
}
const fieldType = (field: Field) => field.type.toLowerCase().replaceAll('-', '_')
function gridSelections(value?: SupplierAnswer): Record<string, string[]> {
  try {
    const parsed = JSON.parse(value?.text || '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch { return {} }
}
const responseText = (answer?: SupplierAnswer) => answer?.text || answer?.values?.join(', ') || (answer?.artifact_ids?.length || answer?.document?.artifact_id ? 'File attached' : 'No answer provided')

export default function SupplierCapture({ invitation }: { invitation: string }) {
  const [route, setRoute] = useState(invitation)
  const [access, setAccess] = useState<Access>()
  const [recipient, setRecipient] = useState('')
  const [challenge, setChallenge] = useState<{ challenge_id: string; hint: string }>()
  const [token, setToken] = useState('')
  const [capture, setCapture] = useState<Capture>()
  const [answers, setAnswers] = useState<Answers>({})
  const [state, setState] = useState<'edit' | 'review' | 'submitted'>('edit')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const record = capture?.request
  const fields = record ? visibleAssessmentFields(record, answers) : []
  const unsupported = fields.filter(field => !supported.has(fieldType(field)))
  const due = record?.deadline ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(record.deadline)) : ''

  async function run(action: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try { await action() }
    catch (failure) {
      setError(failure instanceof V1Error && failure.status === 409
        ? 'The saved response changed. Reopen the invitation to check the latest draft. Your entries are still on this page.'
        : token ? 'ClearSight could not complete this action. Your entries are still on this page.'
          : 'ClearSight could not verify this invitation. Check the link or ask the sender for a new one.')
    } finally { lock.current = false; setBusy(false) }
  }

  async function open(session: Session) {
    const result = await v1<Capture>(api + '/session/workspace', { credentials: 'omit', headers: { Authorization: 'Bearer ' + session.session_token } })
    setCapture(result)
    setAnswers(result.workspace.answers ?? {})
    setToken(session.session_token)
    setRoute('')
    setChallenge(undefined)
    if (result.workspace.current_revision?.current || result.workspace.workspace.status === 'COMPLETED') setState('submitted')
  }

  function start() {
    void run(async () => {
      const result = await send<Access>('/access/start', { route_selector: route })
      if (result.policy === 'DIRECT_MAGIC_LINK') {
        await open(await send<Session>('/access/redeem', { route_selector: route }))
      } else if (result.policy === 'SHARED_LINK_EMAIL_OTP' || result.policy === 'DIRECT_LINK_EMAIL_OTP') {
        setAccess(result)
        setRecipient(result.recipients?.length === 1 ? result.recipients[0]?.selector_id ?? '' : '')
      } else {
        setError('Ask the sender for a supported assessment invitation.')
      }
    })
  }

  function update(field: Field, answer: SupplierAnswer) {
    if (record) setAnswers(previous => updateAssessmentAnswer(record, previous, field.id, answer))
  }

  async function save() {
    if (!capture) throw Error('Workspace unavailable')
    const baseline = capture.workspace
    const edits = capture.request.fields.flatMap(({ id }) => {
      const value = answers[id] ?? {}
      return JSON.stringify(value) === JSON.stringify(baseline.answers?.[id] ?? {}) ? [] :
        [{ field_id: id, value, base_sequence: baseline.field_sequences?.[id] ?? 0 }]
    })
    if (!edits.length) return baseline
    const workspace = await send<Workspace>('/session/workspace', {
      expected_version: baseline.workspace.version, presentation_mode: baseline.presentation_mode, edits,
    }, token, 'PATCH')
    setCapture({ ...capture, workspace })
    return workspace
  }

  function submit() {
    void run(async () => {
      const saved = await save()
      const result = await send<{ submission: { submission_id: string; request_id: string }; revision: { current: boolean } }>('/session/workspace/submissions', {
        expected_version: saved.workspace.version,
        attestation_field_ids: fields.filter(field => fieldType(field) === 'attestation' && answers[field.id]?.text === 'true').map(field => field.id),
      }, token)
      if (!result.revision.current || !result.submission.submission_id || result.submission.request_id !== record?.id) throw Error('Receipt unavailable')
      setState('submitted')
      setToken('')
      setAnswers({})
      requestAnimationFrame(() => heading.current?.focus())
    })
  }

  function upload(field: Field, files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    void run(async () => {
      const body = new FormData()
      body.append('field_id', field.id)
      body.append('file', file)
      const artifact = await v1<{ id: string }>(api + '/artifacts', { method: 'POST', credentials: 'omit', headers: { Authorization: 'Bearer ' + token }, body })
      update(field, fieldType(field) === 'vendor_document'
        ? { document: { ...answers[field.id]?.document, artifact_id: artifact.id } }
        : { artifact_ids: [artifact.id] })
    })
  }

  return <main className="supplier-capture">
    <header className="supplier-brand">ClearSight · Assessment request</header>
    {state === 'submitted' ? <section className="supplier-card">
      <h1 ref={heading} tabIndex={-1}>Response submitted</h1><p>Your answers were sent to the organization that requested this assessment.</p>
    </section> : !record ? <section className="supplier-card supplier-access">
      <h1>{route ? 'Open your assessment' : 'Assessment invitation required'}</h1>
      {!route && <p>Open the secure link from the organization that requested this assessment.</p>}
      {route && !access && <button className="supplier-primary" disabled={busy} onClick={start}>Open assessment</button>}
      {access && !challenge && <form onSubmit={event => {
        event.preventDefault()
        void run(async () => setChallenge(await send('/access/otp/send', { route_selector: route, recipient_selector: recipient })))
      }}>
        {Boolean(access.recipients?.length) && <label>Send the verification code to<select value={recipient} onChange={event => setRecipient(event.target.value)} required>
          <option value="">Choose a recipient</option>{access.recipients?.map(item => <option key={item.selector_id} value={item.selector_id}>{item.hint}</option>)}
        </select></label>}
        <button className="supplier-primary" disabled={busy}>Send verification code</button>
      </form>}
      {challenge && <form onSubmit={event => {
        event.preventDefault()
        const code = new FormData(event.currentTarget).get('code')
        void run(async () => open(await send('/access/otp/verify', { route_selector: route, challenge_id: challenge.challenge_id, code })))
      }}>
        <p>Enter the code sent to {challenge.hint}.</p>
        <label>Verification code<input name="code" inputMode="numeric" autoComplete="one-time-code" required/></label>
        <button className="supplier-primary" disabled={busy}>Verify and open assessment</button>
        <button type="button" disabled={busy} onClick={() => setChallenge(undefined)}>Send another code</button>
      </form>}
      {error && <p className="supplier-error" role="alert">{error}</p>}
    </section> : <>
      <div className="supplier-heading"><div>
        <h1 ref={heading} tabIndex={-1}>{state === 'review' ? 'Check your response' : record.title}</h1>
        <p>{state === 'review' ? record.title : record.purpose}</p>
      </div>{due && <div className="supplier-due">Respond by<strong>{due}</strong></div>}</div>
      {capture?.session.audience_hint && <p className="supplier-recipient">Opened for {capture.session.audience_hint}</p>}
      <div className="supplier-layout">
        <div>
          {error && <p className="supplier-error" role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {state === 'review' ? <>
            <section className="supplier-card"><h2>Your answers</h2><dl>{fields.map(field => <div key={field.id}>
              <dt>{field.label}</dt><dd>{fieldType(field) === 'grid_radio'
                ? field.rows?.map(row => <div key={row}>{row} · {gridSelections(answers[field.id])[row]?.[0] || 'No answer provided'}</div>)
                : responseText(answers[field.id])}</dd>
            </div>)}</dl></section>
            <div className="supplier-actions"><button disabled={busy} onClick={() => setState('edit')}>Edit response</button>
              <button className="supplier-primary" disabled={busy} onClick={submit}>Submit evidence</button></div>
          </> : <form onSubmit={event => {
            event.preventDefault()
            if (unsupported.length) { setError('Ask the sender to provide an assessment with supported question types.'); return }
            const missing = fields.find(field => field.required && (
              fieldType(field) === 'grid_radio' ? field.rows?.some(row => !gridSelections(answers[field.id])[row]?.length) : blank(answers[field.id])
            ))
            if (missing) { setError('Answer this required question: ' + missing.label); return }
            void run(async () => {
              await save()
              setState('review')
              requestAnimationFrame(() => heading.current?.focus())
            })
          }}>
            {record.why_you && <section className="supplier-card"><h2>Why you received this request</h2><p>{record.why_you}</p></section>}
            {fields.map((field, index) => <section className="supplier-card supplier-question" key={field.id} id={'question-' + field.id}>
              <h2><span aria-hidden="true">{index + 1}</span>{field.label}{field.required && <small>Required</small>}</h2>
              {field.description && <p>{field.description}</p>}
              <SupplierField field={field} value={answers[field.id]} disabled={busy} onChange={value => update(field, value)} onUpload={files => upload(field, files)}/>
            </section>)}
            <div className="supplier-actions"><button type="button" disabled={busy} onClick={() => void run(async () => { await save(); setNotice('Draft saved to ClearSight.') })}>Save draft</button>
              <button className="supplier-primary" disabled={busy || unsupported.length > 0}>Review and submit</button></div>
          </form>}
        </div>
        <aside>
          {state === 'edit' && fields.length > 0 && <section className="supplier-card"><h2>Questions</h2><nav aria-label="Questions">
            {fields.map(field => <a key={field.id} href={'#question-' + field.id}>{field.label}</a>)}
          </nav></section>}
          <section className="supplier-card"><h2>Request details</h2><p>Your answers and files are shared with the organization that sent this request.</p>
            {!!Object.keys(record.known_facts ?? {}).length && <details><summary>Already filled in</summary><dl>
              {Object.entries(record.known_facts ?? {}).filter(([, value]) => value).map(([key, value]) => <div key={key}><dt>{key.replaceAll('_', ' ')}</dt><dd>{value}</dd></div>)}
            </dl></details>}
          </section>
        </aside>
      </div>
    </>}
  </main>
}

function SupplierField({ field, value, disabled, onChange, onUpload }: {
  field: Field; value?: SupplierAnswer; disabled: boolean
  onChange: (value: SupplierAnswer) => void; onUpload: (files: FileList | null) => void
}) {
  const type = fieldType(field)
  const props = { 'aria-label': field.label, disabled, required: field.required }
  if (type === 'grid_radio') {
    const selections = gridSelections(value)
    return <fieldset aria-label={field.label} disabled={disabled}>{field.rows?.map(row => <label key={row}>{row}
      <select required={field.required} value={selections[row]?.[0] ?? ''} onChange={event => {
        const next = { ...selections }
        if (event.target.value) next[row] = [event.target.value]
        else delete next[row]
        onChange(Object.keys(next).length ? { text: JSON.stringify(next) } : {})
      }}>
        <option value="">Choose an answer</option>{field.columns?.map(column => <option key={column}>{column}</option>)}
      </select>
    </label>)}</fieldset>
  }
  if (type === 'long_text') return <textarea {...props} value={value?.text ?? ''} onChange={event => onChange({ text: event.target.value })}/>
  if (type === 'yes_no' || type === 'single_select') return <select {...props} value={value?.text ?? ''} onChange={event => onChange({ text: event.target.value })}>
    <option value="">Choose an answer</option>{(type === 'yes_no' ? ['Yes', 'No'] : field.options ?? []).map(option => <option key={option}>{option}</option>)}
  </select>
  if (type === 'multi_select') return <fieldset aria-label={field.label} disabled={disabled}>{field.options?.map(option => <label key={option}>
    <input type="checkbox" checked={value?.values?.includes(option) ?? false} onChange={event => onChange({
      values: event.target.checked ? [...(value?.values ?? []), option] : (value?.values ?? []).filter(item => item !== option),
    })}/>{option}</label>)}</fieldset>
  if (type === 'checkbox' || type === 'attestation') return <label><input {...props} type="checkbox" checked={value?.text === 'true'} onChange={event => onChange({ text: event.target.checked ? 'true' : '' })}/>{field.attestation || 'Confirm'}</label>
  if (['file', 'photo', 'vendor_document'].includes(type)) return <>
    <input {...props} required={false} type="file" accept={field.accepted_formats?.join(',')} onChange={event => { onUpload(event.target.files); event.target.value = '' }}/>
    {!blank(value) && <div className="supplier-actions"><span role="status">File attached</span><button type="button" disabled={disabled} onClick={() => onChange({})}>Remove file</button></div>}
    {type === 'vendor_document' && (['document_type', 'reference', 'issued_by', 'issued_on', 'expires_on'] as const).map((key, index) => <label key={key}>
      {['Document type', 'Reference', 'Issuer', 'Issue date', 'Expiry date'][index]}
      <input disabled={disabled} type={key.endsWith('_on') ? 'date' : 'text'} value={value?.document?.[key] ?? ''} onChange={event => onChange({ document: { ...value?.document, [key]: event.target.value } })}/>
    </label>)}
  </>
  if (scalar[type]) return <input {...props} type={scalar[type]} step={type === 'integer' ? 1 : 'any'} value={value?.text ?? ''} onChange={event => onChange({ text: event.target.value })}/>
  return <p>This question type is unavailable. Contact the sender for help completing this request.</p>
}
