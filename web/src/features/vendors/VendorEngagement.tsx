import { useState } from 'react'
import { V1Error } from '../programs/v1Client'
import type { V1Context } from '../programs/v1Client'
import { VendorHeading, VendorMetric, VendorPanel, VendorReadState, VendorRecordTable } from './VendorUi'
import { assessmentPath, date, intakeStatuses, label, matchesScope, useVendorRead, vendorBase, vendorPath } from './vendorModel'
import type { Activation, AssessmentReview, CurrentAssessment, Engagement, Link, Page, SupplierRequest, VendorWork } from './vendorModel'
import { AssessmentActions, AssessmentDocuments, VendorCommandForm } from './VendorAssessment'
import { VendorDocumentInventory } from './VendorCollections'
import { PrepareVendorWork, VendorCaptureLink, VendorWorkActions } from './VendorWorkActions'

type VendorURL = (view?: string, id?: string, tab?: string) => string
const dossierTabs = [['Dossier', 'overview'], ['Assessments', 'assessments'], ['Documents', 'documents'], ['History', 'history']] as const

export function VendorEngagement({ id, view, context, url }: { id: string; view: string | null; context: V1Context; url: VendorURL }) {
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState('')
  const base = vendorPath(id)
  const record = useVendorRead<Engagement>(base, revision)
  const refresh = (message: string) => { setNotice(message); setRevision(previous => previous + 1) }
  const engagement = record.data
  if (!engagement || !matchesScope(engagement, context.legal_entity.id) || engagement.relationship.id !== id) {
    return <><VendorHeading eyebrow="Vendor engagement" title="Service engagement" description="Open a relationship in your signed-in legal entity." actions={<a className="button" href={url()}>Back to vendor relationships</a>}/><VendorReadState {...record} error={engagement ? new Error('The vendor record did not match this relationship or legal entity.') : record.error}/></>
  }
  return <>{notice && <p role="status" className="vendor-notice">{notice}</p>}<EngagementContent key={id} engagement={engagement} view={view} context={context} url={url} refresh={refresh}/></>
}

