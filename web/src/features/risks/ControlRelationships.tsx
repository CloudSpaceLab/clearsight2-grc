import { useEffect, useState } from 'react'
import { listRisks } from './riskApi'
import type { ControlRequirement } from './riskApi'

export function ControlRelationships({ scopeId, catalogLink, requirements, riskHref }: {
  scopeId: string; catalogLink: string; requirements: ControlRequirement[]; riskHref: (risk: string) => string
}) {
  const [page, setPage] = useState<Awaited<ReturnType<typeof listRisks>>>()
  const [cursor, setCursor] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void listRisks(scopeId, '', cursor, controller.signal, catalogLink).then(result => {
      if (!controller.signal.aborted) setPage(result)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [scopeId, catalogLink, cursor])

  function openPage(next: string) {
    setPage(undefined)
    setFailed(false)
    setCursor(next)
  }
  return <section className="control-relationships" aria-labelledby="control-relationships-heading">
    <h2 id="control-relationships-heading">Requirement and risk context</h2>
    <p>Open the underlying source before drawing an assurance conclusion.</p>
    <section className="control-relationship-section" aria-label="Requirements">
      <h3>Requirements</h3>
      {requirements.length ? requirements.map(requirement => <details key={requirement.id}>
        <summary><strong>{requirement.code}</strong> {requirement.title}</summary>
        <p>{requirement.statement || 'No statement was returned.'}</p>
        <small>Requirement status · {requirement.status.toLowerCase().replaceAll('_', ' ')}</small>
      </details>) : <p>No requirements are mapped to this implementation.</p>}
    </section>
    <section className="control-relationship-section" aria-label="Supported risks">
      <h3>Supported risks</h3>
      {failed ? <p role="alert">Supported risks could not be loaded.</p> :
        !page ? <p role="status">Loading supported risks…</p> :
        page.items.length ? <ul className="control-related-risks">{page.items.map(({ risk }) => <li key={risk.id}>
          <div><strong>{risk.name}</strong><small>{risk.code}</small></div>
          <a className="button" aria-label={`Open risk ${risk.name}`} href={riskHref(risk.id)}>Open risk</a>
        </li>)}</ul> : <p>No supported risks were returned for the selected scope.</p>}
      {cursor && <button className="button" type="button" onClick={() => openPage('')}>First page</button>}
      {page?.next_cursor && <button className="button" type="button" onClick={() => openPage(page.next_cursor!)}>Next</button>}
    </section>
  </section>
}
