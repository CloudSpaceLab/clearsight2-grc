import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../shared/Icons'
import { CreateProgramDialog } from '../programs/CreateProgramDialog'
import { useV1Session } from '../programs/V1Session'
import { scoped, v1 } from '../programs/v1Client'
import { parseEditions, parseReferenceTemplates, parseFrameworkProgramUsage, frameworkUsageLabel, safeSource } from './frameworkCatalog'
import type { Edition, ReferenceTemplate, FrameworkProgramUsage } from './frameworkCatalog'
import { FrameworkAdoption } from './FrameworkAdoption'
import { FrameworkStarterWizard } from './FrameworkStarterWizard'
import { parseStarterPreview, starterQuestionCount } from './frameworkLibraryPreview'
import type { StarterPreview } from './frameworkLibraryPreview'
import './frameworkLibraryV215.css'

const jurisdictions: Record<string, string> = { ALL: 'All jurisdictions', GLOBAL: 'Global', NG: 'Nigeria', KE: 'Kenya', ZA: 'South Africa', GH: 'Ghana', EU: 'European Union', UK: 'United Kingdom', US: 'United States' }
const referenceOrder = ['ISO_27001_2022', 'NIST_CSF_2', 'PCI_DSS_4_0_1', 'GDPR_2016_679', 'NDPA_2023', 'UK_DPA_2018', 'DORA_2022_2554', 'SOC_2']
const catalogue = '/api/v1/framework-catalog'
const jurisdictionName = (id: string) => jurisdictions[id] || id
const rights = (value: string) => value === 'CITATIONS_ONLY' ? 'Citations only' : value === 'SUMMARIES_PERMITTED' ? 'Summaries permitted' : 'Rights unavailable'

type Entry =
  | { kind: 'template'; id: string; title: string; description: string; record: ReferenceTemplate }
  | { kind: 'edition'; id: string; title: string; description: string; record: Edition }

function frameworkMark(code: string, jurisdiction: string) {
  return ['ISO', 'NIST', 'PCI', 'SOC'].find(label => code.toUpperCase().startsWith(label))
    || (jurisdiction === 'GLOBAL' ? 'REF' : jurisdiction.slice(0, 3))
}

type Result<T> = { items: T[]; loading: boolean; error: string }
const empty = <T,>(): Result<T> => ({ items: [], loading: false, error: '' })
const message = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback

