import { answerPresent, visibleAssessmentFields } from '../programs/assessmentResponseModel'
import type { Answer, Field, RequestRecord } from '../programs/v1Client'
import type { BranchContext, BranchException } from './BranchReturnContext'

type Predicate = { field_id?: string; operator: string; values?: string[] }
export function branchConsistencyIssues(answers: Record<string, Answer>) {
  const count = (id: string) => { const text = answers[id]?.text; return text !== undefined && /^\d+$/.test(text) ? Number(text) : undefined }
  const issues: { id: string; message: string }[] = []
  const installed = count('rotorInstalled'), working = count('rotorFunctional'), cameras = count('faultyCameras'), guards = count('armedGuards')
  if (installed !== undefined && working !== undefined && working > installed) issues.push({ id: 'rotorFunctional', message: 'Working rotor doors cannot exceed installed rotor doors.' })
  if (cameras !== undefined && (answers.cctv?.text === 'Yes' && cameras > 0 || answers.cctv?.text === 'No' && cameras === 0)) issues.push({ id: 'faultyCameras', message: 'CCTV status and the faulty-camera count conflict. Reconcile both answers.' })
  if (guards === 0 && answers.armed24?.text === 'Yes') issues.push({ id: 'armed24', message: '24-hour armed surveillance cannot be confirmed with zero armed guards.' })
  return issues
}
export const branchAnswerAccounted = (a?: Answer) => answerPresent(a) || !!(a?.availability && (a.availability_reason?.trim().length ?? 0)>=10)
export function formatBranchDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Africa/Lagos' }).format(new Date(value + 'T12:00:00Z'))
}
export type BranchDefinition = {
  id: string; code: string; version: number; purpose: string
  fields: Field[]; sections: NonNullable<RequestRecord['sections']>
  score_profile?: { version: string; contributions?: { id: string; predicate: Predicate }[] }
}
export type BranchObservation = {
  id: string; label: string; value?: Answer; required?: boolean
  section_id?: string; section_name?: string; description?: string
  band?: 'Recorded' | 'No exception' | 'Context only' | 'Exception' | 'Unknown' | 'Unavailable' | 'Not applicable'
  type?: string
  detail?: BranchException
  observation_source?: string
}

export function formatBranchAnswer(item: BranchObservation) {
  if(item.value?.availability) return `${item.value.availability === "UNAVAILABLE" ? "Unavailable" : "Not applicable"}: ${item.value.availability_reason || "Reason required"}`
  const text = item.value?.text
  if (text === undefined) return item.value?.values?.join(', ') || 'Unanswered'
  if (item.type === 'currency' && Number.isFinite(Number(text))) {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(Number(text))
  }
  if (item.type === 'decimal' && item.description?.includes('hours')) return `${text} hours`
  return text
}

export function branchObservations(definition: BranchDefinition | undefined, answers: Record<string, Answer>, context?: BranchContext): BranchObservation[] {
  if (!definition) return []
  const rules = new Map(definition.score_profile?.contributions?.map(rule => [rule.id, rule.predicate]))
  return visibleAssessmentFields(definition, answers).map(field => {
    const value = answers[field.id]
    const predicate = rules.get(field.id)
    let exception = false
    if (answerPresent(value) && predicate) {
      if (predicate.operator === 'EQUALS') exception = predicate.values?.includes(value?.text ?? '') ?? false
      if (predicate.operator === 'GREATER_THAN') {
        const actual = Number(value?.text)
        const limit = Number(predicate.values?.[0])
        exception = Number.isFinite(actual) && Number.isFinite(limit) && actual > limit
      }
    }
    return { ...field, value, observation_source: context?.sources?.[field.id] || context?.source, detail: context?.details?.[field.id], section_name: definition.sections.find(section => section.id === field.section_id)?.title,
      band: value?.availability==='NOT_APPLICABLE' ? 'Not applicable' : value?.availability==='UNAVAILABLE' ? 'Unavailable' : definition.score_profile ? !answerPresent(value) ? 'Unknown' : exception ? 'Exception' : predicate ? 'No exception' : 'Context only' : undefined }
  })
}
