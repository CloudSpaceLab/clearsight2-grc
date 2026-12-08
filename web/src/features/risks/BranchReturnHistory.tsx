import type { ReviewEntry } from './BranchReturnReview'
import { formatBranchAnswer } from './branchReturnModel'
import { branchEvidenceHref } from './BranchEvidencePicker'

const reviewAction = {
  START_CORRECTION: 'Correction started',
  SUBMIT: 'Submitted for review',
  REQUEST_CORRECTION: 'Changes requested',
  ACCEPT: 'Return approved',
}

function Observations({ entry }: { entry: ReviewEntry }) {
  return <dl className="branch-return-observations">{entry.observations?.map(item => <div key={item.id}>
    <dt>{item.label}</dt>
    <dd>{formatBranchAnswer(item)}
      {entry.context?.sources?.[item.id] && <small>Source: {entry.context.sources[item.id]}</small>}
      {entry.context?.details?.[item.id]?.context && <small>{entry.context?.details?.[item.id]?.context}</small>}
      {entry.context?.details?.[item.id]?.document && <a href={branchEvidenceHref(entry.context?.details?.[item.id]?.document!)} download>Open linked evidence · {entry.context?.details?.[item.id]?.document!.file_name}</a>}
    </dd>
  </div>)}</dl>
}

export function BranchReturnHistory({ history }: { history: ReviewEntry[] }) {
  return <section className="risk-panel branch-return-history" aria-labelledby="branch-return-history">
      <h3 id="branch-return-history">Version and review history</h3>
      <p>Accepted snapshots remain unchanged by a correction.</p>
      <ol>{history.map(entry => <li key={entry.version}>
        <strong>{reviewAction[entry.action]}</strong>
        <p>{entry.actor_name} · <time dateTime={entry.occurred_at}>{new Intl.DateTimeFormat('en-GB', {
          dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos',
        }).format(new Date(entry.occurred_at))} WAT</time></p>
        {entry.reason && <p>{entry.reason}</p>}
        {!!entry.observations?.length && <details><summary>View submitted answers</summary><Observations entry={entry}/></details>}
      </li>)}</ol>
    </section>
}
