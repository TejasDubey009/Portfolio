import { useEffect, useRef, useState } from 'react'
import { hero, images } from '../data/site'
import { play } from './sound'
import Radio from './Radio'

const desk = (name) => `${import.meta.env.BASE_URL}desk/${name}.webp`

// The objects that move when the desk is messed up.
const MOVABLE = ['sheet', 'notebook', 'page', 'lamp', 'pen', 'lighter', 'hourglass', 'keys', 'player', 'sticky', 'camera', 'plant']

const ICONS = {
  mess: 'M7 9h9v6a4 4 0 0 1-4 4h-1a4 4 0 0 1-4-4V9Zm9 1.5h1.5a2 2 0 0 1 0 4H16M9.5 4.5c-.6.8.6 1.6 0 2.4M12.5 4.5c-.6.8.6 1.6 0 2.4',
  tidy: 'M12 3v8m-5 1h10l1.5 8H5.5L7 12Zm2 3.5L8.5 20M12 15.5V20m3-4.5.5 4.5',
  draw: 'm15.5 4.5 4 4L9 19H5v-4L15.5 4.5Zm-2 2 4 4',
}

// A pencil layer over the desk: draws while the pointer is down.
function useSketch(active) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return undefined
    const fit = () => {
      const ratio = window.devicePixelRatio || 1
      const { width, height } = canvas.getBoundingClientRect()
      if (canvas.width === Math.round(width * ratio) && canvas.height === Math.round(height * ratio)) return
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      const ctx = canvas.getContext('2d')
      ctx.scale(ratio, ratio)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 2.2
      ctx.strokeStyle = '#3e3e42'
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !active) return undefined
    const ctx = canvas.getContext('2d')
    let last = null
    const at = (e) => {
      const r = canvas.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    const down = (e) => {
      last = at(e)
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e) => {
      if (!last) return
      const next = at(e)
      ctx.beginPath()
      ctx.moveTo(...last)
      ctx.lineTo(...next)
      ctx.stroke()
      last = next
    }
    const up = () => {
      last = null
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
  }, [active])

  const clear = () => {
    const canvas = ref.current
    canvas?.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
  }
  return [ref, clear]
}

// How far each object may wander in messy mode: [x px, y px, degrees]. The
// radio and its card stay nearly upright so the card stays readable.
// The lamp sits at the top edge and the hourglass and keys at the bottom, so
// they only move a little up and down or they would leave the hero.
const REACH = {
  player: [40, 24, 7],
  sticky: [60, 40, 18],
  camera: [80, 50, 24],
  plant: [50, 20, 8],
  lamp: [100, 30, 30],
  hourglass: [100, 30, 30],
  keys: [100, 30, 30],
}
const DEFAULT_REACH = [120, 90, 50]

const scatter = () =>
  Object.fromEntries(
    MOVABLE.map((name) => {
      const [x, y, r] = REACH[name] ?? DEFAULT_REACH
      return [
        name,
        {
          '--mx': `${Math.round((Math.random() - 0.5) * x)}px`,
          '--my': `${Math.round((Math.random() - 0.5) * y)}px`,
          '--mr': `${Math.round((Math.random() - 0.5) * r)}deg`,
        },
      ]
    }),
  )

