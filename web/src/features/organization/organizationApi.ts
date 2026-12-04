import { command, v1 } from '../programs/v1Client'
import type { V1Context } from '../programs/v1Client'

export const areaKinds = {
  BRANCH: 'Branch', DEPARTMENT: 'Department', FUNCTION: 'Function',
  BUSINESS_UNIT: 'Business unit', CRITICAL_SERVICE: 'Critical service',
} as const

export type AreaKind = keyof typeof areaKinds
export type Area = {
  id: string
  legal_entity_id: string
  parent_scope_id?: string
  code: string
  name: string
  kind: AreaKind | 'ORGANIZATION_UNIT'
  version: number
  valid_from: string
}
export type AreaRevision = {
  id: string
  scope_id: string
  operation: 'CREATE' | 'UPDATE' | 'MOVE' | 'RETIRE'
  base_version: number
  proposed_parent_scope_id?: string
  proposed_code?: string
  proposed_name?: string
  proposed_kind?: Area['kind']
  maker_id: string
  status: string
}
export type OrganizationOverview = {
  actor_principal_id: string
  can_configure_organization: boolean
  organization_scopes: Area[] | null
  organization_scopes_truncated?: boolean
  organization_scope_revisions: AreaRevision[] | null
}

const revisions = '/api/v1/access/organization-scope-revisions'
export const areaKindLabel = (kind: Area['kind']) => kind === 'ORGANIZATION_UNIT' ? 'Organization unit' : areaKinds[kind]

export async function readOrganization(context: V1Context, signal: AbortSignal) {
  const overview = await v1<OrganizationOverview>('/api/v1/access/overview?limit=50', { signal })
  if (overview.actor_principal_id !== context.actor.id ||
    overview.organization_scopes?.some(area => area.legal_entity_id !== context.legal_entity.id)) {
    throw Error('The organization response does not match the signed-in account.')
  }
  return overview
}

export function proposeArea(input: { name: string; code: string; kind: AreaKind; parent_scope_id?: string }) {
  return command<AreaRevision>(revisions, { operation: 'CREATE', ...input })
}

export function decideArea(id: string, decision: 'approve' | 'reject', rationale: string) {
  return command<void>(`${revisions}/${encodeURIComponent(id)}/${decision}`, { rationale })
}
