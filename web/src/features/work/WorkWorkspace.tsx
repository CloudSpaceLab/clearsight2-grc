import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useWorkspaceTabs } from '../../shared/useWorkspaceTabs'
import { useV1Session } from '../programs/V1Session'
import { v1, V1Error } from '../programs/v1Client'
import type { RequestRecord, V1Context } from '../programs/v1Client'
import { assignedAssessmentHref } from './assignmentLink'
import './WorkWorkspace.css'

const tabs = ['assigned', 'review'] as const
type Lane = typeof tabs[number]
type Item = {
  id: string
  title: string
  state: string
  due_at?: string
  action_target_type?: string
  action_target_id?: string
}
type Page<Row> = {
  items: Row[]
  next_cursor?: string
  scope: { tenant_id: string; legal_entity_id: string; principal_id: string }
}
type Queue = { items: Item[]; next?: string; loading: boolean; error?: string }

const emptyQueue: Queue = { items: [], loading: false }

function failure(error: unknown) {
  return error instanceof V1Error && [401, 403].includes(error.status)
    ? 'Access to this work is restricted.' : 'This work could not be loaded.'
}

function dueDate(value?: string) {
  if (!value || value.startsWith('0001-')) return 'No due date'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'No due date' : 'Due ' + date.toLocaleDateString()
}

async function loadPage(context: V1Context, signal?: AbortSignal, cursor?: string) {
  const query = new URLSearchParams({ limit: '25' })
  if (cursor) query.set('cursor', cursor)
  const page = await v1<Page<Item>>('/api/v1/work/assignments?' + query, { signal })
  verifyScope(page.scope, context)
  return page
}

function verifyScope(scope: Page<unknown>['scope'], context: V1Context) {
  if (scope.tenant_id !== context.tenant.id || scope.legal_entity_id !== context.legal_entity.id ||
      scope.principal_id !== context.actor.id) throw new V1Error(403, 'Work scope changed.')
}

type ReviewItem = { id: string; title: string; version: number; program_id?: string; edition_id?: string; template_code?: string; submission_id?: string; form_version?: number; relationship_id?: string; due_at?: string; status?: string }
const reviewGroups = {
  forms: { title: 'Form approvals', endpoint: '/api/v1/work/form-reviews', action: 'Review form' },
  frameworks: { title: 'Framework adoptions', endpoint: '/api/v1/work/program-reviews/framework-adoptions', action: 'Review adoption' },
  responses: { title: 'Assessment responses', endpoint: '/api/v1/work/program-reviews/assessment-responses', action: 'Review response' },
  vendors: { title: 'Supplier responses', endpoint: '/api/v1/work/vendor-reviews', action: 'Open supplier request' },
  vendorAssessments: { title: 'Vendor due diligence', endpoint: '/api/v1/work/vendor-assessment-reviews', action: 'Review vendor assessment' },
  vendorCoordination: { title: 'Supplier response handoff', endpoint: '/api/v1/work/vendor-coordination', action: 'Open supplier response' },
} as const
type ReviewGroup = keyof typeof reviewGroups

type WorkRow = { id: string; title: string; detail: string; owner: string; due: string; state: string; action: ReactNode }

function WorkTable({ rows, label }: { rows: WorkRow[]; label: string }) {
  return <table className="work-table" aria-label={label}>
    <thead><tr><th scope="col">Work / next step</th><th scope="col">Accountable owner</th>
      <th scope="col">Due</th><th scope="col">State</th><th scope="col">Next action</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}>
      <th scope="row"><strong>{row.title}</strong><small>{row.detail}</small></th>
      <td data-label="Accountable owner">{row.owner}</td>
      <td data-label="Due">{row.due}</td>
      <td data-label="State"><span className="pill">{row.state}</span></td>
      <td data-label="Action">{row.action}</td>
    </tr>)}</tbody>
  </table>
}

function matchesSearch(title: string, id: string, search: string) {
  return (title + ' ' + id).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
}

