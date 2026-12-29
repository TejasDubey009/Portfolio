// Opens Google Chrome out of sight and hands back a page to steer. Used by stills.mjs and check.mjs.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export const wait = (ms) => new Promise((go) => setTimeout(go, ms))

export async function openChrome() {
  const home = mkdtempSync(join(tmpdir(), 'room-'))
  const chrome = spawn(CHROME, ['--headless=new', '--use-angle=metal', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const at = await new Promise((ok, no) => { let said = ''; chrome.on('error', no); chrome.stderr.on('data', (d) => { said += d; const m = said.match(/ws:\/\/([^/]+)/); if (m) ok(m[1]) }) })
  const page = (await (await fetch(`http://${at}/json`)).json()).find((t) => t.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((go) => (ws.onopen = go))
  let id = 0; const open = new Map(), errors = []
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    open.get(m.id)?.(m.result); open.delete(m.id)
  }
  const send = (method, params = {}) => new Promise((go) => { open.set(++id, go); ws.send(JSON.stringify({ id, method, params })) })
  const run = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value
  const close = async () => { chrome.kill(); await wait(300); rmSync(home, { recursive: true, force: true }) }
  await send('Page.enable'); await send('Runtime.enable')
  return { send, run, close, errors }
}
