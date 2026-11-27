import { useState } from 'react'
import { Icon } from '../../shared/Icons'
import { programScopeDescription } from '../frameworks/programScope'
import { RecordDialog } from './RecordDialog'
import { assessmentDate } from './ProgramAssessments'
import { scheduleFrequency } from './AssessmentSchedules'
import { assessmentReviewFor } from './assessmentResponseModel'
import { assessmentStatusLabel, reviewStatusTone } from './reviewStatus'
import { requirementEvidenceLabels } from './overviewModel'
import { responsibilityLabel } from './programActivationModel'
import { isSupportingDocumentRequest, latestRequests, programRequests } from './v1Client'
import type { RequirementReview, V1Context } from './v1Client'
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
  return <>
    <div className="program-v215-overview">
      <div className="primary-stack">
        <section className="surface program-v215-outcomes" aria-labelledby="outcomes-heading">
          <div className="program-v215-section-heading"><div><h2 id="outcomes-heading">Requirement outcomes</h2>
            <p>{context?.legal_entity.name ? `${context.legal_entity.name} · ` : ''}Compliance conclusions unavailable</p></div>
            <button type="button" className="text-link" onClick={onRequirements} disabled={!record}>All requirements</button></div>
          {reviews?.length ? <table className="program-v215-table" role="table" aria-label="Requirement outcomes">
            <thead role="rowgroup"><tr role="row"><th scope="col">Requirement</th><th scope="col">Conclusion</th>
              <th scope="col" className="program-v215-reviewed">Reviewed</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
            <tbody role="rowgroup">{reviews.map(item => <tr role="row" key={item.id}>
              <th scope="row" role="rowheader"><strong>{item.title}</strong>{item.area !== item.title && <small>{item.area}</small>}</th>
              <td role="cell" data-label="Conclusion"><span className="pill">Unavailable</span></td>
              <td role="cell" data-label="Reviewed" className="program-v215-reviewed">
                <span aria-label="No conclusion date">—</span>
              </td>
              <td role="cell" className="program-v215-row-action"><button type="button" className="button"
                onClick={() => setInspected(item)} aria-label={`Inspect ${item.title}`}>Inspect</button></td>
            </tr>)}</tbody>
          </table> : <p className="program-v215-message" role="status">{data.loading ? 'Loading requirement reviews…'
            : workspace ? 'No requirement evidence reviews are available.'
            : <>Requirement reviews could not be loaded. {record && <button type="button" className="text-link" onClick={data.retry}>Retry</button>}</>}</p>}
        </section>
        <p className="program-v215-disclosure"><Icon name="info"/>Each scoped requirement needs a separate compliance conclusion after evidence review. Inspect a requirement to see its evidence review.</p>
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
    {inspected && <RequirementEvidenceDialog record={inspected} onClose={() => setInspected(null)}
      onRequirements={() => { setInspected(null); onRequirements() }}/>}
  </>
}

export function RequirementEvidenceDialog({ record, onClose, onRequirements }: {
  record: RequirementReview; onClose: () => void; onRequirements: () => void
}) {
  return <RecordDialog title={record.title} onClose={onClose} className="program-v215-evaluation-dialog">
    <dl className="program-v215-facts">
      <div><dt>Control area</dt><dd>{record.area}</dd></div>
      <div><dt>Evidence review</dt><dd>{requirementEvidenceLabels[record.outcome]}</dd></div>
      <div><dt>Compliance conclusion</dt><dd>Unavailable</dd></div>
    </dl>
    <button type="button" className="button" onClick={onRequirements}>Open requirements</button>
  </RecordDialog>
}