function reviewHref(group: ReviewGroup, item: ReviewItem) {
  const query = new URLSearchParams({ return_to_work: group === 'vendorCoordination' ? 'assigned' : 'review' })
  if (group === 'forms') {
    query.set('screen', 'assessment')
    query.set('form', item.id)
    query.set('version', String(item.version))
  } else if (group === 'frameworks' && item.program_id && (item.template_code || item.edition_id)) {
    query.set('screen', 'frameworks')
    query.set('adoption_program', item.program_id)
    if (item.template_code) {
      query.set('adoption_template', item.template_code)
      query.set('adoption_step', '3')
    } else if (item.edition_id) query.set('adoption_edition', item.edition_id)
    query.set('adoption_id', item.id)
    query.set('adoption_version', String(item.version))
  } else if (group === 'responses' && item.program_id && item.submission_id) {
    query.set('screen', 'programs')
    query.set('program', item.program_id)
    query.set('tab', 'assessment')
    query.set('request', item.id)
    query.set('submission', item.submission_id)
  } else if (group === 'vendors' && item.relationship_id) {
    query.set('screen', 'vendors')
    query.set('vendor_view', 'requests')
    query.set('vendor', item.relationship_id)
    query.set('vendor_work', item.id)
  } else if ((group === 'vendorAssessments' || group === 'vendorCoordination') && item.relationship_id) {
    query.set('screen', 'vendors')
    query.set('vendor_view', 'assessment')
    query.set('vendor', item.relationship_id)
    query.set('vendor_assessment', item.id)
  } else return
  return '?' + query
}

function ReviewQueue({ context, group, search }: { context: V1Context; group: ReviewGroup; search: string }) {
  const config = reviewGroups[group]
  const [cursor, setCursor] = useState('')
  const [retry, setRetry] = useState(0)
  const [page, setPage] = useState<Page<ReviewItem>>()
  const [error, setError] = useState('')
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setCursor('')
        setRetry(value => value + 1)
      }
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    const query = new URLSearchParams()
    if (cursor) query.set('cursor', cursor)
    setPage(undefined)
    setError('')
    void v1<Page<ReviewItem>>(config.endpoint + '?' + query, { signal: controller.signal }).then(result => {
      verifyScope(result.scope, context)
      if (!controller.signal.aborted) setPage(result)
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof V1Error && [401, 403].includes(cause.status)
        ? 'Access to these reviews is restricted.' : 'These reviews could not be loaded.')
    })
    return () => controller.abort()
  }, [config.endpoint, context, cursor, retry])
  const rows = page?.items.filter(item => matchesSearch(item.title, item.id, search)) ?? []
  return <section className="work-register" aria-label={config.title}>
    <header><h2>{config.title}</h2>{page && <small role="status">{rows.length} matching {rows.length === 1 ? 'item' : 'items'} on this page</small>}</header>
    {!page && !error && <p role="status">Loading reviews…</p>}
    {error && <><p role="alert">{error}</p><button type="button" className="button" onClick={() => { setCursor(''); setRetry(value => value + 1) }}>Reload reviews</button></>}
    {page && !rows.length && <p role="status">{group === 'vendorCoordination'
      ? (search ? 'No supplier handoffs match your search on this page.' : 'No supplier responses need your receipt or forwarding on this page.')
      : search ? 'No reviews match your search on this page.' : cursor || page.next_cursor
      ? 'No items are awaiting your review on this page.' : 'No items are awaiting your review in ' + context.legal_entity.name + '.'}</p>}
    {!!rows.length && <WorkTable label={config.title} rows={rows.map(item => {
      const href = reviewHref(group, item)
      const title = group === 'vendorAssessments' || group === 'vendorCoordination'
        ? ({ ONBOARDING: 'Onboarding assessment', PERIODIC: 'Periodic reassessment', TRIGGERED: 'Triggered reassessment' }[item.title] || item.title)
        : item.title
      return { id: item.id, title, detail: 'Revision ' + item.version + (item.form_version ? ' · Form revision ' + item.form_version : ''),
        owner: context.actor.name, due: dueDate(item.due_at),
        state: group === 'vendorCoordination' ? (item.status === 'RECEIVED' ? 'Ready to forward' : 'Receipt needed') :
          item.status === 'RESPONSE_RECEIVED' ? 'Response received' : item.status === 'UNDER_REVIEW' ? 'Under review' : 'Awaiting review',
        action: href ? <a className="button" href={href}>{config.action}</a> : <small>Review link unavailable</small> }
    })}/>}
    {page?.next_cursor && <button type="button" className="button" onClick={() => setCursor(page.next_cursor!)}>Next page</button>}
    {cursor && <button type="button" className="button" onClick={() => setCursor('')}>First page</button>}
  </section>
}

