import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Icon } from '../../shared/Icons'
import { AssessmentEvidence, useAssessmentFiles } from '../programs/AssessmentEvidence'
import { isAssessmentDraft, reviewGroupId } from '../programs/assessmentResponseModel'
import type { AssessmentHistory, AssessmentReviewReceipt, EvidenceOutcome } from '../programs/assessmentResponseModel'
import { command, scoped, v1 } from '../programs/v1Client'
import type { RequestRecord, Submission, V1Context } from '../programs/v1Client'
import { ControlTestEditor } from './ControlTestEditor'
import type { ControlRecord } from './riskApi'

type Props = {
  context: V1Context; programId: string; control: ControlRecord; controlHref: string; scopeName: string
  test: string; revision: string; correcting: boolean; responseHref: (request: string) => string
}
type RecordView = { request: RequestRecord; history?: AssessmentHistory; detail?: AssessmentHistory }

function displayDate(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date)
}

export function ControlTestRecord(props: Props) {
  const { context, programId, control, test, revision, correcting, controlHref, responseHref } = props
  const [view, setView] = useState<RecordView>()
  const [error, setError] = useState('')
  const path = `/api/v1/programs/${encodeURIComponent(programId)}`
  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    async function load(): Promise<RecordView> {
      const request = await v1<RequestRecord>(scoped('/api/v1/evidence/requests/' + encodeURIComponent(test), context), options)
      if (request.id !== test || request.subject_type !== 'PROGRAM' || request.subject_id !== programId ||
        request.known_facts?.control_implementation_id !== control.id || !request.form_template_version)
        throw Error('This test is unavailable for the selected control.')
      if (isAssessmentDraft(request) && request.recipient?.principal_id === context.actor.id) return { request }
      const historyPath = scoped(path + '/assessment-responses/' + encodeURIComponent(test), context)
      const history = await v1<AssessmentHistory>(historyPath, options)
      const responseId = revision || history.revisions[0]?.id
      if (!responseId) throw Error('No submitted response was found for this test.')
      const detail = await v1<AssessmentHistory>(historyPath + '&submission_id=' + encodeURIComponent(responseId), options)
      if (detail.submission?.id !== responseId) throw Error('This response is unavailable to your account.')
      return { request, history, detail }
    }
    void load().then(result => { if (!controller.signal.aborted) setView(result) }).catch(failure => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'The control test could not be loaded.')
    })
    return () => controller.abort()
  }, [context, control.id, path, programId, revision, test])

  if (error) return <p role="alert">{error} <a href={controlHref}>Back to control</a></p>
  if (!view) return <p role="status">Loading control test…</p>
  const submission = view.detail?.submission
  if (!submission) return <ControlTestEditor {...props}/>
  const correction = view.history?.correction
  if (correcting && correction?.submission_id === submission.id) {
    const { submission_id, review_id } = correction
    return <ControlTestEditor {...props} correction={{ proof: { submission_id, review_id }, original: submission }}/>
  }
  return <SubmittedTest {...props} request={view.request} submission={submission} history={view.history!}
    detail={view.detail!} recordHref={responseHref(test)}/>
}

