import assert from 'node:assert/strict'
import test from 'node:test'
import { assignedAssessmentHref } from '../src/features/work/assignmentLink.ts'

const now = Date.parse('2026-12-02T10:00:00Z')
const assignment = {
  id: 'named-request', subject_type: 'PROGRAM', subject_id: 'assigned-program',
  form_template_id: 'pinned-form', form_template_version: 3,
  status: 'READY', deadline: '2026-12-10T23:59:59Z',
}

test('assignment opens its Program and request and carries a bounded return destination', () => {
  const href = assignedAssessmentHref(assignment, now)
  assert.deepEqual(Object.fromEntries(new URLSearchParams(href)), {
    screen: 'programs', program: 'assigned-program', tab: 'assessment',
    request: 'named-request', return_to_work: 'assigned',
  })
})

test('expired, completed and unpinned assignments do not open a response page', () => {
  for (const changes of [
    { deadline: '2026-12-02T10:00:00Z' },
    { status: 'SUBMITTED' },
    { form_template_version: undefined },
    { subject_type: 'MATTER' },
  ]) assert.equal(assignedAssessmentHref({ ...assignment, ...changes }, now), undefined)
})
