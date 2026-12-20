import { hollowHaunting } from './land-hollow.js'
import { blackoutHaunting } from './land-blackout.js'
import { passage } from './passage.js'
import { snowfall } from './snowfall.js'
import { nightAir } from './night-air.js'
import { tide } from './tide.js'
import * as T from './three.js'
import { seeded } from './land-surface.js'

const { sin, cos, PI } = Math
const tau = PI * 2

// Keep the static cable and the top row of each flag on the same chord.
export const pennants = 27
export function wirePoint(i) {
  const t = i / pennants
  return [-13 + 26 * t, 8.2 - 1.58 * sin(t * PI), -10 + 6 * t]
}

// One indexed draw and one small private texture per environment. Reuse
// the attribute arrays across frames, including a return to the still pose.
function batch(group, name, material, uv, color, index, paint, bounds, animate) {
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array((uv.length / 2) * 3), 3)
  position.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 4))
  geometry.setIndex(index)
  geometry.boundingSphere = bounds
  const pixels = new Uint8Array(32 * 32 * 4)
  for (let j = 0; j < 32; j++)
    for (let i = 0; i < 32; i++) {
      const [value, alpha] = paint(i, j)
      pixels.set([value, value, value, alpha], (j * 32 + i) * 4)
    }
  const map = new T.DataTexture(pixels, 32, 32)
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  material.map = map
  material.vertexColors = true
  material.side = T.DoubleSide
  const mesh = new T.Mesh(geometry, material)
  mesh.name = name
  mesh.receiveShadow = material.isMeshStandardMaterial === true
  group.add(mesh)
  let last
  function update(seconds) {
    if (seconds === last) return
    last = seconds
    animate(seconds, position, geometry.attributes.color)
    position.needsUpdate = true
    if (material.isMeshStandardMaterial) geometry.computeVertexNormals()
  }
  update(0)
  return update
}

function flags(group) {
  const uv = [],
    colors = [],
    index = [],
    flags = []
  const rows = 7,
    cols = 4
  const palette = [0xb84d2c, 0xffefc2, 0x26745e, 0xeaa13e]
  for (const side of [-1, 1])
    for (let i = 0; i < pennants; i++) {
      const a = wirePoint(i),
        b = wirePoint(i + 1)
      const start = uv.length / 2
      const tint = new T.Color(palette[i % 4])
      flags.push({ a, b, start, side, phase: side * (i * 0.74 + 1.2) })
      for (let j = 0; j <= rows; j++) {
        const v = j / rows
        for (let u = 0; u <= cols; u++) {
          const n = uv.length / 2
          uv.push(0.5 + (u / cols - 0.5) * (1 - v), v)
          colors.push(tint.r, tint.g, tint.b, 1)
          if (u && j) {
            index.push(n - cols - 2, n - cols - 1, n)
            if (j < rows) index.push(n - cols - 2, n, n - 1)
          }
        }
      }
    }
  function cloth(i, j) {
    const seam = j < 2 || Math.abs(i - 15.5) > (31 - j) * 0.5 - 1
    return [seam ? 179 : 218 + ((i + j) % 2) * 24, 255]
  }
  function update(time, pos) {
    for (const { a, b, start, side, phase } of flags) {
      const gust =
        0.19 + 0.15 * sin(0.98 * time - phase * 0.49) + 0.08 * sin(1.67 * time - phase * 0.8)
      let fall = 0,
        drift = 0
      for (let row = 0; row <= rows; row++) {
        const v = row / rows
        // Rotate short strips in sequence instead of stretching the tip.
        // The ripple travels from the cable to the free end during a gust.
        const wave = 4.8 * time - phase - v * 4.7
        const bend =
          gust * (0.48 + 0.7 * v) +
          (0.09 + gust * 0.28) * sin(wave) +
          0.044 * sin(wave * 1.83 + phase)
        if (row) {
          fall += (0.75 / rows) * cos(bend)
          drift += (0.75 / rows) * sin(bend)
        }
        const twist = 0.048 * sin(wave * 0.64 + phase) * v * (1 - v)
        for (let col = 0; col <= cols; col++) {
          const u = col / cols - 0.5,
            f = 0.5 + u * 0.71 * (1 - v)
          const offset = drift + twist * (u * 3 + sin(u * tau))
          pos.setXYZ(
            start + row * (cols + 1) + col,
            side * (a[0] + f * (b[0] - a[0])) - 0.225 * offset,
            a[1] + f * (b[1] - a[1]) - fall,
            side * (a[2] + f * (b[2] - a[2])) + 0.974 * offset,
          )
        }
      }
    }
  }
  return batch(
    group,
    'Festival linen',
    new T.MeshStandardMaterial({ roughness: 0.97 }),
    uv,
    colors,
    index,
    cloth,
    new T.Sphere(new T.Vector3(0, 7, 0), 18),
    update,
  )
}

