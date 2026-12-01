import test from 'node:test'
import assert from 'node:assert/strict'
import {offlineHtml} from '../src/features/assessments/offlinePackage.ts'
const p={id:'package',distribution_id:'distribution',recipient_id:'recipient',recipient_name:'Ada </script><b>',form_revision:3,fields:[{id:'q1',label:'Explain <controls>',type:'long_text',required:true}],state:'ISSUED',version:1,deadline:'2026-12-15T17:00:00Z',coordinator_id:'owner'}
test('recipient HTML keeps the exact package and revision and escapes labels and serialized content',()=>{
 const html=offlineHtml(p)
 assert.ok(html.includes('Ada &lt;/script&gt;&lt;b&gt;'))
 assert.ok(html.includes('Explain &lt;controls&gt;'))
 assert.equal((html.match(/<script>/g)||[]).length,1)
 assert.ok(html.includes('form_revision:p.form_revision'))
 assert.ok(html.includes('acknowledged:true'))
})
test('unsupported evidence and conditional inputs cannot be silently omitted',()=>{
 assert.throws(()=>offlineHtml({...p,fields:[{...p.fields[0],type:'file'}]}),/secure form/)
 assert.throws(()=>offlineHtml({...p,fields:[{...p.fields[0],condition:{field_id:'previous',operator:'ANSWERED'}}]}),/secure form/)
})
