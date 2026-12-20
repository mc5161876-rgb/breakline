import * as T from './three.js'
import { glovePanels } from './glove-finish.js'

// All three designs use the same unposed panel atlas as the stitch mask.
// Nothing moves across a crease when a grip changes or a blade flips.
export const gloveStyles = {
  Relay: { name: 'Copper circuits', colors: [0x10222a, 0x20555b, 0x66f2c9, 0xf29b50] },
  Breaker: { name: 'Cresting waves', colors: [0x122444, 0x24539a, 0x55dedf, 0xff9261] },
  Apex: { name: 'Pit checks', colors: [0x1b202b, 0xe84a21, 0xffbd39, 0xfff0cc] },
}
const cache = new Map()
const ivory = '#fff3d6'
const carbon = '#121920'

function artwork(style) {
  const relay = style === 'Relay'
  const wave = style === 'Breaker'
  const [dark, base, trim, accent] = gloveStyles[style].colors.map((n) => '#' + n.toString(16))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 768
  const c = canvas.getContext('2d', { alpha: false })
  c.scale(0.75, 0.75)
  c.lineJoin = c.lineCap = 'round'

  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function line(path, color, width, dash = []) {
    c.strokeStyle = color
    c.setLineDash(dash)
    c.lineWidth = width
    c.stroke(new Path2D(path))
  }
  function shape(path, color) {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }
  function dot(x, y, radius, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, radius, 0, 2 * Math.PI)
    c.fill()
  }
  function stitch(path, yarn = ivory) {
    line(path, '#0b101dd1', 5.5)
    line(path, yarn, 2.6, [6, 6])
  }
  function terminal(x, y, r = 10) {
    dot(x, y, r + 3, dark)
    dot(x, y, r, accent)
    dot(x, y, r * 0.57, dark)
    dot(x, y, r * 0.3, trim)
  }
  function checks(x, y, w, h, pitch) {
    rect(x, y, w, h, carbon)
    for (let i = 0; i < h / pitch; ++i)
      for (let j = i % 2; j < w / pitch; j += 2)
        rect(x + pitch * j, y + pitch * i, pitch + 0.4, pitch + 0.4, ivory)
  }
  function panel(key, color, draw) {
    const [x, y, w, h] = glovePanels[key]
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(-2, -2, w + 4, h + 4)
    c.clip()
    rect(-2, -2, w + 4, h + 4, color)
    draw(w, h)
    c.restore()
  }
  rect(0, 0, 1024, 1024, carbon)

  // Draw the patch upright in its own frame so it can wrap the free
  // hand's leather gusset as well as the closed fists' twill panels.
  function emblem() {
    const patch = 'M-178 -184H178L209 -48L172 111L83 152H-84L-172 111L-209 -48Z'
    line(patch, dark, 32)
    line(patch, trim, 13)
    shape(patch, dark)
    stitch(patch)
    c.clip(new Path2D(patch))
    if (relay) {
      shape('M-197 -162H184L-135 154H-210Z', '#173b43')
      line('M-196 -146H-68L-6 -84M196 143H83L21 81', base, 21)
      for (const flip of [1, -1]) {
        c.save()
        c.scale(flip, flip)
        const links =
          'M-222 -103H-136L-94 -61V-14M-204 0H-173L-142 31H-84M-215 63H-147L-93 117H-39M-79 -172V-120L-32 -73'
        line(links, carbon, 16)
        line(links, accent, 8)
        const wire = 'M-225 -74H-141L-120 -53V10M-226 89H-159L-102 146M-21 -174V-115L4 -90'
        line(wire, trim, 5)
        terminal(-94, -14)
        terminal(-39, 117)
        terminal(-141, 31)
        terminal(-120, -53, 8)
        c.restore()
      }
      const chip = 'M-74 -32L-32 -74H32L74 -32V32L32 74H-32L-74 32Z'
      line(chip, carbon, 23)
      line(chip, trim, 12)
      shape(chip, dark)
      stitch('M-61 -28L-28 -61H28L61 -28V28L28 61H-28L-61 28Z', accent)
      shape('M-5 -47H34L5 -8H31L-29 49L-12 9H-36Z', trim)
    } else if (wave) {
      const tide =
        'M-217 8C-142 23 -118 -128 -17 -110Q39 -106 65 -43Q34 -66 8 -44C-31 4 77 36 218 -30V176H-219Z'
      const foam = 'M-147 31Q-101 -91 -31 -93Q-10 -96 11 -81Q-96 -70 -26 22C-73 -9 -86 -13 -147 31Z'
      dot(87, -67, 67, accent)
      for (const y of [-44, -29, -13]) rect(18, y, 145, 5, dark)
      shape(tide, base)
      line(tide, trim, 13)
      line(
        'M-210 -5C-133 12 -114 -138 -13 -113Q37 -109 66 -42Q33 -69 9 -44Q-12 -17 19 -1',
        ivory,
        17,
      )
      shape(foam, trim)
      shape(
        'M-72 -103Q-18 -141 31 -95L9 -95L49 -81L30 -74L69 -40Q34 -53 45 -19Q10 -52 -27 -23Q-31 -63 5 -75Z',
        ivory,
      )
      line('M-212 100C-110 72 -123 5 -91 -29C-140 80 89 131 223 8', trim, 18)
      line('M-150 129Q-70 29 12 129T198 61', dark, 23)
      line('M-193 143Q-97 50 9 117T199 44', ivory, 6)
      line('M-64 -36Q-76 73 172 33', '#42aacb', 11)
      for (const [x, y, r] of [
        [-89, -134, 7],
        [-55, -147, 5],
        [-121, -101, 5],
        [-11, -147, 7],
        [88, -24, 5],
        [113, -9, 8],
        [165, -48, 6],
        [-132, 43, 6],
        [-151, 59, 4],
      ])
        dot(x, y, r, ivory)
    } else {
      shape('M-220 -215H227V-66L-220 148Z', base)
      c.save()
      c.rotate(-0.43)
      rect(-260, -90, 520, 183, trim)
      checks(-243, -72, 486, 144, 48)
      stitch('M-246 -81H246M-246 81H246', carbon)
      c.restore()
      for (let j = 0; j < 3; j++) {
        c.save()
        c.translate(24 + j * 44, 71 - j * 20)
        shape('M0 0L39 -18L4 45L-34 63Z', j === 0 ? trim : base)
        c.restore()
      }
      line('M-198 -31L35 -141', ivory, 13)
    }
  }

  panel('palm', base, (w, h) => {
    // The high knuckle cap masks part of the upper shell. Fit a
    // shallower copy there and leave the inner patch clear of the thumb.
    for (const back of [true, false]) {
      c.save()
      c.translate(w * (back ? 0.38 : 0.425), h * (back ? 0.224 : 0.696))
      c.rotate(Math.PI / 2)
      c.scale(0.88, back ? 0.66 : 0.84)
      emblem()
      c.restore()
    }
  })

  panel('cuff', dark, (w, h) => {
    for (let y = 0; y < h; y += 252) {
      c.save()
      c.translate(w / 2, y + 126)
      if (relay) {
        line('M-12 -127V-58L15 -31V65L-12 92V127', accent, 8)
        line('M-30 -127V-45L-9 -24V32M14 -127V-79L30 -63V-27M-30 127V84L-7 61', trim, 5)
        terminal(-9, 32)
        terminal(15, -31)
      } else if (wave) {
        line('M23 -127C23 -68 -42 -63 -17 -7S23 64 23 127', base, 35)
        line('M30 -127C30 -78 -55 -75 -11 31Q-30 -6 3 -15Q-12 3 17 37T30 127', trim, 11)
        line('M11 -126Q6 -91 -24 -62T-12 37', ivory, 5)
        dot(10, -42, 15, accent)
      } else {
        checks(-36, -126, 72, 252, 36)
      }
      c.restore()
    }
    for (const x of [7, w - 7]) line('M' + x + ' 0V1008', trim, 8)
    for (const x of [17, w - 17]) stitch('M' + x + ' 0V1008')
  })
  panel('band', relay ? base : wave ? dark : base, () => {
    line('M13 0V1008M43 0V1008', accent, 7)
    line('M28 0V1008', trim, 10, [10, 20])
  })
  panel('finger', dark, () => {
    for (const v of [0, 140]) {
      c.save()
      c.translate(0, v)
      if (relay) {
        line('M0 44H100L135 79H291L334 36H472', base, 65)
        line('M0 37H100L135 72H271M470 51H339L296 94H224', trim, 10)
        terminal(271, 72)
        terminal(224, 94)
      } else if (wave) {
        shape('M0 26Q119 127 254 56T468 39V140H0Z', base)
        line('M0 22Q119 123 254 52T468 35', trim, 16)
        line('M0 46Q119 147 254 76T468 59', ivory, 6)
      } else {
        shape('M0 -4H166L100 136H0Z M246 -4H358L291 135H180Z', base)
        line('M201 -4L135 136M376 -4L309 136', trim, 18)
        line('M231 -4L165 136', ivory, 7)
      }
      stitch('M0 12H464')
      c.restore()
    }
    line('M396 0V280', carbon, 18)
    line('M401 0V280', accent, 6)
  })
  // The leather gusset on the relaxed left hand is cut along its
  // outward face, so the two sides must meet exactly at the UV seam.
  panel('guard', dark, (w, h) => {
    for (const y of [0, h]) {
      c.save()
      c.translate(w * 0.41, y)
      c.scale(1, 0.19)
      c.rotate(Math.PI / 2)
      emblem()
      c.restore()
    }
    stitch('M0 50H464M0 130H464', trim)
  })
  panel('pad', dark, () => {
    line('M111 0V300', base, 56)
    line('M92 0V300', trim, 9)
    stitch('M151 0V300')
    for (const x of [21, 221]) line('M' + x + ' 0V300', accent, 7, [8, 12])
  })
  panel('tip', dark, () => {
    for (const x of [66, 105, 144]) line('M' + x + ' 0V300', x === 66 ? accent : base, 13)
  })
  panel('cap', carbon, () => {
    for (let x = 0; x < 464; x += 116) {
      line('M' + (x + 6) + ' 0V224', base, 8)
      line('M' + (x + 29) + ' 11l28 14 29 -14M' + (x + 29) + ' 213l28 -14 29 14', trim, 8)
    }
  })
  const tex = new T.CanvasTexture(canvas)
  tex.flipY = false
  tex.anisotropy = 4
  tex.colorSpace = T.SRGBColorSpace
  tex.name = 'Gloves · ' + style
  return tex
}

