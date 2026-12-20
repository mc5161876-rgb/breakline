import * as T from './three.js'
import { eyeHeight } from './stance.js'
import { visibleFrom } from './utility.js'

// The point of the badge anchors just above the helmet. In addition to the
// cyan rim, a white chevron and squad number identify a friendly player.
function badge(seat, outbreak) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')
  g.beginPath()
  g.moveTo(23, 11)
  g.lineTo(105, 11)
  g.lineTo(105, 85)
  g.lineTo(64, 114)
  g.lineTo(23, 85)
  g.closePath()
  g.lineJoin = 'round'
  g.fillStyle = '#081920'
  g.fill()
  g.lineWidth = 12
  g.strokeStyle = '#081920'
  g.stroke()
  g.lineWidth = 5
  g.strokeStyle = '#66f5f5'
  g.stroke()
  g.beginPath()
  g.moveTo(40, 76)
  g.lineTo(64, 91)
  g.lineTo(88, 76)
  g.lineWidth = 8
  g.strokeStyle = g.fillStyle = '#ffffff'
  g.stroke()
  g.font = '900 65px sans-serif'
  g.textAlign = 'center'
  g.fillText(String(1 + (outbreak ? seat : Math.floor(seat / 2))), 64, 69)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, fog: false }))
  sprite.center.y = 0
  sprite.name = 'Ally ' + seat
  return sprite
}

function mark(sprite, target, camera, pov, effects, boards) {
  sprite.visible = false
  if (!target?.hp) return
  const x = target.x - pov.x,
    y = target.y + eyeHeight(target) - pov.y,
    z = target.z - pov.z
  const depth = -(
    x * camera.matrix.elements[8] +
    y * camera.matrix.elements[9] +
    z * camera.matrix.elements[10]
  )
  // A high marker can peek over a low roof even with depth testing. Require
  // a clear path to the head itself, and suppress tags across active smoke.
  if (depth < 0.15 || !visibleFrom(target, eyeHeight(target), pov.x, pov.y, pov.z, boards)) return
  for (const e of effects) {
    if (!e.active || e.kind !== 'smoke') continue
    const dx = e.x - pov.x,
      dy = e.y + 1.32 - pov.y,
      dz = e.z - pov.z
    const t = T.MathUtils.clamp((dx * x + dy * y + dz * z) / (x * x + y * y + z * z), 0, 1)
    if (Math.hypot(dx - x * t, dy - y * t, dz - z * t) < e.radius) return
  }
  const height = T.MathUtils.clamp(innerHeight * 0.042, 24, 42)
  sprite.scale.setScalar((2 * depth * height) / (innerHeight * camera.projectionMatrix.elements[5]))
  sprite.position.set(target.x, target.y + eyeHeight(target) + 0.31, target.z)
  sprite.visible = true
}

// Teammates share lanes and can walk right through the camera. Use the
// actual eye, including during spectator switches and replay seeks. Leave
// a thin impression of the ally while they can still shield an opponent.
function proximity(camera, target) {
  const eye = camera.position
  const height = Math.max(0, target.y - eye.y, eye.y - target.y - eyeHeight(target) - 0.2)
  const distance = Math.hypot(eye.x - target.x, height, eye.z - target.z)
  // A negative value disables even the near-lens barrel mask.
  if (distance >= 2) return -1
  if (distance >= 0.8) return 1
  const smooth = T.MathUtils.smoothstep
  return 0.25 * smooth(distance, 0.06, 0.28) + 0.75 * smooth(distance, 0.34, 0.8)
}

// Bind by stable seat, not by packet order. One set of pose history, prop
// sockets, dropped weapon and muzzle pulse survives per occupied seat.
export function squad(scene, makeActor) {
  const members = new Array(8)
  const poses = new Array(8)
  return (others, pov, camera, now, effects, outbreak = false, boards, freeForAll = false) => {
    poses.fill(null)
    if (others) {
      camera.updateMatrix()
      for (const player of others) {
        if (player && player.seat !== pov.seat) poses[player.seat] = player
      }
    }
    let changed = false
    for (let seat = 0; seat < members.length; seat++) {
      const target = poses[seat]
      let member = members[seat]
      if (!member) {
        if (!target) continue
        const root = new T.Group()
        root.name = 'Seat ' + seat
        member = members[seat] = { root, draw: makeActor(root, seat) }
      }
      if (!target && !member.root.parent) continue
      // Detach inactive roots so they incur no matrix updates in a duel.
      if (target && !member.root.parent) scene.add(member.root)
      if (!target) scene.remove(member.root)
      // Infection changes allegiance within a life, independently of seat
      // parity. The badge and camera share exactly the same team check.
      const ally =
        !freeForAll &&
        target?.hp &&
        pov.hp !== 0 &&
        (outbreak ? !!target.infected === !!pov.infected : target.seat % 2 === pov.seat % 2)
      const visibility =
        ally && !target.death && Number.isInteger(pov.seat) ? proximity(camera, target) : -1
      if (member.draw(target, now, boards, visibility)) changed = true
      if (member.badge) member.badge.visible = false
      if (member.outbreakBadge) member.outbreakBadge.visible = false
      if (!ally) continue
      const key = outbreak ? 'outbreakBadge' : 'badge'
      if (!member[key]) {
        member[key] = badge(seat, outbreak)
        member.root.add(member[key])
      }
      mark(member[key], target, camera, pov, effects, boards)
    }
    return changed
  }
}
