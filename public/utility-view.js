import * as T from './three.js'
import { mergeGeometries } from './utils/BufferGeometryUtils.js'
import { canvas, texture } from './land-surface.js'

// The number of illuminated bands matches the rings around each flying orb.
// Give every type its own outline, large pictogram and printed designation.
const markings = {
  smoke: {
    paint: '#7fdffd',
    bands: 2,
    glyph:
      'M-39 19a15 15 0 0 1 0-30A22 22 0 0 1 2-25a17 17 0 0 1 29 12A16 16 0 0 1 32 19ZM-29 25H25L18 32H-36Z',
  },
  flash: {
    paint: '#ffe293',
    bands: 3,
    glyph:
      'M0-44L7-16L31-30L17-7L43 0L17 7L30 30L7 16L0 44L-7 16L-30 30L-17 7L-43 0L-17-7L-31-30L-7-16Z',
  },
  molotov: {
    paint: '#ff7941',
    bands: 1,
    glyph:
      'M-9 40Q-42 28-21-16Q-22-1-14 0Q4-13-2-44Q18-31 18-12L25-21Q47 26 9 40Q20 22 4 6Q5 16-6 20Q-16 24-9 40Z',
  },
}
export const utilityKinds = Object.keys(markings)
const tau = Math.PI * 2
function label(kind, paint, bands) {
  const c = canvas(1024, 160)
  c.fillStyle = paint
  c.fillRect(0, 0, 1024, 160)
  for (const x of [256, 768]) {
    c.save()
    c.translate(x, 80)
    c.fillStyle = '#14212b'
    for (const y of [-75, 69]) c.fillRect(-256, y, 512, 6)
    c.fillRect(-52, -80, 104, 160)
    c.fillStyle = paint
    c.save()
    c.scale(0.82, 0.93)
    c.fill(new Path2D(markings[kind].glyph))
    c.restore()
    c.fillStyle = '#14212b'
    c.textAlign = 'center'
    c.font = '900 49px Arial,sans-serif'
    c.fillText(kind.toUpperCase(), 144, 21, 171)
    c.fillRect(64, -31, 160, 4)
    c.fillRect(64, 35, 160, 4)
    for (let j = 0; j < bands; j++) {
      const left = -145 + 35 * (j - (bands - 1) / 2)
      c.fill(new Path2D('M' + left + ' -41h20l-35 82h-20z'))
    }
    c.restore()
  }
  const map = texture(c)
  // Facing edge of the right glove, leaving room for the thumb below.
  map.offset.x = 0.033
  return new T.MeshStandardMaterial({
    name: 'Utility enamel',
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.18,
    metalness: 0.23,
    roughness: 0.41,
  })
}

