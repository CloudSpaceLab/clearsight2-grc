import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../shared/Icons'
import { useWorkspaceTabs } from '../../shared/useWorkspaceTabs'
import { useV1Session } from '../programs/V1Session'
import { v1 } from '../programs/v1Client'
import { SimpleFormAuthoring } from './SimpleFormAuthoring'
import { FormAuthoring } from './FormAuthoring'
import { FormsAssignments } from './FormsAssignments'
import { ExternalResponses } from './ExternalResponses'
import { CheckHistory, QuestionSourceCheck } from './QuestionSourceCheck'
import { FormLibrary, simpleLibraryForm } from './FormLibrary'
import { newLibraryDraft, newTechnicalDraft } from './formLibraryStarters'
import type { StarterKind } from './formLibraryStarters'
import type { SimpleDraft } from './simpleFormModel'
import type { Field } from '../programs/v1Client'
import './assessment.css'
import './formsRegister.css'

const views = ['Form library', 'Integration assessments', 'Published assignments', 'Check history', 'Seed question library', 'External assessments'] as const
type View = typeof views[number] | 'Form catalogue'
const destinations = ['library','integration','assignments','runs','questions','external'] as const
function routeView(): View {
  const slug = new URLSearchParams(location.hash.split('?')[1]).get('tab')
  return views[destinations.findIndex(item => item === slug)] ?? (pinnedForm() ? 'Seed question library' : 'Form library')
}
type Family = 'Human' | 'Integration' | 'Hybrid'

type LibraryField = Field & { validation_binding?: { binding_id: string; binding_version: number }; record_target?: object }
export type LibraryForm = {
  id: string; tenant_id: string; legal_entity_id: string; name: string; purpose?: string; status: string; version: number
  starter_catalog_code?: string; tags?: string[]; fields: LibraryField[]; sections?: { id: string; title: string; help?: string }[]
  presentation?: unknown; scoring_mode?: string; score_profile?: unknown
}
export type FormRow = { template: LibraryForm; active_version?: number }
type FormPage = { items: FormRow[]; next_cursor?: string }
type FormPin = { id: string; version: number; group?: string }

function familyOf(form: LibraryForm): Family {
  if (form.fields.some(field => field.validation_binding || field.record_target)) {
    return form.tags?.some(tag => tag.toLowerCase() === 'integration') ? 'Integration' : 'Hybrid'
  }
  return 'Human'
}

function pinnedForm(): FormPin | undefined {
  const params = new URLSearchParams(location.search)
  const id = params.get('form'), version = Number(params.get('version'))
  if (id && Number.isSafeInteger(version) && version > 0) return { id, version, group: params.get('group') || undefined }
}

export function AssessmentWorkspace({ onAuthoringDirty }: { onAuthoringDirty: (dirty: boolean) => void }) {
  const { context } = useV1Session()
  const [reviewPin] = useState(() => new URLSearchParams(location.search).get('return_to_work') === 'review' ? pinnedForm() : undefined)
  useEffect(() => {
    const previous = document.title
    document.title = 'ClearSight 2 — Forms & assessments'
    return () => { document.title = previous }
  }, [])
  const scope = JSON.stringify([context?.tenant.id, context?.legal_entity.id, context?.actor.id])
  if (reviewPin) return <QueuedFormReview key={scope} pin={reviewPin} onDirty={onAuthoringDirty}/>
  return <FormsWorkspace key={scope} onDirty={onAuthoringDirty}/>
}

