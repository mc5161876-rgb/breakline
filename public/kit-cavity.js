import { BufferAttribute } from './three.js'

// Sample a shallow visibility field around each part in its own rest frame.
// Bake only a brightness multiplier. Positions, shape keys and UVs stay intact.
function bake(parts) {
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity
  for (const { geometry: g } of parts) {
    if (!g.boundingBox) g.computeBoundingBox()
    const { min, max } = g.boundingBox
    minX = Math.min(minX, min.x)
    minY = Math.min(minY, min.y)
    minZ = Math.min(minZ, min.z)
    maxX = Math.max(maxX, max.x)
    maxY = Math.max(maxY, max.y)
    maxZ = Math.max(maxZ, max.z)
  }
  // The exported parts in each group share local coordinates. Leave an empty
  // border for the farthest probe so samples never wrap to the next row.
  const resolution = 21,
    margin = 8
  const w = Math.ceil((maxX - minX) * resolution) + 2 * margin
  const h = Math.ceil((maxY - minY) * resolution) + 2 * margin
  const d = Math.ceil((maxZ - minZ) * resolution) + 2 * margin
  const wh = w * h
  const field = new Uint8Array(wh * d)
  const point = (x, y, z) => {
    field[
      (((x - minX) * resolution + margin) | 0) +
        w * (((y - minY) * resolution + margin) | 0) +
        wh * (((z - minZ) * resolution + margin) | 0)
    ] = 1
  }
  // Rasterize the shell, sampling thin triangles along their longer edge.
  for (const { geometry: g } of parts) {
    const positions = g.attributes.position.array,
      index = g.index.array
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3,
        b = index[i + 1] * 3,
        c = index[i + 2] * 3
      const x = positions[a],
        y = positions[a + 1],
        z = positions[a + 2]
      const bx = positions[b] - x,
        by = positions[b + 1] - y,
        bz = positions[b + 2] - z
      const cx = positions[c] - x,
        cy = positions[c + 1] - y,
        cz = positions[c + 2] - z
      point(x, y, z)
      point(positions[b], positions[b + 1], positions[b + 2])
      point(positions[c], positions[c + 1], positions[c + 2])
      const length = Math.max(
        Math.abs(bx),
        Math.abs(by),
        Math.abs(bz),
        Math.abs(cx),
        Math.abs(cy),
        Math.abs(cz),
      )
      if (length * resolution < 1) continue
      const n = Math.ceil(length * resolution * 1.35)
      const edge = Math.max(Math.abs(bx - cx), Math.abs(by - cy), Math.abs(bz - cz))
      for (let j = 1; j <= n; j++) {
        const q = j / n
        const m = Math.max(1, Math.ceil(q * edge * resolution * 1.35))
        for (let k = 0; k <= m; k++) {
          const u = q * (1 - k / m),
            v = (q * k) / m
          point(x + bx * u + cx * v, y + by * u + cy * v, z + bz * u + cz * v)
        }
      }
    }
  }
  // Fibonacci sphere, cosine-weighted per vertex. Reject grazing directions
  // and bias the origin slightly off the surface to avoid self-occlusion.
  const offsets = []
  for (let k = 0; k < 34; k++) {
    const y = 1 - (2 * (k + 0.5)) / 34
    const r = Math.sqrt(1 - y * y)
    offsets.push([Math.cos(k * 2.4) * r, y, Math.sin(k * 2.4) * r])
  }
  for (const { geometry: g } of parts) {
    const pos = g.attributes.position.array,
      normal = g.attributes.normal.array
    const samples = new Uint8Array(g.attributes.position.count)
    for (let i = 0; i < pos.length; i += 3) {
      const nx = normal[i],
        ny = normal[i + 1],
        nz = normal[i + 2]
      const x = (pos[i] - minX) * resolution + margin + nx * 0.7,
        y = (pos[i + 1] - minY) * resolution + margin + ny * 0.7,
        z = (pos[i + 2] - minZ) * resolution + margin + nz * 0.7
      let ambient = 0
      for (let k = 0; k < offsets.length; k++) {
        const offset = offsets[k],
          dx = offset[0],
          dy = offset[1],
          dz = offset[2]
        const dot = nx * dx + ny * dy + nz * dz
        if (dot < 0.15) continue
        for (let t = 1.1; t < 6.2; t += 1.02) {
          if (field[((x + dx * t) | 0) + w * ((y + dy * t) | 0) + wh * ((z + dz * t) | 0)]) {
            ambient += dot * (1 - t * 0.113)
            break
          }
        }
      }
      samples[i / 3] = Math.min(223, Math.round(ambient * 41))
    }
    g.setAttribute('kitCavity', new BufferAttribute(samples, 1, true))
  }
}

function groups(kit) {
  const result = []
  for (const root of [kit.props, kit.hands, kit.guestHands]) {
    for (const mesh of root.children) {
      const parts = []
      mesh.traverse((o) => {
        if (o.isMesh && !o.material.transparent && o.geometry.index) parts.push(o)
      })
      if (parts.length) result.push(parts)
    }
  }
  return result
}

// Mix the data actually used by bake(), including the group boundaries.
// A stale file with an unchanged vertex count must not shade a different mesh.
function checksum(groups, samples) {
  let hash = 2166136261
  function mix(value) {
    hash = Math.imul(hash ^ value, 16777619)
  }
  for (const parts of groups) {
    mix(parts.length)
    for (const { geometry: g } of parts) {
      for (const attr of [g.attributes.position, g.attributes.normal, g.index]) {
        const { buffer, byteOffset, length } = attr.array
        const words =
          attr.array instanceof Float32Array
            ? new Uint32Array(buffer, byteOffset, length)
            : attr.array
        mix(length)
        for (let i = 0; i < length; i++) mix(words[i])
      }
    }
  }
  for (let i = 0; i < samples.length; i++) mix(samples[i])
  return hash >>> 0
}

function size(groups) {
  let count = 0
  for (const parts of groups)
    for (const { geometry } of parts) count += geometry.attributes.position.count
  return count
}

// node art/build-kit-shading.js writes the checksum followed by one byte per vertex.
export function packShading(kit) {
  const all = groups(kit)
  const bytes = new Uint8Array(4 + size(all))
  let offset = 4
  for (const parts of all) {
    bake(parts)
    for (const { geometry } of parts) {
      const samples = geometry.attributes.kitCavity.array
      bytes.set(samples, offset)
      offset += samples.length
    }
  }
  new DataView(bytes.buffer).setUint32(0, checksum(all, bytes.subarray(4)))
  return bytes
}

export function contact(kit, bytes) {
  const all = groups(kit)
  if (
    bytes?.length !== 4 + size(all) ||
    new DataView(bytes.buffer, bytes.byteOffset).getUint32(0) !== checksum(all, bytes.subarray(4))
  ) {
    for (const parts of all) bake(parts)
    return false
  }
  let offset = 4
  for (const parts of all) {
    for (const { geometry } of parts) {
      const end = offset + geometry.attributes.position.count
      geometry.setAttribute('kitCavity', new BufferAttribute(bytes.subarray(offset, end), 1, true))
      offset = end
    }
  }
  return true
}
