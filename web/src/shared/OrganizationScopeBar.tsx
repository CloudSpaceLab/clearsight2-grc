import { Fragment } from 'react'
import { Icon } from './Icons'
import { scopeLevel, scopePath } from './organizationScope'
import type { OrganizationScopeNode } from './organizationScope'
import './organizationScopeBar.css'

const fields = [
  ['branch', 'Branch', 'All branches'],
  ['department', 'Department', 'All departments'],
  ['unit', 'Unit', 'All units'],
] as const

export function OrganizationScopeBar({ nodes, selectedId, onChange, note }: {
  nodes: OrganizationScopeNode[]
  selectedId: string
  onChange: (id: string) => void
  note: string
}) {
  const path = scopePath(nodes, selectedId).reverse()
  const values = fields.map(([level]) => path.find(node => scopeLevel(node) === level))
  function clear(id: string, level: string) {
    onChange(id)
    requestAnimationFrame(() => {
      const field = document.getElementById(`organization-scope-${level}`)
      if (field instanceof HTMLSelectElement && !field.disabled) field.focus()
      else document.querySelector<HTMLSelectElement>('.organization-scope select:enabled')?.focus()
    })
  }
  return <section className="organization-scope" aria-label="Organization scope" aria-describedby="organization-scope-note" title={note}>
    <span id="organization-scope-note" hidden>{note}</span>
    {fields.map(([level, label, all], index) => {
      const parents = values.slice(0, index).reverse()
      const ancestor = parents.find(Boolean)
      const parentId = parents.find(node => node?.filterable)?.id || ''
      const selected = values[index]
      const available = nodes.filter(node => scopeLevel(node) === level && node.filterable &&
        (!ancestor || scopePath(nodes, node.id).some(parent => parent.id === ancestor.id)))
      return <Fragment key={level}>
        {index > 0 && <Icon name="next" className="organization-scope-next"/>}
        <div className="organization-scope-field">
          <label htmlFor={`organization-scope-${level}`}>{label}</label>
          <div className="organization-scope-input">
            <select id={`organization-scope-${level}`} aria-label={`${label} scope`} aria-describedby="organization-scope-note" value={selected?.id ?? ''}
              disabled={!selected && !available.length} onChange={event => onChange(event.target.value || parentId)}>
              <option value="">{all}</option>
              {selected && !available.includes(selected) && <option value={selected.id} disabled>{selected.name}</option>}
              {available.map(node => <option key={node.id} value={node.id}>
                {ancestor || level === 'branch' ? node.name : [node.name, ...scopePath(nodes, node.id).slice(0, -1).map(parent => parent.name)].join(' · ')}
              </option>)}
            </select>
            {selected && <button type="button" className="organization-scope-clear" aria-label={`Clear ${level} scope`}
              onClick={() => clear(parentId, level)}><Icon name="close"/></button>}
          </div>
        </div>
      </Fragment>
    })}
    {selectedId && <button type="button" className="organization-scope-reset" aria-label="Clear all" title="Clear all organization scope filters"
      onClick={() => clear('', 'branch')}><Icon name="filter-clear"/></button>}
  </section>
}
