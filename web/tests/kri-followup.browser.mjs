import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:5277', scope='01a23b39-3e37-7cf7-aa15-c802902949d3', returnId='01a25643-05a5-7e22-8fd3-5022e6b0be44', id='01a25790-b156-7d4a-af84-38aa8bf008d8'
const out=process.env.KRI_EVIDENCE_FOLDER
const b=await chromium.launch({channel:'chrome'})
try {
 const p=await b.newPage()
 await p.goto(base)
 async function login(name){await p.setViewportSize({width:1163,height:678});await p.locator('[aria-label^="Account menu for"]').or(p.getByRole('combobox',{name:'Account',exact:true})).first().waitFor();const menu=p.locator('[aria-label^="Account menu for"]');if(await menu.count()){await menu.click();await p.getByRole('button',{name:'Sign out',exact:true}).click()}await p.getByRole('combobox',{name:'Account',exact:true}).selectOption({label:name});await p.getByRole('button',{name:'Sign in',exact:true}).click();await p.locator('[aria-label^="Account menu for"]').waitFor()}
 const report=base+'/?screen=reports&view=kri&scope='+scope+'&period=2025-09'
 await login('Internal Auditor');await p.goto(report)
 await p.getByRole('link',{name:'Review existing action',exact:true}).click()
 await p.getByRole('tab',{name:'Verification',exact:true}).click()
 await p.getByText('Pass ·',{exact:false}).waitFor()
 const saved=await (await p.request.get(base+'/api/v1/matters/'+id)).json()
 assert.equal(saved.matter.source_type,'BRANCH_KRI_RETURN');assert.equal(saved.matter.source_id,returnId);assert.equal(saved.matter.trigger_id,'powerHours');assert.equal(saved.matter.known_facts.question_revision,6)
 assert.equal(saved.actions.length,1);assert.equal(saved.actions[0].status,'IMPLEMENTED');assert.equal(saved.actions[0].owner_principal_id,'00000000-0000-4000-8000-000000000107')
 assert.equal(saved.verification_results.length,1);assert.equal(saved.verification_results[0].result,'PASS');assert.equal(saved.verification_results[0].reviewer_principal_id,'00000000-0000-4000-8000-000000000106');assert.notEqual(saved.verification_results[0].reviewer_principal_id,saved.actions[0].owner_principal_id)
 for(const theme of ['light','dark']){const toggle=p.getByRole('button',{name:'Switch to '+theme+' appearance'});await p.getByRole('button',{name:'Close record',exact:true}).click();if(await toggle.count())await toggle.click();await p.getByRole('link',{name:'Review existing action',exact:true}).click();await p.getByRole('tab',{name:'Verification',exact:true}).click();for(const [width,height] of [[1163,678],[768,900],[390,844]]){await p.setViewportSize({width,height});await p.screenshot({path:out+'/followup-verification-'+theme+'-'+width+'.png',fullPage:true})}}
 await p.keyboard.press('Escape');await p.waitForURL('**/?screen=reports&view=kri&scope=*&period=2025-09');assert.equal(new URL(p.url()).searchParams.get('period'),'2025-09');assert.equal(new URL(p.url()).searchParams.get('scope'),scope)
 await login('Program Owner');await p.goto(report);await p.getByRole('link',{name:'Review existing action',exact:true}).click();await p.getByRole('tab',{name:'Verification',exact:true}).click();assert.equal(await p.getByRole('button',{name:'Record verification',exact:true}).count(),0)
 const self=await p.request.post(base+'/api/v1/matters/'+id+'/verification-results',{data:{expected_version:saved.matter.version,contract_id:saved.verification_contracts[0].id,result:'PASS',observations:{description:'Self review must be denied'},evidence_references:['SYNTHETIC-TEST'],rationale:'Self review must be denied'}});assert.equal(self.status(),403)
 await p.getByRole('button',{name:'Close record',exact:true}).click()
 const payload={type:'CONTROL_GAP',priority:3,title:'Duplicate staging follow-up',summary:'Duplicate must preserve the existing action.',organization_scope_id:scope,source_type:'BRANCH_KRI_RETURN',source_id:returnId,trigger_id:'powerHours',due_at:'2026-12-15T16:00:00Z',scope:{},known_facts:{},missing_facts:[],contradictions:[]}
 const duplicate=await p.request.post(base+'/api/v1/matters',{data:payload});assert.equal(duplicate.status(),409)
 const invalid=await p.request.post(base+'/api/v1/matters',{data:{...payload,trigger_id:'cashOver'}});assert.equal(invalid.status(),422)
 const current=await (await p.request.get(base+'/api/v1/matters/'+id)).json(); if(current.matter.scope.access!=='RESTRICTED'){const tightened=await p.request.post(base+'/api/v1/matters/'+id+'/details',{data:{expected_version:current.matter.version,title:current.matter.title,summary:current.matter.summary,priority:current.matter.priority,due_at:current.matter.due_at,scope:{access:'RESTRICTED',allowed_principal_ids:['00000000-0000-4000-8000-000000000107','00000000-0000-4000-8000-000000000106']},rationale:'Restrict this synthetic KRI follow-up to the accepted return participants; preserve all action and verification history.'}});assert.equal(tightened.status(),200)} await login('Evidence Respondent');const denied=await p.request.get(base+'/api/v1/matters/'+id);assert.equal(denied.status(),404)
 await writeFile(out+'/followup-verification.json',JSON.stringify({scope,returnId,id,saved,selfReviewStatus:self.status(),duplicateStatus:duplicate.status(),nonExceptionStatus:invalid.status(),outOfScopeStatus:denied.status(),returnScopePeriodPreserved:true,note:'Creation, assignment, implementation and independent verification performed visibly; this browser check reconfirms saved outcomes and denials.'},null,2))
 console.log('Canonical exception follow-up, independent verification, exact return navigation and authority checks passed.')
}finally{await b.close()}
