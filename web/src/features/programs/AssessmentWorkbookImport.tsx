import { useState } from 'react'
import { RecordDialog } from './RecordDialog'
import { v1 } from './v1Client'
import type { AssessmentDraft } from './assessmentResponseModel'

type Mapping = { sheet: string; cell: string; question: string; value: string; issue?: string; field_id?: string; label?: string }
type Preview = { fingerprint: string; request_version: number; draft_version: number; rows: Mapping[] }

export function AssessmentWorkbookImport({ url, draftVersion, requestVersion, onApplied, onClose }: {
  url: string
  draftVersion: number
  requestVersion: number
  onApplied: (draft: AssessmentDraft) => void
  onClose: () => void
}) {
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState<Preview>()
  const [selected, setSelected] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const changed = preview && (preview.draft_version !== draftVersion || preview.request_version !== requestVersion)

  async function run(action: 'preview' | 'apply') {
    if (!file || busy || (action === 'apply' && (!preview || changed || !selected.length))) return
    setBusy(true)
    setError('')
    const body = new FormData()
    body.set('workbook', file)
    try {
      if (action === 'apply' && preview) {
        body.set('confirm', JSON.stringify({ fingerprint: preview.fingerprint, request_version: preview.request_version,
          draft_version: preview.draft_version, rows: selected }))
        const draft = await v1<AssessmentDraft>(url, { method: 'POST', body })
        onApplied(draft)
      } else {
        setSelected([])
        setPreview(undefined)
        setPreview(await v1<Preview>(url, { method: 'POST', body }))
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read the workbook.')
    } finally {
      setBusy(false)
    }
  }

  return <RecordDialog title="Import Excel responses" onClose={onClose} closeDisabled={busy} className="program-v215-evaluation-dialog">
    <p>Use Question and Answer as the first two column headers. Enter exact question labels or IDs and paste values for formulas. Enter dates as text in YYYY-MM-DD format.</p>
    <label className="program-field">Excel workbook
      <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy}
        onChange={event => { setFile(event.target.files?.[0]); setPreview(undefined); setSelected([]); setError('') }}/>
    </label>
    <button type="button" className="button" disabled={!file || busy} onClick={() => void run('preview')}>Review mappings</button>
    {error && <p role="alert">{error}</p>}
    {changed && <p role="alert">The saved draft or assessment changed. Reload the assessment before importing.</p>}
    {preview && <>
      <h3>Mapping review</h3>
      <p>Select the cells to apply. Other answers will stay as saved.</p>
      <ul className="workbook-mapping-list">{preview.rows.map((row, index) => {
        const checked = selected.includes(index)
        const conflict = !checked && selected.some(item => preview.rows[item]?.field_id === row.field_id)
        return <li key={index}>
          <label>
            <input type="checkbox" disabled={busy || !row.field_id || !!row.issue || !!changed || conflict} checked={checked}
              onChange={event => setSelected(previous => event.target.checked ? [...previous, index] : previous.filter(item => item !== index))}/>
            <span><strong>{row.sheet} · {row.cell}</strong><br/>{row.label || row.question}<br/>{row.value || 'Blank'}</span>
          </label>
          {(row.issue || conflict) && <p>{row.issue || 'Another cell is selected for this question.'}</p>}
        </li>
      })}</ul>
      <button type="button" className="button primary" disabled={!selected.length || busy || !!changed}
        onClick={() => void run('apply')}>Apply selected answers</button>
    </>}
  </RecordDialog>
}
