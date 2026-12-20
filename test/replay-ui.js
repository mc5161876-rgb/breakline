import assert from 'node:assert/strict'
import { buffer } from 'node:stream/consumers'
import { setup } from './browser.js'
import { eye, dt } from '../public/arena.js'

const { url, tab, done } = await setup()
try {
  const page = await tab(1280, 720)
  page.setDefaultTimeout(15000)
  const press = (key) => page.keyboard.press(key)
  const click = (selector) => page.click(selector)
  const view = '#replay-view'
  const snapshots = [],
    sent = [],
    downloads = []
  let connected = 0
  page.on('download', (d) => downloads.push(d))
  page.on('websocket', (ws) => {
    ws.on('framesent', ({ payload }) => sent.push(JSON.parse(payload).type))
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'welcome') connected++
      if (m.type !== 'state' || !m.challenge) return
      if (m.phase === 'live' || (m.phase === 'match' && snapshots.at(-1)?.phase === 'live'))
        snapshots.push(m)
    })
  })
  await page.addInitScript(() => {
    // Observe the output and the locally created recording tracks without
    // activating any input device or replacing the real Web Audio pipeline.
    const audit = (window.replayAudit = {
      plays: [],
      tracks: [],
      contacts: [],
      captures: [],
      inputs: 0,
    })
    const capture = HTMLCanvasElement.prototype.captureStream
    if (capture)
      HTMLCanvasElement.prototype.captureStream = function (fps) {
        const attempt = { settings: [this.width, this.height, fps] }
        audit.captures.push(attempt)
        if (audit.maxFps && fps > audit.maxFps)
          throw new DOMException('Unsupported rate', 'NotSupportedError')
        const stream = capture.call(this, fps)
        attempt.track = stream.getVideoTracks()[0]
        return stream
      }
    for (const key of ['getUserMedia', 'getDisplayMedia']) {
      if (navigator.mediaDevices?.[key])
        navigator.mediaDevices[key] = async () => {
          audit.inputs++
          throw Error('Unexpected capture permission request')
        }
    }
    const text = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
      if (typeof label === 'string' && /^(GOD BOT POV|YOUR POV) +\//.test(label))
        audit.label = label
      return text.call(this, label, ...args)
    }
    const Offline = window.OfflineAudioContext
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...rest) {
      if (!this.loop && this.buffer) {
        if (Offline && this.context instanceof Offline && this.buffer.sampleRate === 32000)
          audit.contacts.push(when)
        if (
          this.context instanceof AudioContext &&
          this.buffer.numberOfChannels === 2 &&
          this.buffer.sampleRate === 48000
        ) {
          const item = { node: this, when, offset, ended: false }
          audit.plays.push(item)
          this.addEventListener('ended', () => {
            item.ended = true
          })
        }
      }
      return start.call(this, when, offset, ...rest)
    }
    const destination = AudioContext.prototype.createMediaStreamDestination
    if (destination)
      AudioContext.prototype.createMediaStreamDestination = function () {
        const node = destination.call(this)
        audit.tracks.push(...node.stream.getAudioTracks())
        return node
      }
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args)
        window.duelSocket = this
      }
    }
  })
  await page.goto(url + '/?map=mercato&free')
  await page.waitForSelector('#challenge:visible')
  await page.evaluate(async () => {
    const { Scene, Vector3 } = await import('/three.js')
    const after = Scene.prototype.onAfterRender
    Scene.prototype.onAfterRender = function (renderer, scene, camera, ...args) {
      if (renderer.domElement.id === 'world') {
        if (this.fog) {
          const { x, y, z } = camera.position
          window.cameraPose = { x, y, z }
        } else {
          this.traverseVisible((o) => {
            if (o.name === 'Left') window.glove = o.uuid
            if (o.name === 'Tempest_Charge') {
              const gauge = new Vector3(0, 0.036, 1.554).applyMatrix4(o.matrixWorld).project(camera)
              window.gauge = {
                x: ((1 + gauge.x) * innerWidth) / 2,
                y: ((1 - gauge.y) * innerHeight) / 2,
              }
            }
            if (
              [
                'Swift',
                'Ridge',
                'Delta',
                'Tempest',
                'Karambit',
                'Surge',
                'Ember',
                'Quarry',
                'Cove',
                'Knife',
              ].includes(o.name)
            )
              window.gear = o.name
          })
        }
      }
      after.call(this, renderer, scene, camera, ...args)
    }
  })
  const gear = () =>
    page.evaluate(() => ({
      glove: window.glove,
      gear: window.gear,
      profile: localStorage.getItem('breakline.loadout'),
      mute: document.querySelector('#mute').getAttribute('aria-pressed'),
    }))
  async function image() {
    const [file] = await Promise.all([page.waitForEvent('download'), click('#save-result')])
    return buffer(await file.createReadStream())
  }
  const seek = (value) =>
    page.locator('#replay-seek').evaluate((el, value) => {
      el.value = value
      el.dispatchEvent(new Event('input'))
      return window.cameraPose
    }, value)

  const pov = async (id) => {
    assert.equal(await page.getAttribute('#replay-' + id, 'aria-pressed'), 'true')
    assert.equal(await page.locator('#replay-perspective [aria-pressed=true]').count(), 1)
  }
  await click('#challenge')
  await page.waitForSelector('#round-picker:visible')
  await press('6')
  await press('Enter')
  await page.waitForSelector('#open-replay:visible', { timeout: 60000 })
  const last = snapshots.at(-1)
  assert.equal(last.phase, 'match')
  const first = await image()
  await click('#open-loadout')
  await press('3')
  await press('x')
  await press('Enter')
  await click('#mute')
  await page.waitForFunction(() => window.gear === 'Ridge')
  const before = await gear()
  assert.ok(before.glove)
  const initialMessages = sent.length
  await click('#open-replay')
  assert(await page.isVisible(view))
  await pov('bot')
  assert.equal(await page.textContent('#replay-map'), 'Mercato')
  assert.equal(await page.textContent('#replay-speed'), '0.5×')
  assert.equal(await page.getAttribute('#replay-play', 'aria-label'), 'Pause')
  await press('Space')
  assert.equal(await page.getAttribute('#replay-play', 'aria-label'), 'Play')
  for (const id of ['menu', 'hud', 'aim', 'round-picker']) assert(await page.isHidden('#' + id))
  const bot = await gear()
  assert.equal(bot.gear, 'Tempest')
  assert.notEqual(before.glove, bot.glove)
  for (const key of ['b', 'k', 'f', 'x', 'r', '1', '2', '3', 'p', 'Shift+g']) await press(key)
  assert.deepEqual(await gear(), bot)
  assert.equal(await page.locator('dialog[open]').count(), 0)

  // The WebGL camera must match real bot snapshots and travel between them
  // at fractional positions, including backwards seeks.
  const length = Number(await page.getAttribute('#replay-seek', 'max'))
  const start = last.challenge.ticks - length
  assert.equal(length, Math.min(4 / dt, last.challenge.ticks - snapshots[0].challenge.ticks))
  const i = snapshots.findIndex((a, i) => {
    const p = a.players[1],
      q = snapshots[i + 1]?.players[1]
    return a.challenge.ticks >= start && q && Math.hypot(q.x - p.x, q.z - p.z) > 0.04
  })
  assert.ok(i >= 0)
  const a = snapshots[i],
    b = snapshots[i + 1]
  const middle = (a.challenge.ticks + b.challenge.ticks) / 2 - start
  for (const [tick, p, q] of [
    [length, last, last],
    [middle, a, b],
    [0, snapshots[0], snapshots[0]],
  ]) {
    if (tick === 0 && start !== snapshots[0].challenge.ticks) continue
    const at = await seek(tick)
    for (const k of ['x', 'y', 'z']) {
      const expected = (p.players[1][k] + q.players[1][k]) / 2 + (k === 'y' ? eye : 0)
      assert.ok(Math.abs(at[k] - expected) < 1e-5, 'Wrong camera ' + k + ' at tick ' + tick)
    }
  }
  await seek(middle)
  await page.getByRole('button', { name: 'Your POV' }).focus()
  await press('Enter')
  await pov('you')
  assert.equal(Number(await page.inputValue('#replay-seek')), middle)
  assert.equal(await page.textContent('#replay-speed'), '0.5×')
  assert.equal(await page.getAttribute('#replay-play', 'aria-label'), 'Play')
  const human = await gear()
  assert.equal(human.glove, before.glove, 'Recorded human glove')
  assert.equal(
    human.gear,
    a.appearance[0].style,
    'Recorded appearance was replaced by the menu selection',
  )
  for (const [tick, p, q] of [
    [length, last, last],
    [middle, a, b],
  ]) {
    const camera = await seek(tick)
    for (const k of ['x', 'y', 'z']) {
      const expected = (p.players[0][k] + q.players[0][k]) / 2 + (k === 'y' ? eye : 0)
      assert(Math.abs(camera[k] - expected) < 1e-5, 'Wrong human camera at ' + tick)
    }
  }
  await click('#replay-bot')
  await pov('bot')
  assert.deepEqual(await gear(), bot)
  assert.equal(Number(await page.inputValue('#replay-seek')), middle)
  await press('ArrowLeft')
  assert.equal(Number(await page.inputValue('#replay-seek')), middle - 1)
  await press('ArrowRight')
  assert.equal(Number(await page.inputValue('#replay-seek')), middle)
  await seek(length)
  assert.equal(await page.getAttribute('#replay-play', 'aria-label'), 'Play again')
  await click('#replay-play')
  await page.waitForFunction(() => document.querySelector('#replay-seek').valueAsNumber > 1)
  await press('Space')
  assert.ok(Number(await page.inputValue('#replay-seek')) < length)
  await click('#replay-speed')
  assert.equal(await page.textContent('#replay-speed'), '1×')
  for (const [width, height] of [
    [320, 640],
    [390, 780],
    [768, 1024],
    [482, 357],
    [568, 320],
    [844, 390],
    [1280, 720],
    [960, 540],
  ]) {
    await page.setViewportSize({ width, height })
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('#replay-view button:not([hidden]),#replay-clock,#replay-seek')]
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return (
            !r.width ||
            r.left < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight ||
            el.scrollWidth > el.clientWidth + 1
          )
        })
        .map((el) => el.id),
    )
    assert.deepEqual(clipped, [], 'Clipped controls at ' + width)
    await click('#replay-you')
    await pov('you')
    const layout = await page.evaluate(() => {
      const selected = document.querySelector('#replay-you')
      const style = getComputedStyle(selected)
      const tab = document.querySelector('#replay-perspective').getBoundingClientRect()
      const close = document.querySelector('#replay-close').getBoundingClientRect()
      return (
        tab.right < close.left &&
        style.color !== style.backgroundColor &&
        getComputedStyle(selected, '::before').visibility === 'visible'
      )
    })
    assert(layout, 'Perspective controls collide or selection is not marked at ' + width)
    await click('#replay-bot')
    await seek(0)
    const clear = await page.evaluate(() => {
      const { x, y } = window.gauge
      const controls = document.querySelector('.replay-controls').getBoundingClientRect()
      const reticle = document.querySelector('#replay-sight').getBoundingClientRect()
      return (
        x > 0 &&
        x < innerWidth &&
        y > 0 &&
        y < innerHeight &&
        (controls.right < x || controls.bottom < y) &&
        (controls.top > reticle.bottom || controls.bottom < reticle.top)
      )
    })
    assert(clear, 'Replay covers the charge counter or sight at ' + width)
  }
  assert.deepEqual(sent.slice(initialMessages), [])
  console.log(
    'Verified replay camera, interpolation, seeking, restart, player state and compact controls',
  )

  const setSize = async (width, height) => {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(
      ([w, h]) => {
        const canvas = document.querySelector('#world')
        return canvas.width === w && canvas.height === h
      },
      [width, height],
    )
  }
  const captures = (count = 1) =>
    page.evaluate((count) => replayAudit.captures.slice(-count).map((c) => c.settings), count)
  if (await page.isVisible('#replay-save')) {
    assert.match(await page.textContent('#replay-save'), /silent/i)
    // Reject the fast profile once and exercise cancellation on the real fallback.
    await page.evaluate(() => {
      replayAudit.maxFps = 30
    })
    await click('#replay-save')
    assert.deepEqual(await captures(2), [
      [960, 540, 60],
      [960, 540, 30],
    ])
    await page.evaluate(() => {
      delete replayAudit.maxFps
    })
    assert(await page.isDisabled('#replay-seek'))
    assert(await page.isDisabled('#replay-you'))
    assert(await page.isDisabled('#replay-bot'))
    await click('#replay-save')
    assert.match(await page.textContent('#replay-status'), /cancel/i)
    assert(await page.isEnabled('#replay-seek'))
    const [file] = await Promise.all([page.waitForEvent('download'), click('#replay-save')])
    assert.match(file.suggestedFilename(), /^Breakline-God-Bot-mercato-replay\.(mp4|webm)$/)
    assert.equal(downloads.length, 2)
    // Decode the actual download in the same browser without uploading it.
    await page.evaluate(() => {
      const input = document.createElement('input')
      input.id = 'local-file'
      input.type = 'file'
      input.hidden = true
      document.body.append(input)
    })
    await page.setInputFiles('#local-file', await file.path())
    const video = await page.evaluate(async () => {
      const file = document.querySelector('#local-file').files[0]
      const clip = document.createElement('video')
      const c = document.createElement('canvas')
      c.width = 96
      c.height = 54
      const g = c.getContext('2d', { willReadFrequently: true })
      function sample() {
        g.drawImage(clip, 0, 0, c.width, c.height)
        return g.getImageData(0, 8, 96, 40).data
      }
      clip.muted = true
      clip.src = URL.createObjectURL(file)
      try {
        await new Promise((resolve, reject) => {
          clip.onloadeddata = resolve
          clip.onerror = () => reject(Error('Clip did not decode'))
          setTimeout(() => reject(Error('Clip load timeout')), 8000)
        })
        const a = sample()
        const audio = clip.captureStream().getAudioTracks().length
        clip.playbackRate = 4
        await new Promise((resolve, reject) => {
          clip.onended = resolve
          clip.play().catch(reject)
          setTimeout(() => reject(Error('Clip playback timeout')), 8000)
        })
        const b = sample()
        let change = 0
        for (let i = 1; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 15) change++
        return {
          width: clip.videoWidth,
          height: clip.videoHeight,
          audio,
          change,
          duration: clip.currentTime,
        }
      } finally {
        URL.revokeObjectURL(clip.src)
      }
    })
    assert.deepEqual(await captures(), [[960, 540, 60]])
    assert.deepEqual([video.width, video.height, video.audio], [960, 540, 0])
    assert(video.change > 200, 'Clip frames did not change')
    assert.ok(Math.abs(video.duration - length * dt) < 1.25, 'Unexpected export duration')
    console.log('Verified silent clip and cancel', video)
  }
  await press('Escape')
  await page.waitForSelector('#record:visible')
  await page.waitForFunction(() => window.gear === 'Ridge')
  assert.deepEqual(await gear(), before)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'open-replay')
  assert.ok(first.equals(await image()), 'Replay altered the result PNG')
  assert.deepEqual(sent.slice(initialMessages), [])

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const silent = () =>
    page.waitForFunction(
      () =>
        replayAudit.plays.every((p) => p.ended || p.node.context.state === 'closed') &&
        replayAudit.tracks.every((t) => t.readyState === 'ended') &&
        replayAudit.captures.every((c) => !c.track || c.track.readyState === 'ended'),
    )
  assert.deepEqual(
    await page.evaluate(() => [replayAudit.plays.length, replayAudit.tracks.length]),
    [0, 0],
  )
  await click('#mute')
  await page.locator('#volume').evaluate((el) => {
    el.value = '47'
    el.dispatchEvent(new Event('input'))
  })
  await click('#open-replay')
  await page.waitForFunction(() => !document.querySelector('#replay-save').disabled)
  assert.equal(await page.getAttribute('#replay-play', 'aria-label'), 'Play')
  assert.equal(
    await page.evaluate(() => replayAudit.plays.length),
    0,
    'Reduced motion auto-started audio',
  )
  const hasAudio = await page.evaluate(() => !!window.OfflineAudioContext && !!window.AudioContext)
  if (hasAudio) {
    await click('#replay-play')
    await page.waitForFunction(() => replayAudit.plays.length === 1)
    assert.equal(await page.evaluate(() => replayAudit.plays[0].node.playbackRate.value), 0.5)
    await press('Space')
    await silent()
    await seek(middle)
    await click('#replay-play')
    await click('#replay-speed')
    const resumed = await page.evaluate(() => {
      const [first, last] = replayAudit.plays
      return {
        same: first.node.buffer === last.node.buffer,
        offset: last.offset,
        rate: last.node.playbackRate.value,
        contacts: replayAudit.contacts,
      }
    })
    assert.equal(resumed.same, true)
    assert(Math.abs(resumed.offset - middle * dt) < 0.0001)
    assert.equal(resumed.rate, 1)
    assert(resumed.contacts.length > 0, 'No recorded movement contact in the challenge')
    assert(resumed.contacts.every((t) => t >= 0 && t <= length * dt))
    const switchAt = await page.evaluate(() => {
      const seek = document.querySelector('#replay-seek')
      const before = seek.valueAsNumber
      document.querySelector('#replay-you').click()
      const last = replayAudit.plays.at(-1)
      return {
        before,
        after: seek.valueAsNumber,
        speed: last.node.playbackRate.value,
        offset: last.offset,
        distinct: last.node.buffer !== replayAudit.plays[0].node.buffer,
      }
    })
    assert(
      switchAt.distinct &&
        switchAt.speed === 1 &&
        switchAt.after >= switchAt.before &&
        switchAt.after - switchAt.before < 7,
    )
    assert(Math.abs(switchAt.offset - switchAt.after * dt) < 1e-5)
    await pov('you')
    await page.waitForFunction(() => replayAudit.plays.slice(0, -1).every((p) => p.ended))
    await seek(0)
    await silent()
    await click('#replay-bot')
    if (await page.isVisible('#replay-save')) {
      assert.equal((await page.textContent('#replay-save')).trim(), 'Save clip')
      const priorDownloads = downloads.length
      await setSize(2560, 1440)
      await click('#replay-save')
      await page.waitForFunction(() => replayAudit.tracks.some((t) => t.readyState === 'live'))
      assert.deepEqual(await captures(), [[1920, 1080, 60]])
      await click('#replay-save')
      await silent()
      // Also prove a local recording survives a rejected audio track and
      // that resizing during the silent retry stops all capture tracks.
      await page.evaluate(() => {
        const Recorder = (window.testRecorder = window.MediaRecorder)
        window.MediaRecorder = class extends Recorder {
          constructor(stream, options) {
            if (stream.getAudioTracks().length)
              throw new DOMException('Unsupported mix', 'NotSupportedError')
            super(stream, options)
          }
        }
      })
      await click('#replay-save')
      assert.deepEqual(await captures(3), [
        [1920, 1080, 60],
        [1920, 1080, 30],
        [1920, 1080, 30],
      ])
      await page.evaluate(() => {
        window.MediaRecorder = window.testRecorder
      })
      await setSize(960, 540)
      await silent()
      assert.match(await page.textContent('#replay-status'), /cancel/i)
      const oddSize = await page.evaluate(() =>
        MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus'),
      )
      for (const [index, id] of ['bot', 'you'].entries()) {
        const [width, height] = id === 'you' ? [1920, 1080] : oddSize ? [961, 541] : [960, 540]
        await setSize(width, height)
        await click('#replay-' + id)
        await pov(id)
        const [file] = await Promise.all([page.waitForEvent('download'), click('#replay-save')])
        await silent()
        assert.equal(
          downloads.length,
          priorDownloads + index + 1,
          'Cancelled export left an extra download',
        )
        const expected = id === 'bot' ? 'God-Bot' : 'Your-POV'
        assert(file.suggestedFilename().startsWith('Breakline-' + expected + '-mercato-replay.'))
        const label = await page.evaluate(() => replayAudit.label)
        assert(
          label.startsWith(id === 'bot' ? 'GOD BOT POV' : 'YOUR POV') &&
            label.includes('MERCATO') &&
            label.includes('1×'),
        )
        await pov(id)
        await page.setInputFiles('#local-file', await file.path())
        const mix = await page.evaluate(async (mp4) => {
          const file = document.querySelector('#local-file').files[0]
          const player = document.createElement('video')
          player.muted = true
          player.src = URL.createObjectURL(file)
          let picture
          try {
            await new Promise((resolve, reject) => {
              player.onloadeddata = resolve
              player.onerror = () => reject(Error('Combined replay did not decode'))
              setTimeout(() => reject(Error('Playback timeout')), 8000)
            })
            picture = [
              player.videoWidth,
              player.videoHeight,
              player.captureStream().getAudioTracks().length,
            ]
            // Longer keyframe intervals must still allow local MP4 seeks.
            if (mp4) {
              for (const ratio of [0.8, 0.2]) {
                const target = player.duration * ratio
                await new Promise((resolve, reject) => {
                  const timer = setTimeout(() => reject(Error('Clip seek timeout')), 5000)
                  player.onseeked = () => {
                    clearTimeout(timer)
                    resolve()
                  }
                  player.currentTime = target
                })
                if (Math.abs(player.currentTime - target) > 0.05) throw Error('Clip seek drift')
              }
            }
          } finally {
            URL.revokeObjectURL(player.src)
          }
          const ctx = new OfflineAudioContext(2, 1, 48000)
          const decoded = await ctx.decodeAudioData(await file.arrayBuffer())
          const L = decoded.getChannelData(0),
            R = decoded.getChannelData(1)
          let peak = 0,
            energy = 0,
            stereo = 0,
            tail = 0
          for (let i = 0; i < L.length; i++) {
            const p = Math.max(Math.abs(L[i]), Math.abs(R[i]))
            peak = Math.max(peak, p)
            energy += L[i] ** 2 + R[i] ** 2
            stereo += (L[i] - R[i]) ** 2
            if (i > L.length - 48000 * 0.6) tail = Math.max(tail, p)
          }
          const plays = replayAudit.plays
          const ref = plays.at(-1).node.buffer
          // Compare 10 ms energy windows against the actual rendered mix.
          // Codec priming and the stream clock can offset the first packet.
          function envelope(buffer) {
            const l = buffer.getChannelData(0),
              r = buffer.getChannelData(1)
            const bins = new Float64Array(Math.floor(buffer.length / 480))
            for (let i = 0; i < bins.length; i++) {
              let total = 0
              for (let k = i * 480; k < (i + 1) * 480; k++) total += l[k] ** 2 + r[k] ** 2
              bins[i] = Math.sqrt(total / 960)
            }
            return bins
          }
          const a = envelope(ref),
            b = envelope(decoded)
          let correlation = 0,
            delayMs,
            volume
          for (let shift = -20; shift <= 20; shift++) {
            let aa = 0,
              bb = 0,
              ab = 0
            for (let i = 0; i < a.length; i++) {
              const j = i + shift
              if (j < 0 || j >= b.length) continue
              aa += a[i] ** 2
              bb += b[j] ** 2
              ab += a[i] * b[j]
            }
            const score = ab / Math.sqrt(aa * bb)
            if (score > correlation) {
              correlation = score
              delayMs = 10 * shift
              volume = Math.sqrt(bb / aa)
            }
          }
          return {
            picture,
            correlation,
            delayMs,
            volume,
            channels: decoded.numberOfChannels,
            duration: decoded.duration,
            peak,
            tail,
            rms: Math.sqrt(energy / (L.length * 2)),
            side: Math.sqrt(stereo / L.length),
            same: plays[0].node.buffer === ref,
            inputs: replayAudit.inputs,
          }
        }, file.suggestedFilename().endsWith('.mp4'))
        assert.deepEqual(await captures(), [[width, height, 60]])
        assert.deepEqual(mix.picture, [width, height, 1])
        assert.equal(mix.channels, 2)
        assert(
          mix.correlation > 0.85 && Math.abs(mix.delayMs) < 120,
          'Replay audio timing ' + JSON.stringify(mix),
        )
        assert(Math.abs(mix.volume - 0.47) < 0.075, 'Replay volume drift ' + mix.volume)
        assert(
          mix.peak > 0.025 && mix.peak < 0.9 && mix.rms > 0.001 && mix.side > 0.0001,
          'Invalid stereo mix ' + JSON.stringify(mix),
        )
        assert(mix.tail > 0.02, 'The last event is missing')
        assert(Math.abs(mix.duration - length * dt) < 1.25)
        assert.equal(mix.same, id === 'bot')
        assert.equal(mix.inputs, 0)
        console.log(
          'Verified audible replay, pause, seek, speed, bank contacts and stereo download',
          id,
          mix,
        )
      }
      await setSize(960, 540)
    }
    await click('#replay-play')
    await page.waitForFunction(() => replayAudit.plays.some((p) => !p.ended))
    await press('Escape')
    await silent()
    await page.waitForFunction(() =>
      replayAudit.plays.every((p) => p.node.context.state === 'closed'),
    )
  } else await press('Escape')
  await page.evaluate(() => {
    window.restoreOffline = window.OfflineAudioContext
    window.OfflineAudioContext = undefined
  })
  await click('#open-replay')
  await pov('bot')
  if (await page.isVisible('#replay-save'))
    assert.match(await page.textContent('#replay-save'), /silent/i)
  await click('#replay-close')
  await page.evaluate(() => {
    window.OfflineAudioContext = window.restoreOffline
  })

  await click('#open-replay')
  assert.equal(await page.getAttribute('#replay-play', 'aria-label'), 'Play')
  assert.equal(await page.inputValue('#replay-seek'), '0')
  await click('#replay-close')
  await click('#open-replay')
  const count = downloads.length
  if (await page.isVisible('#replay-save')) await click('#replay-save')
  await page.evaluate(() => window.duelSocket.close())
  await page.waitForSelector(view, { state: 'hidden' })
  await page.waitForFunction(
    () =>
      document.querySelector('#action').textContent.toLowerCase().includes('try again') &&
      window.duelSocket.readyState === 1,
  )
  await silent()
  assert.equal(connected, 2)
  assert(await page.isHidden('#open-replay'))
  assert.equal(downloads.length, count)
  await click('#action')
  await page.waitForSelector('#round-picker:visible')
  assert.equal(await page.getAttribute('[data-pick][aria-pressed=true]', 'data-pick'), 'Ridge')
  await press('Enter')
  await page.waitForSelector('#hud:visible')
  assert.equal(await page.getAttribute('#world', 'data-look'), 'Ridge')
  assert(await page.isHidden(view))
  assert(await page.isHidden('#open-replay'))
  await page.waitForSelector('#open-replay:visible', { timeout: 60000 })
  assert.equal(downloads.length, count)
  await page.evaluate(() => {
    window.MediaRecorder = undefined
  })
  await click('#open-replay')
  assert(await page.isHidden('#replay-save'))
  assert(await page.isVisible('#replay-play'))
  await page.reload()
  await page.waitForSelector('#record:visible')
  assert(await page.isHidden(view))
  assert(await page.isHidden('#open-replay'))
  console.log(
    'Verified restored loadout, frozen result, reduced motion, reconnect, retry, unsupported recording and reload',
  )
} finally {
  await done()
}
