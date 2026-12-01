import { Icon } from '../../shared/Icons'
import type { IconKey } from '../../shared/Icons'
import type { ProgramRecord } from './programRecord'
import type { useOverviewData } from './useOverviewData'
import { isSupportingDocumentRequest } from './v1Client'
import { programRequirementPosture } from './requirementConclusion'

type Props = {
  record: ProgramRecord | null
  data: ReturnType<typeof useOverviewData>
  programMessage: string
  organization?: string
  actor?: { id: string; name: string }
  canAssign: boolean
  onHome: () => void
  onBack: () => void
  onAssessment: () => void
  onHistory: () => void
  onAssign: () => void
  onCopilot: () => void
  copilotOpen: boolean
  onMention: () => void
  copilotPanel: React.ReactNode
}

export function ProgramWorkspaceHeader({ record, data, programMessage, organization, actor, canAssign,
  onHome, onBack, onAssessment, onHistory, onAssign, onCopilot, copilotOpen, onMention, copilotPanel }: Props) {
  const posture = data.postureAvailable ? programRequirementPosture(data.conclusions) : undefined
  const measures: { label: string; note: string; icon: IconKey; value?: number; total?: number }[] = [
    { label: 'Satisfied', note: 'Applicable requirements · no completion proxy', icon: 'shield',
      value: posture?.satisfied, total: posture?.applicable },
    { label: 'Assessment coverage', note: 'Current accepted evaluations', icon: 'form',
      value: posture?.evaluated, total: posture?.applicable },
    { label: 'Needs remediation', icon: 'risk', value: posture && posture.partial + posture.unsatisfied,
      note: posture ? `${posture.partial} partial · ${posture.unsatisfied} not satisfied` : 'Partial or unsatisfied requirements' },
    { label: 'Not current / unassessed', icon: 'clock', value: posture && posture.refresh + posture.unassessed,
      note: posture ? `${posture.refresh} need refresh · ${posture.unassessed} not assessed` : 'Needs refresh or an assessment' },
  ]
  const adoption = data.aggregate?.framework_adoptions
  const frameworks = [...new Set((adoption ?? []).map(item =>
    item.configuration?.requirements?.[0]?.form_name?.replace(/ starter assessment$/, '') || item.template_code || item.framework_code
  ).filter(Boolean))]
  const respondents = new Set((data.workspace?.items ?? []).filter(request =>
    !isSupportingDocumentRequest(request) && request.recipient?.principal_id
  ).map(request => request.recipient?.display_name ||
    (actor && request.recipient?.principal_id === actor.id ? actor.name : 'Name unavailable')))

  return <>
    <section className="surface program-v215-respondents" aria-label="Named assessment respondents">
      <div><h2>Named assessment respondents</h2><p>{respondents.size ? [...respondents].join(', ')
        : data.loading ? 'Loading respondents…' : !data.workspace ? 'Respondents unavailable.'
        : data.workspace.limited ? 'No named respondents in the available request records.'
        : 'No named respondents in the Program requests.'}</p></div>
      <div className="program-v215-actions">
        <button type="button" className="button" disabled={!record} onClick={onHistory}>Full response history</button>
        <button type="button" className="button primary" disabled={!canAssign}
          title={canAssign ? undefined : 'An active Program and its accountable owner are required'} onClick={onAssign}>Assign a named respondent</button>
      </div>
    </section>
    <nav className="crumbs" aria-label="Breadcrumb">
      <button type="button" className="text-link" onClick={onHome}>Home</button><Icon name="next"/>
      <button type="button" className="text-link" onClick={onBack}>Programs</button><Icon name="next"/>
      <span aria-current="page">{record?.name || 'Workspace'}</span>
    </nav>
    <header className="program-v215-heading">
      <div><div className="eyebrow">PROGRAM WORKSPACE</div>
        <h1>{record?.name ?? 'Program workspace'}</h1>
        <p>{record ? [...frameworks, record.owning_function, record.jurisdiction].filter(Boolean).join(' · ')
          : 'Review requirements, assessments and evidence.'}</p>
        <span className="pill" role="status">{record ? record.status[0] + record.status.slice(1).toLowerCase() : programMessage}</span>
      </div>
      <div className="program-v215-actions">
        <button type="button" className="button primary" disabled={!record} onClick={onAssessment}>Open assessment <Icon name="next"/></button>
        <button type="button" className="button program-copilot-trigger" id="program-copilot-trigger" disabled={!record} onClick={onCopilot}
          aria-expanded={copilotOpen} aria-controls={copilotOpen ? 'program-copilot' : undefined}><Icon name="form"/> Copilot</button>
        <button type="button" className="button" disabled={!record} onClick={onMention}><Icon name="users"/> Mention</button>
      </div>
    </header>
    {copilotPanel}
    <section className="surface program-v215-target" aria-label="Assessment target">
      <label htmlFor="program-assessment-target">Assessment target</label>
      <select id="program-assessment-target" disabled aria-describedby="program-target-note">
        <option>{record && organization ? organization : 'Target unavailable'}</option>
      </select>
      {record && <span className="pill">{record.program_type.replaceAll('_', ' ').toLowerCase()}</span>}
      <p id="program-target-note">{organization && record ? 'Program legal entity. ' : ''}Target switching is unavailable.</p>
    </section>
    <dl className="program-v215-metrics program-v215-posture" aria-label="Program posture">
      {measures.map(({ label, note, icon, value, total }) => <div className="surface" key={label}>
        <dt>{label}<Icon name={icon}/></dt>
        <dd><strong className={value === undefined ? 'program-v215-metric-fallback' : undefined}>
          {value ?? (data.loading ? 'Loading…' : 'Unavailable')}{total !== undefined && <span> / {total}</span>}
        </strong><small>{note}</small></dd>
      </div>)}
    </dl>
  </>
}
