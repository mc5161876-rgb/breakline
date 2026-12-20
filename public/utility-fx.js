import * as T from './three.js'
import { dt } from './arena.js'
import { floorBelow, onPatch, visibleFrom } from './utility.js'
import { canvas, seeded } from './land-surface.js'

const smooth = T.MathUtils.smoothstep
const turn = Math.PI * 2
const tint = { smoke: 0x94ddff, flash: 0xfff2ac, molotov: 0xff7039 }

// Painted once, then spun and scaled independently on camera-facing quads.
function mist(cloud) {
  const c = canvas(128)
  const random = seeded(83)
  function dab(x, y, r, value, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(${value}, ${value}, ${value}, ${alpha})`)
    g.addColorStop(1, `rgba(${value}, ${value}, ${value}, 0)`)
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  }
  dab(64, 64, 64, 255, 1)
  if (cloud) {
    for (let i = 0; i < 170; i++) {
      const a = random() * turn,
        d = Math.sqrt(random()) * 42
      dab(64 + d * Math.cos(a), 64 + d * Math.sin(a), 6 + random() * 16, 180 + random() * 75, 0.45)
    }
  }
  return new T.CanvasTexture(c.canvas)
}

// Small instanced batches keep the cost independent of the number of wisps or sparks.
function batch(scene, geometry, capacity, map = null) {
  const mesh = new T.InstancedMesh(
    geometry,
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      side: T.FrontSide,
    }),
    capacity,
  )
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const pose = new T.Matrix4()
  const position = new T.Vector3(),
    scale = new T.Vector3()
  const orientation = new T.Quaternion(),
    roll = new T.Quaternion()
  const axis = new T.Vector3(0, 0, 1)
  const color = new T.Color()
  const tones = []
  let recolor = false
  function upload(attribute) {
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, mesh.count * attribute.itemSize)
    attribute.needsUpdate = true
  }
  return {
    get hasSortCenter() {
      // Three initially derives the transparent sort point from every particle.
      // Populate the whole first frame so a clipped view cannot change that order.
      return mesh.boundingSphere !== null
    },
    begin(opacity = 1) {
      mesh.count = 0
      mesh.material.opacity = opacity
    },
    put(x, y, z, w, h, d, tone, face, spin = 0) {
      if (face) orientation.copy(face)
      else orientation.identity()
      if (spin) orientation.multiply(roll.setFromAxisAngle(axis, spin))
      pose.compose(position.set(x, y, z), orientation, scale.set(w, h, d))
      const index = mesh.count++
      mesh.setMatrixAt(index, pose)
      // Fire repeats the same four pigments every frame. Smoke varies with lift.
      if (tone.isColor || tones[index] !== tone) {
        mesh.setColorAt(index, color.set(tone))
        tones[index] = tone
        recolor = true
      }
    },
    finish() {
      mesh.visible = mesh.count > 0 && mesh.material.opacity > 0
      // Forget unused slots so expanding a clipped batch always refreshes
      // the GPU colors, including after a zero-opacity transition.
      tones.length = mesh.visible ? mesh.count : 0
      if (!mesh.visible) return
      mesh.material.depthWrite = !map && mesh.material.opacity === 1
      upload(mesh.instanceMatrix)
      if (recolor) upload(mesh.instanceColor)
      recolor = false
    },
  }
}

// Sample static terrain once per landing, using the same cover checks as the game.
function footprint(e, boards) {
  const cloud = e.kind === 'smoke'
  const samples = cloud ? 38 : 74
  const points = []
  for (let i = 0; i < samples; i++) {
    const a = i * 2.39996,
      r = e.radius * Math.sqrt(i / samples) * (cloud ? 0.72 : 0.92)
    const x = e.x + Math.sin(a) * r,
      z = e.z + Math.cos(a) * r
    const y = cloud
      ? e.y + 0.54 + (1.51 * ((i * 17) % 37)) / 37
      : floorBelow(e.map, x, e.y + 0.81, z, boards)
    if (cloud ? visibleFrom(e, 0.25, x, y, z, boards) : onPatch(e, x, y, z, boards))
      points.push({ x, y, z, a, r })
  }
  return points
}

export function utilityFX(scene, props, camera) {
  const frustum = new T.Frustum()
  const projection = new T.Matrix4()
  const bounds = new T.Sphere()
  function visible(x, y, z, radius) {
    bounds.center.set(x, y, z)
    bounds.radius = radius
    return frustum.intersectsSphere(bounds)
  }
  const pools = []
  const diamond = new T.OctahedronGeometry(1)
  const plane = new T.PlaneGeometry(1, 1)
  const ring = new T.TorusGeometry(1, 0.047, 5, 32)
  const fog = mist(true),
    glow = mist(false)
  const face = new T.Quaternion(),
    angles = new T.Euler()
  const spin = new T.Quaternion(),
    ray = new T.Vector3()
  const shade = new T.Color()
  const pivot = new T.Vector3()
  function create() {
    const group = new T.Group()
    scene.add(group)
    const shards = batch(group, diamond, 300)
    const rings = batch(group, ring, 4)
    const haze = batch(group, plane, 38, fog)
    const halos = batch(group, plane, 80, glow)
    const layers = [shards, rings, haze, halos]
    return { group, shards, rings, haze, halos, layers }
  }

  function orb(f, e, t, extra, cam) {
    const [vx, vy, vz] = e.velocity
    const x = e.x + vx * extra,
      y = e.y + vy * extra,
      z = e.z + vz * extra
    const distance = Math.hypot(cam.x - x, cam.y - y, cam.z - z)
    if (distance < 0.16) return
    const scale = Math.min(1, distance * 0.58)
    const color = tint[e.kind]
    spin.setFromEuler(angles.set(5 * t, 7 * t, 3 * t))
    if (props) {
      const models = (f.models ??= new Map())
      if (!models.has(e.kind)) {
        const body = props.getObjectByName(e.kind).clone()
        body.traverse((o) => (o.castShadow = false))
        f.group.add(body)
        models.set(e.kind, body)
      }
      const body = (f.flying = models.get(e.kind))
      body.visible = true
      body.quaternion.copy(spin)
      body.scale.setScalar(0.122 * scale)
      body.position.set(x, y, z).sub(pivot.set(0, 0.31 * body.scale.y, 0).applyQuaternion(spin))
    } else f.shards.put(x, y, z, 0.107 * scale, 0.134 * scale, 0.107 * scale, 0x203444, spin)
    f.halos.put(x, y, z, 0.46 * scale, 0.46 * scale, 1, color, face)
    const bands = e.kind === 'flash' ? 3 : e.kind === 'smoke' ? 2 : 1
    for (let i = 0; i < bands; i++) {
      spin.setFromEuler(angles.set(3 * t, 4 * t + (i * Math.PI) / bands, 0))
      f.rings.put(x, y, z, 0.144 * scale, 0.144 * scale, 0.144 * scale, color, spin)
    }
    for (let i = 1; i <= 7; i++) {
      const s = (8 - i) * 0.006 * smooth(distance - i * 0.12, 0.25, 1.2)
      if (!s) break
      f.shards.put(x - vx * i * 0.011, y - vy * i * 0.011, z - vz * i * 0.011, s, s, s, color, spin)
    }
  }

  function plume(f, e, t, end, cam, boards) {
    const grow = smooth(t, 0, 0.46)
    const density = smooth(end, 0, 1.1)
    const scale = 0.17 + 0.83 * grow
    f.haze.begin(0.93 * density)
    const cull = camera && f.haze.hasSortCenter
    for (const { x, y, z, a } of f.points) {
      const size = (2.8 + 0.38 * Math.sin(a + 1.9 * t)) * scale
      const lift = (y - e.y + 0.19 * Math.cos(a + t * 1.4)) * scale
      const cx = e.x + (x - e.x) * scale + 0.12 * Math.sin(t + a)
      const cy = e.y + lift
      const cz = e.z + (z - e.z) * scale + 0.12 * Math.cos(t + a)
      // Keep even the corners of the rotated quad and all filtered edges.
      if (cull && !visible(cx, cy, cz, size * 0.71)) continue
      shade.setHex(0x697b8a).multiplyScalar(0.76 + 0.59 * lift)
      f.haze.put(cx, cy, cz, size, size, 1, shade, face, a + 0.18 * t)
    }
    const d = Math.hypot(cam.x - e.x, (cam.y - e.y - 1.32 * scale) * 1.32, cam.z - e.z)
    if (d >= e.radius * scale || !visibleFrom(e, 0.3, cam.x, cam.y, cam.z, boards)) return 0
    return (1 - smooth(d / scale, 1.56, e.radius)) * density
  }

  function flare(f, e, t, end) {
    const fade = smooth(end, 0, 0.24)
    f.shards.begin(fade)
    f.halos.begin(0.65 * fade)
    const cull = camera && f.shards.hasSortCenter && f.halos.hasSortCenter
    for (const { x, y, z, a, r } of f.points) {
      // Enclose the entire cycle, including the drifting ember (height <= 1.202)
      // and the halo (half diagonal < 0.68) in any camera orientation.
      if (cull && !visible(x, y + 0.4, z, 1)) continue
      const open = smooth(t - r * 0.052, 0, 0.125)
      if (!open) continue
      const pulse = (t * 1.34 + a) % 1
      const h =
        open *
        (0.46 + 0.18 * Math.sin(8 * t + 1.71 * a) + 0.12 * Math.cos(12 * t - 2.25 * a) - 0.06 * r)
      const sway = 0.29 * Math.sin(6 * t + a * 1.7)
      f.halos.put(x, y + 0.14, z, 1.06 * open, 0.82 * open, 1, 0xff6d20, face)
      f.shards.put(x, y + 0.035, z, 0.36 * open, 0.065, 0.36 * open, 0xd74a26)
      f.shards.put(x, y + h * 0.54, z, 0.148 * open, h, 0.148 * open, 0xff872c, null, sway)
      f.shards.put(
        x + 0.06,
        y + h * 0.32,
        z + 0.04,
        0.115 * open,
        h * 0.62,
        0.105 * open,
        0xffdf79,
        null,
        -sway,
      )
      const s = 0.026 * (1 - pulse) * open
      f.shards.put(x + 0.13 * Math.sin(a + 4 * t), y + 0.2 + pulse * 0.95, z, s, s * 2, s, 0xffde75)
    }
  }

  function pulse(f, e, t, seat) {
    const rise = smooth(t, 0, 0.105)
    const alpha = rise * (1 - smooth(t, 0.16, 0.62))
    const size = 0.3 + 1.35 * smooth(t, 0, 0.64)
    f.rings.begin(0.66 * alpha)
    f.rings.put(e.x, e.y, e.z, size, size, size, 0xfff2cd, face)
    f.halos.begin(alpha)
    f.halos.put(e.x, e.y, e.z, 3.4, 3.4, 1, 0xfff9db, face)
    f.shards.begin(0.8 * alpha)
    for (let i = 0; i < 12; i++) {
      const a = (turn * i) / 12
      ray.set(Math.cos(a) * size, Math.sin(a) * size, 0).applyQuaternion(face)
      f.shards.put(
        e.x + ray.x,
        e.y + ray.y,
        e.z + ray.z,
        0.04,
        0.21,
        0.04,
        0xffedbc,
        face,
        a + Math.PI / 2,
      )
    }
    return (e.exposure[seat] ?? 0) * 0.86 * rise * (1 - smooth(t, 0.19, e.life * dt))
  }

  return function draw(effects, cam, seat, delta = 0, releasing = null, boards) {
    let smoke = 0,
      flash = 0
    for (const f of pools) f.group.visible = false
    if (!effects?.length) return { flash, smoke }
    // The emote camera can face away from the player's eyes. Cull only
    // particles, never the first-person smoke veil or flash exposure.
    if (camera) {
      camera.updateMatrixWorld()
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projection)
    }
    face.setFromEuler(angles.set(cam.pitch ?? 0, cam.yaw ?? 0, 0, 'YXZ'))
    for (let i = 0; i < effects.length; i++) {
      const e = effects[i]
      if (!e.active && e.owner === seat && e.kind === releasing && e.age < 7) continue
      const f = (pools[i] ??= create())
      if (f.flying) f.flying.visible = false
      f.group.visible = true
      for (const layer of f.layers) layer.begin()
      // Advance at most one snapshot interval beyond the shared clock.
      const key = [
        e.map,
        e.kind,
        e.active,
        e.owner,
        e.active && e.x,
        e.active && e.y,
        e.active && e.z,
        e.active && boards?.map((h) => (h ? 1 : 0)).join(''),
      ].join('/')
      if (f.key !== key || e.age < f.age) {
        f.key = key
        f.time = e.age * dt
        if (e.active && e.kind !== 'flash') f.points = footprint(e, boards)
      } else f.time = T.MathUtils.clamp(f.time + delta, e.age * dt, (e.age + 3) * dt)
      f.age = e.age
      const t = f.time,
        end = e.life * dt - t
      if (!e.active) orb(f, e, t, t - e.age * dt, cam)
      else if (e.kind === 'smoke') smoke = Math.max(smoke, plume(f, e, t, end, cam, boards))
      else if (e.kind === 'flash') flash = Math.max(flash, pulse(f, e, t, seat))
      else flare(f, e, t, end)
      for (const layer of f.layers) layer.finish()
    }
    return { flash, smoke }
  }
}
