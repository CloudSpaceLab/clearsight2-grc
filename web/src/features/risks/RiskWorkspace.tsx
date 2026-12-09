import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Icon } from '../../shared/Icons'
import { scopeLevel, scopePath } from '../../shared/organizationScope'
import type { OrganizationScopeNode } from '../../shared/organizationScope'
import { useV1Session } from '../programs/V1Session'
import { scoped, v1, V1Error } from '../programs/v1Client'
import type { AssessmentWorkspace, V1Context } from '../programs/v1Client'
import { assessmentHref, assessmentReviewFor } from '../programs/assessmentResponseModel'
import type { AssessmentReviewReceipt } from '../programs/assessmentResponseModel'
import { assessmentStatusLabel } from '../programs/reviewStatus'
import { formatMinorUnits, validLossSnapshot, validMetricSnapshot } from '../home/homeOversight'
import type { LossSnapshot } from '../home/homeOversight'
import { LossEvents } from './LossEvents'
import { ControlTestEditor } from './ControlTestEditor'
import { ControlTestRecord } from './ControlTestRecord'
import { RiskContextEditor } from './RiskContextEditor'
import { ControlRelationships } from './ControlRelationships'
import { RcsaWorkspace } from './RcsaWorkspace'
import { RcsaCycleEditor } from './RcsaCycleEditor'
import { RiskIndicators } from './RiskIndicators'
import { BranchCycleEditor } from './BranchCycleEditor'
import { createRisk, linkRiskControl, listRisks, readControl, readControlCandidates, readRisk, residualPosition } from './riskApi'
import type { LinkedControl, Risk, RiskFields, RiskRecord } from './riskApi'
import './riskWorkspace.css'

const fields: Array<[keyof RiskFields, string]> = [
  ['name', 'Risk name'], ['code', 'Risk code'], ['category', 'Category'],
  ['statement', 'Risk statement'], ['cause', 'Cause'], ['event', 'Event'], ['impact', 'Impact'],
]
const message = (failure: unknown) => failure instanceof Error ? failure.message : 'The request could not be completed.'
const statusLabel = (status: string) => status.replaceAll('_', ' ').toLowerCase()

function riskHref(scope: string, risk?: string, control?: string) {
  const params = new URLSearchParams({ screen: 'risks', scope })
  const current = new URLSearchParams(window.location.search)
  for (const key of ['period', 'period_end']) {
    const value = current.get(key)
    if (value) params.set(key, value)
  }
  if (risk) params.set('risk', risk)
  if (control) params.set('control', control)
  return `?${params}`
}