const finish = `
  vec3 printInk = texture2D(embroidered, vGlove).rgb;
  float value = dot(diffuseColor.rgb,vec3(.3,.58,.12));
  float high = dot(printInk,vec3(.3,.58,.12));
  vec3 fabric = printInk * clamp(.34+value*6.1,.34,1.17);
  vec3 yarn = mix(vec3(.011,.015,.022), gloveThread, smoothstep(.07,.22,value));
  diffuseColor.rgb = vGlove.x < .005 ? yarn : fabric;
  #ifdef GLOVE_CLOSE
    diffuseColor.rgb *= .79 + .49*sewn.r;
    diffuseColor.rgb = mix(diffuseColor.rgb,gloveThread,sewn.g*.39);
  #endif
  normal = normalize(normal - vec3(dFdx(high), dFdy(high), 0.)*.22);
  roughnessFactor = clamp(roughnessFactor-.15*high, .43, .84);
`

export function embroider(original, style) {
  const material = original.clone()
  material.onBeforeRender = original.onBeforeRender
  material.userData.cloth = style
  material.customProgramCacheKey = () => original.customProgramCacheKey() + '-stitched'
  material.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile(shader, renderer)
    if (!cache.has(style)) cache.set(style, artwork(style))
    shader.uniforms.embroidered = { value: cache.get(style) }
    shader.uniforms.gloveThread = { value: new T.Color(gloveStyles[style].colors[2]) }
    if (!shader.uniforms.gloveMask) {
      shader.vertexShader =
        'attribute vec2 gloveUv; varying vec2 vGlove;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvGlove=gloveUv;',
        )
      shader.fragmentShader = 'varying vec2 vGlove;\n' + shader.fragmentShader
    } else shader.fragmentShader = '#define GLOVE_CLOSE\n' + shader.fragmentShader
    shader.fragmentShader =
      'uniform sampler2D embroidered; uniform vec3 gloveThread;\n' +
      shader.fragmentShader.replace(
        '#include <lights_physical_fragment>',
        '{' + finish + '}\n#include <lights_physical_fragment>',
      )
  }
  return material
}
