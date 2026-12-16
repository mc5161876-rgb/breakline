import { loadAim, mouseLook } from './aim.js'
import { drawLens } from './focus.js'
import { drawCrosshair } from './crosshair.js'
import { crosshairMenu, menuHTML, profileHTML } from './crosshair-menu.js'

// No remote resources, executable code or page URLs in the downloaded report.
function reportHTML(meta, png) {
  const escape = (text) =>
    String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const json = encodeURIComponent(JSON.stringify(meta, null, 2))
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <title>Breakline feedback</title>
    <style>
      body{background:#101c22;color:#fcf8ee;font:16px system-ui;margin:5vw auto;padding:0 20px;max-width:1100px}
      h1{font-size:24px}a{color:#d3fb52}img{width:100%}pre,p{overflow-wrap:anywhere;white-space:pre-wrap}
    </style>
    <h1>Breakline / Build ${escape(meta.build)}</h1>
    <time>${escape(meta.time)}</time>
    <p>${escape(meta.note)}</p>
    ${png ? `<img alt="Actual game screenshot" src="${png}"><p>Actual game screenshot · Game view with crosshair, captured locally. Save the image as a PNG using your browser.</p>` : '<p>Screenshot unavailable.</p>'}
    <h2>Camera</h2><pre>${escape(JSON.stringify(meta.camera, null, 2))}</pre>
    <a href="data:application/json;charset=utf-8,${json}" download="breakline-feedback.json">Download metadata</a>`
}

export function preferences({ canvas, getPose, version, close, runningSpread }) {
  const state = loadAim()
  const panel = document.createElement('dialog')
  panel.id = 'bl-prefs'
  panel.setAttribute('aria-labelledby', 'bl-title')
  panel.innerHTML = `
    <header>
      <h2 id="bl-title"></h2>
      ${profileHTML}
      <button type="button" data-exit aria-label="Close">Esc ×</button>
    </header>
    ${menuHTML}
    <section data-feedback>
      <img alt="Actual game screenshot">
      <p data-caption></p>
      <details><summary></summary><pre></pre></details>
      <label for="bl-note">What did you notice?</label>
      <textarea id="bl-note" placeholder="Describe what you expected and what happened." rows="3"></textarea>
      <p>The report stays on your device. Nothing gets sent.</p>
      <footer>
        <button type="button" data-exit>Cancel</button>
        <button type="button" data-download class="bl-primary">Save report</button>
      </footer>
    </section>`
  document.body.append(panel)
  const find = (selector) => panel.querySelector(selector)
  const editor = crosshairMenu(panel, canvas, state, runningSpread)
  const note = find('textarea')
  let capture

  let lastBloom = 0,
    lastZoom = 1
  function draw(ctx, w, h, bloom = 0, zoom = 1) {
    lastBloom = bloom
    lastZoom = zoom
    drawLens(ctx, w, h, zoom)
    drawCrosshair(ctx, w, h, state.slots[state.selected], bloom, zoom)
  }

  function screenshot() {
    const frame = document.createElement('canvas')
    frame.width = canvas.width
    frame.height = canvas.height
    const ctx = frame.getContext('2d')
    ctx.drawImage(canvas, 0, 0)
    const w = canvas.clientWidth || frame.width
    const h = canvas.clientHeight || frame.height
    ctx.scale(frame.width / w, frame.height / h)
    draw(ctx, w, h, lastBloom, lastZoom)
    const url = frame.toDataURL('image/png')
    return url.startsWith('data:image/png') ? url : ''
  }

  function open(kind) {
    if (panel.open) return
    const feedback = kind === 'feedback'
    const mouse = kind === 'mouse'
    panel.classList.toggle('bl-editor', !feedback)
    panel.classList.toggle('bl-mouse', mouse)
    find('.bl-slots').hidden = feedback || mouse
    find('h2').textContent = feedback ? 'Playtest note' : mouse ? 'Mouse sensitivity' : 'Crosshair'
    find('[data-settings]').hidden = feedback
    find('[data-feedback]').hidden = !feedback
    if (feedback) {
      // Snapshot all moving values now, before typing and before the next frame.
      capture = {
        time: new Date().toISOString(),
        build: version,
        camera: structuredClone(getPose()),
      }
      let png = ''
      try {
        png = screenshot()
      } catch {
        /* Keep the note and camera usable. */
      }
      find('img').hidden = !png
      if (png) find('img').src = png
      find('[data-caption]').textContent = png
        ? 'Actual game screenshot · Game view with crosshair'
        : 'Screenshot unavailable. You can still save the note and camera.'
      find('details').open = false
      find('summary').textContent = 'Build ' + version + '  /  Camera details'
      find('pre').textContent = JSON.stringify(capture.camera, null, 2)
    }
    panel.showModal()
    if (feedback) note.focus()
    else {
      editor(mouse)
      find(mouse ? '#bl-sensitivity' : '[data-slot][aria-pressed="true"]').focus({
        preventScroll: true,
      })
    }
  }

  function hide() {
    panel.close()
    // With a keyboard or direct-link opener Chromium can leave the closed
    // dialog focused until the next frame, swallowing the next shortcut.
    if (panel.contains(document.activeElement)) document.activeElement.blur()
    find('img').removeAttribute('src')
    capture = null
    note.value = ''
  }
  function exit() {
    hide()
    close()
  }
  panel.addEventListener('cancel', (event) => {
    event.preventDefault()
    exit()
  })
  for (const type of ['keydown', 'keyup', 'mousedown', 'click', 'pointerdown']) {
    panel.addEventListener(type, (event) => event.stopPropagation())
  }
  for (const button of panel.querySelectorAll('[data-exit]')) button.onclick = exit
  find('[data-download]').onclick = () => {
    const html = reportHTML({ ...capture, note: note.value }, find('img').getAttribute('src'))
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
    link.download = 'breakline-' + capture.time.replace(/[:.]/g, '-') + '.html'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    exit()
  }

  return { open, draw, look: (yaw, pitch, dx, dy) => mouseLook(state, yaw, pitch, dx, dy), hide }
}