export function RiskWorkspace({ scope, requestedScope, riskId, controlId, lossSnapshot }: {
  scope?: OrganizationScopeNode; requestedScope: string; riskId: string; controlId: string; lossSnapshot: string
}) {
  const { context, loading } = useV1Session()
  const [editing, setEditing] = useState(false)
  const [creatingCycle, setCreatingCycle] = useState(false)
  const [branchAuthority, setBranchAuthority] = useState<{ key: string; allowed: boolean; message?: string }>()
  const createCycleButton = useRef<HTMLButtonElement>(null)
  const [losses, setLosses] = useState<LossSnapshot>()
  const url = new URLSearchParams(window.location.search)
  const [days, setDays] = useState(() => {
    const value = Number(url.get('period'))
    return [30, 90, 365].includes(value) ? value : 90
  })
  const endDate = url.get('period_end') ?? ''
  const addRisk = useRef<HTMLButtonElement>(null)
  const nodes = context?.scope_hierarchy?.organization_scopes ?? []
  const path = scopePath(nodes, scope?.id ?? '').map(area => area.name).join(' / ')
  const overview = new URLSearchParams({ screen: 'risks' })
  if (scope) overview.set('scope', scope.id)
  if (url.has('period') || lossSnapshot) overview.set('period', String(days))
  if (endDate) overview.set('period_end', endDate)
  const events = new URLSearchParams(overview)
  const rcsa = url.get('view') === 'rcsa' && !riskId && !lossSnapshot
  const rcsaCycle = rcsa ? url.get('cycle') || '' : ''
  const rcsaRoute = new URLSearchParams(overview)
  rcsaRoute.set('view', 'rcsa')
  const indicators = url.get('view') === 'indicators' && !riskId && !lossSnapshot
  const library = indicators && url.get('kri') === 'library'
  const indicator = indicators && !library ? url.get('indicator') || '' : ''
  const branchReturns = indicators && !library && !indicator && url.get('kri') !== 'continuous'
  const branchReturnId = branchReturns ? url.get('branch_return') || '' : ''
  const [rehearsalPeople,setRehearsalPeople]=useState<{id:string;name:string}[]>([])
  useEffect(()=>{
    if(!context)return
    const controller=new AbortController()
    void v1<{items:{principal_id:string;display_name:string}[];has_more?:boolean}>('/api/v1/forms/recipient-candidates?limit=50',{signal:controller.signal}).then(page=>{
      if(!controller.signal.aborted)setRehearsalPeople(page.items.map(item=>({id:item.principal_id,name:item.display_name})))
    }).catch(()=>{if(!controller.signal.aborted)setRehearsalPeople([])})
    return()=>controller.abort()
  },[context?.actor.id,context?.legal_entity.id])
  const canRehearseBranchCycle = !!context && !!scope && scopeLevel(scope)==='branch'
  const actorId = context?.actor.id
  const entityId = context?.legal_entity.id
  const authorityKey = (branchReturns || library) && !branchReturnId && canRehearseBranchCycle && actorId && entityId
    ? JSON.stringify([context?.tenant.id, entityId, actorId, scope.id]) : ''
  const currentAuthority = authorityKey && branchAuthority?.key === authorityKey ? branchAuthority : undefined
  useEffect(() => {
    if (!authorityKey || !actorId || !entityId) return
    const controller = new AbortController()
    type Principal = { id: string; display_name?: string }
    void v1<{ principal?: Principal; candidate_principals?: Principal[] }>('/api/v1/authority/resolve', {
      method: 'POST', signal: controller.signal, body: JSON.stringify({
        object_type: 'LEGAL_ENTITY', object_id: entityId, responsibility: 'ACCOUNTABLE_OWNER', materiality: 3,
        decision_type: 'branch-kri.cycle.create',
      }),
    }).then(result => {
      if (controller.signal.aborted) return
      const allowed = result.principal?.id === actorId || !!result.candidate_principals?.some(candidate => candidate.id === actorId)
      const name = result.principal?.display_name
      setBranchAuthority({ key: authorityKey, allowed, message: allowed ? undefined :
        name ? `The current cycle creation route is assigned to ${name}.` : 'Your account is not authorized to create reporting cycles.' })
    }).catch(error => {
      if (controller.signal.aborted) return
      setBranchAuthority({ key: authorityKey, allowed: false, message: error instanceof V1Error && error.status === 422
        ? 'No eligible cycle creator is configured for this organization.' : 'Cycle creation authority could not be verified.' })
    })
    return () => controller.abort()
  }, [authorityKey, actorId, entityId])
  const branchCycleStatus = authorityKey
    ? currentAuthority?.message || (currentAuthority?.allowed
      ? 'Choose a published definition and assign the reporting branch.' : 'Checking who can create a reporting cycle…')
    : 'Reporting cycle creation is currently unavailable.'
  const indicatorsRoute = new URLSearchParams({ screen: 'risks', view: 'indicators' })
  if (requestedScope) indicatorsRoute.set('scope', requestedScope)
  const indicatorsHref = `?${indicatorsRoute}`
  let eventsHref: string | undefined
  if (losses?.source_id && losses.definition_revision) {
    events.set('event_snapshot', losses.source_id)
    events.set('event_revision', losses.definition_revision)
    events.set('period', String(days))
    events.set('period_end', losses.period_end.slice(0, 10))
    eventsHref = `?${events}`
  }
  function changePeriod(value: number) {
    const next = new URL(window.location.href)
    next.searchParams.set('period', String(value))
    window.history.replaceState(window.history.state, '', next)
    setLosses(undefined)
    setDays(value)
  }

  if (branchReturns && url.get('kri') === 'cycle' && currentAuthority?.allowed && scope) {
    return <BranchCycleEditor key={scope.id} branchId={scope.id} branch={scope.name} people={rehearsalPeople} href={indicatorsHref}/>
  }

  return <section className={`risk-workspace${riskId ? '' : ' risk-overview'}${indicators ? ' kri-workspace' : ''}${rcsa && !rcsaCycle ? ' rcsa-overview' : ''}`}>
    {!branchReturnId && !rcsaCycle && !indicator && !controlId && url.get('kri') !== 'insights' && !(riskId && url.get('edit') === 'context') && <header className="risk-heading">
      <div>{!riskId && <span className="risk-eyebrow">{library ? 'KRI configuration' : indicators && !branchReturns ? 'KRI / KCI' : rcsa ? 'RCSA' : lossSnapshot ? 'Risk & losses' : 'Operational risk'}</span>}
        <h1>{url.get('kri') === 'insights' ? 'Branch insights' : branchReturns ? 'Branch KRI returns' : library ? 'Branch KRI question library' : indicators ? 'Key indicators' : lossSnapshot ? 'Operational loss register' : rcsa ? 'Risk & control self-assessments' : riskId ? 'Risk & Losses' : 'Risk & losses'}</h1>
        <p>{branchReturns ? 'Collect branch returns, review exceptions and track follow-up.' : library ? 'Source-linked definitions, conditional questions and exception rules.' : indicators ? 'Monitor thresholds, trends and missing readings.' : rcsa ? 'First-line assessments, independent challenge and approved risk ratings.' : riskId || lossSnapshot ? path : 'Risk ratings, control effectiveness and recorded losses.'}</p></div>
      {indicators && !branchReturns && !library && <div className="risk-heading-actions"><a className="button" href={indicatorsHref}>Monthly branch returns</a><button className="button primary" disabled title="Define and independently approve monitoring checks in the Program workflow"><Icon name="plus"/>Add indicator</button><button className="button" disabled><Icon name="form"/>Copilot</button></div>}
      {library && (currentAuthority?.allowed ? <a className="button primary" href={`${indicatorsHref}&kri=cycle`}>Create reporting cycle</a> : <button className="button primary" disabled title={branchCycleStatus}>Create reporting cycle</button>)}
      {branchReturns && url.get('kri') !== 'insights' && !branchReturnId && context && (!requestedScope || scope) && (currentAuthority?.allowed
        ? <a className="button primary" href={`${indicatorsHref}&kri=cycle`}><Icon name="plus"/>New reporting cycle</a>
        : <button type="button" className="button primary" disabled aria-describedby="branch-cycle-status"><Icon name="plus"/>New reporting cycle</button>)}
      {rcsa && <button ref={createCycleButton} className="button primary" type="button" disabled={!scope || !context} aria-haspopup="dialog" onClick={() => setCreatingCycle(true)}><Icon name="plus"/>Create cycle</button>}
      {lossSnapshot && <a className="button" href={`?${overview}`}>Back to Overview</a>}
      {!riskId && !lossSnapshot && !rcsa && !indicators && <div className="risk-heading-actions">
        <button type="button" className="risk-insights-button" disabled><Icon name="chart"/>Risk insights</button>
        <button type="button" className="button" disabled>Record loss</button>
        <button ref={addRisk} type="button" className="button primary" disabled={!scope} aria-haspopup="dialog" onClick={() => setEditing(true)}><Icon name="plus"/>Add risk</button>
        <button type="button" className="button" disabled><Icon name="form"/>Copilot</button>
      </div>}
      {scope && riskId && !controlId && <a className="button" href={riskHref(scope.id)}><Icon name="next"/>Back to risks</a>}
    </header>}
    {rcsa && !rcsaCycle && creatingCycle && scope && context && <RcsaCycleEditor key={scope.id} scope={scope.id}
      owner={context.actor.name} href={`?${rcsaRoute}`} onClose={() => { setCreatingCycle(false); requestAnimationFrame(() => createCycleButton.current?.focus()) }}/>}
    {!riskId && !rcsaCycle && !indicators && <nav className="risk-navigation" aria-label="Risk & Losses">
      <a href={`?${overview}`} aria-current={lossSnapshot || rcsa ? undefined : 'page'}>Overview</a>
      <a href={`?${rcsaRoute}`} aria-current={rcsa ? 'page' : undefined}>RCSA</a><a href={indicatorsHref}>Key indicators</a>
      {lossSnapshot ? <span aria-current="page">Loss events</span> : eventsHref ? <a href={eventsHref}>Loss events</a> : <span aria-disabled="true">Loss events</span>}
      <span aria-disabled="true">Controls</span>
    </nav>}
    {!context ? <p role="status">{loading ? 'Checking sign-in status…' : 'Sign in to open the risk register.'}</p>
      : rcsa && !requestedScope ? <RcsaWorkspace scope={scope?.id} nodes={nodes} area={path} cycleId={rcsaCycle} selectedRiskId={url.get('cycle_risk') || ''} href={`?${rcsaRoute}`}/>
      : indicators && (!requestedScope || scope) ? <RiskIndicators key={`${scope?.id ?? ''}:${indicator}:${library}:${branchReturns}:${branchReturnId}`} scope={scope?.id} area={path} href={indicatorsHref} check={indicator} library={library} branchReturns={branchReturns} returnId={branchReturnId} branchCycleStatus={branchCycleStatus}/>
      : !scope ? <p role="status">{requestedScope ? 'This organization area is unavailable to your account.' : 'Choose a branch, department or unit from the scope selector.'}
        {rcsaCycle && <>{' '}<a href={`?${new URLSearchParams({ screen: 'risks', view: 'rcsa', cycle: rcsaCycle })}`}>Open assigned cycle</a></>}</p>
      : lossSnapshot ? <LossEvents scopeId={scope.id} path={path} snapshotId={lossSnapshot} revision={url.get('event_revision') ?? ''} days={days}/>
      : rcsa ? <RcsaWorkspace scope={scope.id} nodes={nodes} area={path} cycleId={rcsaCycle} selectedRiskId={url.get('cycle_risk') || ''} href={`?${rcsaRoute}`}/>
      : riskId ? <RiskDetails key={riskId} scopeId={scope.id} riskId={riskId} controlId={controlId} actorId={context.actor.id} nodes={nodes}/>
      : <RiskRegister key={scope.id} scopeId={scope.id} owner={context.actor.name} path={path} nodes={nodes} editing={editing}
        onCloseEditor={() => { setEditing(false); addRisk.current?.focus() }}
        lossSummary={<ScopedLosses scopeId={scope.id} path={path} losses={losses} onLosses={setLosses}
          days={days} onPeriodChange={changePeriod} endDate={endDate} eventsHref={eventsHref}/>} losses={losses}/>}
  </section>
}

