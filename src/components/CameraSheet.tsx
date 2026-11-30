import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ImageUp, RefreshCw, X } from 'lucide-react'
import { CardSpotter, SAMPLE_PAD, SAMPLE_W, type Look } from './cardDetect'
import './camera.css'

export interface Shot { hi: string; lo: string }

/** Card frame, as a share of the preview width. Business cards are about 1.75 : 1. */
const CARD_W = 0.86
const CARD_RATIO = 1.75

function toJpeg(src: CanvasImageSource, sw: number, sh: number, sx: number, sy: number, max: number, q: number, mirror = false) {
  const scale = Math.min(1, max / Math.max(sw, sh))
  const c = document.createElement('canvas')
  c.width = Math.round(sw * scale)
  c.height = Math.round(sh * scale)
  const g = c.getContext('2d')!
  if (mirror) { g.translate(c.width, 0); g.scale(-1, 1) }
  g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', q)
}

/** Two copies of one photo: a sharp one for reading the card, a small one to store. */
function shots(src: CanvasImageSource, sw: number, sh: number, sx = 0, sy = 0, mirror = false): Shot {
  return { hi: toJpeg(src, sw, sh, sx, sy, 1600, 0.88, mirror), lo: toJpeg(src, sw, sh, sx, sy, 900, 0.72, mirror) }
}

export function fileToShot(file: File): Promise<Shot> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => { URL.revokeObjectURL(url); resolve(shots(img, img.naturalWidth, img.naturalHeight)) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This photo format can’t be opened. Take a new photo instead.')) }
    img.src = url
  })
}

