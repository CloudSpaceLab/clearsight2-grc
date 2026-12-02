import type { RequestRecord } from '../programs/v1Client'

export function assignedAssessmentHref(request: RequestRecord, now: number): string | undefined {
  if (request.subject_type !== 'PROGRAM' || !request.subject_id || !request.form_template_id ||
      !request.form_template_version || !['READY', 'IN_PROGRESS'].includes(request.status) ||
      !(Date.parse(request.deadline) > now)) return

  const query = new URLSearchParams({ screen: 'programs', program: request.subject_id,
    tab: 'assessment', request: request.id, return_to_work: 'assigned' })
  return '?' + query
}
