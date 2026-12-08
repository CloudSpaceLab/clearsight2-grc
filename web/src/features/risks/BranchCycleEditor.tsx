import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { command, scoped, v1 } from '../programs/v1Client'
import { Icon } from '../../shared/Icons'
import { useV1Session } from '../programs/V1Session'
import { publishedBranchDefinitions } from './publishedBranchDefinition'

type Person = { id: string; name: string }
type Definition = { id: string; code: string; name: string; version: number; status: string }

const steps = ['Period & definition', 'Branches & reviewers', 'Review']
const headings = ['Choose the period and deadline', 'Assign the reporting branches', 'Review the cycle']
type CycleDraft = { name: string; month: string; deadline: string; owner: string; reviewer: string; region: string; directorate: string; includeBranch: boolean; step: number; programId: string; definitionId: string }

function localDate(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

function readCycleDraft(key: string): Partial<CycleDraft> {
  try {
    const saved = sessionStorage.getItem(key)
    if (!saved) return {}
    const value: unknown = JSON.parse(saved)
    if (!value || typeof value !== 'object') return {}
    const item = value as Record<string, unknown>
    return {
      name: typeof item.name === 'string' ? item.name : '',
      programId: typeof item.programId === 'string' ? item.programId : '',
      definitionId: typeof item.definitionId === 'string' ? item.definitionId : '',
      month: typeof item.month === 'string' ? item.month : '',
      deadline: typeof item.deadline === 'string' ? item.deadline : '',
      owner: typeof item.owner === 'string' ? item.owner : '',
      reviewer: typeof item.reviewer === 'string' ? item.reviewer : '',
      region: typeof item.region === 'string' ? item.region : '',
      directorate: typeof item.directorate === 'string' ? item.directorate : '',
      includeBranch: item.includeBranch === true,
      step: [1, 2, 3].includes(Number(item.step)) ? Number(item.step) : 1,
    }
  } catch { return {} }
}

export function BranchCycleEditor({ branchId, branch, people, href }: {
  branchId: string; branch: string; people: Person[]; href: string
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const { context } = useV1Session()
  const draftKey = `branch-kri-cycle-draft:${context?.actor.id ?? ''}:${branchId}`
  const [draft] = useState(() => readCycleDraft(draftKey))
  const [definition, setDefinition] = useState<Definition>()
  const [definitions,setDefinitions]=useState<Definition[]>([])
  const [programId,setProgramId]=useState(draft.programId || '')
  const [programs,setPrograms]=useState<{id:string;name:string;version:number}[]>([])
  const [programStatus,setProgramStatus]=useState('Loading available Programs…')
  const [error, setError] = useState('')
  const [step, setStep] = useState(draft.step ?? 1)
  const [name, setName] = useState(draft.name ?? 'Branch operational return')
  const [month, setMonth] = useState(draft.month || localDate(new Date()).slice(0, 7))
  const [deadline, setDeadline] = useState(draft.deadline || localDate(new Date(Date.now() + 20 * 86400000)))
  const [owner, setOwner] = useState(draft.owner || context?.actor.id || '')
  const [reviewer, setReviewer] = useState(draft.reviewer || '')
  const [includeBranch, setIncludeBranch] = useState(draft.includeBranch ?? false)
  const [region, setRegion] = useState(draft.region ?? '')
  const [directorate, setDirectorate] = useState(draft.directorate ?? '')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<{ id: string; return_ids: string[] }>()

  useEffect(() => {
    if (saved) { sessionStorage.removeItem(draftKey); return }
    sessionStorage.setItem(draftKey, JSON.stringify({ name, month, deadline, owner, reviewer, region, directorate, includeBranch, step,programId,definitionId:definition?.id || draft.definitionId }))
  }, [deadline, draftKey, month, name, owner, reviewer, region, directorate, includeBranch, saved, step,programId,definition?.id,draft.definitionId])

  useEffect(()=>{
    if(!context)return
    const controller=new AbortController()
    void v1<{items:{program:{id:string;name:string;version:number;status:string;legal_entity_id:string}}[]}>(scoped('/api/v1/programs?limit=25',context),{signal:controller.signal}).then(page=>{
      if(controller.signal.aborted)return
      setPrograms(page.items.map(item=>item.program).filter(item=>item.status==='ACTIVE' && item.legal_entity_id===context.legal_entity.id))
      setProgramStatus(page.items.length>=25?'Showing up to 25 available Programs. Use the Program register to inspect other records.':'')
    }).catch(()=>{if(!controller.signal.aborted)setProgramStatus('Available Programs could not be loaded. Reload to select a Program, or keep this return standalone.')})
    return()=>controller.abort()
  },[context])

  useEffect(() => { heading.current?.focus() }, [step, saved])
  useEffect(() => {
    const controller = new AbortController()
    void publishedBranchDefinitions<Definition>(controller.signal).then(forms=>{
     if(controller.signal.aborted)return
     setDefinitions(forms);setDefinition(forms.find(item=>item.id===draft.definitionId) || forms[0])
     if(!forms.length)setError('Publish and independently approve a form for Branch KRI returns before creating a cycle.')
    }).catch(failure=>{if(!controller.signal.aborted)setError(failure instanceof Error?failure.message:'Reporting definitions could not be loaded.')})
    return () => controller.abort()
  }, [])

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || saved || !definition) return
    const program=programs.find(item=>item.id===programId)
    if(programId && !program){setError('Reload and select an available active Program, or keep this return standalone.');return}
    setError('')
    if (step === 1) {
      const fields = new FormData(event.currentTarget)
      const enteredName = String(fields.get('name') ?? '').trim()
      const enteredMonth = String(fields.get('month') ?? '')
      const enteredDeadline = String(fields.get('deadline') ?? '')
      if (enteredName.length < 3 || !enteredMonth || !enteredDeadline || enteredDeadline.slice(0, 7) <= enteredMonth) {
        setError('Name the cycle and choose a deadline after the reporting month ends.')
        return
      }
      setName(enteredName)
      setMonth(enteredMonth)
      setDeadline(enteredDeadline)
    }
    if (step >= 2 && (!includeBranch || !owner || !reviewer || owner === reviewer)) {
      setError(!includeBranch ? 'Select at least one reporting branch.' : 'Select different people as return owner and independent reviewer.')
      return
    }
    if (step >= 2 && (!region.trim() || !directorate.trim())) {
      setError('Capture the reporting branch’s region and directorate.')
      return
    }
    if (step < 3) { setStep(step + 1); return }
    setBusy(true)
    try {
      setSaved(await command<{ id: string; return_ids: string[] }>('/api/v1/branch-kri/cycles', {
        name: name.trim(), reporting_month: month, submission_deadline: deadline,
        form_id: definition.id, form_version: definition.version,
        ...(program ? {program_id:program.id,program_version:program.version} : {}),
        assignments: [{ branch_id: branchId, respondent_id: owner, reviewer_id: reviewer, region: region.trim(), directorate: directorate.trim() }],
      }))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The reporting cycle could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="risk-workspace risk-overview branch-cycle-workspace kri-workspace">
    <header className="risk-heading"><div><span className="risk-eyebrow">KRI setup</span>
      <h1>Create branch reporting cycle</h1><p>Define the month, assign branch owners and confirm the question set.</p></div>
      <a className="button" href={href}>Save &amp; exit</a>
    </header>
    <nav className="branch-cycle-steps" aria-label="Wizard progress">
      {steps.map((label, index) => <button key={label} type="button" disabled={index + 1 > step || busy || !!saved}
        aria-current={index + 1 === step ? 'step' : undefined} onClick={() => { setError(''); setStep(index + 1) }}>
        <b>{index + 1}</b><span>{label}</span>
      </button>)}
    </nav>
    <form className="risk-panel branch-cycle-form" onSubmit={event => void advance(event)}>
      <div className="branch-cycle-fields">
      <h2 id="branch-cycle-title" ref={heading} tabIndex={-1}>{saved ? 'Cycle created' : headings[step - 1]}</h2>
      {saved ? <><p>One return assigned for {branch}.</p>
        <a className="button primary" href={`${href}&branch_return=${encodeURIComponent(saved.return_ids[0] ?? '')}`}>Open return</a>
      </> : step === 1 ? <>
        <p>The question set is pinned when the cycle is created.</p>
        <div className="branch-cycle-grid">
        <label className="risk-field">Cycle name<input name="name" required maxLength={240} value={name} onChange={event => setName(event.target.value)}/></label>
        <label className="risk-field">Reporting month<input name="month" required type="month" value={month} onInput={event => setMonth(event.currentTarget.value)} onChange={event => setMonth(event.target.value)}/></label>
        <label className="risk-field">Submission due date<input name="deadline" required type="date" value={deadline} onInput={event => setDeadline(event.currentTarget.value)} onChange={event => setDeadline(event.target.value)}/></label>
        <label className="risk-field">Program context (optional)<select value={programId} onChange={event=>setProgramId(event.target.value)}>
          <option value="">Standalone branch return</option>
          {programs.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        </div>
        {programStatus && <p role="status">{programStatus}</p>}
        <label className="risk-field">Reporting definition<select required disabled={busy || !definitions.length} value={definition?.id || ""} onChange={event=>setDefinition(definitions.find(item=>item.id===event.target.value))}>{definitions.map(item=><option key={item.id} value={item.id}>{item.name} · Revision {item.version}</option>)}</select></label>
        <p className="branch-definition-help">Only published forms approved for Branch KRI returns appear here. Earlier revisions stay pinned to their saved cycles.</p>
        {definition?.code.startsWith("STAGING-") && <p className="rcsa-notice">Synthetic staging definition for demonstration. Operational question interpretation and thresholds remain unapproved.</p>}
        <div className="branch-cycle-definition branch-cycle-template"><Icon name="form"/>
          {definition ? <><strong>{definition.name}</strong><span className="risk-status">Revision {definition.version}</span></>
            : <p role="status">Loading the reporting definition…</p>}
        </div>
      </> : step === 2 ? <>
        <p>Each branch gets one return. Assign accountable owners separately from the reviewer.</p>
        <label className="risk-field">Independent reviewer<select required value={reviewer} onChange={event => setReviewer(event.target.value)}>
          <option value="">Choose reviewer</option>{people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select></label>
        <div className="branch-assignment-row">
        <label className="branch-assignment-select"><input type="checkbox" checked={includeBranch}
          onChange={event => setIncludeBranch(event.target.checked)}/>{branch}</label>
        <label className="risk-field">Return owner<select required value={owner} onChange={event => setOwner(event.target.value)}>
          <option value="">Choose owner</option>{people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select></label>
        <label className="risk-field">Region<input required maxLength={160} value={region} onChange={event => setRegion(event.target.value)}/></label>
        <label className="risk-field">Directorate<input required maxLength={160} value={directorate} onChange={event => setDirectorate(event.target.value)}/></label>
        </div>
      </> : <>
        <dl className="branch-cycle-review">
          {[['Reporting month', month], ['Deadline', deadline], ['Branches', '1'],
            ['Reviewer', people.find(person => person.id === reviewer)?.name]].map(([label, value]) =>
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <table className="risk-register-table"><thead><tr><th scope="col">Branch</th><th scope="col">Directorate / region</th><th scope="col">Owner</th></tr></thead>
          <tbody><tr><td>{branch}</td><td data-label="Directorate / region">{directorate} / {region}</td><td data-label="Owner">{people.find(person => person.id === owner)?.name}</td></tr></tbody></table>
        <p className="branch-cycle-definition">Creating a cycle creates expected return slots. It does not prefill values or approve any return.</p>
      </>}
      {error && <p role="alert">{error}</p>}
      </div>
      <footer>
        {step === 1 || saved ? <a className="button" href={href} onClick={() => sessionStorage.removeItem(draftKey)}>{saved ? 'Back to branch returns' : 'Discard cycle'}</a> :
          <button className="button" type="button" disabled={busy} onClick={() => { setError(''); setStep(step - 1) }}>Back</button>}
        <span>Step {step} of 3</span>
        {!saved && <button className="button primary" disabled={!definition || busy}>{step < 3 ? 'Continue' : 'Create reporting cycle'}</button>}
      </footer>
    </form>
  </section>
}
