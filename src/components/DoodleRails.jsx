import { useRef, useState } from 'react'
import { m as motion, useScroll, useTransform } from 'framer-motion'
import { doodles } from '../data/site'
import { play } from './sound'

// Linocut stamps: a terracotta block with the drawing carved out of it, so the
// page shows through the lines. A shared filter roughens the edges and adds
// print grain. All drawn on a 64-unit grid.
const SHAPES = {
  square: <rect x="3" y="3" width="58" height="58" rx="11" fill="#fff" />,
  frame: (
    <>
      <rect x="3" y="3" width="58" height="58" rx="5" fill="#fff" />
      <rect x="9" y="9" width="46" height="46" rx="3" fill="none" stroke="#000" strokeWidth="2.2" />
      <path d="M9 18h9V9M46 9v9h9M55 46h-9v9M18 55v-9H9" fill="none" stroke="#000" strokeWidth="2" />
    </>
  ),
  diamond: <rect x="10.5" y="10.5" width="43" height="43" rx="4" fill="#fff" transform="rotate(45 32 32)" />,
}

const MOTIFS = {
  // त, for Tejaswi: the headline bar, the curl and the stem.
  ta: (
    <g strokeWidth="5">
      <path d="M12 19c9-1 27 1 40-.5" />
      <path d="M43 19c-.5 10 .5 21-.5 32" />
      <path d="M42.5 31c-8-3.5-18-2-19 5s9 8.5 13 4.5" />
    </g>
  ),
  chai: (
    <g strokeWidth="2.6">
      <path d="M22 24h20l-3 22c-1.5 2.5-12.5 2.5-14 0Z" />
      <path d="M23.5 31h17" />
      <path d="M27 36v6M32 36v7M37 36v6" strokeWidth="2" />
      <path d="M28 20c-2.5-3 2.5-4 0-8M35 20c-2.5-3 2.5-4 0-8" />
    </g>
  ),
  window: (
    <g strokeWidth="2.8">
      <path d="M11 13h42v38H11Z" />
      <path d="M11 21h42" />
      <circle cx="16" cy="17" r="1.4" fill="#000" stroke="none" />
      <circle cx="21" cy="17" r="1.4" fill="#000" stroke="none" />
      <circle cx="26" cy="17" r="1.4" fill="#000" stroke="none" />
      <path d="m23 30-6 6 6 6M41 30l6 6-6 6M35 28l-6 16" />
    </g>
  ),
  marigold: (
    <g strokeWidth="2.4">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <ellipse key={a} cx="32" cy="18" rx="4.5" ry="7" transform={`rotate(${a} 32 27)`} />
      ))}
      <circle cx="32" cy="27" r="4.5" fill="#000" />
      <path d="M32 40v16M32 49c-5-1-9-4-10-8M32 52c5-1 8-4 9-8" />
    </g>
  ),
  rocket: (
    <g strokeWidth="2.6">
      <path d="M32 17c6 5 8 12 6.5 20l-3 4h-7l-3-4c-1.5-8 .5-15 6.5-20Z" />
      <circle cx="32" cy="29" r="2.8" />
      <path d="m26 36-4 6 5-1M38 36l4 6-5-1M30 44l2 5 2-5" />
    </g>
  ),
  kite: (
    <g strokeWidth="2.4">
      <path d="M32 18l11 13-11 15-11-15Z" />
      <path d="M32 18v28M21 31h22" />
      <path d="M32 46c-3 3 3 5 0 8" />
    </g>
  ),
  moon: (
    <g strokeWidth="2.6">
      <path d="M36 12a12 12 0 1 0 9 19 10 10 0 1 1-9-19Z" fill="#000" />
      <path d="M14 47h22v-9H14ZM10 51h30" />
      <path d="M46 12l1.2 2.8 2.8 1.2-2.8 1.2L46 20l-1.2-2.8-2.8-1.2 2.8-1.2Z" fill="#000" stroke="none" />
    </g>
  ),
  lotus: (
    <g strokeWidth="2.4">
      <path d="M32 18c6 6 6 16 0 24-6-8-6-18 0-24Z" />
      <path d="M30 41c-8 0-14-6-15-14 7 0 12 4 15 10M34 41c8 0 14-6 15-14-7 0-12 4-15 10" />
      <path d="M17 46h30M22 50h20" />
    </g>
  ),
}

function Sprite() {
  return (
    <svg className="rails__sprite" aria-hidden="true" focusable="false">
      <defs>
        <filter id="stamp-print" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="4" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="3.6" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="1" seed="9" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 4.85" result="speckle" />
          <feComposite in="rough" in2="speckle" operator="in" />
        </filter>
        {doodles.map((d) => (
          <mask id={`stamp-${d.icon}`} key={d.icon} maskContentUnits="userSpaceOnUse">
            {SHAPES[d.shape]}
            <g fill="none" stroke="#000" strokeLinecap="round" strokeLinejoin="round">
              {MOTIFS[d.icon]}
            </g>
          </mask>
        ))}
      </defs>
    </svg>
  )
}

const TILE = 52
const GAP = 12
const CYCLE = (TILE + GAP) * 8 // one run of the eight stamps

function Rail({ side, items, y }) {
  const [popped, setPopped] = useState(null)
  const timer = useRef(0)

  const press = (key) => {
    play('stamp')
    setPopped(key)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setPopped(null), 1600)
  }

  // Four runs cover the tallest screens with one run to spare while it scrolls.
  const tiles = Array.from({ length: 4 }, (_, run) => items.map((item) => ({ ...item, key: `${run}-${item.icon}` }))).flat()

  return (
    <div className={`rails__col rails__col--${side}`} aria-hidden="true">
      <motion.div className="rails__track" style={{ y }}>
        {tiles.map((tile) => (
          <button
            type="button"
            tabIndex={-1}
            key={tile.key}
            className={`rails__tile${popped === tile.key ? ' is-popped' : ''}`}
            onClick={() => press(tile.key)}
          >
            <svg viewBox="0 0 64 64">
              <rect width="64" height="64" fill="currentColor" mask={`url(#stamp-${tile.icon})`} filter="url(#stamp-print)" />
            </svg>
            <span className="rails__label">{tile.label}</span>
          </button>
        ))}
      </motion.div>
    </div>
  )
}

// Two columns of stamps down the screen edges. They drift with the scroll,
// show a note on hover, and press in with a thump when clicked.
export default function DoodleRails() {
  const { scrollY } = useScroll()
  const left = useTransform(scrollY, (v) => -((v * 0.5) % CYCLE))
  const right = useTransform(scrollY, (v) => -CYCLE + ((v * 0.5) % CYCLE))
  const half = doodles.length / 2

  return (
    <div className="rails">
      <Sprite />
      <Rail side="left" items={doodles} y={left} />
      <Rail side="right" items={[...doodles.slice(half), ...doodles.slice(0, half)]} y={right} />
    </div>
  )
}