function ScopedLosses({ scopeId, path, losses, onLosses, days, endDate, onPeriodChange, eventsHref }: {
  scopeId: string; path: string; losses?: LossSnapshot; onLosses: (snapshot: LossSnapshot | undefined) => void
  days: number; endDate: string; onPeriodChange: (days: number) => void; eventsHref?: string
}) {
  const { context } = useV1Session()
  const entityId = context?.legal_entity.id ?? ''
  const [periodEnd, setPeriodEnd] = useState('')
  useEffect(() => {
    if (!entityId) return
    const controller = new AbortController()
    void v1<unknown>('/api/v1/metrics/home', { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted && validMetricSnapshot(value, entityId)) {
        const availableEnd = value.reporting_period?.end_date ?? ''
        setPeriodEnd(/^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate <= availableEnd ? endDate : availableEnd)
      }
    }).catch(() => {})
    return () => controller.abort()
  }, [entityId, endDate])
  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(periodEnd)) return
    const controller = new AbortController()
    const end = Date.parse(`${periodEnd}T00:00:00Z`)
    if (!Number.isFinite(end)) return
    const start = new Date(end - (days - 1) * 86400000).toISOString().slice(0, 10)
    const params = new URLSearchParams({ start_date: start, end_date: periodEnd, organization_scope_id: scopeId })
    void v1<unknown>(`/api/v1/metrics/losses/period?${params}`, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted && validLossSnapshot(value, scopeId, 'ORGANIZATION_SCOPE')) onLosses(value)
    }).catch(() => {})
    return () => controller.abort()
  }, [days, periodEnd, scopeId, onLosses])

  const amount = (field: 'gross' | 'recovery' | 'net') => losses?.currencies.map(currency => formatMinorUnits(currency[field].minor_units, currency.currency)).join(' · ') || (losses?.event_count === 0 ? 'No events' : 'Unavailable')
  const metrics = [['Gross loss', amount('gross'), 'Before recoveries'], ['Recovered', amount('recovery'), 'Verified recoveries'],
    ['Net loss', amount('net'), 'Gross loss − recovered'], ['Loss events', losses?.event_count ?? 'Unavailable', 'Recorded ledger events']]
  return <section className="risk-panel risk-loss-summary" aria-labelledby="scope-losses">
    <header className="risk-panel-heading">
      <div><span className="risk-eyebrow">Recorded operational losses</span><h2 id="scope-losses">Losses in this scope</h2><p>{path}{losses && ` · ${losses.period_start.slice(0, 10)}–${losses.period_end.slice(0, 10)}`}</p></div>
      <div className="risk-loss-actions"><label>Loss period <select aria-label="Loss summary period" value={days} disabled={!periodEnd} onChange={event => onPeriodChange(Number(event.target.value))}>
        {[30, 90, 365].map(value => <option value={value} key={value}>Last {value} days</option>)}
      </select></label>{eventsHref
        ? <a className="risk-insights-button" href={eventsHref}>View events <Icon name="arrow"/></a>
        : <button className="risk-insights-button" type="button" disabled>View events <Icon name="arrow"/></button>}</div>
    </header>
    <dl className="risk-loss-metrics">{metrics.map(([label, value, detail]) => <div key={label}><dt>{label}</dt><dd>{value}</dd><small>{detail}</small></div>)}</dl>
    <footer>{losses ? 'Amounts are reported by currency for the selected period.' : 'Reviewed loss totals are unavailable for this scope and period.'}</footer>
  </section>
}

