import {useEffect,useRef,useState} from 'react'
import {v1} from '../programs/v1Client'

export type BranchEvidence = {source_type?:string;source_id?:string;source_label?:string;response_revision?:number;submission_id:string;field_id:string;artifact_id:string;response_revision_id:string;file_name:string;sha256:string}
export const branchEvidenceHref=(item:BranchEvidence)=>item.source_type==='RCSA_CYCLE' ? `/api/v1/rcsa/cycles/${encodeURIComponent(item.source_id || "")}/first-line-response?revision_id=${encodeURIComponent(item.response_revision_id)}&artifact_id=${encodeURIComponent(item.artifact_id)}` : `/api/v1/forms/documents/${encodeURIComponent(item.submission_id)}/${encodeURIComponent(item.field_id)}/${encodeURIComponent(item.artifact_id)}/content?response_revision_id=${encodeURIComponent(item.response_revision_id)}&download=true`
export function BranchEvidencePicker({name,onChoose,onClose}:{name:string;onChoose:(item:BranchEvidence)=>void;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[query,setQuery]=useState(''),[items,setItems]=useState<BranchEvidence[]>(),[error,setError]=useState(''),[cursor,setCursor]=useState('')
 useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close()},[])
 useEffect(()=>{
  const controller=new AbortController();setItems(undefined);setError('')
  void (async()=>{
   const options={signal:controller.signal}
   const [page,cycles]=await Promise.all([v1<{items:BranchEvidence[];next_cursor?:string}>('/api/v1/forms/documents?'+new URLSearchParams({query,current_only:'false',limit:'25'}),options),v1<{items:{cycle:{id:string;name:string;first_line_response_revision_id?:string}}[];next_cursor?:string}>('/api/v1/rcsa/cycles?limit=30',options)])
   const responses=await Promise.allSettled(cycles.items.filter(item=>!!item.cycle.first_line_response_revision_id).map(async item=>{
    const value=await v1<{revision:{id:string;revision:number};documents:{id:string;file_name:string}[]}>(`/api/v1/rcsa/cycles/${encodeURIComponent(item.cycle.id)}/first-line-response`,options)
    return value.documents.filter(document=>document.file_name.toLowerCase().includes(query.toLowerCase())).map(document=>({source_type:'RCSA_CYCLE',source_id:item.cycle.id,source_label:item.cycle.name,response_revision:value.revision.revision,submission_id:'',field_id:'',artifact_id:document.id,response_revision_id:value.revision.id,file_name:document.file_name,sha256:''}))
   }))
   if(!controller.signal.aborted){setItems([...page.items.filter(item=>!!item.response_revision_id),...responses.flatMap(item=>item.status==='fulfilled'?item.value:[])]);setCursor(page.next_cursor||cycles.next_cursor||'')}
  })().catch(()=>{if(!controller.signal.aborted)setError('Saved document versions could not be loaded. Try another search.')})
  return()=>controller.abort()
 },[query])
 return <dialog ref={dialog} className="branch-library-dialog" aria-labelledby="branch-evidence-title" onCancel={event=>{event.preventDefault();onClose()}}>
  <h2 id="branch-evidence-title">Link document evidence</h2><p>{name} · choose a saved document version. This link keeps the selected version.</p>
  <label className="risk-field">Find a document<input type="search" value={query} onChange={event=>setQuery(event.target.value)} maxLength={100}/></label>
  {error?<p role="alert">{error}</p>:!items?<p role="status">Loading authorized documents…</p>:items.length?<ul className="branch-document-choices">{items.map(item=><li key={`${item.submission_id}:${item.field_id}:${item.artifact_id}`}><div><strong>{item.file_name}</strong><small>{item.source_label || "Submitted evidence"}{item.response_revision ? ` · Response revision ${item.response_revision}` : " · Saved response version"}</small></div><button className="button" type="button" onClick={()=>{onChoose(item);onClose()}}>Link this version</button></li>)}</ul>:<p>No matching saved document versions are available to your account.</p>}
  {cursor&&<p>Narrow the document search to find additional versions.</p>}
  <div className="risk-dialog-actions"><button className="button" type="button" onClick={onClose}>Cancel</button></div>
 </dialog>
}
