import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { command } from '../programs/v1Client'
import { VendorPanel, VendorReadState, VendorRecordTable } from './VendorUi'
import { assessmentPath, date, endOfDay, label, useVendorForms, vendorPath } from './vendorModel'
import type { Assessment, AssessmentReview, CurrentAssessment, Engagement } from './vendorModel'

type CommandResult = { state?: string; recovery?: string; receipt?: { id: string }; capture_url?: string }

function SubmittedAnswer({ answer }: { answer: NonNullable<AssessmentReview['answers']>[number] }) {
  if (answer.visibility === 'CONDITIONALLY_OMITTED') return 'Not asked'
  const value = answer.value
  if (!value) return 'No answer recorded'
  if (answer.type === 'grid_radio' || answer.type === 'grid_checkbox') {
    let selections: unknown
    try {
      selections = JSON.parse(value.text ?? '')
    } catch {
      return 'Grid answers unavailable'
    }
    if (!selections || typeof selections !== 'object' || Array.isArray(selections)) return 'Grid answers unavailable'
    const rows = Object.entries(selections)
    if (!rows.length) return 'No answer recorded'
    return <dl className="vendor-answer-grid">{rows.map(([row, choices]) => <div key={row}>
      <dt>{row}</dt>
      <dd>{Array.isArray(choices) && choices.length && choices.every(choice => typeof choice === 'string')
        ? choices.join(', ') : 'No answer recorded'}</dd>
    </div>)}</dl>
  }
  if (value.document || value.artifact_ids?.length) return 'File submitted'
  return value.text ?? value.values?.join(', ') ?? 'No answer recorded'
}

export function VendorCommandForm({ title, action, endpoint, children, build, onSaved, success, onCaptureLink, onCancel }: {
  title?: string; action: string; endpoint: string; children?: ReactNode
  build: (values: FormData) => unknown; onSaved: (message: string) => void; success: string
  onCaptureLink?: (url: string) => void
  onCancel?: () => void
}) {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      const result = await command<CommandResult>(endpoint, build(new FormData(event.currentTarget)))
      const delivery = result?.state === 'DELIVERED' ? ' Supplier email delivered.'
        : result?.state === 'LINK_CREATED_EMAIL_NOT_SENT' ? ' The link was created, and the supplier email was not sent.'
        : result?.state === 'REQUEST_READY_INVITATION_NOT_ISSUED' ? ' The request is ready and no invitation was issued.' : ''
      if (result?.capture_url && result.state === 'LINK_CREATED_EMAIL_NOT_SENT') onCaptureLink?.(result.capture_url)
      const recovery = result?.recovery ? ' ' + result.recovery : ''
      onSaved(success + delivery + recovery + (result?.receipt?.id ? ' Receipt ' + result.receipt.id + '.' : ''))
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The vendor action failed.') }
    finally { lock.current = false; setBusy(false) }
  }
  return <form className="vendor-form vendor-command" onSubmit={submit}>
    {title && <h3>{title}</h3>}
    {children}
    {error && <p role="alert">{error}</p>}
    {onCancel ? <div className="vendor-actions vendor-request-footer">
      <button type="submit" className="button primary" disabled={busy}>{busy ? 'Saving…' : action}</button>
      <button type="button" className="button vendor-quiet" onClick={onCancel} disabled={busy}>Cancel</button>
    </div> : <button type="submit" className="button primary" disabled={busy}>{busy ? 'Saving…' : action}</button>}
  </form>
}

const resultLabels = ['SATISFACTORY', 'SATISFACTORY_WITH_CONDITIONS', 'UNSATISFACTORY', 'INCONCLUSIVE'] as const

function canFollowUpOnboarding(assessment: Assessment | undefined, relationshipStatus: string) {
  return assessment?.status === 'COMPLETED' && assessment.review_kind === 'ONBOARDING' &&
    assessment.conclusion === 'INCONCLUSIVE' && ['PROPOSED', 'UNDER_REVIEW'].includes(relationshipStatus)
}