function LossBreakdown({ scopeId, nodes, snapshot }: { scopeId: string; nodes: OrganizationScopeNode[]; snapshot?: LossSnapshot }) {
  const scope = nodes.find(node => node.id === scopeId)
  const childLevel = scope && ({ branch: 'department', department: 'unit', unit: undefined } as const)[scopeLevel(scope) ?? 'unit']
  const children = nodes.filter(node => node.parent_id === scopeId && scopeLevel(node) === childLevel && node.filterable)
  const childKey = JSON.stringify(children.map(node => node.id))
  const [result, setResult] = useState<{ key: string; amounts: Map<string, LossSnapshot> }>()
  const key = JSON.stringify([childKey, snapshot?.period_start, snapshot?.period_end])
  useEffect(() => {
    const ids: string[] = JSON.parse(childKey)
    if (!snapshot || !ids.length || ids.length > 12) return
    const controller = new AbortController()
    void Promise.allSettled(ids.map(async id => {
      const params = new URLSearchParams({ start_date: snapshot.period_start.slice(0, 10), end_date: snapshot.period_end.slice(0, 10), organization_scope_id: id })
      const value = await v1<unknown>(`/api/v1/metrics/losses/period?${params}`, { signal: controller.signal })
      if (!validLossSnapshot(value, id, 'ORGANIZATION_SCOPE')) throw Error('Loss totals unavailable')
      return [id, value] as const
    })).then(values => {
      if (!controller.signal.aborted) setResult({ key, amounts: new Map(values.flatMap(value => value.status === 'fulfilled' ? [value.value] : [])) })
    })
    return () => controller.abort()
  }, [childKey, key, snapshot])
  return <section className="risk-panel risk-breakdown">
    <header><h2>{childLevel ? `Losses by ${childLevel}` : 'Linked loss events'}</h2>
      <p>{childLevel ? 'Net loss for the selected scope and occurrence period.' : 'Recorded losses for the selected unit and period.'}</p></header>
    {childLevel && children.length > 0 && children.length <= 12 ? <ul className="risk-records">{children.map(node => {
      const amount = result?.key === key ? result.amounts.get(node.id) : undefined
      const net = amount?.currencies.map(item => formatMinorUnits(item.net.minor_units, item.currency)).join(' · ')
      return <li key={node.id}><a href={riskHref(node.id)}>{node.name}</a>
        <span>{net || (amount?.event_count === 0 ? 'No ledger events' : 'Unavailable')}</span></li>
    })}</ul> : <p className="risk-breakdown-empty">{childLevel ? 'No location breakdown is available.' : snapshot?.event_count === 0 ? 'No loss events were recorded in this period.' : 'Individual loss records are unavailable in this view.'}</p>}
    {childLevel && children.length > 0 && children.length <= 12 && <footer>Select a location to narrow the shared scope.</footer>}
  </section>
}

