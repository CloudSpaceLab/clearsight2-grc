import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useV1Session } from '../programs/V1Session'
import { command } from '../programs/v1Client'
import { Icon } from '../../shared/Icons'
import { useWorkspaceTabs } from '../../shared/useWorkspaceTabs'
import { VendorHeading, VendorMetric, VendorPanel, VendorReadState } from './VendorUi'
import { date, endOfDay, intakeStatuses, label, matchesScope, useVendorRead, vendorBase, vendorPath } from './vendorModel'
import type { Engagement, Page, VendorWork } from './vendorModel'
import { VendorEngagement } from './VendorEngagement'
import { VendorAssessmentPortfolio, VendorDocumentInventory } from './VendorCollections'
import { intakeDefaults, readIntakeDrafts, removeIntakeDraft, writeIntakeDraft } from './vendorIntakeDrafts'
import './vendors.css'
import './vendorShell.css'

const portfolioViews = ['Engagements', 'Onboarding', 'Review checkpoints', 'Suspended & exited', 'Assessments', 'Documents'] as const
type PortfolioView = typeof portfolioViews[number]
const viewKeys: Record<PortfolioView, string> = { Engagements: 'engagements', Onboarding: 'onboarding', 'Review checkpoints': 'review', 'Suspended & exited': 'inactive', Assessments: 'assessments', Documents: 'documents' }
const steps = ['Supplier & people', 'Service & scope', 'Due diligence plan', 'Check & submit'] as const
const stages = ['Prepare the dossier', 'Confirm & approve', 'Complete due diligence', 'Review activation']

function vendorURL(view = 'Engagements', id = '', tab = '') {
  const query = new URLSearchParams({ screen: 'vendors' })
  if (view !== 'Engagements') query.set('vendor_view', viewKeys[view as PortfolioView] ?? view.toLowerCase())
  if (id) query.set('vendor', id)
  if (tab) query.set('tab', tab)
  return '?' + query
}

export function VendorsWorkspace({ enabled }: { enabled: boolean }) {
  const { context, loading } = useV1Session()
  const params = new URLSearchParams(window.location.search)
  const id = params.get('vendor')
  useEffect(() => {
    const title = document.title
    document.title = 'ClearSight 2 — Vendors'
    return () => { document.title = title }
  }, [])
  const view = params.get('vendor_view')
  const draftId = params.get('vendor_draft') ?? ''
  if (!enabled || !context) return <div className="vendor-workspace">
    <VendorHeading eyebrow="Third-party risk" title="Vendor relationships" description={enabled ? 'Sign in to view vendor relationships for your legal entity.' : 'Connect the v1 backend to view vendor relationships.'}/>
    {enabled && loading && <p role="status">Checking your session…</p>}
  </div>
  const draftKey = 'clearsight.vendor.intake.v1.' + JSON.stringify([context.tenant.id, context.legal_entity.id, context.actor.id])
  return <div className="vendor-workspace">
    {view === 'address-evidence' ? <VendorAddressEvidence key={context.actor.id} requestId={params.get('request') ?? ''}/>
      : view === 'intake' ? <VendorIntake key={(id || 'new') + ':' + draftId} supplierId={id || ''} entity={context.legal_entity.id} entityName={context.legal_entity.name} actorName={context.actor.name} draftKey={draftKey} draftId={draftId}/>
      : id ? <VendorEngagement key={id} id={id} view={view} context={context} url={vendorURL}/>
      : <VendorPortfolio entity={context.legal_entity.id} entityName={context.legal_entity.name} actor={context.actor} initialView={portfolioViews.find(tab => viewKeys[tab] === view) || 'Engagements'} draftKey={draftKey}/>}
  </div>
}

