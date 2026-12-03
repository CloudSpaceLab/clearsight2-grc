import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './framework-parity.css'
import './theme.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing app root')
const app = createRoot(root)
if (/^\/(?:respond|capture)\/?$/.test(window.location.pathname)) {
  document.title = 'ClearSight 2 — Supplier assessment'
  void import('./features/vendors/SupplierCapture').then(({ default: SupplierCapture, takeSupplierInvitation }) => {
    let invitationNumber = 0
    function renderInvitation(invitation: string) {
      app.render(<SupplierCapture key={invitationNumber++} invitation={invitation}/>)
    }
    renderInvitation(takeSupplierInvitation())
    window.addEventListener('hashchange', () => {
      const invitation = takeSupplierInvitation()
      if (invitation) renderInvitation(invitation)
    })
  })
} else {
  app.render(<React.StrictMode><App /></React.StrictMode>)
}
