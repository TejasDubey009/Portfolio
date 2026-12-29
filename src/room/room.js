// The hero: a 3D room you can click around in. The look is a Blender render projected back onto the real geometry
// from two viewpoints (the chair and a close-up of the monitor); light.js adds daylight, props.js the extra objects and
// wall.js the prints. Clicking the computer pushes in until the portfolio itself (/screen/) sits on the glass.
// Room, renders and projection technique from https://github.com/lefotugrapher/kayzee-xp (no licence: ask before publishing).
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { play } from '../components/sound';
import { light, RELIGHT, sunDepth, lampDepth, prepareDepths, flat } from './light';
import { soon, sample, pass, drawnInto, atLast, allReady } from './prepare';
import { createProps } from './props';
import { createWall, PICTURES } from './wall';
import { fonts } from './fonts';
import { createCurtain } from './curtain';
import { createRadio } from './radio';
import { createTime, skyAt, sunAt, HOURS } from './clock';
import { createFairy } from './fairy';
import { createPapers } from './papers';
import { createFur, furMaterial } from './fur';
import { LOWER, markSurfaces, patterns, pile } from './lower';
import { createTrees } from './trees';
import { Air } from './air';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createBoombox, rendered } from './models';
import { createScreen, lit } from './desk';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import './room.css';

const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');
// The time a frame takes follows the number of pixels. 2.9 million (2160 x 1350) is what an ordinary laptop can draw 60 times a second;
// at the full size of a Retina screen the same laptop manages 30.
// How much each computer is asked to do: detail (2 everything, 1 without the light in the air and the corners, 0 the plain
// room) and sharpness. One that cannot keep up goes down a step, and stays there for this visit.
const STEPS = [[2, 1], [2, 0.85], [1, 1], [1, 0.85], [1, 0.7], [0, 0.7], [0, 0.6]], LAST = STEPS.length - 1;
const kept = (k, v) => { try { if (v !== undefined) sessionStorage.setItem('room.' + k, v); return +sessionStorage.getItem('room.' + k) || 0; } catch { return 0; } };
const COARSE = matchMedia('(pointer: coarse)').matches;   // a finger rather than a mouse: phones and tablets
const PHONE = COARSE && Math.min(screen.width, screen.height) < 620;
function firstStep() {   // graphics built into the processor start lower: better a plainer room than a stutter
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return LAST;
  const name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) + ''; gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|basic render|software/i.test(name)) return LAST;
  if (COARSE) return 2;
  return /intel|uhd|iris|mali|adreno|powervr|videocore|vega|radeon(\(tm\))? graphics/i.test(name) ? 3 : 0;
}
let step = Math.min(LAST, Math.max(kept('step'), firstStep())), detail = STEPS[step][0];
const pickDpr = () => STEPS[step][1] * (SHOT ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 2, Math.max(0.75, Math.sqrt(2.92e6 / (innerWidth * innerHeight)))));
// No 3D here, it has given up three times on this visit, or a file did not arrive: the picture of the room stays, and it opens the portfolio.
function pictureOnly(why) {
  if (why) console.error('The room could not be loaded.', why);
  document.getElementById('loadbar').classList.add('gone'); document.getElementById('zoom').style.display = 'none'; document.getElementById('objects').hidden = true;
  const still = document.getElementById('poster'); still.style.cursor = 'pointer'; still.onclick = document.getElementById('skip').onclick;
  return new Promise(() => {});   // nothing after an await of this runs
}
if (kept('lost') > 2 || !document.createElement('canvas').getContext('webgl2')) await pictureOnly();
let DPR = pickDpr();
const MAX_FOV = 61;                                   // the seat render covers 72°: what is left over on each side is there to be turned towards
const B = (a) => new THREE.Vector3(a[0], a[2], -a[1]); // Blender (x, y, z-up) -> three (x, y-up, z)
const WIDE_FOV = COARSE ? MAX_FOV : 76.7, TILT = COARSE ? 0 : 2.2;   // with a mouse the view is wider, and what that adds goes to the floor
document.body.classList.toggle('touch', COARSE); document.body.classList.toggle('phone', PHONE);
// phones get the same pictures and films in much lighter files
const V = '?v=' + import.meta.env.VITE_ROOM_V;   // changes with the files, so browsers may keep them for good (vercel.json)
const file = (name) => (PHONE ? '/room/small/' : '/room/') + name + V;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const time = createTime(params.get('time'));
let { day: dayCur, night: nightCur } = skyAt(time.hours()), noonCur = 0;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;           // the renders are already graded in Blender (AgX)
document.body.prepend(renderer.domElement);
// A graphics chip that is asked too much gets reset by the computer, and everything it held is gone: the canvas turns
// black. The picture of the room covers that at once, and the room starts again, asking for less.
let lost = false;
renderer.domElement.addEventListener('webglcontextlost', () => {
  lost = true; kept('lost', kept('lost') + 1); kept('step', Math.min(LAST, Math.max(step + 2, 4)));
  const still = document.getElementById('poster'); still.style.transition = 'none'; still.classList.remove('gone');
  if (!zoomed) setTimeout(() => location.reload(), 600);   // someone reading the portfolio is left in peace until they step back
});
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x140c07);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.02, 60);

// ---------------------------------------------------------------- post: gentle bloom, vignette, grain
// smooth edges where pixels are large; Retina does not need it and it costs a lot there
const smooth = () => (devicePixelRatio < 1.5 && detail ? (detail === 2 ? 4 : 2) : 0);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { type: THREE.HalfFloatType, samples: smooth(), depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }));
composer.setPixelRatio(DPR); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const air = new Air(camera); air.enabled = detail === 2; composer.addPass(air);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.22, 0.7, 0.82);
const sizeBloom = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => sizeBloom(w / 2, h / 2);   // a glow is soft anyway: half size looks the same and is far cheaper
bloom.enabled = detail > 0; composer.addPass(bloom);
composer.addPass(new OutputPass());
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uSun: { value: new THREE.Vector4() }, tRays: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse, tRays; uniform float uTime; uniform vec2 uRes; uniform vec4 uSun; varying vec2 vUv;   // uSun: place on screen, strength, redness
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (uSun.z > 0.004) c += texture2D(tRays, vUv).rgb;
      vec2 q = vUv - 0.5; c *= 1.0 - 0.75 * dot(q, q);
      c += (h(vUv * uRes + fract(uTime) * 91.0) - 0.5) * 0.016;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
