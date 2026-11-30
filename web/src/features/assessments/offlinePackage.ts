import type { Field } from '../programs/v1Client'
export type OfflinePackage={id:string;distribution_id:string;recipient_id:string;recipient_name:string;form_revision:number;fields:Field[];state:string;version:number;deadline:string;coordinator_id:string;response?:{answers:Record<string,unknown>;confirmation:{name:string;submitted_at:string}};sha256?:string;received_at?:string;submitted_at?:string;revision_id?:string}
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
export function offlineHtml(value:OfflinePackage) {
  const supported=new Set(['short_text','long_text','date','integer','decimal','percentage','single_select','dropdown','yes_no','attestation'])
  const unsupported=value.fields.filter(f=>!supported.has(f.type)||f.condition)
  if(unsupported.length)throw Error('Use the secure form for these questions: '+unsupported.map(f=>f.label).join(', '))
  const data=JSON.stringify(value).replaceAll('<','\u003c')
  const controls=value.fields.map(f=>{
    const attributes=' name="'+escape(f.id)+'" '+(f.required?'required':'')
    const options=f.type==='yes_no'?['Yes','No']:f.options||[]
    const input=options.length?'<select'+attributes+'><option value="">Choose an answer</option>'+options.map(o=>'<option>'+escape(o)+'</option>').join('')+'</select>':f.type==='attestation'?'<input type="checkbox"'+attributes+'> I confirm':f.type==='long_text'?'<textarea'+attributes+'></textarea>':'<input'+attributes+' type="'+(f.type==='date'?'date':['integer','decimal','percentage'].includes(f.type)?'number':'text')+'" '+(f.type==='integer'?'step="1"':'step="any"')+'>'
    return '<label>'+escape(f.label)+input+'</label>'
  }).join('')
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>External assessment response</title><style>body{font:16px system-ui;max-width:780px;margin:40px auto;padding:16px;color:#132547}label{display:block;margin:20px 0}input:not([type=checkbox]),select,textarea,button{display:block;padding:12px;width:100%;box-sizing:border-box}button{cursor:pointer}output{display:block;margin:16px 0}</style><h1>Complete your assessment</h1><p>Named recipient: '+escape(value.recipient_name)+'</p><p>Form revision '+value.form_revision+' · Due '+escape(value.deadline)+'</p><form>'+controls+'<label>Your name<input name="confirmation_name" required value="'+escape(value.recipient_name)+'"></label><label><input type="checkbox" name="confirmation" required> I confirm that I completed these answers and they are accurate to the best of my knowledge.</label><button>Create response file</button><output></output></form><script>const p='+data+';document.querySelector("form").onsubmit=e=>{e.preventDefault();const form=e.target;if(!form.reportValidity())return;const answers={};for(const f of p.fields){const c=form.elements.namedItem(f.id);if(f.type==="attestation"){if(c.checked)answers[f.id]={text:"Yes"};}else if(c.value)answers[f.id]={text:c.value};}const result={package_id:p.id,recipient_id:p.recipient_id,form_revision:p.form_revision,answers,confirmation:{name:form.elements.namedItem("confirmation_name").value,acknowledged:true,submitted_at:new Date().toISOString()}};const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="assessment-response.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);document.querySelector("output").textContent="Response file created. Return it to your internal coordinator for receipt and independent review.";};</script></html>'
}
export function downloadFile(content:string,name:string,type:string) {
 const url=URL.createObjectURL(new Blob([content],{type}))
 const link=document.createElement('a');link.href=url;link.download=name;link.click()
 window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
