// What stands on the desk: the computer, its keyboard and mouse, the camera and the puzzle cubes. They are lit from their
// real colours by the room, the window and the desk lamp, so switching the lamp off darkens them like everything else.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { light, RELIGHT, LAMPLIGHT } from './light'

const V = (x, y, z) => new THREE.Vector3(x, y, z)

// gloss: how sharp and how strong the highlights are. glow: light of its own.
export function lit(color, { map = null, gloss = 0, tight = 40, alpha = false, opacity = 1 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: alpha,
    depthWrite: !alpha,
    uniforms: { ...light, uColor: { value: new THREE.Color(...color) }, tMap: { value: map }, uMap: { value: +!!map }, uGloss: { value: gloss }, uTight: { value: tight }, uAlpha: { value: opacity } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN, vP;
      void main(){
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
        m = m * instanceMatrix;
        #endif
        vec4 w = m * vec4(position, 1.0); vUv = uv; vP = w.xyz; vN = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform sampler2D tMap; uniform float uGloss, uTight, uAlpha, uMap; varying vec2 vUv; varying vec3 vN, vP;
      ${RELIGHT}
      ${LAMPLIGHT}
      void main(){
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), v = normalize(cameraPosition - vP), c = uColor; float a = 1.0;
        vec4 t = texture2D(tMap, vUv); if (uMap > 0.5) { c *= t.rgb; a = t.a; }
        float front = 0.50 + 0.40 * max(n.y, 0.0) + 0.24 * max(n.z, 0.0) + 0.10 * n.x;
        vec3 w = vec3(1.25, 1.55, uWinZ + 0.1) - vP, wd = normalize(w); float spill = max(dot(n, wd), 0.0) / (0.55 + dot(w, w));
        float lamp = lampAt(vP, n), dusk = (1.0 - uSky) * (1.0 - uNight), open = 1.0 - 0.45 * uShade;
        vec3 h1 = normalize(v + normalize(LAMP_AT - vP)), h2 = normalize(v + wd); float k = uGloss * (0.3 + 0.7 * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 2.0);
        vec3 eve = c * (AMBIENT * front * mix(0.62, 1.0, uLampOn) + LAMPCOLOR * lamp * uLampOn + vec3(0.62, 0.27, 0.10) * spill * dusk * open)
                 + k * (LAMPCOLOR * 6.0 * uLampOn * pow(max(dot(n, h1), 0.0), uTight) * step(0.001, lamp) + vec3(0.30, 0.15, 0.06) * dusk * open * pow(max(dot(n, h2), 0.0), uTight));
        vec3 day = c * (vec3(1.0, 0.90, 0.77) * front * (0.80 + 0.14 * uNoon) + mix(vec3(1.0, 0.98, 0.95), vec3(1.0, 0.86, 0.66), uShade) * spill * 1.5 * open + LAMPCOLOR * lamp * uLampOn * 0.35);
        day = (1.0 - exp(-day * 1.5)) * 0.95 + c * vec3(1.0, 0.86, 0.62) * (uDay > 0.01 && uGap.y - uGap.x > 0.01 ? sunlit(vP, n).y : 0.0) * (1.0 - uNight) + k * vec3(0.95, 0.97, 1.0) * open * pow(max(dot(n, h2), 0.0), uTight);
        gl_FragColor = vec4(mix(eve, day, uDay) + flashOn(c, vP, n), min(1.0, a * uAlpha + (uAlpha < 1.0 ? k * pow(max(dot(n, h2), 0.0), uTight) * 1.6 : 0.0)));
      }`,
    side: THREE.DoubleSide,
  })
}

const kit = (at, turn = 0) => {
  const group = new THREE.Group()
  group.position.copy(at)
  group.rotation.y = turn
  const add = (geo, mat, x = 0, y = 0, z = 0, to = group) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); to.add(o); return o }
  return { group, add }
}
const block = (w, h, d, r, s = 5) => new RoundedBoxGeometry(w, h, d, s, r)
const slab = (w, h, r, depth, bevel = 0.0012) => { // a rounded sheet, standing up, its front at z = 0
  const s = new THREE.Shape(), x = w / 2 - bevel, y = h / 2 - bevel
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2)
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5)
  return new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -depth + bevel)
}
const drawn = (w, h, paint) => {
  const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c)
  c.width = w; c.height = h
  paint(c.getContext('2d'), w, h)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const SILVER = [0.56, 0.55, 0.53], DARK = [0.022, 0.022, 0.024], SAGE = [0.50, 0.66, 0.53]

// The computer: a thin screen on a bent foot. `center`, `w` and `h` are where its glass is; the picture on it is room.js's.
export function createScreen(center, w, h) {
  const { group, add } = kit(V(center.x, 0, center.z)), y = center.y, rim = 0.0125, chin = 0.058, top = y + h / 2 + rim, low = y - h / 2 - rim - chin
  const body = add(slab(w + rim * 2, top - low, 0.0105, 0.0112), lit(SAGE, { gloss: 0.10, tight: 26 }), 0, (top + low) / 2, -0.0012)
  add(slab(w + rim * 2 - 0.0012, h + rim * 2, 0.0098, 0.0010, 0.0002), lit([1.05, 1.04, 1.01], { gloss: 0.12, tight: 90 }), 0, y, 0)
  add(new THREE.CircleGeometry(0.0021, 20), lit(DARK, { gloss: 0.5 }), 0, y + h / 2 + rim / 2, 0.0003)
  // the bent foot: up the back, then forward along the desk
  const path = new THREE.CatmullRomCurve3([V(0, 0.985, -0.020), V(0, 0.900, -0.052), V(0, 0.815, -0.086), V(0, 0.775, -0.094), V(0, 0.7628, -0.080), V(0, 0.7626, -0.030), V(0, 0.7626, 0.050)]), P = [], X = [], n = 90, W = 0.064
  for (let i = 0; i <= n; i++) { const p = path.getPointAt(i / n), t = path.getTangentAt(i / n), q = V(0, -t.z, t.y); for (const [sx, sq] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(sx * W, p.y + q.y * sq * 0.0022, p.z + q.z * sq * 0.0022) } }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); X.push(a, b, a + 4, b, b + 4, a + 4) }
  X.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3)
  let foot = new THREE.BufferGeometry()
  foot.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); foot.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); foot.setIndex(X)
  foot = foot.toNonIndexed(); foot.computeVertexNormals()
  add(foot, lit([0.60, 0.68, 0.60], { gloss: 0.10, tight: 26 }))
  // the cable, down the back and off the desk
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.02, 0.96, -0.022), V(0.05, 0.85, -0.12), V(0.09, 0.772, -0.22), V(0.16, 0.7635, -0.34), V(0.18, 0.75, -0.44)]), 50, 0.0026, 10), lit([0.62, 0.68, 0.60]))
  return { group, body }
}

export function createStudio(at) { // the small square computer beside it
  const { group, add } = kit(at), S = 0.190, H = 0.092, metal = lit(SILVER, { gloss: 0.12, tight: 30 }), dark = lit(DARK)
  const s = new THREE.Shape(), r = 0.034, x = S / 2 - 0.004
  s.moveTo(-x + r, -x); s.lineTo(x - r, -x); s.absarc(x - r, -x + r, r, -Math.PI / 2, 0); s.lineTo(x, x - r); s.absarc(x - r, x - r, r, 0, Math.PI / 2); s.lineTo(-x + r, x); s.absarc(-x + r, x - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -x + r); s.absarc(-x + r, -x + r, r, Math.PI, Math.PI * 1.5)
  const body = add(new THREE.ExtrudeGeometry(s, { depth: H - 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 5, curveSegments: 22 }).rotateX(-Math.PI / 2).translate(0, 0.008, 0), metal)
  add(new THREE.CylinderGeometry(0.084, 0.080, 0.005, 60), dark, 0, 0.0025, 0)
  const F = S / 2 + 0.0002
  for (const i of [-0.066, -0.046]) { add(slab(0.0095, 0.0040, 0.0017, 0.001, 0), dark, i, 0.024, F); add(slab(0.0060, 0.0012, 0.0005, 0.001, 0), metal, i, 0.024, F + 0.0002) }
  add(slab(0.0270, 0.0030, 0.0012, 0.001, 0), dark, -0.014, 0.024, F)
  add(new THREE.CircleGeometry(0.0013, 16), new THREE.MeshBasicMaterial({ color: '#fff4dc' }), 0.066, 0.024, F + 0.0004)
  return { group, body }
}

// A full keyboard: a thin metal tray, separate keys, and their letters on one sheet above them.
export function createKeys(at) {
  const { group, add } = kit(at), W = 0.4335, D = 0.1149, tilt = new THREE.Group()
  group.add(tilt)
  tilt.rotation.x = 0.045
  const tray = add(block(W, 0.0058, D, 0.0028), lit(SILVER, { gloss: 0.10, tight: 28 }), 0, 0.0056, 0, tilt)
  add(new THREE.CylinderGeometry(0.0040, 0.0040, W * 0.94, 16).rotateZ(Math.PI / 2), lit(SILVER, { gloss: 0.1 }), 0, 0.0040, -D / 2 + 0.008, tilt)
  const u = 0.01905, gap = 0.0028, keys = [], x0 = -W / 2 + 0.0068, z0 = -D / 2 + 0.0072, R = [0.0158, 0.0166, 0.0166, 0.0166, 0.0166, 0.0166], rowZ = R.map((_, i) => z0 + R.slice(0, i).reduce((a, b) => a + b + 0.0011, 0))
  const row = (r, x, list) => { for (const [t, w = 1, tall = 1] of list) { const wide = w * u - gap; if (t !== null) keys.push([t, x + wide / 2, rowZ[r] + (R[r] * tall + 0.0011 * (tall - 1)) / 2, wide, R[r] * tall + 0.0011 * (tall - 1) - 0.0018]); x += w * u } }
  const one = (s) => [...s].map((c) => [c])
  row(0, x0, [['esc', 1.5], ...Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, 1.02]), ['⏏', 1.26]])
  row(1, x0, [...one('`1234567890-='), ['delete', 2]]); row(2, x0, [['tab', 1.5], ...one('QWERTYUIOP[]'), ['\\', 1.5]])
  row(3, x0, [['caps', 1.75], ...one("ASDFGHJKL;'"), ['return', 2.25]]); row(4, x0, [['shift', 2.25], ...one('ZXCVBNM,./'), ['shift', 2.75]])
  row(5, x0, [['control', 1.5], ['option', 1.25], ['command', 1.5], ['', 6], ['command', 1.5], ['option', 1.25], ['control', 2]])
  const x1 = x0 + 15.18 * u, x2 = x1 + 3.18 * u
  row(0, x1, [['F13'], ['F14'], ['F15']]); row(1, x1, [['fn'], ['home'], ['pg up']]); row(2, x1, [['del'], ['end'], ['pg dn']]); row(4, x1, [[null], ['▲'], [null]]); row(5, x1, [['◀'], ['▼'], ['▶']])
  row(0, x2, [['F16'], ['F17'], ['F18'], ['F19', 0.98]].slice(0, 4)); row(1, x2, [['clear'], ['='], ['/'], ['*', 0.98]]); row(2, x2, [['7'], ['8'], ['9'], ['-', 0.98]]); row(3, x2, [['4'], ['5'], ['6'], ['+', 0.98]]); row(4, x2, [['1'], ['2'], ['3'], ['⏎', 0.98, 2]]); row(5, x2, [['0', 2], ['.']])
  const caps = new THREE.InstancedMesh(block(1, 1, 1, 0.16, 3), lit([0.80, 0.785, 0.75], { gloss: 0.04, tight: 20 }), keys.length), m = new THREE.Matrix4()
  // rounded a little on every key, whatever its width: the box is stretched, so its corners are kept small
  keys.forEach(([, x, z, w, d], i) => caps.setMatrixAt(i, m.compose(V(x, 0.0098, z), new THREE.Quaternion(), V(w, 0.0034, d))))
  caps.frustumCulled = false
  tilt.add(caps)
  const PX = 4600, letters = drawn(Math.round(W * PX), Math.round(D * PX), (g) => {
    g.fillStyle = '#3a3937'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (const [t, x, z, kw] of keys) { const small = t.length > 1; g.font = `500 ${small ? (t[0] === 'F' ? 15 : 14) : 27}px -apple-system, "Public Sans", sans-serif`; g.fillText(t, (x + W / 2) * PX, (z + D / 2) * PX, kw * PX * 0.92) }
  })
  letters.generateMipmaps = true
  add(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), lit([1, 1, 1], { map: letters, alpha: true }), 0, 0.01162, 0, tilt).renderOrder = 1
  return { group, tray }
}

export function createMouse(at, turn) {
  const { group, add } = kit(at, turn), top = new THREE.SphereGeometry(1, 56, 36, 0, Math.PI * 2, 0, Math.PI / 2), p = top.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (Math.abs(x) ** 2.7 + Math.abs(z) ** 2.7 + 1e-9) ** (-1 / 2.7) * Math.hypot(x, z); p.setXYZ(i, x * k * 0.0286, 0.0062 + y ** 0.85 * 0.0142, z * k * 0.0567) }
  top.computeVertexNormals()
  const shell = add(top, lit([0.82, 0.81, 0.78], { gloss: 0.42, tight: 70 }))
  const base = add(top.clone(), lit(SILVER, { gloss: 0.1 }), 0, 0.0095, 0)
  base.scale.set(0.985, -0.42, 0.985)
  return { group, shell }
}

