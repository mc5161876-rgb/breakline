import { detailReload } from './sidearm-reload.js'
import { actionPose, drawGun, mountHandle } from './gun-draw.js'
import { lowerMs } from './draw-timing.js'
import { lowArms } from './low-pose.js'
import { griddyArms } from './griddy.js'
import { dress, dressHands } from './outfit.js'
import { rolledHands, shortSleeves } from './wristband.js'
import { rimLight } from './outfit-gear.js'
import { paintFor, rigIndex, sanitizeWardrobe } from './wardrobe.js'
import { animateFinish, paintGun } from './gun-finish.js'
import {
  checkGrip,
  cellGrip,
  longGunGrip,
  pistolGrip,
  shellGrip,
  resetMagazine,
} from './reload-grip.js'
import { wardrobeStage } from './wardrobe-stage.js'
import { animatePrimaryAction } from './support-models.js'
import { spasAction } from './spas-model.js'
import { clone as cloneRig } from './utils/SkeletonUtils.js'
import { goldPistol, muzzle, pistolAction, pistolKick, pistolSupport } from './deagle.js'
import { dt } from './arena.js'
import { tempestAction, tempestFactory, tempestMuzzle } from './tempest.js'
import { carryMotion } from './carry.js'
import {
  leverCycleTicks,
  duelDefaults,
  isSniper,
  reloadActionTicks,
  reloadOverlap,
  reloadSpeed,
  reloadTicks,
  swingTicks,
  spasCapacity,
} from './duel.js'
import { blades, bladeId, pairedBlade } from './blade-catalog.js'
import { kitModels } from './kit-models.js'
import { assetUrl } from './asset-url.js'
import { bladeArms, bladeSleeves } from './blade-avatar.js'
import { worldPair } from './blade-chain.js'
import { deploy, fold, resetMechanism } from './blade-collection.js'
import { gestures, handPose } from './gestures.js'
import { fallRig } from './fall.js'
import { rigLeg } from './stride.js'
import { stridePose } from './gait.js'
import { jumpMotion } from './jump.js'
import { cycleMotion, motion, torsoPose, strideRate } from './pose.js'
import { utilityKinds, utilityRig } from './utility-view.js'
import { finish, prepareFinish } from './finish.js'
import * as T from './three.js'
import { GLTFLoader } from './GLTFLoader.js'
import { RoomEnvironment } from './RoomEnvironment.js'

import { isLeverOrBelt, primaryChoices as looks } from './gear-names.js'
export { looks }
export const characters = ['Harbor', 'Flint']
// The secondary shares prop materials but is never a primary selection.
const visualKick = {
  Lever: 1.5,
  Belt: 0.95,
  Swift: 0.54,
  Surge: 0.91,
  Ember: 0.81,
  Ridge: 1.04,
  Quarry: 1.29,
}
const firearms = [...looks, 'Cove']
const previewDuration = (style) => reloadTicks(duelDefaults, style) * dt * 1000
// One authoritative timer includes both the swap and the overlapping reach.
// Reconstruct either pose directly so seeking never depends on the prior frame.
function reloadStage(style, player, raw) {
  if (
    !(raw < 1) ||
    player?.reloadStartAmmo !== 0 ||
    (style === 'Spas' && player.ammo !== spasCapacity - 1)
  )
    return
  const extra = reloadActionTicks(style)
  const total = player.reloadTotal
  if (!extra || !(total > extra)) return
  const base = total - extra
  return {
    progress: Math.min(1, (raw * total) / base),
    age: ((raw * total - base) * dt * 1000 + reloadOverlap(style)) * reloadSpeed,
  }
}

export async function loadKit() {
  const loader = new GLTFLoader()
  const prepared = prepareFinish()
  const { props, hands, rival, flint, guestHands } = await kitModels(
    async (name) => (await loader.loadAsync(assetUrl('./' + name + '.glb'))).scene,
  )
  let pistol, buildTempest
  const kit = {
    props,
    hands,
    rival,
    flint,
    guestHands,
    gold: () => (pistol ??= goldPistol(kit.environment)).clone(),
    tempest: () => (buildTempest ??= tempestFactory(kit.environment))(),
  }
  kit.daylight = finish(kit, await prepared())
  const clothing = new Set()
  for (const body of [rival, flint])
    body.traverse((o) => {
      if (o.isMesh) clothing.add(o.material)
    })
  for (const material of clothing) rimLight(material)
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
    resetMagazine(mesh)
    if (!mesh.getObjectByName(name + '_Handle')) mountHandle(mesh)
    mesh.visible = name === 'Delta'
    mesh.getObjectByName(name + '_End').visible = false
    held.add(mesh)
  }
  // A world rig can be cloned while the player's blade is mid-spin.
  // Restore its grip and dial independently of the first-person animation.
  for (const { id, curved } of blades) {
    const item = resetMechanism(props.getObjectByName(id).clone())
    item.visible = false
    item.scale.setScalar(1)
    if (curved) {
      item.position.set(0, -0.586, 0.28)
      item.rotation.set(1.32, 0, Math.PI)
    } else {
      item.position.set(0, -0.98, 0.65)
      item.rotation.set(1.34, 0, -1.28)
    }
    held.add(item)
  }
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
  for (const arm of [forearm, body.getObjectByName('LeftForeArm')]) {
    if (sockets.has(arm)) continue
    const socket = new T.Vector3(0.103, 1.444, -0.44)
    for (let joint = arm; joint !== body; joint = joint.parent) socket.sub(joint.position)
    sockets.set(arm, socket)
  }
  held.position.copy(sockets.get(forearm))
  forearm.add(held)
}

