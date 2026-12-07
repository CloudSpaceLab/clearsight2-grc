import { useEffect, useState } from 'react'
import { command, v1 } from '../programs/v1Client'
import type { Answer } from '../programs/v1Client'

type Resolution = { principal: { id: string; display_name: string }; candidate_principals?: { id: string }[] }
type CompletedResponse = { revision: { id: string; revision: number }; answers: Record<string, Answer> }
type Decision = { version: number; type: string; status: string; selected_option?: string; rationale: string }
type ChallengeMatter = { matter: { id: string; version: number; source_type: string; source_id: string }; decisions: Decision[] }
const outcomes = ['ACCEPT_FIRST_LINE', 'REQUIRE_CHANGES', 'DEFICIENCY_CONFIRMED']

export function RcsaChallenge({ cycleId, version, responseId, matterId, ownerId, actorId, completed, registerHref }: {
  cycleId: string; version: number; responseId: string; matterId?: string; ownerId: string; actorId: string; completed: boolean; registerHref?: string
}) {
  const [route, setRoute] = useState<Resolution>()
  const [decisionRoute, setDecisionRoute] = useState<Resolution>()
  const [matter, setMatter] = useState<ChallengeMatter>()
  const [rationale, setRationale] = useState('')
  const [response, setResponse] = useState<CompletedResponse>()
  const [responseUnavailable, setResponseUnavailable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    void v1<CompletedResponse>(`/api/v1/rcsa/cycles/${encodeURIComponent(cycleId)}/first-line-response`, options).then(value => {
      if (!controller.signal.aborted && value.revision.id === responseId) setResponse(value)
    }).catch(() => { if (!controller.signal.aborted) setResponseUnavailable(true) })
    void v1<Resolution>('/api/v1/authority/resolve', { ...options, method: 'POST', body: JSON.stringify({
      object_type: 'RCSA_CYCLE', object_id: cycleId, responsibility: 'REVIEWER', materiality: 3,
      decision_type: matterId ? 'rcsa.challenge.complete' : 'rcsa.challenge.start',
    }) }).then(value => { if (!controller.signal.aborted) setRoute(value) }).catch(() => {})
    if (matterId) {
      void v1<ChallengeMatter>(`/api/v1/matters/${encodeURIComponent(matterId)}`, options).then(value => {
        if (!controller.signal.aborted && value.matter.id === matterId && value.matter.source_type === 'RCSA_CYCLE' && value.matter.source_id === cycleId) setMatter(value)
      }).catch(() => {})
      void v1<Resolution>('/api/v1/authority/resolve', { ...options, method: 'POST', body: JSON.stringify({
        object_type: 'MATTER', object_id: matterId, responsibility: 'AUTHORIZER', materiality: 4, decision_type: 'matter.decision.record',
      }) }).then(value => { if (!controller.signal.aborted) setDecisionRoute(value) }).catch(() => {})
    }
    return () => controller.abort()
  }, [cycleId, responseId, matterId, actorId])

  async function save(path: string, body: unknown) {
    setBusy(true)
    setError('')
    try {
      await command(path, body)
      window.location.reload()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The independent review action could not be saved.')
      setBusy(false)
    }
  }

  const allowed = (resolution?: Resolution) => actorId !== ownerId && (resolution?.principal.id === actorId || resolution?.candidate_principals?.some(candidate => candidate.id === actorId))
  const challengePath = `/api/v1/rcsa/cycles/${encodeURIComponent(cycleId)}/challenge`
  const current = matter?.decisions.filter(decision => decision.type === 'RCSA_CHALLENGE').at(-1)
  const returned = current?.status === 'REJECTED' && current.selected_option === 'REQUIRE_CHANGES'
  const approved = current?.status === 'APPROVED' && current.selected_option === 'ACCEPT_FIRST_LINE'
  function decide(accept: boolean) {
    if (!matter || busy || !rationale.trim()) return
    void save(`/api/v1/matters/${encodeURIComponent(matter.matter.id)}/decisions`, {
      expected_version: matter.matter.version, type: 'RCSA_CHALLENGE', status: accept ? 'APPROVED' : 'REJECTED',
      selected_option: accept ? 'ACCEPT_FIRST_LINE' : 'REQUIRE_CHANGES', options: outcomes, rationale: rationale.trim(), conditions: [],
    })
  }
  return <section className="risk-panel"><h2>{completed && approved ? 'Approved assessment' : 'Independent review'}</h2>
    {responseUnavailable && <p role="status">The pinned first-line response is unavailable to this account.</p>}
    {response && <><p>Submitted response · Revision {response.revision.revision}</p>
      <dl className="risk-facts">{[['effectiveness', 'Control effectiveness'], ['likelihood', 'Proposed likelihood'], ['impact', 'Proposed impact'], ['rationale', 'Assessment rationale']].map(([key, label]) => key &&
        <div key={key}><dt>{label}</dt><dd>{response.answers[key]?.text || 'Unavailable'}</dd></div>)}</dl></>}
    {matterId ? <p role="status">{completed ? 'Independent challenge completed.' : 'The independent challenge is open.'}</p> : route && <p>Routed reviewer · {route.principal.display_name}</p>}
    {allowed(route) && !matterId && <button type="button" className="button primary" disabled={busy} onClick={() => void save(`${challengePath}/start`, { expected_version: version })}>Start independent review</button>}
    {returned && <><h3>Changes requested</h3><p>{current.rationale}</p>
      {allowed(route) && <button type="button" className="button primary" disabled={busy} onClick={() => void save(`${challengePath}/complete`, { expected_version: version })}>Return to first line</button>}</>}
    {approved && <><h3>Assessment approved</h3><p>{current.rationale}</p>
      {completed && registerHref && <a className="button primary" href={registerHref}>View risk register</a>}
      {!completed && allowed(route) && <button type="button" className="button primary" disabled={busy} onClick={() => void save(`${challengePath}/complete`, { expected_version: version })}>Complete challenge</button>}</>}
    {matter && response && current?.status === 'PROPOSED' && allowed(decisionRoute) && <form onSubmit={event => event.preventDefault()}>
      <label className="risk-field">Decision rationale<textarea required value={rationale} onChange={event => setRationale(event.target.value)}/></label>
      <div className="risk-dialog-actions">
        <button type="button" className="button" disabled={busy || !rationale.trim()} onClick={() => decide(false)}>Request changes</button>
        <button type="button" className="button primary" disabled={busy || !rationale.trim()} onClick={() => decide(true)}>Approve assessment</button>
      </div>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>
}
