import { Link } from 'react-router-dom'
import { Check, ArrowLeft } from 'lucide-react'
import { useStore } from '../../services/store'
import { FREE_LEAD_LIMIT, PRO_PERIOD, PRO_PRICE, RAZORPAY_LINK } from '../../config'
import './upgrade.css'

export default function Upgrade() {
  const { plan, leads, user } = useStore()
  const used = Math.min(leads.length, FREE_LEAD_LIMIT)

  if (plan.pro) {
    return (
      <main className="app-main">
        <section className="pay-card">
          <span className="pay-badge">LeadCard Pro</span>
          <h2 className="pay-title">You’re on Pro</h2>
          <p className="pay-sub">
            Unlimited leads{plan.until ? ` until ${new Date(plan.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}.
          </p>
          <Link to="/app/scan" className="btn btn-primary btn-lg">Scan a lead</Link>
        </section>
      </main>
    )
  }

  return (
    <main className="app-main">
      <Link to="/app" className="pay-back"><ArrowLeft size={18} /> Back</Link>
      <section className="pay-card">
        <div className="pay-meter" aria-label={`${used} of ${FREE_LEAD_LIMIT} free leads used`}>
          <div className="pay-meter-bar"><i style={{ width: `${(used / FREE_LEAD_LIMIT) * 100}%` }} /></div>
          <span>{used} of {FREE_LEAD_LIMIT} free leads used</span>
        </div>

        <h2 className="pay-title">
          {used >= FREE_LEAD_LIMIT ? 'You’ve used your 20 free leads' : 'Go unlimited with LeadCard Pro'}
        </h2>
        <p className="pay-sub">Keep scanning at every event this year. Your leads so far stay exactly where they are.</p>

        <div className="pay-price">
          <b>{PRO_PRICE}</b>
          <span>per {PRO_PERIOD}, one payment</span>
        </div>

        <ul className="pay-list">
          <li><Check size={18} /> Unlimited leads and events</li>
          <li><Check size={18} /> Call-first lists and Google Sheets export</li>
          <li><Check size={18} /> Selfies and card photos saved with every lead</li>
        </ul>

        {RAZORPAY_LINK ? (
          <a className="btn btn-primary btn-lg btn-block" href={RAZORPAY_LINK} target="_blank" rel="noreferrer">
            Pay {PRO_PRICE} with Razorpay
          </a>
        ) : (
          <button className="btn btn-primary btn-lg btn-block" disabled>Payments open soon</button>
        )}
        <p className="pay-fine">
          Pay with the same email you sign in with{user?.email ? ` (${user.email})` : ''}. Pro unlocks on this account within a few hours of payment.
        </p>
      </section>
    </main>
  )
}
