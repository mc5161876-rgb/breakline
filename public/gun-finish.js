import { reactivePaint, reactiveSample } from './reactive-finish.js'
export { animateFinish } from './reactive-finish.js'
import * as T from './three.js'
import { refinish } from './outfit.js'
import { lacquer } from './lacquer.js'

// Original wrap illustrations. The receiver and visible top rail share the
// central strip, so the composition reads both at rest and during inspection.
const width = 1280,
  height = 448
const textures = new Map()

function print(c, paint) {
  let seed = 1851
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function path(shape, fill, stroke, w = 1) {
    const p = typeof shape === 'string' ? new Path2D(shape) : shape
    if (fill) {
      c.fillStyle = fill
      c.fill(p)
    }
    if (stroke) {
      c.lineWidth = w
      c.strokeStyle = stroke
      c.stroke(p)
    }
  }
  function rect(color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function dot(x, y, r, fill, line, w) {
    const p = new Path2D()
    p.arc(x, y, r, 0, Math.PI * 2)
    path(p, fill, line, w)
  }
  function gradient(colors, vertical = true) {
    const g = c.createLinearGradient(0, 0, vertical ? 0 : width, vertical ? height : 0)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  function stars(color, count) {
    for (let i = 0; i < count; i++) {
      const x = rand() * width,
        y = rand() * height
      dot(x, y, rand() * 1.6 + 0.6, color)
      if (i % 13 === 0) {
        rect(color, x - 0.6, y - 8, 1.2, 16)
        rect(color, x - 6, y - 0.6, 12, 1.2)
      }
    }
  }
  function radial(x, y, count, length, draw) {
    c.save()
    c.translate(x, y)
    for (let i = 0; i < count; i++) {
      c.save()
      c.translate(0, -length)
      draw(i)
      c.restore()
      c.rotate((2 * Math.PI) / count)
    }
    c.restore()
  }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const draw = lacquer.get(paint)
  if (draw) return draw(c, { path, dot, rect, gradient, rand })
  if (paint === 'Regatta') {
    const sky = '#61bac2',
      navy = '#142e46',
      sail = '#ffedc5',
      peach = '#f96b36'
    rect(gradient([navy, sky, sail, sky]), 0, 0, width, height)
    dot(640, 189, 89, peach, sail, 4)
    for (let i = 0; i < 4; i++) path('M0 ' + (161 + i * 11) + 'h1260', null, '#ffe7ce66', 3)
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate([84, 312, 583, 903][i], [202, 166, 140, 211][i])
      path('M-60 90L-72 75H73L51 90Z', navy, sail, 2)
      path('M-8 -37L-12 63L-78 64Z', i % 2 ? peach : sail, navy, 3)
      path('M0-28V64L61 64Q22 10 0-28Z', i % 2 ? sail : navy, navy, 2)
      path('M-50 57L-16 6M-41 57L-17 22', null, navy, 3)
      path('M-6-38L-47-33L-6-22Z', navy)
      c.restore()
    }
    for (let i = 0; i < 8; i++) {
      const y = 230 + i * 29,
        a = i % 2 ? 79 : 0
      path(
        `M-160 ${y}q80 -64 160 0` + ' t160 0'.repeat(10) + 'v400h-2000Z',
        [navy, sky, '#267480', sail][i % 4],
        sail,
        4,
      )
      for (let j = -2; j < 10; j++) rect(sail, j * 160 + a + 19, y + 16, 44, 3)
    }
    for (let i = 0; i < 28; i++) {
      const x = rand() * width,
        y = rand() * 107 + 43
      path(`M${x} ${y} q6 -5 12 1 q4 -9 14 -8`, null, navy, 2.5)
    }
  } else if (paint === 'Strata') {
    rect(gradient(['#092e31', '#307260', '#ecb151', '#1a3f42'], false), 0, 0, width, height)
    for (let i = -8; i < 24; i++) {
      const p = new Path2D()
      for (let x = -4; x < width + 12; x += 6) {
        const y =
          23 * i +
          44 * Math.sin(x * 0.018 + i * 0.25) +
          32 * Math.sin(x * 0.026 - i * 0.16) +
          23 * Math.cos(x * 0.047 + i * 0.11)
        if (x === -4) p.moveTo(x, y)
        else p.lineTo(x, y)
      }
      path(p, null, i % 5 === 0 ? '#fff0b2' : '#143f42', i % 5 === 0 ? 4 : 2)
    }
    for (let i = 0; i < 12; i++) {
      const x = 125 * i
      rect('#e9e7ae77', x, 0, 1, height)
      rect('#e9e7ae77', 0, x, width, 1)
    }
    const route =
      'M-10 311L106 201L161 231L295 122L421 245L550 204L585 213L631 186L793 277L882 143L1074 181L1290 43'
    path(route, null, '#f8dda2', 12)
    path(route, null, '#c42e20', 7)
    for (const [x, y] of [
      [106, 201],
      [295, 122],
      [421, 245],
      [631, 186],
      [882, 143],
      [1074, 181],
    ]) {
      dot(x, y, 18, '#d63a23', '#ffeec4', 5)
      dot(x, y, 6, '#ffeec4')
    }
  } else if (paint === 'Koi') {
    const navy = '#122845',
      gold = '#ecb450',
      red = '#e43627',
      pearl = '#fff4ce'
    rect(gradient([navy, '#37547c', navy]), 0, 0, width, height)
    for (let j = 0; j < 10; j++)
      for (let i = 0; i < 14; i++) {
        const x = i * 108 - (j % 2) * 54,
          y = j * 51
        dot(x, y, 57, navy, '#587691', 2)
        for (let r = 11; r <= 50; r += 10) dot(x, y, r, null, r === 41 ? gold : '#526884', 2)
      }
    for (let i = 0; i < 5; i++) {
      c.save()
      c.translate(64 + i * 287, 218 + Math.sin(i * 4) * 65)
      c.rotate(i === 2 ? 0.18 : i % 2 ? -0.53 : 0.41)
      path('M81-13 Q121-66 177-32 Q145-21 119-4 Q137 10 153 55 Q103 49 80 18Z', red, gold, 4)
      path('M-59-25Q-46-80 19-60L13-27M-84 28Q-69 80 16 59L-15 24', red, gold, 4)
      path(
        'M-109 3C-110-29-78-53-34-48Q22-47 105-4Q40 37-21 43C-73 50-110 36-109 3Z',
        pearl,
        gold,
        4,
      )
      path(
        'M-96-12Q-67-47-47-42Q-36-40-35-17Q-74-29-83 5Z M-6-44L31-30Q46-29 42-11Q17 6-4-13Z M-29 18Q-1 13 15 33L-25 41Z',
        red,
      )
      for (let k = 0; k < 6; k++)
        for (let m = -1; m <= 1; m++) {
          const x = -33 + k * 17,
            y = m * (18 - k * 0.8)
          path(`M${x} ${y - 9}q18 9 0 18`, null, '#cf9748', 2)
        }
      dot(-84, -8, 8, navy, gold, 2)
      dot(-86, -10, 2, pearl)
      path('M-95 13Q-140 28-127 4M-58-23Q-48 13-69 27', null, gold, 3)
      c.restore()
    }
  } else if (paint === 'Disco') {
    const ink = '#241540',
      glow = '#ff459a'
    rect(gradient([ink, '#5f307e', '#ee5097', ink, '#67367d']), 0, 0, width, height)
    stars('#efc9ed', 210)
    for (let x = 100; x < 1400; x += 509) {
      dot(x, 199, 104, gradient(['#ffe065', '#ffa941', '#f2349e', ink]), '#fd8398', 3)
      for (let i = 0; i < 8; i++) rect(ink, x - 109, 189 + i * 14, 218, 1 + i * 1.6)
    }
    for (let j = 0; j < 3; j++) {
      let line = `M-10 240`
      for (let i = -1; i < 30; i++) line += `L${i * 55} ${145 + 41 * j + rand() * 69}`
      path(line + 'V500H-10Z', ['#ad4785', '#4d2769', ink][j], j === 1 ? '#50dddb' : glow, 3)
    }
    for (let i = -28; i <= 28; i++)
      path(`M${640 + i * 23} 295L${640 + i * 144} 452`, null, '#50dddb', 2)
    for (let i = 0; i < 12; i++) rect(glow, 0, 299 + i * i * 1.6, width, 2)
    for (let x = -30; x < 1280; x += 251) {
      c.save()
      c.translate(x, 239)
      c.rotate(0.37)
      path('M-92 0H-29V20H-92ZM-116 28H-53V44H-116Z', '#8deceb')
      path('M-66-23H-3V-7H-66Z', '#ffed94')
      c.restore()
    }
  } else if (paint === 'Gilded') {
    const ebony = '#181b24',
      brass = '#c89349',
      foil = '#ffe59d'
    rect(ebony, 0, 0, width, height)
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 12; i++) {
        const x = i * 116 - (j % 2) * 58,
          y = j * 111
        dot(x, y, 64, ebony, brass, 3)
        dot(x, y, 57, null, brass, 1)
        radial(x, y, 16, 11, () => path('M0 0Q-12-27 0-39 Q12-27 0 0Z', '#855426', brass, 1))
      }
    for (let i = 0; i < 5; i++) {
      const x = 81 + 270 * i
      dot(x, 216, 99, ebony, foil, 4)
      dot(x, 216, 90, ebony, brass, 2)
      radial(x, 216, 32, 73, (j) => rect(foil, -1, 0, 2, j % 4 ? 8 : 19))
      radial(x, 216, 8, 5, (j) => {
        c.scale(1, j % 2 ? 0.62 : 1)
        path('M0-81L-12-5H0Z', foil, brass, 2)
        path('M0-81L12-5H0Z', brass)
      })
      dot(x, 216, 17, ebony, foil, 4)
      dot(x, 216, 7, brass)
    }
  } else if (paint === 'Polar') {
    const blue = '#16274b',
      white = '#f6f8e7'
    rect(gradient([blue, '#458bb9', '#9ef6e5', blue]), 0, 0, width, height)
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 432; i++) {
        const x = i * 3,
          y = 124 + Math.sin(i * 0.054 + j * 0.84) * 39 + Math.sin(i * 0.022 + j * 0.77) * 21
        const fade = c.createLinearGradient(x, 0, x, y)
        fade.addColorStop(0, '#66ffff00')
        fade.addColorStop(1, j === 1 ? '#bfe1fd7a' : '#71fce066')
        rect(fade, x, 0, 3, y)
      }
    }
    stars('#e1f5ff', 192)
    for (let j = 0; j < 3; j++)
      for (let x = -100; x < 1430; x += 132) {
        const y = 108 + Math.abs(Math.sin(x * 0.01)) * 58 + j * 88
        c.save()
        c.translate(x + j * 39, y)
        c.rotate(-0.15)
        path('M-151 180L-19 36L0 0L81 78L165 166L184 402L-162 411Z', j === 2 ? blue : '#254989')
        path('M-151 180L-19 36L0 0L-2 51L-21 64L-41 103L-67 101Z', white)
        path('M0 0L81 78L33 55L66 115L0 51Z M-33 129L-1 67L-9 129L-13 97Z', '#93cbe0')
        path('M-119 165L-62 119L-89 159L-36 112L-70 178Z', '#5889ad')
        c.restore()
      }
  } else if (paint === 'Circuit') {
    const dark = '#10303c',
      silver = '#cbe5e2',
      light = '#54ffd3'
    rect(gradient([dark, '#277875', dark], false), 0, 0, width, height)
    for (let i = 0; i < 45; i++) {
      const x = 50 + rand() * 1180,
        y = rand() * height
      const d = i % 2 ? 1 : -1
      const s = `M${x} ${y}h-70l-36 ${d * 36}h-123`
      path(s, null, dark, 11)
      path(s, null, i % 3 ? light : silver, 4)
      dot(x, y, 6, dark, silver, 3)
    }
    for (let i = 0; i < 5; i++) {
      const x = 103 + 265 * i,
        y = i % 2 ? 165 : 216
      c.save()
      c.translate(x, y)
      c.rotate(Math.PI / 4)
      for (let k = -5; k <= 5; k++) {
        rect(silver, k * 11 - 2, -85, 4, 167)
        rect(silver, -85, k * 11 - 2, 167, 4)
      }
      rect('#172330', -67, -67, 134, 134)
      rect('#36786c', -54, -54, 108, 108)
      rect('#112a3a', -48, -48, 96, 96)
      for (let j = 0; j < 3; j++) {
        const dx = j * 17 - 27
        path(`M${dx} -24h12l9 48h-12Z`, light)
      }
      c.restore()
    }
  } else {
    const dark = '#170f29',
      ember = '#fd6534',
      honey = '#ffc664'
    rect(gradient([dark, '#932345', '#641e37', dark], false), 0, 0, width, height)
    stars('#f1c5aa', 310)
    for (let x = 69; x <= 1320; x += 276) {
      radial(x, 212, 84, 70, (i) => {
        const n = 27 + rand() * 94
        path(`M-3 0 Q13 ${-n * 0.58} 0 ${-n} Q24 ${-n * 0.38} 2 0Z`, i % 3 ? ember : honey)
      })
      dot(x, 212, 80, ember, honey, 5)
      dot(x - 8, 209, 73, dark, '#9a3543', 3)
      path(`M${x - 111} 244 q100 -8 233 -59`, null, honey, 3)
      dot(x - 49, 234, 8, ember, honey, 2)
    }
  }
}