function EngagementContent({ engagement, view, context, url, refresh }: { engagement: Engagement; view: string | null; context: V1Context; url: VendorURL; refresh: (message: string) => void }) {
  const { vendor, relationship: relationship } = engagement
  const id = relationship.id
  const base = vendorPath(id)
  const pinnedAssessment = view === 'assessment' ? new URLSearchParams(window.location.search).get('vendor_assessment') : null
  const current = useVendorRead<CurrentAssessment>(pinnedAssessment ? assessmentPath(pinnedAssessment) : base + '/assessments/current')
  const isDossier = view === 'dossier'
  const isOverview = !view || view === 'engagement'
  const requestedTab = new URLSearchParams(window.location.search).get('tab')
  const tab = dossierTabs.find(([, key]) => key === requestedTab)?.[1] ?? 'overview'
  const needsReview = isOverview || isDossier || view === 'requests' || view === 'documents' || view === 'assessment' || view === 'review'
  const links = useVendorRead<Page<Link>>(isOverview || isDossier || view === 'review' ? base + '/links?limit=25' : undefined)
  const programCount = links.data?.items.filter(link => link.state === 'ACTIVE' && link.target_type === 'PROGRAM').length
  const [assessmentRevision, setAssessmentRevision] = useState(0)
  const [assessmentNotice, setAssessmentNotice] = useState('')
  const [captureLink, setCaptureLink] = useState('')
  const changed = (message: string) => { setAssessmentNotice(message); current.retry(); setAssessmentRevision(n => n + 1) }
  const found = current.data?.assessment
  const assessment = found?.relationship_id === id && found.tenant_id === relationship.tenant_id && found.legal_entity_id === context.legal_entity.id &&
    (!pinnedAssessment || found.id === pinnedAssessment) ? found : undefined
  const currentError = found && !assessment ? new Error('The assessment does not belong to this service.') : current.error
  const noAssessment = !pinnedAssessment && currentError instanceof V1Error && currentError.status === 404
  const read = useVendorRead<AssessmentReview>(assessment && needsReview ? assessmentPath(assessment.id) : undefined, assessmentRevision)
  const detail = read.data?.assessment.id === assessment?.id && read.data?.assessment.relationship_id === id ? read.data : undefined
  const onboarding = intakeStatuses.has(relationship.status)
  const activation = useVendorRead<Activation>(onboarding ? base + '/activation' : undefined)
  const gates = activation.data?.relationship?.id === id && activation.data.relationship.version === relationship.version ? activation.data : undefined
  const activationError = activation.data && !gates ? new Error('The service changed. Reload the engagement before reviewing activation.') : activation.error
  const owner = relationship.business_owner_principal_id
  const ownerName = owner === context.actor.id ? context.actor.name : owner ? 'Name unavailable' : 'Unassigned'
  const facts = <dl className="vendor-facts">
    <div><dt>Supplier</dt><dd>{vendor.legal_name}</dd></div><div><dt>Relationship owner</dt><dd>{ownerName}</dd></div>
    <div><dt>Legal entity</dt><dd>{context.legal_entity.name}</dd></div><div><dt>Privacy role</dt><dd>{label(relationship.privacy_role)}</dd></div>
    <div><dt>Registration reference</dt><dd>{vendor.registration_ref || 'Not recorded'}</dd></div><div><dt>Effective from</dt><dd>{date(relationship.effective_from)}</dd></div>
  </dl>
  const activationPanel = onboarding && <VendorPanel title={view === 'review' ? 'Activation review' : 'Onboarding gates'}>
    <VendorReadState {...activation} error={activationError}/>
    {view !== 'review' && <dl className="vendor-gate-summary">
      <div><dt>Service recorded</dt><dd><span className="vendor-pill" data-conclusion="SATISFACTORY">Complete</span></dd></div>
      <div><dt>Assurance program</dt><dd><span className="vendor-pill">{programCount ? 'Created' : !links.data || links.data.next_cursor ? 'Unavailable' : 'No active link'}</span></dd></div>
      <div><dt>Activation checks</dt><dd><span className="vendor-pill" data-conclusion={gates ? gates.eligible ? 'SATISFACTORY' : 'INCONCLUSIVE' : undefined}>{gates ? gates.eligible ? 'Complete' : 'Pending' : 'Unavailable'}</span></dd></div>
      <div><dt>Activation</dt><dd><span className="vendor-pill" data-status={relationship.status}>{relationship.status === 'PROPOSED' || relationship.status === 'UNDER_REVIEW' ? 'Not approved' : label(relationship.status)}</span></dd></div>
    </dl>}
    {view === 'review' && gates && <>
      {gates.policy?.policy_number !== undefined && <p>Activation policy {gates.policy.policy_number}</p>}
      {(gates.gates ?? []).length ? <ul className="vendor-records">{gates.gates.map(gate => <li key={gate.code}><div><strong>{label(gate.code)}</strong><p>{gate.explanation}</p></div><span className="vendor-pill">{gate.satisfied ? 'Met' : 'Open'}</span></li>)}</ul> : <p>No activation checks were returned for this service.</p>}
      {view === 'review' && gates.eligible && intakeStatuses.has(relationship.status) && <VendorCommandForm action="Activate service" endpoint={base + '/activate'} build={values => ({ expected_version: relationship.version, intended_effective_at: new Date().toISOString(), rationale: String(values.get('rationale')).trim() })} onSaved={refresh} success="Service activation recorded.">
        <label>Activation rationale<textarea name="rationale" required/></label>
      </VendorCommandForm>}
    </>}
    {view !== 'review' && <a className="button" href={url('review', id)}>Review activation</a>}
  </VendorPanel>
  const title = isDossier || isOverview ? relationship.service_name : view === 'requests' ? 'Supplier response requests' : view === 'documents' ? 'Vendor documents' : view === 'review' ? 'Service review & lifecycle' : 'Service due diligence'
  const requestDocuments = detail ? <AssessmentDocuments detail={detail} changed={changed} readOnly={isOverview || view === 'requests' || view === 'assessment'} title={isOverview ? 'Documents' : 'Requested documents'}/>
    : <VendorPanel title={isOverview ? 'Documents' : 'Requested documents'} description="Supporting evidence for the current assessment.">
      <VendorReadState {...current} error={noAssessment ? undefined : currentError}/>
      {assessment && <VendorReadState {...read} error={read.data && !detail ? new Error('The assessment response does not match this service.') : read.error}/>}
      {noAssessment && <p>Start due diligence for this service to collect assessment documents.</p>}
    </VendorPanel>
  const intakeHistory = <VendorPanel title="Intake history & review receipts"><p>Service revision {relationship.version} · Updated {date(relationship.updated_at)}</p><p>Separate intake decisions and submitted dossier revisions are unavailable.</p></VendorPanel>
  const assessmentHistory = <VendorPanel title="Due diligence history" description="Request rounds and decisions from the current assessment.">
    <VendorReadState {...current} error={noAssessment ? undefined : currentError}/>
    {assessment && <VendorReadState {...read}/>}
    {noAssessment && <p>Due diligence has yet to start for this service.</p>}
    {assessment && <ol className="vendor-history">
      {assessment.conclusion && <li><strong>Conclusion</strong><p>{label(assessment.conclusion)}{assessment.conclusion_rationale && ' · ' + assessment.conclusion_rationale}</p></li>}
      {([['Started', assessment.started_at], ['Review started', assessment.review_started_at], ['Completed', assessment.completed_at], ['Cancelled', assessment.cancelled_at]] as const)
        .filter(([, time]) => !!time).reverse().map(([event, time]) => <li key={event}><div><strong>{event}</strong><time dateTime={time}>{date(time)}</time></div></li>)}
    </ol>}
    {!!detail?.requests?.length && <details className="vendor-history-rounds" open>
      <summary>Supplier request rounds</summary>
      <ol className="vendor-history">{[...detail.requests].sort((a, b) => b.sequence - a.sequence).map(request => <li key={request.request_id}>
        <div><strong>{label(request.purpose)} · Round {request.sequence}</strong><span className="vendor-pill">{label(request.status)}</span></div>
        <small>Questionnaire revision {request.form_template_version}{request.deadline && <> · Due <time dateTime={request.deadline}>{date(request.deadline)}</time></>}</small>
      </li>)}</ol>
    </details>}
  </VendorPanel>
  return <>
    {isOverview && <section className="vendor-banner vendor-engagement-banner"><div><p className="vendor-eyebrow">Onboarding dossier</p><h2>{label(assessment?.status ?? relationship.status)}</h2><p>Open named questionnaire assignments, requested documents and recorded decisions.</p></div><a className="button primary" href={url('dossier', id)}>Open dossier</a></section>}
    {isOverview && <nav className="vendor-crumbs" aria-label="Breadcrumb"><a href="?screen=home">Home</a><span aria-hidden="true">›</span><a href={url()}>Vendor relationships</a><span aria-hidden="true">›</span><span>{vendor.legal_name}</span></nav>}
    <VendorHeading eyebrow={isDossier ? 'Vendor onboarding' : view === 'review' ? 'Third-party accountability' : 'Vendor engagement'} title={title}
      description={[vendor.legal_name, isOverview ? vendor.jurisdiction : isDossier ? context.legal_entity.name : relationship.service_name].filter(Boolean).join(' · ')}
      actions={isOverview ? <a className="button primary" href={url('assessment', id)}>Assess this engagement <span aria-hidden="true">→</span></a> : <>
        {isDossier && <a className="button vendor-quiet" href={url('Onboarding')}>Vendor relationships</a>}
        <a className="button vendor-quiet" href={url('engagement', id)}>{isDossier ? 'Engagement record' : view === 'review' ? 'Engagement workspace' : 'Back to engagement'}</a>
        {view === 'review' && <a className="button primary" href={url('assessment', id)}>Start / resume review</a>}
      </>}/>
    {isDossier && <>
      <section className="vendor-banner vendor-dossier-next"><div><p className="vendor-eyebrow">Activation readiness</p><h2>Complete the remaining due diligence</h2><p>Check questionnaires and documents for this service before reviewing activation.</p></div><a className="button primary" href={url('dossier', id, 'assessments')}>Review assignments</a></section>
      <div className="vendor-status-strip"><span className="vendor-pill" data-status={relationship.status}>{label(relationship.status)}</span><span>Owner <strong>{ownerName}</strong></span><span>Service revision <strong>{relationship.version}</strong></span></div>
      <nav className="vendor-tabs" aria-label="Onboarding dossier">{dossierTabs.map(([name, key]) => <a key={key} href={url('dossier', id, key)} aria-current={tab === key ? 'page' : undefined}>{name}</a>)}</nav>
      {tab === 'overview' && <div className="vendor-split"><div><VendorPanel title="Supplier, service & accountable people" description="Details recorded for the service relationship.">{facts}</VendorPanel></div><aside>
        <VendorPanel title="Diligence plan"><VendorReadState {...current} error={noAssessment ? undefined : currentError}/>{assessment ? <p>Questionnaire version {assessment.form_template_version} · Review due {date(assessment.review_due_at)}</p> : noAssessment && <p>Set up due diligence to choose the questionnaire and review deadline.</p>}<a className="button" href={url('assessment', id)}>Open due diligence</a></VendorPanel>{activationPanel}
      </aside></div>}
      {tab === 'assessments' && <VendorRequests id={id} entity={context.legal_entity.id} actor={context.actor.id} owner={owner} url={url}/>}
      {tab === 'documents' && requestDocuments}
      {tab === 'history' && <>{intakeHistory}{assessmentHistory}</>}
    </>}
    {isOverview && <>
      <div className="vendor-metrics">
        <VendorMetric icon="risk" title="Criticality" value={<span className="vendor-pill" data-criticality={relationship.criticality}>{label(relationship.criticality)}</span>} note="Set for this service"/>
        <VendorMetric icon="shield" title="Assurance programs" value={programCount ?? '—'} note={links.data?.next_cursor ? 'Active program links on this page' : 'Active program links for this service'}/>
        <VendorMetric icon="form" title="Current accepted evidence" value="—" note="Accepted-evidence total unavailable"/>
        <VendorMetric icon="clock" title="Lifecycle" value={<span className="vendor-pill" data-status={relationship.status}>{label(relationship.status)}</span>} note={'Contract review ' + date(relationship.renewal_at)}/>
      </div>
      <div className="vendor-split vendor-overview-split"><div>
        <LinkedPrograms links={links} title="Service-specific assurance" programsOnly/>
        {!!detail?.matters?.length && <VendorPanel title="Assurance findings"><VendorRecordTable columns={['Finding', 'State']} rows={detail.matters.map(finding => ({
          id: finding.matter_id, cells: [<strong>{finding.title}</strong>, label(finding.status)],
        }))}/></VendorPanel>}
        {requestDocuments}
        <OtherServices vendor={vendor} id={id} context={context} url={url}/>
      </div><aside><VendorPanel title="Relationship details">
        <dl className="vendor-gate-summary">
          <div><dt>Supplier</dt><dd>{vendor.legal_name}</dd></div>
          <div><dt>Relationship owner</dt><dd>{ownerName}</dd></div>
          <div><dt>Business unit</dt><dd>Not recorded</dd></div>
          <div><dt>Data in scope</dt><dd>Not recorded</dd></div>
          <div><dt>Contact</dt><dd>See named requests</dd></div>
        </dl>
        <a className="button vendor-panel-action" href={url('requests', id)}>Named supplier requests</a>
      </VendorPanel>{activationPanel}</aside></div>
      <VendorPanel title="Periodic review and service lifecycle" description="Review the service’s renewal checkpoint, due diligence and activation state."><a className="button primary" href={url('review', id)}>Review service lifecycle</a></VendorPanel>
      <VendorDocumentInventory relationshipId={id}/>
    </>}
    {view === 'review' && <>
      <div className="vendor-metrics">
        <VendorMetric icon="clock" title="Service state" value={<span className="vendor-pill" data-status={relationship.status}>{label(relationship.status)}</span>} note="Only approved lifecycle requests change this state"/>
        <VendorMetric icon="users" title="Relationship owner" value={<span className="vendor-metric-owner">{ownerName}</span>} note={label(relationship.criticality) + ' criticality'}/>
        <VendorMetric icon="clock" title="Review checkpoint" value={relationship.renewal_at ? date(relationship.renewal_at) : '—'} note={relationship.renewal_at ? 'Recorded contract / service checkpoint' : 'No checkpoint recorded'}/>
        {onboarding
          ? <VendorMetric icon="shield" title="Assurance gate" value={<span className="vendor-pill" data-conclusion={gates ? gates.eligible ? 'SATISFACTORY' : 'INCONCLUSIVE' : undefined}>{gates ? gates.eligible ? 'Satisfied' : 'Incomplete' : 'Unavailable'}</span>} note="Current activation eligibility"/>
          : <VendorMetric icon="shield" title="Activation" value={<span className="vendor-pill" data-status={relationship.status}>{label(relationship.status)}</span>} note={relationship.effective_from ? 'Effective ' + date(relationship.effective_from) : 'Recorded service lifecycle'}/>}
      </div>
      <VendorPanel title="Periodic review">
      {assessment?.conclusion && <p>{label(assessment.conclusion)} · {assessment.conclusion_rationale}</p>}
      <p>Start a reassessment from due diligence after the current assessment is complete. Suspension, resumption and exit decisions are unavailable in this workspace.</p>
      <a className="button" href={url('assessment', id)}>Open due diligence</a>
      </VendorPanel>
      <LinkedPrograms links={links} title="Current assurance position"/>
      {activationPanel}
      <VendorPanel title="Review and lifecycle history"><p>Structured lifecycle submissions and decision history are unavailable for this relationship.</p></VendorPanel>
      {assessmentHistory}
    </>}
    {view === 'requests' && <><VendorRequests id={id} entity={context.legal_entity.id} actor={context.actor.id} owner={owner} url={url}/>{requestDocuments}</>}
    {(view === 'assessment' || view === 'documents') && <>
      {assessmentNotice && <p role="status" className="vendor-notice">{assessmentNotice}</p>}
      {view === 'assessment' && <><VendorReadState {...current} error={noAssessment ? undefined : currentError}/>
        {assessment && <VendorReadState {...read} error={read.data && !detail ? new Error('The assessment response does not match this service.') : read.error}/>}</>}
      {captureLink && <VendorCaptureLink url={captureLink} dismiss={() => setCaptureLink('')}/>}
      {view === 'assessment' && (assessment || noAssessment) && <AssessmentActions key={assessment?.id || 'new'} detail={detail} assessment={assessment} setup={current.data?.setup} engagement={engagement} changed={changed} onCaptureLink={setCaptureLink} isOwner={owner === context.actor.id} actorId={context.actor.id}/>}
      {(view === 'documents' || detail) && requestDocuments}
      {view === 'documents' && <VendorDocumentInventory relationshipId={id}/>}
    </>}
  </>
}

