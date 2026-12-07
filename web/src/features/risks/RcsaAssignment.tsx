import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { command, v1 } from '../programs/v1Client'

type PublishedForm = { id: string; name: string; version: number; status: string }
type Distribution = { id: string; title: string; status: string; subject_id: string; subject_type: string }
const distributionPath = '/api/v1/forms/distributions'

export function RcsaAssignment({ cycleId, name, version, owner }: {
  cycleId: string; name: string; version: number; owner: string
}) {
  const [forms, setForms] = useState<PublishedForm[]>([])
  const [existing, setExisting] = useState<Distribution[]>()
  const [formId, setFormId] = useState('')
  const [distributionId, setDistributionId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    async function load() {
      const query = new URLSearchParams({ subject_type: 'RCSA_CYCLE', subject_id: cycleId, limit: '100' })
      const index = await v1<{ items: { ID: string }[] }>(`${distributionPath}?${query}`, options)
      const saved = await Promise.all((index.items ?? []).map(item => v1<{ distribution: Distribution }>(`${distributionPath}/${encodeURIComponent(item.ID)}`, options)))
      const published: PublishedForm[] = []
      let cursor = ''
      do {
        const query = new URLSearchParams({ status: 'ACTIVE', limit: '100' })
        if (cursor) query.set('cursor', cursor)
        const page = await v1<{ items: { template: PublishedForm }[]; next_cursor?: string }>(`/api/v1/forms/templates?${query}`, options)
        published.push(...(page.items ?? []).map(row => row.template).filter(template => template?.status === 'ACTIVE'))
        cursor = page.next_cursor ?? ''
      } while (cursor)
      if (controller.signal.aborted) return
      setForms(published)
      setExisting(saved.map(item => item.distribution).filter(item => item.subject_type === 'RCSA_CYCLE' && item.subject_id === cycleId && item.status === 'OPEN'))
    }
    void load().catch(() => { if (!controller.signal.aborted) setError('Published forms or existing assignments could not be loaded.') })
    return () => controller.abort()
  }, [cycleId])

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!existing || busy) return
    const selected = forms.find(form => form.id === formId)
    let id = distributionId
    const due = new FormData(event.currentTarget).get('due')
    const deadline = new Date(`${due}T23:59:59`)
    if (!id && (!selected || !(deadline.getTime() > Date.now()))) {
      setError('Select a published form and a future due date.')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (!id && selected) {
        const result = await command<{ distribution: Distribution }>(distributionPath, {
          form_template_id: selected.id, form_template_version: selected.version, subject_type: 'RCSA_CYCLE', subject_id: cycleId,
          title: `${name.slice(0, 180)} · First-line assessment`, purpose: 'Assess the pinned RCSA population and retain supporting evidence.',
          access_policy: 'DIRECT_MAGIC_LINK', estimated_minutes: 10, deadline: deadline.toISOString(), route_expires_at: deadline.toISOString(),
          recipients: [{ role: 'TO', type: 'INTERNAL_PRINCIPAL', principal_id: owner }],
        })
        id = result.distribution.id
        setExisting([result.distribution])
        setDistributionId(id)
      }
      await command(`/api/v1/rcsa/cycles/${encodeURIComponent(cycleId)}/first-line-distribution`, { expected_version: version, distribution_id: id })
      window.location.reload()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The assignment could not be bound.')
      setBusy(false)
    }
  }

  if (!existing) return <p role={error ? 'alert' : 'status'}>{error || 'Loading published assessment forms…'}</p>
  return <form onSubmit={event => void assign(event)}>
    {existing.length > 0 ? <label className="risk-field">Existing first-line assignment
      <select required value={distributionId} onChange={event => setDistributionId(event.target.value)}>
        <option value="">Choose assignment</option>{existing.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
      </select></label> : <>
      <label className="risk-field">Published assessment form<select required value={formId} onChange={event => setFormId(event.target.value)}>
        <option value="">Choose form revision</option>{forms.map(form => <option value={form.id} key={form.id}>{form.name} · Revision {form.version}</option>)}
      </select></label>
      <label className="risk-field">Due date<input required type="date" name="due"/></label>
    </>}
    {error && <p role="alert">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? 'Assigning…' : 'Assign first-line assessment'}</button>
  </form>
}
