import { ExternalRequestDetails } from './ExternalRequestDetails'
import { useEffect, useState } from 'react'
import { RecordDialog } from '../programs/RecordDialog'
import { SubmittedValue } from '../programs/AssessmentReview'
import { command, scoped, v1 } from '../programs/v1Client'
import type { Answer, Field, V1Context } from '../programs/v1Client'

type ResponseRow = { id: string; tenant_id: string; legal_entity_id: string; distribution_id: string; title: string; form_template_id: string; form_template_version: number; revision: number; state: string }
type Revision = { id: string; revision: number; state: string; achieved_assurance: string; created_at: string; signoff_summary?: {capture_method?:string;recipient_name?:string;recipient_confirmed_at?:string;coordinator_id?:string;offline_return_id?:string} }
type Distribution = { distribution: { id: string; tenant_id: string; legal_entity_id: string }; recipients: {
  type: string; role: string; contact_label?: string; audience_hint?: string
}[] }
type ResponseDetails = { response: ResponseRow; revision: Revision; answers: {field_id:string;label:string;type:string;value:Answer}[] }
type FieldReview = { may_review: boolean; field: Field & { assessment?: { rubric?: { id: string; label: string }[] } }; decision?: {
  outcome_id: string; rationale: string; assessed_at: string; reviewer_id?:string; reviewer_display_name?: string
} }
type Review = { response_id: string; version: number; state: string; fields: FieldReview[] }
type ExternalRequest = { ID: string; Title: string; Status: string; Deadline: string; FormTemplateVersion: number; recipients: string[] }