// Sun rays, worked out at a quarter of the size (they are soft) from the finished picture and added by the pass above.
// From each spot, walk to the sun and add up how much of its glare is in sight on the way. The window bars, the plant
// and the curtains get in between, which is what splits it into shafts.
const raysTo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
const rays = new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uTime: finish.uniforms.uTime, uRes: finish.uniforms.uRes, uSun: finish.uniforms.uSun },
  vertexShader: finish.material.vertexShader,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; uniform vec4 uSun; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 to = uSun.xy - vUv, asp = vec2(uRes.x / uRes.y, 1.0); float far = length(to * asp), sum = 0.0, jit = h(vUv * uRes);
      for (int i = 0; i < 32; i++){
        vec2 u = vUv + to * (float(i) + jit) / 32.0; if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) continue;
        sum += smoothstep(0.84, 1.0, dot(texture2D(tDiffuse, u).rgb, vec3(0.33))) * (1.0 - smoothstep(0.02, 0.30, length((uSun.xy - u) * asp)));
      }
      gl_FragColor = vec4(mix(vec3(1.0, 0.92, 0.76), vec3(1.0, 0.70, 0.40), uSun.w) * sum / 32.0 * uSun.z * 1.15 * exp(-far * 1.7), 1.0);
    }`,
}));
finish.uniforms.tRays.value = raysTo.texture;
const drawFinish = finish.render.bind(finish);
finish.render = (gl, to, from, ...rest) => {
  if (finish.uniforms.uSun.value.z > 0.004) {
    const w = Math.ceil(from.width / 4), h = Math.ceil(from.height / 4); if (raysTo.width !== w || raysTo.height !== h) raysTo.setSize(w, h);
    rays.material.uniforms.tDiffuse.value = from.texture; gl.setRenderTarget(raysTo); rays.render(gl);
  }
  drawFinish(gl, to, from, ...rest);
};
composer.addPass(finish);

// None of this waits for the room's files, so the graphics chip can start on it while they are on their way.
{
  drawnInto(composer.renderTarget1);
  const out = composer.passes.find((p) => p instanceof OutputPass); out.material.defines = { SRGB_TRANSFER: '' };   // as it sets them itself, at its first frame
  const quads = [out.material, rays.material];
  if (air.enabled) quads.push(air.work.material, air.blur.material, air.add.material);
  if (bloom.enabled) quads.push(bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial);
  for (const m of quads) soon(renderer, pass(m), { alone: true });
  soon(renderer, pass(finish.material), { alone: true, screen: true });
  prepareDepths(renderer);
  for (const m of [lit([1, 1, 1]), lit([1, 1, 1], { alpha: true }), rendered({})]) soon(renderer, sample(m));
}

// ---------------------------------------------------------------- load
const bar = document.querySelector('#loadbar i');
const prog = { meta: 0, glb: 0, a: 0 };
const showP = () => { bar.style.width = Math.round(4 + 172 * (prog.meta * 0.05 + prog.glb * 0.45 + prog.a * 0.5)) + 'px'; };
const texLoader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });   // unpacks them beside the page
function loadTex(url) {
  return texLoader.loadAsync(url).then((image) => {
    const t = new THREE.Texture(image); t.flipY = false; t.needsUpdate = true;
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true;
    return t;
  });
}
const draco = new DRACOLoader().preload();   // fetched beside the room, not after it
const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
const files = Promise.all([
  gltfLoader.loadAsync('/room/room.glb' + V, (e) => { if (e.total) { prog.glb = e.loaded / e.total; showP(); } }).then((g) => { prog.glb = 1; showP(); return g; }),
  loadTex(file('projA.webp')).then((t) => { prog.a = 1; showP(); return t; }),
  loadTex('/room/small/lower.webp' + V).then((t) => { t.colorSpace = THREE.NoColorSpace; return t; }),   // the full one follows
]);
files.catch(() => {});   // it is waited for at the end, where a failure is reported
const meta = await fetch('/room/room.json' + V).then((r) => r.json()).catch(pictureOnly); prog.meta = 1; showP();
// What the first look does without: the light in full detail, and the moon (the curtains start closed).
const extras = () => Promise.all([
  !PHONE && loadTex('/room/lower.webp' + V).then((t) => { const { value } = roomMat.uniforms.tLower; value.dispose(); value.image = t.image; value.needsUpdate = true; kick(); }),
  loadTex('/room/moon.webp' + V).then((t) => { t.colorSpace = THREE.NoColorSpace; light.tMoon.value = t; kick(); }),
]).catch((e) => console.error('Some of the finer pictures could not be loaded.', e));

function projector(c) {
  const cam = new THREE.PerspectiveCamera(c.fov, 1, PN, PF);
  cam.position.copy(B(c.pos)); cam.up.copy(B(c.up)); cam.lookAt(B(c.pos).add(B(c.fwd)));
  cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  return { cam, vp: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) };
}
const PN = 0.1, PF = 14;
const projA = projector(meta.camA);
const roomMat = new THREE.ShaderMaterial({
  defines: { VIEW: 1 },
  uniforms: { ...light, ...patterns(renderer, detail < 2), tRefl: { value: null }, uReflVP: { value: new THREE.Matrix4() }, uRefl: { value: 0 }, tLower: { value: null }, uHasLower: { value: 1 }, tA: { value: null }, tAoff: { value: null }, uVPa: { value: projA.vp }, tDa: { value: null },
              uCa: { value: projA.cam.position.clone() },
              uLamp: light.uLampOn, uHasOff: { value: 0 },
              uB0: { value: 0.004 }, uBs: { value: 1.1 } },
  vertexShader: `
    attribute vec4 surf; varying vec4 vSurf;
    uniform mat4 uVPa; varying vec4 vPa; varying vec3 vW, vN;
    void main(){ vSurf = surf; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vPa = uVPa * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform sampler2D tA, tAoff, tDa; uniform float uLamp, uHasOff, uB0, uBs;
    varying vec4 vPa; varying vec3 vW, vN;
    ${RELIGHT}
    ${LOWER}
    // Surfaces are never perfectly even. This is a fine, colourless unevenness that averages out to nothing and only
    // appears once the view is close enough to show it; without it a magnified picture just looks soft.
    float grain(vec3 p){
      float near = 1.0 - smoothstep(0.00035, 0.0009, length(fwidth(p))); if (near <= 0.0 || abs(p.z - uWinZ + 0.05) < 0.002) return 1.0;
      vec2 q = p.xy * 760.0 + p.z * vec2(410.0, 760.0); return 1.0 + near * ((vnoise(q) - 0.5) * 0.085 + (vnoise(q * 2.7 + 9.1) - 0.5) * 0.06);
    }
    float lin(float d){ return (2.0 * ${PN.toFixed(2)} * ${PF.toFixed(1)}) / (${(PF + PN).toFixed(2)} - (d * 2.0 - 1.0) * ${(PF - PN).toFixed(2)}); }
    // how much depth slack a surface needs: more when the projector sees it at a grazing angle, hardly any when face-on
    // (a small slack keeps thin things like the lamp arm and the lanyard from being painted onto whatever is behind them)
    float slack(vec3 n, vec3 c, float dist, float per){ float k = max(abs(dot(n, normalize(c - vW))), 0.05); return clamp(uB0 + dist * per * uBs * sqrt(1.0 - k * k) / k, uB0, 0.02); }
    float seen(sampler2D dm, vec2 uv, float fd, float b){
      vec2 c = clamp(uv, 0.003, 0.997); const float T = 1.0 / 2048.0;
      // farthest of five neighbouring depth samples: steep or curved surfaces stop striping
      float far = max(max(texture2D(dm, c).r, texture2D(dm, c + vec2(T, 0.0)).r), max(texture2D(dm, c - vec2(T, 0.0)).r, max(texture2D(dm, c + vec2(0.0, T)).r, texture2D(dm, c - vec2(0.0, T)).r)));
      // nearest a little further out: right beside the outline of something in front, the render holds that thing's soft edge, so skip it
      float near = min(min(texture2D(dm, c + vec2(2.0 * T, 0.0)).r, texture2D(dm, c - vec2(2.0 * T, 0.0)).r), min(texture2D(dm, c + vec2(0.0, 2.0 * T)).r, texture2D(dm, c - vec2(0.0, 2.0 * T)).r));
      return step(fd, lin(far) + b) * step(fd, lin(near) + 0.012 + b * 2.0);
    }
    const vec3 WALL = vec3(0.09, 0.028, 0.002);   // the wall in shadow, when there is nothing beside a gap to borrow (halved in fill)
    float inside(vec2 uv, float w){ vec2 e = smoothstep(vec2(0.0), vec2(0.004), uv) * smoothstep(vec2(0.0), vec2(0.004), 1.0 - uv); return e.x * e.y * step(0.0, w); }
    // a spot neither camera could see (it was hidden behind something): borrow the picture from just beside the thing in the way
    vec3 fill(sampler2D tex, sampler2D tex2, float k2, sampler2D dm, vec2 uv, float fd, vec3 fallback){
      vec3 acc = vec3(0.0); float n = 0.0;
      for (int r = 0; r < 6; r++){
        float rad = 0.0025 * pow(1.8, float(r)), wr = 1.0 / (1.0 + float(r) * float(r));
        for (int k = 0; k < 8; k++){
          float a = float(k) * 0.7853982 + float(r) * 0.39;
          vec2 q = uv + vec2(cos(a), sin(a)) * rad;
          if (q.x < 0.002 || q.y < 0.002 || q.x > 0.998 || q.y > 0.998) continue;
          float d = lin(textureLod(dm, q, 0.0).r);   // Lod: inside a branch the automatic detail level goes wrong and draws hairlines
          if (d > fd - 0.02 && d < fd + 0.5){ acc += mix(textureLod(tex2, q, 0.0).rgb, textureLod(tex, q, 0.0).rgb, k2) * wr; n += wr; }
        }
        if (n > 2.5) break;
      }
      return n > 0.0 ? acc / n : fallback * 0.5;
    }
    vec3 pic(sampler2D t, vec2 uv, float haze){ vec3 c = texture2D(t, uv).rgb; return haze > 0.0 ? textureLod(t, uv, haze).rgb : c; }
    void main(){
      vec2 ua = vPa.xy / vPa.w * 0.5 + 0.5;
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      float ina = inside(ua, vPa.w);
      vec2 past = max(max(-ua, ua - 1.0), 0.0), turn = vec2(ua.x < 0.5 ? 0.02 : 0.003, 0.01), um = clamp(ua, 0.0, 1.0) + sign(0.5 - ua) * turn * (1.0 - exp(-past / turn));   // the wide view sees a little past the picture: there its edge carries on, turned back and ever slower
      float haze = ua.x > 0.5 ? 7.0 * smoothstep(0.0, 0.02, past.x) : 0.0;   // on the right that edge is curtain, sill and rail: they melt into one
      vec3 ns = dot(vN, vN) > 0.1 ? normalize(vN) : n; if (dot(ns, n) < 0.0) ns = -ns;   // smooth normal, for light only
      // At rest by the chair the chair render is used untouched (see below), so none of the matching is needed.
      if (vPa.w > 0.0 && distance(cameraPosition, uCa) < 0.04) {
        vec3 c = pic(tA, um, haze);
        if (uHasOff > 0.5 && uLamp < 0.999) c = mix(pic(tAoff, um, haze), c, uLamp);
        c = repaint(c); vec4 low = lower(ua, vW, ns, uLamp);   // where that covers all, the picture need not be worked out
        gl_FragColor = vec4((low.a > 0.996 ? low.rgb : mix(relight(c, vW, ns), low.rgb, low.a)) * grain(vW) * plaster(vW, ns), 1.0);
        return;
      }
      float ia = ina * seen(tDa, ua, vPa.w, slack(n, uCa, vPa.w, ${(2 * Math.tan(meta.camA.fov * Math.PI / 360) / 2048).toFixed(6)}));
      vec2 ca2 = clamp(um, 0.001, 0.999);
      vec3 col = pic(tA, ca2, haze);
      if (uHasOff > 0.5 && uLamp < 0.999) col = mix(pic(tAoff, ca2, haze), col, uLamp);
      if (ia < 0.02 && ina > 0.02) col = fill(tA, tAoff, uHasOff > 0.5 ? uLamp : 1.0, tDa, ua, vPa.w, col);
      col = repaint(col); vec4 low = lower(ua, vW, ns, uLamp);
      gl_FragColor = vec4((low.a > 0.996 ? low.rgb : mix(relight(col, vW, ns), low.rgb, low.a)) * grain(vW) * plaster(vW, ns), 1.0);
    }`,
  side: THREE.DoubleSide,
});
soon(renderer, sample(roomMat));
const furMat = furMaterial(roomMat.uniforms); soon(renderer, sample(furMat));

// ---------------------------------------------------------------- CRT screen (canvas → texture → tube shader)
const scr = document.createElement('canvas'); scr.width = 2048; scr.height = 1152;
const g = scr.getContext('2d'); g.scale(2, 2);   // drawn in 1024 x 576 units
const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
const desk = new Image(); desk.src = '/room/screen.jpg' + V;
let power = 0, bootT = -1, still = false;   // still: the picture has settled, so the texture need not be sent again
let saver = false; const sv = { x: 300, y: 200, vx: 110, vy: 80 };
// The signature, as it is on the site: the j comes from a second hand, because in the first one it looks like an f.
function sign(size, x, y, centred) {
  const parts = [['Te', '"Mrs Saint Delafield"'], ['j', '"Mr De Haviland"'], ['aswi', '"Mrs Saint Delafield"']].map(([s, f]) => { g.font = `${size}px ${f}, cursive`; return [s, g.font, g.measureText(s).width]; });
  if (centred) x -= parts.reduce((w, p) => w + p[2], 0) / 2;
  g.textAlign = 'left';
  for (const [s, font, w] of parts) { g.font = font; g.fillText(s, x, y); x += w; }
}
function drawScreen(dt = 0.016) {
  const settled = bootT > 4.2 && !saver && desk.complete;
  if (settled && still) return;
  still = settled; scrTex.needsUpdate = true;
  g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, 1024, 576);
  if (bootT < 0) return;
  if (saver && bootT > 4) {
    sv.x += sv.vx * dt; sv.y += sv.vy * dt;
    if (sv.x < 30 || sv.x > 600) { sv.vx *= -1; sv.x = Math.max(30, Math.min(600, sv.x)); }
    if (sv.y < 150 || sv.y > 530) { sv.vy *= -1; sv.y = Math.max(150, Math.min(530, sv.y)); }
    g.fillStyle = '#ffd9a0'; sign(150, sv.x, sv.y);
    return;
  }
  if (bootT < 3.4) {
    g.fillStyle = '#fff'; sign(170, 512, 312, true);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(392, 410, 240, 6);
    g.fillStyle = '#ff6a3d'; g.fillRect(392, 410, 240 * Math.min(1, bootT / 3), 6);
  } else if (desk.complete && desk.naturalWidth) {
    g.globalAlpha = Math.min(1, (bootT - 3.4) / 0.6); g.drawImage(desk, 0, 0, 1024, 576); g.globalAlpha = 1;
  }
}
const crtMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: scrTex }, uPower: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D uTex; uniform float uPower; varying vec2 vUv;
    void main(){
      vec2 uv = vUv;
      vec3 col = texture2D(uTex, uv).rgb;
      float open = smoothstep(0.0, 1.0, uPower);
      float band = 1.0 - smoothstep(open * 0.5, open * 0.5 + 0.004, abs(uv.y - 0.5));
      float flash = (1.0 - smoothstep(0.0, 0.35, uPower)) * smoothstep(0.0, 0.05, uPower);
      col = mix(vec3(0.012, 0.016, 0.016), col * band + vec3(flash) * band, step(0.001, uPower));
      gl_FragColor = vec4(col * 0.8, 1.0);   // just under the bloom threshold, so a white page stays crisp
      #include <colorspace_fragment>
    }`,
});

