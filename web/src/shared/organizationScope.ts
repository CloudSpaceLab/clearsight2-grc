export type OrganizationScopeNode = {
  id: string
  name: string
  kind: string
  parent_id?: string
  filterable?: boolean
}

export type OrganizationHierarchy = {
  state: string
  current: { id: string; jurisdiction?: string }
  organization_scopes?: OrganizationScopeNode[]
  organization_scopes_truncated?: boolean
}

export function scopeLevel(node: OrganizationScopeNode) {
  if (node.kind === 'BRANCH') return 'branch'
  if (node.kind === 'DEPARTMENT' || node.kind === 'FUNCTION') return 'department'
  if (['ORGANIZATION_UNIT', 'BUSINESS_UNIT', 'CRITICAL_SERVICE'].includes(node.kind)) return 'unit'
}

export function scopePath(nodes: OrganizationScopeNode[], id: string): OrganizationScopeNode[] {
  const byId = new Map(nodes.map(node => [node.id, node]))
  const seen = new Set<string>()
  const path: OrganizationScopeNode[] = []
  let node = byId.get(id)
  while (node && !seen.has(node.id)) {
    path.unshift(node)
    seen.add(node.id)
    node = node.parent_id ? byId.get(node.parent_id) : undefined
  }
  return path
}
