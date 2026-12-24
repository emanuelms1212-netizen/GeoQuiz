import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/overpass/wght.css'
import '@fontsource/libre-caslon-text/latin-400-italic.css'
import App from './App.jsx'
import { register } from './lib/update.js'
import './index.css'

if (import.meta.env.PROD) register()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
