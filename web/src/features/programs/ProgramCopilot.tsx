import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../shared/Icons'
import { RequirementEvidenceDialog } from './OverviewPanel'
import { requirementEvidenceLabels } from './overviewModel'
import { RecordDialog } from './RecordDialog'
import type { AssessmentWorkspace } from './v1Client'

const tasks = [
  ['summary', 'Summarise requirements'],
  ['gaps', 'Find evidence gaps'],
  ['draft', 'Draft follow-up'],
] as const
type Task = typeof tasks[number][0] | 'unsupported' | 'decision'
const headings: Record<Task, string> = {
  summary: 'What the records show',
  gaps: 'Items to review',
  draft: 'Proposed follow-up',
  unsupported: 'Choose a supported task',
  decision: 'A human decision is required',
}

export function ProgramCopilot({ name, organization, workspace, loading, issue, onClose, onProgram, onRequirements, onDocuments }: {
  name: string; organization?: string; workspace?: AssessmentWorkspace; loading: boolean
  issue?: { title: string; open: () => void }
  onClose: () => void; onProgram: () => void; onRequirements: () => void; onDocuments: () => void
}) {
  const [task, setTask] = useState<Task>()
  const [question, setQuestion] = useState('')
  const [draftTitle, setDraftTitle] = useState('')
  const [reviewDraft, setReviewDraft] = useState(false)
  const [inspectedId, setInspectedId] = useState('')
  const [allSources, setAllSources] = useState(false)
  const [sourcesOpen, setSourcesOpen] = useState(() => window.matchMedia('(min-width: 1280px)').matches)
  const heading = useRef<HTMLHeadingElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const requirements = workspace?.requirement_reviews
  const gaps = requirements?.filter(item => item.outcome !== 'REVIEWED') ?? []
  const documentCount = workspace?.documents_to_review
  const inspected = requirements?.find(item => item.id === inspectedId)
  const followUp = gaps[0] ? `Review the evidence for ${gaps[0].title} and record the outstanding decision.`
    : documentCount ? 'Review the documents awaiting a decision in this Program.'
    : 'Review the source records and document the outstanding decision.'
  const openFollowUpSource = gaps.length || !documentCount ? onRequirements : onDocuments
  const rows = task === 'gaps' ? gaps : requirements ?? []
  const sources = [
    { id: 'program', title: name, detail: organization, open: onProgram },
    ...(task === 'summary' ? rows : gaps).map(item => ({
      id: item.id, title: item.title, detail: requirementEvidenceLabels[item.outcome], open: () => setInspectedId(item.id),
    })),
    ...(documentCount ? [{ id: 'documents', title: 'Documents', detail: 'Pending review', open: onDocuments }] : []),
    ...(issue ? [{ id: 'issue', title: issue.title, detail: 'Program issue', open: issue.open }] : []),
  ]

  useEffect(() => { input.current?.focus({ preventScroll: true }) }, [])
  function run(next: Task) {
    setTask(next)
    setQuestion('')
    setAllSources(false)
    if (next === 'draft') setDraftTitle(`Review ${name}`.slice(0, 180))
    requestAnimationFrame(() => heading.current?.focus())
  }
  function ask() {
    if (/\b(approve|sign off|delete|send|publish|mark.*compliant)\b/i.test(question)) run('decision')
    else if (/\b(draft|follow[- ]up)\b/i.test(question)) run('draft')
    else if (/\b(gaps?|missing|unassessed|evidence)\b/i.test(question)) run('gaps')
    else if (/\b(summari[sz]e|summary|requirements?|explain)\b/i.test(question)) run('summary')
    else run('unsupported')
  }
  return <section id="program-copilot" className="surface program-copilot" aria-labelledby="program-copilot-heading"
    onKeyDown={event => {
      if (event.key === 'Escape' && !reviewDraft && !inspected) { event.preventDefault(); onClose() }
    }}>
    <div className="program-copilot-header">
      <div><div className="program-copilot-title"><span className="program-copilot-mark"><Icon name="form"/></span><h2 id="program-copilot-heading">Copilot</h2><span className="program-copilot-tag">Design preview</span></div>
        <p>{[name, organization].filter(Boolean).join(' · ')}</p></div>
      <button className="program-copilot-close" type="button" aria-label="Close Copilot" onClick={onClose}><Icon name="close"/></button>
    </div>
    <div className="program-v215-actions program-copilot-tasks" role="group" aria-label="Suggested Copilot tasks">
      {tasks.map(([id, label]) => <button key={id} type="button" className={'button' + (task === id ? ' primary' : '')}
        aria-pressed={task === id} onClick={() => run(id)}>{label}</button>)}
    </div>
    <div className="program-copilot-body">
      <div>
        <div className={task ? 'program-copilot-answer' : 'program-copilot-empty'}>
        <h3 ref={heading} tabIndex={-1}>{task ? headings[task] : 'Choose a task for this view.'}</h3>
        {!task && <p>Choose a task above. The answer uses this page’s scope and source records, not a separate set of figures.</p>}
        {(task === 'summary' || task === 'gaps') && <>
          <p>{loading ? 'Loading Program records…' : !requirements ? 'Requirement evidence reviews are unavailable.'
            : task === 'summary' ? `${requirements.length} requirement evidence reviews in the available Program records.`
            : `${gaps.length} requirement evidence reviews marked for follow-up or awaiting assessment. Evidence review does not establish compliance.`}</p>
          {!!rows.length && <ul>{rows.slice(0, 8).map(item => <li key={item.id}>{item.title} · {requirementEvidenceLabels[item.outcome]}</li>)}</ul>}
          {rows.length > 8 && <p>Showing 8 of {rows.length} records.</p>}
          {task === 'gaps' && documentCount !== undefined && <p>{documentCount} documents awaiting review.</p>}
          <div className="program-v215-actions"><button className="text-link" type="button" onClick={onRequirements}>Open requirements</button>
            {task === 'gaps' && !!documentCount && <button className="text-link" type="button" onClick={onDocuments}>Open documents</button>}</div>
        </>}
        {task === 'draft' && <>
          <p>{followUp}</p>
          <div className="program-copilot-proposal">
            <label className="program-field">Proposed title<input value={draftTitle} maxLength={180} onChange={event => setDraftTitle(event.target.value)}/></label>
            <button type="button" className="button primary" disabled={!draftTitle.trim()} onClick={() => setReviewDraft(true)}>Review proposed action</button>
          </div>
        </>}
        {task === 'unsupported' && <p>This local Copilot supports requirement summaries, evidence gaps and follow-up drafts.</p>}
        {task === 'decision' && <p>Open the source workflow to make a decision. Copilot cannot approve, publish, send, or change records.</p>}
        </div>
        <form className="program-copilot-question" onSubmit={event => { event.preventDefault(); ask() }}>
          <label className="sr-only" htmlFor="program-copilot-question">Question about this view</label>
          <input id="program-copilot-question" ref={input} required value={question} onChange={event => setQuestion(event.target.value)}
            maxLength={600} autoComplete="off" placeholder="Ask about this view…"/>
          <button className="button" type="submit" aria-label="Ask Copilot"><Icon name="arrow"/></button>
        </form>
      </div>
      <aside className="program-copilot-sources" aria-label="Copilot source records">
        <details open={sourcesOpen} onToggle={event => setSourcesOpen(event.currentTarget.open)}>
          <summary>Sources in this view ({sources.length})</summary>
          {sources.slice(0, allSources ? sources.length : 6).map((source, index) => <button type="button" className="program-copilot-source" key={source.id}
            onClick={source.open}><span className="program-copilot-source-index" aria-hidden="true">{index + 1}</span>
            <span><strong>{source.title}</strong><small>{source.detail}</small></span><Icon name="arrow"/></button>)}
          {sources.length > 6 && <button type="button" className="text-link" onClick={() => setAllSources(value => !value)}>
            {allSources ? 'Show fewer sources' : `Show all ${sources.length} sources`}
          </button>}
        </details>
        <details><summary>Scope and limits</summary><p>Local rules use authorized Program records. No model is connected. File contents are excluded.</p></details>
      </aside>
    </div>
    <footer>Local design preview · no model connected · no file contents sent · drafts require human review</footer>
    {inspected && <RequirementEvidenceDialog record={inspected} onClose={() => setInspectedId('')} onRequirements={onRequirements}/>}
    {reviewDraft && <RecordDialog title="Review proposed action" onClose={() => setReviewDraft(false)}>
      <label className="program-field">Proposed title<input readOnly value={draftTitle.trim()}/></label>
      <label className="program-field">Suggested follow-up<textarea readOnly value={followUp}/></label>
      <p>Copilot drafts are for review. Use the source workspace to act on this suggestion.</p>
      <div className="program-dialog-actions"><button className="button" type="button" onClick={() => setReviewDraft(false)}>Back to draft</button>
        <button className="button primary" type="button" onClick={openFollowUpSource}>Open source workspace</button></div>
    </RecordDialog>}
  </section>
}