// Takes out what the room no longer has, or has a better model of, and gives the curved models smooth shading (the file only
// stores positions). The first two are found by where they stand; the globe and the bag touch other things, so theirs are
// the runs of triangles they were saved as.
const GONE = [[[0.951, 0.656, 0.946], [1.109, 0.784, 1.08]], [[0.2215, 0.362, 0.755], [0.3285, 0.478, 0.868]]];   // trophy, box of floppies
const GONE_RUNS = [[15470, 21094], [161758, 161785], [21094, 21701], [109029, 110749], [102431, 103647], [115798, 115810], [28753, 35410], [161740, 161747], [9050, 11928], [161794, 161796], [5687, 9050], [161796, 161805], [35410, 38617], [161731, 161740], [11928, 12894], [161792, 161794], [45922, 48809], [96540, 100776], [150737, 150785], [161678, 161692], [0, 1708], [26203, 27005], [90662, 92102], [100776, 101951], [108034, 108899], [110749, 115798], [127934, 150414], [161464, 161580], [161596, 161623], [161626, 161629], [161638, 161639], [161747, 161749], [161812, 161813]];   // globe, bag, robot, radio, what was in the box, chair, plant, desk legs, computer, keyboard, camera, cubes
function tidy(geo) {
  const p = geo.attributes.position, ix = geo.index.array, keep = [], where = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), -p.getZ(i), p.getY(i)]; where[i] = 1 + GONE.findIndex(([lo, hi]) => v.every((c, k) => c > lo[k] && c < hi[k])); }
  const gone = (i) => (where[ix[i]] && where[ix[i]] === where[ix[i + 1]] && where[ix[i]] === where[ix[i + 2]]) || GONE_RUNS.some(([a, b]) => i / 3 >= a && i / 3 < b);
  for (let i = 0; i < ix.length; i += 3) if (!gone(i)) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  markSurfaces(geo); geo.setIndex(keep); geo.deleteAttribute('uv');
  return toCreasedNormals(geo, 0.7);
}
let asSaved = null;
const pickables = [];
// depth as seen from each projector, so a render is only used on surfaces that projector could really see
function depthFrom(cam) {
  const rt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) });
  rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  scene.overrideMaterial = flat;
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
  return rt.depthTexture;
}
const screenCenter = B(meta.screen.center), screenH = meta.screen.h;
light.uScr.value.set(0, -9, 0.1, 0.1);
const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(meta.screen.w, screenH), crtMat); screenMesh.position.copy(screenCenter); screenMesh.position.z += 0.0004; scene.add(screenMesh); pickables.push(screenMesh);
const mac = createScreen(screenCenter, meta.screen.w, screenH); mac.body.userData.screen = true; scene.add(mac.group); pickables.push(mac.body);
const EDGE_R = 0.002;   // the corners of the glass


// ---------------------------------------------------------------- sun, extra objects, prints
light.uSunDir.value.copy(B(meta.sunDir)).normalize();
light.uWin.value.set(meta.window.x0, meta.window.x1, meta.window.z0, meta.window.z1);
light.uWinZ.value = -meta.window.y;
const props = createProps(renderer, scene, B(meta.lamp));
const solid = [...scene.children];   // what throws a shadow, with the room itself
createTrees(renderer, detail === 2 ? 2048 : 1024);
if (detail) scene.add(pile(roomMat, detail === 2));
const papers = createPapers({ scene, camera, contactShadow: props.contactShadow, play, calm: CALM, say: (words) => { document.getElementById('reading').textContent = words; document.body.classList.toggle('reading', !!words); } });
props.targets.push(...papers.targets);
let fur;
const wall = createWall(scene, 8), curtain = createCurtain(scene);
light.uGap.value = curtain.gap;

