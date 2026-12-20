import * as T from './three.js'
import { canvas, seeded, texture } from './land-surface.js'
import { floorBelow } from './utility.js'
import { boardHP, vaultBoards } from './vault-panels.js'

const width = 384,
  height = 128
const cells = 6,
  columns = boardHP + 1

// A single atlas carries three damage states for each plank. Growth rings
// bend around a knot; the brush strokes line up across all six neighbours.
function timber(c, id, random) {
  const w = width,
    h = height
  const grain = c.createImageData(w, h)
  const knot = 60 + random() * (w - 120)
  const center = random() * h
  const tone = 0.85 + random() * 0.24
  const rings = Array.from({ length: 192 }, () => random() - 0.5)
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x - knot,
        v = y - center
      const r = Math.sqrt(u * u * 0.16 + v * v)
      const wave = y + Math.sin(x * 0.02 + id) * 1.8 + 2.5 * Math.sin(x * 0.012 + y * 0.035)
      const fiber = wave + (19 * v) / (6 + r) + random() * 0.5
      const streak =
        Math.sin(fiber * 0.43 + Math.sin(fiber * 0.21)) * 0.67 +
        Math.sin(fiber * 0.16) * 0.68 +
        Math.sin(fiber * 2.2) * 0.52 +
        rings[Math.floor(fiber) + 30] * 1.15
      const edge = Math.min(x, y, w - x - 1, h - y - 1)
      const shadow = Math.min(1, 0.74 + edge * 0.024)
      const light = tone * shadow * (edge < 2 ? 0.24 : y === 2 ? 1.4 : 1)
      const value =
        light * (159 + 16 * streak + 27 * (random() - 0.5) - Math.max(0, 1 - r / 10) * 110)
      grain.data[i++] = value
      grain.data[i++] = value * 0.68
      grain.data[i++] = value * 0.414
      grain.data[i++] = 255
    }
  }
  c.putImageData(grain, 0, 0)
  // A scuffed yellow cross distinguishes the breachable timber from
  // nearby wood panelling. The central joint remains visible through it.
  c.save()
  c.beginPath()
  c.rect(3, 3, w - 6, h - 6)
  c.clip()
  c.translate(id < 3 ? 0 : -w, ((id % 3) - 2) * h)
  c.strokeStyle = '#ffd65b'
  for (const s of [-1, 1]) {
    for (let j = -19; j <= 19; j++) {
      const end = 293 - random() * 40
      const start = -300 + random() * 32
      c.globalAlpha = 0.22 + 0.63 * random()
      c.lineWidth = 1 + random()
      c.beginPath()
      c.moveTo(w + start, h * 1.5 + j + s * start * 0.51)
      c.lineTo(w + end, h * 1.5 + j + s * end * 0.51)
      c.stroke()
    }
  }
  c.restore()
  // Fine unfinished saw cuts and varnish scratches break up the paint.
  for (let i = 0; i < 225; i++) {
    c.fillStyle = i % 2 ? '#1e0e0530' : '#ffddb032'
    c.fillRect(random() * w, random() * h, 0.5 + random() ** 3 * 34, 0.45 + random() * 0.9)
  }
  for (const x of [19, w - 19])
    for (const y of [17, h - 17]) {
      c.fillStyle = '#1d1512'
      c.beginPath()
      c.arc(x, y, 5.3, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#9e907d'
      c.beginPath()
      c.arc(x - 0.5, y - 1, 3.4, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#292826'
      c.fillRect(x - 2, y - 2, 4, 1.35)
    }
}

// A privacy pane is opaque for everyone until the first impact. The two
// safety bands, split diamond and angled glints read from either face.
function frost(sheet, random) {
  const w = width * 2,
    h = height * 3
  const c = canvas(w, h)
  const mist = c.createLinearGradient(0, 0, 0, h)
  for (const [at, ink] of [
    [0, '#507a88'],
    [0.21, '#9fcbd2'],
    [0.43, '#b6d9d9'],
    [0.46, '#94bdc5'],
    [0.75, '#568b9c'],
    [1, '#294861'],
  ])
    mist.addColorStop(at, ink)
  c.fillStyle = mist
  c.fillRect(0, 0, w, h)
  for (const [x, band, alpha] of [
    [-39, 117, 0.22],
    [103, 23, 0.22],
    [141, 5, 0.32],
    [283, 133, 0.08],
    [455, 39, 0.21],
    [511, 14, 0.25],
    [587, 103, 0.18],
  ]) {
    c.beginPath()
    c.moveTo(x, h)
    c.lineTo(x + band, h)
    c.lineTo(x + band + 272, 0)
    c.lineTo(x + 272, 0)
    c.closePath()
    c.fillStyle = 'rgba(243,255,255,' + alpha + ')'
    c.fill()
  }
  for (let j = 0; j < 2200; j++) {
    const x = random() * w,
      y = random() * h
    c.fillStyle = j % 2 ? '#ffffff22' : '#00254a19'
    c.fillRect(x, y, random() * 1.81 + 0.4, 0.5 + random() ** 4 * 16)
  }
  // Powdered edges, a rubber gasket and a white bevel.
  for (const [inset, color] of [
    [0, '#162a39'],
    [7, '#3b6472'],
    [10, '#ccffff'],
    [14, '#4b737c'],
  ]) {
    c.strokeStyle = color
    c.lineWidth = 4
    c.strokeRect(inset + 2, inset + 2, w - 2 * inset - 4, h - 2 * inset - 4)
  }
  c.translate(w / 2, h / 2)
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    c.fillStyle = '#16364780'
    c.fillRect(62, -9, 303, 21)
    c.fillStyle = '#f4fffe'
    c.fillRect(62, -8, 303, 11)
    c.fillRect(62, 7, 303, 3)
    c.beginPath()
    for (let i = 0; i < 10; i++) c.rect(72 + i * 31, 21, 17, 3)
    c.fill()
    c.restore()
  }
  c.rotate(Math.PI / 4)
  c.fillStyle = '#234a60'
  c.fillRect(-41, -41, 82, 82)
  c.strokeStyle = '#e8ffff'
  c.lineWidth = 4
  c.strokeRect(-39, -39, 78, 78)
  c.rotate(-Math.PI / 4)
  c.fillStyle = '#efffff'
  // A pane breaking away in triangular shards, with a flash at the impact.
  c.beginPath()
  for (const [a, b, d, e, f, g] of [
    [-23, -22, 4, -22, -8, -7],
    [-22, -17, -9, -2, -22, 20],
    [-4, 3, 7, 22, -20, 22],
    [4, 0, 21, 7, 18, 23],
  ]) {
    c.moveTo(a, b)
    c.lineTo(d, e)
    c.lineTo(f, g)
    c.closePath()
  }
  c.fill()
  c.translate(14, -14)
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const size = i % 2 ? 4 : 14
    c.lineTo(Math.cos((i * Math.PI) / 4) * size, Math.sin((i * Math.PI) / 4) * size)
  }
  c.fill()
  // Pack the halves vertically so glass and timber share one draw call.
  for (let i = 0; i < cells; i++)
    sheet.drawImage(
      c.canvas,
      i < 3 ? 0 : width,
      (2 - (i % 3)) * height,
      width,
      height,
      boardHP * width,
      i * height,
      width,
      height,
    )
}

