import assert from 'node:assert/strict'
import test from 'node:test'
import { libraryStarters, newLibraryDraft, newTechnicalDraft } from '../src/features/assessments/formLibraryStarters.ts'
import { reopenSimpleTemplate, simpleIssues, simplePayload } from '../src/features/assessments/simpleFormModel.ts'
import { validation } from '../src/features/assessments/formAuthoringModel.ts'

for (const starter of libraryStarters.filter(s => s.kind !== 'technical')) {
  test(starter.title + ' creates independent draft questions and round-trips through the form editor', () => {
    const draft = newLibraryDraft('Bank review', starter.kind)
    const other = newLibraryDraft('Another review', starter.kind)
    assert.deepEqual(simpleIssues(draft), [])
    assert.equal(draft.questions.length, starter.count)
    assert.notEqual(draft.code, other.code)
    assert.notEqual(draft.questions[0].id, other.questions[0].id)
    const grid = draft.questions.find(q => q.rows)
    grid.rows.push('New control')
    assert.ok(!other.questions.find(q => q.rows).rows.includes('New control'))
    const payload = simplePayload(draft)
    const saved = reopenSimpleTemplate({...payload, id:'test', version:1, status:'DRAFT'})
    // Compare the request bodies as v1 receives them, after optional values are serialized.
    assert.deepEqual(JSON.parse(JSON.stringify(simplePayload(saved).fields)), payload.fields)
  })
}

test('technical starter supplies five configurable fields with no claimed source results', () => {
  const draft = newTechnicalDraft('Technical control review')
  assert.equal(draft.questions.length, 5)
  const payload = simplePayload(draft)
  assert.deepEqual(payload.fields.map(field => field.check_recipe.kind), ['uptime', 'latency', 'api', 'length', 'encryption'])
  payload.fields[0].check_recipe.threshold = '92'
  payload.fields[0].description = 'Use the last complete observation window.'
  payload.fields[0].constraints = {minimum: 0, maximum: 100}
  const reopened = reopenSimpleTemplate({...payload,id:'test',version:1,status:'DRAFT'})
  assert.deepEqual(reopened.questions.map(q=>q.type), ['percentage','decimal','yes_no','integer','short_text'])
  assert.deepEqual(reopened.questions.map(q=>q.label), draft.questions.map(q=>q.label))
  assert.deepEqual(simplePayload(reopened).fields.map(field => field.check_recipe), payload.fields.map(field => field.check_recipe))
  assert.equal(reopened.questions[0].definition.description, payload.fields[0].description)
  assert.deepEqual(reopened.metadata.tags, ['integration'])
  assert.ok(reopened.questions.every(q=>!q.validation_binding))
  assert.equal(draft.id, undefined)
})


test('a mixed table preserves cell identity, choices and the pinned lookup per column after reopening', async () => {
  const {tableSectionId, newTableRow, groupedRows, columnTitle, rowTitle} = await import('../src/features/assessments/mixedTableModel.ts')
  const draft = newTechnicalDraft('Quarterly controls')
  const id = tableSectionId()
  draft.sections = [{id:draft.sectionId, title:'Checks'}, {id,title:'Control assessment table'}]
  const first = newTableRow(id, 'Privileged access')
  first[1].validation_binding = {binding_id:'staff',binding_version:1,value_field:'employee_id'}
  const second = newTableRow(id, 'Emergency access', first)
  draft.questions.push(...first, ...second)
  const payload = simplePayload(draft)
  const reopened = reopenSimpleTemplate({...payload,id:'demo',version:2,status:'DRAFT'})
  const cells = reopened.questions.filter(q=>q.sectionId===id)
  assert.deepEqual(cells.map(q=>q.id), [...first,...second].map(q=>q.id))
  assert.deepEqual(groupedRows(cells).map(row=>rowTitle(row[0])), ['Privileged access','Emergency access'])
  assert.deepEqual(cells.map(columnTitle), ['Status','Owner','Status','Owner'])
  assert.deepEqual(cells[2].options, first[0].options)
  assert.deepEqual(cells[3].validation_binding, first[1].validation_binding)
})
