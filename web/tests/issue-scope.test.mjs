import assert from 'node:assert/strict'
import test from 'node:test'
import {verifyIssueScope} from '../src/features/programs/issueModel.ts'
const record = {matter:{id:'issue',tenant_id:'tenant',legal_entity_id:'entity',version:1,source_type:'BRANCH_KRI_RETURN',source_id:'return'},links:[]}
test('branch follow-up context retains tenant, entity and version checks',()=>{
  assert.equal(verifyIssueScope(record,'','tenant','entity'),record)
  for(const change of [{tenant_id:'other'},{legal_entity_id:'other'},{version:0},{source_type:'OTHER'},{source_id:''}])
    assert.throws(()=>verifyIssueScope({...record,matter:{...record.matter,...change}},'','tenant','entity'))
})
test('Program context still requires an active link to that Program',()=>{
  assert.throws(()=>verifyIssueScope(record,'program','tenant','entity'))
  assert.throws(()=>verifyIssueScope({...record,links:[{program_id:'program',retired_at:'2026-12-08'}]},'program','tenant','entity'))
  const linked={...record,links:[{program_id:'program'}]}
  assert.equal(verifyIssueScope(linked,'program','tenant','entity'),linked)
})
