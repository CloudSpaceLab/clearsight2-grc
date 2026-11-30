import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Icon } from '../../shared/Icons'
import { programScopeDescription } from '../frameworks/programScope'
import { RecordDialog } from './RecordDialog'
import { AssessmentEvidence, useAssessmentFiles } from './AssessmentEvidence'
import { SubmittedValue } from './AssessmentReview'
import { assessmentDate } from './ProgramAssessments'
import { scheduleFrequency } from './AssessmentSchedules'
import { assessmentReviewFor, attachmentIds, visibleAssessmentFields } from './assessmentResponseModel'
import type { AssessmentHistory } from './assessmentResponseModel'
import { assessmentStatusLabel, reviewStatusTone } from './reviewStatus'
import { requirementEvidenceLabels } from './overviewModel'
import { responsibilityLabel } from './programActivationModel'
import { command, isSupportingDocumentRequest, latestRequests, programRequests, scoped, v1, V1Error } from './v1Client'
import type { RequestRecord, RequirementReview, Submission, V1Context } from './v1Client'
import { conclusionLabels } from './requirementConclusion'
import { RequirementConclusionBadge } from './RequirementConclusionBadge'
import type { RequirementConclusion, RequirementConclusionSource } from './requirementConclusion'
import type { ProgramRecord } from './programRecord'
import type { useOverviewData } from './useOverviewData'

export type OverviewTarget = {
  section: 'Overview' | 'Assessment' | 'Issues' | 'Documents'
  submissionId?: string
  scheduleId?: string
  requestId?: string
  issueId?: string
  schedules?: boolean
  responseHistory?: boolean
  queue?: 'responses' | 'documents'
}

type Props = {
  context: V1Context | null
  record: ProgramRecord | null
  data: ReturnType<typeof useOverviewData>
  canAssign: boolean
  onAssign: () => void
  onOpen: (target: OverviewTarget) => void
  onRequirements: () => void
}

