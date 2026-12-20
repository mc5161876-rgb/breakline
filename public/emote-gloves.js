import * as T from './three.js'
import { dyes } from './outfit-gear.js'
import { embroider, gloveStyles } from './glove-embroidery.js'
import { glovePanels } from './glove-finish.js'

// The third-person hands in the GLBs are permanently wrapped around a
// rifle. These articulated gloves share one geometry per fabric across
// both characters. Each hand blends from a loose curl to the B sign.
const cache = new Map()
const rubber = 0x131a21
function build(fabric) {
  const print = Object.hasOwn(gloveStyles, fabric) && gloveStyles[fabric]
  const [dark, cloth, accent] =
    print?.colors ?? (Object.hasOwn(dyes, fabric) ? dyes[fabric] : dyes.Standard)
  const panels = []
  const pos = [],
    normal = [],
    colors = [],
    index = [],
    open = [],
    bent = [],
    spread = [],
    spreadNormal = []
  function add(tone, shape, sign = shape, flat = sign, palm = false) {
    const offset = pos.length / 3
    const color = new T.Color(tone)
    const { position, uv } = shape.attributes
    const finger = tone === cloth && shape instanceof T.TubeGeometry
    const cuff = tone === dark && shape instanceof T.CylinderGeometry
    for (let i = 0; i < position.count; i++) {
      colors.push(color.r, color.g, color.b)
      if (!print) continue
      // Keep the panels in the rest pose as fingers open and close.
      let panel, u, v
      if (finger) {
        panel = glovePanels.finger
        u = uv.getX(i)
        v = uv.getY(i)
      } else if (palm) {
        panel = glovePanels.palm
        u = T.MathUtils.clamp((position.getY(i) - 19) / 91, 0, 1)
        v = 0.25 + position.getX(i) * 0.004
      } else if (cuff) {
        panel = glovePanels.cuff
        u = uv.getY(i)
        v = uv.getX(i)
      }
      if (panel) panels.push((panel[0] + panel[2] * u) / 1024, (panel[1] + panel[3] * v) / 1024)
      else panels.push(0, 0)
    }
    for (const n of shape.index.array) index.push(n + offset)
    pos.push(...shape.attributes.position.array)
    normal.push(...shape.attributes.normal.array)
    open.push(...sign.attributes.position.array)
    bent.push(...sign.attributes.normal.array)
    spread.push(...flat.attributes.position.array)
    spreadNormal.push(...flat.attributes.normal.array)
  }
  const oval = (c, x, y, z, w, h, d) => {
    const mesh = new T.SphereGeometry(1, 14, 9).scale(w, h, d).translate(x, y, z)
    add(c, mesh, mesh, mesh, c !== rubber)
  }
  const band = (c, y, rx, rz, h) =>
    add(c, new T.CylinderGeometry(rx, rx, h, 16).scale(1, 1, rz / rx).translate(0, y, 0))
  // Cuff, webbing, recessed wrist stripe and reinforced palm.
  band(rubber, -13, 50, 45, 67)
  band(dark, -15, 53, 47, 33)
  band(accent, -25, 54, 48, 4)
  band(cloth, 6, 49, 41, 11)
  oval(dark, 0, 51, 0, 52, 60, 34)
  oval(cloth, 0, 65, 7, 51, 43, 32)
  oval(rubber, 3, 73, -21, 37, 27, 13)
  oval(dark, 2, 70, -25, 32, 24, 11)
  for (let i = -1; i <= 1; i++) oval(cloth, 3 + 16 * i, 70, -35, 6, 15, 3)
  const v = (a) => new T.Vector3(...a)
  // Tube ends are capped with rounded fingertips. Keep each seam and pad
  // on the same joint as it uncurls, including on the mirrored hand.
  function finger(radius, rest, lifted, uncurled = lifted) {
    const path = (nodes) => new T.CatmullRomCurve3(nodes.map(v))
    const a = path(rest),
      b = path(lifted),
      c = path(uncurled)
    const tube = (curve, r) => new T.TubeGeometry(curve, 14, r, 9, false)
    const tip = (point, r) => new T.SphereGeometry(r, 10, 7).translate(...point)
    add(cloth, tube(a, radius), tube(b, radius), tube(c, radius))
    add(dark, tip(rest.at(-1), radius), tip(lifted.at(-1), radius), tip(uncurled.at(-1), radius))
    for (const t of [0.4, 0.71]) {
      const grip = (curve) =>
        tube(new T.LineCurve3(curve.getPoint(t - 0.04), curve.getPoint(t + 0.04)), radius + 0.7)
      add(dark, grip(a), grip(b), grip(c))
    }
  }
  finger(
    14,
    [
      [-30, 41, 0],
      [-54, 55, -8],
      [-54, 75, -33],
      [-36, 93, -42],
    ],
    [
      [-29, 45, 0],
      [-57, 62, -3],
      [-85, 73, -4],
      [-94, 95, -3],
    ],
    [
      [-29, 45, 0],
      [-49, 61, 0],
      [-64, 78, -2],
      [-75, 100, -5],
    ],
  )
  finger(
    12,
    [
      [-30, 86, 0],
      [-32, 121, -5],
      [-32, 137, -29],
      [-33, 122, -54],
    ],
    [
      [-29, 87, 0],
      [-33, 119, 0],
      [-55, 137, 0],
      [-83, 128, 0],
      [-94, 101, -2],
    ],
    [
      [-29, 87, 0],
      [-31, 118, 0],
      [-34, 156, -2],
      [-37, 186, -7],
    ],
  )
  for (let i = 0; i < 3; i++) {
    const x = -8 + i * 22,
      h = [196, 184, 162][i],
      dx = [6, 26, 39][i]
    finger(
      11.8 - i,
      [
        [x, 86, 1],
        [x, 120 - i * 5, -5],
        [x, 131 - i * 6, -29],
        [x, 109 - i * 5, -53],
      ],
      [
        [x, 86, 1],
        [x + dx * 0.35, 116, -2],
        [x + dx * 0.7, h - 24, -5],
        [x + dx, h, -9],
      ],
    )
  }
  const attr = (array) => new T.Float32BufferAttribute(array, 3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', attr(pos))
  geometry.setAttribute('normal', attr(normal))
  geometry.setAttribute('color', attr(colors))
  if (print) geometry.setAttribute('gloveUv', new T.Float32BufferAttribute(panels, 2))
  geometry.setIndex(index)
  geometry.morphAttributes.position = [attr(open), attr(spread)]
  geometry.morphAttributes.normal = [attr(bent), attr(spreadNormal)]
  return { geometry, surface: print ? embroider(material, fabric) : material }
}
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })
export function emoteGlove(side, fabric) {
  if (!cache.has(fabric)) cache.set(fabric, build(fabric))
  const { geometry, surface } = cache.get(fabric)
  const mesh = new T.Mesh(geometry, surface)
  mesh.name = (side < 0 ? 'Left' : 'Right') + ' emote glove'
  mesh.castShadow = mesh.receiveShadow = true
  mesh.scale.set(0.001 * side, 0.001, 0.001)
  return mesh
}