function RiskRegister({ scopeId, owner, path, nodes, editing, onCloseEditor, lossSummary, losses }: {
  scopeId: string; owner: string; path: string; nodes: OrganizationScopeNode[]; editing: boolean
  onCloseEditor: () => void; lossSummary: React.ReactNode; losses?: LossSnapshot
}) {
  const [search, setSearch] = useState('')
  const [cursor, setCursor] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [page, setPage] = useState<Awaited<ReturnType<typeof listRisks>>>()
  const [selectedCell, setSelectedCell] = useState('')
  const [error, setError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  const editor = useRef<HTMLDialogElement>(null)
  const registerHeading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (window.location.hash !== '#risk-register') return
    registerHeading.current?.focus({ preventScroll: true })
    registerHeading.current?.scrollIntoView({ block: 'start' })
  }, [scopeId])
  useEffect(() => {
    if (editing && !editor.current?.open) editor.current?.showModal()
  }, [editing])

  function closeEditor() {
    editor.current?.close()
    setSaveError('')
    onCloseEditor()
  }

  useEffect(() => {
    const controller = new AbortController()
    void listRisks(scopeId, search.trim(), cursor, controller.signal).then(setPage, failure => {
      if (!controller.signal.aborted) setError(message(failure))
    })
    return () => controller.abort()
  }, [scopeId, search, cursor])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const input = Object.fromEntries(fields.map(([key]) => [key, String(values.get(key) ?? '').trim()])) as RiskFields
    if (!input.name || !input.code || !input.statement || !input.impact) {
      setSaveError('Enter the risk name, code, statement and impact.')
      return
    }
    setBusy(true)
    setSaveError('')
    try {
      const result = await createRisk(input, scopeId)
      window.location.assign(riskHref(scopeId, result.id))
    } catch (failure) {
      setSaveError(message(failure))
      setBusy(false)
    }
  }

  const complete = !!page && !search.trim() && !cursor && !page.next_cursor
  const ratings = complete ? page.items.map(row => residualPosition(row.latest_assessment)).filter(value => value !== undefined) : []
  const appetiteKnown = complete && page.items.every(row => {
    const position = row.latest_assessment?.appetite_position
    return position === 'WITHIN' || position === 'APPROACHING' || position === 'BREACHED'
  })
  const rows = page?.items.filter(row => {
    if (!selectedCell) return true
    const position = residualPosition(row.latest_assessment)
    return position && `${position.likelihood}-${position.impact}` === selectedCell
  })
  return <>
    {lossSummary}
    <div className="risk-snapshot" aria-label="Current risk snapshot">
      <span>Registered risks <strong>{complete ? page.items.length : 'Unavailable'}</strong></span>
      <span>Above appetite <strong>{appetiteKnown ? page.items.filter(row => row.latest_assessment?.appetite_position === 'BREACHED').length : 'Unavailable'}</strong></span>
      <span>Controls needing attention <strong>Unavailable</strong></span>
      <span>RCSA cycles <strong>Unavailable</strong></span>
      <small>Current snapshot · independent of the loss period</small>
    </div>
    <div className="risk-overview-grid">
      <LossBreakdown scopeId={scopeId} nodes={nodes} snapshot={losses}/>
      <section className="risk-panel risk-matrix-panel">
        <header className="risk-panel-heading"><div><h2>Residual risk distribution</h2><p>Select a rated cell to filter the register.</p></div>
          <button className="risk-insights-button" type="button" disabled={!selectedCell} onClick={() => setSelectedCell('')}>Clear matrix filter</button></header>
        <div className="risk-matrix-layout">
          <span className="risk-matrix-side">Likelihood · low → high</span>
          <div className="risk-matrix">
            {[5, 4, 3, 2, 1].flatMap(likelihood => [1, 2, 3, 4, 5].map(impact => {
              const id = `${likelihood}-${impact}`
              const count = ratings.filter(rating => rating.likelihood === likelihood && rating.impact === impact).length
              const score = likelihood * impact
              return <button key={id} type="button" className="risk-matrix-cell" data-level={score > 9 ? 'high' : score > 4 ? 'mid' : 'low'}
                aria-label={`Likelihood ${likelihood}, impact ${impact}${ratings.length ? `, ${count} rated risks` : ''}`}
                aria-pressed={selectedCell === id} disabled={!count}
                onClick={() => setSelectedCell(id)}>{count > 0 && <strong>{count}</strong>}<small>{score}</small></button>
            }))}
            {[1, 2, 3, 4, 5].map(value => <small key={value} className="risk-matrix-tick">{value}</small>)}
            <span className="risk-matrix-bottom">Impact · low → high</span>
          </div>
        </div>
        <footer>{complete ? `${ratings.length} of ${page.items.length} scoped risks have a current rating on this scale.` : 'Load the complete scoped register to filter by rating.'}</footer>
      </section>
    </div>
    <section className="risk-register">
    <header className="risk-panel-heading"><h2 id="risk-register" ref={registerHeading} tabIndex={-1}>Risk register{complete && <small>{page.items.length}</small>}</h2><p>{path}</p></header>
    {editing && <dialog ref={editor} className="risk-panel risk-editor" aria-labelledby="risk-editor-title" onCancel={event => { event.preventDefault(); if (!busy) closeEditor() }}>
      <form onSubmit={save}>
      <h3 id="risk-editor-title">Add risk</h3><p>Owner when saved: {owner}</p>
      {fields.map(([key, label], index) => <label key={key} className="risk-field">{label}
        {index >= 3 ? <textarea name={key} rows={2} required={key === 'statement' || key === 'impact'}/> : <input name={key} required={key !== 'category'}/>}
      </label>)}
      {saveError && <p role="alert">{saveError}</p>}
      <div className="risk-dialog-actions"><button type="button" className="button" disabled={busy} onClick={closeEditor}>Cancel</button>
      <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save risk'}</button></div>
    </form></dialog>}
    <label className="risk-field">Find a risk<input type="search" placeholder="Search risk title, code or category" value={search} onChange={event => {
      setPage(undefined); setError(''); setHistory([]); setCursor(''); setSelectedCell(''); setSearch(event.target.value)
    }}/></label>
    {error ? <p role="alert">{error}</p> : !page ? <p role="status">Loading risks…</p>
      : !rows?.length ? <p>No risks were returned for this scope and search.</p>
      : <div className="risk-panel risk-register-rows"><table className="risk-register-table">
        <thead><tr>{['Risk', 'Location / owner', 'Inherent', 'Residual', 'Appetite', 'Treatment'].map(label => <th key={label} scope="col">{label}</th>)}<th scope="col" aria-label="Open record"/></tr></thead>
        <tbody>{rows.map(({ risk, latest_assessment }) => <tr key={risk.id}>
          <td><strong>{risk.name}</strong><small>{risk.code}{risk.category && ` · ${risk.category}`}</small></td>
          <td data-label="Location / owner">{scopePath(nodes, risk.organization_scope_id ?? '').at(-1)?.name || 'Area unavailable'}<small>Owner on risk record</small></td>
          <td data-label="Inherent">Unavailable</td><td data-label="Residual">{(() => { const rating = residualPosition(latest_assessment); return rating ? rating.likelihood * rating.impact : 'Unavailable' })()}</td>
          <td data-label="Appetite">{latest_assessment?.appetite_position && latest_assessment.appetite_position !== 'UNKNOWN' ? statusLabel(latest_assessment.appetite_position) : 'Unavailable'}</td>
          <td data-label="Treatment"><span className="risk-status">{statusLabel(risk.status)}</span></td>
          <td><a className="button" aria-label={`Open ${risk.name}`} href={riskHref(scopeId, risk.id)}>Open</a></td>
        </tr>)}</tbody>
      </table></div>}
    <div className="risk-actions">
      {history.length > 0 && <button type="button" className="button" onClick={() => {
        setPage(undefined); setError(''); setCursor(history.at(-1) ?? ''); setHistory(history.slice(0, -1))
      }}>Previous</button>}
      {page?.next_cursor && <button type="button" className="button" onClick={() => {
        setHistory([...history, cursor]); setCursor(page.next_cursor ?? ''); setPage(undefined); setError('')
      }}>Next</button>}
    </div>
  </section>
  </>
}