export function ProgramOverview({ context, record, data, canAssign, onAssign, onOpen, onRequirements }: Props) {
  const [inspected, setInspected] = useState<RequirementReview | null>(null)
  const workspace = data.workspace
  const reviews = workspace?.requirement_reviews
  const conclusions = new Map(data.conclusions?.map(source => [source.requirement_id, source]))
  const frameworkAdoptions = data.aggregate?.framework_adoptions?.filter(adoption => adoption.status === 'ACTIVE') ?? []
  const snapshot = data.aggregate && data.operations ? { aggregate: data.aggregate, operations: data.operations } : undefined
  const owner = snapshot ? responsibilityLabel(snapshot, 'ACCOUNTABLE_OWNER') : 'Name unavailable'
  const assessments = record && workspace
    ? latestRequests(programRequests(workspace.items, record.id).filter(item => !isSupportingDocumentRequest(item))) : []
  const nextResponse = assessments.find(item => item.recipient?.principal_id && ['DRAFT', 'READY', 'OPEN', 'CHANGES_REQUESTED'].includes(item.status))
  const assessment = nextResponse ?? assessments[0]
  const receipt = assessment && data.reviews ? assessmentReviewFor(assessment, data.reviews) : undefined
  const reviewer = receipt && receipt.reviewed_by === context?.actor.id ? context?.actor.name
    : workspace?.activities.find(item => item.request_id === assessment?.id && item.actor === receipt?.reviewed_by)?.actor_name
  const activeSchedules = data.schedules?.filter(item => item.state === 'ACTIVE' &&
    (!assessment || item.form_template_id === assessment.form_template_id))
  const activeSchedule = activeSchedules?.[0]
  const status = assessment ? assessmentStatusLabel(assessment.status, receipt, assessment.latest_assessment_revision) : undefined
  const source = inspected && conclusions.get(inspected.id)
  const sourceRequest = source && assessments.find(item => item.id === source.request_id)
  const sourceReviewerId = source && (source.saved?.reviewed_by ||
    data.reviews?.find(item => item.id === source.review_id)?.reviewed_by)
  const sourceReviewer = sourceReviewerId && (sourceReviewerId === context?.actor.id ? context.actor.name
    : workspace?.activities.find(item => item.request_id === sourceRequest?.id && item.actor === sourceReviewerId)?.actor_name)

  return <>
    <div className="program-v215-overview">
      <div className="primary-stack">
        <section className="surface program-v215-outcomes" aria-labelledby="outcomes-heading">
          <div className="program-v215-section-heading"><div><h2 id="outcomes-heading">Requirement outcomes</h2>
            <p>{context?.legal_entity.name ? `${context.legal_entity.name} · ` : ''}{data.conclusions ? 'Current assessment conclusions' : 'Compliance conclusions unavailable'}</p></div>
            <button type="button" className="text-link" onClick={onRequirements} disabled={!record}>All requirements</button></div>
          {reviews?.length ? <table className="program-v215-table" role="table" aria-label="Requirement outcomes">
            <thead role="rowgroup"><tr role="row"><th scope="col">Requirement</th><th scope="col">Conclusion</th>
              <th scope="col" className="program-v215-reviewed">Reviewed</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
            <tbody role="rowgroup">{reviews.map(item => <tr role="row" key={item.id}>
              <th scope="row" role="rowheader"><strong>{item.title}</strong>{item.area !== item.title && <small>{item.area}</small>}</th>
              <td role="cell" data-label="Conclusion"><RequirementConclusionBadge source={conclusions.get(item.id)}/></td>
              <td role="cell" data-label="Reviewed" className="program-v215-reviewed">
                {assessmentDate(conclusions.get(item.id)?.saved?.created_at) || <><span aria-hidden="true">—</span><span className="sr-only">No conclusion date</span></>}
              </td>
              <td role="cell" className="program-v215-row-action"><button type="button" className="button"
                onClick={() => setInspected(item)} aria-label={`Inspect ${item.title}`}>Inspect</button></td>
            </tr>)}</tbody>
          </table> : <p className="program-v215-message" role="status">{data.loading ? 'Loading requirement reviews…'
            : workspace ? 'No requirement evidence reviews are available.'
            : <>Requirement reviews could not be loaded. {record && <button type="button" className="text-link" onClick={data.retry}>Retry</button>}</>}</p>}
        </section>
        <p className="program-v215-disclosure"><Icon name="info"/>Each scoped requirement needs a separate compliance conclusion after evidence review. Inspect a requirement to see the assessment trace and reviewer’s decision.</p>
      </div>
      <aside className="program-v215-rail" aria-label="Program details and actions">
        <section className="surface program-v215-rail-card"><h2>Next assessment</h2>
          {assessment && <p>{nextResponse ? assessment.title : `Latest assessment · ${assessment.title}`}</p>}
          <dl className="program-v215-facts">
            <div><dt>Status</dt><dd>{status ? <span className={`pill ${reviewStatusTone[status] || ''}`}>{status}</span>
              : data.loading ? 'Loading…' : workspace ? 'No assessments' : 'Unavailable'}</dd></div>
            <div><dt>Respondents</dt><dd>{assessment?.recipient?.display_name || 'Unavailable'}</dd></div>
            <div><dt>Due</dt><dd>{assessmentDate(assessment?.deadline) || 'Unavailable'}</dd></div>
            <div><dt>Cadence</dt><dd>{activeSchedules ? !activeSchedule ? 'No active schedule'
              : activeSchedules.length === 1 ? scheduleFrequency(activeSchedule.interval_months, activeSchedule.interval_days)
              : 'Multiple active schedules' : 'Unavailable'}</dd></div>
            <div><dt>Reviewer</dt><dd>{reviewer || 'Unavailable'}</dd></div>
          </dl>
          <button type="button" className="button primary" disabled={!record}
            onClick={assessment ? () => onOpen({ section: 'Assessment', requestId: assessment.id }) : canAssign ? onAssign : () => onOpen({ section: 'Assessment' })}>
            {assessment ? 'Open assessment' : canAssign ? 'Assign people to this target' : 'View assessments'}
          </button>
        </section>
        <section className="surface program-v215-rail-card"><h2>Source &amp; accountability</h2>
          <dl className="program-v215-facts">
            <div><dt>Framework</dt><dd>{frameworkAdoptions.map(item => item.framework_code || item.template_code).filter(Boolean).join(', ') || 'Unavailable'}</dd></div>
            <div><dt>Pinned edition</dt><dd>{frameworkAdoptions.map(item => item.edition_code).filter(Boolean).join(', ') || 'Unavailable'}</dd></div>
            <div><dt>Program owner</dt><dd>{owner}</dd></div>
            <div className="program-v215-fact-description"><dt>Applicable basis</dt><dd>{programScopeDescription(data.aggregate?.program.scope) || 'Unavailable'}</dd></div>
          </dl>
        </section>
      </aside>
    </div>
    {inspected && <RequirementEvidenceDialog record={inspected} source={source || undefined}
      request={sourceRequest || undefined} reviewer={sourceReviewer || undefined}
      context={context} programId={record?.id} onClose={() => setInspected(null)}
      onSaved={data.acceptConclusion}
      onHistorySource={(requestId, submissionId) => {
        setInspected(null)
        onOpen({ section: 'Assessment', requestId, submissionId })
      }}
      onAssessment={source && source.request_id && source.submission_id ? () => {
        setInspected(null)
        onOpen({ section: 'Assessment', requestId: source.request_id, submissionId: source.submission_id })
      } : undefined}
      onRequirements={() => { setInspected(null); onRequirements() }}/>}
  </>
}

