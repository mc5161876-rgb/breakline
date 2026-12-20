import assert from 'node:assert/strict'
import { setup } from './browser.js'

// BREAKLINE_BROWSER=chrome node test/performance.js > /tmp/breakline-perf.json
// Run alone. Profile the real renderer without the HUD, audio or networking.
// Compare on the same driver and viewport. Timings are diagnostics, not CI gates.
const width = Number(process.env.PERF_WIDTH || 1280)
const height = Number(process.env.PERF_HEIGHT || 720)
const dpr = Number(process.env.PERF_DPR || 1)
const frames = Number(process.env.PERF_FRAMES || 90)
const rounds = Number(process.env.PERF_ROUNDS || 2)
for (const n of [width, height, frames, rounds]) assert(Number.isInteger(n) && n > 0)
assert(Number.isFinite(dpr) && dpr > 0)
const { url, tab, done } = await setup()
try {
  const page = await tab(width, height)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: dpr,
    mobile: false,
  })
  await page.route(url + '/performance', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="icon" href="data:,"><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/performance')
  const report = await page.evaluate(async (frames) => {
    const now = () => performance.now()
    const round = (n) => Math.round(n * 100) / 100
    const raf = () => new Promise((resolve) => requestAnimationFrame(() => resolve(now())))
    const start = now()
    const { makeScene, loadCenter } = await import('/scene.js')
    const { maps, armorSpots } = await import('/maps.js')
    const { eye, dt, spawn, trace } = await import('/arena.js')
    const { advanceStride } = await import('/gait.js')
    const { overview } = await import('/views.js')
    const { shotPulse } = await import('/balance.js')
    const modules = now()
    const pilot = await loadCenter()
    const api = await import('/loadout.js')
    const assets = await api.loadKit()
    const loaded = now()
    const canvas = document.querySelector('canvas')
    let renderer,
      impacts = 0
    const game = makeScene(
      canvas,
      pilot,
      {
        ...api,
        assets,
        name: 'Delta',
        suppressed: false,
        firstPerson(scene, r, ...rest) {
          renderer = r
          return api.firstPerson(scene, r, ...rest)
        },
      },
      'spillway',
      () => impacts++,
    )
    const built = now()
    const gl = renderer.getContext()
    const gpu = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    // Wait for uploads and compilation outside measured sequences. Never
    // serialize a steady-state frame with finish(), readPixels() or a query read.
    async function settle() {
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      gl.flush()
      let status
      do {
        await raf()
        status = gl.clientWaitSync(fence, 0, 0)
      } while (status === gl.TIMEOUT_EXPIRED && !gl.isContextLost())
      gl.deleteSync(fence)
      if (status === gl.WAIT_FAILED || gl.isContextLost()) throw Error('WebGL fence failed')
    }
    game.render(overview('spillway'), null, 0, 0, null, true)
    const submitted = now()
    await settle()
    const coldMs = {
      modules: round(modules - start),
      assets: round(loaded - modules),
      scene: round(built - loaded),
      lobbySubmit: round(submitted - built),
      lobbyReadyTotal: round(now() - start),
    }
    function stats(values) {
      if (!values.length) return null
      values.sort((a, b) => a - b)
      const p = (fraction) => round(values[Math.ceil(values.length * fraction) - 1])
      return {
        samples: values.length,
        mean: round(values.reduce((a, b) => a + b, 0) / values.length),
        p50: p(0.5),
        p95: p(0.95),
        p99: p(0.99),
      }
    }
    async function measure(draw) {
      const began = now()
      draw()
      const firstSubmitMs = round(now() - began)
      await settle()
      const firstReadyMs = round(now() - began)
      for (let i = 0; i < 16; i++) {
        await raf()
        draw()
      }
      const queries = [],
        cpu = [],
        pacing = [],
        timers = []
      if (gpu) gl.getParameter(gpu.GPU_DISJOINT_EXT)
      let previous = await raf()
      for (let i = 0; i < frames; i++) {
        // Advance the sample phase so regular 8- and 24-tick pulses are represented.
        const query = gpu && (i % 25) % 3 === 0 ? gl.createQuery() : null
        if (query) gl.beginQuery(gpu.TIME_ELAPSED_EXT, query)
        const t = now()
        draw()
        cpu.push(now() - t)
        if (query) {
          gl.endQuery(gpu.TIME_ELAPSED_EXT)
          queries.push(query)
        }
        const next = await raf()
        pacing.push(next - previous)
        previous = next
      }
      await settle()
      const disjoint = gpu && gl.getParameter(gpu.GPU_DISJOINT_EXT)
      for (const q of queries) {
        if (!disjoint && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
          const ns = gl.getQueryParameter(q, gl.QUERY_RESULT)
          if (ns > 0) timers.push(ns / 1e6)
        }
        gl.deleteQuery(q)
      }
      const { calls, triangles } = game.stats()
      return {
        firstSubmitMs,
        firstReadyMs,
        calls,
        triangles,
        fps: round((1000 * frames) / pacing.reduce((a, b) => a + b, 0)),
        over25ms: pacing.filter((n) => n > 25).length,
        frameMs: stats(pacing),
        submitMs: stats(cpu),
        gpuMs: stats(timers),
        disjoint,
      }
    }
    let clock = 0
    window.visit = async ({ map, epoch, team }) => {
      const before = now()
      game.setMap(map)
      const switchMs = round(now() - before)
      const { spawnX, spawnZ, dummyZ } = maps[map]
      const [p, rival] = ['Delta', 'Ember'].map((style, seat) => ({
        ...spawn(seat, map),
        hp: 100,
        shot: 0,
        lastStyle: style,
        appearance: { style, suppressed: false },
        walk: false,
        reloadProgress: 1,
        reloadTail: 0,
        cycleProgress: 1,
        swingProgress: 1,
      }))
      rival.x = -spawnX
      rival.z = dummyZ
      const state = { map, epoch, players: [p, rival], effects: [], armorSpot: armorSpots[map] }
      const others = Array.from({ length: 7 }, (_, n) => ({
        ...rival,
        seat: n + 1,
        x: rival.x + (n - 3) * 1.25,
        z: rival.z + Math.abs(n - 3) * 1.5,
      }))
      if (team) state.players = [p, ...others]
      function strafe(actor, amplitude, speed, t) {
        const x = actor.x
        actor.x = -spawnX + amplitude * Math.sin(speed * t)
        actor.vx = amplitude * speed * Math.cos(speed * t)
        advanceStride(actor, x, actor.z)
      }
      // Replay identical 60 Hz motion through the clear practice lane on every
      // visit, independent of display pacing. Both actors animate and cast shadows.
      let tick = 0
      function draw() {
        strafe(p, -0.35, 3, tick * dt)
        strafe(rival, 1.43, 3.8, tick * dt)
        p.yaw = -Math.atan2(rival.x - p.x, p.z - rival.z)
        p.pitch = -0.065
        rival.yaw = p.yaw + Math.PI
        for (const e of state.effects) e.age = 40 + ((e.age - 39) % 180)
        for (const actor of state.players) {
          const beat = (tick + 4 * actor.seat) % (state.effects.length ? 8 : 24)
          actor.kick = shotPulse(actor.lastStyle, beat * dt * 1000)
          if (!beat) {
            actor.shot++
            actor.impact = trace(actor, null, [
              0,
              -0.45,
              (actor.seat ? 1 : -1) * Math.sqrt(1 - 0.45 ** 2),
            ])
          }
        }
        if (team)
          for (let i = 0; i < others.length; i++)
            Object.assign(others[i], {
              x: rival.x + (i - 3) * 1.25,
              gait: rival.gait,
              vx: rival.vx,
            })
        tick++
        game.render(
          { ...p, y: p.y + eye },
          team ? others : rival,
          ++clock * dt * 1000,
          p.kick,
          p.impact?.point,
          false,
          state,
          dt,
        )
      }
      const initial = impacts
      const duel = await measure(draw)
      state.effects = ['smoke', 'smoke', 'molotov', 'molotov'].map((kind, i) => ({
        map,
        kind,
        owner: i % 2,
        active: true,
        x: -spawnX + (i % 2 ? 1.8 : -1.8),
        y: 0,
        z: spawnZ - (i < 2 ? 4.25 : 3.2),
        age: 40,
        life: i < 2 ? 420 : 300,
        radius: i < 2 ? 2.65 : 2.35,
      }))
      const pressure = await measure(draw)
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('WebGL error on ' + map)
      return {
        map: game.pose().map,
        team,
        switchMs,
        duel,
        pressure,
        impacts: impacts - initial,
        resources: { ...renderer.info.memory, programs: renderer.info.programs.length },
      }
    }
    return {
      browser: navigator.userAgent,
      driver: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio,
      buffer: [canvas.width, canvas.height],
      timerAvailable: !!gpu,
      coldMs,
      maps: Object.keys(maps),
      frames,
      visits: [],
    }
  }, frames)
  for (let round = 1; round <= rounds; round++) {
    for (const team of process.env.PERF_TEAMS ? [false, true] : [false])
      for (const map of process.env.PERF_MAPS?.split(',') || report.maps) {
        const visit = await page.evaluate((args) => window.visit(args), {
          map,
          team,
          epoch: report.visits.length + 1,
        })
        assert.equal(visit.map, map)
        assert(visit.impacts > 0)
        for (const pass of [visit.duel, visit.pressure]) {
          assert(pass.calls > 0 && pass.triangles > 0)
          assert.equal(pass.frameMs.samples, frames)
        }
        // Post-GC JS heap and backing stores (including ArrayBuffers), not VRAM.
        await cdp.send('HeapProfiler.collectGarbage')
        const { usedSize, backingStorageSize } = await cdp.send('Runtime.getHeapUsage')
        const mib = (n) => Math.round((n / 1024 ** 2) * 100) / 100
        report.visits.push({
          round,
          ...visit,
          heapMiB: mib(usedSize),
          backingMiB: mib(backingStorageSize),
        })
      }
  }
  if (rounds > 1) {
    report.growth = [...new Set(report.visits.map((v) => v.map))].map((map) => {
      const visits = report.visits.filter((v) => v.map === map && !v.team)
      const first = visits[0],
        last = visits.at(-1)
      return {
        map,
        heapMiB: +(last.heapMiB - first.heapMiB).toFixed(2),
        backingMiB: +(last.backingMiB - first.backingMiB).toFixed(2),
        geometries: last.resources.geometries - first.resources.geometries,
        textures: last.resources.textures - first.resources.textures,
        programs: last.resources.programs - first.resources.programs,
      }
    })
  }
  console.log(JSON.stringify(report, null, 2))
} finally {
  await done()
}
