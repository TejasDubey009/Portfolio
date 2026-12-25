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
import { light, RELIGHT, sunDepth } from './light';
import { createProps } from './props';
import { createWall, PICTURES } from './wall';
import { createCurtain } from './curtain';
import { createRadio } from './radio';
import { createTime, skyAt, sunAt, HOURS } from './clock';
import { createFairy } from './fairy';
import { createPapers } from './papers';
import { createFur } from './fur';
import { LOWER, markSurfaces, patterns } from './lower';
import { createBoombox } from './models';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import './room.css';

const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');
// The room is a 2800 px render: past roughly 1800 canvas pixels of height there is no more detail to show, only more
// work for the graphics card (a 4K or Retina screen would otherwise draw three to four times the pixels for nothing).
let quality = 1;   // comes down a step at a time on a computer that cannot hold 60 frames a second
const pickDpr = () => quality * (SHOT ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 2, Math.max(0.75, 1800 / innerHeight)));
let DPR = pickDpr();
const MAX_FOV = 61;                                   // the seat render covers 72°: what is left over on each side is there to be turned towards
const B = (a) => new THREE.Vector3(a[0], a[2], -a[1]); // Blender (x, y, z-up) -> three (x, y-up, z)
const COARSE = matchMedia('(pointer: coarse)').matches;   // a finger rather than a mouse: phones and tablets
const WIDE_FOV = COARSE ? MAX_FOV : 66.8, TILT = COARSE ? 0 : 2.2;   // with a mouse the view is wider, and what that adds goes to the floor
const PHONE = COARSE && Math.min(screen.width, screen.height) < 620;
document.body.classList.toggle('touch', COARSE); document.body.classList.toggle('phone', PHONE);
// phones get the same pictures and films in much lighter files
const file = (name) => (PHONE ? '/room/small/' + name : '/room/' + name);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const time = createTime(params.get('time'));
let { day: dayCur, night: nightCur } = skyAt(time.hours()), noonCur = 0;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;           // the renders are already graded in Blender (AgX)
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x140c07);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.02, 60);

// ---------------------------------------------------------------- load
const bar = document.querySelector('#loadbar i');
const prog = { meta: 0, glb: 0, a: 0 };
const showP = () => { bar.style.width = Math.round(4 + 172 * (prog.meta * 0.05 + prog.glb * 0.45 + prog.a * 0.5)) + 'px'; };
const texLoader = new THREE.TextureLoader();
function loadTex(url) {
  return texLoader.loadAsync(url).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true;
    return t;
  });
}
const draco = new DRACOLoader();
const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
let texLower;
const [meta, gltf, texA, texBear] = await Promise.all([
  fetch('/room/room.json').then((r) => r.json()).then((m) => { prog.meta = 1; showP(); return m; }),
  gltfLoader.loadAsync('/room/room.glb', (e) => { if (e.total) { prog.glb = e.loaded / e.total; showP(); } }).then((g) => { prog.glb = 1; showP(); return g; }),
  loadTex(file('projA.webp')).then((t) => { prog.a = 1; showP(); return t; }),
  texLoader.loadAsync('/room/bear.png'),
  loadTex(file('lower.webp')).then((t) => { t.colorSpace = THREE.NoColorSpace; texLower = t; }),
  loadTex('/room/moon.webp').then((t) => { t.colorSpace = THREE.NoColorSpace; light.tMoon.value = t; }),
]);