function StartAssessment({ engagement, previous, changed }: { engagement: Engagement; previous?: Assessment; changed: (message: string) => void }) {
  const { relationship } = engagement
  const forms = useVendorForms(relationship.legal_entity_id)
  const { choices } = forms
  const followUp = canFollowUpOnboarding(previous, relationship.status)
  const reassessment = previous?.status === 'COMPLETED' && !followUp
  function build(values: FormData) {
    const selected = choices.find(form => form.id === values.get('form'))
    const due = endOfDay(String(values.get('due')))
    if (!selected || !due || Date.parse(due) <= Date.now()) throw Error('Choose an active form and a future review deadline.')
    return {
      relationship_version: relationship.version, form_template_id: selected.id, form_template_version: selected.version, review_due_at: due,
      require_coordinator_handoff: values.get('coordinator_handoff') === 'on',
      ...(reassessment ? { review_kind: String(values.get('kind')), source_trigger: String(values.get('reference')).trim(), scope_kind: 'FULL' }
        : previous ? { review_kind: 'ONBOARDING', restart_assessment_id: previous.id } : {}),
    }
  }
  return <VendorPanel title={followUp ? 'Follow-up onboarding' : reassessment ? 'Start a reassessment' : 'Set up due diligence'}>
    <VendorReadState {...forms}/>
    {forms.data && (choices.length ? <VendorCommandForm key={relationship.version} action={followUp ? 'Start follow-up onboarding' : reassessment ? 'Start reassessment' : 'Start due diligence'} endpoint={vendorPath(relationship.id) + '/assessments'} build={build} onSaved={changed} success="Due diligence was started. Check preparation status before sending the request.">
      <div className="vendor-fields">
        <label>Questionnaire<select name="form" required defaultValue=""><option value="">Choose an active form</option>{choices.map(form => <option key={form.id} value={form.id}>{form.name} · v{form.version}</option>)}</select></label>
        <label>Review deadline<input type="date" name="due" required/></label>
        {reassessment && <><label>Review type<select name="kind"><option value="PERIODIC">Periodic</option><option value="TRIGGERED">Triggered</option></select></label><label>Review reference<input name="reference" required/></label></>}
      </div>
      <label className="vendor-checkboxes"><input type="checkbox" name="coordinator_handoff" defaultChecked/> Require coordinator receipt before independent review</label>
    </VendorCommandForm> : <p>No active questionnaire was found on the first page. <a href="?screen=assessment">Open Forms</a> to review the form library.</p>)}
  </VendorPanel>
}

