// Compare the live, skinned actor against the shared simulation. A valid
// center by itself cannot catch a locked knee, a sliding boot or a lost grip.
import assert from 'node:assert/strict'
import { setup } from './browser.js'

const { url, tab, done } = await setup()
try {
  const page = await tab()
  await page.route('**/client.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(url)
  const stats = await page.evaluate(async () => {
    const T = await import('/three.js')
    const { actor, loadKit } = await import('/loadout.js')
    const { spawn } = await import('/arena.js')
    const { stepPlayer, roomDefaults } = await import('/duel.js')
    const { crouchBit, eyeHeight } = await import('/stance.js')
    const { headCenter } = await import('/pose.js')
    const scene = new T.Scene()
    const draw = actor(scene, await loadKit(), 7)
    const vec = (...n) => new T.Vector3(...n),
      bone = (name) => scene.getObjectByName(name)
    const world = (name) => bone(name).getWorldPosition(vec())
    const max = { head: 0, eye: 0, grip: 0, slide: 0, step: 0, fall: 0, knee: 0 }
    let now = 1000
    function render(p, dt = 1000 / 60) {
      draw(p, (now += dt))
      scene.updateMatrixWorld(true)
      if (p.death) return
      const { x, y, z } = headCenter(p)
      const measured = bone('Torso').localToWorld(vec(0.026, 0.749, -0.1))
      max.head = Math.max(max.head, measured.distanceTo(vec(x, y, z)))
      if (p.crouch === 1 && !p.pitch && p.reloadProgress === 1) {
        max.eye = Math.max(max.eye, Math.abs(measured.y - p.y - eyeHeight(p) - 0.045))
      }
    }
    let contacts = 0,
      guard = 1
    for (const seat of [0, 1]) {
      const base = {
        ...spawn(seat),
        hp: 100,
        x: -4,
        z: 14,
        yaw: 0,
        bloom: 0,
        reloadProgress: 1,
        swingProgress: 1,
        ammo: 20,
      }
      render(base, 1200)
      const soles = ['LeftFoot', 'RightFoot'].map((name) => vec(0, -world(name).y, -0.05))
      const p = { ...base }
      for (let i = 0; i < 20; i++) {
        stepPlayer(p, crouchBit, roomDefaults)
        render(p)
      }
      max.knee = Math.max(max.knee, Math.abs(world('RightLeg').y - 0.06))
      const start = world('Torso')
      for (let i = 0; i <= 38; i++) {
        render({
          ...p,
          hp: 0,
          death: { time: i / 60, head: false, dx: 0, dz: 1, floor: 0, side: 1 },
        })
        max.fall = Math.max(max.fall, world('Torso').y - start.y)
      }
      // Preserve the contact frame of the support glove relative to a gun.
      const contact = () =>
        bone('LeftForeArm').matrixWorld.clone().invert().multiply(bone('RivalLooks').matrixWorld)
      for (const style of ['Delta', 'Cove', 'Spas'])
        for (const pitch of [-0.55, 0, 0.55])
          for (const reloadProgress of [0.12, 0.46, 0.71, 1]) {
            const state = {
              ...base,
              pitch,
              appearance: { style },
              sidearm: style === 'Cove',
              reloadProgress,
            }
            render(state, 1200)
            const a = contact()
            render({ ...state, crouch: 1 })
            const b = contact()
            for (let j = 0; j < 16; j++)
              max.grip = Math.max(max.grip, Math.abs(a.elements[j] - b.elements[j]))
          }
      // Both active and guard hands must pass outside the supporting thigh.
      const gloves = bone('Gloves')
      const sample = vec(),
        closest = vec()
      for (const id of ['Karambit', 'Sabre', 'Undertow', 'Shear']) {
        for (const swingReverse of [false, true])
          for (let i = 0; i <= 38; i++) {
            render({
              ...p,
              pitch: -0.57,
              knife: true,
              karambit: id !== 'Sabre',
              appearance: { blade: id, ring: id },
              swingProgress: i / 38,
              swingReverse,
            })
            const thigh = new T.Line3(world('LeftUpLeg'), world('LeftLeg'))
            for (let k = 0; k < gloves.geometry.attributes.position.count; k += 89) {
              gloves.localToWorld(gloves.getVertexPosition(k, sample))
              guard = Math.min(
                guard,
                thigh.closestPointToPoint(sample, true, closest).distanceTo(sample),
              )
            }
          }
      }
      for (const direction of [1, 2, 4, 8, 5, 6, 9, 10]) {
        const q = { ...base }
        render(q, 1200)
        let last
        for (let i = 0; i < 105; i++) {
          stepPlayer(q, crouchBit | (i >= 20 && i < 70 ? direction : 0), roomDefaults)
          render(q)
          const boots = ['LeftFoot', 'RightFoot'].map((name, j) =>
            bone(name).localToWorld(soles[j].clone()),
          )
          for (const [j, foot] of boots.entries()) {
            if (!last || foot.y > 0.005 || last[j].y > 0.005) continue
            contacts++
            max.slide = Math.max(max.slide, foot.distanceTo(last[j]))
          }
          last = boots
        }
        const tail = world('RightFoot')
        stepPlayer(q, crouchBit | 16, roomDefaults)
        render(q)
        max.step = Math.max(
          max.step,
          world('RightFoot')
            .sub(vec(0, q.y, 0))
            .distanceTo(tail),
        )
      }
    }
    return { max, guard, contacts }
  })
  const { max, guard, contacts } = stats
  console.log('Crouched actor rig', stats)
  assert(max.head < 1e-6 && max.eye < 0.04)
  assert(max.grip < 1e-5 && guard > 0.08)
  assert(max.knee < 0.04 && max.fall < 0.01)
  assert(contacts > 800 && max.slide < 0.015 && max.step < 0.05)
} finally {
  await done()
}