function RiskDetails({ scopeId, riskId, controlId, actorId, nodes }: {
  scopeId: string; riskId: string; controlId: string; actorId: string; nodes: OrganizationScopeNode[]
}) {
  const { context } = useV1Session()
  const [result, setResult] = useState<RiskRecord>()
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void readRisk(riskId, controller.signal).then(setResult, failure => {
      if (!controller.signal.aborted) setError(message(failure))
    })
    return () => controller.abort()
  }, [riskId, revision])

  if (error) return <p role="alert">{error}</p>
  if (!result) return <p role="status">Loading risk…</p>
  const risk = result.risk
  if (risk.id !== riskId || !scopePath(nodes, risk.organization_scope_id ?? '').some(node => node.id === scopeId)) {
    return <p role="alert">This risk is unavailable in the selected scope.</p>
  }
  const links = result.control_details ?? []
  if (controlId) {
    const linked = links.find(item => item.implementation_id === controlId)
    return linked ? <ControlDetails scopeId={scopeId} risk={risk} linked={linked}/> : <p role="alert">This control is unavailable for the selected risk.</p>
  }
  const riskPath = scopePath(nodes, risk.organization_scope_id ?? '').map(node => node.name).join(' / ')
  const backHref = riskHref(scopeId, risk.id)
  const canEdit = risk.owner_principal_id === actorId
  if (new URLSearchParams(window.location.search).get('edit') === 'context') return canEdit ?
    <RiskContextEditor record={result} scopePath={riskPath} owner={result.owner_display_name || context?.actor.name || 'Accountable owner'} backHref={backHref}/> :
    <p role="status">Risk editing is unavailable to this account. <a href={backHref}>Back to risk</a></p>
  return <div className="risk-detail-layout">
    <article className="risk-panel">
      <header className="risk-panel-heading"><div><p>{risk.code} · {riskPath}</p><h2>{risk.name}</h2></div>
        <span className="risk-status">{statusLabel(risk.status)}</span>
        {canEdit && <a className="button" href={backHref + '&edit=context'}>Edit risk context</a>}
      </header>
      <h3>Risk statement</h3><p>{risk.statement}</p>
      <div className="risk-causal-chain">
        <div><small>Cause</small><strong>{risk.cause || 'Unrecorded'}</strong></div>
        <div><small>Event</small><strong>{risk.event || 'Unrecorded'}</strong></div>
        <div><small>Consequence</small><strong>{risk.impact}</strong></div>
      </div>
      <dl className="risk-facts">
        <dt>Owner</dt><dd>{result.owner_display_name || (risk.owner_principal_id === actorId ? 'You' : 'Unavailable')}</dd>
        <dt>Revision</dt><dd>{risk.version}</dd>
      </dl>
    </article>
    <section className="risk-panel">
      <h2>Linked controls</h2>
      {!links.length && <p>No linked control details were returned.</p>}
      {!result.control_details_complete && <p>Some linked control details are unavailable.</p>}
      <ul className="risk-records">{links.map(link => <li key={link.link.id}>
        <a href={riskHref(scopeId, risk.id, link.implementation_id)}><strong>{link.implementation_name}</strong><small>{link.definition.code} · {link.program_name}</small></a>
      </li>)}</ul>
      {risk.owner_principal_id === actorId && <ControlPicker risk={risk} links={links} onLinked={() => setRevision(value => value + 1)}/>}
    </section>
  </div>
}

