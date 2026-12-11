import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
// Self-hosted fonts (bundled with the app: no render-blocking third-party
// request, and they work offline once cached).
import '@fontsource-variable/nunito'
import '@fontsource-variable/fredoka'
import '@fontsource/luckiest-guy'
import App from './App.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