function Assignments({ context, search }: { context: V1Context; search: string }) {
  const [queue, setQueue] = useState<Queue>({ ...emptyQueue, loading: true })
  const [reload, setReload] = useState(0)
  const [opening, setOpening] = useState<string>()
  const [openError, setOpenError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setQueue({ ...emptyQueue, loading: true })
    void loadPage(context, controller.signal).then(page => {
      if (!controller.signal.aborted) setQueue({ items: page.items, next: page.next_cursor, loading: false })
    }).catch(error => {
      if (!controller.signal.aborted) setQueue({ ...emptyQueue, error: failure(error) })
    })
    return () => controller.abort()
  }, [context, reload])
  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        setOpening(undefined)
        setOpenError('')
        setReload(value => value + 1)
      }
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])

  async function more(cursor: string) {
    setQueue(current => ({ ...current, loading: true, error: undefined }))
    try {
      const page = await loadPage(context, undefined, cursor)
      setQueue(current => ({ items: [...current.items, ...page.items.filter(item => !current.items.some(row => row.id === item.id))], next: page.next_cursor, loading: false }))
    } catch (error) {
      setQueue(current => ({ ...current, loading: false, error: failure(error) }))
    }
  }

  async function open(item: Item) {
    if (!item.action_target_id) return
    setOpening(item.id)
    setOpenError('')
    try {
      const request = await v1<RequestRecord>('/api/v1/evidence/requests/' + encodeURIComponent(item.action_target_id))
      if (request.id !== item.action_target_id || request.recipient?.principal_id !== context.actor.id) {
        throw new V1Error(403, 'Assignment access changed.')
      }
      const href = assignedAssessmentHref(request, Date.now())
      if (!href) {
        setOpenError('This assessment is no longer open or has no response page in Work & Approvals.')
        return
      }
      window.location.assign(href)
    } catch (error) {
      setOpenError(failure(error))
    } finally {
      setOpening(undefined)
    }
  }

  const rows = queue.items.filter(item => matchesSearch(item.title, item.action_target_id || item.id, search))
  return <section className="work-register" aria-label="Accountable work">
    <header><h2>Accountable work</h2>{!queue.loading && !queue.error &&
      <small role="status">{rows.length} matching {rows.length === 1 ? 'item' : 'items'} loaded</small>}</header>
    {queue.loading && <p role="status">Loading assigned work…</p>}
    {queue.error && <p role="alert">{queue.error}</p>}
    {openError && <p role="alert">{openError}</p>}
    {!queue.loading && !queue.error && !queue.items.length && <p role="status">There is no active workflow work assigned to you in {context.legal_entity.name}.</p>}
    {!!queue.items.length && !rows.length && <p role="status">No loaded assignments match your search.</p>}
    {!!rows.length && <WorkTable label="Accountable work" rows={rows.map(item => ({
        id: item.id, title: item.title, detail: item.action_target_type === 'EVIDENCE_REQUEST' ? 'Evidence request' : 'Workflow assignment',
        owner: context.actor.name, due: dueDate(item.due_at), state: item.state,
        action: item.action_target_type === 'EVIDENCE_REQUEST' && item.action_target_id
          ? <button type="button" className="button" disabled={!!opening} onClick={() => void open(item)}>
            {opening === item.id ? 'Opening…' : 'Open assignment'}
          </button>
          : <small>Record link unavailable</small>,
    }))}/>}
    {queue.next && <button type="button" className="button" disabled={queue.loading} onClick={() => void more(queue.next!)}>Load more</button>}
    {queue.error && <button type="button" className="button" onClick={() => setReload(value => value + 1)}>Reload assignments</button>}
  </section>
}