export function ExternalResponses({ context }: { context: V1Context }) {
  const [requestId, setRequestId]=useState<string>()
  const [requests, setRequests] = useState<ExternalRequest[]>()
  const [requestError, setRequestError] = useState(false)
  const [list, setList] = useState<{ items: ResponseRow[]; error?: string }>()
  const [selected, setSelected] = useState<ResponseRow>()
  const [available, setAvailable] = useState<Revision[]>([])
  const [detail, setDetail] = useState<{ data: ResponseDetails; fields: Field[] }>()
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [pageCursor, setPageCursor] = useState('')
  const [next, setNext] = useState('')

  useEffect(() => {
    let active = true
    async function loadRequests() {
      const external: ExternalRequest[] = []
      let cursor = ''
      do {
        const params = new URLSearchParams({limit: '50'})
        if (cursor) params.set('cursor', cursor)
        const page = await v1<{items: Omit<ExternalRequest,'recipients'>[]; next_cursor?: string}>(scoped('/api/v1/forms/distributions?' + params, context))
        if (!active) return
        const records = await Promise.all(page.items.map(async row => {
          const data = await v1<Distribution>(scoped('/api/v1/forms/distributions/' + encodeURIComponent(row.ID), context))
          if (data.distribution.id !== row.ID || data.distribution.tenant_id !== context.tenant.id || data.distribution.legal_entity_id !== context.legal_entity.id) return
          const recipients = data.recipients.filter(r => r.role === 'TO' && r.type === 'EXTERNAL_AUDIENCE')
          if (recipients.length) return {...row, recipients: recipients.map(r => r.contact_label || r.audience_hint || 'External recipient')}
        }))
        for (const row of records) if (row) external.push(row)
        cursor = page.next_cursor || ''
      } while (active && cursor)
      if (active) {setRequests(external); setRequestError(false)}
    }
    void loadRequests().catch(() => { if (active) setRequestError(true) })
    return () => { active = false }
  }, [context,reload])

  useEffect(() => {
    let active = true
    async function load() {
      const params = new URLSearchParams({ limit: '25' })
      if (pageCursor) params.set('cursor', pageCursor)
      const page = await v1<{ items: ResponseRow[]; next_cursor?: string }>(scoped(`/api/v1/forms/responses?${params}`, context))
      const rows = await Promise.all(page.items.map(async row => {
        try {
          const data = await v1<Distribution>(scoped(`/api/v1/forms/distributions/${encodeURIComponent(row.distribution_id)}`, context))
          if (
            data.distribution.id === row.distribution_id && data.distribution.tenant_id === context.tenant.id &&
            data.distribution.legal_entity_id === context.legal_entity.id &&
            data.recipients.some(recipient => recipient.type === 'EXTERNAL_AUDIENCE' && recipient.role === 'TO')) return {...row, tenant_id: data.distribution.tenant_id, legal_entity_id: data.distribution.legal_entity_id}
        } catch { /* A distribution outside the available scope stays hidden. */ }
      }))
      if (!active) return
      setNext(page.next_cursor || '')
      setList(previous => ({ items: [...(pageCursor ? previous?.items || [] : []), ...rows.filter((row): row is ResponseRow => !!row)] }))
    }
    void load().catch(() => { if (active) setList({ items: [], error: 'External responses could not be loaded.' }) })
    return () => { active = false }
  }, [context, pageCursor, reload])

  useEffect(() => {
    if (!selected) return
    let active = true
    const pin = selected
    async function load() {
      setError('')
      setDetail(undefined)
      const path = `/api/v1/forms/responses/${encodeURIComponent(pin.id)}`
      const [data, history, definition] = await Promise.all([
        v1<ResponseDetails>(scoped(path, context)),
        v1<{ items: Revision[] }>(scoped(`/api/v1/forms/distributions/${encodeURIComponent(pin.distribution_id)}/responses`, context)),
        v1<{ id: string; version: number; fields: Field[] }>(`/api/v1/forms/templates/${encodeURIComponent(pin.form_template_id)}/revisions/${pin.form_template_version}`),
      ])
      if (pin.tenant_id !== context.tenant.id || pin.legal_entity_id !== context.legal_entity.id ||
          data.response.distribution_id !== pin.distribution_id || data.revision.id !== pin.id || data.revision.revision !== pin.revision ||
          data.response.form_template_id !== pin.form_template_id || data.response.form_template_version !== pin.form_template_version ||
          definition.id !== pin.form_template_id || definition.version !== pin.form_template_version) throw Error('The exact response or form revision is unavailable.')
      if (active) {
        setAvailable(history.items)
        setDetail({ data, fields: definition.fields })
      }
    }
    void load().catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'This response revision is unavailable.') })
    return () => { active = false }
  }, [context, selected])

  return <section className="surface forms-register-panel" aria-label="External response history">
    <h2>External assessments</h2>
    <h3>Named external requests</h3>
    {requestError ? <p role="alert">External requests could not be loaded. <button className="text-link" onClick={() => setReload(value => value + 1)}>Retry</button></p> :
      !requests ? <p role="status">Loading external requests…</p> : !requests.length ? <p>No named external requests in this scope.</p> :
      <ul className="forms-register-list">{requests.map(row => <li key={row.ID}><details><summary>{row.Title}</summary>
        <p>Recipient · {row.recipients.join(', ')}</p><p>Form revision {row.FormTemplateVersion} · {row.Status}</p>
        <p>Due {new Date(row.Deadline).toLocaleDateString()}</p><button className='button' type='button' onClick={()=>setRequestId(row.ID)}>Inspect request</button>
      </details></li>)}</ul>}
    {requestId&&<ExternalRequestDetails id={requestId} context={context} close={()=>{setRequestId(undefined);setReload(value=>value+1)}}/>}
    <h3>External response history</h3>
    <p>Inspect submitted responses and earlier revisions for external distributions available to your account.</p>
    {!list && <p role="status">Loading external responses…</p>}
    {list?.error && <p role="alert">{list.error} <button type="button" className="text-link" onClick={() => setReload(value => value + 1)}>Retry</button></p>}
    {list && !list.error && !list.items.length && <p>No external responses were found in the loaded results.</p>}
    <ul className="forms-register-list">{list?.items.map(row => <li key={row.id}>
      <div><strong>{row.title}</strong><p>Form revision {row.form_template_version} · Response revision {row.revision}</p></div>
      <button type="button" className="button" onClick={() => { setAvailable([]); setSelected(row) }}>Inspect response</button>
    </li>)}</ul>
    {next && <button type="button" className="button" onClick={() => setPageCursor(next)}>Load more responses</button>}
    {selected && <RecordDialog title={selected.title} eyebrow="External response" className="external-request-dialog" onClose={() => setSelected(undefined)}>
      {error ? <p role="alert">{error}</p> : detail?.data.revision.id !== selected.id ? <p role="status">Loading exact response revision…</p> : <>
        <label className="program-field">Response revision<select value={selected.id} onChange={event => {
          const revision = available.find(item => item.id === event.target.value)
          if (revision) setSelected({ ...selected, id: revision.id, revision: revision.revision })
        }}>{available.map(revision => <option key={revision.id} value={revision.id}>Revision {revision.revision}</option>)}</select></label>
        <p>Form revision {detail.data.response.form_template_version} · {detail.data.revision.state}</p>
        <p>Access verification · {detail.data.revision.signoff_summary?.capture_method==='OFFLINE_RETURN'?'Recipient declaration · identity requires coordinator verification':detail.data.revision.achieved_assurance.replaceAll('_', ' ').toLowerCase()}</p>
        {detail.data.revision.signoff_summary?.capture_method==="OFFLINE_RETURN"&&<p>Offline return · Recipient {detail.data.revision.signoff_summary.recipient_name} · Coordinator submitted separately · Recipient declaration recorded</p>}
        <ul className="forms-register-list">{detail.data.answers.map(answer =>
          <li key={answer.field_id}><div><strong>{answer.label}</strong><SubmittedValue answer={answer.value}/></div></li>)}</ul>
        <ExternalResponseReview key={selected.id} revisionId={selected.id} context={context}/>
      </>}
    </RecordDialog>}
  </section>
}

