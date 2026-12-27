// Two live fabric panels that slide out from behind the baked curtains and meet in the middle of the window.
// They hang inside the recess, behind the things on the sill, and are lit mostly by what comes through the cloth.
import * as THREE from 'three'
import { light, RELIGHT } from './light'

const L = 0.85, R = 1.65, MID = (L + R) / 2, BOTTOM = 0.995, TOP = 2.155
const SPEED = 7.4 // stiffness of the glide: settles in about 0.9 s
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches

const vertexShader = /* glsl */ `
  uniform float uA, uSway, uSide; varying vec2 vUv; varying vec3 vP; varying float vFold;
  void main(){
    vUv = uv;
    // u runs from the wall (0) to the inner edge (1); the folds stay the same in number, so they bunch up as it gathers
    float u = uv.x, h = uv.y;
    vFold = u * 7.0 + 0.16 * sin(u * 11.0 + uSide * 2.0) + (1.0 - h) * 0.10 * sin(u * 5.0 + uSide);
    float x = u * ${(MID - L + 0.013).toFixed(4)} * uA - 0.005 * (1.0 - u);
    x += u * uSway * pow(1.0 - h, 1.4);
    float deep = mix(0.0085, 0.0048, uA) * (0.75 + 0.25 * (1.0 - h));
    vec3 p = vec3(uSide < 0.0 ? ${L.toFixed(2)} + x : ${R.toFixed(2)} - x, mix(${BOTTOM.toFixed(3)}, ${TOP.toFixed(3)}, h),
                  -0.7905 - uSide * 0.0055 + deep * cos(vFold * 6.28318));
    vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`

const fragmentShader = /* glsl */ `
  uniform float uA, uDusk, uLamp, uSide; varying vec2 vUv; varying vec3 vP; varying float vFold;
  ${RELIGHT}
  float hash(float n){ return fract(sin(n * 91.345) * 47453.5453); }
  float noise(float x){ float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  // threads fade out before they get finer than a pixel, or they would shimmer
  float thread(float x){ return sin(x * 6.28318) * (1.0 - smoothstep(0.25, 0.6, fwidth(x))); }
  void main(){
    float ph = vFold * 6.28318, crest = 0.5 + 0.5 * cos(ph), tight = 1.0 - uA;
    float slope = -sin(ph) * -uSide;                                    // which way this side of the fold faces
    float shade = mix(0.60, 1.0, pow(crest, 0.8)) + 0.12 * slope;       // valleys are double cloth and in shadow
    shade *= 1.0 - 0.28 * tight;
    vec2 cloth = vec2(vUv.x * 0.62, vP.y);
    float weave = 1.0 + 0.05 * thread(cloth.x * 420.0) + 0.05 * thread(cloth.y * 420.0)
                + 0.07 * (noise(cloth.x * 190.0) - 0.5) + 0.05 * (noise(cloth.y * 160.0 + 40.0) - 0.5);
    float top = smoothstep(0.0, 0.16, ${TOP.toFixed(3)} - vP.y), up = vP.y - ${BOTTOM.toFixed(3)};
    float hem = 1.0 - 0.16 * (1.0 - smoothstep(0.042, 0.046, up)) - 0.20 * (1.0 - smoothstep(0.0, 0.003, abs(up - 0.045)));
    float edge = 1.0 - 0.18 * smoothstep(0.955, 0.965, vUv.x);          // the turned-in inner edge
    // the window bars show faintly through the cloth
    float bars = 1.0 - 0.16 * (1.0 - smoothstep(0.012, 0.030, abs(vP.x - ${MID.toFixed(2)}))) - 0.16 * (1.0 - smoothstep(0.012, 0.030, abs(vP.y - 1.713)));
    float sky = uSky - 0.08 * uNight;                                    // at night no light at all behind the cloth
    vec3 through = (mix(vec3(0.090, 0.040, 0.014), vec3(0.800, 0.610, 0.470), sky) + vec3(0.300, 0.105, 0.030) * uDusk * mix(1.35, 0.75, smoothstep(1.0, 2.1, vP.y))) * bars * mix(0.82, 1.08, smoothstep(1.0, 2.0, vP.y));
    through *= mix(1.0, leaves(vP), 0.62 * max(uSky, uDusk));                   // the shade of the trees outside, moving on the cloth
    vec3 front = vec3(0.040, 0.021, 0.009) * uLamp + vec3(0.050, 0.044, 0.036) * sky;
    vec3 col = (through * mix(1.0, shade, 0.85) + front * shade) * weave * hem * edge * mix(0.55, 1.0, top);
    gl_FragColor = vec4(col * vec3(0.72, 0.90, 0.80), 1.0);          // the sage of the curtains either side
  }`

export function createCurtain(scene) {
  const group = new THREE.Group()
  const shared = { uA: { value: 0 }, uSway: { value: 0 }, uDusk: { value: 0 }, uLamp: { value: 1 } }
  const geo = new THREE.PlaneGeometry(1, 1, 112, 14)
  for (const side of [-1, 1]) {
    const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...light, ...shared, uSide: { value: side } }, vertexShader, fragmentShader, side: THREE.DoubleSide }))
    o.frustumCulled = false // the vertex shader places it, so its own bounds mean nothing
    group.add(o)
  }
  scene.add(group)

  const gap = new THREE.Vector2(MID, MID) // they start closed
  let amount = 1, target = 1, vel = 0, sway = 0, swayVel = 0
  const set = (v) => { target = THREE.MathUtils.clamp(v, 0, 1) }
  return {
    group,
    gap, // world x of the inner edges of what is still uncovered
    get amount() { return amount },
    get target() { return target },
    set,
    toggle() { set(target > 0.5 ? 0 : 1); return target },
    update(dt, dusk, lamp) { // dusk: the low red sun behind the cloth
      // critically damped spring, solved exactly so it moves the same at any frame rate
      const off = amount - target, k = vel + SPEED * off, fade = Math.exp(-SPEED * dt)
      amount = target + (off + k * dt) * fade
      vel = (vel - SPEED * k * dt) * fade
      if (CALM || (Math.abs(amount - target) < 0.0005 && Math.abs(vel) < 0.005)) { amount = target; vel = 0 }
      if (amount < 0 || amount > 1) { amount = THREE.MathUtils.clamp(amount, 0, 1); vel = 0 }
      // the hem trails behind the rail, then swings to rest
      const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n
      for (let i = 0; i < n; i++) {
        swayVel += (-80 * (sway + (CALM ? 0 : vel * 0.012)) - 5 * swayVel) * h
        sway += swayVel * h
      }
      shared.uA.value = amount
      shared.uSway.value = sway
      shared.uDusk.value = dusk
      shared.uLamp.value = lamp
      gap.set(THREE.MathUtils.lerp(L, MID, amount), THREE.MathUtils.lerp(R, MID, amount))
      group.visible = amount > 0
    },
  }
}
