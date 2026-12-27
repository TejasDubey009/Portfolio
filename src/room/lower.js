// The desk and everything below it. In the render this part is nearly black, and brightening black only brings up noise. So
// the floor, rug, desk, bookshelf and the rest are drawn here from their own materials, at any size, and lit by a picture of
// light that was worked out once from the room's real shapes (lower.webp). It has three parts, from the bottom: how open
// each spot is to the room, with the contact shadows; the light from the window; the light of the desk lamp.
import * as THREE from 'three'
import { LAMPLIGHT } from './light'
import { SURFACES } from './surfaces'
import { soon } from './prepare'

export const LOWER_TOP = 0.72 // the picture covers this much of the chair's view, from the bottom

export function markSurfaces(geo) {
  const ix = geo.index.array, a = new Uint8Array(geo.attributes.position.count * 4)
  for (const [from, to, stray, kind, r, g, b] of SURFACES) {
    const put = (t) => { for (let j = 0; j < 3; j++) a.set([r, g, b, kind], ix[t * 3 + j] * 4) }
    for (let t = from; t <= to; t++) put(t)
    stray.forEach(put)
  }
  geo.setAttribute('surf', new THREE.BufferAttribute(a, 4, true))
}

// The patterns themselves. They are drawn once, into textures, when the room starts: worked out anew for every pixel of
// every frame they would cost a computer more than all the rest of the room.
const ART = /* glsl */ `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float line(float d, float w){ float a = max(fwidth(d), 1e-5); return 1.0 - smoothstep(w - a, w + a, abs(d)); }
  float hush(float w){ return 1.0 - smoothstep(0.25, 0.7, w); }          // fade a detail out before it gets finer than a pixel
  // wood: g runs along the grain, q across it
  float woody(float g, float q, float seed){
    float f = fwidth(q), warp = vnoise(vec2(g * 2.2 + seed * 17.0, q * 9.0)) * 0.035, x = q + warp;
    float rings = 0.5 + 0.5 * sin(x * 150.0 + 6.0 * vnoise(vec2(g * 1.3 + seed * 5.0, q * 14.0)));
    float fine = vnoise(vec2(g * 14.0 + seed, x * 620.0)), mid = vnoise(vec2(g * 5.0 + seed * 3.0, x * 170.0));
    return 1.0 + (rings - 0.5) * 0.26 * hush(f * 24.0) + (mid - 0.5) * 0.30 * hush(f * 170.0 * 0.5) + (fine - 0.5) * 0.22 * hush(f * 620.0 * 0.5);
  }
  vec3 planks(vec2 p){
    float row = floor(p.y / 0.118), v = fract(p.y / 0.118), off = h21(vec2(row, 3.7)) * 1.3, col = floor((p.x + off) / 1.3), u = fract((p.x + off) / 1.3), id = h21(vec2(row, col) + 11.0);
    vec3 c = mix(vec3(0.300, 0.150, 0.068), vec3(0.205, 0.094, 0.042), id) * woody(p.x, p.y, id * 9.0);
    float gap = max(line(min(v, 1.0 - v) * 0.118, 0.0016), line(min(u, 1.0 - u) * 1.3, 0.0014));
    return c * (1.0 - 0.72 * gap) * (0.93 + 0.07 * smoothstep(0.0, 0.06, min(v, 1.0 - v)));
  }
  // the rug: an ace of spades with a deep pile, the drawing clipped a little lower than the rest
  uniform sampler2D tCard;
  vec3 rug(vec2 q){
    vec2 at = (q - vec2(-0.90, -0.65)) / vec2(2.30, 1.60), tuft = q / 0.0068, wob = (vec2(vnoise(tuft * 1.2), vnoise(tuft * 1.2 + 31.0)) - 0.5) * 0.0042;
    at += wob / vec2(2.30, 1.60); at.y = 1.0 - at.y;
    float ink = texture2D(tCard, at).r, soft = textureLod(tCard, at, 4.5).r, groove = 1.0 - 0.55 * exp(-pow((soft - 0.5) * 5.0, 2.0));
    float t = vnoise(tuft * 1.5) * 0.55 + vnoise(tuft * vec2(0.8, 2.1) + 9.0) * 0.45, clump = vnoise(q * 34.0), brush = vnoise(q * 6.0);
    vec3 c = mix(vec3(0.020, 0.019, 0.020), vec3(0.690, 0.640, 0.550), ink);
    return c * groove * (1.0 + (t - 0.5) * mix(1.1, 0.52, ink)) * (0.86 + 0.20 * clump) * (0.92 + 0.16 * brush);
  }
`
// The drawing on the rug, white where the pile is light.
function card(M = 890, options) { // M: points to a metre
  const c = document.createElement('canvas'), g = c.getContext('2d', options)
  c.width = 2.3 * M; c.height = 1.6 * M
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#fff'
  g.beginPath(); g.roundRect(0.115 * M, 0.115 * M, (2.3 - 0.23) * M, (1.6 - 0.23) * M, 0.105 * M); g.fill()
  g.fillStyle = '#000'
  const spade = (x, y, s, turn = 0) => { // s: its height
    g.save(); g.translate(x * M, y * M); g.rotate(turn); g.scale(s * M, s * M); g.beginPath()
    g.moveTo(0, -0.5); g.bezierCurveTo(0.07, -0.33, 0.47, -0.17, 0.47, 0.11); g.bezierCurveTo(0.47, 0.32, 0.18, 0.37, 0.055, 0.19); g.bezierCurveTo(0.07, 0.34, 0.14, 0.44, 0.27, 0.46); g.lineTo(0.27, 0.5)
    g.lineTo(-0.27, 0.5); g.lineTo(-0.27, 0.46); g.bezierCurveTo(-0.14, 0.44, -0.07, 0.34, -0.055, 0.19); g.bezierCurveTo(-0.18, 0.37, -0.47, 0.32, -0.47, 0.11); g.bezierCurveTo(-0.47, -0.17, -0.07, -0.33, 0, -0.5)
    g.fill(); g.restore()
  }
  const corner = (x, y, turn) => { g.save(); g.translate(x * M, y * M); g.rotate(turn); g.font = `900 ${0.25 * M}px Rockwell, "Rockwell Nova", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('A', 0, 0.085 * M); g.restore(); spade(x - Math.sin(turn) * 0.19, y + Math.cos(turn) * 0.19, 0.15, turn) }
  spade(1.06, 0.60, 0.46)
  corner(0.285, 0.56, 0); corner(2.02, 1.02, Math.PI)
  return c
}
function cardTexture() {
  const c = card()
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}
// The rug's pile as a real surface: a fine grid lifted by a height map, with the drawing clipped lower than the rest.
export function pile(material, fine) {
  const nx = fine ? 300 : 150, nz = fine ? 208 : 104
  // drawn at that size in ordinary memory: reading it back from the graphics chip would mean waiting for all the chip has to do
  const c = card((nx + 1) / 2.3, { willReadFrequently: true }), ink = c.getContext('2d').getImageData(0, 0, nx + 1, nz + 1).data, hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v) }
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v }
  const geo = new THREE.PlaneGeometry(2.3, 1.6, nx, nz).rotateX(-Math.PI / 2).translate(0.25, 0.0084, 0.15), p = geo.attributes.position, surf = new Uint8Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), ex = Math.max(Math.abs(x - 0.25) - 1.0, 0), ez = Math.max(Math.abs(z - 0.15) - 0.65, 0), rim = Math.min(1, Math.max(0, (0.147 - Math.hypot(ex, ez)) / 0.02))
    p.setY(i, 0.0084 + Math.sqrt(rim) * (0.0022 + 0.0020 * (ink[i * 4] / 255) + 0.0030 * noise(x * 26, z * 26) + 0.0022 * noise(x * 90 + 7, z * 90)))
    surf[i * 4 + 3] = 3
  }
  geo.computeVertexNormals()
  geo.deleteAttribute('uv')
  geo.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true))
  return new THREE.Mesh(geo, material)
}
export function patterns(renderer, small) {
  const tCard = { value: cardTexture() }
  const cam = new THREE.Camera(), max = renderer.capabilities.getMaxAnisotropy(), out = {}, k = small ? 0.5 : 1
  let left = 4
  for (const [name, w, h, body] of [
    ['tWood', 2048, 1024, 'c = vec3(woody(vUv.x * 2.0, vUv.y, 0.0) * 0.5);'],
    ['tPlanks', 2560, 2048, 'c = sqrt(planks(vUv * vec2(3.6, 3.2) + vec2(-1.6, -0.8)));'],
    ['tRug', 4096, 2848, 'c = sqrt(rug(vUv * vec2(2.30, 1.60) + vec2(-0.90, -0.65)));'],
    ['tPlaster', 1024, 1024, 'vec2 p = vUv * 0.7; p += (vec2(vnoise(p * 30.0), vnoise(p * 30.0 + 9.0)) - 0.5) * 0.012; float r = vnoise(p * 55.0); c = vec3(0.45 * r + 0.30 * smoothstep(0.35, 0.75, vnoise(p * vec2(120.0, 95.0))) + 0.25 * vnoise(p * 310.0));'],
  ]) {
    const to = new THREE.WebGLRenderTarget(w * k, h * k, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
    to.texture.anisotropy = Math.min(8, max)
    if (name === 'tWood' || name === 'tPlaster') to.texture.wrapS = to.texture.wrapT = THREE.MirroredRepeatWrapping
    const mat = new THREE.ShaderMaterial({ uniforms: { tCard }, depthTest: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vUv; ${ART} void main(){ vec3 c; ${body} gl_FragColor = vec4(c, 1.0); }` })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    quad.frustumCulled = false
    soon(renderer, quad, { alone: true, then() { renderer.setRenderTarget(to); renderer.render(quad, cam); renderer.setRenderTarget(null); mat.dispose(); quad.geometry.dispose(); if (!--left) tCard.value.dispose() } })
    out[name] = { value: to.texture }
  }
  return out
}

