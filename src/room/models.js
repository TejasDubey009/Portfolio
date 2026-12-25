// The globe on the shelf, the school bag under the desk, the bear's face and what is fitted to the camera. The first two take the place of plain shapes in the render, so they have
// to look rendered with it: their colours are the ones the old shapes had in the picture, and they go through the very same
// light calculation as the rest of the room.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { light, RELIGHT } from './light'

const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geo, mat)
  o.position.set(x, y, z)
  return o
}
const lin = (r, g, b) => new THREE.Color(r, g, b) // linear, the way the render's materials were written down

// `color` is what the thing looks like in the evening picture, in the light of its own corner. A little shape is added to
// it (softer from above, a touch from the front), then the room's own light takes over for every other time of day.
function rendered({ color, albedo = null, map = null, height = null, raise = 0, weave = null, bump = 0, sheen = 0, soot = false }) {
  return new THREE.ShaderMaterial({
    defines: { ...(map && { MAP: 1 }), ...(height && { HEIGHT: 1 }), ...(weave && { WEAVE: 1 }), ...(soot && { SOOT: 1 }), ...(albedo && { ALBEDO: 1 }) },
    uniforms: { ...light, uColor: { value: color }, uAlbedo: { value: albedo }, tMap: { value: map }, tHeight: { value: height }, uRaise: { value: raise }, tWeave: { value: weave }, uBump: { value: bump }, uSheen: { value: sheen } },
    vertexShader: `
      #ifdef SOOT
      attribute vec3 color;
      #endif
      uniform sampler2D tHeight; uniform float uRaise; varying vec2 vUv; varying vec3 vN, vP; varying float vSoot;
      void main(){
        vUv = uv; vSoot = 1.0; vec3 p = position;
        #ifdef SOOT
        vSoot = color.r;
        #endif
        #ifdef HEIGHT
        p += normal * texture2D(tHeight, uv).r * uRaise;
        #endif
        vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uAlbedo; uniform sampler2D tMap, tHeight, tWeave; uniform float uBump, uSheen; varying vec2 vUv; varying vec3 vN, vP; varying float vSoot;
      ${RELIGHT}
      vec3 dent(vec3 n, float h){ // lean the surface the way the height picture says
        vec3 dx = dFdx(vP), dy = dFdy(vP), a = cross(dy, n), b = cross(n, dx); float k = dot(dx, a);
        return normalize(abs(k) * n - sign(k) * (dFdx(h) * a + dFdy(h) * b) * uBump);
      }
      void main(){
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), c = uColor, flatN = n;
        #ifdef MAP
        c *= texture2D(tMap, vUv).rgb;
        #endif
        #ifdef HEIGHT
        n = dent(n, texture2D(tHeight, vUv).r);
        #endif
        #ifdef WEAVE
        float t = texture2D(tWeave, vUv * 26.0).r; n = dent(n, t * 0.4); c *= 0.80 + 0.32 * t;
        #endif
        vec3 v = normalize(cameraPosition - vP);
        float shape = 0.58 + 0.36 * n.y + 0.50 * max(dot(n, normalize(vec3(0.35, 0.45, 0.82))), 0.0);
        c = c * shape * vSoot + uSheen * vSoot * vec3(1.0, 0.52, 0.18) * pow(max(dot(n, normalize(v + vec3(0.2, 0.8, 0.4))), 0.0), 22.0);
        vec3 col = relight(c, vP, normalize(mix(flatN, n, 0.6)));
        #ifdef ALBEDO // by day it is lit from its real colour, the way the floor round it is
        vec3 by = uAlbedo;
        #ifdef MAP
        by *= texture2D(tMap, vUv).rgb;
        #endif
        #ifdef WEAVE
        by *= 0.80 + 0.32 * t;
        #endif
        by *= (0.44 + 0.22 * n.y + 0.42 * max(dot(n, normalize(vec3(0.35, 0.45, 0.82))), 0.0)) * vSoot * vec3(1.0, 0.90, 0.77) * (0.86 + 0.16 * uNoon);
        col = mix(col, (1.0 - exp(-by * 1.5)) * 0.95 + uSheen * 1.5 * pow(max(dot(n, normalize(v + vec3(0.2, 0.8, 0.4))), 0.0), 22.0), min(1.0, uDay * 1.2));
        #endif
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide,
  })
}

// Small repeating surfaces, drawn rather than loaded.
function surface(size, repeat, paint) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d'), d = g.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = Math.max(0, Math.min(255, paint(x, y) * 255)), i = (y * size + x) * 4
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v
    d.data[i + 3] = 255
  }
  g.putImageData(d, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.anisotropy = 4
  return t
}

export function createGlobe(contactShadow) {
  const load = new THREE.TextureLoader(), map = load.load('/room/globe.webp'), height = load.load('/room/globe-height.webp')
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const grain = surface(128, [3, 1], (x, y) => 0.72 + 0.2 * Math.sin(y * 0.55 + Math.sin(x * 0.05) * 1.6) * Math.sin(y * 0.19) + Math.random() * 0.08)
  const wood = rendered({ color: lin(0.034, 0.0098, 0.0014), map: grain, sheen: 0.01 }), brass = rendered({ color: lin(0.046, 0.021, 0.0038), sheen: 0.05 }), mark = rendered({ color: lin(0.012, 0.005, 0.001) })
  const R = 0.073, group = new THREE.Group(), tilt = new THREE.Group(), ball = new THREE.Group()
  // land stands a hair above the sea, so its edge catches the light
  ball.add(mesh(new THREE.SphereGeometry(R, 128, 80), rendered({ color: lin(0.122, 0.049, 0.0168), map, height, raise: 0.0016, bump: 0.0022, sheen: 0.012 })))
  tilt.add(ball)
  const arm = new THREE.TorusGeometry(R + 0.0105, 0.0026, 12, 96, Math.PI * 1.04)
  arm.scale(1, 1, 1.5)
  arm.rotateZ(-Math.PI * 0.52)
  tilt.add(mesh(arm, brass))
  for (const s of [-1, 1]) {
    tilt.add(mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.013, 14), brass, 0, s * (R + 0.005), 0), mesh(new THREE.SphereGeometry(0.0046, 20, 14), brass, 0, s * (R + 0.0125), 0))
  }
  for (let k = -5; k <= 5; k++) { // degree marks along the arm
    const a = (k / 6) * Math.PI * 0.5, m = mesh(new THREE.BoxGeometry(0.0034, 0.0007, 0.0052), mark, Math.cos(a) * (R + 0.0112), Math.sin(a) * (R + 0.0112), 0)
    m.rotation.z = a
    tilt.add(m)
  }
  tilt.rotation.z = -0.41 // the Earth's own 23.5 degrees
  tilt.position.y = 0.13
  const foot = [[0, 0], [0.05, 0], [0.0515, 0.003], [0.05, 0.007], [0.044, 0.0095], [0.024, 0.012], [0.0125, 0.0155], [0.0085, 0.021], [0.0115, 0.0255], [0.0115, 0.028], [0.0068, 0.032], [0.006, 0.04], [0, 0.041]]
  group.add(contactShadow(0.15, 0.15), mesh(new THREE.LatheGeometry(foot.map(([x, y]) => new THREE.Vector2(Math.max(x, 1e-5), y)), 64), wood), mesh(new THREE.CylinderGeometry(0.0048, 0.0052, 0.011, 20), brass, 0, 0.0435, 0), tilt)
  let speed = 0
  ball.rotation.y = -2.75
  return {
    group,
    spin() { speed = Math.min(16, speed + 9) },
    update(dt) {
      if (!speed) return
      ball.rotation.y += speed * dt
      speed *= Math.exp(-dt * 0.75)
      if (speed < 0.03) speed = 0
    },
  }
}

// A box with softened, slightly swollen sides. `power` 2 is a ball, higher is boxier.
function pillow(w, h, d, power, shape) {
  const g = new THREE.BoxGeometry(2, 2, 2, 44, 52, 26), p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.divideScalar((Math.abs(v.x) ** power + Math.abs(v.y) ** power + Math.abs(v.z) ** power) ** (1 / power))
    shape?.(v)
    p.setXYZ(i, (v.x * w) / 2, (v.y * h) / 2, (v.z * d) / 2)
  }
  // the box's six sides are separate, so the normals of points that share a place are added up: no edge shows where they meet
  g.computeVertexNormals()
  const nor = g.attributes.normal, sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`
  for (let i = 0; i < p.count; i++) { const k = key(i); sum.set(k, (sum.get(k) ?? new THREE.Vector3()).add(v.fromBufferAttribute(nor, i))) }
  for (let i = 0; i < p.count; i++) { v.copy(sum.get(key(i))).normalize(); nor.setXYZ(i, v.x, v.y, v.z) }
  return g
}
// Ground-in darkness towards the floor, where no light reaches: written into the shape so that every part shares it.
function settle(o, dark = 0.42, low = -0.02, high = 0.34) {
  o.updateMatrixWorld(true)
  const v = new THREE.Vector3()
  o.traverse((m) => {
    if (!m.isMesh || !m.material.defines?.SOOT) return
    const p = m.geometry.attributes.position, c = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) c.fill(dark + (1 - dark) * THREE.MathUtils.smoothstep(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).y, low, high), i * 3, i * 3 + 3)
    m.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3))
  })
}

