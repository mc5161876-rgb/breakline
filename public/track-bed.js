import * as T from './three.js'
import { canvas, seeded, texture } from './land-surface.js'

const clamp = (v) => Math.min(1, Math.max(0, v))

// A ten-sleeper repeat. Rasterize overlapping fractured stones once, with
// coarse caps, a bevel along each broken edge and dark gaps between chips.
function ballast() {
  const rand = seeded(4126)
  const w = 512,
    h = 1280
  const c = canvas(w, h)
  const image = c.createImageData(w, h)
  const pixels = image.data
  const height = new Float32Array(w * h)
  for (let i = 0; i < 16600; i++) {
    const cx = rand() * w,
      cy = rand() * h
    const radius = 1.7 + rand() * 6.8
    const angle = rand() * Math.PI
    const sin = Math.sin(angle) / radius,
      cos = Math.cos(angle) / radius
    const squeeze = 1 + rand() * 0.77
    const tilt = rand() * 0.59 - 0.295
    const value = 79 + rand() * 68
    const rust = rand() < 0.18 ? rand() * 28 : -rand() * 10
    const depth = 0.51 + rand() * 0.47
    for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
      for (let x = Math.max(0, Math.floor(cx - radius)); x <= cx + radius && x < w; x++) {
        const u = (x - cx) * cos + (y - cy) * sin
        const v = ((y - cy) * cos - (x - cx) * sin) * squeeze
        const edge = Math.max(
          Math.abs(u),
          Math.abs(0.58 * u + 0.84 * v),
          Math.abs(0.77 * v - 0.62 * u),
        )
        if (edge >= 1) continue
        const index = ((y + h) % h) * w + x
        const z = depth * (1 - edge * 0.62)
        if (z <= height[index]) continue
        height[index] = z
        const facet = tilt * (u - v) + 0.14 * Math.abs(u + v * 0.4) + (u * 0.48 > v ? 0.08 : -0.07)
        const tone = value * (0.97 + facet - 0.62 * edge ** 4)
        pixels[index * 4] = tone + rust
        pixels[index * 4 + 1] = tone
        pixels[index * 4 + 2] = tone - rust * 0.67 + 1
      }
    }
  }
  for (let y = 0; y < h; y++) {
    const cross = Math.abs(((y + 4) % 128) - 64)
    const sleeper = 1 - 0.33 * clamp((39 - cross) / 18)
    for (let x = 0; x < w; x++) {
      const dist = Math.abs(x - w / 2)
      const rail = Math.abs(dist - 144.56)
      const k = (y * w + x) * 4
      const grain = (rand() - 0.5) * 29
      const light = (1 - 0.36 * clamp((51 - rail) / 36)) * (dist < 230 ? sleeper : 1)
      const dust = clamp((65 - rail) / 39)
      for (let j = 0; j < 3; j++)
        pixels[k + j] = ((pixels[k + j] || 54) + grain) * light + dust * (10 - 8 * j)
      pixels[k + 3] = 255 * clamp((w / 2 - dist + height[k / 4] * 17 - 9) * 0.16)
    }
  }
  c.putImageData(image, 0, 0)
  const map = texture(c)
  map.wrapS = T.ClampToEdgeWrapping
  return map
}

// A worn boot sole, including heel and diagonal tread blocks. The pale lower
// lip and shaded upper edge suggest compression in a very thin crust.
function print(c, x, y, angle, foot, rand) {
  c.save()
  c.translate(x, y)
  c.rotate(angle + foot * 0.095 + (rand() - 0.5) * 0.16)
  c.scale(foot, 1)
  const wear = 0.33 + rand() * 0.49
  c.globalAlpha = wear
  for (const [offset, ink] of [
    [0.01, '#f7fcff'],
    [-0.008, '#667e92'],
    [0, '#a4baca'],
  ]) {
    c.beginPath()
    c.moveTo(-0.046, 0.027 + offset)
    c.bezierCurveTo(-0.07, -0.031 + offset, -0.09, -0.145 + offset, -0.021, -0.154 + offset)
    c.bezierCurveTo(0.073, -0.167 + offset, 0.076, -0.082 + offset, 0.056, -0.008 + offset)
    c.lineTo(0.042, 0.025 + offset)
    c.closePath()
    c.moveTo(-0.047, 0.059 + offset)
    c.lineTo(0.05, 0.059 + offset)
    c.lineTo(0.057, 0.127 + offset)
    c.quadraticCurveTo(0, 0.169 + offset, -0.048, 0.127 + offset)
    c.closePath()
    c.fillStyle = ink
    c.fill()
  }
  c.fillStyle = '#536979'
  for (const s of [-1, 1]) {
    for (const y of [-0.112, -0.071, -0.031, 0.003, 0.087, 0.115]) {
      c.save()
      c.translate(s * 0.028, y)
      c.rotate(s * 0.48)
      c.fillRect(-0.021, -0.009, 0.042, 0.018)
      c.restore()
    }
  }
  // Granular ridges knocked out by the toe, and packed, streaky heels.
  c.globalAlpha = wear * 0.54
  for (let j = 0; j < 62; j++) {
    c.fillStyle = j % 2 ? '#fcffff' : '#7a90a0'
    c.fillRect((rand() - 0.5) * 0.224, (rand() - 0.52) * 0.418, 0.01 + rand() * 0.019, 0.01)
  }
  c.globalAlpha = wear * 0.27
  c.fillStyle = '#8296a3'
  for (let j = 0; j < 11; j++)
    c.fillRect((rand() - 0.5) * 0.101, 0.104 + rand() * 0.02, 0.011, rand() * 0.138)
  c.restore()
}

