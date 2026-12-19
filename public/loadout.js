import { dressInfected } from './infected-fx.js'
import { spasAction, spasModel } from './spas-model.js'
import { clone as cloneRig } from './utils/SkeletonUtils.js'
import { goldPistol, muzzle, pistolAction, pistolKick } from './deagle.js'
import { dt } from './arena.js'
import { carryMotion } from './carry.js'
import { duelDefaults, finishMs, isSniper, spasShellTicks, swingTicks } from './duel.js'
import { gestures, handPose, sweep } from './gestures.js'
import { fallRig } from './fall.js'
import { rigLeg } from './stride.js'
import { stridePose } from './gait.js'
import { jumpMotion } from './jump.js'
import { cycleMotion, motion, torsoPose, strideRate } from './pose.js'
import { addUtilities, utilityKinds, utilityRig } from './utility-view.js'
import { finish } from './finish.js'
import * as T from './three.js'
import { GLTFLoader } from './GLTFLoader.js'
import { RoomEnvironment } from './RoomEnvironment.js'

import { primaryChoices as looks } from './gear-names.js'
export { looks }
export const characters = ['Harbor', 'Flint']
// The secondary shares prop materials but is never a primary selection.
const visualKick = { Swift: 0.54, Surge: 0.91, Ember: 0.81, Ridge: 1.04, Quarry: 1.29 }
const firearms = [...looks, 'Cove']
const previewDuration = (style) =>
  style === 'Spas' ? spasShellTicks * dt * 1000 : duelDefaults.reloadMs + finishMs(style)
export async function loadKit() {
  const loader = new GLTFLoader()
  const [props, hands, rival, flint, guestHands, ...standalone] = await Promise.all(
    ['props', 'hands', 'rival', 'flint', 'flint-hands', 'cove', 'surge', 'swift'].map(
      async (name) => (await loader.loadAsync('./' + name + '.glb')).scene,
    ),
  )
  // The standalone GLBs store vertex colors and UVs. Reuse the original
  // atlas and shaders so both views can share the exact same materials.
  const finishes = new Map()
  props.traverse((o) => {
    if (o.isMesh) finishes.set(o.material.name, o.material)
  })
  for (const model of standalone) {
    model.traverse((o) => {
      if (o.isMesh) o.material = finishes.get(o.material.name)
    })
    props.add(...model.children)
  }
  for (const model of [props, hands, rival, flint, guestHands])
    model.traverse((o) => {
      if (!o.isMesh) return
      if (o.material.map) o.material.map.anisotropy = 4
      if (o.material.transparent) o.material.depthWrite = false
    })
  const knife = props.getObjectByName('Knife')
  const karambit = props.getObjectByName('Karambit')
  karambit.visible = false
  knife.visible = false
  for (const rig of [hands, guestHands]) rig.getObjectByName('Free').visible = false
  addUtilities(props)
  props.add(spasModel())
  let pistol
  const kit = {
    props,
    hands,
    rival,
    flint,
    guestHands,
    gold: () => (pistol ??= goldPistol(kit.environment)).clone(),
  }
  kit.daylight = finish(kit)
  // Preserve unposed, unarmed source skeletons. A clone of the live duel
  // actors might inherit a dropped weapon, a bent spine or the bot helmet.
  const originals = [cloneRig(rival), cloneRig(flint)]
  kit.cloneMember = (seat) => cloneRig(originals[seat % 2])
  return kit
}

export function reflections(scene, renderer, intensity = 0.67) {
  const room = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  scene.environment = generator.fromScene(room, 0.045).texture
  scene.environmentIntensity = intensity
  room.dispose()
  generator.dispose()
}

export function arrangeRival({ rival, props }) {
  const held = new T.Group()
  held.name = 'RivalLooks'
  for (const name of firearms) {
    const mesh = props.getObjectByName(name).clone()
    mesh.visible = name === 'Delta'
    mesh.getObjectByName(name + '_End').visible = false
    held.add(mesh)
  }
  const knife = props.getObjectByName('Knife').clone()
  // The rival needs the world pose even when cloned mid-inspection.
  const curved = props.getObjectByName('Karambit').clone()
  knife.scale.setScalar(1)
  knife.position.set(0, -0.98, 0.65)
  knife.rotation.set(1.34, 0, -1.28)
  curved.scale.setScalar(1)
  curved.position.set(0, -0.586, 0.28)
  curved.rotation.set(1.32, 0, Math.PI)
  held.add(knife, curved)
  for (const kind of utilityKinds) {
    const orb = props.getObjectByName(kind).clone()
    orb.visible = false
    held.add(orb)
  }
  held.rotation.y = 0.23
  held.scale.setScalar(0.095)
  mountGear(rival, held)
  return rival
}

