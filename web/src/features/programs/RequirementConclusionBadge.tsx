import { conclusionLabel } from './requirementConclusion'
import type { ConclusionDecision, RequirementConclusionSource } from './requirementConclusion'

const conclusionTone: Record<ConclusionDecision, string> = {
  SATISFIED: 'success',
  PARTIALLY_SATISFIED: 'warning',
  NOT_SATISFIED: 'danger',
}

export function RequirementConclusionBadge({ source }: { source?: RequirementConclusionSource }) {
  return <span className="pill program-conclusion-badge"
    data-tone={source?.saved ? conclusionTone[source.saved.conclusion] : source?.has_prior_conclusion ? 'warning' : undefined}>
    {conclusionLabel(source)}
  </span>
}