// Render the center of the design at button scale. Opening the swatch tray
// shouldn't allocate the full-resolution textures on a phone.
export function finishSample(canvas, paint) {
  const c = canvas.getContext('2d')
  const scale = canvas.height / height
  c.setTransform(scale, 0, 0, scale, (canvas.width - scale * width) / 2, 0)
  if (!reactiveSample(c, paint)) print(c, paint)
}

function finishTexture(paint) {
  if (!textures.has(paint)) {
    const canvas = document.createElement('canvas')
    const scale = lacquer.has(paint) ? 0.75 : 1
    canvas.width = width * scale
    canvas.height = height * scale
    finishSample(canvas, paint)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    // Long barrels, magazines and pistol grips extend past the bounds of the illustration.
    map.wrapS = map.wrapT = T.MirroredRepeatWrapping
    map.anisotropy = 4
    textures.set(paint, map)
  }
  return textures.get(paint)
}

const film = `
  {
    vec3 pos=localPos*printScale;
    vec3 weights=pow(abs(localNormal),vec3(4.));
    weights/=max(.0001,dot(weights,vec3(1.)));
    vec2 sides=vec2(.53+pos.z*.125,.49+pos.y*.365);
    vec2 crown=vec2(.53+pos.z*.125,.49+pos.x*.365);
    vec3 enamel=texture2D(printMap,sides).rgb*weights.x+
      texture2D(printMap,crown).rgb*weights.y+
      texture2D(printMap,.5+pos.xy*vec2(.125,.365)).rgb*weights.z;
    float luma=dot(diffuseColor.rgb,vec3(.25,.60,.15));
    float chip=clamp(scrape*1.7+smoothstep(.17,.33,luma)+
      step(1.,vMapUv.x)*.42,0.,1.);
    // Keep iron sights and optics matte at the top of the silhouette.
    float spray=(1.-chip)*printCoat*clamp((.53-pos.y)*12.5,0.,1.);
    float semitone=clamp(.63+4.*luma+fleck*.19+patina*.33,.35,1.18);
    diffuseColor.rgb=mix(diffuseColor.rgb,enamel*semitone*wearAmount,spray);
    roughnessFactor=mix(roughnessFactor,.37+brush*.12+patina*.17,spray);
    metalnessFactor=mix(metalnessFactor,printMetal,spray);
  }
`

