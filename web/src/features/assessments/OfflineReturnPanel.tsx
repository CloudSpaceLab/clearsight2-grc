import {SubmittedValue} from '../programs/AssessmentReview'
import type {Answer} from '../programs/v1Client'
import {useEffect,useState} from 'react'
import {command,scoped,v1} from '../programs/v1Client'
import type {V1Context} from '../programs/v1Client'
import {downloadFile,offlineHtml} from './offlinePackage'
import type {OfflinePackage} from './offlinePackage'

export function OfflineReturnPanel({id,recipients,context,closed}:{id:string;recipients:{id:string;contact_label?:string}[];context:V1Context;closed:boolean}) {
 const [rows,setRows]=useState<OfflinePackage[]>([])
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const [selected,setSelected]=useState('')
 const [file,setFile]=useState<File>()
 const [attempt,setAttempt]=useState(0)
 const path=scoped('/api/v1/forms/distributions/'+encodeURIComponent(id)+'/offline-returns',context)
 useEffect(()=>{let active=true;void v1<{items:OfflinePackage[]}>(path).then(v=>{if(active){setRows(v.items);setError('')}}).catch(()=>{if(active)setError('Offline returns could not be loaded.')} );return ()=>{active=false}},[path,attempt])
 async function act(input:object) {
  setBusy(true);setError('')
  try{const result=await command<{items:OfflinePackage[]}>(path,input);setRows(result.items);setFile(undefined)}
  catch(cause){setError(cause instanceof Error?cause.message:'The action could not be completed.')}
  finally{setBusy(false)}
 }
 return <section aria-label="Offline response exchange"><h3>Offline response exchange</h3>
  <p>The request creator coordinates receipt and submission. The recipient completes the downloaded form and returns its response file.</p>
  {error&&<p role="alert">{error} <button className="text-link" onClick={()=>setAttempt(a=>a+1)}>Reload</button></p>}
  <label>Named recipient<select disabled={busy||closed} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose recipient</option>{recipients.map(r=><option value={r.id} key={r.id}>{r.contact_label||'External recipient'}</option>)}</select></label>
  <button className="button" disabled={!selected||busy||closed} onClick={()=>void act({action:'issue',recipient_id:selected})}>Prepare recipient form</button>
  {rows.map(row=><article key={row.id}><header className="offline-return-heading"><h4>{row.recipient_name}</h4><span className="pill">{row.state==="SUBMITTED"?"Submitted for review":row.state==="RECEIVED"?"Received":"Ready for recipient"}</span></header><p>Form revision {row.form_revision}</p>
   {row.state==='ISSUED'&&<><button className="button" disabled={closed} onClick={()=>{try{downloadFile(offlineHtml(row),'external-assessment.html','text/html')}catch(cause){setError((cause as Error).message)}}}>Download recipient form</button>
   <label>Recipient response file<input type="file" accept=".json,application/json" disabled={closed||busy} onChange={e=>setFile(e.target.files?.[0])}/></label>
   <button className="button" disabled={!file||closed||busy||row.coordinator_id!==context.actor.id} onClick={()=>{void (async()=>{try{if(!file||file.size>2*1024*1024)throw Error('Choose a response file up to 2 MB.');const response=JSON.parse(await file.text());await act({action:'receive',id:row.id,expected_version:row.version,response})}catch(cause){setError((cause as Error).message)}})()}}>Receive response</button></>}
   {row.received_at&&<p>Received {new Date(row.received_at).toLocaleString('en-GB',{timeZone:'Africa/Lagos'})} by coordinator {row.coordinator_id===context.actor.id?context.actor.name:'request coordinator'}</p>}
   {row.response&&<><button className="text-link" onClick={()=>downloadFile(JSON.stringify(row.response,null,2),"original-recipient-response.json","application/json")}>Download returned response</button><p>Recipient declaration · {row.response.confirmation.name} · {new Date(row.response.confirmation.submitted_at).toLocaleString("en-GB",{timeZone:"Africa/Lagos"})}</p><dl>{row.fields.map(field=><div key={field.id}><dt>{field.label}</dt><dd><SubmittedValue answer={row.response?.answers[field.id] as Answer|undefined}/></dd></div>)}</dl></>}
   {row.state==='RECEIVED'&&<><p>Review is pending. Check the returned answers before submission.</p><button className="button primary" disabled={busy||closed||row.coordinator_id!==context.actor.id} onClick={()=>void act({action:'submit',id:row.id,expected_version:row.version})}>Submit for independent review</button></>}
   {row.state==='SUBMITTED'&&<p role="status">Submitted for independent review. Open External response history to inspect the saved response and record the independent review.</p>}
  </article>)}
 </section>
}
