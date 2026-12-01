import { useEffect, useState } from 'react'
import { DocumentInspection } from './DocumentInspection'
import type { ProgramDocument } from './DocumentInspection'
import { RecordDialog } from './RecordDialog'
import { documentStatusLabel, reviewStatusTone } from './reviewStatus'
import { scoped, v1 } from './v1Client'
import type { V1Context } from './v1Client'
import type { AssessmentReviewReceipt } from './AssessmentReview'

export function ProgramLinkedDocuments({ context, programId, revision, refreshKey, reviews, onAttach, onRegister }: {
  context: V1Context | null
  programId: string | null
  revision?: string
  refreshKey: number
  reviews?: AssessmentReviewReceipt[]
  onAttach: () => void
  onRegister?: () => void
}) {
  const [page, setPage] = useState<{ key: string; items?: ProgramDocument[]; more?: boolean }>({ key: '' })
  const [selected, setSelected] = useState<ProgramDocument | null>(null)
  const [attempt, setAttempt] = useState(0)
  const key = context && programId ? JSON.stringify([context.tenant.id, context.legal_entity.id, context.actor.id, programId, revision, refreshKey, attempt]) : ''
  useEffect(() => {
    if (!key || !context || !programId) return
    let active = true
    const query = new URLSearchParams({ program_id: programId, current_only: 'true', limit: '4' })
    void v1<{ items: ProgramDocument[]; next_cursor?: string }>(scoped('/api/v1/forms/documents?' + query, context)).then(result => {
      if (!Array.isArray(result.items) || result.items.length > 4 || result.items.some(doc =>
        !doc?.current || !doc.file_name || !doc.artifact_id || !doc.submission_id || !doc.field_id)) {
        throw Error('Invalid linked documents')
      }
      if (active) setPage({ key, items: result.items, more: !!result.next_cursor })
    }).catch(() => { if (active) setPage({ key }) })
    return () => { active = false }
  }, [key])
  const current = page.key === key ? page : undefined

  return <section className="surface program-v215-linked" aria-labelledby="program-linked-documents-heading">
    <div className="program-v215-section-heading"><div><h2 id="program-linked-documents-heading">Documents</h2>
      <p>Current linked files open at their recorded submission and artifact.</p></div>
      <button type="button" className="button" disabled={!key} onClick={onAttach}>Attach document</button>
    </div>
    {current?.items?.length ? <table className="program-v215-table" role="table" aria-label="Linked documents">
      <thead role="rowgroup"><tr role="row"><th scope="col">Document</th><th scope="col">Linked version</th>
        <th scope="col">Review</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
      <tbody role="rowgroup">{current.items.map(doc => {
        const review = documentStatusLabel(doc, reviews ?? [])
        return <tr role="row" key={`${doc.submission_id}:${doc.field_id}:${doc.artifact_id}`}>
          <th scope="row" role="rowheader"><strong>{doc.file_name}</strong><small>{doc.field_label}</small></th>
          <td role="cell" data-label="Linked version">{doc.assessment_revision
            ? `Response revision ${doc.assessment_revision}` : 'Revision unavailable'}<small>Current evidence</small></td>
          <td role="cell" data-label="Review"><span className={`pill ${reviewStatusTone[review] || ''}`}>{review}</span></td>
          <td role="cell" className="program-v215-row-action"><button className="button" type="button"
            aria-label={`Open linked document ${doc.file_name}`} onClick={() => setSelected(doc)}>Open</button></td>
        </tr>
      })}</tbody>
    </table> : <p className="program-v215-message" role="status">{!key ? 'Linked documents unavailable.'
      : !current ? 'Loading linked documents…' : current.items ? 'No current linked documents.'
      : <>Linked documents could not be loaded. <button type="button" className="text-link" onClick={() => setAttempt(n => n + 1)}>Retry</button></>}</p>}
    {!!key && onRegister && <div className="program-v215-note"><button type="button" className="text-link" onClick={onRegister}>
      {current?.more ? 'View all linked documents' : 'Open document register'}
    </button></div>}
    {selected && context && programId && current?.items?.includes(selected) && <RecordDialog title={selected.file_name} onClose={() => setSelected(null)}>
      <DocumentInspection document={selected} context={context} programId={programId}/>
    </RecordDialog>}
  </section>
}
