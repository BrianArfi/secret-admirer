import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerServiceWorker } from './pwa'

// The old workers.dev address still works for the API (the WhatsApp courier posts there),
// but people should land on the real domain, secretadmirer.brianarfi.com, served by the
// edge Worker in edge/. The canonical and og tags in index.html, REPLY_VERIFIED in
// worker/src/replies.rs and ALERT_TEXT in worker/src/handlers.rs point there too.
const SEND_TO_DOMAIN = true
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