export default function CameraSheet({ mode, title, onShot, onClose, extra }: {
  mode: 'selfie' | 'card'; title: string; onShot: (s: Shot) => void; onClose: () => void
  extra?: { label: string; onClick: () => void }
}) {
  const video = useRef<HTMLVideoElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [facing, setFacing] = useState<'user' | 'environment'>(mode === 'selfie' ? 'user' : 'environment')
  const [state, setState] = useState<'starting' | 'live' | 'blocked'>('starting')
  const [flash, setFlash] = useState(false)
  const [auto, setAuto] = useState(() => { try { return localStorage.getItem('lc-auto') !== 'off' } catch { return true } })
  const [look, setLook] = useState<Look | null>(null)
  const [progress, setProgress] = useState(0)
  const taken = useRef(false)

  useEffect(() => {
    let stream: MediaStream | undefined
    let stopped = false
    setState('starting')
    if (!navigator.mediaDevices?.getUserMedia) { setState('blocked'); return }
    navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    }).then((s) => {
      if (stopped) { s.getTracks().forEach((t) => t.stop()); return }
      stream = s
      const v = video.current!
      v.srcObject = s
      v.play().then(() => setState('live')).catch(() => setState('live'))
    }).catch(() => setState('blocked'))
    return () => { stopped = true; stream?.getTracks().forEach((t) => t.stop()) }
  }, [facing])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  const mirror = facing === 'user'

  // Auto-capture: look at the card area a few times a second and take the photo once a card is in the frame and steady.
  useEffect(() => {
    if (mode !== 'card' || !auto || state !== 'live') { setLook(null); setProgress(0); return }
    const spotter = new CardSpotter()
    const c = document.createElement('canvas')
    const g = c.getContext('2d', { willReadFrequently: true })!
    let steady = 0
    const NEED = 5
    const id = window.setInterval(() => {
      const v = video.current, box = stage.current
      if (!v || !box || !v.videoWidth || taken.current) return
      const vw = v.videoWidth, vh = v.videoHeight, bw = box.clientWidth, bh = box.clientHeight
      const sc = Math.max(bw / vw, bh / vh)
      const offX = (vw - bw / sc) / 2, offY = (vh - bh / sc) / 2
      const fw = bw * CARD_W * SAMPLE_PAD, fh = (bw * CARD_W) / CARD_RATIO * SAMPLE_PAD
      const sx = offX + (bw - fw) / 2 / sc, sy = offY + (bh - fh) / 2 / sc
      const w = SAMPLE_W, h = Math.round(SAMPLE_W * fh / fw)
      c.width = w; c.height = h
      g.drawImage(v, sx, sy, fw / sc, fh / sc, 0, 0, w, h)
      const r = spotter.check(g.getImageData(0, 0, w, h).data, w, h)
      setLook(r)
      steady = r.ok ? steady + 1 : r.sides >= 3 && r.detail ? Math.max(0, steady - 1) : 0
      setProgress(Math.min(1, steady / NEED))
      if (steady >= NEED) {
        taken.current = true
        try { navigator.vibrate?.(40) } catch { /* not supported */ }
        snap()
      }
    }, 140)
    return () => window.clearInterval(id)
  // snap reads refs only, so it does not need to be a dependency
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, auto, state])

  const toggleAuto = () => setAuto((a) => {
    try { localStorage.setItem('lc-auto', a ? 'off' : 'on') } catch { /* private mode */ }
    return !a
  })

  const found = !!look && look.sides >= 3 && look.detail
  const hint = !auto ? 'Fit the card inside the frame'
    : !look || look.sides < 3 ? 'Fit the card inside the frame'
    : !look.detail ? 'Move closer to the card'
    : !look.sharp ? 'Hold still, focusing…'
    : progress >= 1 ? 'Got it' : 'Card found, hold steady'

  const snap = () => {
    const v = video.current, box = stage.current
    if (!v || !box || !v.videoWidth) return
    const vw = v.videoWidth, vh = v.videoHeight
    const bw = box.clientWidth, bh = box.clientHeight
    // The preview fills the box (object-fit: cover). Work out which part of the video is visible.
    const s = Math.max(bw / vw, bh / vh)
    const visW = bw / s, visH = bh / s
    const offX = (vw - visW) / 2, offY = (vh - visH) / 2
    setFlash(true)
    setTimeout(() => setFlash(false), 180)
    if (mode === 'card') {
      // Keep only what is inside the card frame, with a small margin so edges aren't cut off.
      const fw = bw * CARD_W * 1.06, fh = (bw * CARD_W) / CARD_RATIO * 1.12
      const fx = (bw - fw) / 2, fy = (bh - fh) / 2
      let sx = offX + fx / s
      if (mirror) sx = vw - sx - fw / s
      onShot(shots(v, fw / s, fh / s, sx, offY + fy / s, mirror))
    } else {
      onShot(shots(v, visW, visH, offX, offY, mirror))
    }
  }

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) onShot(await fileToShot(f))
  }

  return (
    <div className="cam" role="dialog" aria-modal="true" aria-label={title}>
      <div className="cam-top">
        <button className="cam-btn" onClick={onClose} aria-label="Close camera"><X size={24} /></button>
        <span className="cam-title">{title}</span>
        <div className="cam-right">
          {mode === 'card' && (
            <button className={`cam-auto ${auto ? 'on' : ''}`} onClick={toggleAuto} aria-pressed={auto}>Auto</button>
          )}
          <button className="cam-btn" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} aria-label="Switch camera"><RefreshCw size={22} /></button>
        </div>
      </div>

      <div className={`cam-stage ${mode}`} ref={stage}>
        <video ref={video} playsInline muted className={mirror ? 'mirror' : ''} />
        {mode === 'card' && state === 'live' && (
          <div className={`cam-frame ${found ? 'found' : ''}`} style={{ width: `${CARD_W * 100}%` }}>
            <i /><i /><i /><i />
            <span aria-live="polite">{hint}</span>
          </div>
        )}
        {state === 'starting' && <p className="cam-msg">Opening camera…</p>}
        {state === 'blocked' && (
          <div className="cam-msg">
            <b>Camera is blocked</b>
            <span>Allow camera access for this site in your browser settings, or pick a photo from your gallery.</span>
          </div>
        )}
        {flash && <div className="cam-flash" />}
      </div>

      <div className="cam-bar">
        <label className="cam-side">
          <ImageUp size={22} />
          <span>Gallery</span>
          <input type="file" accept="image/*" onChange={upload} />
        </label>
        <button className="cam-shutter" onClick={snap} disabled={state !== 'live'} aria-label="Take photo"
          style={{ ['--p' as string]: progress }}>
          {mode === 'card' && auto && <svg className="cam-ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="37" pathLength="1" /></svg>}
          <span />
        </button>
        {extra ? <button className="cam-extra" onClick={extra.onClick}>{extra.label}</button> : <span className="cam-side" aria-hidden="true" />}
      </div>
    </div>
  )
}
