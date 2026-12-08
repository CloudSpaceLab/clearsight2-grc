import { IssueDetail } from '../programs/IssueDetail'
import { useV1Session } from '../programs/V1Session'

export function BranchFollowup({ id }: { id: string }) {
  const { context } = useV1Session()
  if (!context) return <p role="status">Sign in to open this follow-up.</p>
  const back = () => {
    const target = new URLSearchParams(new URLSearchParams(location.search).get('kri_return') || '')
    location.assign(target.get('screen') === 'reports' ? `?${target}` : '?screen=work')
  }
  return <section className="risk-workspace kri-workspace"><IssueDetail context={context} programId="" issueId={id}
    onClose={back} onChanged={() => {}} onAssessment={back} onDocuments={back}/></section>
}
