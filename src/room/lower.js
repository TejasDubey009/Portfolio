// Everything below the desk top. In the render this part is nearly black, and brightening black only brings up noise. So the
// floor, rug, desk front, bookshelf and the rest are drawn here from their own materials, at any size, and lit by a picture
// of light that was worked out once from the room's real shapes (lower.webp): its upper half holds the light from the
// window, its lower half how open each spot is to the room, with the contact shadows.
import * as THREE from 'three'
import { SURFACES } from './surfaces'

export const LOWER_TOP = 0.6 // the picture covers this much of the chair's view, from the bottom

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
  // the rug: a deep red field with a lattice and gold medallions, inside a dark border with gold bands
  vec3 rug(vec2 q){
    const vec3 WINE = vec3(0.215, 0.022, 0.026), RED = vec3(0.420, 0.062, 0.040), GOLD = vec3(0.600, 0.340, 0.095), INK = vec3(0.034, 0.030, 0.062), CREAM = vec3(0.66, 0.50, 0.30);
    vec2 lo = vec2(-0.90, -0.65), hi = vec2(1.40, 0.95), d2 = min(q - lo, hi - q); float d = min(d2.x, d2.y), a = max(max(fwidth(q.x), fwidth(q.y)), 1e-5);
    vec2 tuft = q / 0.0052, wob = (vec2(vnoise(tuft * 1.3), vnoise(tuft * 1.3 + 31.0)) - 0.5) * 0.0045 * hush(a / 0.0045);   // yarn never runs quite straight
    vec2 s = q + wob; d += wob.x;
    #define IN(x, w) (1.0 - smoothstep((w) - a, (w) + a, (x)))
    vec3 c = WINE;
    vec2 g = vec2(s.x + s.y, s.x - s.y + 0.09) / 0.46, f = abs(fract(g + 0.5) - 0.5) * 0.46, k = fract(g) - 0.5;          // the lattice runs on the diagonal
    float lat = min(f.x, f.y); c = mix(c, RED, IN(lat, 0.021)); c = mix(c, GOLD, IN(abs(lat - 0.021), 0.0032));
    vec2 m = (fract(g + 0.5) - 0.5) * 0.46; m = vec2(m.x + m.y, m.x - m.y) * 0.7071; float r = length(m), an = atan(m.y, m.x);   // a medallion on every crossing
    c = mix(c, INK, IN(r, 0.070 + 0.006 * cos(an * 8.0))); c = mix(c, GOLD, IN(r, 0.060 + 0.008 * cos(an * 8.0))); c = mix(c, RED, IN(r, 0.037)); c = mix(c, CREAM, IN(r, 0.017 + 0.006 * cos(an * 8.0)));
    vec2 z = k * 0.46; z = vec2(z.x + z.y, z.x - z.y) * 0.7071; float rz = length(z), az = atan(z.y, z.x);                       // a small flower in every diamond
    c = mix(c, GOLD, IN(rz, 0.030 + 0.016 * cos(az * 4.0))); c = mix(c, INK, IN(rz, 0.010));
    float bd = step(d, 0.175); c = mix(c, INK, IN(d, 0.175)); c = mix(c, GOLD, IN(abs(d - 0.168), 0.007));
    float along = d2.x < d2.y ? s.y : s.x; vec2 b = vec2((fract(along / 0.115) - 0.5) * 0.115, d - 0.100); float dia = abs(b.x) * 0.8 + abs(b.y);
    c = mix(c, RED, IN(dia, 0.040) * bd); c = mix(c, GOLD, IN(abs(dia - 0.040), 0.0038) * bd); c = mix(c, CREAM, IN(dia, 0.012) * bd);
    c = mix(c, GOLD, IN(abs(d - 0.034), 0.0075)); c = mix(c, WINE, IN(d, 0.020));
    float near = hush(a / 0.0052 * 0.9), t = vnoise(tuft * 1.6) * 0.6 + vnoise(tuft * vec2(0.7, 2.4) + 9.0) * 0.4;
    float ribs = 0.5 + 0.5 * sin(q.y * 6.28318 / 0.0105);
    c *= 1.0 + near * ((t - 0.5) * 0.70) + (ribs - 0.5) * 0.14 * hush(a / 0.0105 * 1.4);
    return c * (0.90 + 0.20 * vnoise(q * 7.0));                                                           // brushed this way and that
  }
`
export function patterns(renderer, small) {
  const scene = new THREE.Scene(), cam = new THREE.Camera(), max = renderer.capabilities.getMaxAnisotropy(), out = {}, k = small ? 0.5 : 1
  for (const [name, w, h, body] of [
    ['tWood', 2048, 1024, 'c = vec3(woody(vUv.x * 2.0, vUv.y, 0.0) * 0.5);'],
    ['tPlanks', 2560, 2048, 'c = sqrt(planks(vUv * vec2(3.6, 3.2) + vec2(-1.6, -0.8)));'],
    ['tRug', 4096, 2848, 'c = sqrt(rug(vUv * vec2(2.30, 1.60) + vec2(-0.90, -0.65)));'],
  ]) {
    const to = new THREE.WebGLRenderTarget(w * k, h * k, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
    to.texture.anisotropy = Math.min(8, max)
    if (name === 'tWood') to.texture.wrapS = to.texture.wrapT = THREE.MirroredRepeatWrapping
    const mat = new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vUv; ${ART} void main(){ vec3 c; ${body} gl_FragColor = vec4(c, 1.0); }` })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    quad.frustumCulled = false
    scene.add(quad)
    renderer.setRenderTarget(to)
    renderer.render(scene, cam)
    scene.remove(quad)
    mat.dispose()
    quad.geometry.dispose()
    out[name] = { value: to.texture }
  }
  renderer.setRenderTarget(null)
  return out
}

