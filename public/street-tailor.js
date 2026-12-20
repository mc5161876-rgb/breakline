import * as T from './three.js'

// All patterns are cut in millimetres in the unposed rig. A single material
// per colourway handles thread, leather, metallic trim and polished surfaces.
export const ink = 0,
  shirt = 1,
  pants = 2,
  trim = 3,
  accent = 4,
  shade = 5,
  cream = 6,
  hem = 7,
  gold = 8,
  silver = 9,
  lens = 10,
  enamel = 11,
  lacquer = 12,
  flesh = 13,
  blush = 14

export const sides = [-1, 1]
export const turn = 2 * Math.PI
export const mix = (a, b, u) => a + (b - a) * u
export const point = (a, b, t) => a.map((x, i) => mix(x, b[i], t))

// The translation of each bone in the two bind poses. Attachment construction
// can run during a replay or a dance when matrixWorld no longer describes it.
export function bind(female) {
  return {
    Torso: [0, 916, 0],
    Pelvis: [0, 0, 0],
    LeftArm: female ? [-188, 1397, -105] : [-151, 1404, -124],
    LeftForeArm: female ? [-140, 1308, -333] : [-145, 1258, -363],
    RightArm: female ? [216, 1401, 57] : [200, 1404, 15],
    RightForeArm: female ? [306, 1205, -96] : [310, 1184, -130],
    LeftUpLeg: female ? [-101, 898, 0] : [-107, 875, -7],
    LeftLeg: female ? [-148, 523, -139] : [-153, 497, -124],
    LeftFoot: female ? [-171, 151, -87] : [-177, 131, -87],
    RightUpLeg: female ? [104, 899, 0] : [108, 876, -7],
    RightLeg: female ? [151, 527, -38] : [154, 499, -25],
    RightFoot: female ? [183, 151, 123] : [178, 139, 123],
  }
}

const vec = (p) => new T.Vector3(...p)
export function frame(a, b) {
  const axis = vec(b).sub(vec(a)).normalize()
  const x = Math.abs(axis.x) > 0.9 ? new T.Vector3(0, 0, 1) : new T.Vector3(1, 0, 0)
  x.addScaledVector(axis, -axis.dot(x)).normalize()
  const z = x.clone().cross(axis)
  return (t, u = 0, v = 0) =>
    point(a, b, t).map((c, i) => c + x.getComponent(i) * u + z.getComponent(i) * v)
}

// Body cross sections [height, centre x, centre z, radius x, radius z,
// shoulder rake]. Use the same function for the cloth and its embroidery.
export function cut(rows) {
  function at(h) {
    let i = 1
    while (i < rows.length - 1 && h > rows[i][0]) i++
    const a = rows[i - 1],
      b = rows[i]
    return point(a, b, (h - a[0]) / (b[0] - a[0]))
  }
  function around(theta, h, depth = 0) {
    const [, x, z, w, r, rake = 0] = at(h)
    const u = Math.sin(theta) * (w + depth)
    return [x + u, h, z - Math.cos(theta) * (r + depth) + u * rake]
  }
  function face(back = false) {
    return (u, h, depth = 0) => {
      const [, x, z, w, r, rake = 0] = at(h)
      const side = back ? 1 : -1
      return [
        x + side * u,
        h,
        z + side * (depth + u * rake + r * Math.sqrt(Math.max(0, 1 - (u / w) ** 2))),
      ]
    }
  }
  return { rows, around, face }
}

export function sewing(fibers = false) {
  const strand = []
  const vertices = [],
    tones = [],
    indices = []
  function add(tone, p, u, v) {
    if (fibers) strand.push(Math.round(127 + 126 * Math.cos(u * turn)), Math.round(255 * v))
    vertices.push(...p)
    tones.push(tone)
  }
  function grid(tone, nx, ny, get, loop = false) {
    const width = loop ? nx : nx + 1
    const start = tones.length
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i < width; i++) {
        add(tone, get(i / nx, j / ny, i, j), i / nx, j / ny)
        if (!j || (!i && !loop)) continue
        const a = start + width * j + i,
          b = i ? a - 1 : a + width - 1
        indices.push(a - width, b - width, a, b, a, b - width)
      }
    }
  }
  function loft(tone, profile, n = 24) {
    grid(
      tone,
      n,
      profile.rows.length - 1,
      (u, v, i, j) => profile.around(turn * u, profile.rows[j][0]),
      true,
    )
  }
  function polygon(tone, coords, project) {
    const tris = T.ShapeUtils.triangulateShape(
      coords.map((p) => new T.Vector2(...p)),
      [],
    )
    const base = tones.length
    for (const p of coords) add(tone, project(...p), 0, 0)
    for (const [a, b, c] of tris) indices.push(base + a, base + b, base + c)
  }
  function ball(tone, [x, y, z], w, h, d, n = 12, rows = 7) {
    grid(
      tone,
      n,
      rows,
      (u, v) => {
        const r = Math.sin(Math.PI * v)
        return [
          x + w * r * Math.sin(turn * u),
          y - h * Math.cos(Math.PI * v),
          z - d * r * Math.cos(turn * u),
        ]
      },
      true,
    )
  }
  function stud(tone, p, normal, r, depth, n = 12) {
    const q = vec(p).addScaledVector(vec(normal).normalize(), depth).toArray()
    const map = frame(p, q)
    grid(
      tone,
      n,
      3,
      (u, v, i, j) => {
        const rad = [r, r, r * 0.89, 0][j]
        return map([0, 0.83, 1, 1][j], Math.sin(turn * u) * rad, Math.cos(turn * u) * rad)
      },
      true,
    )
  }
  // Parallel-transport the cross section through the bends. Sharp cage
  // corners stay aligned even when the wire changes direction in 3D.
  function cord(tone, r, path, n = 6) {
    const pts = path.map(vec)
    let x
    const frames = pts.map((p, i) => {
      const t = pts[Math.min(i + 1, pts.length - 1)]
        .clone()
        .sub(pts[Math.max(0, i - 1)])
        .normalize()
      if (!x || Math.abs(t.dot(x)) > 0.98)
        x = Math.abs(t.x) > 0.9 ? new T.Vector3(0, 0, 1) : new T.Vector3(1, 0, 0)
      x = x.clone().addScaledVector(t, -x.dot(t)).normalize()
      return [x, t.cross(x)]
    })
    grid(
      tone,
      n,
      path.length - 1,
      (u, v, i, j) => {
        const [a, b] = frames[j]
        return pts[j]
          .clone()
          .addScaledVector(a, r * Math.cos(turn * u))
          .addScaledVector(b, r * Math.sin(turn * u))
          .toArray()
      },
      true,
    )
  }
  function finish(origin) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setAttribute('dye', new T.Uint8BufferAttribute(tones, 1))
    if (fibers) geo.setAttribute('strand', new T.Uint8BufferAttribute(strand, 2, true))
    geo.setIndex(indices)
    geo.translate(-origin[0], -origin[1], -origin[2]).scale(0.001, 0.001, 0.001)
    geo.computeVertexNormals()
    return geo
  }
  return { grid, loft, polygon, ball, stud, cord, finish }
}

export function arc(n, f) {
  return Array.from({ length: n + 1 }, (_, i) => f(i / n))
}

export function band(g, map, tone, a, b, r, next = r, n = 16) {
  g.grid(
    tone,
    n,
    1,
    (u, v) => {
      const radius = mix(r, next, v)
      return map(mix(a, b, v), radius * Math.sin(turn * u), radius * Math.cos(turn * u))
    },
    true,
  )
}
