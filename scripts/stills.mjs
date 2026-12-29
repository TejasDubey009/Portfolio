// npm run stills: retakes the pictures shown while the room loads (public/room/still-*.webp, and small/ for phones) and the
// one shown when the site is shared (public/share.jpg). Run it after changing a poster or anything else in the room.
// They show the room at its very first moment: the computer off, and the clock dark because its time cannot be known.
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { openChrome, wait } from './chrome.mjs'

const site = await (await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' })).listen()
const { send, run, close } = await openChrome()
try {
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
  await close(); await site.close()
}
process.exit()
