// The digital clock on the desk, and what the sky outside looks like at a given hour. It always keeps the
// visitor's own time. The light starts from that time too, but can be moved on by hand, which leaves the clock alone.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const HOUR = 3600e3
const smooth = THREE.MathUtils.smoothstep

// day: 0 to 1 daylight; night: 0 to 1 once the sunset is over. Between the two is dusk or dawn.
export function skyAt(h) {
  return {
    day: smooth(h, 5.9, 7.1) * (1 - smooth(h, 16.9, 18.1)),
    night: h < 12 ? 1 - smooth(h, 4.9, 5.8) : smooth(h, 18.7, 19.6),
  }
}
// Where the sun stands in the window view, how strong it is, and how low and red. It climbs out of sight by mid-morning
// and comes back down before sunset.
export function sunAt(h, out) {
  const am = h < 13, t = am ? (h - 6) / 3.2 : (18.7 - h) / 2.2
  const x = am ? 1.74 + 0.6 * t : 1.93 + 0.4 * t, y = 0.94 + 1.22 * t
  return out.set(x, y, smooth(y, 0.86, 1.02) * (1 - smooth(y, 2.55, 2.95)), 1 - smooth(t, 0.12, 0.95))
}
export const HOURS = { day: 7.75, afternoon: 13.5, evening: 18.25, night: 22 }

export function createTime(start) {
  let offset = 0
  const hours = () => { const d = new Date(Date.now() + offset); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 }
  const jump = (h) => { offset += (h - hours()) * HOUR }
  if (start in HOURS) jump(HOURS[start])
  return {
    hours, jump, // of the light
    get moved() { return Math.abs(offset) > 1000 },
    now() { offset = 0 },
    date: () => new Date(), // of the clock
    text() { return new Date().toTimeString().slice(0, 5) },
    phase() { const s = skyAt(hours()); return s.day > 0.5 ? (hours() < 11.5 ? 'day' : 'afternoon') : s.night > 0.5 ? 'night' : 'evening' },
  }
}

// Seven segments: top, top right, bottom right, bottom, bottom left, top left, middle.
const DIGITS = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011']
const W = 640, H = 280
function digit(g, x, n) {
  const w = 104, h = 192, y = 44, t = 22, half = h / 2
  const bar = (px, py, len, tall) => { // a hexagonal segment
    const e = t / 2
    g.beginPath()
    const pts = tall ? [[0, e], [e, 0], [t, e], [t, len - e], [e, len], [0, len - e]] : [[e, 0], [len - e, 0], [len, e], [len - e, t], [e, t], [0, e]]
    pts.forEach(([a, b], i) => (i ? g.lineTo(px + a, py + b) : g.moveTo(px + a, py + b)))
    g.fill()
  }
  const s = [[12, 0, w - 24], [w - t, 12, half - 14, 1], [w - t, half + 2, half - 14, 1], [12, h - t, w - 24], [0, half + 2, half - 14, 1], [0, 12, half - 14, 1], [12, half - t / 2, w - 24]]
  s.forEach(([a, b, len, tall], i) => {
    g.fillStyle = DIGITS[n][i] === '1' ? '#ffa63a' : 'rgba(255,150,50,.055)'
    bar(x + a, y + b, len, tall)
  })
}

export function createClock(std, contactShadow) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const group = new THREE.Group()
  const add = (geo, mat, x, y, z) => {
    const o = new THREE.Mesh(geo, mat)
    o.position.set(x, y, z)
    group.add(o)
    return o
  }
  const BW = 0.114, BH = 0.058, BD = 0.042
  group.add(contactShadow(BW * 1.5, BD * 2.1))
  const body = add(new RoundedBoxGeometry(BW, BH, BD, 6, 0.006), std({ color: '#4a2c18', roughness: 0.42 }), 0, BH / 2 + 0.0008, 0)
  add(new RoundedBoxGeometry(BW - 0.008, BH - 0.008, 0.004, 4, 0.0018), std({ color: '#d09a4a', metalness: 1, roughness: 0.3 }), 0, BH / 2 + 0.0008, BD / 2 - 0.001)
  const face = add(new THREE.PlaneGeometry(BW - 0.0105, BH - 0.0105), new THREE.MeshBasicMaterial({ map: tex }), 0, BH / 2 + 0.0008, BD / 2 + 0.00115)
  add(new RoundedBoxGeometry(0.03, 0.003, 0.012, 3, 0.0014), std({ color: '#d09a4a', metalness: 1, roughness: 0.3 }), 0, BH + 0.0016, 0)

  // the digits light the desk just in front of them
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const q = c.getContext('2d'), fall = q.createRadialGradient(32, 32, 0, 32, 32, 32)
  fall.addColorStop(0, 'rgba(255,150,50,.75)')
  fall.addColorStop(1, 'rgba(255,150,50,0)')
  q.fillStyle = fall
  q.fillRect(0, 0, 64, 64)
  const pool = add(new THREE.PlaneGeometry(0.15, 0.085), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0.0016, BD / 2 + 0.014)
  pool.rotation.x = -Math.PI / 2

  let drawn = ''
  return {
    group, body, face,
    update(date, day) {
      pool.material.opacity = 0.34 * (1 - day)
      const text = date.toTimeString().slice(0, 5), colon = date.getMilliseconds() < 500, key = text + colon
      if (key === drawn) return
      drawn = key
      g.fillStyle = '#0c0705'
      g.fillRect(0, 0, W, H)
      ;[36, 166, 370, 500].forEach((x, i) => digit(g, x, Number(text[i < 2 ? i : i + 1])))
      g.fillStyle = colon ? '#ffa63a' : 'rgba(255,150,50,.08)'
      for (const y of [104, 164]) g.fillRect(309, y, 22, 22)
      tex.needsUpdate = true
    },
  }
}
