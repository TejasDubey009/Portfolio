// Relights the baked dusk render. The room mesh only carries pictures, so daylight is worked out per pixel:
// the picture's shadows are opened up and its orange cast removed, then real sun is added wherever a ray
// traced back towards the sun leaves through the window without hitting anything.
import * as THREE from 'three'
import { sample, soon } from './prepare'

export const light = {
  uDay: { value: 0 }, // daylight in the room
  uSky: { value: 0 }, // daylight outside: the curtains do not change it
  uClock: { value: 0 }, // seconds, for drifting clouds
  uSunAt: { value: new THREE.Vector4() }, // where the sun stands in the view (x, y), its strength, and how low and red it is
  uNoon: { value: 0 }, // the sun is high and out of the window: the brightest, most even light of the day
  uMoonAt: { value: new THREE.Vector2(2.36, 2.12) },
  tMoon: { value: null },
  tTree: { value: null }, // the trees outside (trees.js)
  tLampD: { value: null }, // what the desk lamp sees, for the shadows it casts
  uLampVP: { value: new THREE.Matrix4() },
  uBulb: { value: [] }, // the string lights: where they are and what each one gives off now
  uBulbC: { value: [] },
  uFairy: { value: 0 }, // 0: exactly as rendered, 1: worked out from uBulbC
  uFairyTint: { value: 0 },
  uNight: { value: 0 }, // 1 once the sunset is over
  uShade: { value: 0 }, // how far the curtains are closed
  uGap: { value: new THREE.Vector2(0.85, 1.65) }, // the part of the window they leave open
  uSunDir: { value: new THREE.Vector3() },
  uWin: { value: new THREE.Vector4() }, // x0, x1, bottom, top
  uWinZ: { value: 0 },
  uVPs: { value: new THREE.Matrix4() },
  tSun: { value: null },
  uScr: { value: new THREE.Vector4() }, // monitor glass: centre x, y, half width, half height
  uScrZ: { value: 0 },
  uLampOn: { value: 1 }, // the desk lamp
  uFlash: { value: 0 }, // the camera's flash going off, where it is and which way it points
  uFlashP: { value: new THREE.Vector3() },
  uFlashD: { value: new THREE.Vector3(0, 0, 1) },
}

// The trees stand on a plane of their own behind the glass; their picture covers this part of it.
const TREE_AT = 0.9
export const TREES_X = [0.2, 3.4], TREES_Y = [0.55, 3.0]
// p: a spot on the plane the trees stand on. They sway a little, the crowns more than the trunks.
const TREES = /* glsl */ `
  uniform sampler2D tTree;
  vec4 treeAt(vec2 p, float blur){
    p.x += (sin(uClock * 0.7 + p.y * 2.1) + 0.5 * sin(uClock * 1.9 + p.x * 5.0)) * 0.006 * max(p.y - 0.8, 0.0);
    vec2 u = (p - vec2(${TREES_X[0].toFixed(2)}, ${TREES_Y[0].toFixed(2)})) / vec2(${(TREES_X[1] - TREES_X[0]).toFixed(2)}, ${(TREES_Y[1] - TREES_Y[0]).toFixed(2)});
    vec2 e = step(vec2(0.0), u) * step(u, vec2(1.0));
    return textureLod(tTree, u, blur) * e.x * e.y;
  }
  // how much sun comes through the crowns to p
  float leaves(vec3 p){ vec3 q = p - uSunDir * ((p.z - uWinZ + ${TREE_AT.toFixed(2)}) / uSunDir.z); return 1.0 - 0.80 * treeAt(q.xy, 3.4).a; }`

