import {branchEvidenceHref} from './BranchEvidencePicker'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { command } from '../programs/v1Client'
import { useV1Session } from '../programs/V1Session'
import type { Answer } from '../programs/v1Client'
import { BranchReturnHistory } from './BranchReturnHistory'
import { BranchReviewFocus } from './BranchReviewFocus'
import { branchObservations, branchAnswerAccounted } from './branchReturnModel'
import { formatBranchAnswer } from './branchReturnModel'
import type { BranchDefinition, BranchObservation } from './branchReturnModel'
import type { BranchContext } from './BranchReturnContext'

export type ReviewEntry = {
  version: number
  action: 'SUBMIT' | 'REQUEST_CORRECTION' | 'ACCEPT' | 'START_CORRECTION'
  actor_name: string
  response_id: string
  reason: string
  occurred_at: string
  observations?: { id: string; label: string; value: Answer; section_id?: string; section_name?: string }[]
  context?: BranchContext
}

export function BranchReturnReview({ returnId, scope, version, responseId, canReview, history, definition, href }: {
  returnId: string; scope: string; version: number; responseId?: string; canReview?: boolean; history: ReviewEntry[]; definition?: BranchDefinition; href: string
}) {
  const { context } = useV1Session()
  const [decision, setDecision] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [section, setSection] = useState('review')
  const latest = history.find(entry => entry.action === 'SUBMIT' && entry.response_id === responseId)
  const observations: BranchObservation[] = definition && latest
    ? branchObservations(definition, Object.fromEntries(latest.observations?.map(item => [item.id, item.value]) ?? []), latest.context)
    : latest?.observations ?? []
  const groups = definition
    ? definition.sections.map(item => [item.id, item.title] as const)
    : [...new Map(observations.map(item => [item.section_id || '', item.section_name || 'Observations'])).entries()]
  const conditionalNA=definition ? definition.fields.length-observations.length : 0
  const accounted=observations.filter(item=>branchAnswerAccounted(item.value)).length+conditionalNA
  const total=definition?.fields.length ?? observations.length
  const documents=Object.entries(latest?.context?.details ?? {}).flatMap(([id,detail])=>detail.document ? [{id,document:detail.document}] : [])
  const approval = history.find(entry => entry.action === 'ACCEPT' && entry.response_id === responseId)
  const requestedQuestion = new URLSearchParams(window.location.search).get('question')
  const requestedSection = observations.find(item => item.id === requestedQuestion)?.section_id
  useEffect(() => {
    if (!requestedQuestion || !requestedSection) return
    setSection(requestedSection)
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(`saved-observation-${requestedQuestion}`)
      element?.scrollIntoView({ block: 'center' }); element?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [requestedQuestion, requestedSection])

  async function recordReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canReview || !responseId || busy || !decision || reason.trim().length < 15) return
    setBusy(true)
    setError('')
    try {
      await command(`/api/v1/branch-kri/returns/${encodeURIComponent(returnId)}/review`, {
        organization_scope_id: scope, expected_version: version, response_id: responseId, decision, reason: reason.trim(),
      })
      window.location.reload()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The decision could not be saved.')
      setBusy(false)
    }
  }

  if (!history.length) return responseId ? <section className="risk-panel" role="status">
    <h2>Submitted response unavailable</h2>
    <p>The saved response and review history could not be displayed. Reload this return to try again.</p>
  </section> : null
  return <><div className="branch-return-layout">
    <aside className="risk-panel branch-return-sections">
      <p><strong>{accounted} of {total}</strong> accounted for<br/>
        {observations.filter(item => 'band' in item && item.band === 'Exception').length} exceptions
        <progress aria-label="Return completion" value={accounted} max={total || 1}/></p>
      <nav aria-label="Return sections">
        {groups.map(([id, name]) => {
          const fields = observations.filter(item => (item.section_id || '') === id)
          const exceptions = fields.filter(item => item.band === 'Exception').length
          return <button type="button" key={id} aria-label={name} aria-current={section === id ? 'page' : undefined}
            onClick={() => setSection(id)}><span>{name}</span>
            {!!exceptions && <em>{exceptions}</em>}<small>{fields.filter(item => branchAnswerAccounted(item.value)).length}/{fields.length}</small></button>
        })}
        {latest && <button type="button" aria-current={section === 'review' ? 'page' : undefined}
          onClick={() => setSection('review')}>Review &amp; submit</button>}
        {canReview && latest && <a href="#branch-return-review">Independent review</a>}
      </nav>
    </aside>
    <div className="rcsa-register">
    {latest?.context?.source && (section === 'review' || section === groups[0]?.[0]) && <section className="risk-panel branch-context-panel">
      <dl><div><dt>Source</dt><dd>{latest.context.source}</dd></div>
        <div><dt>CCO / CCM remarks</dt><dd>{latest.context.remarks}</dd></div></dl>
    </section>}
    {latest && (section === 'review' ? <BranchReviewFocus observations={observations}
      notApplicable={definition ? definition.fields.length - observations.length : undefined} onInspect={id => {
      setSection(observations.find(item => item.id === id)?.section_id ?? '')
      requestAnimationFrame(() => document.getElementById(`saved-observation-${id}`)?.focus())
    }}/>
      : <section aria-label={groups.find(([id]) => id === section)?.[1] || 'Observations'}>
        <h2>{groups.find(([id]) => id === section)?.[1]}</h2>
        {observations.filter(item => (item.section_id || '') === section).map(item =>
          <article className="risk-panel branch-question-card" key={item.id} id={`saved-observation-${item.id}`} tabIndex={-1}>
            <div className="branch-question-heading"><span>{String((definition?.fields.findIndex(field => field.id === item.id) ?? 0) + 1).padStart(2, '0')}</span>
              <div><h3>{item.label}</h3><small>{item.type === 'currency' ? 'NGN · monthly value' : item.description?.toLowerCase().includes('quarter') ? 'Quarter to date' : 'Monthly return'}</small></div>
              <span className={`branch-state branch-state-${item.band?.toLowerCase().replaceAll(' ', '-') || 'recorded'}`}>{item.band ?? 'Recorded'}</span>
            </div>
            <p className="branch-saved-answer">{formatBranchAnswer(item)}</p>
            {item.description && <details><summary>Question, source and interpretation</summary><p>{item.description}</p><p>{item.observation_source || 'Uses the common source reference'}</p></details>}
            {latest.context?.details?.[item.id] && <dl className="branch-exception-read">
              {Object.entries(latest.context.details[item.id] ?? {}).filter(([key])=>key!=='document').map(([label, value]) =>
                <div key={label}><dt>{{ summary: 'What happened', impact: 'Impact', owner: 'Accountable owner', due: 'Action due', action: 'Required action', evidence: 'Document / incident reference', occurred_on: 'Occurrence date', context: 'Additional context' }[label] || label.replaceAll('_', ' ')}</dt><dd>{String(value || 'Not recorded')}</dd></div>)}
            </dl>}
            {item.detail?.document && <a className="button" href={branchEvidenceHref(item.detail.document)} download>Open linked evidence · {item.detail.document.file_name}</a>}
          </article>)}
      </section>)}
    {canReview && latest && <section className="risk-panel" aria-labelledby="branch-return-review">
      <h2 id="branch-return-review">Independent review</h2>
      <p>Review the submitted revision before deciding.</p>
      <form className="branch-cycle-form" onSubmit={event => void recordReview(event)}>
        <div className="branch-independent-fields"><label className="risk-field">Reviewer<input value={context?.actor.name || 'Assigned independent reviewer'} readOnly title="The signed-in assigned reviewer records this decision."/></label>
        <label className="risk-field">Decision
          <select required value={decision} disabled={busy} onChange={event => setDecision(event.target.value)}>
            <option value="">Choose a decision</option>
            <option value="ACCEPT">Approve return</option>
            <option value="REQUEST_CORRECTION">Request changes</option>
          </select>
        </label></div>
        <label className="risk-field">Review rationale / corrections required
          <textarea required minLength={15} maxLength={2000} value={reason} disabled={busy}
            onChange={event => setReason(event.target.value)}/>
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="button primary" disabled={busy || !decision || reason.trim().length < 15}>
          {busy ? 'Recording decision…' : 'Record review decision'}
        </button>
      </form>
    </section>}
    {approval && <p className="branch-accepted-note">Accepted submission {history.filter(entry => entry.action === 'SUBMIT').length} · {approval.actor_name} · {new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium', timeZone: 'Africa/Lagos',
    }).format(new Date(approval.occurred_at))}. Exception actions can remain open after the return is accepted.</p>}
    <footer className="branch-section-footer"><a href={href}>Return overview</a>
      <button type="button" className="button" onClick={() => window.print()}>Print return</button></footer>
    <BranchReturnHistory history={history}/>
    </div>
  </div>
    <section className="risk-panel branch-return-documents" aria-labelledby="branch-return-documents">
      <h3 id="branch-return-documents">Documents</h3>
      <p>Linked versions stay fixed when a document is updated. Downloads require access to the source record.</p>
      {documents.length ? <ul className="branch-document-choices">{documents.map(({id,document})=><li key={id}><div><strong>{document.file_name}</strong><small>{definition?.fields.find(field=>field.id===id)?.label} · submitted evidence version</small></div><a className="button" href={branchEvidenceHref(document)} download>Download</a></li>)}</ul> : <p>No linked documents were recorded in this submitted response.</p>}
    </section>
  </>
}
