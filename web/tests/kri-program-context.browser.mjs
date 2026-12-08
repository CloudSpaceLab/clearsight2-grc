import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:5277',scope='01a23b39-3e37-7cf7-aa15-c802902949d3',id='01a257ef-8ee8-76d7-9366-32af952c0650',program='01a23c31-e336-7535-bac5-6f410306f3ff'
const browser=await chromium.launch({channel:'chrome'})
try {
 const p=await browser.newPage();await p.goto(base)
 await p.getByRole('combobox',{name:'Account',exact:true}).selectOption({label:'Program Owner'})
 await p.getByRole('button',{name:'Sign in',exact:true}).click()
 await p.locator('[aria-label="Account menu for Program Owner"]').waitFor()
 const saved=(await(await p.request.get(base+'/api/v1/branch-kri/returns?organization_scope_id='+scope+'&return_id='+id)).json()).items[0]
 assert.equal(saved.program_id,program);assert.equal(saved.program_version,8);assert.equal(saved.program_name,'Ikeja Teller Service Continuity');assert.equal(saved.definition_version,9)
 const input={name:'Synthetic context denial verification',reporting_month:'2025-07',submission_deadline:'2026-12-16',form_id:saved.definition.id,form_version:9,program_id:program,program_version:7,assignments:[{branch_id:scope,respondent_id:'00000000-0000-4000-8000-000000000107',reviewer_id:'00000000-0000-4000-8000-000000000106',region:'Lagos Mainland',directorate:'Branch Operations'}]}
 const stale=await p.request.post(base+'/api/v1/branch-kri/cycles',{data:input});assert.equal(stale.status(),422)
 const inaccessible=await p.request.post(base+'/api/v1/branch-kri/cycles',{data:{...input,program_id:'00000000-0000-4000-8000-000000009999',program_version:1}});assert.equal(inaccessible.status(),422)
 const duplicate=await p.request.post(base+'/api/v1/branch-kri/cycles',{data:{...input,program_version:8}});assert.equal(duplicate.status(),409)
 await p.goto(base+'/?screen=risks&view=indicators&scope='+scope+'&branch_return='+id)
 await p.getByRole('link',{name:'Ikeja Teller Service Continuity',exact:true}).waitFor()
 await p.getByRole('link',{name:'Ikeja Teller Service Continuity',exact:true}).click()
 await p.getByRole('link',{name:'Back to branch return',exact:true}).click()
 assert.equal(new URL(p.url()).searchParams.get('branch_return'),id);assert.equal(new URL(p.url()).searchParams.get('scope'),scope);assert.equal(new URL(p.url()).searchParams.get('period'),'2025-07')
 await p.getByRole('button',{name:'Open assigned response',exact:true}).waitFor()
 await p.screenshot({path:process.env.KRI_EVIDENCE_FOLDER+'/program-context-saved.png',fullPage:true})
 await writeFile(process.env.KRI_EVIDENCE_FOLDER+'/program-context-verification.json',JSON.stringify({id,scope,program,programVersion:8,definitionVersion:9,saved,staleProgramStatus:422,inaccessibleProgramStatus:422,duplicateStatus:409,exactReturnScopeAndPeriod:true,cycleWrites:0,note:'Creation and draft recovery performed in the visible tab. This check only reads saved records and verifies rejected commands; it creates no further cycles.'},null,2))
 console.log('Saved Program context, revision pin, invalid/stale denial, duplicate prevention and exact return passed. No new cycles created.')
}finally{await browser.close()}