// The light that lower.webp holds, falling on something of colour c. The bear's hairs use it as well.
export const LOWLIGHT = /* glsl */ `
  uniform sampler2D tLower;
  vec3 lowLight(vec3 c, vec2 ua, vec3 p, vec3 n, float lamp){
    vec2 at = clamp(vec2(ua.x, ua.y / ${LOWER_TOP.toFixed(2)}), vec2(0.001), vec2(0.999, 0.996));
    float open = texture2D(tLower, vec2(at.x, at.y / 3.0)).r, win = texture2D(tLower, vec2(at.x, (at.y + 1.0) / 3.0)).r, bulb = texture2D(tLower, vec2(at.x, (at.y + 2.0) / 3.0)).r;
    bulb = pow(bulb, 2.5) * 16.0 * lamp;
    win *= win * 0.16;                                                                                                                         // stored as a square root
    vec2 sun = uDay > 0.01 && uGap.y - uGap.x > 0.01 ? sunlit(p, n) : vec2(0.0); float dusk = (1.0 - uSky) * (1.0 - uNight), front = 0.62 + 0.38 * max(n.y, 0.0) + 0.16 * max(n.z, 0.0);
    vec3 day = c * (mix(vec3(0.92, 0.97, 1.05), vec3(1.0, 0.78, 0.55), 0.75 * uShade) * win * 13.0 * (1.0 - 0.35 * uShade) + vec3(1.0, 0.885, 0.74) * open * front * (0.78 + 0.14 * uNoon) + LAMPCOLOR * bulb * 0.35);
    day = (1.0 - exp(-day * 1.5)) * 0.95 + c * vec3(1.0, 0.86, 0.62) * sun.y * (1.0 - uNight);
    vec3 eve = c * (AMBIENT * open * open * front * mix(0.62, 1.0, lamp) + LAMPCOLOR * bulb + vec3(0.62, 0.27, 0.10) * win * 6.0 * dusk * (1.0 - 0.6 * uShade) + vec3(0.05, 0.08, 0.15) * win * 6.0 * uNight * (1.0 - uShade));
    return mix(eve, day, uDay) + flashOn(c, p, n);
  }`