// The camera's body; its lens and flash are fitted in models.js. z points the way it looks, the origin is under its middle.
export function createCameraBody() {
  const { group, add } = kit(V(-0.4, 0.76, -0.19), 0.35)
  const chrome = lit([0.60, 0.585, 0.555], { gloss: 0.16, tight: 34 }), dark = lit(DARK, { gloss: 0.10, tight: 24 }), bright = lit([0.70, 0.69, 0.66], { gloss: 0.3, tight: 60 })
  const hide = lit([1, 1, 1], { gloss: 0.03, tight: 14, map: drawn(512, 256, (g, w, h) => { // leather
    g.fillStyle = '#2b2725'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 9000; i++) { g.fillStyle = i % 3 ? 'rgba(0,0,0,.20)' : 'rgba(255,240,225,.075)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2.4, 1.2 + Math.random() * 1.6, Math.random() * 3, 0, 7); g.fill() }
  }) })
  const body = add(block(0.1290, 0.0140, 0.0420, 0.0060), chrome, 0, 0.0070, 0)
  add(block(0.1268, 0.0500, 0.0400, 0.0100), dark, 0, 0.0375, 0)
  const wrap = new THREE.PlaneGeometry(0.104, 0.0470)
  add(wrap, hide, 0, 0.0375, 0.0203)
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.0101, 0.0101, 0.0470, 24, 1, true, s > 0 ? 0 : -Math.PI / 2, Math.PI / 2), hide, s * 0.0534, 0.0375, 0.0102)
  add(block(0.1290, 0.0225, 0.0420, 0.0062), chrome, 0, 0.0722, 0) // the top plate
  // the finder's housing, sloping away on both sides
  const hump = new THREE.Shape([[-0.031, 0], [-0.0205, 0.0245], [-0.0165, 0.0285], [0.0165, 0.0285], [0.0205, 0.0245], [0.031, 0]].map(([x, y]) => new THREE.Vector2(x + 0.0055, y)))
  add(new THREE.ExtrudeGeometry(hump, { depth: 0.034, bevelEnabled: true, bevelSize: 0.0018, bevelThickness: 0.0025, bevelSegments: 4 }), chrome, 0, 0.0818, -0.019)
  add(block(0.0300, 0.0150, 0.0014, 0.0006), dark, 0.0055, 0.0965, 0.0178)
  const name = drawn(256, 64, (g) => { g.fillStyle = '#f2ede2'; g.font = '700 44px "Public Sans", sans-serif'; g.textAlign = 'center'; g.fillText('TEJASWI', 128, 48, 240) })
  add(new THREE.PlaneGeometry(0.0260, 0.0065), lit([0.9, 0.88, 0.84], { map: name, alpha: true }), 0.0055, 0.0962, 0.01865).renderOrder = 2
  const dial = (x, z, r, h, y = 0.0834) => { add(new THREE.CylinderGeometry(r, r * 1.02, h, 48), bright, x, y + h / 2, z); const knurl = new THREE.CylinderGeometry(r * 1.05, r * 1.05, h * 0.62, 60, 1, true).toNonIndexed(), p = knurl.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.round((Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2)) * 60), k = a % 2 ? 1 : 0.955; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) } knurl.computeVertexNormals(); add(knurl, chrome, x, y + h * 0.42, z) }
  dial(0.0445, -0.002, 0.0098, 0.0085); dial(-0.0470, -0.002, 0.0108, 0.0062); dial(-0.0470, -0.002, 0.0062, 0.0095)
  add(new THREE.CylinderGeometry(0.0044, 0.0050, 0.0058, 28), bright, 0.0265 + 0.0060, 0.0862, 0.0085)
  add(block(0.0240, 0.0032, 0.0062, 0.0014), bright, 0.0500, 0.0925, 0.0040).rotation.y = -0.35 // the winder
  add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.0030, 24).rotateX(Math.PI / 2), dark, -0.0440, 0.0705, 0.0218)
  add(new THREE.CircleGeometry(0.0030, 20), lit([0.45, 0.06, 0.04], { gloss: 0.4 }), -0.0440, 0.0705, 0.0236)
  for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.0036, 0.0009, 10, 24).rotateY(Math.PI / 2), bright, s * 0.0662, 0.0640, 0.004)
  // the mount and the first part of the lens, up to the grip
  const turned = (pts, m) => add(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 80).rotateX(Math.PI / 2), m, 0, 0.0450, 0)
  turned([[0.0300, 0.0195], [0.0338, 0.0205], [0.0338, 0.0240], [0.0320, 0.0256], [0.0290, 0.0260]], bright)
  turned([[0.0290, 0.0250], [0.0306, 0.0262], [0.0306, 0.0400], [0.0296, 0.0412]], dark)
  turned([[0.0296, 0.0405], [0.0330, 0.0415], [0.0330, 0.0560], [0.0322, 0.0570]], chrome)
  turned([[0.0318, 0.0560], [0.0324, 0.0580], [0.0324, 0.0860], [0.0316, 0.0870]], dark)
  add(slab(0.0070, 0.0170, 0.0030, 0.003, 0.0008), bright, 0.0480, 0.0450, 0.0232)
  return { group, body }
}