// Capture the attachment once per rig, before the first animated pelvis offset.
const sockets = new WeakMap()
function mountGear(body, held) {
  // The two rigs have different elbows but share the same glove placement.
  const forearm = body.getObjectByName('RightForeArm')
  if (!sockets.has(forearm)) {
    const socket = new T.Vector3(0.103, 1.444, -0.44)
    for (let joint = forearm; joint !== body; joint = joint.parent) socket.sub(joint.position)
    sockets.set(forearm, socket)
  }
  held.position.copy(sockets.get(forearm))
  forearm.add(held)
}

function rigArms(body, seat) {
  const left = body.getObjectByName('LeftArm')
  const leftLower = body.getObjectByName('LeftForeArm')
  const right = body.getObjectByName('RightArm')
  const rightLower = body.getObjectByName('RightForeArm')
  return (player, phase, speed, cycle, recovery) => {
    const { utility, knife, sidearm, reloadProgress = 1, swingProgress = 1 } = player
    if (utility || recovery) {
      // Advance the throwing arm from the server countdown. Both observers
      // see the hand stay empty until the previous slot is available again.
      const smooth = T.MathUtils.smoothstep
      const reach = recovery ? 1 - smooth(recovery, 399, 532) : 0
      const pull = recovery ? 1 - smooth(recovery, 172, 390) : 0
      const blend = recovery ? smooth(recovery, 0, 163) : 1
      const beat = speed * Math.cos(phase)
      left.rotation.set((-0.62 + 0.22 * beat - 0.21 * reach) * blend, 0.09 * blend, -0.18 * blend)
      leftLower.rotation.set((0.68 + speed * 0.34) * blend, 0.33 * blend, -0.81 * blend, 'YXZ')
      right.rotation.set(
        (-0.41 - 0.08 * beat + 1.36 * reach - 1.57 * pull) * blend,
        (-0.35 + 0.34 * reach) * blend,
        (0.01 - 0.16 * reach) * blend,
      )
      rightLower.rotation.set(
        (0.53 - 0.06 * speed - 1.73 * reach + 1.51 * pull) * blend,
        (0.21 - 0.46 * reach + 0.28 * pull) * blend,
        (0.29 - 0.31 * reach + 0.64 * pull) * blend,
      )
      return
    }
    if (!knife) {
      for (const bone of [left, leftLower, right, rightLower]) bone.rotation.set(0, 0, 0)
      const gold = player.appearance?.style === 'Deagle'
      if (sidearm || gold) {
        // The shorter prop brings the palms together. The two different
        // elbow pivots need distinct angles to meet the same hand contact.
        const { reach, dip } = motion(reloadProgress)
        if (seat === 0) {
          left.rotation.set(-0.652 - 0.13 * reach, -0.021, 0.012)
          leftLower.rotation.set(0.993 - 0.51 * dip, -0.285, -0.377, 'YXZ')
        } else {
          left.rotation.set(-0.891 - 0.13 * reach, -0.164, -0.121)
          leftLower.rotation.set(1.277 - 0.51 * dip, 0.224, -0.028, 'YXZ')
        }
        if (gold) {
          const kick = pistolKick(player.kick || 0)
          rightLower.rotation.x += 0.158 * kick
          leftLower.rotation.x += 0.132 * kick
        }
      } else if (player.appearance?.style === 'Spas') {
        const { pump, rack, reach, dip, kick } = cycle
        left.rotation.set(0.098 - 0.197 * pump - 0.51 * reach - 0.08 * dip, 0.07 * reach, 0)
        leftLower.rotation.set(
          -0.161 + 0.29 * pump + 0.735 * reach - 0.184 * dip + 0.11 * kick + 0.048 * rack,
          0,
          -0.087 * reach,
        )
        rightLower.rotation.x += 0.11 * kick + 0.023 * rack
      } else if (cycle) {
        const { grasp, pull } = cycle
        left.rotation.set(-0.32 * grasp - 0.1 * pull, 0.2 * grasp, -0.1 * grasp)
        leftLower.rotation.set(0.98 * grasp + 0.27 * pull, -0.12 * grasp, 0.02 * grasp)
      }
      const beat = speed * Math.cos(phase * 2 - 1.36)
      // Keep the hands together while the shoulders absorb each footfall.
      for (const bone of [left, right]) {
        bone.rotation.x += 0.059 * speed + 0.027 * beat
        bone.rotation.y += 0.028 * speed * Math.cos(phase + 0.25)
      }
      return
    }
    const swing = speed * Math.cos(phase)
    left.rotation.set(-0.95 + 0.33 * swing, 0.12, -0.22)
    leftLower.rotation.set(0.35 + speed * 0.44, 0.58, -1.14, 'YXZ')
    const arc = player.toss ? 0 : sweep(swingProgress)
    if (player.toss) {
      const reach = Math.sin(Math.PI * Math.sqrt(swingProgress))
      left.rotation.x += 1.32 * reach
      leftLower.rotation.z += 0.83 * reach
      leftLower.rotation.y -= 0.47 * reach
    }
    right.rotation.set(-0.37 - 0.21 * swing + 0.3 * arc, -0.16 + 0.65 * arc, 0.08 - 0.36 * arc)
    rightLower.rotation.set(0.31 - 0.07 * speed, 0.1, 0.81)
  }
}

