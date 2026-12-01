import { command, scoped, v1 } from '../programs/v1Client'
import type { V1Context } from '../programs/v1Client'
import type { StarterConfiguration } from './starterAdoptionModel'

export type ProgramSetup = {
  name: string; code: string; function: string; scope: string; jurisdiction: string; reviewerId: string; areaId: string; target: 'bank' | 'internal'
  areaName?: string
  areaJurisdiction?: string
}
export type NewAdoptionDraft = {
  setup: ProgramSetup; configuration?: StarterConfiguration; programId?: string; attempted?: boolean; reviewed?: boolean; rationale?: string
}
export type SetupCandidate = { id: string; display_name: string }
export type SetupCandidates = { owner_candidates: SetupCandidate[]; approval_authority_candidates: SetupCandidate[] }

export function readNewAdoption(key: string): NewAdoptionDraft | undefined {
  try {
    const item = JSON.parse(sessionStorage.getItem(key) ?? 'null') as NewAdoptionDraft | null
    return item?.setup?.code ? item : undefined
  } catch { return undefined }
}

export function writeNewAdoption(key: string, draft?: NewAdoptionDraft) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft))
    else sessionStorage.removeItem(key)
    return true
  } catch { return false }
}

type Created = { id: string; code: string; legal_entity_id: string; owner_principal_id: string; authority_principal_id: string }
export function programJurisdiction(context: V1Context, setup: ProgramSetup) {
  return setup.areaJurisdiction?.trim() || context.scope_hierarchy?.current?.jurisdiction?.trim() || setup.jurisdiction?.trim() || ''
}

export async function createFrameworkProgram(context: V1Context, setup: ProgramSetup, recover: boolean) {
  const matches = (program: Created) => program.code === setup.code && program.legal_entity_id === context.legal_entity.id &&
    program.owner_principal_id === context.actor.id && program.authority_principal_id === setup.reviewerId
  if (recover) {
    const query = new URLSearchParams({ q: setup.code, limit: '25' })
    const result = await v1<{ items: { program: Created }[] }>(scoped(`/api/v1/program-summaries?${query}`, context))
    const existing = result.items?.find(item => matches(item.program))?.program
    if (existing) return existing.id
  }
  const result = await command<{ program: Created }>(scoped('/api/v1/programs', context), {
    tenant_id: context.tenant.id, legal_entity_id: context.legal_entity.id,
    code: setup.code, name: setup.name.trim(), type: 'COMPLIANCE', owning_function: setup.function.trim(),
    jurisdiction: programJurisdiction(context, setup),
    owner_candidate_id: context.actor.id, approval_authority_candidate_id: setup.reviewerId,
    organization_scope_id: setup.areaId || undefined, scope: { description: setup.scope.trim() },
  })
  if (!result.program?.id || !matches(result.program)) throw Error('The Program creation receipt could not be verified. Retry to recover the existing Program.')
  return result.program.id
}