function LinkedPrograms({ links, title, programsOnly = false }: { links: ReturnType<typeof useVendorRead<Page<Link>>>; title: string; programsOnly?: boolean }) {
  const active = (links.data?.items ?? []).filter(link => link.state === 'ACTIVE' && (!programsOnly || link.target_type === 'PROGRAM'))
  return <VendorPanel title={title} description={programsOnly ? 'Assurance programs linked to this specific service.' : undefined}>
    <VendorReadState {...links}/>
    {links.data && (active.length ? <ul className="vendor-records">{active.map(link => <li key={link.id}><strong>{link.purpose_label || label(link.target_type)}</strong>{link.target_type === 'PROGRAM' ? <a className="button" href={'?screen=programs&program=' + encodeURIComponent(link.target_id)}>Open program</a> : <span>{label(link.target_type)}</span>}</li>)}</ul> : <p>{programsOnly ? 'No program for this engagement.' : 'No active program or matter links on the first page.'}</p>)}
    {links.data?.next_cursor && <p>Additional links exist for this service.</p>}
  </VendorPanel>
}

function OtherServices({ vendor, id, context, url }: { vendor: Engagement['vendor']; id: string; context: V1Context; url: VendorURL }) {
  const rows = useVendorRead<Page<Engagement>>(vendorBase + '?' + new URLSearchParams({ search: vendor.legal_name, limit: '25' }))
  const others = (rows.data?.items ?? []).filter(row => matchesScope(row, context.legal_entity.id) && row.vendor.id === vendor.id && row.relationship.id !== id)
  return <VendorPanel title="Other services from this supplier" description="Evidence and conclusions remain scoped to each engagement.">
    <VendorReadState {...rows}/>
    {rows.data && (others.length ? <ul className="vendor-records">{others.map(row => <li key={row.relationship.id}><strong>{row.relationship.service_name}</strong><a className="button" href={url('engagement', row.relationship.id)}>Open engagement</a></li>)}</ul> : <p>No other services in the first page of supplier matches.</p>)}
    <a className="button" href={url('intake', id)}>Add another service</a>
  </VendorPanel>
}

