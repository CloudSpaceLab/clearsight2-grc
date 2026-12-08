import { useEffect, useState } from 'react'
import { answerPresent } from '../programs/assessmentResponseModel'
import { v1 } from '../programs/v1Client'
import { branchObservations, formatBranchAnswer, formatBranchDate } from './branchReturnModel'
import type { BranchDefinition } from './branchReturnModel'
import { AssignBranchFollowup } from './AssignBranchFollowup'
import type { FollowupSource } from './AssignBranchFollowup'
import type { ReviewEntry } from './BranchReturnReview'

type Coverage = {
  followups?: {id:string;question_id:string;response_id:string;status:string;title:string}[]
  accepted_response_id?: string
  id: string; branch_name: string; cycle_name: string; reporting_month: string; state: string
  completed?: number; expected?: number; exceptions?: number; definition_version: number
  unavailable?: number
  not_applicable?: number
  definition?: BranchDefinition; history?: ReviewEntry[]; current_response_id?: string
}

export function BranchInsights({ scope, href }: { scope?: string; href: string }) {
  const [followup, setFollowup] = useState<FollowupSource>()
  const [items, setItems] = useState<Coverage[]>()
  const [error, setError] = useState('')
  const [details, setDetails] = useState<Coverage[]>([])
  const [period, setPeriod] = useState(() => new URLSearchParams(window.location.search).get('period') || '')
  useEffect(() => {
    if (!scope) return
    const controller = new AbortController()
    void v1<{ items: Coverage[]; truncated: boolean }>(`/api/v1/branch-kri/returns?organization_scope_id=${encodeURIComponent(scope)}`,
      { signal: controller.signal }).then(result => {
      if (result.truncated) throw Error('Narrow the reporting scope to see the complete population.')
      if (!controller.signal.aborted) setItems(result.items)
    }).catch(failure => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Branch reporting could not be loaded.') })
    return () => controller.abort()
  }, [scope])
  const periods = [...new Set(items?.map(item => item.reporting_month) ?? [])].sort().reverse()
  const month = period || periods[0] || ''
  const population = items?.filter(item => item.reporting_month === month) ?? []
  const approved = population.filter(item => (item.accepted_response_id || item.state === 'ACCEPTED'))
  const approvedIds = approved.map(item => item.id).join(',')
  useEffect(() => {
    setDetails([])
    if (!scope || !approvedIds) return
    const controller = new AbortController()
    void Promise.all(approvedIds.split(',').map(id => v1<{ items: Coverage[] }>(`/api/v1/branch-kri/returns?organization_scope_id=${encodeURIComponent(scope)}&return_id=${encodeURIComponent(id)}`, { signal: controller.signal })))
      .then(results => { if (!controller.signal.aborted) setDetails(results.flatMap(result => result.items)) })
      .catch(() => { if (!controller.signal.aborted) setError('Saved reporting sources could not be loaded.') })
    return () => controller.abort()
  }, [scope, approvedIds])
  if (!scope) return <><h1>Reports & insights</h1><p>Choose a reporting branch.</p></>
  if (error) return <p role="alert">{error}</p>
  if (!items) return <p role="status">Loading branch reporting…</p>
  const expected = population.every(item => item.expected !== undefined) ? population.reduce((sum, item) => sum + (item.expected ?? 0), 0) : undefined
  const notApplicable = approved.reduce((sum, item) => sum + (item.not_applicable ?? 0), 0)
  const known = approved.reduce((sum, item) => sum + (item.completed ?? 0) - (item.not_applicable ?? 0) - (item.unavailable ?? 0), 0)
  const measuredExceptions = approved.every(item => item.exceptions !== undefined)
  const rows = details.flatMap(item => {
    const submission = item.history?.find(entry => entry.action === 'SUBMIT' && entry.response_id === (item.accepted_response_id || item.current_response_id))
    const answers=Object.fromEntries(submission?.observations?.map(observation=>[observation.id,observation.value]) ?? [])
    const visible = branchObservations(item.definition, answers, submission?.context)
    return (item.definition?.fields ?? []).map(field => {
      const observation = visible.find(value => value.id === field.id)
      return { ...field, ...observation, source: item, notApplicable: observation?.value?.availability==='NOT_APPLICABLE' || !observation && !!field.condition && answerPresent(answers[field.condition.field_id]),
        unavailable:observation?.value?.availability==='UNAVAILABLE',
        measured: item.definition?.score_profile?.contributions?.some(rule => rule.id === field.id) }
    })
  })
  const definition = details[0]?.definition
  const sections = [...(definition?.sections ?? [])].sort((left, right) =>
    (definition?.fields.findIndex(field => field.section_id === left.id) ?? 0) - (definition?.fields.findIndex(field => field.section_id === right.id) ?? 0))
  const exceptions = rows.filter(row => row.band === 'Exception')
  const sourceHref = (item: Coverage, question?: string) => `${href}&branch_return=${encodeURIComponent(item.id)}&period=${month}${item.accepted_response_id ? `&branch_snapshot=accepted` : ''}${question ? `&question=${encodeURIComponent(question)}` : ''}`
  function changePeriod(value: string) {
    setPeriod(value)
    const location = new URL(window.location.href)
    location.searchParams.set('period', value)
    window.history.replaceState(null, '', location)
  }
  function exportSources() {
    const csv = [['Reporting month', 'Branch', 'Question', 'Value', 'Interpretation', 'Owner', 'Due', 'Source return'], ...rows.map(row =>
      [month, row.source.branch_name, row.label, row.notApplicable ? 'Not applicable' : formatBranchAnswer(row), row.notApplicable ? 'Approved N/A' : row.unavailable ? 'Unavailable' : row.band ?? 'Context only', row.detail?.owner ?? '', row.detail?.due ?? '', row.source.id])]
      .map(row => row.map(value => `"${String(value).replace(/^[=+@-]/, "'$&").replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `branch-kri-${month}.csv`; anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <div className="rcsa-register branch-insights" data-report-ready={details.length === approved.length}>
    <div className="risk-panel branch-report-scope"><strong>Whole organization / {population[0]?.branch_name ?? 'Selected branch'}</strong><span>Includes all descendant departments and units</span></div>
    <header className="risk-heading"><div><span className="risk-eyebrow">Management intelligence</span><h1>Reports & insights</h1><p>Compare locations, losses, indicators and outstanding actions.</p></div></header>
    <div className="risk-actions"><button className="button" disabled title="Saved report views are not supported by V1">Save live view</button>
      <button className="button" onClick={exportSources} disabled={details.length !== approved.length}>Export source data</button>
      <button className="button primary" disabled title="Board pack publication is not supported by V1">Prepare board pack</button>
      <button className="button" disabled title="Copilot is not connected">Copilot</button></div>
    <div className="branch-report-tools"><label>Loss period<select disabled defaultValue="90"><option value="90">Last 90 days</option></select></label>
      <label>KRI period<select aria-label="KRI reporting period" value={month} onChange={event => changePeriod(event.target.value)}>
        {periods.map(value => <option key={value} value={value}>{periodName(value)} · Branch operational</option>)}
      </select></label><button className="text-link" onClick={exportSources}>Export briefing CSV</button><button className="text-link" onClick={() => window.print()}>Print this view</button></div>
    <div className="risk-panel branch-report-scope"><div><span className="risk-eyebrow">Live scoped view</span><strong>{population[0]?.branch_name ?? 'Selected branch'}</strong></div><div><small>KRI return period</small><strong>{month ? periodName(month) : 'No reporting cycle'}</strong></div></div>
    <nav className="risk-navigation" aria-label="Reports & insights">{['Executive brief', 'Locations', 'Loss drivers', 'Operational losses', 'Branch KRIs', 'Assurance & actions', 'Response accountability', 'Third party & privacy', 'Data confidence', 'Report library'].map(label =>
      label === 'Branch KRIs' ? <a key={label} href={`?screen=reports&view=kri&scope=${scope}&period=${month}`} aria-current="page">{label}</a>
        : <button key={label} disabled title="This reporting view is outside the current KRI integration">{label}</button>)}</nav>
    <section className="risk-panel branch-report-brief"><span className="risk-eyebrow">Reading this view</span><h2>Exceptions need context and a response</h2>
      <p>{approved.length}/{population.length} reporting locations approved; {measuredExceptions ? approved.reduce((sum, item) => sum + (item.exceptions ?? 0), 0) : 'Unavailable'} condition breaches across approved observations. Read each exception with its cause, impact, accountable owner, action and due date.</p>
    </section>
    <div className="branch-return-bottom">
      <section className="risk-panel"><h2>Return coverage</h2><p>Only approved snapshots feed the results.</p>
        <strong className="branch-coverage-value">{expected === undefined ? 'Unavailable' : `${expected ? Math.round((known + notApplicable) / expected * 100) : 0}%`}</strong> <small>observations accounted for</small>
        <div className="branch-coverage-track" aria-hidden="true"><i style={{ width: `${expected ? known / expected * 100 : 0}%` }}/><i style={{ width: `${expected ? notApplicable / expected * 100 : 0}%` }}/></div>
        <p>{known} known observations · {notApplicable} approved conditional N/A · {expected === undefined ? 'Unknown reporting population' : `${expected - known - notApplicable} unreported / unknown`}</p>
        <a className="button" href={`${href}&period=${month}`}>Collect and review returns</a>
      </section>
      <section className="risk-panel"><h2>Interpret the aggregate</h2>
        <p>Observe breaches at their accountable reporting location.</p>
        <p>Counts and monetary values retain their units. A total does not inherit an individual branch’s threshold.</p>
        <p>Boolean exceptions are counted by location. Context questions and approved N/A remain separate from measured thresholds.</p>
        <p>Ratios use the sum of numerators divided by the sum of denominators.</p>
        <a className="button" href={`${href}&period=${month}`}>Open detailed returns</a>
      </section>
    </div>
    <section className="risk-panel branch-report-results"><h2>KRI results and reporting coverage</h2>
      <p>{details[0]?.definition?.code ?? 'Pinned question definition'} · {month ? periodName(month) : ''}</p>
      <p>{details[0]?.definition?.fields.length ?? 0} indicators in {sections.length} categories. Categories with recorded breaches are expanded. Open a category to inspect its observations.</p>
      {details.length !== approved.length && <p role="status">Loading approved source records…</p>}
      {sections.map(section => {
        const group = rows.filter(row => row.section_id === section.id)
        const breaches = group.filter(row => row.band === 'Exception').length
        return <details key={section.id} open={breaches > 0} className="branch-report-category"><summary><strong>{section.title}</strong><small>{group.length} indicators · {group.filter(row => row.band === 'Unknown').length} unknown / unreported observations</small><span className={`badge ${breaches ? 'danger' : 'success'}`}>{breaches ? `${breaches} breaches` : 'No observed breach'}</span></summary>
          <div className="risk-register-rows"><table className="risk-register-table"><thead><tr>{['Indicator', 'Observed result', 'Reporting coverage', 'Exceptions / interpretation'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{group.map(row => <tr key={`${row.source.id}:${row.id}`}><th scope="row"><a href={sourceHref(row.source, row.id)}>{row.label}</a><small>{row.type}</small></th>
              <td>{row.notApplicable ? 'Not applicable' : row.unavailable ? formatBranchAnswer(row) : row.measured ? formatBranchAnswer(row) : 'Context only'}</td><td>{row.notApplicable ? '0/0 applicable locations' : '1/1 applicable locations'}<small>{row.notApplicable ? '1 approved N/A · excluded from aggregates' : `Source: ${row.source.branch_name}`}</small></td><td><span className={`badge ${row.band === 'Exception' ? 'danger' : row.measured && !row.notApplicable && !row.unavailable ? 'success' : ''}`}>{row.notApplicable ? 'Approved N/A' : row.unavailable ? 'Unavailable · not assessed' : row.band === 'Exception' ? '1 condition breach' : row.measured ? 'No observed breach' : 'Context only'}</span><small>{row.notApplicable ? 'Condition does not apply to this return' : !row.measured ? 'Inspect the source return for context' : row.type === 'single_select' ? 'Count of locations meeting exception condition' : 'Sum of valid values; no aggregate appetite assumed'}</small></td></tr>)}</tbody></table></div>
        </details>
      })}
      {!approved.length && <p>No approved source records for this period. Pending observations are excluded from accepted totals.</p>}
    </section>
    <section className="risk-panel"><h2>Exceptions and missing responses</h2><p>The impact and remediation recorded by the accountable location.</p>
      {exceptions.map((row, index) => <article key={`${row.source.id}:${row.id}`} className="branch-report-exception"><span className="badge danger">{String(index + 1).padStart(2, '0')}</span><div><span className="risk-eyebrow">KRI exception</span><small>{row.detail?.owner ?? 'Not assigned'} · {row.detail?.due ? formatBranchDate(row.detail.due) : 'Due date not set'}</small><h3>{row.label}</h3><p>{row.source.branch_name} · {formatBranchAnswer(row)}. {row.detail?.impact ?? row.detail?.summary}</p><blockquote><strong>Management question</strong><p>Confirm the corrective action and the owner’s recovery date.</p></blockquote><p>Current action: {row.detail?.action ?? 'Corrective action not yet recorded'}</p><a className="button" href={sourceHref(row.source, row.id)}>Open source</a>{row.source.followups?.some(item => item.question_id===row.id && !['CLOSED','CANCELLED'].includes(item.status))
        ? <a className="button" href={`?screen=work&kri_followup=${row.source.followups.find(item => item.question_id===row.id && !['CLOSED','CANCELLED'].includes(item.status))!.id}&kri_return=${encodeURIComponent(new URLSearchParams({screen:'reports',view:'kri',scope:scope!,period:month}).toString())}`}>Review existing action</a>
        : <button className="text-link" onClick={() => setFollowup({returnId:row.source.id,questionId:row.id,label:row.label,action:row.detail?.action})}>Assign follow-up</button>}</div></article>)}
      {population.filter(item => !item.accepted_response_id && item.state !== 'ACCEPTED').map(item => <p key={item.id}>Reporting gap · {item.branch_name} · <a href={sourceHref(item)}>Open outstanding return</a></p>)}
    </section>
    <AssignBranchFollowup source={followup} scope={scope} period={month} onClose={() => setFollowup(undefined)}/>
    <section className="risk-panel"><h2>Comparable KRI history</h2>
      <p>A trend requires the same definitions and reporting population. This view reports the selected period.</p>
    </section>
  </div>
}

function periodName(month: string) {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date(month + '-01T12:00:00Z'))
}
