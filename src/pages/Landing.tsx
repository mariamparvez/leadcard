import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Database, FileSpreadsheet, Play, ShieldCheck, Smartphone } from 'lucide-react'
import { ANDROID_APK } from '../config'
import '../app-cta.css'
import SwipeDeck from '../components/SwipeDeck'
import FilmPlayer from '../components/FilmPlayer'
import stepSelfie from '../assets/step-selfie.webp'
import stepCard from '../assets/step-card.webp'
import CallFirstDemo from '../components/CallFirstDemo'
import { Brand, GoogleG } from '../components/ui'
import { useStore } from '../services/store'

export default function Landing() {
  const { user } = useStore()
  const nav = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const start = () => nav(user ? '/app' : '/signin')

  return (
    <>
      <header className={`l-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="wrap">
          <Brand />
          <a className="btn btn-app" href={ANDROID_APK} download>
            <Smartphone size={17} /> <span className="app-long">Get the Android app</span><span className="app-short">Get app</span>
          </a>
          <button className="btn btn-google" onClick={start}>
            {user ? 'Open app' : <><GoogleG size={18} /> Sign in</>}
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="wrap">
            <div>
              <h1>Every card you collect, still there at 5 PM.</h1>
              <p className="hero-sub">
                Take a selfie with the person and snap their card. LeadCard reads the details and keeps every lead in your Google account.
              </p>
              <div className="hero-cta">
                <button className="btn btn-primary btn-lg" onClick={start}><GoogleG size={20} /> <span className="cta-long">Continue with Google</span><span className="cta-short">Start free</span></button>
                <a href="#film" className="btn btn-ghost btn-lg"><Play size={18} /> <span className="cta-long">Watch how it works</span><span className="cta-short">Watch video</span></a>
              </div>
              <p className="hero-note">Free while in early access. Works on any phone browser.</p>
            </div>

            <div className="demo">
              <div className="demo-desk" />
              <SwipeDeck />
            </div>
          </div>
        </section>

        <section className="section" id="how" style={{ paddingTop: 24 }}>
          <div className="wrap">
            <div className="section-head">
              <h2>Three photos, about ten seconds a person.</h2>
            </div>
            <ol className="steps">
              <li className="step">
                <figure className="step-art"><img src={stepSelfie} alt="Two people smiling in a selfie at an event" loading="lazy" /></figure>
                <div><h3><span className="step-n">1</span>Take a selfie together</h3>
                <p>A face is easier to remember than a name.</p></div>
              </li>
              <li className="step">
                <figure className="step-art"><img src={stepCard} alt="Photographing a business card with a phone while chatting" loading="lazy" /></figure>
                <div><h3><span className="step-n">2</span>Snap the card, front and back</h3>
                <p>AI fills in name, company, role, phone and email.</p></div>
              </li>
              <li className="step">
                <figure className="step-art"><CallFirstDemo /></figure>
                <div><h3><span className="step-n">3</span>Mark who to call first</h3>
                <p>Hot leads turn yellow and get their own list.</p></div>
              </li>
            </ol>
          </div>
        </section>

        <section className="section" id="day" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="section-head">
              <h2>How your event day goes.</h2>
            </div>
            <div className="day-film">
            <div className="day">
              <div className="day-track">
                <div className="day-item">
                  <span className="day-time">10:45</span>
                  <div><h3>Set up the event</h3><p>Name, venue and hours.</p></div>
                </div>
                <div className="day-item">
                  <span className="day-time">11:00</span>
                  <div><h3>Start meeting people</h3><p>Scan each person in seconds.</p></div>
                </div>
                <div className="day-item">
                  <span className="day-time">2:30</span>
                  <div><h3>Check your call list</h3><p>Hot leads stay on top.</p></div>
                </div>
                <div className="day-item">
                  <span className="day-time">5:00</span>
                  <div><h3>Get your Google Sheet</h3><p>Every card, in your Drive.</p></div>
                </div>
              </div>
            </div>
            <FilmPlayer />
            </div>
          </div>
        </section>

        <section className="section" id="google" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="section-head">
              <h2>Your leads stay in your Google account.</h2>
            </div>
            <div className="trio">
              <div className="trio-item">
                <div className="trio-icon"><ShieldCheck size={24} /></div>
                <h3>Sign in with Google</h3>
                <p>No new password. LeadCard only sees files it creates.</p>
              </div>
              <div className="trio-item">
                <div className="trio-icon"><Database size={24} /></div>
                <h3>Saved as you scan</h3>
                <p>Every lead and photo goes to your private Firebase space.</p>
              </div>
              <div className="trio-item">
                <div className="trio-icon"><FileSpreadsheet size={24} /></div>
                <h3>A Sheet in your Drive</h3>
                <p>A Sheet you own. Share it or import it into any CRM.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="cta-band">
              <div style={{ display: 'grid', gap: 16 }}>
                <h2>Take LeadCard to your next event.</h2>
                <p>Sign in and try it with a sample event.</p>
              </div>
              <button className="btn btn-on-red btn-lg" onClick={start}>Get started free</button>
            </div>
          </div>
        </section>
      </main>

      <footer className="l-foot">
        <div className="wrap">
          <Brand />
          <span>© {new Date().getFullYear()} LeadCard</span>
          <span style={{ display: 'flex', gap: 18 }}>
            <Link to="/signin">Sign in</Link>
            <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy</a>
            <a href={`${import.meta.env.BASE_URL}terms.html`}>Terms</a>
          </span>
        </div>
      </footer>
    </>
  )
}