export function createBackpack(contactShadow) {
  const weave = surface(64, [1, 1], (x, y) => 0.5 + 0.42 * (((x >> 2) + (y >> 2)) & 1) * Math.abs(Math.sin((x + y) * 0.39)) + Math.random() * 0.08)
  const S = (color, o) => rendered({ color, weave, bump: 0.0011, soot: true, ...o }), plain = { weave: null, bump: 0 }
  const navy = S(lin(0.0046, 0.0031, 0.0012), { albedo: lin(0.088, 0.100, 0.052) }), deep = S(lin(0.0032, 0.0021, 0.0009), { albedo: lin(0.055, 0.064, 0.035) }), red = S(lin(0.0190, 0.0046, 0.0011), { albedo: lin(0.440, 0.165, 0.055) }), edge = S(lin(0.0105, 0.0014, 0.0007), { ...plain, albedo: lin(0.290, 0.100, 0.035) })
  const tan = S(lin(0.0175, 0.0058, 0.0012), { ...plain, albedo: lin(0.430, 0.230, 0.090) }), zip = S(lin(0.0015, 0.0009, 0.0006), { ...plain, albedo: lin(0.022, 0.020, 0.020) }), dull = S(lin(0.021, 0.0105, 0.0034), { ...plain, albedo: lin(0.450, 0.330, 0.160), sheen: 0.01 })
  const bag = new THREE.Group()
  // body: fuller at the bottom, narrower at the shoulders, with a few soft dents
  const dents = (v) => { v.z += 0.05 * Math.sin(v.x * 5.1 + v.y * 2.3) * (1 - v.y * v.y) * 0.5; v.x += 0.022 * Math.sin(v.y * 7.7 + 1); v.y -= v.y > 0 ? 0.05 * v.x * v.x : 0 }
  bag.add(mesh(pillow(0.345, 0.445, 0.185, 3.5, (v) => { v.x *= 1 - 0.13 * THREE.MathUtils.smoothstep(v.y, -0.2, 1); v.z *= 1 - 0.2 * THREE.MathUtils.smoothstep(v.y, 0, 1); dents(v) }), navy, 0, 0.2225, 0))
  bag.add(mesh(pillow(0.33, 0.075, 0.186, 4, null), tan, 0, 0.038, 0)) // leather bottom
  // front pocket, its lid and zip
  bag.add(mesh(pillow(0.262, 0.185, 0.085, 3.6, dents), red, 0, 0.128, 0.09))
  bag.add(mesh(pillow(0.268, 0.062, 0.09, 4.2, null), red, 0, 0.202, 0.09))
  const tube = (pts, r, m, flat = 1) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 72, r, 10)
    const o = mesh(g, m)
    if (flat !== 1) o.scale.z = flat
    return o
  }
  bag.add(tube([[-0.123, 0.171, 0.115], [-0.075, 0.17, 0.133], [0, 0.1695, 0.1385], [0.075, 0.17, 0.133], [0.123, 0.171, 0.115]], 0.0028, zip))
  bag.add(tube([[-0.129, 0.05, 0.106], [-0.134, 0.13, 0.108], [-0.129, 0.222, 0.1], [-0.06, 0.236, 0.108], [0.06, 0.236, 0.108], [0.129, 0.222, 0.1], [0.134, 0.13, 0.108], [0.129, 0.05, 0.106]], 0.0032, edge))
  // main zip, over the top and down both sides
  bag.add(tube([[-0.156, 0.19, 0.052], [-0.152, 0.3, 0.05], [-0.128, 0.4, 0.042], [-0.07, 0.436, 0.036], [0, 0.441, 0.034], [0.07, 0.436, 0.036], [0.128, 0.4, 0.042], [0.152, 0.3, 0.05], [0.156, 0.19, 0.052]], 0.0036, zip))
  for (const [x, y, z, a] of [[0.086, 0.1605, 0.133, 0.2], [0.09, 0.422, 0.046, -0.7]]) { // zip pulls
    const pull = new THREE.Group()
    pull.position.set(x, y, z)
    pull.rotation.z = a
    pull.add(mesh(new THREE.TorusGeometry(0.0046, 0.0011, 8, 20), dull), mesh(new THREE.BoxGeometry(0.0062, 0.02, 0.0024), red, 0, -0.0145, 0.0008))
    bag.add(pull)
  }
  // leather patch with two slots
  const patch = new THREE.Shape()
  patch.moveTo(0, 0.02); patch.lineTo(0.02, 0); patch.lineTo(0, -0.02); patch.lineTo(-0.02, 0); patch.closePath()
  for (const s of [-1, 1]) { const h = new THREE.Path(); h.moveTo(s * 0.0045 - 0.0016, 0.007); h.lineTo(s * 0.0045 + 0.0016, 0.007); h.lineTo(s * 0.0045 + 0.0016, -0.007); h.lineTo(s * 0.0045 - 0.0016, -0.007); h.closePath(); patch.holes.push(h) }
  bag.add(mesh(new THREE.ExtrudeGeometry(patch, { depth: 0.0016, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0007, bevelSegments: 2 }), tan, 0, 0.318, 0.0855))
  // handle, shoulder straps, side pocket with a bottle in it
  // The handle and both shoulder straps come out of one stitched band across the top of the back, below the top edge, and
  // the straps go back into the bag at its bottom corners: both ends are inside it, so nothing hangs loose.
  bag.add(mesh(pillow(0.205, 0.05, 0.034, 4.5, null), deep, 0, 0.402, -0.058))
  const ribbon = (pts, w, t, m, up = new THREE.Vector3(1, 0, 0)) => { // a flat strap: wide across, thin through
    const path = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), g = new THREE.BufferGeometry(), P = [], U = [], I = [], n = 64, k = 12, a = new THREE.Vector3(), b = new THREE.Vector3()
    for (let i = 0; i <= n; i++) {
      const c = path.getPointAt(i / n), d = path.getTangentAt(i / n)
      a.copy(up).addScaledVector(d, -up.dot(d)).normalize() // across
      b.crossVectors(d, a)
      for (let j = 0; j <= k; j++) { const q = (j / k) * Math.PI * 2, x = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** 0.45 * w, y = Math.sin(q) * t; P.push(c.x + a.x * x + b.x * y, c.y + a.y * x + b.y * y, c.z + a.z * x + b.z * y); U.push(j / k / 6, (i / n) * 0.9) }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = i * (k + 1) + j; I.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1) }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals()
    return mesh(g, m)
  }
  bag.add(ribbon([[-0.034, 0.392, -0.052], [-0.035, 0.44, -0.05], [-0.026, 0.474, -0.046], [0, 0.484, -0.045], [0.026, 0.474, -0.046], [0.035, 0.44, -0.05], [0.034, 0.392, -0.052]], 0.0125, 0.0042, red, new THREE.Vector3(0, 0, 1)))
  for (const s of [-1, 1]) {
    bag.add(ribbon([[s * 0.076, 0.385, -0.04], [s * 0.08, 0.432, -0.05], [s * 0.088, 0.452, -0.078], [s * 0.1, 0.425, -0.112], [s * 0.112, 0.33, -0.132], [s * 0.118, 0.23, -0.13], [s * 0.12, 0.13, -0.11], [s * 0.12, 0.07, -0.08], [s * 0.118, 0.05, -0.05]], 0.024, 0.0062, red))
  }
  bag.add(mesh(pillow(0.05, 0.13, 0.11, 3.2, null), deep, 0.163, 0.095, 0.0), mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.15, 28), S(lin(0.0068, 0.0062, 0.0042), { ...plain, albedo: lin(0.110, 0.260, 0.260), sheen: 0.006 }), 0.168, 0.14, 0), mesh(new THREE.CylinderGeometry(0.0165, 0.0195, 0.026, 28), zip, 0.168, 0.228, 0))
  settle(bag)
  const group = new THREE.Group(), shadow = contactShadow(0.56, 0.4)
  group.add(shadow, bag)
  let push = 0
  return {
    group,
    nudge() { push = 1 },
    update(t, dt) {
      push = push < 0.004 ? 0 : push * Math.exp(-dt * 3.4)
      bag.rotation.z = Math.sin(t * 13) * 0.035 * push
    },
  }
}