export function actor(scene, assets, teamSeat) {
  // A duel can swap the two roles for replay. Each team actor keeps a
  // separate skeleton for its seat and shares all meshes and textures.
  const bodies = teamSeat === undefined ? [assets.rival, assets.flint] : []
  if (teamSeat !== undefined) bodies[teamSeat] = assets.cloneMember(teamSeat)
  let body, legs, arms, pelvis, torso, equipment, fall, fallTime
  const rigs = new Map()
  const pad = document.createElement('canvas')
  pad.width = pad.height = 64
  const ctx = pad.getContext('2d')
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  falloff.addColorStop(0, '#151619c0')
  falloff.addColorStop(0.54, '#15161966')
  falloff.addColorStop(1, '#15161900')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, 64, 64)
  const shade = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(pad),
    transparent: true,
    depthWrite: false,
  })
  const contacts = [-1, 1].map((sign) => {
    const pad = new T.Mesh(new T.PlaneGeometry(0.28, 0.43), shade)
    pad.rotation.x = -Math.PI / 2
    pad.position.set(sign * 0.206, 0.009, sign * 0.117 - 0.022)
    return pad
  })
  const shadowKey = new T.Vector4()
  const jump = jumpMotion()
  let prevLook,
    prevEnd,
    prevInfected,
    prevPitch,
    prevReload,
    prevCycle,
    prevSwing,
    prevOn,
    lastRecovery,
    recoveryAt,
    prevKick,
    wasMoving = false
  return (p, now) => {
    const flight = jump(p, now)
    const down = p?.hp === 0 && p.death
    if (fallTime != null && (!down || bodies[p.seat] !== body || down.time < fallTime)) {
      fall.reset()
      fallTime = null
      wasMoving = true
    }
    if (!p || (p.hp <= 0 && !down)) {
      if (!body?.visible) return false
      body.visible = false
      return true
    }
    const next = bodies[p.seat]
    if (next !== body) {
      if (body) scene.remove(body)
      body = next
      torso = body.getObjectByName('Torso')
      pelvis = body.getObjectByName('Pelvis')
      arms = rigArms(body, p.seat % 2)
      if (!equipment) {
        arrangeRival({ rival: body, props: assets.props })
        equipment = body.getObjectByName('RivalLooks')
      } else mountGear(body, equipment)
      if (!rigs.has(body))
        rigs.set(body, {
          legs: [-1, 1].map((side) => rigLeg(T, body, side)),
          fall: fallRig(T, body, equipment, contacts, p.seat % 2),
        })
      legs = rigs.get(body).legs
      fall = rigs.get(body).fall
      body.traverse((o) => {
        if (o.isMesh) {
          // Bounds include the extended stride and grounded shoulders after a fall.
          if (o.isSkinnedMesh) o.boundingSphere = new T.Sphere(new T.Vector3(0, 0.84, 0.16), 1.57)
          o.castShadow = !o.material.transparent
          o.receiveShadow = true
        }
      })
      body.add(...contacts)
      scene.add(body)
      body.visible = false
    }
    // Keep the fallen player's original kit until they rejoin the hunt.
    const infected = down ? prevInfected : !!p.infected
    if (infected !== prevInfected) {
      dressInfected(body, infected)
      prevInfected = infected
    }
    if (down && fallTime >= 1.2 && down.time >= 1.2) return false
    const phase = p.gait ?? now * strideRate
    const { speed: v, dip, lean, twist, roll } = torsoPose(p, phase)
    if (p.throwRecovery !== lastRecovery || now < recoveryAt) {
      lastRecovery = p.throwRecovery
      recoveryAt = now
    }
    const recovery =
      p.throwRecovery > 0
        ? Math.max(1, p.throwRecovery * dt * 1000 - Math.min(34, now - recoveryAt))
        : 0
    const weapon = p.knife
      ? p.karambit
        ? 'Karambit'
        : 'Knife'
      : p.sidearm
        ? 'Cove'
        : p.appearance?.style || 'Delta'
    const look = recovery ? null : p.utility || weapon,
      end = !!p.appearance?.suppressed
    const moving = recovery > 0 || v > 0.001 || !p.on || flight.blend > 0 || (p.air ?? 0) > 0
    const changed =
      down ||
      !body.visible ||
      moving ||
      wasMoving ||
      prevPitch !== p.pitch ||
      prevReload !== p.reloadProgress ||
      prevCycle !== p.cycleProgress ||
      prevSwing !== p.swingProgress ||
      prevOn !== p.on ||
      ((look === 'Deagle' || look === 'Spas') && prevKick !== p.kick) ||
      prevLook !== look ||
      prevEnd !== end ||
      shadowKey.x !== p.x ||
      shadowKey.y !== p.y ||
      shadowKey.z !== p.z ||
      shadowKey.w !== p.yaw
    if (!changed) return false
    shadowKey.set(p.x, p.y, p.z, p.yaw)
    wasMoving = moving
    prevKick = p.kick
    prevLook = look
    prevEnd = end
    prevPitch = p.pitch
    prevReload = p.reloadProgress
    prevCycle = p.cycleProgress
    prevSwing = p.swingProgress
    prevOn = p.on
    body.visible = true
    let cycle
    if (look === 'Deagle' && !equipment.getObjectByName(look)) equipment.add(assets.gold())
    for (const item of equipment.children) {
      item.visible = item.name === look
      if (item.visible && !p.knife && !p.utility) {
        if (item.name === 'Deagle') {
          pistolAction(item, p.kick || 0, p.ammo, motion(p.reloadProgress ?? 1, p.reloadTail).dip)
          continue
        }
        if (item.name === 'Spas') {
          cycle = spasAction(item, p.cycleProgress, p.reloadProgress, p.kick, p.ammo, true)
          continue
        }
        item.getObjectByName(item.name + '_End').visible = end
        const slide = item.getObjectByName(item.name + '_Slide')
        if (slide) {
          cycle = cycleMotion(p.cycleProgress, p.reloadProgress)
          slide.position.z = 0.7 * (cycle ?? motion(p.reloadProgress ?? 1, p.reloadTail)).pull
        }
      }
    }
    body.position.set(p.x, p.y, p.z)
    body.rotation.y = p.yaw
    const gait = stridePose(p, phase, flight)
    for (let i = 0; i < 2; i++) legs[i](gait, contacts[i], p, now)
    // Shift the weight over the supporting foot without taking the head
    // off the shared torso pose evaluated in the simulation.
    pelvis.position.x = gait.hip
    torso.position.x = -gait.hip
    arms(p, phase, v, cycle, recovery)
    torso.rotation.set(lean, twist, roll, 'YXZ')
    pelvis.position.y = -dip
    if (down) {
      fallTime = down.time
      fall.draw(p)
    }
    return true
  }
}

