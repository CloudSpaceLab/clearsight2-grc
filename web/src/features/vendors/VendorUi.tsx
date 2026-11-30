import { Icon } from '../../shared/Icons'
import type { IconKey } from '../../shared/Icons'
import type { ReactNode } from 'react'

export function VendorHeading({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <header className="vendor-heading">
    <div><p className="vendor-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>
    {actions && <div className="vendor-actions">{actions}</div>}
  </header>
}

export function VendorPanel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="vendor-panel"><h2>{title}</h2>{description && <p>{description}</p>}{children}</section>
}

export function VendorMetric({ title, value, note, icon }: { title: string; value: ReactNode; note: string; icon: IconKey }) {
  return <article className="vendor-metric"><div className="vendor-metric-label"><span>{title}</span><Icon name={icon}/></div><strong>{value}</strong><small>{note}</small></article>
}

export function VendorRecordTable({ columns, rows }: { columns: readonly string[]; rows: { id: string; cells: ReactNode[] }[] }) {
  return <table className="vendor-table">
    <thead><tr>{columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
    <tbody>{rows.map(({ id, cells }) => <tr key={id}>
      <th scope="row">{cells[0]}</th>
      {columns.slice(1).map((column, index) => <td key={column} data-label={column === 'Actions' ? undefined : column}>{cells[index + 1]}</td>)}
    </tr>)}</tbody>
  </table>
}

export function VendorReadState({ loading, error, retry }: { loading: boolean; error?: Error; retry: () => void }) {
  if (loading) return <p role="status">Loading vendor records…</p>
  if (error) return <div role="alert"><p>{error.message}</p><button className="button" onClick={retry}>Try again</button></div>
  return null
}