// Build in the glove's rest space. Group turned metal, rubber and recessed
// panels by material once, then share the buffers with the rival and flight.
export function addUtilities(props) {
  const metal = new T.MeshStandardMaterial({
    name: 'Utility shell',
    vertexColors: true,
    metalness: 0.64,
    roughness: 0.39,
  })
  const iron = 0x485865,
    dark = 0x172632,
    rubber = 0x24303a,
    edge = 0x94a2a9
  for (const kind of utilityKinds) {
    const body = new T.Group()
    body.name = kind
    body.visible = false
    body.position.set(0.012, -0.98, 0.665)
    const { paint, bands } = markings[kind]
    const shell = [],
      lines = []
    const radius = kind === 'smoke' ? 0.428 : kind === 'flash' ? 0.384 : 0.457
    const top = 0.87
    function panel(g, tint) {
      if (tint === undefined) return lines.push(g)
      const color = new T.Color(tint)
      const vertex = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < vertex.length; i += 3) color.toArray(vertex, i)
      g.setAttribute('color', new T.BufferAttribute(vertex, 3))
      shell.push(g)
    }
    function turn(tint, path, count = 36) {
      panel(
        new T.LatheGeometry(
          path.map(([y, r]) => new T.Vector2(r, y)),
          count,
        ),
        tint,
      )
    }
    function ring(y, r, h, tint, count) {
      const b = Math.min(0.018, h * 0.25)
      turn(
        tint,
        [
          [y, r - b * 2],
          [y, r - b],
          [y + b, r],
          [y + h - b, r],
          [y + h, r - b],
          [y + h, r - b * 2],
        ],
        count,
      )
    }
    turn(dark, [
      [-0.68, 0],
      [-0.68, 0.26],
      [-0.61, 0.32],
      [-0.52, 0.27],
      [0.37, 0.27],
      [0.48, radius],
      [top, radius],
      [top + 0.18, 0.3],
      [top + 0.19, 0],
    ])
    ring(-0.66, 0.365, 0.093, iron, 16)
    ring(-0.568, 0.336, 0.027, edge)
    ring(-0.541, 0.326, 0.045)
    for (let j = 0; j < 10; j++) ring(-0.506 + j * 0.087, 0.289, 0.068, rubber, 24)
    ring(0.405, radius, 0.102, iron, 16)
    ring(0.487, radius + 0.012, 0.031, edge)
    const print = new T.CylinderGeometry(radius + 0.004, radius + 0.004, top - 0.51, 48, 1, true)
    print.translate(0, (top + 0.51) / 2, 0)
    body.add(new T.Mesh(print, label(kind, paint, bands)))
    ring(top - 0.012, radius + 0.018, 0.052, dark)
    const collar = kind === 'flash' ? radius + 0.04 : radius - 0.025
    const head = top + 0.051 + 0.071 * bands
    turn(
      iron,
      [
        [top, radius * 0.95],
        [top + 0.055, collar - 0.021],
        [head, collar - 0.021],
        [head + 0.12, 0.238],
        [head + 0.13, 0],
      ],
      16,
    )
    for (let j = 0; j < bands; j++) {
      const y = top + 0.041 + 0.071 * j
      ring(y, collar - 0.002, 0.045)
      ring(y + 0.043, collar + 0.011, 0.026, iron, 24)
    }
    const crown = kind === 'molotov' ? 0.21 : 0.138
    turn(
      dark,
      [
        [head, collar],
        [head + 0.031, collar],
        [head + crown - 0.022, 0.22],
        [head + crown, 0.19],
        [head + crown, 0],
      ],
      12,
    )
    ring(head + crown - 0.03, 0.232, 0.051, edge, 12)
    ring(head + crown + 0.02, 0.186, 0.021)
    turn(
      rubber,
      [
        [head + crown - 0.02, 0.17],
        [head + crown + 0.048, 0.132],
        [head + crown + 0.05, 0],
      ],
      12,
    )
    for (let i = 0; i < 12; i++) {
      const angle = (tau * i) / 12
      const lug = new T.BoxGeometry(0.074, 0.054, 0.081)
      lug.translate(0, head + 0.012, collar - 0.008).rotateY(angle)
      panel(lug, i % 3 ? dark : edge)
    }
    // A raised, asymmetric fin and floating metal eyelet give a clear
    // silhouette on bright sky and in dark rooms, even without the paint.
    const y = head + crown
    const front = -1.235
    const tab = (x, h, z, w, depth, angle, tint) => {
      const panelShape = new T.BoxGeometry(w, depth, 0.146)
      panelShape
        .rotateZ(angle)
        .translate(x, y + h, z)
        .rotateY(front)
      panel(panelShape, tint)
    }
    tab(0.055, 0.065, -0.043, 0.69, 0.107, -0.083, iron)
    tab(0.03, 0.122, -0.04, 0.56, 0.012, -0.083, edge)
    tab(0.023, 0.129, -0.04, 0.5, 0.016, -0.083, dark)
    for (let j = 0; j < bands; j++)
      tab(0.125 + j * 0.049, 0.129 - j * 0.004, -0.04, 0.023, 0.012, -0.083)
    tab(0.31, -0.052, -0.044, 0.17, 0.22, -0.28, dark)
    tab(0.422, -0.28, -0.043, 0.098, 0.51, 0.256, iron)
    tab(0.475, -0.29, -0.042, 0.018, 0.32, 0.256)
    const eye = new T.TorusGeometry(0.167, 0.026, 7, 36)
    eye
      .rotateX(-0.42)
      .translate(-0.403, y - 0.014, 0.051)
      .rotateY(front)
    panel(eye, 0xc5ccca)
    const rivet = new T.CylinderGeometry(0.056, 0.056, 0.182, 12)
    rivet
      .rotateX(Math.PI / 2)
      .translate(-0.203, y + 0.075, -0.033)
      .rotateY(front)
    panel(rivet, edge)
    body.add(
      new T.Mesh(mergeGeometries(shell), metal),
      new T.Mesh(
        mergeGeometries(lines),
        new T.MeshStandardMaterial({
          name: 'Utility inlay',
          color: paint,
          emissive: paint,
          emissiveIntensity: 0.72,
          roughness: 0.32,
        }),
      ),
    )
    props.add(body)
  }
}

