import {useState} from 'react'
import {BranchEvidencePicker,branchEvidenceHref} from './BranchEvidencePicker'
import type {BranchEvidence} from './BranchEvidencePicker'
import { Icon } from '../../shared/Icons'

export type BranchException = { summary?: string; impact?: string; owner?: string; due?: string; action?: string; evidence?: string; occurred_on?: string; context?: string; document?:BranchEvidence }
export type BranchContext = { source?: string; remarks?: string; sources?: Record<string,string>; details?: Record<string, BranchException> }

export function BranchExceptionFields({ id, name, value, disabled, onChange }: {
  id: string; name: string; value: BranchException; disabled: boolean; onChange: (value: BranchException) => void
}) {
  const [picking,setPicking]=useState(false)
  return <fieldset className="branch-exception-fields"><legend>Explain this exception</legend>
    <div className="branch-cycle-grid">{([
      ['summary', 'What happened', 'text'], ['impact', 'Impact on branch operations', 'text'],
      ['owner', 'Accountable action owner', 'text'], ['due', 'Action due', 'date'],
      ['action', 'Required action', 'text'], ['evidence', 'Document / incident reference', 'text'],
      ['occurred_on', 'Occurrence date', 'date'],
    ] as const).map(([key, label, type]) => <label className={`risk-field${key === 'action' ? ' branch-full-field' : ''}`} key={key}>{label}
      {['summary', 'impact', 'action'].includes(key) ? <textarea aria-label={`${name} · ${label}`} name={`${id}-${key}`} value={value[key] ?? ''}
        maxLength={2000} disabled={disabled} required onChange={event => onChange({ ...value, [key]: event.target.value })}/>
        : <input aria-label={`${name} · ${label}`} name={`${id}-${key}`} type={type} value={value[key] ?? ''}
        maxLength={type === 'date' ? undefined : 1000} disabled={disabled}
        required={['summary', 'impact', 'owner', 'due', 'action'].includes(key)}
        onInput={event => { if(type==='date') onChange({...value,[key]:event.currentTarget.value}) }} onChange={event => onChange({ ...value, [key]: event.target.value })}/>}
    </label>)}</div>
    <label className="risk-field">Additional context (where applicable)
      <textarea disabled={disabled} value={value.context ?? ''} maxLength={4000} onChange={event => onChange({...value,context:event.target.value})} aria-label={`${name} · Additional context`} placeholder="Affected assets, number of people, root cause, location, loss record or mitigation"/>
    </label>
    <p className="branch-evidence-action"><button className="button" type="button" disabled={disabled} onClick={()=>setPicking(true)}><Icon name="form"/>Link document evidence</button>
      {value.document && <><a className="button" href={branchEvidenceHref(value.document)} download>{value.document.file_name}</a><span className="badge">Document version linked</span><button className="text-link" type="button" disabled={disabled} onClick={()=>onChange({...value,document:undefined})}>Remove link</button></>}
    </p>
    {picking && <BranchEvidencePicker name={name} onChoose={document=>onChange({...value,document:{source_type:document.source_type,source_id:document.source_id,submission_id:document.submission_id,field_id:document.field_id,artifact_id:document.artifact_id,response_revision_id:document.response_revision_id,file_name:document.file_name,sha256:document.sha256}})} onClose={()=>setPicking(false)}/>}
    <small>Keep personal and sensitive incident details in the restricted source record.</small>
  </fieldset>
}
