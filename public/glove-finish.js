import * as T from './three.js'

// A single packed mask for both suits. Red is raised/punched detail,
// green is thread, blue is the coloured keeper woven into the wrist.
const size = 1024
const palm = [8, 8, 352, 1008],
  cuff = [368, 8, 112, 1008],
  band = [488, 8, 56, 1008]
const finger = [552, 8, 464, 280],
  guard = [552, 296, 464, 180],
  pad = [552, 484, 240, 300]
const knit = [596, 490, 136, 288],
  tip = [800, 484, 216, 300],
  cap = [552, 792, 464, 224]

export const glovePanels = { palm, cuff, band, finger, guard, pad, tip, cap }

function makeMask() {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d', { alpha: false })
  ctx.fillStyle = '#800000'
  ctx.fillRect(0, 0, size, size)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  function line(path, color, width, dash = []) {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.setLineDash(dash)
    ctx.stroke(typeof path === 'string' ? new Path2D(path) : path)
  }
  function seam(path, light = false) {
    line(path, '#380000', 6)
    line(path, '#650000', 3.8)
    line(path, light ? '#b29700' : '#9c3a00', 2.4, [6, 6])
  }
  function tile(rect, draw) {
    const [x, y, w, h] = rect
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    ctx.clip()
    draw(w, h)
    ctx.restore()
  }
  function twill(w, h) {
    for (let i = -h; i < w + h; i += 8) {
      line('M' + i + ' 0l' + h + ' ' + h, '#530000', 2.5)
      line('M' + (i - 2) + ' 0l' + h + ' ' + h, '#a50000', 2.2, [3, 4])
    }
  }
  function grip(path, w, h) {
    ctx.fillStyle = '#610000'
    ctx.fill(path)
    ctx.save()
    ctx.clip(path)
    const dots = new Path2D()
    for (let i = 0; i < h; i += 14)
      for (let j = i % 28 ? 11 : 3; j < w; j += 16) {
        dots.moveTo(j + 4.5, i)
        dots.arc(j, i, 4.5, 0, 2 * Math.PI)
      }
    line(dots, '#2e0000', 2.8)
    ctx.fillStyle = '#a70000'
    ctx.fill(dots)
    ctx.restore()
    line(path, '#b20000', 8)
    line(path, '#300000', 4)
  }
  tile(palm, (w, h) => {
    twill(w, h)
    // Separate dorsal gusset and curved grip clear of the thumb saddle.
    const back = new Path2D(
      'M48 162Q48 142 67 131L150 90Q167 81 189 85L289 98Q307 100 308 117V388Q307 405 287 410L172 422Q155 425 139 416L65 370Q48 360 48 342Z',
    )
    ctx.fillStyle = '#5d0000'
    ctx.fill(back)
    line(back, '#a40000', 10)
    line(back, '#390000', 6)
    seam(back)
    for (let i = 0; i < 3; i++) {
      const y = 210 + i * 42
      line('M80 ' + y + ' l72 -56 120 8', '#910000', 18)
      line('M80 ' + y + ' l72 -56 120 8', '#420000', 9)
    }
    ctx.translate(0, h / 2)

    grip(
      new Path2D(
        'M54 160 Q52 104 101 90 L262 45 Q308 36 309 74 L317 383 Q316 423 287 428 L246 437 Q215 440 206 405 Q185 308 88 282 Q54 275 54 235Z',
      ),
      w,
      h / 2,
    )
    seam(
      'M42 160 Q40 96 100 78 L262 33 Q320 22 321 75 L329 383 Q328 436 289 440 L246 449 Q207 452 194 408 Q173 316 85 294 Q42 287 42 235Z',
    )
    seam('M36 335Q138 335 166 459')
  })
  tile(cuff, (w, h) => {
    twill(w, h)
    for (const x of [6, w - 6]) {
      line('M' + x + ' 0V1008', '#350000', 12)
      line('M' + x + ' 0V1008', '#9d0000', 4)
    }
    for (const x of [16, w - 16]) seam('M' + x + ' 0V1008', true)
    for (const y of [h * 0.25, h * 0.75]) {
      ctx.save()
      ctx.translate(0, y)
      const keeper = new Path2D('M26 -85L86 -85L86 68L69 85L26 85Z')
      ctx.fillStyle = '#400000'
      ctx.fill(keeper)
      line(keeper, '#ae0000', 5)
      line(keeper, '#290000', 3)

      for (const x of [32, 80]) seam('M' + x + ' -74V58')
      for (const j of [-26, 12]) {
        ctx.save()
        ctx.translate(0, j)
        line('M42 -12L56 15 70 -12', '#1e0000', 16)
        line('M42 -12L56 15 70 -12', j > 0 ? '#b600da' : '#baa500', 9)
        ctx.restore()
      }
      ctx.restore()
    }
  })
  tile(band, () => {
    seam('M9 0V1008')
    seam('M47 0V1008')
    for (let i = 0; i < 1008; i += 16) line('M28 ' + i + 'h1', '#410000', 5)
  })
  tile(finger, () => {
    for (const y of [8, 148]) {
      ctx.save()
      ctx.translate(0, y)
      for (let x = 86; x < 355; x += 22) {
        line('M' + x + ' 10h1', '#9e0000', 8)
        line('M' + x + ' 10h1', '#370000', 5)
      }
      ctx.restore()
    }
    for (const y of [50, 190]) {
      ctx.save()
      ctx.translate(0, y)
      line('M0 0 Q158 32 263 4 T460 -6', '#bf0000', 13)
      line('M0 0 Q158 32 263 4 T460 -6', '#370000', 7)
      seam('M0 11 Q158 43 263 15 T460 5')
      for (const x of [173, 287, 364]) {
        ctx.save()
        ctx.translate(x, 0)

        ctx.fillStyle = '#4b0000'
        ctx.fill(new Path2D('M0 26Q-32 68 -1 132Q-15 78 0 26Z'))
        ctx.fillStyle = '#b00000'
        ctx.fill(new Path2D('M2 32Q-15 85 2 132Q-6 78 2 32Z'))
        ctx.fillStyle = '#540000'
        ctx.fill(new Path2D('M-19 44Q-37 73 -13 110Q-28 77 -19 44Z'))
        ctx.restore()
      }
      ctx.restore()
    }
  })
  tile(guard, () => {
    seam('M0 22H464M0 111H464')
    for (let x = 30; x < 460; x += 38) line('M' + x + ' 42l-16 48', '#4d0000', 5)
  })
  tile(pad, (w, h) => {
    twill(w, h)
    seam('M32 0V300M202 0V300')
  })

  tile(tip, () => {
    // Raised bars straddle the UV seam on the outside of the fingertips.
    for (let x = 56; x <= 160; x += 26) {
      for (const y of [0, 300]) {
        const d = y === 0 ? 1 : -1
        const rib = 'M' + x + ' ' + y + 'l-12 ' + 34 * d
        line(rib, '#330000', 16)
        line(rib, '#ab0000', 10)
      }
    }
  })
  tile(cap, () => {
    for (let x = 72; x < 456; x += 106) {
      line('M' + x + ' 0l-14 28 12 26', '#a70000', 12)
      line('M' + x + ' 0l-14 28 12 26', '#370000', 6)
      line('M' + x + ' 224l-14 -28 12 -26', '#a70000', 12)
      line('M' + x + ' 224l-14 -28 12 -26', '#370000', 6)
    }
    line('M4 58 H460M4 166 H460', '#540000', 5)
  })
  const tex = new T.CanvasTexture(c)
  tex.flipY = false
  tex.anisotropy = 4
  return tex
}

