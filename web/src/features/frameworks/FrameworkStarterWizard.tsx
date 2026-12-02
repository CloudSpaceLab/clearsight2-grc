import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../shared/Icons'
import { command, scoped, v1 } from '../programs/v1Client'
import type { V1Context } from '../programs/v1Client'
import { RecordDialog } from '../programs/RecordDialog'
import { safeSource } from './frameworkCatalog'
import type { ReferenceTemplate } from './frameworkCatalog'
import { programScopeDescription } from './programScope'
import { freshStarterConfiguration, groupHref, starterStepError, keepStarterWording, starterQuestions, restoreStarterConfiguration } from './starterAdoptionModel'
import type { StarterAdoption, StarterConfiguration, StarterRequirement } from './starterAdoptionModel'
import { StarterForms, StarterMonitoring, StarterPeople, StarterRequirements } from './FrameworkStarterSteps'
import { createFrameworkProgram, programJurisdiction, readNewAdoption, writeNewAdoption } from './newFrameworkProgram'
import type { NewAdoptionDraft, ProgramSetup, SetupCandidates } from './newFrameworkProgram'
import './frameworkStarterWizard.css'

type Program = {
  id: string; name: string; code: string; version: number; legal_entity_id: string
  owner_principal_id: string; authority_principal_id: string; organization_scope_id?: string; scope?: unknown; type?: string
}
type Aggregate = { program: Program; framework_adoptions?: StarterAdoption[] }
type Operation = { command: string; can_act: boolean; reason: string; assigned_to?: { display_name: string } }
type Operations = { program_id: string; program_version: number; operations: Operation[] }
type Unit = { id: string; name: string; kind: string; filterable?: boolean; jurisdiction?: string }
type NativeForm = { id: string; name: string; version: number; sections: { id: string; title: string }[]; fields: StarterRequirement['fields'] }
type Action = 'draft' | 'propose' | 'approve' | 'reject' | 'create'
const steps = [
  ['Requirements', 'Scope, applicability and questions'],
  ['Data quality & monitoring', 'Freshness, validation and evidence'],
  ['People & review', 'Owner, reviewer and participating teams'],
] as const
const actionTitle: Record<Action, string> = {
  draft: 'Save adoption draft', propose: 'Review adoption', approve: 'Approve adoption', reject: 'Reject adoption', create: 'Create Program draft',
}
const actionButton: Record<Action, string> = {
  draft: 'Save draft', propose: 'Send for review', approve: 'Approve adoption', reject: 'Reject adoption', create: 'Create Program draft',
}
const actionReceipt: Record<Action, string> = {
  draft: 'Draft saved to the Program.', propose: 'Adoption sent for independent review.',
  approve: 'Starter adoption approved.', reject: 'Adoption rejected.', create: 'Program draft created. Choose its participating teams to continue.',
}