// Only the lacquerable substrate takes paint. The glass, exposed edges,
// cartridges, screws and original wear pass stay readable through the coat.
export function paintGun(root, paint = 'Standard') {
  if (reactivePaint(root, paint)) return
  if (root.name === 'Deagle' || root.name === 'Tempest') return
  const handgun = root.name === 'Cove'
  root.traverse((o) => {
    if (!o.isMesh || o.name === 'Spas_Shell' || /Tinted|Exposed/.test(o.material.name)) return
    const key = paint === 'Standard' ? null : paint + (handgun ? '-short' : '-long')
    o.material = refinish(o.material, key, (original) => {
      const m = original.clone()
      // The pistol's pale polymer would otherwise read as a heavily chipped
      // edge under every finish. Give only this painted grip a neutral primer.
      const polymer = /polymer/.test(m.name)
      if (handgun && polymer) m.color.multiplyScalar(0.56)
      m.onBeforeRender = original.onBeforeRender
      m.userData.paint = paint
      m.customProgramCacheKey = () => original.customProgramCacheKey() + '-print'
      m.onBeforeCompile = (shader, renderer) => {
        original.onBeforeCompile(shader, renderer)
        Object.assign(shader.uniforms, {
          printMap: { value: finishTexture(paint) },
          printScale: { value: handgun ? 2.05 : 1 },
          printCoat: { value: polymer ? (handgun ? 0.8 : 0.56) : 0.94 },
          printMetal: { value: paint === 'Gilded' ? 0.63 : 0.27 },
        })
        shader.fragmentShader =
          'uniform sampler2D printMap; uniform float printScale, printCoat, printMetal;\n' +
          shader.fragmentShader.replace(
            '#include <lights_physical_fragment>',
            film + '\n#include <lights_physical_fragment>',
          )
      }
      return m
    })
  })
}
