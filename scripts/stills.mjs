// npm run stills: retakes the pictures shown while the room loads (public/room/still-*.webp, and small/ for phones) and the
// one shown when the site is shared (public/share.jpg). Run it after changing a poster or anything else in the room.
// They show the room at its very first moment: the computer off, and the clock dark because its time cannot be known.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const wait = (ms) => new Promise((go) => setTimeout(go, ms)), home = mkdtempSync(join(tmpdir(), 'stills-'))
const site = await (await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' })).listen()
const chrome = spawn(CHROME, ['--headless=new', '--use-angle=metal', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
try {
  const at = await new Promise((ok, no) => { let said = ''; chrome.on('error', no); chrome.stderr.on('data', (d) => { said += d; const m = said.match(/ws:\/\/([^/]+)/); if (m) ok(m[1]) }) })
  const page = (await (await fetch(`http://${at}/json`)).json()).find((t) => t.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((go) => (ws.onopen = go))
  let id = 0; const open = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); open.get(m.id)?.(m.result); open.delete(m.id) }
  const send = (method, params = {}) => new Promise((go) => { open.set(++id, go); ws.send(JSON.stringify({ id, method, params })) })
  const run = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value
  await send('Page.enable')

  async function take(file, query, [width, height, deviceScaleFactor], { phone = false, quality = 62, dark = true } = {}) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: phone, screenWidth: width, screenHeight: height })
    await send('Emulation.setTouchEmulationEnabled', { enabled: phone, maxTouchPoints: 5 })
    await send('Page.navigate', { url: `${site.resolvedUrls.local[0]}?shot&${query}` })
    await wait(500)
    for (let i = 0; !(await run('!!window.__ready')); i++) { if (i > 200) throw new Error(`The room did not get ready for ${file}`); await wait(150) }
    if (dark) await run('__r.scene.traverse((o) => { const i = o.material?.map?.image; if (i?.width === 640 && i?.height === 280) o.material.color.set(0) })')
    await run(`document.head.insertAdjacentHTML('beforeend', '<style>body > *:not(canvas) { visibility: hidden !important }</style>')`)
    await wait(2000)
    const format = file.endsWith('.jpg') ? 'jpeg' : 'webp', { data } = await send('Page.captureScreenshot', { format, quality })
    writeFileSync(new URL(`../public/${file}`, import.meta.url), Buffer.from(data, 'base64'))
    console.log(file, Math.round(data.length * 0.75 / 1024) + ' kB')
  }
  for (const time of ['day', 'afternoon', 'evening', 'night']) {
    await take(`room/still-${time}.webp`, `off&time=${time}`, [1440, 1080, 1.5]) // tall: a wide window crops it the way the room itself is cropped
    await take(`room/small/still-${time}.webp`, `off&time=${time}`, [390, 844, 3], { phone: true })
  }
  await take('share.jpg', 'time=day', [1200, 630, 1], { quality: 86, dark: false })
} finally {
  chrome.kill(); await site.close(); await wait(300); rmSync(home, { recursive: true, force: true })
}
process.exit()
