import { useEffect, useState } from 'react'
import { v1, V1Error } from '../programs/v1Client'
import { KriQuestionLibrary } from './KriQuestionLibrary'
import { BranchReturns } from './BranchReturns'
import { BranchInsights } from './BranchInsights'
import { Icon } from '../../shared/Icons'
import type { IconKey } from '../../shared/Icons'

type Indicator = {
  check_id: string; check_code: string; check_name: string; check_version: number
  state: string; reason: string; owner_display_name?: string; unit?: string; score?: number
  native_measurement?: { value?: string; unit?: string; currency?: string; duration_unit?: string; limits?: { operator: string; expected: string }[] }
  freshness_minutes?: number; link?: { kind?: string }
  result_id?: string; evaluated_at?: string; program_id: string
}
type Population = {
  items: { indicator: Indicator; risks: { id: string; name: string; organization_scope_id?: string }[] }[]
  complete: boolean; next_cursor?: string
}
type Result = {
  id: string; program_id: string; monitoring_check_id: string; monitoring_check_version: number
  input_kind: string; input_reference_id: string; input_reference_version: number
  submission_provenance?: { request_id?: string; submitted_at?: string }
  evaluated_at?: string; evaluation?: { measurement?: Indicator['native_measurement'] }
}
const states: Record<string, string> = { NORMAL: 'Within limit', WATCH: 'Needs refresh', BREACH: 'Breached', UNKNOWN: 'Unknown' }
const measured = (item: Indicator) => item.native_measurement?.value !== undefined
  ? [item.native_measurement.value, item.native_measurement.currency || (item.native_measurement.duration_unit || item.native_measurement.unit)?.toLowerCase()].filter(Boolean).join(' ')
  : item.score === undefined ? 'Unavailable' : [item.score, item.unit].filter(Boolean).join(' ')