// ---------------------------------------------------------------- live atmosphere: dust in the sun, fairy-light glow (the shafts themselves: air.js)
const W = meta.window;
// dust: only motes that sit inside the sunbeam (traced back to the window opening)
const dustMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uDpr: { value: DPR }, uShade: { value: 0 } },
  vertexShader: `
    attribute float seed; uniform float uTime, uDpr; varying float vA;
    void main(){
      vec3 p = position;
      p.x += sin(uTime * 0.13 + seed) * 0.04; p.y += sin(uTime * 0.09 + seed * 1.7) * 0.05; p.z += cos(uTime * 0.11 + seed * 0.7) * 0.04;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.5 + fract(seed) * 1.3) + seed * 5.0));
      gl_PointSize = (1.4 + fract(seed * 3.1) * 2.2) * uDpr * (1.3 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform float uShade; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * 0.5 * (1.0 - 0.85 * uShade); gl_FragColor = vec4(vec3(1.0, 0.80, 0.52) * a, a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
{
  const s = meta.sunDir, pos = [], seed = [];
  let tries = 0;
  while (pos.length < 520 * 3 && tries++ < 60000) {
    const p = [-0.7 + Math.random() * 2.3, -1.3 + Math.random() * 2.05, 0.25 + Math.random() * 1.9];
    const t = (p[1] - W.y) / s[1]; if (t < 0) continue;
    const hx = p[0] - s[0] * t, hz = p[2] - s[2] * t;
    if (hx < W.x0 + 0.1 || hx > W.x1 - 0.08 || hz < W.z0 + 0.12 || hz > W.z1) continue;
    const v = B(p); pos.push(v.x, v.y, v.z); seed.push(Math.random() * 100);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  const dust = new THREE.Points(dg, dustMat); dust.renderOrder = 6; dust.frustumCulled = false; scene.add(dust);
}
const fairy = createFairy(scene, meta.bulbs.map(B), props.std, DPR);


// ---------------------------------------------------------------- camera framing
const camPos0 = B(meta.camA.pos), camUp = B(meta.camA.up), fwdA = B(meta.camA.fwd).normalize();
fwdA.applyAxisAngle(new THREE.Vector3().crossVectors(fwdA, camUp).normalize(), -TILT * Math.PI / 180);
const lookTarget = camPos0.clone().addScaledVector(fwdA, camPos0.distanceTo(screenCenter));
camera.up.copy(camUp);
// Upright phones start closer in, on the computer and the desk; the rest of the room is a swipe away.
const upright = () => COARSE && innerHeight > innerWidth;
function roomFov() {
  if (PHONE && upright()) return 47;
  const aspect = innerWidth / innerHeight;
  return aspect >= 1 ? Math.min(66.8, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(WIDE_FOV) / 2) / aspect))) : MAX_FOV;
}
function fitFov() { camera.aspect = innerWidth / innerHeight; camera.fov = roomFov(); camera.updateProjectionMatrix(); }
fitFov(); camera.position.copy(camPos0); camera.lookAt(lookTarget);
// The moon belongs in the top right corner of the window. How much of the top pane is in the picture depends on the
// shape of the screen: where there is no room above the crossbar, it moves to the corner just below it.
function placeMoon() {
  const c = new THREE.PerspectiveCamera(roomFov(), innerWidth / innerHeight, 0.1, 10), R = 0.108, BAR = 1.925; c.up.copy(camUp); c.position.copy(camPos0); c.lookAt(lookTarget); c.updateMatrixWorld();
  const at = new THREE.Vector3(2.36, 2, -2.4).project(c), dir = new THREE.Vector3(at.x, 1, 0.5).unproject(c).sub(camPos0), top = camPos0.y + dir.y * (-2.4 - camPos0.z) / dir.z;
  light.uMoonAt.value.set(2.36, top - R * 1.3 > BAR + R * 1.15 ? Math.min(2.15, top - R * 1.3) : Math.min(BAR - 0.05 - R * 1.15, top - R * 1.3));
}
placeMoon();

// ---------------------------------------------------------------- the desk top as a mirror
// The chair stays put and only the head turns, so what the desk reflects at a spot does not change as one looks round.
// One wide picture of it is enough, taken again only when the light or the screen changes.
const mirror = new Reflector(new THREE.PlaneGeometry(1.65, 0.7), { textureWidth: 1536, textureHeight: 640, multisample: 0, clipBias: 0 });
mirror.rotation.x = -Math.PI / 2; mirror.position.set(0.15, 0.7606, -0.4); mirror.updateMatrixWorld();
// the same kind of target as the room is drawn to, so the graphics chip can use the same programs for both
Object.assign(mirror.getRenderTarget(), { samples: smooth(), depthTexture: new THREE.DepthTexture(1536, 640, THREE.UnsignedIntType) });
Object.assign(mirror.getRenderTarget().texture, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const mirrorCam = new THREE.PerspectiveCamera(24, 2.4, 0.05, 20);
let mirrored = '', mirrorAt = -9;
function reflect(t) {
  if (!detail || zoom || zoomed) return;
  const now = [lampCur, dayCur, nightCur, noonCur, curtain.amount, light.uFairy.value, fairy.mode, Math.min(bootT, 4.3), saver].map((v) => (typeof v === 'number' ? v.toFixed(2) : v)).join();
  if (now === mirrored || t - mirrorAt < 0.12) return;
  mirrored = now; mirrorAt = t;
  const u = roomMat.uniforms; u.uRefl.value = 0; u.tRefl.value = null;   // it cannot be read while it is being drawn
  mirrorCam.position.copy(camPos0); mirrorCam.lookAt(mirror.position); mirrorCam.updateMatrixWorld();
  mirror.forceUpdate = true; mirror.onBeforeRender(renderer, scene, mirrorCam);
  u.uReflVP.value.copy(mirror.material.uniforms.textureMatrix.value).multiply(mirror.matrixWorld.clone().invert());
  u.tRefl.value = mirror.getRenderTarget().texture; u.uRefl.value = 1;
}

// ---------------------------------------------------------------- handwriting on the sticky notes
// two sticky notes on the wall beside the screen
const sticky = (x, z, turn, w = 0.092) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [x + (a * Math.cos(turn) - b * Math.sin(turn)) * w / 2, 0.7912, z + (a * Math.sin(turn) + b * Math.cos(turn)) * w / 2]);
const NOTES = [sticky(0.355, 1.095, -0.05), sticky(0.475, 1.045, 0.07)];
const noteTex = [];
function drawNote(i, text) {
  const n = noteTex[i]; if (!n) return;
  const c = n.canvas, x = c.getContext('2d'); x.clearRect(0, 0, 256, 256);
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  let size = 78, lines = [];
  for (; size >= 30; size -= 4) {
    x.font = `700 ${size}px Caveat, "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`;
    lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > 216 && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    if (lines.length * size * 0.92 <= 214 && lines.every((l) => x.measureText(l).width <= 224)) break;
  }
  x.fillStyle = 'rgba(38, 30, 26, 0.9)'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lh = size * 0.92, y0 = 132 - (lines.length - 1) * lh / 2;
  lines.forEach((l, k) => x.fillText(l, 128, y0 + k * lh));
  n.tex.needsUpdate = true; kick();
}
for (const i of (meta.notes || []).keys()) {
  const c = NOTES[i].map(B);                                   // TL, TR, BR, BL
  const nrm = new THREE.Vector3().subVectors(c[1], c[0]).cross(new THREE.Vector3().subVectors(c[3], c[0])).normalize();
  if (nrm.dot(B(meta.camA.pos).sub(c[0])) < 0) nrm.negate();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap((v) => { const p = v.clone().addScaledVector(nrm, 0.0016); return [p.x, p.y, p.z]; }), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex([0, 3, 2, 0, 2, 1]);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  mesh.renderOrder = 3; scene.add(mesh);
  noteTex.push({ canvas, tex, text: ['ideas → launch', 'say hello!'][noteTex.length] });
}
const writeNotes = () => noteTex.forEach((n, i) => drawNote(i, n.text));

// ---------------------------------------------------------------- things in the room you can click
const $ = (id) => document.getElementById(id);
// Looking closer: the wheel, a pinch, + and - or the buttons magnify the room wherever you point, and dragging moves
// around in it. It crops the chair's view rather than moving the camera, and it never opens the computer.
const MAX_ZOOM = 3.5, view = { z: 1, to: 1, sx: 0.5, sy: 0.5, u: 0.5, v: 0.5 };   // the point (sx, sy) of the full view sits at (u, v) of the window
const corner = (s, u, z) => Math.max(0, Math.min(1 - 1 / z, s - u / z));
function anchor(x, y) { const u = x / innerWidth, v = y / innerHeight; view.sx = corner(view.sx, view.u, view.z) + u / view.z; view.sy = corner(view.sy, view.v, view.z) + v / view.z; view.u = u; view.v = v; }
function zoomBy(f, x = innerWidth / 2, y = innerHeight / 2) {
  if (zoom || zoomed || papers.reading) return;
  anchor(x, y); view.to = Math.max(1, Math.min(MAX_ZOOM, view.to * f)); setHover(null); kick();
}
function applyView(dt) {
  view.z += (view.to - view.z) * (CALM ? 1 : Math.min(1, dt * 11)); if (Math.abs(view.to - view.z) < 0.002) view.z = view.to;
  if (view.z > 1) camera.setViewOffset(innerWidth, innerHeight, corner(view.sx, view.u, view.z) * innerWidth, corner(view.sy, view.v, view.z) * innerHeight, innerWidth / view.z, innerHeight / view.z);
  else if (camera.view?.enabled) camera.clearViewOffset();
  dustMat.uniforms.uDpr.value = fairy.mat.uniforms.uDpr.value = DPR * view.z;
}
const hint = $('hint'), crt = $('crt'), poster = $('poster'), tip = $('tip'), toastEl = $('toast');
const HINT = COARSE ? 'Tap the computer · swipe to look around' : 'Click the computer to see my work · scroll to look closer';
hint.textContent = HINT;