function VendorAddressEvidence({ requestId }: { requestId: string }) {
  const read = useVendorRead<{ request_id: string; submitted_at: string; answers: Record<string, { text?: string; artifact_ids?: string[] }> }>(
    requestId ? '/api/v1/evidence/requests/' + encodeURIComponent(requestId) + '/review-submission' : undefined,
  )
  const response = read.data?.request_id === requestId && read.data.answers.verification_result ? read.data : undefined
  const fields = [
    ['verification_result', 'Address verification result'], ['verification_method', 'Verification method'],
    ['checked_on', 'Date checked'], ['source_contact', 'Source checked'], ['staff_attestation', 'Staff confirmation'],
  ] as const
  return <>
    <VendorHeading eyebrow="Vendor evidence" title="Address verification response" description="Submitted address check for independent review." actions={<a className="button" href={vendorURL()}>Vendor relationships</a>}/>
    <VendorPanel title="Submitted evidence">
      <VendorReadState {...read}/>
      {!requestId && <p>No evidence request was specified.</p>}
      {read.data && !response && <p>This request does not contain an address verification response.</p>}
      {response && <>
        <p>Submitted {date(response.submitted_at)}</p>
        <dl className="vendor-facts">
          {fields.map(([field, title]) => <div key={field}><dt>{title}</dt><dd>{response.answers[field]?.text ?? 'Not recorded'}</dd></div>)}
          <div><dt>Supporting files</dt><dd>{response.answers.address_evidence?.artifact_ids?.length ?? 0} attached</dd></div>
        </dl>
      </>}
    </VendorPanel>
  </>
}