function tracks(c, rand, blocked) {
  // Distances relative to the inner corner of each snow field. The cargo
  // container occupies x=3.05..6.65 and z=.7..2.9 on two opposite corners.
  function trail(x, z, dx, dz, count) {
    const angle = Math.atan2(dx, -dz)
    for (let i = 0; i < count; i++) {
      const s = i % 2 ? 1 : -1
      print(
        c,
        x + i * dx + s * 0.105 * Math.cos(angle) + (rand() - 0.5) * 0.034,
        z + i * dz + s * 0.105 * Math.sin(angle) + (rand() - 0.5) * 0.034,
        angle,
        s,
        rand,
      )
    }
  }
  if (blocked) {
    trail(7.12, 5.65, 0.1, -0.595, 10)
    trail(0.62, 3.38, 0.611, 0.098, 11)
  } else {
    trail(6.94, 5.62, -0.384, -0.484, 12)
    trail(4.12, 2.22, 0.57, -0.035, 9)
  }
}

function snow() {
  const rand = seeded(9143)
  const w = 1216,
    h = 768,
    scale = 128
  const c = canvas(w, h * 2)
  const image = c.createImageData(w, h * 2)
  const field = Float32Array.from({ length: 65536 }, () => rand() - 0.5)
  function noise(x, y) {
    const a = Math.floor(x),
      b = Math.floor(y)
    const p = (a + b * 251) & 65535
    const u = x - a,
      v = y - b
    return (
      (field[p] * (1 - u) + field[(p + 1) & 65535] * u) * (1 - v) +
      (field[(p + 251) & 65535] * (1 - u) + field[(p + 252) & 65535] * u) * v
    )
  }
  for (let j = 0; j < h * 2; j++) {
    const y = j / scale,
      z = (j % h) / scale
    for (let i = 0; i < w; i++) {
      const x = i / scale
      const broad = noise(x * 0.81, y * 0.87)
      const gust = noise(x * 1.35, y * 4.6 + x * 0.87 + broad)
      const crust = noise(x * 6.1, y * 11.6 + x + gust)
      const grit = noise(x * 31, y * 39)
      const grain = rand() - 0.5
      const ripple = noise(x * 1.8, y * 27 + gust * 1.7 + 4 * x + broad * 6)
      const drift = broad + 0.42 * gust + 0.22 * crust + 0.105 * grit + 0.083 * ripple
      const edge = Math.min(x - 0.3, z - 0.22)
      const depth = clamp(0.43 + edge * 1.54 + drift * 1.91 + grain * 0.25)
      const erosion = clamp(1.22 + 1.2 * drift + gust * 0.23 + grain * 0.14 + ripple * 0.22)
      const value =
        197 +
        depth * 15 +
        broad * 22 +
        gust * 14 +
        crust * 12 +
        grit * 14 +
        grain * 17 +
        ripple * 13
      const k = 4 * (j * w + i)
      image.data[k] = value - 7
      image.data[k + 1] = value + 7
      image.data[k + 2] = value + 16
      image.data[k + 3] = 255 * depth * erosion * clamp(Math.min(x, z) * 12)
    }
  }
  c.putImageData(image, 0, 0)
  c.scale(scale, scale)
  c.globalCompositeOperation = 'source-atop'
  tracks(c, rand, true)
  c.translate(0, 6)
  tracks(c, rand, false)
  const map = texture(c)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

// Bake world-space quads for the existing light volume. Each surface owns
// one map and one material and joins the normal landscape disposal pass.
function floorLayer(group, name, map, height, bumpScale, draw) {
  const pos = [],
    uv = [],
    indices = []
  draw((x0, z0, x1, z1, v0, v1) => {
    const i = pos.length / 3
    pos.push(x0, height, z0, x1, height, z0, x1, height, z1, x0, height, z1)
    uv.push(0, v0, 1, v0, 1, v1, 0, v1)
    const quad = [i, i + 2, i + 1, i, i + 3, i + 2]
    indices.push(...((x1 - x0) * (z1 - z0) > 0 ? quad : quad.reverse()))
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material = new T.MeshStandardMaterial({
    map,
    roughness: 0.94,
    transparent: true,
    depthWrite: false,
    bumpMap: map,
    bumpScale,
  })
  material.name = name
  const mesh = new T.Mesh(geometry, material)
  // Opt into lightVolume's world-space occlusion for ground finishes.
  mesh.name = 'landscape • grain'
  // Both strips share a world-space origin. Draw them before contact
  // shadows and particle effects regardless of camera distance.
  mesh.renderOrder = -1
  mesh.receiveShadow = true
  group.add(mesh)
}

export function trackBed(group, map, keep = (_, paint) => paint()) {
  if (map.id !== 'highline') return
  // Keep ballast below the oak sleeper tops (5.5 mm), snow below
  // the safety line. Both ends mirror their own track hardware.
  const center = 6.17,
    halfBed = 2.55 / 2
  floorLayer(group, 'Ballast', keep('ballast', ballast), 0.0025, 0.011, (quad) => {
    for (const s of [-1, 1])
      quad(s * (center - halfBed), -24 * s, s * (center + halfBed), 24 * s, 1, -6.5)
  })
  floorLayer(group, 'Snow', keep('snow', snow), 0.004, 0.016, (quad) => {
    for (const s of [-1, 1]) {
      quad(s * 7.5, s * 18, s * 17, s * 24, 1, 0.5)
      quad(s * 7.5, -s * 18, s * 17, -s * 24, 0.5, 0)
    }
  })
}
