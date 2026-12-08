import { useEffect, useRef, useState } from 'react'
import { command, v1 } from '../programs/v1Client'
import { useV1Session } from '../programs/V1Session'

export type FollowupSource = { returnId: string; questionId: string; label: string; action?: string }
export function AssignBranchFollowup({ source, scope, period, onClose }: {
  source?: FollowupSource; scope: string; period: string; onClose: () => void
}) {
  const { context } = useV1Session()
  const dialog = useRef<HTMLDialogElement>(null)
  const [owner, setOwner] = useState<{ id: string; display_name: string }>()
  const [title, setTitle] = useState(''), [description, setDescription] = useState(''), [due, setDue] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  useEffect(() => {
    if (!source) return
    setTitle(`Review ${source.label}`); setDescription(source.action || `Resolve the accepted ${source.label} exception and provide independently verifiable evidence.`)
    setDue(new Date(Date.now()+7*86400000).toISOString().slice(0,10)); setError(''); setOwner(undefined)
    dialog.current?.showModal()
    const controller = new AbortController()
    void v1<{ principal: { id: string; display_name: string } }>('/api/v1/authority/resolve', { signal: controller.signal, method: 'POST', body: JSON.stringify({ object_type:'MATTER', object_id:source.returnId, responsibility:'ACCOUNTABLE_OWNER', materiality:3, decision_type:'matter.create' }) }).then(value => setOwner(value.principal)).catch(() => setError('The accountable owner could not be confirmed.'))
    return () => controller.abort()
  }, [source])
  if (!source) return null
  const close = () => { dialog.current?.close(); onClose() }
  return <dialog ref={dialog} className="branch-library-dialog" aria-labelledby="assign-kri-followup" onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <h2 id="assign-kri-followup">Assign exception follow-up</h2><p>Confirm who is accountable and when management will receive an update.</p>
    <form onSubmit={event => { event.preventDefault(); if (!owner || owner.id!==context?.actor.id || busy) return; setBusy(true); setError(''); void command<{ matter: { id: string } }>('/api/v1/matters', { type:'CONTROL_GAP', priority:3, title, summary:description, organization_scope_id:scope, source_type:'BRANCH_KRI_RETURN', source_id:source.returnId, trigger_id:source.questionId, owner_principal_id:owner.id, due_at:`${due}T17:00:00+01:00`, scope:{}, known_facts:{}, missing_facts:[], contradictions:[] }).then(saved => { const back=new URLSearchParams({screen:'reports',view:'kri',scope,period}); location.assign(`?screen=work&kri_followup=${encodeURIComponent(saved.matter.id)}&kri_return=${encodeURIComponent(back.toString())}`) }).catch(failure => { setError(failure instanceof Error ? failure.message : 'The follow-up could not be saved.'); setBusy(false) }) }}>
      <label className="risk-field">Action title<input required minLength={3} maxLength={200} value={title} onChange={event => setTitle(event.target.value)}/></label>
      <label className="risk-field">Accountable owner<select value={owner?.id || ''} disabled><option value={owner?.id || ''}>{owner?.display_name || 'Resolving authorized owner…'}</option></select></label>
      <label className="risk-field">Due date<input type="date" required min={new Date().toISOString().slice(0,10)} value={due} onChange={event => setDue(event.target.value)}/></label>
      <label className="risk-field">Expected outcome<textarea required minLength={10} maxLength={2500} value={description} onChange={event => setDescription(event.target.value)}/></label>
      <p>Source: {source.label} · accepted return</p>
      {owner && owner.id!==context?.actor.id && <p role="status">{owner.display_name} is currently authorized to assign this follow-up.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="risk-dialog-actions"><button type="button" className="button" disabled={busy} onClick={close}>Cancel</button><button className="button primary" disabled={busy || !owner || owner.id!==context?.actor.id}>Create follow-up</button></div>
    </form>
  </dialog>
}