function atlas() {
  const random = seeded(2713)
  const sheet = canvas(width * columns, height * cells)
  const cell = canvas(width, height)
  for (let i = 0; i < cells; i++) {
    timber(cell, i, random)
    const x = width * (0.32 + 0.36 * random())
    const y = height * (0.33 + 0.34 * random())
    for (let damage = 0; damage < boardHP; damage++) {
      // Lengthwise splits, torn pale fibres, and deep dark fissures.
      if (damage) {
        for (const s of [-1, 1])
          for (let j = 0; j < 12; j++) {
            const reach = (25 + random() * 103) * damage
            const dy = (random() - 0.5) * damage * 40
            const depth = 1 + random() * damage * 7
            cell.beginPath()
            cell.moveTo(x, y + depth)
            for (let k = 1; k <= 6; k++)
              cell.lineTo(x + (s * k * reach) / 6, y + (dy * k) / 6 + random() * 5 - 2)
            cell.lineTo(x, y - depth)
            cell.closePath()
            cell.strokeStyle = '#f4c780'
            cell.lineWidth = 1.6
            cell.stroke()
            cell.fillStyle = j % 2 ? '#472512' : '#21140e'
            cell.fill()
          }
      }
      sheet.drawImage(cell.canvas, damage * width, i * height)
    }
  }
  frost(sheet, random)
  return texture(sheet)
}