function ExternalResponseReview({ revisionId, context }: { revisionId: string; context: V1Context }) {
  const [review, setReview] = useState<Review>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const revisionPath = scoped(`/api/v1/forms/responses/${encodeURIComponent(revisionId)}/assessment`, context)

  async function run(task: () => Promise<Review>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await task()
      if (result.response_id !== revisionId) throw Error('This review belongs to another response revision.')
      setReview(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The independent review could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  return <section aria-label="Independent response review">
    <h3>Independent review</h3>
    <button type="button" className="button" disabled={busy} onClick={() => void run(() => v1<Review>(revisionPath))}>
      {review ? 'Refresh review' : 'Open review'}
    </button>
    {error && <p role="alert">{error}</p>}
    {review && <><p>{review.state==='ASSESSED'?'Review completed':review.state.replaceAll('_', ' ').toLowerCase()} · Review version {review.version}</p>
      {!review.fields.length && <p>This revision has no fields assigned for an independent decision.</p>}
      {review.fields.map(({ field, may_review, decision }) => <section className="program-v215-trace-question" key={field.id}>
        <h4>{field.label}</h4>
        {decision && <p>{field.assessment?.rubric?.find(item => item.id === decision.outcome_id)?.label || decision.outcome_id}
          {' · '}{decision.reviewer_display_name || (decision.reviewer_id===context.actor.id?context.actor.name:'Independent reviewer')} · <time dateTime={decision.assessed_at}>{new Date(decision.assessed_at).toLocaleString()}</time><br/>{decision.rationale}</p>}
        {may_review && !!field.assessment?.rubric?.length && <form key={review.version} onSubmit={event => {
          event.preventDefault()
          const answer = new FormData(event.currentTarget)
          void run(() => command<Review>(revisionPath, { expected_version: review.version, decisions: [{
            field_id: field.id, outcome_id: answer.get('outcome'), rationale: answer.get('rationale'),
          }] }))
        }}>
          <label>Outcome<select name="outcome" defaultValue={decision?.outcome_id || ''} required disabled={busy}>
            <option value="">Choose an outcome</option>
            {field.assessment.rubric.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select></label>
          <label>Decision rationale<textarea name="rationale" required disabled={busy} maxLength={2000}/></label>
          <button type="submit" className="button primary" disabled={busy}>Save review decision</button>
        </form>}
      </section>)}
    </>}
  </section>
}
