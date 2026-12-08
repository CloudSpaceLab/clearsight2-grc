import { useState } from 'react'
import { answerPresent } from '../programs/assessmentResponseModel'
import type { BranchObservation } from './branchReturnModel'
import { formatBranchAnswer, formatBranchDate } from './branchReturnModel'

const filters = [['attention', 'Attention'], ['all', 'All details'], ['exceptions', 'Exceptions'], ['gaps', 'Unknown / unavailable']] as const

export function BranchReviewFocus({ observations, onEdit, onInspect, notApplicable }: {
  observations: BranchObservation[]; onEdit?: (id: string) => void; onInspect?: (id: string) => void; notApplicable?: number
}) {
  const [filter, setFilter] = useState<(typeof filters)[number][0]>(() => {
    const selected = new URLSearchParams(window.location.search).get('filter')
    return filters.find(([id]) => id === selected)?.[0] ?? 'attention'
  })
  const unavailable = observations.filter(item=>item.value?.availability==='UNAVAILABLE')
  const explicitNA = observations.filter(item=>item.value?.availability==='NOT_APPLICABLE')
  const unanswered = observations.filter(item=>!answerPresent(item.value)&&!item.value?.availability)
  const gaps = [...unavailable,...unanswered]
  const exceptions = observations.filter(item => item.band === 'Exception')
  const rows = filter === 'all' ? observations : filter === 'exceptions' ? exceptions
    : filter === 'gaps' ? gaps : observations.filter(item => item.band === 'Exception' || !answerPresent(item.value) && item.value?.availability!=='NOT_APPLICABLE')
  const headingId = onEdit ? 'branch-draft-review-focus' : 'branch-return-observations'
  return <section aria-labelledby={headingId}>
    <ul className="branch-review-counts" aria-label="Answer readiness">
      <li><strong>{observations.length - gaps.length - explicitNA.length}</strong> recorded</li>
      {notApplicable !== undefined && <li><strong>{notApplicable + explicitNA.length}</strong> N/A</li>}
      <li><strong>{unavailable.length}</strong> unavailable</li>
      <li><strong>{unanswered.length}</strong> unanswered</li>
    </ul>
    <header className="branch-review-heading">
      <h2 id={headingId}>{filter === 'attention' ? 'Review focus' : 'Return observations'}</h2>
      <div role="group" aria-label="Observation filters">
        {filters.map(([id, label]) =>
          <button key={id} type="button" className={`button${filter === id ? ' primary' : ''}`}
            aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
      </div>
    </header>
    {rows.length ? <div className="risk-register-rows branch-review-focus-table"><table className="risk-register-table branch-review-table">
      <thead><tr>{['Observation', 'Answer / availability', 'Attention / next action', 'Owner / due', 'Action'].map(label =>
        <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(item => {
        const answered = answerPresent(item.value)
        return <tr key={item.id}>
          <th scope="row">{item.label}<small>{item.section_name}</small></th>
          <td data-label="Answer / availability"><span className={`branch-state branch-state-${item.band?.toLowerCase().replaceAll(' ', '-') || 'unknown'}`}>{item.band ?? (answered ? 'Recorded' : 'Unknown')}</span>
            <small>{formatBranchAnswer(item)}</small></td>
          <td data-label="Attention / next action">{!answered && !item.value?.availability && item.required ? 'Complete this required observation.'
            : item.band === 'Exception' ? item.detail?.action || 'Review the exception and its treatment.' : '—'}</td>
          <td data-label="Owner / due">{item.band === 'Exception' ? <>{item.detail?.owner || 'Not assigned'}<small>{item.detail?.due ? formatBranchDate(item.detail.due) : 'Due date not set'}</small></> : '—'}</td>
          <td>{onEdit ? <button type="button" className="button" onClick={() => onEdit(item.id)}
            aria-label={`Edit ${item.label}`}>{answered ? 'Edit observation' : 'Complete observation'}</button>
            : onInspect && <button type="button" className="button" onClick={() => onInspect(item.id)}
              aria-label={`Inspect ${item.label}`}>Inspect observation</button>}</td>
        </tr>
      })}</tbody>
    </table></div> : <div className="risk-panel"><p>{filter === 'exceptions'
      ? observations.some(item => item.band) ? 'No exceptions in this return.' : 'Exception assessment is unavailable for this return.'
      : onEdit ? 'No unanswered observations.' : 'No gaps were identified in the saved answers. Open All details to inspect them.'}</p></div>}
  </section>
}