export function FrameworkStarterWizard({ context, template, existingProgramId, reviewAdoptionId, reviewAdoptionVersion, onBack, onHome, onDirty }: {
  context: V1Context; template: ReferenceTemplate; existingProgramId?: string; reviewAdoptionId?: string; reviewAdoptionVersion?: number
  onBack: () => void; onHome: () => void; onDirty?: (dirty: boolean) => void
}) {
  const matchingAdoption = (item: StarterAdoption) => item.template_code === template.code &&
    (reviewAdoptionId ? item.id === reviewAdoptionId : item.status !== 'REJECTED')
  const scope = `${context.tenant.id}:${context.legal_entity.id}:${context.actor.id}:${template.code}`
  const draftKey = `clearsight:framework-adoption:${scope}`
  const [restored] = useState(() => existingProgramId ? undefined : readNewAdoption(draftKey))
  const [setup, setSetup] = useState<ProgramSetup>(() => restored?.setup ?? {
    name: `${template.title} · ${new Date().getFullYear()}`.slice(0, 200), code: `FW-${crypto.randomUUID().toUpperCase()}`,
    function: '', scope: '', jurisdiction: context.scope_hierarchy?.current?.jurisdiction ?? '', reviewerId: '', areaId: '', target: 'bank',
  })
  const attempted = useRef(!!restored?.attempted)
  const [localSaved, setLocalSaved] = useState(!!restored)
  const [source, setSource] = useState<StarterRequirement[]>([])
  const [permissions, setPermissions] = useState({ canManage: false, reason: 'Checking template maintenance authority…' })
  const [candidates, setCandidates] = useState<SetupCandidates>()
  const [setupError, setSetupError] = useState('')
  const [programId, setProgramId] = useState(existingProgramId || restored?.programId || '')
  const [aggregate, setAggregate] = useState<Aggregate | null>(null)
  const [ops, setOps] = useState<Operation[]>([])
  const [config, setConfig] = useState<StarterConfiguration | null>(null)
  const [step, setStep] = useState(() => {
    const requested = existingProgramId && new URLSearchParams(window.location.search).get('adoption_step')
    return requested === '2' ? 2 : requested === '3' ? 3 : 1
  })
  const [filter, setFilter] = useState('ALL')
  const [reviewed, setReviewed] = useState(!!restored?.reviewed)
  const [dirty, setDirty] = useState(false)
  const [loadingPack, setLoadingPack] = useState(true)
  const [loadingProgram, setLoadingProgram] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [unitQuery, setUnitQuery] = useState('')
  const [targetQuery, setTargetQuery] = useState('')
  const [targetUnits, setTargetUnits] = useState<Unit[]>([])
  const [targetMessage, setTargetMessage] = useState('')
  const [units, setUnits] = useState<Unit[]>([])
  const [unitMessage, setUnitMessage] = useState('')
  const [rationale, setRationale] = useState(restored?.rationale ?? '')
  const [action, setAction] = useState<Action>()
  const [actionError, setActionError] = useState('')
  const [editing, setEditing] = useState<StarterRequirement>()
  const [viewingQuestions, setViewingQuestions] = useState<StarterRequirement>()
  const [bankRequirement, setBankRequirement] = useState<StarterRequirement>()
  const [reviewError, setReviewError] = useState('')
  const generation = useRef(0)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const sourcePath = `/api/v1/framework-catalog/reference-templates/${encodeURIComponent(template.code)}/requirements`
  const path = `/api/v1/programs/${encodeURIComponent(programId)}`
  const choosingTarget = step === 1 && !programId && setup.target === 'internal'
  const directoryQuery = (choosingTarget ? targetQuery : unitQuery).trim()

  useEffect(() => { onDirty?.(dirty); return () => onDirty?.(false) }, [dirty, onDirty])
  useEffect(() => {
    if (!dirty) return
    const before = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', before)
    return () => window.removeEventListener('beforeunload', before)
  }, [dirty])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setLoadingPack(true)
    setError('')
    void v1<{ items: StarterRequirement[]; can_manage: boolean; management_reason: string }>(sourcePath, { signal }).then(pack => {
      if (signal.aborted) return
      setSource(pack.items ?? [])
      setPermissions({ canManage: pack.can_manage, reason: pack.management_reason })
    }).catch(error => {
      if (!signal.aborted) setError(error.message)
    }).finally(() => { if (!signal.aborted) setLoadingPack(false) })
    return () => controller.abort()
  }, [scope, reload])

  useEffect(() => {
    if (existingProgramId || programId) return
    const controller = new AbortController()
    setSetupError('')
    void v1<SetupCandidates>(scoped('/api/v1/programs/setup-candidates', context), { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setCandidates(value)
    }).catch(error => { if (!controller.signal.aborted) setSetupError(error.message) })
    return () => controller.abort()
  }, [scope, existingProgramId, programId, reload])

  useEffect(() => {
    if (existingProgramId || programId || loadingPack) return
    const saved = reload === 0 ? restored?.configuration : undefined
    const compatible = restoreStarterConfiguration(source, saved, context.actor.id)
    setConfig(compatible ?? freshStarterConfiguration(source, context.actor.id))
    if (saved && !compatible) { setReviewed(false); setError('The starter pack changed. Review the current requirements before submitting.') }
  }, [loadingPack, source, reload, scope])

  useEffect(() => {
    if (!programId || loadingPack) return
    const current = ++generation.current
    const controller = new AbortController()
    const { signal } = controller
    setLoadingProgram(true)
      void Promise.all([
        v1<Aggregate>(scoped(path, context), { signal }),
        v1<Operations>(scoped(`${path}/operations`, context), { signal }),
      ]).then(([record, operations]) => {
        if (signal.aborted) return
        if (record.program?.id !== programId || record.program.legal_entity_id !== context.legal_entity.id ||
            operations.program_id !== programId || operations.program_version !== record.program.version) {
          throw Error('The Program changed. Reload before continuing.')
        }
        const saved = record.framework_adoptions?.find(matchingAdoption)
        if (existingProgramId && !saved) throw Error('This Program has no saved adoption for the selected framework.')
        if (reviewAdoptionId && saved?.status === 'PENDING' && saved.version !== reviewAdoptionVersion) {
          throw Error('This adoption proposal changed. Reopen it from Work & Approvals.')
        }
        if (!existingProgramId && saved && ['PENDING', 'ACTIVE'].includes(saved.status)) {
          writeNewAdoption(draftKey)
          setLocalSaved(false)
          setDirty(false)
        }
        setAggregate(record)
        setOps(operations.operations)
        const draft = config ?? restored?.configuration
        const compatible = restoreStarterConfiguration(source, draft, record.program.owner_principal_id)
        setConfig(saved?.configuration ? structuredClone(saved.configuration) :
          compatible ?? freshStarterConfiguration(source, record.program.owner_principal_id))
        if (!saved && draft && !compatible) {
          setReviewed(false)
          setError('The starter pack changed. Review the current requirements before submitting.')
        }
        if (saved?.status === 'DRAFT') setRationale(saved.rationale)
      }).catch(error => { if (!signal.aborted) setError(error.message) })
        .finally(() => { if (!signal.aborted) setLoadingProgram(false) })
    return () => { if (generation.current === current) generation.current++; controller.abort() }
  }, [programId, scope, source, loadingPack])

  useEffect(() => {
    if (step !== 3 && !choosingTarget) return
    const setChoices = choosingTarget ? setTargetUnits : setUnits
    const setMessage = choosingTarget ? setTargetMessage : setUnitMessage
    const eligible = (unit: Unit) => ['DEPARTMENT', 'ORGANIZATION_UNIT', 'FUNCTION', 'BUSINESS_UNIT'].includes(unit.kind)
    const directoryMessage = (available: Unit[]) => choosingTarget && !available.some(unit => unit.filterable)
      ? 'No selectable internal units are available in these results.'
      : available.length ? '' : 'No matching respondent units are available for this Program.'
    if (!programId && directoryQuery.length < 2) {
      const available = (context.scope_hierarchy?.organization_scopes ?? []).filter(eligible)
      setChoices(available)
      setMessage(available.length ? directoryMessage(available) : 'Enter at least two characters to search the organization directory.')
      return
    }
    const controller = new AbortController()
    const { signal } = controller
    setChoices([])
    setMessage(choosingTarget ? 'Loading authorized internal units…' : 'Loading eligible respondent units…')
    const timer = setTimeout(() => {
      const searchPath = programId ? `${path}/starter-respondent-units` : '/api/v1/context/organization-scopes'
      void v1<{ items: Unit[] }>(`${searchPath}?q=${encodeURIComponent(directoryQuery)}`, { signal }).then(result => {
        if (signal.aborted) return
        const available = (result.items ?? []).filter(eligible)
        setChoices(available)
        setMessage(directoryMessage(available))
      }).catch(error => { if (!signal.aborted) setMessage(error.message) })
    }, 250)
    return () => { clearTimeout(timer); controller.abort() }
  }, [programId, scope, context.scope_hierarchy, path, step, choosingTarget, directoryQuery])

  const adoption = aggregate?.framework_adoptions?.find(matchingAdoption)
  const locked = !!adoption && adoption.status !== 'DRAFT'
  const owner = !programId || aggregate?.program.owner_principal_id === context.actor.id
  const editable = !!owner && !locked && !busy
  const operation = (value: Action) => ops.find(item => item.command === `program.framework.${value}`)
  const canCreate = !!candidates?.owner_candidates?.some(candidate => candidate.id === context.actor.id)
  const reviewers = (candidates?.approval_authority_candidates ?? []).filter(candidate => candidate.id !== context.actor.id)
  const can = (value: Action) => value === 'draft' && !existingProgramId ? true : programId
    ? !!operation(value)?.can_act : canCreate && (value === 'create' || value === 'propose')
  const requirements = config?.requirements ?? []
  const filtered = requirements.filter(item => filter === 'ALL' || (filter === 'PENDING' ? !item.decision : item.decision === filter))
  const sourceLink = safeSource(template.official_source)
  const program = aggregate?.program
  const programScope = programScopeDescription(program?.scope)
  const jurisdiction = programJurisdiction(context, setup)
  const areaId = program?.organization_scope_id || setup.areaId
  const assessmentTarget = areaId ? setup.areaName || context.scope_hierarchy?.organization_scopes?.find(unit => unit.id === areaId)?.name || 'Internal unit'
    : choosingTarget ? '' : context.legal_entity.name
  const ownerName = owner ? context.actor.name : operation('propose')?.assigned_to?.display_name || 'Assigned Program Owner'
  const reviewerName = reviewers.find(candidate => candidate.id === setup.reviewerId)?.display_name || operation('approve')?.assigned_to?.display_name ||
    (program?.authority_principal_id === context.actor.id ? context.actor.name : 'Assigned independent reviewer')

  function leave() {
    if (!busy && (!dirty || window.confirm('Leave this unsaved Program draft?'))) onBack()
  }
  function editSetup(next: Partial<ProgramSetup>) {
    setSetup(current => ({ ...current, ...next }))
    setDirty(true)
  }
  function change(next: StarterConfiguration) {
    setConfig(next)
    setDirty(true)
    setNotice('')
  }
  function reviewRequirement(requirement: StarterRequirement, decision = requirement.decision) {
    setReviewError('')
    setEditing({ ...requirement, decision, reason: decision === requirement.decision ? requirement.reason : '' })
  }
  function saveRequirement(requirement: StarterRequirement) {
    if (!config || !editable) return
    if (!requirement.decision || (requirement.decision !== 'KEEP' && !requirement.reason.trim()) ||
      (requirement.decision === 'TAILOR' && (!requirement.title.trim() || !requirement.statement.trim()))) {
      setReviewError('Choose a decision and enter the wording and rationale it requires.')
      return
    }
    const next = requirement.decision === 'TAILOR' ? requirement : {
      ...keepStarterWording(requirement), decision: requirement.decision,
      reason: requirement.decision === 'REVIEW' ? requirement.reason : '',
    }
    const configuration = { ...config, requirements: requirements.map(item => item.code === next.code ? next : item) }
    setReviewed(false)
    if (filter !== 'ALL' && (filter === 'PENDING' || filter !== next.decision)) setFilter('ALL')
    change(configuration)
    if (!existingProgramId && !adoption && writeNewAdoption(draftKey, { ...snapshot(), configuration, reviewed: false })) {
      setLocalSaved(true)
      setDirty(false)
      setNotice('Tailoring saved in this browser tab.')
    }
    setEditing(undefined)
  }
  function openBank(requirement?: StarterRequirement) {
    if (dirty && !window.confirm('Template maintenance reloads the library. Discard unsaved Program changes?')) return
    const first = source[0]
    setBankRequirement(requirement ?? {
      code: '', title: '', statement: '', original_statement: '', reference: 'Bank-defined starter requirement; mapping requires review', version: 0,
      form_template_id: first?.form_template_id || '', form_template_version: first?.form_template_version || 1,
      form_name: first?.form_name || '', form_status: first?.form_status || 'DRAFT', form_approved: false,
      group_id: first?.group_id || '', group_title: first?.group_title || '', fields: [], decision: '', reason: '',
    })
  }
  function nextStep(next: number) {
    if (busy || (next !== 1 && !config)) return
    if (config && next > step && !locked) {
      const issue = (!programId && !setup.name.trim() ? 'Enter the name of the new Program.'
        : choosingTarget && !setup.areaId ? 'Choose an authorized internal unit.' : '') || starterStepError(config, 1)
      if (issue) { setError(issue); requestAnimationFrame(() => document.getElementById('fw-adoption-error')?.focus()); return }
    }
    setError('')
    setStep(next)
    requestAnimationFrame(() => stepHeading.current?.focus())
  }
  function confirmAction(value: Action) {
    if (!config || !can(value) || busy) return
    if (value === 'draft' && !existingProgramId) {
      if (!writeNewAdoption(draftKey, snapshot())) { setError('Draft storage is unavailable in this browser tab.'); return }
      setLocalSaved(true)
      setDirty(false)
      setNotice('Adoption draft saved in this browser tab.')
      return
    }
    const missingSetup = !programId && (!setup.name.trim() ? 'Enter a Program name in Requirements.'
      : setup.target === 'internal' && !setup.areaId ? 'Choose an authorized assessment area in Requirements.'
      : !setup.function.trim() ? 'Enter the owning function in People & review.'
      : !reviewers.some(item => item.id === setup.reviewerId) ? 'Choose an eligible independent reviewer.' : '')
    if (missingSetup) {
      setError(missingSetup)
      requestAnimationFrame(() => document.getElementById('fw-adoption-error')?.focus())
      return
    }
    if (value === 'propose') {
      const issue = starterStepError(config, 3) || (!reviewed ? 'Review the questionnaire settings before submitting.' : '')
      if (issue) { setError(issue); requestAnimationFrame(() => document.getElementById('fw-adoption-error')?.focus()); return }
    }
    setActionError('')
    setAction(value)
  }
  function snapshot(id = programId): NewAdoptionDraft {
    return { setup, configuration: config ?? undefined, programId: id || undefined,
      attempted: attempted.current, reviewed, rationale }
  }
  async function act(value: Action) {
    if (!config || busy || !can(value)) return
    if (value !== 'create' && !rationale.trim()) { setActionError('Enter a rationale for this proposal or decision.'); return }
    const current = generation.current
    const preparing = value === 'draft' || value === 'propose'
    let id = programId
    setBusy(true)
    setActionError('')
    setError('')
    setNotice('')
    try {
      let record = aggregate
      if (!id) {
        const recover = attempted.current
        attempted.current = true
        writeNewAdoption(draftKey, snapshot())
        id = await createFrameworkProgram(context, setup, recover)
        writeNewAdoption(draftKey, snapshot(id))
        if (current !== generation.current) return
        const created = `/api/v1/programs/${encodeURIComponent(id)}`
        record = await v1<Aggregate>(scoped(created, context))
        if (record.program.id !== id || record.program.legal_entity_id !== context.legal_entity.id ||
          record.program.owner_principal_id !== context.actor.id) throw Error('The new Program scope could not be verified.')
        setAggregate(record)
        if (value === 'propose') {
          const authority = await v1<Operations>(scoped(`${created}/operations`, context))
          const pending = record.framework_adoptions?.some(item => item.template_code === template.code && ['PENDING', 'ACTIVE'].includes(item.status))
          if (authority.program_id !== id || authority.program_version !== record.program.version ||
            (!pending && !authority.operations.some(item => item.command === 'program.framework.propose' && item.can_act))) {
            throw Error('The Program was created. Its current authority does not allow you to submit this adoption.')
          }
        }
      }
      if (!record) throw Error('Reload the Program before retrying.')
      if (value === 'create') {
        setAction(undefined)
        setNotice(actionReceipt.create)
        setDirty(false)
        setLocalSaved(true)
        return
      }
      const existing = record.framework_adoptions?.find(matchingAdoption)
      if (reviewAdoptionId && (existing?.status !== 'PENDING' || existing.version !== reviewAdoptionVersion)) {
        throw Error('This adoption proposal changed. Reopen it from Work & Approvals.')
      }
      const savedPath = `/api/v1/programs/${encodeURIComponent(id)}`
      const endpoint = preparing ? `${savedPath}/standards/${value}` : `${savedPath}/standards/${existing?.id}/${value}`
      const result = value === 'propose' && (existing?.status === 'PENDING' || existing?.status === 'ACTIVE') ? record :
        await command<Aggregate>(scoped(endpoint, context), {
        expected_version: record.program.version, rationale: rationale.trim(),
        ...(preparing ? { template_code: template.code, configuration: config } : {}),
      })
      if (current !== generation.current) return
      if (result.program?.id !== id || result.program.legal_entity_id !== context.legal_entity.id) throw Error('The receipt did not match the Program. Reload to verify its current version.')
      setAggregate(result)
      const saved = result.framework_adoptions?.find(matchingAdoption)
      if (saved?.configuration) setConfig(structuredClone(saved.configuration))
      if (value === 'reject') { setConfig(freshStarterConfiguration(source, record.program.owner_principal_id)); setReviewed(false); setStep(1) }
      if (value === 'propose' && !existingProgramId) {
        writeNewAdoption(draftKey)
        setLocalSaved(false)
      }
      if (value !== 'draft') setRationale('')
      setDirty(false)
      setAction(undefined)
      setNotice(actionReceipt[value])
      setOps([])
      try {
        const permissions = await v1<Operations>(scoped(`${savedPath}/operations`, context))
        if (current === generation.current && permissions.program_id === id && permissions.program_version === result.program.version) {
          setOps(permissions.operations)
        }
      } catch { if (current === generation.current) setError('Adoption permissions could not be refreshed. Reload the Program to continue.') }
    } catch (error) {
      if (current === generation.current) {
        const failure = error instanceof Error ? error.message : 'The adoption could not be saved.'
        setActionError(id && !programId ? `The Program draft exists. Retrying will use it. ${failure}` : failure)
      }
    } finally {
      if (current === generation.current) {
        if (id && id !== programId) setProgramId(id)
        setBusy(false)
      }
    }
  }

  return <div className="framework-adoption fw-wizard">
    <nav className="crumbs" aria-label="Breadcrumb"><button className="text-link" type="button" disabled={busy} onClick={onHome}>Home</button><Icon name="next"/>
      <button className="text-link" type="button" disabled={busy} onClick={leave}>Frameworks</button><Icon name="next"/><span aria-current="page">Adoption</span></nav>
    <header className="adoption-heading">
      <div><div className="eyebrow">FRAMEWORK → PROGRAM</div><h1>Adopt a framework</h1>
        <p>{template.title} · {template.edition || 'Edition to confirm'} · {dirty ? 'Unsaved changes' : adoption?.status === 'ACTIVE' ? 'Approved adoption' : adoption?.status === 'PENDING'
          ? 'Awaiting independent review' : localSaved || adoption?.status === 'DRAFT' ? 'Saved draft' : 'Starter reference'}</p></div>
      <div className="fw-actions"><button className="button" type="button" disabled={!config || locked || !can('draft') || busy}
        title={operation('draft')?.reason} onClick={() => confirmAction('draft')}>Save draft</button>
        <button className="text-link" type="button" disabled={busy} onClick={leave}>Exit</button></div>
    </header>
    {error && <div className="fw-notice" id="fw-adoption-error" role="alert" tabIndex={-1}>
      <Icon name="info"/><div><p>{error}</p><button className="text-link" type="button" disabled={busy}
        onClick={() => { if (!dirty || window.confirm('Reload and discard unsaved changes?')) setReload(value => value + 1) }}>Reload</button></div>
    </div>}
    {notice && <p className="fw-notice" role="status"><Icon name="check"/> {notice}</p>}
    {!programId && setupError && <p className="fw-notice" role="status"><Icon name="info"/> {setupError}</p>}
    <nav className="fw-steps" aria-label="Adoption steps">
      {steps.map(([title, description], index) => <button type="button" key={title} disabled={busy || (index > 0 && !config)}
        aria-current={step === index + 1 ? 'step' : undefined} onClick={() => nextStep(index + 1)}>
        <span className="fw-step-number" aria-hidden="true">{step > index + 1 ? <Icon name="check"/> : index + 1}</span>
        <span><strong>{title}</strong><small>{description}</small></span>
      </button>)}
    </nav>
    <div className="fw-layout">
      <div className="fw-main">
        <h2 className="fw-step-focus" ref={stepHeading} tabIndex={-1}>{steps[step - 1]?.[0]}</h2>
        {step === 1 && <section className="fw-panel">
          <header className="fw-panel-heading"><div><h2>Program scope</h2><p>{programId ? 'Review the Program and its saved scope.' : 'Name the new Program and define what it will assess.'}</p></div></header>
          <div className="fw-panel-body">
            <label>Program name<input value={program?.name ?? setup.name} readOnly={!!programId || busy} maxLength={200}
              onChange={event => editSetup({ name: event.target.value })}/></label>
            <div className="fw-scope-choices" role="group" aria-label="Assessment scope options">
              <button className="button" type="button" disabled={!!programId || busy} aria-pressed={!programId && setup.target === 'bank'}
                onClick={() => editSetup({ target: 'bank', areaId: '', areaName: undefined, areaJurisdiction: undefined })}><Icon name="globe"/> Bank</button>
              <button className="button" type="button" disabled={!!programId || busy} aria-pressed={!programId && setup.target === 'internal'}
                onClick={() => editSetup({ target: 'internal' })}><Icon name="users"/> Internal units</button>
              <button className="button" type="button" disabled title="Vendor engagement targets are unavailable in v1 Program adoption"><Icon name="layers"/> Vendor engagements</button>
            </div>
            {programId ? programScope && <p>{programScope}</p> : <div className="fw-new-program-fields">
              {setup.target === 'internal' ? <>
                <div className="fw-field-grid fw-target-options" role="radiogroup" aria-label="Internal assessment target">
                  {setup.areaId && !targetUnits.some(unit => unit.id === setup.areaId) && <label>
                    <input type="radio" name="fw-internal-target" checked readOnly/> {assessmentTarget}</label>}
                  {targetUnits.map(unit => <label key={unit.id}>
                    <input type="radio" name="fw-internal-target" checked={setup.areaId === unit.id} disabled={!unit.filterable}
                      onChange={() => editSetup({ areaId: unit.id, areaName: unit.name, areaJurisdiction: unit.jurisdiction })}/>
                    <span>{unit.name}</span></label>)}
                </div>
                {targetMessage && <p role="status">{targetMessage}</p>}
                <details className="fw-target-search">
                  <summary>Search internal units</summary>
                  <label>Find an internal unit<input type="search" value={targetQuery} onChange={event => setTargetQuery(event.target.value)} maxLength={120}/></label>
                </details>
              </> : <p>Assessment target · {context.legal_entity.name}. Respondent units are assigned in Step 3.</p>}
            </div>}
          </div>
        </section>}
        {(loadingPack || loadingProgram) && <p className="fw-panel fw-panel-body" role="status">Loading framework and Program records…</p>}
        {!loadingPack && !loadingProgram && !config && <p className="fw-panel fw-panel-body" role="status">
          {source.length ? 'The Program or the starter configuration could not be loaded.' : 'Starter requirements are unavailable for this legal entity.'}
        </p>}
        {step === 1 && config && <StarterRequirements requirements={filtered} total={requirements.length} editable={editable} filter={filter}
          onFilter={setFilter} onKeep={() => { setReviewed(false); change({ ...config, requirements: requirements.map(item => item.decision ? item : keepStarterWording(item)) }) }}
          onReview={reviewRequirement} onApplicability={(item, included) => reviewRequirement(item, included ? 'KEEP' : 'REVIEW')}
          onQuestions={setViewingQuestions}/>}
        {step === 1 && permissions.canManage && <button className="button fw-add-bank" type="button" disabled={busy} onClick={() => openBank()}>Add starter requirement</button>}
        {step === 2 && config && <StarterMonitoring config={config} editable={editable} reviewed={reviewed} onReview={setReviewed}/>}
        {step === 3 && config && <>
          <StarterPeople config={config} owner={ownerName} reviewer={programId ? reviewerName : setup.reviewerId} editable={editable}
            programId={programId} assessmentTarget={assessmentTarget} edition={`${template.title}${template.edition ? ` · ${template.edition}` : ''}`}
            reviewerOptions={programId ? undefined : reviewers} onReviewer={reviewerId => editSetup({ reviewerId })}
            units={units} query={unitQuery} onQuery={setUnitQuery} unitMessage={unitMessage} onUnits={ids => change({ ...config, respondent_scope_ids: ids })}>
            {!programId && <>
              <label>Owning function<input value={setup.function} maxLength={120} required disabled={!editable}
                onChange={event => editSetup({ function: event.target.value })}/></label>
              {jurisdiction && <label>Jurisdiction<input readOnly value={jurisdiction}/></label>}
              <label>Scope description (optional)<textarea value={setup.scope} maxLength={2000} disabled={!editable}
                onChange={event => editSetup({ scope: event.target.value })}/></label>
            </>}
          </StarterPeople>
          {!programId && !config.respondent_scope_ids.length && can('create') && <div className="fw-panel fw-panel-body">
            <p>If your teams are unavailable in the directory search, create the Program draft to load its eligible teams.</p>
            <button className="button" type="button" disabled={busy} onClick={() => confirmAction('create')}>Create Program draft</button>
          </div>}
        </>}
        <footer className="fw-panel fw-footer">
          {step === 1 ? <button className="text-link" type="button" disabled={busy} onClick={leave}>Framework library</button>
            : <button className="button" type="button" disabled={busy} onClick={() => nextStep(step - 1)}>Back</button>}
          <span>Step {step} of 3{dirty ? ' · Unsaved changes' : localSaved || adoption?.status === 'DRAFT' ? ' · Saved draft' : ''}</span>
          {step < 3 ? <button className="button primary" type="button" disabled={!config || busy} onClick={() => nextStep(step + 1)}>Continue <Icon name="arrow"/></button>
            : <button className="button primary" type="button" disabled={busy || locked || !can('propose')} title={operation('propose')?.reason}
              onClick={() => confirmAction('propose')}>Review &amp; submit <Icon name="arrow"/></button>}
        </footer>
      </div>
      <aside className="fw-panel fw-preview" aria-label="Program preview">
        <header><div className="eyebrow">PROGRAM PREVIEW</div><h2>{program?.name || setup.name.trim() || 'Untitled Program'}</h2>
          <span className="pill">{program?.type ? program.type.replaceAll('_', ' ').toLowerCase() : 'Starter adoption'}</span></header>
        <div className="fw-panel-body">
          <dl className="fw-facts">
            <div><dt>Requirements reviewed</dt><dd>{config ? `${requirements.filter(item => item.decision).length} / ${requirements.length}` : '—'}</dd></div>
            <div><dt>Applicability reviews</dt><dd>{config ? requirements.filter(item => item.decision === 'REVIEW').length : '—'}</dd></div>
            <div><dt>Tailored expectations</dt><dd>{config ? requirements.filter(item => item.decision === 'TAILOR').length : '—'}</dd></div>
            <div><dt>Unique questions</dt><dd>{starterQuestions(config?.requirements ?? source).length}</dd></div>
            <div><dt>Participating teams</dt><dd>{config?.respondent_scope_ids.length ?? '—'}</dd></div>
          </dl>
          <div className="fw-preview-section"><h3>Included targets</h3><p>{assessmentTarget || 'Choose an assessment target.'}</p>{(programScope || setup.scope) && <p>{programScope || setup.scope}</p>}</div>
          {programId && <div className="fw-preview-section fw-actions">
            <a className="text-link" href={`?screen=programs&program=${encodeURIComponent(programId)}`}>Open Program <Icon name="arrow"/></a>
            {program?.name && <a className="text-link" href={`?${new URLSearchParams({ screen: 'programs', program_search: program.name })}`}>View in Programs <Icon name="arrow"/></a>}
          </div>}
          <div className="fw-preview-section"><h3>Source edition</h3><p>{template.publisher} · {template.edition || 'Edition to confirm'}</p>
            <p>{template.source_note}</p>{sourceLink && <a className="text-link" href={sourceLink} target="_blank" rel="noopener noreferrer">Open source <Icon name="external"/></a>}</div>
          {adoption?.status === 'PENDING' && <div className="fw-preview-section"><h3>Independent review</h3>
            <p>{adoption.rationale}</p><div className="fw-actions">
              <button className="button primary" type="button" disabled={!can('approve') || busy} onClick={() => confirmAction('approve')}>Approve adoption</button>
              <button className="button" type="button" disabled={!can('reject') || busy} onClick={() => confirmAction('reject')}>Reject adoption</button>
            </div></div>}
          {adoption?.status === 'ACTIVE' && <div className="fw-preview-section"><h3>Approved adoption</h3><p>The Program can use the approved starter requirements.</p></div>}
        </div>
      </aside>
    </div>
    <StarterForms requirements={config?.requirements ?? source}/>

    {editing && <RecordDialog title="Review requirement" className="fw-adoption-dialog" onClose={() => setEditing(undefined)}>
      <p><strong>{editing.code} · {editing.group_title}</strong></p><p>{editing.reference}</p>
      <details open><summary>Framework original</summary><p>{editing.original_statement}</p></details>
      <label>Program requirement decision<select disabled={!editable} value={editing.decision} onChange={event => {
        setReviewError('')
        setEditing({ ...editing, decision: event.target.value as StarterRequirement['decision'], reason: '' })
      }}><option value="">Choose a decision</option><option value="KEEP">Keep the default wording</option>
        <option value="TAILOR">Tailor for this Program</option><option value="REVIEW">Flag for applicability review</option></select></label>
      <label>Requirement title<input readOnly={!editable || editing.decision !== 'TAILOR'} maxLength={200} value={editing.title}
        onChange={event => setEditing({ ...editing, title: event.target.value })}/></label>
      <label>Requirement wording<textarea readOnly={!editable || editing.decision !== 'TAILOR'} maxLength={2000}
        value={editing.decision === 'KEEP' ? editing.original_statement : editing.statement} onChange={event => setEditing({ ...editing, statement: event.target.value })}/></label>
      {(editing.decision === 'TAILOR' || editing.decision === 'REVIEW') && <label>Reason for the Program decision<textarea readOnly={!editable} maxLength={2000}
        value={editing.reason} onChange={event => setEditing({ ...editing, reason: event.target.value })}/></label>}
      {editing.decision === 'REVIEW' && <p>The requirement stays linked to the framework and needs an applicability decision.</p>}
      <h3>Linked questions</h3>
      <p>{editing.form_name} · Revision {editing.form_template_version}</p>
      <ul className="fw-question-preview">{editing.fields.map(field => <li key={field.id}>{field.label}</li>)}</ul>
      {reviewError && <p role="alert">{reviewError}</p>}
      {permissions.canManage && <button className="text-link" type="button" title={permissions.reason} onClick={() => {
        if (dirty && !window.confirm('Template maintenance reloads the library. Discard unsaved Program changes?')) return
        setBankRequirement(structuredClone(source.find(item => item.code === editing.code) || editing))
        setEditing(undefined)
      }}>Manage bank template &amp; question link</button>}
      {editable && source.some(item => item.code === editing.code && (item.version !== editing.version || item.form_template_version !== editing.form_template_version ||
        item.form_template_id !== editing.form_template_id || item.group_id !== editing.group_id)) &&
        <button className="text-link" type="button" onClick={() => {
          const bank = source.find(item => item.code === editing.code)
          if (bank) setEditing({ ...bank, title: editing.title, statement: editing.statement, decision: editing.decision, reason: editing.reason })
        }}>Use current bank question link</button>}
      <div className="fw-actions">
        <button className="button" type="button" onClick={() => setEditing(undefined)}>{editable ? 'Cancel' : 'Close'}</button>
        {editable && <button className="button primary" type="button" onClick={() => saveRequirement(editing)}>Save tailoring</button>}
      </div>
    </RecordDialog>}
    {viewingQuestions && <RecordDialog title="Linked assessment questions" onClose={() => setViewingQuestions(undefined)}>
      <p>{viewingQuestions.form_name} · Revision {viewingQuestions.form_template_version}</p><h3>{viewingQuestions.group_title}</h3>
      <ul className="fw-question-preview">{viewingQuestions.fields.map(field => <li key={field.id}>
        <strong>{field.label}</strong><small>{field.type.replaceAll('_', ' ')} · {field.required ? 'Required' : 'Optional'}</small>
        {!!field.options?.length && <small>{field.options.join(' · ')}</small>}</li>)}</ul>
      <a className="button" href={groupHref(viewingQuestions)}>Open this group in Forms <Icon name="arrow"/></a>
    </RecordDialog>}
    {bankRequirement && <BankRequirementDialog key={bankRequirement.code} initial={bankRequirement} path={sourcePath}
      onClose={() => setBankRequirement(undefined)} onSaved={() => {
        setBankRequirement(undefined)
        setReload(value => value + 1)
        setNotice('Bank template updated. Existing Program adoptions retain their saved copies.')
      }}/>}
    {action && <RecordDialog title={actionTitle[action]} className={action === 'propose' ? 'fw-adoption-dialog' : undefined}
      closeDisabled={busy} onClose={() => setAction(undefined)}>
      <p><strong>{program?.name || setup.name}</strong> · {template.title}</p>
      {action === 'propose' && <p>Sending this adoption requests independent review of the pinned requirements, questionnaire links, and participating teams.</p>}
      {action === 'propose' && !programId && <p>This creates the new Program before submitting its adoption.</p>}
      {action === 'create' && <p>This creates a draft Program so you can load its eligible participating teams.</p>}
      {(action === 'draft' || action === 'propose') && config && <dl className="fw-facts">
        {action === 'propose' && <>
          <div><dt>Assessment target</dt><dd>{assessmentTarget}</dd></div>
          <div><dt>Program owner</dt><dd>{ownerName}</dd></div>
          <div><dt>Independent reviewer</dt><dd>{reviewerName}</dd></div>
        </>}
        <div><dt>Requirements reviewed</dt><dd>{requirements.filter(item => item.decision).length} / {requirements.length}</dd></div>
        <div><dt>Unique questions</dt><dd>{starterQuestions(requirements).length}</dd></div>
        <div><dt>Participating teams</dt><dd>{config.respondent_scope_ids.length}</dd></div>
      </dl>}
      {action !== 'create' && <label>{action === 'approve' || action === 'reject' ? 'Review decision rationale' : 'Adoption rationale'}
        <textarea value={rationale} maxLength={2000} disabled={busy} onChange={event => { setRationale(event.target.value); setDirty(true) }}/></label>}
      {actionError && <p role="alert">{actionError}</p>}
      <div className="fw-actions"><button className="button" type="button" disabled={busy} onClick={() => setAction(undefined)}>Cancel</button>
        <button className="button primary" type="button" disabled={busy || !can(action)} onClick={() => void act(action)}>{busy ? 'Saving…' : actionButton[action]}</button></div>
    </RecordDialog>}
  </div>
}

