import * as T from './three.js'
import { hanger, launchPlate, progress } from './zipline.js'

const steel = 0x414142,
  rubber = 0x222327,
  zinc = 0xb6ae93
const amber = 0xfab337,
  paint = 0xfdf1c7,
  red = 0xbf4930
const lamp = new T.Color(4, 1.9, 0.36)
const sides = [-1, 1]

// The facing of the warning plate and brake is local -Z along each wire.
// Put the station name on the ground so the line is legible from either
// ladder without blocking shots past the crown.
function launch({ box, pipe, label }, line) {
  const title = line.id ? 'GEN SET' : 'PUMP 03'
  box(0, 0.008, 0.704, launchPlate.width, 0.026, 1.272, rubber, 'steel')
  for (const s of sides) {
    box(s * 0.468, 0.026, 0.701, 0.047, 0.01, 1.26, amber, 'steel')
    for (let j = 0; j < 3; j++) {
      const z = 0.336 + j * 0.209
      box(s * 0.173, 0.026, z, 0.387, 0.012, 0.103, j === 0 ? paint : amber, 'steel', -s * 0.394)
    }
    for (const z of [0.131, 1.254])
      pipe([s * 0.399, 0.018, z], [s * 0.399, 0.042, z], 0.03, zinc, 'steel')
  }
  label(0, 0.037, 1.054, 0.885, 0.284, title, paint, 0, -Math.PI / 2)
  box(0, 0.026, 1.292, 0.99, 0.012, 0.061, amber, 'steel')
  box(0, 3.345, 0, 0.614, 0.212, 0.435, rubber, 'steel')
  for (const s of sides) {
    box(s * 0.216, 3.56, 0, 0.102, 0.471, 0.392, amber, 'steel')
    pipe([s * 0.269, 3.6, 0], [s * 0.323, 3.6, 0], 0.071, zinc, 'steel')
    box(s * 0.21, 3.208, 0.013, 0.087, 0.06, 0.274, lamp, 'far')
  }
  pipe([-0.253, 3.59, 0], [0.253, 3.59, 0], 0.137, rubber, 'steel')
}

// The cable sleeve feeds a small coil over the roof. Keep every brace
// above head height except for the solid upright in the collision map.
function brake({ box, pipe }, reach) {
  box(reach / 2, 2.538, -1.18, reach + 0.49, 0.171, 0.223, amber, 'steel')
  box(reach / 2 - 0.07, 2.426, -1.18, reach + 0.346, 0.061, 0.246, steel, 'steel')
  pipe([reach, 2.117, -1.18], [0.41 * reach, 2.5, -1.18], 0.074, red, 'steel')
  box(reach, 3.036, -1.18, 0.405, 0.132, 0.405, steel, 'steel')
  pipe([reach, 3.08, -1.18], [reach, 3.189, -1.18], 0.102, lamp, 'far')
  pipe([reach, 3.189, -1.18], [reach, 3.218, -1.18], 0.116, rubber, 'steel')
  for (let j = 0; j < 3; j++) {
    box(reach, 0.462 + j * 0.23, -1.18, 0.372, 0.098, 0.372, j === 1 ? paint : rubber, 'steel')
  }
  for (const s of sides) {
    box(s * 0.145, 2.534, -1.18, 0.072, 0.59, 0.46, red, 'steel')
    pipe([s * 0.178, 2.544, -1.18], [s * 0.235, 2.544, -1.18], 0.076, zinc, 'steel')
    pipe([reach - 0.02, 2.95, -1.18], [s * 0.145, 2.814, -1.18], 0.024, zinc, 'steel')
  }
  pipe([-0.171, 2.544, -1.18], [0.171, 2.544, -1.18], 0.187, steel, 'steel')
  const at = (u) => [0, 2.97 - u * 0.426, -1.18 * u]
  pipe(at(0), at(1), 0.048, rubber, 'steel')
  for (let j = 0; j < 8; j++)
    pipe(
      at(0.093 + j * 0.086),
      at(0.151 + j * 0.086),
      j === 0 ? 0.135 : 0.086,
      j % 2 ? amber : zinc,
      'steel',
    )
}