export function WorkWorkspace({ enabled }: { enabled: boolean }) {
  const { context, loading } = useV1Session()
  const [lane, setLane] = useState<Lane>(() => new URLSearchParams(window.location.search).get('work_lane') === 'review' ? 'review' : 'assigned')
  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [workType, setWorkType] = useState<ReviewGroup | ''>('')
  const [workTypeDraft, setWorkTypeDraft] = useState<ReviewGroup | ''>('')
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Work & Approvals — ClearSight'
    return () => { document.title = previousTitle }
  }, [])
  function select(next: Lane) {
    setLane(next)
    const url = new URL(window.location.href)
    url.searchParams.set('work_lane', next)
    window.history.replaceState(null, '', url)
  }
  const keyboard = useWorkspaceTabs(tabs, lane, select)
  return <section className="work-workspace" aria-labelledby="work-heading">
    <header className="work-heading"><div><span className="eyebrow">Work</span><h1 id="work-heading">Work &amp; Approvals</h1>
      <p>Find your next action, check its deadline, and open the source record.</p></div>
      {enabled && context && lane === 'assigned' && <a className="button work-inbox-link" href="?screen=work&work_lane=review">Approval inbox</a>}
    </header>
    {context && <div className="work-context"><div><span>Working as</span><strong>{context.actor.name}</strong></div><span>{context.legal_entity.name}</span></div>}
    <div className="work-lanes" role="tablist" aria-label="Work queues" onKeyDown={keyboard.onKeyDown}>
      {tabs.map((tab, index) => <button key={tab} id={'work-tab-' + tab} ref={keyboard.refAt(index)} type="button" role="tab"
        className="work-lane" aria-selected={lane === tab} aria-controls={'work-panel-' + tab}
        tabIndex={lane === tab ? 0 : -1} onClick={() => select(tab)}>{tab === 'assigned' ? 'Assigned to me' : 'Awaiting my review'}</button>)}
    </div>
    {enabled && context && <form className="work-filters" onSubmit={event => { event.preventDefault(); setSearch(searchDraft.trim()); if (lane === 'review') setWorkType(workTypeDraft) }}>
      {lane === 'review' && <label>Work type<select value={workTypeDraft} onChange={event => setWorkTypeDraft(event.target.value as ReviewGroup | '')}>
        <option value="">All work types</option>
        {Object.entries(reviewGroups).filter(([value]) => value !== 'vendorCoordination').map(([value, group]) => <option key={value} value={value}>{group.title}</option>)}
      </select></label>}
      <label>Search work<input type="search" maxLength={120} value={searchDraft} onChange={event => setSearchDraft(event.target.value)} placeholder="Title or reference"/></label>
      <button type="submit" className="button">Apply filters</button>
      <button type="button" className="button" onClick={() => { setSearchDraft(''); setSearch(''); setWorkTypeDraft(''); setWorkType('') }}>Clear</button>
    </form>}
    {tabs.map(tab => <section key={tab} id={'work-panel-' + tab} className="work-panel" role="tabpanel" tabIndex={0}
      aria-labelledby={'work-tab-' + tab} hidden={tab !== lane}>
      {tab === lane && (!enabled ? <p role="status">Work queues are unavailable.</p>
        : loading ? <p role="status">Checking work access…</p>
        : !context ? <p role="status">Sign in to view your work.</p>
        : tab === 'review' ? (Object.keys(reviewGroups) as ReviewGroup[]).filter(group => group !== 'vendorCoordination' && (!workType || group === workType)).map(group => <ReviewQueue
          key={JSON.stringify([context.tenant.id, context.legal_entity.id, context.actor.id, group])} context={context} group={group} search={search}/>)
        : <div key={JSON.stringify([context.tenant.id, context.legal_entity.id, context.actor.id])}>
          <Assignments context={context} search={search}/>
          <ReviewQueue context={context} group="vendorCoordination" search={search}/>
        </div>)}
    </section>)}
  </section>
}
