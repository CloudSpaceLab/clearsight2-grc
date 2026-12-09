import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const out='.local/demo-packages/2026-12-09-settings-navigation'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try {
 var page=await browser.newPage({viewport:{width:1163,height:678}})
 const writes=[]
 page.on('request',r=>{if(r.url().includes('/api/v1/access/organization')&&!['GET','HEAD'].includes(r.method()))writes.push(r.url())})
 await page.goto('http://127.0.0.1:5277')
 const account=page.locator('[aria-label^="Account menu for"]')
 await account.or(page.getByRole('combobox',{name:'Account',exact:true})).first().waitFor()
 if(await account.count()){await account.click();await page.getByRole('button',{name:'Sign out',exact:true}).click()}
 await page.getByRole('combobox',{name:'Account',exact:true}).selectOption({label:'System Administrator'})
 await page.getByRole('button',{name:'Sign in',exact:true}).click()
 const sidebar=page.getByRole('complementary',{name:'Main navigation'})
 await sidebar.getByRole('button',{name:'Settings',exact:true}).press('Enter')
 await page.getByRole('heading',{name:'Workspace settings',exact:true}).waitFor()
 assert.equal(await sidebar.getByRole('button',{name:'Organization setup',exact:true}).count(),0)
 await page.getByRole('button',{name:'Organization setup',exact:true}).press('Enter')
 await page.getByRole('searchbox',{name:'Find an area'}).waitFor()
 await page.getByRole('button',{name:/Teller Services/}).waitFor()
 assert.equal(await sidebar.getByRole('button',{name:'Settings',exact:true}).getAttribute('aria-current'),'page')
 await page.getByRole('navigation',{name:'Breadcrumb'}).getByRole('button',{name:'Settings'}).press('Enter')
 await page.getByRole('heading',{name:'Workspace settings',exact:true}).waitFor()
 await page.goBack()
 await page.getByRole('heading',{name:'Organization setup',exact:true}).waitFor()
 await page.goto('http://127.0.0.1:5277/?screen=organization')
 await page.getByRole('searchbox',{name:'Find an area'}).waitFor()
 await sidebar.getByRole('button',{name:'Settings',exact:true}).click()
 const measures=[]
 for(const theme of ['light','dark']){
  const toggle=page.getByRole('button',{name:'Switch to '+theme+' appearance'})
  if(await toggle.count())await toggle.click()
  for(const [width,height]of [[1163,678],[768,900],[390,844]]){
   await page.setViewportSize({width,height})
   const menu=page.getByRole('button',{name:'Toggle navigation',exact:true})
   if(await menu.isVisible()&&await menu.getAttribute('aria-expanded')==='false')await menu.click()
   
   const settings=sidebar.getByRole('button',{name:'Settings',exact:true})
   assert.equal(await settings.getAttribute('aria-current'),'page')
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
   measures.push({theme,width,viewportHeight:height,...await settings.evaluate(e=>({height:e.getBoundingClientRect().height,color:getComputedStyle(e).color,fontSize:getComputedStyle(e).fontSize}))})
   await page.screenshot({path:out+'/settings-'+theme+'-'+width+'.png',fullPage:true})
   if(await menu.isVisible()&&await menu.getAttribute('aria-expanded')==='true'){await page.keyboard.press('Escape');assert.equal(await menu.getAttribute('aria-expanded'),'false')}
  }
 }
 assert.deepEqual(writes,[])
 await writeFile(out+'/verification.json',JSON.stringify({actor:'System Administrator',standaloneOrganizationEntryRemoved:true,settingsEntry:true,keyboardEntry:true,breadcrumbAndBack:true,legacyDirectRoute:true,savedTellerServicesVisible:true,organizationWrites:writes,measures,reference:'assets/role-experience.js: re212Nav footer Settings; no Organization setup route. Organization configuration remains an approved app extension inside Settings.'},null,2))
 console.log('Settings navigation, existing hierarchy, breadcrumb/back, legacy route, keyboard and six theme/viewport checks passed; no organization writes.')
} catch(error){console.log((await page.locator('body').innerText()).slice(0,2000));await page.screenshot({path:out+'/failure.png',fullPage:true});throw error} finally {await browser.close()}
