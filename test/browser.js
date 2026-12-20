import { chromium } from 'playwright'
import { once } from 'node:events'
import { start } from '../server.js'
import { hostedDirectory, startOnlineGame } from '../online-game.js'
export async function setup({ wifi = false, friends = false } = {}) {
  const mode = process.env.BREAKLINE_HOSTED_TEST
  const { server, stop, prefix = '' } = friends
    ? await startOnlineGame({
        hosted: mode === '1' || mode === 'prebuilt',
        directory: mode === 'prebuilt' ? hostedDirectory : undefined,
      })
    : start(0)
  if (!friends) await once(server, 'listening')
  // A reserved .test host exercises plain HTTP restrictions while the
  // server remains bound to loopback. No Wi-Fi interface is opened in QA.
  const url =
    'http://' + (wifi ? 'breakline.test' : '127.0.0.1') + ':' + server.address().port + prefix
  const browser = await chromium.launch({
    channel: process.env.BREAKLINE_BROWSER || 'chromium',
    // The in-page Web Audio graph remains measurable. Never play QA through the host speakers.
    args: [
      '--mute-audio',
      '--enable-unsafe-swiftshader',
      ...(wifi ? ['--no-proxy-server', '--host-resolver-rules=MAP breakline.test 127.0.0.1'] : []),
    ],
  })
  const errors = []
  async function tab(w = 1100, h = 680, options = {}) {
    const p = await browser.newPage({ viewport: { width: w, height: h }, ...options })
    // Exercise realtime DSP and stream recording with a silent clock. Keep
    // the host device free even on platforms that open it for muted tabs.
    await p.addInitScript(() => {
      if (!window.AudioContext) return
      window.AudioContext = class extends AudioContext {
        constructor(options) {
          super({ ...options, sinkId: { type: 'none' } })
        }
      }
    })
    p.on('pageerror', (e) => {
      console.error(e)
      errors.push(e)
    })
    p.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text())
        console.error(m.text())
      }
    })
    return p
  }
  async function done() {
    await browser.close()
    stop()
    if (!friends) server.close()
    if (errors.length) throw Error(errors.join('\n'))
  }
  return { url, tab, done }
}