function rigArms(body, seat) {
  const left = body.getObjectByName('LeftArm')
  const leftLower = body.getObjectByName('LeftForeArm')
  const right = body.getObjectByName('RightArm')
  const rightLower = body.getObjectByName('RightForeArm')
  let support
  const wield = bladeArms(left, leftLower, right, rightLower, sockets)
  return (player, phase, speed, cycle, recovery, reverse) => {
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
      const gold = !sidearm && player.appearance?.style === 'Deagle'
      let seating = 0
      if (sidearm || gold) {
        // The shorter prop brings the palms together. The two different
        // elbow pivots need distinct angles to meet the same hand contact.
        const { reach, dip } = motion(reloadProgress)
        seating = reach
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
      } else if (player.appearance?.style === 'Tempest') {
        const { reach, dip, recoil, latch } = cycle
        left.rotation.set(-0.189 * reach - 0.21 * dip, 0.12 * reach, -0.08 * dip)
        leftLower.rotation.set(
          0.267 * reach - 0.21 * dip + 0.052 * recoil,
          -0.132 * reach,
          -0.164 * reach,
        )
        rightLower.rotation.x += 0.037 * recoil - 0.022 * latch
      } else if (player.appearance?.style === 'Spas') {
        const { pump, rack, reach, dip, kick } = cycle
        left.rotation.set(0.098 - 0.197 * pump - 0.51 * reach - 0.08 * dip, 0.07 * reach, 0)
        leftLower.rotation.set(
          -0.161 + 0.29 * pump + 0.735 * reach - 0.184 * dip + 0.11 * kick + 0.048 * rack,
          0,
          -0.087 * reach,
        )
        rightLower.rotation.x += 0.11 * kick + 0.023 * rack
      } else if (cycle?.palm) {
        rightLower.rotation.x += 0.12 * cycle.reach
        rightLower.rotation.z -= 0.18 * cycle.reach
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
      if (seating) {
        support ??= pistolSupport(left, leftLower, sockets.get(leftLower))
        const plate = rightLower.getObjectByName(gold ? 'Deagle_Mag' : 'Cove_Mag')
        support(plate, gold, seating)
      } else if (cycle?.palm && cycle.reach) {
        support ??= pistolSupport(left, leftLower, sockets.get(leftLower))
        support(cycle.root, false, cycle.reach, cycle.palm)
      }
      return
    }
    const swing = speed * Math.cos(phase)
    left.rotation.set(-0.95 + 0.33 * swing, 0.12, -0.22)
    leftLower.rotation.set(0.35 + speed * 0.44, 0.58, -1.14, 'YXZ')
    if (player.toss) {
      const reach = Math.sin(Math.PI * Math.sqrt(swingProgress))
      left.rotation.x += 1.32 * reach
      leftLower.rotation.z += 0.83 * reach
      leftLower.rotation.y -= 0.47 * reach
    }
    const ring = player.karambit
    const name = ring ? player.appearance?.ring : player.appearance?.blade
    wield(name, ring, player.toss ? 1 : swingProgress, reverse, swing)
    // The unarmed hand normally drops to the thigh during a cut.
    if (player.crouch && !pairedBlade(name)) {
      left.rotation.x += 0.56 * player.crouch
      leftLower.rotation.z += 0.12 * player.crouch
    }
  }
}

