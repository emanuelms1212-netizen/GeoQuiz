import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Register service worker for PWA / offline support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      console.log('[SW] Registered:', reg.scope)
      // Poll for updates every 60 s
      setInterval(() => reg.update(), 60_000)
    }).catch(err => console.warn('[SW] Registration failed:', err))

    // When new SW activates, reload to get fresh assets
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      console.log('[SW] New version activated — reloading for fresh assets')
      window.location.reload()
    })
  })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