function projector(c) {
  const cam = new THREE.PerspectiveCamera(c.fov, 1, PN, PF);
  cam.position.copy(B(c.pos)); cam.up.copy(B(c.up)); cam.lookAt(B(c.pos).add(B(c.fwd)));
  cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  return { cam, vp: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) };
}
const PN = 0.1, PF = 14;
const projA = projector(meta.camA), projB = projector(meta.camB);
light.tBear.value = texBear;
const roomMat = new THREE.ShaderMaterial({
  uniforms: { ...light, ...patterns(renderer, PHONE), tLower: { value: texLower }, uHasLower: { value: 1 }, tA: { value: texA }, tAoff: { value: texA }, tB: { value: texA }, uVPa: { value: projA.vp }, uVPb: { value: projB.vp }, tDa: { value: null }, tDb: { value: null },
              uCa: { value: projA.cam.position.clone() }, uCb: { value: projB.cam.position.clone() },
              uMixB: { value: 0 }, uHasB: { value: 0 }, uLamp: { value: 1 }, uHasOff: { value: 0 },
              tV: { value: null }, uFilm: { value: 0 }, uScale: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(1, 1) },
              uB0: { value: 0.004 }, uBs: { value: 1.1 } },
  vertexShader: `
    attribute vec4 surf; varying vec4 vSurf;
    uniform mat4 uVPa, uVPb; varying vec4 vPa, vPb; varying vec3 vW, vN;
    void main(){ vSurf = surf; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vPa = uVPa * w; vPb = uVPb * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform sampler2D tA, tAoff, tB, tDa, tDb; uniform float uMixB, uHasB, uLamp, uHasOff, uFilm, uB0, uBs;
    uniform sampler2D tV; uniform vec3 uCa, uCb; uniform vec2 uScale, uRes; varying vec4 vPa, vPb; varying vec3 vW, vN;
    ${RELIGHT}
    ${LOWER}
    // Surfaces are never perfectly even. This is a fine, colourless unevenness that averages out to nothing and only
    // appears once the view is close enough to show it; without it a magnified picture just looks soft.
    float grain(vec3 p, float fur){
      float near = 1.0 - smoothstep(0.00035, 0.0009, length(fwidth(p))); if (near <= 0.0 || abs(p.z - uWinZ + 0.05) < 0.002) return 1.0;
      vec2 q = p.xy * 760.0 + p.z * vec2(410.0, 760.0); return 1.0 + near * (1.0 - fur) * ((vnoise(q) - 0.5) * 0.085 + (vnoise(q * 2.7 + 9.1) - 0.5) * 0.06);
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
    float inside(vec2 uv, float w){ vec2 e = smoothstep(vec2(0.0), vec2(0.02), uv) * smoothstep(vec2(0.0), vec2(0.02), 1.0 - uv); return e.x * e.y * step(0.0, w); }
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
    void main(){
      vec2 ua = vPa.xy / vPa.w * 0.5 + 0.5, ub = vPb.xy / vPb.w * 0.5 + 0.5;
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      float ina = inside(ua, vPa.w);
      vec3 ns = dot(vN, vN) > 0.1 ? normalize(vN) : n; if (dot(ns, n) < 0.0) ns = -ns;   // smooth normal, for light only
      float fur = texture2D(tBear, ua).r * step(0.5, ina);
      // At rest by the chair the chair render is used untouched (see below), so none of the matching is needed.
      if (ina > 0.999 && distance(cameraPosition, uCa) < 0.04) {
        vec3 c = texture2D(tA, ua).rgb;
        if (uHasOff > 0.5 && uLamp < 0.999) c = mix(texture2D(tAoff, ua).rgb, c, uLamp);
        vec4 low = lower(ua, ina, vW, ns, uLamp);   // where that covers all, the picture need not be worked out
        gl_FragColor = vec4((low.a > 0.996 ? low.rgb : mix(relight(c, vW, ns, fur), low.rgb, low.a)) * grain(vW, fur), 1.0);
        return;
      }
      float inb = inside(ub, vPb.w) * uHasB;
      float ia = ina * seen(tDa, ua, vPa.w, slack(n, uCa, vPa.w, ${(2 * Math.tan(meta.camA.fov * Math.PI / 360) / 2048).toFixed(6)})), ib = inb * seen(tDb, ub, vPb.w, slack(n, uCb, vPb.w, ${(2 * Math.tan(meta.camB.fov * Math.PI / 360) / 2048).toFixed(6)}));
      vec2 ca2 = clamp(ua, 0.001, 0.999);
      vec3 ca = texture2D(tA, ca2).rgb;
      if (uHasOff > 0.5 && uLamp < 0.999) ca = mix(texture2D(tAoff, ca2).rgb, ca, uLamp);
      vec3 cb = texture2D(tB, clamp(ub, 0.001, 0.999)).rgb;
      vec3 col;
      if (uFilm > 0.5) {
        // Mid-move, the film fills only what neither still picture can see; everything else keeps the sharp stills.
        // Video pixels arrive display-encoded and the scene is worked in linear light, so they are decoded here.
        vec3 v = texture2D(tV, clamp(0.5 + (gl_FragCoord.xy / uRes - 0.5) * uScale, 0.0, 1.0)).rgb;
        v = mix(v / 12.92, pow((v + 0.055) / 1.055, vec3(2.4)), step(0.04045, v));
        // A surface a still saw almost edge-on is smeared there, so the film is the better source for it.
        ia *= smoothstep(0.12, 0.35, abs(dot(n, normalize(uCa - vW)))); ib *= smoothstep(0.12, 0.35, abs(dot(n, normalize(uCb - vW))));
        // Half-way through, the film's own wall is black (a fault in the render): there, borrow from just beside the gap.
        if (ia + ib < 0.99 && dot(v, LUMA) < 0.01) {
          bool useB = inb > 0.5 && (uMixB > 0.5 || ina < 0.02);
          vec3 near = useB ? fill(tB, tB, 1.0, tDb, ub, vPb.w, WALL) : fill(tA, tAoff, uHasOff > 0.5 ? uLamp : 1.0, tDa, ua, vPa.w, WALL);
          v = mix(near, v, smoothstep(0.004, 0.01, dot(v, LUMA)));
        }
        col = mix(v, mix(ca, cb, ib * max(uMixB, 1.0 - ia)), clamp(ia + ib, 0.0, 1.0));
      } else if (ia + ib < 0.02) {
        if (inb > 0.5 && (uMixB > 0.5 || ina < 0.02)) col = fill(tB, tB, 1.0, tDb, ub, vPb.w, cb);
        else if (ina > 0.02) col = fill(tA, tAoff, uHasOff > 0.5 ? uLamp : 1.0, tDa, ua, vPa.w, ca);
        else col = ca;
      } else {
        float wb = ib * max(uMixB, 1.0 - ia);
        col = mix(ca, cb, wb);
      }
      // standing where a render was taken, that render is exactly right as it is: use it untouched (no seams at all from the chair or on the glass)
      col = mix(col, ca, ina * (1.0 - smoothstep(0.04, 0.09, distance(cameraPosition, uCa))));
      col = mix(col, cb, inb * uMixB * (1.0 - smoothstep(0.003, 0.02, distance(cameraPosition, uCb))));
      vec4 low = lower(ua, ina, vW, ns, uLamp);
      gl_FragColor = vec4((low.a > 0.996 ? low.rgb : mix(relight(col, vW, ns, fur), low.rgb, low.a)) * grain(vW, fur), 1.0);
    }`,
  side: THREE.DoubleSide,
});