export const LOWER = /* glsl */ `
  uniform sampler2D tLower; uniform float uHasLower; varying vec4 vSurf;
  uniform sampler2D tWood, tPlanks, tRug;
  float line(float d, float w){ float a = max(fwidth(d), 1e-5); return 1.0 - smoothstep(w - a, w + a, abs(d)); }
  float woody(float g, float q, float seed){ return texture2D(tWood, vec2(g / 2.0 + seed * 0.37, q + seed * 0.213)).r * 2.0; }   // g runs along the grain, q across it
  // the colour here, and in a how much of it to use in place of the picture
  vec4 lower(vec2 ua, float ina, vec3 p, vec3 n, float lamp){
    float kind = floor(vSurf.a * 255.0 + 0.5); if (kind < 0.5 || uHasLower < 0.5 || ina < 0.01 || ua.y > ${LOWER_TOP.toFixed(2)}) return vec4(0.0);
    vec3 c = vSurf.rgb * vSurf.rgb; float w = 1.0, eveW = 1.0;
    if (kind < 1.5) {}
    else if (kind < 2.5) {
      if (p.y < 0.03 && n.y > 0.5) { c = texture2D(tPlanks, (p.xz - vec2(-1.6, -0.8)) / vec2(3.6, 3.2)).rgb; c *= c; }
      else { if (p.y > 0.98) return vec4(0.0); w = 1.0 - smoothstep(0.52, 0.94, p.y); c *= 0.96 + 0.08 * vnoise(p.xy * 9.0 + p.z * 5.0); if (p.y < 0.075) c = vec3(0.42, 0.27, 0.16) * (1.0 - 0.6 * line(p.y - 0.072, 0.002)); }
    }
    else if (kind < 3.5) { c = texture2D(tRug, (p.xz - vec2(-0.90, -0.65)) / vec2(2.30, 1.60)).rgb; c *= c * (n.y > 0.5 ? 1.0 : 0.6); }
    else if (kind < 4.5) {
      if (n.y > 0.5 && p.y > 0.75) return vec4(0.0);                                                                                          // the top is lit well enough in the picture
      bool leg = p.y < 0.7195 && (p.x < -0.5995 || p.x > 0.8995); c *= leg ? woody(p.y, p.x + p.z, floor(p.x)) : woody(p.x, p.y + p.z * 0.7, p.y > 0.7195 ? 2.0 : 5.0);
    }
    else if (kind < 5.5) { c *= abs(n.x) > 0.5 ? woody(p.y, p.z, 3.0) : woody(p.x, p.y + p.z, 7.0); eveW = p.y > 0.925 ? 0.0 : 0.35; }
    else if (kind < 6.5) c *= 0.86 + 0.14 * woody(p.y * 0.4, (p.x + p.z) * 0.5, 1.0);   // cardboard: faint upright ribs
    else if (kind < 8.5) eveW = 0.35;
    else { c *= abs(n.y) > 0.6 ? woody(p.x * 0.94 + p.z * 0.34, p.z * 0.94 - p.x * 0.34, 4.0) : woody(p.y, p.x + p.z, 6.0); eveW = 0.0; }
    vec2 at = clamp(vec2(ua.x, ua.y / ${LOWER_TOP.toFixed(2)}), vec2(0.001), vec2(0.999, 0.996));
    float win = texture2D(tLower, vec2(at.x, 0.5 + at.y * 0.5)).r, open = texture2D(tLower, vec2(at.x, at.y * 0.5)).r;
    win *= win * 0.16;                                                                                                                         // stored as a square root
    vec2 sun = uDay > 0.01 && uGap.y - uGap.x > 0.01 ? sunlit(p, n) : vec2(0.0); float dusk = (1.0 - uSky) * (1.0 - uNight), front = 0.62 + 0.38 * max(n.y, 0.0) + 0.16 * max(n.z, 0.0);
    vec3 day = c * (mix(vec3(0.92, 0.97, 1.05), vec3(1.0, 0.78, 0.55), 0.75 * uShade) * win * 13.0 * (1.0 - 0.35 * uShade) + vec3(1.0, 0.885, 0.74) * open * front * (0.78 + 0.14 * uNoon));
    day = (1.0 - exp(-day * 1.5)) * 0.95 + c * vec3(1.0, 0.86, 0.62) * sun.y * (1.0 - uNight);
    vec3 eve = c * (vec3(0.300, 0.150, 0.066) * open * open * front * mix(0.62, 1.0, lamp) + vec3(0.62, 0.27, 0.10) * win * 6.0 * dusk * (1.0 - 0.6 * uShade) + vec3(0.05, 0.08, 0.15) * win * 6.0 * uNight * (1.0 - uShade));
    return vec4(mix(eve, day, uDay) + sparks(c, p, n), w * ina * mix(eveW, 1.0, uDay));
  }`