function QueuedFormReview({ pin, onDirty }: { pin: FormPin; onDirty: (dirty: boolean) => void }) {
  const { context } = useV1Session()
  const [result, setResult] = useState<{ form?: LibraryForm; error?: string }>()
  const { id, version } = pin
  useEffect(() => {
    if (!context) return
    let live = true
    void v1<LibraryForm>(`/api/v1/forms/templates/${encodeURIComponent(id)}/revisions/${version}`).then(form => {
      if (form.id !== id || form.version !== version || form.tenant_id !== context.tenant.id ||
          form.legal_entity_id !== context.legal_entity.id || !Array.isArray(form.fields)) throw Error('Form revision unavailable')
      if (live) setResult({ form })
    }).catch(() => {
      if (live) setResult({ error: 'This form revision is unavailable to your account.' })
    })
    return () => { live = false }
  }, [context, id, version])
  const draft = useMemo(() => result?.form ? simpleLibraryForm(result.form) : undefined, [result])
  const back = () => location.assign('?screen=work&work_lane=review')
  if (draft) return <SimpleFormAuthoring initialDraft={draft} reviewOnly backLabel="Awaiting my review" onBack={back} onDirty={onDirty}/>
  if (result?.form) return <FormAuthoring initialForm={pin} backLabel="Awaiting my review" onBack={back} onDirty={onDirty}/>
  return <section className="forms-register-heading">
    <div><h1>Form approval</h1>{result?.error ? <p role="alert">{result.error}</p> : <p role="status">Loading form revision…</p>}</div>
    <button className="button" onClick={back}>Back to Awaiting my review</button>
  </section>
}