// A short additive pulse, composited behind the foreground silhouette. Paint
// its halo and irregular petals once, then vary only transform and fade.
function glowSprite() {
  const pad = document.createElement('canvas')
  pad.width = pad.height = 128
  const ctx = pad.getContext('2d')
  ctx.translate(64, 64)
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 64)
  light.addColorStop(0, '#fff9d4')
  light.addColorStop(0.16, '#ffe7a8f2')
  light.addColorStop(0.29, '#ffaa4b9c')
  light.addColorStop(0.56, '#ff7b2341')
  light.addColorStop(1, '#ff692300')
  ctx.fillStyle = light
  ctx.fillRect(-64, -64, 128, 128)
  ctx.globalCompositeOperation = 'lighter'
  for (const [angle, length, width] of [
    [0.32, 52, 10.2],
    [1.1, 27, 6.6],
    [1.97, 34, 6.9],
    [2.84, 50, 7.5],
    [3.51, 35, 9.8],
    [4.53, 25, 7.6],
    [5.5, 42, 6.4],
  ]) {
    ctx.save()
    ctx.rotate(angle)
    const ray = ctx.createLinearGradient(0, 0, length, 0)
    ray.addColorStop(0, '#ffffd4d1')
    ray.addColorStop(0.6, '#ffa52eab')
    ray.addColorStop(1, '#f88d1100')
    ctx.fillStyle = ray
    ctx.beginPath()
    ctx.moveTo(0, -width)
    ctx.bezierCurveTo(
      length * 0.59,
      -width * 0.9,
      length * 0.56,
      width * 0.37,
      length,
      -width * 0.34,
    )
    ctx.bezierCurveTo(length * 0.53, width * 0.46, length * 0.72, width * 0.99, 0, width)
    ctx.fill()
    ctx.fillStyle = '#ffb351b5'
    ctx.fillRect(length + 2, -width * 0.7, 3.9, 0.84)
    ctx.fillRect(length - 2, width * 0.92, 1.7, 1.21)
    ctx.restore()
  }
  const map = new T.CanvasTexture(pad)
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  )
  sprite.name = 'Kit pulse'
  sprite.visible = false
  return sprite
}

