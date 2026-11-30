import { Phone } from 'lucide-react'
import './callfirst.css'

const PEOPLE = [
  { i: 'KR', n: 'Karthik Raman', c: 'Northwind Logistics', hot: true },
  { i: 'AI', n: 'Ananya Iyer', c: 'Brightpath Health', hot: true },
  { i: 'SM', n: 'Sameer Mehta', c: 'Kite Analytics', hot: false },
]

/** Step 3 picture: a phone at the venue showing the Call first list. Same weight as the two photos beside it. */
export default function CallFirstDemo() {
  return (
    <div className="cf-scene" aria-hidden="true">
      <span className="cf-bokeh b1" /><span className="cf-bokeh b2" /><span className="cf-bokeh b3" /><span className="cf-bokeh b4" />
      <div className="cf-phone">
        <div className="cf-screen">
          <div className="cf-head"><b>Call first</b><span>2 leads</span></div>
          {PEOPLE.map((p, k) => (
            <div key={p.n} className={`cf-lead ${p.hot ? 'hot' : ''} ${k === 1 ? 'tick' : ''}`}>
              <span className="cf-av">{p.i}</span>
              <span className="cf-txt"><b>{p.n}</b><small>{p.c}</small></span>
              <span className="cf-call"><Phone size={11} strokeWidth={2.6} /></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
