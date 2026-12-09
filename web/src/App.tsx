import { V1SessionProvider, useV1Session } from './features/programs/V1Session'
import { useEffect, useState } from 'react'
import { DesignShell } from './shared/DesignShell'
import type { Screen } from './shared/DesignShell'
import { FrameworkLibrary } from './features/frameworks/FrameworkLibrary'
import { V1FrameworkLibrary } from './features/frameworks/V1FrameworkLibrary'
import { HomeWorkspace } from './features/home/HomeWorkspace'
import { ProgramWorkspace } from './features/programs/ProgramWorkspace'
import { readProgramId } from './features/programs/programRecord'
import { AssessmentWorkspace } from './features/assessments/AssessmentWorkspace'
import { VendorsWorkspace } from './features/vendors/VendorsWorkspace'
import { WorkWorkspace } from './features/work/WorkWorkspace'
import { OrganizationSetup } from './features/organization/OrganizationSetup'
import { WorkspaceSettings } from './features/organization/WorkspaceSettings'
import { RiskWorkspace } from './features/risks/RiskWorkspace'
import { BranchInsights } from './features/risks/BranchInsights'
import { BranchFollowup } from './features/risks/BranchFollowup'
import { scopeLevel } from './shared/organizationScope'
import type { OrganizationScopeNode } from './shared/organizationScope'