// Store board vertices once. Damage changes only atlas coordinates and
// the index list, so destroyed boards leave actual openings on both faces.
function shutters(boards, sheet) {
  const boardCount = boards.length
  const geometry = new T.BufferGeometry()
  const cube = new T.BoxGeometry()
  const { position, normal, uv } = cube.attributes
  const n = position.count
  const coords = [],
    normals = [],
    colors = []
  for (const b of boards) {
    for (let i = 0; i < n; i++) {
      coords.push(
        b.x + position.getX(i) * b.w,
        b.y + (position.getY(i) + 0.5) * b.h,
        b.z + position.getZ(i) * b.d,
      )
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      const face = (b.w > b.d ? normal.getZ(i) : normal.getX(i)) !== 0
      colors.push(...(face ? [1, 1, 1] : [0.62, 0.54, 0.46]))
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const tex = new T.Float32BufferAttribute(new Float32Array(boardCount * n * 2), 2)
  geometry.setAttribute('uv', tex)
  const index = new T.Uint16BufferAttribute(new Uint16Array(boardCount * cube.index.count), 1)
  geometry.setIndex(index)
  cube.dispose()
  const mat = new T.MeshStandardMaterial({ map: sheet, vertexColors: true, roughness: 0.85 })
  const mesh = new T.Mesh(geometry, mat)
  mesh.name = 'Breakable shutters'
  mesh.receiveShadow = true
  function sync(health) {
    let count = 0
    for (let j = 0; j < boardCount; j++) {
      if (!health[j]) continue
      const damage = boards[j].glass ? boardHP : boardHP - health[j]
      for (let i = 0; i < n; i++) {
        const alongX = boards[j].w > boards[j].d
        const u = (alongX ? normal.getZ(i) : normal.getX(i))
          ? 0.004 + ((alongX ? position.getX(i) : position.getZ(i)) + 0.5) * 0.992
          : 0.23 + uv.getX(i) * 0.48
        const v = 0.012 + uv.getY(i) * 0.976
        tex.setXY(j * n + i, (damage + u) / columns, 1 - ((j % cells) + 1 - v) / cells)
      }
      for (let i = 0; i < cube.index.count; i++) index.setX(count++, j * n + cube.index.getX(i))
    }
    geometry.setDrawRange(0, count)
    tex.needsUpdate = index.needsUpdate = true
  }
  return { mesh, sync }
}

export function vaultFX(scene, planks = vaultBoards, map = 'vault', keep) {
  const boardCount = planks.length
  // All arenas use the same three timber states and final glass column.
  // Only the geometry, damage and debris belong to the current map.
  const sheet = keep ? keep('shutter-atlas', atlas) : atlas()
  const { mesh, sync } = shutters(planks, sheet)
  const health = new Uint8Array(boardCount).fill(boardHP)
  sync(health)
  const random = seeded(917)
  const count = 96
  // Taper each chip toward a broken point, leaving a blunt heel.
  const splinter = new T.BoxGeometry()
  const pos = splinter.attributes.position
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) > 0)
      pos.setXYZ(i, pos.getX(i) * 0.25, pos.getY(i) * 0.13 + 0.26, 0.5 + pos.getX(i) * 0.28)
  }
  splinter.computeVertexNormals()
  const debris = new T.InstancedMesh(splinter, new T.MeshStandardMaterial(), count)
  debris.name = 'Fragments'
  debris.instanceMatrix.setUsage(T.DynamicDrawUsage)
  debris.frustumCulled = false
  debris.visible = false
  scene.add(mesh, debris)
  const pose = new T.Object3D()
  const chips = []
  let cursor = 0,
    initialized = false
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  function burst(b, now, broken, boards) {
    const size = broken ? 1 : 0.35
    const floors = [-1, 1].map((s) =>
      floorBelow(
        map,
        b.x + (b.w > b.d ? 0 : s * 0.42),
        b.y + b.h / 2,
        b.z + (b.w > b.d ? s * 0.42 : 0),
        boards,
      ),
    )
    for (let i = 0; i < (b.glass ? 14 : broken ? 24 : 6); i++) {
      const impulse = (i % 2 ? 1 : -1) * (2 + random() * 3)
      const along = (random() - 0.5) * 2.4
      chips[cursor++ % count] = {
        x: b.x + (random() - 0.5) * b.w,
        now,
        y: b.y + random() * b.h,
        z: b.z + (random() - 0.5) * b.d,
        vx: b.w > b.d ? along : impulse,
        vy: random() * 4 - 1.1,
        vz: b.w > b.d ? impulse : along,
        floor: floors[i % 2],
        glass: b.glass,
        length: (0.07 + random() * 0.28) * size * (b.glass ? 0.62 : 1),
        width: (0.018 + random() * 0.065) * size,
        spin: 7 + random() * 27,
        tumble: (random() - 0.5) * 24,
        roll: (random() - 0.5) * 32,
        phase: random() * Math.PI * 2,
        color: b.glass
          ? [0xf6ffff, 0x81c5e0, 0xc4eeee, 0xf9ffff][i % 4]
          : [0x88501e, 0xeaae68, 0x623818, 0xcd8850][i % 4],
      }
    }
  }
  const color = new T.Color()
  function update(boards, now) {
    let changed = false
    for (let i = 0; i < health.length; i++) {
      const hp = boards?.[i] ?? boardHP
      if (health[i] === hp) continue
      if (initialized && hp < health[i] && !reduced?.matches)
        burst(planks[i], now, hp === 0, boards)
      else chips.length = cursor = 0
      health[i] = hp
      changed = true
    }
    initialized = true
    if (changed) sync(health)
    if (!chips.length) {
      debris.visible = false
      return
    }
    debris.count = 0
    for (const e of chips) {
      const t = (now - e.now) / 1000
      const y = e.y + e.vy * t - 6 * t * t
      if (y <= e.floor || t < 0 || t > 0.82) continue
      pose.position.set(e.x + e.vx * t, y, e.z + e.vz * t)
      // Independent axes prevent a whole panel lining up edge-on halfway
      // through a turn, even when all six cells shatter on the same frame.
      pose.rotation.set(e.phase + t * e.spin, e.phase * 0.64 + t * e.tumble, e.spin + t * e.roll)
      pose.scale
        .set(e.glass ? 0.009 : e.width * 0.48, e.width * (e.glass ? 1.45 : 1), e.length)
        .multiplyScalar(Math.min(1, (0.82 - t) * 6))
      pose.updateMatrix()
      debris.setMatrixAt(debris.count, pose.matrix)
      color.setHex(e.color)
      if (e.glass) color.multiplyScalar(1.2 + 1.45 * Math.pow(Math.cos(t * e.spin), 8))
      debris.setColorAt(debris.count++, color)
    }
    debris.visible = !!debris.count
    if (!debris.visible) chips.length = cursor = 0
    else debris.instanceMatrix.needsUpdate = debris.instanceColor.needsUpdate = true
  }
  function dispose() {
    if (!keep) sheet.dispose()
    for (const item of [mesh, debris]) {
      item.removeFromParent()
      item.geometry.dispose()
      item.material.dispose()
    }
    debris.dispose()
  }
  return { update, dispose }
}
