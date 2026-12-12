// Never run inside someone else's frame (stops click-jacking; GitHub Pages can't send that header).
if (window.top !== window.self) { try { window.top!.location.href = window.location.href } catch { document.documentElement.innerHTML = '' } }
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes } from 'react-router-dom'
import './styles.css'
import { StoreProvider } from './services/store'
import { ToastProvider } from './components/ui'
import AppShell from './components/AppShell'
import Landing from './pages/Landing'
import SignIn from './pages/SignIn'
import Home from './pages/app/Home'
import Capture from './pages/app/Capture'
import { AllCards, Priority, Trash } from './pages/app/Lists'
import Dashboard from './pages/app/Dashboard'
import LeadDetail from './pages/app/LeadDetail'
import Settings from './pages/app/Settings'
import Upgrade from './pages/app/Upgrade'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <ToastProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/app" element={<AppShell />}>
              <Route index element={<Home />} />
              <Route path="scan" element={<Capture />} />
              <Route path="priority" element={<Priority />} />
              <Route path="leads" element={<AllCards />} />
              <Route path="leads/:id" element={<LeadDetail />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="trash" element={<Trash />} />
              <Route path="settings" element={<Settings />} />
              <Route path="upgrade" element={<Upgrade />} />
            </Route>
            <Route path="*" element={<Landing />} />
          </Routes>
        </HashRouter>
      </ToastProvider>
    </StoreProvider>
  </StrictMode>,
)

// Offline cache for the app itself (see public/sw.js). Production only, so local development always loads fresh files.
if (import.meta.env.PROD && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => { /* app still works without it */ })
  })
}