export const RELIGHT = /* glsl */ `
  uniform float uDay, uSky, uNight, uShade, uWinZ, uScrZ; uniform vec4 uScr; uniform vec2 uGap; uniform float uFlash; uniform vec3 uFlashP, uFlashD; uniform vec3 uSunDir; uniform vec4 uWin; uniform mat4 uVPs; uniform sampler2D tSun;
  uniform float uClock, uNoon, uFairy, uFairyTint; uniform vec4 uSunAt; uniform vec2 uMoonAt; uniform sampler2D tMoon; uniform vec3 uBulb[33], uBulbC[33];
  const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
  ${TREES}
  // x: sun reaching this spot with the curtains open, y: with the curtains where they are now
  vec2 sunlit(vec3 p, vec3 n){
    float nl = max(dot(n, -uSunDir), 0.0);
    float t = (p.z - uWinZ) / uSunDir.z;
    if (nl <= 0.0 || t < 0.0) return vec2(0.0);
    vec2 h = (p - uSunDir * t).xy;
    vec2 e = smoothstep(uWin.xz - 0.01, uWin.xz + 0.01, h) * (1.0 - smoothstep(uWin.yw - 0.01, uWin.yw + 0.01, h));
    if (e.x * e.y <= 0.0) return vec2(0.0);
    vec3 s = (uVPs * vec4(p + n * 0.006, 1.0)).xyz * 0.5 + 0.5;
    // soft shadow: the further away the thing that casts it, the wider its edge
    float gap = 0.0, hits = 0.0;
    for (int i = 0; i < 6; i++){
      float a = float(i) * 2.399963 + 0.7, r = sqrt((float(i) + 0.5) / 6.0) * 0.010, d = texture2D(tSun, s.xy + vec2(cos(a), sin(a)) * r).r;
      if (d < s.z - 0.0012){ gap += s.z - d; hits += 1.0; }
    }
    float wide = clamp(gap / max(hits, 1.0) * 0.045, 0.0009, 0.010), sum = 0.0;
    for (int i = 0; i < 12; i++){
      float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 12.0) * wide;
      sum += step(s.z - 0.0012, texture2D(tSun, s.xy + vec2(cos(a), sin(a)) * r).r);
    }
    float open = smoothstep(uGap.x - 0.012, uGap.x + 0.012, h.x) * (1.0 - smoothstep(uGap.y - 0.012, uGap.y + 0.012, h.x)) * step(0.002, uGap.y - uGap.x);
    return nl * e.x * e.y * sum / 12.0 * vec2(1.0, open * leaves(p));
  }
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, v = 0.0; for (int i = 0; i < 5; i++){ v += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return v; }
  // pick by the time of day: x day, y dusk, z night
  vec3 at(vec3 k, vec3 day, vec3 dusk, vec3 night){ return day * k.x + dusk * k.y + night * k.z; }
  #ifdef VIEW   // for the room itself, which holds the pane. In every other material this was most of the time it took to get ready
  // The view through the window, on a plane far outside: sky, clouds, sun, moon and stars, then two ridges of hills.
  vec3 outdoors(vec3 p){
    vec3 k = vec3(uSky, (1.0 - uSky) * (1.0 - uNight), (1.0 - uSky) * uNight);
    float h = clamp((p.y - 0.92) / 1.75, 0.0, 1.0), low = uSunAt.w, sun = uSunAt.z;
    vec3 zen = at(k, mix(vec3(0.10, 0.27, 0.62), vec3(0.15, 0.25, 0.48), low), vec3(0.17, 0.17, 0.36), vec3(0.004, 0.008, 0.024));
    vec3 mid = at(k, mix(vec3(0.27, 0.46, 0.70), vec3(0.42, 0.40, 0.46), low), vec3(0.62, 0.30, 0.34), vec3(0.010, 0.018, 0.046));
    vec3 hor = at(k, mix(vec3(0.56, 0.66, 0.74), vec3(0.78, 0.50, 0.29), low), vec3(1.00, 0.52, 0.22), vec3(0.030, 0.040, 0.075));
    vec3 c = mix(hor, mid, smoothstep(0.0, 0.42, h)); c = mix(c, zen, smoothstep(0.30, 1.0, h));
    c *= 1.0 + 0.38 * uNoon;
    vec2 sd = p.xy - uSunAt.xy; float r = length(sd);
    vec3 sc = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.62, 0.28), low);
    c += sc * sun * (exp(-r * 2.6) * 0.17 + exp(-r * 13.0) * 0.40) * mix(1.0, 0.42, uSky);
    // stars, most of them faint, a few bright and slightly coloured
    if (k.z > 0.01) {
      vec3 stars = vec3(0.0);
      for (int i = 0; i < 2; i++){
        float sz = i == 0 ? 34.0 : 13.0; vec2 g = p.xy * sz + float(i) * 17.0, id = floor(g), f = fract(g) - 0.5;
        float q = h21(id), q2 = h21(id + 31.7); vec2 o = (vec2(h21(id + 5.1), h21(id + 9.4)) - 0.5) * 0.8;
// each star flickers on its own, unevenly, the way air makes them: mostly steady, with sudden dips and glints
        float m = pow(q2, 4.0) * (i == 0 ? 0.55 : 1.7) + 0.10, a1 = vnoise(vec2(uClock * (1.6 + q * 2.4), q * 90.0)), a2 = vnoise(vec2(uClock * (4.0 + q2 * 5.0), q2 * 70.0));
        float tw = 0.10 + 1.75 * smoothstep(0.18, 0.85, a1 * 0.65 + a2 * 0.35);
        stars += mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.86, 0.70), step(0.7, h21(id + 2.2))) * step(i == 0 ? 0.925 : 0.85, q) * m * tw * exp(-dot(f - o, f - o) * (i == 0 ? 200.0 : 520.0)) * k.z * smoothstep(0.05, 0.4, h);
      }
      vec2 mu = (p.xy - uMoonAt) / 0.216 + 0.5; float mr = length(mu - 0.5) * 0.216;
      vec4 moon = texture2D(tMoon, clamp(mu, 0.0, 1.0));
      moon.rgb = pow(moon.rgb, vec3(2.2)); if (mr > 0.1077) moon = vec4(0.0);
      c = mix(c + stars, c * 0.93, moon.a * k.z) + (moon.rgb * 2.0 + vec3(0.40, 0.42, 0.48) * (exp(-mr * 13.0) * 0.12 + exp(-mr * 3.4) * 0.042)) * k.z;
    }
    // clouds: stretched flat, thin at the edges, brighter on the side towards the sun
    vec2 q = vec2(p.x * 1.15 + uClock * 0.004, p.y * 3.1 - 1.0); q += (fbm(q * 1.7 + 3.1) - 0.5) * 0.55;
    float d = fbm(q * 1.35), dl = fbm(q * 1.35 + normalize(vec2(uSunAt.x - p.x, (uSunAt.y - p.y) * 2.0) + 0.001) * 0.16);
    float cov = smoothstep(0.47, 0.74, d) * smoothstep(0.02, 0.22, h) * (k.z > 0.5 ? 0.55 : 0.9), lit = clamp(0.62 + (d - dl) * 3.4, 0.0, 1.0);
    vec3 cl = at(k, mix(mix(vec3(0.40, 0.46, 0.55), vec3(0.40, 0.31, 0.34), low), mix(vec3(0.82, 0.82, 0.81), vec3(0.88, 0.60, 0.40), low), lit), mix(vec3(0.34, 0.20, 0.30), vec3(1.0, 0.50, 0.30), lit), mix(vec3(0.010, 0.014, 0.028), vec3(0.050, 0.060, 0.090), lit));
    cl *= 1.0 + 0.30 * uNoon;
    c = mix(c, cl + sc * sun * exp(-r * 5.0) * 0.42 * mix(1.0, 0.45, uSky), cov);
    c += sc * sun * smoothstep(0.056, 0.049, r) * mix(mix(5.0, 2.4, low), 0.62, uSky) * (1.0 - cov * 0.75);
    // hills, the far one paler with haze, the near one wooded
    float f1 = 0.985 + 0.17 * (fbm(vec2(p.x * 1.25 + 4.0, 0.5)) - 0.5) * 2.0 * 0.6 + 0.010 * (vnoise(vec2(p.x * 42.0, 1.0)) - 0.5);
    float f2 = 0.845 + 0.15 * (fbm(vec2(p.x * 1.9 + 11.0, 3.5)) - 0.5) * 2.0 * 0.6 + 0.030 * pow(vnoise(vec2(p.x * 34.0, 7.0)), 1.5) + 0.014 * vnoise(vec2(p.x * 95.0, 9.0));
    float g1 = fbm(vec2(p.x * 9.0, p.y * 21.0)), g2 = fbm(vec2(p.x * 26.0, p.y * 46.0));
    vec3 far = at(k, mix(vec3(0.21, 0.33, 0.24), vec3(0.34, 0.44, 0.33), g1), mix(vec3(0.17, 0.085, 0.11), vec3(0.27, 0.13, 0.12), g1), vec3(0.0055, 0.0085, 0.017));
    far = mix(far, hor * (k.z > 0.5 ? 0.6 : 0.82), 0.44 * smoothstep(f1 - 0.24, f1, p.y) + 0.10);
    far *= 1.0 + 0.45 * uNoon;
    vec3 near = (1.0 + 0.6 * uNoon) * at(k, mix(vec3(0.045, 0.095, 0.035), vec3(0.20, 0.30, 0.10), g2 * g2 * 1.7), mix(vec3(0.030, 0.018, 0.020), vec3(0.085, 0.045, 0.030), g2), mix(vec3(0.0016, 0.0026, 0.0048), vec3(0.0045, 0.0065, 0.010), g2));
    far += sc * sun * exp(-abs(sd.x) * 2.2) * 0.10; near += sc * sun * exp(-abs(sd.x) * 2.6) * 0.035 * g2;
    c = mix(far, c, smoothstep(-0.0045, 0.0045, p.y - f1)); c = mix(near, c, smoothstep(-0.0035, 0.0035, p.y - f2));
    if (k.z > 0.01 && p.y < f2 - 0.02){ // a village: a few warm windows, not on a grid
      vec2 v = vec2(p.x * 21.0, p.y * 30.0), id = floor(v), f = fract(v) - 0.5; float q3 = h21(id + 3.0);
      c += vec3(1.0, 0.60, 0.24) * step(0.80, q3) * exp(-dot(f - (h21(id + 8.0) - 0.5) * 0.5, f - (h21(id + 8.0) - 0.5) * 0.5) * 150.0) * (0.3 + h21(id + 1.0)) * k.z;
    }
    return c;
  }
  #endif
  // The string lights are part of the picture. Their glow on the wall was measured from it, so it can be taken out
  // again and put back bulb by bulb in whatever colour and brightness each one has now.
  vec3 fairy(vec3 c, vec3 p){
    if (uFairy < 0.5 || p.z > -0.55 || p.z < -0.81 || p.y < 1.0 || p.y > 1.62 || p.x > 0.8) return c;
    int k = int(floor((p.x + 1.4368) / 0.06632 + 0.5)); float was = 0.0, near = 9.0; vec3 now = vec3(0.0), mine = vec3(0.0), hub = vec3(0.0);
    for (int j = -4; j <= 6; j++){
      int i = j < 5 ? clamp(k + j, 0, 30) : 26 + j; if (j < 5 && i != k + j) continue;
      float d = distance(p, uBulb[i]), w = exp(-pow(d / 0.0160, 0.85)) * (1.0 - smoothstep(0.16, 0.24, d));
      was += w; now += w * uBulbC[i]; if (d < near){ near = d; mine = uBulbC[i]; hub = uBulb[i]; }
    }
    if (near < 0.0125){ // the bulb itself: a frosted globe with the light in its middle, milky glass when it is off
      float b = max(mine.r, max(mine.g, mine.b)), face = clamp(dot(normalize(p - hub), normalize(cameraPosition - p)), 0.0, 1.0);
      vec3 tone = mine / max(b, 0.001), warm = vec3(1.0, 0.95, 0.85);
      vec3 hot = mix(warm, mix(tone * 0.95 + 0.02, mix(tone, vec3(1.0), 0.62) * 1.25, pow(face, 2.2)), uFairyTint);
      vec3 glass = vec3(0.070, 0.050, 0.030) * (0.45 + 0.9 * face) + vec3(0.20, 0.17, 0.12) * pow(clamp(dot(normalize(p - hub), normalize(vec3(-0.35, 0.75, 0.6))), 0.0, 1.0), 26.0);
      return mix(glass, hot, smoothstep(0.0, 0.55, b));
    }
    const vec3 LAMP = vec3(0.9780, 0.4754, 0.1004);
    vec3 bare = max(c - LAMP * was, c * mix(1.0, 0.16, smoothstep(0.0, 1.0, was * 2.2)));
    // close to a bulb the camera saw its bright rim on the wall as well; bring that down to the colour of plain wall
    if (p.z < -0.783) { float k = smoothstep(0.002, 0.09, was); bare = mix(bare, min(vec3(min(bare.r, 0.071)) * vec3(1.0, 0.29, 0.02), bare), k); }
    now *= clamp(c.r / (LAMP.r * was + 0.045), 0.12, 1.0);   // dark things, like the wire, give little of it back
    return bare + 0.9780 * now * 1.05;
  }
  // the camera's flash, falling on something of colour alb
  vec3 flashOn(vec3 alb, vec3 p, vec3 n){
    vec3 col = vec3(0.0);
    if (uFlash > 0.0){
      vec3 d = p - uFlashP; float d2 = dot(d, d); vec3 k = d / sqrt(d2 + 1e-6);
      col += alb * vec3(1.0, 1.02, 1.10) * uFlash * 1.5 * smoothstep(-0.25, 0.7, dot(k, uFlashD)) * (0.25 + 0.75 * max(-dot(n, k), 0.0)) / (0.12 + d2 * 2.2);
    }
    return col;
  }
  vec3 relight(vec3 c, vec3 p, vec3 n){
    // the monitor was rendered showing a blue sky, which left a blue glow on the plastic round the glass: make it neutral
    vec2 dd = abs(p.xy - uScr.xy) - uScr.zw;
    float rim = (1.0 - smoothstep(0.012, 0.03, max(dd.x, dd.y))) * (1.0 - smoothstep(0.03, 0.06, abs(p.z - uScrZ)));
    c = mix(c, min(dot(c, LUMA), 0.16) * vec3(1.5, 0.92, 0.45), rim);
    c = fairy(c, p);
    vec3 w = vec3((uWin.x + uWin.y) * 0.5, (uWin.z + uWin.w) * 0.5, uWinZ + 0.1) - p; // light spilling in from the whole window
    float spill = (0.45 + 0.55 * max(dot(n, normalize(w)), 0.0)) / (0.35 + dot(w, w) * 0.55);
    vec2 sun = sunlit(p, n);
    sun.y *= 1.0 - uNight; float shade = max(uShade, uNight);
    // the sunset is part of the picture, so closed curtains and nightfall have to take it back out again
    #ifdef VIEW
    bool pane = abs(p.z - uWinZ + 0.05) < 0.002 && abs(n.z) > 0.9;
    #else
    const bool pane = false;
    #endif
    bool bulb = p.z > -0.80 && p.z < -0.762 && p.y > 1.13 && p.y < 1.4 && p.x < 0.6 && min(c.r, min(c.g, c.b)) > 0.45;   // it makes its own light
    if (!pane && !bulb) c *= mix(vec3(1.0), vec3(0.42, 0.30, 0.20), smoothstep(0.0, 0.45, sun.x - sun.y)) * (1.0 - 0.82 * shade * smoothstep(0.35, 1.5, spill));
    float l = dot(c, LUMA);
    // the pane itself carries the view: it sits 5 cm into the wall
    bool outside = pane;
    vec3 eve = c * max(1.0, 0.95 * pow(l + 0.003, -0.2));
    vec3 hue = c / max(l, 0.0008) * vec3(0.72, 1.0, 1.75);
    // the darkest pixels are only compression noise, so their colour is dropped before they are brightened
    hue = mix(vec3(1.0), hue / max(dot(hue, LUMA), 0.001), 0.55 * smoothstep(0.0005, 0.006, l));
    vec3 alb = clamp(hue, 0.0, 2.2) * pow(l + 0.0007, 0.42);
    vec3 day = alb * (vec3(0.86, 0.88, 0.90) * (1.0 + 0.22 * uNoon) + mix(vec3(1.0, 0.92, 0.76) * 1.25, vec3(1.0, 0.97, 0.92) * 1.75, uNoon) * spill);
    day = (1.0 - exp(-day * 1.35)) * 0.92; // roll the highlights off, or the bright half of the desk goes flat white
    day += alb * mix(vec3(1.0, 0.84, 0.56), vec3(1.0, 0.62, 0.30), uSunAt.w) * mix(0.95, 1.35, uNoon) * sun.y;
    #ifdef VIEW
    if (outside) {
      vec3 far = cameraPosition + (p - cameraPosition) * ((uWinZ - 1.6 - cameraPosition.z) / (p.z - cameraPosition.z));
      vec3 c = outdoors(far), near = cameraPosition + (p - cameraPosition) * ((uWinZ - ${TREE_AT.toFixed(2)} - cameraPosition.z) / (p.z - cameraPosition.z));
      vec4 t = treeAt(near.xy, 0.0); if (t.a < 0.004) return c;
      vec3 q = t.rgb / t.a, k = vec3(uSky, (1.0 - uSky) * (1.0 - uNight), (1.0 - uSky) * uNight); float sunny = q.r * (0.55 + 0.45 * q.b);
      vec3 leaf = at(k, mix(vec3(0.035, 0.075, 0.018), vec3(0.34, 0.46, 0.11), sunny) * (1.0 + 0.35 * uNoon), mix(vec3(0.016, 0.012, 0.013), vec3(0.20, 0.085, 0.030), sunny * sunny), mix(vec3(0.0012, 0.0020, 0.0036), vec3(0.0060, 0.0090, 0.0150), sunny));
      vec3 bark = at(k, mix(vec3(0.045, 0.034, 0.026), vec3(0.30, 0.23, 0.17), q.r), mix(vec3(0.012, 0.008, 0.009), vec3(0.13, 0.060, 0.030), q.r), mix(vec3(0.0012, 0.0016, 0.0028), vec3(0.0050, 0.0070, 0.0120), q.r));
      return mix(c, mix(bark, leaf, q.g), t.a);
    }
    #endif
    eve += alb * vec3(0.10, 0.17, 0.34) * 0.30 * spill * uNight * (1.0 - uShade);   // moonlight
    vec3 col = mix(eve, day, uDay);
    if (!outside) col += flashOn(alb, p, n);
    return col;
  }`

