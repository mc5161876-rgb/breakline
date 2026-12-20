// Run with node test/launch-site.js. Serve only the static page over loopback.
// The ZIPs and game are external. Check their targets without navigating away.
import { chromium } from 'playwright'
import { version } from '../public/build.js'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { once } from 'node:events'
const server = createServer(async (req, res) => {
  try {
    const name = req.url.split('?')[0].split('/').at(-1) || 'index.html'
    if (!/^[0-9a-z.-]+$/.test(name)) throw Error()
    const data = await readFile(import.meta.dirname + '/../docs/' + name)
    res.setHeader(
      'Content-Type',
      {
        css: 'text/css',
        html: 'text/html',
        js: 'text/javascript',
        woff2: 'font/woff2',
        svg: 'image/svg+xml',
        webp: 'image/webp',
      }[name.split('.').at(-1)],
    )
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/'
const b = await chromium.launch({
  channel: process.env.BREAKLINE_BROWSER || 'chromium',
  args: ['--mute-audio'],
})
const sizes =
  '1440x900 1024x680 1366x768 1920x1080 1280x720 1600x900 816x1100 768x1024 680x390 568x320 390x844 360x740 320x560'
const problems = []
try {
  const p = await b.newPage()
  p.on('response', (r) => {
    if (r.status() >= 400)
      problems.push('HTTP ' + r.status() + ' ' + new URL(r.url()).pathname.split('/').pop())
  })
  p.on('pageerror', (e) => problems.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text().slice(0, 110))
  })
  await p.goto(url)
  await p.waitForSelector('#actions:visible')
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => i.decode()))
  })
  for (const size of sizes.split(' ')) {
    const [width, height] = size.split('x').map(Number)
    await p.setViewportSize({ width, height })
    await p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    )
    let report = await p.evaluate(() => {
      const issues = []
      if (document.documentElement.scrollWidth > innerWidth) issues.push('viewport overflow')
      for (const e of document.querySelectorAll(
        'header,main,.tiles a,a.tour,button,.button,h1,p,nav,footer',
      )) {
        const { x, right, width } = e.getBoundingClientRect()
        if (!width) continue
        if (x < 0 || right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 5)
          issues.push((e.id || e.tagName) + ' overflow ' + Math.round(right - innerWidth))
      }
      const bottom = document.querySelector('.tiles').getBoundingClientRect().bottom
      return { issues, bottom: Math.ceil(bottom) }
    })
    if (report.issues.length) problems.push([size, ...report.issues])
    console.log(size, 'feature bottom', report.bottom, report.issues)
  }
  assert.equal(
    await p.locator('#play').getAttribute('href'),
    'https://breakline-west.onrender.com/',
  )
  const host = await p.getAttribute('#play', 'href')
  assert.equal(await p.getAttribute('a.tour', 'href'), host + '?map=freighter&tour=6')
  assert.deepEqual(
    await p.locator('.tiles a').evaluateAll((items) => items.map((item) => item.href)),
    [
      host + '?map=highline&training=team',
      host + '?map=oilrig&tour',
      host + '?map=solstice&watch&swing=Undertow',
      host + '?customize',
    ],
  )
  assert.equal(
    await p.getAttribute('footer a', 'href'),
    'https://github.com/mc5161876-rgb/breakline/releases/tag/v' + version,
  )
  for (const os of ['Windows', 'Mac', 'Linux']) {
    const href = await p.getAttribute('[data-os=' + os + ']', 'href')
    assert.equal(
      href,
      'https://github.com/mc5161876-rgb/breakline/releases/download/v' +
        version +
        '/Breakline-' +
        os +
        '.zip',
    )
  }
  for (const selector of ['#help', '#more', '#other']) {
    await p.click(selector)
    await p.waitForSelector('dialog[open]')
    const bad = await p
      .locator('dialog[open]')
      .evaluate(
        (d) => d.getBoundingClientRect().right > innerWidth || d.scrollWidth > d.clientWidth,
      )
    if (bad) problems.push(selector + ' dialog overflow')
    await p.keyboard.press('Escape')
  }
  for (const [platform, agent, label, touch, matches, width] of [
    ['Win32', 'Windows NT 10.0; Win64; x64', 'Download for Windows', 0, 'Windows', 1366],
    ['Win32', 'Windows NT 10.0; Win64; x64', 'Download for Windows', 0, 'Windows', 320],
    ['MacIntel', 'Mozilla Mac OS X', 'Download for Mac', 0, 'Mac', 1440],
    ['Linux x86_64', 'Mozilla X11 Linux x86_64', 'Download for Linux', 0, 'Linux', 1280],
    ['Linux aarch64', 'Mozilla Android', 'Copy page link', 5, null, 320],
    ['iPhone', 'Mozilla iPhone', 'Copy page link', 5, null, 390],
    ['MacIntel', 'Mozilla Mac OS X', 'Copy page link', 5, null, 768],
    ['FreeBSD', 'Mozilla', 'Get the game', 0, null, 320],
  ]) {
    const p = await b.newPage({ viewport: { width, height: width > 600 ? 870 : 720 } })
    p.setDefaultTimeout(8500)
    p.on('pageerror', (e) => problems.push(e.message))
    await p.addInitScript(
      ({ platform, agent, touch }) => {
        for (const [k, v] of Object.entries({
          platform,
          userAgent: agent,
          userAgentData: null,
          maxTouchPoints: touch,
          clipboard: {
            async writeText(msg) {
              window.copied = msg
            },
          },
        }))
          Object.defineProperty(navigator, k, { value: v, configurable: true })
        window.addEventListener(
          'click',
          (e) => {
            if (e.target.closest('[data-os]')) e.preventDefault()
          },
          true,
        )
      },
      { platform, agent, touch },
    )
    await p.goto(url)
    await p.waitForSelector('#actions:visible')
    await p.evaluate(() => document.fonts.ready)
    assert.equal(await p.textContent('#downloadLabel'), label)
    const clip = await p.evaluate(() => {
      const d = document.querySelector('#downloadLabel').getBoundingClientRect(),
        r = document.querySelector('#download').getBoundingClientRect()
      return (
        d.right > r.right - 1 ||
        r.right > innerWidth ||
        document.documentElement.scrollWidth > innerWidth
      )
    })
    if (clip) problems.push('clipped ' + platform + ' width ' + width)
    if (matches)
      assert.equal(
        await p.getAttribute('#download', 'href'),
        await p.getAttribute('[data-os=' + matches + ']', 'href'),
      )
    if (touch) {
      await p.click('#download')
      await p.waitForSelector('#status:not(:empty)')
      assert.equal(await p.evaluate(() => window.copied), url)
    }
    await p.click(matches || touch ? '#other' : '#download')
    await p.waitForSelector('#platforms[open]')
    await p.click('[data-os=Linux]')
    assert.equal(await p.textContent('#downloadLabel'), 'Download for Linux')
    assert.equal(
      await p.getAttribute('#download', 'href'),
      await p.getAttribute('[data-os=Linux]', 'href'),
    )
    assert.equal(await p.getAttribute('#download', 'role'), null)
    await p.click('#more')
    await p.waitForSelector('#guide[open] #install[open]')
    assert.match(await p.textContent('#step2'), /Breakline.sh/)
    await p.click('#guide .close')
    await p.click('#help')
    await p.waitForSelector('#guide[open] #start[open]')
    await p.keyboard.press('Escape')
    await p.close()
  }
  const noJS = await b.newPage({ javaScriptEnabled: false })
  await noJS.goto(url)
  const full = await noJS.locator('noscript a').evaluateAll((a) => a.map((x) => x.href))
  assert.deepEqual(full, await p.locator('a[data-os]').evaluateAll((a) => a.map((x) => x.href)))
  console.log('8 device profiles, manual ZIP switch, mobile link copy and noscript links checked')
  assert.deepEqual(problems, [])
  console.log('All public links and controls passed')
} finally {
  await b.close()
  server.close()
}