const balanceAxis = new T.Vector3(1, 0, 0)
const balanceRotation = new T.Quaternion()
export function actor(scene, assets, teamSeat, configure) {
  // A duel can swap the two roles for replay. Each team actor keeps a
  // separate skeleton for its seat and shares all meshes and textures.
  const bodies = teamSeat === undefined ? [assets.rival, assets.flint] : []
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
  let prevCrouch,
    prevLook,
    prevEnd,
    prevPaint,
    prevInfected,
    prevPitch,
    prevReload,
    prevCycle,
    prevSwing,
    swingAt = -Infinity,
    reverse = false,
    prevOn,
    lastRecovery,
    recoveryAt,
    prevKick,
    wasMoving = false
  return (p, now) => {
    const flight = jump(p, now)
    const down = p?.hp === 0 && p.death
    const wardrobe = p?.appearance?.wardrobe
    const rig = rigIndex(wardrobe, p?.seat)
    if (fallTime != null && (!down || bodies[rig] !== body || down.time < fallTime)) {
      fall.reset()
      fallTime = null
      wasMoving = true
    }
    if (!p || (p.hp <= 0 && !down)) {
      if (!body?.visible) return false
      body.visible = false
      return true
    }
    // The selected skeleton controls arm lengths, sockets and rucksack depth.
    // The network seat still controls team membership and hit registration.
    const next = (bodies[rig] ??= assets.cloneMember(rig))
    if (next !== body) {
      if (body) scene.remove(body)
      body = next
      torso = body.getObjectByName('Torso')
      pelvis = body.getObjectByName('Pelvis')
      if (!equipment) {
        arrangeRival({ rival: body, props: assets.props })
        equipment = body.getObjectByName('RivalLooks')
      } else mountGear(body, equipment)
      arms = rigArms(body, rig)
      if (!rigs.has(body))
        rigs.set(body, {
          lowArms: lowArms(T, body),
          legs: [-1, 1].map((side) => rigLeg(T, body, side)),
          fall: fallRig(T, body, equipment, contacts, rig),
        })
      legs = rigs.get(body).legs
      fall = rigs.get(body).fall
      body.traverse((o) => {
        if (o.isMesh) {
          // Bounds include the extended stride and grounded shoulders after a fall.
          if (o.isSkinnedMesh) configure?.(o)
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
    const changedOutfit = dress(body, wardrobe, infected)
    prevInfected = infected
    if (down && fallTime >= 1.2 && down.time >= 1.2) return false
    const phase = p.gait ?? now * strideRate
    const posture = torsoPose(p, phase)
    const { speed: v, dip, lean, twist, roll, dance } = posture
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
        ? bladeId(p.appearance?.ring, true)
        : bladeId(p.appearance?.blade)
      : p.sidearm
        ? 'Cove'
        : p.appearance?.style || 'Delta'
    const look = recovery ? null : p.utility || weapon,
      end = !!p.appearance?.suppressed
    const paint = paintFor(wardrobe, look)
    const repaint = prevLook !== look || prevPaint !== paint
    const moving =
      !!dance || recovery > 0 || v > 0.001 || !p.on || flight.blend > 0 || (p.air ?? 0) > 0
    const stage = !p.knife && !p.utility && look && reloadStage(look, p, p.reloadProgress)
    const action = stage && actionPose(look, stage.age)
    let cycle
    if (look === 'Tempest') {
      let active = equipment.getObjectByName(look)
      if (!active) {
        active = assets.tempest()
        equipment.add(active)
      }
      cycle = tempestAction(
        active,
        now,
        p.kick,
        stage?.progress ?? p.reloadProgress,
        p.ammo,
        p.shot,
      )
      if (action && stage.age >= 0) {
        active.getObjectByName('Tempest_Port').position.z = action.travel
        active.getObjectByName('Tempest_Starboard').position.z = action.rail
        cycle.reach = Math.max(cycle.reach, action.grasp)
      }
    }
    const changed =
      prevCrouch !== p.crouch ||
      down ||
      !body.visible ||
      moving ||
      wasMoving ||
      prevPitch !== p.pitch ||
      prevReload !== p.reloadProgress ||
      prevCycle !== p.cycleProgress ||
      prevSwing !== p.swingProgress ||
      (p.swingReverse != null && reverse !== p.swingReverse) ||
      prevOn !== p.on ||
      ((isLeverOrBelt(look) ||
        look === 'Cove' ||
        look === 'Deagle' ||
        look === 'Spas' ||
        look === 'Tempest') &&
        prevKick !== p.kick) ||
      changedOutfit ||
      repaint ||
      prevEnd !== end ||
      shadowKey.x !== p.x ||
      shadowKey.y !== p.y ||
      shadowKey.z !== p.z ||
      shadowKey.w !== p.yaw
    if (!changed) {
      // An idle actor can still have a moving finish. Leave the shadow cache intact.
      if (!p.knife && !p.utility && look && paint !== 'Standard')
        animateFinish(equipment.getObjectByName(look), now, p.kick, p.reloadProgress)
      return false
    }
    shadowKey.set(p.x, p.y, p.z, p.yaw)
    wasMoving = moving
    prevCrouch = p.crouch
    prevKick = p.kick
    prevLook = look
    prevPaint = paint
    prevEnd = end
    prevPitch = p.pitch
    prevReload = p.reloadProgress
    prevCycle = p.cycleProgress
    // Paired live strokes and replay seeks carry their active hand.
    // Single blades and older snapshots infer it from a wrapped timer.
    if (!p.knife || p.toss || now < swingAt || repaint) {
      swingAt = -Infinity
      reverse = false
    }
    if (
      p.knife &&
      !p.toss &&
      p.swingProgress < 1 &&
      (swingAt === -Infinity || p.swingProgress < (prevSwing ?? 1) - 0.14)
    ) {
      const onset = now - p.swingProgress * swingTicks * dt * 1000
      if (onset - swingAt > 230) {
        const persistent = pairedBlade(look) && swingAt !== -Infinity
        reverse = !reverse && (persistent || onset - swingAt < swingTicks * dt * 1000 + 390)
        swingAt = onset
      }
    }
    if (p.knife && !p.toss && p.swingReverse != null) reverse = p.swingReverse
    prevSwing = p.swingProgress
    prevOn = p.on
    body.visible = true
    if (look === 'Deagle' && !equipment.getObjectByName(look)) equipment.add(assets.gold())
    for (const item of equipment.children) {
      item.visible = item.name === look
      if (item.visible && !p.knife && !p.utility) {
        if (repaint) paintGun(item, paint)
        animateFinish(item, now, p.kick, p.reloadProgress)
        if (item.name === 'Tempest') continue
        if (item.name === 'Cove' || item.name === 'Deagle') {
          const ammo = item.name === 'Cove' ? (p.handgunAmmo ?? p.ammo) : p.ammo
          if (item.name === 'Cove') {
            item.getObjectByName('Cove_End').visible = end
          }
          const t = p.reloadProgress ?? 1
          pistolAction(item, p.kick || 0, ammo, motion(t).dip, t)
          continue
        }
        if (isLeverOrBelt(item.name)) {
          const age = p.lastStyle === item.name && p.shot ? p.shotAge : Infinity
          cycle = animatePrimaryAction(item, age, stage?.progress ?? p.reloadProgress, p)
          if (action && item.name === 'Belt') {
            item.getObjectByName('Belt_Slide').position.z = action.travel
            cycle.palm.lerp(new T.Vector3(-0.82, -0.09, -0.636 + action.travel), action.grasp)
            cycle.reach = Math.max(cycle.reach, action.grasp)
          }
          continue
        }
        if (item.name === 'Spas') {
          cycle = spasAction(
            item,
            p.cycleProgress,
            stage?.progress ?? p.reloadProgress,
            p.kick,
            p.ammo,
            true,
            p.reloadStartAmmo,
          )
          if (action) {
            item.getObjectByName('Spas_Pump').position.z = action.travel
            cycle.pump = action.pull
            cycle.rack = action.grasp
          }
          continue
        }
        item.getObjectByName(item.name + '_End').visible = end
        const slide = item.getObjectByName(item.name + '_Slide')
        if (slide) {
          cycle = action || cycleMotion(p.cycleProgress, p.reloadProgress)
          slide.rotation.z = action?.angle ?? 0
          slide.position.z =
            action?.travel ?? 0.7 * (cycle ?? motion(p.reloadProgress ?? 1, p.reloadTail)).pull
        } else {
          const handle = item.getObjectByName(item.name + '_Handle')
          if (handle) handle.position.z = action?.travel ?? 0
          cycle = action
        }
      }
    }
    body.position.set(p.x, p.y, p.z)
    body.rotation.y = p.yaw + (dance?.spin ?? 0)
    const gait = stridePose(p, phase, flight)
    if (posture.crouch) {
      gait.crouch = posture.crouch
      gait.push = posture.back
      gait.dip = dip
    }
    if (dance) {
      Object.assign(gait, { dance, hip: dance.hip, dip, amount: 0, pivot: 0, tuck: 0 })
    }
    for (let i = 0; i < 2; i++) legs[i](gait, contacts[i], p, now)
    // Shift the weight over the supporting foot without taking the head
    // off the shared torso pose evaluated in the simulation.
    pelvis.position.x = gait.hip
    torso.position.x = dance ? 0 : -gait.hip
    const localRig = rigs.get(body)
    const seated = localRig.lowArms
    seated.reset()
    arms(p, phase, v, cycle, recovery, reverse)
    seated.pose(posture, p)
    torso.rotation.set(lean, twist, roll, 'YXZ')
    const pitch = dance?.rootPitch ?? 0
    pelvis.rotation.x = pitch
    pelvis.position.y = -dip + torso.position.y * (1 - Math.cos(pitch))
    pelvis.position.z =
      -(dance?.forward ?? 0) - torso.position.y * Math.sin(pitch) + (gait.push || 0)
    if (pitch) torso.quaternion.premultiply(balanceRotation.setFromAxisAngle(balanceAxis, -pitch))
    equipment.visible = !dance
    if (dance) localRig.emote ??= griddyArms(body)
    localRig.emote?.(dance, wardrobe?.gloves)
    const t = p.toss ? 1 : (p.swingProgress ?? 1)
    if (pairedBlade(look)) {
      localRig.pairs ??= new Map()
      if (!localRig.pairs.has(look))
        localRig.pairs.set(
          look,
          worldPair(
            body,
            equipment.getObjectByName(look),
            sockets.get(body.getObjectByName('LeftForeArm')),
          ),
        )
    }
    if (look === 'Butterfly') {
      const kick = T.MathUtils.smoothstep(t, 0.583, 0.817) - T.MathUtils.smoothstep(t, 0.817, 1)
      fold(equipment.getObjectByName(look), -0.18 * kick, 0.83 * kick)
    } else if (look === 'Switchclaw') {
      const smooth = T.MathUtils.smoothstep
      const spread =
        1 -
        0.82 * (smooth(t, 0, 0.175) - smooth(t, 0.175, 0.432)) +
        0.27 * (smooth(t, 0.31, 0.521) - smooth(t, 0.521, 0.821))
      deploy(equipment.getObjectByName(look), spread)
    } else if (look === 'Orbit') {
      const spin = T.MathUtils.smoothstep(t, 0.716, 0.996) * (reverse ? -1 : 1)
      const item = equipment.getObjectByName(look)
      item.rotation.x = 1.32 + 2 * Math.PI * spin
      item.getObjectByName('Orbit dial').rotation.x = -4 * Math.PI * spin
    }
    const activePair = !dance && localRig.pairs?.get(look)
    if (localRig.pairs) {
      for (const pair of localRig.pairs.values()) pair.prepare(pair === activePair, down)
    }
    if (down) {
      fallTime = down.time
      fall.draw(p)
    }
    // The fall moves the main equipment out of its socket. Both chain
    // endpoints must follow those final transforms, also after a seek.
    if (activePair) activePair.pose(t, reverse, down)
    const blade = p.knife && !dance && !down && !p.utility && !recovery && !p.toss
    if (blade) localRig.sleeves ??= bladeSleeves(body)
    localRig.sleeves?.(blade ? look : null)
    return true
  }
}

// A short additive pulse, composited behind the foreground silhouette. Paint
// its halo and irregular petals once, then vary only transform and fade.
function glowSprite(cold = false) {
  const pad = document.createElement('canvas')
  pad.width = pad.height = 128
  const ctx = pad.getContext('2d')
  ctx.translate(64, 64)
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 64)
  light.addColorStop(0, cold ? '#edffff' : '#fff9d4')
  light.addColorStop(0.16, cold ? '#bdfffff2' : '#ffe7a8f2')
  light.addColorStop(0.29, cold ? '#42dfff9c' : '#ffaa4b9c')
  light.addColorStop(0.56, cold ? '#1373ff41' : '#ff7b2341')
  light.addColorStop(1, cold ? '#0e50ff00' : '#ff692300')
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
    ray.addColorStop(0, cold ? '#ddffffd1' : '#ffffd4d1')
    ray.addColorStop(0.6, cold ? '#58d8ffab' : '#ffa52eab')
    ray.addColorStop(1, cold ? '#1363ff00' : '#f88d1100')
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
  let playerSeat = 0,
    wardrobe = sanitizeWardrobe(),
    seat = 0,
    glove = hands.getObjectByName('Left'),
    free = hands.getObjectByName('Free')
  // Follow the loop around the receiver pin with the trigger hand.
  // Restore the stock grip before any other pose, including a quick swap.
  const triggerRest = new T.Object3D()
  let leverHand
  let inserting
  const rests = [hands, guestHands].map((rig) => rig.getObjectByName('Left').position.clone())
  const fingers = [hands, guestHands].map(handPose)
  const longCuffs = { parts: hands.children.slice(), pose: fingers[0] }
  let shortCuffs,
    cuffs = longCuffs
  const models = firearms.map((name) => ({
    front: new T.Box3().setFromObject(props.getObjectByName(name + '_Body')).min.z,
    root: props.getObjectByName(name),
    handle: mountHandle(props.getObjectByName(name)),
    end: props.getObjectByName(name + '_End'),
    accent: props.getObjectByName(name + '_Mag'),
    slide: props.getObjectByName(name + '_Slide'),
  }))
  const melee = new Map()
  for (const { id, curved } of blades) {
    const object = props.getObjectByName(id)
    melee.set(id, object)
    if (curved) {
      object.position.set(0.01, -0.42, 0.23)
      object.rotation.set(1.32, 0, Math.PI)
      object.scale.setScalar(0.75)
    } else {
      object.position.set(0, -0.98, 0.65)
      object.rotation.set(1.34, 0, -1.96)
      object.scale.setScalar(0.9)
    }
  }
  let knife = melee.get('Knife'),
    curved = melee.get('Karambit')
  const gesture = gestures(group, knife, curved)
  const counterPivot = new T.Vector3()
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
  let shown,
    blade,
    sidearm = false,
    lower,
    current,
    pistol,
    storm,
    stormFlash,
    raiseAt = -Infinity,
    started = -Infinity
  for (const { root } of models) root.visible = false
  function select(name, extension = suppressed) {
    gesture.cancel()
    // Bot replays can select an extra primary without extending the picker.
    if (name === 'Tempest' && playerSeat % 2 === 1) {
      if (!storm) {
        storm = { root: assets.tempest(), front: tempestMuzzle.z }
        storm.root.visible = false
        stormFlash = glowSprite(true)
        stormFlash.visible = false
        props.add(storm.root)
        paintGun(storm.root, paintFor(wardrobe, name))
        group.add(stormFlash)
      }
      current = -2
      suppressed = false
      started = -Infinity
      return
    }
    if (name === 'Deagle' && playerSeat % 2 === 1) {
      if (!pistol) {
        pistol = { root: assets.gold(), front: muzzle.z }
        pistol.root.visible = false
        props.add(pistol.root)
        paintGun(pistol.root, paintFor(wardrobe, name))
      }
      current = -1
      suppressed = false
      started = -Infinity
      return
    }
    current = looks.indexOf(name)
    if (current < 0) current = 1
    suppressed = extension && name !== 'Spas' && !isLeverOrBelt(name)
    started = -Infinity
    models.forEach(({ end, accent, slide }) => {
      if (slide) slide.position.z = 0
      accent?.position.set(0, 0, 0)
      accent?.rotation.set(0, 0, 0)
      end.visible = suppressed
    })
  }
  function lowerShown(now) {
    if (!shown || lower) return
    lower = { at: now, y: group.position.y }
    gesture.lowering(true)
  }
  let redrawAt = -Infinity
  const drawCarry = { z: 0, angle: 0, weight: 0 }
  // Repeated slot taps start at the last visible pose, even mid-inspection.
  const previousGun = new T.Object3D()
  const previousPalm = new T.Object3D()
  function equip(now, karambit) {
    redrawAt = -Infinity
    lowerShown(now)
    raiseAt = lower ? lower.at + lowerMs : now
    gesture.select(raiseAt, karambit)
    started = -Infinity
  }
  function setSeat(id) {
    playerSeat = id
    const index = rigIndex(wardrobe, playerSeat)
    if (seat === index) return
    seat = index
    hands.visible = index === 0
    guestHands.visible = index === 1
    const active = index === 0 ? hands : guestHands
    glove = active.getObjectByName('Left')
    free = active.getObjectByName('Free')
  }
  function setWardrobe(raw) {
    const next = sanitizeWardrobe(raw)
    if (
      next.suit !== wardrobe.suit ||
      next.gloves !== wardrobe.gloves ||
      next.role !== wardrobe.role ||
      next.sex !== wardrobe.sex ||
      next.skin !== wardrobe.skin
    ) {
      const short = next.sex === 'Male' && shortSleeves(next)
      if (short && !shortCuffs) {
        const rolled = rolledHands(hands, guestHands)
        shortCuffs = { parts: rolled.children.slice(), pose: handPose(rolled) }
      }
      const active = short ? shortCuffs : longCuffs
      if (cuffs !== active) {
        cuffs = active
        hands.clear().add(...cuffs.parts)
        fingers[0] = cuffs.pose
        seat = -1
      }
      dressHands(hands, next)
      dressHands(guestHands, next)
    }
    for (const model of [...models, pistol, storm]) {
      if (!model) continue
      const { root } = model
      const finish = paintFor(next, root.name)
      if (finish !== paintFor(wardrobe, root.name)) paintGun(root, finish)
    }
    wardrobe = next
    setSeat(playerSeat)
  }
  select(initial)
  const flash = glowSprite()
  const lightPoint = new T.Vector3()
  let studio
  group.add(flash)
  return {
    light,
    select,
    fittingRoom(options) {
      studio ??= wardrobeStage(renderer, assets, actor)
      studio(options)
    },
    // A replay can jump over the start of a throw or change POV mid-air.
    seekUtility(kind, since, release) {
      utility.seek(kind, since, release)
      lower = null
      raiseAt = -Infinity
    },
    holdUtility(kind, now = performance.now()) {
      if (kind === (utility.item?.name ?? null)) return
      if (kind) {
        if (!utilityKinds.includes(kind)) return
        lowerShown(now)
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
    setBlades(straight, ring, now = performance.now()) {
      knife = melee.get(bladeId(straight))
      curved = melee.get(bladeId(ring, true))
      gesture.choose(knife, curved)
      const active = gesture.curved ? curved : knife
      if (blade && blade !== active) {
        blade = active
        equip(now, gesture.curved)
      }
    },
    setKnife(on, now, karambit = false) {
      blade = on ? (karambit ? curved : knife) : null
      if (on) sidearm = false
      equip(now, karambit)
    },
    get raiseAt() {
      return raiseAt
    },
    redraw(now) {
      if (blade || utility.item || lower || reduced?.matches) return false
      const part =
        shown?.getObjectByName(shown.name + '_Handle') ??
        shown?.getObjectByName(shown.name + '_Slide') ??
        shown?.getObjectByName('Spas_Pump') ??
        shown?.getObjectByName('Tempest_Port')
      drawCarry.z = part?.position.z ?? 0
      drawCarry.angle = part?.rotation.z ?? 0
      previousGun.position.copy(group.position)
      previousGun.quaternion.copy(group.quaternion)
      previousPalm.position.copy(glove.position)
      previousPalm.quaternion.copy(glove.quaternion)
      gesture.cancel()
      redrawAt = now
      raiseAt = -Infinity
      return true
    },
    inspect(now) {
      redrawAt = -Infinity
      return gesture.inspect(now, blade)
    },
    swing: gesture.swing,
    seekSwing: gesture.seekSwing,
    get swingReverse() {
      return gesture.swingReverse
    },
    cancelGesture: gesture.cancel,
    beginEmote: gesture.beginEmote,
    setSeat,
    setWardrobe,
    reload(now) {
      if (
        now - started >=
        previewDuration(sidearm ? 'Cove' : current === -2 ? 'Tempest' : looks[current])
      )
        started = now
    },
    status() {
      return {
        style: current === -2 ? 'Tempest' : current === -1 ? 'Deagle' : looks[current],
        suppressed,
        sidearm,
        knife: !!blade,
        karambit: blade === curved,
        blade: knife.name,
        ring: curved.name,
        character: characters[seat],
        seat: playerSeat,
        wardrobe: { ...wardrobe },
      }
    },
    draw(now, kick, v, progress, reloadTail, gait = 0, cycleProgress, player) {
      if (leverHand) {
        leverHand.position.copy(triggerRest.position)
        leverHand.quaternion.copy(triggerRest.quaternion)
        leverHand = undefined
      }
      flash.visible = false
      if (stormFlash) stormFlash.visible = false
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
      gesture.lowering(false)
      const model = sidearm
        ? models.at(-1)
        : current === -2
          ? storm
          : current === -1
            ? pistol
            : models[current]
      const returned = utility.returning(now)
      if (returned !== undefined) {
        raiseAt = returned
        gesture.select(raiseAt, gesture.curved)
      }
      const item = utility.item || blade || model.root
      if (shown !== item) {
        inserting = undefined
        if (shown?.name === 'Spas') shown.userData.startAmmo = undefined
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
      const raw = progress ?? (now - started) / duration
      const scoped = isSniper(style)
      const chamber = reloadStage(style, player, raw)
      const t = chamber?.progress ?? raw
      const tail = scoped && !chamber ? (reloadTail ?? 0) : 0
      const cycle = scoped ? cycleMotion(cycleProgress, t) : null
      const { lift, dip, settle, grasp, pull, returnKick } = cycle ?? motion(t, tail)
      const gold = style === 'Deagle'
      const recoil = gold ? 1.91 * pistolKick(kick) : kick * (visualKick[style] ?? 1)
      const shotgun = style === 'Spas'
      const tempest = style === 'Tempest'
      if (tempest) {
        const { lift, dip, recoil, latch } = tempestAction(
          item,
          now,
          kick,
          t,
          player?.ammo,
          player?.shot,
        )
        group.position.set(
          (1.46 - 0.22 * lift) * offset,
          -1.39 + 0.218 * lift - 0.112 * dip + 0.082 * recoil - 0.09 * latch,
          -4.97 - 0.327 * lift + 0.211 * recoil,
        )
        group.rotation.set(
          0.125 + 0.039 * recoil + 0.079 * lift - 0.054 * dip,
          0.218 + 0.263 * lift,
          -0.052 - 0.531 * lift + 0.094 * latch,
          'YXZ',
        )
        // Pivot the rear counter toward the centre of a phone screen.
        // Hold the barrel tip on the same sight line at rest and in recoil.
        const compact = 1 - T.MathUtils.smoothstep(innerWidth / innerHeight, 0.37, 0.81)
        if (compact) {
          const { y, z } = tempestMuzzle
          group.position.add(counterPivot.set(0, y, z).applyQuaternion(group.quaternion))
          group.rotation.y -= 0.058 * compact
          group.position.sub(counterPivot.set(0, y, z).applyQuaternion(group.quaternion))
        }
        group.rotation.x -= 0.1 * lift
        group.position.z -= 1.1 * compact * lift
        fingers[seat](cellGrip(group, glove, item, t, lift, dip, offset))
      } else if (style === 'Belt') {
        const age = player?.lastStyle === style && player.shot ? player.shotAge : Infinity
        const { palm, reach, drop, guide, onLid, latch } = animatePrimaryAction(
          item,
          age,
          t,
          player,
        )
        group.position.set(
          (1.59 - 0.27 * lift) * offset,
          -1.61 + 0.07 * recoil + 0.54 * lift - 0.14 * drop - 0.09 * latch,
          -5.31 + 0.16 * recoil - 1.44 * lift,
        )
        group.rotation.set(
          0.122 + 0.035 * recoil - 0.045 * drop - 0.055 * latch,
          0.211 + 0.29 * lift,
          -0.036 - 0.44 * lift - 0.075 * guide + 0.09 * latch,
          'YXZ',
        )
        glove.position.copy(rests[seat]).lerp(palm, reach)
        glove.position.x -= 0.64 * Math.sin(Math.PI * reach)
        glove.rotation.set(
          0.13 * reach,
          -0.16 * reach,
          (0.13 + 0.64 * onLid + 0.33 * guide) * reach,
        )
        fingers[seat](reach * (0.43 - 0.22 * onLid))
      } else if (style === 'Lever') {
        const age = cycleProgress < 1 ? cycleProgress * leverCycleTicks : Infinity
        const lever = age < leverCycleTicks ? Math.sin((Math.PI * age) / leverCycleTicks) ** 2 : 0
        const pose = animatePrimaryAction(item, age, t, player)
        // Firing interrupts the insert immediately. Unwind the wrist over
        // the first few frames of recoil, without delaying the shot.
        if (t < 1 && player) {
          inserting = { pose, at: now, shot: player.shot }
        } else if (
          inserting &&
          now >= inserting.at &&
          now - inserting.at < 105 &&
          player?.shot === inserting.shot + 1 &&
          age < 7
        ) {
          const weight = 1 - T.MathUtils.smoothstep(now - inserting.at, 0, 105)
          pose.palm.copy(inserting.pose.palm)
          pose.reach = inserting.pose.reach * weight
          pose.roll = inserting.pose.roll * weight
        } else inserting = undefined
        const { reach, roll, palm, press } = pose
        group.position.set(
          (1.52 - 0.22 * roll) * offset,
          -1.41 + 0.12 * kick + 0.08 * roll + 0.025 * press - 0.13 * lever,
          -5.16 + 0.34 * kick - 0.33 * roll,
        )
        group.rotation.set(
          0.125 + 0.078 * kick - 0.045 * lever,
          0.208 + 0.1 * lever + 0.28 * roll,
          -0.037 - 0.49 * roll - 0.13 * lever + 0.025 * press,
          'YXZ',
        )
        glove.position.copy(rests[seat]).lerp(palm, reach)
        glove.rotation.set(0.16 * reach, -0.12 * reach, 0.38 * reach)
        if (lever > 0) {
          const loop = item.getObjectByName('Lever_Loop')
          leverHand = glove.parent.getObjectByName('Right')
          triggerRest.position.copy(leverHand.position)
          triggerRest.quaternion.copy(leverHand.quaternion)
          leverHand.position.sub(loop.position).applyQuaternion(loop.quaternion).add(loop.position)
          leverHand.rotation.x += loop.rotation.x * 0.42
        }
        fingers[seat](0.28 * reach, 0, 0, 0.45 * lever)
      } else if (shotgun) {
        const action = spasAction(
          item,
          cycleProgress,
          t,
          kick,
          player?.ammo,
          false,
          player?.reloadStartAmmo,
        )
        const { pump, rack, lift, dip } = action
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
        fingers[seat](shellGrip(group, glove, action, offset), 0, 0.2 * dip)
      } else if (sidearm || gold) {
        const ammo = gold ? player?.ammo : (player?.handgunAmmo ?? player?.ammo)
        pistolAction(item, kick, ammo, dip, t)
        // Present the grip to the support hand. Keep the insertion path
        // clear of the sight and drive the palm and plate together.
        group.position.set(
          ((gold ? 1.31 : 1.26) + 0.44 * lift) * offset,
          (gold ? -1.09 : -1.03) + 0.46 * lift - 0.13 * dip + 0.11 * recoil - 0.06 * settle,
          (gold ? -4.865 : -5.54) - (gold ? 2.32 : 1.65) * lift + 0.19 * recoil,
        )
        group.rotation.set(
          0.123 + 0.115 * recoil - 0.04 * lift - 0.035 * dip,
          (gold ? 0.334 : 0.315) + 0.22 * lift,
          -0.06 - 0.44 * lift + 0.06 * settle,
          'YXZ',
        )
        fingers[seat](pistolGrip(glove, item, t))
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
        const clasp = longGunGrip(group, glove, rests[seat], model, t / (1 - tail), lift, offset)
        const slide = model.slide
        fingers[seat](clasp + (1 - clasp) * grasp * grasp)
        if (slide) {
          const travel = 0.7 * pull
          slide.rotation.z = 0
          slide.position.z = travel
          const contact = (style === 'Ridge' ? -0.5 : -0.73) + travel
          const arc = Math.sin(Math.PI * grasp)
          glove.position.x += (-0.79 - glove.position.x) * grasp - 0.3 * arc
          glove.position.y += (-0.12 - glove.position.y) * grasp - 0.18 * arc
          glove.position.z += (contact - glove.position.z) * grasp
          if (grasp) {
            glove.rotation.x += (0.14 - glove.rotation.x) * grasp
            glove.rotation.y += (0.21 - glove.rotation.y) * grasp
            glove.rotation.z += ((t < 1 ? 0.43 : -0.26) - glove.rotation.z) * grasp - 0.1 * pull
          }
        }
      }
      if ((sidearm || gold || shotgun) && t > 0 && t < 1)
        detailReload(group, glove, item, t, offset, player)
      const compact = style === 'Swift'
      if (style === 'Surge' || compact || shotgun) {
        if (compact) group.position.x -= 0.13 * offset
        group.position.y -= compact ? 0.04 : 0.16
      }
      const busy =
        (style === 'Lever' && cycleProgress < 1) ||
        !!cycle ||
        (shotgun && cycleProgress < 0.7) ||
        raw < 1 ||
        kick > 0
      const inspection = gesture.primary(now, busy, offset)
      if (inspection) {
        // Move only the hands. The world camera, scope, and reticle never
        // follow the display pose. Extend as the stock rolls towards us.
        const { lift: reveal, roll } = inspection
        const aspect = innerWidth / innerHeight
        const narrow = 1 - T.MathUtils.smoothstep(aspect, 0.38, 1.45)
        const phone = 1 - T.MathUtils.smoothstep(aspect, 0.32, 0.83)
        group.position.z -= (gold ? 2.7 : 0.94) * (0.55 * reveal - roll) * (1 - phone)
        if (sidearm || gold) {
          group.position.y -= 0.4 * reveal
          group.position.z += ((gold ? 0.58 : 1.6) - 3.86 * phone) * reveal
          group.rotation.y -= 0.185 * phone * reveal
        } else if (tempest) {
          tempestAction(item, now, kick, t, player?.ammo, player?.shot, reveal)
          group.position.z -= (6.9 * narrow - 0.68 - 1.35 * phone) * reveal
          group.position.x -= (0.54 * offset - 0.22 * narrow) * reveal
          group.position.y -= 1.72 * narrow * reveal
          group.rotation.y += (0.147 - 0.29 * narrow - 0.15 * phone) * reveal
          group.rotation.z -= 0.15 * reveal
        } else {
          // The hinged SPAS stock extends below the wrist and needs extra
          // space on the right while both hands stay on their grips.
          group.position.x -= ((shotgun ? 1.98 : 1.11) + 0.46 * narrow) * offset * reveal
          group.position.y -= ((shotgun ? 0.11 : -0.03) + 0.76 * narrow + 0.61 * phone) * reveal
          group.position.z -= (0.66 + 2.46 * narrow + 2.3 * phone) * reveal
          group.rotation.x -= 0.08 * (1 - narrow) * reveal
          group.rotation.y -= (0.25 * narrow + 0.31 * phone) * reveal
          if (shotgun) group.rotation.y += 0.06 * (1 - narrow) * reveal
          group.rotation.z -= (shotgun ? 0.216 : 0.175) * (1 - phone) * reveal
        }
        const { reach, tap, turn } = inspection
        if (shotgun || style === 'Lever') {
          // Keep the pump locked. Slide the palm back along its ribs.
          glove.position.z += 0.32 * reach
          glove.rotation.z -= 0.14 * reach
          fingers[seat](0.24 * reach)
        } else if (reach) {
          fingers[seat](checkGrip(glove, item, reach, sidearm || gold))
        }
        group.position.y += 0.075 * tap
        group.rotation.x += 0.027 * tap - 0.045 * turn
        group.rotation.y -= (sidearm || gold ? 0.21 : 0.115) * turn * offset
        group.position.x += 0.24 * turn * offset
      }
      animateFinish(item, now, kick, t, inspection?.lift)
      if (model.handle) model.handle.position.z = 0
      if (chamber) {
        drawCarry.weight = 0
        drawGun(model, group, glove, fingers[seat], chamber.age, offset, false, drawCarry, true)
      }
      if (busy) raiseAt = redrawAt = -Infinity
      if (!inspection && !reduced?.matches) {
        const repeat = redrawAt > raiseAt
        const age = now - (repeat ? redrawAt : raiseAt)
        drawCarry.weight = repeat ? 1 - T.MathUtils.smoothstep(age, 0, 125) : 0
        if (Number.isFinite(age))
          drawGun(model, group, glove, fingers[seat], age, offset, repeat, drawCarry)
        if (drawCarry.weight) {
          group.position.lerp(previousGun.position, drawCarry.weight)
          group.quaternion.slerp(previousGun.quaternion, drawCarry.weight)
          glove.position.lerp(previousPalm.position, drawCarry.weight)
          glove.quaternion.slerp(previousPalm.quaternion, drawCarry.weight)
        }
      }
      if (daylight) daylight.grip.value.copy(glove.position)
      followStride(player, now, offset)
      group.rotation.x -= 0.13 * landing
      group.position.y -= landing + 4 * (1 - T.MathUtils.smoothstep(now - raiseAt, 0, 215))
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
        const pulse = tempest ? stormFlash : flash
        pulse.visible = true
        pulse.position.set(
          0,
          gold ? muzzle.y : tempest ? tempestMuzzle.y : 0.04,
          model.front - 0.14,
        )
        pulse.scale.setScalar(size * (1.15 - 0.18 * energy))
        pulse.material.opacity = 0.9 * energy
        pulse.material.rotation = (player?.shot ?? 0) * 2.4 + 0.34 * (1 - energy)
        if (daylight) {
          lightPoint.copy(pulse.position).applyQuaternion(group.quaternion).add(group.position)
          daylight.pulse.value.set(
            lightPoint.x - 0.2,
            lightPoint.y + 0.13,
            lightPoint.z,
            tempest ? -energy : energy,
          )
        }
      }
    },
  }
}
