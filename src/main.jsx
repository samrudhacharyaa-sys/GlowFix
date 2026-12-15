import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './i18n.js'
import './styles.css'
import './admin.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/* Online-first PWA: the service worker only caches the app shell and static assets. */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* installation support is optional — never block the app on it */
    })
  })
}
