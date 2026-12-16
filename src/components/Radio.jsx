import { useEffect, useRef, useState } from 'react'
import { hero } from '../data/site'
import { play } from './sound'

const desk = (name) => `${import.meta.env.BASE_URL}desk/${name}.webp`
const src = (path) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`

// The desk radio: the body switches it on and off, the tuning knob moves to the
// next station through a burst of static, and the card shows what is on air.
export default function Radio({ style }) {
  const { stations, playlist } = hero
  const audio = useRef(null)
  const [on, setOn] = useState(false)
  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [signal, setSignal] = useState(true)
  const station = stations[index]

  // One audio element for the life of the page.
  useEffect(() => {
    const el = new Audio()
    el.loop = true
    el.volume = 0.55
    el.preload = 'none'
    const tick = () => setProgress(el.duration ? el.currentTime / el.duration : 0)
    const lost = () => setSignal(false)
    el.addEventListener('timeupdate', tick)
    el.addEventListener('error', lost)
    audio.current = el
    return () => {
      el.pause()
      el.removeEventListener('timeupdate', tick)
      el.removeEventListener('error', lost)
    }
  }, [])

  const tuneTo = (i, start) => {
    const el = audio.current
    setSignal(true)
    setProgress(0)
    el.src = src(stations[i].src)
    if (start) el.play().catch(() => setSignal(false))
  }

  const power = () => {
    const el = audio.current
    if (on) {
      play('clunk')
      el.pause()
      setOn(false)
      return
    }
    play('tune')
    setOn(true)
    if (!el.src) tuneTo(index, true)
    else el.play().catch(() => setSignal(false))
  }

  const nextStation = () => {
    const next = (index + 1) % stations.length
    play('static')
    setIndex(next)
    audio.current.pause()
    // Let the static wash over before the next station comes in.
    window.setTimeout(() => tuneTo(next, on), on ? 450 : 0)
  }

  return (
    <div className="desk__item desk__player" style={style}>
      <div className="desk__radio-wrap">
        <button
          type="button"
          className={`desk__radio${on ? ' is-playing' : ''}`}
          aria-pressed={on}
          aria-label={on ? 'Turn the radio off' : 'Turn the radio on'}
          onClick={power}
        >
          <img src={desk('radio')} alt="" draggable="false" />
        </button>
        <button type="button" className="desk__dial" aria-label={`Next station (now ${station.freq} ${station.name})`} onClick={nextStation} />
      </div>

      <div className={`desk__track${on ? ' is-playing' : ''}`} aria-live="polite">
        <span className="desk__track-state">
          {on ? (signal ? 'On air' : 'No signal') : 'Off'} · {station.freq} FM
        </span>
        <b>{station.title}</b>
        <span>
          {station.artist} · {station.name}
        </span>
        <span className="desk__track-row">
          <button type="button" className="desk__track-next" onClick={nextStation}>
            Next station ›
          </button>
          {playlist && (
            <a className="desk__track-next" href={playlist} target="_blank" rel="noreferrer">
              My playlist ↗
            </a>
          )}
        </span>
        <i className="desk__track-bar" style={{ '--progress': `${Math.round(progress * 100)}%` }} aria-hidden="true" />
      </div>
    </div>
  )
}
