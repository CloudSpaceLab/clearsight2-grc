export const conclusionLabels = {
  SATISFIED: 'Satisfied',
  PARTIALLY_SATISFIED: 'Partially satisfied',
  NOT_SATISFIED: 'Not satisfied',
} as const

export type ConclusionDecision = keyof typeof conclusionLabels

export type RequirementConclusion = {
  id: string
  requirement_id: string
  request_id: string
  submission_id: string
  review_id: string
  reviewed_by: string
  reviewer_name?: string
  requirement_version?: number
  submission_revision?: number
  review_version?: number
  conclusion: ConclusionDecision
  rationale: string
  created_at: string
}

export type RequirementConclusionSource = {
  requirement_id: string
  requirement_version: number
  expectation: string
  group_id: string
  request_id: string
  submission_id: string
  review_id: string
  can_record: boolean
  in_posture_scope?: boolean
  has_prior_conclusion?: boolean
  saved?: RequirementConclusion
  history?: RequirementConclusion[]
}

export function conclusionLabel(source?: RequirementConclusionSource) {
  return source?.saved ? conclusionLabels[source.saved.conclusion]
    : source?.has_prior_conclusion ? 'Needs refresh' : source ? 'Not assessed' : 'Unavailable'
}

export function programRequirementPosture(sources?: RequirementConclusionSource[]) {
  if (!sources) return undefined
  const totals = { applicable: 0, evaluated: 0, satisfied: 0, partial: 0, unsatisfied: 0, refresh: 0, unassessed: 0 }
  const seen = new Set<string>()
  for (const source of sources) {
    if (typeof source.in_posture_scope !== 'boolean' || typeof source.has_prior_conclusion !== 'boolean' ||
      !source.requirement_id || seen.has(source.requirement_id)) return undefined
    seen.add(source.requirement_id)
    if (!source.in_posture_scope) continue
    totals.applicable++
    switch (source.saved?.conclusion) {
      case 'SATISFIED': totals.satisfied++; break
      case 'PARTIALLY_SATISFIED': totals.partial++; break
      case 'NOT_SATISFIED': totals.unsatisfied++; break
      case undefined:
        if (source.has_prior_conclusion) totals.refresh++
        else totals.unassessed++
        break
      default: return undefined
    }
  }
  totals.evaluated = totals.satisfied + totals.partial + totals.unsatisfied
  return totals
}
