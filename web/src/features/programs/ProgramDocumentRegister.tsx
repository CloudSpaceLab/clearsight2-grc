import { Icon } from '../../shared/Icons'
import type { ProgramDocument } from './DocumentInspection'
import { reviewStatusTone } from './reviewStatus'
import type { RequestRecord } from './v1Client'

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const formatDate = (value?: string) => value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : undefined

export function ProgramDocumentRegister({ documents, requests, pending, actor, loading, error, filters,
  onSearch, onStatus, onVersions, onClear, onRetry, onInspect, onRequest, documentState, assessmentState }: {
  documents: ProgramDocument[]
  requests: RequestRecord[]
  pending: RequestRecord[]
  actor: { id: string; name: string }
  loading: boolean
  error: string
  filters: { search: string; status: string; versions: string }
  onSearch: (value: string) => void
  onStatus: (value: string) => void
  onVersions: (value: string) => void
  onClear: () => void
  onRetry: () => void
  onInspect: (document: ProgramDocument) => void
  onRequest: (id: string) => void
  documentState: (document: ProgramDocument) => string
  assessmentState: (request: RequestRecord) => string
}) {
  const count = documents.length + pending.length
  const filtered = !!(filters.search || filters.status || filters.versions !== 'current')
  const requestById = new Map(requests.map(request => [request.id, request]))
  return <section className="surface program-v215-document-register" aria-labelledby="program-document-register-title">
    <div className="program-v215-section-heading"><div>
      <h2 id="program-document-register-title">Document register</h2>
      <p>Supporting evidence and document requests for this Program.</p>
    </div><span role="status" className="program-v215-result-count">{loading || error ? '' : `${count} ${count === 1 ? 'record' : 'records'}`}</span></div>
    <div className="program-v215-document-filters" role="search" aria-label="Document filters">
      <label className="program-field"><span>Search documents</span><input type="search" placeholder="Name, assessment or question"
        value={filters.search} onChange={event => onSearch(event.target.value)}/></label>
      <label className="program-field">Evidence versions<select value={filters.versions} onChange={event => onVersions(event.target.value)}>
        <option value="current">Current evidence</option><option value="all">Current and previous evidence</option>
      </select></label>
      <label className="program-field">Review status<select value={filters.status} onChange={event => onStatus(event.target.value)}>
        <option value="">All statuses</option>
        {['Needs review', 'Submitted', 'Reviewed', 'Follow-up required'].map(status => <option key={status}>{status}</option>)}
      </select></label>
      <button className="button" type="button" onClick={onClear}>Clear filters</button>
    </div>
    {error ? <p className="program-v215-message" role="alert">{error} <button type="button" className="text-link" onClick={onRetry}>Try again</button></p>
      : loading ? <p className="program-v215-message" role="status">Loading authorized Program documents…</p>
      : !count ? <p className="program-v215-message" role="status">{filtered ? 'No documents match these filters.' : 'No documents or requests are available in this Program.'}</p>
      : <table className="program-v215-table program-v215-document-table" role="table" aria-label="Program documents and requests">
        <thead role="rowgroup"><tr role="row"><th scope="col">Document / assessment context</th><th scope="col">Submitted by / assigned reviewer</th>
          <th scope="col">Dates</th><th scope="col">Review state</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
        <tbody role="rowgroup">
          {documents.map(document => {
            const state = documentState(document)
            const submitter = document.submitted_by_name || (document.submitted_by === actor.id ? actor.name : 'Submitter name unavailable')
            const assessment = document.form_title || requestById.get(document.request_id)?.title || 'Program document'
            return <tr role="row" key={`${document.submission_id}:${document.field_id}:${document.artifact_id}:${document.response_revision_id ?? ''}`}>
              <th scope="row" role="rowheader">
                <button type="button" className="text-link program-v215-document-title" onClick={() => onInspect(document)}>{document.file_name}</button>
                <small>{assessment}</small><small>{document.field_label}</small>
                <small>{document.current ? 'Current evidence' : 'Previous evidence'}{document.assessment_revision ? ` · Response revision ${document.assessment_revision}` : ''}</small>
              </th>
              <td role="cell" data-label="Submitted by / assigned reviewer">{submitter}<small>Assigned reviewer unavailable</small></td>
              <td role="cell" data-label="Dates">{formatDate(document.submitted_at) || 'Submission time unavailable'}
                <small>{formatDate(document.answer_expires_at) ? `Valid through ${formatDate(document.answer_expires_at)}` : 'No answer expiry recorded'}</small></td>
              <td role="cell" data-label="Review state"><span className={`pill ${reviewStatusTone[state] || ''}`}>{state}</span>
                <small>File status: {document.artifact_status.toLowerCase().replaceAll('_', ' ')}</small></td>
              <td role="cell" className="program-v215-row-action"><button type="button" className="button"
                aria-label={`Inspect submission ${document.file_name}`} onClick={() => onInspect(document)}>Inspect submission</button></td>
            </tr>
          })}
          {pending.map(request => <tr role="row" key={request.id}>
            <th scope="row" role="rowheader"><strong>{request.title}</strong><small>{request.purpose}</small><small>Document request</small></th>
            <td role="cell" data-label="Assigned respondent">{request.recipient?.display_name || 'Assigned respondent unavailable'}</td>
            <td role="cell" data-label="Dates">{formatDate(request.deadline) ? `Due ${formatDate(request.deadline)}` : 'Due date unavailable'}</td>
            <td role="cell" data-label="Review state"><span className="pill">{assessmentState(request)}</span></td>
            <td role="cell" className="program-v215-row-action"><button className="button" type="button"
              aria-label={`Open document request ${request.title}`} onClick={() => onRequest(request.id)}>Open request <Icon name="next"/></button></td>
          </tr>)}
        </tbody>
      </table>}
  </section>
}