export function RiskIndicators({ scope, area, href, check, library, branchReturns, returnId, branchCycleStatus }: {
  scope?: string; area: string; href: string; check: string; library: boolean; branchReturns: boolean; returnId: string; branchCycleStatus: string
}) {
  const continuousHref = `${href}&kri=continuous`
  const insights = new URLSearchParams(window.location.search).get('kri') === 'insights'
  const [period, setPeriod] = useState(() => new URLSearchParams(window.location.search).get('period'))
  const [page, setPage] = useState<Population>()
  const [cursor, setCursor] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    if (library || branchReturns) return
    const controller = new AbortController()
    const query = new URLSearchParams()
    if (scope) query.set('organization_scope_id', scope)
    if (check) query.set('check_id', check)
    if (cursor) query.set('cursor', cursor)
    void v1<Population>(`/api/v1/risk-indicators?${query}`, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setPage(value)
    }).catch(failure => {
      if (!controller.signal.aborted) setError(failure instanceof V1Error && failure.status === 403
        ? 'You do not have access to indicators in this scope.' : 'Indicators could not be loaded.')
    })
    return () => controller.abort()
  }, [scope, check, cursor, library, branchReturns])

  const selected = page?.items.find(row => row.indicator.check_id === check)
  if (check) return <div className="rcsa-register">
    <header className="risk-heading"><div><span className="risk-eyebrow">Indicator investigation</span>
      <h1>{selected?.indicator.check_name || 'Indicator investigation'}</h1><p>{area}</p></div>
      <div className="risk-heading-actions"><a className="button" href={continuousHref}>Indicators</a><button className="button primary" disabled title="Collect an assigned source response through the Program">Record observation</button></div></header>
    {error ? <p role="alert">{error}</p> : !page ? <p role="status">Loading indicator…</p> :
      !selected ? <p role="status">This indicator is unavailable in the selected scope.</p> :
      <><dl className="continuous-metrics">{[
        ['Current observation', measured(selected.indicator)], ['Condition', states[selected.indicator.state] || 'Unknown'],
        ['Appetite', selected.indicator.native_measurement?.limits?.map(limit => `${limit.operator === 'LESS_OR_EQUAL' ? '≤' : limit.operator === 'GREATER_OR_EQUAL' ? '≥' : limit.operator} ${limit.expected} ${(selected.indicator.native_measurement?.duration_unit || selected.indicator.native_measurement?.unit || '').toLowerCase()}`).join('; ') || 'Unavailable'],
        ['Owner', selected.indicator.owner_display_name || 'Unavailable'],
      ].map(([label, value]) => <div key={label}><dt>{label}<Icon name={label === 'Owner' ? 'users' : 'chart'}/></dt><dd>{label === 'Condition' ? <span className={`branch-state${selected.indicator.state === 'BREACH' ? ' branch-state-exception' : selected.indicator.state === 'NORMAL' ? ' branch-state-no-exception' : ' branch-state-unknown'}`}>{value}</span> : value}</dd><small>{label === 'Condition' ? 'Freshness is assessed before the threshold' : label === 'Appetite' ? `Pinned check revision ${selected.indicator.check_version}` : label === 'Owner' ? selected.risks.map(risk => risk.name).join(', ') : selected.indicator.evaluated_at ? new Date(selected.indicator.evaluated_at).toLocaleDateString('en-GB') : 'Not observed'}</small></div>)}</dl>
        <IndicatorHistory indicator={selected.indicator}/>
        <IndicatorSource indicator={selected.indicator}/>
        <section className="risk-panel indicator-accountability"><h2>Response and accountability</h2><p>{selected.indicator.reason}</p><div className="risk-actions">
          {selected.risks.map(risk => <a key={risk.id} className="button primary" title={risk.name} aria-label={`Open linked risk: ${risk.name}`}
            href={`?${new URLSearchParams({ screen: 'risks', risk: risk.id, ...((scope || risk.organization_scope_id) ? { scope: (scope || risk.organization_scope_id)! } : {}) })}`}>Open linked risk</a>)}
          <a className="button" href="?screen=work">Review action queue</a><button className="button" disabled title="Escalation policy is not connected in this workspace">Escalation policy</button>
        </div></section>
      </>}
  </div>

  const rows = page?.items.filter(({ indicator }) =>
    `${indicator.check_name} ${indicator.check_code} ${indicator.owner_display_name ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()))
  if (insights) return <BranchInsights scope={scope} href={href}/>
  return <div className="rcsa-register">
    {!returnId && <nav className="risk-navigation" aria-label="Key indicators">
      <a href={href} aria-current={branchReturns && !insights ? 'page' : undefined}>Branch returns</a>
      <a href={continuousHref} aria-current={!branchReturns && !library ? 'page' : undefined}>Continuous indicators</a>
      <a href={`${href}&kri=library`} aria-current={library ? 'page' : undefined}>Question library</a>
      <a href={`?screen=reports${scope ? `&scope=${encodeURIComponent(scope)}` : ''}&view=kri${period && /^\d{4}-\d{2}$/.test(period) ? `&period=${encodeURIComponent(period)}` : ''}`}>Branch insights</a>
    </nav>}
    {branchReturns ? <BranchReturns scope={scope} area={area} href={href} recordId={returnId} status={branchCycleStatus} onPeriodChange={setPeriod}/>
      : library ? <KriQuestionLibrary/> : <section className="continuous-register" aria-labelledby="indicator-register-heading">
      <h2 id="indicator-register-heading" className="sr-only">Indicator register</h2>
      {error ? <p role="alert">{error}</p> : !page ? <p role="status">Loading indicators…</p> : <>
        <dl className="continuous-metrics">{([
          ['Indicators', page.items.length, 'KRI and KCI kept distinct', 'chart'],
          ['Current breaches', page.items.filter(row => row.indicator.state === 'BREACH').length, 'Threshold direction is evaluated explicitly', 'risk'],
          ['Needs refresh', page.items.filter(row => row.indicator.state === 'WATCH').length, 'Not classified as within limit', 'clock'],
          ['Unknown', page.items.filter(row => row.indicator.state === 'UNKNOWN').length, 'Missing observations never imply a pass', 'info'],
        ] as [string, number, string, IconKey][]).map(([label, count, note, icon]) => <div key={label}><dt>{label}<Icon name={icon}/></dt><dd>{page.complete ? count : 'Unavailable'}</dd><small>{note}</small></div>)}</dl>
        {page.items.length > 0 && <div className="continuous-tools"><label className="risk-field"><span className="sr-only">Search indicator or risk</span>
          <Icon name="search"/><input type="search" placeholder="Search indicator or risk" value={search} onChange={event => setSearch(event.target.value)}/></label><small>{rows?.length} of {page.items.length} records</small></div>}
        {!rows?.length ? <p role="status">{search ? 'No indicators match this search.' :
          page.complete ? 'No indicators were returned for this scope.' : 'The indicator population is incomplete.'}</p> :
          <div className="risk-panel continuous-table"><div className="risk-register-rows"><table className="risk-register-table">
            <thead><tr>{['Indicator', 'Current observation', 'Threshold', 'Condition', 'Observed', ''].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{rows.map(({ indicator }) => <tr key={indicator.check_id}>
              <td><strong>{indicator.check_name}</strong><small>{indicator.check_code} · {indicator.link?.kind ?? 'Indicator'}</small></td>
              <td data-label="Current observation"><strong>{measured(indicator)}</strong><small>History: {indicator.result_id ? 'Latest saved observation' : 'No observations'}</small></td>
              <td data-label="Threshold">{indicator.native_measurement?.limits?.map(limit => `${limit.operator === 'LESS_OR_EQUAL' ? 'Maximum' : limit.operator === 'GREATER_OR_EQUAL' ? 'Minimum' : limit.operator.replaceAll('_', ' ').toLowerCase()} ${limit.expected} ${(indicator.native_measurement?.duration_unit || indicator.native_measurement?.currency || indicator.native_measurement?.unit || '').toLowerCase()}`).join('; ') || 'Unavailable'}</td>
              <td data-label="Condition"><span className={`branch-state ${indicator.state === 'BREACH' ? 'branch-state-exception' : indicator.state === 'NORMAL' ? 'branch-state-accepted' : ''}`}>{states[indicator.state] || 'Unknown'}</span></td>
              <td data-label="Observed">{indicator.evaluated_at ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(indicator.evaluated_at)) : 'Not observed'}<small>{indicator.freshness_minutes ? `Valid for ${indicator.freshness_minutes / 1440} days` : 'Validity unavailable'}</small></td>
              <td><a className="text-link" aria-label={`Investigate ${indicator.check_name}`} href={`${continuousHref}&indicator=${encodeURIComponent(indicator.check_id)}`}>Investigate</a><button className="button" disabled title="Collect an assigned source response through the Program">Record observation</button></td>
            </tr>)}</tbody>
          </table></div></div>}
        {!page.complete && rows?.length ? <p>Some indicators could not be verified.</p> : null}
        {(cursor || page.next_cursor) && <div className="risk-actions">
          {cursor && <button className="button" onClick={() => { setPage(undefined); setCursor(''); setSearch('') }}>First page</button>}
          {page.next_cursor && <button className="button" onClick={() => { setPage(undefined); setCursor(page.next_cursor ?? ''); setSearch('') }}>Next page</button>}
        </div>}
      </>}
    </section>}
  </div>
}

function IndicatorHistory({ indicator }: { indicator: Indicator }) {
  const [results, setResults] = useState<Result[]>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void v1<{ items: Result[] }>(`/api/v1/monitoring-checks/${encodeURIComponent(indicator.check_id)}/results?version=${indicator.check_version}`, { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setResults(value.items.filter(row => row.monitoring_check_id === indicator.check_id && row.monitoring_check_version === indicator.check_version)) })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [indicator.check_id, indicator.check_version])
  const dated = results?.filter(result => result.evaluated_at && result.evaluation?.measurement?.value !== undefined) ?? []
  const maximum = Math.max(1, ...dated.map(result => Number(result.evaluation?.measurement?.value) || 0))
  return <section className="risk-panel"><h2>Observation history</h2><p>Dated observations only; undated legacy samples are not plotted.</p>
    {error ? <p>Observation history is unavailable to this account.</p> : !results ? <p role="status">Loading dated observations…</p> : !dated.length ? <p>No dated history is available for this check revision.</p> : <>
      <div className="continuous-history-chart" role="img" aria-label="Dated indicator values">{dated.map(result => <div key={result.id}><strong>{result.evaluation?.measurement?.value}</strong><i style={{ height: `${Math.max(2, Number(result.evaluation?.measurement?.value) / maximum * 110)}px` }}/><small>{new Date(result.evaluated_at!).toLocaleDateString('en-GB')}</small></div>)}</div>
      <div className="risk-register-rows"><table className="risk-register-table"><thead><tr><th>Observation date</th><th>Value</th><th>Source / rationale</th></tr></thead><tbody>{dated.map(result => <tr key={result.id}><td>{new Date(result.evaluated_at!).toLocaleDateString('en-GB')}</td><td>{measured({ ...indicator, native_measurement: result.evaluation?.measurement })}</td><td>{result.input_kind.toLowerCase()} · Revision {result.input_reference_version}<small>{result.input_reference_id}</small></td></tr>)}</tbody></table></div>
    </>}
  </section>
}

function IndicatorSource({ indicator }: { indicator: Indicator }) {
  const [result, setResult] = useState<Result>()
  const [unavailable, setUnavailable] = useState(false)
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (!opened || !indicator.result_id) return
    const controller = new AbortController()
    void v1<Result>(`/api/v1/monitoring-results/${encodeURIComponent(indicator.result_id)}`, { signal: controller.signal })
      .then(value => {
        if (controller.signal.aborted) return
        if (value.id === indicator.result_id && value.program_id === indicator.program_id &&
            value.monitoring_check_id === indicator.check_id && value.monitoring_check_version === indicator.check_version) setResult(value)
        else setUnavailable(true)
      }).catch(() => { if (!controller.signal.aborted) setUnavailable(true) })
    return () => controller.abort()
  }, [opened, indicator])
  return <section className="risk-panel"><h2>Observation source</h2>
    {indicator.evaluated_at && <p>Evaluated <time dateTime={indicator.evaluated_at}>{new Date(indicator.evaluated_at).toLocaleDateString('en-GB')}</time></p>}
    {!indicator.result_id ? <p>No saved observation is available.</p> : !opened ?
      <button className="button" onClick={() => setOpened(true)}>View source result</button> :
      unavailable ? <p role="alert">The exact source result is unavailable to your account.</p> : !result ?
        <p role="status">Loading source result…</p> : <dl>
          <dt>Source type</dt><dd>{result.input_kind.toLowerCase().replaceAll('_', ' ')}</dd>
          <dt>Source reference</dt><dd>{result.input_reference_id || 'Unavailable'}</dd>
          <dt>Source revision</dt><dd>{result.input_reference_version || 'Unavailable'}</dd>
        </dl>}
    {result?.input_kind === 'FORM' && result.submission_provenance?.request_id && <a className="button"
      href={`?${new URLSearchParams({ screen: 'programs', program: indicator.program_id, tab: 'assessment',
        request: result.submission_provenance.request_id, indicator_return: window.location.search })}`}>Open source assessment</a>}
  </section>
}