// ---------------------------------------------------------------- CRT screen (canvas → texture → tube shader)
const scr = document.createElement('canvas'); scr.width = 2048; scr.height = 1536;
const g = scr.getContext('2d'); g.scale(2, 2);   // drawn in 1024 x 768 units
const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
const desk = new Image(); desk.src = '/room/screen.jpg';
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
  g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, 1024, 768);
  if (bootT < 0) return;
  if (saver && bootT > 4) {
    sv.x += sv.vx * dt; sv.y += sv.vy * dt;
    if (sv.x < 30 || sv.x > 600) { sv.vx *= -1; sv.x = Math.max(30, Math.min(600, sv.x)); }
    if (sv.y < 150 || sv.y > 720) { sv.vy *= -1; sv.y = Math.max(150, Math.min(720, sv.y)); }
    g.fillStyle = '#ffd9a0'; sign(150, sv.x, sv.y);
    return;
  }
  if (bootT < 3.4) {
    g.fillStyle = '#fff'; sign(170, 512, 400, true);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(392, 500, 240, 6);
    g.fillStyle = '#ff6a3d'; g.fillRect(392, 500, 240 * Math.min(1, bootT / 3), 6);
  } else if (desk.complete && desk.naturalWidth) {
    g.globalAlpha = Math.min(1, (bootT - 3.4) / 0.6); g.drawImage(desk, 0, 0, 1024, 768); g.globalAlpha = 1;
  }
}
const crtMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: scrTex }, uPower: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D uTex; uniform float uPower; varying vec2 vUv;
    void main(){
      vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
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
const GONE_RUNS = [[28753, 35410], [161740, 161747], [9050, 11928], [161794, 161796], [5687, 9050], [161796, 161805], [35410, 38617], [161731, 161740], [11928, 12894], [161792, 161794]];   // globe, bag, robot, radio, what was in the box
function tidy(geo) {
  const p = geo.attributes.position, ix = geo.index.array, keep = [], where = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), -p.getZ(i), p.getY(i)]; where[i] = 1 + GONE.findIndex(([lo, hi]) => v.every((c, k) => c > lo[k] && c < hi[k])); }
  const gone = (i) => (where[ix[i]] && where[ix[i]] === where[ix[i + 1]] && where[ix[i]] === where[ix[i + 2]]) || GONE_RUNS.some(([a, b]) => i / 3 >= a && i / 3 < b);
  for (let i = 0; i < ix.length; i += 3) if (!gone(i)) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  markSurfaces(geo); geo.setIndex(keep); geo.deleteAttribute('uv');
  return toCreasedNormals(geo, 0.7);
}
let screenMesh = null, asSaved = null;
const pickables = [];
gltf.scene.traverse((o) => {
  if (!o.isMesh) return;
  if (/screen/i.test(o.name) || /screen/i.test(o.parent?.name || '')) { o.material = crtMat; screenMesh = o; }
  else { o.material = roomMat; asSaved = { attributes: o.geometry.attributes, index: o.geometry.index.clone() }; o.geometry = tidy(o.geometry); }
  pickables.push(o);
});
scene.add(gltf.scene);
scene.updateMatrixWorld(true);
// depth as seen from each projector, so a render is only used on surfaces that projector could really see
function depthFrom(cam) {
  const rt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) });
  rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
  return rt.depthTexture;
}
roomMat.uniforms.tDa.value = depthFrom(projA.cam); roomMat.uniforms.tDb.value = depthFrom(projB.cam);
const screenCenter = B(meta.screen.center), screenH = meta.screen.h;
light.uScr.value.set(screenCenter.x, screenCenter.y, meta.screen.w / 2, screenH / 2); light.uScrZ.value = screenCenter.z;
// a clean moulded edge round the glass: it hides the rim of the render, which glows with the light of another picture
const EDGE_R = 0.006, edgeMat = new THREE.MeshBasicMaterial(), edgeInMat = new THREE.MeshBasicMaterial();
function roundedRect(P, hw, hh, r) {
  const p = new P(); p.moveTo(-hw + r, -hh); p.lineTo(hw - r, -hh); p.absarc(hw - r, -hh + r, r, -Math.PI / 2, 0); p.lineTo(hw, hh - r); p.absarc(hw - r, hh - r, r, 0, Math.PI / 2);
  p.lineTo(-hw + r, hh); p.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI); p.lineTo(-hw, -hh + r); p.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5); return p;
}
function edge(inner, outer, mat, z) {
  const hw = meta.screen.w / 2, hh = screenH / 2, s = roundedRect(THREE.Shape, hw + outer, hh + outer, EDGE_R + outer);
  s.holes.push(roundedRect(THREE.Path, hw + inner, hh + inner, EDGE_R + inner));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 10), mat); m.position.copy(screenCenter); m.position.z += z; m.renderOrder = 2; scene.add(m); pickables.push(m); m.userData.screen = true;
}