const radio = createRadio(scene, { position: B([-1.2 + Math.sin(0.12) * 0.0572, 0.62 - Math.cos(0.12) * 0.0572, 0.9525 + 0.075]), turn: 0.12, play, toast: (m) => toast(m), onChange: () => kick() });
const boombox = createBoombox(); scene.add(boombox.group);
pickables.push(radio.screen, boombox.body);
function takePhoto() {
  play('shutter'); props.kit.fire(CALM ? 0.25 : 1); kick();
  const f = document.createElement('div'); f.className = 'flash'; f.setAttribute('aria-hidden', 'true');
  const at = props.kit.at.clone().project(camera);   // the light spreads over the screen from the flash itself
  f.style.setProperty('--x', `${(at.x + 1) * 50}%`); f.style.setProperty('--y', `${(1 - at.y) * 50}%`);
  f.addEventListener('animationend', () => f.remove()); document.body.append(f);
}
function getResume() {
  const a = document.createElement('a'); a.href = '/resume.pdf'; a.download = 'Tejaswi-Dubey-Resume.pdf';
  a.click(); play('clunk'); toast('Resume saved to your downloads.');
}
const say = (label, text, sound = 'tap') => ({ tip: label, run: () => { play(sound); toast(text); } });
const readPaper = (k) => ({ tip: 'Open the crumpled paper', run: () => { zoomBy(1 / MAX_ZOOM); papers.pick(k); toast(`${COARSE ? 'Tap' : 'Click'} anywhere to put it back`); } });
const open = (label, path) => ({ tip: label, run: () => enter(false, path) });
const radioAct = { tip: () => (radio.on ? 'Turn the radio off' : 'Turn the radio on'), run: () => radio.toggle() };
const ACT = {
  computer: { tip: `${COARSE ? 'Tap' : 'Click'} to see my work`, run: () => enter(false) },
  window: { tip: () => ({ day: 'Make it afternoon', afternoon: 'Make it evening', evening: 'Make it night', night: 'Let the morning in' })[time.phase()], run: () => { play('switch'); time.jump(HOURS[{ day: 'afternoon', afternoon: 'evening', evening: 'night', night: 'day' }[time.phase()]]); } },
  clock: { tip: () => (time.moved ? 'Back to the real daylight' : `It is ${time.text()}`), run: () => { play('pen'); if (time.moved) time.now(); toast(`It is ${time.text()}.`); } },
  curtain: { tip: () => (curtain.target > 0.5 ? 'Open the curtains' : 'Close the curtains'), run: () => { play('paper'); curtain.toggle(); } },
  lamp: { tip: 'Switch the lamp', run: () => toggleLamp() },
  camera: { tip: 'Take a photo', run: takePhoto },
  keys: { tip: 'Jingle the keys', run: () => { play('jingle'); props.jingle(); } },
  hourglass: { tip: 'Turn the hourglass', run: () => { if (props.turnOver()) play('flip'); } },
  boombox: radioAct, headphones: say('Headphones', 'Do not disturb. Building.'), keyboard: say('Keyboard', 'Clack, clack, ship.', 'clunk'), mouse: say('Mouse', 'Still charging from underneath.'), studio: say('Mac Studio', 'Quiet. Doing the heavy lifting.'), radio_play: { tip: () => (radio.on ? 'Pause' : 'Play'), run: () => radio.toggle() },
  radio_next: { tip: 'Next song', run: () => radio.next() }, radio_prev: { tip: 'Previous song', run: () => radio.prev() },
  fairy: { tip: () => ({ on: fairy.colours ? 'Twinkle in colours' : 'Turn the string lights off', off: 'Turn the string lights on', twinkle: 'Turn the string lights off' })[fairy.mode], run: () => { play('switch'); fairy.next(); } },
  lanyard: open('About me', 'screen/#about'),
  note0: open('What I’m building now', 'screen/#cooking'),
  note1: open('Get in touch', 'screen/#contact'),
  mags: { tip: 'Save my resume', run: () => { play('paper'); getResume(); } },
  phone: say('Pixel 8', 'On silent. Always.'),
  bear: say('Bear', 'Head of quality. Has never rejected a design.'),
  globe: { tip: 'Spin the globe', run: () => { play('tap'); props.globe.spin(); toast('Works from anywhere with wifi.'); } },
  alarm: { tip: 'What time is it?', run: () => { play('tap'); toast(`It is ${time.text()}.`); } },
  mug: say('Mug', 'Empty. Must be launch week.'),
  plant: say('Tulips', 'Still alive. Mostly sunlight.', 'paper'),
  chair: { tip: 'Spin the chair', run: () => { play('tap'); props.chair.spin(); kick(); toast('Raised for launch week.'); } },
  succulent: say('Succulent', 'Low maintenance, like good code.'),
  cube: say('Puzzle cube', 'Two sides done. Shipping the rest in v2.'),
  toybox: { tip: 'Toy box', run: () => { play('paper'); props.toys.nudge(); kick(); toast('Old prototypes live here.'); } },
  backpack: { tip: 'Backpack', run: () => { play('paper'); props.bag.nudge(); toast('Laptop, charger, spare charger.'); } },
  paper1: readPaper('paper1'), paper2: readPaper('paper2')
};
['poster_destress', 'poster_ball', 'poster_reset', 'drawing0', 'drawing1', 'drawing4', 'drawing2', 'drawing3'].forEach((k, i) => {
  if (!PICTURES[i + 1]) ACT[k] = say(`Poster space ${i + 1}`, `Space ${i + 1} is free: save a picture as posters/${i + 1}.jpg`, 'paper');
});
for (let i = 0; i < 4; i++) ACT['car' + i] = say('Toy car', 'Vroom.', 'clunk');
const hotBoxes = [];
function addHot(k, box) { const s = box.getSize(new THREE.Vector3()); hotBoxes.push({ k, box, vol: s.x * s.y * s.z }); }
const boxOf = (b) => new THREE.Box3(new THREE.Vector3(b[0][0], b[0][2], -b[1][1]), new THREE.Vector3(b[1][0], b[1][2], -b[0][1]));
for (const [k, b] of Object.entries(meta.hot)) if (ACT[k] && k !== 'plant') addHot(k, boxOf(b).expandByScalar(0.012));
for (const b of meta.bulbs) addHot('fairy', new THREE.Box3().setFromCenterAndSize(B(b), new THREE.Vector3(0.05, 0.05, 0.06)));
props.targets.push({ k: 'fairy', box: new THREE.Box3().setFromObject(fairy.plate).expandByScalar(0.006), o: fairy.plate });
addHot('window', boxOf([[0.8, 0.68, 1.0], [1.7, 0.95, 2.2]]));   // frame and glass
addHot('curtain', boxOf([[0.62, 0.66, 0.74], [1.02, 0.775, 2.36]]));  // the gathered cloth on either side
addHot('curtain', boxOf([[1.5, 0.66, 0.74], [1.9, 0.775, 2.36]]));
hotBoxes.sort((p, q) => p.vol - q.vol);
// The room is one mesh of 160,000 triangles, too many to test each time the pointer moves. For picking it is cut into
// short runs, each with its own bounds, so a ray only looks inside the few it passes through.
function inRuns(o) {
  const p = o.geometry.attributes.position, size = 3 * 600, out = [];
  for (let i = 0; i < p.count; i += size) {
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(p.array.subarray(i * 3, Math.min(p.count, i + size) * 3), 3));
    g2.computeBoundingSphere(); const m = new THREE.Mesh(g2, roomMat); m.matrixWorld.copy(o.matrixWorld); out.push(m);
  }
  return out;
}
const mouse = new THREE.Vector2(0, 0), ray = new THREE.Raycaster();
function pick(cx, cy) {
  if (papers.reading) return null;
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight * 2 - 1)), camera);
  const hit = ray.intersectObjects(pickables, false)[0], reach = hit ? hit.distance + 0.03 : Infinity;
  const p = new THREE.Vector3(), prop = props.targets.find((o) => ray.ray.intersectBox(o.box, p) && p.distanceTo(ray.ray.origin) < reach && (!o.exact || ray.intersectObject(o.o, true)[0]?.distance < reach));   // exact: its box is mostly air
  if (prop) return prop.k;
  if (!hit) return null;
  if (hit.object === radio.screen) return radio.zone(hit.uv);
  if (hit.object === screenMesh || hit.object.userData.screen) return 'computer';
  const h = hotBoxes.find((b) => b.box.containsPoint(hit.point));
  if (h?.k === 'window' && (hit.point.x < curtain.gap.x || hit.point.x > curtain.gap.y || curtain.amount > 0.97)) return 'curtain';
  return h ? h.k : null;
}
// A fingertip covers more than a small object does. When it lands on nothing in particular, the nearest small thing within
// reach of it answers; just beside the computer, only one that is almost touched.
const SMALL = ['clock', 'fairy', 'keys', 'hourglass', 'camera', 'lamp', 'alarm', 'cube', 'boombox', 'globe', 'phone', 'paper1', 'paper2'], PLAIN = /^(window|curtain|poster|drawing|toybox|backpack|computer|note)/;
const targets = [...props.targets, ...hotBoxes].filter((o) => SMALL.includes(o.k)), corner3 = new THREE.Vector3();
function pickTouch(x, y) {
  const direct = pick(x, y); if (direct && !PLAIN.test(direct)) return direct;
  let best = null, bestD = Infinity;
  for (const { k, box } of targets) {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    for (let i = 0; i < 8; i++) { corner3.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera); const px = (corner3.x + 1) / 2 * innerWidth, py = (1 - corner3.y) / 2 * innerHeight; l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
    const most = direct === 'computer' ? 6 : 24, gx = Math.min(most, Math.max(0, (46 - (r - l)) / 2)), gy = Math.min(most, Math.max(0, (46 - (b - t)) / 2));
    if (x < l - gx || x > r + gx || y < t - gy || y > b + gy) continue;
    const d = Math.hypot(x - (l + r) / 2, y - (t + b) / 2); if (d < bestD) { bestD = d; best = k; }
  }
  return best || direct;
}
// hovering something you can click changes the pointer and shows a label; the room itself is left alone (lighting the
// object up put a bright box around it that no real lamp would cast)
let hover = null, pendingMove = null, tipW = 0;
const tipOf = (k) => { const t = ACT[k].tip; return typeof t === 'function' ? t() : t; };
function setHover(k, x, y) {
  if (k !== hover) {
    hover = k;
    document.body.style.cursor = k ? 'pointer' : 'default';
    tip.textContent = k ? tipOf(k) : ''; tipW = tip.offsetWidth; tip.classList.toggle('on', !!k && !COARSE);
  }
  if (k) { tip.style.left = Math.max(8, Math.min(innerWidth - tipW - 10, x + 16)) + 'px'; tip.style.top = (y + 18) + 'px'; }
}
let toastT = 0;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600); }


// how many of the room's secrets this visitor has found (kept on their device only)
const eggsEl = $('eggs'), ALL = new Set([...hotBoxes, ...props.targets].map((b) => b.k.replace(/\d+$/, '')).filter((k) => k !== 'computer'));
let eggs = new Set();
try { eggs = new Set(JSON.parse(localStorage.getItem('room.found') || '[]').filter((k) => ALL.has(k))); } catch { /* storage blocked: start from zero */ }
function showEggs() { if (eggs.size) { eggsEl.textContent = `Secrets found: ${eggs.size} / ${ALL.size}`; eggsEl.classList.add('on'); } }
function act(k) {
  ACT[k].run(); setHover(null); respeak(); kick();
  found(k);
}
function found(k) {
  const id = k.replace(/\d+$/, '');
  if (!ALL.has(id) || eggs.has(id)) return;
  eggs.add(id); showEggs();
  try { localStorage.setItem('room.found', JSON.stringify([...eggs])); } catch { /* the count just won't be remembered */ }
  if (eggs.size === ALL.size) setTimeout(() => toast('Every secret found. You have an eye for detail.'), 2800);
}