const LAMP_NEAR = 0.075, LAMP_FAR = 3
// The desk lamp, for things that are not in lower.webp: what its shade lets through, down and to the front.
export const LAMPLIGHT = /* glsl */ `
  uniform float uLampOn; uniform sampler2D tLampD; uniform mat4 uLampVP;
  const vec3 LAMP_AT = vec3(-0.39966, 1.0815, -0.29415), LAMPCOLOR = vec3(0.180, 0.112, 0.052), AMBIENT = vec3(0.300, 0.150, 0.066), LAMP_DIR = vec3(0.3401, -0.8403, 0.4201);
  float lampDeep(vec2 uv){ return ${(LAMP_NEAR * LAMP_FAR).toFixed(4)} / (${LAMP_FAR.toFixed(2)} - texture2D(tLampD, uv).r * ${(LAMP_FAR - LAMP_NEAR).toFixed(4)}); }
  float lampSeen(vec3 p){ vec4 s = uLampVP * vec4(p, 1.0); return s.w <= 0.0 ? 1.0 : step(s.w - 0.006, lampDeep(s.xy / s.w * 0.5 + 0.5)); }
  // its soft shadow: first how far off the thing in between is, then an edge as wide as the bulb makes it from there
  float lampSoft(vec3 p, vec3 n){
    vec4 s = uLampVP * vec4(p + n * 0.006, 1.0); if (s.w <= 0.0) return 1.0;
    vec2 uv = s.xy / s.w * 0.5 + 0.5; float turn = 6.28318 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))), off = 0.0, hits = 0.0, sum = 0.0;
    for (int i = 0; i < 6; i++){ float a = float(i) * 2.399963 + turn, d = lampDeep(uv + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 6.0) * 0.022); if (d < s.w * 0.965 - 0.012){ off += d; hits += 1.0; } }
    if (hits < 0.5) return 1.0;
    float wide = clamp((s.w - off / hits) / (off / hits) * 0.030, 0.0015, 0.030);
    for (int i = 0; i < 12; i++){ float a = float(i) * 2.399963 + turn; sum += step(s.w * 0.965 - 0.012, lampDeep(uv + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 12.0) * wide)); }
    return sum / 12.0;
  }
  float lampAt(vec3 p, vec3 n){
    vec3 d = LAMP_AT - p; float d2 = dot(d, d); d /= sqrt(d2);
    float lit = max(dot(n, d), 0.0) * smoothstep(0.30, 0.62, dot(-d, LAMP_DIR)) / (d2 + 0.004);
    return lit > 0.001 ? lit * lampSoft(p, n) : lit;
  }`

