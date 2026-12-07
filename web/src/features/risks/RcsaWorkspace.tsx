import { useEffect, useState } from 'react'
import { Icon } from '../../shared/Icons'
import { useV1Session } from '../programs/V1Session'
import { RcsaFirstLine } from './RcsaFirstLine'
import { RcsaAssignment } from './RcsaAssignment'
import { RcsaChallenge } from './RcsaChallenge'
import { RcsaDocuments } from './RcsaDocuments'
import { scopePath } from '../../shared/organizationScope'
import type { OrganizationScopeNode } from '../../shared/organizationScope'
import { v1 } from '../programs/v1Client'
import type { RequestRecord } from '../programs/v1Client'
import { listRisks, readRisk, residualPosition } from './riskApi'

type Cycle = { id: string; name: string; code: string; status: string; version: number; population_checksum: string; first_line_owner_principal_id: string; first_line_response_revision_id?: string; challenge_matter_id?: string }
type Summary = { cycle: Cycle; first_line_owner_display_name?: string }
type Detail = Summary & {
  risks: { risk_id: string; risk_version: number; name: string; code: string }[]
  controls: { implementation_id: string; implementation_name: string; implementation_version: number; risk_id: string }[]
  phase?: { label: string; detail: string }
  handoff?: { label: string }
  first_line_request_id?: string
  reviewerName?: string
  dueDate?: string
}
const cyclesPath = '/api/v1/rcsa/cycles'

type Position = { likelihood: number; impact: number }

function RatingComparison({ cycle, risk, scope }: { cycle: Detail; risk: Detail['risks'][number]; scope?: string }) {
  const [effective, setEffective] = useState<Position>()
  const [proposal, setProposal] = useState<Position>()
  const responseId = cycle.cycle.first_line_response_revision_id
  useEffect(() => {
    const controller = new AbortController()
    if (scope) void listRisks(scope, risk.code, '', controller.signal).then(page => {
      const item = page.items.find(item => item.risk.id === risk.risk_id)
      if (!controller.signal.aborted) setEffective(residualPosition(item?.latest_assessment))
    }).catch(() => {})
    if (responseId && cycle.risks.length === 1) void v1<{
      revision: { id: string }; answers: Record<string, { text?: string }>
    }>(`${cyclesPath}/${encodeURIComponent(cycle.cycle.id)}/first-line-response`, { signal: controller.signal }).then(value => {
      if (controller.signal.aborted || value.revision.id !== responseId) return
      const likelihood = Number(value.answers.likelihood?.text)
      const impact = Number(value.answers.impact?.text)
      if ([likelihood, impact].every(score => Number.isInteger(score) && score >= 1 && score <= 5)) setProposal({ likelihood, impact })
    }).catch(() => {})
    return () => controller.abort()
  }, [scope, risk.code, risk.risk_id, responseId, cycle.cycle.id, cycle.risks.length])
  const accepted = cycle.cycle.status === 'COMPLETED' && cycle.phase?.label === 'Risk acceptance'
  return <div className="rcsa-card-grid rcsa-rating-comparison" aria-label="Residual rating comparison" role="group">
    {[["Effective residual now", effective], [accepted ? 'Accepted proposal' : 'Submitted proposal', proposal]].map(([label, value]) => {
      const position = typeof value === 'object' ? value : undefined
      return <div key={String(label)}><span>{String(label)}</span><strong>{position ? position.likelihood * position.impact : '—'} <small>/ 25</small></strong>
        <p>{position ? `Likelihood ${position.likelihood} × impact ${position.impact}` : label === 'Effective residual now' ? 'Effective rating unavailable' : responseId ? 'Proposal score unavailable' : 'No proposal prepared'}</p></div>
    })}
  </div>
}

function cycleReference(code: string) {
  return /^RCSA-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(code) ? code.slice(0, 13) : code
}

const lifecycle = [
  ['01 · First line', 'Assess & substantiate', 'Select effectiveness, propose residual likelihood and impact, and attach scoped evidence.'],
  ['02 · Independent review', 'Challenge or accept', 'Reviewer checks the basis. Self-approval is blocked in this workflow.'],
  ['03 · Accepted posture', 'Update the register', 'Only accepted residual ratings update the risk record. Previous decisions remain in activity.'],
]