// Motion is cosmetic. The simulation owns the throw, the flight and any hits.
// Grip-space transforms keep the model seated in both characters' gloves.
export function utilityRig(group, props) {
  const inverse = new T.Quaternion()
  const palm = new T.Vector3()
  const smooth = T.MathUtils.smoothstep
  let item, raised, released
  const loose = 86
  const recover = 360
  return {
    get item() {
      return item
    },
    seek(kind, since, release) {
      item = kind ? props.getObjectByName(kind) : null
      raised = since
      released = release
    },
    hold(kind, now) {
      if (item?.name === kind) return
      item = kind ? props.getObjectByName(kind) : null
      raised = now
      released = Infinity
    },
    toss(now) {
      released = now
    },
    hiddenUntil(now) {
      return item && released <= now && now < released + loose ? item.name : null
    },
    returning(now) {
      if (!item || now < released + recover) return
      item = null
      return released + recover
    },
    pose(now, free, fingers, offset, reduced) {
      const narrow = 1 - smooth(offset, 0.25, 0.77)
      const age = now - raised
      const t = now - released
      const push = smooth(t, 18, 131)
      const load = smooth(t, 0, 34) * (1 - push)
      const drop = smooth(t, 155, recover)
      const open = smooth(t, loose - 30, loose + 44)
      const draw = Math.max(smooth(age, 0, 163), smooth(t, 0, 70))
      const low = 1 - draw
      const settle = reduced ? 0 : (smooth(age, 60, 155) - smooth(age, 155, 260)) * (1 - push)
      const calm = reduced ? 0 : Math.sin(now * 0.0024) * (1 - push)
      item.visible = t < loose
      group.rotation.set(
        0.066 + 0.053 * settle + 0.16 * load - 0.24 * push + 0.29 * drop + 0.007 * calm,
        0.932 + 0.17 * low + 0.08 * load - 0.79 * push + 0.17 * drop,
        0.561 - 0.15 * low - 0.19 * load + 0.075 * settle - 0.46 * push + 0.35 * drop,
        'YXZ',
      )
      group.position.set(
        (1.61 + 0.24 * low + 0.19 * load - 1.27 * push + 0.83 * drop) * offset +
          0.38 * narrow * (1 - push),
        -1.73 - 3.8 * low + 0.092 * settle + 0.13 * load + 1.45 * push - 5.3 * drop + 0.023 * calm,
        -4.91 + 0.48 * low + 0.37 * load - 1.24 * push - 2.7 * (1 - offset),
      )
      group.position.sub(palm.set(0, -0.98, 0.65).applyQuaternion(group.quaternion))
      // The free arm reaches first and counterbalances the follow-through.
      inverse.copy(group.quaternion).invert()
      const tuck = smooth(t, 18, 152)
      free.position.set(
        (-1.72 - 0.26 * tuck + 0.29 * settle) * offset - 0.64 * narrow,
        -2.17 - 1.67 * low - 1.39 * tuck + 0.17 * settle - 1.48 * drop - 0.56 * narrow,
        -4.88 - 0.12 * settle - 1.8 * (1 - offset),
      )
      free.position.sub(group.position).applyQuaternion(inverse)
      free.rotation.set(0.57 - 0.09 * tuck, 0.82, 0.2 - 0.22 * tuck, 'YXZ')
      free.quaternion.premultiply(inverse)
      fingers(0, 0.27 + 0.44 * tuck, 0.076 + 0.924 * open - 0.43 * drop)
    },
  }
}
