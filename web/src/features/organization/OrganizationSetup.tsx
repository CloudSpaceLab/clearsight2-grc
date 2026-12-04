import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { Icon } from '../../shared/Icons'
import { useV1Session } from '../programs/V1Session'
import { V1Error } from '../programs/v1Client'
import { areaKindLabel, areaKinds, decideArea, proposeArea, readOrganization } from './organizationApi'
import type { Area, AreaKind, AreaRevision, OrganizationOverview } from './organizationApi'
import type { OrganizationScopeNode } from '../../shared/organizationScope'
import './organizationSetup.css'

type Editor = { type: 'create' } | { type: 'approve' | 'reject'; proposal: AreaRevision }

function areaPath(area: Area, byId: Map<string, Area>) {
  const path = [area]
  const visited = new Set([area.id])
  let parent = area.parent_scope_id && byId.get(area.parent_scope_id)
  while (parent && !visited.has(parent.id)) {
    path.unshift(parent)
    visited.add(parent.id)
    parent = parent.parent_scope_id && byId.get(parent.parent_scope_id)
  }
  return path
}

export function OrganizationSetup({ identityKey, selectedId, onSelect, onDirectory }: {
  identityKey: string
  selectedId: string
  onSelect: (id: string) => void
  onDirectory: (directory: { key: string; nodes: OrganizationScopeNode[] }) => void
}) {
  const { context, refresh } = useV1Session()
  const [overview, setOverview] = useState<OrganizationOverview>()
  const [loadError, setLoadError] = useState('')
  const [generation, setGeneration] = useState(0)
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [editor, setEditor] = useState<Editor>()
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const selection = useRef<HTMLElement>(null)
  const opener = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!context) return
    const controller = new AbortController()
    void readOrganization(context, controller.signal).then(data => {
      if (!controller.signal.aborted) {
        setOverview(data)
        onDirectory({ key: identityKey, nodes: (data.organization_scopes ?? []).map(area => ({
          id: area.id, name: area.name, kind: area.kind, parent_id: area.parent_scope_id, filterable: true,
        })) })
      }
    }, error => {
      if (!controller.signal.aborted) {
        onDirectory({ key: identityKey, nodes: [] })
        setLoadError(error instanceof V1Error && error.status === 403
          ? 'This account does not have access to Organization setup.' : 'Organization areas could not be loaded.')
      }
    })
    return () => controller.abort()
  }, [context, generation, identityKey, onDirectory])

  useEffect(() => {
    if (editor && !dialog.current?.open) dialog.current?.showModal()
  }, [editor])

  const areas = overview?.organization_scopes ?? []
  const byId = new Map(areas.map(area => [area.id, area]))
  const paths = new Map(areas.map(area => [area.id, areaPath(area, byId)]))
  const selected = byId.get(selectedId)
  const pending = (overview?.organization_scope_revisions ?? []).filter(proposal => proposal.status === 'PENDING')
  const canConfigure = overview?.can_configure_organization === true
  const pathLabel = (id: string) => paths.get(id)?.map(area => area.name).join(' / ') ?? id
  const query = search.trim().toLocaleLowerCase()
  const ordered = [...areas].sort((a, b) => pathLabel(a.id).localeCompare(pathLabel(b.id)) || a.code.localeCompare(b.code))
  const matching = areas.filter(area => `${pathLabel(area.id)} ${area.code} ${areaKindLabel(area.kind)}`.toLocaleLowerCase().includes(query))
  const visibleIds = new Set(matching.flatMap(area => paths.get(area.id) ?? []).map(area => area.id))
  const parentIds = new Set(areas.map(area => area.parent_scope_id))

  function selectArea(id: string) {
    onSelect(id)
    if (window.matchMedia('(max-width: 760px)').matches) {
      requestAnimationFrame(() => {
        selection.current?.focus({ preventScroll: true })
        selection.current?.scrollIntoView({ block: 'start' })
      })
    }
  }

  function toggleArea(id: string) {
    setCollapsed(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function open(next: Editor, trigger: HTMLElement) {
    opener.current = trigger
    setSaveError('')
    setEditor(next)
  }

  function close() {
    dialog.current?.close()
    setEditor(undefined)
    if (opener.current?.isConnected) opener.current.focus()
    else heading.current?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor || !canConfigure || busy) return
    const fields = new FormData(event.currentTarget)
    const field = (key: string) => String(fields.get(key) ?? '').trim()
    setBusy(true)
    setSaveError('')
    try {
      if (editor.type === 'create') {
        const name = field('name')
        const code = field('code')
        if (!name || !code) throw Error('Enter an area name and code.')
        await proposeArea({ name, code, kind: field('kind') as AreaKind, parent_scope_id: field('parent') || undefined })
        setNotice(`${name} was sent for independent review.`)
      } else {
        if (!field('rationale')) throw Error('Enter a reason for the decision.')
        await decideArea(editor.proposal.id, editor.type, field('rationale'))
        setNotice(editor.type === 'approve' ? 'Area change approved.' : 'Area change rejected.')
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The area change could not be saved.')
      return
    } finally {
      setBusy(false)
    }
    close()
    heading.current?.focus()
    setOverview(undefined)
    setLoadError('')
    setGeneration(value => value + 1)
    if (editor.type === 'approve') await refresh()
  }

  return <section className="organization-setup">
    <header className="organization-setup-heading">
      <div>
        <h1 ref={heading} tabIndex={-1}>Organization setup</h1>
        <p>Manage the hierarchy used to assign and report work.</p>
      </div>
      {context && <div className="organization-entity"><Icon name="vendors"/><div><small>Legal entity</small><strong>{context.legal_entity.name}</strong></div></div>}
    </header>
    {notice && <p role="status">{notice}</p>}
    {!context ? <p>Sign in to view organization areas.</p>
      : loadError ? <div className="surface organization-setup-panel"><p role="alert">{loadError}</p>
          <button type="button" className="button" onClick={() => { setLoadError(''); setGeneration(value => value + 1) }}>Retry</button></div>
      : !overview ? <p role="status">Loading organization areas…</p>
      : <div className="organization-setup-layout">
        <section className="organization-setup-panel organization-hierarchy">
          <header className="organization-panel-heading">
            <div>
              <h2>Organization structure</h2>
              <p>{areas.length} loaded areas{overview.organization_scopes_truncated ? ' · More areas not shown' : ''}</p>
            </div>
            {canConfigure && <button type="button" className="button primary organization-add" onClick={event => open({ type: 'create' }, event.currentTarget)}><Icon name="plus"/>Add area</button>}
          </header>
          <div className="organization-search"><Icon name="search"/><input type="search" aria-label="Find an area" placeholder="Find an area" value={search} onChange={event => setSearch(event.target.value)}/></div>
          <div className="organization-tree">
            <div className="organization-tree-root">
              <button type="button" className="organization-area organization-root" aria-pressed={!selected} onClick={() => selectArea('')}>
                <Icon name="vendors"/><span>{context.legal_entity.name}<small>Legal entity</small></span>
                {!selected && <Icon name="check" className="organization-selected-mark"/>}
              </button>
            </div>
            <ul className="organization-rows">
              {ordered.filter(area => visibleIds.has(area.id) && (query || !paths.get(area.id)?.slice(0, -1).some(parent => collapsed.has(parent.id)))).map(area => {
                const isCollapsed = !query && collapsed.has(area.id)
                const isSelected = selectedId === area.id
                return <li key={area.id} className="organization-tree-row" style={{ '--area-depth': Math.min((paths.get(area.id)?.length ?? 1) - 1, 3) } as CSSProperties}>
                  {parentIds.has(area.id) && !query
                    ? <button className="organization-expander" type="button" aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${area.name}`} aria-expanded={!isCollapsed} onClick={() => toggleArea(area.id)}><Icon name={isCollapsed ? 'next' : 'chevron'}/></button>
                    : <span className="organization-branch-line" aria-hidden="true"/>}
                  <button type="button" className="organization-area" aria-pressed={isSelected} onClick={() => selectArea(area.id)}>
                    <Icon name={area.kind === 'BRANCH' ? 'vendors' : area.kind === 'DEPARTMENT' ? 'layers' : 'grid'}/>
                    <span>{area.name}<small>{areaKindLabel(area.kind)}{area.kind !== 'ORGANIZATION_UNIT' && ` · ${area.code}`}</small></span>
                    {isSelected && <Icon name="check" className="organization-selected-mark"/>}
                  </button>
                </li>
              })}
            </ul>
            {!matching.length && <p className="organization-empty">{areas.length ? 'No loaded areas match this search.' : 'No active areas were returned for this legal entity.'}</p>}
          </div>
        </section>
        <div className="organization-summaries">
          <aside ref={selection} tabIndex={-1} className="organization-setup-panel organization-selection" aria-label="Current selection">
            <div className="organization-context-heading">
              <span className="organization-context-icon"><Icon name={selected ? 'layers' : 'vendors'}/></span>
              <div><small>Current selection</small><h2>{selected?.name ?? context.legal_entity.name}</h2></div>
            </div>
            {selected ? <>
              <ol className="organization-path" aria-label="Organization path">
                {paths.get(selected.id)?.map((area, index) => <li key={area.id}>{index > 0 && <span aria-hidden="true"> / </span>}{area.name}</li>)}
              </ol>
              <dl className="organization-facts">
                <dt>Type</dt><dd>{areaKindLabel(selected.kind)}</dd>
                <dt>Code</dt><dd>{selected.code}</dd>
                <dt>Revision</dt><dd>{selected.version}</dd>
                <dt>Effective from</dt><dd><time dateTime={selected.valid_from}>{new Date(selected.valid_from).toLocaleDateString()}</time></dd>
              </dl>
            </> : <p>Select an area to see its path and current revision.</p>}
          </aside>
          <section className="organization-setup-panel">
            <h2>Area changes</h2>
            {!pending.length && <p className="organization-queue-empty"><Icon name="check"/>No pending proposals</p>}
            <ul className="organization-rows">{pending.map(proposal => <li key={proposal.id} className="organization-proposal">
              <strong>{proposal.proposed_name || byId.get(proposal.scope_id)?.name || proposal.scope_id}</strong>
              <small>{proposal.operation === 'CREATE' ? 'New area' : `Change to revision ${proposal.base_version}`}
                {proposal.proposed_code && ` · ${proposal.proposed_code}`}</small>
              <small>{proposal.proposed_parent_scope_id ? pathLabel(proposal.proposed_parent_scope_id) : proposal.operation === 'CREATE' ? context.legal_entity.name : ''}</small>
              {proposal.maker_id === context.actor.id ? <small>Awaiting independent review</small>
                : canConfigure && <div className="organization-actions">
                  <button type="button" className="button" onClick={event => open({ type: 'approve', proposal }, event.currentTarget)}>Approve</button>
                  <button type="button" className="button" onClick={event => open({ type: 'reject', proposal }, event.currentTarget)}>Reject</button>
                </div>}
            </li>)}</ul>
          </section>
          <section className="organization-setup-panel">
            <h2>Structure</h2>
            <dl className="organization-stats">
              <div><dt>Branches</dt><dd>{areas.filter(area => area.kind === 'BRANCH').length}</dd></div>
              <div><dt>Departments</dt><dd>{areas.filter(area => area.kind === 'DEPARTMENT').length}</dd></div>
              <div><dt>Other areas</dt><dd>{areas.filter(area => area.kind !== 'BRANCH' && area.kind !== 'DEPARTMENT').length}</dd></div>
            </dl>
          </section>
        </div>
      </div>}
    {editor && <dialog ref={dialog} className="organization-dialog surface" aria-labelledby="organization-dialog-title" onCancel={event => { event.preventDefault(); if (!busy) close() }}>
      <form onSubmit={submit}>
        <h2 id="organization-dialog-title">{editor.type === 'create' ? 'Add area' : editor.type === 'approve' ? 'Approve area change' : 'Reject area change'}</h2>
        {editor.type === 'create' ? <>
          <label className="organization-field">Area name<input name="name" required autoFocus/></label>
          <label className="organization-field">Area code<input name="code" required/></label>
          <label className="organization-field">Area type<select name="kind">{Object.entries(areaKinds).map(([kind, label]) => <option value={kind} key={kind}>{label}</option>)}</select></label>
          <label className="organization-field">Parent area<select name="parent" defaultValue={selectedId}>
            <option value="">{context?.legal_entity.name}</option>
            {ordered.map(area => <option key={area.id} value={area.id}>{pathLabel(area.id)} · {area.code}</option>)}
          </select></label>
        </> : <>
          <p>{editor.proposal.proposed_name || byId.get(editor.proposal.scope_id)?.name || editor.proposal.scope_id}</p>
          <label className="organization-field">Decision reason<textarea name="rationale" required autoFocus/></label>
        </>}
        {saveError && <p role="alert">{saveError}</p>}
        <div className="organization-actions">
          <button type="button" className="button" disabled={busy} onClick={close}>Cancel</button>
          <button className="button primary" disabled={busy || !canConfigure}>{busy ? 'Saving…' : editor.type === 'create' ? 'Send for approval' : editor.type === 'approve' ? 'Approve change' : 'Reject change'}</button>
        </div>
      </form>
    </dialog>}
  </section>
}