export function createCube(at, turn, seed) { // a puzzle cube somebody gave up on
  const { group, add } = kit(at, turn), S = 0.056, C = ['#e8e4d8', '#e2b21c', '#c43a24', '#dd7420', '#2f8f4d', '#2a5fa8']
  let s = seed
  const next = () => (s = (s * 16807) % 2147483647) % 6
  const side = () => drawn(384, 384, (g) => { g.fillStyle = '#17140f'; g.fillRect(0, 0, 384, 384); for (let i = 0; i < 9; i++) { g.fillStyle = C[next()]; g.beginPath(); g.roundRect((i % 3) * 126 + 10, Math.floor(i / 3) * 126 + 10, 112, 112, 16); g.fill() } })
  add(block(S, S, S, 0.003), lit(DARK, { gloss: 0.1 }), 0, S / 2, 0)
  for (const [x, y, z, rx, ry] of [[0, S / 2, S / 2, 0, 0], [S / 2, S / 2, 0, 0, Math.PI / 2], [-S / 2, S / 2, 0, 0, -Math.PI / 2], [0, S, 0, -Math.PI / 2, 0]]) { const o = add(new THREE.PlaneGeometry(S * 0.965, S * 0.965), lit([1, 1, 1], { map: side(), gloss: 0.10, tight: 40 }), x + Math.sign(Math.round(x * 1e3)) * 0.0003, y + (y > S * 0.9 ? 0.0003 : 0), z + (z > 0 ? 0.0003 : 0)); o.rotation.set(rx, ry, 0) }
  return group
}

