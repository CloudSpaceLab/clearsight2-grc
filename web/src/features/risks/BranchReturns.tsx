import { useEffect, useRef, useState } from 'react'
import { command, v1, V1Error } from '../programs/v1Client'
import { useV1Session } from '../programs/V1Session'
import { BranchReturnResponse } from './BranchReturnResponse'
import { BranchReturnReview } from './BranchReturnReview'
import type { ReviewEntry } from './BranchReturnReview'
import type { BranchDefinition } from './branchReturnModel'
import { formatBranchDate } from './branchReturnModel'
import type { BranchContext } from './BranchReturnContext'
import { Icon } from '../../shared/Icons'

type BranchReturn = {
  program_id?: string; program_version?: number; program_name?: string
  accepted_response_id?: string; can_correct?: boolean
  region?: string; directorate?: string
  id: string; cycle_name: string; branch_name: string; reporting_month: string; deadline: string
  definition_name: string; definition_version: number; respondent_name: string; reviewer_name: string; state: string
  can_capture?: boolean
  can_review?: boolean
  version: number
  current_response_id?: string
  history?: ReviewEntry[]
  definition?: BranchDefinition
  completed?: number; expected?: number; exceptions?: number
  not_applicable?: number
}
type Register = { items: BranchReturn[]; truncated: boolean }
const stateLabel = (state: string) => ({
  NOT_STARTED: 'Not started', SUBMITTED: 'Submitted', NEEDS_CORRECTION: 'Changes requested', ACCEPTED: 'Approved',
}[state] ?? state)
const periodLabel = (month: string) => new Intl.DateTimeFormat('en-GB', {
  month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${month}-01T00:00:00Z`))

export function BranchReturns({ scope, area, href, recordId, status, onPeriodChange }: {
  scope?: string; area: string; href: string; recordId: string; status: string
  onPeriodChange?: (period: string) => void
}) {
  const [register, setRegister] = useState<Register>()
  const [error, setError] = useState('')
  const correction = useRef<HTMLDialogElement>(null)
  const [correctionReason, setCorrectionReason] = useState('')
  const [correctionDue, setCorrectionDue] = useState('')
  const [correcting, setCorrecting] = useState(false)
  const reportingSnapshot = new URLSearchParams(location.search).get('branch_snapshot') === 'accepted'
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState(() => new URLSearchParams(window.location.search).get('period') || '')
  const [requestId, setRequestId] = useState('')
  const [opening, setOpening] = useState(false)
  const [captureError, setCaptureError] = useState('')
  const [captureContext, setCaptureContext] = useState<BranchContext>({})
  const [contextVersion, setContextVersion] = useState(0)
  const { context } = useV1Session()
  useEffect(() => {
    if (!scope) return
    const controller = new AbortController()
    const params = new URLSearchParams({ organization_scope_id: scope })
    if (recordId) params.set('return_id', recordId)
    void v1<Register>(`/api/v1/branch-kri/returns?${params}`, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setRegister(result)
    }).catch(failure => {
      if (controller.signal.aborted) return
      setError(failure instanceof V1Error && [403, 404].includes(failure.status)
        ? 'This branch return is unavailable to your account.' : 'Branch returns could not be loaded.')
    })
    return () => controller.abort()
  }, [scope, recordId])

  const selected = recordId ? register?.items.find(item => item.id === recordId) : undefined
  const returnParams = new URLSearchParams(window.location.search)
  if (selected) returnParams.set('period', selected.reporting_month)
  const captureClosed = !!selected && Date.now() >= Date.parse(`${selected.deadline}T23:59:59.999+01:00`)
  function exportReturn() {
    if (!selected) return
    const submission = selected.history?.find(entry => entry.action === 'SUBMIT' && entry.response_id === selected.current_response_id)
    if (!submission) return
    const cells = (values: unknown[]) => values.map(value => {
      const text = String(value ?? '')
      const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text
      return `"${safe.replaceAll('"', '""')}"`
    }).join(',')
    const rows = [
      cells(['Reporting month', 'Branch', 'Question revision', 'Policy revision', 'State', 'Question', 'Answer', 'Source', 'What happened', 'Impact', 'Action owner', 'Action due', 'Required action', 'Submitted by', 'Submitted at', 'Availability', 'Workbook column', 'Type', 'Evidence reference', 'CCO / CCM remarks', 'Response revision', 'Additional context', 'Availability reason', 'Evidence response version', 'Evidence artifact', 'Evidence SHA256']),
      ...(selected.definition?.fields ?? submission.observations ?? []).map(field => {
        const item = submission.observations?.find(observation => observation.id === field.id)
        const notApplicable = item?.value.availability==='NOT_APPLICABLE' || !item && 'condition' in field && !!field.condition
        const label = 'label' in field ? field.label : ''
        const id = field.id
        const sourceColumn = 'description' in field ? field.description?.split(' · ')[0] : ''
        const type = 'type' in field ? field.type : ''
        const detail = submission.context?.details?.[id]
        return cells([selected.reporting_month, selected.branch_name, selected.definition_version,
          selected.definition?.score_profile?.version, stateLabel(selected.state), label, notApplicable ? '' : item?.value.text ?? item?.value.values?.join(', '),
          submission.context?.sources?.[field.id] || submission.context?.source, detail?.summary, detail?.impact, detail?.owner, detail?.due, detail?.action,
          submission.actor_name, submission.occurred_at, notApplicable ? 'Not applicable' : item?.value.availability==='UNAVAILABLE' ? 'Unavailable' : item ? 'Reported' : 'Not answered',
          sourceColumn, type, detail?.evidence, submission.context?.remarks, selected.history?.filter(event => event.action === 'SUBMIT').length, detail?.context, item?.value.availability_reason, detail?.document?.response_revision_id, detail?.document?.artifact_id, detail?.document?.sha256])
      }),
    ]
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `branch-kri-${selected.reporting_month}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function openResponse() {
    if (opening || !selected?.can_capture || captureClosed) return
    setOpening(true)
    setCaptureError('')
    try {
      const result = await command<{ request_id: string; context?: BranchContext; context_version?: number }>(`/api/v1/branch-kri/returns/${encodeURIComponent(recordId)}/capture`, {})
      setCaptureContext(result.context ?? {})
      setContextVersion(result.context_version ?? 0)
      setRequestId(result.request_id)
    } catch (failure) {
      setCaptureError(failure instanceof Error ? failure.message : 'The assigned response could not be opened.')
    } finally {
      setOpening(false)
    }
  }
  const periods = [...new Set(register?.items.map(row => row.reporting_month))].sort().reverse()
  const selectedPeriod = period || periods[0] || ''
  const population = register?.items.filter(row => row.reporting_month === selectedPeriod)
  const rows = population?.filter(row =>
    `${row.branch_name} ${row.cycle_name} ${row.respondent_name} ${row.reviewer_name} ${stateLabel(row.state)}`.toLowerCase().includes(search.trim().toLowerCase()))
  const accepted = population?.filter(row => (row.accepted_response_id || row.state === 'ACCEPTED')) ?? []
  const acceptedExceptions = accepted.every(row => row.exceptions !== undefined)
    ? accepted.reduce((sum, row) => sum + (row.exceptions ?? 0), 0) : 'Unavailable'
  const reportingGaps = population?.every(row => row.expected !== undefined && row.completed !== undefined)
    ? population.reduce((sum, row) => sum + (row.expected ?? 0) - ((row.accepted_response_id || row.state === 'ACCEPTED') ? row.completed ?? 0 : 0), 0) : 'Unavailable'

  return <section className={recordId ? 'branch-return-record' : 'rcsa-register'} aria-labelledby="branch-population-heading">
    {recordId ? <header className="risk-heading">
      <div><span className="risk-eyebrow">Branch operations</span>
        <h1 id="branch-population-heading">{selected ? `${selected.branch_name} · Branch KRI` : 'Branch return'}</h1>
        {selected && <p>{periodLabel(selected.reporting_month)} · {selected.cycle_name}</p>}
      </div>
      <div className="risk-actions">{recordId && !selected
        ? <button className="button" disabled title="Loading this return’s reporting period.">All returns</button>
        : <a className="button" href={selected ? `${href}&period=${selected.reporting_month}` : href}>All returns</a>}
        {selected?.can_capture && requestId && <><button type="submit" form="branch-assigned-response" value="draft" formNoValidate className="button">Save draft</button>
          <button type="submit" form="branch-assigned-response" value="review" formNoValidate className="button primary">Review &amp; submit</button></>}
        {selected?.state === 'ACCEPTED' && <button type="button" className="button branch-record-text-action" disabled={!selected.can_correct}
          title={selected.can_correct ? undefined : 'Only the assigned owner can start a correction.'}
          onClick={() => { setCorrectionReason(''); setCorrectionDue(selected.deadline > new Date().toISOString().slice(0,10) ? selected.deadline : new Date(Date.now()+7*86400000).toISOString().slice(0,10)); correction.current?.showModal() }}>Start correction</button>}
        {selected?.current_response_id && <button type="button" className="button branch-record-text-action"
          disabled={!selected.history?.some(entry => entry.action === 'SUBMIT' && entry.response_id === selected.current_response_id)}
          onClick={exportReturn}>Export return</button>}
        <button type="button" className="button" disabled title="Copilot is not connected"><Icon name="form"/>Copilot</button>
        <button type="button" className="button branch-record-text-action" disabled title="Record mentions are not connected"><Icon name="users"/>Mention</button>
      </div>
    </header> : <section className="risk-panel branch-population-hero" aria-labelledby="branch-population-heading">
      <div><span className="risk-eyebrow">Branch operational KRI</span>
        <h2 id="branch-population-heading">Every exception needs an explanation and an owner.</h2>
        <p>Cash, security, fire safety, facilities, customer service, conduct, environment and people — in one branch return.</p></div>
      {periods.length > 0 && <label className="risk-field">KRI period
        <select value={selectedPeriod} onChange={event => {
          setPeriod(event.target.value)
          onPeriodChange?.(event.target.value)
          const url = new URL(window.location.href)
          url.searchParams.set('period', event.target.value)
          window.history.replaceState(null, '', url)
        }}>
          {periods.map(month => <option key={month} value={month}>{periodLabel(month)}</option>)}
        </select>
      </label>}
    </section>}
    {!recordId && <p id="branch-cycle-status" role="status">{status}</p>}
    {!scope ? <p>Choose a reporting branch.</p> : error ? <p role="alert">{error}</p> :
      !register ? <p role="status">Loading branch returns…</p> : recordId ? selected ? <>
        <dl className="branch-return-meta" aria-label="Return details">
          {[
            ['State', stateLabel(selected.state)], ['Owner', selected.respondent_name],
            ['Due', formatBranchDate(selected.deadline)], ['Question revision', selected.definition_version],
            ['Independent reviewer', selected.reviewer_name],
          ].map(([label, value]) => <div key={label}><dt className={label === 'State' ? 'sr-only' : undefined}>{label}</dt><dd>{label === 'State'
            ? <span className={`branch-state branch-state-${selected.state.toLowerCase()}`}>{value}</span> : value}</dd></div>)}
        </dl>
        {selected.program_id && <p className="branch-library-definition">Program context: <a href={`?${new URLSearchParams({screen:'programs',program:selected.program_id,branch_return_to:'?'+returnParams.toString()})}`}>{selected.program_name}</a> · Revision {selected.program_version}</p>}
        {selected.state === 'NEEDS_CORRECTION' && <section className="branch-correction-notice" role="status" aria-label="Requested corrections">
          <Icon name="risk"/><p>{selected.history?.find(entry => ['REQUEST_CORRECTION','START_CORRECTION'].includes(entry.action))?.reason || 'Review the requested corrections before resubmitting.'}</p>
        </section>}
        {selected.accepted_response_id && selected.state !== 'ACCEPTED' && <p className="rcsa-notice">The last accepted revision remains in reports until this correction is independently approved.</p>}
        {selected.can_capture && !reportingSnapshot && context && (requestId
          ? <BranchReturnResponse returnId={recordId} requestId={requestId} actorId={context.actor.id} version={selected.definition_version} definition={selected.definition}
              initialContext={captureContext} initialContextVersion={contextVersion} region={selected.region} directorate={selected.directorate} history={selected.history ?? []} href={`${href}&period=${selected.reporting_month}`}
              priorAnswers={selected.state === 'NEEDS_CORRECTION' ? Object.fromEntries((selected.history?.find(
                entry => entry.action === 'SUBMIT' && entry.response_id === selected.current_response_id,
              )?.observations ?? []).map(item => [item.id, item.value])) : undefined}/>
          : <button type="button" className="button primary" disabled={opening || captureClosed}
            onClick={() => void openResponse()}>{opening ? 'Opening response…' : 'Open assigned response'}</button>)}
        {selected.can_capture && captureClosed && <p role="status">The reporting deadline has passed. This return remains overdue; its response window is closed.</p>}
        {captureError && <p role="alert">{captureError}</p>}
        {(!requestId || reportingSnapshot) && <BranchReturnReview returnId={recordId} scope={scope} version={selected.version}
          responseId={reportingSnapshot ? selected.accepted_response_id : selected.current_response_id} canReview={!reportingSnapshot && selected.can_review} history={selected.history ?? []} definition={selected.definition}
          href={`${href}&period=${selected.reporting_month}`}/>}
      </> : <p role="status">This return is unavailable in the selected branch.</p> : <>
        {population?.length && !register.truncated ? <dl className="branch-return-metrics">
          {[
            ['Accepted returns', `${population.filter(row => (row.accepted_response_id || row.state === 'ACCEPTED')).length} / ${population.length}`, 'Accepted returns in this population'],
            ['Awaiting review', population.filter(row => row.state === 'SUBMITTED').length, 'Submitted returns remain separate'],
            ['Accepted exceptions', acceptedExceptions, 'From the pinned cycle rules'],
            ['Reporting gaps', reportingGaps, 'Unapproved or unanswered observations'],
          ].map(([label, value, detail]) => <div key={label}><dt>{label}</dt><dd>{value}</dd><small>{detail}</small></div>)}
        </dl> : null}
        {!!register.items.length && <div className="branch-return-tools"><label className="risk-field">
          <span className="sr-only">Find a branch, owner or return status</span>
          <input type="search" placeholder="Find a branch, owner or return status" value={search} onChange={event => setSearch(event.target.value)}/></label>
          <span role="status">{rows?.length ?? 0} of {population?.length ?? 0} records</span></div>}
        <div className="risk-panel branch-population-table">
        <header><h2>Reporting population</h2>
          <p>One accountable return per branch and month. Corrections retain the prior accepted version.</p></header>
        {rows?.length ? <div className="risk-register-rows"><table className="risk-register-table">
          <thead><tr>{['Branch / region', 'Accountable owner', 'State', 'Completeness', 'Current return findings', 'Due', 'Action'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.id}>
            <td><strong>{row.branch_name}</strong><small>{row.directorate || 'Directorate not assigned'} · {row.region || 'Region not assigned'}</small><small>{row.cycle_name}</small></td>
            <td data-label="Accountable owner">{row.respondent_name}</td>
            <td data-label="State"><span className={`branch-state branch-state-${row.state.toLowerCase()}`}>{stateLabel(row.state)}</span></td>
            <td data-label="Completeness">{row.completed !== undefined && row.expected !== undefined ? <>
              <strong>{row.completed} / {row.expected}</strong><progress aria-label={`${row.branch_name} completeness`} value={row.completed} max={row.expected || 1}/>
            </> : 'Unavailable'}</td>
            <td data-label="Current return findings">{row.exceptions === undefined ? 'Unavailable'
              : <span className={`branch-state${row.exceptions ? ' branch-state-exception' : ' branch-state-accepted'}`}>{row.exceptions ? `${row.exceptions} exceptions` : 'No recorded exceptions'}</span>}</td>
            <td data-label="Due">{formatBranchDate(row.deadline)}
              {row.state !== 'ACCEPTED' && Date.now() > Date.parse(row.deadline + 'T23:59:59+01:00') && <small className="branch-overdue">Overdue</small>}
            </td>
            <td><a className="button primary" aria-label={`Open return for ${row.cycle_name}`}
              href={`${href}&branch_return=${encodeURIComponent(row.id)}&period=${row.reporting_month}`}>Open return</a></td>
          </tr>)}</tbody>
        </table></div> : <p role="status">{search ? 'No returns match this search.' : 'No reporting returns are available to your account for this branch.'}</p>}
        {register.truncated && <p>Showing the 100 most recent returns.</p>}
        </div>
        <div className="branch-return-bottom">
          <section className="risk-panel"><h2>What happens after submission?</h2>
            <ol className="branch-return-flow">
              <li><strong>Validate</strong><span>Complete the required observations in the pinned question revision.</span></li>
              <li><strong>Review</strong><span>An independent reviewer accepts or requests specific corrections.</span></li>
              <li><strong>Act</strong><span>Follow up accepted exceptions with an accountable owner.</span></li>
            </ol>
          </section>
          <section className="risk-panel"><h2>Question and policy provenance</h2>
            <p>All 51 question texts match Branch KRI .xlsx, sheet “Branch KRI November ’25”, columns D–BB. Operational interpretation and approved threshold policies remain pending.</p>
            <a className="button" href={`${href}&kri=library`}>Inspect the question library</a>
          </section>
        </div>
      </>}
    <dialog ref={correction} className="branch-library-dialog" aria-labelledby="start-correction-title">
      <h2 id="start-correction-title">Start a correction?</h2><p>The accepted revision remains in reports until the correction is reviewed.</p>
      <form onSubmit={event => { event.preventDefault(); if (!selected || correcting) return; setCorrecting(true); void command(`/api/v1/branch-kri/returns/${encodeURIComponent(selected.id)}/correction`, { organization_scope_id: scope, expected_version: selected.version, reason: correctionReason.trim(), submission_deadline: correctionDue }).then(() => location.reload()).catch(failure => { setError(failure instanceof Error ? failure.message : 'The correction could not be started.'); setCorrecting(false) }) }}>
        <label className="risk-field">Reason for correction<textarea required minLength={10} maxLength={2000} value={correctionReason} onChange={event => setCorrectionReason(event.target.value)}/></label>
        <label className="risk-field">Correction deadline<input type="date" required value={correctionDue} onChange={event => setCorrectionDue(event.target.value)}/></label>
        {error && <p role="alert">{error}</p>}
        <div className="risk-dialog-actions"><button className="button" type="button" disabled={correcting} onClick={() => correction.current?.close()}>Cancel</button><button className="button primary" disabled={correcting || correctionReason.trim().length<10}>Start correction</button></div>
      </form>
    </dialog>
  </section>
}
