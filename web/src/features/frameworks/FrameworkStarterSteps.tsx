import { useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from '../../shared/Icons'
import { RecordDialog } from '../programs/RecordDialog'
import { groupHref, starterQuestions } from './starterAdoptionModel'
import type { StarterConfiguration, StarterRequirement } from './starterAdoptionModel'

export function StarterRequirements({ requirements, total, editable, filter, onFilter, onKeep, onReview, onApplicability, onQuestions }: {
  requirements: StarterRequirement[]; total: number; editable: boolean; filter: string
  onFilter: (filter: string) => void; onKeep: () => void
  onReview: (requirement: StarterRequirement) => void; onApplicability: (requirement: StarterRequirement, included: boolean) => void
  onQuestions: (requirement: StarterRequirement) => void
}) {
  return <section className="fw-panel">
    <header className="fw-panel-heading">
      <div><h2>Review requirements</h2><p>{total} starter requirements · expand a row to inspect its source and linked assessment questions.</p>
        {editable && <p>Clear a checkbox to flag a requirement for applicability review.</p>}</div>
      <div className="fw-actions"><label>Filter requirements<select value={filter} onChange={event => onFilter(event.target.value)}>
        <option value="ALL">All requirements</option><option value="PENDING">To review</option><option value="KEEP">Default wording</option>
        <option value="TAILOR">Tailored for Program</option><option value="REVIEW">Applicability review</option>
      </select></label>{editable && <button className="button" type="button" onClick={onKeep}>Keep remaining defaults</button>}</div>
    </header>
    {requirements.map(requirement => <article className="fw-adoption-requirement" key={requirement.code}>
      <div className="fw-adoption-requirement-row">
        <input className="fw-requirement-check" type="checkbox" aria-label={`Include ${requirement.title} as applicable`}
          checked={requirement.decision !== 'REVIEW'} disabled={!editable}
          onChange={event => onApplicability(requirement, event.currentTarget.checked)}/>
        <div><h3>{requirement.title}</h3><small>{requirement.code} · {requirement.group_title}</small></div>
        <span className="pill">{requirement.decision === 'TAILOR' ? 'Tailored' : requirement.decision === 'REVIEW' ? 'Applicability review'
          : requirement.decision === 'KEEP' ? 'Default wording' : `${requirement.fields.length} questions`}</span>
        <button type="button" className="button" aria-label={`Review ${requirement.title}`} onClick={() => onReview(requirement)}>Review</button>
      </div>
      <details className="fw-requirement-source">
        <summary>View source and linked questions</summary>
        <p>{requirement.reference}</p>
        <p>{requirement.statement}</p>
        {requirement.reason && <p><strong>Program rationale</strong> {requirement.reason}</p>}
        <p><strong>{requirement.form_name}</strong> · Revision {requirement.form_template_version}</p>
        <ul>{requirement.fields.map(field => <li key={field.id}><span>{field.label}</span><span className="pill">{field.type.replaceAll('_', ' ')}</span></li>)}</ul>
        <button type="button" className="text-link" onClick={() => onQuestions(requirement)}>View questions <Icon name="arrow"/></button>
      </details>
    </article>)}
    {!requirements.length && <p className="fw-panel-body" role="status">No requirements match this filter.</p>}
  </section>
}

export function StarterMonitoring({ config, reviewed, editable, onReview }: {
  config: StarterConfiguration; reviewed: boolean; editable: boolean; onReview: (reviewed: boolean) => void
}) {
  const rows = starterQuestions(config.requirements)
  const [selected, setSelected] = useState<(typeof rows)[number]>()
  const maxAge = (days?: number) => days ? `${days} days` : 'No answer expiry configured'
  return <>
    <p className="fw-notice"><Icon name="info"/> Freshness policies come from the pinned questionnaire. Answers, evidence, and verification observations are reviewed separately from requirement conclusions.</p>
    <section className="fw-panel">
      <header className="fw-panel-heading"><div><h2>Smart-question policies</h2><p>{rows.length} unique questions across the pinned questionnaire revisions.</p></div>
        <button className="button" type="button" disabled title="Fixture execution is not available in the adoption service">Test fixture checks</button>
      </header>
      <table className="fw-adoption-table" role="table">
        <thead role="rowgroup"><tr role="row"><th scope="col">Question &amp; mapped requirements</th><th scope="col">Freshness</th><th scope="col">Verification</th><th scope="col">Configure</th></tr></thead>
        <tbody role="rowgroup">{rows.map(row => <tr key={row.key} role="row">
          <th scope="row" role="rowheader">{row.field.label}<small>{row.codes.join(' · ')}</small></th>
          <td role="cell" data-label="Freshness">{maxAge(row.field.answer_validity_days)}<small>{row.field.required ? 'Required' : 'Optional'} · {row.field.type.replaceAll('_', ' ')}</small></td>
          <td role="cell" data-label="Verification"><span className="pill">{row.field.validation_binding ? 'Source lookup' : 'Manual'}</span></td>
          <td role="cell"><button className="button" type="button" aria-label={`Configure ${row.field.label}`} onClick={() => setSelected(row)}>Configure</button></td>
        </tr>)}</tbody>
      </table>
      {!rows.length && <p className="fw-panel-body" role="status">No linked questions were returned.</p>}
    </section>
    <section className="fw-panel"><header className="fw-panel-heading"><div><h2>Monitoring behavior</h2><p>Policies are set in Forms and apply through the linked revision.</p></div></header>
      <div className="fw-panel-body">
        <dl className="fw-facts">
          <div><dt>Answer validity</dt><dd>Uses each question’s configured expiry</dd></div>
          <div><dt>Approved-source checks</dt><dd>Uses the pinned validation binding, when configured</dd></div>
          <div><dt>Assessment cadence</dt><dd>Managed in the Program’s assessment schedules</dd></div>
        </dl>
        {config.requirements.some(requirement => !requirement.form_approved) && <p role="status">The linked questionnaire needs independent approval in Forms before this adoption can be submitted.</p>}
        <label className="fw-choice"><input type="checkbox" checked={reviewed} disabled={!editable} onChange={event => onReview(event.target.checked)}/>
          I have reviewed the linked questions and their available validation settings.</label>
      </div>
    </section>
    {selected && <RecordDialog title="Question policy" className="fw-adoption-dialog" onClose={() => setSelected(undefined)}>
      <h3>{selected.field.label}</h3><p>{selected.requirement.form_name} · Revision {selected.requirement.form_template_version}</p>
      <dl className="fw-facts"><div><dt>Maximum answer age</dt><dd>{maxAge(selected.field.answer_validity_days)}</dd></div>
        <div><dt>Response</dt><dd>{selected.field.required ? 'Required' : 'Optional'} · {selected.field.type.replaceAll('_', ' ')}</dd></div>
        <div><dt>Mapped requirements</dt><dd>{selected.codes.join(' · ')}</dd></div>
        <div><dt>Verification</dt><dd>{selected.field.validation_binding ? `Source lookup · Binding revision ${selected.field.validation_binding.binding_version}` : 'Manual'}</dd></div></dl>
      <p>Review or edit these settings in Forms. The adoption uses the reviewed questionnaire revision.</p>
      <div className="fw-actions"><button className="button" type="button" onClick={() => setSelected(undefined)}>Close</button>
        <a className="button primary" href={groupHref(selected.requirement)} target="_blank" rel="noopener">Open in Forms <Icon name="arrow"/></a></div>
    </RecordDialog>}
  </>
}

type Unit = { id: string; name: string; kind: string }
export function StarterPeople({ config, owner, reviewer, reviewerOptions, onReviewer, units, query, onQuery, unitMessage, editable, onUnits,
  programId, assessmentTarget, edition, children }: {
  config: StarterConfiguration; owner: string; reviewer: string; units: Unit[]; query: string; onQuery: (query: string) => void
  reviewerOptions?: { id: string; display_name: string }[]; onReviewer?: (id: string) => void
  unitMessage: string; editable: boolean; onUnits: (ids: string[]) => void; children?: ReactNode
  programId: string; assessmentTarget: string; edition: string
}) {
  const [assignment, setAssignment] = useState<StarterRequirement>()
  const ids = config.respondent_scope_ids
  const named = units.filter(unit => ids.includes(unit.id)).map(unit => unit.name)
  const assignedTeams = [named.join(', '), ids.length > named.length ? `${ids.length - named.length} saved teams` : ''].filter(Boolean).join(' · ')
  return <>
    <section className="fw-panel">
      <header className="fw-panel-heading"><div><h2>Accountability &amp; participating teams</h2><p>Targets define what is assessed. Participating teams supply the answers.</p></div></header>
      <div className="fw-panel-body">
        <div className="fw-field-grid">
          <label>Program Owner<input readOnly value={owner}/></label>
          <label>Independent reviewer{reviewerOptions ? <select disabled={!editable || !reviewerOptions.length} value={reviewer} onChange={event => onReviewer?.(event.target.value)}>
            <option value="">Choose an eligible reviewer</option>{reviewerOptions.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.display_name}</option>)}
          </select> : <input readOnly value={reviewer}/>}</label>
          <div><label>Initial assessment due<input disabled type="date"/></label><small>Set when assigning an assessment.</small></div>
          <div><label>Assessment cadence<select disabled><option>Set in Program Monitoring</option></select></label>
            {programId && <a className="text-link" href={`?screen=programs&program=${encodeURIComponent(programId)}&tab=monitoring`} target="_blank" rel="noopener">Open Program Monitoring <Icon name="arrow"/></a>}</div>
          {children}
        </div>
        <h3>Participating teams</h3>
        <label>Find departments or units<input value={query} disabled={!editable && !ids.length} onChange={event => onQuery(event.target.value)} placeholder="Search departments or units"/></label>
        {unitMessage && <p role="status">{unitMessage}</p>}
        <div className="fw-field-grid fw-team-options">
          {units.map(unit => <label className="fw-choice" key={unit.id}><input type="checkbox" disabled={!editable} checked={ids.includes(unit.id)}
            onChange={event => onUnits(event.target.checked ? [...ids, unit.id] : ids.filter(id => id !== unit.id))}/>
            <span>{unit.name}<small>{unit.kind.replaceAll('_', ' ').toLowerCase()}</small></span></label>)}
        </div>
        <p>{ids.length} participating {ids.length === 1 ? 'team' : 'teams'} selected.</p>
        {ids.length > named.length && <details><summary>Saved respondent unit IDs</summary>{ids.map(id => <p key={id}>{id}</p>)}</details>}
      </div>
    </section>
    <section className="fw-panel">
      <header className="fw-panel-heading"><div><h2>Requirement-level assignments</h2><p>Requirements inherit the participating teams selected for the Program.</p></div></header>
      <table className="fw-adoption-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col">Requirement</th><th scope="col">Respondents</th><th scope="col">Assignment</th></tr></thead>
        <tbody role="rowgroup">{config.requirements.map(requirement => <tr key={requirement.code} role="row"><th scope="row" role="rowheader">{requirement.title}<small>{requirement.code}</small></th>
          <td role="cell" data-label="Respondents">{assignedTeams || 'Choose participating teams'}<small>Inherited from Program</small></td>
          <td role="cell"><button className="button" type="button" aria-label={`View assignment for ${requirement.title}`}
            onClick={() => setAssignment(requirement)}>View assignment</button></td></tr>)}</tbody>
      </table>
    </section>
    <section className="fw-panel">
      <header className="fw-panel-heading"><div><h2>What review prepares</h2><p>Confirm the scope and pinned edition before sending the adoption for independent review.</p></div></header>
      <div className="fw-panel-body"><dl className="fw-facts">
        <div><dt>Assessment target</dt><dd>{assessmentTarget || 'Choose a target'}</dd></div>
        <div><dt>Starter requirements</dt><dd>{config.requirements.length}</dd></div>
        <div><dt>Unique questions</dt><dd>{starterQuestions(config.requirements).length}</dd></div>
        <div><dt>Participating teams</dt><dd>{ids.length}</dd></div>
        <div><dt>Framework edition</dt><dd>{edition}</dd></div>
        <div><dt>Next action</dt><dd>Independent review</dd></div>
      </dl></div>
    </section>
    {assignment && <RecordDialog title={`Respondents · ${assignment.code}`} className="fw-adoption-dialog" onClose={() => setAssignment(undefined)}>
      <h3>{assignment.title}</h3>
      <dl className="fw-facts"><div><dt>Assignment</dt><dd>Inherited from Program</dd></div>
        <div><dt>Program respondents</dt><dd>{assignedTeams || 'No respondent units selected'}</dd></div></dl>
      <p>Change the Program’s respondent units to update this assignment.</p>
      <div className="fw-actions"><button className="button" type="button" onClick={() => setAssignment(undefined)}>Close</button></div>
    </RecordDialog>}
  </>
}

export function StarterForms({ requirements }: { requirements: StarterRequirement[] }) {
  const forms = [...new Map(requirements.map(requirement => [
    JSON.stringify([requirement.form_template_id, requirement.form_template_version]), requirement,
  ])).values()]
  return <section className="fw-panel fw-adoption-forms">
    <header className="fw-panel-heading"><div><h2>Assessment forms included in this adoption</h2>
      <p>The starter requirements link to these exact questionnaire revisions.</p></div></header>
    {forms.map(form => <div className="fw-form-row" key={`${form.form_template_id}:${form.form_template_version}`}>
      <div className="fw-form-selected"><Icon name="check"/><div><strong>{form.form_name}</strong><small>Revision {form.form_template_version} · {form.form_approved ? 'Independently approved' : 'Approval required in Forms'}</small></div></div>
      <a className="button" href={groupHref(form)} target="_blank" rel="noopener">Inspect form <Icon name="arrow"/></a>
    </div>)}
    {!forms.length && <p className="fw-panel-body" role="status">No starter questionnaires were returned.</p>}
  </section>
}