export function createPage(at, turn) { // the resume, on top of the papers
  const { group, add } = kit(at, turn), sheet = new THREE.PlaneGeometry(0.2, 0.25, 20, 24).rotateX(-Math.PI / 2), p = sheet.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.1, z = p.getZ(i) / 0.125; p.setY(i, 0.0006 + Math.max(0, x * 0.5 + z * 0.5 - 0.35) ** 2 * 0.020) }
  sheet.computeVertexNormals()
  add(sheet, lit([1, 1, 1], { map: drawn(960, 1200, (g, w, h) => {
    g.fillStyle = '#e9e4d8'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#26221e'
    g.font = '800 92px "Public Sans", sans-serif'
    g.fillText('Tejaswi Dubey', 90, 176, 780)
    g.fillStyle = '#b4552d'
    g.fillRect(90, 214, 120, 10)
    g.fillStyle = '#5b544b'
    g.font = '600 40px "Public Sans", sans-serif'
    g.fillText('Resume', 90, 286)
    let y = 372
    for (const block of [[560, 760, 700], [610, 780, 740, 520], [580, 720, 760, 640]]) {
      g.fillStyle = '#3a352f'; g.fillRect(90, y, 250, 20); y += 52
      for (const l of block) { g.fillStyle = '#a49b8d'; g.fillRect(90, y, l, 11); y += 34 }
      y += 44
    }
  }) }))
  return group
}

const knit = (a, b, ribs) => drawn(256, 256, (g) => { // little interlocking stitches
  g.fillStyle = b
  g.fillRect(0, 0, 256, 256)
  g.lineCap = 'round'
  const s = 256 / ribs
  for (let i = 0; i < ribs; i++) for (let k = -1; k <= ribs; k++) for (const d of [-1, 1]) {
    const x = (i + 0.5) * s, y = k * s
    g.strokeStyle = 'rgba(30,20,12,.30)'; g.lineWidth = s * 0.44; g.beginPath(); g.moveTo(x + d * s * 0.08, y + s * 0.94); g.lineTo(x + d * s * 0.36, y + s * 0.10); g.stroke()
    g.strokeStyle = a; g.lineWidth = s * 0.32; g.beginPath(); g.moveTo(x + d * s * 0.09, y + s * 0.88); g.lineTo(x + d * s * 0.34, y + s * 0.12); g.stroke()
  }
})
const tiled = (t, u, v) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); return t }
// a rounded box whose corners flow into each other, e: how square it is
const pebble = (w, h, d, e, bottom = 0) => {
  const g = new THREE.SphereGeometry(1, 64, 44), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), k = (Math.abs(v.x) ** e + Math.abs(v.y) ** (e * 0.8) + Math.abs(v.z) ** e) ** (-1 / e); v.multiplyScalar(k); p.setXYZ(i, v.x * w / 2, Math.max(v.y, bottom ? -bottom : -9) * h / 2, v.z * d / 2) }
  g.computeVertexNormals()
  return g
}