function VendorRequests({ id, entity, actor, owner, url }: { id: string; entity: string; actor: string; owner: string; url: VendorURL }) {
  const [formCursor, setFormCursor] = useState('')
  const [workCursor, setWorkCursor] = useState('')
  const [selectedWork, selectWork] = useState(() => new URLSearchParams(window.location.search).get('vendor_work') || '')
  const [notice, setNotice] = useState('')
  const [captureLink, setCaptureLink] = useState('')
  const forms = useVendorRead<Page<SupplierRequest>>(vendorPath(id) + '/forms?' + new URLSearchParams({ limit: '25', cursor: formCursor }))
  const work = useVendorRead<Page<VendorWork>>('/api/v1/vendor-work?' + new URLSearchParams({ relationship_id: id, limit: '25', cursor: workCursor }))
  const assignments = (forms.data?.items ?? []).filter(row => row.relationship_id === id)
  const workRows = (work.data?.items ?? []).filter(row => row.relationship_id === id)
  const focus = useVendorRead<VendorWork>(selectedWork ? '/api/v1/vendor-work/' + encodeURIComponent(selectedWork) : undefined)
  const selected = focus.data?.id === selectedWork && focus.data.relationship_id === id ? focus.data : undefined
  function refresh(message: string) { setNotice(message); work.retry(); forms.retry(); focus.retry() }
  return <>
    {notice && <p role="status" className="vendor-notice">{notice}</p>}
    {selectedWork && <VendorReadState {...focus} error={focus.data && !selected ? new Error('This request is unavailable for the selected engagement.') : focus.error}/>}
    {captureLink && <VendorCaptureLink url={captureLink} dismiss={() => setCaptureLink('')}/>}
    {owner === actor && <PrepareVendorWork id={id} entity={entity} onSaved={refresh}/>}
    <VendorPanel title="Named assessment assignments" description="Questionnaires and response states recorded for this service."><VendorReadState {...forms}/>
      {forms.data && (assignments.length ? <VendorRecordTable columns={['Questionnaire / version', 'Respondent', 'Due', 'Response state']} rows={assignments.map(row => ({
        id: row.request_id, cells: [<><strong>{row.title}</strong><small>Version {row.form_template_version}</small></>, row.recipient_hint || 'Recipient not shown', date(row.deadline), <span className="vendor-pill">{label(row.response_state)}</span>],
      }))}/> : <p>No questionnaires were returned for this service.</p>)}
      <div className="vendor-actions">{forms.data?.next_cursor && <button className="button" onClick={() => setFormCursor(forms.data?.next_cursor || '')}>Next assignments</button>}
      <a className="button" href={url('assessment', id)}>Open due diligence request</a></div>
    </VendorPanel>
    <VendorPanel title="Linked supplier work"><VendorReadState {...work}/>
      {work.data && (workRows.length ? <VendorRecordTable columns={['Request / version', 'Delivery', 'Due', 'State', 'Actions']} rows={workRows.map(row => ({
        id: row.id, cells: [<><strong>{row.purpose}</strong><small>Version {row.form_template_version}</small></>, label(row.delivery_state), date(row.due_at), <span className="vendor-pill">{label(row.state)}</span>, <button className="button" aria-expanded={selectedWork === row.id} onClick={() => selectWork(row.id)}>Open request</button>],
      }))}/> : <p>No linked supplier work was returned for this service.</p>)}
      {work.data?.next_cursor && <div className="vendor-actions"><button className="button" onClick={() => setWorkCursor(work.data?.next_cursor || '')}>Next work requests</button></div>}
    </VendorPanel>
    {selected && <VendorWorkActions key={selected.id + ':' + selected.version} work={selected} actor={actor} onSaved={refresh} onCaptureLink={setCaptureLink} onClose={() => selectWork('')}/>}
  </>
}
