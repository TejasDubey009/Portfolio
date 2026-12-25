// Crumpled papers lying about. Click one and it comes up, opens and can be read; click again and it is crumpled up and
// dropped back. The movement was simulated once, as a stiff sheet squeezed inside a closing ball, and is played from
// public/room/paper.crumple: 22 moments from flat to ball, then the same sheet let go of, with the creases it kept.
// The fine folds, too small for the mesh, are a picture of light falling on them from the same side (creases.webp).
import * as THREE from 'three'

const files = import.meta.glob('/papers/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { query: '?url', import: 'default', eager: true })
const texts = import.meta.glob('/papers/*.txt', { query: '?raw', import: 'default', eager: true })
const named = (set, n) => Object.entries(set).find(([path]) => path.split('/').pop().replace(/\.\w+$/, '') === String(n))?.[1]

const W = 0.21, H = 0.28, NX = 60, NY = 80, N = 61 * 81, TIMES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 33]
const OPEN = 1.9 // where the opening stops: a little short of flat, with the corners still turned back
const HAND = 'Caveat, "Segoe Print", "Bradley Hand", cursive'
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }

// Unpack the recorded movement: numbers stored as differences, low bytes first and then high bytes, so that they squeeze well.
async function recording() {
  const res = await fetch('/room/paper.crumple')
  if (!res.ok) throw new Error(`paper.crumple: ${res.status}`)
  const raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = raw.length / 2, frames = []
  let last = new Int32Array(N * 3)
  for (let f = 0; f < n / (N * 3); f++) {
    const now = new Int32Array(N * 3)
    for (let a = 0; a < 3; a++) {
      let row = 0
      for (let i = 0; i < N; i++) {
        const q = (f * 3 + a) * N + i, d = ((raw[q] | (raw[q + n] << 8)) << 16) >> 16
        row = i % 61 ? row + d : d // along a row each number is the step from its neighbour
        now[i * 3 + a] = last[i * 3 + a] + row
      }
    }
    frames.push(Float32Array.from(now, (v) => (v / 32767) * 0.2))
    last = now
  }
  return { opened: frames.pop(), frames }
}

const folds = new Image()
folds.src = '/room/creases.webp'
const PALE = 0.78 // how light a flat spot is in that picture

async function write(g, n) {
  const words = await page(g, n)
  await folds.decode().then(() => {
    g.globalCompositeOperation = 'multiply'
    g.drawImage(folds, 0, 0, g.canvas.width, g.canvas.height)
    g.globalCompositeOperation = 'source-over'
  }, () => { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, g.canvas.width, g.canvas.height) })
  return words
}

async function page(g, n) {
  const cw = g.canvas.width, ch = g.canvas.height, text = named(texts, n), src = named(files, n)
  g.fillStyle = '#f1ece1'
  g.fillRect(0, 0, cw, ch)
  if (src) {
    const i = new Image()
    i.src = src
    if (await i.decode().then(() => true, () => false)) {
      const k = Math.max(cw / i.width, ch / i.height)
      g.drawImage(i, (cw - i.width * k) / 2, (ch - i.height * k) / 2, i.width * k, i.height * k)
      return ''
    }
  }
  for (let i = 0; i < 5200; i++) { // fibres in the paper
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(120,95,60,.05)'
    g.fillRect(Math.random() * cw, Math.random() * ch, 1 + Math.random() * 5, 1 + Math.random() * 1.6)
  }
  g.fillStyle = 'rgba(80,105,140,.13)'
  for (let y = 200; y < ch - 60; y += 62) g.fillRect(0, y, cw, 1.6)
  const waiting = !text?.trim(), words = waiting ? `Paper ${n}\n\nYour words go here.` : text.trim().replace(/\r/g, '')
  const [head, ...rest] = words.split('\n'), room = cw - 180
  const wrap = (line) => { const out = []; let cur = ''; for (const w of line.split(/\s+/)) { const t = cur ? `${cur} ${w}` : w; if (cur && g.measureText(t).width > room) { out.push(cur); cur = w } else cur = t } return [...out, cur] }
  let size = 66, lines, top, step
  for (; size > 24; size -= 3) { // shrink until it fits
    step = size > 48 ? 62 : size * 1.16
    g.font = `700 ${size * 1.42}px ${HAND}`
    const h = wrap(head)
    g.font = `500 ${size}px ${HAND}`
    lines = rest.flatMap(wrap)
    top = { h, step: size * 1.36 }
    if (150 + h.length * top.step + lines.length * step < ch - 50 && lines.every((l) => g.measureText(l).width <= room)) break
  }
  g.fillStyle = waiting ? 'rgba(40,44,60,.72)' : 'rgba(30,34,52,.92)'
  g.font = `700 ${size * 1.42}px ${HAND}`
  let y = 146
  for (const l of top.h) { g.fillText(l, 96, y); y += top.step }
  y = 196 + Math.ceil((y - 196) / 62) * 62 - (62 - step) // sit on a printed line
  g.font = `500 ${size}px ${HAND}`
  for (const l of lines) { g.fillText(l, 96, y - 8); y += step }
  return waiting ? 'This paper is waiting for its words.' : words
}