// Over-ear headphones, laid down with their cups turned flat.
export function createHeadphones(at, turn) {
  const { group, add } = kit(at, turn), shell = lit([0.66, 0.655, 0.64], { gloss: 0.26, tight: 34 }), steel = lit([0.72, 0.71, 0.69], { gloss: 0.6, tight: 90 }), dark = lit([0.035, 0.034, 0.034], { gloss: 0.12 })
  const cloth = lit([0.92, 0.88, 0.80], { map: tiled(knit('#d9cfbd', '#b9ad99', 16), 5, 2) }), mesh = lit([0.92, 0.88, 0.80], { map: tiled(knit('#ddd4c4', '#a99d8a', 16), 9, 1.4) })
  for (const s of [-1, 1]) {
    const x = s * 0.060
    add(pebble(0.0640, 0.0230, 0.0830, 3.6), cloth, x, 0.0118, 0) // the cushion it lies on
    add(pebble(0.0605, 0.0050, 0.0795, 4.2), dark, x, 0.0214, 0)
    add(pebble(0.0630, 0.0330, 0.0820, 4.0, 0.35), shell, x, 0.0262, 0) // the metal cup
    add(new THREE.TorusGeometry(0.0125, 0.0004, 8, 60).rotateX(Math.PI / 2), dark, x, 0.0428, 0.012).scale.set(0.9, 1, 1.5)
    if (s > 0) { add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0062, 36).rotateX(Math.PI / 2), steel, x + 0.014, 0.0300, -0.0415); add(pebble(0.0150, 0.0052, 0.0040, 3), steel, x - 0.012, 0.0300, -0.0405) }
    // the arm: out of the cup, into the band
    add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.0070, 28).rotateX(Math.PI / 2), dark, x, 0.0290, -0.0410)
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, 0.0290, -0.040), V(x + s * 0.0010, 0.0288, -0.062), V(x - s * 0.0006, 0.0282, -0.084)]), 24, 0.0036, 18), steel)
  }
  const arc = (r, y, n = 24) => [...Array(n + 1)].map((_, i) => { const a = Math.PI * (i / n); return V(-Math.cos(a) * (0.0596 - r), y - Math.sin(a) * 0.004, -0.080 - Math.sin(a) ** 0.86 * (0.066 - r)) })
  const frame = lit([0.80, 0.78, 0.72], { gloss: 0.10, tight: 20 })
  for (const k of [-1, 1]) { const line = arc(0, 0.0280 + k * 0.0125); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 90, 0.0033, 14), frame); for (const e of [line[0], line.at(-1)]) add(new THREE.SphereGeometry(0.0033, 18, 12), frame, e.x, e.y, e.z) }
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.0033, 0.0033, 0.025, 16), frame, s * 0.0596, 0.0280, -0.080)
  // knitted cloth stretched between the two rails
  const rail = arc(0.0006, 0.0280, 60), P = [], U = [], X = []
  rail.forEach((q, i) => { for (let k = 0; k <= 6; k++) { const v = k / 6 * 2 - 1, sag = (1 - v * v) * 0.0032, a = Math.PI * (i / 60); P.push(q.x + Math.cos(a) * sag, q.y + v * 0.0125, q.z + Math.sin(a) * sag); U.push(i / 60, k / 6) } })
  for (let i = 0; i < 60; i++) for (let k = 0; k < 6; k++) { const a = i * 7 + k; X.push(a, a + 7, a + 1, a + 1, a + 7, a + 8) }
  const net = new THREE.BufferGeometry()
  net.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); net.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); net.setIndex(X); net.computeVertexNormals()
  add(net, mesh)
  return group
}

