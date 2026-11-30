import { useRef, useState } from 'react'
import { Play } from 'lucide-react'
import './film.css'

const SRC = `${import.meta.env.BASE_URL}leadcard.mp4`

/** Product film: a cover with a play button; the video loads only when played. */
export default function FilmPlayer() {
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const ref = useRef<HTMLVideoElement>(null)

  return (
    <div className="film" id="film">
      {playing && !failed ? (
        <video
          ref={ref}
          className="film-video"
          src={SRC}
          controls
          autoPlay
          playsInline
          onError={() => setFailed(true)}
        />
      ) : (
        <button type="button" className="film-cover" onClick={() => setPlaying(true)} disabled={failed} aria-label="Play the LeadCard video">
          <span className="film-stripes" />
          <span className="film-inner">
            <span className="film-play"><Play size={26} fill="#fff" /></span>
            <span className="film-title">{failed ? 'Video coming soon' : 'Why I built LeadCard'}</span>
            <span className="film-sub">{failed ? 'Check back shortly.' : 'Mariam explains it in 75 seconds'}</span>
          </span>
        </button>
      )}
    </div>
  )
}