export function V1FrameworkLibrary({ onDirty, onHome }: { onDirty?: (dirty: boolean) => void; onHome: () => void }) {
  const { context, loading: sessionLoading } = useV1Session()
  const [templates, setTemplates] = useState<Result<ReferenceTemplate>>(empty)
  const [editions, setEditions] = useState<Result<Edition>>(empty)
  const [usage, setUsage] = useState<FrameworkProgramUsage[] | null>(null)
  const [usageError, setUsageError] = useState(false)
  const [previews, setPreviews] = useState<Record<string, StarterPreview[] | null>>({})
  const [jurisdiction, setJurisdiction] = useState('ALL')
  const [query, setQuery] = useState('')
  const [inPrograms, setInPrograms] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [adoption, setAdoption] = useState<Entry>()
  const [setupEdition, setSetupEdition] = useState<Edition>()
  const [editionProgram, setEditionProgram] = useState('')
  const [savedTarget, setSavedTarget] = useState(() => {
    const query = new URLSearchParams(window.location.search)
    const program = query.get('adoption_program')
    const template = query.get('adoption_template')
    const edition = query.get('adoption_edition')
    const adoptionId = query.get('adoption_id')
    const adoptionVersion = Number(query.get('adoption_version'))
    return program && (template || edition) && /^[0-9a-f-]{36}$/i.test(program) ? { program, template, edition, adoptionId, adoptionVersion } : undefined
  })
  const [savedEdition, setSavedEdition] = useState<Edition | null>()
  const [retry, setRetry] = useState(0)
  const scope = `${context?.tenant.id || ''}:${context?.legal_entity.id || ''}:${context?.actor.id || ''}`
  const editionJurisdiction = jurisdiction === 'ALL' ? 'GLOBAL' : jurisdiction
  const editionKey = JSON.stringify([scope, editionJurisdiction, retry])
  const requestKey = useRef(editionKey)
  requestKey.current = editionKey
  const opener = useRef('')

  useEffect(() => {
    if (!context || !savedTarget?.edition) return
    const controller = new AbortController()
    const { program, edition } = savedTarget
    void v1<{ program: { id: string; legal_entity_id: string; jurisdiction?: string }; framework_adoptions?: {
      id: string; edition_id: string; publisher_code: string; framework_code: string; edition_code: string; status: string
    }[] }>(scoped(`/api/v1/programs/${encodeURIComponent(program)}`, context), { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return
      const entry = result.framework_adoptions?.find(item => item.edition_id === edition &&
        (savedTarget.adoptionId ? item.id === savedTarget.adoptionId : item.status !== 'REJECTED'))
      if (!entry || result.program.id !== program || result.program.legal_entity_id !== context.legal_entity.id) {
        setSavedEdition(null)
        return
      }
      setSavedEdition({ id: edition, title: entry.framework_code, publisher_code: entry.publisher_code, framework_code: entry.framework_code,
        edition_code: entry.edition_code, jurisdiction: '', source_url: '', source_published_on: '', license_basis: '' })
    }).catch(() => { if (!controller.signal.aborted) setSavedEdition(null) })
    return () => controller.abort()
  }, [scope, savedTarget])

  useEffect(() => {
    setTemplates(current => context ? { ...current, error: '', loading: true } : empty())
    setPreviews({})
    setUsage(null)
    setUsageError(false)
    if (!context) return
    const controller = new AbortController()
    const { signal } = controller
    void v1<unknown>(`${catalogue}/program-usage`, { signal }).then(parseFrameworkProgramUsage).then(items => {
      if (!signal.aborted) setUsage(items)
    }).catch(() => { if (!signal.aborted) setUsageError(true) })
    void v1<unknown>(`${catalogue}/reference-templates?jurisdiction=ALL`, { signal }).then(parseReferenceTemplates).then(items => {
      if (signal.aborted) return
      setTemplates({ items, loading: false, error: '' })
      for (const template of items) {
        void v1<unknown>(`${catalogue}/reference-templates/${encodeURIComponent(template.code)}/requirements`, { signal })
          .then(parseStarterPreview).catch(() => null).then(preview => {
            if (!signal.aborted) setPreviews(current => ({ ...current, [template.code]: preview }))
          })
      }
    }).catch(error => {
      if (!signal.aborted) setTemplates({ ...empty(), error: message(error, 'Could not load framework templates.') })
    })
    return () => controller.abort()
  }, [scope, retry])

  useEffect(() => {
    setEditions({ ...empty(), loading: !!context })
    if (!context) return
    const controller = new AbortController()
    const { signal } = controller
    const params = new URLSearchParams({ jurisdiction: editionJurisdiction, limit: '100' })
    void v1<unknown>(`${catalogue}/editions?${params}`, { signal }).then(parseEditions).then(items => {
      if (!signal.aborted) setEditions({ items, loading: false, error: '' })
    }).catch(error => {
      if (!signal.aborted) setEditions({ ...empty(), error: message(error, 'Could not load published editions.') })
    })
    return () => controller.abort()
  }, [editionKey])

  const [hasMore, setHasMore] = useState<{ key: string; value: boolean }>()
  const cursor = (hasMore?.key === editionKey ? hasMore.value : editions.items.length === 100) ? editions.items.at(-1)?.id : undefined
  async function more() {
    if (!cursor || editions.loading) return
    setEditions(current => ({ ...current, loading: true, error: '' }))
    try {
      const params = new URLSearchParams({ jurisdiction: editionJurisdiction, limit: '100', after_id: cursor })
      const items = parseEditions(await v1<unknown>(`${catalogue}/editions?${params}`))
      if (requestKey.current !== editionKey) return
      setHasMore({ key: editionKey, value: items.length === 100 })
      setEditions(current => ({ items: [...current.items, ...items], loading: false, error: '' }))
    } catch (error) {
      if (requestKey.current === editionKey) setEditions(current => ({ ...current, loading: false, error: message(error, 'Could not load more editions.') }))
    }
  }

  const activeCount = (entry: Entry) => usage === null ? undefined : usage.find(item =>
    entry.kind === 'template' ? item.template_code === entry.record.code : item.edition_id === entry.record.id)?.active_program_count ?? 0
  const rank = (code: string) => referenceOrder.includes(code) ? referenceOrder.indexOf(code) : referenceOrder.length
  const term = query.trim().toLowerCase()
  const entries: Entry[] = [
    ...templates.items.filter(t => jurisdiction === 'ALL' || jurisdiction === t.jurisdiction)
      .slice().sort((a, b) => rank(a.code) - rank(b.code) || a.title.localeCompare(b.title))
      .map((record): Entry => ({ kind: 'template', id: `template:${record.code}`, title: record.title, description: record.description, record })),
    ...editions.items.map((record): Entry => ({ kind: 'edition', id: `edition:${record.id}`, title: record.title, description: record.publisher_code, record })),
  ]
  const visible = entries.filter(entry => {
    if (inPrograms && !(activeCount(entry) ?? 0)) return false
    const { record } = entry
    return !term || [entry.title, entry.description, jurisdictionName(record.jurisdiction), record.jurisdiction,
      ...('code' in record ? [record.code, record.publisher, record.edition, record.topic]
        : [record.publisher_code, record.framework_code, record.edition_code])].some(value => value.toLowerCase().includes(term))
  })
  const selected = visible.find(entry => entry.id === selectedId) ?? visible[0]
  const refresh = () => setRetry(value => value + 1)
  function openAdoption(entry: Entry, trigger: string) {
    setSelectedId(entry.id)
    opener.current = trigger
    if (entry.kind === 'edition') { setSetupEdition(entry.record); return }
    setAdoption(entry)
    requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>('main h1')
      if (heading) { heading.tabIndex = -1; heading.focus() }
    })
  }
  function back() {
    setAdoption(undefined)
    setEditionProgram('')
    if (savedTarget) {
      const url = new URL(window.location.href)
      url.searchParams.delete('adoption_program')
      url.searchParams.delete('adoption_template')
      url.searchParams.delete('adoption_edition')
      url.searchParams.delete('adoption_id')
      url.searchParams.delete('adoption_version')
      url.searchParams.delete('return_to_work')
      window.history.replaceState(null, '', url)
      setSavedTarget(undefined)
    }
    refresh()
    requestAnimationFrame(() => {
      const trigger = document.getElementById(opener.current)
      if (trigger instanceof HTMLButtonElement && !trigger.disabled) trigger.focus()
      else document.getElementById('framework-library-title')?.focus()
    })
  }
  if (savedTarget && context) {
    const reviewBack = () => savedTarget.adoptionId ? window.location.assign('?screen=work&work_lane=review') : back()
    if (savedTarget.edition) return savedEdition
      ? <FrameworkAdoption context={context} edition={editions.items.find(item => item.id === savedEdition.id) ?? savedEdition}
        programId={savedTarget.program} adoptionId={savedTarget.adoptionId || undefined} adoptionVersion={savedTarget.adoptionVersion} onBack={reviewBack}/>
      : <div role="status"><p>{savedEdition === undefined ? 'Loading saved published adoption…' : 'This published adoption is unavailable.'}</p>
        <button className="button" type="button" onClick={back}>Framework library</button></div>
    const saved = templates.items.find(item => item.code === savedTarget.template)
    if (saved) return <FrameworkStarterWizard context={context} template={saved} existingProgramId={savedTarget.program}
      reviewAdoptionId={savedTarget.adoptionId || undefined} reviewAdoptionVersion={savedTarget.adoptionVersion}
      onDirty={onDirty} onBack={reviewBack} onHome={onHome}/>
    return <div role="status"><p>{templates.loading ? 'Loading adoption source…' : 'This adoption source is unavailable.'}</p>
      <button className="button" type="button" onClick={back}>Framework library</button></div>
  }
  if (adoption && context) return adoption.kind === 'template'
    ? <FrameworkStarterWizard context={context} template={adoption.record} onDirty={onDirty} onBack={back} onHome={onHome}/>
    : <FrameworkAdoption context={context} edition={adoption.record} programId={editionProgram} onBack={back}/>

  return <div className="framework-library-v215">
    {setupEdition && context && <CreateProgramDialog context={context} frameworkName={setupEdition.title}
      onClose={()=>setSetupEdition(undefined)} onCreated={id=>{
        const edition = entries.find(entry => entry.kind === 'edition' && entry.record.id === setupEdition.id)
        if (edition) { setEditionProgram(id); setAdoption(edition) }
        setSetupEdition(undefined)
      }}/>}
    <header className="framework-library-heading">
      <div><div className="eyebrow">FRAMEWORKS</div><h1 id="framework-library-title" tabIndex={-1}>Framework library</h1>
        <p>Choose a baseline and tailor it to the assessment scope.</p></div>
      <button className="button primary" id="framework-library-start" type="button" disabled={!selected || !context}
        onClick={() => selected && openAdoption(selected, 'framework-library-start')}>{selected?.kind === 'template' ? 'Review starter template' : 'Start adoption'}</button>
    </header>
    <div className="framework-library-notice">
      <Icon name="info"/><p>Starter templates provide reference guidance. Review the source, edition and content rights before adopting a framework.</p>
    </div>
    <details className="framework-library-tools">
      <summary>Search and filters</summary>
      <div className="framework-library-filters">
        <label>Search framework references<input type="search" placeholder="Search standards or publishers" value={query} onChange={event => setQuery(event.target.value)}/></label>
        <label>Jurisdiction<select value={jurisdiction} onChange={event => { setJurisdiction(event.target.value); setSelectedId('') }}>
          {Object.entries(jurisdictions).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label className="framework-library-in-use"><input type="checkbox" disabled={usage === null} checked={inPrograms}
          onChange={event => setInPrograms(event.target.checked)}/> In my Programs</label>
        <button className="button" type="button" onClick={() => {
          setQuery(''); setJurisdiction('ALL'); setSelectedId(''); setInPrograms(false)
        }}>Clear filters</button>
      </div>
    </details>
    <div className="framework-library-grid">
      <div className="framework-library-stack">
        <section className="framework-library-stack" aria-label="Framework reference list">
          {sessionLoading ? <p role="status" className="surface framework-library-state">Loading references…</p>
            : !context ? <p role="status" className="surface framework-library-state">Sign in to view authorized framework references.</p>
            : <>
              {templates.loading && !templates.items.length && <p role="status" className="surface framework-library-state">Loading framework templates…</p>}
              {editions.loading && !editions.items.length && <p role="status" className="surface framework-library-state">Loading published editions…</p>}
              {(templates.error || editions.error || usageError) && <div role="alert" className="surface framework-library-state">
                {templates.error && <p>Templates unavailable. {templates.error}</p>}
                {editions.error && <p>Published editions unavailable. {editions.error}</p>}
                {usageError && <p>Framework Program counts could not be loaded.</p>}
                <button className="button" type="button" onClick={refresh}>Retry</button>
              </div>}
              {visible.map(entry => <FrameworkCard key={entry.id} entry={entry} active={selected?.id === entry.id}
                count={activeCount(entry)} preview={entry.kind === 'template' ? previews[entry.record.code] : undefined}
                onSelect={() => setSelectedId(entry.id)}/>)}
              {!templates.loading && !editions.loading && !templates.error && !editions.error && (!inPrograms || usage !== null) && !visible.length &&
                <div role="status" className="surface framework-library-state"><h2>No matching references</h2><p>Change the search or filters.</p></div>}
              {cursor && <button className="button framework-library-more" type="button" disabled={editions.loading} onClick={() => void more()}>
                {editions.loading ? 'Loading…' : 'Load more published editions'}
              </button>}
            </>}
        </section>
        <section className="surface framework-library-guide">
          <header><h2>Adoption links a framework to a Program</h2><p>The source edition stays pinned.</p></header>
          <ol>
            <li><h3>Review requirements</h3><p>Choose scope, tailor requirements and inspect linked questions.</p></li>
            <li><h3>Review data quality</h3><p>Check questionnaire approval and review evidence and monitoring policies.</p></li>
            <li><h3>Assign &amp; send for review</h3><p>Confirm accountability and respondent units before independent review.</p></li>
          </ol>
        </section>
      </div>
      <aside id="framework-library-details" className="surface framework-library-inspector" aria-label="Selected framework details">
        {selected ? <FrameworkDetails key={selected.id} entry={selected} count={activeCount(selected)}
          preview={selected.kind === 'template' ? previews[selected.record.code] : undefined}
          onAdopt={() => openAdoption(selected, 'framework-library-adopt')}/>
          : <p role="status" className="framework-library-state">Select a framework to see its details.</p>}
      </aside>
    </div>
  </div>
}