export function AssessmentActions({ assessment, detail, setup, engagement, changed, onCaptureLink, isOwner, actorId }: {
  assessment?: Assessment; detail?: AssessmentReview; setup?: CurrentAssessment['setup']; engagement: Engagement; changed: (message: string) => void; onCaptureLink: (url: string) => void
  isOwner: boolean; actorId: string
}) {
  if (!assessment) return <StartAssessment engagement={engagement} changed={changed}/>
  const base = assessmentPath(assessment.id)
  const expected = { expected_version: assessment.version }
  const status = assessment.status
  const hasReceipt = assessment.handoff_submission_id === assessment.submission_id && !!assessment.coordinator_received_at
  const forwarded = hasReceipt && !!assessment.coordinator_forwarded_at
  const isCoordinator = assessment.started_by_principal_id === actorId
  const canReassess = ['ACTIVE', 'RESTRICTED', 'SUSPENDED'].includes(engagement.relationship.status)
  const canFollowUp = isOwner && canFollowUpOnboarding(assessment, engagement.relationship.status)
  const clarificationFields = (detail?.answers ?? []).filter(answer => answer.visibility === 'VISIBLE')
  return <>
    <VendorPanel title="Current due diligence">
      <p><span className="vendor-pill">{label(status)}</span> {label(assessment.review_kind)} · Review due {date(assessment.review_due_at)} · Questionnaire revision {assessment.form_template_version}</p>
      {assessment.conclusion && <p><strong>{label(assessment.conclusion)}</strong> {assessment.conclusion_rationale}</p>}
      {status === 'SETUP_PENDING' && <>
        <p>{setup ? 'Preparation ' + label(setup.state).toLowerCase() : 'Preparing the assessment form.'}</p>
        {setup?.state === 'FAILED' ? <VendorCommandForm action="Retry preparation" endpoint={base + '/setup/retry'} build={() => expected} onSaved={changed} success="Preparation retry requested."/>
          : <button className="button" onClick={() => changed('')}>Refresh preparation status</button>}
      </>}
      {status === 'READY_TO_SEND' && <VendorCommandForm title="Supplier response request" action="Send questionnaire" endpoint={base + '/send-request'} build={values => ({
        ...expected, audience: String(values.get('audience')).trim(), deadline: endOfDay(String(values.get('deadline'))), invitation_ttl_minutes: Number(values.get('ttl')),
      })} onSaved={changed} onCaptureLink={onCaptureLink} success="Supplier request processed.">
        <div className="vendor-fields"><label>Supplier email<input name="audience" type="email" required/></label><label>Response deadline<input name="deadline" type="date" required/></label><label>Link expiry in minutes<input name="ttl" type="number" min="1" defaultValue="1440" required/></label></div>
      </VendorCommandForm>}
      {status === 'COLLECTING' && <VendorCommandForm title="Replace supplier invitation" action="Reissue invitation" endpoint={base + '/reissue-request'} build={values => ({
        ...expected, audience: String(values.get('audience')).trim(), invitation_ttl_minutes: Number(values.get('ttl')),
      })} onSaved={changed} onCaptureLink={onCaptureLink} success="Supplier invitation processed.">
        <div className="vendor-fields"><label>Supplier email<input name="audience" type="email" required/></label><label>Link expiry in minutes<input name="ttl" type="number" min="1" defaultValue="1440" required/></label></div>
      </VendorCommandForm>}
      {detail?.response && <p>Response submitted {date(detail.response.submitted_at)}</p>}
      {status === 'SUBMITTED' && assessment.require_coordinator_handoff && <>
        {hasReceipt && <p>Coordinator receipt recorded {date(assessment.coordinator_received_at)}.</p>}
        {forwarded && <p>Forwarded for independent review {date(assessment.coordinator_forwarded_at)}.</p>}
        {!forwarded && !isCoordinator && <p>The coordinator must forward this response before independent review can start.</p>}
        {!forwarded && isCoordinator && detail?.response && <VendorCommandForm action={hasReceipt ? 'Forward for independent review' : 'Record coordinator receipt'}
          endpoint={base + '/coordinator-handoff'} build={() => ({ ...expected, action: hasReceipt ? 'forward' : 'receive' })}
          onSaved={changed} success={hasReceipt ? 'Response forwarded for independent review.' : 'Coordinator receipt recorded.'}/>}
      </>}
      {status === 'SUBMITTED' && (!assessment.require_coordinator_handoff || forwarded && !isCoordinator) &&
        <VendorCommandForm action="Start independent review" endpoint={base + '/review/start'} build={() => expected} onSaved={changed} success="Independent review started."/>}
    </VendorPanel>
    {detail?.response && <VendorPanel title="Submitted answers">
      {(detail.answers ?? []).length ? <dl className="vendor-submitted-answers">{detail.answers?.map(answer => <div key={answer.field_id}>
        <dt>{answer.label}</dt><dd><SubmittedAnswer answer={answer}/></dd>
      </div>)}</dl> : <p>No answers were returned for this response.</p>}
    </VendorPanel>}
    {status === 'UNDER_REVIEW' && detail?.response && <VendorPanel title="Review decision">
      <VendorCommandForm action="Record conclusion" endpoint={base + '/complete'} build={values => ({
        ...expected, conclusion: values.get('conclusion'), rationale: String(values.get('rationale')).trim(), uncertainty: String(values.get('uncertainty')).trim(),
      })} onSaved={changed} success="Review conclusion recorded.">
        <div className="vendor-fields"><label>Conclusion<select name="conclusion" required defaultValue=""><option value="">Choose a conclusion</option>{resultLabels.map(value => <option key={value} value={value}>{label(value)}</option>)}</select></label><label>Remaining uncertainty<input name="uncertainty"/></label></div>
        <label>Rationale<textarea name="rationale" required/></label>
      </VendorCommandForm>
      {!!clarificationFields.length && <details><summary>Request clarification</summary>
        <VendorCommandForm action="Send clarification request" endpoint={base + '/clarifications'} build={values => {
          const fields = values.getAll('field')
          if (!fields.length) throw Error('Select at least one question for clarification.')
          return { ...expected, request_fields: fields, message: String(values.get('message')).trim(), audience: String(values.get('audience')).trim(),
            deadline: endOfDay(String(values.get('deadline'))), invitation_ttl_minutes: Number(values.get('ttl')) }
        }} onSaved={changed} onCaptureLink={onCaptureLink} success="Clarification request processed.">
          <fieldset className="vendor-checkboxes"><legend>Questions to clarify</legend>{clarificationFields.map(answer => <label key={answer.field_id}><input type="checkbox" name="field" value={answer.field_id}/>{answer.label}</label>)}</fieldset>
          <label>Clarification<textarea name="message" required/></label>
          <div className="vendor-fields"><label>Supplier email<input name="audience" type="email" required/></label><label>Response deadline<input name="deadline" type="date" required/></label><label>Link expiry in minutes<input name="ttl" type="number" min="1" defaultValue="1440" required/></label></div>
        </VendorCommandForm>
      </details>}
    </VendorPanel>}
    {isOwner && !['COMPLETED','CANCELLED'].includes(status) && <VendorPanel title="Assessment management">
      <details><summary>Cancel assessment</summary><VendorCommandForm action="Cancel assessment" endpoint={base + '/cancel'} build={values => ({ ...expected, reason: String(values.get('reason')).trim() })} onSaved={changed} success="Assessment cancelled.">
        <label>Cancellation reason<textarea name="reason" required/></label>
      </VendorCommandForm></details>
    </VendorPanel>}
    {(status === 'CANCELLED' || (status === 'COMPLETED' && canReassess) || canFollowUp) && <StartAssessment engagement={engagement} previous={assessment} changed={changed}/>}
    {status === 'COMPLETED' && !canReassess && <VendorPanel title="Reassessment">
      <p>Periodic and triggered reassessments are available after the service enters an active, restricted or suspended state.</p>
    </VendorPanel>}
  </>
}