export function RcsaWorkspace({ scope, nodes, area, cycleId, selectedRiskId, href }: {
  scope?: string; nodes: OrganizationScopeNode[]; area: string; cycleId: string; selectedRiskId: string; href: string
}) {
  const { context } = useV1Session()
  const [data, setData] = useState<{ cycles: Detail[]; partial: boolean }>()
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    async function load() {
      const page = cycleId ? null : await v1<{ items: Summary[]; next_cursor?: string; complete: boolean }>(cyclesPath + '?limit=30', options)
      const ids = cycleId ? [cycleId] : (page?.items ?? []).map(item => item.cycle.id)
      const results = await Promise.allSettled(ids.map(async id => {
        const detail = await v1<Detail>(cyclesPath + '/' + encodeURIComponent(id), options)
        if (detail.cycle.id !== id || !detail.risks?.length) return null
        if (scope) {
          const risks = await Promise.all(detail.risks.map(item => readRisk(item.risk_id, controller.signal)))
          if (!risks.every(item => scopePath(nodes, item.risk.organization_scope_id ?? '').some(node => node.id === scope))) return null
        }
        if (!cycleId && detail.cycle.first_line_response_revision_id) {
          const route = await v1<{ principal?: { display_name?: string } }>('/api/v1/authority/resolve', {
            ...options, method: 'POST', body: JSON.stringify({ object_type: 'RCSA_CYCLE', object_id: id,
              responsibility: 'REVIEWER', materiality: 3,
              decision_type: detail.cycle.challenge_matter_id ? 'rcsa.challenge.complete' : 'rcsa.challenge.start' }),
          }).catch(() => undefined)
          detail.reviewerName = route?.principal?.display_name
        }
        if (detail.first_line_request_id) {
          const request = await v1<RequestRecord>(`/api/v1/evidence/requests/${encodeURIComponent(detail.first_line_request_id)}`, options).catch(() => undefined)
          if (request?.id === detail.first_line_request_id && request?.subject_type === 'RCSA_CYCLE' && request.subject_id === id &&
              request.recipient?.principal_id === detail.cycle.first_line_owner_principal_id) {
            detail.first_line_owner_display_name ||= request.recipient.display_name
            if (Number.isFinite(Date.parse(request.deadline))) detail.dueDate = new Intl.DateTimeFormat('en-GB', {
              day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos',
            }).format(new Date(request.deadline))
          }
        }
        return detail
      }))
      const cycles = results.flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : [])
      if (!controller.signal.aborted) setData({ cycles, partial: !!page && (!!page.next_cursor || !page.complete || results.some(result => result.status === 'rejected')) })
    }
    void load().catch(() => { if (!controller.signal.aborted) setError('Assessment cycles could not be loaded.') })
    return () => controller.abort()
  }, [scope, nodes, cycleId])

  if (error) return <p role="alert">{error}</p>
  if (!data) return <p role="status">Loading assessment cycles…</p>
  const ownerName = (item: Detail) => item.first_line_owner_display_name ||
    (context?.actor.id === item.cycle.first_line_owner_principal_id ? context.actor.name : undefined)
  const cycle = cycleId ? data.cycles[0] : undefined
  if (cycleId) {
    if (!cycle) return <section className="risk-panel"><a className="button" href={href}>All cycles</a><p role="status">This cycle is unavailable in the selected scope.</p></section>
    const risk = selectedRiskId ? cycle.risks.find(item => item.risk_id === selectedRiskId) : cycle.risks[0]
    const controls = cycle.controls.filter(control => control.risk_id === risk?.risk_id)
    const cycleHref = href + '&cycle=' + encodeURIComponent(cycleId)
    const canAttach = cycle.cycle.status === 'ASSESSMENT_OPEN' && !!cycle.first_line_request_id &&
      cycle.risks.length === 1 && context?.actor.id === cycle.cycle.first_line_owner_principal_id
    return <div className="rcsa-register">
      <nav className="rcsa-crumbs" aria-label="Breadcrumb"><a href={href}>RCSA</a><Icon name="next"/><span aria-current="page" title={cycle.cycle.code}>{cycleReference(cycle.cycle.code)}</span></nav>
      <header className="risk-heading"><div><span className="risk-eyebrow">RCSA working record</span><h1>{cycle.cycle.name}</h1>
        <p>{[area, ownerName(cycle), cycle.dueDate && `Due ${cycle.dueDate}`].filter(Boolean).join(' · ')}</p></div><a className="button" href={href}>All cycles</a></header>
      <div className="rcsa-working-grid">
        <aside className="risk-panel" aria-labelledby="rcsa-population"><h2 id="rcsa-population">Cycle population</h2><p>{cycle.risks.length} scoped {cycle.risks.length === 1 ? 'risk' : 'risks'}</p>
          <ul className="rcsa-population">{cycle.risks.map(item => <li key={item.risk_id}><a href={cycleHref + '&cycle_risk=' + encodeURIComponent(item.risk_id)}
            aria-current={item === risk ? 'page' : undefined}><strong>{item.name}</strong><small>Revision {item.risk_version}</small></a></li>)}</ul>
        </aside>
        {risk ? <div className="rcsa-register">
          <section className="risk-panel"><h2>{risk.name}</h2>
            <p>{controls.map(control => `${control.implementation_name} · Revision ${control.implementation_version}`).join(' / ') || 'No control linked'}</p>
            <RatingComparison key={`${cycle.cycle.id}:${risk.risk_id}:${scope ?? ''}`} cycle={cycle} risk={risk} scope={scope}/>
            <p>{cycle.phase?.label || cycle.cycle.status.replaceAll('_', ' ').toLowerCase()}</p>
          </section>
          <section className="risk-panel" id="rcsa-first-line-assessment" tabIndex={-1}><h2>First-line assessment</h2><p>{cycle.handoff?.label || 'Assessment status unavailable'}</p>
            {cycle.phase?.detail && <p>{cycle.phase.detail}</p>}
            {cycle.cycle.status === 'DRAFT' && context?.actor.id === cycle.cycle.first_line_owner_principal_id &&
              <RcsaAssignment cycleId={cycleId} name={cycle.cycle.name} version={cycle.cycle.version} owner={context.actor.id}/>}
            {cycle.cycle.status === 'ASSESSMENT_OPEN' && cycle.first_line_request_id && cycle.risks.length === 1 &&
              context?.actor.id === cycle.cycle.first_line_owner_principal_id && <RcsaFirstLine key={cycle.first_line_request_id}
                cycleId={cycleId} cycleVersion={cycle.cycle.version} requestId={cycle.first_line_request_id} actorId={context.actor.id}/>}
          </section>
          {['AWAITING_CHALLENGE', 'COMPLETED'].includes(cycle.cycle.status) && cycle.cycle.first_line_response_revision_id && context &&
            <RcsaChallenge key={cycle.cycle.first_line_response_revision_id} cycleId={cycleId} version={cycle.cycle.version}
              responseId={cycle.cycle.first_line_response_revision_id} matterId={cycle.cycle.challenge_matter_id}
              ownerId={cycle.cycle.first_line_owner_principal_id} actorId={context.actor.id} completed={cycle.cycle.status === 'COMPLETED'}
              registerHref={scope ? `?${new URLSearchParams({ screen: 'risks', scope })}#risk-register` : undefined}/>}
        </div> : <p role="status">This risk is unavailable in the selected cycle.</p>}
      </div>
      <RcsaDocuments key={cycle.cycle.first_line_response_revision_id ?? cycleId} cycleId={cycleId}
        responseId={cycle.cycle.first_line_response_revision_id} canAttach={canAttach}/>
    </div>
  }
  return <div className="rcsa-register">
    <p className="rcsa-notice"><Icon name="info"/><span>The first line proposes control effectiveness and residual risk. Independent review must approve the proposal before the risk register changes.</span></p>
    <section aria-label="Assessment cycles">
      {data.cycles.length ? <div className="rcsa-card-grid">{data.cycles.map(item => <article className="risk-panel rcsa-cycle-card" key={item.cycle.id}>
        <div className="rcsa-cycle-caption"><strong>{item.cycle.status === 'DRAFT' ? 'In progress' : item.phase?.label || item.cycle.status.replaceAll('_', ' ').toLowerCase()}</strong>
          <span title={item.cycle.code}>{cycleReference(item.cycle.code)}</span></div>
        <h3>{item.cycle.name}</h3>
        <p>{ownerName(item) || 'Owner unavailable'} · {item.dueDate ? `Due ${item.dueDate}` : 'Due date unavailable'}</p>
        <div className="rcsa-submissions"><strong>{!item.cycle.first_line_response_revision_id ? '0' : item.risks.length === 1 ? '1' : '—'}</strong><span> / {item.risks.length} first-line submissions</span></div>
        {(!item.cycle.first_line_response_revision_id || item.risks.length === 1) && <progress aria-label="First-line submissions" value={item.cycle.first_line_response_revision_id ? 1 : 0} max={item.risks.length}/>}
        <p className="rcsa-review-count">{item.risks.length === 1 && item.phase?.label === 'Risk acceptance' && item.cycle.status === 'COMPLETED' ? '1 independently approved' : item.cycle.status !== 'COMPLETED' ? '0 independently approved' : 'Independent approval count unavailable'}</p>
        <footer><span>{item.reviewerName || 'Reviewer unavailable'}</span><a className="button" aria-label={`Open cycle ${item.cycle.name}`} href={href + '&cycle=' + encodeURIComponent(item.cycle.id)}>Open cycle <Icon name="arrow"/></a></footer>
      </article>)}</div> : <p role="status">No assessment cycles were returned for this scope.</p>}
    {data.partial && <p>Showing the visible cycles from the first page.</p>}
    </section>
    <section className="risk-panel rcsa-lifecycle-panel" aria-labelledby="rcsa-lifecycle-heading">
      <h2 id="rcsa-lifecycle-heading">Assessment lifecycle</h2>
      <p>One governed decision per risk, with a clear audit trail.</p>
      <ol className="rcsa-card-grid rcsa-lifecycle">{lifecycle.map(([stage, title, detail]) => <li key={stage}>
        <strong>{stage}</strong><h3>{title}</h3><p>{detail}</p>
      </li>)}</ol>
    </section>
  </div>
}
