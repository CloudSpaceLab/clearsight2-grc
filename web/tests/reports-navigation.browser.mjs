import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:5277',scope='01a23b39-3e37-7cf7-aa15-c802902949d3'
const out=process.env.KRI_EVIDENCE_FOLDER||'.local/demo-packages/2026-12-09-reports-navigation'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try {
 const page=await browser.newPage({viewport:{width:1163,height:678}})
 await page.goto(base)
 async function login(name){
  const menu=page.locator('[aria-label^="Account menu for"]')
  await menu.or(page.getByRole('combobox',{name:'Account',exact:true})).first().waitFor()
  if(await menu.count()){await menu.click();await page.getByRole('button',{name:'Sign out',exact:true}).click()}
  await page.getByRole('combobox',{name:'Account',exact:true}).selectOption({label:name})
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await page.locator('[aria-label="Account menu for '+name+'"]').waitFor()
 }
 assert.equal(await page.getByRole('button',{name:'Reports & insights',exact:true}).count(),0)
 await login('Program Owner')
 await page.goto(base+'/?screen=risks&view=indicators&scope='+scope+'&period=2025-08')
 await page.getByRole('button',{name:'Reports & insights',exact:true}).press('Enter')
 await page.locator('[data-report-ready=true]').waitFor()
 assert.equal(new URL(page.url()).searchParams.get('screen'),'reports')
 assert.equal(new URL(page.url()).searchParams.get('scope'),scope)
 await page.getByRole('combobox',{name:'KRI reporting period',exact:true}).selectOption('2025-08')
 await page.getByText('3 hours',{exact:true}).waitFor()
 assert.equal(await page.getByRole('button',{name:'Reports',exact:true}).count(),0)
 const measures=[]
 for(const theme of ['light','dark']){
  const toggle=page.getByRole('button',{name:'Switch to '+theme+' appearance'})
  if(await toggle.count())await toggle.click()
  for(const [width,height]of [[1163,678],[768,900],[390,844]]){
   await page.setViewportSize({width,height})
   const toggleNav=page.getByRole('button',{name:'Toggle navigation',exact:true})
   if(await toggleNav.isVisible() && await toggleNav.getAttribute('aria-expanded')==='false')await toggleNav.click()
   const nav=page.getByRole('button',{name:'Reports & insights',exact:true})
   assert.equal(await nav.getAttribute('aria-current'),'page')
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
   measures.push({theme,width,...await nav.evaluate(e=>{const s=getComputedStyle(e);return {font:s.fontFamily,fontSize:s.fontSize,color:s.color,height:e.getBoundingClientRect().height}})})
   await page.screenshot({path:out+'/reports-nav-'+theme+'-'+width+'.png',fullPage:true})
   if(await toggleNav.isVisible() && await toggleNav.getAttribute('aria-expanded')==='true')await page.keyboard.press('Escape')
  }
 }
 await page.setViewportSize({width:1163,height:678})
 await login('Internal Auditor')
 assert.equal(await page.getByRole('button',{name:'Reports & insights',exact:true}).count(),1)
 await login('Evidence Respondent')
 assert.equal(await page.getByRole('button',{name:'Reports & insights',exact:true}).count(),0)
 await page.goto(base+'/?screen=reports&view=kri&scope='+scope+'&period=2025-08')
 await page.getByText('No reporting branch is available to your account. Ask your access administrator to review your branch reporting access.',{exact:true}).waitFor()
 const denied=await page.request.get(base+'/api/v1/branch-kri/returns?organization_scope_id='+scope)
 assert.equal(denied.status(),403)
 await page.screenshot({path:out+'/reports-denied-respondent.png',fullPage:true})
 await writeFile(out+'/verification.json',JSON.stringify({scope,actors:{'Program Owner':'navigation and saved August report visible','Internal Auditor':'navigation visible','Evidence Respondent':'navigation hidden, direct page unavailable, V1 request 403'},signedOutHidden:true,keyboardEntry:true,scopePreserved:true,measures,mutations:0,limitation:'Prototype uses reports.view. Existing V1 Branch insights uses selectable branch scope and assigned return read checks; no reporting grant or role changed.'},null,2))
 console.log('Reports label, active state, keyboard entry, six responsive/theme captures and existing branch access denials passed. No records changed.')
}finally{await browser.close()}