function gloveShells(g) {
  const count = g.attributes.position.count
  const ids = g.index.array
  const roots = Int32Array.from({ length: count }, (_, i) => i)
  const find = (i) => (roots[i] === i ? i : (roots[i] = find(roots[i])))
  for (let i = 0; i < ids.length; i += 3) {
    const a = find(ids[i])
    roots[find(ids[i + 1])] = a
    roots[find(ids[i + 2])] = a
  }
  const shells = new Map()
  for (let i = 0; i < count; i++) {
    const key = find(i)
    if (!shells.has(key)) shells.set(key, [])
    shells.get(key).push(i)
  }
  return shells.values()
}

// The loft UVs store distances along and around the hand. Normalize
// each closed shell and each ring separately, so a taper or a changing
// finger pose never skews the stitching. The original UVs remain intact.
function panelUV(g, name) {
  const uv = g.attributes.uv
  const packed = new Uint16Array(uv.count * 2)
  for (const shell of gloveShells(g)) {
    let length = 0
    const rings = new Map()
    for (const i of shell) {
      const u = uv.getX(i)
      length = Math.max(length, u)
      rings.set(u, Math.max(rings.get(u) || 0, 1 - uv.getY(i)))
    }
    // These are the ring profiles from art/loadout/hands.py. In both
    // gloves digit() has 17 rings, ell() 7, band() 4 and the palm 16.
    // The narrower woven band carries the keeper. Cords stay unpatterned.
    const n = rings.size
    let panel
    if (name === 'Graphite weave') {
      if (n === 16) panel = palm
      else if (n === 4) panel = length > 0.19 && length < 0.23 ? cuff : knit
      else panel = n === 7 && length < 0.14 ? tip : pad
    } else if (name === 'Leather') {
      panel = n === 17 ? finger : n === 4 ? band : n === 7 ? tip : guard
    } else if (n === 41) panel = cap
    const [x, y, w, h] = panel || [2, 2, 0, 0]
    for (const i of shell) {
      const u = uv.getX(i),
        v = 1 - uv.getY(i)
      packed[2 * i] = Math.round(((x + (w * u) / (length || 1)) * 65535) / size)
      packed[2 * i + 1] = Math.round(((y + (h * v) / (rings.get(u) || 1)) * 65535) / size)
    }
  }
  g.setAttribute('gloveUv', new T.BufferAttribute(packed, 2, true))
}

