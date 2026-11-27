import { useEffect, useRef, useState } from 'react'
import { AssessmentResponseHistory } from './AssessmentResponseHistory'
import { assessmentReviewFor } from './assessmentResponseModel'
import type { AssessmentHistory } from './assessmentResponseModel'
import { assessmentDate } from './ProgramAssessments'
import { assessmentStatusLabel, reviewStatusTone } from './reviewStatus'
import type { useOverviewData } from './useOverviewData'
import { isSupportingDocumentRequest, latestRequests, scoped, v1 } from './v1Client'
import type { RequestRecord, V1Context } from './v1Client'

export function ProgramResponseHistory({ programId, name, context, data, onBack }: {
  programId: string; name: string; context: V1Context; data: ReturnType<typeof useOverviewData>; onBack: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [person, setPerson] = useState('')
  const [status, setStatus] = useState('')
  const [opened, setOpened] = useState<string[]>([])
  useEffect(() => { heading.current?.focus() }, [])
  const workspace = data.workspace
  const records = latestRequests(workspace?.items.filter(item => !isSupportingDocumentRequest(item)) ?? [])
  const people = new Map(records.flatMap(item => item.recipient?.principal_id
    ? [[item.recipient.principal_id, item.recipient.display_name || 'Name unavailable'] as const] : []))
  const statusFor = (item: RequestRecord) => item.status === 'SUBMITTED' && !data.reviews
    ? 'Review status unavailable' : assessmentStatusLabel(item.status, assessmentReviewFor(item, data.reviews ?? []), item.latest_assessment_revision)
  const filtered = records.filter(item => (!person || (person === 'unassigned' ? !item.recipient?.principal_id
    : item.recipient?.principal_id === person)) && (!status || statusFor(item) === status))
  const submitted = filtered.filter(item => item.status === 'SUBMITTED' || item.latest_assessment_submission_id)
  const visibleIds = new Set(filtered.map(item => item.id))
  const events = workspace?.activities?.filter(event => visibleIds.has(event.request_id)) ?? []
  const date = (value: string) => assessmentDate(value) || 'Unavailable'
  const named = (item: RequestRecord) => item.recipient?.principal_id ? item.recipient.display_name || 'Name unavailable' : 'Unassigned'
  function exportHistory() {
    const contents = {
      program: { id: programId, name, target: context.legal_entity.name },
      assignments_limited: workspace?.limited ?? true,
      activity_limited: workspace?.activities_limited ?? true,
      assignments: filtered.map(item => ({
        request_id: item.id, assessment: item.title, respondent: named(item), status: statusFor(item), due_at: item.deadline,
        latest_submission_id: item.latest_assessment_submission_id, latest_revision: item.latest_assessment_revision,
      })),
      activity: events.map(event => ({ request_id: event.request_id, assessment: event.title, event: event.event, actor: event.actor_name, at: event.at })),
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(contents, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'program-response-history.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <section className="program-response-accountability">
    <header className="program-v215-heading">
      <div><div className="eyebrow">RESPONSE ACCOUNTABILITY</div>
        <h1 tabIndex={-1} ref={heading}>Assessment response history</h1>
        <p>{name} · {context.legal_entity.name}</p></div>
      <div className="program-v215-actions"><button className="button" type="button" onClick={onBack}>Back to program</button>
        <button className="button" type="button" disabled={!workspace || !filtered.length} onClick={exportHistory}
          title="Includes visible assignment and activity metadata">Export history</button></div>
    </header>
    {data.loading ? <p role="status">Loading authorized assessment records…</p> : !workspace ?
      <p role="alert">Assessment response history is unavailable. <button className="text-link" type="button" onClick={data.retry}>Retry</button></p>
      : <>
        {(workspace.limited || workspace.activities_limited) && <p role="status">History covers the available request and activity records. Additional records may exist.</p>}
        <dl className="program-v215-metrics" aria-label="Available assessment assignments">
          <div className="surface"><dt>Named assignments</dt><dd><strong>{records.filter(item => item.recipient?.principal_id).length}</strong></dd></div>
          <div className="surface"><dt>Awaiting review</dt><dd><strong>{data.reviews ? records.filter(item => ['Submitted', 'Resubmitted'].includes(statusFor(item))).length : 'Unavailable'}</strong></dd></div>
          <div className="surface"><dt>Evidence reviewed</dt><dd><strong>{data.reviews ? records.filter(item => statusFor(item) === 'Reviewed').length : 'Unavailable'}</strong></dd></div>
          <div className="surface"><dt>Unassigned</dt><dd><strong>{records.filter(item => !item.recipient?.principal_id).length}</strong></dd></div>
        </dl>
        <div className="surface program-register-tools program-history-filters">
          <label className="program-field">Respondent<select value={person} onChange={event => setPerson(event.target.value)}>
            <option value="">All respondents</option><option value="unassigned">Unassigned</option>
            {[...people].map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select></label>
          <label className="program-field">Current state<select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All response states</option>
            {[...new Set(records.map(statusFor))].sort().map(label => <option key={label}>{label}</option>)}
          </select></label>
          <button className="button" type="button" onClick={() => { setPerson(''); setStatus('') }}>Clear filters</button>
        </div>
        <section className="surface" aria-label="Assignments and current responsibility">
          <div className="program-v215-section-heading"><div><h2>Assignments and current responsibility</h2>
            <p>Review decisions apply to the response that was reviewed.</p></div></div>
          {filtered.length ? <table className="program-v215-table" role="table">
            <thead role="rowgroup"><tr role="row"><th scope="col">Assessment</th><th scope="col">Respondent</th><th scope="col">Due</th><th scope="col">Current state</th></tr></thead>
            <tbody role="rowgroup">{filtered.map(item => { const state = statusFor(item); return <tr key={item.id} role="row">
              <th role="rowheader" scope="row">{item.title}</th><td role="cell" data-label="Respondent">{named(item)}</td>
              <td role="cell" data-label="Due">{date(item.deadline)}</td>
              <td role="cell" data-label="Current state"><span className={`pill ${reviewStatusTone[state] || ''}`}>{state}</span></td>
            </tr> })}</tbody>
          </table> : <p className="program-v215-message" role="status">No assignments match these filters.</p>}
        </section>
        <section className="surface" aria-label="Every submitted response">
          <div className="program-v215-section-heading"><div><h2>Every submitted response</h2>
            <p>Open an assessment to inspect exact submissions, evidence, and review decisions.</p></div></div>
          {submitted.map(item => <details className="program-history-response" key={item.id} onToggle={event => {
            if (event.currentTarget.open) setOpened(current => current.includes(item.id) ? current : [...current, item.id])
          }}><summary>{item.title} · {named(item)}</summary>
            {opened.includes(item.id) && <HistoryRevisions context={context} programId={programId} record={item}/>}
          </details>)}
          {!submitted.length && <p className="program-v215-message" role="status">No submitted responses match these filters.</p>}
        </section>
        <section className="surface" aria-label="Assignment and response activity">
          <div className="program-v215-section-heading"><div><h2>Assignment and response activity</h2>
            <p>Events recorded by the assessment service.</p></div></div>
          {events.length ? <table className="program-v215-table" role="table">
            <thead role="rowgroup"><tr role="row"><th scope="col">Assessment</th><th scope="col">Event</th><th scope="col">Actor</th><th scope="col">Recorded</th></tr></thead>
            <tbody role="rowgroup">{events.map(event => <tr key={event.id} role="row">
              <th role="rowheader" scope="row">{event.title}</th><td role="cell" data-label="Event">{event.event.replaceAll('_', ' ')}</td>
              <td role="cell" data-label="Actor">{event.actor_name || 'Name unavailable'}</td><td role="cell" data-label="Recorded">{date(event.at)}</td>
            </tr>)}</tbody>
          </table> : <p className="program-v215-message" role="status">No activity matches these filters.</p>}
        </section>
      </>}
  </section>
}

function HistoryRevisions({ context, programId, record }: { context: V1Context; programId: string; record: RequestRecord }) {
  const [history, setHistory] = useState<AssessmentHistory>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const path = scoped(`/api/v1/programs/${encodeURIComponent(programId)}/assessment-responses/${encodeURIComponent(record.id)}`, context)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    setHistory(undefined)
    void v1<AssessmentHistory>(path, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setHistory(result)
    }).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Response history is unavailable.')
    })
    return () => controller.abort()
  }, [path, attempt, record.version])
  return <div className="program-history-revisions">{history ? <AssessmentResponseHistory path={path} page={history} record={record} context={context}/>
    : error ? <p role="alert">{error} <button className="text-link" type="button" onClick={() => setAttempt(value => value + 1)}>Retry</button></p>
    : <p role="status">Loading submitted revisions…</p>}</div>
}
