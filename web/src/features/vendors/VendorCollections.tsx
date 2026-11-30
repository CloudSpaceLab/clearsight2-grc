import { useState } from 'react'
import { documentContentPath } from '../programs/DocumentInspection'
import type { ProgramDocument } from '../programs/DocumentInspection'
import { VendorPanel, VendorReadState, VendorRecordTable } from './VendorUi'
import { date, label, useVendorRead, vendorBase } from './vendorModel'
import type { Engagement, Page } from './vendorModel'

type FormSummary = {
  relationship_id: string; outstanding_forms: number; overdue_forms: number; submitted_forms: number
  awaiting_review: number; assessed_forms: number; observed_at: string
}

export function VendorAssessmentPortfolio({ engagements, open }: { engagements: Engagement[]; open: (id: string) => string }) {
  const params = new URLSearchParams({ relationship_ids: engagements.map(row => row.relationship.id).join(',') })
  const summaries = useVendorRead<Page<FormSummary>>(engagements.length ? vendorBase + '/form-summaries?' + params : undefined)
  const records = new Map((summaries.data?.items ?? []).map(summary => [summary.relationship_id, summary]))
  return <VendorPanel title="Third-party assurance" description="Form activity for the relationships on this page.">
    <VendorReadState {...summaries}/>
    {engagements.length > 0 && <VendorRecordTable columns={['Supplier / service', 'Outstanding', 'Overdue', 'Submitted', 'Awaiting review', 'Actions']}
      rows={engagements.map(({ relationship, vendor }) => {
        const summary = records.get(relationship.id)
        return { id: relationship.id, cells: [
          <><strong>{vendor.legal_name}</strong><small>{relationship.service_name}</small></>,
          summary?.outstanding_forms ?? '—', summary?.overdue_forms ?? '—', summary?.submitted_forms ?? '—',
          summary?.awaiting_review ?? '—', <a className="button" href={open(relationship.id)}>Open assessment</a>,
        ] }
      })}/>}
    {engagements.length === 0 && <p>No relationships match this register page.</p>}
  </VendorPanel>
}

type VendorDocument = ProgramDocument & { id: string; relationship_id?: string; expires_on?: string }

export function VendorDocumentInventory({ relationshipId, openVendor }: { relationshipId?: string; openVendor?: (id: string) => string }) {
  const [cursor, setCursor] = useState('')
  const [previous, setPrevious] = useState<string[]>([])
  const [filename, setFilename] = useState('')
  const [query, setQuery] = useState('')
  const [includePrevious, setIncludePrevious] = useState(false)
  const params = new URLSearchParams({ limit: '25', current_only: String(!includePrevious) })
  if (relationshipId) params.set('relationship_id', relationshipId)
  if (query) params.set('query', query)
  if (cursor) params.set('cursor', cursor)
  const inventory = useVendorRead<Page<VendorDocument>>('/api/v1/forms/documents?' + params)
  const documents = (inventory.data?.items ?? []).filter(row => relationshipId ? row.relationship_id === relationshipId : !!row.relationship_id)
  const resetPage = () => { setCursor(''); setPrevious([]) }
  return <VendorPanel title={relationshipId ? 'All service documents' : 'Vendor evidence'} description={relationshipId
    ? 'File versions returned by Forms for this service.' : 'Vendor documents on the current page of your authorized Forms inventory.'}>
    <form className="vendor-inventory-filters" onSubmit={event => { event.preventDefault(); setQuery(filename.trim()); resetPage() }}>
      <label>File name<input type="search" enterKeyHint="search" value={filename} onChange={event => setFilename(event.target.value)}/></label>
      <button className="button">Find documents</button>
      <label><input type="checkbox" checked={includePrevious} onChange={event => { setIncludePrevious(event.target.checked); resetPage() }}/> Include previous versions</label>
    </form>
    <VendorReadState {...inventory}/>
    {inventory.data && (documents.length ? <VendorRecordTable columns={['Document / assessment', 'Submitted', 'Expiry', 'Review state', 'Actions']}
      rows={documents.map(document => ({
        id: document.id, cells: [
          <><strong>{document.file_name}</strong><small>{[document.form_title, document.field_label].filter(Boolean).join(' · ')}</small></>,
          date(document.submitted_at), date(document.expires_on),
          <><span className="vendor-pill">{document.review?.status ? label(document.review.status) : 'Review not recorded'}</span><small>{document.current ? 'Current version' : 'Previous version'}</small></>,
          <div className="vendor-actions">
            {(document.artifact_status === 'AVAILABLE' || document.demo_preview_available || document.demo_unscanned_allowed) &&
              <a className="button" href={documentContentPath(document)} target="_blank" rel="noreferrer" aria-label={'Open ' + document.file_name}>Open</a>}
            {openVendor && document.relationship_id && <a className="button vendor-quiet" href={openVendor(document.relationship_id)}>Open service</a>}
          </div>,
        ],
      }))}/> : <p>No vendor documents were returned on this page. {inventory.data.next_cursor ? 'Check the next page for more results.' : ''}</p>)}
    {(previous.length > 0 || inventory.data?.next_cursor) && <div className="vendor-actions">
      {previous.length > 0 && <button className="button" onClick={() => { setCursor(previous.at(-1) ?? ''); setPrevious(previous.slice(0, -1)) }}>Previous page</button>}
      {inventory.data?.next_cursor && <button className="button" onClick={() => { setPrevious([...previous, cursor]); setCursor(inventory.data?.next_cursor ?? '') }}>Next page</button>}
    </div>}
  </VendorPanel>
}
