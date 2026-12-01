import { useEffect, useState } from 'react'
import { assessmentDate } from '../programs/ProgramAssessments'
import { assessmentHref, answerPresent, isAssessmentDraft, visibleAssessmentFields } from '../programs/assessmentResponseModel'
import type { AssessmentDraft, AssessmentHistory } from '../programs/assessmentResponseModel'
import { scoped, v1 } from '../programs/v1Client'
import type { AssessmentWorkspace, RequestRecord, V1Context } from '../programs/v1Client'

type Assignment = RequestRecord & { tenant_id: string; legal_entity_id: string }
type Readiness = { requestId: string; answered: number; total: number; missing: string[]; responseId?: string; revision?: number; canReview?: boolean }

export function FormsAssignments({ context, historyMode }: { context: V1Context; historyMode: boolean }) {
  const [items, setItems] = useState<Assignment[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [filter, setFilter] = useState('All assignments')
  const [search, setSearch] = useState('')
  const [histories, setHistories] = useState<Record<string, AssessmentHistory>>({})
  const [names, setNames] = useState<Record<string, string>>({})
  const [programs, setPrograms] = useState<Record<string, string>>({})
  const [expanded, setExpanded] = useState('')
  const [selected, setSelected] = useState<Assignment>()
  const [readiness, setReadiness] = useState<Readiness>()
  const [issue, setIssue] = useState('')
  const [reload, setReload] = useState(0)
  const [limited, setLimited] = useState(false)

  useEffect(() => {
    let active = true
    setListError('')
    setLoading(true)
    void v1<{ items: Assignment[] }>(scoped('/api/v1/evidence/requests?limit=100', context)).then(async result => {
      if (!Array.isArray(result.items)) throw Error('Invalid assignment register.')
      if (active) {
        setLimited(result.items.length >= 100)
        const rows = result.items.filter(item => item.subject_type === 'PROGRAM' && item.form_template_id &&
          item.tenant_id === context.tenant.id && item.legal_entity_id === context.legal_entity.id &&
          (item.recipient?.principal_id === context.actor.id || item.known_facts?.reviewer === context.actor.id || item.created_by === context.actor.id))
        const programNames: Record<string, string> = {}
        const people: Record<string, string> = { [context.actor.id]: context.actor.name }
        await Promise.all([...new Set(rows.map(row => row.subject_id))].map(async id => {
          const path = '/api/v1/programs/' + encodeURIComponent(id)
          const [record, workspace] = await Promise.allSettled([
            v1<{ program: { id: string; name: string } }>(scoped(path, context)),
            v1<AssessmentWorkspace>(scoped(path + '/assessment-workspace', context)),
          ])
          if (record.status === 'fulfilled' && record.value.program.id === id) programNames[id] = record.value.program.name
          if (workspace.status === 'fulfilled') for (const event of workspace.value.activities ?? []) {
            if (event.actor && event.actor_name) people[event.actor] = event.actor_name
          }
        }))
        const entries = await Promise.all(rows.filter(row => row.status === 'SUBMITTED' || row.latest_assessment_submission_id).map(async row => {
          try {
            const history = await v1<AssessmentHistory>(scoped(`/api/v1/programs/${encodeURIComponent(row.subject_id)}/assessment-responses/${encodeURIComponent(row.id)}`, context))
            return [row.id, history] as const
          } catch { return undefined }
        }))
        if (active) {
          setNames(people)
          setPrograms(programNames)
          setHistories(Object.fromEntries(entries.filter(entry => entry !== undefined)))
          setItems(rows)
        }
      }
    }).catch(() => { if (active) setListError('Published assignments could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [context, reload])

  useEffect(() => {
    if (!selected) return
    let active = true
    const requested = selected
    async function load() {
      const request = await v1<Assignment>(scoped(`/api/v1/evidence/requests/${encodeURIComponent(requested.id)}`, context))
      if (request.id !== requested.id || request.subject_type !== 'PROGRAM' || request.subject_id !== requested.subject_id ||
          request.form_template_id !== requested.form_template_id || request.form_template_version !== requested.form_template_version ||
          request.legal_entity_id !== context.legal_entity.id || request.tenant_id !== context.tenant.id ||
          !Array.isArray(request.fields)) throw Error('The assignment or its form revision changed. Refresh the register.')
      const respondent = request.recipient?.principal_id === context.actor.id
      let answers, responseId, revision, canReview
      if (request.status === 'SUBMITTED') {
        const path = `/api/v1/programs/${encodeURIComponent(request.subject_id)}/assessment-responses/${encodeURIComponent(request.id)}`
        const history = await v1<AssessmentHistory>(scoped(path, context))
        const latest = history.revisions[0]
        if (!latest?.can_read) throw Error('This response revision is unavailable to your account.')
        responseId = latest.id
        const detail = await v1<AssessmentHistory>(scoped(`${path}?${new URLSearchParams({ submission_id: responseId })}`, context))
        if (detail.submission?.id !== responseId || !detail.submission.answers) throw Error('This response revision is unavailable to your account.')
        answers = detail.submission.answers
        revision = detail.submission.revision || latest.revision
        canReview = history.can_review && detail.can_review && latest.review_status !== 'REVIEWED'
      } else if (respondent && isAssessmentDraft(request)) {
        const draft = await v1<AssessmentDraft>(scoped(`/api/v1/evidence/requests/${encodeURIComponent(request.id)}/draft`, context))
        answers = draft.answers || {}
      } else {
        throw Error('Readiness becomes available to the reviewer after submission.')
      }
      const fields = visibleAssessmentFields(request, answers)
      const missing = fields.filter(field => field.required && !answerPresent(answers[field.id])).map(field => field.label)
      if (active) setReadiness({ requestId: request.id, responseId, revision, canReview, total: fields.length,
        answered: fields.filter(field => answerPresent(answers[field.id])).length, missing })
    }
    void load().catch(error => { if (active) setIssue(error instanceof Error ? error.message : 'Readiness could not be loaded.') })
    return () => { active = false }
  }, [context, selected])

  const queue = items.map(item => {
    const history = histories[item.id]
    const revision = history?.revisions[0]
    const respondent = item.recipient?.principal_id === context.actor.id
    const pending = item.status === 'SUBMITTED' && !!revision?.can_read && !history?.correction &&
      !['REVIEWED','FOLLOW_UP_REQUIRED'].includes(revision.review_status || '')
    const correcting = !!history?.correction
    const mine = (respondent && (isAssessmentDraft(item) || correcting)) || (pending && history?.can_review === true)
    const person = item.recipient?.display_name || item.recipient?.principal_id || 'Unassigned'
    const reviewer = item.known_facts?.reviewer_name || names[item.known_facts?.reviewer || ''] || 'Name unavailable'
    const state = correcting ? 'Changes requested' : pending ? 'Awaiting review' : revision?.review_status || item.status
    return {item, history, revision, pending, mine, person, reviewer, state, correcting}
  })
  const filters = ['All assignments','My next actions','Awaiting review']
  const matches = (row: typeof queue[number], value: string) => value === filters[0] || (value === filters[1] ? row.mine : row.pending)
  const visible = queue.filter(row => (historyMode ? !!row.history?.revisions.some(rev => rev.can_read) : matches(row, filter)) &&
    [row.item.title,programs[row.item.subject_id],context.legal_entity.name,row.person,row.reviewer,row.state].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  return <section className="surface forms-register-panel" aria-label={historyMode ? 'Response history' : 'Published assignments'}>
    {!historyMode && <nav className="forms-register-actions" aria-label="Assignment responsibility">{filters.map(label =>
      <button type="button" className={label === filter ? 'button primary' : 'button'} aria-pressed={label === filter} key={label}
        onClick={() => setFilter(label)}>{label} {queue.filter(row => matches(row,label)).length}</button>)}</nav>}
    <label>Search named respondents, forms or reviewers<input type="search" value={search} onChange={event => setSearch(event.target.value)}/></label>
    {loading && <p role="status">Loading assignments…</p>}
    {listError && <p role="alert">{listError} <button type="button" className="text-link" onClick={() => setReload(value => value + 1)}>Retry</button></p>}
    {limited && <p>Counts cover the first 100 authorized requests.</p>}
    {!loading && !listError && !visible.length && <p>{!items.length ? 'No named response assignments are available for this account.' : historyMode ? 'No readable response revisions match this view.' : 'No assignments in this view. Choose All assignments or change your search.'}</p>}
    <ul className="forms-register-list">{visible.map(({item,history,revision,pending,mine,person,reviewer,state,correcting}) => <li key={item.id}>
      <div><strong>{item.title}</strong><p>{person} · Form revision {item.form_template_version} · {state.replaceAll('_', ' ')}</p>
        <p>{programs[item.subject_id] || 'Program name unavailable'}</p>
        <p>Reviewer · {reviewer} · Due {assessmentDate(item.deadline) || 'Unavailable'}</p>
        <p>{context.legal_entity.name} · Response cycle {assessmentDate(item.collection_period_start) || 'Unavailable'} – {assessmentDate(item.collection_period_end) || 'Unavailable'}</p>
        {(historyMode || expanded === item.id) && <div>{history?.revisions.some(r => r.can_read) ? history.revisions.filter(r => r.can_read).map(r =>
          <p key={r.id}><a href={assessmentHref(item.subject_id,item.id,r.id)}>Response revision {r.revision}</a> · {r.review_status || 'Submitted'}{r.correction_of ? ' · Correction' : ''}</p>) :
          <p>{item.latest_assessment_submission_id ? 'Response history unavailable.' : 'No readable submitted revisions.'}</p>}</div>}
        {!historyMode && <div className="forms-register-actions">
          {revision?.can_read && <a className="button" href={assessmentHref(item.subject_id,item.id,mine ? undefined : revision.id)}>{correcting && mine ? 'Make requested changes' : pending && mine ? 'Review response' : 'Open submitted response'}</a>}
          <button className="button" aria-expanded={expanded === item.id} onClick={() => setExpanded(expanded === item.id ? '' : item.id)}>History</button></div>}
        {selected?.id === item.id && (issue ? <p role="status">{issue}</p> : readiness?.requestId === item.id ? <div>
          <p>{readiness.answered} of {readiness.total} questions answered{readiness.revision ? ` · Response revision ${readiness.revision}` : ''}</p>
          {readiness.missing.length ? <><strong>Missing required answers</strong><ul>{readiness.missing.map((label, index) => <li key={index}>{label}</li>)}</ul></>
            : <p>All required questions have an answer.</p>}
        </div> : <p role="status">Loading readiness…</p>)}
      </div>
      <div className="forms-register-actions">
        <button className="button" type="button" aria-expanded={selected?.id === item.id} onClick={() => {
          setReadiness(undefined)
          setIssue('')
          setSelected(current => current?.id === item.id ? undefined : item)
        }}>Review readiness</button>
        {selected?.id === item.id && readiness?.responseId && <a className="button primary" href={assessmentHref(item.subject_id, item.id, readiness.canReview ? undefined : readiness.responseId)}>
          {readiness.canReview ? 'Review responses' : 'Open submitted response'}
        </a>}
        {item.recipient?.principal_id === context.actor.id && isAssessmentDraft(item) &&
          <a className="button primary" href={assessmentHref(item.subject_id, item.id)}>Open assessment</a>}
      </div>
    </li>)}</ul>
  </section>
}