function SubmittedTest({ context, scopeName, control, controlHref, request, submission, history, detail, recordHref, programId }: Props & {
  request: RequestRecord; submission: Submission; history: AssessmentHistory; detail: AssessmentHistory; recordHref: string
}) {
  const files = useAssessmentFiles(submission.id)
  const review = detail.reviews?.[0]
  const current = history.revisions[0]?.id === submission.id
  const canReview = current && !review && history.can_review && detail.can_review
  const correction = current && history.correction?.submission_id === submission.id
  const approved = review?.status === 'REVIEWED'
  const status = approved ? 'Approved' : review?.status === 'FOLLOW_UP_REQUIRED' ? 'Changes requested' : 'Submitted'
  const statusTone = approved ? 'success' : review?.status === 'FOLLOW_UP_REQUIRED' ? 'neutral' : 'info'
  const tester = submission.submitted_by === context.actor.id ? context.actor.name : request.recipient?.display_name || 'Assigned tester'
  const reviewer = review?.reviewed_by === context.actor.id ? context.actor.name : review?.reviewer_display_name || 'Independent reviewer'
  const answer = (...ids: string[]) => ids.map(id => submission.answers[id]?.text).find(Boolean) || ''
  const period = [displayDate(answer('period_from') || request.collection_period_start), displayDate(answer('period_to') || request.collection_period_end)].filter(Boolean).join('–')
  const factRows = [
    ['Period', period], ['Method', answer('method')], ['Observed results', answer('result')],
    ['Exception handling', answer('handling') || 'No exceptions reported'],
    ['Evidence reference', answer('evidence_ref', 'evidence')],
    ['Proposed effectiveness', answer('recommendation')],
  ]
  const file = request.fields.find(field => field.id === 'evidence_file')
  return <>
    <header className="risk-heading control-test-heading">
      <div><span className="risk-eyebrow">Control assurance</span><h1>Control test · Revision {submission.revision || 1}</h1>
        <p>{control.name} · {scopeName}</p></div>
      <a className="button" href={controlHref}>Back to control</a>
    </header>
    <dl className="control-test-metrics">
      <div className="risk-panel"><dt>State<Icon name="chart"/></dt><dd><span className="control-test-status" data-tone={statusTone}>{status}</span></dd><small>Submitted observations are locked</small></div>
      <div className="risk-panel"><dt>Sample coverage<Icon name="chart"/></dt><dd>{answer('sample') || '—'} / {answer('population') || '—'}</dd><small>Explicit population and sampled items</small></div>
      <div className="risk-panel"><dt>Exceptions<Icon name="chart"/></dt><dd>{answer('exceptions') || '—'}</dd><small>Exceptions need a documented disposition</small></div>
      <div className="risk-panel"><dt>Tested by<Icon name="users"/></dt><dd>{tester}</dd><small>{displayDate(answer('tested_on'))}</small></div>
    </dl>
    <section className="risk-panel control-test-effectiveness" aria-label="Control effectiveness">
      <div><p>Effective now</p><strong>Unavailable</strong><p>Current control effectiveness is unavailable.</p></div>
      <Icon name="next"/>
      <div><p>{approved ? 'Accepted in this test' : 'Proposed on submission'}</p>
        <strong>{answer('recommendation') || 'Unavailable'}</strong>
        <p>{approved ? 'The reviewer accepted the submitted conclusion.' : 'Pending an independent decision.'}</p></div>
    </section>
    <div className="control-test-result">
      <section className="risk-panel control-test-submission">
        <div className="control-test-panel-heading">
          <h2>Submitted test record</h2>
          <small>Form revision {request.form_template_version}</small>
        </div>
        <dl className="control-test-facts">{factRows.map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value || 'Unavailable'}</dd></div>)}</dl>
        {file && <AssessmentEvidence field={file} answer={submission.answers[file.id]} submissionId={submission.id}
          files={files?.files} fileDetailsUnavailable={files?.unavailable}/>}
      </section>
      {canReview ? <TestDecision context={context} programId={programId} request={request} submission={submission}
        expectedVersion={history.latest_review_version} recordHref={recordHref}
        controlChanged={request.known_facts?.control_revision !== String(control.version)}/> :
        <section className="risk-panel control-test-decision">
          <h2>{review ? 'Recorded decision' : 'Independent review'}</h2>
          {review ? <><p className="control-test-rationale">{review.rationale}</p>
            <p className="control-test-review-meta"><strong>{reviewer}</strong> · <time dateTime={review.created_at}>{displayDate(review.created_at)}</time></p>
            {correction && <a className="button" href={recordHref + '&correct=1'}>Correct and resubmit</a>}</> :
            <p>Awaiting a decision from the assigned independent reviewer.</p>}
        </section>}
    </div>
    {history.revisions.length > 1 && <section className="risk-panel control-test-history">
      <h2>Response history</h2>
      <ul>{history.revisions.filter(item => item.can_read).map(item => <li key={item.id}>
        <a aria-current={item.id === submission.id ? 'page' : undefined} href={recordHref + '&response=' + encodeURIComponent(item.id)}>
          Revision {item.revision} · {displayDate(item.submitted_at)}
        </a>
      </li>)}</ul>
    </section>}
  </>
}

function TestDecision({ context, programId, request, submission, expectedVersion, recordHref, controlChanged }: {
  context: V1Context; programId: string; request: RequestRecord; submission: Submission
  expectedVersion: number; recordHref: string; controlChanged: boolean
}) {
  const [decision, setDecision] = useState<EvidenceOutcome>('FOLLOW_UP_REQUIRED')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function recordDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const rationale = String(data.get('rationale') || '').trim()
    const due = String(data.get('due') || '')
    const deadline = due ? new Date(due + 'T23:59:59') : undefined
    if (rationale.length < 15 || (deadline && deadline.getTime() <= Date.now())) {
      setError(rationale.length < 15 ? 'Enter a rationale of at least 15 characters.' : 'Choose a future correction due date.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const groupIds = [...new Set(request.fields.map(reviewGroupId))]
      await command<AssessmentReviewReceipt>(scoped(`/api/v1/programs/${encodeURIComponent(programId)}/assessment-reviews/${encodeURIComponent(request.id)}`, context), {
        submission_id: submission.id, expected_version: expectedVersion, rationale,
        groups: groupIds.map(group_id => ({ group_id, outcome: decision, rationale })),
        correction_due_at: deadline?.toISOString(),
      })
      window.location.replace(recordHref)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The decision could not be recorded.')
      setBusy(false)
    }
  }
  return <form className="risk-panel" onSubmit={event => void recordDecision(event)}>
    <h2>Independent review</h2>
    <p>Accept the test conclusion or request a corrected run. The risk register and program conclusions are unaffected.</p>
    <label className="risk-field">Reviewer<input readOnly value={context.actor.name}/></label>
    <label className="risk-field">Decision<select aria-label="Decision" value={decision} disabled={busy} onChange={event => setDecision(event.target.value as EvidenceOutcome)}>
      <option value="FOLLOW_UP_REQUIRED">Request changes</option><option value="REVIEWED" disabled={controlChanged}>Approve test</option>
    </select></label>
    {controlChanged && <p role="status">The control revision changed after this test. Request a new test against the current control.</p>}
    <label className="risk-field">Decision rationale<textarea name="rationale" rows={5} required minLength={15} maxLength={4000} disabled={busy}/></label>
    {decision === 'FOLLOW_UP_REQUIRED' && <label className="risk-field">Correction due date<input type="date" name="due" required disabled={busy} defaultValue={request.deadline.slice(0, 10)}/></label>}
    {error && <p role="alert">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? 'Recording…' : 'Record decision'}</button>
  </form>
}
