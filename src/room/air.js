// What the air and the corners do to the light. From the depth of the finished picture this works out, at half size:
// how closed in each spot is (ambient occlusion), and how much light the dust in between catches (volumetric light) from
// the lamp and from the sun, with whatever stands in the way casting its shadow through the air.
import * as THREE from 'three'
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { light, RELIGHT, LAMPLIGHT } from './light'

const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const DEPTH = /* glsl */ `
  uniform sampler2D tDepth; uniform mat4 uUnproject; uniform vec2 uNearFar; varying vec2 vUv;
  float deep(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).r; return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }`

export class Air extends Pass {
  constructor(camera) {
    super()
    this.camera = camera
    const shared = { tDepth: { value: null }, uUnproject: { value: new THREE.Matrix4() }, uNearFar: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uOff: { value: new THREE.Vector2() } }
    this.shared = shared
    this.sum = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
    this.soft = this.sum.clone()
    this.work = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { ...light, ...shared, uEye: { value: camera.position }, uBeam: { value: 0 } }, vertexShader,
      fragmentShader: `
        ${DEPTH}
        ${RELIGHT}
        ${LAMPLIGHT}
        uniform vec2 uTan, uOff; uniform vec3 uEye; uniform float uBeam;
        // the middle of the pixel the depth is read from: half a pixel off is enough to draw stripes on a wall seen from the side
        vec3 seat(vec2 uv){ vec2 size = vec2(textureSize(tDepth, 0)); uv = (floor(uv * size) + 0.5) / size; float z = deep(uv); return vec3((uv * 2.0 - 1.0 + uOff) * uTan * z, -z); }
        void main(){
          ivec2 cell = ivec2(gl_FragCoord.xy) & 3; int m = cell.x ^ cell.y; float jit = (float(((m & 1) << 3) | ((cell.y & 1) << 2) | (m & 2) | (cell.y >> 1)) + 0.5) / 16.0;   // evened out again by the 4 x 4 blur
          vec2 px = 1.0 / vec2(textureSize(tDepth, 0)), here = vUv + px * 0.25; vec3 p = seat(here);
          vec3 r = seat(here + vec2(px.x, 0.0)) - p, l = p - seat(here - vec2(px.x, 0.0)), u = seat(here + vec2(0.0, px.y)) - p, d = p - seat(here - vec2(0.0, px.y));
          vec3 n = cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d); n /= max(length(n), 1e-9);
          float shut = 0.0, reach = 0.085; vec2 ring = reach / (-p.z * uTan) * 0.5;
          for (int i = 0; i < 12; i++){
            float a = float(i) * 2.399963 + jit * 6.28318, k = sqrt((float(i) + jit) / 12.0); vec3 v = seat(clamp(vUv + vec2(cos(a), sin(a)) * ring * k, 0.001, 0.999)) - p; float vv = dot(v, v);
            shut += max(dot(v, n) - 0.0025 + p.z * 0.0006, 0.0) / (vv + 0.0004) * smoothstep(reach * reach * 2.2, 0.0, vv);
          }
          float ao = 1.0 / (1.0 + shut * reach * 0.36);

          vec4 far = uUnproject * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize(far.xyz / far.w - uEye), sum = vec3(0.0); float end = -p.z * length(vec3((vUv * 2.0 - 1.0 + uOff) * uTan, 1.0));
          if (abs(uEye.z + dir.z * end - uWinZ + 0.05) < 0.004) ao = 1.0;   // the view in the window is far away: the bars throw no shade on it
          // the lamp: only the stretch of the line of sight that passes near it
          vec3 to = LAMP_AT - uEye; float near = dot(to, dir), gap = 0.72 * 0.72 - dot(to, to) + near * near;
          if (gap > 0.0 && uLampOn > 0.01){
            float a = max(near - sqrt(gap), 0.0), b = min(near + sqrt(gap), end), h = (b - a) / 10.0;
            if (h > 0.0) for (int i = 0; i < 10; i++){
              vec3 q = uEye + dir * (a + (float(i) + jit) * h), k = q - LAMP_AT; float dd = dot(k, k); k /= sqrt(dd + 1e-6);
              sum += LAMPCOLOR * smoothstep(0.40, 0.80, dot(k, LAMP_DIR)) / (dd + 0.02) * smoothstep(0.52, 0.0, dd) * h * lampSeen(q) * uLampOn * mix(0.30, 0.13, uDay);
            }
          }
          // the sun, where the curtains let it in
          if (uBeam > 0.002 && uGap.y - uGap.x > 0.01){
            float h = min(end, 3.4) / 16.0; vec3 beam = vec3(0.0);
            for (int i = 0; i < 16; i++){
              vec3 q = uEye + dir * ((float(i) + jit) * h); float t = (q.z - uWinZ) / uSunDir.z; if (t < 0.0) continue;
              vec2 w = (q - uSunDir * t).xy, e = smoothstep(vec2(uGap.x, uWin.z), vec2(uGap.x, uWin.z) + 0.03, w) * (1.0 - smoothstep(vec2(uGap.y, uWin.w) - 0.03, vec2(uGap.y, uWin.w), w));
              if (e.x * e.y <= 0.0) continue;
              vec3 s = (uVPs * vec4(q, 1.0)).xyz * 0.5 + 0.5; beam += e.x * e.y * step(s.z - 0.0012, textureLod(tSun, s.xy, 0.0).r) * leaves(q) * exp(-t * 0.55) * (0.75 + 0.5 * vnoise(q.xy * 5.0 + uClock * 0.05));
            }
            sum += beam * h * uBeam * mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.93, 0.80), uSky);
          }
          gl_FragColor = vec4(max(sum, 0.0), clamp(ao, 0.0, 1.0));
        }`,
    }))
    this.blur = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { ...shared, tSum: { value: this.sum.texture } }, vertexShader,
      fragmentShader: `
        ${DEPTH}
        uniform sampler2D tSum;
        void main(){
          ivec2 at = ivec2(gl_FragCoord.xy), size = textureSize(tSum, 0); float z = deep(vUv), n = 0.0; vec4 c = vec4(0.0);
          for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++){
            ivec2 q = clamp(at + ivec2(x, y), ivec2(0), size - 1); float w = max(1e-3, 1.0 - abs(deep((vec2(q) + 0.5) / vec2(size)) - z) * 110.0 / z); c += texelFetch(tSum, q, 0) * w; n += w;
          }
          gl_FragColor = c / n;
        }`,
    }))
    this.add = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { ...shared, tDiffuse: { value: null }, tSoft: { value: this.soft.texture } }, vertexShader,
      fragmentShader: `
        ${DEPTH}
        uniform sampler2D tDiffuse, tSoft;
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 size = vec2(textureSize(tSoft, 0)), f = vUv * size - 0.5, b = floor(f); f -= b; float z = deep(vUv), n = 0.0; vec4 s = vec4(0.0);
          for (int i = 0; i < 4; i++){ // of the four nearest half-size spots, count those on the same surface
            vec2 o = vec2(i & 1, i >> 1), uv = (b + o + 0.5) / size, m = mix(1.0 - f, f, o); float w = m.x * m.y * max(1e-3, 1.0 - abs(deep(uv) - z) * 130.0 / z) + 1e-5; s += textureLod(tSoft, uv, 0.0) * w; n += w;
          }
          s /= n; float bright = smoothstep(0.55, 1.1, max(c.r, max(c.g, c.b)));   // what gives off light itself does not darken in a corner
          gl_FragColor = vec4(c * mix(pow(vec3(s.a), vec3(0.88, 1.0, 1.12)), vec3(1.0), bright) + s.rgb * (1.0 - 0.95 * smoothstep(0.25, 0.65, max(c.r, max(c.g, c.b)))), 1.0);
        }`,
    }))
  }
  setSize(w, h) {
    this.sum.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    this.soft.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
  }
  render(renderer, writeBuffer, readBuffer) {
    const { camera, shared } = this, y = 1 / camera.projectionMatrix.elements[5]
    shared.tDepth.value = readBuffer.depthTexture
    shared.uNearFar.value.set(camera.near, camera.far)
    shared.uTan.value.set(1 / camera.projectionMatrix.elements[0], y)
    shared.uOff.value.set(camera.projectionMatrix.elements[8], camera.projectionMatrix.elements[9])   // looking closer crops the view, off its middle
    shared.uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    for (const [quad, to] of [[this.work, this.sum], [this.blur, this.soft]]) { renderer.setRenderTarget(to); quad.render(renderer) }
    this.add.material.uniforms.tDiffuse.value = readBuffer.texture
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer)
    this.add.render(renderer)
  }
}
