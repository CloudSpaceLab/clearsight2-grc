import { OfflineReturnPanel } from './OfflineReturnPanel'
import { useEffect, useState } from 'react'
import { RecordDialog } from '../programs/RecordDialog'
import { scoped, v1 } from '../programs/v1Client'
import type { Field, V1Context } from '../programs/v1Client'

type Request = {
  distribution: {id:string; tenant_id:string; legal_entity_id:string; title:string; status:string; deadline:string; route_expires_at:string; form_template_id:string; form_template_version:number}
  recipients: {id:string; type:string; role:string; contact_label?:string; audience_hint?:string; state:string}[]
}
export function ExternalRequestDetails({id,context,close}:{id:string;context:V1Context;close:()=>void}) {
  const [record,setRecord]=useState<{request:Request;fields:Field[]}>()
  const [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    async function load() {
      const request=await v1<Request>(scoped('/api/v1/forms/distributions/'+encodeURIComponent(id),context))
      const d=request.distribution
      if(d.id!==id||d.tenant_id!==context.tenant.id||d.legal_entity_id!==context.legal_entity.id)throw Error('This request is unavailable in your current scope.')
      const form=await v1<{id:string;version:number;fields:Field[]}>('/api/v1/forms/templates/'+encodeURIComponent(d.form_template_id)+'/revisions/'+d.form_template_version)
      if(form.id!==d.form_template_id||form.version!==d.form_template_version)throw Error('The pinned form revision could not be verified.')
      if(active)setRecord({request,fields:form.fields})
    }
    void load().catch(()=>{if(active)setError('The request or its pinned form revision is unavailable to your account.')})
    return ()=>{active=false}
  },[id,context])
  const d=record?.request.distribution
  const expired=d&&Math.min(Date.parse(d.deadline),Date.parse(d.route_expires_at))<=Date.now()
  return <RecordDialog title={d?.title||'External assessment request'} eyebrow='External assessment' className='external-request-dialog' onClose={close}>
    {error?<p role="alert">{error}</p>:!record||!d?<p role="status">Loading the exact request and form revision…</p>:<>
      <dl className="external-request-meta"><dt>Request state</dt><dd>{expired&&d.status==='OPEN'?'Expired':d.status.toLowerCase()}</dd><dt>Form revision</dt><dd>{d.form_template_version}</dd><dt>Due</dt><dd>{new Date(d.deadline).toLocaleString('en-GB',{timeZone:'Africa/Lagos'})}</dd></dl>
      <h3>Named recipients</h3>
      <ul>{record.request.recipients.filter(r=>r.type==='EXTERNAL_AUDIENCE'&&r.role==='TO').map(r=><li key={r.id}>{r.contact_label||r.audience_hint||'External recipient'} · {r.state.replaceAll('_',' ').toLowerCase()}</li>)}</ul>
      {expired&&<p role="status">This request has expired. Its owner must reissue it before the recipient can complete a response.</p>}
      <h3>Requested answers</h3>
      <ul>{record.fields.map(field=><li key={field.id}>{field.label}{field.required?' (required)':''}</li>)}</ul>
      <OfflineReturnPanel id={id} context={context} recipients={record.request.recipients.filter(r=>r.type==='EXTERNAL_AUDIENCE'&&r.role==='TO')} closed={!!expired||d.status!=='OPEN'}/>
    </>}
  </RecordDialog>
}
