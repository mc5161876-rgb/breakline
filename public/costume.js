import * as T from './three.js'
import { drape } from './street-gear.js'
import { rimLight } from './outfit-gear.js'
import { rolePalette } from './role-cloth.js'
import { bind, sewing, arc, mix, turn } from './street-tailor.js'

// All garment pieces are built once in the same millimetre bind space.
// Each bone receives one indexed mesh, including stitching and hardware.
// The form of a costume never changes the simulation skeleton.
const patterns = new Map()
const finishes = new Map()

export function pieces(body, kit, make, colors, variant = '') {
  const id = kit.role + '/' + kit.sex
  if (!patterns.has(id)) {
    const bones = bind(kit.sex === 'Female')
    const panels = new Map()
    function part(joint = 'Torso') {
      if (!panels.has(joint)) panels.set(joint, sewing(true))
      return panels.get(joint)
    }
    make(part, bones, kit.sex === 'Female')
    patterns.set(
      id,
      Array.from(panels, ([name, piece]) => [name, piece.finish(bones[name])]),
    )
  }
  const key = id + '/' + kit.suit + '/' + variant
  if (!finishes.has(key)) finishes.set(key, surface(colors(rolePalette(kit), kit)))
  return patterns.get(id).map(([name, geometry]) => {
    const skeleton = name === 'Torso' && body.getObjectByName('Gloves')?.skeleton
    const item = skeleton
      ? drape(geometry, finishes.get(key), skeleton)
      : new T.Mesh(geometry, finishes.get(key))
    item.name = kit.role + ' · ' + name
    item.castShadow = item.receiveShadow = true
    return [body.getObjectByName(name), item]
  })
}

// Slots 8–10 are brushed steel, warm hardware and curved mirrored glass.
// 12–15 are strands and 16 is a tiny indicator lamp.
function surface(colors) {
  const palette = Array.from({ length: 20 }, (_, i) => new T.Color(colors[i] ?? 0x171614))
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide })
  m.customProgramCacheKey = () => 'garment-finish-1'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.clothPalette = { value: palette }
    const vary = 'varying vec3 chip, garment; varying vec2 comb; varying float pigmentID;\n'
    shader.vertexShader =
      vary +
      'attribute vec2 strand; attribute float dye; uniform vec3 clothPalette[20];\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        chip=clothPalette[int(dye)];
        pigmentID=dye;
        garment=position;
        comb=strand;
      `,
      )
    shader.fragmentShader =
      vary +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      {
        vec3 q=garment;
        float slot=pigmentID;
        float metal=step(7.5,slot)*(1.-step(9.5,slot));
        float fiber=step(11.5,slot)*(1.-step(15.5,slot));
        vec2 weave=vec2(q.x+q.z*.38,q.y-q.z*.42)*2307.;
        float closeup=1.-smoothstep(1.2,3.,length(fwidth(weave)));
        float stitch=sin(weave.x)*cos(weave.y);
        float fleck=sin(dot(q,vec3(345.,68.,134.))+cos(q.y*37.)*1.8);
        float nap=.96+(.096*stitch*closeup+.034*fleck);
        float gloss=step(10.5,slot)*(1.-step(11.5,slot));
        diffuseColor.rgb=chip*nap;
        roughnessFactor=.76-.47*metal-.24*fiber-.46*gloss;
        metalnessFactor=.07+.68*metal;
        vec3 ray=reflect(-normalize(vViewPosition),normal);
        float sky=ray.y+.32*ray.x+.15*ray.z;
        float band=1.-smoothstep(.015,.1+fwidth(sky),abs(sky-.26));
        if(fiber>.5) {
          float sheen=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
          // Highlight finer strands at arm's length. In the distance
          // the full lock carries the silhouette without shimmering.
          float angle=comb.x+sin(7.*comb.y+comb.x*4.)*.04;
          float root=1.-smoothstep(.065,.36,comb.y);
          float detail=1.-smoothstep(.025,.084,fwidth(angle));
          float line=sin(111.*angle+comb.y*9.)+.62*sin(51.*angle-comb.y*6.);
          float thread=.87+.083*fleck+.21*line*detail;
          diffuseColor.rgb*=thread*(1.-.54*root);
          roughnessFactor+=.075*detail*line;
          totalEmissiveRadiance+=chip*thread*(.13*sheen+.044)+.012*sheen;
        }
        totalEmissiveRadiance+=metal*(.07+.25*band)*chip;
        if(abs(slot-10.)<.5) {
          vec3 glass=mix(vec3(.007,.003,.012),chip,smoothstep(-.16,.57,sky));
          glass+=vec3(.38,.36,.37)*band;
          diffuseColor.rgb=glass*.14;
          totalEmissiveRadiance+=.55*glass;
          metalnessFactor=.32;
          roughnessFactor=.145;
        }
        if(abs(slot-16.)<.5) totalEmissiveRadiance+=chip*1.48;
      }
    `,
      )
  }
  rimLight(m)
  return m
}

// Swept tapered locks, seams and plumes. Transport a local frame along the
// centreline, so the curved surfaces respond to light during a head turn.
export function lock(
  g,
  tone,
  rows,
  width,
  depth = width,
  normal = [0, 0, -1],
  steps = 10,
  facets = 6,
) {
  const curve = new T.CatmullRomCurve3(rows.map((p) => new T.Vector3(...p)))
  let n = new T.Vector3(...normal)
  const basis = arc(steps, (t) => {
    const tangent = curve.getTangent(t)
    if (Math.abs(n.dot(tangent)) > 0.98) n = new T.Vector3(1, 0, 0)
    if (Math.abs(n.dot(tangent)) > 0.98) n = new T.Vector3(0, 1, 0)
    const east = tangent.clone().cross(n).normalize()
    n = east.clone().cross(tangent).normalize()
    return [curve.getPoint(t), east, n]
  })
  g.grid(
    tone,
    facets,
    steps,
    (u, t, i, j) => {
      const [p, a, b] = basis[j]
      const scale = Math.min(1, 0.35 + t * 7) * Math.pow(Math.max(0.001, 1 - t * t * t), 0.78)
      return p
        .clone()
        .addScaledVector(a, width * scale * Math.sin(turn * u))
        .addScaledVector(b, depth * scale * Math.cos(turn * u))
        .toArray()
    },
    true,
  )
}

export function tab(g, tone, map, x, y, width, height, depth, bevel = 3) {
  const w = width * 0.5,
    h = height * 0.5,
    r = Math.min(w * 0.86, h * 0.86, bevel)
  const path = [
    [-w + r, -h],
    [w - r, -h],
    [w, -h + r],
    [w, h - r],
    [w - r, h],
    [-w + r, h],
    [-w, h - r],
    [-w, -h + r],
  ]
  const ring = (u, v, i, j) => {
    const [a, b] = path[i]
    return map(x + a * [1, 1, 0.96, 0][j], y + b * [1, 1, 0.96, 0][j], depth + [0, 2, 3.5, 3.5][j])
  }
  g.grid(tone, 8, 3, ring, true)
}

export function piping(g, tone, radius, points, segments = 12) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  g.cord(
    tone,
    radius,
    arc(segments, (t) => curve.getPoint(t).toArray()),
  )
}

export function noise(seed = 81) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
