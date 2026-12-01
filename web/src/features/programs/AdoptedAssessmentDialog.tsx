import { useEffect, useRef, useState } from 'react'
import { RecordDialog } from './RecordDialog'
import { command, scoped, v1, V1Error } from './v1Client'
import type { RequestRecord, Template, V1Context } from './v1Client'

type Option = { adoption_id: string; template_code: string; form_template_id: string; form_template_version: number; name: string; program_version: number; reviewer_name: string; respondents: { id: string; name: string }[]; ready: boolean; blocker?: string }

export function AdoptedAssessmentDialog({ context, programId, templates, assignmentTarget, pinnedForm, onClose, onCreated }: {
  context: V1Context; programId: string; templates: Template[]; assignmentTarget?: string
  pinnedForm?: { id: string; version: number }
  onClose: () => void; onCreated: (record: RequestRecord) => Promise<void>
}) {
  const [options, setOptions] = useState<Option[]>([])
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const assessmentKey = useRef(crypto.randomUUID())
  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    void v1<{ items: Option[] }>(scoped(`/api/v1/programs/${programId}/assessment-setup`, context)).then(result => {
      if (active) {
        const available = (result.items ?? []).filter(option => !pinnedForm ||
          (option.form_template_id === pinnedForm.id && option.form_template_version === pinnedForm.version))
        const ready = available.findIndex(item => item.ready)
        setOptions(available)
        setSelected(ready >= 0 ? String(ready) : available.length ? '0' : '')
      }
    }).catch(e => {
      if (!active) return
      setLoadError(e instanceof V1Error && [403,404].includes(e.status)
        ? 'Assessment setup is unavailable for this Program and account. The Program owner or its designated reviewer can open adopted assessment setup.'
        : e instanceof Error ? e.message : 'Assessment setup could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [context, programId, attempt, pinnedForm])
  const option = selected === '' ? undefined : options[Number(selected)]
  const legacyForm = templates.find(template => selected === `collection:${template.id}`)
  return <RecordDialog title={assignmentTarget ? 'Assign a named respondent' : 'New assessment'} onClose={onClose} closeDisabled={busy}>
    {assignmentTarget && <><p>One independent response per named person and organizational target.</p>
      <label className="program-field">Program and organizational target<input readOnly value={assignmentTarget}/></label></>}
    <form onSubmit={event => {
      event.preventDefault()
      if ((!option?.ready && !legacyForm) || busy || loading) return
      const data = new FormData(event.currentTarget)
      const assessmentName = String(data.get('name') || '').trim()
      const period = { period_start: `${data.get('start')}T00:00:00Z`, period_end: `${data.get('end')}T23:59:59Z`, deadline: `${data.get('due')}T23:59:59Z` }
      if (option?.ready && (period.period_end < period.period_start || period.deadline < period.period_end || Date.parse(period.deadline) <= Date.now())) {
        setError('Choose a valid assessment period and a future response due date on or after the period end.')
        return
      }
      setBusy(true); setError('')
      const request = option?.ready ? command<RequestRecord>(scoped(`/api/v1/programs/${programId}/assessments`, context), {
        assessment_name: assessmentName, adoption_id: option.adoption_id, assessment_key: assessmentKey.current,
        form_template_id: option.form_template_id, form_template_version: option.form_template_version,
        expected_program_version: option.program_version, respondent_principal_id: data.get('respondent'),
        ...period,
      }) : command<RequestRecord>(scoped(`/api/v1/programs/${programId}/form-templates/${legacyForm!.id}/collections`, context), { assessment_name: assessmentName, form_template_version: legacyForm!.version, ...period })
      void request.then(onCreated).catch(e => setError(e instanceof Error ? e.message : 'Assessment creation failed.')).finally(() => setBusy(false))
    }}>
      {loading && <p role="status">Loading approved adoptions and respondent assignments…</p>}
      <label className="program-field">Approved form<select value={selected} required disabled={busy || loading} onChange={event => setSelected(event.target.value)}>
        <option value="">Choose an approved questionnaire</option>{options.map((item, index) => <option key={`${item.adoption_id}:${item.form_template_id}:${item.form_template_version}`} value={index}>{item.name} · v{item.form_template_version}</option>)}
        {templates.map(template => <option key={template.id} value={`collection:${template.id}`}>{template.name} · v{template.version} · Program collection</option>)}
      </select></label>
      {loadError && <p role="alert">{loadError} <button type="button" className="text-link" onClick={() => setAttempt(value => value + 1)}>Retry</button></p>}
      {!loading && !options.length && !templates.length && !loadError && <p role="status">{pinnedForm
        ? 'This Program has no approved assessment setup for the selected form revision.'
        : 'No approved questionnaire is available for this Program. Complete framework adoption or configure an approved Program collection.'}</p>}
      {option && <>
        <label className="program-field">Named respondent<select key={selected} name="respondent" required disabled={busy || !option.ready} defaultValue=""><option value="">Choose a person in an adopted unit</option>{(option.respondents ?? []).map(person => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label>
        <label className="program-field">Independent reviewer<input readOnly value={option.reviewer_name || 'Unavailable'}/></label>
        <p className="program-response-caption">Questionnaire version {option.form_template_version} and the reviewer are set by the framework adoption.</p>
        {option.blocker && <p role="status">{option.blocker}</p>}
      </>}
      <label className="program-field">Assessment name <small>Optional</small><input name="name" maxLength={150} placeholder="Use the approved form name and reporting period" disabled={busy}/></label>
      <label className="program-field">Period start<input name="start" type="date" required disabled={busy}/></label>
      <label className="program-field">Period end<input name="end" type="date" required disabled={busy}/></label>
      <label className="program-field">Response due date<input name="due" type="date" required disabled={busy}/></label>
      {error && <p role="alert">{error}</p>}
      {assignmentTarget && <p className="program-response-caption">The named respondent submits their own response. An independent reviewer records the review.</p>}
      <div className="program-dialog-actions"><button type="button" className="button" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || loading || (!option?.ready && !legacyForm)}>{busy ? 'Saving…' : assignmentTarget ? 'Save assignment' : 'Create assessment'}</button></div>
    </form>
  </RecordDialog>
}
