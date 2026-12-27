// The tree outside the window. It grows by one rule repeated: a branch ends in smaller copies of itself, turned round
// the golden angle. The leaves are flat cards cut to shape by an alpha mask. The whole tree is drawn once, into a picture
// that holds what the light needs (r: sun on it, g: leaf or bark, b: a shade of its own, a: is anything there), so in
// each frame it costs one look-up, and the same picture casts the dappled shade.
import * as THREE from 'three'
import { light, TREES_X as X, TREES_Y as Y } from './light'
import { soon } from './prepare'

function leafMask() {
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = c.height = 128
  g.fillStyle = '#000'
  g.fillRect(0, 0, 128, 128)
  g.translate(64, 122)
  g.strokeStyle = '#fff'
  g.lineWidth = 2.5
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -96); g.stroke()
  g.fillStyle = '#fff'
  for (const [y, s, a] of [[-14, 1, 1.15], [-26, -1, 1.1], [-42, 1, 0.95], [-54, -1, 0.9], [-70, 1, 0.7], [-80, -1, 0.65], [-92, 1, 0]]) {
    g.save(); g.translate(0, y); g.rotate(s * a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(15, -18, 0, -42); g.quadraticCurveTo(-15, -18, 0, 0); g.fill(); g.restore()
  }
  return new THREE.CanvasTexture(c)
}

function grow(root, height, seed, wood, leaves) {
  let s = seed
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, up = new THREE.Vector3(0, 1, 0)
  const branch = (from, dir, len, thick, left, turn) => {
    const to = from.clone().addScaledVector(dir, len)
    wood.push([from, to, thick, thick * 0.68])
    if (left <= 3) for (let i = 0; i < 3; i++) leaves.push([from.clone().lerp(to, 0.35 + rnd() * 0.65), dir, rnd() * 6.28, 0.055 + rnd() * 0.045, rnd()])
    if (!left) return
    const side = new THREE.Vector3(dir.y, -dir.x, 0.3).cross(dir).normalize(), kids = left > 5 ? 2 : 2 + (rnd() > 0.55)
    for (let i = 0; i < kids; i++) {
      turn += 2.39996
      const lean = (i ? 0.62 : 0.26) + rnd() * 0.22, d = dir.clone().applyAxisAngle(side.clone().applyAxisAngle(dir, turn), lean).lerp(up, 0.06).normalize()
      branch(to, d, len * (0.74 + rnd() * 0.12), thick * 0.68, left - 1, turn)
    }
  }
  branch(root, new THREE.Vector3((rnd() - 0.5) * 0.15, 1, 0).normalize(), height * 0.26, height * 0.020, 7, rnd() * 6)
}

export function createTrees(renderer, size) {
  const wood = [], leaves = [], scene = new THREE.Scene(), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0)
  grow(new THREE.Vector3(1.85, 0.45, -0.5), 0.85, 53, wood, leaves)
  const sun = light.uSunDir.value.clone().negate()
  const mat = (defines, extra) => new THREE.ShaderMaterial({
    defines, uniforms: { uSun: { value: sun }, ...extra }, side: THREE.DoubleSide,
    vertexShader: `attribute float tone; varying vec2 vUv; varying vec3 vN; varying float vTone; void main(){ vUv = uv; vTone = tone; mat4 m = modelMatrix * instanceMatrix; vN = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uSun; uniform sampler2D tMask; varying vec2 vUv; varying vec3 vN; varying float vTone;
      void main(){
        #ifdef LEAF
        if (texture2D(tMask, vUv).r < 0.5) discard;
        gl_FragColor = vec4(0.25 + 0.75 * abs(dot(normalize(vN), uSun)), 1.0, vTone, 1.0);
        #else
        gl_FragColor = vec4(0.15 + 0.85 * max(dot(normalize(vN), uSun), 0.0), 0.0, vTone, 1.0);
        #endif
      }`,
  })
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.68, 1, 1, 7).translate(0, 0.5, 0), mat({}), wood.length)
  wood.forEach(([a, b, r], i) => {
    o.position.copy(a)
    o.scale.set(r, a.distanceTo(b), r)
    o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
    o.updateMatrix()
    stems.setMatrixAt(i, o.matrix)
  })
  const mask = leafMask(), cards = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), mat({ LEAF: 1 }, { tMask: { value: mask } }), leaves.length)
  leaves.forEach(([at, dir, turn, s], i) => {
    o.position.copy(at)
    o.scale.setScalar(s)
    o.quaternion.setFromUnitVectors(up, dir)
    o.rotateY(turn)
    o.rotateX(0.75)
    o.updateMatrix()
    cards.setMatrixAt(i, o.matrix)
  })
  stems.geometry.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(wood.map((w, i) => (i * 0.618) % 1)), 1))
  cards.geometry.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(leaves.map((l) => l[4])), 1))
  scene.add(stems, cards)
  const cam = new THREE.OrthographicCamera(X[0], X[1], Y[1], Y[0], 0.1, 6), to = new THREE.WebGLRenderTarget(size, Math.round(size * 0.77), { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  cam.position.z = 3
  soon(renderer, scene, { alone: true, then() {
    const clear = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha()
    renderer.setClearColor(0, 0)
    renderer.setRenderTarget(to)
    renderer.clear()
    renderer.render(scene, cam)
    renderer.setRenderTarget(null)
    renderer.setClearColor(clear, alpha)
    for (const m of [stems, cards]) { m.geometry.dispose(); m.material.dispose(); m.dispose() }
    mask.dispose()
  } })
  light.tTree.value = to.texture
}