export function firstPerson(scene, renderer, assets, initial, suppressed) {
  const { props, hands, guestHands, rival, flint, daylight } = assets
  reflections(scene, renderer, 0.47)
  assets.environment = scene.environment
  // Give character materials the same soft reflections as the hands.
  for (const character of [rival, flint])
    character.traverse((o) => {
      if (o.isMesh) {
        o.material.envMap = scene.environment
        o.material.envMapIntensity = 0.31
      }
    })
  const key = new T.DirectionalLight(0xffefdb, 3.1)
  key.position.set(-4, 10, -9)
  key.target.position.set(1, -1.1, -6)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 30 })
  key.shadow.normalBias = 0.006
  key.shadow.bias = -0.00015
  key.shadow.radius = 1.45
  const rim = new T.DirectionalLight(0xc3e6ff, 1.5)
  rim.position.set(4, 3, -4)
  const fill = new T.HemisphereLight(0xd2e7ff, 0xd4af8d, 1.1)
  scene.add(key, key.target, rim, fill)

  // This camera has its own field of view and depth pass. Transform sunlight,
  // horizon and reflections into its local frame to keep them fixed in the arena.
  const inverse = new T.Quaternion()
  const sunDirection = new T.Vector3()
  const viewScale = new T.Matrix4().makeScale(0.084, 0.084, 0.084)
  function light(mapId, camera, sun, hemi) {
    inverse.copy(camera.quaternion).invert()
    sunDirection.subVectors(sun.position, sun.target.position).normalize().applyQuaternion(inverse)
    key.position.copy(key.target.position).addScaledVector(sunDirection, 12)
    key.color.copy(sun.color)
    key.intensity = sun.intensity * 1.27
    fill.position.set(0, 1, 0).applyQuaternion(inverse)
    fill.color.copy(hemi.color)
    fill.groundColor.copy(hemi.groundColor)
    fill.intensity = hemi.intensity * 0.54
    rim.color.set(
      mapId === 'mercato'
        ? 0xe4efff
        : mapId === 'highline' || mapId === 'summit'
          ? 0xb8d7ff
          : 0xb5e3ff,
    )
    scene.environmentRotation.setFromQuaternion(inverse)
    const projection = sun.shadow.map?.depthTexture
    if (!daylight) return
    if (projection?.compareFunction == null) {
      daylight.scene = undefined
      daylight.depth.value = null
      return
    }
    daylight.scene = scene
    daylight.depth.value = projection
    daylight.matrix.value
      .multiplyMatrices(sun.shadow.matrix, camera.matrixWorld)
      .multiply(viewScale)
    daylight.step.value.set(1 / sun.shadow.mapSize.x, 1 / sun.shadow.mapSize.y)
  }
  const group = new T.Group()
  group.add(props, hands, guestHands)
  guestHands.visible = false
  scene.add(group)
  group.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = !o.material.transparent
    o.receiveShadow = true
  })
  let seat = 0,
    glove = hands.getObjectByName('Left'),
    free = hands.getObjectByName('Free')
  const rests = [hands, guestHands].map((rig) => rig.getObjectByName('Left').position.clone())
  const fingers = [hands, guestHands].map(handPose)
  const models = firearms.map((name) => ({
    front: new T.Box3().setFromObject(props.getObjectByName(name + '_Body')).min.z,
    root: props.getObjectByName(name),
    end: props.getObjectByName(name + '_End'),
    accent: props.getObjectByName(name + '_Mag'),
    slide: props.getObjectByName(name + '_Slide'),
  }))
  const knife = props.getObjectByName('Knife')
  const curved = props.getObjectByName('Karambit')
  knife.position.set(0, -0.98, 0.65)
  knife.rotation.set(1.34, 0, -1.96)
  knife.scale.setScalar(0.9)
  curved.position.set(0.01, -0.42, 0.23)
  curved.rotation.set(1.32, 0, Math.PI)
  curved.scale.setScalar(0.75)
  const gesture = gestures(group, knife, curved)
  const utility = utilityRig(group, props)
  let tossAt = -Infinity
  const throwingArm = new T.Quaternion()
  function followThrow(player, now, offset) {
    if (!player?.toss || !player.swing) {
      tossAt = -Infinity
      return
    }
    if (tossAt === -Infinity) {
      gesture.cancel()
      tossAt = now - (swingTicks - player.swing) * dt * 1000
    }
    // Throw with the off hand while retaining the equipped melee knife.
    // Use the server swing clock, including after missing the first packet.
    const t = T.MathUtils.clamp((now - tossAt) / (swingTicks * dt * 1000), 0, 1)
    const reach = Math.sin(Math.PI * Math.sqrt(t))
    const dip = Math.sin(Math.PI * t)
    carryInverse.copy(group.quaternion).invert()
    throwingArm.setFromAxisAngle(returnArm.set(1, 0, 0), 0.16 * reach)
    free.quaternion.premultiply(group.quaternion).premultiply(throwingArm).premultiply(carryInverse)
    free.position.add(
      returnArm
        .set(0.42 * offset * reach, 1.14 * reach, -1.14 * reach)
        .applyQuaternion(carryInverse),
    )
    group.position.y -= 0.31 * dip
    group.position.x += 0.37 * dip * offset
    fingers[seat](0, 0.05, 0.78 * reach, 0)
  }
  const carry = carryMotion()
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const carryInverse = new T.Quaternion(),
    returnArm = new T.Vector3()
  function followStride(player, now, offset) {
    const step = carry(player, now, !!blade && !utility.item)
    group.position.x += step.x * offset
    group.position.y += step.y
    group.position.z += step.z
    group.rotation.x += step.pitch
    group.rotation.y += step.yaw
    group.rotation.z += step.roll
    if (step.free) {
      carryInverse.copy(group.quaternion).invert()
      returnArm.set(-0.052 * step.free * offset, 0.045 * step.free, -0.37 * step.free)
      free.position.add(returnArm.applyQuaternion(carryInverse))
    }
  }
  const jump = jumpMotion()
  // Logical selection changes immediately. Finish lowering the last displayed
  // pose before raising a new one, even if the player cycles several keys.
  const lowerMs = 86
  let shown,
    blade,
    sidearm = false,
    lower,
    current,
    pistol,
    raiseAt = -Infinity,
    started = -Infinity
  for (const { root } of models) root.visible = false
  function select(name, extension = suppressed) {
    gesture.cancel()
    // Bot replays can select an extra primary without extending the picker.
    if (name === 'Deagle' && seat === 1) {
      if (!pistol) {
        pistol = { root: assets.gold(), front: muzzle.z }
        pistol.root.visible = false
        props.add(pistol.root)
      }
      current = -1
      suppressed = false
      started = -Infinity
      return
    }
    current = looks.indexOf(name)
    if (current < 0) current = 1
    suppressed = extension && name !== 'Spas'
    started = -Infinity
    models.forEach(({ end, accent, slide }) => {
      if (slide) slide.position.z = 0
      accent?.position.set(0, 0, 0)
      end.visible = suppressed
    })
  }
  function equip(now, karambit) {
    if (shown && !lower) lower = { at: now, y: group.position.y }
    raiseAt = lower ? lower.at + lowerMs : now
    gesture.select(raiseAt, karambit)
    started = -Infinity
  }
  select(initial)
  const flash = glowSprite()
  const lightPoint = new T.Vector3()
  group.add(flash)
  return {
    light,
    select,
    holdUtility(kind, now = performance.now()) {
      if (kind === (utility.item?.name ?? null)) return
      if (kind) {
        if (!utilityKinds.includes(kind)) return
        if (shown && !lower) lower = { at: now, y: group.position.y }
        gesture.cancel()
        started = -Infinity
        utility.hold(kind, lower ? lower.at + lowerMs : now)
      } else {
        utility.hold(null, now)
        equip(now, gesture.curved)
      }
    },
    throwUtility(kind, now = performance.now()) {
      if (utility.item?.name !== kind) return
      lower = null
      utility.toss(now)
    },
    releasing: utility.hiddenUntil,
    get knife() {
      return !!blade
    },
    get karambit() {
      return gesture.curved
    },
    get sidearm() {
      return sidearm
    },
    setSidearm(on, now = performance.now()) {
      if (sidearm === on) return
      sidearm = on
      if (on) blade = null
      equip(now, gesture.curved)
    },
    setKnife(on, now, karambit = false) {
      blade = on ? (karambit ? curved : knife) : null
      if (on) sidearm = false
      equip(now, karambit)
    },
    inspect: (now) => gesture.inspect(now, blade === curved),
    swing: gesture.swing,
    cancelGesture: gesture.cancel,
    setSeat(id) {
      id %= 2
      if (seat === id) return
      seat = id
      hands.visible = id === 0
      guestHands.visible = id === 1
      glove = (id === 0 ? hands : guestHands).getObjectByName('Left')
      free = (id === 0 ? hands : guestHands).getObjectByName('Free')
    },
    reload(now) {
      if (now - started >= previewDuration(sidearm ? 'Cove' : looks[current])) started = now
    },
    status() {
      return {
        style: current === -1 ? 'Deagle' : looks[current],
        suppressed,
        sidearm,
        knife: !!blade,
        karambit: blade === curved,
        character: characters[seat],
      }
    },
    draw(now, kick, v, progress, reloadTail, gait = 0, cycleProgress, player) {
      flash.visible = false
      if (daylight) daylight.pulse.value.w = 0
      const landing = reduced?.matches ? 0 : 0.078 * jump(player, now).landing
      const offset = Math.min(1, innerWidth / innerHeight / 1.48)
      if (lower) {
        const t = Math.max(0, (now - lower.at) / lowerMs)
        if (t < 1 && !kick) {
          group.position.y = lower.y - 4.4 * t * t
          return
        }
        lower = null
      }
      const model = sidearm ? models.at(-1) : current === -1 ? pistol : models[current]
      const returned = utility.returning(now)
      if (returned !== undefined) {
        raiseAt = returned
        gesture.select(raiseAt, gesture.curved)
      }
      const item = utility.item || blade || model.root
      if (shown !== item) {
        if (shown) shown.visible = false
        shown = item
        shown.visible = true
      }
      glove.visible = !blade && !utility.item
      free.visible = !glove.visible
      if (utility.item) {
        if (daylight) daylight.grip.value.setScalar(16)
        utility.pose(now, free, fingers[seat], offset, reduced?.matches)
        followStride(player, now, offset)
        group.position.y -= landing
        group.rotation.x -= 0.13 * landing
        return
      }
      if (blade) {
        if (daylight) daylight.grip.value.setScalar(16)
        gesture.blades(now, free, fingers[seat], Math.min(1, innerWidth / innerHeight / 1.66))
        followThrow(player, now, offset)
        followStride(player, now, offset)
        group.position.y -= landing
        group.rotation.x -= 0.13 * landing
        return
      }
      // Fixed review cameras can still preview the animation without playing.
      if (progress !== undefined) started = -Infinity
      const style = model.root.name
      const duration = previewDuration(style)
      const t = progress ?? (now - started) / duration
      const scoped = isSniper(style)
      const tail = scoped ? (reloadTail ?? finishMs(style) / duration) : 0
      const cycle = scoped ? cycleMotion(cycleProgress, t) : null
      const { lift, reach, dip, settle, grasp, pull, returnKick } = cycle ?? motion(t, tail)
      const gold = style === 'Deagle'
      const recoil = gold ? 1.91 * pistolKick(kick) : kick * (visualKick[style] ?? 1)
      if (gold) pistolAction(item, kick, player?.ammo, dip)
      const shotgun = style === 'Spas'
      if (shotgun) {
        const { pump, rack, lift, reach, dip } = spasAction(
          item,
          cycleProgress,
          t,
          kick,
          player?.ammo,
        )
        group.position.set(
          (1.59 - 0.22 * rack - 0.16 * lift) * offset,
          -1.52 + 0.142 * kick + 0.185 * rack + 0.29 * lift - 0.065 * dip,
          -5.23 + 0.41 * kick + 0.14 * pump - 0.13 * rack - 0.21 * lift,
        )
        group.rotation.set(
          0.118 + 0.084 * kick + 0.031 * rack - 0.028 * lift,
          0.206 + 0.084 * rack + 0.218 * lift,
          -0.04 - 0.036 * kick - 0.136 * rack - 0.682 * lift,
          'YXZ',
        )
        glove.position.set(
          -0.055 - 0.128 * reach - 0.436 * dip,
          -0.379 - 0.48 * reach - 1.27 * dip - 0.88 * dip * dip,
          -3.292 + 0.824 * pump + 2.22 * reach + 0.775 * dip,
        )
        glove.rotation.set(0.066 + 0.021 * reach, -0.09 * reach, -0.072 + 0.55 * reach)
        fingers[seat](0.17 * reach, 0, 0.2 * dip)
      } else if (sidearm || gold) {
        // Pose the whole prop with the right glove. The left palm follows
        // a separate arc, closing back under the wrist as the pose settles.
        group.position.set(
          ((gold ? 1.31 : 1.26) - 0.19 * lift) * offset,
          (gold ? -1.09 : -1.03) + 0.16 * lift - 0.13 * dip + 0.11 * recoil - 0.06 * settle,
          (gold ? -4.865 : -5.54) + 0.11 * lift + 0.19 * recoil,
        )
        group.rotation.set(
          0.123 + 0.115 * recoil + 0.11 * lift - 0.075 * dip,
          (gold ? 0.334 : 0.315) + 0.32 * lift,
          -0.06 - 0.36 * lift + 0.06 * settle,
          'YXZ',
        )
        glove.position.set(
          0.02 - 0.39 * reach,
          -1.053 - 0.48 * reach - 1.28 * dip,
          0.197 + 0.49 * reach,
        )
        glove.rotation.set(0.12 + 0.31 * reach, -0.14 + 0.31 * reach, -0.185 - 0.1 * reach)
        fingers[seat](0.15 * (1 - reach))
      } else {
        group.position.set(
          (1.59 - 0.12 * lift - 0.23 * grasp) * offset,
          (scoped ? -1.86 : current === 1 ? -1.55 : -1.49) +
            0.24 * lift -
            0.12 * dip +
            0.07 * recoil -
            0.09 * settle +
            0.37 * grasp +
            0.1 * pull -
            0.08 * returnKick,
          (scoped ? -5.48 : -5.03) - 0.35 * lift + 0.16 * recoil - 0.3 * grasp + 0.18 * pull,
        )
        group.rotation.set(
          (scoped ? 0.105 : 0.122) +
            recoil * 0.035 +
            0.073 * lift -
            0.045 * dip +
            0.067 * grasp +
            0.026 * pull -
            0.018 * returnKick,
          (scoped ? 0.187 : 0.211) + 0.17 * lift + 0.22 * grasp,
          -0.036 - 0.19 * lift + 0.034 * settle - 0.27 * grasp - 0.045 * pull + 0.04 * returnKick,
          'YXZ',
        )
        glove.position.copy(rests[seat])
        glove.position.x -= 0.5 * reach + 0.24 * Math.sin(Math.PI * reach)
        glove.position.y -= 0.88 * reach + 1.58 * dip + 0.45 * Math.sin(Math.PI * reach)
        glove.position.z += (current === 1 ? 0.47 * (1 - reach) : 0) + 1.65 * reach
        if (scoped) glove.position.y += 0.15 * reach
        const slide = model.slide
        fingers[seat](grasp * grasp)
        if (slide) {
          const travel = 0.7 * pull
          slide.position.z = travel
          const contact = (style === 'Ridge' ? -0.5 : -0.73) + travel
          const arc = Math.sin(Math.PI * grasp)
          glove.position.x += (-0.79 - glove.position.x) * grasp - 0.3 * arc
          glove.position.y += (-0.12 - glove.position.y) * grasp - 0.18 * arc
          glove.position.z += (contact - glove.position.z) * grasp
        }
        glove.rotation.set(
          0.42 * reach + 0.14 * grasp,
          0.32 * reach + 0.21 * grasp,
          -0.38 * reach - 0.26 * grasp - 0.1 * pull,
        )
        model.accent.position.y = -1.58 * dip
      }
      // The contact patch follows the glove as it leaves and rejoins the prop.
      if (daylight) daylight.grip.value.copy(glove.position)
      const height = group.position.y
      gesture.primary(now, !!cycle || (shotgun && cycleProgress < 0.7) || t < 1 || kick > 0, offset)
      if (sidearm || gold) {
        // Inspect closer and lower, leaving room for the longer silhouette
        // to rotate across a portrait viewport.
        const rise = group.position.y - height
        const narrow = 1 - T.MathUtils.smoothstep(innerWidth / innerHeight, 0.4, 0.92)
        group.position.y -= 0.58 * rise
        group.position.z += (2.32 - narrow * 5.6) * rise
      }
      if (style === 'Surge' || style === 'Swift' || shotgun) {
        // Leave room above the raised bridge and fit the longer outline
        // during inspection, even in a narrow browser window.
        const rise = group.position.y - height
        const narrow = rise * (1 - T.MathUtils.smoothstep(innerWidth / innerHeight, 0.44, 1.52))
        const compact = style === 'Swift'
        group.position.x -= 0.36 * narrow + (compact ? 0.13 * offset : 0)
        group.position.y -= (compact ? 0.04 : 0.16) + 0.31 * rise + 1.8 * narrow
        group.position.z -= (compact ? 0.28 : 0.76) * rise + 8.15 * narrow
        group.rotation.y -= 0.47 * narrow
      }
      followStride(player, now, offset)
      if (kick) raiseAt = -Infinity
      group.rotation.x -= 0.13 * landing
      group.position.y -= landing + 4 * (1 - T.MathUtils.smoothstep(now - raiseAt, 0, 180))
      if (kick > 0.57 && !(player?.lastSuppressed ?? suppressed)) {
        const energy = T.MathUtils.smoothstep(kick, 0.57, 1)
        const size = shotgun
          ? 1.84
          : gold
            ? 1.67
            : sidearm
              ? 0.92
              : style === 'Swift'
                ? 1.14
                : scoped
                  ? 1.61
                  : 1.35
        flash.visible = true
        flash.position.set(0, gold ? muzzle.y : 0.04, model.front - 0.14)
        flash.scale.setScalar(size * (1.15 - 0.18 * energy))
        flash.material.opacity = 0.9 * energy
        flash.material.rotation = (player?.shot ?? 0) * 2.4 + 0.34 * (1 - energy)
        if (daylight) {
          lightPoint.copy(flash.position).applyQuaternion(group.quaternion).add(group.position)
          daylight.pulse.value.set(lightPoint.x - 0.2, lightPoint.y + 0.13, lightPoint.z, energy)
        }
      }
    },
  }
}
