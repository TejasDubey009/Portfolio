// npm run check: run it before publishing. Opens the built site the way a visitor does and really clicks: the curtains, the
// lamp, the computer, every page, and the way out when the room cannot load.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { openChrome, wait } from './chrome.mjs'

const site = await preview({ preview: { port: 4199, strictPort: false }, logLevel: 'error' }), url = site.resolvedUrls.local[0]
const until = async (page, test, what) => { for (let i = 0; !(await page.run(test)); i++) { assert(i < 200, what); await wait(100) } }
const start = async (path, before) => {
  const page = await openChrome()
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false })
  await before?.(page); await page.send('Page.navigate', { url: url + path }); return page
}
const click = async ({ send }, x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }) }
const spot = async ({ run }, id) => JSON.parse(await run(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return JSON.stringify([r.x + r.width / 2, r.y + r.height / 2]) })()`))

async function room() {
  const page = await start('?time=day'), { send, run } = page
  try {
    await until(page, `document.getElementById('poster')?.classList.contains('gone')`, 'The room did not load')
    // These places are where the things stand in a 1366 x 768 window: update them when the room is rearranged.
    for (const [k, tip, x, y] of [['curtain', 'Open the curtains', 1040, 170], ['lamp', 'Switch the lamp', 440, 320]]) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await wait(1500) // the room turns after the pointer
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 1, y }); await wait(200)
      assert.equal(await run(`document.getElementById('tip').textContent`), tip)
      await click(page, x + 1, y)
      assert((await run(`localStorage.getItem('room.found') ?? ''`)).includes(k), `Clicking the ${k} did nothing`)
    }
    await click(page, ...(await spot(page, 'skip')))
    await until(page, `document.body.classList.contains('zoomed')`, 'The computer did not open')
    assert.deepEqual(page.errors, [])
  } finally { await page.close() }
}
async function missingFile() {
  const page = await start('', async ({ send }) => { await send('Network.enable'); await send('Network.setBlockedURLs', { urls: ['*room.glb*'] }) })
  try {
    await until(page, `document.getElementById('loadbar')?.classList.contains('gone')`, 'The loading bar stayed')
    await click(page, ...(await spot(page, 'skip')))
    await until(page, `location.pathname === '/screen/'`, 'Without the room, Skip did not open the portfolio')
  } finally { await page.close() }
}
async function pages() {
  const page = await start('screen/')
  try {
    for (const path of ['screen/', ...['marigold', 'kurinji', 'stillwater', 'ninefold', 'bonjour-pondy'].map((s) => `work/${s}/`)]) {
      await page.send('Page.navigate', { url: url + path })
      await until(page, `location.pathname === '/${path}' && document.getElementById('root')?.innerText.length > 200`, `/${path} stayed empty`)
    }
    assert.deepEqual(page.errors, [])
  } finally { await page.close() }
}
const results = await Promise.allSettled([room(), missingFile(), pages()])
await site.close()
for (const { reason } of results) if (reason) console.error('✗', reason.message)
if (results.some((r) => r.reason)) process.exit(1)
console.log('✓ The room, its clicks, the way out and every page work.')
process.exit()