function FormsWorkspace({ onDirty }: { onDirty: (dirty: boolean) => void }) {
  const { context } = useV1Session()
  const [builderPin, setBuilderPin] = useState<FormPin>()
  const [simpleInitial, setSimpleInitial] = useState<SimpleDraft>()
  const [authoring, setAuthoring] = useState<'standard' | 'technical'>()
  const [pin, setPin] = useState(pinnedForm)
  const [view, selectView] = useState<View>(routeView)
  const [historyMode, setHistoryMode] = useState(location.hash.includes('&history=all'))
  useEffect(() => {
    const sync = () => { selectView(routeView()); setPin(pinnedForm()); setHistoryMode(location.hash.includes('&history=all')) }
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  function setView(next: View, history = false, nextPin?: FormPin) {
    const i = views.findIndex(v => v === next)
    const url = new URL(location.href)
    for (const key of ['form', 'version', 'group']) url.searchParams.delete(key)
    if (next === 'Seed question library' && nextPin) {
      url.searchParams.set('form', nextPin.id)
      url.searchParams.set('version', String(nextPin.version))
      if (nextPin.group) url.searchParams.set('group', nextPin.group)
    }
    url.hash = next === 'Form library' ? '/forms' : '/forms?tab=' + destinations[i] + (history ? '&history=all' : '')
    if (url.href !== location.href) window.history.pushState(null, '', url)
    selectView(next)
    setHistoryMode(history)
  }
  const [query, setQuery] = useState('')
  const [family, setFamily] = useState<Family | 'All forms'>('All forms')
  const [questionQuery, setQuestionQuery] = useState('')
  const [page, setPage] = useState<{ rows: FormRow[]; next?: string }>({ rows: [] })
  const [cursor, setCursor] = useState('')
  const [loading, setLoading] = useState(false)
  const [reload, setReload] = useState(0)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<{ key: string; form?: LibraryForm; error?: string }>()
  const tabs = useWorkspaceTabs(views, view, setView)
  const key = pin && `${pin.id}:${pin.version}:${pin.group || ''}`

  useEffect(() => {
    if (!context) return
    let active = true
    setLoading(true)
    setError('')
    const params = new URLSearchParams({ limit: '50', sort: 'UPDATED_DESC' })
    if (cursor) params.set('cursor', cursor)
    void v1<FormPage>(`/api/v1/forms/templates?${params}`).then(result => {
      if (!Array.isArray(result.items)) throw Error('The form register could not be read.')
      if (active) setPage(current => {
        const items = result.items.filter(({ template }) => template?.tenant_id === context.tenant.id &&
          template.legal_entity_id === context.legal_entity.id && Array.isArray(template.fields))
        const byId = new Map((cursor ? current.rows : []).map(row => [row.template.id, row]))
        for (const row of items) byId.set(row.template.id, row)
        return { rows: Array.from(byId.values()), next: result.next_cursor }
      })
    }).catch(() => { if (active) setError('The form register could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [context, cursor, reload])

  useEffect(() => {
    if (!context || !pin || !key) return
    let active = true
    void v1<LibraryForm>(`/api/v1/forms/templates/${encodeURIComponent(pin.id)}/revisions/${pin.version}`).then(form => {
      if (form.id !== pin.id || form.version !== pin.version || form.tenant_id !== context.tenant.id ||
          form.legal_entity_id !== context.legal_entity.id || !Array.isArray(form.fields) ||
          (pin.group && !form.sections?.some(section => section.id === pin.group))) throw Error('The requested questionnaire revision or section is unavailable.')
      if (active) setDetail({ key, form })
    }).catch(() => { if (active) setDetail({ key, error: 'This questionnaire revision or section is unavailable to your account.' }) })
    return () => { active = false }
  }, [context, pin, key])

  function inspect(next: FormPin) {
    if (next.id !== pin?.id || next.version !== pin.version || next.group !== pin.group) setDetail(undefined)
    setPin(next)
    setQuestionQuery('')
    setView('Seed question library', false, next)
  }

  const selected = pin && detail?.key === key ? detail : undefined
  const form = selected?.form
  const rows = page.rows.filter(({ template }) =>
    (view !== 'Integration assessments' || familyOf(template) !== 'Human') &&
    (view !== 'Form catalogue' || family === 'All forms' || familyOf(template) === family) &&
    template.name.toLowerCase().includes(query.trim().toLowerCase()))
  const fields = form?.fields.filter(field => (!pin?.group || field.section_id === pin.group) &&
    field.label.toLowerCase().includes(questionQuery.trim().toLowerCase())) || []

  function leaveEditor() {
    setAuthoring(undefined)
    setBuilderPin(undefined)
    setSimpleInitial(undefined)
    setCursor('')
    setReload(value => value + 1)
  }

  function exportSchema(exact: LibraryForm) {
    const schema = { form_id: exact.id, revision: exact.version, name: exact.name, presentation: exact.presentation,
      scoring_mode: exact.scoring_mode, score_profile: exact.score_profile, sections: exact.sections, fields: exact.fields }
    const url = URL.createObjectURL(new Blob([JSON.stringify(schema, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `questionnaire-revision-${exact.version}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function createDraft(name: string, kind?: StarterKind) {
    setSimpleInitial(kind === 'technical' ? newTechnicalDraft(name) : newLibraryDraft(name, kind))
    setAuthoring('standard')
  }

  function editForm(template: LibraryForm) {
    const draft = simpleLibraryForm(template)
    if (draft) {
      setSimpleInitial(draft)
      setAuthoring('standard')
    } else {
      setBuilderPin({ id: template.id, version: template.version })
      setAuthoring('technical')
    }
  }

  if (authoring === 'standard') return <SimpleFormAuthoring initialDraft={simpleInitial} onDirty={onDirty} onBack={leaveEditor}/>
  if (authoring === 'technical') return <FormAuthoring initialForm={builderPin} onDirty={onDirty} onBack={leaveEditor}/>
  if (view === 'Form library') return <div className="forms-register forms-library">
    {context ? <FormLibrary rows={page.rows} context={context} more={!!page.next} loading={loading} error={error}
      onMore={() => {if (page.next) setCursor(page.next)}} onRetry={() => setReload(n => n + 1)}
      onAssignments={() => setView('Published assignments')} onHistory={() => setView('Check history')}
      onInspect={(id, version) => inspect({id, version})} onEdit={editForm} onCreate={createDraft}/> :
      <><header className="forms-register-heading"><div><div className="forms-kicker">Assessment workspace</div><h1>Forms &amp; assessments</h1></div></header>
        <p role="status">Sign in to view forms and assessments available to your organization.</p></>}
  </div>

  return <div className="forms-register">
    <header className="forms-register-heading">
      {view === 'Published assignments' ? <><div><div className="forms-kicker">Forms</div><h1>{historyMode ? 'All response history' : 'Named form assignments'}</h1><p>Each person, program target and response cycle has an independent history.</p></div><div className="forms-register-actions"><button className="button" onClick={() => setView('Form library')}>Form library</button><button className="button" onClick={() => setView('Published assignments', !historyMode)}>{historyMode ? 'Named form assignments' : 'All response history'}</button></div></> : <><div><div className="forms-kicker">Assessment studio</div><h1>Forms &amp; Assessments</h1><p>Design questionnaires, banking grids and source-backed technical assessments.</p></div>
      <div className="forms-register-actions">

        <button type="button" className="button primary" disabled={!context} onClick={() => setAuthoring('standard')}><Icon name="plus"/> Create form</button>
      </div></>}
    </header>
    <nav className="work-mode-tabs" role="tablist" aria-label="Forms and assessments views" onKeyDown={tabs.onKeyDown}>
      {views.map((item, index) => <button type="button" key={item} role="tab" id={`forms-tab-${index}`} aria-controls={`forms-panel-${index}`}
        aria-selected={view === item} tabIndex={view === item ? 0 : -1} ref={tabs.refAt(index)} className={`mode-tab${view === item ? ' selected' : ''}`}
        onClick={() => { setView(item); setQuery('') }}>{item}</button>)}
    </nav>
    {!context ? <p role="status">Sign in to view forms and assessments available to your organization.</p> :
      <div role="tabpanel" id={`forms-panel-${views.findIndex(item => item === view)}`} aria-labelledby={`forms-tab-${views.findIndex(item => item === view)}`}>
        {(view === 'Integration assessments' || view === 'Form catalogue') && <section className="forms-catalogue" aria-label="Questionnaire register">
          <div className="forms-banner surface"><span className="forms-source-icon"><Icon name="layers"/></span><div>
            <div className="forms-kicker">One engine. Three starting points.</div>
            <h2>Human input. Live-source fields. Or both.</h2>
            <p>Choose how answers are collected. Use framework starter questions or assign an approved revision through Programs.</p>
          </div></div>
          <dl className="forms-metrics">
            {([
              ['Reusable forms', loading || error ? '—' : `${page.rows.length}${page.next ? '+' : ''}`, 'Authorized revisions in the register', 'form'],
              ['Field types', loading || error ? '—' : new Set(page.rows.flatMap(row => row.template.fields.map(field => field.type))).size, 'Types in loaded questionnaires', 'layers'],
              ['Technical check recipes', loading || error ? '—' : page.rows.reduce((count, row) => count + row.template.fields.filter(field => field.validation_binding).length, 0), 'Source checks in loaded revisions', 'refresh'],
              ['Assignments', 'Open register', 'Pinned to a Program and form revision', 'grid'],
            ] as const).map(([label, value, help, icon]) => <div className="surface forms-metric" key={label}>
              <dt>{label}<Icon name={icon}/></dt><dd>{label === 'Assignments' ? <button type="button" className="text-link" onClick={() => setView('Published assignments')}>{value}</button> : value}</dd><dd>{help}</dd>
            </div>)}
          </dl>
          <div className="forms-register-filters forms-catalogue-tools">
            <label className="forms-search"><Icon name="search"/><input type="search" aria-label="Search forms" placeholder="Search forms" value={query} onChange={event => setQuery(event.target.value)}/></label>
            {view === 'Form catalogue' && <label>Form family<select value={family} onChange={event => setFamily(event.target.value as Family | 'All forms')}>
              {['All forms','Human','Integration','Hybrid'].map(item => <option key={item}>{item}</option>)}
            </select></label>}
          </div>
          {error && <p role="alert">{error} <button type="button" className="text-link" onClick={() => setReload(value => value + 1)}>Retry</button></p>}
          {loading && <p role="status">Loading questionnaires…</p>}
          {!loading && !error && !rows.length && <p role="status">No questionnaires match these filters in the loaded results.</p>}
          <div className="forms-cards">{rows.map(({ template, active_version }) => {
            const formFamily = familyOf(template)
            return <article className="surface forms-card" key={template.id}>
              <div className="forms-card-top"><span className="forms-source-icon"><Icon name={formFamily === 'Integration' ? 'refresh' : formFamily === 'Hybrid' ? 'layers' : 'form'}/></span>
                <span className={`forms-family forms-family-${formFamily.toLowerCase()}`}>{formFamily}</span></div>
              <div className="forms-card-body">
                <div className="forms-card-identity">{template.starter_catalog_code ? 'Framework starter' : 'Custom instrument'}</div>
                <h2>{template.name}</h2>{template.purpose && <p>{template.purpose}</p>}
                <div className="forms-card-meta"><span>{template.fields.length} fields</span>
                  <span>{template.fields.filter(field => field.validation_binding).length} technical checks</span>
                  <span>v{template.version} · {template.status.replaceAll('_', ' ')}</span></div>
              </div>
              <div className="forms-card-foot">
                <button className="button primary" type="button" onClick={() => {
                  editForm(template)
                }}>Open builder</button>
                <button className="button" type="button" onClick={() => inspect({ id: template.id, version: template.version })}>Preview</button>
                <a className="button forms-attach" href="?screen=programs" title="Open Programs to assign an approved assessment">Attach</a>
                {!!active_version && active_version !== template.version && <button className="button" type="button"
                  onClick={() => inspect({ id: template.id, version: active_version })}>Preview active v{active_version}</button>}
              </div>
            </article>
          })}</div>
          {page.next && <button type="button" className="button" disabled={loading} onClick={() => setCursor(page.next!)}>Load more questionnaires</button>}
        </section>}
        {view === 'Check history' && <CheckHistory onInspect={(id, version) => inspect({id, version})}/>}
        {view === 'Published assignments' && <FormsAssignments key={String(historyMode)} context={context} historyMode={historyMode}/>}
        {view === 'External assessments' && <ExternalResponses context={context}/>}
        {view === 'Seed question library' && <section className="surface forms-register-panel" aria-label="Question library">
          <h2>{form?.name || 'Seed question library'}</h2>
          {(!pin || !form) && <label>Questionnaire revision<select value="" onChange={event => {
            const row = page.rows.find(item => item.template.id === event.target.value)
            if (row) inspect({ id: row.template.id, version: row.template.version })
          }}><option value="">Choose a questionnaire</option>{page.rows.map(({ template }) => <option key={template.id} value={template.id}>{template.name} · Revision {template.version}</option>)}</select></label>}
          {pin && !selected && <p role="status">Loading exact revision…</p>}
          {selected?.error && <p role="alert">{selected.error}</p>}
          {form && <><div className="forms-register-actions">
            <p>Revision {form.version} · {form.status.replaceAll('_', ' ')} · {familyOf(form)}</p>
            <button className="button" type="button" onClick={() => exportSchema(form)}>Export schema</button>
          </div>
            <div className="forms-register-filters">
              <label>Search questions<input value={questionQuery} type="search" onChange={event => setQuestionQuery(event.target.value)}/></label>
              <label>Section<select value={pin?.group || ''} onChange={event => {
                const nextPin = { id: form.id, version: form.version, group: event.target.value || undefined }
                setPin(nextPin)
                setView('Seed question library', false, nextPin)
              }}>
                <option value="">All sections</option>{form.sections?.map(section => <option key={section.id} value={section.id}>{section.title}</option>)}
              </select></label>
              <form onSubmit={event => {
                event.preventDefault()
                const revision = Number(new FormData(event.currentTarget).get('revision'))
                if (Number.isSafeInteger(revision) && revision > 0) inspect({ id: form.id, version: revision })
              }}><label>Revision number<input key={form.version} name="revision" type="number" min="1" step="1" defaultValue={form.version} required/></label>
                <button type="submit" className="button">Open revision</button>
              </form>
            </div>
            {!fields.length && <p>No questions match this selection.</p>}
            <ul className="forms-register-list">{fields.map(field => <li key={`${form.id}:${form.version}:${field.id}`}><div>
              <small>{form.sections?.find(section => section.id === field.section_id)?.title || 'Questions'}</small>
              <h3>{field.label}</h3>
              {field.description && <p>{field.description}</p>}
              <small>{field.required ? 'Required' : 'Optional'} · {field.type.replaceAll('_', ' ')}{field.answer_validity_days ? ` · Expires after ${field.answer_validity_days} days` : ''}</small>
              {!!field.options?.length && <p>{field.options.join(' · ')}</p>}
              {field.validation_binding && <QuestionSourceCheck formId={form.id} revision={form.version} questionId={field.id}/>}
            </div></li>)}</ul>
          </>}
        </section>}
      </div>}
  </div>
}
