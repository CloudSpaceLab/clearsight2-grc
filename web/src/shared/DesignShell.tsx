import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icons'
import type { IconKey } from './Icons'
import { OrganizationScopeBar } from './OrganizationScopeBar'
import type { OrganizationScopeNode } from './organizationScope'
import './DesignShell.css'

export type Screen = 'frameworks' | 'home' | 'programs' | 'assessment' | 'vendors' | 'work' | 'organization' | 'settings' | 'risks' | 'reports'
const nav:{label:string;icon:IconKey;screen?:Screen}[]=[
  {label:'Work & Approvals',icon:'check',screen:'work'},
  {label:'Frameworks',icon:'layers',screen:'frameworks'},
  {label:'Programs',icon:'grid',screen:'programs'},{label:'Forms & assessments',icon:'form',screen:'assessment'},
  {label:'Vendors',icon:'users',screen:'vendors'},{label:'Risk & Losses',icon:'risk',screen:'risks'},
  {label:'Privacy',icon:'lock'},{label:'Reports & insights',icon:'chart',screen:'reports'}
]

export function DesignShell({screen,onNavigate,children,sessionName,scopeNodes,scopeId,onScopeChange,scopeNote,workspaceName,sessionControls,reportsAvailable=false}:{
  sessionName?:string;screen:Screen;onNavigate:(screen:Screen)=>void;children:ReactNode
  scopeNodes: OrganizationScopeNode[]; scopeId: string; onScopeChange: (id:string)=>void; scopeNote: string
  workspaceName?: string
  sessionControls?: ReactNode
  reportsAvailable?: boolean
}){
  const initials = sessionName?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '—'
  const vendorLayout = screen === 'vendors'
  const [menuOpen,setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  const [dark,setDark]=useState(()=>{
    try { const saved=localStorage.getItem('clearsight-theme'); if(saved==='dark'||saved==='light')return saved==='dark' } catch { /* Storage may be unavailable. */ }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  })
  useEffect(()=>{
    document.documentElement.dataset.theme=dark?'dark':'light'
    try { localStorage.setItem('clearsight-theme',dark?'dark':'light') } catch { /* Theme still works for this session. */ }
  },[dark])
  function closeMenu() { setMenuOpen(false); menuButton.current?.focus() }
  useEffect(() => {
    if (menuOpen) sidebar.current?.querySelector<HTMLButtonElement>('button')?.focus()
  }, [menuOpen])
  return <div className={'app app-shell'+(vendorLayout?' vendor-shell':'')} data-theme={dark?'dark':'light'} onKeyDown={event => {
    if (menuOpen && event.key === 'Escape') closeMenu()
  }}>
    <a href="#content" className="skip-link">Skip to content</a>
    <header className="topbar">
        <button className="top-icon shell-menu-toggle" ref={menuButton} type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} aria-controls="primary-sidebar" onClick={()=>menuOpen ? closeMenu() : setMenuOpen(true)}><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h14"/></svg></button>
        <div className="logo"><div className="logo-mark" aria-hidden="true"><i className="a"/><i className="b"/><i className="c"/></div><div><strong>ClearSight</strong><small>Governance · Risk · Compliance</small></div></div>
        <OrganizationScopeBar nodes={scopeNodes} selectedId={scopeId} onChange={onScopeChange} note={scopeNote}/>
        <div className="grow"/>
        <button type="button" className="global-search" disabled title="Requires authorized search" aria-label="Search unavailable">
          <Icon name="search"/><span>Search unavailable</span></button>
        <button className="top-icon theme-toggle" type="button"
          onClick={()=>setDark(value=>!value)} aria-pressed={dark}
          aria-label={dark?'Switch to light appearance':'Switch to dark appearance'}
          title={dark?'Switch to light appearance':'Switch to dark appearance'}>
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
        </button>
        <button className="top-icon" type="button" disabled aria-label="Notifications unavailable"><Icon name="bell"/></button>
        {sessionControls ? <details className="shell-profile-menu" onKeyDown={event=>{
          if (event.key !== 'Escape' || !event.currentTarget.open) return
          event.currentTarget.open = false
          event.currentTarget.querySelector('summary')?.focus()
          event.stopPropagation()
        }}>
          <summary className="profile" aria-label={`Account menu for ${sessionName}`}>
            <span className="avatar" aria-hidden="true">{initials}</span>
            <span className="shell-account-name" aria-hidden="true">{sessionName}</span>
          </summary>
          <div className="shell-profile-panel">{sessionControls}</div>
        </details> : <div className="profile" role="group" aria-label={sessionName || 'Not signed in'}>
          <span className="avatar" aria-hidden="true">{initials}</span>
        </div>}
    </header>
    {menuOpen && <button className="shell-menu-backdrop" type="button" onClick={closeMenu} aria-label="Close navigation" tabIndex={-1}/>}
    <aside className="sidebar" id="primary-sidebar" ref={sidebar} data-open={menuOpen || undefined} aria-label="Main navigation">
      {workspaceName && <div className="shell-organization" role="group" aria-label={workspaceName}><span aria-hidden="true">{workspaceName.charAt(0)}</span><div><strong>{workspaceName}</strong></div></div>}
      <p className="shell-nav-label">Your workspace</p>
      <nav className="nav" aria-label="Primary">
        {nav.filter(item=>item.screen !== 'reports' || reportsAvailable).map(item=>item.screen
          ? <button key={item.label} type="button" aria-label={item.label} className={'nav-item'+(screen===item.screen?' active':'')}
              aria-current={screen===item.screen?'page':undefined} onClick={()=>{ if (menuOpen) closeMenu(); onNavigate(item.screen as Screen) }}>
              <Icon name={item.icon}/><span>{item.label}</span></button>
          : <span key={item.label} className="nav-item" aria-disabled="true"
              title="Requires authenticated operational services"><Icon name={item.icon}/><span>{item.label}</span></span>)}
      </nav>
      {sessionName && <div className="side-bottom"><button type="button" aria-label="Settings" className={'nav-item'+(['settings','organization'].includes(screen)?' active':'')}
        aria-current={['settings','organization'].includes(screen)?'page':undefined} onClick={()=>{ if (menuOpen) closeMenu(); onNavigate('settings') }}>
        <Icon name="setting"/><span>Settings</span>
      </button></div>}
    </aside>
    <div className="main">
      <main className={screen==='programs' ? 'content program-page' : screen==='assessment' ? 'content assessment-page' : 'content'} id="content">
        {scopeId && !['organization','settings','risks','reports'].includes(screen) && <p className="organization-scope-note">{scopeNote}</p>}
        {children}
      </main>
    </div>
  </div>
}