type EntryProps = { entry: Entry; count?: number; preview?: StarterPreview[] | null }

function Mark({ entry }: { entry: Entry }) {
  const { record } = entry
  const code = 'code' in record ? record.code : record.framework_code
  const mark = frameworkMark(code, record.jurisdiction)
  return <span className={`framework-library-mark mark-${mark.toLowerCase()}`} aria-hidden="true">{mark}</span>
}

function FrameworkCard({ entry, count, preview, active, onSelect }: EntryProps & { active: boolean; onSelect: () => void }) {
  const { record } = entry
  const edition = 'edition' in record ? record.edition : record.edition_code
  return <button type="button" className="surface framework-library-card" aria-label={`Select ${entry.title}`}
    aria-controls="framework-library-details" aria-pressed={active} onClick={onSelect}>
    <span className="framework-library-card-title">
      <Mark entry={entry}/>
      <span><strong>{entry.title}</strong><small>{entry.kind === 'template' ? 'Starter reference' : 'Published edition'} · {edition || 'Edition to confirm'}</small></span>
      <Icon name="next"/>
    </span>
    <span className="framework-library-card-description">{entry.description}</span>
    <span className="framework-library-card-meta">
      {entry.kind === 'template' ? <>
        <span>{preview ? `${preview.length} requirements` : preview === null ? 'Requirements unavailable' : 'Loading requirements…'}</span>
        <span>{preview ? `${starterQuestionCount(preview)} linked questions` : 'Linked questions unavailable'}</span>
        <span>{frameworkUsageLabel(count)}</span>
      </> : <><span>{jurisdictionName(record.jurisdiction)}</span><span>{rights(entry.record.license_basis)}</span><span>{frameworkUsageLabel(count)}</span></>}
    </span>
  </button>
}

