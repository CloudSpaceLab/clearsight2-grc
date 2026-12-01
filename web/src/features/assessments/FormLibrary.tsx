import { useEffect, useState } from 'react'
import { Icon } from '../../shared/Icons'
import { useProgramDirectory } from '../programs/programDirectory'
import { AdoptedAssessmentDialog } from '../programs/AdoptedAssessmentDialog'
import { RecordDialog } from '../programs/RecordDialog'
import { assessmentHref } from '../programs/assessmentResponseModel'
import { scoped, v1 } from '../programs/v1Client'
import type { Template, V1Context } from '../programs/v1Client'
import { libraryStarters } from './formLibraryStarters'
import type { StarterKind } from './formLibraryStarters'
import { SimplePreview } from './SimplePreview'
import { reopenSimpleTemplate } from './simpleFormModel'
import type { FormRow, LibraryForm } from './AssessmentWorkspace'
import './formLibrary.css'

type LibraryProps = {
  rows: FormRow[]; loading: boolean; error: string; more: boolean; context: V1Context
  onRetry: () => void; onMore: () => void; onAssignments: () => void; onHistory: () => void
  onEdit: (form: LibraryForm) => void; onInspect: (id: string, revision: number) => void
  onCreate: (name: string, starter?: StarterKind) => void
}

export function simpleLibraryForm(form: LibraryForm) {
  try { return reopenSimpleTemplate(form) } catch { return undefined }
}

export function FormLibrary({ rows, loading, error, more, context, onRetry, onMore, onAssignments, onHistory, onEdit, onInspect, onCreate }: LibraryProps) {
  const [query, setQuery] = useState('')
  const [create, setCreate] = useState<StarterKind | 'blank'>()
  const [preview, setPreview] = useState<LibraryForm>()
  const [assign, setAssign] = useState<{ id: string; version: number; name: string }>()
  const starter = libraryStarters.find(item => item.kind === create)
  const term = query.trim().toLowerCase()
  const matches = rows.filter(({template}) => [template.name, template.purpose].some(text => text?.toLowerCase().includes(term)))
  return <>
    <header className="forms-register-heading">
      <div><div className="forms-kicker">Assessment workspace</div><h1>Forms &amp; assessments</h1>
        <p>Create a form once. Reuse it across programs, branches and third parties.</p></div>
      <div className="forms-register-actions"><button className="button primary" onClick={() => setCreate('blank')}><Icon name="plus"/>New form</button></div>
    </header>
    <div className="forms-library-note"><Icon name="layers"/>Shared form library <span>Templates are available across your authorized organizational scopes.</span></div>
    <section aria-labelledby="form-starters-heading">
      <div className="forms-library-section-head"><h2 id="form-starters-heading">Start with a template</h2><button className="forms-quiet" onClick={onAssignments}>Assigned assessments</button></div>
      <div className="forms-library-starters">{libraryStarters.map(item => <button key={item.kind} className="forms-library-starter" onClick={() => setCreate(item.kind)}>
        <span className="forms-starter-icon"><Icon name={item.icon}/></span><strong>{item.title}</strong><span>{item.description}</span>
        <small>{item.count} {item.kind === 'technical' ? 'checks' : 'questions'}<Icon name="arrow"/></small>
      </button>)}</div>
    </section>
    <section aria-labelledby="your-forms-heading">
      <div className="forms-library-section-head"><h2 id="your-forms-heading">Your forms <span className="forms-library-count">{loading && !rows.length || error && !rows.length ? '—' : `${rows.length}${more ? '+' : ''}`}</span></h2>
        <button className="forms-quiet" onClick={onHistory}>Technical check history</button></div>
      <div className="forms-library-toolbar"><label className="forms-search"><Icon name="search"/><input type="search" aria-label="Find a form" placeholder="Find a form" value={query} onChange={event => setQuery(event.target.value)}/></label>
        {term && <span role="status">{matches.length} matching {matches.length === 1 ? 'form' : 'forms'}{more ? ' on loaded pages' : ''}</span>}</div>
      {error && <p role="alert">{error} <button className="text-link" onClick={onRetry}>Retry</button></p>}
      <div className="forms-library-table" role="region" aria-label="Your forms table" tabIndex={0}><table>
        <thead><tr><th scope="col">Form</th><th scope="col">Contents</th><th scope="col">Status</th><th scope="col" aria-label="Actions"/></tr></thead>
        <tbody>{matches.map(({template, active_version}) => {
          const connected = template.fields.filter(f => f.validation_binding).length
          const active = active_version || (template.status === 'ACTIVE' ? template.version : undefined)
          return <tr key={template.id}>
            <td><button className="forms-library-name" onClick={() => onEdit(template)}><Icon name="form"/><strong>{template.name}</strong></button><small>{template.purpose}</small></td>
            <td>{template.fields.length} {template.fields.length === 1 ? 'question' : 'questions'}<small>{connected} connected {connected === 1 ? 'value' : 'values'}</small></td>
            <td><span className="forms-library-status" data-status={template.status}>{template.status.toLowerCase().replaceAll('_', ' ')}</span></td>
            <td><div className="forms-row-actions"><button className="button" onClick={() => onEdit(template)}>Edit</button>
              <button className="forms-quiet" onClick={() => setPreview(template)}>Preview</button>
              <button className="forms-quiet" disabled={!active} title={active ? `Assign approved revision ${active}` : 'Approve a revision before assigning this form'} onClick={() => active && setAssign({id: template.id, version: active, name: template.name})}>Assign</button>
              {!!active && active !== template.version && <button className="forms-quiet" onClick={() => onInspect(template.id, active)}>Active v{active}</button>}
            </div></td>
          </tr>
        })}</tbody></table></div>
      {loading && <p role="status">Loading forms…</p>}
      {!loading && !error && !matches.length && <p role="status">{term ? 'No forms match your search.' : 'No forms are available for your organization.'}</p>}
      {more && <button className="button" disabled={loading} onClick={onMore}>Load more forms</button>}
    </section>
    {create && <RecordDialog eyebrow="Forms & assessments" title={starter ? 'Use this template' : 'Create a form'} onClose={() => setCreate(undefined)}>
      <p>{create === 'technical' ? 'Create a separate draft. Connect approved data sources in the builder to enable verification.' : starter ? 'Create a separate editable draft from this template.' : 'Start with a title. Add questions and tables directly on the form.'}</p>
      <form onSubmit={event => { event.preventDefault(); const name = String(new FormData(event.currentTarget).get('name') || '').trim(); if (name.length >= 2) onCreate(name, starter?.kind) }}>
        <label className="program-field">Form name<input name="name" autoFocus required minLength={2} maxLength={160} pattern=".*\S.*\S.*" placeholder="e.g. Monthly branch review" defaultValue={starter ? `${starter.name} · copy` : ''}/></label>
        <div className="forms-register-actions"><button className="button" type="button" onClick={() => setCreate(undefined)}>Cancel</button><button className="button primary">Create form</button></div>
      </form>
    </RecordDialog>}
    {preview && <LibraryPreview form={preview} onClose={() => setPreview(undefined)} onInspect={() => onInspect(preview.id, preview.version)}/>}
    {assign && <FormAssignment context={context} pin={assign} onClose={() => setAssign(undefined)}/>}
  </>
}

