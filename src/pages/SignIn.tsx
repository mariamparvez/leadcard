import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Check, Loader2 } from 'lucide-react'
import { Brand, GoogleG } from '../components/ui'
import { useStore } from '../services/store'
import SwipeDeck from '../components/SwipeDeck'

export default function SignIn() {
  const { user, ready, signIn } = useStore()
  const nav = useNavigate()
  const loc = useLocation() as { state?: { from?: string } }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (ready && user) return <Navigate to="/app" replace />

  const go = async () => {
    setBusy(true)
    setError('')
    try {
      await signIn()
      nav(loc.state?.from ?? '/app', { replace: true })
    } catch (e) {
      const code = (e as { code?: string }).code ?? ''
      setError(
        code.includes('popup-closed') || code.includes('cancelled-popup')
          ? 'Google sign-in was closed before it finished. Try again.'
          : code.includes('popup-blocked')
            ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.'
            : code.includes('unauthorized-domain')
              ? 'This website isn’t on the Firebase authorized domains list yet.'
              : 'Google sign-in didn’t work. Try again.',
      )
      setBusy(false)
    }
  }

  return (
    <div className="signin">
      <div className="signin-panel">
        <Brand />
        <div>
          <h1>Sign in to start scanning.</h1>
          <p className="lede">Use your Google account. Your leads are saved to your own space, and your Sheets go into your own Drive.</p>
        </div>
        <ul className="perm-list">
          <li><Check size={18} />See your name and email so we know whose leads these are</li>
          <li><Check size={18} />Create Google Sheets in your Drive. LeadCard can’t open your other files.</li>
          <li><Check size={18} />Save the photos you take to your private storage</li>
        </ul>
        <div style={{ display: 'grid', gap: 12 }}>
          <button className="btn btn-google btn-lg btn-block" onClick={go} disabled={busy}>
            {busy ? <Loader2 size={20} className="spin" /> : <GoogleG />}
            {busy ? 'Signing in…' : 'Continue with Google'}
          </button>
          {error && <p role="alert" style={{ color: 'var(--red-ink)', fontSize: 14 }}>{error}</p>}
          <p className="fine">By continuing you agree to LeadCard’s <a href={`${import.meta.env.BASE_URL}terms.html`}>Terms</a> and <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy Policy</a>.</p>
        </div>
      </div>
      <div className="signin-art" aria-hidden="true">
        <SwipeDeck />
      </div>
    </div>
  )
}