// A desk seen from above, with the name in the middle and real objects around
// it (photo cut-outs in public/desk). The toolbar messes the desk up, tidies
// it, or lets you draw on it; every object answers a click with a sound.
export default function Hero() {
  const [mode, setMode] = useState(null)
  const [mess, setMess] = useState({})
  const [lampOn, setLampOn] = useState(true)
  const [lit, setLit] = useState(false)
  const [flash, setFlash] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [pour, setPour] = useState(0)
  const [jingle, setJingle] = useState(0)
  const [sketchRef, clearSketch] = useSketch(mode === 'draw')
  // Once one tooltip has shown, the next ones open without waiting.
  const [warm, setWarm] = useState(false)
  const warmTimer = useRef(0)

  const pick = (id) => {
    if (id === 'mess') {
      play('paper')
      setMess(scatter())
      setMode('mess')
      return
    }
    if (id === 'tidy') {
      play('paper')
      clearSketch()
    } else {
      play('pen')
    }
    setMode((current) => (current === id ? null : id))
  }

  // M, T and D work the toolbar from the keyboard.
  const pickRef = useRef(pick)
  pickRef.current = pick
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.target.closest?.('input, textarea, [contenteditable]')) return
      const tool = hero.tools.find((t) => t.key.toLowerCase() === e.key.toLowerCase())
      if (tool) pickRef.current(tool.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const active = hero.tools.findIndex((t) => t.id === mode)

  // Messy offsets only apply while the desk is in messy mode.
  const moved = (name) => (mode === 'mess' ? mess[name] : undefined)

  return (
    <header className={`hero desk${lampOn ? ' is-lamp-on' : ''}${mode ? ` is-${mode}` : ''}`}>
      <span className="anchor" id="home" />
      {flash > 0 && <div className="desk__flash" key={flash} aria-hidden="true" onAnimationEnd={() => setFlash(0)} />}

      {/* Left: paper underneath, then the things resting on it. Positions are
          percentages of the cluster, so the arrangement scales as one. */}
      <div className="desk__cluster desk__cluster--left">
        <div className="desk__glow" aria-hidden="true" />

        <div className="desk__item desk__sheet" style={moved('sheet')} aria-hidden="true">
          <img src={desk('sheet')} alt="" draggable="false" />
          <img className="desk__sheet-clip" src={desk('clip')} alt="" draggable="false" />
        </div>

        <button type="button" className="desk__item desk__notebook" style={moved('notebook')} aria-label="Notebook" onClick={() => play('paper')}>
          <img src={desk('notebook')} alt="" draggable="false" />
          <img className="desk__stain" src={desk('coffee-1')} alt="" aria-hidden="true" />
        </button>

        <button type="button" className="desk__item desk__page" style={moved('page')} aria-label="Torn book page" onClick={() => play('paper')}>
          <img src={desk('page')} alt="" draggable="false" />
          <span className="desk__highlight" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="desk__item desk__lamp"
          style={moved('lamp')}
          aria-pressed={lampOn}
          aria-label={lampOn ? 'Turn the lamp off' : 'Turn the lamp on'}
          onClick={() => {
            play('switch')
            setLampOn((v) => !v)
          }}
        >
          <img src={desk('lamp')} alt="" draggable="false" />
        </button>

        <button type="button" className="desk__item desk__pen" style={moved('pen')} aria-label="Click the pen" onClick={() => play('pen')}>
          <img src={desk('pen')} alt="" draggable="false" />
        </button>

        <button
          type="button"
          className="desk__item desk__lighter"
          style={moved('lighter')}
          aria-pressed={lit}
          aria-label={lit ? 'Close the lighter' : 'Light the lighter'}
          onClick={() => {
            play(lit ? 'tap' : 'spark')
            setLit((v) => !v)
          }}
        >
          {lit && <span className="desk__flame" aria-hidden="true" />}
          <img src={desk('lighter')} alt="" draggable="false" />
        </button>

        {/* Flips over on click; a stream of sand pours through the neck for a while. */}
        <button
          type="button"
          className="desk__item desk__hourglass"
          style={moved('hourglass')}
          aria-label="Flip the hourglass"
          onClick={() => {
            play('flip')
            setFlipped((v) => !v)
            setPour((n) => n + 1)
          }}
        >
          <span className={`desk__hourglass-body${flipped ? ' is-flipped' : ''}`}>
            <img src={desk('hourglass')} alt="" draggable="false" />
            {pour > 0 && <i className="desk__sand" key={pour} aria-hidden="true" />}
          </span>
        </button>
      </div>

      {/* Right: the radio and its tag, the sticky note, the camera and the plant. */}
      <div className="desk__cluster desk__cluster--right">
        <Radio style={moved('player')} />

        <div className="desk__item desk__sticky" style={moved('sticky')} aria-hidden="true">
          <img className="desk__sticky-clip" src={desk('clip')} alt="" draggable="false" />
          {hero.sticky.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>

        <button
          type="button"
          className="desk__item desk__camera"
          style={moved('camera')}
          aria-label="Take a photo"
          onClick={() => {
            play('shutter')
            setFlash((n) => n + 1)
          }}
        >
          <img src={desk('camera')} alt="" draggable="false" />
        </button>

        <button type="button" className="desk__item desk__plant" style={moved('plant')} aria-label="Chamomile in a pot" onClick={() => play('paper')}>
          <img src={desk('plant')} alt="" draggable="false" />
        </button>

        {/* Swings from its ring and jingles on click. */}
        <button
          type="button"
          className="desk__item desk__keys"
          style={moved('keys')}
          aria-label="Jingle the keys"
          onClick={() => {
            play('jingle')
            setJingle((n) => n + 1)
          }}
        >
          <img src={desk('keys')} alt="" draggable="false" key={jingle} className={jingle ? 'is-jingling' : undefined} />
        </button>
      </div>

      <canvas ref={sketchRef} className="desk__sketch" aria-hidden="true" />

      <div className="hero__content">
        <div className="hero__photo">
          <img src={images.profile} alt="Tejaswi Dubey" width="150" height="150" loading="eager" decoding="async" />
        </div>
        <h1 className="hero__name">
          {/* Mrs Saint Delafield's j reads as an f, so that one letter borrows a sister font's j. */}
          {hero.name.split(/(j)/).map((s, i) => (s === 'j' ? <span key={i} className="hero__j">j</span> : s))}
        </h1>
        <p className="hero__title">{hero.title}</p>
        <p className="hero__subtitle">{hero.subtitle}</p>
        <p className="hero__lede">{hero.lede}</p>
      </div>

      <div
        className={`desk__tools${warm ? ' is-warm' : ''}`}
        role="toolbar"
        aria-label="Desk tools"
        onMouseLeave={() => {
          clearTimeout(warmTimer.current)
          setWarm(false)
        }}
      >
        <span className="desk__tool-pill" style={{ '--i': Math.max(active, 0), opacity: active < 0 ? 0 : 1 }} aria-hidden="true" />
        {hero.tools.map((tool) => (
          <button
            type="button"
            key={tool.id}
            className={`desk__tool${mode === tool.id ? ' is-on' : ''}`}
            aria-pressed={mode === tool.id}
            aria-label={tool.label}
            aria-keyshortcuts={tool.key}
            onClick={() => pick(tool.id)}
            onMouseEnter={() => {
              warmTimer.current = setTimeout(() => setWarm(true), 400)
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONS[tool.id]} />
            </svg>
            <span className="desk__tool-tip">
              {tool.label} <kbd>{tool.key}</kbd>
            </span>
          </button>
        ))}
      </div>

      <a className="hero__down" href="#cooking" aria-label="Scroll to what I'm working on">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m7 7 5 5 5-5M7 12l5 5 5-5" />
        </svg>
      </a>
    </header>
  )
}
