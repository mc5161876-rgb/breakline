import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { fallRig } from '../public/fall.js'

for (const [seat, name] of ['rival', 'flint'].entries()) {
  test(name + ' buckles before impact, drops gear and can respawn', async () => {
    const loader = new GLTFLoader().register(() => ({
      name: 'TextureStub',
      loadTexture: () => Promise.resolve(new T.Texture()),
    }))
    const bytes = await readFile(new URL('../public/' + name + '.glb', import.meta.url))
    const { scene: body } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    )
    const hip = body.getObjectByName('RightUpLeg')
    const spine = body.getObjectByName('Torso')
    const wrist = body.getObjectByName('RightForeArm')
    const gear = new T.Group()
    wrist.add(gear)
    gear.position.set(-0.2, 0.247, -0.3)
    const grip = gear.position.clone()
    const joints = []
    body.traverse((o) => {
      if (o.isBone) joints.push([o, o.quaternion.clone(), o.position.clone()])
    })
    const rig = fallRig(T, body, gear, [new T.Group(), new T.Group()], seat)
    const floor = seat ? 1.06 : 0
    const z = seat ? 6.35 : 13.5
    for (const side of [-1, 1]) {
      const draw = (time) => {
        for (const [o, q, v] of joints) {
          o.quaternion.copy(q)
          o.position.copy(v)
        }
        body.position.set(-5.2, floor, z)
        body.rotation.set(0, 0, 0)
        rig.draw({
          map: 'spillway',
          x: -5.2,
          y: floor,
          z,
          yaw: 0,
          on: true,
          death: { time, floor, side, head: side === 1, dx: 0, dz: 1 },
        })
        body.updateMatrixWorld(true)
        for (const [o] of joints) assert(o.matrixWorld.elements.every(Number.isFinite))
        return spine.localToWorld(new T.Vector3(0, 0.75, -0.1)).y - floor
      }
      assert(draw(0) > 1.6)
      assert(draw(0.46) > 0.65)
      assert(hip.getWorldPosition(new T.Vector3()).y - floor < 0.3)
      assert(draw(0.95) < 0.45)
      assert.equal(gear.parent, body)
      assert(Math.abs(gear.getWorldPosition(new T.Vector3()).y - floor - 0.045) < 0.001)
      assert.equal(Math.sign(body.rotation.y), side)
      rig.reset()
      assert.equal(gear.parent, wrist)
      assert.deepEqual(gear.position, grip)
      assert.equal(body.getObjectByName('Pelvis').quaternion.w, 1)
    }
  })
}
