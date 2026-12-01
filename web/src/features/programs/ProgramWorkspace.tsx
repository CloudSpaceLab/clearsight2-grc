import { useV1Session } from './V1Session'
import { ConnectedProgramWorkflows } from './ConnectedProgramWorkflows'
import { ProgramCatalogue } from './ProgramCatalogue'
import { CreateRequirement } from './CreateRequirement'
import { RequirementReviewPanel } from './RequirementReviewPanel'
import { ProgramActivation } from './ProgramActivation'
import { ProgramFrameworkSummary } from './ProgramFrameworkSummary'
import { ProgramSettings } from './ProgramSettings'
import { ProgramOverview } from './OverviewPanel'
import type { OverviewTarget } from './OverviewPanel'
import { useOverviewData } from './useOverviewData'
import { ProgramWorkspaceHeader } from './ProgramWorkspaceHeader'
import { ProgramCopilot } from './ProgramCopilot'
import { ProgramResponseHistory } from './ProgramResponseHistory'
import { AdoptedAssessmentDialog } from './AdoptedAssessmentDialog'
import { ProgramLinkedDocuments } from './ProgramLinkedDocuments'
import { requirementEvidenceLabels } from './overviewModel'
import { RequirementConclusionBadge } from './RequirementConclusionBadge'
import { ProgramMonitoring } from './ProgramMonitoring'
import { RecordDialog } from './RecordDialog'
import './programWorkspaceV215.css'
import { useEffect, useRef, useState } from 'react'
import { useWorkspaceTabs } from '../../shared/useWorkspaceTabs'
import { Icon } from '../../shared/Icons'
import { useProgramRecord } from './programRecord'
import { useApprovedRequirements } from './approvedRequirements'
import type { ApprovedRequirement } from './approvedRequirements'
import { ProgramInventoryPanel } from './ProgramInventoryPanel'
import { useProgramIssues } from './programIssues'
import { ProgramAssessmentPanel } from './ProgramAssessmentPanel'
import './program.css'

const visibleSections = ['Overview','Requirements','Assessment','Documents','Monitoring','Activity'] as const
const sections = [...visibleSections, 'Issues'] as const
type Section = typeof sections[number]
const sectionId = (section: Section) => section.toLowerCase()

