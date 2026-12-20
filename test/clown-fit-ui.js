import assert from 'node:assert/strict'
import { setup } from './browser.js'

// The source rig is hidden under the costume. Verify what actually renders,
// including the paint and interleaved normal attributes of the visible face.
const { url, tab, done } = await setup()
try {
  const page = await tab(404, 560)
  await page.route('**/podium', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
    }),
  )
  await page.goto(url + '/podium')
  const count = await page.evaluate(async () => {
    const T = await import('/three.js')
    const { loadKit, reflections } = await import('/loadout.js')
    const { characterPoses, withRole, markings } = await import('/wardrobe.js')
    const { prepareRole } = await import('/role-models.js')
    const { finaleStage } = await import('/finale-stage.js')
    const { squeezes } = await import('/finale.js')
    const assets = await loadKit()
    const renderer = new T.WebGLRenderer({ antialias: true })
    reflections(assets, renderer)
    renderer.setSize(innerWidth, innerHeight)
    const stage = finaleStage(renderer, assets)
    let actor, camera
    const drawn = new Set()
    const mesh = T.Mesh.prototype.onAfterRender
    T.Mesh.prototype.onAfterRender = function (...args) {
      drawn.add(this)
      mesh.apply(this, args)
    }
    const render = renderer.render.bind(renderer)
    renderer.render = (scene, view) => {
      drawn.clear()
      render(scene, view)
      camera = view
      actor = scene.children.find((o) => o.visible && o.getObjectByName('Pelvis'))
    }

    const point = new T.Vector3()
    const verify = (condition, message) => {
      if (!condition) throw Error(message)
    }
    function fit(kit, at = 0.88) {
      const cast = { winner: { seat: 0 }, loser: { seat: 1, kit } }
      renderer.clear()
      stage(cast, { winning: false, t: at })
      const body = actor.getObjectByName('Harbor') || actor.getObjectByName('Flint')
      const face = actor.getObjectByName('Clown face')
      const gloves = actor.getObjectByName('Gloves')
      const nose = actor.getObjectByName('Rubber nose')
      const label = (kit.role || kit.rig) + ' ' + (kit.sex ?? '')
      verify(drawn.has(nose) && drawn.has(gloves) && !drawn.has(body), 'costume ' + label)
      verify((gloves.material.userData.cloth || 'Standard') === kit.gloves, 'gloves ' + label)
      if (!kit.role) return verify(!face, 'stale role on ' + label)
      for (const key of ['role', 'sex', 'skin', 'markings'])
        verify(body.userData[key] === kit[key], label + ' lost ' + key)
      verify(drawn.has(face) && face.material === body.material, 'material ' + label)
      for (const piece of drawn)
        verify(!piece.name.startsWith(kit.role + ' · '), 'exposed accessory ' + piece.name)
      if (['DrDisrespect', 'xQc', 'Rapper', 'Commando'].includes(kit.role))
        verify(drawn.has(actor.getObjectByName('Face details')), 'missing details ' + label)

      const relative = nose.matrixWorld.clone().invert().multiply(face.matrixWorld)
      const { position, normal, uv, _pattern } = face.geometry.attributes
      verify(uv.count === position.count && _pattern.count === position.count, 'UVs ' + label)
      let gap = Infinity
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(relative)
        gap = Math.min(gap, point.length())
        verify(
          Math.abs(point.fromBufferAttribute(normal, i).length() - 1) < 0.01,
          'normals ' + label,
        )
      }
      verify(gap < 1.04, 'floating nose on ' + label + ' at ' + gap)
      if (kit.role === 'Tracker') {
        const gl = renderer.getContext()
        const rgba = new Uint8Array(112 * 112 * 4)
        nose.getWorldPosition(point).project(camera)
        const x = Math.round(((1 + point.x) * innerWidth) / 2)
        const y = Math.round(((1 + point.y) * innerHeight) / 2)
        gl.readPixels(x - 56, y - 56, 112, 112, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
        return rgba.reduce((v, n) => Math.imul(31, v) + n, 0)
      }
    }
    for (const { role, sex } of characterPoses) {
      const kit = { ...withRole({}, role, sex), skin: 'Umber', gloves: 'Marine' }
      verify(await prepareRole(kit), 'missing ' + role)
      if (role === 'Tracker') {
        const paints = new Set(markings.map((style) => fit({ ...kit, markings: style })))
        verify(paints.size === markings.length, 'indistinct paint ' + sex)
      } else fit(kit)
      if (role === 'Rapper') {
        const saved = { ...kit, gloves: 'Rally' }
        fit(saved)
        // Skip a different outfit during the winner shot. Coming back to
        // the cached suit must not put the full jacket over the clown.
        stage(
          { winner: { seat: 0 }, loser: { seat: 1, kit: { rig: kit.rig } } },
          { winning: true, t: 0.5 },
        )
        fit(saved)
      }
    }
    // The same actors are reused between a fitted role and a classic outfit.
    for (const rig of ['Harbor', 'Flint']) {
      const kit = { rig, gloves: 'Standard', head: 'Pilot', vest: 'Rescue' }
      for (const [w, h] of [
        [320, 568],
        [390, 844],
        [440, 440],
        [640, 480],
        [720, 446],
      ]) {
        renderer.setSize(w, h)
        for (const t of [...squeezes, 1.75]) {
          fit(kit, t)
          const hands = actor.getObjectByName('Gloves')
          const matrix = camera.projectionMatrix
            .clone()
            .multiply(camera.matrixWorldInverse)
            .multiply(hands.matrixWorld)
          for (let i = 0; i < hands.geometry.attributes.position.count; i++) {
            hands.getVertexPosition(i, point).applyMatrix4(matrix)
            verify(
              Math.abs(point.x) < 0.98 && Math.abs(point.y) < 0.98,
              'hand out of frame ' + rig + ' ' + w + 'x' + h + ' at ' + t,
            )
          }
        }
      }
    }
    T.Mesh.prototype.onAfterRender = mesh
    renderer.dispose()
    return characterPoses.length
  })
  assert(count >= 30)
  console.log(
    count,
    'runner-up faces, selected paints, glove changes, rematches and compact framing passed.',
  )
} finally {
  await done()
}
