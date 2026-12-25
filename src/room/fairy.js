// The string of lights and its switch on the wall: off, warm and steady, or twinkling in colours.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { light } from './light'

// Smooth random movement between -1 and 1 that never repeats.
const rnd = (n, s) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v) }
function wander(t, seed) {
  const i = Math.floor(t), f = t - i, u = f * f * f * (f * (f * 6 - 15) + 10)
  return (rnd(i, seed) * (1 - u) + rnd(i + 1, seed) * u) * 2 - 1
}

const WARM = [1, 0.486, 0.103]
const COLOURS = [[1, 0.035, 0.02], [0.05, 0.16, 1], [0.03, 0.85, 0.10], [1, 0.42, 0.03], [0.95, 0.04, 0.55]] // red, blue, green, gold, pink
const NAMES = ['on', 'off', 'on', 'twinkle']
// Patterns for the twinkle, each giving bulb i a brightness at time t.
const PATTERNS = [
  (i, t) => (Math.floor(t * 1.1) % 2 === i % 2 ? 1 : 0.04),
  (i, t) => Math.max(0.04, Math.cos((i / 5 - t * 0.75) * Math.PI * 2) * 1.4 - 0.3),
  (i, t) => (wander(t * 1.9 + i * 3.7, i) > 0.05 ? 1 : 0.03),
  (i, t) => (Math.floor(t * 1.3) % 5 === i % 5 ? 1 : 0.10),
  (i, t) => 0.55 + 0.45 * Math.sin(t * 1.7 + i * 0.42),
]

export function createFairy(scene, bulbs, std, dpr) {
  const n = bulbs.length, level = new Float32Array(n).fill(1), colour = bulbs.map(() => new THREE.Vector3(...WARM))
  light.uBulb.value = bulbs
  light.uBulbC.value = colour
  const glow = new THREE.BufferGeometry(), pos = [], tint = new Float32Array(n * 3).fill(1)
  for (const b of bulbs) pos.push(b.x, b.y, b.z + 0.012)
  glow.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  glow.setAttribute('tint', new THREE.BufferAttribute(tint, 3))
  const mat = new THREE.ShaderMaterial({
    uniforms: { uDpr: { value: dpr }, uDay: light.uDay },
    vertexShader: `attribute vec3 tint; uniform float uDpr; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = tint; gl_PointSize = 30.0 * uDpr * (1.6 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uDay; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.4) * 0.72 * (1.0 - 0.5 * uDay); gl_FragColor = vec4(vC * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  const points = new THREE.Points(glow, mat)
  points.renderOrder = 7
  points.frustumCulled = false
  scene.add(points)

  // ---- the switch, wired to the end of the string
  const plate = new THREE.Group(), end = bulbs[30]
  plate.position.set(0.5745, 1.424, -0.7945)
  const add = (geo, m, x, y, z, to = plate) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o }
  const cream = std({ color: '#efe6d2', roughness: 0.42 }), screw = std({ color: '#b9ad97', metalness: 1, roughness: 0.4 })
  add(new RoundedBoxGeometry(0.047, 0.066, 0.007, 5, 0.0028), cream, 0, 0, 0)
  add(new RoundedBoxGeometry(0.0225, 0.0365, 0.004, 3, 0.0015), std({ color: '#6b6152', roughness: 0.7 }), 0, 0, 0.0024)
  for (const y of [-0.0265, 0.0265]) add(new THREE.CylinderGeometry(0.0021, 0.0021, 0.0012, 18).rotateX(Math.PI / 2), screw, 0, y, 0.0037)
  const rocker = add(new RoundedBoxGeometry(0.0196, 0.0336, 0.0066, 4, 0.0016), std({ color: '#fbf5e6', roughness: 0.3 }), 0, 0, 0.0052)
  const lamp = add(new THREE.CircleGeometry(0.0017, 20), new THREE.MeshBasicMaterial(), 0, 0.0106, 0.0034, rocker)
  const wire = new THREE.CatmullRomCurve3([new THREE.Vector3(0.5745, 1.392, -0.796), new THREE.Vector3(0.5762, 1.36, -0.7965), new THREE.Vector3(0.5722, 1.325, -0.7962), new THREE.Vector3(end.x + 0.001, end.y + 0.012, end.z - 0.004)])
  scene.add(plate, new THREE.Mesh(new THREE.TubeGeometry(wire, 24, 0.0016, 8), std({ color: '#1d2616', roughness: 0.6 })))

  let step = 0, since = 9, start = 0
  const look = new THREE.Color()
  return {
    plate, mat,
    get mode() { return NAMES[step] },
    get colours() { return step === 2 }, // the next click brings the colours
    next() { // on -> off -> on -> twinkle -> off ...
      step = step === 3 ? 1 : step + 1
      since = 0
    },
    update(t, dt, calm) {
      since += dt
      const mode = NAMES[step], cycle = mode === 'twinkle'
      if (since <= dt) start = t
      const at = (t - start) / 7.5, k = Math.floor(at) % PATTERNS.length, run = calm ? PATTERNS[4] : PATTERNS[k]
      let moving = cycle
      for (let i = 0; i < n; i++) {
        const want = mode === 'off' ? 0 : cycle ? run(i, t) : 1
        level[i] += (want - level[i]) * (1 - Math.exp(-dt * (want > level[i] ? 15 : 7))) // a filament lights quickly and dies slowly
        if (Math.abs(want - level[i]) < 0.004) level[i] = want; else moving = true
        const c = cycle ? COLOURS[(i + Math.floor(at / PATTERNS.length)) % COLOURS.length] : WARM, v = level[i]
        colour[i].x += (c[0] * v - colour[i].x) * Math.min(1, dt * 18)
        colour[i].y += (c[1] * v - colour[i].y) * Math.min(1, dt * 18)
        colour[i].z += (c[2] * v - colour[i].z) * Math.min(1, dt * 18)
        const g = cycle ? c : [1, 0.7, 0.36]
        tint[i * 3] = g[0] * v
        tint[i * 3 + 1] = g[1] * v
        tint[i * 3 + 2] = g[2] * v
      }
      glow.attributes.tint.needsUpdate = true
      light.uFairyTint.value += ((cycle ? 1 : 0) - light.uFairyTint.value) * Math.min(1, dt * 12)
      // steady and warm is exactly what was rendered, so the picture is used untouched
      light.uFairy.value = mode === 'on' && !moving && since > 1 ? 0 : 1
      rocker.rotation.x += ((mode === 'off' ? 0.13 : -0.13) - rocker.rotation.x) * Math.min(1, dt * 24)
      lamp.material.color.lerp(mode === 'off' ? look.setRGB(0.12, 0.03, 0.02) : cycle ? look.setRGB(...COLOURS[Math.floor(t * 1.2) % 5]) : look.setRGB(1, 0.55, 0.16), Math.min(1, dt * 10))
    },
  }
}
