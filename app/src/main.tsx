import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import { TRPCProvider } from "@/providers/trpc"
import App from './App'

const SPLASH_MIN_MS = 1100
const startedAt = performance.now()

function hideSplash() {
  const splash = document.getElementById('izlom-splash')
  if (!splash) return
  const elapsed = performance.now() - startedAt
  const wait = Math.max(0, SPLASH_MIN_MS - elapsed)
  window.setTimeout(() => {
    splash.classList.add('izlom-hide')
    window.setTimeout(() => splash.remove(), 650)
  }, wait)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <TRPCProvider>
        <App />
      </TRPCProvider>
    </BrowserRouter>
  </StrictMode>,
)

// Remove splash once the first frame after mount has painted.
requestAnimationFrame(() => requestAnimationFrame(hideSplash))
// Safety fallback: never leave the splash stuck.
window.setTimeout(hideSplash, 6000)