// Where they lie, which way round, and what white paper looks like there in the evening and by day.
const LYING = [
  { x: -1.19, y: 0.6, z: 0.741, size: 0.96, turn: [0.4, 2.1, 0.3], eve: [0.205, 0.108, 0.043], day: [0.5, 0.45, 0.375] },
  { x: -0.86, y: 0.2, z: 0.002, size: 1.1, turn: [2.3, 0.6, 1.2], eve: [0.1, 0.05, 0.019], day: [0.52, 0.465, 0.385] },
  { x: -0.13, y: 0.1, z: 0.01, size: 1.12, turn: [-1.0, 1.1, 2.4], eve: [0.088, 0.043, 0.016], day: [0.52, 0.465, 0.385] },
]
const READ = { eve: new THREE.Color(0.8, 0.665, 0.49), day: new THREE.Color(0.86, 0.83, 0.77) } // in the hand

export function createPapers({ scene, camera, contactShadow, play, calm, say }) {
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#0b0705', transparent: true, opacity: 0, depthWrite: false }))
  veil.renderOrder = 20
  veil.visible = false
  scene.add(veil)

  let film = null, held = null, lit = -1
  const LAMP = new THREE.Vector3(-0.62, 0.62, 0.48).normalize(), l = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion()
  const list = LYING.map((o, i) => {
    const geo = new THREE.PlaneGeometry(W, H, NX, NY), canvas = document.createElement('canvas')
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3).fill(1), 3))
    canvas.width = 900
    canvas.height = 1200
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    const sheet = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide })), lie = new THREE.Vector3(o.x, o.z, -o.y)
    sheet.frustumCulled = false
    sheet.visible = false
    const spot = contactShadow(0.16 * o.size, 0.16 * o.size)
    spot.position.add(lie)
    spot.visible = false
    scene.add(sheet, spot)
    const paper = { k: `paper${i + 1}`, sheet, spot, lie, geo, size: o.size, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.turn)), eve: new THREE.Color(...o.eve), day: new THREE.Color(...o.day), box: new THREE.Box3(), words: '', open: 0, want: 0 }
    paper.written = write(canvas.getContext('2d'), i + 1).then((t) => { paper.words = t; tex.needsUpdate = true })
    return paper
  })

  let crowd = null // how closely each spot of the ball is shut in by other paper: that is where it is dark
  const loaded = recording().then((rec) => {
    film = rec
    const ball = rec.frames.at(-1), near = 0.011 ** 2
    crowd = new Float32Array(N)
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const x = ball[i * 3] - ball[j * 3], y = ball[i * 3 + 1] - ball[j * 3 + 1], z = ball[i * 3 + 2] - ball[j * 3 + 2]
      if (x * x + y * y + z * z < near) { crowd[i]++; crowd[j]++ }
    }
    const most = Float32Array.from(crowd).sort()[Math.floor(N * 0.9)]
    for (let i = 0; i < N; i++) crowd[i] = Math.min(1, crowd[i] / most)
    for (const p of list) {
      p.sheet.position.copy(p.lie)
      p.sheet.quaternion.copy(p.turn)
      p.sheet.scale.setScalar(p.size)
      shape(p, 1)
      p.box.setFromObject(p.sheet, true)
      p.lie.y += p.lie.y - p.box.min.y // set it down, whichever way up it landed
      p.sheet.position.copy(p.lie)
      p.box.setFromObject(p.sheet, true).expandByScalar(0.008)
      p.sheet.visible = p.spot.visible = true
      shape(p, 1)
    }
  }).catch((e) => console.error('The crumpled papers could not be loaded.', e))

  // Bring a sheet to one moment of the movement, 0 open to 1 ball, and shade it by how it faces the light.
  function shape(p, amount) {
    const at = OPEN + (33 - OPEN) * amount, k = Math.max(0, Math.min(TIMES.length - 2, TIMES.findIndex((t) => t > at) - 1 + (at >= 33 ? TIMES.length : 0))), f = Math.min(1, (at - TIMES[k]) / (TIMES[k + 1] - TIMES[k]))
    const A = film.frames[k], B = film.frames[k + 1], O = film.opened, F = film.frames[0], pos = p.geo.attributes.position.array, nor = p.geo.attributes.normal.array, col = p.geo.attributes.color.array
    for (let i = 0; i < pos.length; i++) pos[i] = A[i] + (B[i] - A[i]) * f
    p.geo.computeVertexNormals()
    // the creases it keeps, standing out from the surface wherever that is by now
    const keep = 0.62
    for (let i = 0; i < pos.length; i += 3) { const h = (O[i + 2] - F[i + 2]) * keep; pos[i] += nor[i] * h; pos[i + 1] += nor[i + 1] * h; pos[i + 2] += nor[i + 2] * h }
    p.geo.computeVertexNormals()
    p.sheet.updateMatrixWorld(true)
    // in the room the light comes from above and the front; in the hand from over the reader's left shoulder
    q.copy(p.sheet.quaternion).invert()
    l.copy(LAMP).applyQuaternion(camera.quaternion).lerp(v.set(0.15, 0.9, 0.42).normalize(), amount).normalize().applyQuaternion(q)
    v.copy(camera.position).sub(p.sheet.position).normalize().applyQuaternion(q)
    for (let i = 0; i < N; i++) {
      const a = i * 3, x = nor[a], y = nor[a + 1], z = nor[a + 2], side = x * v.x + y * v.y + z * v.z < 0 ? -1 : 1, d = (x * l.x + y * l.y + z * l.z) * side
      const s = (0.60 + 0.72 * Math.max(0, d) + 0.10 * Math.min(0, d)) * (1 - 0.62 * crowd[i] * amount)
      col[a] = s
      col[a + 1] = s * (0.985 + 0.015 * s)
      col[a + 2] = s * (0.95 + 0.05 * s) // shade is a touch warmer than light
    }
    for (const n of ['position', 'normal', 'color']) p.geo.attributes[n].needsUpdate = true
  }

  const hand = new THREE.Vector3(), dir = new THREE.Vector3(), mix = new THREE.Color()
  const paint = (p, fly) => p.sheet.material.color.copy(p.eve).lerp(p.day, lit).lerp(mix.copy(READ.eve).lerp(READ.day, lit), fly).multiplyScalar(1 / PALE ** 2.2) // the picture is in screen values
  return {
    targets: list.map((p) => ({ k: p.k, box: p.box, o: p.sheet })),
    ready: Promise.all([loaded, ...list.map((p) => p.written)]),
    get reading() { return !!held && held.want === 1 },
    pick(k) {
      if (held || !film) return
      held = list.find((p) => p.k === k)
      held.want = 1
      play('paper')
      setTimeout(() => play('paper'), 330)
      say(held.words)
    },
    put(now) { // back where it was; at once when something else takes over
      if (!held) return
      if (held.want) play('paper')
      held.want = 0
      if (now) held.open = 0.0001
      say('')
    },
    update(t, dt, day) {
      if (lit !== day) { lit = day; for (const p of list) paint(p, 0) }
      if (!held) return
      const p = held
      p.open = calm ? p.want : THREE.MathUtils.clamp(p.open + (p.want ? dt / 1.6 : -dt / 1.05), 0, 1)
      const fly = smooth(p.open / 0.6), flat = 1 - (1 - smooth((p.open - 0.22) / 0.78)) ** 1.25
      // arm's length: close enough to fill most of the window either way round
      const half = Math.tan((camera.fov * Math.PI) / 360), far = Math.max(H / 0.86, W / 0.9 / camera.aspect) / 2 / half
      camera.getWorldDirection(dir)
      hand.copy(camera.position).addScaledVector(dir, far)
      p.sheet.position.lerpVectors(p.lie, hand, fly)
      p.sheet.position.y += Math.sin(fly * Math.PI) * 0.16
      p.sheet.quaternion.slerpQuaternions(p.turn, camera.quaternion, fly)
      p.sheet.scale.setScalar(p.size + (1 - p.size) * fly)
      if (p.open < 1 || !p.settled) shape(p, 1 - flat)
      p.settled = p.open === 1
      paint(p, fly)
      p.spot.visible = fly < 0.04
      veil.visible = fly > 0
      veil.material.opacity = 0.62 * fly
      veil.position.copy(camera.position).addScaledVector(dir, far + 0.22)
      veil.quaternion.copy(camera.quaternion)
      veil.scale.setScalar((far + 0.22) * half * 2 * Math.max(1, camera.aspect) * 1.2)
      if (p.open === 0 && !p.want) {
        p.sheet.position.copy(p.lie)
        p.sheet.quaternion.copy(p.turn)
        shape(p, 1)
        paint(p, 0)
        p.spot.visible = true
        veil.visible = false
        held = null
      }
    },
  }
}