// lamp switch: the same seat render with the lamp off, loaded on first use
let lampTarget = 1, lampCur = 1, offReq = null;
function loadOff() { return offReq || (offReq = loadTex(file('projA_off.webp')).then((t) => { roomMat.uniforms.tAoff.value = t; roomMat.uniforms.uHasOff.value = 1; }).catch(() => { offReq = null; })); }
function toggleLamp() { play('switch'); loadOff().then(() => { if (roomMat.uniforms.uHasOff.value) { lampTarget = lampTarget > 0.5 ? 0 : 1; kick(); } }); }

// the same main objects for keyboard and screen-reader users
const spoken = ['computer', 'window', 'curtain', 'clock', 'fairy', 'lamp', 'boombox', 'radio_next', 'camera', 'keys', 'hourglass', 'globe', 'paper1', 'paper2'].map((k) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = tipOf(k);
  b.addEventListener('click', () => act(k)); $('objects').append(b); return [k, b];
});
function respeak() { for (const [k, b] of spoken) b.textContent = tipOf(k); }   // what each one will do next changes as things are used

// ---------------------------------------------------------------- the computer: push in, park on the glass, live site takes over
let zoom = null, zoomed = false, iframe = null, siteReady = false, revealAt = 0;
const HOME = 'screen/';
const UP = new THREE.Vector3(0, 1, 0);
const D2R = Math.PI / 180;
function parkPose() {   // stand exactly where the close-up was rendered (so the picture is that render, untouched) and zoom the lens until the glass fills ~84% of the height
  const pos = B(meta.camB.pos), d = pos.distanceTo(screenCenter), sw = meta.screen.w;
  const small = Math.min(innerWidth, innerHeight) < 620;      // phones: let the glass fill as much of the display as it can
  const th = Math.max((screenH / (small ? 0.94 : 0.84)) / 2 / d, (sw / (small ? 0.985 : 0.954)) / 2 / (d * camera.aspect));
  return { pos, look: screenCenter.clone(), fov: 2 * Math.atan(th) / D2R };
}
function setFov(f) { camera.fov = f; camera.updateProjectionMatrix(); }
const BAR = 54;   // the strip above the page on a phone that holds the way back
function placeCrt() {
  const hw = meta.screen.w / 2, hh = meta.screen.h / 2, c = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) c.push(new THREE.Vector3(screenCenter.x + sx * hw, screenCenter.y + sy * hh, screenCenter.z).project(camera));
  const xs = c.map((v) => (v.x + 1) / 2 * innerWidth), ys = c.map((v) => (1 - v.y) / 2 * innerHeight);
  const l = Math.round(Math.min(...xs)), t = Math.round(Math.min(...ys));
  const w = Math.round(Math.max(...xs) - l), h = Math.round(Math.max(...ys) - t);
  if (PHONE) { // the page is laid out at the size of the phone, and grows out of the glass to fill it (see .phone #crt)
    const k = w / innerWidth; crt.style.setProperty('--from', `translate(${l}px, ${t - BAR}px) scale(${k})`); crt.style.setProperty('--cut', Math.max(0, innerHeight - BAR - h / k) + 'px');
    return;
  }
  Object.assign(crt.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });
  crt.style.borderRadius = w * EDGE_R / meta.screen.w + 'px';   // the same corner as the moulded edge
  fitIframe(w, h);
}
// small glass (phones): run the site at a real desktop size and scale the picture down onto the tube, like a real CRT
const VIRTUAL_W = 1280;
function fitIframe(w, h) {
  if (!iframe) return;
  if (w < 620) {
    const k = w / VIRTUAL_W;
    Object.assign(iframe.style, { width: VIRTUAL_W + 'px', height: Math.round(h / k) + 'px', transform: `scale(${k})`, transformOrigin: '0 0' });
  } else Object.assign(iframe.style, { width: '100%', height: '100%', transform: 'none' });
}
function ensureIframe(path) {
  if (iframe && !path) return;
  siteReady = false;
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.title = 'Tejaswi Dubey’s portfolio'; iframe.allow = 'autoplay; fullscreen; clipboard-write';
    iframe.addEventListener('load', () => {
      siteReady = true; reveal();
      // Escape steps back from the screen, but only on the portfolio page: the project sites use it for their own pop-ups
      if (iframe.contentWindow.location.pathname.startsWith('/screen')) iframe.contentWindow.addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
    });
    fitIframe(parseFloat(crt.style.width), parseFloat(crt.style.height));
    iframe.src = '/' + (path || HOME);
    crt.prepend(iframe);
  } else {
    // A path that differs only by its #section does not reload, so there is no load event to wait for.
    const now = iframe.contentWindow.location, next = new URL(path, location.origin + '/');
    if (now.pathname === next.pathname) siteReady = true;
    now.href = next.href;
  }
  setTimeout(() => { if (!siteReady) { siteReady = true; reveal(); } }, 9000);      // never leave the glass waiting for a slow load
}
function reveal() {     // the site goes on the glass only once it has loaded, so there is no blank frame in between
  if (!zoomed || !siteReady || crt.classList.contains('on')) return;
  crt.classList.add('on'); crt.inert = false; iframe.focus();
  revealAt = performance.now(); kick();
}
// Looking around: the head turns, the chair stays put. From one fixed spot nothing in the room can shift against anything
// else, so it reads as a panorama. (Sliding the camera instead made the pictures bend over the shapes they lie on.)
// Down goes further than up, to show the carpet. It is all the way down before the pointer gets to the things lying there,
// so they hold still while it reaches for them.
const DOWN = (6.5 - TILT) * Math.PI / 180, TURN = (COARSE ? 4.4 : 2.1) * Math.PI / 180, NOD = 2.4 * Math.PI / 180, turn = { x: 0, y: 0 };
const ahead = lookTarget.clone().sub(camPos0), across = new THREE.Vector3().crossVectors(ahead, camUp).normalize();
// By touch, a swipe turns the head instead, as far as the picture goes: SEEN is how far from the middle there is still room.
const UPRIGHT = new THREE.Vector3(0, 1, 0), SEEN = 34.6 * Math.PI / 180, rest = { x: 0, y: 0 }, swipe = { x: 0, y: 0, vx: 0, id: null, px: 0, py: 0, t: 0 };
function setRest() {
  rest.x = rest.y = 0;
  if (upright()) { // where an upright screen points before anyone swipes: the computer on a phone, further to the window on a tablet
    const p = B(PHONE ? [0.075, 0.4, 1.085] : [0.42, 0.4, 1.02]).sub(camPos0), f = ahead.clone().normalize(), fwd = p.dot(f), side = p.dot(across);
    rest.x = -Math.atan2(side, fwd); rest.y = Math.atan2(p.dot(new THREE.Vector3().crossVectors(across, f)), Math.hypot(fwd, side));
  }
  swipe.x = rest.x; swipe.y = rest.y; swipe.vx = 0;
}
function reach() {
  const v = roomFov() * D2R / 2;
  return { x: Math.max(0.02, SEEN - Math.atan(Math.tan(v) * innerWidth / innerHeight)), y: Math.max(0.02, Math.min(0.09, SEEN - v - 0.04)) };
}
const within = (a, m) => Math.max(-m, Math.min(m, a));
const give = (a, m) => (Math.abs(a) <= m ? a : Math.sign(a) * (m + (Math.abs(a) - m) * 0.3));   // past the end it follows less and less
function swipeBy(dx, dy) {
  const v = 2 * Math.tan(roomFov() * D2R / 2) / innerHeight, now = performance.now(), dt = Math.max(8, now - swipe.t) / 1000;   // the room stays under the finger
  swipe.x += dx * v * (Math.abs(swipe.x) > reach().x ? 0.35 : 1); swipe.y += dy * v * 0.6; swipe.vx += (dx * v / dt - swipe.vx) * 0.4; swipe.t = now;
  hint.classList.remove('on'); kick();
}
function lookAround(dt) {
  if (COARSE && !entering) {
    const m = reach();
    if (swipe.id === null) { // let go: glide on, slow down, and settle inside the ends of the room
      if (!CALM) swipe.x += swipe.vx * dt;
      swipe.vx *= Math.exp(-dt * 4.2);
      const s = 1 - Math.exp(-dt * 10); swipe.x += (within(swipe.x, m.x) - swipe.x) * s; swipe.y += (within(swipe.y, m.y) - swipe.y) * s;
    }
    const k = 1 - Math.exp(-dt * (CALM ? 60 : 22)), tx = give(swipe.x, m.x), ty = give(swipe.y, m.y);
    turn.x += (tx - turn.x) * k; turn.y += (ty - turn.y) * k;
    if (Math.abs(tx - turn.x) + Math.abs(ty - turn.y) > 0.00002) lastTurn = performance.now();
  } else {
    const home = entering || CALM, hold = pull || pan || pinch, k = 1 - Math.exp(-dt * (home ? 16 : 5));
    if (!hold || home) {
      const low = THREE.MathUtils.smoothstep(-mouse.y, 0.3, 0.72), tx = home ? 0 : -mouse.x * TURN * (1 - 0.5 * low) / view.z, ty = home ? 0 : (mouse.y * NOD - low * DOWN) / view.z;
      turn.x += (tx - turn.x) * k; turn.y += (ty - turn.y) * k;
      if (Math.abs(tx - turn.x) + Math.abs(ty - turn.y) < 0.00002) { turn.x = tx; turn.y = ty; } else { lastTurn = performance.now(); if (lastSpot && !home) pendingMove = lastSpot; }   // what is under a resting pointer changes as the room turns
    }
  }
  // The chair looks slightly down. Far turns by touch go round the true vertical, or the room would lean to one side.
  const axis = COARSE ? UPRIGHT : camUp;
  camera.position.copy(camPos0); camera.up.copy(camUp); if (COARSE) camera.up.applyAxisAngle(UPRIGHT, turn.x);
  camera.lookAt(look.copy(ahead).applyAxisAngle(across, turn.y).applyAxisAngle(axis, turn.x).add(camPos0));
}
const facingFront = () => Math.abs(turn.x) + Math.abs(turn.y) < 0.0004;
let entering = null, lastTurn = 0, lastSpot = null;
setRest(); if (COARSE) { turn.x = rest.x; turn.y = rest.y; }
function enter(fast, target) {
  if (zoom) return;
  if (view.z > 1 || !facingFront()) { view.to = 1; entering = [fast, target]; kick(); return; }   // face front in the full view first: the move to the computer starts from there
  fast = fast || CALM;
  papers.put(true); toastEl.classList.remove('on');
  if (zoomed) { ensureIframe(target); return; }
  drop(); setHover(null); document.body.style.cursor = 'default';
  if (bootT < 0) { bootT = 0; power = 0.001; }
  hint.classList.remove('on'); lampTarget = 1; radio.volume = 0.2;
  const p = parkPose();
  // size the glass area first (as it will be once parked), so the site inside loads at its real desktop size
  const sp = camera.position.clone(), sq = camera.quaternion.clone(), su = camera.up.clone(), sf = camera.fov;
  camera.up.copy(UP); setFov(p.fov); camera.position.copy(p.pos); camera.lookAt(p.look); camera.updateMatrixWorld(); placeCrt();
  camera.up.copy(su); setFov(sf); camera.position.copy(sp); camera.quaternion.copy(sq); camera.updateMatrixWorld();
  ensureIframe(target);
  zoom = { t0: performance.now(), dur: CALM ? 1 : fast ? 800 : 2000, from: camera.position.clone(), fromLook: lookTarget.clone(), to: p.pos, toLook: p.look, upFrom: camUp.clone(), upTo: UP, fovFrom: roomFov(), fovTo: p.fov, dir: 'in' };
  kick();
}
function leave() {
  if (zoom || !zoomed) return;
  if (lost) { location.reload(); return; }
  iframe.blur(); crt.inert = true; lastInput = performance.now();
  zoomed = false; document.body.classList.remove('zoomed'); crt.classList.remove('on'); radio.volume = 0.55;
  zoom = { t0: performance.now(), dur: CALM ? 1 : 1500, from: camera.position.clone(), fromLook: screenCenter.clone(), to: camPos0.clone(), toLook: lookTarget.clone(), upFrom: UP, upTo: camUp.clone(), fovFrom: camera.fov, fovTo: roomFov(), dir: 'out' };
  kick();
}
addEventListener('pointermove', (e) => {
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1));
  if (e.pointerType === 'touch') return;
  pendingMove = (pull || pan || pinch || zoom || zoomed || e.target !== renderer.domElement) ? null : [e.clientX, e.clientY];
  lastSpot = pendingMove;
  if (!pendingMove && hover) setHover(null);
  kick();
});
addEventListener('click', (e) => {
  if (zoomed || zoom || e.target !== renderer.domElement) return;
  if (dragged) { dragged = false; return; }
  if (papers.reading) { papers.put(); return; }
  const k = (COARSE ? pickTouch : pick)(e.clientX, e.clientY);
  if (k) act(k);
});
// the curtains also follow the pointer: pull either side towards the middle or back again
const HALF = 0.4, CLOTH = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0.785);
let pull = null, dragged = false, pan = null, pinch = null;
const touches = new Map();
function spread() { const [a, b] = [...touches.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; }
function slide(dx, dy) { anchor(innerWidth / 2, innerHeight / 2); view.sx -= dx / innerWidth / view.z; view.sy -= dy / innerHeight / view.z; kick(); }
addEventListener('pointermove', (e) => {
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2 && pinch) {
    const now = spread(); slide(now.x - pinch.x, now.y - pinch.y); zoomBy(now.d / pinch.d, now.x, now.y); view.z = view.to; pinch = now;
  } else if (e.pointerId === swipe.id) {
    const dx = e.clientX - swipe.px, dy = e.clientY - swipe.py;
    if (!dragged && Math.hypot(dx, dy) < 9) return;
    dragged = true; swipeBy(dx, dy); swipe.px = e.clientX; swipe.py = e.clientY;
  } else if (pan && e.pointerId === pan.id) {
    if (!(e.buttons & 1)) { pan = null; return; }
    if (!dragged && Math.hypot(e.clientX - pan.x, e.clientY - pan.y) < 5) return;
    if (!dragged) { dragged = true; setHover(null); }
    document.body.style.cursor = 'grabbing'; slide(e.clientX - pan.x, e.clientY - pan.y); pan.x = e.clientX; pan.y = e.clientY;
  }
});
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => {
  touches.delete(e.pointerId); if (touches.size < 2) pinch = null;
  if (e.pointerId === swipe.id) { swipe.id = null; if (performance.now() - swipe.t > 90) swipe.vx = 0; kick(); }
  if (pan && e.pointerId === pan.id) { pan = null; if (dragged) { document.body.style.cursor = 'default'; hover = null; } }
});
for (const ev of ['gesturestart', 'gesturechange']) addEventListener(ev, (e) => { if (!zoomed) e.preventDefault(); }, { passive: false });   // Safari would zoom the whole page
addEventListener('wheel', (e) => {
  if (zoomed || e.target !== renderer.domElement) { if (e.ctrlKey) e.preventDefault(); return; }
  e.preventDefault();
  const px = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  zoomBy(Math.exp(-Math.max(-120, Math.min(120, px)) * (e.ctrlKey ? 0.012 : 0.0028)), e.clientX, e.clientY);
}, { passive: false });
$('zoom-in').addEventListener('click', () => zoomBy(1.5)); $('zoom-out').addEventListener('click', () => zoomBy(1 / 1.5));
function clothX(e) {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)), camera);
  const p = ray.ray.intersectPlane(CLOTH, new THREE.Vector3()); return p ? p.x : null;
}
function drop() { if (pull && dragged) { document.body.style.cursor = 'default'; hover = null; found('curtain'); } pull = null; }
addEventListener('pointerdown', (e) => {
  if (zoomed || zoom || e.target !== renderer.domElement) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { pull = pan = null; swipe.id = null; swipe.vx = 0; dragged = true; pinch = spread(); return; }
  if (!e.isPrimary) return;
  dragged = false;
  if (e.button !== 0 || e.ctrlKey) return;
  // a finger sideways always looks around; curtains open and close with a tap there
  if (COARSE && view.to <= 1) { swipe.id = e.pointerId; swipe.px = e.clientX; swipe.py = e.clientY; swipe.vx = 0; swipe.t = performance.now(); swipe.x = turn.x; swipe.y = turn.y; renderer.domElement.setPointerCapture(e.pointerId); return; }
  if (COARSE || pick(e.clientX, e.clientY) !== 'curtain') {
    if (view.to > 1) { pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId); }
    return;
  }
  const x = clothX(e); if (x === null) return;
  pull = { id: e.pointerId, x, px: e.clientX, from: curtain.target, side: x < 1.25 ? 1 : -1 };
  renderer.domElement.setPointerCapture(e.pointerId);
});
addEventListener('pointermove', (e) => {
  if (!pull || e.pointerId !== pull.id) return;
  if (!(e.buttons & 1)) { drop(); return; }   // the release went missing, to a context menu for instance
  if (!dragged && Math.abs(e.clientX - pull.px) < 6) return;
  if (!dragged) { dragged = true; play('paper'); setHover(null); }
  const x = clothX(e); if (x !== null) curtain.set(pull.from + (x - pull.x) * pull.side / HALF);
  document.body.style.cursor = 'grabbing'; kick();
});
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (pull && e.pointerId === pull.id) drop(); });
document.getElementById('back').addEventListener('click', (e) => { e.stopPropagation(); leave(); });
document.getElementById('full').addEventListener('click', (e) => { e.stopPropagation(); location.href = iframe.contentWindow.location.href; });
let lastInput = performance.now();
for (const ev of ['pointermove', 'pointerdown', 'keydown']) addEventListener(ev, () => { lastInput = performance.now(); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && papers.reading) papers.put();
  else if (e.key === 'Escape') { if (zoomed) leave(); else zoomBy(1 / MAX_ZOOM); }
  else if (!zoomed && !e.metaKey && !e.ctrlKey && (e.key === '+' || e.key === '=')) zoomBy(1.35);
  else if (!zoomed && !e.metaKey && !e.ctrlKey && e.key === '-') zoomBy(1 / 1.35);
  else if (e.key === 'Enter' && !zoomed && e.target === document.body) enter(false);
});
function sizeAll() {
  const d = pickDpr();
  if (d !== DPR) { DPR = d; renderer.setPixelRatio(d); composer.setPixelRatio(d); }
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  finish.uniforms.uRes.value.set(innerWidth, innerHeight); fitFov(); placeMoon();
}
let wasUpright = upright();
addEventListener('resize', () => {
  sizeAll(); if (wasUpright !== upright()) { wasUpright = upright(); setRest(); }
  if (zoomed) { const p = parkPose(); camera.up.copy(UP); setFov(p.fov); camera.position.copy(p.pos); camera.lookAt(p.look); camera.updateMatrixWorld(); placeCrt(); revealAt = performance.now() - 500; }
  else if (zoom) { zoom.fovTo = zoom.dir === 'in' ? parkPose().fov : roomFov(); }
  kick();
});
// the close-up render streams in behind the scenes; the zoom uses it as soon as it is there
setTimeout(loadOff, 4000);
// load the site into the computer ahead of time, in a quiet moment, so the first move towards it does not stumble
setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { if (!iframe) { if (!PHONE) Object.assign(crt.style, { width: '1280px', height: '720px' }); ensureIframe(); } }), 3500);