export const LOWER = /* glsl */ `
  uniform float uHasLower; varying vec4 vSurf;
  ${LAMPLIGHT}
  ${LOWLIGHT}
  uniform sampler2D tWood, tPlanks, tRug, tPlaster, tRefl; uniform mat4 uReflVP; uniform float uRefl; uniform vec3 uCa;
  // Plaster: the light slides along the wall, so each unevenness is brighter on the side towards it.
  float plaster(vec3 p, vec3 n){
    if (floor(vSurf.a * 255.0 + 0.5) != 2.0 || p.y < 0.08 || abs(n.y) > 0.3) return 1.0;
    vec3 to = mix(vec3(uWin.y, 1.7, uWinZ), LAMP_AT, uLampOn * (1.0 - 0.6 * uDay)) - p; vec2 q = abs(n.z) > 0.7 ? p.xy : p.zy, d = normalize((abs(n.z) > 0.7 ? to.xy : to.zy) + 1e-4) * 0.0016;
    return 1.0 + 0.30 * (texture2D(tPlaster, (q - d) / 0.45).r - texture2D(tPlaster, (q + d) / 0.45).r);
  }
  // The desk is lacquered: it mirrors what stands on it, more the flatter one looks along it.
  vec3 mirrored(vec3 c, vec3 p, float grainy){
    float on = uRefl * (1.0 - smoothstep(0.03, 0.30, distance(cameraPosition, uCa))); if (on < 0.01) return c;
    vec4 r = uReflVP * vec4(p, 1.0); vec2 uv = r.xy / r.w + vec2(grainy * 0.002, grainy * 0.006); float f = 0.07 + 0.93 * pow(1.0 - clamp(normalize(cameraPosition - p).y, 0.0, 1.0), 4.0);
    vec3 m = textureLod(tRefl, uv, 0.8).rgb * 0.7 + textureLod(tRefl, uv, 3.0).rgb * 0.3;
    return mix(c, min(m, 1.5), clamp(f * on * (0.95 - 0.8 * grainy), 0.0, 1.0));
  }
  float line(float d, float w){ float a = max(fwidth(d), 1e-5); return 1.0 - smoothstep(w - a, w + a, abs(d)); }
  float woody(float g, float q, float seed){ return texture2D(tWood, vec2(g / 2.0 + seed * 0.37, q + seed * 0.213)).r * 2.0; }   // g runs along the grain, q across it
  // Some things keep their picture but wear another colour: its brightness stays, seen in the same warm light.
  vec3 repaint(vec3 pic){
    float kind = floor(vSurf.a * 255.0 + 0.5); if (kind < 9.5 || kind > 14.5) return pic;
    const vec3 WARM = vec3(1.0, 0.46, 0.13);
    return vSurf.rgb * vSurf.rgb * WARM * dot(pic, LUMA) / 0.266;
  }
  // the colour here, and in a how much of it to use in place of the picture
  vec4 lower(vec2 ua, vec3 p, vec3 n, float lamp){
    float kind = floor(vSurf.a * 255.0 + 0.5); if (kind < 0.5 || (kind > 9.5 && kind < 14.5) || uHasLower < 0.5 || abs(ua.x - 0.5) > 0.66 || ua.y < -0.06 || ua.y > ${LOWER_TOP.toFixed(2)}) return vec4(0.0);
    vec3 c = vSurf.rgb * vSurf.rgb; float w = 1.0, eveW = 1.0;
    if (kind < 1.5) {}
    else if (kind < 2.5) {
      if (p.y < 0.03 && n.y > 0.5) { c = texture2D(tPlanks, (p.xz - vec2(-1.6, -0.8)) / vec2(3.6, 3.2)).rgb; c *= c; }
      else { if (p.y > 0.98) return vec4(0.0); float far = smoothstep(0.60, 0.95, p.x); w = 1.0 - smoothstep(mix(0.70, 0.86, far), mix(0.80, 0.97, far), p.y); c *= 0.96 + 0.08 * vnoise(p.xy * 9.0 + p.z * 5.0); if (p.y < 0.075) c = vec3(0.42, 0.27, 0.16) * (1.0 - 0.6 * line(p.y - 0.072, 0.002)); }
    }
    else if (kind < 3.5) {
      c = texture2D(tRug, (p.xz - vec2(-0.90, -0.65)) / vec2(2.30, 1.60)).rgb; c *= c * (n.y > 0.5 ? 1.0 : 0.6);
      vec2 e = abs(p.xz - vec2(0.25, 0.15)) - vec2(1.15, 0.80) + 0.15; float out2 = length(max(e, 0.0)) - 0.15, a = max(fwidth(out2), 1e-5);   // its corners are round: beyond them lies the floor
      vec3 f = texture2D(tPlanks, (p.xz - vec2(-1.6, -0.8)) / vec2(3.6, 3.2)).rgb; c = mix(c, f * f * (0.55 + 0.45 * smoothstep(0.0, 0.03, out2)), smoothstep(-a, a, out2));
    }
    else if (kind < 4.5) {
      c *= n.y > 0.5 ? woody(p.x, p.z * 0.9, 3.0) : woody(p.x, p.y + p.z * 0.7, p.y > 0.7195 ? 2.0 : 5.0);
    }
    else if (kind < 5.5) { c *= abs(n.x) > 0.5 ? woody(p.y, p.z, 3.0) : woody(p.x, p.y + p.z, 7.0); }
    else if (kind < 6.5) c *= 0.86 + 0.14 * woody(p.y * 0.4, (p.x + p.z) * 0.5, 1.0);   // cardboard: faint upright ribs
    vec3 own = vec3(0.0);
    if (kind > 14.5) {                                                                                                                     // the lamp's shade, and its bulb
      vec3 to = LAMP_AT - p; float in2 = dot(to, to), face = dot(n, to) / sqrt(in2);
      if (kind > 15.5) own = mix(vec3(0.05), vec3(2.6, 1.9, 1.05), lamp);
      else own = mix(c * 1.5, vec3(1.35, 1.0, 0.58), 0.62) * lamp * (face > 0.0 ? smoothstep(0.0, 0.5, face) * 0.030 / (in2 + 0.012) : 0.05);
    }
    if (kind > 2.5 && kind < 3.5 && n.y > 0.3) c *= max(1.0 + 1.2 * (dot(n, vec3(0.44, 0.78, 0.44)) - 0.78), 0.35);   // each tuft has a light side
    vec3 done = lowLight(c, ua, p, n, lamp) + own;
    if (kind > 3.5 && kind < 4.5 && n.y > 0.9 && p.y > 0.755) done = mirrored(done, p, woody(p.x, p.z * 0.9, 3.0) - 1.0);
    return vec4(done, w * mix(eveW, 1.0, uDay));
  }`