export function AssessmentDocuments({ detail, changed, readOnly, title = 'Requested documents' }: { detail: AssessmentReview; changed: (message: string) => void; readOnly: boolean; title?: string }) {
  const base = assessmentPath(detail.assessment.id)
  const docs = [...(detail.documents ?? []), ...(detail.attachments ?? [])]
  return <VendorPanel title={title} description="Supporting evidence for the current assessment.">
    {docs.length ? <VendorRecordTable columns={['Document / assessment context', 'Dates', 'Review state', 'Actions']} rows={docs.map(document => {
      const request = document.request_id || detail.response?.request_id
      const available = document.artifact_status === 'AVAILABLE' ||
        (document.artifact_status === 'STORED_UNSCANNED' && document.demo_unscanned_allowed)
      const url = request && available ? base + '/requests/' + encodeURIComponent(request) + '/documents/' + encodeURIComponent(document.artifact_id) + '/open' : undefined
      const reviewable = !!document.document_type && !readOnly && detail.assessment.status === 'UNDER_REVIEW' && document.status !== 'VALIDATED' && document.status !== 'REJECTED'
      return { id: document.field_id + ':' + document.artifact_id, cells: [
        <><strong>{document.file_name}</strong><small>{document.document_type}</small></>,
        <><small>Expires {date(document.expires_on)}</small></>,
        <><span className="vendor-pill">{label(document.status || 'SUBMITTED')}</span><small>{label(document.artifact_status)}</small></>,
        <div className="vendor-actions">{url && <a className="button" href={url} target="_blank" rel="noreferrer" aria-label={'Preview ' + document.file_name}>Preview</a>}
          {reviewable && <DocumentReview document={document} version={detail.assessment.version} endpoint={base + '/documents/' + encodeURIComponent(document.artifact_id) + '/validate'} changed={changed}/>}</div>,
      ] }
    })}/> : <p>No documents are attached to this assessment.</p>}
  </VendorPanel>
}

function DocumentReview({ document, version, endpoint, changed }: {
  document: NonNullable<AssessmentReview['documents']>[number]; version: number; endpoint: string; changed: (message: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button className="button vendor-quiet" type="button" onClick={() => dialog.current?.showModal()}>Review</button>
    <dialog className="vendor-review-dialog" ref={dialog} aria-label={'Review ' + document.file_name}>
      <div className="vendor-actions"><h2>Review document</h2><button className="button vendor-quiet" type="button" onClick={() => dialog.current?.close()}>Close</button></div>
      <p>{document.file_name}</p>
      <VendorCommandForm action="Record document decision" endpoint={endpoint} build={values => ({
        expected_version: version, field_id: document.field_id, decision: values.get('decision'),
        document_type: String(values.get('type')).trim(), evidence_class: values.get('classification'), valid_until: endOfDay(String(values.get('valid'))),
      })} onSaved={message => { dialog.current?.close(); changed(message) }} success="Document decision recorded.">
        <div className="vendor-fields"><label>Decision<select name="decision" defaultValue="" required><option value="">Choose a decision</option><option value="VALIDATE">Validate</option><option value="REJECT">Reject</option></select></label>
          <label>Document type<input name="type" defaultValue={document.document_type} required/></label><label>Evidence class<select name="classification"><option value="VENDOR_SUPPLIED">Vendor supplied</option><option value="BANK_VALIDATED">Bank validated</option><option value="OFFICIAL_SOURCE">Official source</option></select></label>
          <label>Valid until<input name="valid" type="date" defaultValue={document.expires_on?.slice(0, 10)}/></label></div>
      </VendorCommandForm>
    </dialog>
  </>
}
