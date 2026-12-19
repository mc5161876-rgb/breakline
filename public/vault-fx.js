import * as T from './three.js'
import { canvas, seeded, texture } from './land-surface.js'
import { boardHP, vaultBoards } from './vault-panels.js'

const width = 384,
  height = 128
const cells = 6
const boardCount = vaultBoards.length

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

function atlas() {
  const random = seeded(2713)
  const sheet = canvas(width * boardHP, height * cells)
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
  return texture(sheet)
}

// Store board vertices once. Damage changes only atlas coordinates and
// the index list, so destroyed boards leave actual openings on both faces.
function shutters() {
  const geometry = new T.BufferGeometry()
  const cube = new T.BoxGeometry()
  const { position, normal, uv } = cube.attributes
  const n = position.count
  const coords = [],
    normals = [],
    colors = []
  for (const b of vaultBoards) {
    for (let i = 0; i < n; i++) {
      coords.push(
        b.x + position.getX(i) * b.w,
        b.y + (position.getY(i) + 0.5) * b.h,
        b.z + position.getZ(i) * b.d,
      )
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      const face = normal.getX(i) !== 0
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
  const mat = new T.MeshStandardMaterial({ map: atlas(), vertexColors: true, roughness: 0.85 })
  const mesh = new T.Mesh(geometry, mat)
  mesh.name = 'Vault • Archive shutters'
  mesh.receiveShadow = true
  function sync(health) {
    let count = 0
    for (let j = 0; j < boardCount; j++) {
      if (!health[j]) continue
      const damage = boardHP - health[j]
      for (let i = 0; i < n; i++) {
        const u = normal.getX(i)
          ? 0.004 + (position.getZ(i) + 0.5) * 0.992
          : 0.23 + uv.getX(i) * 0.48
        const v = 0.012 + uv.getY(i) * 0.976
        tex.setXY(j * n + i, (damage + u) / boardHP, 1 - ((j % cells) + 1 - v) / cells)
      }
      for (let i = 0; i < cube.index.count; i++) index.setX(count++, j * n + cube.index.getX(i))
    }
    geometry.setDrawRange(0, count)
    tex.needsUpdate = index.needsUpdate = true
  }
  return { mesh, sync }
}

export function vaultFX(scene) {
  const { mesh, sync } = shutters()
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
  debris.name = 'Vault • Broken wood'
  debris.instanceMatrix.setUsage(T.DynamicDrawUsage)
  debris.frustumCulled = false
  debris.visible = false
  scene.add(mesh, debris)
  const pose = new T.Object3D()
  const chips = []
  let cursor = 0,
    initialized = false
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  function burst(b, now, broken) {
    const size = broken ? 1 : 0.35
    for (let i = 0; i < (broken ? 32 : 6); i++) {
      chips[cursor++ % count] = {
        b,
        now,
        y: b.y + random() * b.h,
        z: b.z + (random() - 0.5) * b.d,
        vx: (i % 2 ? 1 : -1) * (2 + random() * 3),
        vy: random() * 4 - 1.1,
        vz: (random() - 0.5) * 2.4,
        length: (0.07 + random() * 0.28) * size,
        width: (0.018 + random() * 0.065) * size,
        spin: 7 + random() * 27,
        color: [0x88501e, 0xeaae68, 0x623818, 0xcd8850][i % 4],
      }
    }
  }
  const color = new T.Color()
  function update(boards, now) {
    let changed = false
    for (let i = 0; i < health.length; i++) {
      const hp = boards?.[i] ?? boardHP
      if (health[i] === hp) continue
      if (initialized && hp < health[i] && !reduced?.matches) burst(vaultBoards[i], now, hp === 0)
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
      if (y <= 0 || t > 0.82) continue
      pose.position.set(e.b.x + e.vx * t, y, e.z + e.vz * t)
      pose.rotation.set(t * e.spin, t * 12, e.spin)
      pose.scale.set(e.width * 0.48, e.width, e.length).multiplyScalar(Math.min(1, (0.82 - t) * 6))
      pose.updateMatrix()
      debris.setMatrixAt(debris.count, pose.matrix)
      debris.setColorAt(debris.count++, color.setHex(e.color))
    }
    debris.visible = !!debris.count
    if (!debris.visible) chips.length = cursor = 0
    else debris.instanceMatrix.needsUpdate = debris.instanceColor.needsUpdate = true
  }
  function dispose() {
    for (const item of [mesh, debris]) {
      item.removeFromParent()
      item.geometry.dispose()
      item.material.map?.dispose()
      item.material.dispose()
    }
    debris.dispose()
  }
  return { update, dispose }
}