export function RequirementEvidenceDialog({ record, source, request, reviewer, context, programId, onClose, onRequirements, onAssessment, onHistorySource, onSaved }: {
  record: RequirementReview; onClose: () => void; onRequirements: () => void; onAssessment?: () => void
  source?: RequirementConclusionSource; request?: RequestRecord; reviewer?: string
  context?: V1Context | null; programId?: string; onSaved?: (saved: RequirementConclusion) => void
  onHistorySource?: (requestId: string, submissionId: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState('')
  const canRecord = source?.can_record && context && programId && onSaved

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!context || !programId || !source?.can_record || busy) return
    const form = new FormData(event.currentTarget)
    const rationale = String(form.get('rationale') ?? '').trim()
    if (rationale.length < 10) {
      setError('Enter an evaluation rationale of at least 10 characters.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const saved = await command<RequirementConclusion>(
        scoped(`/api/v1/programs/${encodeURIComponent(programId)}/requirement-conclusions/${encodeURIComponent(record.id)}`, context),
        { tenant_id: context.tenant.id, requirement_version: source.requirement_version, submission_id: source.submission_id,
          review_id: source.review_id, conclusion: form.get('conclusion'), rationale,
          coverage_confirmed: form.get('coverage_confirmed') === 'on' },
      )
      onSaved?.({ ...saved, reviewer_name: saved.reviewer_name || context.actor.name })
    } catch (cause) {
      setError(cause instanceof V1Error && cause.status === 409
        ? 'The requirement or reviewed response changed. Reload the Overview before recording a conclusion.'
        : cause instanceof Error ? cause.message : 'The conclusion could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return <RecordDialog title={record.title} onClose={onClose} closeDisabled={busy} className="program-v215-evaluation-dialog">
    {source?.expectation && <section className="program-v215-conclusion-source">
      <strong>Approved requirement · Revision {source.requirement_version}</strong>
      <p>{source.expectation}</p>
    </section>}
    <dl className="program-v215-facts"><div><dt>Control area</dt><dd>{record.area}</dd></div>
      <div><dt>Evidence review</dt><dd>{requirementEvidenceLabels[record.outcome]}</dd></div>
      <div><dt>Compliance conclusion</dt><dd aria-live="polite"><RequirementConclusionBadge source={source}/></dd></div>
      {source?.saved && <>
        <div><dt>Reviewed</dt><dd>{assessmentDate(source.saved.created_at)}</dd></div>
        <div><dt>Reviewer</dt><dd>{source.saved.reviewer_name || reviewer || 'Name unavailable'}</dd></div>
        <div className="program-v215-fact-description"><dt>Evaluation rationale</dt><dd>{source.saved.rationale}</dd></div>
      </>}
    </dl>
    {source?.submission_id && request && context && programId &&
      <RequirementAssessmentTrace key={source.submission_id} source={source} request={request} context={context} programId={programId}/>}
    {canRecord ? <form onSubmit={save} aria-busy={busy}>
      <label className="program-field">Acting reviewer<input readOnly value={context.actor.name}/></label>
      <label className="program-field">Requirement conclusion
        <select name="conclusion" required disabled={busy} value={decision} onChange={event => { setDecision(event.target.value); setError('') }}>
          <option value="" disabled>Choose a conclusion</option>
          {Object.entries(conclusionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {decision === 'SATISFIED' && <label className="program-v215-disclosure">
        <input type="checkbox" name="coverage_confirmed" required disabled={busy}/>
        I confirm that the reviewed response and evidence cover the full requirement.
      </label>}
      <label className="program-field">Evaluation rationale
        <textarea name="rationale" required minLength={10} maxLength={2000} rows={3} disabled={busy}/>
      </label>
      <p className="program-v215-disclosure"><Icon name="info"/>Base the decision on the current assessed evidence for this requirement.</p>
      {error && <p role="alert">{error}</p>}
      <div className="program-dialog-actions">
        {onAssessment && <button type="button" className="button" onClick={onAssessment} disabled={busy}>Open assessment</button>}
        <button type="submit" className="button primary" disabled={busy}>{busy ? 'Recording…' : 'Record conclusion'}</button>
      </div>
    </form> : <>
      {!source?.saved && <p>{!source ? 'Recording a separate compliance conclusion is unavailable in this workspace.'
        : !source.review_id ? 'Complete the linked assessment evidence review before recording a conclusion.'
        : 'The assigned independent reviewer records a conclusion when this requirement has reviewed evidence.'}</p>}
      <div className="program-dialog-actions">
        <button type="button" className="button" onClick={onRequirements}>Open requirements</button>
        {onAssessment && <button type="button" className="button primary" onClick={onAssessment}>Open assessment</button>}
      </div>
    </>}
    {!!source?.history?.length && <details className="program-v215-conclusion-source">
      <summary>Decision history ({source.history.length})</summary>
      {source.history.map(item => <div className="program-v215-trace-question" key={item.id}>
        <RequirementConclusionBadge source={{ ...source, saved: item }}/>
        <p>{item.id === source.saved?.id ? 'Current decision' : 'Previous decision'}</p>
        <p>{item.reviewer_name || item.reviewed_by} · <time dateTime={item.created_at}>
          {new Date(item.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'long' })}
        </time></p>
        <p>Requirement revision {item.requirement_version} · Response revision {item.submission_revision} · Review revision {item.review_version}</p>
        <p>{item.rationale}</p>
        {onHistorySource && <button type="button" className="text-link"
          onClick={() => onHistorySource(item.request_id, item.submission_id)}>Open response revision {item.submission_revision}</button>}
      </div>)}
    </details>}
  </RecordDialog>
}

function RequirementAssessmentTrace({ source, request, context, programId }: {
  source: RequirementConclusionSource; request: RequestRecord; context: V1Context; programId: string
}) {
  const [trace, setTrace] = useState<{ submission?: Submission }>()
  const path = scoped(`/api/v1/programs/${encodeURIComponent(programId)}/assessment-responses/${encodeURIComponent(request.id)}?submission_id=${encodeURIComponent(source.submission_id)}`, context)
  useEffect(() => {
    let active = true
    void v1<AssessmentHistory>(path).then(result => {
      if (active) setTrace(result.submission?.id === source.submission_id && result.submission.answers ? { submission: result.submission } : {})
    }).catch(() => { if (active) setTrace({}) })
    return () => { active = false }
  }, [path, source.submission_id])
  const submission = trace?.submission
  const files = useAssessmentFiles(submission?.id)
  const questions = submission ? visibleAssessmentFields(request, submission.answers).filter(field => field.section_id === source.group_id) : []
  return <section className="program-v215-conclusion-source">
    <strong>Assessment trace</strong>
    <p>{request.title}{submission?.revision ? ` · Response revision ${submission.revision}` : ''}</p>
    {!trace && <p role="status">Loading the assessed response…</p>}
    {trace && !submission && <p>Submitted answers are unavailable to this account.</p>}
    {submission && questions.map(field => {
      const answer = submission.answers[field.id]
      return <div className="program-v215-trace-question" key={field.id}>
        <strong>{field.label}</strong>
        {attachmentIds(field, answer).length > 0
          ? <AssessmentEvidence field={field} answer={answer} submissionId={submission.id} files={files?.files} fileDetailsUnavailable={files?.unavailable}/>
          : <SubmittedValue answer={answer}/>}
      </div>
    })}
  </section>
}
