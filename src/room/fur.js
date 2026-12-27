// The bear's fur, hair by hair. Each hair stands on the bear's own surface and is lit by the same light as the desk it sits on.
import * as THREE from 'three'
import { light, RELIGHT, LAMPLIGHT } from './light'
import { LOWLIGHT } from './lower'
import { createFace } from './models'

// The triangles of the furry parts, as the room file stores them: legs, arms, ears, head, muzzle, belly, body.
const RUNS = [[116529, 117248], [119405, 120124], [117248, 117967], [120124, 120843], [117967, 118686], [120843, 121562], [122281, 123000], [121562, 122281], [123000, 123719], [123719, 124438]]
const COAT = [0.50, 0.285, 0.135], PALE = [0.66, 0.44, 0.245] // the muzzle and the belly are lighter
const BOW = new THREE.Box3(new THREE.Vector3(0.706, 0.885, -0.364), new THREE.Vector3(0.774, 0.903, -0.348)) // no hair grows through it

// picture: the room's own uniforms
export const furMaterial = (picture) => new THREE.ShaderMaterial({
  uniforms: { ...light, tLower: picture.tLower, uVPa: picture.uVPa, uPx: { value: 1 } },
  vertexShader: `
    attribute vec3 root, grow, dye; attribute vec2 look; uniform mat4 uVPa; uniform float uPx; varying vec4 vRoot; varying vec3 vW, vN, vDye; varying float vTone;
    void main(){
      vDye = dye; vN = grow; float up = position.y; vec3 w = root + grow * up; w.y -= up * up * length(grow) * (0.25 + 0.3 * look.x);   // the tip droops
      vec4 v = viewMatrix * vec4(w, 1.0), g = viewMatrix * vec4(grow, 0.0);
      vec2 side = normalize(vec2(-g.y, g.x) + 1e-5);
      v.xy += side * position.x * max(0.00034, uPx * -v.z) * (1.0 - 0.55 * up);    // never thinner than a pixel, or it would shimmer
      vRoot = uVPa * vec4(root, 1.0); vW = root; vTone = mix(0.62, 1.22, up) * mix(0.82, 1.18, look.y);
      gl_Position = projectionMatrix * v;
    }`,
  fragmentShader: `
    varying vec4 vRoot; varying vec3 vW, vN, vDye; varying float vTone;
    ${RELIGHT}
    ${LAMPLIGHT}
    ${LOWLIGHT}
    void main(){ gl_FragColor = vec4(lowLight(vDye * vTone, vRoot.xy / vRoot.w * 0.5 + 0.5, vW, normalize(vN), uLampOn), 1.0);
    }`,
  side: THREE.DoubleSide,
})

export function createFur(scene, geo, camAt, mat, count) {
  const p = geo.attributes.position, ix = geo.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3(), to = new THREE.Vector3()
  // every part is a smooth ball, so its middle gives the direction the hair grows in
  const parts = RUNS.map(([from, end]) => {
    const box = new THREE.Box3()
    for (let i = from * 3; i < end * 3; i++) box.expandByPoint(a.fromBufferAttribute(p, ix[i]))
    return { from, end, mid: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) }
  })
  const face = createFace(parts[6], parts[7])
  scene.add(face.group)
  const line = new THREE.Vector3(), covers = (v) => face.spots.some((s) => { // would a hair ending here be in front of the face?
    line.subVectors(v, camAt).normalize()
    return q.subVectors(s.at, camAt).cross(line).lengthSq() < s.r * s.r
  })
  const tris = [], areas = []
  let total = 0
  for (const part of parts) for (let t = part.from; t < part.end; t++) {
    a.fromBufferAttribute(p, ix[t * 3]); b.fromBufferAttribute(p, ix[t * 3 + 1]); c.fromBufferAttribute(p, ix[t * 3 + 2])
    n.copy(a).add(b).add(c).divideScalar(3)
    to.subVectors(n, part.mid).divide(part.size).divide(part.size).normalize()
    if (to.dot(q.subVectors(camAt, n).normalize()) < -0.22) continue // round the back
    total += q.subVectors(b, a).cross(to.subVectors(c, a)).length()
    tris.push([t, part])
    areas.push(total)
  }
  const firstFace = tris.findIndex((t) => t[1] === parts[6]) - 1, lastFace = tris.findLastIndex((t) => t[1] === parts[7]) + 1
  const ray = new THREE.Ray(camAt.clone()), hit = new THREE.Vector3()
  const root = new Float32Array(count * 3), grow = new Float32Array(count * 3), look = new Float32Array(count * 2), dye = new Float32Array(count * 3)
  let at = 0
  for (let i = 0; i < count; i++) {
    while (areas[at] < ((i + Math.random()) / count) * total && at < tris.length - 1) at++
    const [t, part] = tris[at]
    let u = Math.random(), v = Math.random()
    if (u + v > 1) { u = 1 - u; v = 1 - v }
    a.fromBufferAttribute(p, ix[t * 3]); b.fromBufferAttribute(p, ix[t * 3 + 1]); c.fromBufferAttribute(p, ix[t * 3 + 2])
    a.addScaledVector(b.sub(a), u).addScaledVector(c.sub(a.clone().addScaledVector(b, -u)), v)
    n.subVectors(a, part.mid).divide(part.size).divide(part.size).normalize()
    n.x += (Math.random() - 0.5) * 0.75; n.y += (Math.random() - 0.5) * 0.75 - 0.12; n.z += (Math.random() - 0.5) * 0.75
    n.normalize().multiplyScalar(0.0085 + Math.random() * 0.0045)
    ray.direction.subVectors(a, camAt).normalize()
    if (ray.intersectBox(BOW, hit)) n.setScalar(0)
    if (at > firstFace && at < lastFace && (covers(a) || covers(c.copy(a).add(n)))) n.setScalar(0)
    a.toArray(root, i * 3); n.toArray(grow, i * 3)
    dye.set(part === parts[7] || part === parts[8] ? PALE : COAT, i * 3)
    look[i * 2] = Math.random(); look[i * 2 + 1] = Math.random()
  }
  // shuffled, so that drawing only the first part of them thins the coat evenly
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    for (const [arr, w] of [[root, 3], [grow, 3], [look, 2], [dye, 3]]) for (let k = 0; k < w; k++) { const s = arr[i * w + k]; arr[i * w + k] = arr[j * w + k]; arr[j * w + k] = s }
  }
  const hair = new THREE.InstancedBufferGeometry()
  hair.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.8, 0.5, 0, 0.8, 0.5, 0, 0, 1, 0], 3))
  hair.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4])
  hair.setAttribute('root', new THREE.InstancedBufferAttribute(root, 3))
  hair.setAttribute('grow', new THREE.InstancedBufferAttribute(grow, 3))
  hair.setAttribute('look', new THREE.InstancedBufferAttribute(look, 2))
  hair.setAttribute('dye', new THREE.InstancedBufferAttribute(dye, 3))
  const coat = new THREE.Mesh(hair, mat)
  coat.frustumCulled = false
  scene.add(coat)
  return {
    // zoom: how far the view is magnified. From the chair a hair is thinner than a pixel, so fewer are drawn.
    update(camera, zoom, height) {
      mat.uniforms.uPx.value = (0.46 * 2 * Math.tan((camera.fov * Math.PI) / 360)) / zoom / height
      hair.instanceCount = Math.round(count * Math.min(1, 0.3 + (zoom - 1) * 0.45))
    },
  }
}
