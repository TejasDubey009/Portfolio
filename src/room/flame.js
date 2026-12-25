// The lighter's flame. Drawn per pixel: hot gas rising through noise, with the parts a real flame has. A blue skirt where
// the fuel burns clean, a dim hollow round the wick, a yellow-white body, and an orange edge that thins to nothing.
import * as THREE from 'three'

// Smooth random movement between -1 and 1 that never repeats.
const rnd = (n, s) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v) }
export function wander(t, seed) {
  const i = Math.floor(t), f = t - i, u = f * f * f * (f * (f * 6 - 15) + 10)
  return (rnd(i, seed) * (1 - u) + rnd(i + 1, seed) * u) * 2 - 1
}

export function createFlame() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOn: { value: 0 }, uShape: { value: new THREE.Vector2(1, 0) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `
      uniform float uT, uOn; uniform vec2 uShape; varying vec2 vUv;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        // x and y in flame widths, y from the wick up
        vec2 q = vec2((vUv.x - 0.5) * 0.1, vUv.y * 0.13) / 0.0098;
        float H = 5.1 * uShape.x * (0.25 + 0.75 * uOn), y = q.y / H, up = clamp(y, 0.0, 1.4);
        // the gas speeds up as it rises, so the ripples stretch and race towards the tip
        float a = n(vec2(q.x * 0.35 + 3.0, q.y * 0.55 - uT * 5.3)) - 0.5, b = n(vec2(q.x * 0.9 + 9.0, q.y * 1.15 - uT * 9.1)) - 0.5, e = n(vec2(q.x * 2.1, q.y * 2.0 - uT * 14.0)) - 0.5;
        float x = q.x - uShape.y * 1.15 * up * up - a * 1.55 * pow(up, 1.25) - b * 0.75 * pow(up, 1.6) - e * 0.22 * up * up;
        y += (b * 0.16 + e * 0.05) * up;
        float w = 1.12 * pow(clamp(y * 1.9 + 0.16, 0.0, 1.0), 0.62) * pow(clamp(1.0 - y, 0.0, 1.0), 0.68) * (1.0 - 0.18 * up);
        float d = w > 0.001 ? 1.0 - abs(x) / w : -1.0;                       // 0 at the edge, 1 on the axis
        float soft = mix(0.30, 0.75, smoothstep(0.3, 1.0, y));              // the edge blurs towards the tip
        float body = smoothstep(0.0, soft, d) * smoothstep(1.02, 0.80, y);
        float hot = smoothstep(0.18, 0.95, d) * smoothstep(0.10, 0.34, y) * smoothstep(1.0, 0.45, y);
        float hollow = exp(-(x * x) / 0.20 - (y - 0.10) * (y - 0.10) / 0.0085);
        float glow = smoothstep(0.03, 0.30, y) * (1.0 - 0.62 * hollow);
        vec3 col = mix(vec3(1.0, 0.20, 0.018), vec3(1.0, 0.47, 0.085), smoothstep(0.02, 0.45, d));
        col = mix(col, vec3(1.0, 0.74, 0.32), hot);
        vec3 lightOut = col * body * glow * (0.55 + 1.55 * hot);
        // blue skirt: brightest on its outer rim, gone a quarter of the way up
        float skirt = smoothstep(0.0, 0.22, d) * (1.0 - 0.72 * smoothstep(0.22, 0.9, d)) * smoothstep(-0.01, 0.03, y) * (1.0 - smoothstep(0.05, 0.27, y));
        lightOut += vec3(0.045, 0.16, 0.85) * skirt * 0.62;
        // a faint bloom of lit air round it
        lightOut += vec3(1.0, 0.36, 0.08) * 0.055 * exp(-dot(vec2(q.x * 0.55, (q.y - H * 0.45) * 0.34), vec2(q.x * 0.55, (q.y - H * 0.45) * 0.34)));
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(1.0, 0.88, vUv.y);
        gl_FragColor = vec4(lightOut * uOn * edge, clamp(body * glow * 0.62, 0.0, 1.0) * uOn * edge);
      }`,
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // a flame adds light and hides a little of what is behind it
  })
}

// The shower from the flint as the wheel is struck.
export function createSparks() {
  const N = 22, pos = new Float32Array(N * 3), life = new Float32Array(N), vel = Array.from({ length: N }, () => new THREE.Vector3())
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('life', new THREE.BufferAttribute(life, 1))
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    vertexShader: `attribute float life; varying float vL; void main(){ vL = life; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = projectionMatrix[1][1] * (0.6 + 1.6 * life) * 1.3 / -mv.z * 1.6; }`,
    fragmentShader: `varying float vL; void main(){ if (vL <= 0.0) discard; float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5)) * vL; gl_FragColor = vec4(mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.9, 0.6), vL) * a * 2.2, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }))
  points.frustumCulled = false
  points.renderOrder = 9
  points.visible = false
  return {
    points,
    strike() {
      points.visible = true
      for (let i = 0; i < N; i++) {
        pos.set([-0.012, 0.0575, 0.003], i * 3)
        vel[i].set(0.08 + Math.random() * 0.3, 0.05 + Math.random() * 0.34, (Math.random() - 0.3) * 0.22)
        life[i] = 0.55 + Math.random() * 0.45
      }
    },
    update(dt) {
      if (!points.visible) return
      let any = false
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue
        any = true
        life[i] = Math.max(0, life[i] - dt * 2.9)
        vel[i].y -= dt * 1.5
        vel[i].multiplyScalar(1 - dt * 2)
        pos[i * 3] += vel[i].x * dt
        pos[i * 3 + 1] += vel[i].y * dt
        pos[i * 3 + 2] += vel[i].z * dt
      }
      points.visible = any
      geo.attributes.position.needsUpdate = geo.attributes.life.needsUpdate = true
    },
  }
}
