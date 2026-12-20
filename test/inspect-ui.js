// Project the animated, exported mesh through the same foreground camera as a
// match. Include small windows, both characters, repeat input and mid-air motion.
import assert from 'node:assert/strict'
import { setup } from './browser.js'
const { url, tab, done } = await setup()
try {
  const page = await tab(1280, 720)
  await page.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(url)
  await page.evaluate(async () => {
    const kit = await import('/loadout.js'),
      T = await import('/three.js')
    const { curvedMs } = await import('/inspect.js')
    const { blades } = await import('/blade-catalog.js')
    const { strikeTick, swingTicks } = await import('/duel.js')
    const swingMs = (swingTicks * 1000) / 60,
      settle = swingMs * 1.56
    const { makeScene, loadCenter } = await import('/scene.js')
    const [assets, pilot] = await Promise.all([kit.loadKit(), loadCenter()])
    const scene = makeScene(document.querySelector('#world'), pilot, {
      ...kit,
      assets,
      name: 'Delta',
    })
    const view = scene.view,
      curved = assets.props.getObjectByName('Karambit')
    const after = T.Scene.prototype.onAfterRender
    let camera
    T.Scene.prototype.onAfterRender = function (renderer, s, cam, ...args) {
      if (s.getObjectByName('Karambit') === curved) camera = cam
      after.call(this, renderer, s, cam, ...args)
    }
    view.setKnife(true, 0, true)
    scene.render(
      { seat: 0, x: 1, y: 2, z: 3, yaw: 0, pitch: 0, on: true },
      null,
      400,
      0,
      null,
      false,
      null,
      1 / 60,
    )
    T.Scene.prototype.onAfterRender = after
    const points = [],
      corners = new Set(),
      mat = new T.Matrix4()
    let faces = 0
    curved.traverse((m) => {
      if (!m.isMesh) return
      const a = m.geometry.attributes.position,
        tide = m.geometry.attributes.tideCoord
      for (let i = 0; i < a.count; i++) {
        const v = new T.Vector3().fromBufferAttribute(a, i)
        if (v.z > 1.32) {
          if (!tide || tide.getX(i) < 0) throw Error(m.name + ' missing surface at ' + v.z)
          faces++
        }
        // Test both sides of the contour plus all extremities of the ring.
        if (v.z > 0.27 && v.z < 1.12) continue
        const k = v
          .toArray()
          .map((n) => Math.round(n * 100))
          .join(',')
        if (corners.has(k)) continue
        points.push(v)
        corners.add(k)
      }
    })
    if (faces < 300 || !camera) throw Error('incomplete first-person rig')
    window.testProjection = (seat) => {
      view.setSeat(seat)
      view.setBlades('Knife', 'Karambit', -1000)
      view.setKnife(true, -1000, true)
      const high = { x: 0, y: 0 },
        worst = {}
      let count = 0
      const t = new T.Vector3()
      function frame(now, tag, player) {
        view.draw(now, 0, 0, 1, 0, player.gait, 1, player)
        curved.updateWorldMatrix(true, false)
        mat.multiplyMatrices(camera.projectionMatrix, curved.matrixWorld)
        for (const v of points) {
          t.copy(v).applyMatrix4(mat)
          for (const key of ['x', 'y'])
            if (Math.abs(t[key]) > high[key]) {
              high[key] = Math.abs(t[key])
              worst[key] = tag
            }
        }
        count++
      }
      let start = 2000
      const runner = { on: true, seat, gait: 0, vx: 0, vz: 0, yaw: 0, pitch: 0 }
      const go = (ms, walking = false) => {
        runner.gait = ms * 0.012
        runner.walk = walking
        runner.vz = walking ? -2.52 : -5.6
        runner.vx = 0
        return runner
      }
      for (const mode of ['idle', 'walking', 'running']) {
        view.cancelGesture()
        view.inspect(start)
        for (let ms = 0; ms <= curvedMs + 220; ms += 1000 / 60) {
          frame(
            start + ms,
            mode + '@' + ms.toFixed(1),
            mode === 'idle' ? { ...runner, gait: 0, vz: 0 } : go(ms, mode === 'walking'),
          )
        }
        start += 6000
      }
      for (const when of [
        100, 190, 245, 275, 310, 343, 375, 418, 521, 670, 1750, 3390, 3900, 4075, 4120, 4175, 4215,
        4250, 4333, 4460,
      ]) {
        for (const cancel of ['swing', 'inspect']) {
          view.cancelGesture()
          view.inspect(start)
          frame(start + when, 'before ' + cancel, go(when))
          view[cancel](start + when)
          for (let ms = 0; ms <= settle; ms += 1000 / 60) {
            frame(start + when + ms, cancel + '@' + when + '+' + ms.toFixed(1), go(when + ms))
          }
          start += 6000
        }
      }
      return { high, worst, count }
    }
    // Check the rendered geometry, including the pommel, the moving rotor,
    // both sides of the long sword and the independent field-knife toss.
    window.testCollection = (seat) => {
      // Follow the actual link centres in world space. Projected crossings are
      // fine, a chain that enters a fist or runs inside a handle is not.
      function clearLinks(rig, j, k) {
        const chain = rig.getObjectByName('Undertow tether')
        const solids = []
        rig.traverseVisible((mesh) => {
          if (!mesh.isMesh) return
          if (
            ['Right', 'Left fist'].includes(mesh.parent.name) ||
            mesh.name === 'Undertow hilt' ||
            mesh.name === 'Undertow edge'
          ) {
            mesh.updateWorldMatrix(true, false)
            solids.push(mesh)
          }
        })
        chain.updateWorldMatrix(true, false)
        const ray = new T.Raycaster()
        const point = new T.Vector3()
        for (let i = 0; i < chain.count; ++i) {
          chain.getMatrixAt(i, mat)
          point.setFromMatrixPosition(mat).applyMatrix4(chain.matrixWorld)
          if (i) {
            ray.far = point.distanceTo(ray.ray.origin)
            ray.ray.direction.subVectors(point, ray.ray.origin).normalize()
            const hit = ray.intersectObjects(solids, false)[0]
            if (hit)
              throw Error(
                'Link ' + i + ' entered ' + hit.object.parent.name + ' at ' + k + ' on stroke ' + j,
              )
          }
          ray.ray.origin.copy(point)
        }
      }

      const results = []
      const project = new T.Vector3()
      // Compare the actual projected samples in units of half screen
      // height. Use the deformed glove and moving parts of folding blades.
      function nearest(target, meshes) {
        let best = Infinity
        const p = new T.Vector3()
        for (const m of meshes) {
          m.updateWorldMatrix(true, false)
          mat.multiplyMatrices(camera.projectionMatrix, m.matrixWorld)
          for (let i = 0; i < m.geometry.attributes.position.count; i++) {
            m.getVertexPosition(i, p).applyMatrix4(mat)
            const dx = (target.x - p.x) * camera.aspect
            const dy = target.y - p.y
            best = Math.min(best, dx * dx + dy * dy)
          }
        }
        return Math.sqrt(best)
      }
      function attached(effect, vertex, meshes) {
        const m = assets.props.parent.getObjectByName(effect)
        if (!m.visible) throw Error('Missing ' + effect + ' for ' + meshes[0].name)
        project.fromBufferAttribute(m.geometry.attributes.position, vertex)
        m.localToWorld(project).project(camera)
        const gap = nearest(project, meshes)
        if (gap > 0.022) throw Error(effect + ' separated from ' + meshes[0].name + ' by ' + gap)
      }
      // A gap in world space can still project both edges onto the
      // same pixels. Check screen axes and diagonals during the cut.
      function silhouette(root) {
        const bounds = new T.Box2(),
          diagonal = new T.Box2()
        root.updateWorldMatrix(true, true)
        root.traverseVisible((m) => {
          if (!m.isMesh) return
          const points = m.geometry.attributes.position
          for (let i = 0; i < points.count; i++) {
            project.fromBufferAttribute(points, i).applyMatrix4(m.matrixWorld).project(camera)
            const x = project.x * innerWidth,
              y = project.y * innerHeight
            bounds.expandByPoint(project.set(x, y, 0))
            diagonal.expandByPoint(project.set(x + y, x - y, 0))
          }
        })
        if (bounds.isEmpty()) throw Error('Missing blade ' + root.name)
        return [bounds, diagonal]
      }
      const runner = { on: true, seat, vx: 0, vz: -5.6, yaw: 0, pitch: 0, gait: 0 }
      view.setSeat(seat)
      let start = 200000
      for (const { id, curved: ring } of blades) {
        const model = assets.props.getObjectByName(id)
        const parts = []
        model.traverse((m) => {
          if (m.isMesh && m.parent.name !== 'Shear hook') parts.push(m)
        })
        view.setBlades(id, id, start - 750)
        view.setKnife(true, start - 600, ring)
        view.inspect(start)
        let worst = 0,
          when,
          count = 0,
          partner
        function verify(ms, tag) {
          runner.gait = ms * 0.012
          view.draw(start + ms, 0, 0, 1, 0, runner.gait, 1, runner)
          model.updateWorldMatrix(true, true)
          if (
            tag === 'inspect' &&
            ((id === 'Orbit' && Math.abs(ms - 2355) < 8) ||
              (id === 'Talon' && Math.abs(ms - 3385) < 8))
          ) {
            // The second sparkle should stay on the curved edge.
            attached('Edge glint', 34, parts)
          }
          if (id === 'Undertow' || id === 'Shear') {
            const rig = assets.props.parent
            if (!partner) {
              partner =
                id === 'Undertow'
                  ? rig.getObjectByName('Paired arm').getObjectByName('Undertow')
                  : rig.getObjectByName('Shear arm').getObjectByName('Shear hook')
              partner.traverse((m) => {
                if (m.isMesh) parts.push(m)
              })
            }
            partner.updateWorldMatrix(true, true)
            const chain = rig.getObjectByName('Undertow tether')
            if (id === 'Shear' && chain?.visible) throw Error('Unlinked blades inherited the chain')
            if (
              id === 'Undertow' &&
              (!chain.visible ||
                chain.count < 45 ||
                !chain.instanceMatrix.array.every(Number.isFinite))
            )
              throw Error('Invalid chain while ' + tag + ' at ' + ms)
          }
          if (!model.visible || !model.matrixWorld.elements.every(Number.isFinite))
            throw Error(id + ' invalid pose at ' + ms)
          // Large chopping and sword tips intentionally pass beyond
          // the top and side on a swing. Keep the entire hilt on screen
          // and keep checking every vertex throughout all inspections.
          const longCut = tag === 'strike' && ['Sabre', 'Crescent', 'Machete'].includes(id)
          if (longCut) {
            model.getWorldPosition(project).project(camera)
            if (Math.max(Math.abs(project.x), Math.abs(project.y)) >= 1)
              throw Error(id + ' grip left the frame during ' + ms + ' ' + JSON.stringify(project))
          }
          for (const mesh of parts) {
            const vertices = mesh.geometry.attributes.position
            mat.multiplyMatrices(camera.projectionMatrix, mesh.matrixWorld)
            for (let i = 0; i < vertices.count; i++) {
              if (longCut && Math.abs(vertices.getZ(i)) > 1.19) continue
              project.fromBufferAttribute(vertices, i).applyMatrix4(mat)
              const radius = Math.max(Math.abs(project.x), Math.abs(project.y))
              if (radius > worst) {
                worst = radius
                when = tag + '@' + ms.toFixed(1)
              }
            }
          }
          count++
        }
        for (let t = 0; t <= curvedMs; t += 1000 / 60) verify(t, 'inspect')
        for (const at of [275, 1650, 3050, 4225]) {
          start += 6500
          view.inspect(start)
          verify(at, 'before')
          view.inspect(start + at)
          for (let t = 0; t <= 180; t += 1000 / 60) verify(at + t, 'repeat')
          view.swing(start + at + 183)
          for (let t = 0; t <= settle; t += 1000 / 60) verify(at + 183 + t, 'strike')
        }
        if (id === 'Shear') {
          view.cancelGesture()
          start += 6500
          view.inspect(start)
          const first = model.getObjectByName('Shear long')
          const centres = () => Array.from({ length: 17 }, () => new T.Vector3())
          const a = centres(),
            b = centres()
          function path(item, line) {
            item.updateWorldMatrix(true, false)
            line.forEach((p, i) => {
              const t = i / (line.length - 1)
              p.set(0, -0.19 * Math.sin(Math.PI * t) + 0.51 * t ** 3, 4.93 * t).applyMatrix4(
                item.matrixWorld,
              )
            })
          }
          for (let i = 0; i < first.children.length; i++) {
            const x = first.children[i],
              y = partner.children[i]
            if (x.geometry !== y.geometry || x.material !== y.material)
              throw Error('Mismatched paired blade geometry or paint')
          }
          for (let ms = 0; ms < curvedMs; ms += 1000 / 120) {
            view.draw(start + ms, 0, 0, 1, 0)
            path(model, a)
            path(partner, b)
            for (let i = 0; i < a.length; i++) {
              if (
                a[i].x < 0.1 ||
                b[i].x > -0.1 ||
                Math.hypot(a[i].x + b[i].x, a[i].y - b[i].y, a[i].z - b[i].z) > 0.0001
              )
                throw Error('Shear must remain mirrored throughout the inspection at ' + ms)
            }
          }
          start += 6500
          for (let j = 0; j < 3; j++) {
            if (!view.swing(start)) throw Error('Rejected a held attack on the first ready tick')
            for (let k = 0; k < 2 * swingTicks; k++) {
              view.draw(start + (k * 1000) / 120, 0, 0, 1, 0)
              path(model, a)
              path(partner, b)
              for (const p of a)
                for (const q of b)
                  if (p.distanceToSquared(q) < 0.15)
                    throw Error('Shear intersects at ' + j + ' / ' + k)
            }
            start += swingMs
          }
        }
        view.cancelGesture()
        start += 6500
        const contact =
          id === 'Undertow'
            ? [0, -0.195, 2.81]
            : ring
              ? [0, 0.31, 2.39]
              : id === 'Sabre'
                ? [0, 0.26, -5.19]
                : id === 'Crescent'
                  ? [0, -1.86, -3.99]
                  : id === 'Machete'
                    ? [0, -0.17, -3.93]
                    : [0, -0.06, -2.38]
        for (const direction of [1, -1]) {
          view.swing(start)
          function edge(ms) {
            view.draw(start + ms, 0, 0, 1, 0)
            // Exactly one hand cuts. Both hands keep their blades for the entire stroke.
            const active = partner && direction === -1 ? partner : model
            active.updateWorldMatrix(true, false)
            const point = id === 'Shear' ? [0, 0.026, 3.14] : contact
            return new T.Vector3(...point).applyMatrix4(active.matrixWorld).project(camera)
          }
          const a = edge(swingMs * 0.269),
            b = edge((strikeTick * 1000) / 60),
            c = edge(swingMs * 0.69)
          if (Math.hypot(b.x, b.y) > 0.001 || direction * (a.x - c.x) < 0.49 || a.y - c.y < 0.13)
            throw Error(
              id +
                ' slash must traverse the reticle in both directions ' +
                JSON.stringify({ a, b, c }),
            )
          start += swingMs + 67
        }
        // The forearm must stay continuous when a new input interrupts
        // recovery. Blades can turn freely around their separate pivots.
        view.cancelGesture()
        start += 5000
        const arms = [assets.props.parent, ...(partner ? [partner.parent] : [])]
        const last = arms.map((arm) => arm.quaternion.clone())
        for (let j = 0; j < 3; j++) {
          const length = j === 0 ? swingMs : 700
          if (!view.swing(start)) throw Error('Failed to advance on a ready tick for ' + id)
          for (let k = 0; k < (j === 2 ? 120 : Math.round((length * 120) / 1000)); k++) {
            view.draw(start + (k * 1000) / 120, 0, 0, 1, 0)
            if (!partner && j < 2) {
              if (k === 44 || (!ring && k === 58)) attached('Cut reflection', 1, parts)
              if (k === 72 || k === 75 || k === 80) {
                let free
                assets.props.parent.traverseVisible((o) => {
                  if (o.name === 'Free') free = o
                })
                const grip = model.localToWorld(project.set(0, 0, ring ? 0.64 : 0)).project(camera)
                if (nearest(grip, free.children) < 0.1)
                  throw Error(id + ' guard covered the returning grip at ' + j + '/' + k)
                if (!ring && j === 1) {
                  const edge = model.localToWorld(new T.Vector3(...contact)).project(camera)
                  if (edge.y < grip.y + 0.1)
                    throw Error(id + ' backhand tucked the point behind the cuff')
                }
              }
            }
            if (id === 'Undertow' && k % 4 === 0) clearLinks(assets.props.parent, j, k)
            const phase = k / (2 * swingTicks)
            if (partner && innerWidth < innerHeight && phase >= 0.55 && phase <= 0.75) {
              const a = silhouette(model),
                b = silhouette(partner)
              if (a.every((box, i) => box.intersectsBox(b[i])))
                throw Error(id + ' overlaps the guard at ' + j + ' / ' + k)
            }
            arms.forEach((arm, i) => {
              const angle = last[i].angleTo(arm.quaternion)
              if ((j || k) && !(angle < 0.25))
                throw Error(id + ' wrist discontinuity ' + JSON.stringify({ i, j, k, angle }))
              last[i].copy(arm.quaternion)
            })
          }
          start += length
        }
        results.push({ id, worst, when, count })
        start += 6500
      }
      return results
    }
  })
  const samples = []
  for (const [width, height] of [
    [1920, 1080],
    [1366, 912],
    [709, 743],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
    const sample = await page.evaluate((i) => window.testProjection(i), samples.length % 2)
    console.log(width, height, sample.count, sample.high, sample.worst)
    samples.push(sample)
    const collection = await page.evaluate((i) => window.testCollection(i), samples.length % 2)
    for (const result of collection)
      assert(result.worst < 1, JSON.stringify({ width, height, ...result }))
    console.log(
      'Melee collection',
      collection.reduce((n, b) => n + b.count, 0),
      'poses',
      collection.map((b) => b.id + ' ' + b.worst.toFixed(3)).join(', '),
    )
  }
  for (const sample of samples)
    assert(sample.high.x < 1 && sample.high.y < 1, JSON.stringify(sample))
} finally {
  await done()
}