// ---- the phone. Its shape was modelled in millimetres with Sculta (phone/pixel8.sculta) and is loaded from pixel8.glb.
const COVER = Object.values(import.meta.glob('/phone/cover.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { query: '?url', import: 'default', eager: true }))[0]

// A black and white collage in tight overlapping pieces: a night city, records, a stage, and a few words.
function collage(g, w, h) {
  let seed = 29
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`
  const slope = (x0, y0, x1, y1, ...c) => { const f = g.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => f.addColorStop(i / (c.length - 1), k)); return f }
  const glow = (x, y, r, v, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, grey(v, a)); f.addColorStop(1, grey(v, 0)); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2) }
  const shape = (fill, ...pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill() }
  const piece = (x, y, pw, ph, turn, draw) => { g.save(); g.translate(x, y); g.rotate(turn); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 20; g.shadowOffsetY = 5; g.fillStyle = '#0a0a0a'; g.fillRect(-pw / 2, -ph / 2, pw, ph); g.shadowColor = 'transparent'; g.beginPath(); g.rect(-pw / 2, -ph / 2, pw, ph); g.clip(); g.translate(-pw / 2, -ph / 2); draw(pw, ph); const v = g.createRadialGradient(pw / 2, ph / 2, Math.min(pw, ph) * 0.3, pw / 2, ph / 2, Math.max(pw, ph) * 0.72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.50)'); g.fillStyle = v; g.fillRect(0, 0, pw, ph); g.restore() }
  const say = (s, x, y, size, weight, v, wide, align = 'left', face = '"Public Sans", sans-serif') => { g.fillStyle = grey(v); g.font = `${weight} ${size}px ${face}`; g.textAlign = align; g.fillText(s, x, y, wide); g.textAlign = 'left' }
  // somebody in a hood, seen against the light: never a face
  const hood = (x, y, s, v, rim) => { g.save(); g.translate(x, y); g.scale(s, s); const body = () => { g.beginPath(); g.moveTo(-120, 230); g.bezierCurveTo(-124, 90, -92, 46, -50, 26); g.bezierCurveTo(-66, -26, -52, -92, 0, -96); g.bezierCurveTo(52, -92, 66, -26, 50, 26); g.bezierCurveTo(92, 46, 124, 90, 120, 230); g.closePath() }; g.lineWidth = 9; g.strokeStyle = grey(rim, 0.75); body(); g.stroke(); g.fillStyle = slope(-110, -90, 110, 230, grey(v + 26), grey(v), grey(Math.max(0, v - 12))); g.fill(); g.fillStyle = grey(4); g.beginPath(); g.ellipse(0, -28, 32, 45, 0, 0, 7); g.fill(); g.strokeStyle = grey(rim, 0.16); g.lineWidth = 5; for (const k of [-70, -26, 30, 74]) { g.beginPath(); g.moveTo(k, 60); g.quadraticCurveTo(k * 1.15, 140, k * 0.9, 230); g.stroke() } g.restore() }

  const street = (pw, ph) => { g.fillStyle = slope(0, 0, 0, ph, grey(26), grey(120), grey(30)); g.fillRect(0, 0, pw, ph); const cx = pw * 0.5, cy = ph * 0.56; glow(cx, cy, pw * 0.55, 255, 0.95)
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const a = pw * (0.62 - k * 0.115), b = pw * (0.62 - (k + 1) * 0.115), H = ph * (0.62 - k * 0.075 + rnd() * 0.05), v = 14 + k * 13; shape(slope(cx + s * a, 0, cx + s * b, 0, grey(v), grey(v + 18)), [cx + s * a, cy + ph * 0.3], [cx + s * a, cy - H], [cx + s * b, cy - H * 0.78], [cx + s * b, cy + ph * 0.18]); for (let i = 0; i < 26; i++) { g.fillStyle = grey(225, rnd() * 0.75); const u = rnd(); g.fillRect(cx + s * (b + (a - b) * u) - 3, cy - H * 0.76 * rnd(), 5, 9) } }
    shape(slope(0, cy, 0, ph, grey(150), grey(18)), [cx - 12, cy], [cx + 12, cy], [pw * 1.1, ph], [-pw * 0.1, ph]); for (let i = 0; i < 7; i++) shape(grey(235, 0.8), [cx - 2 - i * 0.8, cy + 12 + i * i * 5], [cx + 2 + i * 0.8, cy + 12 + i * i * 5], [cx + 3 + i * 1.5, cy + 20 + i * i * 6], [cx - 3 - i * 1.5, cy + 20 + i * i * 6]) }
  const record = (pw, ph) => { g.fillStyle = slope(0, 0, pw, ph, grey(196), grey(110)); g.fillRect(0, 0, pw, ph); const x = pw * 0.52, y = ph * 0.52, r = Math.min(pw, ph) * 0.60; g.fillStyle = grey(9); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); for (let k = 0; k < 30; k++) { g.strokeStyle = grey(70, 0.10 + (k % 5 === 0) * 0.25); g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r * (0.40 + k * 0.0195), 0, 7); g.stroke() } for (const a of [0.7, 3.84]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = slope(0, -50, 0, 50, 'rgba(255,255,255,0)', 'rgba(255,255,255,.38)', 'rgba(255,255,255,0)'); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -0.24, 0.24); g.fill(); g.restore() } g.fillStyle = grey(232); g.beginPath(); g.arc(x, y, r * 0.37, 0, 7); g.fill(); say('LATE NIGHT', x, y - r * 0.12, r * 0.115, 900, 16, r * 0.62, 'center'); say('BUILDS', x, y + r * 0.21, r * 0.115, 900, 16, r * 0.6, 'center'); g.fillStyle = grey(10); g.beginPath(); g.arc(x, y, r * 0.035, 0, 7); g.fill() }
  const stage = (pw, ph) => { g.fillStyle = slope(0, 0, 0, ph, grey(6), grey(60), grey(4)); g.fillRect(0, 0, pw, ph); for (const [x, a] of [[0.12, 0.5], [0.34, 0.16], [0.66, -0.2], [0.9, -0.5]]) { g.save(); g.translate(pw * x, -10); g.rotate(a); g.fillStyle = slope(0, 0, 0, ph, 'rgba(255,255,255,.70)', 'rgba(255,255,255,0)'); g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.lineTo(pw * 0.17, ph); g.lineTo(-pw * 0.17, ph); g.fill(); g.restore() } glow(pw * 0.5, ph * 0.52, pw * 0.5, 255, 0.75); hood(pw * 0.5, ph * 0.50, ph / 640, 12, 250); for (let i = 0; i < 16; i++) { const x = (i / 15) * pw, y = ph * (0.86 + 0.05 * Math.sin(i * 2.3)); g.fillStyle = grey(2); g.beginPath(); g.arc(x, y + 26, 30, 0, 7); g.fill(); if (i % 2) { g.lineWidth = 15; g.lineCap = 'round'; g.strokeStyle = grey(2); g.beginPath(); g.moveTo(x, y + 40); g.lineTo(x + 16 * Math.sin(i), y - 62 - 20 * rnd()); g.stroke() } } g.fillStyle = grey(2); g.fillRect(0, ph * 0.93, pw, ph) }
  const portrait = (v, back, rim, s) => (pw, ph) => { g.fillStyle = slope(0, 0, pw, ph, grey(back), grey(back * 0.45)); g.fillRect(0, 0, pw, ph); glow(pw * 0.72, ph * 0.24, pw * 0.8, 255, 0.35); hood(pw * 0.5, ph * 0.56, s, v, rim) }
  const player = (name, by, at) => (pw, ph) => { g.fillStyle = grey(20); g.fillRect(0, 0, pw, ph); g.fillStyle = grey(74); g.fillRect(18, 18, ph * 0.42, ph * 0.42); say(name, ph * 0.42 + 36, 18 + ph * 0.18, ph * 0.15, 800, 245, pw - ph * 0.42 - 54); say(by, ph * 0.42 + 36, 18 + ph * 0.37, ph * 0.12, 500, 160, pw - ph * 0.42 - 54); g.fillStyle = grey(84); g.fillRect(18, ph * 0.60, pw - 36, 5); g.fillStyle = grey(240); g.fillRect(18, ph * 0.60, (pw - 36) * at, 5); g.beginPath(); g.arc(18 + (pw - 36) * at, ph * 0.60 + 2, 8, 0, 7); g.fill(); const y = ph * 0.82, q = ph * 0.085; g.fillRect(pw / 2 - q * 0.7, y - q, q * 0.45, q * 2); g.fillRect(pw / 2 + q * 0.25, y - q, q * 0.45, q * 2); for (const s of [-1, 1]) { shape(grey(240), [pw / 2 + s * q * 3, y - q], [pw / 2 + s * q * 4.4, y], [pw / 2 + s * q * 3, y + q]); shape(grey(240), [pw / 2 + s * q * 4.3, y - q], [pw / 2 + s * q * 5.7, y], [pw / 2 + s * q * 4.3, y + q]) } }
  const words = (list, dark) => (pw, ph) => { g.fillStyle = grey(dark ? 12 : 236); g.fillRect(0, 0, pw, ph); const s = (ph * 0.94) / list.length; list.forEach((l, i) => say(l, pw * 0.05, s * (i + 0.88), s * 1.06, 900, dark ? 240 : 14, pw * 0.90)) }
  const card = (pw, ph) => { g.fillStyle = grey(72); g.fillRect(0, 0, pw, ph); g.fillStyle = grey(228); g.fillRect(26, 26, 46, 46); say('Note to self', 86, 46, 23, 700, 240); say('3:07 am', 86, 72, 20, 500, 178); ; ['One more line,', 'one more try.', 'The city sleeps,', 'the cursor blinks,', 'and somewhere in it', 'is the good part.'].forEach((l, i) => say(l, 26, 128 + i * 43, 35, 700, 246, pw - 46)) }
  const moon = (pw, ph) => { g.fillStyle = grey(7); g.fillRect(0, 0, pw, ph); for (let i = 0; i < 70; i++) { g.fillStyle = grey(255, rnd() * 0.8); g.fillRect(rnd() * pw, rnd() * ph * 0.7, 2.4, 2.4) } const r = pw * 0.30; glow(pw * 0.56, ph * 0.40, r * 2, 255, 0.30); g.fillStyle = grey(226); g.beginPath(); g.arc(pw * 0.56, ph * 0.40, r, 0, 7); g.fill(); for (const [x, y, q] of [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.30], [-0.1, 0.45, 0.16], [0.35, -0.42, 0.14], [-0.5, 0.2, 0.12]]) { g.fillStyle = grey(168, 0.75); g.beginPath(); g.arc(pw * 0.56 + x * r, ph * 0.40 + y * r, q * r, 0, 7); g.fill() } shape(grey(2), [0, ph], [0, ph * 0.80], [pw * 0.22, ph * 0.70], [pw * 0.42, ph * 0.82], [pw * 0.66, ph * 0.66], [pw, ph * 0.80], [pw, ph]) }
  const tape = (pw, ph) => { g.fillStyle = slope(0, 0, pw, ph, grey(170), grey(90)); g.fillRect(0, 0, pw, ph); g.save(); g.translate(pw / 2, ph / 2); g.rotate(-0.12); const a = pw * 0.84, b = a * 0.62; g.fillStyle = grey(16); g.beginPath(); g.roundRect(-a / 2, -b / 2, a, b, 14); g.fill(); g.fillStyle = grey(236); g.beginPath(); g.roundRect(-a * 0.43, -b * 0.40, a * 0.86, b * 0.58, 8); g.fill(); say('DEMO No. 1', -a * 0.38, -b * 0.23, b * 0.14, 800, 20); g.fillStyle = grey(20); g.beginPath(); g.roundRect(-a * 0.30, -b * 0.14, a * 0.60, b * 0.26, b * 0.13); g.fill(); for (const s of [-1, 1]) { g.fillStyle = grey(238); g.beginPath(); g.arc(s * a * 0.19, -b * 0.01, b * 0.095, 0, 7); g.fill(); g.fillStyle = grey(20); g.beginPath(); g.arc(s * a * 0.19, -b * 0.01, b * 0.04, 0, 7); g.fill() } shape(grey(46), [-a * 0.30, b / 2], [-a * 0.25, b * 0.28], [a * 0.25, b * 0.28], [a * 0.30, b / 2]); g.restore() }
  const car = (pw, ph) => { g.fillStyle = slope(0, 0, 0, ph, grey(40), grey(10)); g.fillRect(0, 0, pw, ph); const x = pw / 2, y = ph * 0.58; shape(grey(20), [x - pw * 0.30, y - ph * 0.08], [x - pw * 0.21, y - ph * 0.30], [x + pw * 0.21, y - ph * 0.30], [x + pw * 0.30, y - ph * 0.08]); shape(slope(0, y - ph * 0.28, 0, y, grey(150), grey(46)), [x - pw * 0.25, y - ph * 0.09], [x - pw * 0.18, y - ph * 0.27], [x + pw * 0.18, y - ph * 0.27], [x + pw * 0.25, y - ph * 0.09]); g.fillStyle = slope(0, y - ph * 0.1, 0, y + ph * 0.18, grey(86), grey(14)); g.beginPath(); g.roundRect(x - pw * 0.40, y - ph * 0.10, pw * 0.80, ph * 0.28, 18); g.fill(); g.fillStyle = grey(6); g.fillRect(x - pw * 0.19, y - ph * 0.02, pw * 0.38, ph * 0.09); for (const s of [-1, 1]) { glow(x + s * pw * 0.29, y + ph * 0.02, pw * 0.26, 255, 1); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + s * pw * 0.29, y + ph * 0.02, pw * 0.055, ph * 0.042, 0, 0, 7); g.fill() } glow(x, ph * 0.96, pw * 0.5, 255, 0.18) }
  const phones = (pw, ph) => { g.fillStyle = slope(0, 0, pw, ph, grey(224), grey(150)); g.fillRect(0, 0, pw, ph); const x = pw / 2, y = ph * 0.54, r = pw * 0.29; g.strokeStyle = grey(18); g.lineWidth = pw * 0.065; g.beginPath(); g.arc(x, y, r, Math.PI * 1.02, Math.PI * 1.98); g.stroke(); for (const s of [-1, 1]) { g.fillStyle = slope(x + s * r - 40, 0, x + s * r + 40, 0, grey(60), grey(10)); g.beginPath(); g.roundRect(x + s * r - pw * 0.085, y - ph * 0.03, pw * 0.17, ph * 0.30, pw * 0.07); g.fill() } }

  g.fillStyle = '#0c0c0c'
  g.fillRect(0, 0, w, h)
  const P = (x, y, pw, ph, turn, draw) => piece(x * w, y * h, pw * w, ph * h, turn, draw)
  P(0.24, 0.045, 0.52, 0.14, 0, moon); P(0.74, 0.05, 0.56, 0.16, 0.02, street)
  P(0.18, 0.345, 0.42, 0.20, 0, portrait(38, 214, 255, 0.92)); P(0.56, 0.350, 0.42, 0.19, 0.05, record); P(0.86, 0.35, 0.32, 0.21, -0.02, portrait(18, 120, 235, 0.80))
  P(0.19, 0.505, 0.42, 0.125, -0.02, player('Slow Sunday', 'made on this desk', 0.42)); P(0.47, 0.505, 0.27, 0.155, 0.015, words(['STAY', 'UP', 'MAKE', 'IT'], true))
  P(0.80, 0.52, 0.44, 0.165, 0.045, card)
  P(0.17, 0.645, 0.38, 0.165, 0.02, car); P(0.54, 0.665, 0.42, 0.21, -0.015, stage); P(0.87, 0.67, 0.30, 0.155, 0, phones)
  P(0.17, 0.790, 0.38, 0.145, -0.02, tape); P(0.83, 0.80, 0.38, 0.17, 0.03, street); P(0.50, 0.815, 0.36, 0.115, 0.035, player('Ship It', 'version nine', 0.78))
  P(0.22, 0.925, 0.50, 0.165, 0, portrait(30, 176, 255, 0.98)); P(0.62, 0.935, 0.36, 0.15, -0.03, words(['LOUD', 'IDEAS', 'ONLY'], false)); P(0.90, 0.935, 0.26, 0.15, 0.01, moon)
  say('@tejaswi', w * 0.93, h * 0.978, 34, 600, 236, w, 'right')
}

export function createPhone(at, turn) {
  const { group } = kit(at, turn), black = lit([0.017, 0.017, 0.018], { gloss: 0.16, tight: 22 }), satin = lit([0.034, 0.034, 0.037], { gloss: 0.42, tight: 40 }), jet = lit([0.006, 0.006, 0.008], { gloss: 0.9, tight: 140 }), rim = lit([0.17, 0.17, 0.18], { gloss: 0.8, tight: 60 })
  const looks = { bumper: black, keys: black, body: satin, bar: lit([0.085, 0.085, 0.092], { gloss: 0.55, tight: 26 }), panel: jet, pill: jet, mic: jet, rims: rim, flashring: rim, inner: lit([0.060, 0.060, 0.070], { gloss: 0.6 }), lens: lit([0.018, 0.026, 0.070], { gloss: 1, tight: 180 }), flash: lit([0.86, 0.80, 0.62], { gloss: 0.4 }) }
  new GLTFLoader().load(`/room/pixel8.glb?v=${import.meta.env.VITE_ROOM_V}`, (file) => file.scene.traverse((o) => { if (o.isMesh) o.material = looks[o.name] ?? looks[o.name.replace(/_\d+$/, '')] ?? black }) || group.add(file.scene), undefined, (e) => console.error('The phone could not be loaded.', e))
  {
    // the picture lies just under the gloss, in the two openings of the case
    const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c), g = c.getContext('2d'), w = 900, h = 2025, mm = h / 141.75
    c.width = w; c.height = h
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 16
    const finish = () => {
      g.globalCompositeOperation = 'source-atop'
      for (let i = 0; i < 30000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.10)'; g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6) }
      g.globalCompositeOperation = 'destination-in'
      g.fillStyle = '#000'
      g.beginPath(); g.roundRect(0, 0, w, 13.4 * mm, 5.5 * mm); g.roundRect(0, 38.65 * mm, w, 103.1 * mm, 8.5 * mm); g.fill()
      g.globalCompositeOperation = 'source-over'
      t.needsUpdate = true
    }
    const own = () => { collage(g, w, h); finish() }
    if (COVER) { const i = new Image(); i.onload = () => { const k = Math.max(w / i.width, h / i.height); g.drawImage(i, (w - i.width * k) / 2, (h - i.height * k) / 2, i.width * k, i.height * k); finish() }; i.onerror = own; i.src = COVER } else document.fonts.load('900 40px "Public Sans"').then(own, own)
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.063, 0.14175).rotateX(-Math.PI / 2), lit([1.15, 1.15, 1.15], { map: t, alpha: true, gloss: 0.12, tight: 60 }))
    o.position.set(0, 0.00925, -0.001025)
    o.renderOrder = 1
    group.add(o)
  }
  group.position.y += 0.0009 // the case keeps the phone off the desk
  group.updateMatrixWorld(true)
  return { group, box: new THREE.Box3(V(-0.0371, 0, -0.077), V(0.0371, 0.0123, 0.077)).applyMatrix4(group.matrixWorld) }
}

export function createPencil(from, to) { // six-sided, sharpened, with its eraser
  const group = new THREE.Group(), l = from.distanceTo(to), add = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; group.add(o) }, r = 0.0036
  add(new THREE.CylinderGeometry(r, r, l - 0.034, 6), lit([0.80, 0.47, 0.07], { gloss: 0.12, tight: 26 }), 0.017 + (l - 0.034) / 2)
  add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.009, 24), lit([0.60, 0.58, 0.54], { gloss: 0.5, tight: 40 }), 0.0125)
  add(new THREE.CylinderGeometry(r * 0.95, r * 0.90, 0.009, 24), lit([0.66, 0.27, 0.24]), 0.0045)
  add(new THREE.CylinderGeometry(0.0010, r, 0.014, 18), lit([0.72, 0.52, 0.32]), l - 0.010)
  add(new THREE.ConeGeometry(0.0010, 0.004, 14), lit([0.03, 0.03, 0.032], { gloss: 0.2 }), l - 0.001)
  group.position.copy(from)
  group.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize())
  return group
}

export function createBow() { // the bear's bow tie
  const { group, add } = kit(V(0.7400, 0.8945, -0.3520), 0.03), silk = lit([0.50, 0.070, 0.050], { gloss: 0.07, tight: 18 })
  for (const s of [-1, 1]) {
    const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = (x + 1) / 2, k = 0.34 + 0.72 * t ** 0.8, fold = 1 - 0.14 * Math.cos(p.getY(i) * 9) * (1 - t); p.setXYZ(i, s * (0.0200 + x * 0.0185), p.getY(i) * k * 0.0155 * fold, p.getZ(i) * k * 0.0092) }
    g.computeVertexNormals()
    add(g, silk)
  }
  add(pebble(0.0125, 0.0150, 0.0135, 3), lit([0.44, 0.058, 0.042], { gloss: 0.07, tight: 18 }), 0, 0, 0.0014)
  return group
}