export function ProgramWorkspace({openFrameworks,programId,onSelectProgram,onBackPrograms,onOpenHome,organizationScopeId}:{openFrameworks:()=>void;programId:string|null;onSelectProgram:(id:string)=>void;onBackPrograms:()=>void;onOpenHome:()=>void;organizationScopeId:string}){
  const {context}=useV1Session()
  const connected=import.meta.env.VITE_PROGRAM_BACKEND==='v1' && !!context
  const activityExportRef=useRef<(()=>void)|null>(null)
  const [workflowAction,setWorkflowAction]=useState<'assessment'|'issue'|'document'|null>(null)
  const [showCopilot,setShowCopilot]=useState(false)
  const [showMention,setShowMention]=useState(false)
  const [showAssignment,setShowAssignment]=useState(false)
  const [assignmentNotice,setAssignmentNotice]=useState('')
  const [showSettings,setShowSettings]=useState(false)
  const [documentRefresh,setDocumentRefresh]=useState(0)
  const [program, retry] = useProgramRecord(programId)
  const record = program.status === 'ready' ? program.record : null
  const programMessage = program.status === 'loading' ? 'Loading Program…'
    : program.status === 'unauthenticated' ? 'Sign in required'
    : program.status === 'forbidden' ? 'Access denied'
    : program.status === 'not_found' ? 'Program unavailable'
    : program.status === 'unavailable' ? 'Unable to load Program'
    : 'No Program selected'
  const readSection=()=>sections.find(s=>s.toLowerCase()===new URLSearchParams(window.location.search).get('tab'))||'Overview'
  const [section,updateSection]=useState<Section>(readSection)
  function setSection(next:Section){
    updateSection(next)
    setTarget(null)
    setWorkflowAction(null)
    setShowCopilot(false)
    setAssignmentNotice('')
    if(next==='Overview')overviewData.retry()
    const url=new URL(window.location.href)
    url.searchParams.set('tab',next.toLowerCase())
    for(const key of ['request','issue','queue','schedules','submission','field','schedule','response_history'])url.searchParams.delete(key)
    window.history.pushState(null,'',url)
  }
  const [requirementRefresh,setRequirementRefresh]=useState(0)
  const [inspectedRequirement,setInspectedRequirement]=useState<ApprovedRequirement|null>(null)
  const tabStop = section === 'Issues' ? 'Overview' : section
  const tabs=useWorkspaceTabs(visibleSections,tabStop,setSection)
  const requirements=useApprovedRequirements(record?.id ?? null,record?.source_revision ?? null,section==='Requirements' && !!record)
  const readPeriod = () => { const value = Number(new URLSearchParams(window.location.search).get('activity_days')); return [7,30,90].includes(value) ? value : 90 }
  const [period,setPeriod]=useState(readPeriod)
  const readTarget=():OverviewTarget|null=>{
    const params=new URLSearchParams(window.location.search), tab=readSection()
    if(!['Assessment','Issues','Documents'].includes(tab))return null
    return {section:tab as OverviewTarget['section'],requestId:params.get('request')||undefined,issueId:params.get('issue')||undefined,submissionId:params.get('submission')||undefined,scheduleId:params.get('schedule')||undefined,queue:params.get('queue')==='documents'?'documents':undefined,schedules:params.get('schedules')==='true',responseHistory:tab==='Assessment'&&params.get('response_history')==='true'}
  }
  const [target,setTarget]=useState<OverviewTarget|null>(readTarget)
  useEffect(()=>{const sync=()=>{updateSection(readSection());setTarget(readTarget());setWorkflowAction(null);setShowCopilot(false);setShowMention(false);setShowAssignment(false);setAssignmentNotice('');setPeriod(readPeriod())};window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync)},[])

  const overviewData=useOverviewData(context,record?.id??null,record?.source_revision??'')
  const canStartAssessment = !!context && connected && record?.status === 'ACTIVE' &&
    overviewData.aggregate?.program.owner_principal_id === context.actor.id
  function openOverviewTarget(next:OverviewTarget){
    setSection(next.section);setTarget(next)
    const url=new URL(window.location.href)
    if(next.requestId)url.searchParams.set('request',next.requestId)
    if(next.issueId)url.searchParams.set('issue',next.issueId)
    if(next.queue)url.searchParams.set('queue',next.queue)
    if(next.schedules)url.searchParams.set('schedules','true')
    if(next.submissionId)url.searchParams.set('submission',next.submissionId)
    if(next.scheduleId)url.searchParams.set('schedule',next.scheduleId)
    if(next.responseHistory)url.searchParams.set('response_history','true')
    window.history.replaceState(null,'',url)
    focusSection(next.section)
  }
  const issues=useProgramIssues(record?.id ?? null,record?.source_revision ?? null,
    !!record && (section==='Issues' || showCopilot))
  const copilotIssue = issues.result.status === 'ready' ? issues.result.page.items[0] : undefined
  const evidenceByRequirement = new Map(overviewData.workspace?.requirement_reviews?.map(review =>
    [review.id, requirementEvidenceLabels[review.outcome]]))
  const conclusionsByRequirement = new Map(overviewData.conclusions?.map(source => [source.requirement_id, source]))
  const requirementContent = record ? <><section className="surface program-section-message" aria-label="Approved requirement references">
            {connected&&context&&<CreateRequirement context={context} programId={record.id} onCreated={()=>{setRequirementRefresh(n=>n+1);retry();requirements.retry()}}/>}{connected&&context&&<RequirementReviewPanel context={context} programId={record.id} refreshKey={requirementRefresh} onChanged={()=>{retry();requirements.retry()}}/>}
            {requirements.state.status==='loading' ? <p role="status">Loading approved requirements…</p>
              :requirements.state.status==='ready' ?
                requirements.state.page.items.length===0 ? <p role="status">No current approved requirements.</p>
                : <table className="program-v215-table" role="table">
                  <caption className="sr-only">Approved current requirements for {record.name}</caption>
                  <thead role="rowgroup"><tr role="row"><th scope="col">Requirement &amp; expectation</th><th scope="col">Applicability</th>
                    <th scope="col">Respondents</th><th scope="col">Evaluation</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
                  <tbody role="rowgroup">{requirements.state.page.items.map(item=><tr role="row" key={item.id}>
                    <th scope="row" role="rowheader"><strong>{item.title}</strong><small>{item.code} · Revision {item.version}</small></th>
                    <td role="cell" data-label="Applicability">Unavailable</td>
                    <td role="cell" data-label="Respondents">Unavailable</td>
                    <td role="cell" data-label="Evaluation"><RequirementConclusionBadge source={conclusionsByRequirement.get(item.id)}/>
                      {evidenceByRequirement.get(item.id) && <small>{evidenceByRequirement.get(item.id)}</small>}</td>
                    <td role="cell" className="program-v215-row-action"><button className="button" type="button"
                      aria-label={`Inspect approved requirement ${item.title}`} onClick={()=>setInspectedRequirement(item)}>Inspect</button></td>
                  </tr>)}</tbody>
                </table>
              :<div role={requirements.state.status==='unavailable'?'alert':'status'}>
                <p>{requirements.state.status==='unauthenticated'?'Sign in required.'
                  :requirements.state.status==='forbidden'?'Access denied.'
                  :requirements.state.status==='not_found'?'Program unavailable.'
                  :requirements.state.status==='changed'?'Program changed. Reload to review current requirements.'
                  :'Requirements unavailable.'}</p>
                {(requirements.state.status==='unavailable'||requirements.state.status==='changed') &&
                  <button className="text-link" type="button" onClick={()=>{
                    if (requirements.state.status==='changed') retry()
                    requirements.retry()
                  }}>{requirements.state.status==='changed'?'Reload Program':'Retry'}</button>}
              </div>}
            {requirements.state.status==='ready' && (requirements.hasPrevious||!!requirements.state.page.next_cursor) &&
              <nav aria-label="Requirement pages" className="program-directory-pagination">
                <button className="button" type="button" onClick={requirements.previous} disabled={!requirements.hasPrevious}>Previous</button>
                <button className="button" type="button" onClick={requirements.next} disabled={!requirements.state.page.next_cursor}>Next</button>
              </nav>}
            {requirements.state.status==='ready' && <p className="program-context-empty">
              Approved requirements. Applicability, controls and evidence are assessed separately.
            </p>}
            {inspectedRequirement && requirements.state.status==='ready' &&
              requirements.state.page.items.includes(inspectedRequirement) &&
              <RecordDialog title={inspectedRequirement.title} onClose={()=>setInspectedRequirement(null)}>
                <dl className="program-v215-facts">
                  <div><dt>Requirement code</dt><dd>{inspectedRequirement.code}</dd></div>
                  <div><dt>Approved revision</dt><dd>{inspectedRequirement.version}</dd></div>
                  <div><dt>Effective from</dt><dd>{new Date(inspectedRequirement.effective_from).toLocaleDateString()}</dd></div>
                </dl>
              </RecordDialog>}
          </section>
          <ProgramInventoryPanel kind="controls" programId={record.id}
            revision={record.source_revision} onRefreshProgram={retry}/>
          {connected && context && <details className="surface program-v215-requirement-source">
            <summary>Source &amp; Program settings</summary>
            <ProgramFrameworkSummary context={context} programId={record.id} revision={record.source_revision}/>
            <div className="program-v215-actions">
              <button type="button" className="button" onClick={openFrameworks}>Open Framework Library</button>
              <button type="button" className="button" disabled={!overviewData.aggregate} onClick={()=>setShowSettings(true)}>Edit Program settings</button>
            </div>
            {showSettings && overviewData.aggregate && <ProgramSettings context={context} aggregate={overviewData.aggregate}
              operations={overviewData.operations} onClose={()=>setShowSettings(false)} onChanged={()=>{retry();overviewData.retry()}}/>}
          </details>}
          </> : <p className="program-context-empty">Select an authorized Program to view approved requirements.</p>
  if (!programId) return <ProgramCatalogue context={connected ? context : null} openFrameworks={openFrameworks} onSelectProgram={onSelectProgram} organizationScopeId={organizationScopeId}/>
  function focusSection(next:Section) {
    const id = next === 'Issues' ? 'program-panel-issues' : 'program-tab-' + sectionId(next)
    requestAnimationFrame(() => document.getElementById(id)?.focus())
  }
  function openSection(next:Section) {
    setSection(next)
    focusSection(next)
  }
  function assignRespondent() {
    setShowAssignment(true)
  }
  function closeCopilot() {
    setShowCopilot(false)
    requestAnimationFrame(()=>document.getElementById('program-copilot-trigger')?.focus())
  }
  function attachDocument() {
    if (section !== 'Documents') openSection('Documents')
    setWorkflowAction('document')
  }
  const linkedDocuments = <ProgramLinkedDocuments context={connected ? context : null} programId={record?.id ?? null}
    revision={record?.source_revision} refreshKey={documentRefresh} reviews={overviewData.reviews} onAttach={attachDocument}
    onRegister={section === 'Documents' ? undefined : ()=>openSection('Documents')}/>
  const periodControl = <label className="program-v215-period">Activity period
    <select aria-label="Activity period" value={period} onChange={event=>{
      const value=Number(event.target.value),url=new URL(window.location.href)
      url.searchParams.set('activity_days',String(value))
      url.searchParams.delete('activity_from')
      url.searchParams.delete('activity_to')
      window.history.replaceState(null,'',url)
      setPeriod(value)
    }}>{[90,30,7].map(days=><option key={days} value={days}>Last {days} days</option>)}</select>
  </label>
  if (target?.responseHistory && section === 'Assessment' && connected && context && record) {
    return <div className="program-v215"><ProgramResponseHistory key={overviewData.key} context={context}
      programId={record.id} name={record.name} data={overviewData} onBack={()=>openSection('Assessment')}/></div>
  }
  return <div className="program-v215">
    <ProgramWorkspaceHeader record={record} data={overviewData} programMessage={programMessage}
      organization={overviewData.aggregate ? context?.legal_entity.name : undefined}
      actor={context?.actor} canAssign={canStartAssessment}
      onHome={onOpenHome} onBack={onBackPrograms} onAssessment={()=>openSection('Assessment')}
      onHistory={()=>openOverviewTarget({section:'Assessment',responseHistory:true})}
      onAssign={assignRespondent} onCopilot={()=>showCopilot ? closeCopilot() : setShowCopilot(true)}
      copilotOpen={showCopilot} onMention={()=>setShowMention(true)}
      copilotPanel={showCopilot && record && <ProgramCopilot key={overviewData.key} name={record.name}
        organization={overviewData.aggregate ? context?.legal_entity.name : undefined}
        workspace={overviewData.workspace} loading={overviewData.loading} onClose={closeCopilot}
        issue={copilotIssue && {title:copilotIssue.title,open:()=>openOverviewTarget({section:'Issues',issueId:copilotIssue.id})}}
        onProgram={()=>openSection('Overview')} onRequirements={()=>openSection('Requirements')}
        onDocuments={()=>openOverviewTarget({section:'Documents',queue:'documents'})}/>}/>
    {showMention && record && <RecordDialog title="Mention a colleague" onClose={()=>setShowMention(false)}>
      <label className="program-field">Source record<input readOnly value={`Program · ${record.name}`}/></label>
      <label className="program-field">Mention<select disabled><option>Colleague selection unavailable</option></select></label>
      <label className="program-field">Message<textarea disabled placeholder="What decision, clarification or action do you need?"/></label>
      <p role="status">Program mentions are not connected to the inbox. A mention cannot be saved or delivered from this Program.</p>
      <div className="program-dialog-actions"><button className="button" type="button" onClick={()=>setShowMention(false)}>Cancel</button>
        <button className="button primary" type="button" disabled>Add mention</button></div>
    </RecordDialog>}
    {showAssignment && context && record && <AdoptedAssessmentDialog key={`${context.actor.id}:${record.id}`}
      context={context} programId={record.id} assignmentTarget={`${record.name} / ${context.legal_entity.name}`} templates={[]}
      onClose={()=>setShowAssignment(false)} onCreated={async created=>{
        setShowAssignment(false)
        retry()
        overviewData.retry()
        openOverviewTarget({section:'Assessment',requestId:created.id})
        setAssignmentNotice('Assessment created for the assigned respondent.')
      }}/>}
    {program.status === 'unavailable' && <div role="alert" className="program-context-empty">
      Program data could not be retrieved. <button type="button" className="text-link" onClick={retry}>Retry</button>
    </div>}
    {section==='Requirements'&&connected&&context&&record&&record.status!=='ACTIVE'&&<ProgramActivation context={context} programId={record.id} revision={record.source_revision} onChanged={retry} onOpenRequirements={()=>openSection('Requirements')}/>}
    <div className="workspace-tabs" role="tablist" aria-label="Program sections" onKeyDown={tabs.onKeyDown}>
      {visibleSections.map((name,i)=><button key={name} type="button" role="tab"
        id={'program-tab-'+sectionId(name)}
        ref={tabs.refAt(i)}
        aria-selected={section===name}
        aria-controls={'program-panel-'+sectionId(name)}
        tabIndex={tabStop===name?0:-1}
        onClick={()=>setSection(name)}
        className={'workspace-tab'+(section===name?' selected':'')}>{name==='Assessment'?'Assessments':name}</button>)}
    </div>
    {section==='Overview'
      ? <section role="tabpanel" aria-labelledby="program-tab-overview" id="program-panel-overview" className="page-panel">
        <ProgramOverview context={context} record={record} data={overviewData} canAssign={canStartAssessment}
          onAssign={assignRespondent} onOpen={openOverviewTarget} onRequirements={()=>openSection('Requirements')}/>
      </section>
      : <section className="page-panel alternate-panel" id={'program-panel-'+sectionId(section)}
          {...(section === 'Issues' ? { role: 'region', 'aria-label': 'Issues', tabIndex: -1 }
            : { role: 'tabpanel', 'aria-labelledby': 'program-tab-' + sectionId(section) })}>
          <div className="section-title-row program-v215-tab-heading"><div><h2>{section === 'Assessment' ? 'Assessments' : section}</h2>
            <p>{section==='Assessment'?'Questions and responses, field-review decisions and recurrence configuration'
                :section==='Issues'?'Findings, corrective actions and independent closure verification.':section==='Documents'?'Program files, linked assessments and independent review status.':section==='Requirements'?'Canonical requirements, review and linked controls.':section==='Monitoring'?'Assessment cadence and question quality policies.':'Who changed a record, what changed and when.'}</p></div>
            {section==='Issues' && <button className="button primary" disabled={!connected || !record} title={connected?'Create linked issue':'Issue creation is not connected'} onClick={()=>setWorkflowAction('issue')}>New issue</button>}
            {section==='Assessment' && canStartAssessment && <button className="button primary" type="button" onClick={()=>setWorkflowAction('assessment')}>New assessment</button>}
            {section==='Documents' && <button className="button primary" disabled={!connected || !record} title={connected?'Submit supporting document':'Document submission service is not connected'} onClick={()=>setWorkflowAction('document')}>Add document</button>}
            {section==='Activity' && periodControl}
            {section==='Activity' && <button className="button" disabled={!connected} title={connected?'Exports all authorized events matching the Activity filters':'Activity export service is not connected'} onClick={()=>activityExportRef.current?.()}>Export filtered history</button>}
          </div>
          {section==='Assessment' && assignmentNotice && <p className="program-context-empty" role="status">{assignmentNotice}</p>}
          {section==='Issues' && !connected && <div className="program-register-tools"><label className="program-field">Search issues<input type="search" placeholder="Reference, title or owner" disabled title="Issue search is not supported by the current service"/></label><label className="program-field">Status<select disabled title="Current service returns visible open issues"><option>Visible open issues</option></select></label></div>}
          {section === 'Requirements' ? requirementContent
          : section === 'Monitoring' ? <ProgramMonitoring context={context} programId={record?.id} aggregate={overviewData.aggregate} loading={overviewData.loading}/>
          : connected && record ? <ConnectedProgramWorkflows key={JSON.stringify([programId, context?.legal_entity.id, context?.actor.id])} days={period} onOpenActivityTarget={openOverviewTarget} target={target} onTargetHandled={()=>setTarget(null)} programId={programId} section={section} action={workflowAction} activityExportRef={activityExportRef} onActionDone={()=>setWorkflowAction(null)} onCreated={()=>{retry();overviewData.retry()}} onDocumentsChanged={()=>setDocumentRefresh(value=>value+1)} onOpenAssessment={id=>id?openOverviewTarget({section:'Assessment',requestId:id}):setSection('Assessment')} onOpenDocuments={()=>openOverviewTarget({section:'Documents'})}/> : section==='Assessment' ? <ProgramAssessmentPanel/> : section==='Documents' ? <section className="surface program-document-register"><div className="surface-heading"><div><h2>Document register</h2><p>Submission, review and compliance conclusions are separate.</p></div></div><div className="program-register-tools program-register-inset"><label className="program-field">Search documents<input type="search" placeholder="Name or linked assessment" disabled/></label><label className="program-field">Review status<select disabled><option>All statuses</option><option>Submitted</option><option>Reviewed</option></select></label></div><p className="program-context-empty" role="status">Document uploads, downloads and reviews are not connected.</p>{record && <details className="program-contract-reference"><summary>Evidence collection contracts</summary><ProgramInventoryPanel kind="evidence-contracts" programId={record.id} revision={record.source_revision} onRefreshProgram={retry}/></details>}</section>
          : section==='Activity' ? <section className="surface program-activity-register"><div className="surface-heading"><div><h2>Program event history</h2><p>Newest first · UTC timestamps · actor shown when available</p></div></div><div className="program-register-tools program-register-inset"><label className="program-field">Search history<input type="search" placeholder="Actor, record reference or event" disabled/></label><label className="program-field">Event type<select disabled><option>All events</option></select></label></div><p className="program-context-empty" role="status">Program change history is not connected.</p></section>
          :section==='Issues' && record ?
            <section className="surface program-section-message" aria-label="Visible Program issues">
              {issues.result.status==='ready' ?
                issues.result.page.items.length===0 ?
                  <p role="status">No visible open issues.</p>
                : <div className="program-issue-records">
                    {issues.result.page.items.map(issue=><article className="program-record-row" key={issue.id}>
                      <div><strong>{issue.reference} · {issue.title}</strong><small>{issue.type.replaceAll('_',' ')} · Priority {issue.priority} · Updated {new Date(issue.updated_at).toLocaleDateString()}</small></div>
                      <span className="pill">{issue.status.replaceAll('_',' ')}</span>
                    </article>)}
                  </div>
              :<div className="program-context-empty" role={issues.result.status==='unavailable'?'alert':'status'}>
                {issues.result.status==='loading'?'Loading issues…':
                 issues.result.status==='unauthenticated'?'Sign in required.':
                 issues.result.status==='forbidden'?'Access denied.':
                 issues.result.status==='changed'?'Program changed. Reload the Program.':
                 'Issues unavailable.'}
                {(issues.result.status==='changed'||issues.result.status==='unavailable')&&
                  <button className="text-link" type="button" onClick={()=>{
                    if(issues.result.status==='changed')retry()
                    issues.retry()
                  }}>Retry</button>}
              </div>}
              {issues.result.status==='ready' && (issues.hasPrevious||!!issues.result.page.next_cursor)&&
                <nav className="program-directory-pagination" aria-label="Issue pages">
                  <button className="button" type="button" onClick={issues.previous} disabled={!issues.hasPrevious}>Previous</button>
                  <button className="button" type="button" onClick={issues.next}
                    disabled={!issues.result.page.next_cursor}>Next</button>
                </nav>}
            </section>
          :<div className="surface program-section-message" role="status">
            <h3>Select a Program</h3>
            <p>Connect an authorized organization and select a Program.</p>
          </div>}
          {section === 'Documents' && linkedDocuments}
        </section>}
    {section !== 'Documents' && linkedDocuments}
  </div>
}