function routeFromLocation() {
  const params = new URLSearchParams(window.location.search)
  const value = params.get('screen') ?? (/^#\/forms(?:\?|$)/.test(window.location.hash) ? 'assessment' : null)
  const screen: Screen = value === 'programs' || value === 'assessment' ||
    value === 'home' || value === 'vendors' || value === 'work' || value === 'organization' || value === 'settings' || value === 'risks' || value === 'reports' ? value : 'frameworks'
  return { screen, programId: readProgramId(window.location.search), scope: params.get('scope') || '',
    riskId: params.get('risk') || '', controlId: params.get('control') || '',
    lossSnapshot: params.get('event_snapshot') || '' }
}

const v1Enabled = import.meta.env.VITE_PROGRAM_BACKEND === 'v1'
export default function App() { return v1Enabled ? <V1SessionProvider><AppContent/></V1SessionProvider> : <AppContent/> }
function AppContent() {
  const { context, controls } = useV1Session()
  const [route, setRoute] = useState(routeFromLocation)
  const [formDirty, setFormDirty] = useState(false)
  const [frameworkVisit, setFrameworkVisit] = useState(0)
  const [formsVisit, setFormsVisit] = useState(0)
  const [scope, setScope] = useState({ key: '', id: '' })
  const [inspection, setInspection] = useState({ key: '', id: '' })
  const [setupDirectory, setSetupDirectory] = useState<{ key: string; nodes: OrganizationScopeNode[] }>({ key: '', nodes: [] })
  const scopeKey = context ? JSON.stringify([context.tenant.id, context.legal_entity.id, context.actor.id]) : ''
  const hierarchy = context?.scope_hierarchy
  const scopeNodes = hierarchy && hierarchy.current?.id === context?.legal_entity.id ? hierarchy.organization_scopes ?? [] : []
  const reportsAvailable = !!context && scopeNodes.some(node => node.filterable && scopeLevel(node) === 'branch')
  const requestedScope = route.screen === 'risks' || route.screen === 'reports' ? route.scope : scope.key === scopeKey ? scope.id : ''
  const selectedScope = scopeNodes.find(node => node.id === requestedScope && node.filterable && scopeLevel(node))
  const scopeId = selectedScope?.id ?? ''
  const inSetup = route.screen === 'organization'
  const setupNodes = setupDirectory.key === scopeKey ? setupDirectory.nodes : []
  const inspectedId = inspection.key === scopeKey ? inspection.id : scopeId
  const scopedSurface = route.screen === 'home' ? 'Home risk and loss metrics'
    : route.screen === 'programs' && !route.programId ? 'the Programs catalogue' : route.screen === 'reports' ? 'KRI reporting' : route.screen === 'risks' ? 'the risk register' : ''
  const scopeNote = !context ? 'Sign in to load authorized organization areas.'
    : !scopeNodes.some(node => node.filterable && scopeLevel(node)) ? 'There are no selectable organization areas for this account.'
    : scopedSurface ? `Organization scope applies to ${scopedSurface}.`
    : 'Organization scope applies to the Programs catalogue and Home risk and loss metrics.'
  const scopeDescription = hierarchy?.organization_scopes_truncated ? `${scopeNote} The directory returned a partial list of areas.` : scopeNote
  useEffect(() => {
    const sync = () => setRoute(routeFromLocation())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  function navigate(screen: Screen, programId?: string) {
    if (formDirty && !window.confirm('You have unsaved form changes. Leave without saving?')) return
    setFormDirty(false)
    if (route.screen === 'risks' && scopeKey) setScope({ key: scopeKey, id: scopeId })
    if (screen === 'frameworks') setFrameworkVisit(visit => visit + 1)
    if (screen === 'assessment') setFormsVisit(visit => visit + 1)
    const location = new URL(window.location.href)
    location.hash = ''
    location.searchParams.set('screen', screen)
    for (const key of ['risk', 'control', 'test', 'response', 'correct', 'edit', 'view', 'cycle', 'cycle_risk', 'indicator', 'branch_return', 'scope', 'event_snapshot', 'event_revision', 'period', 'period_end']) location.searchParams.delete(key)
    if ((screen === 'risks' || screen === 'reports') && scopeId) location.searchParams.set('scope', scopeId)
    location.searchParams.delete('return_to_work')
    location.searchParams.delete('work_lane')
    if (screen !== 'programs') location.searchParams.delete('program_search')
    location.searchParams.delete('vendor_work')
    location.searchParams.delete('vendor_assessment')
    for(const key of ['form','version','group','tab','request','submission','issue','queue','schedules','adoption_program','adoption_template','adoption_edition','adoption_id','adoption_version','vendor','vendor_view','vendor_draft'])location.searchParams.delete(key)
    if (screen === 'programs' && programId) location.searchParams.set('program', programId)
    else location.searchParams.delete('program')
    window.history.pushState(null, '', location)
    setRoute(routeFromLocation())
  }

  function inspectArea(id: string) {
    setInspection({ key: scopeKey, id })
    if (!id || scopeNodes.some(node => node.id === id && node.filterable)) setScope({ key: scopeKey, id })
  }

  function changeScope(id: string) {
    if (inSetup) { inspectArea(id); return }
    setScope({ key: scopeKey, id })
    if (route.screen !== 'risks' && route.screen !== 'reports') return
    const location = new URL(window.location.href)
    for (const key of ['risk', 'control', 'test', 'response', 'correct', 'edit', 'cycle', 'cycle_risk', 'indicator', 'branch_return', 'scope', 'event_snapshot', 'event_revision']) location.searchParams.delete(key)
    if (id) location.searchParams.set('scope', id)
    window.history.pushState(null, '', location)
    setRoute(routeFromLocation())
  }

  const sessionName = context && (context.actor.name.trim() === context.actor.id ? 'Signed-in account' : context.actor.name)
  const workspaceName = context && (context.tenant.name.trim() === context.tenant.id ? 'Workspace' : context.tenant.name)
  const indicatorReturn = new URLSearchParams(window.location.search).get('indicator_return') || ''
  const indicatorDestination = new URLSearchParams(indicatorReturn)
  const branchReturn = new URLSearchParams(window.location.search).get('branch_return_to') || ''
  const branchDestination = new URLSearchParams(branchReturn)
  const validBranchReturn = branchReturn.startsWith('?') && branchDestination.get('screen') === 'risks' &&
    branchDestination.get('view') === 'indicators' && !!branchDestination.get('branch_return') && !!branchDestination.get('scope') && !branchReturn.includes('#')
  const validIndicatorReturn = indicatorReturn.startsWith('?') && indicatorDestination.get('screen') === 'risks' &&
    indicatorDestination.get('view') === 'indicators' && !!indicatorDestination.get('indicator') && !indicatorReturn.includes('#')
  return <>{!context && controls}<DesignShell sessionControls={context ? controls : undefined} sessionName={v1Enabled ? sessionName || undefined : undefined} screen={route.screen} onNavigate={screen => navigate(screen)}
    workspaceName={workspaceName || undefined} reportsAvailable={reportsAvailable}
    scopeNodes={inSetup ? setupNodes : scopeNodes} scopeId={inSetup ? inspectedId : scopeId}
    scopeNote={inSetup && setupNodes.length ? 'Choose an area to inspect in Organization setup.' : scopeDescription} onScopeChange={changeScope}>
    {['programs', 'frameworks', 'vendors'].includes(route.screen) && new URLSearchParams(window.location.search).get('return_to_work') === 'review' &&
      <a className="text-link" href="?screen=work&work_lane=review">Back to Awaiting my review</a>}
    {['programs', 'vendors'].includes(route.screen) && new URLSearchParams(window.location.search).get('return_to_work') === 'assigned' &&
      <a className="text-link" href="?screen=work&work_lane=assigned">Back to Assigned to me</a>}
    {route.screen === 'programs' && validIndicatorReturn && <a className="text-link" href={indicatorReturn}>Back to indicator</a>}
    {route.screen === 'programs' && validBranchReturn && <a className="text-link" href={branchReturn}>Back to branch return</a>}
    {route.screen === 'home' ? <HomeWorkspace onNavigate={screen => navigate(screen)} organizationScope={selectedScope} />
      : route.screen === 'programs'
        ? <ProgramWorkspace key={`${context?.actor.id || 'signed-out'}:${route.programId}`} programId={route.programId} organizationScopeId={scopeId}
            onSelectProgram={id => navigate('programs', id)}
            onBackPrograms={() => navigate('programs')}
            onOpenHome={() => navigate('home')}
            openFrameworks={() => navigate('frameworks')} />
      : route.screen === 'assessment' ? <AssessmentWorkspace key={formsVisit} onAuthoringDirty={setFormDirty} />
      : route.screen === 'vendors' ? <VendorsWorkspace enabled={v1Enabled} key={scopeKey}/>
      : route.screen === 'work' ? (new URLSearchParams(location.search).get('kri_followup')
        ? <BranchFollowup id={new URLSearchParams(location.search).get('kri_followup')!}/>
        : <WorkWorkspace enabled={v1Enabled}/>)
      : route.screen === 'settings' ? <WorkspaceSettings onOpenOrganization={()=>navigate('organization')}/>
      : route.screen === 'organization' ? <><nav className="crumbs" aria-label="Breadcrumb"><button className="text-link" type="button" onClick={()=>navigate('settings')}>Settings</button><span aria-current="page">Organization setup</span></nav><OrganizationSetup key={scopeKey} identityKey={scopeKey} selectedId={inspectedId}
          onSelect={inspectArea} onDirectory={setSetupDirectory}/></>
      : route.screen === 'reports' ? <section className="risk-workspace risk-overview kri-workspace">{reportsAvailable
        ? <BranchInsights key={`${scopeKey}:${route.scope}`} scope={selectedScope?.id} href={`?screen=risks&view=indicators${selectedScope ? `&scope=${selectedScope.id}` : ''}`}/>
        : <><h1>Reports &amp; insights</h1><p role="status">No reporting branch is available to your account. Ask your access administrator to review your branch reporting access.</p></>}</section>
      : route.screen === 'risks' ? <RiskWorkspace key={JSON.stringify([scopeKey, route.scope, route.riskId, route.controlId, route.lossSnapshot])}
          scope={selectedScope} requestedScope={route.scope} riskId={route.riskId} controlId={route.controlId} lossSnapshot={route.lossSnapshot}/>
      : v1Enabled ? <V1FrameworkLibrary onDirty={setFormDirty} onHome={()=>navigate('home')} key={`${context?.tenant.id||''}:${context?.legal_entity.id||''}:${context?.actor.id||''}:${frameworkVisit}`}/> : <FrameworkLibrary key={frameworkVisit}/>}
  </DesignShell></>
}
