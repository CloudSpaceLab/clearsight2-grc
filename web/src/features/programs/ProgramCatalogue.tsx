import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../../shared/Icons'
import type { IconKey } from '../../shared/Icons'
import { CreateProgramDialog } from './CreateProgramDialog'
import { useProgramDirectory } from './programDirectory'
import type { V1Context } from './v1Client'
import './programCatalogue.css'

const metrics: { label: string; icon: IconKey }[] = [
  { label: 'Programs', icon: 'grid' },
  { label: 'Internal programs', icon: 'users' },
  { label: 'Third-party programs', icon: 'external' },
  { label: 'Draft adoptions', icon: 'form' },
]
const statuses = { ACTIVE: 'Active', DRAFT: 'Draft', PAUSED: 'Paused', RETIRED: 'Retired' }
const columns = ['Program & framework', 'Scope', 'Assessment coverage', 'Satisfied requirements', 'Owner', 'Action']
const readSearch = () => (new URLSearchParams(window.location.search).get('program_search') ?? '').trim().slice(0, 80)

export function ProgramCatalogue({ context, openFrameworks, onSelectProgram, organizationScopeId }: {
  context: V1Context | null
  organizationScopeId: string
  openFrameworks: () => void
  onSelectProgram: (id: string) => void
}) {
  const [creating, setCreating] = useState(false)
  const [searchInput, setSearchInput] = useState(readSearch)
  const [search, setSearch] = useState(readSearch)
  const [lifecycle, setLifecycle] = useState('')
  const { page, hasPrevious, previous, next, retry } = useProgramDirectory(true, search, lifecycle, organizationScopeId)
  const ready = page.status === 'ready'
  const counts = ready ? page.catalogue : undefined
  const filtered = !!(search || lifecycle)
  const singlePage = ready && !hasPrevious && !page.nextCursor
  const total = counts?.programs ?? (singlePage && !filtered ? page.items.length : undefined)
  const values = [total, undefined, undefined, counts?.draftAdoptions]
  const notes = ['Visible in the catalogue', 'Bank and internal-unit scope',
    'Assurance kept separate from bank scores', 'Saved configuration, not active obligations']
  const resultCount = ready
    ? counts ? `${counts.matches} of ${counts.programs} records`
      : `${page.items.length} ${singlePage ? 'records' : 'records on this page'}`
    : ''

  const applySearch = useCallback((value: string) => {
    const term = value.trim()
    const url = new URL(window.location.href)
    if (term) url.searchParams.set('program_search', term)
    else url.searchParams.delete('program_search')
    if (url.href !== window.location.href) window.history.replaceState(null, '', url)
    setSearch(term)
  }, [])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'ClearSight 2 — Compliance programs'
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => applySearch(searchInput), 250)
    return () => window.clearTimeout(timer)
  }, [applySearch, searchInput])

  return <section className="program-catalogue" aria-labelledby="program-catalogue-title">
    <header className="program-catalogue-heading">
      <div>
        <div className="eyebrow">PROGRAMS</div>
        <h1 id="program-catalogue-title">Compliance programs</h1>
        <p>Track requirements, assessments and review outcomes.</p>
      </div>
      <div className="program-catalogue-actions">
        <button className="button primary" type="button" onClick={openFrameworks}>
          <Icon name="plus"/> Adopt a framework
        </button>
        {context && <button className="button" type="button" onClick={() => setCreating(true)}>New Program</button>}
      </div>
    </header>

    <dl className="program-catalogue-metrics" aria-label="Program summary">
      {metrics.map(({ label, icon }, index) => <div className="surface program-catalogue-metric" key={label}>
        <dt>{label}<Icon name={icon}/></dt>
        <dd><strong className={values[index] === undefined ? 'program-catalogue-unavailable' : undefined}>
          {values[index] ?? (page.status === 'loading' && (index === 0 || index === 3) ? 'Loading…' : 'Unavailable')}
        </strong><small>{notes[index]}</small></dd>
      </div>)}
    </dl>

    <form className="program-catalogue-toolbar" role="search" onSubmit={event => {
      event.preventDefault()
      applySearch(searchInput)
    }}>
      <label className="program-catalogue-search">
        <Icon name="search"/>
        <span className="sr-only">Search programs</span>
        <input type="search" placeholder="Search programs" maxLength={80}
          value={searchInput} onChange={event => setSearchInput(event.target.value)}/>
      </label>
      <span className="program-catalogue-results" role="status">{resultCount}</span>
      <label className="program-catalogue-status">
        <span className="sr-only">Status</span>
        <select value={lifecycle} onChange={event => setLifecycle(event.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(statuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      <button className="button" type="button" onClick={() => {
        setSearchInput('')
        applySearch('')
        setLifecycle('')
      }}>Clear filters</button>
    </form>

    <div className="surface program-catalogue-register">
      <table className="program-catalogue-table" role="table" aria-label="Program register">
        <thead role="rowgroup"><tr role="row">{columns.map((column, index) =>
          <th scope="col" role="columnheader" key={column}>{index === 5 ? <span className="sr-only">{column}</span> : column}</th>
        )}</tr></thead>
        <tbody role="rowgroup">
          {ready && page.items.map(item => <tr role="row" key={item.id}>
            <th role="rowheader" scope="row">
              <strong>{item.name}</strong>
              {!!item.frameworks?.length && <small>{item.frameworks.join(' · ')}</small>}
              {item.pending_frameworks?.map(framework => <small key={framework}>{framework} · Adoption awaiting review</small>)}
            </th>
            <td role="cell" data-label="Scope">
              <span className="program-catalogue-pill">{item.program_type.replaceAll('_', ' ').toLowerCase()}</span>
              <small>{[item.jurisdiction, statuses[item.status]].filter(Boolean).join(' · ')}</small>
            </td>
            <td role="cell" data-label="Assessment coverage">Unavailable<small>Current accepted evaluations</small></td>
            <td role="cell" data-label="Satisfied requirements">Unavailable<small>Applicable scoped obligations</small></td>
            <td role="cell" data-label="Owner">{item.owner_name || 'Unavailable'}</td>
            <td role="cell" className="program-catalogue-open">
              <button className="button" type="button" aria-label={`Open ${item.name}`} onClick={() => onSelectProgram(item.id)}>
                Open <Icon name="next"/>
              </button>
            </td>
          </tr>)}
        </tbody>
      </table>
      {(!ready || !page.items.length) && <div className="program-catalogue-empty" role={page.status === 'unavailable' ? 'alert' : 'status'}>
        {page.status === 'loading' ? 'Loading Programs…'
          : page.status === 'unauthenticated' ? 'Sign in to view Programs.'
          : page.status === 'forbidden' ? 'Access denied.'
          : page.status === 'unavailable' ? 'Program list unavailable.'
          : filtered ? 'No records match these filters.' : 'No Programs in your permitted scope.'}
        {page.status === 'unavailable' && <button type="button" className="button" onClick={retry}>Retry</button>}
      </div>}
    </div>

    {ready && (hasPrevious || page.nextCursor) && <nav className="program-directory-pagination" aria-label="Program pages">
      <button type="button" className="button" onClick={previous} disabled={!hasPrevious}>Previous</button>
      <button type="button" className="button" onClick={next} disabled={!page.nextCursor}>Next</button>
    </nav>}
    {creating && context && <CreateProgramDialog context={context} onClose={() => setCreating(false)}
      onCreated={id => { setCreating(false); retry(); onSelectProgram(id) }}/>}
  </section>
}
