import { useEffect, useState } from 'react'
import { Icon } from '../../shared/Icons'
import { v1 } from '../programs/v1Client'

type LinkedResponse = {
  revision: { id: string; revision: number }
  documents: { id: string; file_name: string; size_bytes: number }[]
}

export function RcsaDocuments({ cycleId, responseId, canAttach }: { cycleId: string; responseId?: string; canAttach: boolean }) {
  const [response, setResponse] = useState<LinkedResponse>()
  const [error, setError] = useState(false)
  const path = `/api/v1/rcsa/cycles/${encodeURIComponent(cycleId)}/first-line-response`
  useEffect(() => {
    if (!responseId) return
    const controller = new AbortController()
    void v1<LinkedResponse>(path, { signal: controller.signal }).then(value => {
      if (controller.signal.aborted) return
      if (value.revision.id === responseId && Array.isArray(value.documents)) setResponse(value)
      else setError(true)
    }).catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [path, responseId])

  return <section className="risk-panel rcsa-documents" aria-labelledby="rcsa-documents-heading">
    <header><div><h2 id="rcsa-documents-heading">Documents</h2><p>Linked versions stay fixed when a document is updated.</p></div>
      {canAttach && <a className="button" href="#rcsa-first-line-assessment">Attach document</a>}
    </header>
    {error ? <p role="alert">Linked documents could not be verified.</p> :
      responseId && !response ? <p role="status">Loading linked documents…</p> :
      response?.documents.length ? <ul>{response.documents.map(document => <li key={document.id}>
        <Icon name="form"/>
        <div><strong>{document.file_name}</strong><small>Response revision {response.revision.revision}</small></div>
        <a className="button" href={path + '?' + new URLSearchParams({ revision_id: response.revision.id, artifact_id: document.id })} download aria-label={`Download ${document.file_name}`}>Download</a>
      </li>)}</ul> :
      <div className="rcsa-documents-empty"><Icon name="form"/><strong>No linked documents</strong><p>Evidence appears here after the first-line assessment is submitted.</p></div>}
  </section>
}