function ControlPicker({ risk, links, onLinked }: { risk: Risk; links: LinkedControl[]; onLinked: () => void }) {
  const [open, setOpen] = useState(false)
  const [catalogue, setCatalogue] = useState<Awaited<ReturnType<typeof readControlCandidates>>>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    void readControlCandidates(controller.signal).then(setCatalogue, failure => {
      if (!controller.signal.aborted) setError(message(failure))
    })
    return () => controller.abort()
  }, [open])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('control')
    if (typeof value !== 'string' || !value) return
    setBusy(true); setError(''); setNotice('')
    try {
      await linkRiskControl(risk, value)
      setOpen(false); setNotice('Control linked.'); onLinked()
    } catch (failure) {
      setError(message(failure))
    } finally {
      setBusy(false)
    }
  }

  const candidates = catalogue?.items.filter(item => !links.some(link => link.link.catalog_link_id === item.catalog_link_id))
  return <>
    <button type="button" className="button" aria-expanded={open} disabled={busy} onClick={() => {
      setCatalogue(undefined); setError(''); setOpen(!open)
    }}>Link control</button>
    {notice && <p role="status">{notice}</p>}
    {open && <>
      {!catalogue && !error && <p role="status">Loading reusable controls…</p>}
      {catalogue && !candidates?.length && <p>No additional reusable controls were returned.</p>}
      {catalogue && !catalogue.complete && <p>Some reusable controls are unavailable.</p>}
      {!!candidates?.length && <form onSubmit={submit}>
        <label className="risk-field">Reusable control<select name="control" required defaultValue=""><option value="">Choose a control</option>
          {candidates.map(item => <option key={item.catalog_link_id} value={item.catalog_link_id}>{item.implementation_name} · {item.program_name}</option>)}
        </select></label>
        <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save link'}</button>
      </form>}
      {error && <p role="alert">{error}</p>}
    </>}
  </>
}

