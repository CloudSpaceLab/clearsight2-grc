import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base='http://127.0.0.1:5277', id='01a257dd-b2b7-73a3-9e3f-976959cccc3b'
const browser=await chromium.launch({channel:'chrome'})
try {
 const page=await browser.newPage()
 await page.goto(base)
 async function login(name) {
  await page.locator('[aria-label^="Account menu for"]').or(page.getByRole('combobox',{name:'Account',exact:true})).first().waitFor()
  const account=page.locator('[aria-label^="Account menu for"]')
  if(await account.count()){await account.click();await page.getByRole('button',{name:'Sign out',exact:true}).click()}
  await page.getByRole('combobox',{name:'Account',exact:true}).selectOption({label:name})
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await page.locator('[aria-label^="Account menu for"]').waitFor()
 }
 await login('Program Owner')
 const response=await page.request.get(base+'/api/v1/matters/'+id)
 assert.equal(response.status(),200)
 const saved=await response.json()
 assert.equal(saved.matter.source_type,'BRANCH_KRI_RETURN')
 assert.equal(saved.matter.source_id,'01a257b9-93f3-7e50-9bf0-66be07ebed99')
 assert.equal(saved.matter.trigger_id,'cashShort')
 assert.equal(saved.matter.scope.access,'RESTRICTED')
 assert.deepEqual([...new Set(saved.matter.scope.allowed_principal_ids)].sort(),['00000000-0000-4000-8000-000000000106','00000000-0000-4000-8000-000000000107'])
 const url=base+'/?screen=work&kri_followup='+id+'&kri_return='+encodeURIComponent('screen=reports&view=kri&scope=01a23b39-3e37-7cf7-aa15-c802902949d3&period=2025-08')
 await page.goto(url)
 await page.getByRole('heading',{name:'Reconcile August teller cash shortage',exact:true}).waitFor()
 await page.screenshot({path:process.env.KRI_EVIDENCE_FOLDER+'/new-followup-owner.png',fullPage:true})
 await page.getByRole('button',{name:'Close record',exact:true}).click()
 assert.equal(new URL(page.url()).searchParams.get('period'),'2025-08')
 await login('Internal Auditor')
 assert.equal((await page.request.get(base+'/api/v1/matters/'+id)).status(),200)
 await page.goto(url)
 await page.getByRole('heading',{name:'Reconcile August teller cash shortage',exact:true}).waitFor()
 await page.getByRole('button',{name:'Close record',exact:true}).click()
 await login('Evidence Respondent')
 const denied=await page.request.get(base+'/api/v1/matters/'+id)
 assert.equal(denied.status(),404)
 await writeFile(process.env.KRI_EVIDENCE_FOLDER+'/new-followup-policy.json',JSON.stringify({id,saved,createdThroughVisibleNormalWorkflow:true,automaticallyRestricted:true,ownerRead:200,reviewerRead:200,outOfScopeRead:404,scopeAndPeriodReturn:true},null,2))
 console.log('New follow-up automatically restricts access to the accepted-return participants; owner/reviewer browser reads and out-of-scope denial passed.')
}finally{await browser.close()}
