import { useV1Session } from '../programs/V1Session'
import './organizationSetup.css'

export function WorkspaceSettings({onOpenOrganization}:{onOpenOrganization:()=>void}) {
  const {context}=useV1Session()
  return <section className="organization-setup">
    <header className="organization-setup-heading"><div><span className="eyebrow">Settings</span>
      <h1>Workspace settings</h1><p>Manage the organization structure used for assignments and reporting.</p>
    </div></header>
    {context ? <section className="surface organization-setup-panel">
      <h2>Organization</h2><p>Review branches, departments and units. Changes follow the organization approval workflow.</p>
      <button className="button" type="button" onClick={onOpenOrganization}>Organization setup</button>
    </section> : <p role="status">Sign in to view workspace settings.</p>}
  </section>
}