function FrameworkDetails({ entry, count, preview, onAdopt }: EntryProps & { onAdopt: () => void }) {
  const { record } = entry
  const source = safeSource('official_source' in record ? record.official_source : record.source_url)
  const facts = entry.kind === 'template' ? [
    ['Publisher', entry.record.publisher],
    ['Edition', entry.record.edition || 'To confirm'],
    ['Starter requirements', preview ? String(preview.length) : 'Unavailable'],
    ['Unique questions', preview ? String(starterQuestionCount(preview)) : 'Unavailable'],
  ] : [
    ['Publisher', entry.record.publisher_code],
    ['Edition', entry.record.edition_code],
    ['Published', entry.record.source_published_on],
    ['Effective', entry.record.effective_on || 'Not provided'],
    ['Content rights', rights(entry.record.license_basis)],
  ]
  return <>
    <header className="framework-library-inspector-header"><Mark entry={entry}/>
      <h2 aria-live="polite">{entry.title}</h2><p>{entry.description}</p></header>
    <div className="framework-library-inspector-body">
      <dl className="framework-library-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {entry.kind === 'template' && <section className="framework-library-requirements" aria-label="Starter requirements">
        {preview?.length ? <ul>{preview.map(requirement => <li key={requirement.code}><span>{requirement.code}</span> {requirement.title}</li>)}</ul>
          : <p role="status">{preview === undefined ? 'Loading starter requirements…' : preview === null ? 'Starter requirements could not be loaded.' : 'No starter requirements are installed.'}</p>}
      </section>}
      <div className="framework-library-adopt">
        <button className="button primary" id="framework-library-adopt" type="button" onClick={onAdopt}>
          {entry.kind === 'template' ? 'Review starter template' : 'Review adoption'} <Icon name="arrow"/>
        </button>
        <p>{entry.kind === 'template' ? 'Review the starter requirements and linked questions. Adoption requires independent approval.' : 'The selected edition stays linked to the Program. Adoption requires independent review.'}</p>
        {source && <a className="button" href={source} target="_blank" rel="noopener noreferrer">Open source <Icon name="external"/></a>}
        {entry.kind === 'template' && <details className="framework-library-guidance">
          <summary>Source and applicability</summary>
          <p>{entry.record.purpose}</p><p>{entry.record.applicability_prompt}</p><p>{entry.record.source_note}</p>
          {entry.record.areas.map(area => <details key={area.code}><summary>{area.title}</summary>
            <p>{area.assessment_prompt}</p><p>{area.evidence_examples}</p></details>)}
        </details>}
        <p>{frameworkUsageLabel(count)} · {jurisdictionName(record.jurisdiction)}</p>
      </div>
    </div>
  </>
}