function ControlDetails({ scopeId, risk, linked }: { scopeId: string; risk: Risk; linked: LinkedControl }) {
  const { context } = useV1Session()
  const [result, setResult] = useState<Awaited<ReturnType<typeof readControl>>>()
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    void readControl(linked, controller.signal).then(setResult, failure => {
      if (!controller.signal.aborted) setError(message(failure))
    })
    return () => controller.abort()
  }, [linked])
  if (error) return <p role="alert">{error}</p>
  if (!result) return <p role="status">Loading control…</p>
  const { control: record, requirements } = result
  const controlHref = riskHref(scopeId, risk.id, linked.implementation_id)
  const origin = new URLSearchParams({ return_risk: risk.id, return_scope: scopeId, return_control: linked.implementation_id })
  const responseHref = (request: string) => controlHref + '&test=' + encodeURIComponent(request)
  const legacyHref = (request: string) => assessmentHref(linked.program_id, request) + '&' + origin
  const canTest = !!context && record.owner_principal_id === context.actor.id
  const params = new URLSearchParams(window.location.search)
  const test = params.get('test')
  if (test && context) {
    const editorProps = {
      context, programId: linked.program_id, control: record, test, controlHref, responseHref,
      scopeName: scopePath(context.scope_hierarchy?.organization_scopes ?? [], scopeId).map(area => area.name).join(' / '),
    }
    if (test !== 'new') return <ControlTestRecord {...editorProps}
      revision={params.get('response') || ''} correcting={params.get('correct') === '1'}/>
    return canTest ? <ControlTestEditor {...editorProps}/> :
      <p role="status">This control test is unavailable to your account. <a href={controlHref}>Back to control</a></p>
  }
  const scopeName = scopePath(context?.scope_hierarchy?.organization_scopes ?? [], risk.organization_scope_id ?? scopeId).map(area => area.name).join(' / ')
  const owner = linked.owner_display_name || (record.owner_principal_id === context?.actor.id ? context?.actor.name : null) || 'Unavailable'
  return <article className="control-implementation">
    <header className="risk-heading control-test-heading">
      <div><span className="risk-eyebrow">Control implementation</span><h1>{record.name}</h1><p>{scopeName}</p></div>
      <div className="risk-heading-actions">
        <button className="button" disabled title="Implementation editing is unavailable in this workspace">Edit implementation</button>
        {canTest && <a href={controlHref + '&test=new'} className="button primary">Record a control test</a>}
      </div>
    </header>
    <dl className="control-test-metrics">
      <div className="risk-panel"><dt>Effectiveness</dt><dd><span className="control-test-status" data-tone="neutral">Unavailable</span></dd><small>Current control conclusion</small></div>
      <div className="risk-panel"><dt>Accountable owner<Icon name="users"/></dt><dd>{owner}</dd><small>Implementation revision {record.version}</small></div>
      <div className="risk-panel"><dt>Mapped requirements<Icon name="chart"/></dt><dd>{requirements.length}</dd><small>Assessed independently in each program</small></div>
      <div className="risk-panel"><dt>Implementation status</dt><dd><span className="control-test-status" data-tone="neutral">{statusLabel(record.status)}</span></dd><small>{linked.definition.code}</small></div>
    </dl>
    <div className="control-workspace-context">
      <section className="control-relationships">
        <h2>How the control operates</h2>
        <dl className="risk-facts">
          <dt>Objective</dt><dd>{linked.definition.objective}</dd>
          <dt>Procedure</dt><dd>{record.description}</dd>
          <dt>Execution / frequency</dt><dd>See procedure</dd>
          <dt>Procedure reference</dt><dd>Unavailable</dd>
        </dl>
      </section>
      <ControlRelationships key={scopeId + ':' + linked.link.catalog_link_id} scopeId={scopeId}
        catalogLink={linked.link.catalog_link_id} requirements={requirements} riskHref={id => riskHref(scopeId, id)}/>
    </div>
    {context && <ControlTestHistory key={context.actor.id + ':' + linked.implementation_id}
      linked={linked} context={context} legacyHref={legacyHref} responseHref={responseHref}/>}
    <section className="risk-panel"><h2>Implementation history</h2><p>Current revision {record.version}</p></section>
    <section className="risk-panel"><h2>Documents</h2>
    {linked.evidence?.length ? <ul>{linked.evidence.map(item => <li key={item.contract_id}>{item.name}{item.conclusion && ` · ${statusLabel(item.conclusion)}`}</li>)}</ul>
      : <p>No evidence records were returned for this control.</p>}
    </section>
    <a className="button" href={riskHref(scopeId, risk.id)}>Back to {risk.name}</a>
  </article>
}

function ControlTestHistory({ linked, context, legacyHref, responseHref }: {
  linked: LinkedControl; context: V1Context; legacyHref: (request: string) => string; responseHref: (request: string) => string
}) {
  const [history, setHistory] = useState<{ workspace: AssessmentWorkspace; reviews: AssessmentReviewReceipt[] }>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const path = `/api/v1/programs/${encodeURIComponent(linked.program_id)}`
    const options = { signal: controller.signal }
    void Promise.all([
      v1<AssessmentWorkspace>(scoped(path + '/assessment-workspace', context), options),
      v1<{ items: AssessmentReviewReceipt[] }>(scoped(path + '/assessment-reviews', context), options),
    ]).then(([workspace, review]) => {
      if (!controller.signal.aborted) setHistory({ workspace, reviews: review.items ?? [] })
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [linked.program_id, context])

  const tests = history?.workspace.items?.filter(request =>
    request.subject_type === 'PROGRAM' && request.subject_id === linked.program_id &&
    request.known_facts?.control_implementation_id === linked.implementation_id) ?? []
  return <section className="risk-panel" aria-label="Test history">
    <h2>Control tests and independent conclusions</h2>
    {failed ? <p role="status">Test history could not be loaded.</p> : !history ? <p role="status">Loading test history…</p> :
      tests.length ? <ul>{tests.map(request => {
        const review = assessmentReviewFor(request, history.reviews)
        const status = assessmentStatusLabel(request.status, review, request.latest_assessment_revision)
        return <li key={request.id}>
          <a href={request.form_template_id ? responseHref(request.id) : legacyHref(request.id)}>{request.title}</a>
          <span> · {status}</span>
        </li>
      })}</ul> : <p>No tests were returned for this control.</p>}
    {history?.workspace.limited && <p>Showing tests from the latest 100 authorized assessments for this Program.</p>}
  </section>
}
