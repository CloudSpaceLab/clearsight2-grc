import { useEffect, useState } from 'react'
import { command, v1 } from '../programs/v1Client'

type Result = { state: string; binding_name?: string; binding_id?: string; binding_version?: number; receipt?: {
  observed_at: string; operation: string; completeness: string; count: number
} }
type Run = { time: string; result?: Result; error?: string }
type SavedRun = { id: string; form_id: string; form_name: string; revision: number; field: string; label: string; time: string; result: Result }

export function CheckHistory({ onInspect }: { onInspect: (id: string, version: number) => void }) {
  const [rows, setRows] = useState<SavedRun[]>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  useEffect(() => {
    let active = true
    setError(false)
    void v1<{ items: SavedRun[] }>('/api/v1/forms/question-runs').then(page => {
      if (active) setRows(page.items)
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [attempt])
  const visible = rows?.filter(row => [row.form_name,row.label,row.result.binding_name,row.result.state].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="surface forms-register-panel"><h2>Technical check history</h2>
    <label>Find a check<input type="search" value={query} onChange={event => setQuery(event.target.value)}/></label>
    {error ? <p role="alert">Check history could not be loaded. <button className="text-link" onClick={() => setAttempt(attempt + 1)}>Retry</button></p>
      : !rows ? <p role="status">Loading saved checks…</p> : !visible?.length ? <p>{rows.length ? 'No matching checks.' : 'No checks recorded for your account in this scope.'}</p> : null}
    <ul className="forms-register-list">{visible?.map(row => <li key={row.id}><details><summary>{row.label} · {states[row.result.state] || row.result.state}</summary>
      <p>{new Date(row.time).toLocaleString()} · {row.form_name} · Revision {row.revision}</p>
      <p>Rule · Match the submitted answer against the approved source</p>
      <p>Source · {row.result.binding_name || row.result.binding_id} · Binding revision {row.result.binding_version}</p>
      {row.result.receipt && <p>{row.result.receipt.operation} · {row.result.receipt.completeness} · {row.result.receipt.count} matches</p>}
      <button className="button" onClick={() => onInspect(row.form_id, row.revision)}>Inspect form revision</button>
    </details></li>)}</ul>
  </section>
}

const states: Record<string, string> = {
  CURRENT: 'Matched approved source',
  NOT_FOUND: 'No match',
  STALE: 'Source is stale',
  PARTIAL: 'Source is incomplete',
  INVALID: 'Invalid result',
  AMBIGUOUS: 'Multiple matches',
  SCHEMA_DRIFT: 'Source format changed',
  UNAVAILABLE: 'Source unavailable',
}

export function QuestionSourceCheck({ formId, revision, questionId }: { formId: string; revision: number; questionId: string }) {
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [runs, setRuns] = useState<Run[]>([])
  return <details className="forms-source-check">
    <summary>Test approved source</summary>
    <form onSubmit={event => {
      event.preventDefault()
      if (busy || !answer.trim()) return
      setBusy(true)
      const time = new Date().toISOString()
      const url = `/api/v1/forms/templates/${encodeURIComponent(formId)}/revisions/${revision}/questions/${encodeURIComponent(questionId)}/source-check`
      void command<Result>(url, { answer }).then(result => setRuns(previous => [{ time, result }, ...previous].slice(0, 10)))
        .catch(cause => setRuns(previous => [{ time, error: cause instanceof Error ? cause.message : 'Check unavailable.' }, ...previous].slice(0, 10)))
        .finally(() => setBusy(false))
    }}>
      <label>Test answer<input value={answer} maxLength={400} required disabled={busy} onChange={event => setAnswer(event.target.value)}/></label>
      <button type="submit" className="button" disabled={busy || !answer.trim()}>{busy ? 'Checking…' : 'Run check'}</button>
    </form>
    {!!runs.length && <div aria-live="polite"><h4>Checks run in this session</h4>
      <ul>{runs.map(run => <li key={run.time}>
        <time dateTime={run.result?.receipt?.observed_at || run.time}>{new Date(run.result?.receipt?.observed_at || run.time).toLocaleString()}</time>
        {' · '}{run.error || states[run.result?.state || ''] || 'Result unavailable'}
        {run.result?.binding_version && <> · {run.result.binding_name || 'Approved source'} revision {run.result.binding_version}</>}
        {run.result?.receipt && <> · {run.result.receipt.completeness} · {run.result.receipt.count} matches</>}
      </li>)}</ul></div>}
  </details>
}