export function cableWorks(k, lines) {
  for (const line of lines) {
    const { start, end, span, yaw } = line
    k.local(start.x, start.y, start.z, yaw, () => {
      k.local(launchPlate.offset, 0, 0, 0, () => launch(k, line))
      function at(t, x) {
        return [x, hanger(line, t).y - start.y, -span * t]
      }
      // A second strand and the three crimp marks on either side help
      // read the sag against the smoke and distant refinery pipework.
      for (const s of sides) {
        const strand = (t) => at(t, s * 0.046)
        for (let j = 0; j < 14; j++)
          k.pipe(strand(j / 14), strand((j + 1) / 14), 0.027, s < 0 ? rubber : steel, 'steel')
        for (const t of [0.118, 0.499, 0.878]) {
          k.pipe(strand(t - 0.014), strand(t + 0.014), 0.042, rubber, 'steel')
          k.pipe(strand(t - 0.008), strand(t + 0.008), 0.044, amber, 'steel')
        }
      }
    })
    k.local(end.x, end.y, end.z, yaw, () => brake(k, line.mast.offset))
  }
  return carriers(k.group, lines)
}

// One moving batch for a whole team or a replay. The landscape owns
// the two shared resources, we only need to release the instance data.
function carriers(scene, lines) {
  const fleet = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.49, metalness: 0.21 }),
    8 * 14,
  )
  fleet.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fleet.name = 'Flare trolleys'
  fleet.frustumCulled = false
  fleet.visible = false
  const color = new T.Color()
  fleet.setColorAt(0, color)
  scene.add(fleet)
  const anchor = new T.Matrix4(),
    part = new T.Matrix4()
  const orient = new T.Quaternion(),
    turn = new T.Euler(),
    up = new T.Vector3(0, 1, 0)
  const point = new T.Vector3(),
    size = new T.Vector3(),
    delta = new T.Vector3()
  let count
  function piece(tint) {
    fleet.setColorAt(count, color.set(tint))
    fleet.setMatrixAt(count++, part)
  }
  function cube(x, y, z, w, h, d, tint) {
    part.makeScale(w, h, d).setPosition(x, y, z).premultiply(anchor)
    piece(tint)
  }
  function strap(x, y, z, u, v, w, width, tint) {
    delta.set(u - x, v - y, w - z)
    size.set(width, delta.length(), width)
    point.set((x + u) / 2, (y + v) / 2, (z + w) / 2)
    orient.setFromUnitVectors(up, delta.normalize())
    part.compose(point, orient, size)
    piece(tint)
  }
  function draw(p, local) {
    if (!p?.ride || !p.hp || count + 14 > fleet.instanceMatrix.count) return
    const line = lines[p.ride.id]
    if (!line) return
    const { x, y, z, pitch } = hanger(line, progress(line, p.ride.tick))
    anchor.makeRotationFromEuler(turn.set(-pitch, line.yaw, 0, 'YXZ')).setPosition(x, y, z)
    for (const s of sides) {
      cube(s * 0.117, 0, 0, 0.046, 0.194, 0.382, amber)
      cube(0, 0.063, s * 0.119, 0.314, 0.061, 0.067, rubber)
      cube(s * 0.119, -0.131, 0, 0.051, 0.092, 0.174, red)
    }
    cube(0, -0.172, 0, 0.278, 0.054, 0.17, steel)
    // The first-person camera is in front of the harness. At a steep
    // upward pitch it only sees the wheel, yoke and the steel lock.
    cube(0, -0.221, 0, 0.106, 0.101, 0.097, zinc)
    if (local) return
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    const ax = p.x + 0.168 * s,
      az = p.z + 0.168 * c,
      ay = p.y + 1.96
    strap(x, y - 0.139, z, ax, ay, az, 0.044, rubber)
    strap(
      x,
      y - 0.139,
      z,
      x * 0.76 + ax * 0.24,
      (y - 0.139) * 0.76 + ay * 0.24,
      z * 0.76 + az * 0.24,
      0.055,
      amber,
    )
    for (const hand of sides) {
      const u = ax + hand * 0.195 * c,
        v = az - hand * 0.195 * s
      strap(ax, ay, az, u, p.y + 1.43, v, 0.036, steel)
      strap(u, p.y + 1.43, v, u - 0.168 * s, p.y + 1.25, v - 0.168 * c, 0.045, amber)
    }
  }
  return {
    update(pov, others) {
      count = 0
      draw(pov, true)
      if (Array.isArray(others)) {
        for (const rival of others) if (rival?.seat !== pov?.seat) draw(rival, false)
      } else draw(others, false)
      fleet.visible = count > 0
      if (!fleet.visible) return
      fleet.count = count
      fleet.instanceMatrix.needsUpdate = fleet.instanceColor.needsUpdate = true
    },
    dispose: () => fleet.dispose(),
  }
}