function VendorPortfolio({ entity, entityName, actor, initialView: view, draftKey }: {
  entity: string; entityName: string; actor: { id: string; name: string }; initialView: PortfolioView; draftKey: string
}) {
  const [search, setSearch] = useState('')
  const [checkpointFilter, setCheckpointFilter] = useState('scheduled')
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState('')
  const [previous, setPrevious] = useState<string[]>([])
  function select(next: PortfolioView) {
    if (next === view) return
    window.history.pushState(null, '', vendorURL(next))
    window.dispatchEvent(new PopStateEvent('popstate'))
  }
  const tabs = useWorkspaceTabs(portfolioViews, view, select)
  const params = new URLSearchParams({ limit: '25', legal_entity_id: entity })
  if (query) params.set('search', query)
  if (cursor) params.set('cursor', cursor)
  const register = useVendorRead<Page<Engagement>>(vendorBase + '?' + params)
  const rows = register.data?.items ?? []
  const wrongScope = rows.some(row => !matchesScope(row, entity))
  const visible = wrongScope ? [] : rows
  const today = new Date().setUTCHours(0, 0, 0, 0)
  const reviewHorizon = today + 31 * 86_400_000
  const inactive = visible.filter(row => ['SUSPENDED', 'TERMINATED'].includes(row.relationship.status))
  const checkpointRows = visible.filter(({ relationship }) => relationship.status !== 'TERMINATED')
    .map(row => ({ ...row, checkpointAt: Date.parse(row.relationship.renewal_at ?? '') }))
  const checkpoints = checkpointRows.filter(row => Number.isFinite(row.checkpointAt)).sort((a, b) => a.checkpointAt - b.checkpointAt)
  const due = checkpoints.filter(row => row.checkpointAt < reviewHorizon)
  const unscheduled = checkpointRows.filter(row => !Number.isFinite(row.checkpointAt))
  const selectedCheckpoints = checkpointFilter === 'due' ? due : checkpointFilter === 'unscheduled' ? unscheduled : checkpoints
  const onboarding = visible.filter(row => intakeStatuses.has(row.relationship.status))
  const filtered = view === 'Onboarding' ? onboarding : view === 'Review checkpoints' ? selectedCheckpoints : view === 'Suspended & exited' ? inactive : visible
  const showRegister = view !== 'Assessments' && view !== 'Documents'
  const drafts = view === 'Onboarding' ? readIntakeDrafts(draftKey) : []
  const count = (value: number) => register.data && !wrongScope ? value : '—'
  return <>
    {view !== 'Onboarding' && <section className="vendor-banner vendor-banner-portfolio"><div><p className="vendor-eyebrow">First-time supplier or new service?</p><h2>Start with a complete onboarding dossier</h2><p>Named supplier contact, accountable service owner, questionnaire assignments and reviewed documents.</p></div><button className="button" onClick={() => select('Onboarding')}>Open onboarding</button></section>}
    <VendorHeading eyebrow="Third-party risk" title={view === 'Onboarding' ? 'Vendor onboarding' : 'Vendor relationships'} description={view === 'Onboarding' ? 'Prepare a service relationship, complete due diligence and check activation readiness.' : 'Suppliers, service engagements and assurance reviews.'} actions={<><a className="button primary" href={vendorURL('intake')}><Icon name="plus"/> Onboard a vendor</a>{view === 'Onboarding' && <button className="button vendor-quiet" onClick={() => select('Engagements')}>All engagements</button>}</>}/>
    {view === 'Onboarding' ? <div className="vendor-metrics vendor-stages">{stages.map((stage, index) => <article className="vendor-panel" key={stage}><span className="vendor-eyebrow">{String(index + 1).padStart(2, '0')}</span><h3>{stage}</h3><p>{[
      'Record the supplier and the service boundary.',
      'Confirm which service and legal entity are on record.',
      'Review submitted answers and documents.',
      'Review the gates for the service.',
    ][index]}</p></article>)}</div> : <div className="vendor-metrics vendor-portfolio-metrics">
      <VendorMetric icon="chart" title="Scoped suppliers" value={count(new Set(visible.map(row => row.vendor.id)).size)} note={register.data && !wrongScope ? visible.length + ' service engagements on this page' : 'Service engagements on this page'}/>
      <VendorMetric icon="chart" title="Onboarding" value={count(onboarding.length)} note="Proposed and under-review services on this page"/>
      <VendorMetric icon="clock" title="Reviews due in 30 days" value={count(due.length)} note="Includes overdue checkpoints on this page"/>
      <VendorMetric icon="chart" title="Suspended / exited" value={count(inactive.length)} note="Inactive service records on this page"/>
    </div>}
    <div className="vendor-tabs" role="tablist" aria-label="Vendor portfolio" onKeyDown={tabs.onKeyDown}>
      {portfolioViews.map((tab, index) => <button key={tab} ref={tabs.refAt(index)} role="tab" id={'vendor-tab-' + index} aria-selected={view === tab} aria-controls="vendor-portfolio-content" tabIndex={view === tab ? 0 : -1} onClick={() => select(tab)}>{tab}</button>)}
    </div>
    <div role="tabpanel" id="vendor-portfolio-content" aria-labelledby={'vendor-tab-' + portfolioViews.indexOf(view)}>
      {view === 'Onboarding' && <>
        <VendorPanel title="Your saved drafts" description="Drafts are available to your account in this browser tab.">
          {drafts.length ? <ul className="vendor-records">{drafts.map(draft => <li key={draft.id}>
            <div><strong>{draft.values.service_name || draft.values.legal_name || 'New vendor intake'}</strong><small>Step {draft.step + 1} of {steps.length} · Saved {date(draft.updatedAt)}</small></div>
            <a className="button" href={vendorURL('intake', draft.supplierId) + '&vendor_draft=' + encodeURIComponent(draft.id)}>Resume draft</a>
          </li>)}</ul> : <p>No intake drafts are saved in this tab.</p>}
        </VendorPanel>
        <VendorPanel title="Onboarding dossiers"><p>Open an existing service below to review its available dossier details and due diligence.</p></VendorPanel>
      </>}
      {view !== 'Documents' && <form className="vendor-toolbar" role="search" aria-label="Vendor engagement filters" onSubmit={event => { event.preventDefault(); setQuery(search.trim()); setCursor(''); setPrevious([]) }}>
        <label><Icon name="search"/><input type="search" enterKeyHint="search" aria-label="Search suppliers or engagements" placeholder="Search supplier or service" value={search} onChange={event => setSearch(event.target.value)}/></label>
        <button className="vendor-search-submit" type="submit">Search</button>
        <span role="status">{register.data && !wrongScope ? `${filtered.length} of ${visible.length} records on this page` : entityName}</span>
      </form>}
      {view !== 'Documents' && <VendorReadState {...register} error={wrongScope ? new Error('Vendor records did not match your legal entity.') : register.error}/>}
      {showRegister && register.data && !wrongScope && <VendorPanel title={view === 'Engagements' ? 'Service engagements' : view === 'Onboarding' ? 'Complete existing onboarding records' : view} description={view === 'Review checkpoints' ? 'Scheduled service review dates, earliest first. Open a service to see its review history.' : view === 'Suspended & exited' ? 'Services with a recorded suspension or completed exit. Open a service to see its lifecycle and review history.' : 'Open the relationship or review its next checkpoint.'}>
        {view === 'Review checkpoints' && <div className="vendor-inventory-filters"><label>Checkpoint status
          <select value={checkpointFilter} onChange={event => setCheckpointFilter(event.target.value)}>
            <option value="scheduled">All scheduled</option>
            <option value="due">Due within 30 days or overdue</option>
            <option value="unscheduled">Unscheduled</option>
          </select>
        </label></div>}
        {!!filtered.length ? <table className="vendor-table vendor-register-table">
          <colgroup><col/><col/><col/><col/><col/></colgroup>
          <thead><tr>{['Supplier / service', 'Location / owner', 'Lifecycle', 'Review checkpoint'].map(name => <th scope="col" key={name}>{name}</th>)}<th scope="col" aria-label="Actions"/></tr></thead>
          <tbody>{filtered.map(({ relationship: r, vendor }) => <tr key={r.id}>
            <th scope="row"><strong>{vendor.legal_name}</strong><small>{r.service_name}</small>{view === 'Review checkpoints' && <span className="vendor-pill" data-criticality={r.criticality}>{label(r.criticality)}</span>}</th>
            <td data-label="Location / owner"><div>{entityName}<small>{r.business_owner_principal_id === actor.id ? actor.name : r.business_owner_principal_id ? 'Owner name unavailable' : 'Unassigned'}</small></div></td>
            <td data-label="Lifecycle"><span className="vendor-pill" data-status={r.status}>{label(r.status)}</span></td>
            <td data-label="Review checkpoint"><div><span>{date(r.renewal_at)}</span>{view === 'Review checkpoints' && <small>{!Number.isFinite(Date.parse(r.renewal_at ?? '')) ? 'Unscheduled' : Date.parse(r.renewal_at!) < today ? 'Overdue' : Date.parse(r.renewal_at!) < reviewHorizon ? 'Due soon' : 'Upcoming'}</small>}</div></td>
            <td><div className="vendor-actions"><a className="button" href={vendorURL(view === 'Onboarding' ? 'dossier' : 'Engagements', r.id)} aria-label={'Open ' + r.service_name}>Open</a>
              {['Engagements','Review checkpoints','Suspended & exited'].includes(view) && <a className="button vendor-quiet" href={vendorURL('review', r.id)} aria-label={'Review history for ' + r.service_name}>Review history</a>}</div></td>
          </tr>)}</tbody>
        </table> : view === 'Suspended & exited' ? <>
          <p role="status">{query ? 'No suspended or exited services match your search on this page.' : 'No suspended or exited services on this page.'}</p>
          <button className="button" type="button" onClick={() => {
            if (query) {
              setSearch('')
              setQuery('')
              setCursor('')
              setPrevious([])
            } else {
              select('Engagements')
            }
          }}>{query ? 'Clear search' : 'View all engagements'}</button>
        </> : <p role="status">{view === 'Review checkpoints' ? (checkpointFilter === 'due' ? 'No checkpoints due within 30 days or overdue on this page.' : checkpointFilter === 'unscheduled' ? 'No engagements without a scheduled checkpoint on this page.' : 'No scheduled review checkpoints on this page.') : `No ${view === 'Onboarding' ? 'proposed or under-review engagements' : 'matching engagements'} on this page.`}</p>}
      </VendorPanel>}
      {view === 'Assessments' && register.data && !wrongScope && <VendorAssessmentPortfolio engagements={visible} open={id => vendorURL('assessment', id)}/>}
      {view !== 'Documents' && register.data && !wrongScope && (previous.length > 0 || register.data.next_cursor) && <div className="vendor-actions">
          {previous.length > 0 && <button className="button" onClick={() => { setCursor(previous.at(-1) || ''); setPrevious(previous.slice(0, -1)) }}>Previous page</button>}
          {register.data.next_cursor && <button className="button" onClick={() => { setPrevious([...previous, cursor]); setCursor(register.data?.next_cursor || '') }}>Next page</button>}
      </div>}
      {view === 'Assessments' && register.data && !wrongScope && <PortfolioRequests engagements={visible}/>}
      {view === 'Documents' && <VendorDocumentInventory openVendor={id => vendorURL('documents', id)}/>}
    </div>
  </>
}

