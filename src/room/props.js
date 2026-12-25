// The objects added to the baked room: a lighter, a bunch of keys on the drawer knob and an hourglass on the sill.
// They are lit by a few ordinary lights that follow the room's day / evening state.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { light } from './light'
import { createClock } from './clock'
import { createStudio, createKeys, createMouse, createCameraBody, createCube, createPage, createHeadphones, createPhone, createPencil, createBow } from './desk'
import { createGlobe, createBackpack, createCameraKit, createToys, createChair, createLift, createFlowers } from './models'
import { createFlame, createSparks, wander } from './flame'

const at = (x, y, z) => new THREE.Vector3(x, z, -y) // Blender (z up) -> three (y up)
const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geo, mat)
  o.position.set(x, y, z)
  return o
}
const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)

function contactShadow(w, h) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const r = g.createRadialGradient(32, 32, 4, 32, 32, 32)
  r.addColorStop(0, 'rgba(0,0,0,.7)')
  r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  const o = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }), 0, 0.0012, 0)
  o.rotation.x = -Math.PI / 2
  return o
}

// What the metal and glass reflect: this room, roughly. A tall bright window on the right, the lamp low on the left.
function surroundings() {
  const s = new THREE.Scene()
  const glow = (color, power, w, h, x, y, z) => {
    const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }), x, y, z)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ color: '#2b1d12', side: THREE.BackSide })))
  glow('#fff2dc', 9, 2.2, 4, 4.2, 1.6, -3.4)
  glow('#fff2dc', 9, 1.6, 4, 5.8, 1.6, -1.2)
  glow('#ffd9a0', 7, 1.2, 1.2, -4.5, 2.2, 0.6)
  glow('#e8bd86', 3.4, 7, 2.4, -1.5, 2.6, 6)
  glow('#b98a5a', 1.6, 12, 6, 0, -1.5, 7)
  glow('#8a5a34', 1.2, 9, 9, 0, -4, 0)
  return s
}

export function createProps(renderer, scene, lampAt) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envMap = pmrem.fromScene(surroundings(), 0.015).texture
  pmrem.dispose()
  const mats = []
  const std = (o) => {
    const m = new THREE.MeshStandardMaterial({ envMap, ...o })
    m.userData.base = m.color.clone()
    mats.push(m)
    return m
  }
  const steel = std({ color: '#d9b27c', metalness: 1, roughness: 0.2 })
  const brass = std({ color: '#e0a83f', metalness: 1, roughness: 0.22 })
  const wood = std({ color: '#7a4522', roughness: 0.55 })
  const woodTurned = std({ color: '#7a4522', roughness: 0.38, side: THREE.DoubleSide })
  const sandM = std({ color: '#e8b765', roughness: 1, side: THREE.DoubleSide })
  const leather = std({ color: '#b1452b', roughness: 0.7 })
  const soot = std({ color: '#2a2a2c', metalness: 0.6, roughness: 0.6 })

  const sky = new THREE.HemisphereLight('#ffffff', '#6b4a2c', 1)
  const sun = new THREE.DirectionalLight('#ffe2b4', 1)
  sun.position.copy(light.uSunDir.value).multiplyScalar(-4)
  const lamp = new THREE.PointLight('#ffc27a', 1, 0, 2)
  lamp.position.copy(lampAt)
  const flameLight = new THREE.PointLight('#ff9a3c', 0, 0, 2)
  scene.add(sky, sun, sun.target, lamp, flameLight)

  // ---- lighter
  const lighter = new THREE.Group()
  lighter.position.copy(at(0.862, 0.115, 0.7605))
  lighter.rotation.y = -0.35
  const LW = 0.044, LD = 0.016
  const body = mesh(new RoundedBoxGeometry(LW, 0.0436, LD, 5, 0.0032), steel, 0, 0.0218, 0)
  const chimney = mesh(new RoundedBoxGeometry(LW * 0.56, 0.016, LD * 0.72, 4, 0.0024), steel, 0.002, 0.052, 0)
  for (const s of [-1, 0, 1]) for (const y of [0.0555, 0.0515]) chimney.add(mesh(new THREE.CircleGeometry(0.0013, 14), soot, s * 0.0052, y - 0.052, LD * 0.36 + 0.0002)) // air holes
  const wheel = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 18), brass, -0.013, 0.053, 0)
  wheel.rotation.x = Math.PI / 2
  const badge = new THREE.Group() // a ring with a flame cut from brass
  badge.position.set(0, 0.0215, LD / 2 + 0.0002)
  const drop = new THREE.Shape()
  drop.moveTo(0, 0.0072)
  drop.bezierCurveTo(0.001, 0.003, 0.0048, 0.0012, 0.0042, -0.0024)
  drop.bezierCurveTo(0.0036, -0.0058, -0.0036, -0.0058, -0.0042, -0.0024)
  drop.bezierCurveTo(-0.0045, 0.0004, -0.0016, 0.001, 0, 0.0072)
  badge.add(mesh(new THREE.TorusGeometry(0.0108, 0.0006, 10, 48), brass), mesh(new THREE.ExtrudeGeometry(drop, { depth: 0.0005, bevelEnabled: true, bevelSize: 0.0003, bevelThickness: 0.0003, bevelSegments: 2, curveSegments: 16 }), brass))
  const lid = new THREE.Group()
  lid.position.set(LW / 2, 0.0445, 0)
  lid.add(mesh(new RoundedBoxGeometry(LW, 0.0206, LD, 5, 0.0032), steel, -LW / 2, 0.0103, 0))
  const hinge = mesh(new THREE.CylinderGeometry(0.0016, 0.0016, LD * 0.62, 14).rotateX(Math.PI / 2), brass, LW / 2 + 0.0006, 0.0442, 0)