// ---------------------------------------------------------------- sun, extra objects, prints
edge(0, 0.0025, edgeInMat, 0.0008); edge(0.0025, 0.0095, edgeMat, 0.0012);
const EDGE = { eve: new THREE.Color(0.135, 0.085, 0.042), day: new THREE.Color(0.52, 0.44, 0.33) };
light.uSunDir.value.copy(B(meta.sunDir)).normalize();
light.uWin.value.set(meta.window.x0, meta.window.x1, meta.window.z0, meta.window.z1);
light.uWinZ.value = -meta.window.y;
const props = createProps(renderer, scene, B(meta.lamp));
sunDepth(renderer, scene, light.uSunDir.value, light.uWin.value, light.uWinZ.value);
await Promise.race([Promise.all(['900 40px "Public Sans"', '700 40px Caveat', '150px "Mrs Saint Delafield"', '150px "Mr De Haviland"'].map((f) => document.fonts.load(f, 'Tejaswi'))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
const papers = createPapers({ scene, camera, contactShadow: props.contactShadow, play, calm: CALM, say: (words) => { document.getElementById('reading').textContent = words; document.body.classList.toggle('reading', !!words); } });
props.targets.push(...papers.targets);
const fur = createFur(scene, asSaved, projA.cam.position, roomMat.uniforms, PHONE ? 16000 : COARSE ? 40000 : 90000);
const wall = createWall(scene, 8), curtain = createCurtain(scene);
light.uGap.value = curtain.gap;

// ---------------------------------------------------------------- live atmosphere: sun shaft, dust in the beam, fairy-light glow
const SUN = B(meta.sunDir).normalize();
const W = meta.window;
const WIN = B([(W.x0 + W.x1) / 2, W.y - 0.04, (W.z0 + W.z1) / 2 + 0.1]);
const BEAM_LEN = 2.6;
const beamGroup = new THREE.Group();
const beamMat = new THREE.ShaderMaterial({
  uniforms: { uDay: light.uDay, uTime: { value: 0 }, uStrength: { value: 0.05 } },
  vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform float uTime, uStrength, uDay; varying vec3 vP;
    void main(){
      float along = vP.z / ${BEAM_LEN.toFixed(2)};
      float ex = 1.0 - smoothstep(0.10, 0.27, abs(vP.x));
      float ey = 1.0 - smoothstep(0.25, 0.48, abs(vP.y));
      float bars = 0.75 + 0.25 * smoothstep(0.02, 0.06, abs(vP.x)) * smoothstep(0.02, 0.06, abs(vP.y - 0.12));   // window cross
      float fall = smoothstep(0.0, 0.08, along) * (1.0 - smoothstep(0.35, 1.0, along));
      float shimmer = 0.85 + 0.15 * sin(vP.x * 9.0 + uTime * 0.6) * sin(vP.y * 7.0 - uTime * 0.4);
      float a = ex * ey * bars * fall * shimmer * uStrength;
      gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.93, 0.80), uDay) * a, a);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
{
  const geo = new THREE.BoxGeometry(0.56, 0.98, BEAM_LEN, 1, 1, 1); geo.translate(0, 0, BEAM_LEN / 2);
  const beam = new THREE.Mesh(geo, beamMat); beam.renderOrder = 5; beamGroup.add(beam);
  beamGroup.position.copy(WIN); beamGroup.lookAt(WIN.clone().add(SUN)); scene.add(beamGroup);
}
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

// ---------------------------------------------------------------- the push-in as a short pre-rendered film
// Moving between the two renders by re-projection always leaves thin seams where one thing passes in front of another.
// So the move itself is 48 real Blender frames along the same camera path, played as a film behind the live extras
// (screen, notes, fairy-light glow, dust), which stay in register because the page moves its camera along that path too.
const PATH = { frames: 48, fps: 24, t0: Math.tan(36 * Math.PI / 180), t1: Math.tan(meta.camB.fov * Math.PI / 360) };
let filming = false;
const films = {};
function loadFilm() {
  if (films.in || CALM) return;
  for (const dir of ['in', 'out']) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto'; v.crossOrigin = 'anonymous';
    v.src = file(`push-${dir}.mp4`); v.load();
    const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter;
    films[dir] = { v, tex, mt: 0, seen: false };
  }
}
function startFilm(dir, rate) {
  const f = films[dir];
  if (!f || f.v.readyState < 3 || f.v.error) return null;
  f.mt = 0; f.seen = false; f.failed = false;
  try { f.v.currentTime = 0; f.v.playbackRate = rate; } catch { return null; }
  if (f.v.requestVideoFrameCallback) {
    const cb = (_, md) => { f.mt = md.mediaTime; f.seen = true; if (zoom && zoom.film === f) f.v.requestVideoFrameCallback(cb); };
    f.v.requestVideoFrameCallback(cb);
  }
  const p = f.v.play(); if (p && p.catch) p.catch(() => { f.failed = true; });
  return f;
}
function filmFrame(f) {   // which rendered frame is on screen right now
  if (!f.v.requestVideoFrameCallback) { f.mt = f.v.currentTime; f.seen = f.v.currentTime > 0; }
  return Math.max(0, Math.min(PATH.frames - 1, Math.round(f.mt * PATH.fps)));
}
function showFilm(f) {
  const on = !!f;
  if (filming === on) return;
  filming = on; roomMat.uniforms.uFilm.value = on ? 1 : 0; if (on) roomMat.uniforms.tV.value = f.tex;
}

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
  return aspect >= 1 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(WIDE_FOV) / 2) / aspect)) : MAX_FOV;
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