// Away from the tab, the title says so; it returns with you.
const pageTitle = document.title;
document.addEventListener('visibilitychange', () => { document.title = document.hidden ? '✦ still here, come back soon' : pageTitle; });

// ---------------------------------------------------------------- loop (stops while the live site is on the glass)
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const t0 = performance.now();
let finer = null, last = t0, running = true /* until everything is ready, below */, firstFrame = true, halfTick = false;
const look = new THREE.Vector3(), par = new THREE.Vector3();
setTimeout(() => { if (!zoom && !zoomed) hint.classList.add('on'); }, 2400);
if (COARSE) setTimeout(() => hint.classList.remove('on'), 9000);
let pickedAt = 0, pace = [], paceFrom = 0, shownAt = Infinity, ticked = 0;
function keepPace(ms, now) {
  if (SHOT || document.hidden || ms > 1500 || now - shownAt < 1200) { pace.length = 0; return; }   // loading or a hidden tab says nothing about speed
  pace.push(ms); const slow = pace.length > 4 && pace.every((x) => x > 90);
  if (pace.length < 45 && !slow) return;
  // best is close to what the display itself allows, so a 50 Hz screen is not mistaken for a slow computer; a few late
  // frames are a hiccup, a quarter of them is a computer that cannot keep up
  const by = [...pace].sort((a, b) => a - b), late = pace.filter((x) => x > Math.max(17.5, by[4] * 1.4)).length, mid = by[by.length >> 1]; pace.length = 0;
  if (step < LAST && now - paceFrom > 700 && (late > 11 || mid > 21)) { paceFrom = now; easeOff(mid > 60 ? LAST : mid > 34 || step === 1 ? 2 : 1); }
}
function easeOff(n) {
  step = Math.min(LAST, step + n); detail = STEPS[step][0]; kept('step', step);
  air.enabled = detail === 2; if (!detail) { roomMat.uniforms.uRefl.value = 0; bloom.enabled = false; }
  for (const rt of [composer.renderTarget1, composer.renderTarget2]) rt.samples = smooth();
  sizeAll();
}
function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
function frame(now) {
  keepPace(now - ticked, now); ticked = now;
  // while the room just sits there (no pointer movement, no camera move) the slow drift, dust and twinkle are drawn at
  // half rate: it looks the same and halves the load
  if (!SHOT && !firstFrame && !zoom && !zoomed && now - lastInput > 1500 && now - lastTurn > 200 && (halfTick = !halfTick)) { requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000;
  if (bootT >= 0) { bootT += SHOT ? 6 : dt; power = Math.min(1, power + dt * 1.6); if (SHOT) power = 1; }
  saver = !zoom && !zoomed && now - lastInput > 45000;
  drawScreen(dt);
  crtMat.uniforms.uPower.value = power;
  dustMat.uniforms.uTime.value = t; finish.uniforms.uTime.value = t;
  if (pendingMove && now - pickedAt > 40) { pickedAt = now; setHover(pick(pendingMove[0], pendingMove[1]), pendingMove[0], pendingMove[1]); pendingMove = null; }
  lampCur += (lampTarget - lampCur) * Math.min(1, dt * 14); if (Math.abs(lampTarget - lampCur) < 0.002) lampCur = lampTarget;
  light.uLampOn.value = lampCur;
  const sky = skyAt(time.hours()), step = Math.min(1, dt * 2.6);
  dayCur += (sky.day - dayCur) * step; nightCur += (sky.night - nightCur) * step;
  sunAt(time.hours(), light.uSunAt.value); light.uSunAt.value.z *= Math.max(dayCur, (1 - nightCur) * 0.75); light.uClock.value = t;
  noonCur += (sky.day * (1 - light.uSunAt.value.z) - noonCur) * step; light.uNoon.value = noonCur;
  fairy.update(t, dt, CALM);
  curtain.update(dt, (1 - dayCur) * (1 - nightCur), lampCur);
  const shut = curtain.amount, room = dayCur * (1 - 0.24 * shut);   // by day the light still comes through the cloth
  light.uSky.value = dayCur; light.uNight.value = nightCur; light.uShade.value = shut; light.uDay.value = room; dustMat.uniforms.uShade.value = Math.max(shut, nightCur * 0.7);
  air.work.material.uniforms.uBeam.value = 1.7 * (0.05 + dayCur * 0.09 + light.uSunAt.value.z * light.uSunAt.value.w * 0.10 * (1 - dayCur * 0.7)) * (1 - shut) * (1 - nightCur); bloom.strength = 0.22 - room * 0.12;
  radio.update(t, dt, room); props.update(t, dt, room, lampCur, time.date());
  if (!zoom && !zoomed) camera.updateMatrixWorld(); papers.update(t, dt, room); fur.update(camera, view.z, innerHeight * DPR); wall.update(room);
  if (zoom) {
    const k = Math.min(1, (now - zoom.t0) / zoom.dur), e = ease(k);
    camera.position.lerpVectors(zoom.from, zoom.to, e);
    camera.up.lerpVectors(zoom.upFrom, zoom.upTo, e).normalize();      // level out on the way in, so the glass ends up a true rectangle
    setFov(2 * Math.atan(THREE.MathUtils.lerp(Math.tan(zoom.fovFrom * D2R / 2), Math.tan(zoom.fovTo * D2R / 2), e)) / D2R);
    look.lerpVectors(zoom.fromLook, zoom.toLook, e); camera.lookAt(look);
    if (k >= 1) {
      const dir = zoom.dir, zoom_to = zoom.to, zoom_fov = zoom.fovTo; zoom = null;
      if (dir === 'in') {
        zoomed = true; document.body.classList.add('zoomed'); document.body.style.cursor = 'default';
        camera.up.copy(UP); setFov(zoom_fov); camera.position.copy(zoom_to); camera.lookAt(screenCenter); camera.updateMatrixWorld(); placeCrt();
        document.body.classList.toggle('small', !PHONE && Math.min(innerWidth, innerHeight) < 620);
        reveal();
      } else { camera.up.copy(camUp); setFov(roomFov()); }
    }
  } else if (!zoomed) {
    lookAround(dt);
    applyView(dt);
    document.body.classList.toggle('closer', view.to > 1);
    if (entering && view.z === 1 && facingFront()) { turn.x = turn.y = 0; const [fast, target] = entering; entering = null; enter(fast, target); }
  }
  // where the sun is on screen: the view hangs on a plane 1.6 m behind the wall
  const sunNow = light.uSunAt.value, onScreen = par.set(sunNow.x, sunNow.y, light.uWinZ.value - 1.6).project(camera);
  finish.uniforms.uSun.value.set(onScreen.x * 0.5 + 0.5, onScreen.y * 0.5 + 0.5, zoomed || CALM && zoom ? 0 : sunNow.z * (1 - shut) * (1 - 0.2 * dayCur), sunNow.w);
  const live = zoomed && !zoom && crt.classList.contains('on');
  reflect(t);
  composer.render();
  if (firstFrame) {
    // The computer is still off in the loading picture (npm run stills) and starts up once the room itself is there.
    if (!params.has('off')) setTimeout(() => { if (bootT < 0) { bootT = 0; power = 0.001; } }, SHOT ? 0 : 900);
    firstFrame = false; shownAt = now; finer = extras(); poster.classList.add('gone'); document.getElementById('loadbar').classList.add('gone');  }
  if (live && now - revealAt > 700) { running = false; return; }
  requestAnimationFrame(frame);
}
if (import.meta.env.DEV) window.__r = { air, get step() { return step; }, composer, renderer, scene, camera, bloom, finish, light, THREE };   // for the test scripts
fonts.then(writeNotes);
// The room's own shapes and pictures, the only things that had to be fetched.
function unpack([gltf, texA, texLower]) {
  Object.assign(roomMat.uniforms.tA, { value: texA }); roomMat.uniforms.tAoff.value = texA; roomMat.uniforms.tLower.value = texLower;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (/screen/i.test(o.name) || /screen/i.test(o.parent?.name || '')) { o.visible = false; return; }   // the old monitor's glass
    else { o.material = roomMat; asSaved = { attributes: o.geometry.attributes, index: o.geometry.index.clone() }; o.geometry = tidy(o.geometry); }
  });
  scene.add(gltf.scene);
  scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.material === roomMat) pickables.push(...inRuns(o)); });   // only now is there a room to click on
  fur = createFur(scene, asSaved, projA.cam.position, furMat, PHONE ? 16000 : detail < 2 ? 40000 : 90000);
  atLast(() => {
    const only = (things, draw) => { const rest = scene.children.filter((o) => o.visible && !o.isLight && !things.includes(o)); for (const o of rest) o.visible = false; draw(); for (const o of rest) o.visible = true; };
    only([gltf.scene], () => { roomMat.uniforms.tDa.value = depthFrom(projA.cam); });
    only([gltf.scene, ...solid], () => { sunDepth(renderer, scene, light.uSunDir.value, light.uWin.value, light.uWinZ.value); lampDepth(renderer, scene, detail ? 1024 : 512); });
  });
}
soon(renderer, scene, { alone: true });   // it has lights of its own
try {
  unpack(await files);
  soon(renderer, scene, { alone: true });
  await allReady(renderer);
} catch (e) { if (zoom || entering) location.assign('/screen/'); await pictureOnly(e); }
$('skip').onclick = (e) => { e.stopPropagation(); enter(true); };   // not before: until here the page's own goes straight to the portfolio
running = false; kick();
new Promise((ok) => { const see = () => (finer ? ok(finer) : setTimeout(see, 50)); see(); }).then(() => Promise.all([wall.ready, papers.ready])).then(() => { window.__ready = true; });   // for the script that takes the loading picture
showEggs();
