import assert from 'node:assert/strict'
import { setup } from './browser.js'

// The 60 Hz simulation reports every other tick. One seat's first pulse
// lands between reports, the other's on a report. The next pair swap roles.
const { url, tab, done } = await setup()
try {
  const page = await tab(840, 480)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route(url + '/pulse', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><input id="volume" value="0">',
    }),
  )
  await page.goto(url + '/pulse')
  const result = await page.evaluate(async () => {
    const { challengeReplay } = await import('/replay.js')
    const { shotPulse } = await import('/balance.js')
    const { cosmetics } = await import('/cosmetics.js')
    const { dt } = await import('/arena.js')
    const end = 40
    const timeline = [
      [5, 10, 15, 20, 25, 30],
      [2, 7, 12, 17, 22, 27],
    ]
    const appearance = [0, 1].map(() => ({ style: 'Delta', suppressed: false }))
    let legacy,
      checks = 0,
      samples = 0,
      seat = 0
    const kit = cosmetics()
    const scene = {
      view: {
        status: () => ({ ...appearance[seat], ...kit, knife: false }),
        setWardrobe: (wardrobe) => {
          kit.wardrobe = wardrobe
        },
        setBlades: (blade, ring) => {
          Object.assign(kit, { blade, ring })
        },
        setSeat: (id) => {
          seat = id
        },
        sidearm: false,
        knife: false,
        cancelGesture() {},
        select() {},
        setSidearm() {},
      },
      surface() {
        samples++
        return null
      },
      render(camera, other, now, kick, point, _, match) {
        const tick = Math.round((now / (dt * 1000)) * 1e8) / 1e8
        for (const [i, p] of match.players.entries()) {
          const due = timeline[i]
            .map((t) => (legacy ? Math.ceil(t / 2) * 2 : t))
            .filter((t) => t <= tick)
          const expected = due.length ? shotPulse('Delta', (tick - due.at(-1)) * dt * 1000) : 0
          if (p.shot !== due.length || Math.abs(p.kick - expected) > 1e-7)
            throw Error(JSON.stringify({ tick, i, legacy, expected, kick: p.kick, count: p.shot }))
          if (p.shot && (p.impact.point[1] !== p.shot || p.lastSuppressed !== !!(p.shot % 2)))
            throw Error('Stale pulse metadata')
          if (
            i === seat &&
            (kick !== p.kick || camera.shot !== p.shot || point !== p.impact?.point)
          )
            throw Error('Foreground pulse disagrees with the selected seat')
          if (i !== seat && other.kick !== p.kick) throw Error('Rival pulse drift')
          checks++
        }
      },
    }
    const replay = challengeReplay({ scene, world: document.createElement('canvas') })
    const control = (id) => document.querySelector('#replay-' + id)
    const seek = (t) => {
      control('seek').value = t
      control('seek').dispatchEvent(new Event('input'))
    }
    for (legacy of [false, true]) {
      for (let tick = 0; tick <= end; tick += 2) {
        const players = timeline.map((times, i) => {
          const due = times.filter((t) => t <= tick),
            shot = due.length
          return {
            x: i,
            y: 0,
            z: 0,
            yaw: 0,
            pitch: 0,
            hp: 100,
            shot,
            lastStyle: 'Delta',
            lastSuppressed: !!(shot % 2),
            impact: shot ? { point: [i, shot, 0], hit: false } : null,
            ...(!legacy ? { shotAge: shot ? tick - due.at(-1) : 0 } : {}),
          }
        })
        replay.observe({
          map: 'mercato',
          epoch: 1,
          challenge: { ticks: tick },
          phase: tick === end ? 'match' : 'live',
          players,
          appearance,
          config: {},
        })
      }
      for (const rate of [0.5, 1])
        for (const hz of [60, 120, 144]) {
          replay.open(0)
          await Promise.resolve()
          if (rate === 1) control('speed').click()
          if (hz === 120) control('you').click()
          control('play').click()
          for (let i = 0; i < Math.ceil((end * dt * hz) / rate) + 1; i++) replay.render(1 / hz)
          if (+control('seek').value !== end) throw Error('Replay did not finish')
          for (const tick of [5.25, 15, 14.75, 15.25, 20, 20.25, 27, 26, 0]) seek(tick)
          replay.hide()
        }
      // Change speed and seat mid-pulse under uneven frame times. The
      // view and marker use one playhead, with no rewind or lost frame.
      replay.open(0)
      await Promise.resolve()
      control('play').click()
      let expected = 0
      for (let frame = 0; frame < 120; frame++) {
        if (frame % 17 === 8) control('speed').click()
        if (frame === 20) control('you').click()
        if (frame === 35) control('bot').click()
        const step = [1 / 60, 1 / 90, 1 / 120][frame % 3]
        const speed = control('speed').getAttribute('aria-pressed') === 'true' ? 0.5 : 1
        expected = Math.min(end, expected + (step * speed) / dt)
        replay.render(step)
        if (Math.abs(+control('seek').value - expected) > 0.0001)
          throw Error('Changed playhead during a speed or perspective switch')
      }
      replay.reset()
    }
    return { checks, samples }
  })
  assert(result.checks > 2000)
  assert.equal(result.samples, 24, 'Surface samples must be captured once per confirmed event')
  console.log(
    'Confirmed pulse timing at half and full speed on 60/120/144 Hz timelines, both seats, seeks and legacy snapshots',
    result,
  )
} finally {
  await done()
}
