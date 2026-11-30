import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Check } from 'lucide-react'
import './scan-chip.css'

interface Person {
  name: string
  role: string
  company: string
  phone: string
  email: string
  brand: string
  hot: boolean
}

const PEOPLE: Person[] = [
  { name: 'Karthik Raman', role: 'Head of Partnerships', company: 'Northwind Logistics', phone: '+91 98400 21734', email: 'karthik@northwind.in', brand: '#2f5d50', hot: true },
  { name: 'Ananya Iyer', role: 'Product Director', company: 'Brightpath Health', phone: '+91 99620 55108', email: 'ananya@brightpath.co', brand: '#6b3fa0', hot: false },
  { name: 'Rohit Menon', role: 'Founder & CEO', company: 'Kovai Textiles', phone: '+91 94430 77821', email: 'rohit@kovaitex.com', brand: '#c46a16', hot: true },
  { name: 'Fatima Sheikh', role: 'VP Engineering', company: 'Lumen Fintech', phone: '+91 90030 41296', email: 'fatima@lumenpay.io', brand: '#1d5fbf', hot: false },
]

const initials = (n: string) => n.split(' ').map((p) => p[0]).join('').slice(0, 2)
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Hero demo: a deck of business cards that swipe away one by one.
 * Right swipe = call first (yellow), left swipe = saved. Drag to swipe it yourself.
 */
export default function SwipeDeck() {
  const [order, setOrder] = useState(() => PEOPLE.map((_, i) => i))
  const [fly, setFly] = useState<'left' | 'right' | null>(null)
  const [drag, setDrag] = useState(0)
  const [paused, setPaused] = useState(false)
  const start = useRef<number | null>(null)
  const top = PEOPLE[order[0]]

  const swipe = (dir: 'left' | 'right') => {
    if (fly) return
    setFly(dir)
    window.setTimeout(() => {
      setOrder((o) => [...o.slice(1), o[0]])
      setFly(null)
      setDrag(0)
    }, 480)
  }

  useEffect(() => {
    if (paused || reduced()) return
    const t = window.setTimeout(() => swipe(top.hot ? 'right' : 'left'), 2600)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, paused])

  const down = (e: PointerEvent) => {
    if (fly) return
    start.current = e.clientX
    ;(e.target as Element).setPointerCapture(e.pointerId)
    setPaused(true)
  }
  const move = (e: PointerEvent) => {
    if (start.current !== null) setDrag(e.clientX - start.current)
  }
  const up = () => {
    if (start.current === null) return
    start.current = null
    if (Math.abs(drag) > 70) swipe(drag > 0 ? 'right' : 'left')
    else setDrag(0)
    window.setTimeout(() => setPaused(false), 1500)
  }

  const stampSide = fly ?? (drag > 25 ? 'right' : drag < -25 ? 'left' : null)
  const decision = stampSide

  return (
    <div className="deck-wrap" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="deck" aria-label="Business cards being sorted into leads">
        {order.slice(0, 3).map((idx, depth) => {
          const p = PEOPLE[idx]
          const isTop = depth === 0
          const style = isTop
            ? fly
              ? { transform: `translateX(${fly === 'right' ? 130 : -130}%) rotate(${fly === 'right' ? 22 : -22}deg)`, opacity: 0, transition: 'transform .48s cubic-bezier(.4,.0,.2,1), opacity .48s' }
              : { transform: `translateX(${drag}px) rotate(${drag / 14}deg)`, transition: start.current !== null ? 'none' : 'transform .35s cubic-bezier(.2,.8,.2,1)' }
            : { transform: `translateY(${depth * 12 - (fly ? 12 : 0)}px) scale(${1 - depth * 0.05 + (fly ? 0.05 : 0)})`, transition: 'transform .48s cubic-bezier(.2,.8,.2,1)' }
          return (
            <div
              key={p.name}
              className={`bcard ${isTop ? 'is-top' : ''}`}
              style={{ ...style, zIndex: 10 - depth }}
              onPointerDown={isTop ? down : undefined}
              onPointerMove={isTop ? move : undefined}
              onPointerUp={isTop ? up : undefined}
              onPointerCancel={isTop ? up : undefined}
            >
              <div className="bcard-co"><i style={{ background: p.brand }} />{p.company}</div>
              <div>
                <div className="bcard-name">{p.name}</div>
                <div className="bcard-role">{p.role}</div>
              </div>
              <div className="bcard-meta">{p.phone}<br />{p.email}</div>
              {isTop && (
                <>
                  <span className={`stamp stamp-hot ${stampSide === 'right' ? 'on' : ''}`}>Call first</span>
                  <span className={`stamp stamp-save ${stampSide === 'left' ? 'on' : ''}`}>Saved</span>
                </>
              )}
            </div>
          )
        })}
      </div>

      {/* Always shows the card on top of the deck, so the details match. */}
      <div className="demo-row" key={top.name}>
        <div className="avatar" style={{ width: 40, height: 40, borderRadius: 11 }}>{initials(top.name)}</div>
        <div className="who">
          <b>{top.name}</b>
          <span>{top.role}, {top.company}</span>
        </div>
        {decision === 'right' ? (
          <span className="demo-flag"><Check size={13} strokeWidth={3} /> Call first</span>
        ) : (
          <span className="scan-chip" aria-label="Card scanned and saved">
            <span className="mini-card" style={{ ['--brand' as string]: top.brand }}>
              <i /><i /><i />
              <span className="gold-line" />
            </span>
            <span className="scan-status">
              <span className="s-reading">Scanning</span>
              <span className="s-done"><span className="s-tick"><Check size={11} strokeWidth={3.5} /></span>Saved</span>
            </span>
          </span>
        )}
      </div>

      <div className="deck-hint">
        <button type="button" onClick={() => swipe('left')} aria-label="Swipe left: save">Save</button>
        <span>Drag the card, or tap</span>
        <button type="button" className="hot" onClick={() => swipe('right')} aria-label="Swipe right: call first">Call first</button>
      </div>
    </div>
  )
}
