// A first visit is mostly spent waiting for the graphics chip to translate the room's programs. Asked for one at a time, as
// three.js does by itself, that takes three times as long as asking for all of them at once, and it only starts once the
// files are here. So everything is asked for at the very start (soon) and nothing is drawn until it is all there (allReady).
import * as THREE from 'three'

const waits = [], draws = [], cam = new THREE.Camera(), box = new THREE.BoxGeometry()
const quad = new THREE.PlaneGeometry().deleteAttribute('normal') // the shape a finishing pass is drawn with: programs differ by that too
// A program is made for a number of lights. These stand in for the room's own three (props.js).
const lights = new THREE.Scene().add(new THREE.HemisphereLight(), new THREE.DirectionalLight(), new THREE.PointLight())
let into = null
export const drawnInto = (target) => { into = target } // programs are also made for the kind of picture they draw into

export const sample = (material, many = false) => (many ? new THREE.InstancedMesh(box, material, 1) : new THREE.Mesh(box, material))
export const pass = (material) => new THREE.Mesh(quad, material)
export const atLast = (draw) => draws.push(draw)
// alone: it has its own lights, or needs none. then: what to draw with it, once everything is there.
export function soon(renderer, what, { alone = false, screen = false, then } = {}) {
  const was = renderer.getRenderTarget()
  renderer.setRenderTarget(screen ? null : into)
  waits.push(renderer.compileAsync(what, cam, alone ? null : lights))
  renderer.setRenderTarget(was)
  if (then) atLast(then)
}
export async function allReady(renderer) {
  await Promise.all(waits)
  // Before it uses a program the page asks the chip what is in it, and the chip only answers when it is done with all the
  // drawing before that. Asked now, with nothing drawn yet, none of the drawing below has to wait for an answer.
  for (const p of renderer.info.programs) { p.getUniforms(); p.getAttributes() }
  for (const draw of draws) draw()
}