function PortfolioRequests({ engagements }: { engagements: Engagement[] }) {
  const [selection, setSelection] = useState({ id: '', cursor: '' })
  const id = engagements.some(row => row.relationship.id === selection.id) ? selection.id : ''
  const params = new URLSearchParams({ limit: '25', relationship_id: id })
  if (selection.cursor) params.set('cursor', selection.cursor)
  const requests = useVendorRead<Page<VendorWork>>(id ? '/api/v1/vendor-work?' + params : undefined)
  const work = (requests.data?.items ?? []).filter(row => row.relationship_id === id)
  return <VendorPanel title="Supplier response requests">
    {engagements.length > 0 ? <div className="vendor-inventory-filters"><label>Service engagement<select value={id} onChange={event => setSelection({ id: event.target.value, cursor: '' })}>
      <option value="">Choose a service</option>
      {engagements.map(({ relationship, vendor }) => <option key={relationship.id} value={relationship.id}>{vendor.legal_name} · {relationship.service_name}</option>)}
    </select></label></div> : <p>No services are available on this page.</p>}
    <VendorReadState {...requests}/>
    {id && requests.data && (work.length ? <ul className="vendor-records">{work.map(row =>
      <li key={row.id}><div><strong>{row.purpose}</strong><small>{label(row.state)} · Due {date(row.due_at)}</small></div><a className="button" href={vendorURL('requests', id)}>Open requests</a></li>)}</ul> : <p>No supplier work requests for this service.</p>)}
    {id && requests.data?.next_cursor && <button className="button" onClick={() => setSelection({ id, cursor: requests.data?.next_cursor || '' })}>Next requests</button>}
  </VendorPanel>
}