// Only how far off things are matters here. The clipped one is for the sun.
export const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), clipped = flat.clone()
export function prepareDepths(renderer) {
  for (const many of [false, true]) soon(renderer, sample(flat, many))
  renderer.clippingPlanes = [new THREE.Plane()]
  for (const many of [false, true]) soon(renderer, sample(clipped, many))
  renderer.clippingPlanes = []
}

// What the desk lamp sees from inside its shade.
export function lampDepth(renderer, scene, size) {
  const cam = new THREE.PerspectiveCamera(140, 1, LAMP_NEAR, LAMP_FAR), rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) })
  cam.position.set(-0.39966, 1.0815, -0.29415)
  cam.up.set(0, 0, -1)
  cam.lookAt(cam.position.clone().add(new THREE.Vector3(0.34, -0.84, 0.42)))
  cam.updateMatrixWorld(true)
  scene.overrideMaterial = flat
  renderer.setRenderTarget(rt)
  renderer.render(scene, cam)
  renderer.setRenderTarget(null)
  scene.overrideMaterial = null
  light.tLampD.value = rt.depthTexture
  light.uLampVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
}

// What the sun sees. The window pane and everything beyond it are clipped away first, or they would block it.
export function sunDepth(renderer, scene, dir, win, winZ) {
  const cam = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.5, 8)
  const mid = new THREE.Vector3((win.x + win.y) / 2, (win.z + win.w) / 2, winZ)
  cam.position.copy(mid).addScaledVector(dir, -2)
  cam.lookAt(mid)
  cam.updateMatrixWorld(true)
  const rt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) })
  renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -(winZ - 0.045))]
  scene.overrideMaterial = clipped
  renderer.setRenderTarget(rt)
  renderer.render(scene, cam)
  renderer.setRenderTarget(null)
  scene.overrideMaterial = null
  renderer.clippingPlanes = []
  light.tSun.value = rt.depthTexture
  light.uVPs.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
}