// The bear's face: two sewn-on buttons, a stitched nose and a stitched mouth. `head` and `muzzle` are the balls they sit on.
// `spots` says where the fur has to make room.
export function createFace(head, muzzle) {
  const group = new THREE.Group(), spots = [], UP = new THREE.Vector3(0, 1, 0)
  const ahead = new THREE.Vector3().subVectors(muzzle.mid, head.mid).setY(0).normalize(), right = new THREE.Vector3().crossVectors(UP, ahead)
  // the point on a ball seen from its middle, `r` to the side and `u` up, raised above the skin; and the way it faces
  const on = (ball, r, u, raise) => {
    const d = ahead.clone().addScaledVector(right, r).addScaledVector(UP, u).normalize(), n = d.clone().divide(ball.size).normalize()
    return { at: d.clone().multiplyScalar(0.5 / d.clone().divide(ball.size).length()).add(ball.mid).addScaledVector(n, raise), n }
  }
  const black = rendered({ color: lin(0.0017, 0.0008, 0.0004), albedo: lin(0.016, 0.012, 0.010), sheen: 0.09 }), hole = rendered({ color: lin(0.0001, 0.00005, 0.00002), albedo: lin(0.004, 0.003, 0.003) }), thread = rendered({ color: lin(0.021, 0.0095, 0.0032), albedo: lin(0.42, 0.30, 0.18) }), wool = rendered({ color: lin(0.0016, 0.00065, 0.0003), albedo: lin(0.026, 0.017, 0.013), sheen: 0.006 })
  const strand = (pts, r, m) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 5, r, 7), m)

  const R = head.size.x * 0.078
  const rim = new THREE.LatheGeometry([[0, 0.16], [0.52, 0.17], [0.64, 0.24], [0.74, 0.34], [0.86, 0.36], [0.96, 0.28], [1, 0.12], [0.96, -0.1], [0, -0.14]].map(([x, y]) => new THREE.Vector2(x * R, y * R)).reverse(), 40).rotateX(Math.PI / 2)
  for (const side of [-1, 1]) {
    const eye = new THREE.Group(), { at, n } = on(head, side * 0.42, 0.28, 0.0065), q = R * 0.24, z = R * 0.18
    eye.add(mesh(rim, black))
    for (const [x, y] of [[-q, -q], [q, -q], [-q, q], [q, q]]) eye.add(mesh(new THREE.CircleGeometry(R * 0.115, 14), hole, x, y, z))
    for (const k of [-1, 1]) eye.add(strand([[-q, -q * k, z * 0.9], [0, 0, z * (k < 0 ? 1.55 : 1.9)], [q, q * k, z * 0.9]].map((v) => new THREE.Vector3(...v)), R * 0.062, thread))
    eye.position.copy(at)
    eye.lookAt(at.clone().add(n))
    eye.rotateZ(side * 0.2) // sewn on by hand
    group.add(eye)
    spots.push({ at, r: R * 1.02 })
  }

  // the nose: a rounded triangle filled with upright stitches
  const w = muzzle.size.x * 0.2, tip = on(muzzle, 0, 0.42, 0.006), nose = new THREE.Group(), rows = 13
  for (let i = 0; i < rows; i++) {
    const x = (i / (rows - 1)) * 2 - 1, top = w * 0.52 * Math.sqrt(1 - x * x * 0.72), low = -w * 0.72 * (1 - Math.abs(x) ** 1.35), puff = w * 0.34 * Math.sqrt(1.06 - x * x)
    nose.add(strand([[x * w, top, -w * 0.12], [x * w, top * 0.7, puff * 0.8], [x * w, (top + low) / 2, puff], [x * w, low * 0.8, puff * 0.75], [x * w, low, -w * 0.12]].map((v) => new THREE.Vector3(...v)), (w / rows) * 1.12, wool))
  }
  nose.position.copy(tip.at)
  nose.lookAt(tip.at.clone().add(tip.n))
  group.add(nose)
  spots.push({ at: tip.at, r: w * 0.98 })

  // the mouth: one stitch down from the nose, then a smile to each side
  const down = [[0, 0.2], [0, 0.04], [0, -0.1]], smile = (s) => [[0, -0.1], [s * 0.13, -0.23], [s * 0.31, -0.27], [s * 0.49, -0.2], [s * 0.59, -0.07]]
  for (const line of [down, smile(-1), smile(1)]) {
    const pts = line.map(([r, u]) => on(muzzle, r, u, 0.0052).at)
    group.add(strand(pts, w * 0.082, wool))
    const path = new THREE.CatmullRomCurve3(pts)
    for (let i = 0; i <= 14; i++) spots.push({ at: path.getPoint(i / 14), r: w * 0.15 })
  }
  return { group, spots }
}

