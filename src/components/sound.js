// Tiny click sounds, synthesised with Web Audio so no audio files ship.
// Every sound is a short burst of filtered noise and/or a falling tone.

let ctx
let noise

function audio() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null
    ctx = new Ctx()
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function envelope(ac, at, peak, dur) {
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + 0.002)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  g.connect(ac.destination)
  return g
}

function burst(ac, { at = 0, dur = 0.03, freq = 2000, q = 1, type = 'bandpass', gain = 0.3, sweepTo }) {
  const t = ac.currentTime + at
  const src = ac.createBufferSource()
  src.buffer = noise
  const filter = ac.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(freq, t)
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur)
  filter.Q.value = q
  src.connect(filter).connect(envelope(ac, t, gain, dur))
  src.start(t, Math.random() * 0.5, dur + 0.05)
}

function tone(ac, { at = 0, dur = 0.08, freq = 180, to = 90, type = 'sine', gain = 0.25 }) {
  const t = ac.currentTime + at
  const osc = ac.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  osc.connect(envelope(ac, t, gain, dur))
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

const SOUNDS = {
  // A rubber stamp pressed onto paper.
  stamp: (ac) => {
    tone(ac, { freq: 150, to: 70, dur: 0.09, gain: 0.32 })
    burst(ac, { freq: 1400, q: 0.8, dur: 0.05, gain: 0.18 })
  },
  // A lamp's rocker switch: a firm click and its echo.
  switch: (ac) => {
    burst(ac, { type: 'highpass', freq: 2600, dur: 0.012, gain: 0.55 })
    burst(ac, { at: 0.035, freq: 1800, q: 3, dur: 0.02, gain: 0.25 })
    tone(ac, { freq: 900, to: 400, dur: 0.02, gain: 0.08, type: 'triangle' })
  },
  // A retractable pen: two quick plastic ticks.
  pen: (ac) => {
    burst(ac, { freq: 4800, q: 5, dur: 0.012, gain: 0.45 })
    burst(ac, { at: 0.06, freq: 3600, q: 5, dur: 0.014, gain: 0.35 })
  },
  // A flint wheel rasp, then the flame catching.
  spark: (ac) => {
    for (let i = 0; i < 6; i += 1) burst(ac, { at: i * 0.012, freq: 6500, q: 2, dur: 0.01, gain: 0.25 })
    burst(ac, { at: 0.07, type: 'lowpass', freq: 500, sweepTo: 2400, dur: 0.4, gain: 0.22 })
  },
  // A film camera: shutter, then the wind-on.
  shutter: (ac) => {
    burst(ac, { type: 'highpass', freq: 3000, dur: 0.015, gain: 0.5 })
    burst(ac, { at: 0.05, freq: 1300, q: 2, dur: 0.04, gain: 0.35 })
    for (let i = 0; i < 5; i += 1) burst(ac, { at: 0.16 + i * 0.03, freq: 2400, q: 4, dur: 0.018, gain: 0.16 })
  },
  // A cassette deck's piano key going down.
  clunk: (ac) => {
    tone(ac, { freq: 130, to: 55, dur: 0.12, gain: 0.35 })
    burst(ac, { freq: 900, q: 1.5, dur: 0.05, gain: 0.3 })
    burst(ac, { at: 0.03, type: 'highpass', freq: 2500, dur: 0.01, gain: 0.25 })
  },
  // A radio dial: a knob click, then static tuning into a station.
  tune: (ac) => {
    burst(ac, { type: 'highpass', freq: 2200, dur: 0.012, gain: 0.4 })
    burst(ac, { at: 0.03, freq: 900, sweepTo: 3200, q: 3, dur: 0.38, gain: 0.12 })
    tone(ac, { at: 0.36, freq: 440, to: 438, dur: 0.18, gain: 0.05, type: 'triangle' })
  },
  // Between stations: a wash of static that drifts in pitch.
  static: (ac) => {
    burst(ac, { type: 'bandpass', freq: 1400, sweepTo: 4200, q: 0.5, dur: 0.6, gain: 0.16 })
    burst(ac, { at: 0.25, type: 'bandpass', freq: 3600, sweepTo: 900, q: 0.6, dur: 0.45, gain: 0.12 })
  },
  // Keys on a ring: a few bright metal clinks, slightly out of step.
  jingle: (ac) => {
    ;[0, 0.05, 0.11, 0.18, 0.27].forEach((at, i) => {
      const f = 2600 + i * 420 + Math.random() * 300
      tone(ac, { at, freq: f, to: f * 0.97, dur: 0.12, gain: 0.05, type: 'triangle' })
      burst(ac, { at, type: 'highpass', freq: 5000, dur: 0.02, gain: 0.08 })
    })
  },
  // An hourglass turned over: a wooden knock, then the hiss of falling sand.
  flip: (ac) => {
    tone(ac, { at: 0.38, freq: 220, to: 120, dur: 0.07, gain: 0.25 })
    burst(ac, { at: 0.38, freq: 1200, q: 2, dur: 0.04, gain: 0.18 })
    burst(ac, { at: 0.5, type: 'bandpass', freq: 5200, q: 0.8, dur: 0.6, gain: 0.03 })
  },
  // A light object tapped on the desk.
  tap: (ac) => {
    tone(ac, { freq: 320, to: 160, dur: 0.05, gain: 0.2 })
    burst(ac, { freq: 1500, q: 2, dur: 0.03, gain: 0.2 })
  },
  // Paper lifted and set down.
  paper: (ac) => {
    burst(ac, { freq: 3200, q: 0.6, dur: 0.16, gain: 0.12, sweepTo: 1800 })
    burst(ac, { at: 0.08, freq: 2400, q: 0.7, dur: 0.12, gain: 0.08 })
  },
}

export function play(name) {
  const ac = audio()
  if (ac && SOUNDS[name]) SOUNDS[name](ac)
}