function LibraryPreview({form, onClose, onInspect}: {form: LibraryForm; onClose: () => void; onInspect: () => void}) {
  const [answers, setAnswers] = useState<Record<string,string>>({})
  const draft = simpleLibraryForm(form)
  return <RecordDialog eyebrow={form.name} title="Respondent preview" onClose={onClose} className="forms-preview-dialog simple-dialog">
    <p>Revision {form.version} · Preview answers stay on this page.</p>
    {draft ? <SimplePreview draft={draft} answer={answers} setAnswer={setAnswers} prefix="form-library" editingTarget={null}/> :
      <ol>{form.fields.map(field => <li key={field.id}><strong>{field.label}</strong><small> · {field.type.replaceAll('_',' ')} · {field.required ? 'Required' : 'Optional'}</small></li>)}</ol>}
    <button className="button" onClick={onInspect}>Inspect revision</button>
  </RecordDialog>
}

function FormAssignment({context, pin, onClose}: {context: V1Context; pin: {id: string; version: number; name: string}; onClose: () => void}) {
  const [program, setProgram] = useState('')
  const [collection, setCollection] = useState<Template[]>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const directory = useProgramDirectory(!program, '', 'ACTIVE')
  useEffect(() => {
    if (!program) return
    let live = true
    void v1<{items: Template[]}>(scoped(`/api/v1/programs/${program}/form-templates?limit=100`, context)).then(result => {
      if (live) setCollection(result.items.filter(t => t.is_current && t.status === 'ACTIVE' && t.id === pin.id && t.version === pin.version))
    }).catch(() => { if (live) setError('Could not load approved Program forms.') })
    return () => { live = false }
  }, [program, context, pin, retry])
  if (program && collection) return <AdoptedAssessmentDialog context={context} programId={program} pinnedForm={pin} templates={collection} onClose={onClose}
    onCreated={async record => { window.location.assign(assessmentHref(program, record.id)) }}/>
  return <RecordDialog title="Assign a form" eyebrow="Forms & assessments" onClose={onClose}>
    <p>{pin.name} · Approved revision {pin.version}</p>
    {program ? error ? <p role="alert">{error} <button onClick={() => {setError(''); setRetry(n => n + 1)}}>Retry</button></p> : <p role="status">Loading assessment setup…</p> :
      directory.page.status === 'ready' ? <>
        <label className="program-field">Program<select value="" onChange={event => setProgram(event.target.value)}><option value="">Choose an active Program</option>
          {directory.page.items.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        {!directory.page.items.length && <p>No active Programs are available for this account.</p>}
        {directory.hasPrevious && <button className="button" onClick={directory.previous}>Previous Programs</button>}
        {directory.page.nextCursor && <button className="button" onClick={directory.next}>More Programs</button>}
      </> : directory.page.status === 'loading' ? <p role="status">Loading Programs…</p> : <p role="alert">Programs could not be loaded. <button onClick={directory.retry}>Retry</button></p>}
  </RecordDialog>
}
