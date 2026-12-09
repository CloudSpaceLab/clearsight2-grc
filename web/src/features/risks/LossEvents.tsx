import { useEffect, useState } from 'react'
import { v1, V1Error } from '../programs/v1Client'

type LossMember = {
  member_id: string
  target_type: string
  target_title?: string
  accessible: boolean
}

type MemberPage = {
  source_id: string
  metric_id: string
  definition_revision: string
  count: number
  items: LossMember[]
  next_cursor?: string
}

const eventMetric = 'operational_loss_events'

export function LossEvents({ scopeId, path, snapshotId, revision, days }: {
  scopeId: string; path: string; snapshotId: string; revision: string; days: number
}) {
  const [page, setPage] = useState<MemberPage>()
  const [cursors, setCursors] = useState([''])
  const [error, setError] = useState('')
  const cursor = cursors.at(-1) ?? ''

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ organization_scope_id: scopeId, source_id: snapshotId, definition_revision: revision, limit: '25' })
    if (cursor) params.set('cursor', cursor)
    void v1<MemberPage>(`/api/v1/metrics/losses/${eventMetric}/members?${params}`, { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return
      if (result.source_id !== snapshotId || result.definition_revision !== revision || result.metric_id !== eventMetric) {
        setError('The event list does not match the selected loss summary.')
        return
      }
      setPage(result)
    }, failure => {
      if (controller.signal.aborted) return
      setError(failure instanceof V1Error && failure.status === 404
        ? 'This loss snapshot is no longer available. Return to Overview to open an updated snapshot.'
        : 'The event list could not be opened for this scope.')
    })
    return () => controller.abort()
  }, [scopeId, snapshotId, revision, cursor])

  function move(next: string[]) {
    setError('')
    setPage(undefined)
    setCursors(next)
  }

  return <>
    <div className="risk-loss-subnav" aria-label="Loss register views">
      <span aria-current="page">Loss register</span>
      <span aria-disabled="true">Loss insights</span>
      <span aria-disabled="true">Import worksheet</span>
    </div>
    <section className="risk-panel risk-event-context" aria-label="Loss register filters">
      <dl>
        <div><dt>Location</dt><dd>{path}</dd></div>
        <div><dt>Date basis</dt><dd>Occurrence date</dd></div>
        <div><dt>Loss period</dt><dd>Last {days} days</dd></div>
      </dl>
    </section>
    <section className="risk-panel" aria-labelledby="loss-events-title">
      <header className="risk-panel-heading">
        <div><h2 id="loss-events-title">Loss events</h2><p>Ledger events counted in the selected Overview snapshot.</p></div>
        {page && <strong>{page.count} {page.count === 1 ? 'event' : 'events'}</strong>}
      </header>
      {error ? <p role="alert">{error}</p> : !page ? <p role="status">Loading loss events…</p>
        : !page.items?.length ? <p>No loss events were recorded in this scope and period.</p>
        : <table className="risk-loss-event-table">
          <thead><tr><th scope="col">Event / reference</th><th scope="col">Inclusion</th></tr></thead>
          <tbody>{page.items.map(item => <tr key={item.member_id}>
            <td>{item.accessible && item.target_type === 'LOSS' ? item.target_title || 'Untitled loss event' : 'Restricted loss event'}</td>
            <td>Occurred in period</td>
          </tr>)}</tbody>
        </table>}
      <div className="risk-actions">
        {cursors.length > 1 && <button className="button" onClick={() => move(cursors.slice(0, -1))}>Previous</button>}
        {page?.next_cursor && <button className="button" onClick={() => move([...cursors, page.next_cursor!])}>Next</button>}
      </div>
    </section>
  </>
}
