import { useEffect, useRef, useState } from 'react'
import { VendorCommandForm } from './VendorAssessment'
import { VendorPanel, VendorReadState, VendorRecordTable } from './VendorUi'
import { date, endOfDay, label, useVendorForms, useVendorRead, vendorPath } from './vendorModel'
import type { AssessmentReview, Link, Page, VendorWork } from './vendorModel'

export function PrepareVendorWork({ id, entity, onSaved }: { id: string; entity: string; onSaved: (message: string) => void }) {
  const [open, setOpen] = useState(false)
  const links = useVendorRead<Page<Link>>(open ? vendorPath(id) + '/links?limit=50' : undefined)
  const active = (links.data?.items ?? []).filter(link => link.state === 'ACTIVE')
  const forms = useVendorForms(entity, open)
  const ready = active.length > 0 && forms.choices.length > 0
  return <VendorPanel title="Request supplier work" description="Choose the work and questionnaire, then tell the supplier what to provide. Saving prepares the request for a separate send step.">
    {!open ? <button className="button primary" onClick={() => setOpen(true)}>Prepare request</button> : <>
      <VendorReadState {...links}/><VendorReadState {...forms}/>
      {links.data && !active.length && <p>This service has no active Program or work item link on the first page.</p>}
      {forms.data && !forms.choices.length && <p>There are no active forms in this legal entity.</p>}
      {ready && <VendorCommandForm action="Save request" endpoint={vendorPath(id) + '/work/prepare'} onCancel={() => setOpen(false)} build={values => {
        const form = forms.choices.find(choice => choice.id === values.get('form'))
        const link = active.find(choice => choice.id === values.get('link'))
        if (!form || !link) throw Error('Choose an active form and link.')
        return {
          relationship_link_id: link.id, form_template_id: form.id, form_template_version: form.version,
          purpose: String(values.get('purpose')).trim(), instructions: String(values.get('instructions')).trim(),
          vendor_audience: String(values.get('audience')).trim(), due_at: endOfDay(String(values.get('due'))),
        }
      }} onSaved={message => { setOpen(false); onSaved(message) }} success="Supplier request prepared.">
        <fieldset className="vendor-request-group">
          <legend>Work and questionnaire</legend>
          <div className="vendor-fields">
            <label>Linked work<select name="link" defaultValue="" required><option value="">Choose a link</option>{active.map(link => <option key={link.id} value={link.id}>{link.purpose_label || label(link.target_type)} · {link.target_id}</option>)}</select></label>
            <label>Form<select name="form" defaultValue="" required><option value="">Choose a form</option>{forms.choices.map(form => <option key={form.id} value={form.id}>{form.name} · v{form.version}</option>)}</select></label>
          </div>
        </fieldset>
        <fieldset className="vendor-request-group">
          <legend>Supplier and deadline</legend>
          <div className="vendor-fields">
            <label>Supplier email<input name="audience" type="email" autoComplete="email" required/></label>
            <label>Response deadline<input name="due" type="date" required/></label>
          </div>
          <label>Request purpose<input name="purpose" maxLength={500} required/></label>
          <label>Instructions<textarea name="instructions" rows={3} maxLength={2000} required/></label>
        </fieldset>
      </VendorCommandForm>}
      {!ready && <button className="button vendor-quiet" onClick={() => setOpen(false)}>Close preparation</button>}
    </>}
  </VendorPanel>
}

type WorkResponse = {
  work: VendorWork
  response: { request_id: string; submitted_at: string }
  answers: NonNullable<AssessmentReview['answers']>
  documents: NonNullable<AssessmentReview['documents']>
}

