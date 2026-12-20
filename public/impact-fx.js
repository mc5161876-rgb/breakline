import * as T from './three.js'
import { maps } from './maps.js'
import { eyeHeight } from './stance.js'
import { footing } from './footing.js'
import { canvas, seeded } from './land-surface.js'

const turn = Math.PI * 2
const marks = 48,
  flecks = 144
const stone = 0,
  steel = 1,
  wood = 2,
  chip = 3,
  dust = 4,
  spark = 5,
  light = 6,
  splinter = 7

// Eight hand-shaped stamps in one small atlas. The pale broken lip around a
// dark recess keeps a mark readable on both shaded boards and bright stone.
function atlas() {
  const c = canvas(512, 256)
  const random = seeded(729)
  function cell(id, draw) {
    c.save()
    c.translate(64 + (id % 4) * 128, 64 + Math.floor(id / 4) * 128)
    draw()
    c.restore()
  }
  function soft(x, y, radius, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  function breakEdge(count, radius, roughness, color) {
    c.beginPath()
    for (let i = 0; i < count; i++) {
      const r = radius * (1 - roughness * random()),
        a = (turn * i) / count
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  for (const id of [stone, steel, wood])
    cell(id, () => {
      soft(0, 0, 61, '#170e0acf')
      if (id === wood) c.scale(0.58, 1.18)
      for (let i = 0; i < 55; i++) {
        const a = turn * random(),
          r = 21 + random() * 26
        c.fillStyle = i % 3 ? '#241f19a0' : '#fff6de9c'
        c.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1 + random() * 3, 1 + random() * 3)
      }
      breakEdge(29, 43, 0.48, '#31241d8c')
      breakEdge(23, 37, 0.48, id === steel ? '#ced8dd' : id === wood ? '#ebb378' : '#d5c8ad')
      c.translate(0, -2)
      breakEdge(22, 29, 0.34, '#54483f')
      breakEdge(19, 23, 0.29, '#17181b')
      soft(0, -3, 18, '#050710')
    })
  cell(dust, () => {
    soft(0, 0, 62, '#ffffff')
    for (let i = 0; i < 85; i++) {
      const a = random() * turn,
        r = 35 * Math.sqrt(random())
      soft(Math.cos(a) * r, Math.sin(a) * r, 6 + 22 * random(), '#ffffff50')
    }
  })
  cell(light, () => soft(0, 0, 62, '#ffffff'))
  cell(spark, () => {
    c.scale(1, 0.65)
    soft(0, 0, 61, '#ffc862')
    c.scale(1, 0.66)
    soft(0, 0, 55, '#fff9dc')
    c.fillStyle = '#fff'
    c.beginPath()
    c.moveTo(-52, 0)
    c.lineTo(27, -19)
    c.lineTo(50, 1)
    c.lineTo(24, 19)
    c.fill()
  })
  cell(chip, () => {
    breakEdge(6, 55, 0.39, '#fffcf5')
    c.clip()
    c.fillStyle = '#0006'
    c.fillRect(-52, 0, 104, 51)
  })
  cell(splinter, () => {
    c.scale(1, 0.48)
    breakEdge(5, 58, 0.5, '#fff4d9')
  })
  const map = new T.CanvasTexture(c.canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Decorative trim can stand proud of the server's simple collision volumes.
// Index short runs of adjacent landscape triangles once per map, then probe
// just the visible detail near the reported point. Never query actors or FX.
function terrain(scene, mapId) {
  // "grain" batches untyped geometry, from paint and trim to rail hardware.
  // Keep the frontmost point for the mark and track its substrate separately.
  const detail = -1
  const materials = { grain: detail, steel, oak: wood, teak: wood }
  const chunks = []
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    const surface = mesh.name.startsWith('landscape • ')
      ? mesh.name.slice('landscape • '.length)
      : mesh.material.name === 'Coastal cast concrete'
        ? 'cast'
        : null
    if (!surface || ['far', 'sea'].includes(surface)) return
    mesh.updateWorldMatrix(true, false)
    const {
      index,
      attributes: { position },
    } = mesh.geometry
    const read = (v, i) => v.fromBufferAttribute(position, index ? index.getX(i) : i)
    const count = index?.count ?? position.count
    const kind = materials[surface] ?? stone
    for (let start = 0; start < count; start += 192) {
      const end = Math.min(start + 192, count),
        bounds = new T.Box3()
      for (let i = start; i < end; i++) bounds.expandByPoint(read(a, i))
      chunks.push({
        start,
        end,
        bounds: bounds.applyMatrix4(mesh.matrixWorld),
        read,
        matrix: mesh.matrixWorld,
        kind: surface === 'sign' || surface === 'prints' ? null : kind,
      })
    }
  })
  const ray = new T.Ray(),
    p = new T.Vector3(),
    contact = new T.Vector3()
  return (player, point, normal) => {
    p.fromArray(player.impact.point)
    ray.origin.set(player.x, player.y + eyeHeight(player), player.z)
    ray.direction.subVectors(p, ray.origin).normalize()
    // At grazing angles a fixed 24 cm probe can start below a raised rail.
    // Allow up to 4 cm of relief (the highest clips are 34.5 mm), only on
    // ground contacts. Keep the local search bounded across the longest map.
    const floor = Math.abs(p.y) < 0.001
    const reach =
      floor && ray.direction.y < 0 ? Math.max(0.24, Math.min(1.2, -0.04 / ray.direction.y)) : 0.24
    const radius = Math.max(0.4, reach)
    ray.origin.copy(p).addScaledVector(ray.direction, -reach)
    // Include recessed shutters behind the nominal face as well as trim in front.
    let lettering = Infinity,
      distance = reach + 0.4,
      backingDistance = Infinity,
      backing = stone,
      result = null
    for (const { start, end, bounds, read, matrix, kind } of chunks) {
      if (bounds.distanceToPoint(p) > radius || !ray.intersectsBox(bounds)) continue
      for (let i = start; i < end; i += 3) {
        read(a, i).applyMatrix4(matrix)
        read(b, i + 1).applyMatrix4(matrix)
        read(c, i + 2).applyMatrix4(matrix)
        if (!ray.intersectTriangle(a, b, c, true, contact)) continue
        const d = contact.distanceTo(ray.origin)
        if (kind === null) {
          lettering = Math.min(lettering, d)
          continue
        }
        if (kind !== detail && d < backingDistance) {
          backingDistance = d
          backing = kind
        }
        if (!(d < distance)) continue
        distance = d
        result = kind
        point.copy(contact)
        T.Triangle.getNormal(a, b, c, normal)
      }
    }
    if (result === detail) {
      // Avoid inheriting an unrelated surface across a recess. Grates and
      // rails can sit on stone or timber, so use the visible contact's X/Z
      // with the nominal walking height, excluding the raised hardware.
      result = backingDistance - distance < 0.2 ? backing : stone
      if (normal.y > 0.9 || (floor && point.y < 0.04)) {
        // Nudge side faces inside the trim to absorb Float32 edge rounding.
        const support = footing(player.map ?? mapId, {
          x: point.x - normal.x * 0.00001,
          y: floor ? 0 : p.y,
          z: point.z - normal.z * 0.00001,
        })
        if (support === 'metal') result = steel
        else if (support === 'wood') result = wood
      }
    }
    // Both alpha-tested lettering and opaque prints are thin overlays.
    // Keep the substrate's response and clear the paint layer.
    if (result !== null && lettering < distance && distance - lettering < 0.09)
      ray.at(lettering, point)
    return result
  }
}

// A single depth-tested draw for every active mark, chip, streak and wisp.
function batch(scene) {
  const geometry = new T.BufferGeometry()
  const capacity = marks + flecks
  function attr(name, size) {
    const buffer = new T.BufferAttribute(new Float32Array(capacity * 4 * size), size)
    buffer.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name, buffer)
    return buffer
  }
  const xyz = attr('position', 3),
    colors = attr('color', 4),
    uv = attr('uv', 2)
  const indices = []
  for (let i = 0; i < capacity * 4; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  geometry.setIndex(indices)
  const material = new T.MeshBasicMaterial({
    map: atlas(),
    transparent: true,
    vertexColors: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Arena impacts'
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  const right = new T.Vector3(),
    up = new T.Vector3(),
    corner = new T.Vector3()
  const axis = new T.Vector3(0, 1, 0),
    other = new T.Vector3(1, 0, 0)
  let count = 0
  return {
    get active() {
      return mesh.visible
    },
    put(e, center, face, w, h, alpha, angle, along) {
      if (alpha <= 0) return
      if (along) {
        up.crossVectors(face, along).normalize()
        right.crossVectors(up, face)
      } else {
        right.crossVectors(Math.abs(face.y) > 0.99 ? other : axis, face).normalize()
        right.applyAxisAngle(face, angle)
        up.crossVectors(face, right)
      }
      const { color, id } = e
      for (let j = 0; j < 4; j++) {
        const x = j === 1 || j === 2 ? 1 : -1,
          y = j < 2 ? -1 : 1
        corner
          .copy(center)
          .addScaledVector(right, x * w * 0.5)
          .addScaledVector(up, y * h * 0.5)
        xyz.setXYZ(count, corner.x, corner.y, corner.z)
        colors.setXYZW(count, color.r, color.g, color.b, alpha)
        uv.setXY(
          count++,
          ((id % 4) + 0.5 + 0.49 * x) / 4,
          1 - (Math.floor(id / 4) + 0.5 - 0.49 * y) / 2,
        )
      }
    },
    finish() {
      mesh.visible = count > 0
      geometry.setDrawRange(0, count * 1.5)
      if (count)
        for (const attr of [xyz, colors, uv]) {
          attr.clearUpdateRanges()
          attr.addUpdateRange(0, count * attr.itemSize)
          attr.needsUpdate = true
        }
      count = 0
    },
  }
}

const pool = (size) =>
  Array.from({ length: size }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    color: new T.Color(),
    life: 0,
  }))

export function impactFX(scene, onImpact) {
  const layer = batch(scene),
    decals = pool(marks),
    particles = pool(flecks)
  const origin = new T.Vector3(),
    normal = new T.Vector3(),
    tangent = new T.Vector3()
  const viewer = new T.Vector3(),
    pos = new T.Vector3(),
    face = new T.Vector3()
  const last = [0, 0]
  const life = []
  let mark = 0,
    next = 0,
    map,
    epoch,
    probe

  // Reuse one probe for the mark, the heard event and a replay snapshot.
  // The server sends a fresh impact object for a new contact. Weak keys
  // let discarded snapshots go without retaining the whole last round.
  let cache = new WeakMap()
  function surface(player, id) {
    const hit = player.impact
    if (
      !hit ||
      (hit.hit !== false && !hit.entry) ||
      !(hit.distance < 100) ||
      hit.point?.length !== 3 ||
      !hit.point.every(Number.isFinite)
    )
      return null
    const known = cache.get(hit)
    if (known && known.map === id) return known
    if (!probe || id !== map) {
      probe = terrain(scene, id)
      map = id
      epoch = undefined
      cache = new WeakMap()
    }
    // A penetrating shot has its damage point behind the wall. Anchor
    // splinters and wood sound at the physical entry, not at the victim.
    if (maps[id]?.boards?.[hit.board]) {
      const slat = maps[id].boards[hit.board]
      // A whole sheet shatters at once. vaultFX and the shared sound mix
      // consume the panel transition, even for a stray shotgun pellet.
      if (slat.glass) return null
      const [x, y, z] = hit.entry ?? hit.point
      const event = {
        map: id,
        kind: wood,
        face: 'wood',
        material: 'wood',
        point: { x, y, z },
        normal:
          slat.w > slat.d
            ? new T.Vector3(0, 0, player.z < z ? -1 : 1)
            : new T.Vector3(player.x < x ? -1 : 1, 0, 0),
      }
      cache.set(hit, event)
      return event
    }
    const kind = probe(player, origin, normal)
    if (kind === null) return null
    const face = kind === steel ? 'steel' : kind === wood ? 'wood' : 'stone'
    let material = face
    if (face === 'stone' && normal.y > 0.9) {
      const floor = footing(id, {
        x: origin.x,
        y: Math.abs(hit.point[1]) < 0.04 ? 0 : hit.point[1],
        z: origin.z,
      })
      if (floor === 'snow' || floor === 'gravel' || floor === 'tile') material = floor
    }
    const value = {
      map: id,
      kind,
      face,
      material,
      point: { x: origin.x, y: origin.y, z: origin.z },
      normal: normal.clone(),
    }
    cache.set(hit, value)
    return value
  }
  function burst(player, i, pellet = 0) {
    const event = surface(player, map)
    if (!event) return
    const { kind, face, point, material } = event
    origin.copy(point)
    normal.copy(event.normal)
    const metal = kind === steel,
      timber = kind === wood
    if (!pellet) onImpact?.(face, { ...point }, material)
    const random = seeded(971 * player.shot + 31 * i + epoch + pellet * 113)
    const m = decals[mark++ % marks]
    m.id = kind
    m.p.copy(origin).addScaledVector(normal, 0.002)
    m.v.copy(normal)
    m.color.set(0xffffff)
    m.angle = timber ? (random() - 0.5) * 0.5 : random() * turn
    m.size = (metal ? 0.146 : 0.19) * (0.9 + 0.24 * random())
    if (pellet || player.impact.pellets) m.size *= 0.62
    m.age = 0
    m.life = 8 + random() * 2
    m.board = player.impact.board
    const count = pellet ? 2 : metal ? 11 : 9,
      clouds = pellet ? 1 : metal ? 2 : 3
    for (let j = 0; j < count; j++) {
      const e = particles[next++ % flecks]
      const flare = metal && j === 0,
        haze = j < clouds
      e.id = flare ? light : haze ? dust : metal ? spark : timber ? splinter : chip
      e.p.copy(m.p)
      e.age = 0
      e.angle = turn * random()
      e.life = flare
        ? 0.095
        : haze
          ? 0.26 + 0.16 * random()
          : metal
            ? 0.12 + 0.12 * random()
            : 0.22 + 0.09 * random()
      e.size = flare
        ? 0.29
        : haze
          ? 0.32 + 0.28 * random()
          : metal
            ? 0.058 + 0.164 * random()
            : 0.025 + random() * 0.045
      const tint =
        material === 'snow'
          ? 0xe9f6ff
          : material === 'gravel'
            ? 0xb0a696
            : timber
              ? 0xe2ac70
              : map === 'mercato'
                ? 0xf3ce95
                : 0xdbd8c9
      e.color.set(flare ? 0xffad4f : haze && metal ? 0xbac4c9 : metal ? 0xffe4a0 : tint)
      if (metal && !haze) e.color.multiplyScalar(1.8)
      if (!haze && !metal) e.color.multiplyScalar(0.28 + random() * 0.76)
      tangent
        .set(Math.abs(normal.y) > 0.99 ? 1 : 0, 1, 0)
        .cross(normal)
        .normalize()
      tangent.applyAxisAngle(normal, ((j + random()) * turn) / (haze ? clouds : count - clouds))
      e.v.copy(normal).multiplyScalar(haze ? 0.35 + random() * 0.51 : 0.65 + random() * 1.65)
      e.v.addScaledVector(
        tangent,
        haze ? random() * 0.63 : (metal ? 4.5 : 2.7) * (0.48 + random() * 0.52),
      )
      if (flare) e.v.copy(normal).multiplyScalar(0.6)
    }
  }

  function draw(state, deltaSeconds = 0, seat = 0) {
    if (!state?.players || !probe || epoch !== state.epoch || map !== state.map) {
      for (const e of decals) e.life = 0
      for (const e of particles) e.life = 0
      last.fill(0)
      if (state?.players) {
        if (!probe || map !== state.map) probe = terrain(scene, state.map)
        state.players.forEach((p, i) => {
          last[i] = p.shot
          life[i] = p.life
        })
      } else probe = null
      map = state?.map
      epoch = state?.epoch
      layer.finish()
      return
    }
    // A skipped frame can contain both the respawn and the first new shot.
    // Preserve everyone else's recent impacts when just one counter restarts.
    if (state.mode === 'flag' || state.mode === 'infected') {
      for (let i = 0; i < state.players.length; i++) {
        const current = state.players[i].life
        if (life[i] !== current) {
          life[i] = current
          last[i] = 0
        }
      }
    }
    // No GPU upload on frames with neither new events nor visible remnants.
    if (!layer.active && state.players.every((p, i) => p.shot === last[i])) return
    const cam = state.players[seat]
    viewer.set(cam.x, cam.y + eyeHeight(cam), cam.z)
    for (const e of decals) if (e.life) e.age += deltaSeconds
    for (const e of particles) if (e.life) e.age += deltaSeconds
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i]
      if (p.shot > last[i]) {
        if (p.impact?.blockedBy == null) burst(p, i)
        // A shell shares the main impact sound and the existing particle pool.
        p.impact?.pellets?.forEach((impact, n) => {
          if (!impact.hit && impact.blockedBy == null) burst({ ...p, impact }, i, n + 1)
        })
      }
      last[i] = p.shot
    }
    for (const e of decals) {
      if (!e.life) continue
      if (e.age >= e.life || state.boards?.[e.board] === 0) {
        e.life = 0
        continue
      }
      layer.put(
        e,
        e.p,
        e.v,
        e.size,
        e.size,
        0.94 * T.MathUtils.smoothstep(e.life - e.age, 0, 2.5),
        e.angle,
      )
    }
    for (const e of particles) {
      if (!e.life) continue
      if (e.age >= e.life) {
        e.life = 0
        continue
      }
      const t = e.age + 0.014,
        f = e.age / e.life,
        haze = e.id === dust,
        streak = e.id === spark
      pos.copy(e.p).addScaledVector(e.v, haze ? t * (1 - 0.8 * t) : t)
      pos.y += (haze ? 0.6 : -5.8) * t * t
      face.subVectors(viewer, pos)
      const alpha = (1 - f * f) * T.MathUtils.smoothstep(face.lengthSq(), 0.0225, 0.25)
      face.normalize()
      const size = e.size * (haze ? 0.38 + f : 1 - 0.56 * f)
      layer.put(
        e,
        pos,
        face,
        size,
        size * (streak ? 0.38 : 1),
        alpha * (haze ? 0.44 * (1 - f) : 1),
        e.angle + t * (haze ? 1.2 : 14),
        streak ? e.v : null,
      )
    }
    layer.finish()
  }
  draw.surface = (player, id) => {
    const event = surface(player, id)
    return event && { material: event.material, point: { ...event.point } }
  }
  return draw
}