const intakeGuide = [
  ['One supplier, separate service relationships', 'Start with the legal supplier and a named person', 'Reuse an existing supplier identity when adding another service. Add the supplier’s email when you send their due diligence questionnaire.'],
  ['Service-specific accountability', 'Define the service and its internal owner', 'Criticality and due diligence apply to this specific service.'],
  ['Due diligence plan', 'Set the due-diligence requirements, people and dates', 'Once the engagement is saved, choose an active questionnaire and set the review deadline in due diligence.'],
  ['Review the intake', 'Check the supplier and service details', 'Saving records a proposed engagement. Begin due diligence from the engagement after it is saved.'],
] as const

function VendorIntake({ supplierId, entity, entityName, actorName, draftKey, draftId }: { supplierId: string; entity: string; entityName: string; actorName: string; draftKey: string; draftId: string }) {
  const [initial] = useState(() => readIntakeDrafts(draftKey).find(item => item.id === draftId && item.supplierId === supplierId))
  const [id] = useState(() => initial?.id ?? crypto.randomUUID())
  const [savedAt, setSavedAt] = useState(initial?.updatedAt ?? '')
  const [step, setStep] = useState(initial?.step ?? 0)
  const [stepLabel, stepTitle, stepDescription] = intakeGuide[step] ?? intakeGuide[0]
  const [draft, setDraft] = useState(initial?.values ?? intakeDefaults)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const source = useVendorRead<Engagement>(supplierId ? vendorPath(supplierId) : undefined)
  const supplier = source.data && matchesScope(source.data, entity) && source.data.relationship.id === supplierId ? source.data.vendor : undefined
  const [finding, setFinding] = useState(false)
  const [supplierSearch, setSupplierSearch] = useState('')
  const candidates = useVendorRead<Page<Engagement>>(finding && supplierSearch ? vendorBase + '?' + new URLSearchParams({ search: supplierSearch, limit: '25' }) : undefined)
  const suppliers = [...new Map((candidates.data?.items ?? [])
    .filter(row => matchesScope(row, entity))
    .map(row => [row.vendor.id, row])).values()]
  const submitLock = useRef(false)
  const field = (key: keyof typeof draft, name: string, required = false, type = 'text') => <label>{name}<input type={type} required={required} value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })}/></label>
  function saveDraft(next: number, exit = false) {
    try {
      const updatedAt = new Date().toISOString()
      writeIntakeDraft(draftKey, { id, supplierId, step: next, values: draft, updatedAt })
      setSavedAt(updatedAt)
      if (exit) window.location.assign(vendorURL('Onboarding'))
      else if (!draftId) window.history.replaceState(null, '', vendorURL('intake', supplierId) + '&vendor_draft=' + encodeURIComponent(id))
    } catch {
      if (exit) setError('The browser could not save this draft. Keep this intake open to preserve your entries.')
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if ((step === 0 && !supplier && !draft.legal_name.trim()) || (step === 1 && !draft.service_name.trim())) {
      setError('Enter a name before continuing.')
      return
    }
    if (step < 3) { saveDraft(step + 1); setStep(step + 1); requestAnimationFrame(() => heading.current?.focus()); return }
    if (submitLock.current || (supplierId && !supplier)) return
    submitLock.current = true
    setBusy(true)
    try {
      const values = Object.fromEntries(Object.entries(draft).map(([name, value]) => [name, value.trim()]))
      const saved = await command<Engagement>(vendorBase, { ...values, legal_name: supplier?.legal_name || values.legal_name, existing_relationship_id: supplierId || undefined, effective_from: draft.effective_from ? draft.effective_from + 'T00:00:00Z' : undefined, renewal_at: endOfDay(draft.renewal_at) })
      if (!matchesScope(saved, entity)) throw Error('The saved response did not match your legal entity. Check the register before resubmitting.')
      removeIntakeDraft(draftKey, id)
      window.location.assign(vendorURL('dossier', saved.relationship.id))
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the engagement.'); submitLock.current = false; setBusy(false) }
  }
  return <>
    <VendorHeading eyebrow="Third-party risk" title="Onboard a vendor" description="Prepare a service dossier before assigning due diligence." actions={<a className="button vendor-quiet" href={vendorURL('Onboarding')}>Back to onboarding</a>}/>
    {supplierId && !supplier && <VendorReadState {...source} error={source.data ? new Error('This supplier is unavailable in your legal entity.') : source.error}/>}
    {(!supplierId || supplier) && <>
      <ol className="vendor-steps" aria-label="Onboarding steps">{steps.map((name, index) => <li key={name}><button type="button" aria-current={index === step ? 'step' : undefined} disabled={index > step || busy} onClick={() => setStep(index)}><span aria-hidden="true">{index + 1}</span>{name}</button></li>)}</ol>
      <form className="vendor-panel vendor-form vendor-intake" onSubmit={submit}>
        <div className="vendor-step-meta"><strong>Step {step + 1} of {steps.length}</strong><span>{savedAt ? 'Saved in this tab · ' + date(savedAt) : 'Draft started · not submitted'}</span></div>
        <div className="vendor-intake-lead"><p className="vendor-eyebrow">{stepLabel}</p><h2 ref={heading} tabIndex={-1}>{stepTitle}</h2><p>{stepDescription}</p></div>
        {step === 0 && <>{supplier ? <div className="vendor-actions"><p>Existing supplier <strong>{supplier.legal_name}</strong></p><a className="button" href={vendorURL('intake')}>Use a different supplier</a></div> : <><div className="vendor-fields">
          {field('legal_name', 'Legal supplier name', true)}{field('jurisdiction', 'Country of registration')}{field('registration_ref', 'Registration / supplier reference (optional)')}{field('website_domain', 'Website (optional)')}{field('trading_name', 'Trading name (optional)')}{field('registered_address', 'Registered address (optional)')}
        </div><button className="button" type="button" disabled={!draft.legal_name.trim()} onClick={() => { setSupplierSearch(draft.legal_name.trim()); setFinding(true) }}>Find existing supplier</button>
        {finding && <VendorReadState {...candidates}/>}
        {finding && candidates.data && <div className="vendor-actions">{suppliers.length ? suppliers.map(candidate => <a key={candidate.vendor.id} className="button" href={vendorURL('intake', candidate.relationship.id)}>Use {candidate.vendor.legal_name}</a>) : <p>No matching suppliers on the first page.</p>}</div>}
        </>}<div className="vendor-intake-subsection"><h3>External supplier respondent</h3><p>Assign the recipient from due diligence after saving the engagement.</p></div></>}
        {step === 1 && <div className="vendor-fields">
          {field('service_name', 'Service name', true)}<label>Accountable legal entity<input readOnly value={entityName}/></label><label>Accountable internal owner<input readOnly value={actorName}/></label>
          <label>Criticality<select value={draft.criticality} onChange={event => setDraft({ ...draft, criticality: event.target.value })}><option value="STANDARD">Standard</option><option value="IMPORTANT">Important</option><option value="CRITICAL">Critical</option></select></label>
          <label>Privacy role<select value={draft.privacy_role} onChange={event => setDraft({ ...draft, privacy_role: event.target.value })}><option value="NONE">None</option><option value="PROCESSOR">Processor</option><option value="JOINT_CONTROLLER">Joint controller</option></select></label>
          {field('effective_from', 'Proposed start', false, 'date')}{field('renewal_at', 'Renewal date', false, 'date')}
        </div>}
        {step === 2 && <div className="vendor-plan-cards">
          <VendorPanel title="Applicable requirements"><p>Requirement selection and exclusions are unavailable during intake.</p></VendorPanel>
          <VendorPanel title="Named questionnaires"><p>Choose the questionnaire and assign the recipient in the engagement’s due diligence workspace.</p></VendorPanel>
          <VendorPanel title="Required documents"><p>Documents attached to the assessment appear in the engagement’s Documents view.</p></VendorPanel>
        </div>}
        {step === 3 && <dl className="vendor-facts">
          <div><dt>Supplier</dt><dd>{supplier?.legal_name || draft.legal_name}</dd></div><div><dt>Service</dt><dd>{draft.service_name}</dd></div>
          <div><dt>Legal entity</dt><dd>{entityName}</dd></div><div><dt>Criticality</dt><dd>{label(draft.criticality)}</dd></div>
          <div><dt>Privacy role</dt><dd>{label(draft.privacy_role)}</dd></div><div><dt>Renewal</dt><dd>{date(draft.renewal_at)}</dd></div>
        </dl>}
        {error && <p role="alert">{error}</p>}
        <div className="vendor-actions vendor-intake-footer">
          <button className="button vendor-quiet" type="button" disabled={busy} onClick={() => saveDraft(step, true)}>Save & exit</button>
          {!!step && <button className="button" type="button" disabled={busy} onClick={() => setStep(step - 1)}>Back</button>}
          <button className="button primary" disabled={busy}>{busy ? 'Saving…' : step === 3 ? 'Save proposed engagement' : 'Continue'}</button>
        </div>
      </form>
    </>}
  </>
}
