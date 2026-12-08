import { useEffect, useRef, useState } from 'react'
import { publishedBranchDefinitions } from './publishedBranchDefinition'
import { Icon } from '../../shared/Icons'

type Question = {
  id: string; name: string; group: string; type: string; sourceColumn: string
  sourceQuestion: string; unit: string; periodBasis?: string; condition?: { field: string; equals: boolean }
}
type Mapping = {
  source: { file: string; sheet: string }
  groups: { id: string; name: string }[]
  metrics: Question[]
}
const types: Record<string, string> = { boolean: 'Yes / No', count: 'Count', currency: 'NGN amount', decimal: 'Hours' }
type Definition = { id: string; code: string; name: string; version: number; status: string; purpose?:string; sections:{id:string;title:string}[]; fields: { id: string; label: string; type:string; section_id?:string;description?:string;condition?:{field_id:string;values?:string[]} }[]
  score_profile?: { version: string; contributions: { id: string; predicate: { operator: string; values?: string[] } }[] }
}


export function KriQuestionLibrary() {
  const [definition, setDefinition] = useState<Definition>()
  const [selected, setSelected] = useState<Question>()
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (selected) dialog.current?.showModal()
    else { dialog.current?.close(); opener.current?.focus() }
  }, [selected])
  const [mapping,setMapping]=useState<Mapping>()
  const [query,setQuery]=useState('')
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
   const controller=new AbortController()
   void publishedBranchDefinitions<Definition>(controller.signal).then(forms=>{
    if(controller.signal.aborted)return
    const form=forms[0];setDefinition(form)
    if(!form){setFailed(true);return}
    setMapping({source:{file:form.name,sheet:form.purpose || 'Published reporting definition'},groups:form.sections.map(section=>({id:section.id,name:section.title})),metrics:form.fields.map(field=>({id:field.id,name:field.label,group:field.section_id || '',type:field.type==='single_select'||field.type==='yes_no'?'boolean':field.type==='integer'?'count':field.type,sourceColumn:field.description?.split(' · ')[0] || 'Custom',sourceQuestion:field.description || field.label,unit:field.type==='currency'?'NGN':field.type==='decimal'?'hours':field.type==='integer'?'count':'Yes / No',condition:field.condition?{field:field.condition.field_id,equals:field.condition.values?.includes('Yes') ?? false}:undefined}))})
   }).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
   return()=>controller.abort()
  },[])
  if(failed)return <p role="status">No published Branch KRI definition is available. Publish and independently approve a reporting definition in Forms &amp; assessments.</p>
  if(!mapping)return <p role="status">Loading published reporting questions…</p>
  const groupNames = new Map(mapping.groups.map(group => [group.id, group.name]))
  const questions = new Map(mapping.metrics.map(question => [question.id, question]))
  const visible = mapping.metrics.filter(question => [
    question.name, question.sourceColumn, question.sourceQuestion, groupNames.get(question.group), types[question.type], question.type, question.unit,
  ].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())))

  return <div className="rcsa-register branch-library">
    {definition?.code.startsWith('STAGING-') && <p className="rcsa-notice">Synthetic staging definition and demonstration rules only. Operational interpretation and threshold approval remain pending.</p>}
    <div className="branch-return-tools branch-library-tools"><label className="risk-field"><span className="sr-only">Search question, type or source column</span>
      <span className="branch-library-search"><Icon name="search"/><input type="search" placeholder="Search question, type or source column" value={query} onChange={event => setQuery(event.target.value)}/></span>
    </label><span role="status">{visible.length} of {mapping.metrics.length} records</span></div>
    <section className="risk-panel branch-library-panel">
      <div className="branch-library-heading">
      <h2>Reporting definitions</h2>
      <p>Counts, NGN values, hours and Yes/No answers retain different meanings.</p>
      {definition && <p className="branch-library-definition">{definition.name} · Published revision {definition.version} · Demonstration policy {definition.score_profile?.version}</p>}
      </div>
      {visible.length > 0 && <div className="risk-register-rows"><table className="risk-register-table">
        <thead><tr>{['Question / workbook column', 'Type', 'Interpretation', 'Follow-up', 'Action'].map(label =>
          <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{visible.map(question => <tr key={question.id}>
          <td><strong>{question.name}</strong><small>{question.sourceColumn} · {groupNames.get(question.group)}</small></td>
          <td data-label="Type">{types[question.type]}</td>
          <td data-label="Interpretation">{(() => {
            const rule = definition?.score_profile?.contributions.find(item => item.id === question.id)?.predicate
            if (!definition) return 'Approval pending'
            if (!rule) return <span className="branch-library-context">Context only</span>
            const value=rule.values?.join(', ')
            return <>Exception {rule.operator === 'EQUALS' ? 'when' : 'above'}<strong className="branch-library-limit">{question.type==='currency' ? `₦${value}` : value}</strong></>
          })()}</td>
          <td data-label="Follow-up">{question.condition ? 'Only if card printer is faulty' : 'Owner, due date and action for exceptions'}</td>
          <td><button type="button" className="button" onClick={event => { opener.current = event.currentTarget; setSelected(question) }}>Inspect rule</button></td>
        </tr>)}</tbody>
      </table></div>}
    </section>
    <dialog ref={dialog} className="branch-library-dialog" aria-labelledby="branch-rule-title"
      onCancel={event => { event.preventDefault(); setSelected(undefined) }}>
      {selected && <>
        <h2 id="branch-rule-title">{selected.name}</h2>
        <p>{selected.sourceQuestion}</p>
        <p>Workbook column {selected.sourceColumn} · {types[selected.type]}</p>
        {selected.condition && <p>Applies when “{questions.get(selected.condition.field)?.name}” is {selected.condition.equals ? 'Yes' : 'No'}.</p>}
        {selected.periodBasis && <p>Reporting basis {selected.periodBasis}</p>}
        <p>Demonstration policy {definition?.score_profile?.version ?? 'unavailable'} · Operational approval pending.</p>
        <button type="button" className="button" onClick={() => setSelected(undefined)}>Close</button>
      </>}
    </dialog>
  </div>
}