function BankRequirementDialog({ initial, path, onSaved, onClose }: { initial: StarterRequirement; path: string; onSaved: () => void; onClose: () => void }) {
  const [edit, setEdit] = useState(initial)
  const [forms, setForms] = useState<NativeForm[]>([])
  const [formId, setFormId] = useState(initial.form_template_id)
  const [version, setVersion] = useState(initial.form_template_version)
  const [form, setForm] = useState<NativeForm>()
  const [rationale, setRationale] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    void v1<{ items: { template: NativeForm }[] }>('/api/v1/forms/templates?limit=100', { signal })
      .then(result => { if (!signal.aborted) setForms(result.items.map(item => item.template)) })
      .catch(error => { if (!signal.aborted) setError(error.message) })
    return () => controller.abort()
  }, [])
  async function load() {
    setError('')
    setForm(undefined)
    setBusy(true)
    try {
      const result = await v1<NativeForm>(`/api/v1/forms/templates/${encodeURIComponent(formId)}/revisions/${version}`)
      if (result.id !== formId || result.version !== version) throw Error('The questionnaire revision did not match.')
      setForm(result)
      if (result.sections.some(group => group.id === edit.group_id)) setEdit({ ...edit, form_template_id: formId, form_template_version: version })
    } catch (error) { setError(error instanceof Error ? error.message : 'Questionnaire unavailable.') }
    finally { setBusy(false) }
  }
  async function save() {
    if (!edit.code.trim() || !rationale.trim() || edit.form_template_id !== formId || edit.form_template_version !== version) {
      setError('Enter a reason and load the selected questionnaire revision before saving.')
      return
    }
    setError('')
    setBusy(true)
    try { await command(`${path}/${encodeURIComponent(edit.code)}`, { requirement: edit, rationale: rationale.trim() }); onSaved() }
    catch (error) { setError(error instanceof Error ? error.message : 'Library change failed.') }
    finally { setBusy(false) }
  }
  return <RecordDialog title="Manage bank starter requirement" onClose={onClose} closeDisabled={busy}>
    <fieldset disabled={busy}>
      {initial.version === 0 && <label>Requirement code<input maxLength={64} pattern="[A-Z][A-Z0-9_]*" value={edit.code}
        onChange={event => setEdit({ ...edit, code: event.target.value.toUpperCase() })}/></label>}
      <label>Requirement title<input maxLength={200} value={edit.title} onChange={event => setEdit({ ...edit, title: event.target.value })}/></label>
      <label>Requirement wording<textarea maxLength={2000} value={edit.statement} onChange={event => setEdit({ ...edit, statement: event.target.value })}/></label>
      <p>Changes apply to the bank template for future adoptions. Saved Program copies retain their reviewed revisions.</p>
      <label>Questionnaire<select value={formId} onChange={event => {
        setFormId(event.target.value)
        const selected = forms.find(item => item.id === event.target.value)
        if (selected) setVersion(selected.version)
        setForm(undefined)
      }}>
        {!forms.some(item => item.id === formId) && <option value={formId}>{edit.form_name || 'Select a form'}</option>}
        {forms.map(item => <option key={item.id} value={item.id}>{item.name} · Latest revision {item.version}</option>)}
      </select></label>
      <label>Questionnaire version<input type="number" min={1} value={version} onChange={event => { setVersion(Number(event.target.value)); setForm(undefined) }}/></label>
      <button className="button" type="button" disabled={!formId || version < 1} onClick={() => void load()}>Load questionnaire groups</button>
      {form && <label>Question group<select value={edit.group_id} onChange={event => setEdit({ ...edit, form_template_id: form.id, form_template_version: form.version, group_id: event.target.value })}>
        <option value="">Select a group</option>{form.sections.filter(group => form.fields.some(field => field.section_id === group.id))
          .map(group => <option value={group.id} key={group.id}>{group.title}</option>)}
      </select></label>}
      <label>Reason for the library change<textarea maxLength={2000} value={rationale} onChange={event => setRationale(event.target.value)}/></label>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <div className="fw-actions"><button className="button" disabled={busy} type="button" onClick={onClose}>Cancel</button>
      <button className="button primary" disabled={busy || !edit.code.trim() || edit.form_template_id !== formId || edit.form_template_version !== version}
        type="button" onClick={() => void save()}>Save bank template</button></div>
  </RecordDialog>
}