const flameMat = createFlame()
  const flame = mesh(new THREE.PlaneGeometry(0.1, 0.13), flameMat, 0.002, 0.0585 + 0.065, 0)
  flame.renderOrder = 8
  flame.visible = false
  flame.frustumCulled = false
  const sparks = createSparks()
  lighter.add(contactShadow(0.085, 0.05), body, chimney, wheel, badge, hinge, lid, flame, sparks.points)

  // ---- keys, hanging from the drawer knob
  const keys = new THREE.Group()
  keys.position.copy(at(0.6, 0.036, 0.652))
  const ring = mesh(new THREE.TorusGeometry(0.017, 0.0013, 14, 64), steel, 0, -0.012, 0)
  keys.add(ring)
  const keyShape = new THREE.Shape()
  keyShape.absarc(0, -0.012, 0.0115, 0, Math.PI * 2)
  const eye = new THREE.Path()
  eye.absarc(0, -0.006, 0.0035, 0, Math.PI * 2, true)
  keyShape.holes.push(eye)
  const blade = new THREE.Shape([[-0.0032, -0.021], [0.0032, -0.021], [0.0032, -0.056], [0, -0.06], [-0.0032, -0.056], [-0.0032, -0.05], [-0.0062, -0.048], [-0.0032, -0.044], [-0.0058, -0.04], [-0.0032, -0.036]].map(([x, y]) => new THREE.Vector2(x, y)))
  const solid = { depth: 0.0016, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0005, bevelSegments: 3, curveSegments: 32 }
  const swingers = []
  const hang = (rest, z, ...parts) => {
    const g = new THREE.Group()
    g.position.set(Math.sin(rest) * 0.012, -0.024, z)
    g.rotation.z = rest
    g.userData.rest = rest
    g.add(...parts)
    keys.add(g)
    swingers.push(g)
  }
  const key = (m) => [mesh(new THREE.ExtrudeGeometry(keyShape, solid), m), mesh(new THREE.ExtrudeGeometry(blade, solid), m)]
  hang(-0.34, 0.002, ...key(brass))
  hang(0.05, 0.005, ...key(steel))
  const fob = new THREE.Shape()
  fob.absarc(0, -0.045, 0.013, Math.PI, Math.PI * 2)
  fob.lineTo(0.005, -0.004)
  fob.lineTo(-0.005, -0.004)
  hang(0.42, 0.008, mesh(new THREE.ExtrudeGeometry(fob, { ...solid, depth: 0.003 }), leather), mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.005, 12).rotateX(Math.PI / 2), brass, 0, -0.012, 0.002))

  // ---- hourglass
  const hourglass = new THREE.Group()
  hourglass.position.copy(at(1.215, 0.705, 0.951))
  hourglass.scale.setScalar(1.12)
  const HB = 0.058, MID = 0.073
  const radius = (h) => 0.0022 + 0.0265 * THREE.MathUtils.smoothstep(h / HB, 0, 0.62) * (1 - 0.3 * THREE.MathUtils.smoothstep(h / HB, 0.72, 1))
  const turn = new THREE.Group()
  turn.position.y = MID
  const steps = [...Array(29)].map((_, i) => (i / 28) * HB)
  const outline = [...steps.slice(1).reverse().map((h) => new THREE.Vector2(radius(h) + 0.0012, -h)), ...steps.map((h) => new THREE.Vector2(radius(h) + 0.0012, h))]
  const glass = mesh(new THREE.LatheGeometry(outline, 64), std({ color: '#eaf4ff', transparent: true, opacity: 0.2, roughness: 0.02, metalness: 0.35, depthWrite: false, side: THREE.DoubleSide }))
  glass.renderOrder = 4
  for (const s of [-1, 1]) {
    turn.add(mesh(new THREE.LatheGeometry([[0, -0.005], [0.0335, -0.005], [0.0355, -0.0035], [0.0355, 0.001], [0.033, 0.0035], [0.031, 0.005], [0, 0.005]].map(([a, b]) => new THREE.Vector2(Math.max(a, 1e-5), b * s)), 56), woodTurned, 0, s * 0.066, 0), mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.004, 40), brass, 0, s * 0.059, 0))
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    turn.add(mesh(new THREE.LatheGeometry([[0.0016, -0.062], [0.0016, -0.03], [0.003, -0.02], [0.0018, -0.012], [0.0026, 0], [0.0018, 0.012], [0.003, 0.02], [0.0016, 0.03], [0.0016, 0.062]].map(([q, y]) => new THREE.Vector2(q, y)), 16), wood, Math.cos(a) * 0.031, 0, Math.sin(a) * 0.031))
  }
  const topSand = mesh(new THREE.BufferGeometry(), sandM)
  const lowSand = mesh(new THREE.BufferGeometry(), sandM)
  const stream = mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 1, 8), sandM)
  turn.add(topSand, lowSand, stream, glass)
  hourglass.add(contactShadow(0.11, 0.09), turn)
  const FULL = 0.74
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r - 0.0004, 0.00001), y)), 32)
  function pourTo(p) { // p: share of the sand that has already fallen
    const up = HB * FULL * Math.cbrt(1 - p), low = HB * FULL * Math.cbrt(p) * 0.9
    topSand.geometry.dispose()
    lowSand.geometry.dispose()
    topSand.visible = p < 0.995
    lowSand.visible = p > 0.005
    const slice = (a, b) => [...Array(13)].map((_, i) => a + ((b - a) * i) / 12)
    topSand.geometry = lathe([...slice(0, up).map((h) => [radius(h), h]), [radius(up) * 0.5, up - 0.002], [0, up - 0.006 * Math.min(1, p * 4)]])
    const floor = -HB, top = floor + low
    lowSand.geometry = lathe([[0, floor], ...slice(floor, top).map((y) => [radius(-y), y]), [0, top + 0.005]])
    stream.visible = p > 0 && p < 0.995
    stream.scale.y = -top
    stream.position.y = top / 2
  }
  pourTo(1)

  // ---- digital clock, in the gap between the monitor and the tower
  const clock = createClock(std, contactShadow)
  clock.group.position.copy(at(0.385, 0.405, 0.8605)) // on the small computer

  // ---- globe and school bag
  const globe = createGlobe(contactShadow), bag = createBackpack(contactShadow)
  globe.group.position.copy(at(-0.9, 0.635, 0.953))
  globe.group.rotation.y = 0.12
  bag.group.position.copy(at(-0.515, 0.285, 0.009))
  bag.group.rotation.y = 0.5

  const kit = createCameraKit() // the camera's flash and lens
  const studio = createStudio(at(0.385, 0.42, 0.7602)), keyboard = createKeys(at(-0.02, 0.142, 0.7602)), mouse = createMouse(at(0.470, 0.140, 0.7602), -0.10), camera = createCameraBody()
  const page = createPage(at(-0.6, 0.19, 0.7793), 0.25), headphones = createHeadphones(at(0.700, 0.112, 0.7602), 0), phone = createPhone(at(0.405, 0.225, 0.7602), -0.2)
  const cubes = [createCube(at(-0.330, 0.330, 0.7602), 0.12, 7), createCube(at(-0.638, 0.386, 0.7602), 0.35, 23)]
  const toys = createToys(), chair = createChair(), flowers = createFlowers(contactShadow)
  scene.add(lighter, keys, hourglass, clock.group, globe.group, bag.group, kit.group, toys.group, chair.group, createLift(), flowers, studio.group, keyboard.group, mouse.group, camera.group, ...cubes, page, headphones, phone.group, createPencil(at(0.221, 0.063, 0.7634), at(0.359, 0.137, 0.7634)), createBow())
  scene.updateMatrixWorld(true)
  flame.getWorldPosition(light.uFlameP.value)
  light.uFlameP.value.y -= 0.035 // the brightest part, not the middle of the picture it is drawn on
  flameLight.position.copy(light.uFlameP.value)

  const box = (o, grow = 0.012) => new THREE.Box3().setFromObject(o).expandByScalar(grow)
  const targets = [
    { k: 'lighter', box: box(body, 0.004), o: lighter },
    { k: 'keys', box: box(keys, 0.012), o: keys },
    { k: 'hourglass', box: box(turn, 0.01), o: hourglass },
    { k: 'globe', box: box(globe.group, 0.004), o: globe.group },
    { k: 'camera', box: box(kit.group.children.at(-1).children[0], 0.004), o: kit.group },
    { k: 'studio', box: box(studio.body, 0), o: studio.group },
    { k: 'keyboard', box: box(keyboard.tray, 0.002), o: keyboard.group },
    { k: 'mouse', box: box(mouse.shell, 0.002), o: mouse.group },
    { k: 'camera', box: box(camera.group, 0), o: camera.group },
    ...cubes.map((o) => ({ k: 'cube', box: box(o, 0), o })),
    { k: 'headphones', box: box(headphones, 0), o: headphones },
    { k: 'phone', box: phone.box, o: phone.group },
    { k: 'mags', box: box(page, 0.002), o: page },
    { k: 'chair', box: box(chair.top, 0).expandByVector(new THREE.Vector3(-0.09, 0, -0.09)), o: chair.group, exact: true },
    { k: 'plant', box: new THREE.Box3(new THREE.Vector3(1.37, 0.95, -0.78), new THREE.Vector3(1.52, 1.32, -0.64)), o: flowers },
    { k: 'toybox', box: box(toys.group, 0), o: toys.group },
    { k: 'backpack', box: box(bag.group.children[1], 0.004), o: bag.group },
    { k: 'clock', box: box(clock.body, 0.004), o: clock.group },
  ]

  let lit = false, burn = 0, age = 9, swing = 0, sw = 0, flip = -1, poured = 1, drawn = 1
  const tint = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1)
  const POUR = 24 // seconds for the sand to run through
  return {
    targets, std, contactShadow, globe, bag, kit, toys, chair,
    get lit() { return lit },
    toggleLighter() {
      lit = !lit
      if (lit) { age = 0; sparks.strike() }
    },
    jingle() { swing = 1; sw = 0 },
    turnOver() {
      if (flip >= 0) return false
      flip = 0
      return true
    },
    update(t, dt, day, lampOn, date) {
      clock.update(date, day)
      globe.update(dt)
      kit.update(dt)
      toys.update(t, dt)
      chair.update(dt)
      bag.update(t, dt)
      sky.intensity = 0.5 + day * 1.6
      sky.color.set('#ffb26b').lerp(WHITE, day)
      sun.intensity = 0.25 + day * 2.6
      lamp.intensity = 0.16 * lampOn
      // everything in the evening render is graded orange, so the live objects are tinted to match
      tint.set(1, 0.66, 0.36).lerp(WHITE, day)
      for (const m of mats) {
        m.color.copy(m.userData.base).multiply(tint)
        m.envMapIntensity = (0.5 + day * 0.55) * (m.metalness > 0.3 ? 1 : 0.35)
      }

      burn += ((lit ? 1 : 0) - burn) * Math.min(1, dt * 12)
      if (burn < 0.004) burn = 0
      lid.rotation.z += ((lit ? -2.0 : 0) - lid.rotation.z) * Math.min(1, dt * 16)
      flame.visible = burn > 0
age += dt
      sparks.update(dt)
      if (lit && age < 0.25) wheel.rotation.y += dt * 38
      // Height and lean wander at several speeds that never line up, so the flame does not repeat. It also flares as it
      // catches, then settles.
      const catching = Math.exp(-age * 5) * 0.55 * Math.sin(Math.min(age * 9, Math.PI))
      const height = 1 + 0.16 * wander(t * 1.1, 1) + 0.10 * wander(t * 4.3, 2) + 0.05 * wander(t * 11, 3) + catching
      const lean = 0.55 * wander(t * 0.7, 4) + 0.30 * wander(t * 2.9, 5)
      flameMat.uniforms.uT.value = t
      flameMat.uniforms.uOn.value = burn
      flameMat.uniforms.uShape.value.set(Math.max(0.35, height), lean)
      const flicker = burn * (0.35 + 0.65 * height) * (1 + 0.06 * wander(t * 17, 6))
      light.uFlame.value = flicker * 0.55
      flameLight.intensity = flicker * 0.05

      if (swing > 0) {
        sw += dt
        swing = Math.exp(-sw * 1.5)
        if (swing < 0.01) swing = 0
      }
      keys.rotation.z = Math.sin(sw * 9) * 0.32 * swing
      swingers.forEach((g, i) => { g.rotation.z = g.userData.rest + Math.sin(sw * (12 + i * 2.3) + i) * 0.38 * swing })

      if (flip >= 0) {
        flip += dt / 0.85
        turn.rotation.z = ease(Math.min(1, flip)) * Math.PI
        turn.position.y = MID + Math.sin(Math.min(1, flip) * Math.PI) * 0.035
        stream.visible = false
        if (flip >= 1) { // the glass is symmetrical, so half a turn is the same as none with the sand swapped over
          flip = -1
          turn.rotation.z = 0
          poured = 1 - poured
          drawn = poured
          pourTo(poured)
        }
      } else if (poured < 1) {
        poured = Math.min(1, poured + dt / POUR)
        if (poured - drawn > 0.004 || poured === 1) { drawn = poured; pourTo(poured) }
      }
    },
  }
}