// What is fitted to the camera in the picture: a flash on top and a proper lens in front. Inside the group, z points the way
// the camera looks and the origin is on the floor under the middle of its body.
export function createCameraKit() {
  const group = new THREE.Group(), Z = Math.PI / 2
  group.position.set(-0.4, 0, -0.19)
  group.rotation.y = 0.35
  const black = rendered({ color: lin(0.0034, 0.0018, 0.001), sheen: 0.06 }), deep = rendered({ color: lin(0.0009, 0.0005, 0.00025), sheen: 0.012 }), metal = rendered({ color: lin(0.13, 0.088, 0.052), sheen: 0.3 })
  const add = (geo, mat, x, y, z) => { const o = mesh(geo, mat, x, y, z); group.add(o); return o }

  // ---- lens
  const LY = 0.805, turned = (pts, seg = 72) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Z)
  const grip = new THREE.CylinderGeometry(0.0342, 0.0342, 0.017, 144, 1, true).toNonIndexed(), gp = grip.attributes.position
  for (let i = 0; i < gp.count; i++) { // ridges to turn it by
    const a = Math.round((Math.atan2(gp.getZ(i), gp.getX(i)) / (Math.PI * 2)) * 144), r = ((a % 4) + 4) % 4 < 2 ? 0.0345 : 0.0331
    const k = r / Math.hypot(gp.getX(i), gp.getZ(i))
    gp.setX(i, gp.getX(i) * k); gp.setZ(i, gp.getZ(i) * k)
  }
  grip.computeVertexNormals()
  add(grip.rotateX(Z), black, 0, LY, 0.0945)
  add(turned([[0.0325, 0.083], [0.0342, 0.084], [0.0342, 0.0862], [0.0325, 0.087]]), metal, 0, LY, 0)
  add(turned([[0.0325, 0.1025], [0.034, 0.1035], [0.034, 0.1185], [0.0336, 0.1245], [0.0322, 0.1262], [0.0308, 0.1258], [0.0302, 0.1235]]), black, 0, LY, 0)
  add(turned([[0.0341, 0.1062], [0.0344, 0.1066], [0.0344, 0.1078], [0.0341, 0.1082]]), metal, 0, LY, 0)
  // steps going down to the glass, which is what makes a lens look deep
  add(turned([[0.0303, 0.1236], [0.0296, 0.1222], [0.0296, 0.1204], [0.0238, 0.1198], [0.0238, 0.1182], [0.0222, 0.1176], [0.0222, 0.1158], [0.0205, 0.115]]), deep, 0, LY, 0)
  const face = document.createElement('canvas')
  face.width = face.height = 512
  const g = face.getContext('2d')
  g.translate(256, 256)
  g.fillStyle = '#fff'
  g.font = '600 25px "Public Sans", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const words = 'TEJASWI  50mm  1:1.4  ·  '.repeat(2)
  for (let i = 0; i < words.length; i++) { g.save(); g.rotate(((i - 3) / words.length) * Math.PI * 2); g.fillText(words[i], 0, -231); g.restore() }
  const engraving = rendered({ color: lin(0.16, 0.115, 0.07), map: new THREE.CanvasTexture(face) })
  engraving.transparent = true
  engraving.blending = THREE.AdditiveBlending
  add(new THREE.RingGeometry(0.0238, 0.0296, 72), engraving, 0, LY, 0.1207)
  // the glass: dark, with coloured coatings and the window and lamp mirrored in it
  const glass = add(new THREE.SphereGeometry(0.032, 48, 20, 0, Math.PI * 2, 0, 0.74).rotateX(Z), new THREE.ShaderMaterial({
    uniforms: { uDay: light.uDay, uSky: light.uSky, uNight: light.uNight, uShade: light.uShade, uPop: { value: 0 } },
    vertexShader: 'varying vec3 vN, vP; varying vec2 vQ; void main(){ vQ = position.xy / 0.0216; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uDay, uSky, uNight, uShade, uPop; varying vec3 vN, vP; varying vec2 vQ;
      float soft(vec2 p, vec2 c, vec2 s, float e){ vec2 d = abs(p - c) - s; return 1.0 - smoothstep(0.0, e, max(d.x, d.y)); }
      float ring(float r, float at, float w){ return 1.0 - smoothstep(0.0, w, abs(r - at)); }
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float r = length(vQ), rim = pow(1.0 - max(dot(n, v), 0.0), 2.2);
        vec2 look = vQ - vec2(v.x - 0.35, v.y) * 0.35;                       // what lies deeper shifts as you move
        float deep = length(look + vec2(0.05, 0.10));
        vec3 c = mix(vec3(0.0015, 0.0012, 0.0016), vec3(0.010, 0.007, 0.013), smoothstep(0.30, 0.95, r));
        c += ring(deep, 0.62, 0.05) * vec3(0.018, 0.013, 0.012) + ring(deep, 0.40, 0.04) * vec3(0.012, 0.009, 0.010);   // the elements behind
        c *= 1.0 - 0.8 * (1.0 - smoothstep(0.20, 0.24, deep));               // the opening in the middle
        float bright = mix(0.55, 1.0, uDay);
        c += bright * smoothstep(0.35, 0.95, length(vQ - vec2(0.35, -0.5))) * smoothstep(1.02, 0.6, r) * mix(vec3(0.050, 0.012, 0.075), vec3(0.010, 0.050, 0.040), smoothstep(-0.5, 0.6, vQ.x + vQ.y));
        vec2 b = vQ * (1.0 + 0.35 * r * r);                                   // reflections bend with the dome
        float pane = soft(b, vec2(0.46, 0.44), vec2(0.17, 0.21), 0.07) * (1.0 - 0.75 * soft(b, vec2(0.46, 0.44), vec2(0.006, 0.4), 0.02)) * (1.0 - 0.75 * soft(b, vec2(0.46, 0.48), vec2(0.4, 0.006), 0.02));
        c += pane * mix(vec3(0.34, 0.17, 0.08) * (1.0 - 0.85 * uNight), vec3(0.62, 0.74, 0.86), uSky) * mix(vec3(1.0), vec3(0.55, 0.40, 0.27), uShade);
        c += (1.0 - smoothstep(0.05, 0.17, length((b - vec2(-0.42, 0.58)) * vec2(0.7, 1.4)))) * vec3(0.62, 0.50, 0.32) * mix(1.0, 0.5, uDay);
        c += (1.0 - smoothstep(0.02, 0.13, length(b - vec2(-0.28, -0.46)))) * vec3(0.055, 0.020, 0.070);
        c += rim * vec3(0.06, 0.045, 0.05) * bright + uPop * 0.12;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }), 0, LY, 0.0945)

  // ---- flash: foot, neck and head, clipped into the shoe on top of the camera
  const X = 0.0055, TOP = 0.8728
  add(new RoundedBoxGeometry(0.027, 0.0036, 0.025, 3, 0.001), metal, X, TOP + 0.0014, -0.004)
  add(new RoundedBoxGeometry(0.021, 0.009, 0.019, 3, 0.002), deep, X, TOP + 0.0065, -0.004)
  const head = new THREE.Group()
  head.position.set(X, TOP + 0.0265, -0.003)
  head.rotation.x = -0.05
  group.add(head)
  head.add(mesh(new RoundedBoxGeometry(0.062, 0.033, 0.030, 5, 0.0042), black), mesh(new RoundedBoxGeometry(0.0545, 0.0265, 0.004, 4, 0.0018), metal, 0, 0, 0.0146))
  const pane = new THREE.ShaderMaterial({
    uniforms: { ...light, uPop: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP, vN; void main(){ vUv = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uPop; varying vec2 vUv; varying vec3 vP, vN;
      ${RELIGHT}
      void main(){
        vec2 q = vUv * 2.0 - 1.0; float rib = 0.5 + 0.5 * cos(vUv.y * 6.28318 * 11.0), far = smoothstep(0.55, 0.25, fwidth(vUv.y * 11.0));
        float bulb = exp(-q.y * q.y * 7.0) * (1.0 - smoothstep(0.55, 0.95, abs(q.x)));      // the tube behind the ribbed window
        vec3 c = vec3(0.250, 0.180, 0.112) * (0.72 + 0.34 * mix(0.5, rib, far)) * (0.80 + 0.55 * bulb) * (1.0 - 0.35 * smoothstep(0.82, 1.0, max(abs(q.x), abs(q.y))));
        gl_FragColor = vec4(relight(c, vP, normalize(vN)) + uPop * vec3(4.5, 4.6, 5.0) * (0.55 + bulb), 1.0);
      }`,
  })
  head.add(mesh(new THREE.PlaneGeometry(0.0500, 0.0222), pane, 0, 0, 0.0168))

  // the burst: a bright middle and long thin rays, turned to the viewer
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const b = c.getContext('2d')
  b.globalCompositeOperation = 'lighter'
  b.translate(128, 128)
  const blob = (r, a) => { const f = b.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, `rgba(255,255,255,${a})`); f.addColorStop(0.3, `rgba(255,252,245,${a * 0.42})`); f.addColorStop(1, 'rgba(255,245,230,0)'); b.fillStyle = f; b.fillRect(-128, -128, 256, 256) }
  blob(128, 0.55)
  blob(46, 1)
  for (const [turn, long, thin, a] of [[0, 1, 0.022, 0.9], [Z, 0.62, 0.022, 0.7], [Z / 2, 0.45, 0.018, 0.4], [-Z / 2, 0.45, 0.018, 0.4], [0.32, 0.36, 0.014, 0.25], [-1.1, 0.36, 0.014, 0.25]]) { b.save(); b.rotate(turn); b.scale(long, thin); blob(128, a); b.restore() }
  const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))
  burst.position.set(0, 0, 0.022)
  burst.visible = false
  burst.renderOrder = 12
  head.add(burst)

  group.updateMatrixWorld(true)
  burst.getWorldPosition(light.uFlashP.value)
  light.uFlashD.value.set(Math.sin(0.35), -0.12, Math.cos(0.35)).normalize()
  let age = 9, power = 1
  return {
    group,
    at: light.uFlashP.value,
    fire(strength) { age = 0; power = strength },
    update(dt) {
      if (age > 1) return
      age += dt
      const pop = age > 1 ? 0 : Math.min(1, age / 0.025) * Math.exp(-Math.max(0, age - 0.07) * 9) * power
      pane.uniforms.uPop.value = glass.material.uniforms.uPop.value = light.uFlash.value = pop
      burst.visible = pop > 0.004
      burst.scale.setScalar(0.16 + 0.62 * Math.sqrt(pop))
      burst.material.opacity = pop
    },
  }
}

// The radio on the shelf: the same shape, place and dull colours as in the picture. Its display is drawn by radio.js. The
// toy robot stood half inside its right speaker; now it stands on top of it.
export function createBoombox() {
  const group = new THREE.Group(), W = 0.352, H = 0.176, D = 0.096, F = D / 2
  group.position.set(-1.2, 0.953, -0.62)
  group.rotation.y = 0.12
  const brushed = surface(128, [1, 1], (x, y) => 0.80 + 0.16 * Math.sin(x * 1.9 + Math.sin(x * 0.7) * 2) * Math.sin(x * 0.37) + 0.06 * Math.sin(y * 0.09) + Math.random() * 0.05)
  const shell = rendered({ color: lin(0.0029, 0.0014, 0.0006), albedo: lin(0.060, 0.042, 0.030), sheen: 0.010 }), plate = rendered({ color: lin(0.0060, 0.0027, 0.0010), albedo: lin(0.085, 0.060, 0.042), sheen: 0.010 }), dark = rendered({ color: lin(0.0005, 0.0003, 0.00015), albedo: lin(0.013, 0.010, 0.009) })
  const metal = rendered({ color: lin(0.041, 0.0135, 0.0020), map: brushed, sheen: 0.03 }), cap = rendered({ color: lin(0.044, 0.0140, 0.0022), sheen: 0.06 }), panel = rendered({ color: lin(0.0273, 0.0078, 0.0009) })
  const rubber = rendered({ color: lin(0.0010, 0.0006, 0.0003), albedo: lin(0.022, 0.017, 0.015), sheen: 0.006 }), grip = rendered({ color: lin(0.0058, 0.0028, 0.0011), albedo: lin(0.098, 0.068, 0.047), sheen: 0.012 }), needle = rendered({ color: lin(0.034, 0.0022, 0.0004) })
  const add = (geo, mat, x = 0, y = 0, z = 0, to = group) => { const o = mesh(geo, mat, x, y, z); to.add(o); return o }
  const block = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r)
  const turned = (pts, seg = 72) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2)

  const body = add(block(W, H, D, 0.011), shell, 0, H / 2 + 0.004, 0)
  for (const z of [F, -F]) add(new THREE.BoxGeometry(W - 0.022, 0.0011, 0.0006), dark, 0, 0.1385, z) // the seam between the two halves
  add(block(W - 0.024, 0.003, D - 0.022, 0.0012), plate, 0, H + 0.0042, 0)
  for (const x of [-0.145, 0.145]) for (const z of [-0.03, 0.03]) add(new THREE.CylinderGeometry(0.008, 0.009, 0.005, 20), dark, x, 0.0025, z)

  // the tuning scale across the top of the front
  add(block(0.303, 0.0235, 0.006, 0.002), dark, 0, 0.1545, F)
  add(block(0.298, 0.0190, 0.006, 0.0018), metal, 0, 0.1545, F + 0.0016)
  for (let i = 0; i <= 40; i++) add(new THREE.BoxGeometry(0.0007, i % 5 ? 0.0036 : 0.0072, 0.0006), dark, -0.138 + i * 0.0069, 0.1515, F + 0.0047)
  add(new THREE.BoxGeometry(0.0012, 0.0165, 0.001), needle, 0.047, 0.1545, F + 0.0050)

  // the display's frame; its glass is where radio.js draws
  add(block(0.1115, 0.0705, 0.007, 0.0032), dark, 0, 0.0745, F + 0.0015)
  add(block(0.1010, 0.0600, 0.007, 0.0022), panel, 0, 0.0745, F + 0.0042)

  for (const x of [-0.1145, 0.1145]) {
    const s = new THREE.Group()
    s.position.set(x, 0.0845, F)
    group.add(s)
    add(turned([[0.0628, -0.002], [0.0628, 0.0052], [0.0614, 0.0074], [0.0590, 0.0084], [0.0520, 0.0084], [0.0500, 0.0072], [0.0494, 0.0046]]), metal, 0, 0, 0, s)
    add(turned([[0.0496, 0.0062], [0.0480, 0.0082], [0.0452, 0.0086], [0.0424, 0.0068], [0.0412, 0.0040]]), rubber, 0, 0, 0, s) // the soft edge
    add(turned([[0.0416, 0.0052], [0.0345, 0.0036], [0.0340, 0.0041], [0.0268, 0.0022], [0.0263, 0.0027], [0.0150, 0.0006]]), dark, 0, 0, 0, s) // the cone
    add(turned([[0.0184, 0.0008], [0.0178, 0.0040], [0.0158, 0.0072], [0.0118, 0.0096], [0.0064, 0.0109], [0.0001, 0.0113]], 48), cap, 0, 0, 0, s)
    for (let k = 0; k < 4; k++) { // screws
      const a = Math.PI / 4 + (k * Math.PI) / 2, c = add(new THREE.CylinderGeometry(0.0023, 0.0023, 0.0012, 16).rotateX(Math.PI / 2), cap, Math.cos(a) * 0.0555, Math.sin(a) * 0.0555, 0.0088, s)
      add(new THREE.BoxGeometry(0.0034, 0.0006, 0.0004), dark, 0, 0, 0.0007, c).rotation.z = a * 1.7
    }
  }

  for (let i = 0; i < 6; i++) { // keys on top
    const x = -0.065 + i * 0.0279
    add(block(0.0252, 0.004, 0.0205, 0.001), dark, x, H + 0.0062, 0.012)
    add(block(0.0232, 0.0095, 0.0180, 0.0026), metal, x, H + 0.0100, 0.012)
  }
  const arc = new THREE.CatmullRomCurve3([...Array(17)].map((_, i) => { const a = Math.PI * (1 - i / 16); return new THREE.Vector3(Math.cos(a) * 0.158, H + 0.002 + Math.sin(a) ** 0.82 * 0.122, -0.012) }))
  add(new THREE.TubeGeometry(arc, 96, 0.0098, 18), grip)
  for (const x of [-0.158, 0.158]) add(block(0.027, 0.013, 0.029, 0.004), rubber, x, H + 0.0085, -0.012)

  // the aerial: four tubes that slide into each other, and a tip
  group.updateMatrixWorld(true)
  const from = group.worldToLocal(new THREE.Vector3(-1.0547, 1.1326, -0.6678)), to = group.worldToLocal(new THREE.Vector3(-0.9379, 1.3725, -0.702)), run = to.clone().sub(from), aerial = rendered({ color: lin(0.072, 0.036, 0.0110), sheen: 0.12 }), up = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), run.clone().normalize())
  for (let i = 0; i < 4; i++) { const o = add(new THREE.CylinderGeometry(0.0036 - i * 0.0004, 0.0036 - i * 0.0004, run.length() / 4 + 0.001, 16), aerial); o.position.copy(from).addScaledVector(run, (i + 0.5) / 4); o.quaternion.copy(up) }
  add(new THREE.SphereGeometry(0.0046, 20, 14), aerial).position.copy(to)
  add(new THREE.SphereGeometry(0.0085, 24, 16), rubber).position.copy(from)

  // ---- the robot
  const bot = new THREE.Group()
  bot.position.set(0.121, H + 0.0054, 0.024)
  bot.rotation.y = 0.1
  group.add(bot)
  const blue = rendered({ color: lin(0.0068, 0.0118, 0.0128), sheen: 0.012 }), navy = rendered({ color: lin(0.0020, 0.0030, 0.0032) }), yellow = rendered({ color: lin(0.0330, 0.0112, 0.0009), sheen: 0.01 }), red = rendered({ color: lin(0.0300, 0.0018, 0.0004), sheen: 0.01 }), eye = rendered({ color: lin(0.150, 0.068, 0.019), sheen: 0.05 })
  for (const s of [-1, 1]) {
    add(block(0.0135, 0.026, 0.0165, 0.0026), navy, s * 0.0092, 0.0130, 0, bot)
    add(block(0.0088, 0.031, 0.0125, 0.0026), red, s * 0.0262, 0.0415, 0, bot)
    add(new THREE.SphereGeometry(0.0034, 24, 16), eye, s * 0.0076, 0.0775, 0.0128, bot)
  }
  add(block(0.0405, 0.034, 0.0245, 0.0034), yellow, 0, 0.0428, 0, bot)
  add(block(0.0180, 0.0105, 0.002, 0.0008), navy, 0, 0.0450, 0.0124, bot)
  add(block(0.0360, 0.0265, 0.0245, 0.0036), blue, 0, 0.0755, 0, bot)
  add(block(0.0270, 0.0125, 0.002, 0.0009), navy, 0, 0.0775, 0.0120, bot)
  add(new THREE.CylinderGeometry(0.0011, 0.0011, 0.0110, 12), cap, 0, 0.0935, 0, bot)
  add(new THREE.SphereGeometry(0.0034, 24, 16), red, 0, 0.1005, 0, bot)
  group.updateMatrixWorld(true)
  return { group, body, bot }
}

// What is in the cardboard box under the desk: rolled maps, a telescope, a ball and a rocket.
// The box itself belongs to the room. Inside the group, x runs along its front and z points out of it.
export function createToys() {
  const group = new THREE.Group(), V = (x, y, z) => new THREE.Vector3(x, y, z)
  group.position.set(0.28, 0, -0.4995)
  group.rotation.y = -0.165
  // under the desk a colour comes out this much darker in the evening
  const S = (r, g, b, o) => rendered({ color: lin(r * 0.036, g * 0.018, b * 0.008), albedo: lin(r, g, b), soot: true, ...o })
  const add = (geo, mat, x = 0, y = 0, z = 0, to = group) => { const o = mesh(geo, mat, x, y, z); to.add(o); return o }
  const picture = (w, h, draw) => {
    const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c)
    c.width = w; c.height = h
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    draw(c.getContext('2d'), w, h)
    return t
  }
  const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)
  const between = (o, a, b) => { o.position.copy(a); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return o }

  // ---- rolled maps
  const end = (paper, line) => picture(128, 128, (g) => { g.fillStyle = paper; g.fillRect(0, 0, 128, 128); g.strokeStyle = line; g.lineWidth = 3.4; g.beginPath(); for (let a = 0; a < 40; a += 0.1) { const k = 6 + a * 1.42; g.lineTo(64 + Math.cos(a) * k, 64 + Math.sin(a) * k) } g.stroke(); g.fillStyle = '#1c120a'; g.beginPath(); g.arc(64, 64, 11, 0, 7); g.fill() })
  const print = picture(512, 1024, (g, w, h) => { g.fillStyle = '#2f5f86'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(235,244,250,.35)'; g.lineWidth = 2; for (let x = 0; x <= w; x += 32) { g.strokeRect(x, 0, 0.1, h) } for (let y = 0; y <= h; y += 32) g.strokeRect(0, y, w, 0.1); g.strokeStyle = 'rgba(240,248,252,.9)'; g.lineWidth = 5; for (const [x, y, k] of [[130, 220, 80], [360, 420, 110], [170, 700, 95]]) { g.beginPath(); g.arc(x, y, k, 0, 7); g.stroke(); g.strokeRect(x - k * 1.3, y - k * 0.4, k * 2.6, k * 0.8) } })
  const world = picture(512, 1024, (g, w, h) => { g.fillStyle = '#e6d9b8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(110,80,40,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 40 * Math.random(), 2) } g.fillStyle = '#7fa6b4'; g.fillRect(w * 0.44, 0, w * 0.10, h); g.fillStyle = '#93a566'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(w * 0.49, h * (0.06 + i * 0.115), 22, 34 + 20 * Math.sin(i * 3), 0.3, 0, 7); g.fill() } g.strokeStyle = '#6d5030'; g.lineWidth = 3; g.strokeRect(w * 0.54, -5, 0.1, h + 10) })
  const roll = (a, b, k, skin, spiral, tie) => {
    const o = new THREE.Group(), l = a.distanceTo(b)
    group.add(between(o, a, b))
    add(new THREE.CylinderGeometry(k, k, l, 40, 1, true).rotateY(2.2), S(1, 1, 1, { map: skin }), 0, l / 2, 0, o)
    add(new THREE.CircleGeometry(k, 40).rotateX(-Math.PI / 2), S(1, 1, 1, { map: spiral }), 0, l - 0.0015, 0, o)
    add(new THREE.CylinderGeometry(k + 0.0012, k + 0.0012, 0.009, 40, 1, true), tie, 0, l * 0.80, 0, o)
  }
  const ribbon = S(0.42, 0.045, 0.035), cord = S(0.62, 0.43, 0.20)
  roll(V(-0.105, 0.05, -0.060), V(-0.152, 0.352, -0.092), 0.0215, world, end('#e2d3ae', '#8f7446'), ribbon)
  roll(V(-0.040, 0.05, -0.085), V(-0.052, 0.318, -0.112), 0.0165, print, end('#b9cad6', '#2f5f86'), cord)

  // ---- the telescope, drawn out and leaning over the side
  const scope = new THREE.Group(), brass = S(0.62, 0.37, 0.11, { sheen: 0.10 }), hide = S(0.125, 0.052, 0.026, { sheen: 0.012 }), glass = S(0.10, 0.16, 0.19, { sheen: 0.12 })
  group.add(between(scope, V(0.043, 0.152, 0.036), V(0.235, 0.346, -0.018)))
  add(lathe([[0.0001, 0], [0.0130, 0], [0.0150, 0.002], [0.0150, 0.007], [0.0128, 0.009], [0.0128, 0.078], [0.0142, 0.080], [0.0142, 0.086], [0.0128, 0.088]]), brass, 0, 0, 0, scope)
  add(lathe([[0.0128, 0.086], [0.0156, 0.088], [0.0156, 0.094], [0.0148, 0.096], [0.0148, 0.160], [0.0164, 0.162], [0.0164, 0.169], [0.0148, 0.171]]), brass, 0, 0, 0, scope)
  add(lathe([[0.0150, 0.169], [0.0180, 0.171], [0.0180, 0.178], [0.0172, 0.180], [0.0172, 0.240], [0.0205, 0.243], [0.0205, 0.254], [0.0185, 0.256], [0.0170, 0.253]]), brass, 0, 0, 0, scope)
  add(lathe([[0.0176, 0.184], [0.0180, 0.186], [0.0180, 0.236], [0.0176, 0.238]]), hide, 0, 0, 0, scope)
  add(new THREE.SphereGeometry(0.03, 32, 12, 0, Math.PI * 2, 0, 0.6), glass, 0, 0.2235, 0, scope)

  // ---- the ball
  const skin = picture(1024, 512, (g, w, h) => {
    g.fillStyle = '#c4622a'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? 'rgba(60,20,5,.16)' : 'rgba(255,190,130,.10)'; g.fillRect(Math.random() * w, Math.random() * h, 2.2, 2.2) }
    g.strokeStyle = '#1d120d'
    g.lineWidth = 8
    g.strokeRect(-20, h / 2, w + 40, 0.1)
    for (const x of [0, w / 2, w]) g.strokeRect(x, -20, 0.1, h + 40)
    for (const x of [w / 4, (w * 3) / 4]) { g.beginPath(); g.ellipse(x, h / 2, w * 0.125, h * 0.34, 0, 0, 7); g.stroke() }
  })
  const ball = add(new THREE.SphereGeometry(0.069, 64, 44), S(1, 1, 1, { map: skin, sheen: 0.008 }), -0.093, 0.186, 0.052)
  ball.rotation.set(0.5, 0.9, 0.55)

  // ---- the rocket
  const rocket = new THREE.Group(), white = S(0.72, 0.66, 0.54, { sheen: 0.012 }), red = S(0.46, 0.055, 0.04, { sheen: 0.012 }), blue = S(0.09, 0.22, 0.32, { sheen: 0.06 })
  rocket.position.set(0.070, 0.140, -0.070)
  rocket.rotation.set(-0.08, 0.10, -0.06)
  group.add(rocket)
  add(lathe([[0.0001, 0], [0.0170, 0], [0.0235, 0.026], [0.0275, 0.062], [0.0268, 0.100], [0.0222, 0.138]]), white, 0, 0, 0, rocket)
  add(lathe([[0.0224, 0.137], [0.0180, 0.163], [0.0110, 0.186], [0.0038, 0.202], [0.0001, 0.2045]]), red, 0, 0, 0, rocket)
  add(lathe([[0.0258, 0.040], [0.0268, 0.042], [0.0278, 0.052], [0.0272, 0.054]]), red, 0, 0, 0, rocket)
  add(new THREE.SphereGeometry(0.0034, 16, 12), white, 0, 0.206, 0, rocket)
  const port = add(new THREE.TorusGeometry(0.0098, 0.0023, 12, 32), red, 0, 0.096, 0.0268, rocket)
  add(new THREE.SphereGeometry(0.0092, 24, 16), blue, 0, 0, -0.0035, port)
  const fin = new THREE.Shape([[0.014, 0.034], [0.026, 0.030], [0.049, -0.006], [0.049, -0.026], [0.030, -0.010], [0.014, -0.002]].map(([x, y]) => new THREE.Vector2(x, y)))
  for (let i = 0; i < 4; i++) add(new THREE.ExtrudeGeometry(fin, { depth: 0.004, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2 }), red, 0, 0.01, 0, rocket).rotation.y = (i * Math.PI) / 2 + 0.78

  settle(group, 0.22, 0.08, 0.30)

  group.updateMatrixWorld(true)
  let push = 0
  const rest = ball.position.y
  return {
    group,
    nudge() { push = 1 },
    update(t, dt) { // the ball hops and the rocket wobbles, then all is still again
      if (!push) return
      push = push < 0.01 ? 0 : push * Math.exp(-dt * 2.6)
      ball.position.y = rest + Math.abs(Math.sin(t * 8)) * 0.045 * push
      rocket.rotation.z = -0.06 + Math.sin(t * 17) * 0.07 * push
    },
  }
}

// The gaming chair, turned towards the room. It swivels when clicked.
export function createChair() {
  const group = new THREE.Group(), top = new THREE.Group(), T = Math.PI / 2, REST = -0.62
  group.position.set(0.985, 0, 0.30)
  group.scale.setScalar(0.76)
  const S = (r, g, b, o) => rendered({ color: lin(r * 0.070, g * 0.033, b * 0.0125), albedo: lin(r * 1.12, g * 1.12, b * 1.12), soot: true, ...o })
  const white = S(0.74, 0.70, 0.62, { sheen: 0.010 }), beige = S(0.50, 0.375, 0.245, { sheen: 0.006 }), dark = S(0.045, 0.042, 0.042, { sheen: 0.02 }), steel = S(0.36, 0.35, 0.34, { sheen: 0.05 }), seam = S(0.34, 0.24, 0.15)
  const add = (geo, mat, x = 0, y = 0, z = 0, to = top) => { const o = mesh(geo, mat, x, y, z); to.add(o); return o }
  const block = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 6, r)
  const cord = (pts, r, mat, to, closed = false) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), pts.length * 12, r, 12, closed), mat, 0, 0, 0, to)

  // ---- five legs on wheels and the gas lift
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Group()
    leg.rotation.y = (i / 5) * Math.PI * 2 + 0.3
    group.add(leg)
    const arm = add(block(0.052, 0.034, 0.30, 0.012), white, 0, 0.098, 0.165, leg)
    arm.rotation.x = 0.13
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 16), steel, 0, 0.070, 0.300, leg)
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.029, 0.029, 0.018, 28).rotateZ(T), dark, s * 0.014, 0.030, 0.306, leg)
    add(block(0.050, 0.026, 0.050, 0.010), beige, 0, 0.056, 0.302, leg)
  }
  add(new THREE.CylinderGeometry(0.044, 0.056, 0.075, 32), white, 0, 0.115, 0, group)
  add(new THREE.CylinderGeometry(0.029, 0.029, 0.17, 28), dark, 0, 0.225, 0, group)
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 24), steel, 0, 0.350, 0, group)
  group.add(top)
  add(block(0.24, 0.036, 0.26, 0.012), dark, 0, 0.408, 0)
  const lever = add(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 12).rotateZ(T), steel, 0.19, 0.405, 0.05)
  add(block(0.052, 0.016, 0.022, 0.007), dark, 0.095, 0, 0, lever)

  // ---- seat: a flat middle between raised sides
  add(pillow(0.40, 0.105, 0.50, 5, null), beige, 0, 0.474, 0.015)
  for (const s of [-1, 1]) add(pillow(0.115, 0.135, 0.52, 4, null), white, s * 0.205, 0.488, 0.005).rotation.z = s * 0.24
  add(pillow(0.47, 0.090, 0.10, 3.6, null), white, 0, 0.470, 0.240)
  for (const s of [-1, 1]) cord([[s * 0.147, 0.523, -0.20], [s * 0.150, 0.528, 0], [s * 0.147, 0.520, 0.205]], 0.0032, seam)

  // ---- back: the racing-seat outline, with two openings for a belt that is not there
  const back = new THREE.Group()
  back.position.set(0, 0.500, -0.215)
  back.rotation.x = -0.20
  top.add(back)
  const right = [[0.150, 0.000], [0.196, 0.050], [0.206, 0.160], [0.196, 0.280], [0.232, 0.400], [0.250, 0.500], [0.226, 0.590], [0.170, 0.640], [0.150, 0.700], [0.128, 0.752], [0.070, 0.776]]
  const edge = [...right, ...right.slice().reverse().map(([x, y]) => [-x, y])], shape = new THREE.Shape(new THREE.SplineCurve(edge.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(120))
  for (const s of [-1, 1]) shape.holes.push(new THREE.Path(new THREE.SplineCurve([[0.052, 0.618], [0.086, 0.606], [0.122, 0.612], [0.116, 0.640], [0.084, 0.652], [0.056, 0.642], [0.052, 0.618]].map(([x, y]) => new THREE.Vector2(s * x, y))).getPoints(36)))
  add(new THREE.ExtrudeGeometry(shape, { depth: 0.036, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.016, bevelSegments: 5, curveSegments: 20 }), white, 0, 0, -0.030, back)
  add(pillow(0.235, 0.55, 0.050, 5, null), beige, 0, 0.300, 0.020, back)
  for (const s of [-1, 1]) {
    const line = right.slice(0, 7).map(([x, y]) => [s * (x - 0.034), y * 0.93 + 0.030, 0.030])
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p))), 80, 0.030, 18), white, 0, 0, 0, back) // padded wings
    for (const e of [line[0], line.at(-1)]) add(new THREE.SphereGeometry(0.030, 24, 16), white, ...e, back)
    cord(line.map(([x, y, z]) => [x - s * 0.028, y, z + 0.010]), 0.0030, seam, back)
    cord([[s * 0.052, 0.618, 0.023], [s * 0.086, 0.606, 0.023], [s * 0.122, 0.612, 0.023], [s * 0.116, 0.640, 0.023], [s * 0.084, 0.652, 0.023], [s * 0.056, 0.642, 0.023]], 0.0055, beige, back, true)
  }
  add(pillow(0.230, 0.110, 0.075, 2.8, null), beige, 0, 0.695, 0.052, back)
  add(pillow(0.290, 0.150, 0.085, 2.8, null), white, 0, 0.135, 0.068, back)
  for (const y of [0.112, 0.158]) cord([[-0.120, y, 0.107], [0, y, 0.113], [0.120, y, 0.107]], 0.0026, seam, back)
  for (const s of [-1, 1]) add(block(0.030, 0.13, 0.055, 0.010), dark, s * 0.205, 0.470, -0.205)

  // ---- arms
  for (const s of [-1, 1]) {
    add(block(0.10, 0.020, 0.060, 0.008), dark, s * 0.235, 0.412, 0)
    add(block(0.030, 0.150, 0.056, 0.010), dark, s * 0.285, 0.480, 0)
    add(block(0.024, 0.110, 0.044, 0.008), steel, s * 0.285, 0.590, 0)
    add(block(0.084, 0.028, 0.245, 0.013), dark, s * 0.283, 0.655, 0.020)
  }
  settle(group, 0.40, -0.02, 0.55)
  top.rotation.y = REST
  group.updateMatrixWorld(true)
  let speed = 0
  return {
    group, top,
    spin() { speed = 5.2 },
    update(dt) {
      if (!speed) return
      top.rotation.y += speed * dt
      speed *= Math.exp(-dt * 1.15)
      const left = ((REST - top.rotation.y) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) // how far it still is from where it stood
      if (speed < 1.1) { speed = Math.max(0.05, left * 1.15); if (left < 0.004 || left > 6.27) { top.rotation.y = REST; speed = 0 } }
    },
  }
}

// The desk's legs: two lifting columns on long feet, and the switch that moves them.
export function createLift() {
  const group = new THREE.Group()
  const S = (r, g, b, o) => rendered({ color: lin(r * 0.050, g * 0.024, b * 0.0095), albedo: lin(r, g, b), soot: true, ...o })
  const white = S(0.70, 0.67, 0.61, { sheen: 0.012 }), inner = S(0.58, 0.56, 0.52, { sheen: 0.03 }), dark = S(0.030, 0.028, 0.028, { sheen: 0.02 })
  const add = (w, h, d, r, mat, x, y, z) => { const o = mesh(new RoundedBoxGeometry(w, h, d, 5, r), mat, x, y, z); group.add(o); return o }
  for (const x of [-0.585, 0.885]) {
    add(0.074, 0.030, 0.480, 0.010, white, x, 0.029, -0.440)
    for (const z of [-0.650, -0.230]) add(0.046, 0.014, 0.046, 0.005, dark, x, 0.008, z)
    add(0.086, 0.360, 0.062, 0.008, white, x, 0.222, -0.395)
    add(0.090, 0.012, 0.066, 0.004, dark, x, 0.402, -0.395)
    add(0.068, 0.320, 0.046, 0.007, inner, x, 0.560, -0.395)
    add(0.090, 0.022, 0.500, 0.007, white, x, 0.708, -0.395)
  }
  add(1.42, 0.050, 0.030, 0.008, white, 0.15, 0.672, -0.395)
  // the switch, on the front board
  add(0.112, 0.034, 0.012, 0.005, dark, 0.262, 0.664, -0.096)
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = 336; c.height = 102
  g.fillStyle = '#f4efe6'
  for (const [x, d] of [[60, 1], [128, -1]]) { g.beginPath(); g.moveTo(x - 20, 51 + 13 * d); g.lineTo(x + 20, 51 + 13 * d); g.lineTo(x, 51 - 17 * d); g.fill() }
  g.fillStyle = '#ffb35c'
  g.font = '700 50px ui-monospace, monospace'
  g.textAlign = 'center'
  g.fillText('76', 246, 68)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const marks = mesh(new THREE.PlaneGeometry(0.106, 0.0322), new THREE.MeshBasicMaterial({ map: t, transparent: true, color: '#b9b2a6', depthWrite: false }), 0.262, 0.664, -0.0895)
  group.add(marks)
  settle(group, 0.45, -0.02, 0.5)
  return group
}

// Tulips in a pale ribbed pot on the window sill.
export function createFlowers(contactShadow) {
  const group = new THREE.Group(), pot = [], V = (x, y, z) => new THREE.Vector3(x, y, z)
  group.position.set(1.43, 0.9502, -0.71)
  const S = (r, g, b, o) => rendered({ color: lin(r * 0.240, g * 0.110, b * 0.042), albedo: lin(r * 1.5, g * 1.5, b * 1.5), ...o })
  const glaze = S(0.62, 0.60, 0.52, { sheen: 0.03 }), earth = S(0.075, 0.045, 0.03), stem = S(0.17, 0.30, 0.10), leaf = S(0.11, 0.25, 0.10, { sheen: 0.008 }), leaf2 = S(0.17, 0.32, 0.13, { sheen: 0.008 })
  const petals = [S(0.72, 0.27, 0.24, { sheen: 0.01 }), S(0.76, 0.62, 0.44, { sheen: 0.01 }), S(0.66, 0.36, 0.36, { sheen: 0.01 })]
  const add = (geo, mat, x = 0, y = 0, z = 0, to = group) => { const o = mesh(geo, mat, x, y, z); to.add(o); return o }
  group.add(contactShadow(0.20, 0.16))
  for (const [x, y] of [[0.0001, 0.004], [0.044, 0.004], [0.049, 0.010], [0.061, 0.050], [0.066, 0.092], [0.069, 0.096], [0.069, 0.110], [0.066, 0.113], [0.061, 0.111], [0.059, 0.098], [0.0001, 0.097]]) pot.push(new THREE.Vector2(x, y))
  const body = new THREE.LatheGeometry(pot, 120), p = body.attributes.position
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.02 && y < 0.093) { const k = 1 + 0.022 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 24); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) } }
  body.computeVertexNormals()
  add(body, glaze)
  add(new THREE.CylinderGeometry(0.060, 0.060, 0.002, 40), earth, 0, 0.0995, 0)

  // one petal, cupped and coming to a soft point; six of them close into a flower
  const petal = new THREE.PlaneGeometry(1, 1, 10, 14), q = petal.attributes.position
  for (let i = 0; i < q.count; i++) {
    const u = q.getX(i) * 2, t = q.getY(i) + 0.5, w = Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.10)) ** 0.75 * 0.0185, r = 0.0050 + 0.0165 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) - 0.0035 * t * t, a = (u * w) / Math.max(r, 0.006)
    q.setXYZ(i, Math.sin(a) * r, t * 0.050 - Math.abs(u) ** 3 * 0.006 * t, Math.cos(a) * r)
  }
  petal.computeVertexNormals()
  const blade = (h, w, bend, turn, x, z, mat) => { // a long leaf, folded along its middle
    const geo = new THREE.PlaneGeometry(1, 1, 6, 22), l = geo.attributes.position
    for (let i = 0; i < l.count; i++) { const u = l.getX(i) * 2, t = l.getY(i) + 0.5, wide = w * Math.sin(Math.PI * (0.10 + t * 0.90)) ** 0.7; l.setXYZ(i, u * wide, h * (t - 0.22 * bend * t * t), h * bend * t * t * 0.75 + Math.abs(u) * wide * 0.42) }
    geo.computeVertexNormals()
    add(geo, mat, x, 0.095, z).rotation.y = turn
  }
  const stems = [[0, 0.008, 0.215, 0.02, 0.4, 0], [-0.024, 0.010, 0.180, 0.055, 4.4, 1], [0.026, 0.004, 0.190, 0.055, 1.7, 0], [-0.010, -0.020, 0.240, 0.045, 3.4, 2], [0.016, -0.016, 0.235, 0.040, 2.4, 1], [-0.030, -0.008, 0.160, 0.085, 4.9, 2], [0.032, 0.014, 0.150, 0.080, 1.0, 1]]
  for (const [x, z, h, lean, way, kind] of stems) {
    const tip = V(x + Math.sin(way) * lean, 0.095 + h, z + Math.cos(way) * lean), curve = new THREE.CatmullRomCurve3([V(x, 0.095, z), V(x + Math.sin(way) * lean * 0.25, 0.095 + h * 0.5, z + Math.cos(way) * lean * 0.25), tip]), dir = curve.getTangentAt(1)
    add(new THREE.TubeGeometry(curve, 24, 0.0028, 10), stem)
    const head = new THREE.Group()
    head.position.copy(tip)
    head.quaternion.setFromUnitVectors(V(0, 1, 0), dir)
    head.scale.setScalar(0.98 + ((kind * 7 + h * 100) % 3) * 0.05)
    group.add(head)
    for (let k = 0; k < 6; k++) { const o = add(petal, petals[kind], 0, 0, 0, head); o.rotation.set(k % 2 ? 0.05 : -0.04, (k * Math.PI) / 3 + way, 0, 'YXZ'); o.scale.setScalar(k % 2 ? 1 : 0.93) }
  }
  for (const [h, w, b, t, x, z, m] of [[0.185, 0.0135, 0.42, 0.5, 0.014, 0.024, 0], [0.200, 0.0145, 0.50, 5.3, -0.026, 0.016, 1], [0.170, 0.0130, 0.55, 1.6, 0.034, 0, 1], [0.205, 0.0140, 0.36, 3.6, -0.012, -0.024, 0], [0.165, 0.0125, 0.60, 4.6, -0.036, -0.004, 0], [0.190, 0.0130, 0.40, 2.4, 0.022, -0.022, 1]]) blade(h, w, b, t, x, z, m ? leaf2 : leaf)
  return group
}