// Third-person hands keep the loft rings but omit UVs. Each shell is
// rings with a duplicated seam, followed by two cap centers. Assign the
// same panels in bind space once per geometry, leaving skinning intact.
export function playerPanels(g) {
  if (g.hasAttribute('gloveUv')) return
  const { position, color } = g.attributes
  const packed = new T.BufferAttribute(new Uint16Array(position.count * 2), 2, true)
  for (const shell of gloveShells(g)) {
    // The narrow cuff, tape and trim share a profile. The seam's
    // baked albedo separates the cloth grades from rubber on both rigs.
    const red = color.getX(shell[0])
    const count = shell.length - 2
    let panel, stride
    if (count === 16 * 17) [panel, stride] = [palm, 17]
    else if (count === 17 * 11) [panel, stride] = [finger, 11]
    else if (count === 4 * 21 && red > 0.01)
      [panel, stride] = [red > 0.034 ? band : red > 0.021 ? cuff : knit, 21]
    else if (count === 7 * 13 && red > 0.044) [panel, stride] = [pad, 13]
    else if (count === 7 * 9 && red > 0.02) [panel, stride] = [tip, 9]
    else continue
    const [x, y, w, h] = panel
    const last = count / stride - 1
    for (let i = 0; i < shell.length; i++) {
      const u = i < count ? Math.floor(i / stride) / last : i - count
      const v = i < count ? (i % stride) / (stride - 1) : 0.5
      packed.setXY(shell[i], (x + w * u) / size, (y + h * v) / size)
    }
  }
  g.setAttribute('gloveUv', packed)
}
const detail = `
  vec3 sewn = texture2D(gloveMask, vGlove).rgb;
  diffuseColor.rgb *= clamp(sewn.r * 2., .35, 1.65);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.38,.31,.20), sewn.g*.77);
  diffuseColor.rgb = mix(diffuseColor.rgb, gloveAccent, sewn.b);
  roughnessFactor = clamp(roughnessFactor-.08+(.5-sewn.r)*.42,.32,.9);
  float ridge = sewn.r + .31*sewn.g + .18*sewn.b;
  normal = normalize(normal - vec3(dFdx(ridge), dFdy(ridge), 0.)*.52);
`
// Leave the fill upstream of the existing contact and daylight masks.
const bounce = `
  reflectedLight.indirectDiffuse += diffuseColor.rgb * (.16+.10*max(0.,normal.y));
  float nap = 1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  reflectedLight.indirectSpecular += vec3(.021,.024,.027)*nap*nap*nap;
`

export function finishGloves(hands, guestHands) {
  const mask = makeMask()
  const dye = {
    'Graphite weave': '1.31,1.61,1.73',
    Leather: '1.83,1.53,1.42',
    'Rubber trim': '1.35,1.51,1.63',
  }
  const seen = new Set()
  for (const rig of [hands, guestHands])
    rig.traverse((o) => {
      if (!o.isMesh || !dye[o.material.name]) return
      const m = o.material
      panelUV(o.geometry, m.name)
      if (seen.has(m)) return
      seen.add(m)
      const compile = m.onBeforeCompile,
        key = m.customProgramCacheKey()
      m.customProgramCacheKey = () => key + '-glove-v1'
      m.onBeforeCompile = (shader, renderer) => {
        compile.call(m, shader, renderer)
        shader.uniforms.gloveMask = { value: mask }
        shader.uniforms.gloveAccent = {
          value: rig === hands ? new T.Color(0.84, 0.36, 0.06) : new T.Color(0.67, 0.145, 0.045),
        }
        shader.vertexShader =
          'attribute vec2 gloveUv; varying vec2 vGlove;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvGlove=gloveUv;',
          )
        shader.fragmentShader =
          'uniform sampler2D gloveMask; uniform vec3 gloveAccent; varying vec2 vGlove;\n' +
          shader.fragmentShader
            .replace(
              '#include <lights_physical_fragment>',
              'diffuseColor.rgb *= vec3(' +
                dye[m.name] +
                ');\n' +
                detail +
                '\n#include <lights_physical_fragment>',
            )
            .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + bounce)
      }
    })
}
