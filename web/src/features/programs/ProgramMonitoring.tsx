import { starterQuestions } from '../frameworks/starterAdoptionModel'
import { AssessmentSchedules } from './AssessmentSchedules'
import type { OverviewAggregate } from './useOverviewData'
import type { V1Context } from './v1Client'

const attachmentTypes = new Set(['file', 'photo', 'signature', 'vendor_document'])

export function ProgramMonitoring({ context, programId, aggregate, loading }: {
  context: V1Context | null
  programId?: string
  aggregate?: OverviewAggregate
  loading: boolean
}) {
  const requirements = aggregate?.framework_adoptions
    ?.filter(adoption => adoption.status === 'ACTIVE')
    .flatMap(adoption => adoption.configuration?.requirements ?? []) ?? []
  const questions = starterQuestions(requirements)

  return <div className="primary-stack">
    <section className="surface program-v215-monitoring" aria-labelledby="question-monitoring-heading">
      <div className="program-v215-section-heading"><div>
        <h2 id="question-monitoring-heading">Quality &amp; monitoring policies</h2>
        <p>Question settings from the questionnaire revision pinned at adoption.</p>
      </div></div>
      {questions.length ? <table className="program-v215-table" role="table" aria-label="Question monitoring policies">
        <thead role="rowgroup"><tr role="row">
          <th scope="col">Question</th><th scope="col">Freshness</th><th scope="col">Documents</th><th scope="col">Verification</th>
        </tr></thead>
        <tbody role="rowgroup">{questions.map(({ key, field, requirement }) => <tr role="row" key={key}>
          <th scope="row" role="rowheader"><strong>{field.label}</strong>
            <small>{requirement.form_name} · Revision {requirement.form_template_version}</small>
          </th>
          <td role="cell" data-label="Freshness">{field.answer_validity_days
            ? `${field.answer_validity_days} ${field.answer_validity_days === 1 ? 'day' : 'days'}` : 'No expiry configured'}</td>
          <td role="cell" data-label="Documents">{attachmentTypes.has(field.type.toLowerCase())
            ? (field.required ? 'Required' : 'Optional') : 'No attachment field'}</td>
          <td role="cell" data-label="Verification">{field.validation_binding
            ? <>Source lookup<small>Binding revision {field.validation_binding.binding_version}</small></> : 'Manual review'}</td>
        </tr>)}</tbody>
      </table> : <p className="program-v215-message" role="status">{loading ? 'Loading question policies…'
        : aggregate ? 'No question policies are linked to an active framework adoption for this Program.'
        : 'Question policies are unavailable for this Program.'}</p>}
    </section>
    {context && programId && <AssessmentSchedules context={context} programId={programId} showEmptyState/>}
  </div>
}
