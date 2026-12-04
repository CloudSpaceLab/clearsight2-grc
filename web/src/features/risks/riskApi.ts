import { command, v1 } from '../programs/v1Client'

const risksPath = '/api/v1/risks'
export type Risk = {
  id: string; code: string; name: string; category: string; statement: string
  cause: string; event: string; impact: string; status: string; version: number
  owner_principal_id: string; organization_scope_id?: string; scope?: unknown
}
type Candidate = {
  catalog_link_id: string; program_id: string; program_name: string
  implementation_id: string; implementation_name: string; implementation_status: string
}
export type LinkedControl = Omit<Candidate, 'catalog_link_id'> & {
  link: { id: string; catalog_link_id: string }
  definition: { code: string; name: string; objective: string }
  owner_display_name?: string
  evidence: Array<{ contract_id: string; name: string; conclusion?: string }>
}
export type RiskRecord = {
  risk: Risk; owner_display_name?: string; control_details: LinkedControl[]
  control_details_complete: boolean
}
export type ControlRecord = { id: string; name: string; description: string; status: string; version: number; owner_principal_id?: string }
export type ControlRequirement = { id: string; code: string; title: string; statement: string; status: string }
export type RiskFields = Pick<Risk, 'code' | 'name' | 'category' | 'statement' | 'cause' | 'event' | 'impact'>
type RiskAssessment = { kind: string; dimensions?: { likelihood?: number; impact?: number }; appetite_position?: string }
type RiskSummary = { risk: Risk; latest_assessment?: RiskAssessment }

export function residualPosition(assessment?: RiskAssessment) {
  if (assessment?.kind !== 'CURRENT' && assessment?.kind !== 'RESIDUAL') return
  const { likelihood, impact } = assessment.dimensions ?? {}
  if (likelihood === undefined || impact === undefined || ![likelihood, impact].every(value => Number.isInteger(value) && value >= 1 && value <= 5)) return
  return { likelihood, impact }
}

export async function listRisks(scopeId: string, search: string, cursor: string, signal: AbortSignal, controlCatalogLink?: string) {
  const params = new URLSearchParams({ organization_scope_id: scopeId, limit: '30' })
  if (search) params.set('search', search)
  if (cursor) params.set('cursor', cursor)
  if (controlCatalogLink) params.set('control_catalog_link_id', controlCatalogLink)
  const page = await v1<{ items: RiskSummary[] | null; next_cursor?: string }>(`${risksPath}?${params}`, { signal })
  return { items: page.items ?? [], next_cursor: page.next_cursor }
}

export function readRisk(id: string, signal: AbortSignal) {
  return v1<RiskRecord>(`${risksPath}/${encodeURIComponent(id)}`, { signal })
}

export function createRisk(fields: RiskFields, scopeId: string) {
  return command<Risk>(risksPath, { ...fields, organization_scope_id: scopeId })
}

export type RiskContextFields = Pick<Risk, 'name' | 'category' | 'cause' | 'event' | 'impact'>
export function updateRiskContext(risk: Risk, fields: RiskContextFields, rationale: string) {
  return command<Risk>(`${risksPath}/${encodeURIComponent(risk.id)}`, {
    ...fields, expected_version: risk.version, statement: risk.statement,
    scope: risk.scope, status: risk.status, change_rationale: rationale,
  })
}

export function readControlCandidates(signal: AbortSignal) {
  return v1<{ items: Candidate[]; complete: boolean }>('/api/v1/control-catalog/implementation-links?limit=100', { signal })
}

export function linkRiskControl(risk: Risk, candidateId: string) {
  return command(`${risksPath}/${encodeURIComponent(risk.id)}/controls`, {
    catalog_link_id: candidateId, expected_risk_version: risk.version,
  })
}

export async function readControl(link: LinkedControl, signal: AbortSignal) {
  const aggregate = await v1<{ program: { id: string }; control_implementations?: ControlRecord[]
    requirements?: ControlRequirement[]
    requirement_control_links?: { requirement_id: string; implementation_id: string; retired_at?: string }[] }>(
    `/api/v1/programs/${encodeURIComponent(link.program_id)}`, { signal },
  )
  const control = aggregate.program.id === link.program_id && aggregate.control_implementations?.find(item => item.id === link.implementation_id)
  if (!control) throw Error('This control is unavailable.')
  const mapping = new Set(aggregate.requirement_control_links?.filter(item =>
    item.implementation_id === control.id && !item.retired_at).map(item => item.requirement_id))
  const requirements = aggregate.requirements?.filter(item => mapping.has(item.id)) ?? []
  return { control, requirements }
}
