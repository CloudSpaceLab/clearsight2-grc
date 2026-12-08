import { useEffect, useRef, useState } from 'react'

import type { FormEvent } from 'react'

import { BranchAnswerInput } from './BranchAnswerInput'

import { answerPresent, updateAssessmentAnswer, visibleAssessmentFields } from '../programs/assessmentResponseModel'

import { BranchReviewFocus } from './BranchReviewFocus'

import { BranchReturnHistory } from './BranchReturnHistory'

import type { ReviewEntry } from './BranchReturnReview'

import { branchObservations, branchConsistencyIssues, branchAnswerAccounted } from './branchReturnModel'

import type { BranchDefinition } from './branchReturnModel'

import { BranchExceptionFields } from './BranchReturnContext'

import type { BranchContext } from './BranchReturnContext'

import { command, v1 } from '../programs/v1Client'

import type { Answer, RequestRecord } from '../programs/v1Client'



export function BranchReturnResponse({ returnId, requestId, actorId, version, priorAnswers, definition, initialContext, initialContextVersion, region, directorate, history, href }: {

  returnId: string; requestId: string; actorId: string; version: number; priorAnswers?: Record<string, Answer>; definition?: BranchDefinition

  initialContext?: BranchContext; initialContextVersion?: number

  region?: string; directorate?: string

  history: ReviewEntry[]

  href: string

}) {

  const path = `/api/v1/evidence/requests/${encodeURIComponent(requestId)}`

  const [request, setRequest] = useState<RequestRecord>()

  const [answers, setAnswers] = useState<Record<string, Answer>>({})

  const [draftVersion, setDraftVersion] = useState<number>()

  const [busy, setBusy] = useState(false)

  const [message, setMessage] = useState('')

  const [error, setError] = useState('')

  const [section, setSection] = useState('')

  const [reviewing, setReviewing] = useState(false)

  const [filter, setFilter] = useState<'all' | 'exceptions' | 'gaps'>('all')

  const [confirming, setConfirming] = useState(false)

  const [attested, setAttested] = useState(false)

  const confirmation = useRef<HTMLDialogElement>(null)

  const submitControl = useRef<HTMLButtonElement>(null)

  useEffect(() => {

    if (confirming) confirmation.current?.showModal()

    else { confirmation.current?.close(); submitControl.current?.focus() }

  }, [confirming])

  const [returnContext, setReturnContext] = useState<BranchContext>(initialContext ?? {})

  const [contextVersion, setContextVersion] = useState(initialContextVersion ?? 0)

  useEffect(() => {

    const controller = new AbortController()

    const options = { signal: controller.signal }

    async function open() {

      const item = await v1<RequestRecord>(path, options)

      if (item.id !== requestId || item.subject_id !== returnId || item.subject_type !== 'BRANCH_KRI_RETURN' ||

          item.recipient?.principal_id !== actorId || item.form_template_version !== version) {

        throw Error('The assigned response does not match this return and question revision.')

      }

      const draft = await v1<{ answers: Record<string, Answer>; version: number }>(path + '/draft', options)

      if (controller.signal.aborted) return

      setRequest(item)

      setAnswers(draft.version === 0 ? (priorAnswers ?? {}) : (draft.answers ?? {}))

      setDraftVersion(draft.version)

    }

    void open().catch(failure => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Response unavailable.') })

    return () => controller.abort()

  }, [actorId, path, priorAnswers, requestId, returnId, version])



  async function save(event: FormEvent<HTMLFormElement>) {

    event.preventDefault()

    if (!request || draftVersion === undefined || busy) return

    if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'review') { setReviewing(true); return }

    const intent = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')

    const submitting = intent === 'submit' || intent === 'confirmed'

    const visible = visibleAssessmentFields(request, answers)

    if (submitting && (!reviewing || !contextComplete || branchConsistencyIssues(answers).length || visible.some(field => field.required && !branchAnswerAccounted(answers[field.id])))) return

    if (intent === 'submit') { setAttested(false); setConfirming(true); return }

    if (intent === 'confirmed' && !attested) return

    const current = Object.fromEntries(visible.flatMap(field => answers[field.id] ? [[field.id, answers[field.id]]] : []))

    setBusy(true)

    setError('')

    setMessage('')

    try {

      if (definition?.score_profile) {

        const result = await command<{ version: number }>(`/api/v1/branch-kri/returns/${encodeURIComponent(returnId)}/context`, {

          expected_version: contextVersion, context: returnContext,

        })

        setContextVersion(result.version)

      }

      if (submitting) {

        await command(path + '/submissions', { expected_version: request.version, answers: current, channel: 'INTERNAL' })

        window.location.reload()

      } else {

        const draft = await command<{ version: number }>(path + '/draft', {

          expected_version: draftVersion, answers: current, presentation_mode: 'AUTOMATIC',

        })

        setDraftVersion(draft.version)

        setMessage('Draft saved.')

      }

    } catch (failure) {

      setError(failure instanceof Error ? failure.message : 'Answers could not be saved.')

    } finally {

      setBusy(false)

    }

  }

  if (!request) return <p role={error ? 'alert' : 'status'}>{error || 'Loading assigned questions…'}</p>

  const fields = visibleAssessmentFields(request, answers)

  const supported = fields.every(field => ['integer', 'decimal', 'currency', 'single_select', 'yes_no', 'long_text'].includes(field.type))

  const groups = [...(request.sections ?? []), { id: '', title: 'Observations' }].map(group => ({

    ...group, fields: fields.filter(field => (field.section_id ?? '') === group.id),

  })).filter(group => group.fields.length)

  const active = groups.find(group => group.id === section) ?? groups[0]

  const unanswered = fields.filter(field => field.required && !branchAnswerAccounted(answers[field.id]))

  const consistency = branchConsistencyIssues(answers)

  const observations = definition ? branchObservations(definition, answers, returnContext) : []

  const exceptions = observations.filter(item => item.band === 'Exception')

  const contextComplete = !definition?.score_profile || !!(returnContext.source?.trim() && returnContext.remarks?.trim() &&

    exceptions.every(item => {

      const detail = returnContext.details?.[item.id]

      return detail?.summary?.trim() && detail.impact?.trim() && detail.owner?.trim() && detail.due && detail.action?.trim()

    }))

  const notApplicable = request.fields.filter(field => field.condition && answerPresent(answers[field.condition.field_id]) &&

    !fields.some(visible => visible.id === field.id)).length

  const explicitNA=fields.filter(field=>answers[field.id]?.availability==='NOT_APPLICABLE').length
  const unavailable=fields.filter(field=>answers[field.id]?.availability==='UNAVAILABLE').length
  const accounted = fields.filter(field => branchAnswerAccounted(answers[field.id])).length + notApplicable

  function editField(id: string) {

    setSection(fields.find(field => field.id === id)?.section_id ?? '')

    setReviewing(false)

    requestAnimationFrame(() => document.getElementById(`branch-question-${id}`)?.focus())

  }

  return <form id="branch-assigned-response" className="branch-cycle-form branch-return-layout" onSubmit={event => void save(event)}>

    <section className="risk-panel branch-validation-summary" aria-label="Submission checks">

      <div><strong>{unanswered.length ? `${unanswered.length} submission checks to resolve` : `${accounted} of ${request.fields.length} observations accounted for`}</strong><p>{unanswered.length} unanswered · {notApplicable+explicitNA} N/A · {unavailable} unavailable</p></div>

      <button className="button" type="button" onClick={() => { const first = unanswered[0] || exceptions[0] || fields[0]; if (first) editField(first.id) }}>{unanswered.length ? 'Go to first item' : 'Inspect first exception / gap'}</button>

      <button className="button branch-record-text-action" type="button" onClick={() => setReviewing(true)}>Review whole return</button>

    </section>

    <aside className="risk-panel branch-return-sections">

      <p><strong>{accounted} of {request.fields.length}</strong> accounted for<br/>{exceptions.length} exceptions

        <progress aria-label="Return completion" value={accounted} max={request.fields.length}/></p>

      <nav aria-label="Response sections">

        {groups.map(group => <button type="button" key={group.id} aria-label={group.title} aria-current={!reviewing && active?.id === group.id ? 'step' : undefined}

          onClick={() => { setSection(group.id); setReviewing(false) }}><span>{group.title}</span>

          <small>{group.fields.filter(field => branchAnswerAccounted(answers[field.id])).length}/{group.fields.length}</small></button>)}

        <button type="button" aria-current={reviewing ? 'step' : undefined} onClick={() => setReviewing(true)}>Review &amp; submit</button>

      </nav>

    </aside>

    <div className="rcsa-register">

    {definition?.score_profile && (reviewing || active?.id === groups[0]?.id) && <section className="risk-panel branch-context-panel">

      <div className="branch-source-fields">

      <label className="risk-field">Common inspection / source reference

        <input aria-label="Common inspection / source reference" value={returnContext.source ?? ''} maxLength={1000} disabled={busy} required

          onChange={event => setReturnContext(previous => ({ ...previous, source: event.target.value }))}/></label>

      <label className="risk-field">Region<input value={region || ''} readOnly title="Reporting labels were set when this cycle was assigned."/></label>

      <label className="risk-field">Directorate<input value={directorate || ''} readOnly title="Reporting labels were set when this cycle was assigned."/></label>

      </div>

      <label className="risk-field">CCO / CCM remarks

        <textarea aria-label="CCO / CCM remarks" value={returnContext.remarks ?? ''} maxLength={4000} disabled={busy} required

          placeholder="Summarize branch conditions, material changes and unresolved matters"

          onChange={event => setReturnContext(previous => ({ ...previous, remarks: event.target.value }))}/></label>

      <small>Synthetic staging observations · Policy {definition.score_profile.version}</small>

    </section>}

    {reviewing ? <>

      {!!consistency.length && <section className="risk-panel" role="alert"><h2>Reconcile these answers</h2><ul>{consistency.map(issue => <li key={issue.id}><button className="button" type="button" onClick={() => editField(issue.id)}>{issue.message}</button></li>)}</ul></section>}

      {!!unanswered.length && <section className="risk-panel">

        <h2>Resolve before submission</h2>

        <ul>{unanswered.map(field => <li key={field.id}>

          <button type="button" className="button" onClick={() => editField(field.id)}>{field.label}</button>

        </li>)}</ul>

      </section>}

      <BranchReviewFocus observations={definition ? branchObservations(definition, answers, returnContext) : fields.map(field => ({ ...field, value: answers[field.id] }))}

        notApplicable={notApplicable} onEdit={editField}/>

      {!contextComplete && <p role="status">Complete the common source, review remarks and exception context before submitting.</p>}

    </> : <>

      <header className="branch-editor-section-heading"><h2>{active?.title ?? 'Observations'}</h2><div role="group" aria-label="Section observation filters">

        {(['all', 'exceptions', 'gaps'] as const).map(value => <button key={value} type="button" className={`button${filter === value ? ' primary' : ''}`} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === 'all' ? 'All' : value === 'exceptions' ? 'Exceptions' : 'Gaps'}</button>)}

      </div></header>

      {active?.fields.filter(field => filter === 'all' || (filter === 'exceptions' ? exceptions.some(item => item.id === field.id) : !answerPresent(answers[field.id]))).map(field => <article key={field.id} id={`branch-question-${field.id}`} tabIndex={-1} className={`risk-panel branch-question-card${exceptions.some(item => item.id === field.id) ? ' branch-question-exception' : ''}`}>

        <div className="branch-question-heading"><span>{String(request.fields.findIndex(item => item.id === field.id) + 1).padStart(2, '0')}</span>

          <div><h3>{field.label}</h3><small>{field.type === 'currency' ? 'NGN · monthly value' : field.description?.toLowerCase().includes('quarter') ? 'Quarter to date' : 'Monthly return'}</small></div>

          <span className={`branch-state branch-state-${observations.find(item => item.id === field.id)?.band?.toLowerCase().replaceAll(' ', '-') || 'unknown'}`}>

            {observations.find(item => item.id === field.id)?.band || (answerPresent(answers[field.id]) ? 'Recorded' : 'Unknown')}

          </span>

        </div>

        <div className="branch-answer-row">

          <BranchAnswerInput field={field} answer={answers[field.id] ?? {}} disabled={busy || !supported || !!answers[field.id]?.availability}

            onChange={answer => setAnswers(previous => updateAssessmentAnswer(request, previous, field.id, answer))}/>

          <label className="branch-availability">Availability<select disabled={busy || !(field.allow_unavailable || field.allow_not_applicable)} value={answers[field.id]?.availability || 'reported'}

            aria-label={`${field.label} availability`} title="Availability options are set by the pinned question revision."

            onChange={event => setAnswers(previous => updateAssessmentAnswer(request,previous,field.id,event.target.value==='reported' ? {} : {availability:event.target.value as Answer['availability'],availability_reason:''}))}>

            <option value="reported">Reported</option>

            {field.allow_unavailable && <option value="UNAVAILABLE">Unavailable</option>}

            {field.allow_not_applicable && <option value="NOT_APPLICABLE">Not applicable</option>}

          </select></label>

        </div>

        {answers[field.id]?.availability && <label className="risk-field">Reason for availability<textarea required minLength={10} maxLength={2000} disabled={busy} value={answers[field.id]?.availability_reason || ''} aria-label={`${field.label} · Availability reason`} onChange={event => setAnswers(previous=>({...previous,[field.id]:{...previous[field.id],availability_reason:event.target.value}}))}/></label>}

        {field.description && <details className="branch-question-help"><summary>Question, source and interpretation</summary><p>{field.description}</p><label className="risk-field">Observation source (optional if the common source applies)<input value={returnContext.sources?.[field.id] ?? ''} maxLength={1000} disabled={busy} aria-label={`${field.label} · Observation source`} placeholder="Inspection register / ticket / evidence reference" onChange={event => setReturnContext(previous => ({...previous,sources:{...previous.sources,[field.id]:event.target.value}}))}/></label></details>}

        {exceptions.some(item => item.id === field.id) && <BranchExceptionFields id={field.id} name={field.label}

          value={returnContext.details?.[field.id] ?? {}} disabled={busy}

          onChange={value => setReturnContext(previous => ({ ...previous, details: { ...previous.details, [field.id]: value } }))}/>}

      </article>)}

    </>}

    {error && <p role="alert">{error}</p>}

    {message && <p role="status">{message}</p>}

    {!supported && <p role="status">Some questions in this revision require the V1 response workspace.</p>}

    <div className="branch-editor-footer">

      <a className="button branch-record-text-action" href={href}>Return overview</a>

      {reviewing ? <button ref={submitControl} className="button primary" value="submit" type="submit" disabled={busy || !supported || !!unanswered.length || !!consistency.length || !contextComplete}>Submit for review</button>

        : <button className="button primary" type="button" onClick={() => {

          const next = groups[groups.findIndex(group => group.id === active?.id) + 1]

          if (next) setSection(next.id)

          else setReviewing(true)

        }}>{active?.id === groups.at(-1)?.id ? 'Review return' : 'Next section →'}</button>}

    </div>

    <BranchReturnHistory history={history}/>

    <dialog ref={confirmation} className="branch-library-dialog" aria-labelledby="branch-submit-title" onCancel={event => { event.preventDefault(); if (!busy) setConfirming(false) }}>

      <h2 id="branch-submit-title">Submit this branch return?</h2>

      <p>{exceptions.length} exception observations will be sent for independent review. The submitted revision will be locked.</p>

      <label className="branch-submit-attestation"><input type="checkbox" checked={attested} disabled={busy} onChange={event => setAttested(event.target.checked)}/>I have reviewed the answers, sources and exception actions.</label>

      {error && <p role="alert">{error}</p>}

      <div className="risk-dialog-actions"><button className="button" type="button" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>

        <button className="button primary" type="submit" value="confirmed" disabled={busy || !attested}>{busy ? 'Submitting…' : 'Submit for review'}</button></div>

    </dialog>

    </div>

  </form>

}
