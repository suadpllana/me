import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles.css'
import App from './App'
import { consumeDeviceLink } from './lib/link'
import { START_URL, matchSection } from './sections'

consumeDeviceLink()

// There is no page at / itself: the site opens on the Daily page.
if (!matchSection(location.pathname)) history.replaceState(null, '', START_URL)

// Ask the browser to keep this site's storage (where the sync codes live)
// instead of clearing it when space runs low or the site goes unused.
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