function gulls(group) {
  const uv = [],
    colors = [],
    index = []
  // Two offshore thermals and one bird gliding along the outer bay.
  // [centre X/Z, radius, radians per second, bearing, altitude].
  const paths = [
    [0, -47, 14, 0.345, 2.71, 17.1],
    [0, -47, 12.5, 0.345, 2.35, 16.1],
    [0, 0, 38, 0.149, -1.69, 15.4],
    [0, 48, 14.5, 0.37, -0.39, 18.4],
    [0, 48, 12.2, 0.37, -0.73, 17.1],
  ]
  const profile = [
    [0, 0.115, -0.139],
    [0.26, 0.19, -0.071],
    [0.48, 0.122, -0.083],
    [0.635, 0.027, -0.111],
    [0.773, -0.136, -0.158],
  ]
  const tints = [0x939fa5, 0x778c94, 0x5b6b75, 0x3b474d, 0x24313b]
  const vertices = []
  function vertex(side, reach, forward, height, tint) {
    const c = new T.Color(tint)
    colors.push(c.r, c.g, c.b, 1)
    uv.push(reach, 0.5 + forward)
    vertices.push({ side, reach, forward, height })
  }
  for (const _ of paths) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < profile.length; i++) {
        const [r, lead, trail] = profile[i]
        const n = vertices.length
        vertex(s, r, lead, 0, tints[i])
        vertex(s, r, trail, -0.023, tints[i])
        if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1)
      }
      const n = vertices.length
      vertex(0, 0, 0.317, 0.019, 0xffedc8)
      vertex(s, 0.076, 0.071, -0.025, 0xe4e8e4)
      vertex(0, 0, 0.045, -0.107, 0x829099)
      vertex(s, 0.103, -0.3, -0.042, 0x727e84)
      vertex(0, 0, -0.307, -0.034, 0x89959c)
      index.push(n, n + 1, n + 2, n + 1, n + 2, n + 3, n + 2, n + 3, n + 4, n, n + 1, n + 4)
    }
  }
  function update(t, pos) {
    const count = vertices.length / paths.length
    for (let i = 0; i < paths.length; i++) {
      const [cx, cz, radius, speed, phase, altitude] = paths[i]
      const angle = phase + t * speed,
        x = cos(angle),
        z = sin(angle)
      const y = altitude + 0.78 * sin(2 * angle + i)
      const bank = Math.atan((radius * speed * speed) / 9.81) + 0.042 * sin(angle * 3 + i)
      // Brief two-beat corrections between long glides.
      const pulse = Math.max(0, cos(0.77 * t + 2.4 * i)) ** 12
      const beat = pulse * 0.36 * sin(14 * t + i)
      for (let j = i * count; j < (i + 1) * count; j++) {
        const { side, reach, forward, height } = vertices[j]
        const shoulder = 0.235 + beat + side * bank
        const tip = -0.21 + beat * 1.24 + side * bank
        const a = Math.min(reach, 0.38),
          b = reach - a
        const r = radius + side * (a * cos(shoulder) + b * cos(tip))
        pos.setXYZ(
          j,
          cx + x * r - z * forward,
          y + height + a * sin(shoulder) + b * sin(tip),
          cz + z * r + x * forward,
        )
      }
    }
  }
  return batch(
    group,
    'Harbour gulls',
    new T.MeshBasicMaterial(),
    uv,
    colors,
    index,
    (i, j) => [241 - i * 0.55 + j * 0.4, 255],
    new T.Sphere(new T.Vector3(0, 17, 0), 65),
    update,
  )
}

function flurries(group) {
  const rand = seeded(807),
    uv = [],
    colors = [],
    index = [],
    flakes = []
  for (let i = 0; i < 150; i++) {
    const angle = rand() * tau
    const r = 33 + rand() * 8
    flakes.push({
      x: r * cos(angle),
      z: r * sin(angle),
      phase: rand(),
      speed: 0.49 + rand() * 0.53,
      radius: 0.048 + rand() * 0.054,
      angle,
    })
    const n = uv.length / 2
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    for (let j = 0; j < 4; j++) colors.push(0.91, 0.966, 1, 1)
    index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  function update(t, pos, color) {
    for (let i = 0; i < flakes.length; i++) {
      const { x, z, phase, speed, radius, angle } = flakes[i]
      const v = (phase + (t * speed) / 15) % 1
      const y = 20 - 15 * v
      const drift = phase * tau + t * 0.7
      const tangentX = -sin(angle),
        tangentZ = cos(angle)
      const u = x + 1.85 * sin(0.3 * t + phase * tau) + 0.28 * sin(drift * 2.1)
      const w = z + 1.04 * cos(drift * 0.68)
      // Fade before recycling outside the perimeter. No depth writes,
      // additive glints, or nearby flakes crossing a player's silhouette.
      const alpha = 0.58 * T.MathUtils.smoothstep(Math.min(v, 1 - v), 0, 0.16)
      for (let j = 0; j < 4; j++) {
        const span = (j === 1 || j === 2 ? 1 : -1) * radius
        pos.setXYZ(
          4 * i + j,
          u + tangentX * span,
          y + (j < 2 ? -radius : radius),
          w + tangentZ * span,
        )
        color.setW(4 * i + j, alpha)
      }
    }
    color.needsUpdate = true
  }
  const material = new T.MeshBasicMaterial({ transparent: true, depthWrite: false })
  material.forceSinglePass = true
  return batch(
    group,
    'Distant flurries',
    material,
    uv,
    colors,
    index,
    (x, y) => [255, 255 * Math.max(0, 1 - ((x - 15.5) ** 2 + (y - 15.5) ** 2) / 239) ** 2],
    new T.Sphere(new T.Vector3(0, 12, 0), 46),
    update,
  )
}

export function life(group, map) {
  if (map.id === 'oilrig' || map.id === 'solstice' || map.id === 'freighter')
    return passage(group, map)
  if (map.id === 'noel') return snowfall(group)
  if (map.id === 'hollow' || map.id === 'blackout') {
    const manor = map.id === 'hollow'
    const air = nightAir(group, manor)
    const haunt = manor ? hollowHaunting(group) : blackoutHaunting(group)
    return (t) => {
      air(t)
      haunt(t)
    }
  }
  if (map.id === 'mercato') return flags(group)
  if (map.id === 'spillway' || map.id === 'breakwater') {
    const birds = gulls(group)
    const water = tide(group, map.width / 2 + 1)
    return (seconds) => {
      birds(seconds)
      water(seconds)
    }
  }
  if (map.id === 'highline' || map.id === 'summit') return flurries(group)
  return () => {}
}
