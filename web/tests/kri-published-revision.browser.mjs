import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base='http://127.0.0.1:5277',id='01a25215-4eec-7ae9-910d-68dd1ba9716c',scope='01a23b39-3e37-7cf7-aa15-c802902949d3',out=process.env.KRI_EVIDENCE_FOLDER
const b=await chromium.launch({channel:'chrome'})
try {
 const p=await b.newPage(); await p.goto(base)
 await p.getByRole('combobox',{name:'Account',exact:true}).selectOption({label:'Program Owner'})
 await p.getByRole('button',{name:'Sign in',exact:true}).click()
 await p.locator('[aria-label="Account menu for Program Owner"]').waitFor()
 const endpoint=base+'/api/v1/forms/templates/'+id
 const live=await (await p.request.get(endpoint)).json()
 const active=live.active_version; assert.equal(active,9)
 const fixture=structuredClone(live); fixture.template.status='DRAFT';fixture.template.version=active+1
 let exactReads=0,cycleWrites=0
 p.on('request',r=>{if(r.url().endsWith('/revisions/'+active))exactReads++;if(r.url().endsWith('/branch-kri/cycles')&&r.method()==='POST')cycleWrites++})
 await p.route(endpoint,r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixture)}))
 const route=base+'/?screen=risks&view=indicators&scope='+scope
 await p.goto(route+'&kri=cycle')
 await p.locator('.branch-cycle-template').getByText('Revision '+active,{exact:true}).waitFor()
 assert.equal(await p.getByRole('button',{name:'Continue',exact:true}).isEnabled(),true)
 await p.goto(route+'&kri=library');await p.locator('.branch-library-definition').waitFor()
 assert.match(await p.locator('.branch-library-definition').innerText(),new RegExp('Published revision '+active))
 await p.getByRole('link',{name:'Create reporting cycle',exact:true}).click()
 assert.equal(new URL(p.url()).searchParams.get('kri'),'cycle')
 assert.equal(new URL(p.url()).searchParams.get('scope'),scope)
 await p.getByRole('link',{name:'Discard cycle',exact:true}).click()
 fixture.active_version=undefined
 await p.goto(route+'&kri=cycle')
 await p.getByText('No published reporting definition is available.',{exact:true}).waitFor()
 assert.equal(await p.getByRole('button',{name:'Continue',exact:true}).isEnabled(),false)
 assert.equal(cycleWrites,0); assert.ok(exactReads>=2)
 await writeFile(out+'/published-revision-regression.json',JSON.stringify({actor:'Program Owner',actualActiveRevision:active,fixtureLatestDraft:active+1,checks:['Wizard pins approved revision while newer draft exists','Question library uses the same approved revision','No approved revision prevents creation','No cycle writes'],exactRevisionReads:exactReads,fixtureOnly:true},null,2))
 console.log('Published revision selection and unavailable-state checks passed; no cycle writes.')
}finally{await b.close()}