// ---------------------------------------------------------------- post: gentle bloom, vignette, grain
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { type: THREE.HalfFloatType, samples: DPR < 1.5 ? 4 : 0 }));   // smooth edges where pixels are large; Retina does not need it and it costs a lot there
composer.setPixelRatio(DPR); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.22, 0.7, 0.82);
const sizeBloom = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => sizeBloom(w / 2, h / 2);   // a glow is soft anyway: half size looks the same and is far cheaper
composer.addPass(bloom);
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

// ---------------------------------------------------------------- handwriting on the sticky notes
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
for (const n of meta.notes || []) {
  const c = n.corners.map(B);                                   // TL, TR, BR, BL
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
props.targets.push({ k: 'robot', box: new THREE.Box3().setFromObject(boombox.bot).expandByScalar(0.004), o: boombox.bot });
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
  lighter: { tip: () => (props.lit ? 'Close the lighter' : 'Light the lighter'), run: () => { play(props.lit ? 'tap' : 'spark'); props.toggleLighter(); } },
  keys: { tip: 'Jingle the keys', run: () => { play('jingle'); props.jingle(); } },
  hourglass: { tip: 'Turn the hourglass', run: () => { if (props.turnOver()) play('flip'); } },
  boombox: radioAct, headphones: radioAct, radio_play: { tip: () => (radio.on ? 'Pause' : 'Play'), run: () => radio.toggle() },
  radio_next: { tip: 'Next song', run: () => radio.next() }, radio_prev: { tip: 'Previous song', run: () => radio.prev() },
  fairy: { tip: () => ({ on: fairy.colours ? 'Twinkle in colours' : 'Turn the string lights off', off: 'Turn the string lights on', twinkle: 'Turn the string lights off' })[fairy.mode], run: () => { play('switch'); fairy.next(); } },
  lanyard: open('About me', 'screen/#about'),
  note0: open('What I’m building now', 'screen/#cooking'),
  note1: open('Get in touch', 'screen/#contact'),
  mags: say('Blank paper', 'The next idea goes here.', 'paper'),
  bear: say('Bear', 'Head of quality. Has never rejected a design.'),
  globe: { tip: 'Spin the globe', run: () => { play('tap'); props.globe.spin(); toast('Works from anywhere with wifi.'); } },
  robot: say('Robot', 'Beep. Build passed.', 'pen'),
  alarm: { tip: 'What time is it?', run: () => { play('tap'); toast(`It is ${time.text()}.`); } },
  mug: say('Mug', 'Empty. Must be launch week.'),
  plant: say('Plant', 'Still alive. Mostly sunlight.', 'paper'),
  succulent: say('Succulent', 'Low maintenance, like good code.'),
  cube: say('Puzzle cube', 'Two sides done. Shipping the rest in v2.'),
  toybox: { tip: 'Toy box', run: () => { play('paper'); props.toys.nudge(); kick(); toast('Old prototypes live here.'); } },
  backpack: { tip: 'Backpack', run: () => { play('paper'); props.bag.nudge(); toast('Laptop, charger, spare charger.'); } },
  paper1: readPaper('paper1'), paper2: readPaper('paper2'), paper3: readPaper('paper3'),
};
['poster_destress', 'poster_ball', 'poster_reset', 'drawing0', 'drawing1', 'drawing4', 'drawing2', 'drawing3'].forEach((k, i) => {
  if (!PICTURES[i + 1]) ACT[k] = say(`Poster space ${i + 1}`, `Space ${i + 1} is free: save a picture as posters/${i + 1}.jpg`, 'paper');
});
for (let i = 0; i < 4; i++) ACT['car' + i] = say('Toy car', 'Vroom.', 'clunk');
for (const k of Object.keys(meta.hot)) if (/^floppy[0-4]/.test(k)) ACT[k] = { tip: 'Floppy disk: save my resume', run: getResume };
const hotBoxes = [];
function addHot(k, box) { const s = box.getSize(new THREE.Vector3()); hotBoxes.push({ k, box, vol: s.x * s.y * s.z }); }
const boxOf = (b) => new THREE.Box3(new THREE.Vector3(b[0][0], b[0][2], -b[1][1]), new THREE.Vector3(b[1][0], b[1][2], -b[0][1]));
for (const [k, b] of Object.entries(meta.hot)) if (ACT[k] && k !== 'robot') addHot(k, boxOf(b).expandByScalar(0.012));
for (const b of meta.bulbs) addHot('fairy', new THREE.Box3().setFromCenterAndSize(B(b), new THREE.Vector3(0.05, 0.05, 0.06)));
props.targets.push({ k: 'fairy', box: new THREE.Box3().setFromObject(fairy.plate).expandByScalar(0.006), o: fairy.plate });
addHot('window', boxOf([[0.8, 0.68, 1.0], [1.7, 0.95, 2.2]]));   // frame and glass
addHot('curtain', boxOf([[0.62, 0.66, 0.74], [1.02, 0.775, 2.36]]));  // the gathered cloth on either side
addHot('curtain', boxOf([[1.5, 0.66, 0.74], [1.9, 0.775, 2.36]]));
hotBoxes.sort((p, q) => p.vol - q.vol);
// The room is one mesh of 160,000 triangles, too many to test each time the pointer moves. For picking it is cut into
// short runs, each with its own bounds, so a ray only looks inside the few it passes through.
const runs = pickables.filter((o) => o.material === roomMat).flatMap((o) => {
  const p = o.geometry.attributes.position, size = 3 * 600, out = [];
  for (let i = 0; i < p.count; i += size) {
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(p.array.subarray(i * 3, Math.min(p.count, i + size) * 3), 3));
    g2.computeBoundingSphere(); const m = new THREE.Mesh(g2, roomMat); m.matrixWorld.copy(o.matrixWorld); out.push(m);
  }
  return out;
});
const pickFrom = [...pickables.filter((o) => o.material !== roomMat), ...runs];
const mouse = new THREE.Vector2(0, 0), ray = new THREE.Raycaster();
function pick(cx, cy) {
  if (papers.reading) return null;
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight * 2 - 1)), camera);
  const hit = ray.intersectObjects(pickFrom, false)[0], reach = hit ? hit.distance + 0.03 : Infinity;
  const p = new THREE.Vector3(), prop = props.targets.find((o) => ray.ray.intersectBox(o.box, p) && p.distanceTo(ray.ray.origin) < reach);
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
const SMALL = ['clock', 'fairy', 'keys', 'lighter', 'hourglass', 'camera', 'lamp', 'alarm', 'cube', 'boombox', 'globe', 'paper1', 'paper2', 'paper3'], PLAIN = /^(window|curtain|poster|drawing|toybox|backpack|computer|note)/;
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
const spoken = ['computer', 'window', 'curtain', 'clock', 'fairy', 'lamp', 'boombox', 'radio_next', 'camera', 'lighter', 'keys', 'hourglass', 'globe', 'paper1', 'paper2', 'paper3'].map((k) => {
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
  const th = Math.max((screenH / (small ? 0.94 : 0.84)) / 2 / d, (sw / (small ? 0.985 : 0.92)) / 2 / (d * camera.aspect));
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
const VIRTUAL_W = 1024;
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
  const f = startFilm('in', fast ? 2.4 : 1);
  zoom = { t0: performance.now(), dur: CALM ? 1 : fast ? 800 : 2000, from: f ? camPos0.clone() : camera.position.clone(), fromLook: lookTarget.clone(), to: p.pos, toLook: p.look, upFrom: camUp.clone(), upTo: UP, fovFrom: roomFov(), fovTo: p.fov, dir: 'in', film: f };
  kick();
}
function leave() {
  if (zoom || !zoomed) return;
  iframe.blur(); crt.inert = true; lastInput = performance.now();
  zoomed = false; document.body.classList.remove('zoomed'); crt.classList.remove('on'); radio.volume = 0.55;
  const f = startFilm('out', 1.3);
  zoom = { t0: performance.now(), dur: CALM ? 1 : 1500, from: camera.position.clone(), fromLook: screenCenter.clone(), to: camPos0.clone(), toLook: lookTarget.clone(), upFrom: UP, upTo: camUp.clone(), fovFrom: camera.fov, fovTo: roomFov(), dir: 'out', film: f };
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
document.getElementById('skip').addEventListener('click', (e) => { e.stopPropagation(); enter(true); });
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
loadTex(file('projB.webp')).then((t) => { roomMat.uniforms.tB.value = t; roomMat.uniforms.uHasB.value = 1; kick(); }).catch(() => {});
setTimeout(loadOff, 4000);
setTimeout(loadFilm, 1200);
// load the site into the computer ahead of time, in a quiet moment, so the first move towards it does not stumble
setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { if (!iframe) { if (!PHONE) Object.assign(crt.style, { width: '1000px', height: '750px' }); ensureIframe(); } }), 3500);