export function VendorWorkActions({ work, actor, onSaved, onCaptureLink, onClose }: {
  work: VendorWork; actor: string; onSaved: (message: string) => void; onCaptureLink: (url: string) => void; onClose: () => void
}) {
  const base = vendorPath(work.relationship_id) + '/work/' + encodeURIComponent(work.id)
  const version = { expected_version: work.version }
  const owner = work.owner_principal_id === actor
  const reviewer = !owner && (!work.reviewer_principal_id || work.reviewer_principal_id === actor)
  const hasResponse = ['RESPONSE_RECEIVED','UNDER_REVIEW','ACCEPTED'].includes(work.state)
  const response = useVendorRead<WorkResponse>(hasResponse ? base + '/response' : undefined)
  const result = response.data?.work.id === work.id && response.data.work.relationship_id === work.relationship_id ? response.data : undefined
  const send = work.state === 'PREPARING' || work.delivery_state === 'RETRY_REQUIRED'
  const retry = work.delivery_state === 'RETRY_REQUIRED'
  const audienceFields = <div className="vendor-fields"><label>Supplier email<input type="email" name="audience" required/></label><label>Invitation expiry in minutes<input type="number" name="ttl" min="1" defaultValue="1440" required/></label></div>
  const delivery = (values: FormData) => ({ ...version, vendor_audience: String(values.get('audience')).trim(), invitation_ttl_minutes: Number(values.get('ttl')) })
  return <VendorPanel title={work.purpose} description={work.instructions}>
    <div className="vendor-status-strip"><span className="vendor-pill">{label(work.state)}</span><span>Due {date(work.due_at)}</span><span>Form version {work.form_template_version}</span></div>
    {work.review_rationale && <p>{work.review_rationale}</p>}
    {work.recovery && <p>{work.recovery}</p>}
    {work.cancellation_reason && <p>{work.cancellation_reason}</p>}
    <VendorReadState {...response} error={response.data && !result ? new Error('The response does not match this supplier request.') : response.error}/>
    {result && <>
      <h3>Submitted {date(result.response.submitted_at)}</h3>
      <dl className="vendor-facts">{(result.answers ?? []).filter(answer => answer.visibility !== 'CONDITIONALLY_OMITTED').map(answer => <div key={answer.field_id}>
        <dt>{answer.label}</dt><dd>{answer.value?.text ?? answer.value?.values?.join(', ') ?? (answer.value?.document || answer.value?.artifact_ids?.length ? 'Supporting evidence attached' : 'No answer recorded')}</dd>
      </div>)}</dl>
      {result.documents?.length > 0 && <VendorRecordTable columns={['Document', 'File status', 'Actions']} rows={result.documents.map(file => ({
        id: file.field_id + ':' + file.artifact_id, cells: [file.file_name, label(file.artifact_status),
          <a className="button" target="_blank" rel="noreferrer" href={base + '/requests/' + encodeURIComponent(file.request_id || result.response.request_id) + '/documents/' + encodeURIComponent(file.artifact_id) + '/open'}>Open file</a>],
      }))}/>}
    </>}
    {owner && send && <VendorCommandForm action={retry ? 'Retry delivery' : 'Send request'} endpoint={base + (retry ? '/retry' : '/send')} build={delivery} onSaved={onSaved} onCaptureLink={onCaptureLink} success="Supplier request processed.">{audienceFields}</VendorCommandForm>}
    {reviewer && work.state === 'RESPONSE_RECEIVED' && <VendorCommandForm action="Start independent review" endpoint={base + '/review/start'} build={() => version} onSaved={onSaved} success="Review started."/>}
    {reviewer && work.state === 'UNDER_REVIEW' && result && <>
      <VendorCommandForm title="Accept the current response" action="Accept response" endpoint={base + '/accept'} build={values => ({ ...version, rationale: String(values.get('rationale')).trim() })} onSaved={onSaved} success="Supplier response accepted."><label>Review rationale<textarea name="rationale" required/></label></VendorCommandForm>
      <VendorCommandForm title="Request corrections" action="Request changes" endpoint={base + '/changes'} build={values => ({
        ...delivery(values), message: String(values.get('message')).trim(), due_at: endOfDay(String(values.get('due'))), field_ids: values.getAll('field'),
      })} onSaved={onSaved} onCaptureLink={onCaptureLink} success="Change request processed.">
        <fieldset className="vendor-checkboxes"><legend>Fields to correct</legend>{(result.answers ?? []).filter(answer => answer.visibility !== 'CONDITIONALLY_OMITTED').map(answer => <label key={answer.field_id}><input type="checkbox" name="field" value={answer.field_id}/>{answer.label}</label>)}</fieldset>
        {audienceFields}<label>Correction deadline<input type="date" name="due" required/></label><label>Requested changes<textarea name="message" required/></label>
      </VendorCommandForm>
    </>}
    {owner && !['ACCEPTED','CANCELLED'].includes(work.state) && <details><summary>Cancel request</summary>
      <VendorCommandForm action="Cancel request" endpoint={base + '/cancel'} build={values => ({ ...version, reason: String(values.get('reason')).trim() })} onSaved={onSaved} success="Supplier request cancelled."><label>Reason<textarea name="reason" required/></label></VendorCommandForm>
    </details>}
    <div className="vendor-actions"><button className="button vendor-quiet" onClick={onClose}>Close request details</button></div>
  </VendorPanel>
}

export function VendorCaptureLink({ url, dismiss }: { url: string; dismiss: () => void }) {
  const [message, setMessage] = useState('')
  const [manualCopy, setManualCopy] = useState(false)
  const manualLink = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!manualCopy) return
    manualLink.current?.focus()
    manualLink.current?.select()
  }, [manualCopy])
  const link = URL.canParse(url) ? new URL(url) : undefined
  const allowed = link && !link.username && !link.password && (link.protocol === 'https:' ||
    (link.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(link.hostname)))
  return <VendorPanel title="Supplier invitation">
    {allowed ? <><p>The service created an invitation link. Use an approved channel to share it with the assigned supplier.</p>
      <div className="vendor-actions"><button className="button primary" onClick={async () => {
        try { await navigator.clipboard.writeText(link.href); setMessage('Invitation link copied.') }
        catch {
          setMessage('The browser blocked automatic copying. Copy the selected link manually.')
          setManualCopy(true)
        }
      }}>Copy invitation link</button>
        {!manualCopy && <button className="button vendor-quiet" onClick={() => {
          setMessage('Copy the selected link using your keyboard or the browser’s Copy command.')
          setManualCopy(true)
        }}>Copy manually</button>}
        <button className="button vendor-quiet" onClick={dismiss}>Dismiss</button></div>
      {manualCopy && <div className="vendor-form"><label>Invitation link<input ref={manualLink} type="text" value={link.href} readOnly autoComplete="off" spellCheck={false}/></label></div>}
      {message && <p role="status">{message}</p>}</> : <><p>The returned invitation address is unavailable for sharing.</p><button className="button" onClick={dismiss}>Dismiss</button></>}
  </VendorPanel>
}
