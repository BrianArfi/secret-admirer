import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerServiceWorker } from './pwa'

// The old workers.dev address still works for the API (the WhatsApp courier posts there),
// but people should land on the real domain. Only switch this on once
// secretadmirer.brianarfi.com is attached to this Worker, or workers.dev links go dead.
// Same day, move the other workers.dev links to the domain: canonical and og tags in
// index.html, REPLY_VERIFIED in worker/src/replies.rs, ALERT_TEXT in worker/src/handlers.rs.
const SEND_TO_DOMAIN = false
if (SEND_TO_DOMAIN && location.hostname.endsWith('.workers.dev')) {
  location.replace(`https://secretadmirer.brianarfi.com${location.pathname}${location.search}${location.hash}`)
}

// Clean link for the Buildathon submission: /judges opens the sandbox page.
if (location.pathname.replace(/\/$/, '') === '/judges') {
  history.replaceState(null, '', '/#/judges')
}

registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