// Away from the tab, the title says so; it returns with you.
const pageTitle = document.title;
document.addEventListener('visibilitychange', () => { document.title = document.hidden ? '✦ still here, come back soon' : pageTitle; });

// ---------------------------------------------------------------- loop (stops while the live site is on the glass)
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const t0 = performance.now();
let last = t0, running = false, firstFrame = true, halfTick = false;
const look = new THREE.Vector3(), par = new THREE.Vector3();
setTimeout(() => { if (bootT < 0) { bootT = 0; power = 0.001; } }, SHOT ? 0 : 900);
setTimeout(() => { if (!zoom && !zoomed) hint.classList.add('on'); }, 2400);
if (COARSE) setTimeout(() => hint.classList.remove('on'), 9000);
let pickedAt = 0, pace = [], paceFrom = 0;
function keepPace(ms, now) {
  // idle frames are skipped on purpose, and loading or a hidden tab says nothing about speed
  if (SHOT || ms > 120 || now - t0 < 5000 || now - lastInput > 1400) { pace.length = 0; return; }
  if (pace.push(ms) < 70) return;
  const mean = pace.reduce((a, b) => a + b) / pace.length, best = pace.sort((a, b) => a - b)[7]; pace.length = 0;
  // best is close to what the display itself allows, so a 50 Hz screen is not mistaken for a slow computer
  if (mean > Math.max(17.5, best * 1.04) && DPR > 1.3 && now - paceFrom > 1500) { paceFrom = now; quality *= 0.88; sizeAll(); }
}
function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
function frame(now) {
  // while the room just sits there (no pointer movement, no camera move) the slow drift, dust and twinkle are drawn at
  // half rate: it looks the same and halves the load
  if (!SHOT && !firstFrame && !zoom && !zoomed && now - lastInput > 1500 && now - lastTurn > 200 && (halfTick = !halfTick)) { requestAnimationFrame(frame); return; }
  const before = last, dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000;
  if (bootT >= 0) { bootT += SHOT ? 6 : dt; power = Math.min(1, power + dt * 1.6); if (SHOT) power = 1; }
  saver = !zoom && !zoomed && now - lastInput > 45000;
  drawScreen(dt);
  crtMat.uniforms.uPower.value = power;
  beamMat.uniforms.uTime.value = t; dustMat.uniforms.uTime.value = t; finish.uniforms.uTime.value = t;
  if (pendingMove && now - pickedAt > 40) { pickedAt = now; setHover(pick(pendingMove[0], pendingMove[1]), pendingMove[0], pendingMove[1]); pendingMove = null; }
  keepPace(now - before, now);
  lampCur += (lampTarget - lampCur) * Math.min(1, dt * 14); if (Math.abs(lampTarget - lampCur) < 0.002) lampCur = lampTarget;
  roomMat.uniforms.uLamp.value = lampCur;
  const sky = skyAt(time.hours()), step = Math.min(1, dt * 2.6);
  dayCur += (sky.day - dayCur) * step; nightCur += (sky.night - nightCur) * step;
  sunAt(time.hours(), light.uSunAt.value); light.uSunAt.value.z *= Math.max(dayCur, (1 - nightCur) * 0.75); light.uClock.value = t;
  noonCur += (sky.day * (1 - light.uSunAt.value.z) - noonCur) * step; light.uNoon.value = noonCur;
  fairy.update(t, dt, CALM);
  curtain.update(dt, dayCur - nightCur * 0.08, (1 - dayCur) * (1 - nightCur), lampCur);   // a touch below evening: no light behind the cloth at night
  const shut = curtain.amount, room = dayCur * (1 - 0.24 * shut);   // by day the light still comes through the cloth
  light.uSky.value = dayCur; light.uNight.value = nightCur; light.uShade.value = shut; light.uDay.value = room; dustMat.uniforms.uShade.value = Math.max(shut, nightCur * 0.7);
  beamMat.uniforms.uStrength.value = (0.05 + dayCur * 0.09 + light.uSunAt.value.z * light.uSunAt.value.w * 0.10 * (1 - dayCur * 0.7)) * (1 - shut) * (1 - nightCur); bloom.strength = 0.22 - room * 0.12;
  radio.update(t, dt, room); props.update(t, dt, room, lampCur, time.date());
  if (!zoom && !zoomed) camera.updateMatrixWorld(); papers.update(t, dt, room); fur.update(camera, view.z, innerHeight * DPR); wall.update(room);
  edgeMat.color.copy(EDGE.eve).lerp(EDGE.day, light.uDay.value); edgeInMat.color.copy(edgeMat.color).multiplyScalar(0.82);
  if (zoom) {
    let k = Math.min(1, (now - zoom.t0) / zoom.dur), e = ease(k);
    if (zoom.film) {
      const f = zoom.film, fi = filmFrame(f);
      if (f.failed || (!f.seen && now - zoom.t0 > 900)) { zoom.film = null; zoom.t0 = now; k = 0; e = 0; try { f.v.pause(); } catch {} }   // no film after all: move live instead
      else {
        const p = ease((zoom.dir === 'in' ? fi : PATH.frames - 1 - fi) / (PATH.frames - 1));   // where along the chair-to-monitor path this frame was rendered
        e = zoom.dir === 'in' ? p : 1 - p;
        k = f.seen && (f.v.ended || fi >= PATH.frames - 1) ? 1 : 0;
        if (f.seen) {
          showFilm(f);
          const tf = PATH.t0 + (PATH.t1 - PATH.t0) * p;   // the lens that frame was rendered with (square)
          const th = THREE.MathUtils.lerp(Math.tan(zoom.fovFrom * D2R / 2), Math.tan(zoom.fovTo * D2R / 2), e);   // what the window shows of it
          renderer.getDrawingBufferSize(roomMat.uniforms.uRes.value);
          roomMat.uniforms.uScale.value.set(th * camera.aspect / tf, th / tf);
        }
      }
    }
    camera.position.lerpVectors(zoom.from, zoom.to, e);
    camera.up.lerpVectors(zoom.upFrom, zoom.upTo, e).normalize();      // level out on the way in, so the glass ends up a true rectangle
    setFov(2 * Math.atan(THREE.MathUtils.lerp(Math.tan(zoom.fovFrom * D2R / 2), Math.tan(zoom.fovTo * D2R / 2), e)) / D2R);
    look.lerpVectors(zoom.fromLook, zoom.toLook, e); camera.lookAt(look);
    const m = THREE.MathUtils.smoothstep(e, 0.2, 0.85);
    roomMat.uniforms.uMixB.value = zoom.dir === 'in' ? m : 1 - m;
    if (k >= 1) {
      const dir = zoom.dir, zoom_to = zoom.to, zoom_fov = zoom.fovTo; if (zoom.film) { try { zoom.film.v.pause(); } catch {} } zoom = null; showFilm(null);
      roomMat.uniforms.uMixB.value = dir === 'in' ? 1 : 0;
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
  composer.render();
  if (firstFrame) { firstFrame = false; poster.classList.add('gone'); document.getElementById('loadbar').classList.add('gone');  }
  if (live && now - revealAt > 700) { running = false; return; }
  requestAnimationFrame(frame);
}
kick();
writeNotes();
Promise.all([wall.ready, papers.ready]).then(() => { window.__ready = true; });   // for the script that takes the loading picture
showEggs();
