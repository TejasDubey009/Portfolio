// The numbered poster spaces and the small labels around the desk. The render has someone else's prints baked in, so each
// of these is a flat print laid just in front of the original. Space 1 shows posters/1.jpg (or png, webp) and so on;
// a space with no picture yet shows its number.
import * as THREE from 'three'

const SANS = '"Public Sans", system-ui, sans-serif'

// Everything is drawn 100 units wide; h is the height in the same units.
const line = (g, color, width, trace) => {
  g.strokeStyle = color
  g.lineWidth = width
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  trace()
  g.stroke()
}
const paper = (g, h, color) => {
  g.fillStyle = color
  g.fillRect(-1, -1, 102, h + 2)
}

const files = import.meta.glob('/posters/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { query: '?url', import: 'default', eager: true })
export const PICTURES = Object.fromEntries(Object.entries(files).map(([path, src]) => [path.split('/').pop().replace(/\.\w+$/, ''), src]))

const load = (src) => new Promise((done) => {
  const i = new Image()
  i.onload = () => done(i)
  i.onerror = () => done(null)
  i.src = src
})

function tape(g) {
  g.fillStyle = 'rgba(226,212,182,.95)'
  for (const s of [-1, 1]) {
    g.save()
    g.translate(s < 0 ? 0 : 100, 0)
    g.rotate(s * 0.62)
    g.fillRect(-8, -3.2, 16, 6.4)
    g.restore()
  }
}

const space = (n, fix = () => {}) => async (g, h) => {
  paper(g, h, '#e6d6ba')
  const i = PICTURES[n] && (await load(PICTURES[n]))
  if (i) { // fill the space without stretching: whatever does not fit is cropped evenly
    const k = Math.max(100 / i.width, h / i.height)
    g.drawImage(i, (100 - i.width * k) / 2, (h - i.height * k) / 2, i.width * k, i.height * k)
  } else {
    g.setLineDash([3, 2.4])
    line(g, 'rgba(70,48,24,.5)', 0.7, () => g.rect(7, 7, 86, h - 14))
    g.setLineDash([])
    g.fillStyle = 'rgba(70,48,24,.82)'
    g.font = `800 52px ${SANS}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(n, 50, h * 0.52)
  }
  fix(g)
}

const blank = (g, h) => {
  paper(g, h, '#efe9dc')
  line(g, 'rgba(90,75,50,.16)', 0.8, () => g.rect(0, 0, 100, h))
}

const label = (text, size) => (g, h) => {
  paper(g, h, '#3a352c')
  g.fillStyle = '#f3ead6'
  g.font = `700 ${h * size}px ${SANS}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 50, h * 0.54)
}

// x, y, z and size in the render's own metres; turn is clockwise as seen from the chair; flat lies on a surface.
// lit is how bright the spot is in the evening and by day, compared with the wall.
const poster = (n, at, fix) => ({ ...at, lit: PICTURES[n] ? [1.8, 1.12] : undefined, draw: space(n, fix) })
const PRINTS = [
  poster(1, { x: -1.0, z: 1.62, w: 0.4, h: 0.5 }, tape),
  poster(2, { x: -0.47, z: 1.6, w: 0.36, h: 0.509 }, tape),
  poster(3, { x: 0.42, z: 1.7, w: 0.3, h: 0.375 }, tape),
  poster(4, { x: -0.1, z: 1.83, w: 0.17, h: 0.2125, turn: 0.07 }),
  poster(5, { x: 0.02, z: 1.57, w: 0.17, h: 0.2125, turn: -0.06 }),
  poster(6, { x: 0.19, z: 1.405, w: 0.15, h: 0.1875, turn: 0.04 }),
  poster(7, { x: 0.43, z: 1.405, w: 0.16, h: 0.2, turn: 0.05 }),
  poster(8, { x: -0.74, z: 1.212, w: 0.17, h: 0.2125, turn: -0.08 }),
  { x: -0.6, y: 0.19, z: 0.7793, w: 0.2, h: 0.25, turn: -0.25, flat: true, lit: [2.7, 1.12], draw: blank },
  { x: -0.2, y: 0.52, z: 0.0825, w: 0.19, h: 0.26, turn: -0.1, flat: true, lit: [0.3, 0.5], draw: blank },
  { x: -0.245, y: 0.3185, z: 0.94, w: 0.057, h: 0.083, turn: 0.12, lit: [1.5, 1], draw: blank },
  { x: -0.18, y: 0.327, z: 0.8475, w: 0.056, h: 0.017, draw: label('tejaswi', 0.72) },
  { x: 0.42, y: 0.2965, z: 1.163, w: 0.082, h: 0.015, draw: label('TD-486 TURBO', 0.62) },
]

export function createWall(scene, anisotropy) {
  const waits = []
  const mats = PRINTS.map((p) => {
    const canvas = document.createElement('canvas')
    canvas.width = p.w > 0.25 ? 1200 : 800
    canvas.height = Math.round((canvas.width * p.h) / p.w)
    const g = canvas.getContext('2d')
    // a clear hairline round the edge, so the texture filter softens it and it never looks jagged
    g.beginPath()
    g.rect(3, 3, canvas.width - 6, canvas.height - 6)
    g.clip()
    g.scale(canvas.width / 100, canvas.width / 100)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = anisotropy
    waits.push(Promise.resolve(p.draw(g, (100 * p.h) / p.w)).then(() => { tex.needsUpdate = true }))
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    const o = new THREE.Mesh(new THREE.PlaneGeometry(p.w * 1.015, p.h * 1.015), mat)
    o.position.set(p.x, p.z, -(p.y ?? 0.7915))
    if (p.flat) o.rotation.set(-Math.PI / 2, 0, -p.turn)
    else o.rotation.z = -(p.turn ?? 0)
    scene.add(o)
    return { mat, lit: p.lit ?? [1, 1] }
  })
  const eve = new THREE.Color(0.2, 0.115, 0.048), day = new THREE.Color(0.74, 0.71, 0.66)
  return {
    ready: Promise.all(waits),
    update(d) { for (const { mat, lit } of mats) mat.color.copy(eve).lerp(day, d).multiplyScalar(lit[0] + (lit[1] - lit[0]) * d) },
  }
}
