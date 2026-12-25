// The boombox: plays whatever is in the songs/ folder and shows it on the panel between the two speakers.
// The panel itself is the radio's own (it is part of the render); only the ink and the light behind it are drawn here,
// so it keeps the radio's colour and shading in every light.
import * as THREE from 'three'

const files = import.meta.glob('/songs/*.{mp3,m4a,wav,ogg,MP3,M4A,WAV,OGG}', { query: '?url', import: 'default', eager: true })
const SONGS = Object.keys(files).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((path) => {
  const name = path.split('/').pop().replace(/\.\w+$/, '').replace(/^\d+[\s._-]+/, '').replace(/_/g, ' ')
  const [artist, ...rest] = name.split(' - ')
  return rest.length ? { src: files[path], artist: artist.trim(), title: rest.join(' - ').trim() } : { src: files[path], artist: '', title: name.trim() }
})

const W = 640, H = 368, INK = '30,17,7', FONT = '"IBM Plex Mono", ui-monospace, monospace'

export function createRadio(scene, { position, turn, play, toast, onChange }) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.0945, 0.0543), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  screen.position.copy(position)
  screen.rotation.y = turn
  screen.renderOrder = 3
  scene.add(screen)

  const audio = new Audio()
  audio.preload = 'none'
  audio.volume = 0.55
  let index = 0, on = false, loaded = -1, analyser = null, levels = null, clock = 0, drawn = '', glow = 0
  const bars = new Array(16).fill(0)

  function listen() { // the bars follow the real sound where the browser allows it
    if (analyser || !(window.AudioContext || window.webkitAudioContext)) return
    const ac = new (window.AudioContext || window.webkitAudioContext)()
    analyser = ac.createAnalyser()
    analyser.fftSize = 128
    levels = new Uint8Array(analyser.frequencyBinCount)
    ac.createMediaElementSource(audio).connect(analyser).connect(ac.destination)
    analyser.resume = () => ac.resume()
  }
  async function start() {
    listen()
    analyser?.resume()
    if (loaded !== index) {
      audio.src = SONGS[index].src
      loaded = index
    }
    on = true
    onChange()
    const wanted = index
    try {
      await audio.play()
    } catch (e) {
      if (e.name === 'AbortError' || wanted !== index) return // skipped to another song before this one began
      on = false
      loaded = -1
      onChange()
      toast(`Could not play ${SONGS[wanted].title}.`)
    }
  }
  function stop() {
    audio.pause()
    on = false
    onChange()
  }
  const empty = () => toast('No songs yet: add them to the songs folder.')
  function toggle() {
    if (!SONGS.length) { play('static'); empty(); return }
    if (on) { play('clunk'); stop() } else { play('tune'); start() }
  }
  function skip(step) {
    if (!SONGS.length) { play('static'); empty(); return }
    play('clunk')
    index = (index + step + SONGS.length) % SONGS.length
    loaded = -1
    start()
  }
  audio.addEventListener('ended', () => {
    index = (index + 1) % SONGS.length
    loaded = -1
    start()
  })

  function icon(kind, x, y, r) {
    g.beginPath()
    const tri = (cx, d) => { g.moveTo(cx - d * r * 0.5, y - r * 0.7); g.lineTo(cx + d * r * 0.6, y); g.lineTo(cx - d * r * 0.5, y + r * 0.7); g.closePath() }
    if (kind === 'play') tri(x, 1.2)
    else if (kind === 'pause') { g.rect(x - r * 0.55, y - r * 0.7, r * 0.38, r * 1.4); g.rect(x + r * 0.17, y - r * 0.7, r * 0.38, r * 1.4) }
    else { const d = kind === 'next' ? 1 : -1; tri(x - d * r * 0.35, d); tri(x + d * r * 0.4, d); g.rect(d > 0 ? x + r * 0.95 : x - r * 1.15, y - r * 0.7, r * 0.2, r * 1.4) }
    g.fill()
  }
  function text(str, y, size, weight, colour, t) { // long names drift from side to side
    g.font = `${weight} ${size}px ${FONT}`
    g.fillStyle = colour
    const over = g.measureText(str).width - (W - 60)
    if (over <= 0) { g.textAlign = 'center'; g.fillText(str, W / 2, y); return }
    g.save()
    g.beginPath()
    g.rect(30, y - size, W - 60, size * 1.4)
    g.clip()
    g.textAlign = 'left'
    g.fillText(str, 30 - over * (0.5 - 0.5 * Math.cos(t * 0.6)), y)
    g.restore()
  }
  function draw(t) {
    const song = SONGS[index], ink = (a) => `rgba(${INK},${a})`
    g.clearRect(0, 0, W, H)
    // the light behind the panel: strongest in the middle, gone before the edge
    const back = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.56)
    back.addColorStop(0, `rgba(255,186,96,${0.2 + glow * 0.62})`)
    back.addColorStop(0.7, `rgba(236,158,70,${0.12 + glow * 0.5})`)
    back.addColorStop(1, `rgba(200,120,50,${glow * 0.28})`)
    g.fillStyle = back
    g.fillRect(0, 0, W, H)
    g.font = `600 27px ${FONT}`
    g.textAlign = 'left'
    g.fillStyle = ink(0.82)
    g.fillText(on ? 'PLAYING' : song ? 'PAUSED' : 'RADIO', 30, 46)
    g.textAlign = 'right'
    g.fillText(song ? `${index + 1}/${SONGS.length}` : '', W - 30, 46)
    text(song ? song.title : 'No songs yet', 118, 54, 600, ink(0.94), t)
    text(song ? song.artist : 'add them to songs/', 164, 31, 600, ink(0.8), t)
    for (let i = 0; i < bars.length; i++) {
      const n = Math.round(bars[i] * 5)
      for (let k = 0; k < 5; k++) {
        g.fillStyle = ink(k <= n - 1 || (k === 0 && song) ? 0.85 : 0.1)
        g.fillRect(31 + i * 36.4, 236 - k * 11, 31, 8)
      }
    }
    g.fillStyle = ink(0.18)
    g.fillRect(31, 254, W - 62, 6)
    g.fillStyle = ink(0.88)
    if (audio.duration && loaded === index) g.fillRect(31, 254, (W - 62) * (audio.currentTime / audio.duration), 6)
    icon('prev', W / 6 + 10, 312, 32)
    icon(on ? 'pause' : 'play', W / 2, 312, 38)
    icon('next', (W * 5) / 6 - 10, 312, 32)
    tex.needsUpdate = true
  }

  const zone = (uv) => (uv.x < 1 / 3 ? 'radio_prev' : uv.x > 2 / 3 ? 'radio_next' : 'radio_play')
  return {
    screen, zone, toggle,
    next: () => skip(1),
    prev: () => skip(-1),
    get on() { return on },
    set volume(v) { audio.volume = v },
    update(t, dt, day) {
      // ink takes no light, but the glow must not outshine the evening room
      screen.material.color.setScalar(0.55 + day * 0.45)
      glow += ((on ? 1 : 0) - glow) * Math.min(1, dt * 6)
      clock += dt
      if (clock < 1 / 24) return
      clock = 0
      if (on && analyser) {
        analyser.getByteFrequencyData(levels)
        for (let i = 0; i < bars.length; i++) bars[i] += (levels[Math.floor(1 + i * i * 0.13 + i * 0.6)] / 255 - bars[i]) * 0.5
      } else for (let i = 0; i < bars.length; i++) bars[i] *= 0.8
      // paused, the picture only changes while the bars are still falling
      const now = on || bars[2] > 0.01 || glow > 0.01 ? '' : `${index}${loaded}${document.fonts.status}`
      if (now && now === drawn) return
      drawn = now
      draw(t)
    },
  }
}
